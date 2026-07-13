import * as React from "react";
import { StatusBadge } from "@/components/status-badge";

export interface MetricCardProps {
  label: string;
  value: string;
  /** Optional delta string, e.g. "+12.4%". */
  delta?: string;
  /** When true, renders a "Demo data" badge instead of a delta. */
  demo?: boolean;
  className?: string;
  /** Optional content rendered below the value. */
  footer?: React.ReactNode;
}

export function MetricCard({
  label,
  value,
  delta,
  demo = false,
  className,
  footer,
}: MetricCardProps) {
  return (
    <div
      className={[
        "rounded-card border border-border bg-surface p-5",
        "shadow-sm shadow-black/[0.02]",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">{label}</p>
        {demo ? (
          <StatusBadge status="demo">Demo data</StatusBadge>
        ) : delta ? (
          <span className="text-xs font-medium text-success">{delta}</span>
        ) : null}
      </div>
      <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>
      {footer ? <div className="mt-3">{footer}</div> : null}
    </div>
  );
}
