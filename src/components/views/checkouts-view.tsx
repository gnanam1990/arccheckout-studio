"use client";

import * as React from "react";
import { Plus, ShoppingCart } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { CheckoutPreviewCard } from "@/components/checkout-preview-card";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";

function FieldShell({ label, value }: { label: string; value: string }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted">{label}</span>
      <div className="mt-1.5 flex h-10 items-center rounded-lg border border-border bg-surface-2 px-3 text-sm text-muted">
        {value}
      </div>
    </label>
  );
}

export function CheckoutsView() {
  const [createOpen, setCreateOpen] = React.useState(false);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Checkouts"
        description="Generate hosted, branded checkout pages tied to your products and prices."
        actions={
          <>
            <StatusBadge status="coming-soon">Coming later</StatusBadge>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create checkout
            </Button>
          </>
        }
      />

      <EmptyState
        icon={<ShoppingCart className="h-5 w-5" />}
        title="No hosted checkouts yet"
        description="Checkout pages you create will appear here. Hosted checkout delivery is part of an upcoming milestone."
      />

      {/* Checkout builder preview shell */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Checkout builder</h2>
          <StatusBadge status="demo">Preview shell</StatusBadge>
        </div>
        <div className="grid gap-6 rounded-card-lg border border-border bg-surface p-6 shadow-sm shadow-black/[0.02] lg:grid-cols-2">
          <div className="space-y-4">
            <FieldShell label="Merchant" value="Acme Store" />
            <FieldShell label="Product" value="Pro plan — monthly" />
            <FieldShell label="Amount (USDC)" value="12.00" />
            <FieldShell
              label="Success URL"
              value="https://example.com/success"
            />
            <p className="text-xs text-muted">
              The builder is a static preview. No checkout is created or
              persisted.
            </p>
          </div>
          <div className="flex items-center justify-center">
            <CheckoutPreviewCard
              merchantName="Acme Store"
              productName="Pro plan — monthly"
              amount="12.00"
            />
          </div>
        </div>
      </section>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create checkout"
        description="Hosted checkout creation is coming in a later milestone."
        footer={
          <Button variant="outline" onClick={() => setCreateOpen(false)}>
            Got it
          </Button>
        }
      >
        <p className="text-sm text-muted">
          ArcCheckout Studio does not yet create checkout sessions. This modal
          is a placeholder for the future checkout builder.
        </p>
      </Modal>
    </div>
  );
}
