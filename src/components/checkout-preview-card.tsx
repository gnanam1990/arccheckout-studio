import * as React from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface CheckoutPreviewCardProps {
  merchantName?: string;
  productName?: string;
  amount?: string;
  currency?: string;
  className?: string;
  /** Footer note, e.g. "Powered by ArcCheckout Studio". */
  footerNote?: string;
}

export function CheckoutPreviewCard({
  merchantName = "Merchant",
  productName = "Product",
  amount = "0.00",
  currency = "USDC",
  className,
  footerNote = "Preview only — no payment is processed.",
}: CheckoutPreviewCardProps) {
  return (
    <div
      className={[
        "w-full max-w-sm rounded-card-lg border border-border bg-surface",
        "shadow-lg shadow-black/[0.06]",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label="Hosted checkout preview"
    >
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-fg"
          >
            <span className="h-3 w-3 rounded-sm bg-accent-fg/90" />
          </span>
          <span className="text-sm font-semibold">{merchantName}</span>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-muted">
          <Lock className="h-3 w-3" /> Secure
        </span>
      </div>

      <div className="px-6 py-6">
        <p className="text-xs text-muted">{productName}</p>
        <p className="mt-1 font-mono text-3xl font-semibold tracking-tight tabular-nums">
          {amount}{" "}
          <span className="text-base font-medium text-muted">{currency}</span>
        </p>

        <div className="mt-6 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted">Network</span>
            <span>Arc Testnet</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted">Token</span>
            <span>{currency}</span>
          </div>
        </div>

        <Button variant="primary" size="lg" className="mt-6 w-full" disabled>
          Pay {amount} {currency}
        </Button>
        <p className="mt-3 text-center text-[11px] text-muted">{footerNote}</p>
      </div>
    </div>
  );
}
