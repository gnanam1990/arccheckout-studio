import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  GitBranch,
  Globe,
  Layers,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { MarketingNavbar } from "@/components/marketing-navbar";
import { MarketingFooter } from "@/components/marketing-footer";
import { CheckoutPreviewCard } from "@/components/checkout-preview-card";
import { NetworkStatusChip } from "@/components/network-status-chip";
import { StatusBadge } from "@/components/status-badge";
import { buttonClasses } from "@/components/ui/button";

const benefits = [
  {
    icon: Boxes,
    title: "Products & prices",
    description:
      "Define products and stablecoin prices in one place, then reuse them across checkout flows.",
  },
  {
    icon: Globe,
    title: "Hosted checkout pages",
    description:
      "Generate shareable, branded checkout pages without standing up your own frontend.",
  },
  {
    icon: Layers,
    title: "Arc USDC sessions",
    description:
      "Create Arc USDC payment sessions tied to your products and prices.",
  },
  {
    icon: GitBranch,
    title: "Open source",
    description:
      "MIT-licensed and built in the open. Inspect, extend, and self-host on your terms.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <MarketingNavbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(109,94,246,0.12),transparent)]"
          />
          <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div className="arc-fade-up">
                <NetworkStatusChip />
                <h1 className="mt-5 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
                  Build stablecoin checkout experiences on Arc.
                </h1>
                <p className="mt-5 max-w-xl text-lg text-muted">
                  ArcCheckout Studio is an open-source merchant checkout
                  platform for defining products and prices, generating hosted
                  checkout pages, and creating Arc USDC payment sessions.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href="/dashboard"
                    className={buttonClasses("primary", "lg")}
                  >
                    Get started
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/design-system"
                    className={buttonClasses("outline", "lg")}
                  >
                    View design system
                  </Link>
                </div>
                <p className="mt-4 text-xs text-muted">
                  No account required. This is an early, in-progress build.
                </p>
              </div>

              <div className="flex justify-center lg:justify-end">
                <div className="arc-fade-up">
                  <CheckoutPreviewCard
                    merchantName="Acme Store"
                    productName="Annual subscription"
                    amount="24.00"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Product preview */}
        <section className="border-y border-border bg-surface/40">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-center">
              <div>
                <StatusBadge status="demo">Product preview</StatusBadge>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                  A checkout platform for stablecoin merchants
                </h2>
                <p className="mt-4 max-w-xl text-muted">
                  ArcCheckout Studio brings products, prices, hosted checkout
                  pages, and Arc USDC payment sessions together behind a clean,
                  merchant-friendly interface. The UI below is a static preview
                  of where the product is headed.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { k: "Products", v: "Define & reuse" },
                  { k: "Prices", v: "USDC-denominated" },
                  { k: "Checkouts", v: "Hosted pages" },
                  { k: "Sessions", v: "Arc Testnet" },
                ].map((item) => (
                  <div
                    key={item.k}
                    className="rounded-card border border-border bg-surface p-4 shadow-sm shadow-black/[0.02]"
                  >
                    <p className="text-xs text-muted">{item.k}</p>
                    <p className="mt-1 text-sm font-medium">{item.v}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Merchant benefits */}
        <section id="benefits" className="scroll-mt-20">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <StatusBadge status="neutral">Benefits</StatusBadge>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                Built for merchants accepting stablecoins
              </h2>
              <p className="mt-4 text-muted">
                Everything you need to model a catalogue and present a checkout
                — without the boilerplate of stitching it together yourself.
              </p>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {benefits.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className="rounded-card border border-border bg-surface p-5 shadow-sm shadow-black/[0.02] transition-colors motion-safe:duration-150 hover:border-accent/30"
                  >
                    <div
                      aria-hidden="true"
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-2 text-accent"
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold">
                      {benefit.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-muted">
                      {benefit.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Hosted checkout */}
        <section
          id="checkout"
          className="scroll-mt-20 border-y border-border bg-surface/40"
        >
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div className="order-2 flex justify-center lg:order-1 lg:justify-start">
                <CheckoutPreviewCard
                  merchantName="Acme Store"
                  productName="Pro plan — monthly"
                  amount="12.00"
                />
              </div>
              <div className="order-1 lg:order-2">
                <StatusBadge status="demo">Hosted checkout</StatusBadge>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                  One link to collect stablecoin payments
                </h2>
                <p className="mt-4 max-w-xl text-muted">
                  Each checkout page is a hosted, branded payment surface tied
                  to a product and price. Customers pay in USDC on Arc; you
                  track sessions from the dashboard. Checkout delivery is
                  planned for a later milestone.
                </p>
                <ul className="mt-6 space-y-3 text-sm">
                  {[
                    "Branded, shareable payment pages",
                    "USDC-denominated pricing on Arc",
                    "Session status surfaced in the dashboard",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Receipt className="h-4 w-4 text-accent" />
                      <span className="text-muted">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Open source */}
        <section id="open-source" className="scroll-mt-20">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="rounded-card-lg border border-border bg-surface p-8 shadow-sm shadow-black/[0.02] sm:p-12">
              <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
                <div>
                  <StatusBadge status="neutral">Open source</StatusBadge>
                  <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                    MIT-licensed and built in the open
                  </h2>
                  <p className="mt-4 max-w-xl text-muted">
                    ArcCheckout Studio is community software. Read the source,
                    run it yourself, and contribute back. No proprietary
                    lock-in, no hidden telemetry.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link
                      href="/LICENSE"
                      className={buttonClasses("outline", "md")}
                    >
                      <ShieldCheck className="h-4 w-4" />
                      MIT License
                    </Link>
                    <Link
                      href="/CONTRIBUTING.md"
                      className={buttonClasses("ghost", "md")}
                    >
                      Contributing
                    </Link>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-card border border-border bg-surface-2 p-4">
                    <p className="font-mono text-2xl font-semibold">MIT</p>
                    <p className="mt-1 text-xs text-muted">License</p>
                  </div>
                  <div className="rounded-card border border-border bg-surface-2 p-4">
                    <p className="font-mono text-2xl font-semibold">v0.1</p>
                    <p className="mt-1 text-xs text-muted">Early stage</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Arc Testnet notice */}
        <section>
          <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
            <div className="rounded-card-lg border border-warning/20 bg-warning/5 p-6">
              <p className="font-medium text-warning">Arc Testnet notice</p>
              <p className="mt-1 text-sm text-muted">
                ArcCheckout Studio currently targets Arc Testnet. Do not use it
                with real funds or in production. Payment and checkout
                functionality is not yet implemented — this build is the visual
                and structural foundation only.
              </p>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
