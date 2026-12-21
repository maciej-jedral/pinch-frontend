import { expect, test } from "@playwright/test";

/**
 * Adding a Meal through the real UI against a real backend (spec 0012 R1–R3). Seed Foods only: the
 * chef is never called, so the test needs no Groq key.
 */
test("adds a Meal and shows it with its nutrition", async ({ page }) => {
  // R3: nothing may reach the chef, nor the new-Food estimate.
  const chefCalls: string[] = [];
  await page.route("**/api/chef**", (route) => {
    chefCalls.push(`${route.request().method()} ${route.request().url()}`);
    return route.abort();
  });
  await page.route("**/api/foods", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    chefCalls.push(`POST ${route.request().url()}`);
    return route.abort();
  });

  const name = `E2E meal ${Date.now()}`;
  await page.goto("/meals/new");
  const form = page.getByRole("form", { name: "Add a recipe" });

  await form.getByLabel("Name").fill(name);
  await form.getByLabel("Servings", { exact: true }).fill("2");

  // One Ingredient in a Measure…
  await form
    .getByRole("combobox", { name: "Ingredient 1", exact: true })
    .fill("Apple");
  await form
    .getByRole("listbox", { name: "Ingredient 1: foods" })
    .getByRole("option", { name: "Apple", exact: true })
    .click();
  await form.getByRole("textbox", { name: "Ingredient 1: quantity" }).fill("2");
  await form
    .getByRole("combobox", { name: "Ingredient 1: unit" })
    .selectOption({ label: "apple" });

  // …and one in grams.
  await form.getByRole("button", { name: "+ Add ingredient" }).click();
  await form
    .getByRole("combobox", { name: "Ingredient 2", exact: true })
    .fill("Beef mince");
  await form
    .getByRole("listbox", { name: "Ingredient 2: foods" })
    .getByRole("option", { name: "Beef mince", exact: true })
    .click();
  await form
    .getByRole("textbox", { name: "Ingredient 2: quantity" })
    .fill("300");

  await form.getByRole("textbox", { name: "Step 1" }).fill("Cook it all.");
  await form.getByRole("button", { name: "Save" }).click();

  // The new Meal's page, with its nutrition per serving.
  await expect(page).toHaveURL(/\/meals\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await page.getByRole("tab", { name: "Nutrition" }).click();
  const energy = page.getByRole("row", { name: /^Energy/ });
  await expect(energy).toContainText(/\d+ kcal/);
  const kcal = Number((await energy.textContent())?.match(/(\d+) kcal/)?.[1]);
  expect(kcal).toBeGreaterThan(0);

  // The Meal list includes it.
  await expect(page.getByRole("link", { name })).toBeVisible();

  expect(chefCalls).toEqual([]);
});
