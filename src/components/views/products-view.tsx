"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  Copy,
  Package,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Select, TextInput } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { ImagePreview } from "@/components/views/image-preview";
import { ConfirmationSheet } from "@/components/confirmation-sheet";
import { useToast } from "@/components/toast";
import {
  archiveProductAction,
  activateProductAction,
  deactivateProductAction,
  duplicateProductAction,
  unarchiveProductAction,
} from "@/server/actions/products";

export interface ProductListRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  status: "active" | "inactive" | "archived";
  defaultPriceDisplay: string | null;
  updatedAt: string;
}

export interface ProductsViewProps {
  items: ProductListRow[];
  total: number;
  page: number;
  pageSize: number;
  searchParams: Record<string, string>;
}

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "archived", label: "Archived" },
] as const;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "name", label: "Name (A–Z)" },
  { value: "price", label: "Price (low–high)" },
] as const;

type PendingAction =
  | { kind: "archive"; id: string; name: string }
  | { kind: "deactivate"; id: string; name: string }
  | { kind: "unarchive"; id: string; name: string }
  | null;

export function ProductsView({
  items,
  total,
  page,
  pageSize,
  searchParams,
}: ProductsViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [, startTransition] = React.useTransition();
  const [pending, setPending] = React.useState<PendingAction>(null);

  // Optimistic status for reversible activate/deactivate toggles.
  const [optimisticItems, updateOptimistic] = React.useOptimistic(
    items,
    (state, { id, status }: { id: string; status: ProductListRow["status"] }) =>
      state.map((row) => (row.id === id ? { ...row, status } : row)),
  );

  const [search, setSearch] = React.useState(searchParams.q ?? "");

  function pushParams(next: Record<string, string>) {
    const params = new URLSearchParams({ ...searchParams, ...next });
    // Reset to page 1 whenever filters change.
    if (next.q !== undefined || next.status !== undefined || next.sort !== undefined) {
      params.delete("page");
    }
    const qs = params.toString();
    router.push(qs ? `/products?${qs}` : "/products");
  }

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    pushParams({ q: search });
  }

  function toggleActive(row: ProductListRow) {
    const wantActive = row.status !== "active";
    const nextStatus: ProductListRow["status"] = wantActive ? "active" : "inactive";
    const action = wantActive ? activateProductAction : deactivateProductAction;
    startTransition(async () => {
      updateOptimistic({ id: row.id, status: nextStatus });
      const result = await action(row.id);
      if (result.ok) {
        toast({
          title: wantActive ? "Product activated" : "Product deactivated",
          variant: "success",
        });
      } else {
        toast({ title: "Action failed", description: result.error, variant: "error" });
      }
      router.refresh();
    });
  }

  async function runDuplicate(row: ProductListRow) {
    const result = await duplicateProductAction(row.id);
    if (result.ok) {
      toast({ title: "Product duplicated", variant: "success" });
      router.push(`/products/${result.data.id}`);
    } else {
      toast({ title: "Duplication failed", description: result.error, variant: "error" });
    }
  }

  async function runArchive() {
    if (!pending) return;
    const { id, name } = pending;
    setPending(null);
    const result = await archiveProductAction(id);
    if (result.ok) {
      toast({ title: "Product archived", description: name, variant: "success" });
    } else {
      toast({ title: "Archive failed", description: result.error, variant: "error" });
    }
    router.refresh();
  }

  async function runDeactivate() {
    if (!pending) return;
    const { id, name } = pending;
    setPending(null);
    const result = await deactivateProductAction(id);
    if (result.ok) {
      toast({ title: "Product deactivated", description: name, variant: "success" });
    } else {
      toast({ title: "Deactivation failed", description: result.error, variant: "error" });
    }
    router.refresh();
  }

  async function runUnarchive() {
    if (!pending) return;
    const { id } = pending;
    setPending(null);
    const result = await unarchiveProductAction(id);
    if (result.ok) {
      toast({ title: "Product restored", variant: "success" });
    } else {
      toast({ title: "Restore failed", description: result.error, variant: "error" });
    }
    router.refresh();
  }

  const confirm = pending;
  const onConfirm =
    confirm?.kind === "archive"
      ? runArchive
      : confirm?.kind === "deactivate"
        ? runDeactivate
        : confirm?.kind === "unarchive"
          ? runUnarchive
          : () => setPending(null);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Products"
        description="Define products and stablecoin prices for your checkout flows."
        actions={
          <Link href="/products/new" className={buttonClasses("primary", "md")}>
            <Plus className="h-4 w-4" />
            Add product
          </Link>
        }
      />

      {/* Search & filter toolbar */}
      <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-3 shadow-sm shadow-black/[0.02] sm:flex-row sm:items-center">
        <form onSubmit={onSearchSubmit} className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <TextInput
            type="search"
            placeholder="Search products…"
            aria-label="Search products"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </form>
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-muted" aria-hidden="true" />
          <Select
            aria-label="Filter by status"
            value={searchParams.status ?? "all"}
            onChange={(e) => pushParams({ status: e.target.value })}
            className="w-44"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Sort products"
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

      {optimisticItems.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No products match your filters"
          description="Try adjusting your search or filters, or create a new product."
          action={
            <Link href="/products/new" className={buttonClasses("primary", "md")}>
              <Plus className="h-4 w-4" />
              Add product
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
                    {["Product", "Status", "Default price", "Updated", ""].map((col, i) => (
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
                  {optimisticItems.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-border last:border-0 transition-colors hover:bg-surface-2/40"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ImagePreview
                            url={row.imageUrl}
                            alt={row.name}
                            className="h-10 w-10 shrink-0"
                          />
                          <div className="min-w-0">
                            <Link
                              href={`/products/${row.id}`}
                              className="block truncate font-medium text-foreground hover:text-accent"
                            >
                              {row.name}
                            </Link>
                            <p className="truncate text-xs text-muted">{row.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={badgeStatus(row.status)}>
                          {labelFor(row.status)}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3">
                        {row.defaultPriceDisplay ? (
                          <span className="font-medium text-foreground">
                            {row.defaultPriceDisplay}
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {formatDate(row.updatedAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/products/${row.id}/edit`}
                            className={buttonClasses("ghost", "sm")}
                            aria-label={`Edit ${row.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Duplicate ${row.name}`}
                            onClick={() => runDuplicate(row)}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          {row.status === "archived" ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Restore ${row.name}`}
                              onClick={() =>
                                setPending({ kind: "unarchive", id: row.id, name: row.name })
                              }
                            >
                              <ArchiveRestore className="h-3.5 w-3.5" />
                            </Button>
                          ) : (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={
                                  row.status === "active"
                                    ? `Deactivate ${row.name}`
                                    : `Activate ${row.name}`
                                }
                                onClick={() => toggleActive(row)}
                              >
                                {row.status === "active" ? "Deactivate" : "Activate"}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Archive ${row.name}`}
                                onClick={() =>
                                  setPending({ kind: "archive", id: row.id, name: row.name })
                                }
                              >
                                <Archive className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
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
            basePath="/products"
          />
        </div>
      )}

      <ConfirmationSheet
        open={confirm !== null}
        onClose={() => setPending(null)}
        onConfirm={onConfirm}
        destructive={confirm?.kind === "archive" || confirm?.kind === "deactivate"}
        title={confirmTitle(confirm)}
        description={confirmDescription(confirm)}
        confirmLabel={
          confirm?.kind === "archive"
            ? "Archive"
            : confirm?.kind === "deactivate"
              ? "Deactivate"
              : "Restore"
        }
      />
    </div>
  );
}

function badgeStatus(status: ProductListRow["status"]) {
  if (status === "active") return "active" as const;
  if (status === "archived") return "neutral" as const;
  return "draft" as const;
}

function labelFor(status: ProductListRow["status"]) {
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

function confirmTitle(p: PendingAction): string {
  if (p?.kind === "archive") return "Archive product?";
  if (p?.kind === "deactivate") return "Deactivate product?";
  if (p?.kind === "unarchive") return "Restore product?";
  return "Confirm";
}

function confirmDescription(p: PendingAction): string {
  if (!p) return "";
  if (p.kind === "archive") {
    return `“${p.name}” will be hidden from new checkouts. You can restore it later.`;
  }
  if (p.kind === "deactivate") {
    return `“${p.name}” will be paused. Existing links keep working until restored.`;
  }
  return `“${p.name}” will be restored to your active catalogue.`;
}