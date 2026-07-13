export function LoadingState({
  label = "Loading…",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={[
        "flex flex-col items-center justify-center rounded-card-lg",
        "border border-border bg-surface/50 px-6 py-14 text-center",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      role="status"
      aria-live="polite"
    >
      <span
        aria-hidden="true"
        className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent motion-reduce:hidden"
      />
      <p className="mt-4 text-sm text-muted">{label}</p>
    </div>
  );
}
