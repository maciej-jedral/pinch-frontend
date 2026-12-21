import PotSpinner from "./PotSpinner";

/** The pot stays at least this long, so a fast reply doesn't flash it. */
export const MIN_POT_MS = 2_000;

/**
 * The chef at work over the whole screen: the logo's pot, all violet, its spoon stirring. Shown while the
 * chef writes a Meal Draft and while a Meal is saved.
 */
export default function PotLoader({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="fade-in bg-background/80 text-brand fixed inset-0 z-50 flex items-center justify-center"
    >
      <PotSpinner className="size-20" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
