import { requireCurrentMerchant } from "@/server/context/merchant";
import { ProductForm } from "@/components/views/product-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "New product" };

export default async function NewProductPage() {
  const merchant = await requireCurrentMerchant();
  return <ProductForm mode="create" defaultCurrency={merchant.defaultCurrency} />;
}