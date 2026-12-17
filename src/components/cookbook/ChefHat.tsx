export type HatState = "rest" | "listening" | "thinking";

const OUTLINE =
  "M10 25.5 V20.5 C6.2 19.4 5.4 13.2 10.2 12.4 C10.8 8.6 13.8 7 16 7 C18.2 7 21.2 8.6 21.8 12.4 C26.6 13.2 25.8 19.4 22 20.5 V25.5 Z";

/**
 * The chef's toque in one continuous line with a band, drawn like Logo (32×32, 1.5 stroke,
 * currentColor). The colour of a state comes from the parent; thinking fades the outline and sends a
 * short violet stroke slowly round it.
 */
export default function ChefHat({
  state = "rest",
  className = "",
}: {
  state?: HatState;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`overflow-visible ${className}`}
    >
      <path d={OUTLINE} className={state === "thinking" ? "opacity-30" : ""} />
      <path d="M10 20.5 H22" />
      {state === "thinking" && (
        <path d={OUTLINE} pathLength={100} className="hat-trace text-brand" />
      )}
    </svg>
  );
}
