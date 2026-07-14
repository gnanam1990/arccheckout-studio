import { db } from "@/server/db/client";
import { requireCurrentMerchant } from "@/server/context/merchant";
import { getProduct } from "@/server/repositories/products";
import { NotFoundError } from "@/server/domain/errors";
import { ProductForm } from "@/components/views/product-form";
import { ProductNotFound } from "@/components/views/product-not-found";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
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
    <ProductForm
      mode="edit"
      defaultCurrency={merchant.defaultCurrency}
      product={{
        id: product.id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        imageUrl: product.imageUrl,
        active: product.active,
        metadata: product.metadata,
      }}
    />
  );
}