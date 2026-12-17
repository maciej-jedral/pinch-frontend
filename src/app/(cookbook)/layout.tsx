import Cookbook from "@/components/cookbook/Cookbook";
import { fetchMeals } from "@/lib/meals";

export const revalidate = 3600;

/** The list column and the detail pane; the pages fill the pane. */
export default async function CookbookLayout({ children }: LayoutProps<"/">) {
  const meals = await fetchMeals();
  return <Cookbook meals={meals}>{children}</Cookbook>;
}
