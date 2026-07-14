"use client";

import * as React from "react";
import {
  CheckCircle2,
  Copy,
  Printer,
  Share2,
  ShoppingCart,
  Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImagePreview } from "@/components/views/image-preview";
import { useToast } from "@/components/toast";

export interface PublicCheckoutLineView {
  productName: string;
  productDescription: string | null;
  productImageUrl: string | null;
  unitAmountDisplay: string;
  tokenSymbol: string;
  quantity: number;
  lineTotalDisplay: string;
}

export interface PublicCheckoutViewProps {
  merchantName: string;
  merchantLogoUrl: string | null;
  brandColor: string | null;
  supportEmail: string | null;
  lines: PublicCheckoutLineView[];
  subtotalDisplay: string;
  discountDisplay: string;
  taxDisplay: string;
  totalDisplay: string;
  tokenSymbol: string;
  customerEmail: string | null;
  expiresAt: string | null;
  paymentMemo: string | null;
  arcNetwork: string;
}

export function PublicCheckoutView({
  merchantName,
  merchantLogoUrl,
  brandColor,
  supportEmail,
  lines,
  subtotalDisplay,
  discountDisplay,
  taxDisplay,
  totalDisplay,
  tokenSymbol,
  customerEmail,
  expiresAt,
  paymentMemo,
  arcNetwork,
}: PublicCheckoutViewProps) {
  const { toast } = useToast();
  const accent = brandColor || "#6d5ef6";

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({ title: "Link copied", variant: "success" });
    } catch {
      toast({ title: "Could not copy link", variant: "error" });
    }
  }

  async function shareLink() {
    const url = window.location.href;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: `Pay ${merchantName}`, url });
      } catch {
        // User dismissed the share sheet — no-op.
      }
    } else {
      await copyLink();
    }
  }

  return (
    <div className="min-h-dvh bg-surface-2/40">
      <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
        {/* Merchant header */}
        <header className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface text-sm font-semibold"
              style={{ color: accent }}
            >
              {merchantLogoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={merchantLogoUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                merchantName.slice(0, 2).toUpperCase()
              )}
            </div>
            <div>
              <h1 className="text-base font-semibold text-foreground">{merchantName}</h1>
              <p className="text-xs text-muted">Hosted checkout</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} />
            Arc {arcNetwork}
          </span>
        </header>

        <div className="space-y-6 rounded-card-lg border border-border bg-surface p-6 shadow-sm print:border-0 print:shadow-none">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <ShoppingCart className="h-5 w-5 text-muted" />
              Review your order
            </h2>
            {expiresAt ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                <Timer className="h-3.5 w-3.5" />
                Expires {formatDateTime(expiresAt)}
              </span>
            ) : null}
          </div>

          {/* Product list */}
          <ul className="divide-y divide-border">
            {lines.map((line, i) => (
              <li key={i} className="flex items-start gap-3 py-3">
                <ImagePreview
                  url={line.productImageUrl}
                  alt={line.productName}
                  className="h-12 w-12 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{line.productName}</p>
                  {line.productDescription ? (
                    <p className="line-clamp-2 text-xs text-muted">{line.productDescription}</p>
                  ) : null}
                  <p className="mt-1 text-xs text-muted">
                    {line.unitAmountDisplay} {line.tokenSymbol} × {line.quantity}
                  </p>
                </div>
                <div className="text-right text-sm font-medium text-foreground">
                  {line.lineTotalDisplay} {line.tokenSymbol}
                </div>
              </li>
            ))}
          </ul>

          {/* Amounts */}
          <dl className="space-y-2 border-t border-border pt-4 text-sm">
            <Row label="Subtotal" value={`${subtotalDisplay} ${tokenSymbol}`} />
            {discountDisplay !== "0" ? (
              <Row label="Discount" value={`−${discountDisplay} ${tokenSymbol}`} muted />
            ) : null}
            {taxDisplay !== "0" ? (
              <Row label="Tax" value={`${taxDisplay} ${tokenSymbol}`} muted />
            ) : null}
            <div className="flex items-center justify-between border-t border-border pt-2">
              <dt className="text-sm font-semibold">Total due</dt>
              <dd className="text-xl font-semibold text-foreground">
                {totalDisplay} {tokenSymbol}
              </dd>
            </div>
          </dl>

          {paymentMemo ? (
            <div className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-muted">
              <span className="font-medium text-foreground">Memo: </span>
              {paymentMemo}
            </div>
          ) : null}

          {customerEmail ? (
            <p className="text-xs text-muted">
              Prepared for <span className="text-foreground">{customerEmail}</span>
            </p>
          ) : null}

          {/* Pay button (payment execution is a later milestone) */}
          <Button variant="primary" size="lg" className="w-full" disabled>
            <CheckCircle2 className="h-4 w-4" />
            Pay {totalDisplay} {tokenSymbol}
          </Button>
          <p className="text-center text-xs text-muted">
            Payment execution is part of a later milestone. No funds will move.
          </p>
        </div>

        {/* Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 print:hidden">
          <Button variant="outline" size="sm" onClick={copyLink}>
            <Copy className="h-3.5 w-3.5" />
            Copy link
          </Button>
          <Button variant="outline" size="sm" onClick={shareLink}>
            <Share2 className="h-3.5 w-3.5" />
            Share
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print
          </Button>
        </div>

        <footer className="mt-6 text-center text-xs text-muted print:hidden">
          {supportEmail ? <span>{supportEmail} · </span> : null}
          Powered by ArcCheckout Studio
        </footer>
      </div>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-muted">{label}</dt>
      <dd className={muted ? "text-muted" : "font-medium text-foreground"}>{value}</dd>
    </div>
  );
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