"use client";

import Link from "next/link";
import DietMark from "./DietMark";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { askChef, MAX_TEXT_LENGTH, type ChefResult } from "@/lib/chef";
import type { MealSummary } from "@/lib/meals";
import ChefHat, { type HatState } from "./ChefHat";
import ChefWelcome from "./ChefWelcome";
import CrossIcon from "./CrossIcon";
import { useRecorder } from "./useRecorder";
import VoiceDots from "./VoiceDots";

export function searchMeals(
  meals: MealSummary[],
  query: string,
): MealSummary[] {
  const q = query.trim().toLowerCase();
  return q === ""
    ? meals
    : meals.filter((meal) => meal.name.toLowerCase().includes(q));
}

/** What the line above the list says after asking the chef. */
type Answer =
  /** The chef searched: only these Meals show, in its order. */
  | { kind: "meals"; heard: string; meals: MealSummary[] }
  /** Anything else: a short note, after what was heard if it says, the list unchanged. */
  | { kind: "note"; heard?: string; text: string };

function countMeals(count: number): string {
  if (count === 0) return "no meals";
  return count === 1 ? "1 meal" : `${count} meals`;
}

function answerFor(result: ChefResult, meals: MealSummary[]): Answer {
  if (result.kind === "resting") {
    return { kind: "note", text: "The chef is resting, try again later" };
  }
  if (result.kind === "off") {
    return { kind: "note", text: "The chef is off today" };
  }
  const { heard, actions } = result.reply;
  if (heard === "") return { kind: "note", text: "I didn’t catch that" };
  const search = actions.find((action) => action.type === "searchMeals");
  if (search === undefined) {
    return { kind: "note", heard, text: "I can only search meals for now" };
  }
  const byId = new Map(meals.map((meal) => [meal.id, meal]));
  const found = search.mealIds.flatMap((id) => byId.get(id) ?? []);
  return { kind: "meals", heard, meals: found };
}

/**
 * Search, the chef and the Meal names. Typing filters names; Enter, or the "Ask the chef" row, sends the
 * words to the chef; the hat records a spoken request. Keyboard: "/" focuses search, ↑ ↓ move through
 * search and the list, Enter opens, Esc stops listening, clears the chef's answer, clears search, or
 * leaves it when empty.
 */
export default function MealList({
  meals,
  shownId,
  adding = false,
  mealOpen,
  welcome = false,
  onOpen,
  onChefFound,
}: {
  meals: MealSummary[];
  /** The Meal whose details are shown, marked in the list. */
  shownId: string | null;
  /** The form adding a Meal is shown: its row is marked. */
  adding?: boolean;
  /** A Meal is open: moving to another replaces the history entry instead of adding one. */
  mealOpen: boolean;
  /** Below md, the chef's welcome above the list while nothing is searched or answered. */
  welcome?: boolean;
  onOpen: () => void;
  /** The chef found these Meals, best first. */
  onChefFound?: (meals: MealSummary[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [thinking, setThinking] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const hatRef = useRef<HTMLButtonElement>(null);
  // Counts requests, so an answer that arrives after new typing is dropped.
  const latest = useRef(0);

  async function ask(request: string | Blob) {
    const id = ++latest.current;
    setAnswer(null);
    setThinking(true);
    const result = await askChef(request);
    if (id !== latest.current) return;
    setThinking(false);
    const next = answerFor(result, meals);
    setAnswer(next);
    if (next.kind === "meals") onChefFound?.(next.meals);
  }

  function forget() {
    latest.current++;
    setThinking(false);
    setAnswer(null);
  }

  const recorder = useRecorder({
    onRecorded: (audio) => void ask(audio),
    onRefused: () =>
      setAnswer({ kind: "note", text: "Microphone access is off" }),
  });

  const hat: HatState = recorder.listening
    ? "listening"
    : thinking
      ? "thinking"
      : "rest";

  function tapHat() {
    if (recorder.listening) recorder.stop();
    else if (!thinking) {
      setAnswer(null);
      void recorder.start();
    }
  }

  function askTyped() {
    const words = query.trim();
    if (words === "" || thinking || recorder.listening) return;
    void ask(words);
  }

  // While listening, the first click anywhere else ends it and sends what was said; that click does
  // nothing else (it does not open a Meal). A click, not a touch, so scrolling the list sends nothing.
  const sendRecording = useEffectEvent(() => recorder.stop());
  useEffect(() => {
    if (!recorder.listening) return;
    function onClick(event: MouseEvent) {
      if (hatRef.current?.contains(event.target as Node)) return;
      event.preventDefault();
      event.stopPropagation();
      sendRecording();
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [recorder.listening]);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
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
    if (event.key === "Escape" && recorder.listening) {
      recorder.cancel();
      return;
    }
    if (event.key === "Escape" && answer !== null) {
      forget();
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
      ...(listRef.current?.querySelectorAll<HTMLElement>("a, button") ?? []),
    ];
    const at = stops.indexOf(document.activeElement as HTMLElement);
    if (at === -1) return;
    event.preventDefault();
    const next = event.key === "ArrowDown" ? at + 1 : at - 1;
    stops[Math.max(0, Math.min(stops.length - 1, next))].focus();
  });
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const shown =
    answer?.kind === "meals" ? answer.meals : searchMeals(meals, query);
  const askRow = answer?.kind !== "meals" && query.trim() !== "";
  const showWelcome = welcome && query === "" && answer === null;
  // The full list ends with a way to add a Meal: on phones the only one (spec 0007).
  const showAdd = query === "" && answer === null;

  return (
    <>
      {/* On phones the search stays pinned while the list scrolls under it. */}
      <div className="bg-background sticky top-0 z-10 -mx-6 px-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-2 sm:-mx-10 sm:px-10 md:static md:mx-0 md:mt-3 md:mb-10 md:p-0">
        <div className="relative">
          <input
            ref={searchRef}
            type="search"
            value={query}
            maxLength={MAX_TEXT_LENGTH}
            onChange={(event) => {
              setQuery(event.target.value);
              forget();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") askTyped();
            }}
            placeholder={hat === "listening" ? "" : "Search or ask the chef…"}
            aria-label="Search"
            className={`w-full border-b border-neutral-300 bg-transparent py-2 pr-12 text-base outline-none placeholder:text-neutral-400 focus:border-neutral-900 [&::-webkit-search-cancel-button]:appearance-none ${hat === "listening" ? "text-transparent" : ""}`}
          />
          {hat === "listening" && <VoiceDots analyser={recorder.analyser} />}
          <button
            ref={hatRef}
            type="button"
            onClick={tapHat}
            aria-label="Ask the chef"
            aria-pressed={hat === "listening"}
            className={`absolute top-1/2 right-0 -translate-y-1/2 p-1 focus-visible:outline-none ${
              hat === "listening"
                ? "text-brand"
                : hat === "thinking"
                  ? "text-neutral-500"
                  : "text-neutral-400 hover:text-brand focus-visible:text-brand"
            }`}
          >
            <ChefHat state={hat} className="size-9" />
          </button>
        </div>
        {showWelcome && <ChefWelcome inline className="mt-3 md:hidden" />}
        <div role="status">
          {hat === "listening" && <span className="sr-only">Listening…</span>}
          {answer !== null && (
            <p className="bg-chef-tint mt-3 flex items-center gap-2 py-2 pl-3 text-sm text-neutral-600">
              {/* A long request is shortened; what the chef made of it always shows. */}
              <span className="flex min-w-0 whitespace-pre">
                {answer.heard !== undefined && (
                  <span className="min-w-0 truncate">“{answer.heard}”</span>
                )}
                <span className="shrink-0">
                  {answer.heard !== undefined && " · "}
                  {answer.kind === "meals"
                    ? countMeals(answer.meals.length)
                    : answer.text}
                </span>
              </span>
              <button
                type="button"
                onClick={forget}
                aria-label="Clear the chef’s answer"
                className="-my-1 mr-1.5 ml-auto p-1 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none"
              >
                <CrossIcon />
              </button>
            </p>
          )}
        </div>
      </div>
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
                className={`flex w-full items-start gap-3 py-4 text-left text-lg leading-snug tracking-tight focus-visible:underline focus-visible:outline-none md:py-1.5 md:text-base md:tracking-normal ${isShown ? "" : "md:text-neutral-500 md:hover:text-neutral-900 md:focus-visible:text-neutral-900"}`}
              >
                <span className="min-w-0 text-balance">{meal.name}</span>
                {/* A space for the accessible name: "Overnight oats Vegan". */}{" "}
                {/* One line high, so the mark sits beside the first line of a long name. */}
                <span className="ml-auto flex h-[1lh] shrink-0 items-center">
                  <DietMark diet={meal.diet} />
                </span>
              </Link>
            </li>
          );
        })}
        {askRow && (
          <li>
            <button
              type="button"
              onClick={askTyped}
              className="group flex w-full items-center gap-3 py-4 text-left text-lg leading-snug tracking-tight text-neutral-500 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none md:py-1.5 md:text-base md:tracking-normal"
            >
              <ChefHat className="size-6 shrink-0 md:size-5" />
              <span className="min-w-0 truncate">
                Ask the chef: “{query.trim()}”
              </span>
              <span
                aria-hidden="true"
                className="ml-auto text-sm text-neutral-400 group-hover:text-neutral-900 group-focus-visible:text-neutral-900"
              >
                ↵
              </span>
            </button>
          </li>
        )}
        {showAdd && (
          <li>
            <Link
              href="/meals/new"
              replace={mealOpen}
              scroll={!mealOpen}
              onClick={onOpen}
              aria-current={adding ? "page" : undefined}
              className={`block w-full py-4 text-left text-lg leading-snug tracking-tight focus-visible:underline focus-visible:outline-none md:py-1.5 md:text-base md:tracking-normal ${adding ? "" : "text-neutral-500 hover:text-neutral-900 focus-visible:text-neutral-900"}`}
            >
              + Add a recipe
            </Link>
          </li>
        )}
      </ul>
    </>
  );
}
