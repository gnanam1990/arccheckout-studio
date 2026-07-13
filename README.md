# ArcCheckout Studio

> Build stablecoin checkout experiences on Arc.

ArcCheckout Studio is an open-source merchant checkout platform for defining
products and prices, generating hosted checkout pages, and creating Arc USDC
payment sessions.

> **Status:** This project is in early development. The repository ships a
> merchant UI (dashboard, products, checkouts, payments, webhooks, settings)
> and a PostgreSQL data foundation (merchants, products, prices, checkout
> sessions) with Drizzle ORM. Arc payment execution, wallet logic, webhook
> delivery, and refunds are deliberately deferred — see the
> [Roadmap](./ROADMAP.md).

## What this project is (and is not)

This repository contains a Next.js merchant UI and a PostgreSQL data
foundation with repositories and audit logging. It deliberately does **not**
include:

- Wallet connection logic
- Arc RPC integration
- Hosted checkout payment execution
- Webhook delivery logic
- Refund execution logic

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
- PostgreSQL `>= 14` for the database layer

## Getting started

```bash
# install dependencies
pnpm install

# copy environment variables and point DATABASE_URL at your Postgres instance
cp .env.example .env

# create the database and apply migrations
pnpm db:generate   # generate the SQL migration from the Drizzle schema
pnpm db:migrate    # apply pending migrations to the database
pnpm db:seed       # load demo data (1 merchant, 2 members, 5 products, 7 prices, 6 checkout sessions)

# start the dev server
pnpm dev
```

Then open <http://localhost:3000>.

### Database setup

The backend uses PostgreSQL with [Drizzle ORM](https://orm.drizzle.team). All
money is stored as integer base units in `bigint` columns — floating point is
never used for settlement. Public checkout tokens are random and unique; only
their SHA-256 hash is stored.

A quick local Postgres instance via Docker:

```bash
docker run --name arccheckout-postgres -e POSTGRES_USER=arccheckout \
  -e POSTGRES_PASSWORD=arccheckout -e POSTGRES_DB=arccheckout \
  -p 5432:5432 -d postgres:16

# create the dedicated test database
docker exec arccheckout-postgres psql -U arccheckout -d postgres \
  -c "CREATE DATABASE arccheckout_test;"
```

`.env` should look like:

```env
DATABASE_URL="postgresql://arccheckout:arccheckout@localhost:5432/arccheckout"
DATABASE_URL_TEST="postgresql://arccheckout:arccheckout@localhost:5432/arccheckout_test"
ARC_NETWORK="testnet"
```

### Database scripts

| Script             | Description                                                     |
| ------------------ | --------------------------------------------------------------- |
| `pnpm db:generate` | Generate a SQL migration from the current Drizzle schema        |
| `pnpm db:check`    | Detect schema drift between the schema and existing migrations  |
| `pnpm db:migrate`  | Apply pending migrations to the database                        |
| `pnpm db:seed`     | Load demo data (merchants, products, prices, checkout sessions) |
| `pnpm db:studio`   | Open Drizzle Studio to browse the database                      |

## Scripts

| Script              | Description                              |
| ------------------- | ---------------------------------------- |
| `pnpm dev`          | Start the Next.js dev server             |
| `pnpm build`        | Production build                         |
| `pnpm start`        | Run the production build                 |
| `pnpm lint`         | Run ESLint                               |
| `pnpm typecheck`    | Type-check with `tsc --noEmit`           |
| `pnpm test`         | Run unit + integration tests (Vitest)    |
| `pnpm test:e2e`     | Run end-to-end tests (Playwright)        |
| `pnpm format`       | Format the codebase with Prettier        |
| `pnpm format:check` | Check formatting without writing changes |

The Vitest suite includes repository integration tests that hit a real Postgres
database. The `DATABASE_URL_TEST` database is migrated automatically by the
test global setup; each test truncates all tables for isolation. Run `pnpm test`
once `DATABASE_URL_TEST` points at an empty database.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](./CONTRIBUTING.md)
and the [Code of Conduct](./CODE_OF_CONDUCT.md) before opening a pull request.

## Security

To report a security vulnerability, see [SECURITY.md](./SECURITY.md). Please do
not open public issues for security reports.

## License

ArcCheckout Studio is released under the [MIT License](./LICENSE).
