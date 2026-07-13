"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { dashboardNav, toolsNav } from "@/lib/dashboard-nav";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DashboardSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-fg"
          >
            <span className="h-3 w-3 rounded-sm bg-accent-fg/90" />
          </span>
          <span className="text-sm font-semibold tracking-tight">
            ArcCheckout Studio
          </span>
        </Link>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Dashboard">
        {dashboardNav.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={[
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors motion-safe:duration-150",
                active
                  ? "bg-surface-2 font-medium text-foreground"
                  : "text-muted hover:bg-surface-2/60 hover:text-foreground",
                "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
              ].join(" ")}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border px-3 py-3">
        <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted">
          Tools
        </p>
        <div className="space-y-1">
          {toolsNav.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors motion-safe:duration-150",
                  active
                    ? "bg-surface-2 font-medium text-foreground"
                    : "text-muted hover:bg-surface-2/60 hover:text-foreground",
                  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
                ].join(" ")}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
