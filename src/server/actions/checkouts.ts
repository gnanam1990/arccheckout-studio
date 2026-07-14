"use server";

import { z } from "zod";
import { db } from "../db/client";
import { requireCurrentMerchant } from "../context/merchant";
import { decimalAmountSchema, toBaseUnits } from "../domain/amounts";
import * as checkoutSessions from "../repositories/checkout-sessions";
import * as prices from "../repositories/prices";
import {
  type ActionResult,
  errorResult,
  okResult,
} from "./result";

const emailSchema = z
  .string()
  .trim()
  .email("Must be a valid email")
  .max(254)
  .optional()
  .or(z.literal(""));

const urlSchema = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .max(2048)
  .optional()
  .or(z.literal(""));

const optionalString = (max: number) =>
  z.string().trim().max(max).optional().or(z.literal(""));

const lineSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  priceId: z.string().min(1, "Price is required"),
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    .positive("Quantity must be at least 1")
    .max(9999),
});

const optionalAmountSchema = decimalAmountSchema.optional().or(z.literal(""));

const createCheckoutSchema = z.object({
  lines: z.array(lineSchema).min(1, "Add at least one product"),
  discount: optionalAmountSchema,
  tax: optionalAmountSchema,
  customerEmail: emailSchema,
  customerName: optionalString(120),
  successUrl: urlSchema,
  cancelUrl: urlSchema,
  paymentMemo: optionalString(500),
  expiresAt: optionalString(40),
});

const updateCheckoutSchema = z.object({
  checkoutId: z.string().min(1, "Checkout id is required"),
  lines: z.array(lineSchema).min(1, "Add at least one product"),
  discount: optionalAmountSchema,
  tax: optionalAmountSchema,
  customerEmail: emailSchema,
  customerName: optionalString(120),
  successUrl: urlSchema,
  cancelUrl: urlSchema,
  paymentMemo: optionalString(500),
  expiresAt: optionalString(40),
});

function parseAmount(value: string | undefined, decimals: number): bigint {
  if (!value) return 0n;
  return toBaseUnits(value, decimals);
}

function parseExpiresAt(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error("Invalid expiration date");
  return d;
}

function emptyToUndefined(value: string | undefined): string | undefined {
  return value && value.length > 0 ? value : undefined;
}

/** Resolve the token decimals to use for discount/tax conversion. */
async function decimalsForLines(
  merchantId: string,
  firstPriceId: string,
): Promise<number> {
  const priceRow = await prices.getPrice(db, merchantId, firstPriceId);
  return priceRow.tokenDecimals;
}

export async function createCheckoutAction(
  input: unknown,
): Promise<ActionResult<{ id: string; publicToken: string }>> {
  const parsed = createCheckoutSchema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error.issues[0]?.message ?? "Invalid input", {
      ...zodFieldErrors(parsed.error),
    });
  }
  const p = parsed.data;
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();

  let expiresAt: Date | undefined;
  try {
    expiresAt = parseExpiresAt(p.expiresAt);
  } catch (error) {
    return errorResult(error, { expiresAt: "Invalid expiration date" });
  }

  try {
    const decimals = await decimalsForLines(merchantId, p.lines[0]!.priceId);
    const { session, publicToken } = await checkoutSessions.createCheckoutSession(
      db,
      merchantId,
      {
        lines: p.lines,
        discount: p.discount ? parseAmount(p.discount, decimals) : undefined,
        tax: p.tax ? parseAmount(p.tax, decimals) : undefined,
        customerEmail: emptyToUndefined(p.customerEmail),
        customerName: emptyToUndefined(p.customerName),
        successUrl: emptyToUndefined(p.successUrl),
        cancelUrl: emptyToUndefined(p.cancelUrl),
        paymentMemo: emptyToUndefined(p.paymentMemo),
        expiresAt,
      },
      actorEmail,
    );
    return okResult({ id: session.id, publicToken });
  } catch (error) {
    return errorResult(error, fieldErrors(error));
  }
}

export async function updateCheckoutAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = updateCheckoutSchema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error.issues[0]?.message ?? "Invalid input", {
      ...zodFieldErrors(parsed.error),
    });
  }
  const p = parsed.data;
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();

  let expiresAt: Date | null | undefined;
  try {
    expiresAt = parseExpiresAt(p.expiresAt);
  } catch (error) {
    return errorResult(error, { expiresAt: "Invalid expiration date" });
  }

  try {
    const decimals = await decimalsForLines(merchantId, p.lines[0]!.priceId);
    const updated = await checkoutSessions.updateCheckoutSession(
      db,
      merchantId,
      p.checkoutId,
      {
        lines: p.lines,
        discount: p.discount ? parseAmount(p.discount, decimals) : undefined,
        tax: p.tax ? parseAmount(p.tax, decimals) : undefined,
        customerEmail: emptyToUndefined(p.customerEmail) ?? null,
        customerName: emptyToUndefined(p.customerName) ?? null,
        successUrl: emptyToUndefined(p.successUrl) ?? null,
        cancelUrl: emptyToUndefined(p.cancelUrl) ?? null,
        paymentMemo: emptyToUndefined(p.paymentMemo) ?? null,
        expiresAt: expiresAt ?? null,
      },
      actorEmail,
    );
    return okResult({ id: updated.id });
  } catch (error) {
    return errorResult(error, fieldErrors(error));
  }
}

export async function openCheckoutAction(
  checkoutId: string,
): Promise<ActionResult<{ id: string; publicToken: string }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const updated = await checkoutSessions.openCheckoutSession(
      db,
      merchantId,
      checkoutId,
      actorEmail,
    );
    return okResult({ id: updated.id, publicToken: updated.publicToken ?? "" });
  } catch (error) {
    return errorResult(error);
  }
}

export async function cancelCheckoutAction(
  checkoutId: string,
): Promise<ActionResult<{ id: string; state: string }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const row = await checkoutSessions.cancelCheckoutSession(
      db,
      merchantId,
      checkoutId,
      actorEmail,
    );
    return okResult({ id: row.id, state: row.state });
  } catch (error) {
    return errorResult(error);
  }
}

export async function expireCheckoutAction(
  checkoutId: string,
): Promise<ActionResult<{ id: string; state: string }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const row = await checkoutSessions.expireCheckoutSession(
      db,
      merchantId,
      checkoutId,
      actorEmail,
    );
    return okResult({ id: row.id, state: row.state });
  } catch (error) {
    return errorResult(error);
  }
}

export async function duplicateCheckoutAction(
  checkoutId: string,
): Promise<ActionResult<{ id: string; publicToken: string }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const { session, publicToken } = await checkoutSessions.duplicateCheckoutSession(
      db,
      merchantId,
      checkoutId,
      actorEmail,
    );
    return okResult({ id: session.id, publicToken });
  } catch (error) {
    return errorResult(error);
  }
}

export async function reopenDraftAction(
  checkoutId: string,
): Promise<ActionResult<{ id: string; state: string }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const row = await checkoutSessions.reopenCheckoutSessionAsDraft(
      db,
      merchantId,
      checkoutId,
      actorEmail,
    );
    return okResult({ id: row.id, state: row.state });
  } catch (error) {
    return errorResult(error);
  }
}

export async function copyCheckoutLinkAction(
  checkoutId: string,
): Promise<ActionResult<{ id: string }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    await checkoutSessions.recordCopyLink(db, merchantId, checkoutId, actorEmail);
    return okResult({ id: checkoutId });
  } catch (error) {
    return errorResult(error);
  }
}

export async function previewCheckoutAction(
  checkoutId: string,
): Promise<ActionResult<{ id: string }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    await checkoutSessions.recordCheckoutPreview(
      db,
      merchantId,
      checkoutId,
      actorEmail,
    );
    return okResult({ id: checkoutId });
  } catch (error) {
    return errorResult(error);
  }
}

function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

function fieldErrors(
  error: unknown,
): Record<string, string> | undefined {
  const msg = error instanceof Error ? error.message : "";
  const out: Record<string, string> = {};
  if (/empty|at least one/i.test(msg)) out.lines = msg;
  if (/immutable|opened/i.test(msg)) out._ = msg;
  if (Object.keys(out).length === 0) return undefined;
  return out;
}