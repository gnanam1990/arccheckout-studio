import * as React from "react";

export type BadgeStatus =
  | "active"
  | "draft"
  | "pending"
  | "succeeded"
  | "failed"
  | "demo"
  | "neutral"
  | "coming-soon";

const statusStyles: Record<BadgeStatus, string> = {
  active: "bg-success/10 text-success border-success/20",
  draft: "bg-surface-3 text-muted border-border",
  pending: "bg-warning/10 text-warning border-warning/20",
  succeeded: "bg-success/10 text-success border-success/20",
  failed: "bg-danger/10 text-danger border-danger/20",
  demo: "bg-accent/10 text-accent border-accent/20",
  neutral: "bg-surface-2 text-muted border-border",
  "coming-soon": "bg-surface-2 text-muted border-border",
};

const dotStyles: Record<BadgeStatus, string> = {
  active: "bg-success",
  draft: "bg-muted",
  pending: "bg-warning",
  succeeded: "bg-success",
  failed: "bg-danger",
  demo: "bg-accent",
  neutral: "bg-muted",
  "coming-soon": "bg-muted",
};

export interface StatusBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  status?: BadgeStatus;
  /** Hide the leading status dot. */
  hideDot?: boolean;
}

export function StatusBadge({
  status = "neutral",
  hideDot = false,
  className,
  children,
  ...props
}: StatusBadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5",
        "text-xs font-medium whitespace-nowrap",
        statusStyles[status],
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {!hideDot && (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full ${dotStyles[status]}`}
        />
      )}
      {children}
    </span>
  );
}
