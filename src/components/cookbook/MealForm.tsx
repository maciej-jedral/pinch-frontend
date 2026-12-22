"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { DraftReply } from "@/lib/chef";
import type { Food } from "@/lib/foods";
import { atLeast } from "@/lib/atLeast";
import { addMeal, MEAL_LIMITS, type NewMeal } from "@/lib/meals";
import { mealAdded } from "@/lib/revalidate";
import { amountTyped, parseAmount, resolveQuantity } from "@/lib/units";
import { useCookbook } from "./Cookbook";
import CrossIcon from "./CrossIcon";
import DraftChef from "./DraftChef";
import PotLoader, { MIN_POT_MS } from "./PotLoader";
import FoodPicker from "./FoodPicker";
import SortableList from "./SortableList";
import {
  emptyIngredient,
  emptyStep,
  fromReply,
  isBlank,
  isUnchanged,
  newKey,
  toRequest,
  useMealDraft,
  type IngredientRow,
  type MealFormDraft,
  type StepRow,
} from "./useMealDraft";

/** The first rule the form breaks: which field, and what to say next to it. */
type Problem = { field: string; message: string };

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** The R4 rules, in the order the fields appear; null when the Meal can be sent. */
export function firstProblem({
  name,
  servings,
  ingredients,
  steps,
}: MealFormDraft): Problem | null {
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
 * saving it shows the new Meal, with the list refreshed. The chef fills or changes the whole form on
 * request, and the form is kept in this browser until it is saved or started over (spec 0008).
 */
export default function MealForm({ foods }: { foods: Food[] }) {
  const router = useRouter();
  const { back } = useCookbook();
  const [catalog, setCatalog] = useState(foods);
  const { draft, setDraft, clear } = useMealDraft();
  const { name, servings, ingredients, steps } = draft;
  /** What − and + count from: a typed whole number, otherwise nothing yet. */
  const servingCount = /^\d+$/.test(servings.trim())
    ? Number(servings.trim())
    : 0;
  /** The problem the last Save found; it shows only while that field still breaks its rule. */
  const [savedProblem, setProblem] = useState<Problem | null>(null);
  const current = savedProblem === null ? null : firstProblem(draft);
  const problem = current?.field === savedProblem?.field ? current : null;
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** The chef is writing: the form is locked (spec 0008 R10). */
  const [drafting, setDrafting] = useState(false);
  /** The form before and after the chef's last reply, for one step of Undo. */
  const [undo, setUndo] = useState<{
    before: MealFormDraft;
    after: MealFormDraft;
  } | null>(null);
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

  const setName = (value: string) => setDraft((d) => ({ ...d, name: value }));
  const setServings = (value: string) =>
    setDraft((d) => ({ ...d, servings: value }));
  const setIngredients = (update: (rows: IngredientRow[]) => IngredientRow[]) =>
    setDraft((d) => ({ ...d, ingredients: update(d.ingredients) }));
  const setSteps = (update: (rows: StepRow[]) => StepRow[]) =>
    setDraft((d) => ({ ...d, steps: update(d.steps) }));

  function updateIngredient(key: string, change: Partial<IngredientRow>) {
    setIngredients((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );
  }

  /**
   * A Food picked or added for a row. For a name the chef wrote, its quantity is resolved for that Food
   * (spec 0008 R12), and other rows waiting for the same name take it too.
   */
  function pickFood(key: string, food: Food | null) {
    setIngredients((rows) => {
      const waiting = rows.find((row) => row.key === key)?.pending ?? null;
      const same = (row: IngredientRow) =>
        waiting !== null &&
        row.food === null &&
        row.pending?.toLowerCase() === waiting.toLowerCase();
      return rows.map((row) => {
        if (row.key === key) {
          if (food === null) return { ...row, food: null, measureId: null };
          const quantity =
            row.pending === null
              ? { amount: row.amount, measureId: null }
              : resolveQuantity(food, row);
          return {
            ...row,
            ...quantity,
            food,
            pending: null,
            unit: null,
            metricPerUnit: null,
          };
        }
        if (food !== null && same(row)) {
          // A new key, so its picker starts again with the Food's name.
          return {
            ...row,
            ...resolveQuantity(food, row),
            key: newKey(),
            food,
            pending: null,
            unit: null,
            metricPerUnit: null,
          };
        }
        return row;
      });
    });
  }

  /** A reply that changes nothing leaves the form, and the Undo of the last change, as they were. */
  function drafted(reply: DraftReply) {
    if (isUnchanged(reply, toRequest(draft))) return;
    const after = fromReply(reply, catalog);
    setUndo({ before: draft, after });
    setDraft(after);
    setProblem(null);
    setFailure(null);
  }

  function startOver() {
    clear();
    setUndo(null);
    setProblem(null);
    setFailure(null);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const found = firstProblem(draft);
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
    const result = await atLeast(addMeal(meal), MIN_POT_MS);
    if (result.kind === "added") {
      clear();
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
      aria-label="Add a recipe"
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
          Add a recipe
        </h2>
      </div>

      <DraftChef
        blank={isBlank(draft)}
        request={() => toRequest(draft)}
        busy={drafting}
        onBusy={setDrafting}
        onDrafted={drafted}
        canUndo={undo !== null && draft === undo.after}
        onUndo={() => {
          if (undo !== null) setDraft(undo.before);
          setUndo(null);
        }}
        onStartOver={startOver}
      />

      {failure !== null && (
        <p role="alert" className="text-problem mt-2 text-base">
          {failure}
        </p>
      )}

      <fieldset disabled={drafting} className="mt-6 min-w-0 space-y-4">
        <div className="sheet space-y-8 p-5 md:p-6">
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
                onClick={() =>
                  setServings(String(Math.max(servingCount - 1, 1)))
                }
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
        </div>

        <div className="sheet p-5 md:p-6">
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
                      pending={row.pending}
                      describedBy={describedBy(`food-${row.key}`)}
                      onPick={(food) => pickFood(row.key, food)}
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
                            event.target.value === ""
                              ? null
                              : event.target.value,
                        })
                      }
                      aria-label={`Ingredient ${index + 1}: unit`}
                      className="w-16 shrink-0 border-b border-neutral-300 bg-transparent py-2 text-base outline-none focus:border-neutral-900 disabled:text-neutral-400 sm:w-24"
                    >
                      {/* A pending Food shows the unit the chef wrote until it is added. */}
                      <option value="">
                        {row.food?.unit ?? row.unit ?? "g"}
                      </option>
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
        </div>

        <div className="sheet p-5 md:p-6">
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
        </div>

        <button
          type="submit"
          disabled={saving}
          className="border border-neutral-300 px-6 py-2 text-base font-medium transition-colors hover:border-neutral-900 focus-visible:border-neutral-900 focus-visible:outline-none disabled:border-neutral-200 disabled:text-neutral-500"
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </fieldset>
      {saving && <PotLoader label="Saving the recipe…" />}
    </form>
  );
}
