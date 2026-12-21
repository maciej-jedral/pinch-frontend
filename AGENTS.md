<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# pinch-frontend — agent notes

Read the meta repo's `AGENTS.md` first. Decisions and their reasons: `docs/adr/` here and `../docs/adr/`
in the meta repo. What each feature does: the specs in `../docs/specs/` and `docs/specs/`.

- **Next 16 docs** (see the block above) are read inside the container:
  `docker compose exec frontend cat node_modules/next/dist/docs/…`.
- **Design** — [`docs/design.md`](docs/design.md) is the design guide (colours, type, lines, icons,
  motion, layout), with the cookbook as the reference screen; read it before UI work and update it when
  the look changes. The look is still provisional.
- **Layout** — one screen: `src/app/(cookbook)/layout.tsx` fetches the Meal list and renders
  `components/cookbook/Cookbook` (list column and detail pane; on phones an open Meal is full screen). The
  pane shows the chef's welcome (`(cookbook)/page.tsx`), a Meal (`meals/[id]`) or the new-Meal form
  (`meals/new`). Components and their hooks live in `src/components/cookbook/`; backend calls, formatting
  and unit conversion in `src/lib/`. The backend does all calculation.
- **Server-side data** — Meals (`src/lib/meals.ts`) and the Food catalog (`listFoods`, never cached) are
  fetched from `BACKEND_INTERNAL_URL`. Meals use `revalidate: 3600` (the list also tagged `meals`, expired
  by the server action in `src/lib/revalidate.ts` after a Meal is added). A `404` is `notFound()`; any other
  failure throws and is never cached, so the last good page keeps being served, and with none
  `src/app/error.tsx` shows. A Vercel build that can't reach the backend fails.
- **Browser-side calls** — the chef (`src/lib/chef.ts`) and adding Foods and Meals (`src/lib/foods.ts`,
  `src/lib/meals.ts`) go from the browser to `NEXT_PUBLIC_API_URL` (`src/lib/api.ts`), so the backend's
  per-IP limits see the visitor. The variable is inlined at build time: a change needs a Redeploy. Each
  call returns a small tagged result (e.g. `reply` / `resting` / `off`) the components switch on.
- **Browser state** — a Meal's chef Conversation and the unsaved new-Meal form are kept in
  `localStorage` (`useMealConversation`, `useMealDraft`); speech is the browser's `speechSynthesis`
  (`useSpeech`).
- **Tests** mock the `src/lib` API calls; recording and speech are checked by hand.
- **E2E** — Playwright in `e2e/` (how to run: `README.md`). Tests find elements by role and accessible
  name or label only, and use seed Foods from the backend's `data/meals.json`: CI has no Groq key, and a
  request to `/api/chef…` or `POST /api/foods` fails the test. Renaming a label means changing the test in
  the same PR. The Playwright image tag in the meta repo's `docker-compose.yml` must match
  `@playwright/test` (pinned exactly).
- **Tooling** (inside the container): `npm test` (Vitest), `npm run lint`, `npm run typecheck`,
  `npm run format` (Prettier also checks this file).
- **Hosting** — Vercel Hobby via the GitHub integration (push to `main` → prod, PR → preview), functions
  in `fra1`, domains `pinchapp.fyi` + `www` (redirect). `BACKEND_INTERNAL_URL` and `NEXT_PUBLIC_API_URL`
  are both `https://api.pinchapp.fyi` there; env changes need a manual Redeploy. Node 24 (`engines` in
  `package.json`, read by Vercel and CI).
- **CI** — `.github/workflows/checks.yml`: on PRs and pushes to `main`, job **Checks** runs `npm ci`,
  lint, typecheck, `format:check`, test (no build: Vercel builds every PR). `e2e-pr.yml` calls the reusable
  `e2e.yml` (check **E2E / Add a Meal**), which pinch-backend's PRs call too. `main` has a GitHub ruleset
  (no bypass): PR required, **Checks** and **Vercel** must pass. AI review rules for this repo:
  `.github/review-rules.md`.
- **Bundlers** — webpack in dev, Turbopack in prod. `next.config.ts` has a `webpack()` override (watch
  polling only) and a load-bearing empty `turbopack: {}`; mirror any real webpack customisation.
