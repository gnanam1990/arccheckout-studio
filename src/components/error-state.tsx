import * as React from "react";
import { AlertTriangle } from "lucide-react";

export interface ErrorStateProps {
  title?: string;
  description?: string;
  /** Optional retry control rendered below the description. */
  retry?: React.ReactNode;
  className?: string;
}

export function ErrorState({
  title = "Something went wrong",
  description = "An unexpected error occurred while loading this content.",
  retry,
  className,
}: ErrorStateProps) {
  return (
    <div
      className={[
        "flex flex-col items-center justify-center rounded-card-lg",
        "border border-danger/20 bg-danger/5 px-6 py-14 text-center",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      role="alert"
    >
      <div
        aria-hidden="true"
        className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-danger/20 bg-danger/10 text-danger"
      >
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p>
      {retry ? <div className="mt-5">{retry}</div> : null}
    </div>
  );
}
