# Security Policy

## Supported versions

ArcCheckout Studio is in early development and only a minimal landing page is
shipped today. Security fixes are applied to the latest `main` branch only;
no version backports are provided at this stage.

| Version | Supported          |
| ------- | ------------------ |
| main    | :white_check_mark: |
| tagged  | Best-effort        |

## Reporting a vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report vulnerabilities privately:

1. Open a GitHub Security Advisory using
   ["Report a vulnerability"](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)
   on this repository, **or**
2. Email the maintainers directly if a contact address is listed in the
   repository profile.

Please include:

- A description of the issue and its impact.
- Steps to reproduce, including any relevant configuration.
- Affected versions/commits.
- Suggested mitigation or fix, if you have one.

We will acknowledge receipt as soon as practicable and aim to keep you informed
of remediation progress. Please give us reasonable time to investigate and
patch before any public disclosure.

## Security considerations

This project targets **Arc Testnet** and does not yet implement payment or
checkout functionality. Even so:

- Do not handle real funds or production secrets with this project.
- Keep secrets out of the repository. Use `.env.local` (git-ignored) and never
  commit real credentials. `.env.example` contains only non-sensitive
  placeholders.
- Treat any wallet keys, API keys, or merchant secrets as highly sensitive and
  never log or expose them in client-side code.

## Known limitations

- No authentication, authorization, or session management is implemented yet.
- No database or persistent storage is present.
- No payment or wallet logic is present.
- The application is not hardened for production deployment.
