"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Button, buttonClasses } from "@/components/ui/button";
import { Checkbox, Field, TextInput } from "@/components/ui/field";
import { useToast } from "@/components/toast";
import { createPriceAction } from "@/server/actions/prices";

export interface PriceFormProps {
  productId: string;
  productSlug: string;
  defaultCurrency: string;
}

const TOKEN_PRESETS = [
  { symbol: "USDC", decimals: 6 },
  { symbol: "USDT", decimals: 6 },
  { symbol: "DAI", decimals: 18 },
  { symbol: "EURC", decimals: 6 },
];

export function PriceForm({
  productId,
  productSlug,
  defaultCurrency,
}: PriceFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = React.useTransition();
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  const [amount, setAmount] = React.useState("");
  const [currency, setCurrency] = React.useState(defaultCurrency || "USD");
  const [tokenSymbol, setTokenSymbol] = React.useState("USDC");
  const [tokenDecimals, setTokenDecimals] = React.useState(6);
  const [active, setActive] = React.useState(true);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    startTransition(async () => {
      const result = await createPriceAction({
        productId,
        amount,
        currency,
        tokenSymbol,
        tokenDecimals,
        active,
      });
      if (result.ok) {
        toast({ title: "Price created", variant: "success" });
        router.push(`/products/${productId}`);
      } else {
        setFieldErrors(result.fieldErrors ?? {});
        toast({
          title: "Could not create price",
          description: result.error,
          variant: "error",
        });
      }
    });
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="New price"
        description={`Add a one-time price to ${productSlug}.`}
        actions={
          <Link href={`/products/${productId}`} className={buttonClasses("outline", "md")}>
            Cancel
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="space-y-4 rounded-card-lg border border-border bg-surface p-6 shadow-sm">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Amount"
              htmlFor="amount"
              required
              error={fieldErrors.amount}
              hint="Decimal amount in human units (e.g. 12.50)."
            >
              <TextInput
                id="amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="12.50"
                inputMode="decimal"
                required
              />
            </Field>
            <Field label="Currency label" htmlFor="currency" required>
              <TextInput
                id="currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                placeholder="USD"
                maxLength={8}
                required
              />
            </Field>
            <Field label="Token symbol" htmlFor="tokenSymbol" required>
              <TextInput
                id="tokenSymbol"
                value={tokenSymbol}
                onChange={(e) => setTokenSymbol(e.target.value)}
                placeholder="USDC"
                maxLength={16}
                required
              />
            </Field>
            <Field
              label="Token decimals"
              htmlFor="tokenDecimals"
              required
              hint="Base-unit precision (USDC = 6)."
            >
              <TextInput
                id="tokenDecimals"
                type="number"
                min={0}
                max={18}
                value={tokenDecimals}
                onChange={(e) => setTokenDecimals(Number(e.target.value))}
                required
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">Presets:</span>
            {TOKEN_PRESETS.map((preset) => (
              <Button
                key={preset.symbol}
                type="button"
                variant={tokenSymbol === preset.symbol ? "primary" : "outline"}
                size="sm"
                onClick={() => {
                  setTokenSymbol(preset.symbol);
                  setTokenDecimals(preset.decimals);
                }}
              >
                {preset.symbol} · {preset.decimals}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <Checkbox
              id="active"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            <label htmlFor="active" className="text-sm text-foreground">
              Active (available for new checkouts)
            </label>
          </div>
        </section>

        <p className="text-sm text-muted">
          A price becomes immutable once an opened checkout session references it.
          To change an amount, create a replacement price and switch the default.
        </p>

        <div className="flex items-center justify-end gap-2">
          <Link href={`/products/${productId}`} className={buttonClasses("outline", "md")}>
            Cancel
          </Link>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? "Creating…" : "Create price"}
          </Button>
        </div>
      </form>
    </div>
  );
}