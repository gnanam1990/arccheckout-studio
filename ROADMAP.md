# Roadmap

This document describes the high-level direction of ArcCheckout Studio. It is
intentionally short and will evolve. Nothing here is a commitment or a
release date.

The project is in early development. The current milestone establishes a
production-ready tooling baseline and a minimal public landing page. The
items below describe where the project is headed — they are **not** yet
implemented.

## Guiding principles

- Stay open-source under the MIT License.
- Target Arc Testnet first; never handle real funds until the platform is
  hardened.
- Keep a clean separation between merchant tooling and on-chain payment logic.
- Ship incrementally, with tests and type-safety as first-class concerns.

## Current milestone

- ✅ Minimal landing page (name, tagline, description, Arc Testnet notice,
  MIT notice).
- ✅ Tooling baseline (lint, typecheck, unit tests, e2e tests, build) in CI.
- ✅ Repository health files (README, CONTRIBUTING, SECURITY, etc.).

## Next milestones (planned, not started)

These are deliberately out of scope for the current task and will be tackled
in subsequent milestones:

- **Product & price models** — define products and prices without a database
  or wallet logic.
- **Hosted checkout pages** — render checkout pages from product/price
  definitions.
- **Arc USDC payment sessions** — create payment sessions on Arc Testnet.
- **Persistence layer** — introduce storage (database) only when the
  in-memory models are stable.
- **Wallet & key handling** — add wallet logic last, with a dedicated security
  review.

## Explicitly out of scope for now

- Real-fund / mainnet support.
- Reusing or reproducing Arc branding, logos, or artwork.
- Any feature beyond the landing page until its milestone is started.
