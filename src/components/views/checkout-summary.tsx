import * as React from "react";

export interface CheckoutSummaryProps {
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
  tokenSymbol: string;
  /** Heading size; the public page uses a larger total. */
  size?: "sm" | "lg";
  className?: string;
}

/** Shared subtotal/discount/tax/total breakdown used by the builder preview,
 * the merchant detail view, and the public checkout page. */
export function CheckoutSummary({
  subtotal,
  discount,
  tax,
  total,
  tokenSymbol,
  size = "sm",
  className,
}: CheckoutSummaryProps) {
  const rows: Array<{ label: string; value: string; muted?: boolean }> = [
    { label: "Subtotal", value: `${subtotal} ${tokenSymbol}` },
    {
      label: "Discount",
      value: discount === "0" ? "—" : `−${discount} ${tokenSymbol}`,
      muted: discount === "0",
    },
    { label: "Tax", value: tax === "0" ? "—" : `${tax} ${tokenSymbol}`, muted: tax === "0" },
  ];

  return (
    <dl className={["space-y-2 text-sm", className ?? ""].join(" ").trim()}>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between">
          <dt className="text-muted">{r.label}</dt>
          <dd className={r.muted ? "text-muted" : "font-medium text-foreground"}>
            {r.value}
          </dd>
        </div>
      ))}
      <div className="flex items-center justify-between border-t border-border pt-2">
        <dt className={size === "lg" ? "text-base font-semibold" : "text-sm font-semibold"}>
          Total
        </dt>
        <dd
          className={[
            "font-semibold text-foreground",
            size === "lg" ? "text-xl" : "text-base",
          ].join(" ")}
        >
          {total} {tokenSymbol}
        </dd>
      </div>
    </dl>
  );
}