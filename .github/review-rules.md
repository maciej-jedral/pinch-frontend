# Review rules: pinch-frontend

Applied by the AI reviewer on top of the shared prompt. Keep each rule short and checkable.

- **Next.js 16 is newer than your training data.** Do not flag a Next API or convention as wrong only
  because it differs from older Next versions; flag it only when it is wrong for Next 16, and say how sure
  you are.
- **Server Components by default.** `'use client'` only where a component needs state, effects or browser
  APIs; keep it at the smallest leaf.
- **The backend is called from the server.** Data comes from server-side fetch to
  `BACKEND_INTERNAL_URL`; no backend URL or secret in client code or in a `NEXT_PUBLIC_` variable.
- **New behaviour has a test** (Vitest).
- **Bundlers:** dev uses webpack and prod uses Turbopack. A real customisation in `next.config.ts`'s
  `webpack()` needs its Turbopack counterpart, and the empty `turbopack: {}` stays.
- **Environment variables:** a new or changed variable must be mentioned in the PR description; Vercel
  needs it set and a manual redeploy.
