"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Select, TextArea, TextInput } from "@/components/ui/field";
import { useToast } from "@/components/toast";
import { fromBaseUnits, toBaseUnits } from "@/server/domain/amounts";
import {
  createCheckoutAction,
  updateCheckoutAction,
} from "@/server/actions/checkouts";

export interface BuilderPriceOption {
  id: string;
  amountDisplay: string;
  unitAmount: string;
  tokenSymbol: string;
  tokenDecimals: number;
  currency: string;
}

export interface BuilderProductOption {
  id: string;
  name: string;
  imageUrl: string | null;
  prices: BuilderPriceOption[];
}

export interface BuilderLineInitial {
  productId: string;
  priceId: string;
  quantity: number;
}

export interface BuilderInitial {
  checkoutId: string;
  lines: BuilderLineInitial[];
  discount: string;
  tax: string;
  customerEmail: string;
  customerName: string;
  successUrl: string;
  cancelUrl: string;
  paymentMemo: string;
  expiresAt: string | null;
}

export interface CheckoutBuilderViewProps {
  mode: "create" | "edit";
  productOptions: BuilderProductOption[];
  defaultCurrency: string;
  initial?: BuilderInitial;
}

interface LineRow {
  productId: string;
  priceId: string;
  quantity: number;
}

function emptyLine(opts: BuilderProductOption[]): LineRow {
  const product = opts[0];
  const price = product?.prices[0];
  return { productId: product?.id ?? "", priceId: price?.id ?? "", quantity: 1 };
}

/** Convert an ISO timestamp to the value a datetime-local input expects. */
function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return "";
  }
}

function findPrice(
  opts: BuilderProductOption[],
  productId: string,
  priceId: string,
): BuilderPriceOption | undefined {
  const product = opts.find((p) => p.id === productId);
  return product?.prices.find((pr) => pr.id === priceId);
}

export function CheckoutBuilderView({
  mode,
  productOptions,
  defaultCurrency,
  initial,
}: CheckoutBuilderViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = React.useTransition();
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  const [lines, setLines] = React.useState<LineRow[]>(
    initial
      ? initial.lines.map((l) => ({
          productId: l.productId,
          priceId: l.priceId,
          quantity: l.quantity,
        }))
      : productOptions.length > 0
        ? [emptyLine(productOptions)]
        : [],
  );
  const [discount, setDiscount] = React.useState(initial?.discount ?? "");
  const [tax, setTax] = React.useState(initial?.tax ?? "");
  const [customerEmail, setCustomerEmail] = React.useState(initial?.customerEmail ?? "");
  const [customerName, setCustomerName] = React.useState(initial?.customerName ?? "");
  const [successUrl, setSuccessUrl] = React.useState(initial?.successUrl ?? "");
  const [cancelUrl, setCancelUrl] = React.useState(initial?.cancelUrl ?? "");
  const [paymentMemo, setPaymentMemo] = React.useState(initial?.paymentMemo ?? "");
  const [expiresAt, setExpiresAt] = React.useState(toLocalInputValue(initial?.expiresAt ?? null));

  const noProducts = productOptions.length === 0;

  function addLine() {
    setLines((prev) => [...prev, emptyLine(productOptions)]);
  }
  function removeLine(index: number) {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }
  function updateLine(index: number, patch: Partial<LineRow>) {
    setLines((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const next = { ...row, ...patch };
        // When the product changes, reset to its first price.
        if (patch.productId !== undefined && patch.productId !== row.productId) {
          const product = productOptions.find((p) => p.id === patch.productId);
          next.priceId = product?.prices[0]?.id ?? "";
        }
        return next;
      }),
    );
  }

  // Live preview math (all integer base units via BigInt).
  const preview = React.useMemo(() => {
    let subtotal = 0n;
    let decimals = 6;
    let tokenSymbol = defaultCurrency;
    for (const line of lines) {
      const price = findPrice(productOptions, line.productId, line.priceId);
      if (!price) continue;
      subtotal += BigInt(price.unitAmount) * BigInt(line.quantity);
      decimals = price.tokenDecimals;
      tokenSymbol = price.tokenSymbol;
    }
    let discountBase = 0n;
    let taxBase = 0n;
    try {
      if (discount.trim()) discountBase = toBaseUnits(discount, decimals);
      if (tax.trim()) taxBase = toBaseUnits(tax, decimals);
    } catch {
      // Invalid amount; preview shows raw zeros until corrected.
    }
    const total = subtotal - discountBase + taxBase;
    return {
      subtotal,
      discountBase,
      taxBase,
      total,
      decimals,
      tokenSymbol,
      negative: total < 0n,
    };
  }, [lines, discount, tax, productOptions, defaultCurrency]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    if (lines.length === 0) {
      setFieldErrors({ lines: "Add at least one product" });
      return;
    }
    startTransition(async () => {
      const payload = {
        lines: lines.map((l) => ({
          productId: l.productId,
          priceId: l.priceId,
          quantity: l.quantity,
        })),
        discount,
        tax,
        customerEmail,
        customerName,
        successUrl,
        cancelUrl,
        paymentMemo,
        expiresAt,
      };
      const result =
        mode === "create"
          ? await createCheckoutAction(payload)
          : await updateCheckoutAction({ ...payload, checkoutId: initial!.checkoutId });
      if (result.ok) {
        toast({
          title: mode === "create" ? "Checkout created" : "Checkout updated",
          variant: "success",
        });
        router.push(`/checkouts/${result.data.id}`);
      } else {
        setFieldErrors(result.fieldErrors ?? {});
        toast({ title: "Could not save checkout", description: result.error, variant: "error" });
      }
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/checkouts"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to checkouts
        </Link>
      </div>

      <PageHeader
        title={mode === "create" ? "New checkout" : "Edit checkout"}
        description={
          mode === "create"
            ? "Build a branded hosted checkout from your products and prices."
            : "Update the lines and details. Only draft checkouts can be edited."
        }
      />

      {noProducts ? (
        <div className="rounded-card-lg border border-dashed border-border bg-surface/50 px-6 py-10 text-center text-sm text-muted">
          You need at least one active product with an active price before you can build a
          checkout.{" "}
          <Link href="/products/new" className="text-accent hover:underline">
            Create a product
          </Link>
          .
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Line items */}
            <section className="space-y-4 rounded-card-lg border border-border bg-surface p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
                  Products
                </h2>
                <Button type="button" variant="outline" size="sm" onClick={addLine}>
                  <Plus className="h-3.5 w-3.5" />
                  Add line
                </Button>
              </div>
              {fieldErrors.lines ? (
                <p role="alert" className="text-sm text-danger">
                  {fieldErrors.lines}
                </p>
              ) : null}
              <div className="space-y-3">
                {lines.map((line, index) => {
                  const product = productOptions.find((p) => p.id === line.productId);
                  return (
                    <div
                      key={index}
                      className="grid grid-cols-1 gap-2 rounded-lg border border-border bg-surface-2/40 p-3 sm:grid-cols-[1fr_1fr_5rem_auto]"
                    >
                      <Select
                        aria-label={`Product ${index + 1}`}
                        value={line.productId}
                        onChange={(e) => updateLine(index, { productId: e.target.value })}
                      >
                        {productOptions.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </Select>
                      <Select
                        aria-label={`Price ${index + 1}`}
                        value={line.priceId}
                        onChange={(e) => updateLine(index, { priceId: e.target.value })}
                      >
                        {product?.prices.map((pr) => (
                          <option key={pr.id} value={pr.id}>
                            {pr.amountDisplay} {pr.tokenSymbol}
                          </option>
                        ))}
                      </Select>
                      <TextInput
                        aria-label={`Quantity ${index + 1}`}
                        type="number"
                        min={1}
                        max={9999}
                        value={line.quantity}
                        onChange={(e) =>
                          updateLine(index, { quantity: Math.max(1, Number(e.target.value)) })
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove line ${index + 1}`}
                        onClick={() => removeLine(index)}
                        disabled={lines.length === 1}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Adjustments + customer + routing */}
            <section className="grid grid-cols-1 gap-4 rounded-card-lg border border-border bg-surface p-6 shadow-sm sm:grid-cols-2">
              <Field
                label="Discount"
                htmlFor="discount"
                hint="Decimal amount (e.g. 2.50). Subtracted from subtotal."
                error={fieldErrors.discount}
              >
                <TextInput
                  id="discount"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  placeholder="0"
                  inputMode="decimal"
                />
              </Field>
              <Field
                label="Tax"
                htmlFor="tax"
                hint="Decimal amount (e.g. 0.60). Added to total."
                error={fieldErrors.tax}
              >
                <TextInput
                  id="tax"
                  value={tax}
                  onChange={(e) => setTax(e.target.value)}
                  placeholder="0"
                  inputMode="decimal"
                />
              </Field>
              <Field label="Customer email" htmlFor="customerEmail" error={fieldErrors.customerEmail}>
                <TextInput
                  id="customerEmail"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="customer@example.com"
                />
              </Field>
              <Field label="Customer name" htmlFor="customerName" error={fieldErrors.customerName}>
                <TextInput
                  id="customerName"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ada Lovelace"
                />
              </Field>
              <Field label="Success URL" htmlFor="successUrl" error={fieldErrors.successUrl}>
                <TextInput
                  id="successUrl"
                  value={successUrl}
                  onChange={(e) => setSuccessUrl(e.target.value)}
                  placeholder="https://example.com/success"
                  inputMode="url"
                />
              </Field>
              <Field label="Cancel URL" htmlFor="cancelUrl" error={fieldErrors.cancelUrl}>
                <TextInput
                  id="cancelUrl"
                  value={cancelUrl}
                  onChange={(e) => setCancelUrl(e.target.value)}
                  placeholder="https://example.com/cancel"
                  inputMode="url"
                />
              </Field>
              <Field label="Expires at" htmlFor="expiresAt" error={fieldErrors.expiresAt}>
                <TextInput
                  id="expiresAt"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </Field>
              <Field
                label="Payment memo"
                htmlFor="paymentMemo"
                hint="Shown to the customer on the checkout page."
                error={fieldErrors.paymentMemo}
              >
                <TextInput
                  id="paymentMemo"
                  value={paymentMemo}
                  onChange={(e) => setPaymentMemo(e.target.value)}
                  placeholder="Invoice #1234"
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Internal note" htmlFor="note" hint="Optional. Not shown to customers.">
                  <TextArea
                    id="note"
                    placeholder="Notes for your team"
                  />
                </Field>
              </div>
            </section>
          </div>

          {/* Live preview */}
          <aside className="space-y-4 rounded-card-lg border border-border bg-surface p-6 shadow-sm lg:sticky lg:top-8 lg:self-start">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
              Preview
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-medium text-foreground">
                  {fromBaseUnits(preview.subtotal, preview.decimals)} {preview.tokenSymbol}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">Discount</dt>
                <dd className="font-medium text-foreground">
                  {preview.discountBase === 0n
                    ? "—"
                    : `−${fromBaseUnits(preview.discountBase, preview.decimals)} ${preview.tokenSymbol}`}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">Tax</dt>
                <dd className="font-medium text-foreground">
                  {preview.taxBase === 0n
                    ? "—"
                    : `${fromBaseUnits(preview.taxBase, preview.decimals)} ${preview.tokenSymbol}`}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2">
                <dt className="text-sm font-semibold">Total</dt>
                <dd className="text-base font-semibold text-foreground">
                  {fromBaseUnits(preview.total < 0n ? 0n : preview.total, preview.decimals)}{" "}
                  {preview.tokenSymbol}
                </dd>
              </div>
            </dl>
            {preview.negative ? (
              <p role="alert" className="text-xs text-danger">
                Discount exceeds subtotal. Total would be negative — reduce the discount.
              </p>
            ) : null}
            <div className="flex items-center gap-2 border-t border-border pt-4">
              <Link href="/checkouts" className={buttonClasses("outline", "md")}>
                Cancel
              </Link>
              <Button type="submit" variant="primary" disabled={pending} className="flex-1">
                {pending
                  ? "Saving…"
                  : mode === "create"
                    ? "Create checkout"
                    : "Save changes"}
              </Button>
            </div>
          </aside>
        </form>
      )}
    </div>
  );
}