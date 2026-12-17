import { notFound } from "next/navigation";

/** One entry of the Meals list. */
export type MealSummary = { id: string; name: string };

export type NutrientAmount = { nutrient: string; unit: string; amount: number };

/** A Meal as `GET /api/meals/{id}` returns it; the backend calculates, the frontend only formats. */
export type Meal = {
  id: string;
  name: string;
  yield: number;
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

const BACKEND_INTERNAL_URL =
  process.env.BACKEND_INTERNAL_URL ?? "http://backend:8000";

/** Meals change only when someone runs the import, so an hour of caching costs nothing. */
export const REVALIDATE_SECONDS = 3600;

/**
 * Server side only. A 404 shows Next's not-found page; a network error or any other status throws,
 * which Next never caches: it keeps serving the last good page and tries again on the next request.
 */
async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${BACKEND_INTERNAL_URL}${path}`, {
    next: { revalidate: REVALIDATE_SECONDS },
  });
  if (response.status === 404) notFound();
  if (!response.ok) {
    throw new Error(`GET ${path}: the backend responded ${response.status}`);
  }
  return (await response.json()) as T;
}

export function fetchMeals(): Promise<MealSummary[]> {
  return get<MealSummary[]>("/api/meals");
}

export function fetchMeal(id: string): Promise<Meal> {
  return get<Meal>(`/api/meals/${encodeURIComponent(id)}`);
}
