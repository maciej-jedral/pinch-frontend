import type { Meal, MealSummary } from "@/lib/meals";

export const MEALS: MealSummary[] = [
  { id: "1", name: "Banana oat pancakes" },
  { id: "2", name: "Overnight oats" },
  { id: "3", name: "Spaghetti carbonara" },
];

const nutrition = (energy: number, protein: number) => [
  { nutrient: "Energy", unit: "kcal", amount: energy },
  { nutrient: "Protein", unit: "g", amount: protein },
];

export const CARBONARA: Meal = {
  id: "3",
  name: "Spaghetti carbonara",
  yield: 2,
  preparation: ["Crisp the guanciale.", "Boil the spaghetti."],
  ingredients: [
    { food: "Spaghetti", amount: 200, unit: "g" },
    { food: "Egg", amount: 3, unit: "egg" },
  ],
  nutritionPerServing: nutrition(890.5, 33.75),
  breakdown: [
    {
      food: "Spaghetti",
      amountPerServing: 100,
      unit: "g",
      nutrition: nutrition(359, 13),
    },
    {
      food: "Egg",
      amountPerServing: 75,
      unit: "g",
      nutrition: nutrition(107.25, 9.75),
    },
  ],
};

export const OATS: Meal = {
  ...CARBONARA,
  id: "2",
  name: "Overnight oats",
  yield: 1,
  ingredients: [{ food: "Oats", amount: 60, unit: "g" }],
};
