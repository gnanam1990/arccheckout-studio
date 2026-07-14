import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { PackageX } from "lucide-react";

/** Shown when a product does not exist or does not belong to the current merchant. */
export function ProductNotFound() {
  return (
    <div className="flex flex-col items-center justify-center rounded-card-lg border border-dashed border-border bg-surface/50 px-6 py-16 text-center">
      <div
        aria-hidden="true"
        className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface-2 text-muted"
      >
        <PackageX className="h-5 w-5" />
      </div>
      <h1 className="text-lg font-semibold text-foreground">
        Product not found
      </h1>
      <p className="mt-1.5 max-w-sm text-sm text-muted">
        This product may have been removed, or you don&apos;t have permission to
        view it.
      </p>
      <Link href="/products" className={buttonClasses("primary", "md") + " mt-5"}>
        Back to products
      </Link>
    </div>
  );
}