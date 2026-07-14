import { requireCurrentMerchant } from "@/server/context/merchant";
import { db } from "@/server/db/client";
import { listProductOptionsForBuilder } from "@/server/repositories/products";
import { fromBaseUnits } from "@/server/domain/amounts";
import {
  CheckoutBuilderView,
  type BuilderProductOption,
} from "@/components/views/checkout-builder-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "New checkout" };

export default async function NewCheckoutPage() {
  const merchant = await requireCurrentMerchant();
  const options = await listProductOptionsForBuilder(db, merchant.id);

  const productOptions: BuilderProductOption[] = options.map((p) => ({
    id: p.id,
    name: p.name,
    imageUrl: p.imageUrl,
    prices: p.prices.map((pr) => ({
      id: pr.id,
      amountDisplay: fromBaseUnits(pr.unitAmount, pr.tokenDecimals),
      unitAmount: pr.unitAmount.toString(),
      tokenSymbol: pr.tokenSymbol,
      tokenDecimals: pr.tokenDecimals,
      currency: pr.currency,
    })),
  }));

  return (
    <CheckoutBuilderView
      mode="create"
      productOptions={productOptions}
      defaultCurrency={merchant.defaultCurrency}
    />
  );
}