import { z } from "zod";
import { InvalidAmountError } from "./errors";

/**
 * Money is always handled as integer base units. No floating point is used in
 * settlement calculations. The helpers below convert human-readable decimal
 * amounts to/from bigints and compute totals with strict non-negative guards.
 */

/** A non-negative decimal string, e.g. "12", "12.00", "0.50". */
export const decimalAmountSchema = z
  .string()
  .regex(/^\d+(\.\d+)?$/, "Amount must be a non-negative decimal string");

/** A non-negative integer count (quantity). */
export const quantitySchema = z.number().int().positive();

/** A non-negative bigint amount in base units. */
export const unitAmountSchema = z.bigint().nonnegative();

/** Allowed token decimals (0–18). */
export const tokenDecimalsSchema = z.number().int().min(0).max(18);

/** Convert a decimal string (e.g. "12.50") to integer base units for `decimals`. */
export function toBaseUnits(decimal: string, decimals: number): bigint {
  const decimalsParsed = tokenDecimalsSchema.safeParse(decimals);
  if (!decimalsParsed.success) {
    throw new InvalidAmountError("Token decimals must be an integer 0–18");
  }
  const parsed = decimalAmountSchema.safeParse(decimal);
  if (!parsed.success) {
    throw new InvalidAmountError(
      "Amount must be a non-negative decimal string",
    );
  }
  const [whole, frac = ""] = decimal.split(".");
  if (frac.length > decimals) {
    throw new InvalidAmountError(
      `Amount has more fractional digits (${frac.length}) than the token supports (${decimals})`,
    );
  }
  const paddedFraction = (frac + "0".repeat(decimals)).slice(0, decimals);
  const combined = `${whole}${paddedFraction}`.replace(/^0+(?=\d)/, "");
  return BigInt(combined || "0");
}

/** Convert integer base units to a decimal string for `decimals`. */
export function fromBaseUnits(amount: bigint, decimals: number): string {
  const decimalsParsed = tokenDecimalsSchema.safeParse(decimals);
  if (!decimalsParsed.success) {
    throw new InvalidAmountError("Token decimals must be an integer 0–18");
  }
  const amountParsed = unitAmountSchema.safeParse(amount);
  if (!amountParsed.success) {
    throw new InvalidAmountError("Amount must be a non-negative bigint");
  }
  const sign = amount < 0n ? "-" : "";
  const abs = amount < 0n ? -amount : amount;
  const str = abs.toString().padStart(decimals + 1, "0");
  if (decimals === 0) return `${sign}${str}`;
  const whole = str.slice(0, -decimals) || "0";
  const frac = str.slice(-decimals).replace(/0+$/, "");
  return frac ? `${sign}${whole}.${frac}` : `${sign}${whole}`;
}

/** Compute a line total: unitAmount × quantity (base units). */
export function calculateLineTotal(
  unitAmount: bigint,
  quantity: number,
): bigint {
  const amountParsed = unitAmountSchema.safeParse(unitAmount);
  if (!amountParsed.success) {
    throw new InvalidAmountError("unitAmount must be a non-negative bigint");
  }
  const qtyParsed = quantitySchema.safeParse(quantity);
  if (!qtyParsed.success) {
    throw new InvalidAmountError("quantity must be a positive integer");
  }
  return unitAmount * BigInt(quantity);
}

export interface SessionAmountInput {
  subtotal: bigint;
  discount?: bigint;
  tax?: bigint;
  amountPaid?: bigint;
}

export interface SessionAmounts {
  subtotal: bigint;
  discount: bigint;
  tax: bigint;
  total: bigint;
  amountPaid: bigint;
  amountDue: bigint;
}

/**
 * Compute checkout session totals. Throws if any component is negative, if the
 * discount exceeds the subtotal, or if the resulting total would be negative.
 */
export function calculateSessionAmounts(
  input: SessionAmountInput,
): SessionAmounts {
  const subtotal = input.subtotal;
  const discount = input.discount ?? 0n;
  const tax = input.tax ?? 0n;
  const amountPaid = input.amountPaid ?? 0n;

  for (const [name, value] of [
    ["subtotal", subtotal],
    ["discount", discount],
    ["tax", tax],
    ["amountPaid", amountPaid],
  ] as const) {
    if (value < 0n) {
      throw new InvalidAmountError(`${name} must not be negative`);
    }
  }
  if (discount > subtotal) {
    throw new InvalidAmountError("discount cannot exceed subtotal");
  }

  const total = subtotal - discount + tax;
  if (total < 0n) {
    throw new InvalidAmountError("total must not be negative");
  }

  const amountDue = total - amountPaid;
  if (amountDue < 0n) {
    throw new InvalidAmountError("amountPaid cannot exceed total");
  }

  return { subtotal, discount, tax, total, amountPaid, amountDue };
}
