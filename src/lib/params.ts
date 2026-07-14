import type { ProductSort, ProductStatusFilter } from "@/server/repositories/products";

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