"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button, buttonClasses } from "@/components/ui/button";
import { Checkbox, Field, TextArea, TextInput } from "@/components/ui/field";
import { ImagePreview } from "@/components/views/image-preview";
import { useToast } from "@/components/toast";
import { slugify } from "@/lib/slug";
import {
  createProductAction,
  updateProductAction,
} from "@/server/actions/products";

export interface ProductFormProps {
  mode: "create" | "edit";
  product?: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    active: boolean;
    metadata: Record<string, unknown>;
  };
  defaultCurrency: string;
}

interface MetaRow {
  key: string;
  value: string;
}

const TOKEN_PRESETS = [
  { symbol: "USDC", decimals: 6 },
  { symbol: "USDT", decimals: 6 },
  { symbol: "DAI", decimals: 18 },
  { symbol: "EURC", decimals: 6 },
];

export function ProductForm({ mode, product, defaultCurrency }: ProductFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = React.useTransition();
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  const [name, setName] = React.useState(product?.name ?? "");
  const [slug, setSlug] = React.useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = React.useState(mode === "edit");
  const [description, setDescription] = React.useState(product?.description ?? "");
  const [imageUrl, setImageUrl] = React.useState(product?.imageUrl ?? "");
  const [active, setActive] = React.useState(product?.active ?? true);

  const initialMeta = React.useMemo<MetaRow[]>(() => {
    const meta = product?.metadata;
    if (!meta || typeof meta !== "object") return [{ key: "", value: "" }];
    const rows = Object.entries(meta).map(([key, value]) => ({
      key,
      value: typeof value === "string" ? value : String(value),
    }));
    return rows.length ? rows : [{ key: "", value: "" }];
  }, [product?.metadata]);
  const [metaRows, setMetaRows] = React.useState<MetaRow[]>(initialMeta);

  // Default price fields (create only).
  const [amount, setAmount] = React.useState("");
  const [currency, setCurrency] = React.useState(defaultCurrency || "USD");
  const [tokenSymbol, setTokenSymbol] = React.useState("USDC");
  const [tokenDecimals, setTokenDecimals] = React.useState(6);

  function onNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  function addMetaRow() {
    setMetaRows((rows) => [...rows, { key: "", value: "" }]);
  }

  function removeMetaRow(index: number) {
    setMetaRows((rows) => rows.filter((_, i) => i !== index));
  }

  function updateMetaRow(index: number, patch: Partial<MetaRow>) {
    setMetaRows((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  function onTokenPreset(symbol: string, decimals: number) {
    setTokenSymbol(symbol);
    setTokenDecimals(decimals);
  }

  function buildMetadata(): Record<string, string> | undefined {
    const out: Record<string, string> = {};
    for (const row of metaRows) {
      const key = row.key.trim();
      if (key) out[key] = row.value;
    }
    return Object.keys(out).length ? out : undefined;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    const metadata = buildMetadata();

    startTransition(async () => {
      if (mode === "create") {
        const input: Record<string, unknown> = {
          name,
          description: description || "",
          slug: slug || slugify(name),
          imageUrl: imageUrl || "",
          active,
          metadata,
        };
        if (amount.trim() !== "") {
          input.defaultPrice = {
            amount,
            currency,
            tokenSymbol,
            tokenDecimals,
          };
        }
        const result = await createProductAction(input);
        if (result.ok) {
          toast({ title: "Product created", variant: "success" });
          router.push(`/products/${result.data.id}`);
        } else {
          setFieldErrors(result.fieldErrors ?? {});
          toast({ title: "Could not create product", description: result.error, variant: "error" });
        }
      } else if (product) {
        const result = await updateProductAction({
          productId: product.id,
          name,
          description: description || "",
          slug,
          imageUrl: imageUrl || "",
          active,
          metadata,
        });
        if (result.ok) {
          toast({ title: "Product updated", variant: "success" });
          router.push(`/products/${result.data.id}`);
        } else {
          setFieldErrors(result.fieldErrors ?? {});
          toast({ title: "Could not update product", description: result.error, variant: "error" });
        }
      }
    });
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={mode === "create" ? "New product" : "Edit product"}
        description={
          mode === "create"
            ? "Define a product and its first price."
            : "Update product details. Prices are managed on the product page."
        }
        actions={
          <Link href={product ? `/products/${product.id}` : "/products"} className={buttonClasses("outline", "md")}>
            Cancel
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="space-y-4 rounded-card-lg border border-border bg-surface p-6 shadow-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            Details
          </h2>
          <Field label="Name" htmlFor="name" required error={fieldErrors.name}>
            <TextInput
              id="name"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="Pro plan"
              maxLength={120}
              required
            />
          </Field>
          <Field
            label="Slug"
            htmlFor="slug"
            required
            error={fieldErrors.slug}
            hint="Lowercase letters, numbers, and hyphens. Must be unique per merchant."
          >
            <TextInput
              id="slug"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="pro-plan"
              maxLength={80}
              required
            />
          </Field>
          <Field label="Description" htmlFor="description" error={fieldErrors.description}>
            <TextArea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What customers get with this product"
              maxLength={2000}
            />
          </Field>
          <Field
            label="Image URL"
            htmlFor="imageUrl"
            error={fieldErrors.imageUrl}
            hint="Optional. Used as a preview in the catalogue."
          >
            <TextInput
              id="imageUrl"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://example.com/product.png"
              inputMode="url"
            />
          </Field>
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
          {imageUrl ? (
            <div className="flex items-center gap-4">
              <ImagePreview url={imageUrl} alt="Product preview" className="h-24 w-24" />
              <p className="text-sm text-muted">Live image preview</p>
            </div>
          ) : null}
        </section>

        <section className="space-y-4 rounded-card-lg border border-border bg-surface p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
              Metadata
            </h2>
            <Button type="button" variant="outline" size="sm" onClick={addMetaRow}>
              <Plus className="h-3.5 w-3.5" />
              Add field
            </Button>
          </div>
          <p className="text-sm text-muted">
            Arbitrary key-value pairs stored with the product (e.g.{" "}
            <code className="rounded bg-surface-2 px-1 py-0.5">tier</code> →{" "}
            <code className="rounded bg-surface-2 px-1 py-0.5">pro</code>).
          </p>
          <div className="space-y-2">
            {metaRows.map((row, index) => (
              <div key={index} className="flex items-center gap-2">
                <TextInput
                  aria-label={`Metadata key ${index + 1}`}
                  value={row.key}
                  onChange={(e) => updateMetaRow(index, { key: e.target.value })}
                  placeholder="key"
                  className="flex-1"
                />
                <TextInput
                  aria-label={`Metadata value ${index + 1}`}
                  value={row.value}
                  onChange={(e) => updateMetaRow(index, { value: e.target.value })}
                  placeholder="value"
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove metadata row ${index + 1}`}
                  onClick={() => removeMetaRow(index)}
                  disabled={metaRows.length === 1}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </section>

        {mode === "create" ? (
          <section className="space-y-4 rounded-card-lg border border-border bg-surface p-6 shadow-sm">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
                Default price
              </h2>
              <p className="mt-1 text-sm text-muted">
                Optional. Creates the first price for this product and marks it as
                the default. You can add more prices later.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="Amount"
                htmlFor="amount"
                error={fieldErrors["defaultPrice.amount"]}
                hint="Decimal amount in human units (e.g. 12.50)."
              >
                <TextInput
                  id="amount"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="12.50"
                  inputMode="decimal"
                />
              </Field>
              <Field label="Currency label" htmlFor="currency">
                <TextInput
                  id="currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  placeholder="USD"
                  maxLength={8}
                />
              </Field>
              <Field label="Token symbol" htmlFor="tokenSymbol">
                <TextInput
                  id="tokenSymbol"
                  value={tokenSymbol}
                  onChange={(e) => setTokenSymbol(e.target.value)}
                  placeholder="USDC"
                  maxLength={16}
                />
              </Field>
              <Field
                label="Token decimals"
                htmlFor="tokenDecimals"
                hint="Base-unit precision (USDC = 6)."
              >
                <TextInput
                  id="tokenDecimals"
                  type="number"
                  min={0}
                  max={18}
                  value={tokenDecimals}
                  onChange={(e) => setTokenDecimals(Number(e.target.value))}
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
                  onClick={() => onTokenPreset(preset.symbol, preset.decimals)}
                >
                  {preset.symbol} · {preset.decimals}
                </Button>
              ))}
            </div>
          </section>
        ) : null}

        <div className="flex items-center justify-end gap-2">
          <Link href={product ? `/products/${product.id}` : "/products"} className={buttonClasses("outline", "md")}>
            Cancel
          </Link>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending
              ? "Saving…"
              : mode === "create"
                ? "Create product"
                : "Save changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}