import { and, eq, ilike } from "drizzle-orm";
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

export interface UpdateProductInput {
  name?: string;
  description?: string;
  imageUrl?: string;
  metadata?: Record<string, unknown>;
  active?: boolean;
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
