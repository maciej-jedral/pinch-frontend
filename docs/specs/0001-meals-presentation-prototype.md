# 0001. Meals presentation prototype

- **Status:** Implemented
- **Date:** 2026-12-17
- **Implemented in:** the local branch `prototype/cookbook`, never pushed. The first real slice,
  [spec 0004](https://github.com/maciej-jedral/pinch/blob/main/docs/specs/0004-read-only-cookbook.md) in the
  meta repo, builds its outcome properly.

## Problem

Before building the first domain slice we don't know how Pinch should present Meals. The direction is
decided: Pinch opens on your Meals, a cookbook you browse for ideas or to find a specific Meal. How the
list and a Meal's details relate is not. A throwaway prototype lets the user click through three
layouts on desktop and mobile and pick one, or combine parts of several.

## Goals

- Show five example Meals in three different layouts, switchable in the browser, on desktop and mobile.
- Settle the visual language (below) by seeing it, not describing it.
- End with a verdict: which layout, what to change. It feeds the spec for the first real slice.

## Non-goals

- Backend, API, database, persistence. Data is hard-coded and read-only.
- Adding or editing Meals or Foods (later: AI-assisted, e.g. nutrition and recipe suggestions from AI).
- Voice control, or any placeholder for it (later: its own voice UI and its own prototype).
- History (how often or when a Meal was eaten), Portions, logging, calendar, daily totals.
- Scaling a Meal to N servings ("cook for N"): maybe later.
- Tags, photos, categories, meal slots, favourites, sorting controls, dark mode.
- Tests, error handling, accessibility polish beyond what plain semantic HTML gives.
- Merging to `main`: merging the frontend releases it.

## Requirements

- **R1.** `/prototype/cookbook` shows the Meals screen: a small "Meals" heading, a search field, and the
  names of five Meals, alphabetical. Nothing else.
- **R2.** Typing in the search filters the names by case-insensitive substring of the Meal name, as you
  type. With no match it shows "No meals match".
- **R3.** Choosing a Meal shows its details, and only then: name, "Serves N", Ingredients (Food and
  quantity), "Nutrition per serving", Preparation.
- **R4.** Ingredients given in a Measure show both the Measure and the base unit: `3 egg (150 g)`.
- **R5.** "Nutrition per serving" is a two-column table of the six Standard Nutrients (Energy kcal,
  Protein, Carbohydrate, Sugar, Fat, Fibre g), computed by the domain-model rules: per 100 g/ml on the
  Food, scaled by the Ingredient quantity, summed, divided by the yield. Energy is a whole number; grams
  have one decimal.
- **R6.** Under the table, a "Show breakdown" text link reveals per-Ingredient columns of the same
  Nutrients for the whole Meal per serving; "Hide breakdown" closes it. Hidden by default.
- **R7.** `?variant=A|B|C` selects the layout (default A); `?meal=<id>` selects the Meal. The browser back
  button closes the details where the layout opened them as a separate view.
- **R8.** A floating bar at the bottom centre shows `A · Grid → page` (etc.) with ← and → buttons that
  cycle the variant, keeping the selected Meal. The ← / → keys do the same unless the search field has
  focus. The bar is not rendered when `NODE_ENV === "production"`.
- **R9.** Every variant works at 375 px and at 1280 px wide without horizontal scrolling.

### The three variants

- **A — Grid → page.** Names in a grid of hairline cells (1 column on phones, 2 from `sm`, 3 from `lg`).
  Choosing one replaces the screen with the details and a "← Meals" text link back.
- **B — List + panel.** From `md` up: names in a narrow left column, details of the selected Meal on the
  right, both always visible; the first Meal is selected when none is. Below `md`: the list alone, and
  choosing a Meal shows the details full-screen with "← Meals" (like A).
- **C — Expand in place.** One column of names. Choosing one unfolds its details under the name;
  choosing it again folds them. One Meal open at a time.

## Design

**Visual language** (applies to every variant; the switcher bar is the only exception):

- One screen, one job: browse Meals and find one. Anything that doesn't serve that is left out.
- Details on demand: names first, details on choosing, breakdown behind a link.
- Light only: near-white background, near-black text, greys for secondary text and hairlines.
- No colour accent. Selection and focus are shown by weight or a thin line.
- No cards, rounded boxes, shadows, icons (a text arrow `←` is fine), badges, illustrations.
  Hairline dividers only where a separation is needed.
- One typeface (Geist Sans, already loaded in `layout.tsx`), at most three sizes and two weights;
  numbers use tabular figures (`tabular-nums`). Meal names are large; the list reads like a menu.
- No app bar, menu or logo. The Meals screen is: heading, search (a single underlined field, placeholder
  "Search"), names.
- Generous whitespace; almost no motion (no slide-ins; an instant or very short fade at most).
- Wording uses domain-model terms, short: "Meals", "Search", "Serves 2", "Ingredients", "Nutrition per
  serving", "Preparation", "Show breakdown", "No meals match". No helper text.
- Clean and clear, the way the interiors in _2001: A Space Odyssey_ are, but not themed after it: no
  sci-fi type, no HAL red, no references.

**Files** — `pinch-frontend`, branch `prototype/cookbook`, all under `src/app/prototype/cookbook/`:

- `data.ts` — types (`Food`, `Measure`, `Ingredient`, `Meal`, `Nutrition`), the seed data below, and the
  calculations: Measure → base unit, Ingredient nutrition, Meal nutrition per serving.
- `page.tsx` — Server Component; reads `searchParams` (a Promise in Next 16, typed with
  `PageProps<"/prototype/cookbook">`) and passes `variant`, `meal` to the client tree. Read
  `node_modules/next/dist/docs/` on `page.md` and `use-router.md` before writing it.
- `Cookbook.tsx` — client; renders the chosen variant and the switcher; updates the URL with
  `router.push` (choosing a Meal, so back works) and `router.replace` (switching variant).
- `MealDetail.tsx` — client; shared by all three variants: R3–R6.
- `VariantA.tsx`, `VariantB.tsx`, `VariantC.tsx` — each owns its own layout; they share only `data.ts`,
  `MealDetail` and a tiny search field if convenient.
- `Switcher.tsx` — R8.

**Seed data** — five Meals, alphabetical: Banana oat pancakes, Chicken & tomato rice, Overnight oats,
Spaghetti carbonara, Tomato & garlic pasta. Their Foods (per 100 g or ml: kcal, protein, carbohydrate,
sugar, fat, fibre; Measures):

| Food            | Unit | Per 100                     | Measures     |
| --------------- | ---- | --------------------------- | ------------ |
| Spaghetti       | g    | 359, 13, 71, 3.5, 1.5, 3    | —            |
| Guanciale       | g    | 655, 9, 0, 0, 69, 0         | —            |
| Egg             | g    | 143, 13, 0.7, 0.4, 9.5, 0   | egg = 50     |
| Pecorino        | g    | 387, 26, 3.6, 0, 32, 0      | tbsp = 5     |
| Oats            | g    | 379, 13, 68, 1, 6.5, 10     | —            |
| Milk            | ml   | 64, 3.4, 4.8, 4.8, 3.6, 0   | cup = 250    |
| Banana          | g    | 89, 1.1, 23, 12, 0.3, 2.6   | banana = 120 |
| Olive oil       | ml   | 824, 0, 0, 0, 92, 0         | tbsp = 15    |
| Chicken breast  | g    | 120, 22.5, 0, 0, 2.6, 0     | —            |
| Rice            | g    | 360, 7, 79, 0.1, 0.6, 1.3   | —            |
| Onion           | g    | 40, 1.1, 9.3, 4.2, 0.1, 1.7 | onion = 110  |
| Garlic          | g    | 149, 6.4, 33, 1, 0.5, 2.1   | clove = 5    |
| Canned tomatoes | g    | 21, 1.2, 3.5, 3, 0.2, 1     | can = 400    |

| Meal                  | Serves | Ingredients                                                                                              | Preparation                                                                                                                                                               |
| --------------------- | ------ | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spaghetti carbonara   | 2      | Spaghetti 200 g, Guanciale 100 g, Egg 3 egg, Pecorino 10 tbsp                                            | Crisp the guanciale. Boil the spaghetti. Whisk the eggs with the pecorino. Off the heat, toss the pasta with the guanciale, then the egg mix and a splash of pasta water. |
| Overnight oats        | 1      | Oats 60 g, Milk 1 cup, Banana 1 banana                                                                   | Mix the oats and milk, leave in the fridge overnight, slice the banana on top.                                                                                            |
| Chicken & tomato rice | 3      | Chicken breast 400 g, Rice 200 g, Onion 1 onion, Garlic 3 clove, Olive oil 1 tbsp, Canned tomatoes 1 can | Fry the onion and garlic in the oil, brown the chicken, add the rice, tomatoes and 400 ml water, simmer 20 minutes.                                                       |
| Tomato & garlic pasta | 2      | Spaghetti 200 g, Canned tomatoes 1 can, Garlic 4 clove, Olive oil 3 tbsp                                 | Slowly cook the garlic in the oil, add the tomatoes, reduce 15 minutes, toss with the spaghetti.                                                                          |
| Banana oat pancakes   | 2      | Banana 2 banana, Egg 2 egg, Oats 80 g, Olive oil 1 tbsp                                                  | Blend everything, rest 5 minutes, fry small pancakes in a little oil.                                                                                                     |

Values are illustrative. Check the carbonara against the domain model's example: Protein per serving
33.75 g, shown as 33.8 g.

## Decisions

- **Three variants that differ in how list and details relate** — the list itself is just names, so that
  is the real design question. Rejected: variants differing in style only.
- **Hard-coded, read-only data** — the question is presentation; adding comes later with AI.
- **Selected Meal and variant in the URL** — reload-stable and shareable, and the back button works on
  phones.
- **Search by Meal name only** — simplest thing that answers "do I need search?"; searching Ingredients
  can come later.
- **Branch only, never merged** — merging releases; the verdict goes into the first slice's spec and the
  prototype stays on `prototype/cookbook` as a reference.

## Verification

- Manual: at 375 px and 1280 px, for each variant, walk R1–R9 in the browser (Claude in Chrome or by
  hand): search "pa" shows the two pastas and Banana oat pancakes, search "xyz" shows "No meals match", open carbonara, check
  `3 egg (150 g)` and Protein 33.8 g, toggle the breakdown, go back with the browser back button.
- `npm run lint` and `npm run typecheck` pass (the Stop hook runs them).
- The user flips through the variants and gives a verdict, recorded under **Outcome**.

## Tasks

- [x] T1. Data and calculations; check carbonara protein = 33.75 (`pinch-frontend: src/app/prototype/cookbook/data.ts`)
- [x] T2. Route, URL state and switcher (`page.tsx`, `Cookbook.tsx`, `Switcher.tsx`)
- [x] T3. Meal details with nutrition table and breakdown (`MealDetail.tsx`)
- [x] T4. Variant A — grid → page (`VariantA.tsx`)
- [x] T5. Variant B — list + panel (`VariantB.tsx`)
- [x] T6. Variant C — expand in place (`VariantC.tsx`)
- [x] T7. Walk the verification at both widths; fix what breaks
- [x] T8. User reviews; record the verdict under Outcome; commit the prototype on `prototype/cookbook`

## Outcome

**Chosen: B — List + panel.** From the others: C's hairline-divided list with large names on phones,
where choosing a Meal still opens the details as a separate view. A, C and the switcher are removed from
the prototype; B is iterated on there before the first slice's spec is written.

Deviations found while building, kept:

- From `md` up, B's list uses the base size: large names do not fit the narrow column.

Iteration rounds:

1. B's phone list takes C's hairline list.
2. "Show breakdown" moved everything below it. Now the table stays still and the per-Ingredient
   columns appear to its right; where they don't fit, they scroll sideways under the pinned Nutrient
   and per-serving columns, never the page. Ingredients show the quantity as given (`3 egg`); the
   amount in the Food's unit moved to the breakdown's column heads, per serving (`Egg 75 g`),
   replacing R4.
3. The "Show breakdown" link under the table is gone: a text arrow at the end of the "Nutrition per
   serving" heading opens the breakdown (→) and closes it (←); its label is the accessible name and
   tooltip. "Meals" gets a small line logo, a wooden spoon in a pot, overriding "no logo" and "no
   icons" for this one mark.
4. The details read like an app screen, not a page: under the name, text tabs (chosen tab
   underlined, default Ingredients) show one section at a time, and the chosen tab stays when moving
   between Meals. Tab order: Ingredients · Preparation · Nutrition, cooking first. "Serves 2" becomes
   a plate-with-fork-and-knife mark and the number, beside the name. The nutrition heading inside its
   tab is "Per serving".
5. Toward a real product:
   - 29 Meals instead of 5 (seed in `seed.ts`), including long names and Meals with 10+ Ingredients.
     From `md` up the list scrolls on its own in a slightly wider column.
   - Preparation shows as numbered steps: still free text, one step per line.
   - Phones: search stays pinned above the list; back link, name and tabs stay pinned above the
     section; the layout pads itself for the notch and home bar.
   - Installable: the pot logo is the icon and home-screen icon, and a web manifest opens the
     prototype full-screen.
   - A 120 ms fade when a Meal or tab appears (off with reduced motion).
   - Keyboard: `/` focuses search, ↑ ↓ move through search and the list, Enter opens, Esc clears.
   - Large names are slightly tighter and balanced across lines; "No meals match" offers "Clear
     search".
6. The top-left heading is the "Pinch" wordmark beside the logo instead of "Meals"; the list keeps
   "Meals" as its accessible name and the back link still reads "← Meals".
7. Type scale: tabs drop to 14 px so controls sit below content, and the Meal name is 30 px from
   `md` up (24 px on phones). Per screen: 14 / 16 / 24 on phones, 14 / 16 / 30 on desktop; Geist
   stays.
8. One colour: the logo and the "Pinch" wordmark are a muted violet, `#6b4fbb` (also the icon and
   home-screen icon), overriding "no colour accent" for the brand mark only. Meal names in the phone
   list drop to 20 px.
