import Link from "next/link";

const columns = [
  {
    heading: "Product",
    links: [
      { href: "/dashboard", label: "Overview" },
      { href: "/products", label: "Products" },
      { href: "/checkouts", label: "Checkouts" },
      { href: "/design-system", label: "Design system" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { href: "/#benefits", label: "Benefits" },
      { href: "/#checkout", label: "Hosted checkout" },
      { href: "/#open-source", label: "Open source" },
      { href: "/ROADMAP.md", label: "Roadmap" },
    ],
  },
  {
    heading: "Project",
    links: [
      { href: "/LICENSE", label: "MIT License" },
      { href: "/CONTRIBUTING.md", label: "Contributing" },
      { href: "/SECURITY.md", label: "Security" },
      { href: "/CODE_OF_CONDUCT.md", label: "Code of Conduct" },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-surface/40">
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          <div className="col-span-2 sm:col-span-1">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-fg"
              >
                <span className="h-3 w-3 rounded-sm bg-accent-fg/90" />
              </span>
              <span className="text-sm font-semibold tracking-tight">
                ArcCheckout Studio
              </span>
            </div>
            <p className="mt-3 max-w-xs text-sm text-muted">
              Open-source merchant checkout for the Arc network.
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.heading}>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                {col.heading}
              </p>
              <ul className="mt-3 space-y-2">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-sm text-muted sm:flex-row sm:items-center">
          <p>© 2026 ArcCheckout Studio contributors.</p>
          <p>
            Released under the{" "}
            <Link
              href="/LICENSE"
              className="text-foreground underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              MIT License
            </Link>
            . ArcCheckout Studio is an independent community project and is not
            affiliated with Arc.
          </p>
        </div>
      </div>
    </footer>
  );
}
