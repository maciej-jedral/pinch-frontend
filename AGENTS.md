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
- **Design** — [`docs/design.md`](docs/design.md) is the design guide (colours, type, lines, icons,
  motion, layout), with the cookbook as the reference screen; read it before UI work and update it when
  the look changes. The look is still provisional.
- **App** — `/` is the cookbook.
  `src/app/(cookbook)/layout.tsx` fetches the Meal list and renders `components/cookbook/Cookbook` (list
  column, detail pane, the chosen tab kept across Meals); `(cookbook)/page.tsx` shows the chef's welcome
  (`ChefWelcome`, [spec 0002](docs/specs/0002-chef-invitations.md); on phones `MealList` shows it as a
  line under the search), `(cookbook)/meals/[id]/page.tsx` the chosen Meal, rendered on first visit
  (`generateStaticParams` → `[]`).
  `src/lib/meals.ts` fetches server side with `revalidate: 3600` (the list also tagged `meals`); a `404` is `notFound()`, any other
  failure throws and is never cached, so the last good page keeps being served. With no good page, the root
  `src/app/error.tsx` shows "Meals are unavailable right now". A Vercel build that can't reach the backend
  fails. Formatting lives in `src/lib/format.ts`; the backend does all calculation.
  A Meal's `diet` (`vegan`, `vegetarian` or null, from the backend, [spec 0009](../docs/specs/0009-vegetarian-and-vegan-meals.md))
  shows as `DietMark` (a sprout or a leaf in `--diet`, leaf green): at the right edge of its `MealList` row, and
  after "Serves N" with the word in `MealDetail`; any other value shows nothing. A Food's `categories`
  are typed in `src/lib/foods.ts` and passed through, never shown. Icons, `apple-icon` and
  `manifest.ts` sit at the app root.
- **The chef** ([spec 0005](../docs/specs/0005-ask-the-chef.md)) — a browser-side API call (`API_URL`
  and timeouts in `src/lib/api.ts`): `src/lib/chef.ts` posts typed words (JSON) or a recording (multipart `audio`) to
  `${NEXT_PUBLIC_API_URL}/api/chef` (default `http://localhost:8000`; on Vercel `https://api.pinchapp.fyi`
  for Production and Preview, inlined at build time, so a change needs a Redeploy) and returns `reply`,
  `resting` (429) or `off` (anything else, no network, 45 s timeout); unknown Action types are dropped.
  `MealList` holds the hat (`ChefHat`), the "Ask the chef" row and the reply line; the chef's result
  lives in page state only. `useRecorder` records WebM or
  MP4 (Safari), 15 s at most, and gives an `AnalyserNode` that `VoiceDots` reads. While listening, a click
  outside the hat (not a touch) sends and is swallowed; Esc cancels. From md up at `/`, `Cookbook` moves to
  the chef's first find with `router.replace`. Tests mock `askChef`; recording is checked by hand.
- **The chef at a Meal** ([spec 0006](../docs/specs/0006-chef-at-the-meal.md)) — `MealChef` under the tab
  panel in `MealDetail`: voice only (the same hat, `useRecorder`, `VoiceDots`, click-outside sends, Esc
  cancels). `askChef(audio, { mealId, history })` sends the last 20 Exchanges; the backend picks how many
  the chef sees. The answer shows and `useSpeech` reads it with the browser's `speechSynthesis` (a voice
  for the reply's `language`; none → text only; `prime()` on the tap unlocks speech on iPhones; stops on
  unmount). Only the latest Exchange shows, _Earlier (N)_ the rest. `useMealConversation` keeps it per
  Meal in `localStorage` (`pinch.chef.meal.<id>`, dropped 12 h after the last Exchange; × clears).
  `CrossIcon` is the shared ×.
- **Adding a Meal** ([spec 0007](../docs/specs/0007-add-a-meal.md)) — `(cookbook)/meals/new/page.tsx`
  loads the catalog server side (`listFoods`, never cached) and renders `MealForm` in the detail pane
  (`Cookbook` treats `/meals/new` like an open Meal: full screen on phones). The way in: the third line
  of `ChefWelcome` and the last row of the full `MealList`. Browser side, so the backend's per-IP limits
  see the visitor: `addFood` (`src/lib/foods.ts`: `food` with `created`, `notFood`, `limited` with the backend's 429 sentence, `off`) and
  `addMeal` (`src/lib/meals.ts`: `added`, `invalid` with the backend's message, `tooMany`, `failed`).
  `MealForm` checks `MEAL_LIMITS` first and puts one message under the first broken field; failures
  keep the input. After saving, the server action `mealAdded` (`src/lib/revalidate.ts`) expires the
  `meals` tag with `updateTag`, then the router opens the new Meal. `FoodPicker` is an ARIA combobox
  over the catalog whose last option asks the chef for a new Food (a new Food shows a green line, its estimate read-only behind _Details_).
  `SortableList` reorders Ingredients and steps: dnd-kit's mouse and touch sensors by the ⋮⋮ handle; the
  keyboard (Space, ↑/↓, Space or Esc) is handled on the handle itself, with an `aria-live` line.
- **The chef drafts the Meal** ([spec 0008](../docs/specs/0008-chef-drafts-the-meal.md)) — `DraftChef`,
  the line above `MealForm`'s fields: a pasted or typed recipe (up to 4000 characters on an empty form,
  300 for a change) or a recording (60 s at most, `useRecorder` `maxMs`) goes with the current form to
  `draftMeal` (`src/lib/chef.ts`, `POST /api/chef/meal-draft`: `drafted`, `nothingHeard`, `tooMany`, `off`).
  Enter or the quiet _Fill the form_ / _Send_ link sends; the hat at the line's right end records and thinks
  while the chef writes, with `PotLoader` (the stirring pot, portalled to `body`, the rest of the page `inert`) over the whole screen for at least 2 s (`MIN_POT_MS`, `atLeast` in `src/lib/atLeast.ts`); Save shows the same `PotLoader`; the fields are a disabled `fieldset` meanwhile. `useMealDraft`
  keeps the form in `localStorage` (`pinch.meal.draft`, a `useSyncExternalStore` store; cleared by _Start
  over_ and after saving). `fromReply` maps the reply: a matched Food fills its row, an unmatched one stays
  `pending` and `FoodPicker` offers to add it; on picking, `resolveQuantity` (`src/lib/units.ts`) turns the
  chef's amount into the Food's unit or Measure. _Undo_ restores the form before the chef's last change while
  nothing has been edited since. Tests mock `draftMeal`.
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
