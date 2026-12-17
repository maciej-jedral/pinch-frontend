import MealDetail from "@/components/cookbook/MealDetail";
import { fetchMeal } from "@/lib/meals";

export const revalidate = 3600;

/** None at build time: each Meal is rendered on its first visit, then cached. */
export function generateStaticParams(): { id: string }[] {
  return [];
}

export default async function MealPage({ params }: PageProps<"/meals/[id]">) {
  const { id } = await params;
  const meal = await fetchMeal(id);
  return <MealDetail key={meal.id} meal={meal} withBack />;
}
