import { db } from "@/server/db/client";
import { requireCurrentMerchant } from "@/server/context/merchant";
import { getProduct } from "@/server/repositories/products";
import { NotFoundError } from "@/server/domain/errors";
import { PriceForm } from "@/components/views/price-form";
import { ProductNotFound } from "@/components/views/product-not-found";

export const dynamic = "force-dynamic";
export const metadata = { title: "New price" };

export default async function NewPricePage({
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

  return (
    <PriceForm
      productId={product.id}
      productSlug={product.slug}
      defaultCurrency={merchant.defaultCurrency}
    />
  );
}