import { and, count, desc, asc, eq, ilike } from "drizzle-orm";
import { product, price } from "../db/schema";
import type { Database } from "../db/client";
import {
  ConflictError,
  InvalidStateError,
  NotFoundError,
} from "../domain/errors";
import {
  assertCanArchive,
  assertCanUnarchive,
} from "../domain/state-transitions";
import { recordAudit } from "./audit";
import { isUniqueViolation } from "./util";
import { listPricesForProduct, createPrice } from "./prices";

export interface CreateProductInput {
  name: string;
  description?: string;
  imageUrl?: string;
  metadata?: Record<string, unknown>;
  active?: boolean;
  slug?: string;
}

export interface ProductRow {
  id: string;
  merchantId: string;
  slug: string;
  name: string;
  description: string | null;
  active: boolean;
  archived: boolean;
  imageUrl: string | null;
  metadata: Record<string, unknown>;
  defaultPriceId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function createProduct(
  db: Database,
  merchantId: string,
  input: CreateProductInput,
  actorEmail?: string,
): Promise<ProductRow> {
  const slug = input.slug ?? slugify(input.name);
  try {
    const [row] = await db
      .insert(product)
      .values({
        merchantId,
        slug,
        name: input.name,
        description: input.description ?? null,
        imageUrl: input.imageUrl ?? null,
        metadata: input.metadata ?? {},
        active: input.active ?? true,
        archived: false,
      })
      .returning();
    if (!row) throw new Error("Failed to create product");
    await recordAudit(db, {
      merchantId,
      actor: actorEmail ?? "system",
      action: "create",
      entityType: "product",
      entityId: row.id,
      payload: { slug, name: row.name },
    });
    return row as ProductRow;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError(
        `Product slug "${slug}" is already in use for this merchant`,
      );
    }
    throw error;
  }
}

/** Get a product, enforcing merchant ownership. Throws if not owned. */
export async function getProduct(
  db: Database,
  merchantId: string,
  productId: string,
): Promise<ProductRow> {
  const [row] = await db
    .select()
    .from(product)
    .where(and(eq(product.id, productId), eq(product.merchantId, merchantId)));
  if (!row) throw new NotFoundError("Product not found");
  return row as ProductRow;
}

export interface ListProductsOptions {
  search?: string;
  includeArchived?: boolean;
}

export async function listProducts(
  db: Database,
  merchantId: string,
  opts: ListProductsOptions = {},
): Promise<ProductRow[]> {
  const conditions = [eq(product.merchantId, merchantId)];
  if (!opts.includeArchived) conditions.push(eq(product.archived, false));
  if (opts.search) conditions.push(ilike(product.name, `%${opts.search}%`));

  const rows = await db
    .select()
    .from(product)
    .where(conditions.length === 1 ? conditions[0] : and(...conditions));
  return rows as ProductRow[];
}

/** Active price option for the checkout builder. */
export interface ProductPriceOptionRow {
  id: string;
  unitAmount: bigint;
  tokenSymbol: string;
  tokenDecimals: number;
  currency: string;
}

/** Active, non-archived products with their active prices, for the builder. */
export async function listProductOptionsForBuilder(
  db: Database,
  merchantId: string,
): Promise<
  Array<{ id: string; name: string; imageUrl: string | null; prices: ProductPriceOptionRow[] }>
> {
  const products = await listProducts(db, merchantId, { includeArchived: false });
  const out: Array<{
    id: string;
    name: string;
    imageUrl: string | null;
    prices: ProductPriceOptionRow[];
  }> = [];
  for (const p of products) {
    if (!p.active) continue;
    const allPrices = await listPricesForProduct(db, merchantId, p.id);
    const prices = allPrices
      .filter((pr) => pr.active)
      .map((pr) => ({
        id: pr.id,
        unitAmount: pr.unitAmount,
        tokenSymbol: pr.tokenSymbol,
        tokenDecimals: pr.tokenDecimals,
        currency: pr.currency,
      }));
    if (prices.length === 0) continue;
    out.push({ id: p.id, name: p.name, imageUrl: p.imageUrl, prices });
  }
  return out;
}

export type ProductStatusFilter = "all" | "active" | "inactive" | "archived";
export type ProductSort = "newest" | "oldest" | "name" | "price";

export interface ListProductsPageOptions {
  search?: string;
  status?: ProductStatusFilter;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
}

export interface ProductDefaultPrice {
  id: string;
  unitAmount: bigint;
  currency: string;
  tokenSymbol: string;
  tokenDecimals: number;
  active: boolean;
}

export interface ProductListItem extends ProductRow {
  defaultPrice: ProductDefaultPrice | null;
}

export interface ProductPage {
  items: ProductListItem[];
  total: number;
  page: number;
  pageSize: number;
}

function buildStatusCondition(status: ProductStatusFilter) {
  switch (status) {
    case "active":
      return and(eq(product.active, true), eq(product.archived, false));
    case "inactive":
      return and(eq(product.active, false), eq(product.archived, false));
    case "archived":
      return and(eq(product.archived, true));
    default:
      return undefined;
  }
}

/**
 * Paginated, filtered, sorted product list for the catalogue UI. Joins the
 * default price so the list can show an amount and sort by price. Enforces
 * merchant ownership on every row.
 */
export async function listProductsPage(
  db: Database,
  merchantId: string,
  opts: ListProductsPageOptions = {},
): Promise<ProductPage> {
  const status = opts.status ?? "all";
  const sort = opts.sort ?? "newest";
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 10));

  const conditions = [eq(product.merchantId, merchantId)];
  const statusCond = buildStatusCondition(status);
  if (statusCond) conditions.push(statusCond);
  if (opts.search) {
    conditions.push(ilike(product.name, `%${opts.search}%`));
  }
  const where = conditions.length === 1 ? conditions[0] : and(...conditions);

  const orderBy = (() => {
    switch (sort) {
      case "oldest":
        return asc(product.createdAt);
      case "name":
        return asc(product.name);
      case "price":
        return asc(price.unitAmount);
      case "newest":
      default:
        return desc(product.createdAt);
    }
  })();

  const [totalRow] = await db
    .select({ value: count() })
    .from(product)
    .leftJoin(price, eq(product.defaultPriceId, price.id))
    .where(where);

  const rows = await db
    .select({ product, defaultPrice: price })
    .from(product)
    .leftJoin(price, eq(product.defaultPriceId, price.id))
    .where(where)
    .orderBy(orderBy)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  const items: ProductListItem[] = rows.map((row) => {
    const { defaultPrice: dp, product: p } = row;
    const base = p as ProductRow;
    const defaultPrice = dp
      ? {
          id: dp.id,
          unitAmount: dp.unitAmount,
          currency: dp.currency,
          tokenSymbol: dp.tokenSymbol,
          tokenDecimals: dp.tokenDecimals,
          active: dp.active,
        }
      : null;
    return { ...base, defaultPrice };
  });

  return { items, total: totalRow?.value ?? 0, page, pageSize };
}

export interface UpdateProductInput {
  name?: string;
  description?: string;
  imageUrl?: string;
  metadata?: Record<string, unknown>;
  active?: boolean;
  slug?: string;
}

export async function updateProduct(
  db: Database,
  merchantId: string,
  productId: string,
  patch: UpdateProductInput,
  actorEmail?: string,
): Promise<ProductRow> {
  const current = await getProduct(db, merchantId, productId);
  const nextActive = patch.active ?? current.active;
  if (current.archived && nextActive) {
    throw new InvalidStateError("An archived product cannot be active");
  }
  if (patch.slug !== undefined && patch.slug.trim() === "") {
    throw new ConflictError("Slug cannot be empty");
  }

  try {
    const [row] = await db
      .update(product)
      .set({ ...patch, active: nextActive, updatedAt: new Date() })
      .where(and(eq(product.id, productId), eq(product.merchantId, merchantId)))
      .returning();
    if (!row) throw new NotFoundError("Product not found");

    await recordAudit(db, {
      merchantId,
      actor: actorEmail ?? "system",
      action: "update",
      entityType: "product",
      entityId: row.id,
      payload: patch as Record<string, unknown>,
    });
    return row as ProductRow;
  } catch (error) {
    if (isUniqueViolation(error) && patch.slug !== undefined) {
      throw new ConflictError(
        `Product slug "${patch.slug}" is already in use for this merchant`,
      );
    }
    throw error;
  }
}

export async function archiveProduct(
  db: Database,
  merchantId: string,
  productId: string,
  actorEmail?: string,
): Promise<ProductRow> {
  const current = await getProduct(db, merchantId, productId);
  assertCanArchive(current);
  const [row] = await db
    .update(product)
    .set({ archived: true, active: false, updatedAt: new Date() })
    .where(and(eq(product.id, productId), eq(product.merchantId, merchantId)))
    .returning();
  if (!row) throw new Error("Failed to archive product");
  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "archive",
    entityType: "product",
    entityId: row.id,
    payload: { slug: current.slug },
  });
  return row as ProductRow;
}

export async function unarchiveProduct(
  db: Database,
  merchantId: string,
  productId: string,
  actorEmail?: string,
): Promise<ProductRow> {
  const current = await getProduct(db, merchantId, productId);
  assertCanUnarchive(current);
  const [row] = await db
    .update(product)
    .set({ archived: false, updatedAt: new Date() })
    .where(and(eq(product.id, productId), eq(product.merchantId, merchantId)))
    .returning();
  if (!row) throw new Error("Failed to unarchive product");
  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "unarchive",
    entityType: "product",
    entityId: row.id,
    payload: { slug: current.slug },
  });
  return row as ProductRow;
}

/** Mark a non-archived product as active so it can be sold. */
export async function activateProduct(
  db: Database,
  merchantId: string,
  productId: string,
  actorEmail?: string,
): Promise<ProductRow> {
  const current = await getProduct(db, merchantId, productId);
  if (current.archived) {
    throw new InvalidStateError("An archived product cannot be activated");
  }
  if (current.active) return current;
  const [row] = await db
    .update(product)
    .set({ active: true, updatedAt: new Date() })
    .where(and(eq(product.id, productId), eq(product.merchantId, merchantId)))
    .returning();
  if (!row) throw new NotFoundError("Product not found");
  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "activate",
    entityType: "product",
    entityId: row.id,
    payload: { slug: current.slug },
  });
  return row as ProductRow;
}

/** Mark a product as inactive (paused) without archiving it. */
export async function deactivateProduct(
  db: Database,
  merchantId: string,
  productId: string,
  actorEmail?: string,
): Promise<ProductRow> {
  const current = await getProduct(db, merchantId, productId);
  if (!current.active) return current;
  const [row] = await db
    .update(product)
    .set({ active: false, updatedAt: new Date() })
    .where(and(eq(product.id, productId), eq(product.merchantId, merchantId)))
    .returning();
  if (!row) throw new NotFoundError("Product not found");
  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "deactivate",
    entityType: "product",
    entityId: row.id,
    payload: { slug: current.slug },
  });
  return row as ProductRow;
}

/** Set the default price for a product. The price must belong to the product. */
export async function setDefaultPrice(
  db: Database,
  merchantId: string,
  productId: string,
  priceId: string,
  actorEmail?: string,
): Promise<ProductRow> {
  await getProduct(db, merchantId, productId);
  const [priceRow] = await db
    .select()
    .from(price)
    .where(
      and(
        eq(price.id, priceId),
        eq(price.merchantId, merchantId),
        eq(price.productId, productId),
      ),
    );
  if (!priceRow) throw new NotFoundError("Price not found for this product");

  const [row] = await db
    .update(product)
    .set({ defaultPriceId: priceId, updatedAt: new Date() })
    .where(and(eq(product.id, productId), eq(product.merchantId, merchantId)))
    .returning();
  if (!row) throw new Error("Failed to set default price");
  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "update",
    entityType: "product",
    entityId: row.id,
    payload: { defaultPriceId: priceId },
  });
  return row as ProductRow;
}

/**
 * Duplicate a product: create a copy with a unique slug, copy all of its
 * prices (preserving active flags), and point the copy's default price at the
 * copied equivalent of the source's default. Enforces merchant ownership on
 * the source and all writes (createProduct/createPrice validate ownership).
 */
export async function duplicateProduct(
  db: Database,
  merchantId: string,
  productId: string,
  actorEmail?: string,
): Promise<ProductRow> {
  const src = await getProduct(db, merchantId, productId);
  const baseName = `${src.name} (copy)`;
  const baseSlug = slugify(baseName);

  let copy: ProductRow | undefined;
  let slug = baseSlug;
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    try {
      copy = await createProduct(
        db,
        merchantId,
        {
          name: baseName,
          description: src.description ?? undefined,
          imageUrl: src.imageUrl ?? undefined,
          metadata: src.metadata,
          active: src.active,
          slug,
        },
        actorEmail,
      );
      break;
    } catch (error) {
      // createProduct rethrows slug collisions as ConflictError, so retry with a
      // suffixed slug until we find a free one.
      if (error instanceof ConflictError && attempt < 20) {
        slug = `${baseSlug}-${attempt + 1}`;
        continue;
      }
      throw error;
    }
  }
  if (!copy) throw new Error("Failed to duplicate product");

  const srcPrices = await listPricesForProduct(db, merchantId, productId);
  let newDefaultPriceId: string | null = null;
  for (const p of srcPrices) {
    const np = await createPrice(
      db,
      merchantId,
      {
        productId: copy.id,
        currency: p.currency,
        tokenSymbol: p.tokenSymbol,
        tokenDecimals: p.tokenDecimals,
        unitAmount: p.unitAmount,
        active: p.active,
      },
      actorEmail,
    );
    if (src.defaultPriceId === p.id) newDefaultPriceId = np.id;
  }

  // setDefaultPrice returns the product row with defaultPriceId populated; use
  // that as the final result so callers see the resolved default.
  let result = copy;
  if (newDefaultPriceId) {
    result = await setDefaultPrice(
      db,
      merchantId,
      copy.id,
      newDefaultPriceId,
      actorEmail,
    );
  }

  await recordAudit(db, {
    merchantId,
    actor: actorEmail ?? "system",
    action: "duplicate",
    entityType: "product",
    entityId: copy.id,
    payload: { sourceId: productId, sourceName: src.name },
  });
  return result;
}
