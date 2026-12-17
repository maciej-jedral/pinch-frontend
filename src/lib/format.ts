/** A quantity as given: "200 g", "3 egg", "0.25 lemon". */
export function formatQuantity(amount: number, unit: string): string {
  return `${amount} ${unit}`;
}

/** An Ingredient's share of one serving, whole units: "75 g". */
export function formatAmountPerServing(amount: number, unit: string): string {
  return `${Math.round(amount)} ${unit}`;
}

/** Energy as a whole number ("891 kcal"), everything else to one decimal ("33.8 g"). */
export function formatNutrient(amount: number, unit: string): string {
  return unit === "kcal"
    ? `${Math.round(amount)} kcal`
    : `${amount.toFixed(1)} ${unit}`;
}
