"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy,
  ExternalLink,
  Eye,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  ShoppingCart,
  Trash2,
  XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Select, TextInput } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { ConfirmationSheet } from "@/components/confirmation-sheet";
import { useToast } from "@/components/toast";
import {
  cancelCheckoutAction,
  copyCheckoutLinkAction,
  duplicateCheckoutAction,
  expireCheckoutAction,
  reopenDraftAction,
} from "@/server/actions/checkouts";
import type { CheckoutSessionState as CheckoutState } from "@/server/db/schema/enums";

export interface CheckoutListRow {
  id: string;
  state: CheckoutState;
  totalDisplay: string;
  tokenSymbol: string;
  customer: string | null;
  productName: string | null;
  publicUrl: string | null;
  createdAt: string;
  expiresAt: string | null;
}

export interface CheckoutsViewProps {
  items: CheckoutListRow[];
  total: number;
  page: number;
  pageSize: number;
  searchParams: Record<string, string>;
}

const STATUS_OPTIONS = [
  { value: "all", label: "All states" },
  { value: "draft", label: "Draft" },
  { value: "open", label: "Open" },
  { value: "expired", label: "Expired" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "failed", label: "Failed" },
] as const;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "total-high", label: "Total (high–low)" },
  { value: "total-low", label: "Total (low–high)" },
  { value: "expires", label: "Expires soonest" },
] as const;

type PendingAction =
  | { kind: "cancel"; id: string }
  | { kind: "expire"; id: string }
  | null;

export function CheckoutsView({
  items,
  total,
  page,
  pageSize,
  searchParams,
}: CheckoutsViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [, startTransition] = React.useTransition();
  const [pending, setPending] = React.useState<PendingAction>(null);
  const [search, setSearch] = React.useState(searchParams.q ?? "");

  function pushParams(next: Record<string, string>) {
    const params = new URLSearchParams({ ...searchParams, ...next });
    if (next.q !== undefined || next.status !== undefined || next.sort !== undefined) {
      params.delete("page");
    }
    const qs = params.toString();
    router.push(qs ? `/checkouts?${qs}` : "/checkouts");
  }

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    pushParams({ q: search });
  }

  async function copyLink(row: CheckoutListRow) {
    if (!row.publicUrl) {
      toast({ title: "Link unavailable", variant: "error" });
      return;
    }
    const url = `${window.location.origin}${row.publicUrl}`;
    try {
      await navigator.clipboard.writeText(url);
      await copyCheckoutLinkAction(row.id);
      toast({ title: "Checkout link copied", description: url, variant: "success" });
    } catch {
      toast({ title: "Could not copy link", variant: "error" });
    }
  }

  async function runDuplicate(row: CheckoutListRow) {
    const result = await duplicateCheckoutAction(row.id);
    if (result.ok) {
      toast({ title: "Checkout duplicated", variant: "success" });
      router.push(`/checkouts/${result.data.id}`);
    } else {
      toast({ title: "Duplication failed", description: result.error, variant: "error" });
    }
  }

  async function runReopen(row: CheckoutListRow) {
    const result = await reopenDraftAction(row.id);
    if (result.ok) {
      toast({ title: "Re-opened as draft", variant: "success" });
    } else {
      toast({ title: "Could not re-open", description: result.error, variant: "error" });
    }
    router.refresh();
  }

  async function runCancel() {
    if (!pending) return;
    const { id } = pending;
    setPending(null);
    startTransition(async () => {
      const result = await cancelCheckoutAction(id);
      if (result.ok) toast({ title: "Checkout cancelled", variant: "success" });
      else toast({ title: "Cancel failed", description: result.error, variant: "error" });
      router.refresh();
    });
  }

  async function runExpire() {
    if (!pending) return;
    const { id } = pending;
    setPending(null);
    startTransition(async () => {
      const result = await expireCheckoutAction(id);
      if (result.ok) toast({ title: "Checkout expired", variant: "success" });
      else toast({ title: "Expire failed", description: result.error, variant: "error" });
      router.refresh();
    });
  }

  const confirm = pending;
  const onConfirm = confirm?.kind === "cancel" ? runCancel : runExpire;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Checkouts"
        description="Generate hosted, branded checkout pages tied to your products and prices."
        actions={
          <Link href="/checkouts/new" className={buttonClasses("primary", "md")}>
            <Plus className="h-4 w-4" />
            Create checkout
          </Link>
        }
      />

      <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-3 shadow-sm shadow-black/[0.02] sm:flex-row sm:items-center">
        <form onSubmit={onSearchSubmit} className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <TextInput
            type="search"
            placeholder="Search by customer or product…"
            aria-label="Search checkouts"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </form>
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-muted" aria-hidden="true" />
          <Select
            aria-label="Filter by state"
            value={searchParams.status ?? "all"}
            onChange={(e) => pushParams({ status: e.target.value })}
            className="w-40"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Sort checkouts"
            value={searchParams.sort ?? "newest"}
            onChange={(e) => pushParams({ sort: e.target.value })}
            className="w-48"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart className="h-5 w-5" />}
          title="No checkouts match your filters"
          description="Create a hosted checkout to generate a shareable, branded payment page."
          action={
            <Link href="/checkouts/new" className={buttonClasses("primary", "md")}>
              <Plus className="h-4 w-4" />
              Create checkout
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-card border border-border bg-surface shadow-sm shadow-black/[0.02]">
            <div className="arc-scroll overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-2/60">
                    {["Status", "Total", "Customer", "Product", "Created", "Expires", ""].map(
                      (col, i) => (
                        <th
                          key={col || i}
                          scope="col"
                          className={[
                            "px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted",
                            i === 6 ? "text-right" : "",
                          ].join(" ")}
                        >
                          {col}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-border last:border-0 transition-colors hover:bg-surface-2/40"
                    >
                      <td className="px-4 py-3">
                        <Link href={`/checkouts/${row.id}`} className="inline-block">
                          <StatusBadge status={badgeStatus(row.state)}>
                            {labelFor(row.state)}
                          </StatusBadge>
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">
                        {row.totalDisplay} {row.tokenSymbol}
                      </td>
                      <td className="px-4 py-3 text-muted">{row.customer ?? "—"}</td>
                      <td className="px-4 py-3 text-foreground">{row.productName ?? "—"}</td>
                      <td className="px-4 py-3 text-muted">{formatDate(row.createdAt)}</td>
                      <td className="px-4 py-3 text-muted">
                        {row.expiresAt ? formatDateTime(row.expiresAt) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/checkouts/${row.id}`}
                            className={buttonClasses("ghost", "sm")}
                            aria-label="View checkout"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                          {row.publicUrl ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label="Copy public URL"
                              onClick={() => copyLink(row)}
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Duplicate checkout"
                            onClick={() => runDuplicate(row)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          {row.state === "open" ? (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label="Re-open as draft"
                                onClick={() => runReopen(row)}
                                title="Re-open as draft"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label="Cancel checkout"
                                onClick={() => setPending({ kind: "cancel", id: row.id })}
                              >
                                <XCircle className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label="Expire checkout"
                                onClick={() => setPending({ kind: "expire", id: row.id })}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          ) : null}
                          {row.publicUrl ? (
                            <Link
                              href={row.publicUrl}
                              className={buttonClasses("ghost", "sm")}
                              aria-label="Open public checkout"
                              target="_blank"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            searchParams={searchParams}
            basePath="/checkouts"
          />
        </div>
      )}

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