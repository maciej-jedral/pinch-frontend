# 0004. Visual language

- **Status:** Proposed
- **Date:** 2026-12-17

## Context

Every screen Pinch adds will either follow the look of the first one or argue with it. The look was
settled by seeing it, not by describing it: the Meals presentation prototype
([spec 0001](../specs/0001-meals-presentation-prototype.md)) went through eight rounds of review
before the user accepted it. Its verdict is spread across those rounds; this ADR collects what
outlasts the cookbook. The mood is deliberately calm and light: clear the way the interiors in
_2001: A Space Odyssey_ are, without being themed after it.

## Decision

- **One screen, one job.** Anything that doesn't serve the screen's job is left out. Details come
  on demand: names first, details on choosing, secondary data (the nutrition breakdown) behind a
  control.
- **Light only.** Background `#fafaf9`, text `#111`, Tailwind `neutral` greys for secondary text,
  hairlines and disabled states. No dark mode.
- **One colour, for the brand mark only:** a muted violet, `#6b4fbb`, on the logo, the "Pinch"
  wordmark and the app icons. Selection and focus are shown by weight, a darker grey or an
  underline, never by colour.
- **Type.** Geist Sans only. Three sizes per screen: 14 / 16 / 24 px on phones, 14 / 16 / 30 px from
  `md` up; controls (tabs, links) sit at 14, content at 16, the screen's title at the largest. Two
  weights, normal and medium. Numbers use tabular figures. Large text is slightly tighter and
  balanced across lines.
- **Lines, not boxes.** No cards, rounded boxes, shadows, badges or illustrations. Hairline dividers
  only where a separation is needed; a search field is a single underlined line; the chosen tab is
  underlined text.
- **Icons are rare and drawn in one thin line** (32 × 32 viewBox, 1.5 stroke, round caps), in the
  current text colour: the pot logo and the plate mark. Direction uses text arrows (`←`, `→`).
- **Motion:** a 120 ms fade when content appears, off with reduced motion. No slide-ins.
- **Phones are first-class.** Headers and search stay pinned while content scrolls, the layout pads
  itself for the notch and home bar (`viewportFit: "cover"`), nothing scrolls the page sideways, and
  the app installs to the home screen.
- **Keyboard and pointer.** Lists are reachable by keyboard (`/` to search, ↑ ↓, Enter, Esc);
  buttons show the pointer cursor.
- **Wording** uses domain-model terms, short, with no helper text.

## Alternatives considered

- **Light and dark** — twice the colours to tune for a look that was judged in light only.
- **A colour accent for selection and links** — the prototype tried "no colour" and kept it; the one
  colour reads as the brand because nothing else uses it.
- **A component library or card-based UI** — the opposite of the calm, line-based look the user chose.

## Consequences

- New screens start from these rules; breaking one needs a new ADR.
- `globals.css` holds the light colours, Geist as the body font and the fade; there is no
  `prefers-color-scheme` block.
- An icon beyond the two marks needs a reason; text is the default.
