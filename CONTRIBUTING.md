# Contributing to ArcCheckout Studio

Thanks for your interest in contributing! This guide covers how to get set up
and the expectations for contributions.

## Prerequisites

- Node.js `>= 22`
- pnpm (`>= 10`; this repo pins `pnpm@11.10.0`)

## Setup

```bash
git clone <repo-url>
cd arccheckout-studio
pnpm install
```

Copy the example env file if you want to override defaults:

```bash
cp .env.example .env.local
```

## Development workflow

1. Create a branch from `main`:

   ```bash
   git checkout -b feat/my-change
   ```

2. Make your change. Keep commits focused.

3. Before pushing, run the full local check suite and fix every error:

   ```bash
   pnpm format:check
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   ```

   You can also run end-to-end tests (requires a one-time browser install):

   ```bash
   pnpm test:e2e:install
   pnpm test:e2e
   ```

4. Push your branch and open a pull request using the PR template.

## Code style

- Format with Prettier: `pnpm format`.
- Lint with ESLint: `pnpm lint`. Do not disable rules without justification.
- TypeScript is strict; avoid `any` and `@ts-ignore`.
- Prefer the `@/*` import alias over deep relative imports.
- Match the style and structure of the surrounding code.

## Commit messages

Use a short, imperative summary line (max ~72 characters), optionally followed
by a blank line and a body explaining _why_. Reference issues where relevant
(e.g. `Closes #123`).

## Pull requests

- One logical change per PR.
- Include a clear description and link to any related issue.
- Ensure all CI checks pass: lint, typecheck, test, and build.
- Do not include unrelated formatting churn.

## Reporting issues

- Bugs: use the bug report issue template.
- Features: use the feature request issue template.
- Security: follow [SECURITY.md](./SECURITY.md) — do not open public issues.

## Scope

Please keep early contributions aligned with the project's current scope. See
the [Roadmap](./ROADMAP.md) and the main [README](./README.md) for what is and
isn't yet in scope. The project deliberately does not include wallet logic,
databases, or payment-session logic yet.

## Code of Conduct

Participation in this project is governed by the
[Code of Conduct](./CODE_OF_CONDUCT.md). Please be respectful and
constructive.
