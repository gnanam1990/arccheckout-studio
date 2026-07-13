export function NetworkStatusChip({ className }: { className?: string }) {
  return (
    <span
      className={[
        "inline-flex items-center gap-2 rounded-full border border-warning/20",
        "bg-warning/10 px-3 py-1 text-xs font-medium text-warning",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      title="ArcCheckout Studio currently targets Arc Testnet. Do not use real funds."
    >
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-warning opacity-60 motion-reduce:hidden" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-warning" />
      </span>
      Arc Testnet
    </span>
  );
}
