"use server";

import { z } from "zod";
import { db } from "../db/client";
import { requireCurrentMerchant } from "../context/merchant";
import { toBaseUnits } from "../domain/amounts";
import * as prices from "../repositories/prices";
import {
  type ActionResult,
  errorResult,
  okResult,
} from "./result";

const createPriceSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  amount: z
    .string()
    .trim()
    .min(1, "Amount is required")
    .regex(/^\d+(\.\d+)?$/, "Amount must be a non-negative decimal"),
  currency: z.string().trim().min(1, "Currency is required").max(8),
  tokenSymbol: z.string().trim().min(1, "Token symbol is required").max(16),
  tokenDecimals: z
    .number()
    .int()
    .min(0, "Token decimals must be 0–18")
    .max(18, "Token decimals must be 0–18"),
  active: z.boolean().default(true),
});

export async function createPriceAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createPriceSchema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error.issues[0]?.message ?? "Invalid input", {
      ...zodFieldErrors(parsed.error),
    });
  }
  const p = parsed.data;
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();

  try {
    const unitAmount = toBaseUnits(p.amount, p.tokenDecimals);
    const row = await prices.createPrice(
      db,
      merchantId,
      {
        productId: p.productId,
        currency: p.currency,
        tokenSymbol: p.tokenSymbol,
        tokenDecimals: p.tokenDecimals,
        unitAmount,
        active: p.active,
      },
      actorEmail,
    );
    return okResult({ id: row.id });
  } catch (error) {
    const fieldErrors: Record<string, string> = {};
    if (
      error instanceof Error &&
      /active price with this product/i.test(error.message)
    ) {
      fieldErrors.amount = error.message;
    }
    return errorResult(error, fieldErrors);
  }
}

export async function activatePriceAction(
  priceId: string,
): Promise<ActionResult<{ id: string; active: boolean }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const row = await prices.updatePrice(
      db,
      merchantId,
      priceId,
      { active: true },
      actorEmail,
    );
    return okResult({ id: row.id, active: row.active });
  } catch (error) {
    return errorResult(error);
  }
}

export async function deactivatePriceAction(
  priceId: string,
): Promise<ActionResult<{ id: string; active: boolean }>> {
  const { id: merchantId, actorEmail } = await requireCurrentMerchant();
  try {
    const row = await prices.updatePrice(
      db,
      merchantId,
      priceId,
      { active: false },
      actorEmail,
    );
    return okResult({ id: row.id, active: row.active });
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