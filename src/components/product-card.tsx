import * as React from "react";
import { MoreHorizontal } from "lucide-react";
import { StatusBadge, type BadgeStatus } from "@/components/status-badge";

export interface ProductCardProps {
  name: string;
  description?: string;
  price: string;
  currency?: string;
  status?: BadgeStatus;
  statusLabel?: string;
  className?: string;
  children?: React.ReactNode;
}

export function ProductCard({
  name,
  description,
  price,
  currency = "USDC",
  status = "active",
  statusLabel = "Active",
  className,
  children,
}: ProductCardProps) {
  return (
    <div
      className={[
        "rounded-card border border-border bg-surface p-5",
        "shadow-sm shadow-black/[0.02] transition-colors motion-safe:duration-150",
        "hover:border-accent/30",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-2 font-mono text-sm text-muted"
          >
            {name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{name}</h3>
            <p className="text-xs text-muted">{currency}</p>
          </div>
        </div>
        <button
          type="button"
          aria-label={`Actions for ${name}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>

      {description ? (
        <p className="mt-4 line-clamp-2 text-sm text-muted">{description}</p>
      ) : null}

      <div className="mt-4 flex items-end justify-between border-t border-border pt-4">
        <div>
          <p className="text-xs text-muted">Price</p>
          <p className="font-mono text-lg font-semibold tabular-nums">
            {price}
          </p>
        </div>
        <StatusBadge status={status}>{statusLabel}</StatusBadge>
      </div>

      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
