# pinch-frontend

Next.js 16 (App Router, TypeScript, Tailwind v4) frontend for [Pinch](https://github.com/maciej-jedral/pinch).

This repo isn't meant to be run standalone — see the [`pinch`](https://github.com/maciej-jedral/pinch) meta-repo for the one-command local setup (`install.sh`), which wires this up together with the backend and a Postgres database via Docker Compose.

## Tooling

- `npm run lint` — ESLint
- `npm run format` / `npm run format:check` — Prettier
- `npm run typecheck` — TypeScript, strict mode
- `npm test` — Vitest + React Testing Library

## Status

Live at [pinchapp.fyi](https://pinchapp.fyi): a cookbook of Meals with their nutrition, an AI chef that finds Meals, answers questions about one and drafts new ones, and a form to add a Meal.
