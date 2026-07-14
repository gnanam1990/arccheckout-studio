"use client";

import { ErrorState } from "@/components/error-state";
import { Button } from "@/components/ui/button";

export default function CheckoutsError({ reset }: { reset: () => void }) {
  return (
    <ErrorState
      title="Could not load checkouts"
      description="Something went wrong while reading your checkout sessions. Please try again."
      retry={
        <Button variant="primary" onClick={reset}>
          Try again
        </Button>
      }
    />
  );
}