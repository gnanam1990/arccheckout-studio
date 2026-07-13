import { and, eq } from "drizzle-orm";
import { price, checkoutLineItem } from "../db/schema";
import type { Database } from "../db/client";
import { ConflictError, NotFoundError } from "../domain/errors";
import { tokenDecimalsSchema, unitAmountSchema } from "../domain/amounts";
import { recordAudit } from "./audit";
import { isUniqueViolation } from "./util";
import { getProduct } from "./products";

export interface PriceRow {
  id: string;
  merchantId: string;
  productId: string;
  currency: string;
  tokenSymbol: string;
  tokenDecimals: number;
  unitAmount: bigint;
  active: boolean;
  billingType: string;
  locked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreatePriceInput {
  productId: string;
  currency: string;
  tokenSymbol: string;
  tokenDecimals: number;
  unitAmount: bigint;
  active?: boolean;
}

function validatePriceInput(input: CreatePriceInput) {
  const decimals = tokenDecimalsSchema.safeParse(input.tokenDecimals);
  if (!decimals.success) {
    throw new ConflictError("tokenDecimals must be an integer 0–18");
  }
  const amount = unitAmountSchema.safeParse(input.unitAmount);
  if (!amount.success) {
    throw new ConflictError("unitAmount must be a non-negative bigint");
  }
}

export async function createPrice(
  db: Database,
  merchantId: string,
  input: CreatePriceInput,
  actorEmail?: string,
): Promise<PriceRow> {
  // Verify the product belongs to this merchant.
  await getProduct(db, merchantId, input.productId);
  validatePriceInput(input);

  try {
    const [row] = await db
      .insert(price)
      .values({
        merchantId,
        productId: input.productId,
        currency: input.currency,
        tokenSymbol: input.tokenSymbol,
        tokenDecimals: input.tokenDecimals,
        unitAmount: input.unitAmount,
        active: input.active ?? true,
        billingType: "one_time",
      })
      .returning();
    if (!row) throw new Error("Failed to create price");
    await recordAudit(db, {
      merchantId,
      actor: actorEmail ?? "system",
      action: "create",
      entityType: "price",
      entityId: row.id,
      payload: {
        productId: input.productId,
        currency: input.currency,
        unitAmount: input.unitAmount.toString(),
      },
    });
    return row as PriceRow;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError(
        "An active price with this product, currency, and amount already exists",
      );
    }
    throw error;
  }
}

export async function getPrice(
  db: Database,
  merchantId: string,
  priceId: string,
): Promise<PriceRow> {
  const [row] = await db
    .select()
    .from(price)
    .where(and(eq(price.id, priceId), eq(price.merchantId, merchantId)));
  if (!row) throw new NotFoundError("Price not found");
  return row as PriceRow;
}

export async function listPricesForProduct(
  db: Database,
  merchantId: string,
  productId: string,
): Promise<PriceRow[]> {
  await getProduct(db, merchantId, productId);
  const rows = await db
    .select()
    .from(price)
    .where(
      and(eq(price.productId, productId), eq(price.merchantId, merchantId)),
    );
  return rows as PriceRow[];
}

/** True if any checkout line item references this price (it is "in use"). */
async function isPriceInUse(db: Database, priceId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: checkoutLineItem.id })
    .from(checkoutLineItem)
    .where(eq(checkoutLineItem.priceId, priceId))
    .limit(1);
  return Boolean(row);
}

export interface UpdatePriceInput {
  active?: boolean;
}

/**
 * Update a price. Prices are immutable once used by a checkout session (the
 * `locked` flag is set, or a line item references them). Only `active` may be
 * toggled, and only before use.
 */
export async function updatePrice(
  db: Database,
  merchantId: string,
  priceId: string,
  patch: UpdatePriceInput,
  actorEmail?: string,
): Promise<PriceRow> {
  const current = await getPrice(db, merchantId, priceId);

  if (current.locked) {
    throw new ConflictError(
      "Price is immutable after use by a checkout session",
    );
  }
  if (await isPriceInUse(db, priceId)) {
    throw new ConflictError(
      "Price is immutable after use by a checkout session",
    );
  }

  try {
    const [row] = await db
      .update(price)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(price.id, priceId), eq(price.merchantId, merchantId)))
      .returning();
    if (!row) throw new Error("Failed to update price");
    await recordAudit(db, {
      merchantId,
      actor: actorEmail ?? "system",
      action: "update",
      entityType: "price",
      entityId: row.id,
      payload: patch,
    });
    return row as PriceRow;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError(
        "An active price with this product, currency, and amount already exists",
      );
    }
    throw error;
  }
}
