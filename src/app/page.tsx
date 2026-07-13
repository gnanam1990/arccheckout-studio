import { SiteFooter } from "@/components/site-footer";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col px-6 py-16">
      <section className="flex flex-1 flex-col justify-center gap-8">
        <div className="flex flex-col gap-3">
          <span className="inline-flex w-fit items-center rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300">
            Open Source · MIT
          </span>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            ArcCheckout Studio
          </h1>
          <p className="text-lg text-zinc-300">
            Build stablecoin checkout experiences on Arc.
          </p>
        </div>

        <p className="max-w-2xl text-base leading-relaxed text-zinc-400">
          ArcCheckout Studio is an open-source merchant checkout platform for
          defining products and prices, generating hosted checkout pages, and
          creating Arc USDC payment sessions. It is a work in progress — this
          page is the first public surface of the project.
        </p>

        <div className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-200">
          <p className="font-medium">Arc Testnet notice</p>
          <p className="mt-1 text-amber-200/80">
            ArcCheckout Studio currently targets Arc Testnet. Do not use it with
            real funds or in production. Payment and checkout functionality is
            not yet implemented.
          </p>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
