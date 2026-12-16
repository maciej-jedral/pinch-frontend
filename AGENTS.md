<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# pinch-frontend — agent notes

Read the meta repo's `AGENTS.md` first. Decisions and their reasons: `docs/adr/` here and `../docs/adr/`
in the meta repo.

- **Read the Next 16 docs before writing Next code** (see the block above):
  `docker compose exec frontend cat node_modules/next/dist/docs/…`.
- **Tooling** (inside the container): `npm test` (Vitest), `npm run lint`, `npm run typecheck`,
  `npm run format`.
- **Hosting** — Vercel Hobby via the GitHub integration (push to `main` → prod, PR → preview), functions
  in `fra1`, domains `pinchapp.fyi` + `www` (redirect). Server-side fetch to
  `BACKEND_INTERNAL_URL=https://api.pinchapp.fyi`; env changes need a manual Redeploy. Node 24
  (`engines` in `package.json`, read by Vercel and CI).
- **CI** — `.github/workflows/checks.yml`: on PRs and pushes to `main`, job **Checks** runs `npm ci`,
  lint, typecheck, `format:check`, test (no build: Vercel builds every PR). `main` has a GitHub ruleset
  (no bypass): PR required, **Checks** and **Vercel** must pass. `.github/workflows/code-review.yml` runs the AI reviewer
  (meta `AGENTS.md`); its rules for this repo: `.github/review-rules.md`.
- **Bundlers** — webpack in dev, Turbopack in prod. `next.config.ts` has a `webpack()` override (watch
  polling only) and a load-bearing empty `turbopack: {}`; mirror any real webpack customisation.
