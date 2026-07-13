import { CreditCard } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { DataTableShell } from "@/components/data-table-shell";

export const metadata = { title: "Payments" };

const filters = ["All", "Succeeded", "Pending", "Failed"] as const;
const columns = [
  "Session",
  "Product",
  "Amount",
  "Status",
  "Network",
  "Created",
];

export default function PaymentsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Payments"
        description="Payment session history. No onchain data is displayed — settlement is a later milestone."
        actions={<StatusBadge status="coming-soon">Coming later</StatusBadge>}
      />

      {/* Status filters — presentational shell; disabled while there is no data. */}
      <div
        role="group"
        aria-label="Filter payments by status"
        className="flex flex-wrap items-center gap-2"
      >
        {filters.map((filter) => (
          <button
            key={filter}
            type="button"
            disabled
            className="inline-flex items-center rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-muted opacity-70"
          >
            {filter}
          </button>
        ))}
        <span className="ml-1 text-xs text-muted">
          Filters activate once payment history is available.
        </span>
      </div>

      <DataTableShell columns={columns}>
        <tr>
          <td colSpan={columns.length} className="p-0">
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="No payment history yet"
              description="ArcCheckout Studio does not show synthetic onchain data. Real payment history will appear here once checkout sessions settle on Arc Testnet."
            />
          </td>
        </tr>
      </DataTableShell>
    </div>
  );
}
