"use client";

import { useState } from "react";
import { formatAmountPerServing, formatNutrient } from "@/lib/format";
import type { Meal } from "@/lib/meals";

const heading = "text-sm font-normal text-neutral-500";
// The two left columns stay put while breakdown columns scroll under them.
const pinned = "sticky bg-background";

/**
 * Nutrition per serving. The arrow in the heading opens the breakdown to the right (one column per
 * Ingredient) without moving anything; where it doesn't fit, it scrolls sideways, never the page.
 */
export default function NutritionTable({
  nutrition,
  breakdown,
}: {
  nutrition: Meal["nutritionPerServing"];
  breakdown: Meal["breakdown"];
}) {
  const [open, setOpen] = useState(false);
  const label = open ? "Hide breakdown" : "Show breakdown";

  return (
    <div className="-mt-6 overflow-x-auto [scrollbar-width:thin]">
      {/* The header row is always two lines tall, so the breakdown's column heads fill
          space that is already there; -mt-6 takes back the spare line while it is empty. */}
      <table className="border-separate border-spacing-0 text-base whitespace-nowrap tabular-nums">
        <thead>
          <tr className="h-14 align-bottom">
            <th
              colSpan={2}
              className={`${pinned} left-0 pb-3 text-left ${heading}`}
            >
              {/* The arrow sits where the breakdown opens and points at it. */}
              <div className="flex items-baseline justify-between">
                Per serving
                <button
                  type="button"
                  onClick={() => setOpen(!open)}
                  aria-expanded={open}
                  aria-label={label}
                  title={label}
                  className="-my-1 -mr-1 px-1 py-1 text-xl leading-none font-normal text-neutral-500 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none"
                >
                  {open ? "←" : "→"}
                </button>
              </div>
            </th>
            {open &&
              breakdown.map((share, i) => (
                <th
                  key={i}
                  className="pb-3 pl-6 text-right text-sm leading-5 font-normal text-neutral-500"
                >
                  {share.food}
                  <br />
                  {formatAmountPerServing(share.amountPerServing, share.unit)}
                </th>
              ))}
          </tr>
        </thead>
        <tbody>
          {nutrition.map((row) => (
            <tr key={row.nutrient}>
              <th
                className={`${pinned} left-0 w-28 min-w-28 py-1 text-left font-normal`}
              >
                {row.nutrient}
              </th>
              <td className={`${pinned} left-28 w-20 min-w-20 py-1 text-right`}>
                {formatNutrient(row.amount, row.unit)}
              </td>
              {open &&
                breakdown.map((share, i) => {
                  const part = share.nutrition.find(
                    (n) => n.nutrient === row.nutrient,
                  );
                  return (
                    <td
                      key={i}
                      className="py-1 pl-6 text-right text-neutral-500"
                    >
                      {part === undefined
                        ? ""
                        : formatNutrient(part.amount, part.unit)}
                    </td>
                  );
                })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
