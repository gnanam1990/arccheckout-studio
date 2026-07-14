import { db } from "@/server/db/client";
import { loadPublicCheckout } from "@/server/repositories/checkout-sessions";
import { PublicCheckoutView } from "@/components/views/public-checkout-view";
import {
  PublicCheckoutNotFound,
  PublicCheckoutState,
} from "@/components/views/public-checkout-state";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const checkout = await loadPublicCheckout(db, token);
  if (!checkout) return { title: "Checkout not found" };
  return { title: `Pay ${checkout.merchantName}` };
}

export default async function PublicCheckoutPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const checkout = await loadPublicCheckout(db, token);

  if (!checkout) {
    return <PublicCheckoutNotFound />;
  }

  if (checkout.state !== "open") {
    return (
      <PublicCheckoutState state={checkout.state} merchantName={checkout.merchantName} />
    );
  }

  return (
    <PublicCheckoutView
      merchantName={checkout.merchantName}
      merchantLogoUrl={checkout.merchantLogoUrl}
      brandColor={checkout.brandColor}
      supportEmail={checkout.supportEmail}
      lines={checkout.lines.map((l) => ({
        productName: l.productName,
        productDescription: l.productDescription,
        productImageUrl: l.productImageUrl,
        unitAmountDisplay: l.unitAmountDisplay,
        tokenSymbol: l.tokenSymbol,
        quantity: l.quantity,
        lineTotalDisplay: l.lineTotalDisplay,
      }))}
      subtotalDisplay={checkout.subtotalDisplay}
      discountDisplay={checkout.discountDisplay}
      taxDisplay={checkout.taxDisplay}
      totalDisplay={checkout.totalDisplay}
      tokenSymbol={checkout.tokenSymbol}
      customerEmail={checkout.customerEmail}
      expiresAt={checkout.expiresAt}
      paymentMemo={checkout.paymentMemo}
      arcNetwork={checkout.arcNetwork}
    />
  );
}