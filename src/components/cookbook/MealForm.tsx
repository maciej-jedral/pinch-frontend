"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Food } from "@/lib/foods";
import { addMeal, MEAL_LIMITS, type NewMeal } from "@/lib/meals";
import { mealAdded } from "@/lib/revalidate";
import { useCookbook } from "./Cookbook";
import CrossIcon from "./CrossIcon";
import FoodPicker from "./FoodPicker";
import SortableList from "./SortableList";

type IngredientRow = {
  key: string;
  food: Food | null;
  amount: string;
  /** null: the Food's own unit. */
  measureId: string | null;
};
type StepRow = { key: string; text: string };

/** The first rule the form breaks: which field, and what to say next to it. */
type Problem = { field: string; message: string };

/** Rows added in the browser count up; the first rows have fixed keys, so the server's HTML matches. */
let nextKey = 0;
const newKey = () => `row-${++nextKey}`;
const emptyIngredient = (key = newKey()): IngredientRow => ({
  key,
  food: null,
  amount: "",
  measureId: null,
});
const emptyStep = (key = newKey()): StepRow => ({ key, text: "" });

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** "1,5" and "1.5" alike; NaN for anything else. */
export function parseAmount(text: string): number {
  const normalised = text.trim().replace(",", ".");
  return /^\d+(\.\d+)?$|^\.\d+$/.test(normalised) ? Number(normalised) : NaN;
}

/** What typing leaves in a quantity: digits and one decimal point or comma. */
export function amountTyped(text: string): string {
  const kept = text.replace(/[^\d.,]/g, "");
  const point = kept.search(/[.,]/);
  return point === -1
    ? kept
    : kept.slice(0, point + 1) + kept.slice(point + 1).replace(/[.,]/g, "");
}

/** The R4 rules, in the order the fields appear; null when the Meal can be sent. */
export function firstProblem(
  name: string,
  servings: string,
  ingredients: IngredientRow[],
  steps: StepRow[],
): Problem | null {
  const trimmed = name.trim();
  if (trimmed === "" || trimmed.length > MEAL_LIMITS.name) {
    return {
      field: "meal-name",
      message: `Give the meal a name of up to ${MEAL_LIMITS.name} characters.`,
    };
  }
  const yieldCount = Number(servings.trim());
  if (
    !/^\d+$/.test(servings.trim()) ||
    yieldCount < 1 ||
    yieldCount > MEAL_LIMITS.servings
  ) {
    return {
      field: "meal-servings",
      message: `A whole number from 1 to ${MEAL_LIMITS.servings}.`,
    };
  }
  if (ingredients.length === 0) {
    return { field: "add-ingredient", message: "Add at least one ingredient." };
  }
  if (ingredients.length > MEAL_LIMITS.ingredients) {
    return {
      field: "add-ingredient",
      message: `At most ${MEAL_LIMITS.ingredients} ingredients.`,
    };
  }
  for (const row of ingredients) {
    if (row.food === null) {
      return { field: `food-${row.key}`, message: "Pick a food." };
    }
    const amount = parseAmount(row.amount);
    if (!(amount > 0 && amount <= MEAL_LIMITS.amount)) {
      return {
        field: `amount-${row.key}`,
        message: `An amount above 0, up to ${MEAL_LIMITS.amount}.`,
      };
    }
  }
  if (steps.length === 0) {
    return { field: "add-step", message: "Add at least one step." };
  }
  if (steps.length > MEAL_LIMITS.steps) {
    return {
      field: "add-step",
      message: `At most ${MEAL_LIMITS.steps} steps.`,
    };
  }
  for (const step of steps) {
    const length = step.text.trim().length;
    if (length === 0 || length > MEAL_LIMITS.step) {
      return {
        field: `step-${step.key}`,
        message:
          length === 0
            ? "Write the step, or remove it."
            : `At most ${MEAL_LIMITS.step} characters.`,
      };
    }
  }
  return null;
}

const label = "mb-1 block text-sm text-neutral-500";
const line =
  "border-b border-neutral-300 bg-transparent py-2 text-base outline-none placeholder:text-neutral-400 focus:border-neutral-900 aria-invalid:border-problem";
const quiet =
  "text-sm text-neutral-500 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none";
const step =
  "h-9 shrink-0 text-lg text-neutral-500 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none disabled:text-neutral-300";
const remove =
  "shrink-0 p-1 text-neutral-400 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none";

/**
 * Adding a Meal (spec 0007): name, servings, Ingredients from the catalog and the Preparation, both
 * reorderable. Checks the backend's rules before sending; nothing typed is lost on a failure. After
 * saving it shows the new Meal, with the list refreshed.
 */
export default function MealForm({ foods }: { foods: Food[] }) {
  const router = useRouter();
  const { back } = useCookbook();
  const [catalog, setCatalog] = useState(foods);
  const [name, setName] = useState("");
  const [servings, setServings] = useState("");
  /** What − and + count from: a typed whole number, otherwise nothing yet. */
  const servingCount = /^\d+$/.test(servings.trim())
    ? Number(servings.trim())
    : 0;
  const [ingredients, setIngredients] = useState<IngredientRow[]>(() => [
    emptyIngredient("first-ingredient"),
  ]);
  const [steps, setSteps] = useState<StepRow[]>(() => [
    emptyStep("first-step"),
  ]);
  /** The problem the last Save found; it shows only while that field still breaks its rule. */
  const [savedProblem, setProblem] = useState<Problem | null>(null);
  const current =
    savedProblem === null
      ? null
      : firstProblem(name, servings, ingredients, steps);
  const problem = current?.field === savedProblem?.field ? current : null;
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // The field to focus once the next render is on screen: a new row, or the first broken field.
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    if (focusNext.current === null) return;
    formRef.current
      ?.querySelector<HTMLElement>(`#${focusNext.current}`)
      ?.focus();
    focusNext.current = null;
  });
  /** Call together with the state change that renders the field. */
  function focus(field: string) {
    focusNext.current = field;
  }

  function updateIngredient(key: string, change: Partial<IngredientRow>) {
    setIngredients((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const found = firstProblem(name, servings, ingredients, steps);
    setProblem(found);
    setFailure(null);
    if (found !== null) {
      focus(found.field);
      return;
    }

    const meal: NewMeal = {
      name: name.trim(),
      servings: Number(servings.trim()),
      ingredients: ingredients.map((row) => ({
        foodId: (row.food as Food).id,
        amount: parseAmount(row.amount),
        measureId: row.measureId,
      })),
      steps: steps.map((step) => step.text.trim()),
    };
    setSaving(true);
    const result = await addMeal(meal);
    if (result.kind === "added") {
      try {
        await mealAdded();
      } catch {
        // The Meal is saved; the list catches up within the hour.
      }
      router.push(`/meals/${result.id}`);
      return;
    }
    setSaving(false);
    setFailure(
      result.kind === "invalid"
        ? result.message
        : result.kind === "tooMany"
          ? "You’ve added enough for today, try tomorrow"
          : "Couldn’t save, try again",
    );
  }

  /** The message next to a field, when it is the first one breaking a rule. */
  function said(field: string) {
    return problem?.field === field ? (
      <p id={`${field}-problem`} className="text-problem mt-1 text-sm">
        {problem.message}
      </p>
    ) : null;
  }
  const describedBy = (field: string) =>
    problem?.field === field ? `${field}-problem` : undefined;

  return (
    <form
      ref={formRef}
      onSubmit={save}
      noValidate
      aria-label="Add a meal"
      className="fade-in max-w-xl pb-16"
    >
      <div className="bg-background sticky top-0 z-30 -mx-6 px-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-4 sm:-mx-10 sm:px-10 sm:pt-6 md:mx-0 md:px-0 md:pt-8">
        <button
          type="button"
          onClick={back}
          className="mb-6 flex items-center gap-2 text-sm text-neutral-500 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none md:hidden"
        >
          <span className="text-xl leading-none">←</span>
          Meals
        </button>
        <h2 className="text-2xl leading-snug font-medium tracking-tight text-balance md:flex md:min-h-10 md:items-center">
          Add a meal
        </h2>
      </div>

      {failure !== null && (
        <p role="alert" className="text-problem mt-2 text-base">
          {failure}
        </p>
      )}

      <div className="mt-6 space-y-8">
        <div>
          <label htmlFor="meal-name" className={label}>
            Name
          </label>
          <input
            id="meal-name"
            type="text"
            value={name}
            maxLength={MEAL_LIMITS.name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={problem?.field === "meal-name"}
            aria-describedby={describedBy("meal-name")}
            className={`${line} w-full`}
          />
          {said("meal-name")}
        </div>

        <div>
          <label htmlFor="meal-servings" className={label}>
            Servings
          </label>
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setServings(String(Math.max(servingCount - 1, 1)))}
              disabled={servingCount <= 1}
              aria-label="Fewer servings"
              className={`${step} pr-3`}
            >
              −
            </button>
            <input
              id="meal-servings"
              type="text"
              inputMode="numeric"
              value={servings}
              onChange={(event) =>
                setServings(event.target.value.replace(/\D/g, ""))
              }
              aria-invalid={problem?.field === "meal-servings"}
              aria-describedby={describedBy("meal-servings")}
              className={`${line} w-12 text-center tabular-nums`}
            />
            <button
              type="button"
              onClick={() =>
                setServings(
                  String(Math.min(servingCount + 1, MEAL_LIMITS.servings)),
                )
              }
              disabled={servingCount >= MEAL_LIMITS.servings}
              aria-label="More servings"
              className={`${step} pl-3`}
            >
              +
            </button>
          </div>
          {said("meal-servings")}
        </div>

        <fieldset>
          <legend className={label}>Ingredients</legend>
          <SortableList
            items={ingredients}
            name={(i) => `Ingredient ${i + 1}`}
            onMove={(from, to) =>
              setIngredients((rows) => move(rows, from, to))
            }
            className="space-y-2"
          >
            {(row, index, handle) => (
              <>
                <div className="flex items-start gap-2">
                  <span className="pt-2.5">{handle}</span>
                  <FoodPicker
                    id={`food-${row.key}`}
                    label={`Ingredient ${index + 1}`}
                    foods={catalog}
                    food={row.food}
                    describedBy={describedBy(`food-${row.key}`)}
                    onPick={(food) =>
                      updateIngredient(row.key, { food, measureId: null })
                    }
                    onAdded={(food) =>
                      setCatalog((list) =>
                        [...list, food].sort((a, b) =>
                          a.name.localeCompare(b.name),
                        ),
                      )
                    }
                  />
                  <input
                    id={`amount-${row.key}`}
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={row.amount}
                    onChange={(event) =>
                      updateIngredient(row.key, {
                        amount: amountTyped(event.target.value),
                      })
                    }
                    aria-label={`Ingredient ${index + 1}: quantity`}
                    aria-invalid={problem?.field === `amount-${row.key}`}
                    aria-describedby={describedBy(`amount-${row.key}`)}
                    className={`${line} w-14 text-right tabular-nums sm:w-20`}
                  />
                  <select
                    value={row.measureId ?? ""}
                    disabled={row.food === null}
                    onChange={(event) =>
                      updateIngredient(row.key, {
                        measureId:
                          event.target.value === "" ? null : event.target.value,
                      })
                    }
                    aria-label={`Ingredient ${index + 1}: unit`}
                    className="w-16 shrink-0 border-b border-neutral-300 bg-transparent py-2 text-base outline-none focus:border-neutral-900 disabled:text-neutral-400 sm:w-24"
                  >
                    <option value="">{row.food?.unit ?? "g"}</option>
                    {row.food?.measures.map((measure) => (
                      <option key={measure.id} value={measure.id}>
                        {measure.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setIngredients((rows) =>
                        rows.filter((each) => each.key !== row.key),
                      )
                    }
                    aria-label={`Remove ingredient ${index + 1}`}
                    className={`${remove} mt-2`}
                  >
                    <CrossIcon />
                  </button>
                </div>
                <div className="pl-7">
                  {said(`food-${row.key}`)}
                  {said(`amount-${row.key}`)}
                </div>
              </>
            )}
          </SortableList>
          <button
            id="add-ingredient"
            type="button"
            onClick={() => {
              const row = emptyIngredient();
              setIngredients((rows) => [...rows, row]);
              focus(`food-${row.key}`);
            }}
            aria-describedby={describedBy("add-ingredient")}
            className={`${quiet} mt-3`}
          >
            + Add ingredient
          </button>
          {said("add-ingredient")}
        </fieldset>

        <fieldset>
          <legend className={label}>Preparation</legend>
          <SortableList
            items={steps}
            name={(i) => `Step ${i + 1}`}
            onMove={(from, to) => setSteps((rows) => move(rows, from, to))}
            className="space-y-2"
          >
            {(step, index, handle) => (
              <>
                <div className="flex items-start gap-2">
                  <span className="pt-2.5">{handle}</span>
                  <span className="w-5 shrink-0 pt-2 text-right text-base text-neutral-400 tabular-nums">
                    {index + 1}
                  </span>
                  <textarea
                    id={`step-${step.key}`}
                    rows={1}
                    value={step.text}
                    maxLength={MEAL_LIMITS.step}
                    onChange={(event) =>
                      setSteps((rows) =>
                        rows.map((each) =>
                          each.key === step.key
                            ? { ...each, text: event.target.value }
                            : each,
                        ),
                      )
                    }
                    aria-label={`Step ${index + 1}`}
                    aria-invalid={problem?.field === `step-${step.key}`}
                    aria-describedby={describedBy(`step-${step.key}`)}
                    className={`${line} field-sizing-content min-w-0 flex-1 resize-none leading-relaxed`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSteps((rows) =>
                        rows.filter((each) => each.key !== step.key),
                      )
                    }
                    aria-label={`Remove step ${index + 1}`}
                    className={`${remove} mt-2`}
                  >
                    <CrossIcon />
                  </button>
                </div>
                <div className="pl-14">{said(`step-${step.key}`)}</div>
              </>
            )}
          </SortableList>
          <button
            id="add-step"
            type="button"
            onClick={() => {
              const step = emptyStep();
              setSteps((rows) => [...rows, step]);
              focus(`step-${step.key}`);
            }}
            aria-describedby={describedBy("add-step")}
            className={`${quiet} mt-3`}
          >
            + Add step
          </button>
          {said("add-step")}
        </fieldset>

        <button
          type="submit"
          disabled={saving}
          className="rounded-md border border-neutral-300 px-6 py-2 text-base font-medium transition-colors hover:border-neutral-900 focus-visible:border-neutral-900 focus-visible:outline-none disabled:border-neutral-200 disabled:text-neutral-500"
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
