import Link from "next/link";
import { Plus, CreditCard, Activity } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { MetricCard } from "@/components/metric-card";
import { EmptyState } from "@/components/empty-state";
import { DataTableShell } from "@/components/data-table-shell";
import { buttonClasses } from "@/components/ui/button";

export const metadata = { title: "Overview" };

const recentColumns = ["Session", "Product", "Amount", "Status", "Created"];

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Overview"
        description="A snapshot of your merchant activity. Metrics below are illustrative only."
        actions={
          <>
            <Link href="/products" className={buttonClasses("secondary", "md")}>
              <Plus className="h-4 w-4" />
              Create product
            </Link>
            <Link href="/checkouts" className={buttonClasses("primary", "md")}>
              <Plus className="h-4 w-4" />
              Create checkout
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          label="Revenue (30d)"
          value="—"
          demo
          footer={<p className="text-xs text-muted">Placeholder</p>}
        />
        <MetricCard
          label="Checkout sessions"
          value="—"
          demo
          footer={<p className="text-xs text-muted">Placeholder</p>}
        />
        <MetricCard
          label="Conversion"
          value="—"
          demo
          footer={<p className="text-xs text-muted">Placeholder</p>}
        />
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Activity className="h-4 w-4 text-muted" />
            Recent payments
          </h2>
          <Link
            href="/payments"
            className="text-sm text-muted transition-colors hover:text-foreground"
          >
            View all
          </Link>
        </div>
        <DataTableShell columns={recentColumns}>
          <tr>
            <td colSpan={recentColumns.length} className="p-0">
              <EmptyState
                icon={<CreditCard className="h-5 w-5" />}
                title="No recent payments"
                description="Payment history will appear here once checkout sessions are implemented."
              />
            </td>
          </tr>
        </DataTableShell>
      </section>
    </div>
  );
}
