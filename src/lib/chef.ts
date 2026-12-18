import { API_URL, CHEF_TIMEOUT_MS } from "./api";

/** Something the chef asks the page to do. Only the types this page knows are kept. */
export type ChefAction = { type: "searchMeals"; mealIds: string[] };

/** The language of the chef's message, for the voice that reads it. */
export type ChefLanguage = "pl" | "en";

/** What `POST /api/chef` answers: what it heard, what to do about it, and for a Meal, an answer in words. */
export type ChefReply = {
  heard: string;
  actions: ChefAction[];
  message: string | null;
  language: ChefLanguage | null;
};

/** One question about a Meal and the chef's answer. */
export type Exchange = { heard: string; message: string };

/** Asking about one Meal: its id and the Conversation so far, oldest first (spec 0006). */
export type AboutMeal = { mealId: string; history: Exchange[] };

/** The backend takes at most this many earlier Exchanges and decides itself how many the chef sees. */
export const MAX_HISTORY = 20;

export type ChefResult =
  | { kind: "reply"; reply: ChefReply }
  /** The chef's daily or per-minute limit is used up (429). */
  | { kind: "resting" }
  /** No chef: no key, the provider failed, or no network. */
  | { kind: "off" };

/** The backend takes 1–200 characters of text. */
export const MAX_TEXT_LENGTH = 200;

function body(request: string | Blob, about?: AboutMeal): BodyInit {
  const meal =
    about === undefined
      ? {}
      : { mealId: about.mealId, history: about.history.slice(-MAX_HISTORY) };
  if (typeof request === "string") {
    return JSON.stringify({ text: request, ...meal });
  }
  const form = new FormData();
  const extension = request.type.includes("mp4") ? "mp4" : "webm";
  form.append("audio", request, `ask.${extension}`);
  if (about !== undefined) {
    form.append("mealId", meal.mealId as string);
    form.append("history", JSON.stringify(meal.history));
  }
  return form;
}

function readAction(action: unknown): ChefAction | null {
  if (typeof action !== "object" || action === null) return null;
  const { type, mealIds } = action as Record<string, unknown>;
  if (type !== "searchMeals" || !Array.isArray(mealIds)) return null;
  return {
    type,
    mealIds: mealIds.filter((id): id is string => typeof id === "string"),
  };
}

function readReply(json: unknown): ChefReply | null {
  if (typeof json !== "object" || json === null) return null;
  const { heard, actions, message, language } = json as Record<string, unknown>;
  if (typeof heard !== "string" || !Array.isArray(actions)) return null;
  return {
    heard,
    actions: actions.map(readAction).filter((action) => action !== null),
    message: typeof message === "string" ? message : null,
    language: language === "pl" || language === "en" ? language : null,
  };
}

/** Sends typed words or a recording to the chef, about one Meal when `about` is given. Never throws. */
export async function askChef(
  request: string | Blob,
  about?: AboutMeal,
): Promise<ChefResult> {
  try {
    const response = await fetch(`${API_URL}/api/chef`, {
      method: "POST",
      headers:
        typeof request === "string"
          ? { "Content-Type": "application/json" }
          : undefined,
      body: body(request, about),
      signal: AbortSignal.timeout(CHEF_TIMEOUT_MS),
    });
    if (response.status === 429) return { kind: "resting" };
    if (!response.ok) return { kind: "off" };
    const reply = readReply(await response.json());
    return reply === null ? { kind: "off" } : { kind: "reply", reply };
  } catch {
    return { kind: "off" };
  }
}

/** A quantity in grams or millilitres, as the chef converted it from another unit. */
export type Metric = { amount: number; unit: "g" | "ml" };

/** A Meal Draft as the chef reads it (spec 0008 R2): what the form says, blanks as null. */
export type DraftRequest = {
  name: string | null;
  servings: number | null;
  ingredients: { food: string; amount: number | null; unit: string | null }[];
  steps: string[];
};

/** One Ingredient of the chef's draft: matched to a Food (`foodId`) or only a name, for the person to add. */
export type DraftIngredient = {
  food: string;
  foodId: string | null;
  amount: number | null;
  /** `g`, `ml`, a Measure's name, or for an unmatched Ingredient whatever unit the recipe used. */
  unit: string | null;
  measureId: string | null;
  metric: Metric | null;
};

/** The whole draft the chef gives back (spec 0008 R3). */
export type DraftReply = {
  name: string | null;
  servings: number | null;
  ingredients: DraftIngredient[];
  steps: string[];
};

export type DraftResult =
  /** The chef's whole draft, and one sentence saying what changed (or why nothing did). */
  | { kind: "drafted"; message: string | null; draft: DraftReply }
  /** Silence: the form stays as it was. */
  | { kind: "nothingHeard" }
  /** The chef's limit is used up (429). */
  | { kind: "tooMany" }
  /** No chef: no key, a failure, a refused request, or no network. */
  | { kind: "off" };

/** An empty draft takes a whole pasted recipe; a filled one, a short change (spec 0008 R9). */
export const MAX_RECIPE_LENGTH = 4000;
export const MAX_CHANGE_LENGTH = 300;

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const orNull = <T>(value: unknown, is: (value: unknown) => value is T) =>
  is(value) ? value : null;
const isString = (value: unknown): value is string => typeof value === "string";

function readMetric(json: unknown): Metric | null {
  if (typeof json !== "object" || json === null) return null;
  const { amount, unit } = json as Record<string, unknown>;
  return isNumber(amount) && (unit === "g" || unit === "ml")
    ? { amount, unit }
    : null;
}

function readDraftIngredient(json: unknown): DraftIngredient | null {
  if (typeof json !== "object" || json === null) return null;
  const { food, foodId, amount, unit, measureId, metric } = json as Record<
    string,
    unknown
  >;
  if (!isString(food) || food.trim() === "") return null;
  return {
    food,
    foodId: orNull(foodId, isString),
    amount: orNull(amount, isNumber),
    unit: orNull(unit, isString),
    measureId: orNull(measureId, isString),
    metric: readMetric(metric),
  };
}

function readDraft(json: unknown): DraftReply | null {
  if (typeof json !== "object" || json === null) return null;
  const { name, servings, ingredients, steps } = json as Record<
    string,
    unknown
  >;
  if (!Array.isArray(ingredients) || !Array.isArray(steps)) return null;
  return {
    name: orNull(name, isString),
    servings: orNull(servings, isNumber),
    ingredients: ingredients
      .map(readDraftIngredient)
      .filter((ingredient) => ingredient !== null),
    steps: steps.filter(isString),
  };
}

/**
 * Has the chef fill an empty Meal Draft or change a filled one, from typed words, a pasted recipe or a
 * recording (spec 0008). Never throws.
 */
export async function draftMeal(
  ask: string | Blob,
  draft: DraftRequest,
): Promise<DraftResult> {
  let body: BodyInit;
  if (typeof ask === "string") {
    body = JSON.stringify({ text: ask, draft });
  } else {
    const form = new FormData();
    form.append(
      "audio",
      ask,
      `ask.${ask.type.includes("mp4") ? "mp4" : "webm"}`,
    );
    form.append("draft", JSON.stringify(draft));
    body = form;
  }
  try {
    const response = await fetch(`${API_URL}/api/chef/meal-draft`, {
      method: "POST",
      headers:
        typeof ask === "string"
          ? { "Content-Type": "application/json" }
          : undefined,
      body,
      signal: AbortSignal.timeout(CHEF_TIMEOUT_MS),
    });
    if (response.status === 429) return { kind: "tooMany" };
    if (!response.ok) return { kind: "off" };
    const json = (await response.json()) as Record<string, unknown> | null;
    if (typeof json?.heard !== "string") return { kind: "off" };
    if (json.heard.trim() === "") return { kind: "nothingHeard" };
    const replied = readDraft(json.draft);
    return replied === null
      ? { kind: "off" }
      : {
          kind: "drafted",
          message: orNull(json.message, isString),
          draft: replied,
        };
  } catch {
    return { kind: "off" };
  }
}
