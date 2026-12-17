# 0004. Visual language

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

Every screen Pinch adds will either follow the look of the first one or argue with it. The look was
settled by seeing it, not by describing it: the Meals presentation prototype
([spec 0001](../specs/0001-meals-presentation-prototype.md)) went through eight rounds of review
before the user accepted it. The mood is calm and light: clear the way the interiors in
_2001: A Space Odyssey_ are, without being themed after it.

This ADR holds the lasting decisions. The concrete rules (sizes, greys, spacing, motion) change more
often and live in the living design guide, [`docs/design.md`](../design.md).

## Decision

- **Light only.** One light palette; no dark mode.
- **One colour, for the brand mark only.** A muted violet marks the logo, the wordmark and the app
  icons. Everything else is near-black and greys; selection and focus are shown by weight, grey or an
  underline, never by colour.
- **Lines, not boxes, and no component library.** Hairlines and underlines separate and mark things;
  no cards, shadows, rounded boxes or badges. Components are written for Pinch in Tailwind.
- **One typeface, a small scale.** Geist Sans, three sizes per screen and two weights.

## Alternatives considered

- **Light and dark** — twice the colours to tune for a look that was judged in light only.
- **A colour accent for selection and links** — the prototype tried "no colour" and kept it; the one
  colour reads as the brand because nothing else uses it.
- **A component library or card-based UI** — the opposite of the calm, line-based look the user chose.

## Consequences

- Changing one of these four needs a new ADR; changing a detail in `docs/design.md` doesn't.
- `globals.css` has no `prefers-color-scheme` block.
