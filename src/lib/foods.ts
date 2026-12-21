import { API_URL, BACKEND_INTERNAL_URL, CHEF_TIMEOUT_MS } from "./api";

export type Measure = { id: string; name: string; amount: number };

/** What a Food is made of; set by the backend, passed through and not shown. */
export type FoodCategory =
  "plant" | "dairy" | "egg" | "honey" | "fish" | "meat";

/** A catalog Food as `GET /api/foods` lists it. */
export type Food = {
  id: string;
  name: string;
  unit: "g" | "ml";
  categories: FoodCategory[];
  measures: Measure[];
};

/** The six Standard Nutrient Amounts per 100 of the Food's unit, by code. */
export type Per100 = {
  energy: number;
  protein: number;
  carbohydrate: number;
  sugar: number;
  fat: number;
  fibre: number;
};

export type AddFoodResult =
  /** In the catalog: `created` when the chef estimated it just now. */
  | { kind: "food"; food: Food; per100: Per100; created: boolean }
  /** The chef doesn't think the name is a food (422). */
  | { kind: "notFood" }
  /** A limit (429), ours or Groq's: the backend's sentence says which. */
  | { kind: "limited"; message: string }
  /** No chef: no key, a failure (503), or no network. */
  | { kind: "off" };

/** The backend takes Food names of 1–80 characters. */
export const MAX_FOOD_NAME = 80;

/** Server side: the whole catalog, by name. Never cached, so a Food added a moment ago is in it. */
export async function listFoods(): Promise<Food[]> {
  const response = await fetch(`${BACKEND_INTERNAL_URL}/api/foods`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`GET /api/foods: the backend responded ${response.status}`);
  }
  return (await response.json()) as Food[];
}

function readFood(json: unknown): { food: Food; per100: Per100 } | null {
  if (typeof json !== "object" || json === null) return null;
  const { id, name, unit, categories, measures, per100 } = json as Record<
    string,
    unknown
  >;
  if (
    typeof id !== "string" ||
    typeof name !== "string" ||
    (unit !== "g" && unit !== "ml") ||
    !Array.isArray(categories) ||
    !Array.isArray(measures) ||
    typeof per100 !== "object" ||
    per100 === null
  ) {
    return null;
  }
  return {
    food: {
      id,
      name,
      unit,
      categories: categories as FoodCategory[],
      measures: measures as Measure[],
    },
    per100: per100 as Per100,
  };
}

/** Browser side: finds a Food by name, or has the chef estimate and add it. Never throws. */
export async function addFood(name: string): Promise<AddFoodResult> {
  try {
    const response = await fetch(`${API_URL}/api/foods`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
      signal: AbortSignal.timeout(CHEF_TIMEOUT_MS),
    });
    const json: unknown = await response.json().catch(() => null);
    if (response.status === 422) {
      const error = (json as { error?: unknown } | null)?.error;
      return error === "notFood" ? { kind: "notFood" } : { kind: "off" };
    }
    if (response.status === 429) {
      const error = (json as { error?: unknown } | null)?.error;
      return typeof error === "string" && error.trim() !== ""
        ? { kind: "limited", message: error }
        : { kind: "off" };
    }
    if (response.status !== 200 && response.status !== 201) {
      return { kind: "off" };
    }
    const read = readFood(json);
    return read === null
      ? { kind: "off" }
      : { kind: "food", ...read, created: response.status === 201 };
  } catch {
    return { kind: "off" };
  }
}
