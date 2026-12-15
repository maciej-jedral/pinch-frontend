# 0003. Webpack in development, Turbopack in production

- **Status:** Accepted (recorded retroactively on 2026-12-15)

## Context

Local development runs in Docker with the source bind-mounted. Turbopack's file watcher does not see
changes through the bind mount (tested).

## Decision

`next dev --webpack` locally, with watch polling. Production builds use Turbopack.

## Alternatives considered

- **Turbopack in development** — no hot reload through the bind mount.

## Consequences

- `next.config.ts` has a `webpack()` override (watch polling only) and a load-bearing empty
  `turbopack: {}`.
- Any real webpack customisation must be mirrored for Turbopack.
