import type { Diet } from "@/lib/meals";

const NAMES: Record<Diet, string> = {
  vegan: "Vegan",
  vegetarian: "Vegetarian",
};

/** One leaf with a midrib: a vegetarian Meal. */
export function LeafIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-icon="leaf"
      className={className}
    >
      <path d="M7 25 C7 13 13 7 26 6 C25 19 19 25 7 25 Z" />
      <path d="M4 28 L19 13" />
    </svg>
  );
}

/** Two leaves on a short stem: a vegan Meal. */
export function SproutIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-icon="sprout"
      className={className}
    >
      <path d="M16 28 V15" />
      <path d="M16 19 C16 13 12 10 5 10 C5 16 9 19 16 19 Z" />
      <path d="M16 15 C16 9 20 5 27 5 C27 11 23 15 16 15 Z" />
    </svg>
  );
}

/**
 * A Meal's Diet in the quiet sage: a sprout for vegan, a leaf for vegetarian, nothing without a Diet.
 * Alone it is an image named and titled after the Diet; `withWord` follows it with the word instead.
 */
export default function DietMark({
  diet,
  withWord = false,
  className = "",
}: {
  diet: Diet | null;
  withWord?: boolean;
  className?: string;
}) {
  // Nothing for none, or for a list cached before the backend gave Diets.
  if (diet !== "vegan" && diet !== "vegetarian") return null;
  const name = NAMES[diet];
  const Icon = diet === "vegan" ? SproutIcon : LeafIcon;
  if (withWord) {
    return (
      <span className={`whitespace-nowrap ${className}`}>
        <Icon className="text-diet mr-1 inline-block size-4 align-[-0.2em]" />
        {name}
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={`text-diet inline-flex ${className}`}
    >
      <Icon className="size-4" />
    </span>
  );
}
