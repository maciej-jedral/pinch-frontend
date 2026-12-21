# Review rules: pinch-frontend

Applied by the AI reviewer on top of the shared prompt. Keep each rule short and checkable.

- **Next.js 16 is newer than your training data.** Do not flag a Next API or convention as wrong only
  because it differs from older Next versions; flag it only when it is wrong for Next 16, and say how sure
  you are.
- **Server Components by default.** `'use client'` only where a component needs state, effects or browser
  APIs; keep it at the smallest leaf.
- **Pages get their data from the server.** Rendered data comes from server-side fetch to
  `BACKEND_INTERNAL_URL`. Only calls whose per-IP limit must see the visitor (the chef, adding Foods and
  Meals) go from the browser to `NEXT_PUBLIC_API_URL`. No secret in client code or in a `NEXT_PUBLIC_`
  variable.
- **New behaviour has a test** (Vitest).
- **Bundlers:** dev uses webpack and prod uses Turbopack. A real customisation in `next.config.ts`'s
  `webpack()` needs its Turbopack counterpart, and the empty `turbopack: {}` stays.
- **Environment variables:** a new or changed variable must be mentioned in the PR description; Vercel
  needs it set and a manual redeploy.
