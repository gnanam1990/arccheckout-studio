"use client";

import { ErrorState } from "@/components/error-state";
import { Button } from "@/components/ui/button";

export default function ProductsError({
  reset,
}: {
  reset: () => void;
}) {
  return (
    <ErrorState
      title="Could not load products"
      description="Something went wrong while reading the catalogue. Please try again."
      retry={
        <Button variant="primary" onClick={reset}>
          Try again
        </Button>
      }
    />
  );
}