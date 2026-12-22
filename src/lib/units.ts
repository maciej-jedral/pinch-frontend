import type { Metric } from "./chef";
import type { Food } from "./foods";

/** "1,5" and "1.5" alike; NaN for anything else. */
export function parseAmount(text: string): number {
  const normalised = text.trim().replace(",", ".");
  return /^\d+(\.\d+)?$|^\.\d+$/.test(normalised) ? Number(normalised) : NaN;
}

/** What typing leaves in a quantity: digits and one decimal point or comma. */
export function amountTyped(text: string): string {
  const kept = text.replace(/[^\d.,]/g, "");
  const point = kept.search(/[.,]/);
  return point === -1
    ? kept
    : kept.slice(0, point + 1) + kept.slice(point + 1).replace(/[.,]/g, "");
}

/** An amount as the quantity field shows it: at most three decimals, none when whole; "" for none. */
export function amountText(amount: number | null): string {
  return amount === null ? "" : String(Math.round(amount * 1000) / 1000);
}

/**
 * The quantity of an Ingredient whose Food was just picked or added, from what the chef wrote for it
 * (spec 0008 R6, R12): a Measure of that name, the Food's own unit, or the metric amount in the Food's
 * unit, counted for the amount as it is now; otherwise the amount is left blank.
 */
export function resolveQuantity(
  food: Food,
  ingredient: {
    amount: string;
    unit: string | null;
    metricPerUnit: Metric | null;
  },
): { amount: string; measureId: string | null } {
  const unit = ingredient.unit?.trim().toLowerCase() ?? null;
  const measure = food.measures.find(
    (each) => each.name.toLowerCase() === unit,
  );
  if (measure !== undefined) {
    return { amount: ingredient.amount, measureId: measure.id };
  }
  if (unit === food.unit && ingredient.amount !== "") {
    return { amount: ingredient.amount, measureId: null };
  }
  const amount = parseAmount(ingredient.amount);
  if (amount > 0 && ingredient.metricPerUnit?.unit === food.unit) {
    return {
      amount: amountText(amount * ingredient.metricPerUnit.amount),
      measureId: null,
    };
  }
  return { amount: "", measureId: null };
}
