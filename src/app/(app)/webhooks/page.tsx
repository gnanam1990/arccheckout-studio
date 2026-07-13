import { Plus, Webhook } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";

export const metadata = { title: "Webhooks" };

const upcomingEvents = [
  "checkout.session.created",
  "checkout.session.expired",
  "payment.succeeded",
  "payment.failed",
];

export default function WebhooksPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Webhooks"
        description="Receive event notifications when checkout sessions and payments change state."
        actions={
          <>
            <StatusBadge status="coming-soon">Coming later</StatusBadge>
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-accent-fg opacity-50"
            >
              <Plus className="h-4 w-4" />
              Add endpoint
            </button>
          </>
        }
      />

      <EmptyState
        icon={<Webhook className="h-5 w-5" />}
        title="No webhook endpoints configured"
        description="Register HTTP endpoints to receive signed event payloads about your checkout sessions and payments."
      />

      <section className="rounded-card-lg border border-border bg-surface p-6 shadow-sm shadow-black/[0.02]">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Webhook className="h-4 w-4 text-muted" />
          Future event delivery
        </h2>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          ArcCheckout Studio will deliver signed webhook events to your
          endpoints as activities happen. Endpoint management and event delivery
          are planned for a later milestone — no endpoints are contacted by this
          build.
        </p>
        <p className="mt-4 text-xs font-medium uppercase tracking-wide text-muted">
          Planned events
        </p>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {upcomingEvents.map((event) => (
            <li
              key={event}
              className="rounded-lg border border-border bg-surface-2 px-3 py-2 font-mono text-xs text-foreground"
            >
              {event}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
