"use client";

import { useParams, usePathname, useRouter } from "next/navigation";
import { createContext, use, useEffect, useRef, useState } from "react";
import type { MealSummary } from "@/lib/meals";
import MealList from "./MealList";
import { Gutter, Wordmark } from "./Wordmark";

export const TABS = ["Ingredients", "Preparation", "Nutrition"] as const;
export type Tab = (typeof TABS)[number];

type CookbookState = {
  /** The chosen tab, kept while moving between Meals. */
  tab: Tab;
  setTab: (tab: Tab) => void;
  /** "← Meals": back to the list. */
  back: () => void;
};

export const CookbookContext = createContext<CookbookState | null>(null);

export function useCookbook(): CookbookState {
  const state = use(CookbookContext);
  if (state === null) throw new Error("useCookbook outside <Cookbook>");
  return state;
}

/**
 * From md up: the list in a narrow left column that scrolls on its own, the chosen Meal (at "/", the
 * chef's welcome, or the form adding one) beside it. Below md: the list with the welcome at "/", the Meal
 * or the form alone.
 */
export default function Cookbook({
  meals,
  children,
}: {
  meals: MealSummary[];
  children: React.ReactNode;
}) {
  const params = useParams<{ id?: string }>();
  const openId = typeof params.id === "string" ? params.id : null;
  // Adding a Meal fills the pane like a Meal does (spec 0007).
  const adding = usePathname() === "/meals/new";
  const paneOpen = openId !== null || adding;
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("Ingredients");

  // True while the history entry before this one is the list, so "← Meals" can go back
  // instead of stacking another entry.
  const openedFromList = useRef(false);
  useEffect(() => {
    if (!paneOpen) openedFromList.current = false;
  }, [paneOpen]);

  // From md up the list sits beside the details: at "/" they follow the chef's first find.
  // Below md the list stays on its own.
  function showFirstFound(found: MealSummary[]) {
    const first = found[0];
    if (paneOpen || first === undefined) return;
    if (!window.matchMedia("(min-width: 48rem)").matches) return;
    router.replace(`/meals/${first.id}`, { scroll: false });
  }

  function back() {
    if (openedFromList.current) router.back();
    else router.replace("/", { scroll: false });
  }

  return (
    <CookbookContext value={{ tab, setTab, back }}>
      <main
        className={`mx-auto w-full max-w-6xl ${Gutter} pb-[max(4rem,env(safe-area-inset-bottom))] md:flex md:items-start md:pb-0`}
      >
        <nav
          aria-label="Meals"
          className={`pt-[calc(2.5rem+env(safe-area-inset-top))] sm:pt-16 md:sticky md:top-0 md:flex md:h-dvh md:w-72 md:shrink-0 md:flex-col md:pr-10 ${paneOpen ? "hidden md:flex" : ""}`}
        >
          <Wordmark />
          <MealList
            meals={meals}
            shownId={openId}
            adding={adding}
            mealOpen={paneOpen}
            welcome={!paneOpen}
            onOpen={() => {
              if (!paneOpen) openedFromList.current = true;
            }}
            onChefFound={showFirstFound}
          />
        </nav>

        <div
          className={`min-w-0 pt-6 sm:pt-10 md:min-h-dvh md:flex-1 md:border-l md:border-neutral-200 md:pt-8 md:pl-12 ${paneOpen ? "" : "hidden md:block"}`}
        >
          {children}
        </div>
      </main>
    </CookbookContext>
  );
}
