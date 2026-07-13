import * as React from "react";

export interface DataTableShellProps {
  columns: string[];
  /** Optional row content rendered inside the table body. */
  children?: React.ReactNode;
  /** Optional toolbar rendered above the table (filters, search). */
  toolbar?: React.ReactNode;
  className?: string;
}

export function DataTableShell({
  columns,
  children,
  toolbar,
  className,
}: DataTableShellProps) {
  return (
    <div
      className={[
        "overflow-hidden rounded-card border border-border bg-surface",
        "shadow-sm shadow-black/[0.02]",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {toolbar ? (
        <div className="border-b border-border p-4">{toolbar}</div>
      ) : null}
      <div className="arc-scroll overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-2/60">
              {columns.map((col) => (
                <th
                  key={col}
                  scope="col"
                  className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </div>
  );
}
