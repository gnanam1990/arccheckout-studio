import type { ProductSort, ProductStatusFilter } from "@/server/repositories/products";
import type {
  CheckoutSort,
  CheckoutStatusFilter,
} from "@/server/repositories/checkout-sessions";

/** Flatten Next.js searchParams (string | string[] | undefined) to strings. */
export function flattenSearchParams(
  sp: Record<string, string | string[] | undefined>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(sp)) {
    if (value === undefined) continue;
    out[key] = Array.isArray(value) ? (value[0] ?? "") : value;
  }
  return out;
}

const STATUS_VALUES: ProductStatusFilter[] = ["all", "active", "inactive", "archived"];
const SORT_VALUES: ProductSort[] = ["newest", "oldest", "name", "price"];

export function parseStatus(value: string | undefined): ProductStatusFilter {
  return value && STATUS_VALUES.includes(value as ProductStatusFilter)
    ? (value as ProductStatusFilter)
    : "all";
}

export function parseSort(value: string | undefined): ProductSort {
  return value && SORT_VALUES.includes(value as ProductSort)
    ? (value as ProductSort)
    : "newest";
}

export function parsePage(value: string | undefined): number {
  const n = value ? parseInt(value, 10) : 1;
  return Number.isFinite(n) && n > 0 ? n : 1;
}

const CHECKOUT_STATUS_VALUES: CheckoutStatusFilter[] = [
  "all",
  "draft",
  "open",
  "expired",
  "completed",
  "cancelled",
  "failed",
];
const CHECKOUT_SORT_VALUES: CheckoutSort[] = [
  "newest",
  "oldest",
  "total-high",
  "total-low",
  "expires",
];

export function parseCheckoutStatus(value: string | undefined): CheckoutStatusFilter {
  return value && CHECKOUT_STATUS_VALUES.includes(value as CheckoutStatusFilter)
    ? (value as CheckoutStatusFilter)
    : "all";
}

export function parseCheckoutSort(value: string | undefined): CheckoutSort {
  return value && CHECKOUT_SORT_VALUES.includes(value as CheckoutSort)
    ? (value as CheckoutSort)
    : "newest";
}