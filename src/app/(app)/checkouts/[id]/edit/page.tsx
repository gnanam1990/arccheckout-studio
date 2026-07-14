import { redirect } from "next/navigation";
import { db } from "@/server/db/client";
import { requireCurrentMerchant } from "@/server/context/merchant";
import { fromBaseUnits } from "@/server/domain/amounts";
import {
  getCheckoutSessionWithLines,
} from "@/server/repositories/checkout-sessions";
import { listProductOptionsForBuilder } from "@/server/repositories/products";
import { NotFoundError } from "@/server/domain/errors";
import {
  CheckoutBuilderView,
  type BuilderInitial,
  type BuilderProductOption,
} from "@/components/views/checkout-builder-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit checkout" };

export default async function EditCheckoutPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const merchant = await requireCurrentMerchant();

  let detail;
  try {
    detail = await getCheckoutSessionWithLines(db, merchant.id, id);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return (
        <div className="rounded-card-lg border border-dashed border-border bg-surface/50 px-6 py-14 text-center text-sm text-muted">
          Checkout not found.
        </div>
      );
    }
    throw error;
  }

  const { session, lines } = detail;

  // Only draft checkouts are editable. Opened/terminal sessions are immutable.
  if (session.state !== "draft") {
    redirect(`/checkouts/${id}`);
  }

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

  const decimals = lines[0]?.tokenDecimals ?? 6;

  const initial: BuilderInitial = {
    checkoutId: session.id,
    lines: lines.map((l) => ({
      productId: l.productId,
      priceId: l.priceId,
      quantity: l.quantity,
    })),
    discount: fromBaseUnits(session.discount, decimals),
    tax: fromBaseUnits(session.tax, decimals),
    customerEmail: session.customerEmail ?? "",
    customerName: session.customerName ?? "",
    successUrl: session.successUrl ?? "",
    cancelUrl: session.cancelUrl ?? "",
    paymentMemo: session.paymentMemo ?? "",
    expiresAt: session.expiresAt ? session.expiresAt.toISOString() : null,
  };

  return (
    <CheckoutBuilderView
      mode="edit"
      productOptions={productOptions}
      defaultCurrency={merchant.defaultCurrency}
      initial={initial}
    />
  );
}