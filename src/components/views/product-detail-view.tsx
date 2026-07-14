"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Check,
  Copy,
  Lock,
  Pencil,
  Plus,
  Star,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { ImagePreview } from "@/components/views/image-preview";
import { ConfirmationSheet } from "@/components/confirmation-sheet";
import { useToast } from "@/components/toast";
import {
  activateProductAction,
  archiveProductAction,
  deactivateProductAction,
  duplicateProductAction,
  setDefaultPriceAction,
  unarchiveProductAction,
} from "@/server/actions/products";
import {
  activatePriceAction,
  deactivatePriceAction,
} from "@/server/actions/prices";

export interface PriceRow {
  id: string;
  amountDisplay: string;
  currency: string;
  tokenSymbol: string;
  tokenDecimals: number;
  active: boolean;
  locked: boolean;
  isDefault: boolean;
  createdAt: string;
}

export interface ProductDetailViewProps {
  product: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    status: "active" | "inactive" | "archived";
    metadata: Record<string, string>;
    createdAt: string;
    updatedAt: string;
  };
  prices: PriceRow[];
}

type PendingAction =
  | { kind: "archive" }
  | { kind: "deactivate" }
  | { kind: "unarchive" }
  | { kind: "deactivatePrice"; priceId: string }
  | null;

export function ProductDetailView({ product, prices }: ProductDetailViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = React.useState<PendingAction>(null);

  const [optimisticPrices, updateOptimisticPrice] = React.useOptimistic(
    prices,
    (state, { id, active }: { id: string; active: boolean }) =>
      state.map((p) => (p.id === id ? { ...p, active } : p)),
  );

  function toggleProductActive() {
    const wantActive = product.status !== "active";
    if (wantActive) {
      React.startTransition(async () => {
        const result = await activateProductAction(product.id);
        finish(result, "Product activated");
      });
    } else {
      setPending({ kind: "deactivate" });
    }
  }

  function togglePriceActive(price: PriceRow) {
    if (price.locked) return;
    if (price.active) {
      setPending({ kind: "deactivatePrice", priceId: price.id });
      return;
    }
    React.startTransition(async () => {
      updateOptimisticPrice({ id: price.id, active: true });
      const result = await activatePriceAction(price.id);
      if (result.ok) {
        toast({ title: "Price activated", variant: "success" });
      } else {
        toast({ title: "Action failed", description: result.error, variant: "error" });
      }
      router.refresh();
    });
  }

  function finish(
    result: { ok: boolean; error?: string },
    successTitle: string,
  ) {
    if (result.ok) {
      toast({ title: successTitle, variant: "success" });
    } else {
      toast({ title: "Action failed", description: result.error, variant: "error" });
    }
    router.refresh();
  }

  function confirmAction() {
    const action = pending;
    setPending(null);
    if (!action) return;
    if (action.kind === "archive") {
      React.startTransition(async () => {
        const result = await archiveProductAction(product.id);
        finish(result, "Product archived");
      });
    } else if (action.kind === "deactivate") {
      React.startTransition(async () => {
        const result = await deactivateProductAction(product.id);
        finish(result, "Product deactivated");
      });
    } else if (action.kind === "unarchive") {
      React.startTransition(async () => {
        const result = await unarchiveProductAction(product.id);
        finish(result, "Product restored");
      });
    } else if (action.kind === "deactivatePrice") {
      React.startTransition(async () => {
        updateOptimisticPrice({ id: action.priceId, active: false });
        const result = await deactivatePriceAction(action.priceId);
        if (result.ok) {
          toast({ title: "Price deactivated", variant: "success" });
        } else {
          toast({ title: "Action failed", description: result.error, variant: "error" });
        }
        router.refresh();
      });
    }
  }

  async function duplicate() {
    const result = await duplicateProductAction(product.id);
    if (result.ok) {
      toast({ title: "Product duplicated", variant: "success" });
      router.push(`/products/${result.data.id}`);
    } else {
      toast({ title: "Duplication failed", description: result.error, variant: "error" });
    }
  }

  async function setDefault(priceId: string) {
    const result = await setDefaultPriceAction({ productId: product.id, priceId });
    if (result.ok) {
      toast({ title: "Default price updated", variant: "success" });
    } else {
      toast({ title: "Could not set default", description: result.error, variant: "error" });
    }
    router.refresh();
  }

  const confirmConfig = (() => {
    if (pending?.kind === "archive") {
      return {
        title: "Archive product?",
        description: `“${product.name}” will be hidden from new checkouts. You can restore it later.`,
        confirmLabel: "Archive",
        destructive: true,
      };
    }
    if (pending?.kind === "deactivate") {
      return {
        title: "Deactivate product?",
        description: `“${product.name}” will be paused. You can reactivate it later.`,
        confirmLabel: "Deactivate",
        destructive: true,
      };
    }
    if (pending?.kind === "unarchive") {
      return {
        title: "Restore product?",
        description: `“${product.name}” will return to your catalogue.`,
        confirmLabel: "Restore",
        destructive: false,
      };
    }
    if (pending?.kind === "deactivatePrice") {
      return {
        title: "Deactivate price?",
        description: "This price will no longer be available for new checkouts.",
        confirmLabel: "Deactivate",
        destructive: true,
      };
    }
    return { title: "Confirm", description: "", confirmLabel: "Confirm", destructive: false };
  })();

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to products
        </Link>
      </div>

      <PageHeader
        title={product.name}
        description={product.slug}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/products/${product.id}/edit`} className={buttonClasses("outline", "md")}>
              <Pencil className="h-4 w-4" />
              Edit
            </Link>
            <Button variant="ghost" onClick={duplicate}>
              <Copy className="h-4 w-4" />
              Duplicate
            </Button>
            {product.status === "archived" ? (
              <Button
                variant="outline"
                onClick={() => setPending({ kind: "unarchive" })}
              >
                <ArchiveRestore className="h-4 w-4" />
                Restore
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={toggleProductActive}>
                  {product.status === "active" ? "Deactivate" : "Activate"}
                </Button>
                <Button
                  variant="danger"
                  onClick={() => setPending({ kind: "archive" })}
                >
                  <Archive className="h-4 w-4" />
                  Archive
                </Button>
              </>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="space-y-4 rounded-card-lg border border-border bg-surface p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center gap-2">
            <StatusBadge status={badgeStatus(product.status)}>
              {labelFor(product.status)}
            </StatusBadge>
            <span className="text-sm text-muted">
              Updated {formatDate(product.updatedAt)}
            </span>
          </div>
          <div className="flex flex-col gap-6 sm:flex-row">
            <ImagePreview
              url={product.imageUrl}
              alt={product.name}
              className="h-32 w-32 shrink-0"
            />
            <div className="min-w-0 space-y-2">
              <h2 className="text-base font-semibold text-foreground">Description</h2>
              {product.description ? (
                <p className="text-sm leading-relaxed text-foreground">
                  {product.description}
                </p>
              ) : (
                <p className="text-sm text-muted">No description provided.</p>
              )}
            </div>
          </div>
          {Object.keys(product.metadata).length > 0 ? (
            <div className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">Metadata</h2>
              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(product.metadata).map(([key, value]) => (
                  <div
                    key={key}
                    className="rounded-lg border border-border bg-surface-2 px-3 py-2"
                  >
                    <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                      {key}
                    </dt>
                    <dd className="mt-0.5 text-sm text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </section>

        <aside className="space-y-4 rounded-card-lg border border-border bg-surface p-6 shadow-sm">
          <h2 className="text-base font-semibold text-foreground">Summary</h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted">Slug</dt>
              <dd className="font-medium text-foreground">{product.slug}</dd>
            </div>
            <div>
              <dt className="text-muted">Created</dt>
              <dd className="font-medium text-foreground">
                {formatDate(product.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Prices</dt>
              <dd className="font-medium text-foreground">{prices.length}</dd>
            </div>
            <div>
              <dt className="text-muted">Default price</dt>
              <dd className="font-medium text-foreground">
                {prices.find((p) => p.isDefault)?.amountDisplay ?? "Not set"}
              </dd>
            </div>
          </dl>
        </aside>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Prices</h2>
            <p className="text-sm text-muted">
              One-time prices in integer base units. Prices used by an opened
              checkout are immutable.
            </p>
          </div>
          <Link
            href={`/products/${product.id}/prices/new`}
            className={buttonClasses("primary", "md")}
          >
            <Plus className="h-4 w-4" />
            Add price
          </Link>
        </div>

        {optimisticPrices.length === 0 ? (
          <div className="rounded-card border border-dashed border-border bg-surface/50 px-6 py-10 text-center">
            <p className="text-sm text-muted">
              No prices yet. Add the first price to start selling this product.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-card border border-border bg-surface shadow-sm shadow-black/[0.02]">
            <div className="arc-scroll overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-2/60">
                    {["Amount", "Token", "Status", "Created", ""].map((col, i) => (
                      <th
                        key={col || i}
                        scope="col"
                        className={[
                          "px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted",
                          i === 4 ? "text-right" : "",
                        ].join(" ")}
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {optimisticPrices.map((price) => (
                    <tr
                      key={price.id}
                      className="border-b border-border last:border-0 transition-colors hover:bg-surface-2/40"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">
                            {price.amountDisplay}
                          </span>
                          {price.isDefault ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
                              <Star className="h-3 w-3" />
                              Default
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {price.tokenSymbol} · {price.currency} · {price.tokenDecimals} dp
                      </td>
                      <td className="px-4 py-3">
                        {price.locked ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-xs font-medium text-muted">
                            <Lock className="h-3 w-3" />
                            In use
                          </span>
                        ) : price.active ? (
                          <StatusBadge status="active">Active</StatusBadge>
                        ) : (
                          <StatusBadge status="draft">Inactive</StatusBadge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {formatDate(price.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {!price.isDefault ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDefault(price.id)}
                            >
                              Set default
                            </Button>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 text-xs text-muted">
                              <Check className="h-3 w-3" />
                              Default
                            </span>
                          )}
                          {!price.locked ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => togglePriceActive(price)}
                            >
                              {price.active ? "Deactivate" : "Activate"}
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <ConfirmationSheet
        open={pending !== null}
        onClose={() => setPending(null)}
        onConfirm={confirmAction}
        destructive={confirmConfig.destructive}
        title={confirmConfig.title}
        description={confirmConfig.description}
        confirmLabel={confirmConfig.confirmLabel}
      />
    </div>
  );
}

function badgeStatus(status: ProductDetailViewProps["product"]["status"]) {
  if (status === "active") return "active" as const;
  if (status === "archived") return "neutral" as const;
  return "draft" as const;
}

function labelFor(status: ProductDetailViewProps["product"]["status"]) {
  if (status === "active") return "Active";
  if (status === "archived") return "Archived";
  return "Inactive";
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}