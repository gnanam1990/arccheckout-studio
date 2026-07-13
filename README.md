# ArcCheckout Studio

> Build stablecoin checkout experiences on Arc.

ArcCheckout Studio is an open-source merchant checkout platform for defining
products and prices, generating hosted checkout pages, and creating Arc USDC
payment sessions.

> **Status:** This project is in early development. The current repository
> ships only a minimal landing page. Product management, checkout sessions,
> and Arc payment integration are planned for future milestones — see the
> [Roadmap](./ROADMAP.md).

## What this project is (and is not)

This repository currently contains a minimal Next.js landing page and a
production-ready tooling baseline. It deliberately does **not** include:

- Wallet connection logic
- A PostgreSQL database
- Product or checkout-session functionality
- Arc payment-session creation logic
- Any dashboard or merchant UI beyond the landing page

Arc branding, logos, and artwork are not included or reproduced here.
"ArcCheckout Studio" is an independent, community project and is not affiliated
with or endorsed by Arc.

## ⚠️ Arc Testnet notice

ArcCheckout Studio currently targets **Arc Testnet**. Do not use it with real
funds or in production environments. Payment and checkout functionality is not
yet implemented.

## Tech stack

- [Next.js](https://nextjs.org/) App Router
- [TypeScript](https://www.typescriptlang.org/) (strict)
- [Tailwind CSS](https://tailwindcss.com/)
- [Vitest](https://vitest.dev/) unit tests
- [Playwright](https://playwright.dev/) end-to-end tests
- [ESLint](https://eslint.org/) + [Prettier](https://prettier.io/)
- [pnpm](https://pnpm.io/) on Node.js 22

## Requirements

- Node.js `>= 22`
- pnpm `>= 10` (this repo pins `pnpm@11.10.0` via `packageManager`)

## Getting started

```bash
# install dependencies
pnpm install

# start the dev server
pnpm dev
```

Then open <http://localhost:3000>.

Copy `.env.example` to `.env.local` if you want to override defaults:

```bash
cp .env.example .env.local
```

## Scripts

| Script              | Description                              |
| ------------------- | ---------------------------------------- |
| `pnpm dev`          | Start the Next.js dev server             |
| `pnpm build`        | Production build                         |
| `pnpm start`        | Run the production build                 |
| `pnpm lint`         | Run ESLint                               |
| `pnpm typecheck`    | Type-check with `tsc --noEmit`           |
| `pnpm test`         | Run unit tests (Vitest)                  |
| `pnpm test:e2e`     | Run end-to-end tests (Playwright)        |
| `pnpm format`       | Format the codebase with Prettier        |
| `pnpm format:check` | Check formatting without writing changes |

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](./CONTRIBUTING.md)
and the [Code of Conduct](./CODE_OF_CONDUCT.md) before opening a pull request.

## Security

To report a security vulnerability, see [SECURITY.md](./SECURITY.md). Please do
not open public issues for security reports.

## License

ArcCheckout Studio is released under the [MIT License](./LICENSE).
