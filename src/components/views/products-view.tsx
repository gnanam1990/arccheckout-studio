"use client";

import * as React from "react";
import { Package, Plus, Search, SlidersHorizontal } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";

export function ProductsView() {
  const [addOpen, setAddOpen] = React.useState(false);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Products"
        description="Define products and stablecoin prices for your checkout flows."
        actions={
          <>
            <StatusBadge status="coming-soon">Coming later</StatusBadge>
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" />
              Add product
            </Button>
          </>
        }
      />

      {/* Search & filter shell */}
      <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-3 shadow-sm shadow-black/[0.02] sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            placeholder="Search products…"
            aria-label="Search products"
            className="h-10 w-full rounded-lg border border-border bg-surface-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          />
        </div>
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-muted" />
          <select
            aria-label="Filter products"
            defaultValue="all"
            className="h-10 rounded-lg border border-border bg-surface-2 px-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>

      <EmptyState
        icon={<Package className="h-5 w-5" />}
        title="Your product catalogue is empty"
        description="Products you create will appear here. Catalogue creation is part of an upcoming milestone."
        action={
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Add product
          </Button>
        }
      />

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add product"
        description="Product creation is coming in a later milestone."
        footer={
          <Button variant="outline" onClick={() => setAddOpen(false)}>
            Got it
          </Button>
        }
      >
        <p className="text-sm text-muted">
          ArcCheckout Studio does not yet create products or persist data. This
          modal is a placeholder for the future product editor.
        </p>
      </Modal>
    </div>
  );
}
