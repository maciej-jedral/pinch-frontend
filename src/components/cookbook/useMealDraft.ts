"use client";

import { useSyncExternalStore } from "react";
import type {
  DraftIngredient,
  DraftReply,
  DraftRequest,
  Metric,
} from "@/lib/chef";
import type { Food } from "@/lib/foods";
import { MEAL_LIMITS } from "@/lib/meals";
import { amountText, parseAmount } from "@/lib/units";

export type IngredientRow = {
  key: string;
  food: Food | null;
  /** A Food the chef named that isn't in the catalog yet, waiting to be added (spec 0008 R12). */
  pending: string | null;
  amount: string;
  /** null: the Food's own unit. */
  measureId: string | null;
  /**
   * For a pending Food: the unit the recipe used and what one of it is in g or ml, to resolve once the Food
   * is added. Per unit, so it still holds when the amount is edited meanwhile.
   */
  unit: string | null;
  metricPerUnit: Metric | null;
};
export type StepRow = { key: string; text: string };

/** The Meal being written, as the form holds it: what was typed, the Foods picked, the names pending. */
export type MealFormDraft = {
  name: string;
  servings: string;
  ingredients: IngredientRow[];
  steps: StepRow[];
};

/** Unique across reloads, so a stored row never takes the key of a new one. */
let counter = 0;
export const newKey = () =>
  `row-${Date.now().toString(36)}-${(++counter).toString(36)}`;

export const emptyIngredient = (key = newKey()): IngredientRow => ({
  key,
  food: null,
  pending: null,
  amount: "",
  measureId: null,
  unit: null,
  metricPerUnit: null,
});
export const emptyStep = (key = newKey()): StepRow => ({ key, text: "" });

/** The form at first: one empty Ingredient and one empty step, with fixed keys so the server's HTML matches. */
export const EMPTY_DRAFT: MealFormDraft = {
  name: "",
  servings: "",
  ingredients: [emptyIngredient("first-ingredient")],
  steps: [emptyStep("first-step")],
};

/** Nothing filled in: the chef takes a whole recipe. */
export function isBlank(draft: MealFormDraft): boolean {
  return (
    draft.name.trim() === "" &&
    draft.servings.trim() === "" &&
    draft.ingredients.every(
      (row) => row.food === null && row.pending === null && row.amount === "",
    ) &&
    draft.steps.every((step) => step.text.trim() === "")
  );
}

/** The draft as the chef reads it: blanks as null, rows without a Food left out. */
export function toRequest(draft: MealFormDraft): DraftRequest {
  const servings = Number(draft.servings.trim());
  return {
    name: draft.name.trim() === "" ? null : draft.name.trim(),
    servings:
      /^\d+$/.test(draft.servings.trim()) &&
      servings >= 1 &&
      servings <= MEAL_LIMITS.servings
        ? servings
        : null,
    ingredients: draft.ingredients.flatMap((row) => {
      const food = row.food?.name ?? row.pending;
      if (food === null) return [];
      const amount = parseAmount(row.amount);
      const unit =
        row.food === null
          ? row.unit
          : (row.food.measures.find((m) => m.id === row.measureId)?.name ??
            row.food.unit);
      return [
        {
          food,
          amount: amount > 0 && amount <= MEAL_LIMITS.amount ? amount : null,
          unit,
        },
      ];
    }),
    steps: draft.steps
      .map((step) => step.text.trim())
      .filter((text) => text !== ""),
  };
}

/** The chef gave the draft back as it was sent: it declined, or there was nothing to change. */
export function isUnchanged(reply: DraftReply, sent: DraftRequest): boolean {
  const asSent: DraftRequest = {
    name: reply.name,
    servings: reply.servings,
    ingredients: reply.ingredients.map(({ food, amount, unit }) => ({
      food,
      amount,
      unit,
    })),
    steps: reply.steps,
  };
  return JSON.stringify(asSent) === JSON.stringify(sent);
}

function metricPerUnit({ amount, metric }: DraftIngredient): Metric | null {
  return amount !== null && amount > 0 && metric !== null
    ? { amount: metric.amount / amount, unit: metric.unit }
    : null;
}

/** The chef's draft as the form shows it, with new rows; a Food the catalog lacks waits as a name. */
export function fromReply(reply: DraftReply, catalog: Food[]): MealFormDraft {
  const ingredients = reply.ingredients.map((ingredient): IngredientRow => {
    const food = catalog.find((each) => each.id === ingredient.foodId) ?? null;
    return {
      ...emptyIngredient(),
      food,
      pending: food === null ? ingredient.food : null,
      amount: amountText(ingredient.amount),
      measureId:
        food !== null &&
        food.measures.some((m) => m.id === ingredient.measureId)
          ? ingredient.measureId
          : null,
      unit: food === null ? ingredient.unit : null,
      metricPerUnit: food === null ? metricPerUnit(ingredient) : null,
    };
  });
  const steps = reply.steps.map((text) => ({ ...emptyStep(), text }));
  return {
    name: reply.name ?? "",
    servings: reply.servings === null ? "" : String(reply.servings),
    ingredients: ingredients.length > 0 ? ingredients : [emptyIngredient()],
    steps: steps.length > 0 ? steps : [emptyStep()],
  };
}

const KEY = "pinch.meal.draft";
const listeners = new Set<() => void>();
let loaded = false;
let current: MealFormDraft | null = null;

const isString = (value: unknown): value is string => typeof value === "string";

function readFood(json: unknown): Food | null {
  const food = json as Partial<Food> | null;
  return food !== null &&
    typeof food === "object" &&
    isString(food.id) &&
    isString(food.name) &&
    (food.unit === "g" || food.unit === "ml") &&
    Array.isArray(food.measures)
    ? // A draft stored before Food Categories has none; they aren't shown.
      { ...(food as Food), categories: food.categories ?? [] }
    : null;
}

/** The stored draft, with new keys; null when there is none or it can't be read. */
function read(): MealFormDraft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return null;
    const stored = JSON.parse(raw) as Partial<
      Record<keyof MealFormDraft, unknown>
    >;
    if (
      !isString(stored.name) ||
      !isString(stored.servings) ||
      !Array.isArray(stored.ingredients) ||
      !Array.isArray(stored.steps)
    ) {
      return null;
    }
    return {
      name: stored.name,
      servings: stored.servings,
      ingredients: stored.ingredients.map((json): IngredientRow => {
        const row = json as Partial<IngredientRow>;
        return {
          ...emptyIngredient(),
          food: readFood(row.food),
          pending: isString(row.pending) ? row.pending : null,
          amount: isString(row.amount) ? row.amount : "",
          measureId: isString(row.measureId) ? row.measureId : null,
          unit: isString(row.unit) ? row.unit : null,
          metricPerUnit:
            typeof row.metricPerUnit?.amount === "number" &&
            (row.metricPerUnit.unit === "g" || row.metricPerUnit.unit === "ml")
              ? row.metricPerUnit
              : null,
        };
      }),
      steps: stored.steps.map((json) => ({
        ...emptyStep(),
        text: isString((json as Partial<StepRow>)?.text)
          ? (json as StepRow).text
          : "",
      })),
    };
  } catch {
    return null;
  }
}

function snapshot(): MealFormDraft | null {
  if (!loaded) {
    loaded = true;
    current = read();
  }
  return current;
}

function write(next: MealFormDraft | null) {
  loaded = true;
  current = next;
  try {
    if (next === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked (e.g. private mode): the draft lasts until the page reloads.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** For tests: read the stored draft again on next use. */
export function forgetLoadedDraft() {
  loaded = false;
  current = null;
}

/**
 * The Meal being written, kept in this browser until it is saved or started over (spec 0008 R14): a
 * reload or leaving the page keeps it, whether the chef or the person filled it.
 */
export function useMealDraft() {
  const stored = useSyncExternalStore(subscribe, snapshot, () => null);
  return {
    draft: stored ?? EMPTY_DRAFT,
    setDraft: (
      update: MealFormDraft | ((draft: MealFormDraft) => MealFormDraft),
    ) => {
      const base = snapshot() ?? EMPTY_DRAFT;
      write(typeof update === "function" ? update(base) : update);
    },
    clear: () => write(null),
  };
}
