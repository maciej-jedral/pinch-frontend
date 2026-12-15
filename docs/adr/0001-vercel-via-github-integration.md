# 0001. Vercel via the GitHub integration

- **Status:** Accepted (recorded retroactively on 2026-12-15)

## Context

The frontend needs hosting with HTTPS and per-PR previews.

## Decision

Vercel Hobby with the GitHub integration: push to `main` → production, PR → preview. Functions are pinned to
`fra1`. Domains `pinchapp.fyi` and `www` (redirect).

## Alternatives considered

- **Deploying from GitHub Actions** — configuration to write and maintain; previews would need extra work.

## Consequences

- Zero deploy config, free previews.
- There is no CI workflow; Vercel's `next build` (typecheck) is the only merge gate.
- Environment variable changes need a manual Redeploy in the dashboard.
