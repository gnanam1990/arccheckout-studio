import { requireCurrentMerchant } from "@/server/context/merchant";
import { listCheckoutSessionsPage } from "@/server/repositories/checkout-sessions";
import { db } from "@/server/db/client";
import { fromBaseUnits } from "@/server/domain/amounts";
import {
  CheckoutsView,
  type CheckoutListRow,
} from "@/components/views/checkouts-view";
import {
  flattenSearchParams,
  parseCheckoutSort,
  parseCheckoutStatus,
  parsePage,
} from "@/lib/params";

export const dynamic = "force-dynamic";
export const metadata = { title: "Checkouts" };

export default async function CheckoutsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const params = flattenSearchParams(sp);
  const merchant = await requireCurrentMerchant();

  const result = await listCheckoutSessionsPage(db, merchant.id, {
    search: params.q || undefined,
    status: parseCheckoutStatus(params.status),
    sort: parseCheckoutSort(params.sort),
    page: parsePage(params.page),
    pageSize: 10,
  });

  const items: CheckoutListRow[] = result.items.map((c) => ({
    id: c.id,
    state: c.state,
    totalDisplay: fromBaseUnits(c.total, c.tokenDecimals),
    tokenSymbol: c.tokenSymbol,
    customer: c.customerEmail ?? c.customerName ?? null,
    productName: c.productName,
    publicUrl: c.publicToken ? `/checkout/${c.publicToken}` : null,
    createdAt: c.createdAt.toISOString(),
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
  }));

  return (
    <CheckoutsView
      items={items}
      total={result.total}
      page={result.page}
      pageSize={result.pageSize}
      searchParams={params}
    />
  );
}