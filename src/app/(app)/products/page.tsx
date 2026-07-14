import { requireCurrentMerchant } from "@/server/context/merchant";
import { listProductsPage } from "@/server/repositories/products";
import { db } from "@/server/db/client";
import { fromBaseUnits } from "@/server/domain/amounts";
import {
  ProductsView,
  type ProductListRow,
} from "@/components/views/products-view";
import {
  flattenSearchParams,
  parsePage,
  parseSort,
  parseStatus,
} from "@/lib/params";

export const dynamic = "force-dynamic";
export const metadata = { title: "Products" };

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const params = flattenSearchParams(sp);
  const merchant = await requireCurrentMerchant();

  const result = await listProductsPage(db, merchant.id, {
    search: params.q || undefined,
    status: parseStatus(params.status),
    sort: parseSort(params.sort),
    page: parsePage(params.page),
    pageSize: 10,
  });

  const items: ProductListRow[] = result.items.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    imageUrl: p.imageUrl,
    status: p.archived ? "archived" : p.active ? "active" : "inactive",
    defaultPriceDisplay: p.defaultPrice
      ? `${fromBaseUnits(p.defaultPrice.unitAmount, p.defaultPrice.tokenDecimals)} ${p.defaultPrice.tokenSymbol}`
      : null,
    updatedAt: p.updatedAt.toISOString(),
  }));

  return (
    <ProductsView
      items={items}
      total={result.total}
      page={result.page}
      pageSize={result.pageSize}
      searchParams={params}
    />
  );
}