# Design guide

> **Living document.** The look is still provisional: it came out of the Meals prototype
> ([spec 0001](specs/0001-meals-presentation-prototype.md)) and may change, style included. This guide
> describes how Pinch looks today, not a settled decision; edit it in place whenever the look changes.

The reference screen is the cookbook (`src/components/cookbook/`): a new screen reuses its patterns and
classes.

## Principles

- **One screen, one job.** What doesn't serve the screen's job is left out.
- **Details on demand.** Names first, details on choosing, secondary data (the nutrition breakdown)
  behind a control.
- **Wording** uses the domain model's terms (`../docs/domain/domain-model.md` in the meta repo), short,
  with no helper text: "Meals", "Search", "No meals match", "Per serving".

## Colour

| Use                                     | Value                                | Class                                                   |
| --------------------------------------- | ------------------------------------ | ------------------------------------------------------- |
| Background                              | `#fafaf9`                            | `bg-background`                                         |
| Text                                    | `#111`                               | `text-foreground`                                       |
| Secondary text, inactive controls       | Tailwind neutral 500                 | `text-neutral-500`                                      |
| Step numbers, placeholders              | neutral 400                          | `text-neutral-400`, `placeholder:text-neutral-400`      |
| Hairlines                               | neutral 200 (dividers), 300 (fields) | `border-neutral-200`, `border-neutral-300`              |
| Hover and focus on grey controls        | neutral 900                          | `hover:text-neutral-900 focus-visible:text-neutral-900` |
| Brand mark only (logo, wordmark, icons) | `#6b4fbb`                            | `text-brand`                                            |

The colours are CSS variables in `src/app/globals.css`, mapped to Tailwind under `@theme`.

## Type

Geist Sans (`font-sans`), two weights: normal and `font-medium`.

| Role                                | Phones            | From `md` up        |
| ----------------------------------- | ----------------- | ------------------- |
| Controls: tabs, links, column heads | 14 px `text-sm`   | 14 px `text-sm`     |
| Content: lists, steps, tables       | 16 px `text-base` | 16 px `text-base`   |
| The screen's title                  | 24 px `text-2xl`  | 30 px `md:text-3xl` |

- Lists of names on phones are the one exception: 20 px (`text-xl`), reading like a menu.
- Large text is slightly tighter and balanced: `tracking-tight text-balance`.
- Numbers use tabular figures: `tabular-nums`. Energy is a whole number, other Nutrients one decimal
  (`src/lib/format.ts`).

## Lines and marks

- Separation by hairline only where needed: `divide-y divide-neutral-200`, `border-l border-neutral-200`.
- A text field is one underlined line: `border-b border-neutral-300`, darker on focus, no box.
- The chosen tab is underlined text (`underline underline-offset-8 decoration-1`); the others are grey.
- The current item in a list is `font-medium`; the others are grey.
- Focus is shown by an underline or darker text (`focus-visible:underline`), not an outline ring.

## Icons

Rare, and drawn in one thin line: 32 × 32 viewBox, `strokeWidth={1.5}`, round caps and joins,
`stroke="currentColor"`, `aria-hidden`. Today: the pot logo (`Logo`) and the plate mark (`PlateIcon`).
Direction uses text arrows (`←`, `→`), with the action as the accessible name and tooltip.

## Motion

One: the `fade-in` class in `globals.css`, 120 ms when a Meal or a tab appears, off with
`prefers-reduced-motion`. No slide-ins.

## Layout

- Content width `max-w-6xl`, centred, with side padding that clears notches (`Gutter` in
  `Wordmark.tsx`) and top and bottom padding with `env(safe-area-inset-*)`; `viewportFit: "cover"`.
- Phones: headers and search stay pinned (`sticky top-0 bg-background`) while content scrolls.
- Nothing scrolls the page sideways at 375 px or 1280 px; a wide table scrolls inside its own
  `overflow-x-auto` box with the first columns pinned.
- From `md` up a list sits in a narrow left column (`md:w-72`) beside the details.

## Interaction

- Lists are reachable by keyboard: `/` focuses search, ↑ ↓ move, Enter opens, Esc clears.
- Buttons show the pointer cursor (`globals.css`).
- Pinch installs to the home screen (`manifest.ts`, `apple-icon.tsx`).

## Checking a change

Look at every UI change at 375 px and 1280 px wide before calling it done.
