"use client";

import * as React from "react";
import { Menu } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { NetworkStatusChip } from "@/components/network-status-chip";

export interface DashboardTopbarProps {
  onOpenSidebar: () => void;
  /** Optional right-aligned actions (e.g. create buttons). */
  actions?: React.ReactNode;
  title?: string;
}

export function DashboardTopbar({
  onOpenSidebar,
  actions,
  title,
}: DashboardTopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-md sm:px-6">
      <button
        type="button"
        onClick={onOpenSidebar}
        aria-label="Open navigation menu"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      {title ? (
        <h1 className="truncate text-sm font-semibold text-foreground">
          {title}
        </h1>
      ) : null}

      <div className="ml-auto flex items-center gap-2">
        {actions}
        <div className="hidden sm:block">
          <NetworkStatusChip />
        </div>
        <ThemeToggle />
      </div>
    </header>
  );
}
