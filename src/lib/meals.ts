import { notFound } from "next/navigation";
import { API_URL, BACKEND_INTERNAL_URL } from "./api";

/** What a Meal suits, worked out by the backend from its Foods' Categories; null when neither. */
export type Diet = "vegan" | "vegetarian";

/** One entry of the Meals list. */
export type MealSummary = { id: string; name: string; diet: Diet | null };

export type NutrientAmount = { nutrient: string; unit: string; amount: number };

/** A Meal as `GET /api/meals/{id}` returns it; the backend calculates, the frontend only formats. */
export type Meal = {
  id: string;
  name: string;
  yield: number;
  diet: Diet | null;
  /** The steps in order; numbered by the UI. */
  preparation: string[];
  /** Quantities as given: `unit` is a Measure's name or the Food's unit. */
  ingredients: { food: string; amount: number; unit: string }[];
  nutritionPerServing: NutrientAmount[];
  /** Each Ingredient's share of one serving, in the Food's unit. */
  breakdown: {
    food: string;
    amountPerServing: number;
    unit: string;
    nutrition: NutrientAmount[];
  }[];
};

/** Adding a Meal expires the list at once (`MEALS_TAG`); otherwise Meals never change, so an hour costs nothing. */
export const REVALIDATE_SECONDS = 3600;

/** The cache tag of the Meal list, expired when a Meal is added. */
export const MEALS_TAG = "meals";

/**
 * Server side only. A 404 shows Next's not-found page; a network error or any other status throws,
 * which Next never caches: it keeps serving the last good page and tries again on the next request.
 */
async function get<T>(path: string, tags?: string[]): Promise<T> {
  const response = await fetch(`${BACKEND_INTERNAL_URL}${path}`, {
    next:
      tags === undefined
        ? { revalidate: REVALIDATE_SECONDS }
        : { revalidate: REVALIDATE_SECONDS, tags },
  });
  if (response.status === 404) notFound();
  if (!response.ok) {
    throw new Error(`GET ${path}: the backend responded ${response.status}`);
  }
  return (await response.json()) as T;
}

export function fetchMeals(): Promise<MealSummary[]> {
  return get<MealSummary[]>("/api/meals", [MEALS_TAG]);
}

export function fetchMeal(id: string): Promise<Meal> {
  return get<Meal>(`/api/meals/${encodeURIComponent(id)}`);
}

/** The limits `POST /api/meals` checks (spec 0007 R4); the form checks them first. */
export const MEAL_LIMITS = {
  name: 120,
  servings: 100,
  ingredients: 40,
  steps: 30,
  step: 1000,
  amount: 100_000,
} as const;

/** A Meal to add: Ingredients point to catalog Foods by id, in a Measure or (null) in the Food's unit. */
export type NewMeal = {
  name: string;
  servings: number;
  ingredients: { foodId: string; amount: number; measureId: string | null }[];
  steps: string[];
};

export type AddMealResult =
  | { kind: "added"; id: string }
  /** The backend refused the Meal (422); `message` says why, for a person. */
  | { kind: "invalid"; message: string }
  /** The day's limit of added Meals is used up (429). */
  | { kind: "tooMany" }
  /** Anything else: a failure or no network. */
  | { kind: "failed" };

const SAVE_TIMEOUT_MS = 15_000;

/** Browser side: sends a new Meal to the backend. Never throws. */
export async function addMeal(meal: NewMeal): Promise<AddMealResult> {
  try {
    const response = await fetch(`${API_URL}/api/meals`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(meal),
      signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
    });
    if (response.status === 429) return { kind: "tooMany" };
    const json: unknown = await response.json().catch(() => null);
    const body = (
      typeof json === "object" && json !== null ? json : {}
    ) as Record<string, unknown>;
    if (response.status === 201 && typeof body.id === "string") {
      return { kind: "added", id: body.id };
    }
    if (response.status === 422 && typeof body.error === "string") {
      return { kind: "invalid", message: body.error };
    }
    return { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}
