# 0002. The chef's invitations

- **Status:** Implemented
- **Date:** 2026-12-18
- **Implemented in:** https://github.com/maciej-jedral/pinch-frontend/pull/16

## Problem

Nothing on the front page says that the hat is the chef and that you can talk to it: a first-use hint
card shows only when the search field gets focus. On a Meal's page the line "Tap the hat and ask about
this meal" reads as an instruction for using the controls, not as an invitation. Changes the home page of
[spec 0005](https://github.com/maciej-jedral/pinch/blob/main/docs/specs/0005-ask-the-chef.md) and R7 of
[spec 0006](https://github.com/maciej-jedral/pinch/blob/main/docs/specs/0006-chef-at-the-meal.md).

## Goals

- The front page says once, plainly, that the hat is the chef you can talk to.
- A Meal's page invites a question with an example of what to ask.

## Non-goals

- Any change to how the chef works, what it answers, or the backend.

## Requirements

- **R1.** At `/`, from `md` up, the detail pane shows no Meal: two centred lines, "Not sure what to
  cook?" and, in grey, "Tap [hat] and tell the chef.", the hat drawn in the line (screen readers hear
  "the hat"). No Meal in the list is marked.
- **R2.** At `/` on phones, one grey line under the search field, "Not sure what to cook? Tap [hat] and
  tell the chef.", while the search is empty and the chef has given no answer.
- **R3.** The first-use hint card under the hat is gone.
- **R4.** On a Meal's page, the line beside the hat reads "Missing an ingredient? Unsure of a step? Ask
  the chef." until the first Exchange; tapping the line starts listening, as the hat does.
- **R5.** From `md` up at `/`, the chef's first find still opens in the pane.

## Design

- `ChefWelcome` (new, `src/components/cookbook/`): the two lines. Rendered by `(cookbook)/page.tsx` in
  the pane (centred in its height), and by `MealList` below `md` when `welcome` is set.
- `Cookbook`: `shownId` is the open Meal only; passes `welcome` to `MealList` at `/`.
- `MealList`: the hint card, `hintAllowed`, `focused` and `pinch.chefAsked` go.
- `MealChef`: the invitation text is a button with `tabIndex={-1}` that calls `tapHat` (the hat stays
  the keyboard and screen-reader control).
- `docs/design.md`, `AGENTS.md`: the hint card goes, the welcome and the invitation come in.

## Decisions

- **A small hat in the sentence, not a big one in the pane** — the big one would look tappable; in the
  line it reads as a symbol and shows what to look for.
- **The welcome replaces the hint card** — one explanation, not two.
- **The welcome on phones too, as one line under the search** — the explanation is for the whole app;
  centred between search and list it looked wedged in.

## Verification

- Tests: `MealList` (the welcome shows and hides; no hint card), `MealChef` (the invitation; tapping it
  starts listening).
- By hand: `/` from `md` up and on a phone; a Meal's page.

## Tasks

- [x] T1. `ChefWelcome`, the home page and `Cookbook` (`frontend: ChefWelcome.tsx, Cookbook.tsx, page.tsx`)
- [x] T2. `MealList`: welcome on phones, no hint card (`frontend: MealList.tsx, MealList.test.tsx`)
- [x] T3. `MealChef`: the invitation (`frontend: MealChef.tsx, MealChef.test.tsx`)
- [x] T4. `docs/design.md`, `AGENTS.md`
