"use server";

import { z } from "zod";
import { db, type Database } from "../db/client";
import { requireCurrentMerchant } from "../context/merchant";
import { toBaseUnits } from "../domain/amounts";
import * as products from "../repositories/products";
import * as prices from "../repositories/prices";
import {
  type ActionResult,
  errorResult,
  okResult,
} from "./result";

const slugSchema = z
  .string()
  .trim()
  .min(1, "Slug is required")
  .max(80, "Slug must be 80 characters or fewer")
  .regex(
    /^[a-z0-9-]+$/,
    "Slug must be lowercase letters, numbers, and hyphens",
  );

const metadataSchema = z.record(z.string(), z.string());

const defaultPriceSchema = z.object({
  amount: z
    .string()
    .trim()
    .min(1, "Amount is required")
    .regex(/^\d+(\.\d+)?$/, "Amount must be a non-negative decimal"),
  currency: z.string().trim().min(1, "Currency is required").max(8),
  tokenSymbol: z
    .string()
    .trim()
    .min(1, "Token symbol is required")
    .max(16),
  tokenDecimals: z
    .number()
    .int()
    .min(0, "Token decimals must be 0–18")
    .max(18, "Token decimals must be 0–18"),
});

const createProductSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  description: z.string().trim().max(2000).optional(),
  slug: slugSchema.optional(),
  imageUrl: z
    .string()
    .url("Must be a valid URL")
    .optional()
    .or(z.literal("")),
  active: z.boolean(),
  metadata: metadataSchema.optional(),
  defaultPrice: defaultPriceSchema.optional(),
});

const updateProductSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  description: z.string().trim().max(2000).optional(),
  slug: slugSchema,
  imageUrl: z
    .string()
    .url("Must be a valid URL")
    .optional()
    .or(z.literal("")),
  active: z.boolean(),
  metadata: metadataSchema.optional(),
});

export interface ProductRef {
  id: string;
  slug: string;
}

export async function createProductAction(
  input: unknown,
): Promise<ActionResult<ProductRef>> {
  const parsed = createProductSchema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error.issues[0]?.message ?? "Invalid input", {
      ...zodFieldErrors(parsed.error),
    });
  }
  const p = parsed.data;
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();

  try {
    const created = await db.transaction(async (tx) => {
      const t = tx as unknown as Database;
      const product = await products.createProduct(t, merchantId, {
        name: p.name,
        description: p.description || undefined,
        slug: p.slug,
        imageUrl: p.imageUrl || undefined,
        metadata: cleanMetadata(p.metadata),
        active: p.active,
      }, actorEmail);

      if (p.defaultPrice) {
        const unitAmount = toBaseUnits(
          p.defaultPrice.amount,
          p.defaultPrice.tokenDecimals,
        );
        const price = await prices.createPrice(t, merchantId, {
          productId: product.id,
          currency: p.defaultPrice.currency,
          tokenSymbol: p.defaultPrice.tokenSymbol,
          tokenDecimals: p.defaultPrice.tokenDecimals,
          unitAmount,
          active: true,
        }, actorEmail);
        await products.setDefaultPrice(t, merchantId, product.id, price.id, actorEmail);
      }
      return product;
    });

    return okResult({ id: created.id, slug: created.slug });
  } catch (error) {
    const fieldErrors: Record<string, string> = {};
    if (conflictMessage(error)?.includes("slug")) fieldErrors.slug = messageOf(error);
    if (conflictMessage(error)?.includes("price")) {
      fieldErrors["defaultPrice.amount"] = messageOf(error);
    }
    return errorResult(error, fieldErrors);
  }
}

export async function updateProductAction(
  input: unknown,
): Promise<ActionResult<ProductRef>> {
  const parsed = updateProductSchema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error.issues[0]?.message ?? "Invalid input", {
      ...zodFieldErrors(parsed.error),
    });
  }
  const p = parsed.data;
  const body = { ...p, productId: (input as { productId?: string }).productId };
  const productId = body.productId;
  if (!productId || typeof productId !== "string") {
    return errorResult("Product id is required");
  }
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();

  try {
    const updated = await products.updateProduct(
      db,
      merchantId,
      productId,
      {
        name: p.name,
        description: p.description || undefined,
        slug: p.slug,
        imageUrl: p.imageUrl || undefined,
        metadata: cleanMetadata(p.metadata),
        active: p.active,
      },
      actorEmail,
    );
    return okResult({ id: updated.id, slug: updated.slug });
  } catch (error) {
    const fieldErrors: Record<string, string> = {};
    if (conflictMessage(error)?.includes("slug")) fieldErrors.slug = messageOf(error);
    return errorResult(error, fieldErrors);
  }
}

export async function archiveProductAction(
  productId: string,
): Promise<ActionResult<{ id: string }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const row = await products.archiveProduct(db, merchantId, productId, actorEmail);
    return okResult({ id: row.id });
  } catch (error) {
    return errorResult(error);
  }
}

export async function unarchiveProductAction(
  productId: string,
): Promise<ActionResult<{ id: string }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const row = await products.unarchiveProduct(
      db,
      merchantId,
      productId,
      actorEmail,
    );
    return okResult({ id: row.id });
  } catch (error) {
    return errorResult(error);
  }
}

export async function activateProductAction(
  productId: string,
): Promise<ActionResult<{ id: string; active: boolean }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const row = await products.activateProduct(db, merchantId, productId, actorEmail);
    return okResult({ id: row.id, active: row.active });
  } catch (error) {
    return errorResult(error);
  }
}

export async function deactivateProductAction(
  productId: string,
): Promise<ActionResult<{ id: string; active: boolean }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const row = await products.deactivateProduct(db, merchantId, productId, actorEmail);
    return okResult({ id: row.id, active: row.active });
  } catch (error) {
    return errorResult(error);
  }
}

export async function duplicateProductAction(
  productId: string,
): Promise<ActionResult<ProductRef>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const row = await products.duplicateProduct(db, merchantId, productId, actorEmail);
    return okResult({ id: row.id, slug: row.slug });
  } catch (error) {
    return errorResult(error);
  }
}

export async function setDefaultPriceAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = z
    .object({
      productId: z.string().min(1),
      priceId: z.string().min(1),
    })
    .safeParse(input);
  if (!parsed.success) {
    return errorResult("Product and price are required");
  }
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const row = await products.setDefaultPrice(
      db,
      merchantId,
      parsed.data.productId,
      parsed.data.priceId,
      actorEmail,
    );
    return okResult({ id: row.id });
  } catch (error) {
    return errorResult(error);
  }
}

function cleanMetadata(
  metadata: Record<string, string> | undefined,
): Record<string, unknown> | undefined {
  if (!metadata) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (key.trim() !== "") out[key.trim()] = value;
  }
  return out;
}

function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Unexpected error";
}

function conflictMessage(error: unknown): string | undefined {
  if (error instanceof Error && /already in use|already exists/i.test(error.message)) {
    return error.message;
  }
  return undefined;
}