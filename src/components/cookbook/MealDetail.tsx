"use client";

import { formatQuantity } from "@/lib/format";
import type { Meal } from "@/lib/meals";
import { TABS, useCookbook } from "./Cookbook";
import DietMark from "./DietMark";
import MealChef from "./MealChef";
import NutritionTable from "./NutritionTable";

/**
 * The Meal's name and yield, then one section at a time behind text tabs. The chosen tab lives in the
 * Cookbook, so it stays while moving between Meals.
 */
export default function MealDetail({
  meal,
  withBack = false,
}: {
  meal: Meal;
  /** Show "← Meals" below md, where the details replace the list. */
  withBack?: boolean;
}) {
  const { tab, setTab, back } = useCookbook();

  return (
    <article className="fade-in">
      {/* Name and tabs stay pinned while the section under them scrolls. */}
      <div className="bg-background sticky top-0 z-10 -mx-6 px-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-4 sm:-mx-10 sm:px-10 sm:pt-6 md:mx-0 md:px-0 md:pt-8">
        {withBack && (
          <button
            type="button"
            onClick={back}
            className="mb-6 flex items-center gap-2 text-sm text-neutral-500 underline-offset-4 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none md:hidden"
          >
            <span className="text-xl leading-none">←</span>
            Meals
          </button>
        )}
        <h2 className="text-2xl leading-snug font-medium tracking-tight text-balance md:flex md:min-h-10 md:items-center">
          {meal.name}
        </h2>

        <div role="tablist" className="mt-6 flex gap-6 text-base md:mt-8">
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              id={`tab-${name}`}
              aria-selected={tab === name}
              aria-controls="meal-panel"
              onClick={() => setTab(name)}
              className={`py-1 decoration-1 underline-offset-8 focus-visible:outline-none ${tab === name ? "text-foreground underline" : "text-neutral-500 hover:text-neutral-900 focus-visible:text-neutral-900"}`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <div
        key={tab}
        role="tabpanel"
        id="meal-panel"
        aria-labelledby={`tab-${tab}`}
        className="fade-in sheet mt-6 px-5 py-6 md:max-w-xl md:px-8"
      >
        {tab === "Ingredients" && (
          <>
            <ul className="space-y-1.5 text-base">
              {meal.ingredients.map((ingredient, i) => (
                <li key={i} className="flex justify-between gap-6">
                  <span>{ingredient.food}</span>
                  <span className="text-right text-neutral-500 tabular-nums">
                    {formatQuantity(ingredient.amount, ingredient.unit)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-neutral-500 tabular-nums">
              Serves {meal.yield}
              {(meal.diet === "vegan" || meal.diet === "vegetarian") && (
                <>
                  {" · "}
                  <DietMark diet={meal.diet} withWord />
                </>
              )}
            </p>
          </>
        )}

        {tab === "Preparation" && (
          <ol className="max-w-prose space-y-4 text-base leading-relaxed">
            {meal.preparation.map((step, i) => (
              <li key={i} className="flex gap-4">
                <span className="w-5 shrink-0 text-right text-neutral-400 tabular-nums">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}

        {tab === "Nutrition" && (
          <NutritionTable
            nutrition={meal.nutritionPerServing}
            breakdown={meal.breakdown}
          />
        )}
      </div>

      <MealChef mealId={meal.id} />
    </article>
  );
}
