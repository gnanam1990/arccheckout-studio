import * as React from "react";
import { CircleSlash, MinusCircle, XCircle } from "lucide-react";
import type { CheckoutSessionState } from "@/server/db/schema/enums";

export function PublicCheckoutNotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-2/40 px-6">
      <div className="max-w-sm rounded-card-lg border border-border bg-surface p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface-2 text-muted">
          <CircleSlash className="h-5 w-5" />
        </div>
        <h1 className="text-base font-semibold text-foreground">Checkout not found</h1>
        <p className="mt-1.5 text-sm text-muted">
          This checkout link is invalid or no longer exists. Double-check the URL or ask the
          merchant for a new link.
        </p>
      </div>
    </div>
  );
}

export interface PublicCheckoutStateProps {
  state: CheckoutSessionState;
  merchantName?: string | null;
}

export function PublicCheckoutState({ state, merchantName }: PublicCheckoutStateProps) {
  const config = stateConfig(state);
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-2/40 px-6">
      <div className="max-w-sm rounded-card-lg border border-border bg-surface p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface-2 text-muted">
          {config.icon}
        </div>
        <h1 className="text-base font-semibold text-foreground">{config.title}</h1>
        <p className="mt-1.5 text-sm text-muted">{config.description}</p>
        {merchantName ? (
          <p className="mt-4 text-xs text-muted">From {merchantName}</p>
        ) : null}
      </div>
    </div>
  );
}

function stateConfig(state: CheckoutSessionState): {
  title: string;
  description: string;
  icon: React.ReactNode;
} {
  switch (state) {
    case "expired":
      return {
        title: "Checkout expired",
        description:
          "This checkout link has expired. Contact the merchant to request a new checkout.",
        icon: <MinusCircle className="h-5 w-5" />,
      };
    case "cancelled":
      return {
        title: "Checkout cancelled",
        description:
          "This checkout was cancelled by the merchant and is no longer payable.",
        icon: <XCircle className="h-5 w-5" />,
      };
    case "completed":
      return {
        title: "Already paid",
        description: "This checkout has already been settled. Thank you!",
        icon: <CircleSlash className="h-5 w-5" />,
      };
    case "failed":
      return {
        title: "Checkout unavailable",
        description: "This checkout failed and cannot be paid. Please request a new link.",
        icon: <XCircle className="h-5 w-5" />,
      };
    case "draft":
      return {
        title: "Checkout not ready",
        description:
          "This checkout has not been opened yet. The merchant needs to open it before it can be paid.",
        icon: <CircleSlash className="h-5 w-5" />,
      };
    default:
      return {
        title: "Checkout unavailable",
        description: "This checkout is not currently payable.",
        icon: <CircleSlash className="h-5 w-5" />,
      };
  }
}