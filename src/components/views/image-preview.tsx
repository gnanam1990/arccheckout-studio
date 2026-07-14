"use client";

import * as React from "react";
import { ImageOff } from "lucide-react";

export interface ImagePreviewProps {
  url?: string | null;
  alt: string;
  className?: string;
}

/** Renders a product image with a graceful fallback when the URL is missing or fails. */
export function ImagePreview({ url, alt, className }: ImagePreviewProps) {
  const [errored, setErrored] = React.useState(false);
  const showImage = Boolean(url) && !errored;

  React.useEffect(() => {
    setErrored(false);
  }, [url]);

  if (!showImage) {
    return (
      <div
        aria-label={alt}
        className={[
          "flex items-center justify-center rounded-card border border-border bg-surface-2 text-muted",
          className ?? "",
        ]
          .join(" ")
          .trim()}
      >
        <ImageOff className="h-5 w-5" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url ?? ""}
      alt={alt}
      onError={() => setErrored(true)}
      className={[
        "rounded-card border border-border bg-surface-2 object-cover",
        className ?? "",
      ]
        .join(" ")
        .trim()}
    />
  );
}