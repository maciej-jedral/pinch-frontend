import MealForm from "@/components/cookbook/MealForm";
import { listFoods } from "@/lib/foods";

/** Adding a Meal (spec 0007): the form in the detail pane, with the catalog as it is now. */
export default async function NewMealPage() {
  const foods = await listFoods();
  return <MealForm foods={foods} />;
}
