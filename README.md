# pinch-frontend

Next.js 16 (App Router, TypeScript, Tailwind v4) frontend for [Pinch](https://github.com/maciej-jedral/pinch).

This repo isn't meant to be run standalone — see the [`pinch`](https://github.com/maciej-jedral/pinch) meta-repo for the one-command local setup (`install.sh`), which wires this up together with the backend and a Postgres database via Docker Compose.

## Tooling

- `npm run lint` — ESLint
- `npm run format` / `npm run format:check` — Prettier
- `npm run typecheck` — TypeScript, strict mode
- `npm test` — Vitest + React Testing Library
- `npm run e2e` — Playwright end-to-end tests in `e2e/`, run from the meta repo (below)

## End-to-end tests

`e2e/` holds Playwright tests that drive the real UI against a real backend and database. With the local
stack up, run them from the meta repo: `docker compose run --rm e2e` (Playwright's image, nothing installed
on the host). Each run adds a Meal to the local database, and the backend allows 10 new Meals per IP a day;
past that, clear the counters with `docker compose exec backend bin/console cache:pool:clear cache.rate_limiter`.
A failed run leaves its trace in `test-results/`: `npx playwright show-trace <path>/trace.zip`.

In CI, `.github/workflows/e2e.yml` starts its own stack (Postgres, the backend's prod image, `next build` and
`next start`) and runs them on every non-draft PR here and in pinch-backend, against the other repo's `main`.
On failure the Playwright report is uploaded as the `playwright-report` artifact.

## Status

Live at [pinchapp.fyi](https://pinchapp.fyi): a cookbook of Meals with their nutrition, an AI chef that finds Meals, answers questions about one and drafts new ones, and a form to add a Meal.
