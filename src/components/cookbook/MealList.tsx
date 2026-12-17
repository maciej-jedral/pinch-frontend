"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { MealSummary } from "@/lib/meals";

export function searchMeals(
  meals: MealSummary[],
  query: string,
): MealSummary[] {
  const q = query.trim().toLowerCase();
  return q === ""
    ? meals
    : meals.filter((meal) => meal.name.toLowerCase().includes(q));
}

/**
 * Search and the Meal names. Keyboard: "/" focuses search, ↑ ↓ move through search and the list,
 * Enter opens, Esc clears search (or leaves it when empty).
 */
export default function MealList({
  meals,
  shownId,
  mealOpen,
  onOpen,
}: {
  meals: MealSummary[];
  /** The Meal whose details are shown, marked in the list. */
  shownId: string | null;
  /** A Meal is open: moving to another replaces the history entry instead of adding one. */
  mealOpen: boolean;
  onOpen: () => void;
}) {
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const shown = searchMeals(meals, query);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const search = searchRef.current;
      if (search === null || event.metaKey || event.ctrlKey || event.altKey)
        return;
      const typing =
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement;

      if (event.key === "/" && !typing) {
        event.preventDefault();
        search.focus();
        return;
      }
      if (event.key === "Escape" && document.activeElement === search) {
        if (query === "") search.blur();
        else setQuery("");
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

      const stops: HTMLElement[] = [
        search,
        ...(listRef.current?.querySelectorAll("a") ?? []),
      ];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      if (at === -1) return;
      event.preventDefault();
      const next = event.key === "ArrowDown" ? at + 1 : at - 1;
      stops[Math.max(0, Math.min(stops.length - 1, next))].focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [query]);

  return (
    <>
      {/* On phones the search stays pinned while the list scrolls under it. */}
      <div className="bg-background sticky top-0 z-10 -mx-6 px-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-2 sm:-mx-10 sm:px-10 md:static md:mx-0 md:mt-6 md:mb-10 md:p-0">
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search"
          aria-label="Search"
          className="w-full border-b border-neutral-300 bg-transparent py-2 text-base outline-none placeholder:text-neutral-400 focus:border-neutral-900 [&::-webkit-search-cancel-button]:appearance-none"
        />
      </div>
      {shown.length === 0 ? (
        <p className="mt-4 flex items-baseline gap-4 text-base text-neutral-500 md:mt-0">
          No meals match
          <button
            type="button"
            onClick={() => setQuery("")}
            className="text-sm underline underline-offset-4 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none"
          >
            Clear search
          </button>
        </p>
      ) : (
        <ul
          ref={listRef}
          className="divide-y divide-neutral-200 md:-mx-2 md:flex-1 md:space-y-1 md:divide-y-0 md:overflow-y-auto md:px-2 md:pb-16 md:[scrollbar-width:thin]"
        >
          {shown.map((meal) => {
            const isShown = meal.id === shownId;
            return (
              <li key={meal.id}>
                <Link
                  href={`/meals/${meal.id}`}
                  replace={mealOpen}
                  scroll={!mealOpen}
                  onClick={onOpen}
                  aria-current={isShown ? "page" : undefined}
                  className={`block w-full py-5 text-left text-xl leading-snug tracking-tight text-balance focus-visible:underline focus-visible:outline-none md:py-1.5 md:text-base md:tracking-normal ${isShown ? "md:font-medium" : "md:text-neutral-500 md:hover:text-neutral-900 md:focus-visible:text-neutral-900"}`}
                >
                  {meal.name}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
