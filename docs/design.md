# Design guide

> **Living document.** The look is still provisional: it came out of the Meals prototype
> ([spec 0001](specs/0001-meals-presentation-prototype.md)) and the chef's prototype (spec 0005 in the
> meta repo), and may change, style included. This guide
> describes how Pinch looks today, not a settled decision; edit it in place whenever the look changes.

The reference screen is the cookbook (`src/components/cookbook/`): a new screen reuses its patterns and
classes.

## Principles

- **One screen, one job.** What doesn't serve the screen's job is left out.
- **Details on demand.** Names first, details on choosing, secondary data (the nutrition breakdown)
  behind a control.
- **Wording** uses the domain model's terms (`../docs/domain/domain-model.md` in the meta repo), short,
  with no helper text beyond the chef's welcome at `/` and the invitation on a Meal's page: "Meals",
  "Search or ask the chef…", "Serves 2", "Per serving".

## Colour

| Use                               | Value                                | Class                                                   |
| --------------------------------- | ------------------------------------ | ------------------------------------------------------- |
| Background                        | `#fafaf9`                            | `bg-background`                                         |
| Panels                            | `#fcfcfb`, a shade whiter            | `sheet` (see Panels)                                    |
| What the chef says                | `#f4f1fb` (a pale violet)            | `bg-chef-tint`                                          |
| Text                              | `#111`                               | `text-foreground`                                       |
| Secondary text, inactive controls | Tailwind neutral 500                 | `text-neutral-500`                                      |
| Step numbers, placeholders        | neutral 400                          | `text-neutral-400`, `placeholder:text-neutral-400`      |
| Hairlines                         | neutral 200 (dividers), 300 (fields) | `border-neutral-200`, `border-neutral-300`              |
| Hover and focus on grey controls  | neutral 900                          | `hover:text-neutral-900 focus-visible:text-neutral-900` |
| Brand mark, and the chef at work  | `#6b4fbb`                            | `text-brand`                                            |
| A broken rule, a failed save      | `#a3472f` (muted brick)              | `text-problem`, `aria-invalid:border-problem`           |
| A new Food added by the chef      | `#3f7652` (muted sage)               | `text-added`                                            |
| A Meal's Diet mark                | `#2fa34a` (leaf green)               | `text-diet`                                             |

The violet is the logo, the wordmark and the app icons, and otherwise only the chef: every hat on hover
and focus, the hat while it listens, the dots in the field, the stroke round the hat while it thinks,
the stirring spoon while it writes a Meal, and the pale violet behind what the chef says. Selection and focus
are shown in greys and weight. The brick is only for what went wrong in a form, the sage only for a new Food the chef has added, and
the leaf green only for a Meal's Diet mark, which keeps its colour on hover.

The colours are CSS variables in `src/app/globals.css`, mapped to Tailwind under `@theme`.

## Type

Geist Sans (`font-sans`), two weights: normal and `font-medium`.

| Role                          | Phones            | From `md` up      |
| ----------------------------- | ----------------- | ----------------- |
| Controls: links, column heads | 14 px `text-sm`   | 14 px `text-sm`   |
| Content: lists, steps, tables | 16 px `text-base` | 16 px `text-base` |
| The screen's title            | 24 px `text-2xl`  | 24 px `text-2xl`  |

- Lists of names on phones are the one exception: 18 px (`text-lg`), reading like a menu.
- The tabs are 16 px (`text-base`), like content.
- The wordmark is 18 px `font-medium` beside a 40 px logo; both lead to the front page.
- Large text is slightly tighter and balanced: `tracking-tight text-balance`.
- Numbers use tabular figures: `tabular-nums`. Energy is a whole number, other Nutrients one decimal
  (`src/lib/format.ts`).

## Lines and marks

- Separation by hairline only where needed: `divide-y divide-neutral-200`, `border-l border-neutral-200`.
- A text field is one underlined line: `border-b border-neutral-300`, darker on focus, no box.
- The chosen tab is underlined text (`underline underline-offset-8 decoration-1`); the others are grey.
- The current item in a list is dark text; the others are grey.
- Focus is shown by an underline or darker text (`focus-visible:underline`), not an outline ring.
- From `md` up the search field's line is level with the chosen tab's underline; a change to the
  heading's height or the tabs' margin moves one of them.
- **Panels** give the content a little depth: `sheet` (`globals.css`), a square box in the panel colour
  with a faint hairline and one soft shadow, no rounded corners. Only around content, never a whole
  pane: the chef's welcome at `/`, a Meal's tab content (one width, `md:max-w-xl`, so it doesn't jump
  between tabs), and the three groups of the form (Name and Servings, Ingredients, Preparation). The
  list, headings, tabs and the chef's lines stay on the page.
- **What the chef says** sits on the pale violet, square: the reply line above the list, the answers on
  a Meal's page, and the chef's reply above the form. Grey text on it is `neutral-600`, for contrast.
- **The chef's welcome** at `/`: "Not sure what to cook? Tap [hat] and tell the chef.", the hat drawn
  in the line at 1.5 em, on the baseline, in the text's grey (not a button). From `md` up two centred
  lines in a panel in the detail pane (24 px, then 16 px grey), centred in its height, and no Meal is marked; on
  phones one 14 px grey line under the search field while nothing is searched or answered.
- **Forms** (adding a Meal): small grey labels (`text-sm text-neutral-500`) over one-line fields;
  quiet text controls (`+ Add ingredient`, `+ Add step`, the × to remove a row); **Save**, the one
  outlined button: `font-medium` in a hairline box (`border-neutral-300`, square, dark on hover and
  focus). Quantities and servings take only digits (and one decimal point or comma). A broken rule is one short brick line under its field, whose underline turns brick; a
  failure to save is one brick line at the top. A row is moved by a faint `⋮⋮` handle at its left (`neutral-400`, dark while moving). The
  catalog's options open under the field, edged by a hairline and a soft shadow, in the panel colour. A new Food the chef has added gets one sage line under it, "New food added, nutrition estimated",
  and a quiet _Details_ that opens its amounts per 100 in grey, credited to the chef (a toggle, not a hover, so it
  works on phones).
- **The chef's line** above the form: one underlined field, level with the search line from `md` up,
  the hat at its right end as in search, and the placeholder "Paste a recipe, tell the chef, or fill in
  below" ("Tell the chef what to change" once the form has something). Once there is text, a quiet
  _Fill the form_ (or _Send_) under it; the chef's one-line reply sits there afterwards, with a quiet
  _Undo_, and _Start over_ on the right while the form has something. The field grows with the text up to
  240 px, then scrolls with a thin scrollbar.
- **The ways to add a Meal**: "+ Add your own recipe", a third, 14 px grey line under the chef's welcome
  from `md` up, and "+ Add a recipe", the last row of the full list, in the list's style.
- **The invitation** beside the hat on a Meal's page: "Missing an ingredient? Unsure of a step? Ask the
  chef." Tapping it starts listening, like the hat.

## Icons

Rare, and drawn in one thin line: 32 × 32 viewBox, `strokeWidth={1.5}`, round caps and joins,
`stroke="currentColor"`, `aria-hidden`. Today: the pot logo (`Logo`, 40 px) and the chef's hat
(`ChefHat`, 36 px in the search field, `neutral-400` at rest), and a Meal's Diet mark (`DietMark`,
16 px, `text-diet`): a sprout (two leaves on a short stem) for vegan, a leaf with a midrib for
vegetarian, one per Meal, the stricter it earns. In the Meal list it ends the row at the right edge,
beside the first line of a long name, which wraps as before, with "Vegan" or "Vegetarian" as its accessible name and tooltip; on a
Meal's page it follows "Serves N" with the word: "Serves 2 · [leaf] Vegetarian". The servings are words ("Serves 2"), not
a mark. Small controls are drawn the same way at their size: the reply line's × (16 px, 1.25 stroke).
Direction and Enter use text glyphs (`←`, `→`, `↵`), with the action as the accessible name and tooltip.

## Motion

Rare and quiet, all in `globals.css`, all off with `prefers-reduced-motion` (the dots stand still, the
hat only changes colour). No slide-ins.

- `fade-in`: 120 ms when a Meal, a tab or the welcome appears.
- The chef listening: seven 6 px violet dots in the field, in place of its text, rise up to 7 px with
  the voice (`VoiceDots`); without a voice level, a slow wave (`voice-wave`). One thing moves at a
  time: the hat stays still.
- The chef thinking: the hat's outline fades to 30 % and a short violet stroke travels round it,
  2.4 s a lap (`hat-trace`).
- The chef writing a Meal, and a Meal being saved: the logo's pot (80 px, all violet) covers the whole
  screen on `bg-background/80` while its spoon stirs, 1.4 s each way (`PotLoader`, `PotSpinner`,
  `pot-stir`); it stays at least 2 s, however fast the reply. While the chef writes, the hat thinks as
  above.

## Layout

- Content width `max-w-6xl`, centred, with side padding that clears notches (`Gutter` in
  `Wordmark.tsx`) and top and bottom padding with `env(safe-area-inset-*)`; `viewportFit: "cover"`.
- Phones: headers and search stay pinned (`sticky top-0 bg-background`) while content scrolls.
- Nothing scrolls the page sideways at 375 px or 1280 px; a wide table scrolls inside its own
  `overflow-x-auto` box with the first columns pinned and a thin scrollbar, like the Meal list's.
- From `md` up a list sits in a narrow left column (`md:w-72`) beside the details.

## Interaction

- Lists are reachable by keyboard: `/` focuses search, ↑ ↓ move, Enter opens, Esc clears.
- The chef: Enter in the field (or the "Ask the chef" row) sends the text; the hat records. While it
  listens, tapping the hat again or a click elsewhere sends (that click does nothing else), and Esc
  cancels. Its answer sits on one line above the list, with a ×.
- Buttons show the pointer cursor (`globals.css`).
- Pinch installs to the home screen (`manifest.ts`, `apple-icon.tsx`).

## Checking a change

Look at every UI change at 375 px and 1280 px wide before calling it done.
