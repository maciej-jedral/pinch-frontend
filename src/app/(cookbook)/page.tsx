import MealDetail from "@/components/cookbook/MealDetail";
import { fetchMeal, fetchMeals } from "@/lib/meals";

export const revalidate = 3600;

/** From md up, the first Meal's details beside the list; hidden below md, where the list shows alone. */
export default async function FirstMeal() {
  const [first] = await fetchMeals();
  if (first === undefined) return null;
  const meal = await fetchMeal(first.id);
  return <MealDetail key={meal.id} meal={meal} />;
}
