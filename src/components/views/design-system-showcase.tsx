"use client";

import * as React from "react";
import { AlertTriangle, Package, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { MetricCard } from "@/components/metric-card";
import { ProductCard } from "@/components/product-card";
import { CheckoutPreviewCard } from "@/components/checkout-preview-card";
import { EmptyState } from "@/components/empty-state";
import { LoadingState } from "@/components/loading-state";
import { ErrorState } from "@/components/error-state";
import { Modal } from "@/components/modal";
import { Drawer } from "@/components/drawer";
import { NetworkStatusChip } from "@/components/network-status-chip";
import { useToast } from "@/components/toast";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {description ? (
          <p className="mt-1 text-sm text-muted">{description}</p>
        ) : null}
      </div>
      <div className="rounded-card-lg border border-border bg-surface p-6 shadow-sm shadow-black/[0.02]">
        {children}
      </div>
    </section>
  );
}

const swatches = [
  { name: "accent", className: "bg-accent" },
  { name: "background", className: "bg-background border border-border" },
  { name: "surface", className: "bg-surface border border-border" },
  { name: "surface-2", className: "bg-surface-2 border border-border" },
  { name: "border", className: "bg-border" },
  { name: "success", className: "bg-success" },
  { name: "warning", className: "bg-warning" },
  { name: "danger", className: "bg-danger" },
];

const badgeVariants = [
  { status: "active", label: "Active" },
  { status: "succeeded", label: "Succeeded" },
  { status: "pending", label: "Pending" },
  { status: "failed", label: "Failed" },
  { status: "demo", label: "Demo data" },
  { status: "draft", label: "Draft" },
  { status: "coming-soon", label: "Coming later" },
] as const;

export function DesignSystemShowcase() {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const { toast } = useToast();

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Design system</h1>
        <p className="mt-1 text-sm text-muted">
          The visual foundation for ArcCheckout Studio — tokens, components, and
          interactive states.
        </p>
      </div>

      <Section
        title="Typography"
        description="Geist Sans for UI, Geist Mono for numeric and code."
      >
        <p className="text-4xl font-semibold tracking-tight">Display 4xl</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight">
          Heading 2xl
        </p>
        <p className="mt-2 text-base text-foreground">
          Body — restrained, neutral surfaces with a violet accent.
        </p>
        <p className="mt-2 font-mono text-sm text-muted">
          font-mono · 24.00 USDC · session_abc123
        </p>
      </Section>

      <Section
        title="Colors"
        description="Theme-aware tokens. Toggle the theme to compare."
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {swatches.map((sw) => (
            <div key={sw.name} className="space-y-2">
              <div className={`h-16 rounded-card ${sw.className}`} />
              <p className="font-mono text-xs text-muted">{sw.name}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Buttons" description="Variants and sizes.">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="primary" size="sm">
            Small
          </Button>
          <Button variant="primary" size="md">
            Medium
          </Button>
          <Button variant="primary" size="lg">
            Large
          </Button>
        </div>
      </Section>

      <Section
        title="Badges"
        description="StatusBadge variants used across the app."
      >
        <div className="flex flex-wrap items-center gap-3">
          {badgeVariants.map((b) => (
            <StatusBadge key={b.label} status={b.status}>
              {b.label}
            </StatusBadge>
          ))}
        </div>
        <div className="mt-4">
          <NetworkStatusChip />
        </div>
      </Section>

      <Section
        title="Cards"
        description="Metric, product, and checkout preview cards."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricCard label="Revenue (30d)" value="1,240.00" demo />
          <ProductCard
            name="Pro plan"
            description="Monthly subscription to the Pro tier."
            price="12.00"
            status="active"
            statusLabel="Active"
          />
          <div className="flex items-center justify-center">
            <CheckoutPreviewCard amount="12.00" />
          </div>
        </div>
      </Section>

      <Section
        title="Empty, loading, and error states"
        description="Consistent states for every list surface."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <EmptyState
            icon={<Package className="h-5 w-5" />}
            title="Nothing here yet"
            description="This is how empty surfaces look."
          />
          <LoadingState label="Loading…" />
          <ErrorState
            title="Could not load"
            description="This is how error surfaces look."
            retry={
              <Button variant="outline" size="sm">
                Try again
              </Button>
            }
          />
        </div>
      </Section>

      <Section
        title="Modal, drawer, and toast"
        description="Interactive overlays. Each opens on demand."
      >
        <div className="flex flex-wrap gap-3">
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            <AlertTriangle className="h-4 w-4" />
            Open modal
          </Button>
          <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
            Open drawer
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast({
                title: "Event delivered",
                description: "checkout.session.created was sent.",
                variant: "success",
              })
            }
          >
            <Sparkles className="h-4 w-4" />
            Show toast
          </Button>
        </div>

        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Confirm action"
          description="This is a modal dialog example."
          footer={
            <>
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => setModalOpen(false)}>
                Confirm
              </Button>
            </>
          }
        >
          <p className="text-sm text-muted">
            Modals are used for focused, blocking interactions such as
            confirmations and short forms.
          </p>
        </Modal>

        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title="Drawer example"
        >
          <div className="p-4">
            <p className="text-sm text-muted">
              Drawers slide in from a side and are used for navigation and
              secondary panels.
            </p>
          </div>
        </Drawer>
      </Section>
    </div>
  );
}
