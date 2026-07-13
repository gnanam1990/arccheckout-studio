"use client";

import * as React from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Drawer } from "@/components/drawer";
import { buttonClasses } from "@/components/ui/button";

const links = [
  { href: "/#benefits", label: "Benefits" },
  { href: "/#checkout", label: "Checkout" },
  { href: "/#open-source", label: "Open source" },
  { href: "/design-system", label: "Design system" },
];

export function MarketingNavbar() {
  const [open, setOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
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

        <nav
          aria-label="Marketing"
          className="ml-6 hidden items-center gap-1 md:flex"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/dashboard"
            className={buttonClasses("primary", "sm", "hidden sm:inline-flex")}
          >
            Get started
          </Link>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className={buttonClasses("primary", "sm", "sm:hidden")}
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>
      </div>

      <Drawer open={open} onClose={() => setOpen(false)} title="Menu">
        <div className="space-y-1 p-4">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/dashboard"
            onClick={() => setOpen(false)}
            className="mt-2 block rounded-lg bg-accent px-3 py-2 text-center text-sm font-medium text-accent-fg"
          >
            Get started
          </Link>
        </div>
      </Drawer>
    </header>
  );
}
