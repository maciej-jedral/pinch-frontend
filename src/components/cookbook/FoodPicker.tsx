"use client";

import { useId, useState } from "react";
import { formatNutrient } from "@/lib/format";
import { addFood, MAX_FOOD_NAME, type Food, type Per100 } from "@/lib/foods";

/** How many catalog Foods the open list shows at most. */
const SHOWN = 8;

type Status =
  | { kind: "idle" }
  | { kind: "weighing" }
  | { kind: "estimated"; per100: Per100; unit: string }
  | { kind: "notFood" }
  | { kind: "limited"; message: string }
  | { kind: "off" };

type Option = { kind: "food"; food: Food } | { kind: "new"; name: string };

export function matchFoods(foods: Food[], text: string): Food[] {
  const q = text.trim().toLowerCase();
  return q === ""
    ? foods
    : foods.filter((food) => food.name.toLowerCase().includes(q));
}

/** "Per 100 g: 149 kcal, protein 6.4 g, …" */
function per100Line(per100: Per100, unit: string): string {
  const rest = (["protein", "carbohydrate", "sugar", "fat", "fibre"] as const)
    .map((code) => `${code} ${formatNutrient(per100[code], "g")}`)
    .join(", ");
  return `Per 100 ${unit}: ${formatNutrient(per100.energy, "kcal")}, ${rest}`;
}

/**
 * An Ingredient's Food (spec 0007 R9, R10): a combobox that filters the catalog as you type, its last
 * option adding what was typed as a new Food, whose nutrition the chef estimates on the server. A name the
 * chef wrote that the catalog lacks (`pending`, spec 0008 R12) starts in the field, its new-food option ready
 * under it as one tap.
 */
export default function FoodPicker({
  foods,
  food,
  onPick,
  onAdded,
  id,
  label,
  describedBy,
  pending = null,
}: {
  foods: Food[];
  food: Food | null;
  /** A Food's name waiting to be added, shown until the person picks or adds one. */
  pending?: string | null;
  /** A Food was chosen, or (null) the text no longer names one. */
  onPick: (food: Food | null) => void;
  /** The chef added a Food to the catalog. */
  onAdded: (food: Food) => void;
  id: string;
  label: string;
  describedBy?: string;
}) {
  const listId = useId();
  const [text, setText] = useState(food?.name ?? pending ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [details, setDetails] = useState(false);

  const typed = text.trim();
  const exact = foods.some(
    (each) => each.name.toLowerCase() === typed.toLowerCase(),
  );
  const options: Option[] = [
    ...matchFoods(foods, text)
      .slice(0, SHOWN)
      .map((each): Option => ({ kind: "food", food: each })),
    ...(typed !== "" && !exact && typed.length <= MAX_FOOD_NAME
      ? [{ kind: "new", name: typed } as const]
      : []),
  ];
  const shown = open && status.kind !== "weighing" && options.length > 0;
  const ready =
    pending !== null &&
    food === null &&
    !open &&
    status.kind === "idle" &&
    text === pending &&
    !exact &&
    typed !== "" &&
    typed.length <= MAX_FOOD_NAME;

  async function choose(option: Option) {
    setOpen(false);
    if (option.kind === "food") {
      setText(option.food.name);
      setStatus({ kind: "idle" });
      onPick(option.food);
      return;
    }
    setStatus({ kind: "weighing" });
    setDetails(false);
    const result = await addFood(option.name);
    if (result.kind !== "food") {
      setStatus(result);
      return;
    }
    if (!foods.some((each) => each.id === result.food.id)) {
      onAdded(result.food);
    }
    setText(result.food.name);
    setStatus(
      result.created
        ? { kind: "estimated", per100: result.per100, unit: result.food.unit }
        : { kind: "idle" },
    );
    onPick(result.food);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(0);
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((at) => Math.max(0, Math.min(options.length - 1, at + step)));
      return;
    }
    if (event.key === "Enter" && shown) {
      event.preventDefault();
      const option = options[Math.min(active, options.length - 1)];
      if (option !== undefined) void choose(option);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  }

  const note =
    status.kind === "weighing"
      ? "The chef is weighing it…"
      : status.kind === "notFood"
        ? "The chef doesn’t think that’s a food."
        : status.kind === "limited"
          ? status.message
          : status.kind === "off"
            ? "The chef is off — pick a food from the list."
            : null;

  return (
    <div className="relative min-w-0 flex-1">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown ? `${listId}-${active}` : undefined}
        aria-describedby={describedBy}
        aria-busy={status.kind === "weighing"}
        autoComplete="off"
        value={text}
        maxLength={MAX_FOOD_NAME}
        disabled={status.kind === "weighing"}
        placeholder="Food"
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActive(0);
          setStatus({ kind: "idle" });
          if (food !== null) onPick(null);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="w-full border-b border-neutral-300 bg-transparent py-2 text-base outline-none placeholder:text-neutral-400 focus:border-neutral-900 disabled:text-neutral-500"
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={`${label}: foods`}
        hidden={!shown}
        className="bg-background absolute inset-x-0 top-full z-20 border-b border-neutral-300 py-1 shadow-[0_8px_16px_-12px_rgb(0_0_0/0.25)]"
      >
        {options.map((option, i) => (
          <li
            key={option.kind === "food" ? option.food.id : "new"}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // Keep focus in the field, so choosing doesn't blur and close the list first.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => void choose(option)}
            onMouseEnter={() => setActive(i)}
            className={`cursor-pointer py-1.5 text-base ${i === active ? "text-foreground" : "text-neutral-500"}`}
          >
            {option.kind === "food"
              ? option.food.name
              : `Add “${option.name}” as a new food`}
          </li>
        ))}
      </ul>
      {ready && (
        <button
          type="button"
          onClick={() => void choose({ kind: "new", name: typed })}
          className="mt-1 text-left text-sm text-neutral-500 underline decoration-neutral-300 underline-offset-4 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none"
        >
          Add “{typed}” as a new food
        </button>
      )}
      {note !== null && (
        <p role="status" className="mt-1 text-sm text-neutral-500">
          {note}
        </p>
      )}
      {status.kind === "estimated" && (
        <>
          <p role="status" className="text-added mt-1 text-sm">
            New food added, nutrition estimated{" "}
            <button
              type="button"
              aria-expanded={details}
              aria-controls={`${id}-per100`}
              onClick={() => setDetails((shown) => !shown)}
              className="whitespace-nowrap text-neutral-500 underline decoration-neutral-300 underline-offset-4 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none"
            >
              {details ? "Hide" : "Details"}
            </button>
          </p>
          <p
            id={`${id}-per100`}
            hidden={!details}
            className="mt-0.5 text-sm text-neutral-500"
          >
            {per100Line(status.per100, status.unit)} · estimated by the chef
          </p>
        </>
      )}
    </div>
  );
}
