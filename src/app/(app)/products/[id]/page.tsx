import { db } from "@/server/db/client";
import { requireCurrentMerchant } from "@/server/context/merchant";
import { fromBaseUnits } from "@/server/domain/amounts";
import { getProduct } from "@/server/repositories/products";
import { listPricesForProduct } from "@/server/repositories/prices";
import { NotFoundError } from "@/server/domain/errors";
import {
  ProductDetailView,
  type PriceRow,
} from "@/components/views/product-detail-view";
import { ProductNotFound } from "@/components/views/product-not-found";

export const dynamic = "force-dynamic";

function stringifyMetadata(metadata: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (value === null || value === undefined) continue;
    out[key] = typeof value === "string" ? value : String(value);
  }
  return out;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const merchant = await requireCurrentMerchant();
    const product = await getProduct(db, merchant.id, id);
    return { title: product.name };
  } catch {
    return { title: "Product not found" };
  }
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const merchant = await requireCurrentMerchant();

  let product;
  try {
    product = await getProduct(db, merchant.id, id);
  } catch (error) {
    if (error instanceof NotFoundError) return <ProductNotFound />;
    throw error;
  }

  const priceRows = await listPricesForProduct(db, merchant.id, id);

  const prices: PriceRow[] = priceRows
    .map((p) => ({
      id: p.id,
      amountDisplay: `${fromBaseUnits(p.unitAmount, p.tokenDecimals)} ${p.tokenSymbol}`,
      currency: p.currency,
      tokenSymbol: p.tokenSymbol,
      tokenDecimals: p.tokenDecimals,
      active: p.active,
      locked: p.locked,
      isDefault: p.id === product.defaultPriceId,
      createdAt: p.createdAt.toISOString(),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <ProductDetailView
      product={{
        id: product.id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        imageUrl: product.imageUrl,
        status: product.archived
          ? "archived"
          : product.active
            ? "active"
            : "inactive",
        metadata: stringifyMetadata(product.metadata),
        createdAt: product.createdAt.toISOString(),
        updatedAt: product.updatedAt.toISOString(),
      }}
      prices={prices}
    />
  );
}