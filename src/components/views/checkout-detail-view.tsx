"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  Eye,
  Lock,
  Pencil,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { ImagePreview } from "@/components/views/image-preview";
import { ConfirmationSheet } from "@/components/confirmation-sheet";
import { useToast } from "@/components/toast";
import {
  cancelCheckoutAction,
  copyCheckoutLinkAction,
  duplicateCheckoutAction,
  expireCheckoutAction,
  openCheckoutAction,
  previewCheckoutAction,
  reopenDraftAction,
} from "@/server/actions/checkouts";
import type { CheckoutSessionState as CheckoutState } from "@/server/db/schema/enums";

export interface DetailLine {
  id: string;
  productName: string;
  productDescription: string | null;
  productImageUrl: string | null;
  unitAmountDisplay: string;
  tokenSymbol: string;
  tokenDecimals: number;
  currency: string;
  quantity: number;
  lineTotalDisplay: string;
}

export interface CheckoutDetailViewProps {
  checkout: {
    id: string;
    state: CheckoutState;
    publicUrl: string | null;
    customerEmail: string | null;
    customerName: string | null;
    subtotalDisplay: string;
    discountDisplay: string;
    taxDisplay: string;
    totalDisplay: string;
    tokenSymbol: string;
    currency: string;
    successUrl: string | null;
    cancelUrl: string | null;
    paymentMemo: string | null;
    expiresAt: string | null;
    createdAt: string;
    openedAt: string | null;
  };
  lines: DetailLine[];
}

type PendingAction =
  | { kind: "cancel" }
  | { kind: "expire" }
  | null;

export function CheckoutDetailView({ checkout, lines }: CheckoutDetailViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [, startTransition] = React.useTransition();
  const [pending, setPending] = React.useState<PendingAction>(null);

  const isDraft = checkout.state === "draft";
  const isOpen = checkout.state === "open";

  async function copyLink() {
    if (!checkout.publicUrl) {
      toast({ title: "Link unavailable", variant: "error" });
      return;
    }
    const url = `${window.location.origin}${checkout.publicUrl}`;
    try {
      await navigator.clipboard.writeText(url);
      await copyCheckoutLinkAction(checkout.id);
      toast({ title: "Checkout link copied", description: url, variant: "success" });
    } catch {
      toast({ title: "Could not copy link", variant: "error" });
    }
  }

  async function openCheckout() {
    const result = await openCheckoutAction(checkout.id);
    if (result.ok) {
      const url = `${window.location.origin}/checkout/${result.data.publicToken}`;
      toast({ title: "Checkout opened", description: url, variant: "success" });
    } else {
      toast({ title: "Could not open checkout", description: result.error, variant: "error" });
    }
    router.refresh();
  }

  async function previewCheckout() {
    await previewCheckoutAction(checkout.id);
    if (checkout.publicUrl) {
      window.open(checkout.publicUrl, "_blank", "noopener,noreferrer");
    } else {
      toast({ title: "Preview recorded", variant: "success" });
    }
  }

  async function runDuplicate() {
    const result = await duplicateCheckoutAction(checkout.id);
    if (result.ok) {
      toast({ title: "Checkout duplicated", variant: "success" });
      router.push(`/checkouts/${result.data.id}`);
    } else {
      toast({ title: "Duplication failed", description: result.error, variant: "error" });
    }
  }

  async function runReopen() {
    const result = await reopenDraftAction(checkout.id);
    if (result.ok) toast({ title: "Re-opened as draft", variant: "success" });
    else toast({ title: "Could not re-open", description: result.error, variant: "error" });
    router.refresh();
  }

  async function runCancel() {
    setPending(null);
    startTransition(async () => {
      const result = await cancelCheckoutAction(checkout.id);
      if (result.ok) toast({ title: "Checkout cancelled", variant: "success" });
      else toast({ title: "Cancel failed", description: result.error, variant: "error" });
      router.refresh();
    });
  }

  async function runExpire() {
    setPending(null);
    startTransition(async () => {
      const result = await expireCheckoutAction(checkout.id);
      if (result.ok) toast({ title: "Checkout expired", variant: "success" });
      else toast({ title: "Expire failed", description: result.error, variant: "error" });
      router.refresh();
    });
  }

  const confirm = pending;
  const onConfirm = confirm?.kind === "cancel" ? runCancel : runExpire;

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/checkouts"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to checkouts
        </Link>
      </div>

      <PageHeader
        title="Checkout"
        description={labelFor(checkout.state)}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={badgeStatus(checkout.state)}>
              {labelFor(checkout.state)}
            </StatusBadge>
            {isDraft ? (
              <Link
                href={`/checkouts/${checkout.id}/edit`}
                className={buttonClasses("outline", "md")}
              >
                <Pencil className="h-4 w-4" />
                Edit
              </Link>
            ) : null}
            {isDraft ? (
              <Button variant="primary" onClick={openCheckout}>
                <ExternalLink className="h-4 w-4" />
                Open checkout
              </Button>
            ) : null}
            <Button variant="ghost" onClick={runDuplicate}>
              <Copy className="h-4 w-4" />
              Duplicate
            </Button>
            {isOpen ? (
              <>
                <Button variant="ghost" onClick={runReopen} title="Re-open as draft">
                  <RotateCcw className="h-4 w-4" />
                  Re-open draft
                </Button>
                <Button variant="ghost" onClick={previewCheckout}>
                  <Eye className="h-4 w-4" />
                  Preview
                </Button>
                <Button variant="outline" onClick={() => setPending({ kind: "cancel" })}>
                  <XCircle className="h-4 w-4" />
                  Cancel
                </Button>
                <Button variant="danger" onClick={() => setPending({ kind: "expire" })}>
                  <Trash2 className="h-4 w-4" />
                  Expire
                </Button>
              </>
            ) : null}
            {!isDraft && checkout.publicUrl ? (
              <>
                <Button variant="ghost" onClick={copyLink}>
                  <Copy className="h-4 w-4" />
                  Copy link
                </Button>
                <Button variant="ghost" onClick={previewCheckout}>
                  <Eye className="h-4 w-4" />
                  Preview
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="space-y-4 rounded-card-lg border border-border bg-surface p-6 shadow-sm lg:col-span-2">
          <h2 className="text-base font-semibold text-foreground">Line items</h2>
          {lines.length === 0 ? (
            <p className="text-sm text-muted">This checkout has no line items.</p>
          ) : (
            <div className="overflow-hidden rounded-card border border-border">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-2/60">
                    {["Product", "Price", "Qty", "Line total"].map((col) => (
                      <th
                        key={col}
                        scope="col"
                        className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => (
                    <tr key={line.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ImagePreview
                            url={line.productImageUrl}
                            alt={line.productName}
                            className="h-9 w-9 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              {line.productName}
                            </p>
                            <p className="text-xs text-muted">
                              {line.tokenSymbol} · {line.currency}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {line.unitAmountDisplay} {line.tokenSymbol}
                      </td>
                      <td className="px-4 py-3 text-muted">{line.quantity}</td>
                      <td className="px-4 py-3 font-medium text-foreground">
                        {line.lineTotalDisplay} {line.tokenSymbol}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="space-y-4 rounded-card-lg border border-border bg-surface p-6 shadow-sm">
          <h2 className="text-base font-semibold text-foreground">Summary</h2>
          <dl className="space-y-2 text-sm">
            <Row label="Subtotal" value={`${checkout.subtotalDisplay} ${checkout.tokenSymbol}`} />
            <Row
              label="Discount"
              value={
                checkout.discountDisplay === "0"
                  ? "—"
                  : `−${checkout.discountDisplay} ${checkout.tokenSymbol}`
              }
            />
            <Row
              label="Tax"
              value={
                checkout.taxDisplay === "0"
                  ? "—"
                  : `${checkout.taxDisplay} ${checkout.tokenSymbol}`
              }
            />
            <div className="flex items-center justify-between border-t border-border pt-2">
              <dt className="text-sm font-semibold">Total</dt>
              <dd className="text-base font-semibold text-foreground">
                {checkout.totalDisplay} {checkout.tokenSymbol}
              </dd>
            </div>
          </dl>
          <hr className="border-border" />
          <dl className="space-y-2 text-sm">
            <Row label="Customer" value={checkout.customerEmail ?? "—"} />
            <Row label="Customer name" value={checkout.customerName ?? "—"} />
            <Row label="Expires" value={checkout.expiresAt ? formatDateTime(checkout.expiresAt) : "—"} />
            <Row label="Created" value={formatDate(checkout.createdAt)} />
            <Row label="Opened" value={checkout.openedAt ? formatDateTime(checkout.openedAt) : "—"} />
            <Row label="Success URL" value={checkout.successUrl ?? "—"} />
            <Row label="Cancel URL" value={checkout.cancelUrl ?? "—"} />
            <Row label="Memo" value={checkout.paymentMemo ?? "—"} />
          </dl>
          {!isDraft ? (
            <p className="flex items-center gap-1.5 rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted">
              <Lock className="h-3 w-3" />
              This checkout is opened and immutable. Duplicate it to make changes.
            </p>
          ) : null}
          {checkout.publicUrl ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted">Public checkout URL</p>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-lg bg-surface-2 px-3 py-2 text-xs text-foreground">
                  {checkout.publicUrl}
                </code>
                <Button variant="outline" size="sm" aria-label="Copy link" onClick={copyLink}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : null}
        </aside>
      </div>

      <ConfirmationSheet
        open={confirm !== null}
        onClose={() => setPending(null)}
        onConfirm={onConfirm}
        destructive={confirm?.kind === "cancel"}
        title={confirm?.kind === "cancel" ? "Cancel checkout?" : "Expire checkout?"}
        description={
          confirm?.kind === "cancel"
            ? "The customer will no longer be able to pay. This cannot be undone."
            : "Mark this checkout as expired. The public link will stop working."
        }
        confirmLabel={confirm?.kind === "cancel" ? "Cancel checkout" : "Expire"}
      />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="truncate text-right font-medium text-foreground">{value}</dd>
    </div>
  );
}

function badgeStatus(state: CheckoutState) {
  switch (state) {
    case "open":
      return "active" as const;
    case "completed":
      return "succeeded" as const;
    case "failed":
      return "failed" as const;
    case "cancelled":
      return "neutral" as const;
    case "expired":
      return "neutral" as const;
    default:
      return "draft" as const;
  }
}

function labelFor(state: CheckoutState) {
  switch (state) {
    case "draft":
      return "Draft";
    case "open":
      return "Open";
    case "expired":
      return "Expired";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    case "failed":
      return "Failed";
  }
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

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}