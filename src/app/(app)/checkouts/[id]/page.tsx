import { db } from "@/server/db/client";
import { requireCurrentMerchant } from "@/server/context/merchant";
import { fromBaseUnits } from "@/server/domain/amounts";
import {
  getCheckoutSessionWithLines,
  type CheckoutDetailLine,
} from "@/server/repositories/checkout-sessions";
import { NotFoundError } from "@/server/domain/errors";
import {
  CheckoutDetailView,
  type DetailLine,
} from "@/components/views/checkout-detail-view";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const merchant = await requireCurrentMerchant();
    const { session } = await getCheckoutSessionWithLines(db, merchant.id, id);
    return { title: `Checkout · ${fromBaseUnits(session.total, 6)}` };
  } catch {
    return { title: "Checkout not found" };
  }
}

export default async function CheckoutDetailPage({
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
  const firstLine = lines[0];
  const decimals = firstLine?.tokenDecimals ?? 6;
  const tokenSymbol = firstLine?.tokenSymbol ?? "";

  const detailLines: DetailLine[] = lines.map((l: CheckoutDetailLine) => ({
    id: l.id,
    productName: l.productName,
    productDescription: l.productDescription,
    productImageUrl: l.productImageUrl,
    unitAmountDisplay: fromBaseUnits(l.unitAmount, l.tokenDecimals),
    tokenSymbol: l.tokenSymbol,
    tokenDecimals: l.tokenDecimals,
    currency: l.currency,
    quantity: l.quantity,
    lineTotalDisplay: fromBaseUnits(l.lineTotal, l.tokenDecimals),
  }));

  return (
    <CheckoutDetailView
      checkout={{
        id: session.id,
        state: session.state,
        publicUrl: session.publicToken ? `/checkout/${session.publicToken}` : null,
        customerEmail: session.customerEmail,
        customerName: session.customerName,
        subtotalDisplay: fromBaseUnits(session.subtotal, decimals),
        discountDisplay: fromBaseUnits(session.discount, decimals),
        taxDisplay: fromBaseUnits(session.tax, decimals),
        totalDisplay: fromBaseUnits(session.total, decimals),
        tokenSymbol,
        currency: firstLine?.currency ?? "",
        successUrl: session.successUrl,
        cancelUrl: session.cancelUrl,
        paymentMemo: session.paymentMemo,
        expiresAt: session.expiresAt ? session.expiresAt.toISOString() : null,
        createdAt: session.createdAt.toISOString(),
        openedAt: session.openedAt ? session.openedAt.toISOString() : null,
      }}
      lines={detailLines}
    />
  );
}