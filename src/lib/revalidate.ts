"use server";

import { updateTag } from "next/cache";
import { MEALS_TAG } from "./meals";

/** After a Meal is added: the next render fetches the list afresh, so it includes the new Meal. */
export async function mealAdded(): Promise<void> {
  updateTag(MEALS_TAG);
}
