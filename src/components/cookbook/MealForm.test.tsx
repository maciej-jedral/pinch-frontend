import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Food } from "@/lib/foods";
import { addMeal } from "@/lib/meals";
import { mealAdded } from "@/lib/revalidate";
import { CookbookContext } from "./Cookbook";
import MealForm, { amountTyped, parseAmount } from "./MealForm";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/meals", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/meals")>()),
  addMeal: vi.fn(),
}));
vi.mock("@/lib/revalidate", () => ({ mealAdded: vi.fn() }));

const FOODS: Food[] = [
  {
    id: "egg",
    name: "Egg",
    unit: "g",
    measures: [{ id: "m-egg", name: "egg", amount: 50 }],
  },
  { id: "butter", name: "Butter", unit: "g", measures: [] },
];

afterEach(() => {
  vi.mocked(addMeal).mockReset();
  vi.mocked(mealAdded).mockReset();
  push.mockReset();
});

function renderForm() {
  return render(
    <CookbookContext
      value={{ tab: "Ingredients", setTab: vi.fn(), back: vi.fn() }}
    >
      <MealForm foods={FOODS} />
    </CookbookContext>,
  );
}

const type = (name: string, value: string) =>
  fireEvent.change(screen.getByRole("textbox", { name }), {
    target: { value },
  });

function pick(row: number, food: string) {
  const field = screen.getByRole("combobox", { name: `Ingredient ${row}` });
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: food } });
  fireEvent.click(screen.getByRole("option", { name: food }));
}

function fillScrambledEggs() {
  type("Name", " Scrambled eggs ");
  type("Servings", "1");
  pick(1, "Egg");
  type("Ingredient 1: quantity", "2");
  fireEvent.change(
    screen.getByRole("combobox", { name: "Ingredient 1: unit" }),
    {
      target: { value: "m-egg" },
    },
  );
  fireEvent.click(screen.getByRole("button", { name: "+ Add ingredient" }));
  pick(2, "Butter");
  type("Ingredient 2: quantity", "10,5");
  type("Step 1", "Stir the eggs in butter.");
}

const save = () =>
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

describe("MealForm", () => {
  it("sends the Meal and shows it, with the list refreshed", async () => {
    vi.mocked(addMeal).mockResolvedValue({ kind: "added", id: "new-id" });
    renderForm();
    fillScrambledEggs();

    save();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/meals/new-id"));
    expect(addMeal).toHaveBeenCalledWith({
      name: "Scrambled eggs",
      servings: 1,
      ingredients: [
        { foodId: "egg", amount: 2, measureId: "m-egg" },
        { foodId: "butter", amount: 10.5, measureId: null },
      ],
      steps: ["Stir the eggs in butter."],
    });
    expect(mealAdded).toHaveBeenCalled();
  });

  it("shows the new Meal even when refreshing the list fails", async () => {
    vi.mocked(addMeal).mockResolvedValue({ kind: "added", id: "new-id" });
    vi.mocked(mealAdded).mockRejectedValue(new Error("network"));
    renderForm();
    fillScrambledEggs();

    save();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/meals/new-id"));
  });

  it.each([
    ["Name", "", "Give the meal a name of up to 120 characters."],
    ["Servings", "0", "A whole number from 1 to 100."],
    ["Servings", "101", "A whole number from 1 to 100."],
    ["Ingredient 2: quantity", "0", "An amount above 0, up to 100000."],
    ["Ingredient 2: quantity", "lots", "An amount above 0, up to 100000."],
    ["Step 1", "  ", "Write the step, or remove it."],
  ])(
    "says what is wrong next to the first broken field: %s = %j",
    (field, value, message) => {
      renderForm();
      fillScrambledEggs();
      type(field, value);

      save();

      const input = screen.getByRole("textbox", { name: field });
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAccessibleDescription(message);
      expect(input).toHaveFocus();
      expect(addMeal).not.toHaveBeenCalled();
    },
  );

  it("asks for a Food picked from the list", () => {
    renderForm();
    fillScrambledEggs();
    fireEvent.change(screen.getByRole("combobox", { name: "Ingredient 2" }), {
      target: { value: "Butte" },
    });

    save();

    expect(
      screen.getByRole("combobox", { name: "Ingredient 2" }),
    ).toHaveAccessibleDescription("Pick a food.");

    fireEvent.click(screen.getByRole("option", { name: "Butter" }));

    expect(screen.queryByText("Pick a food.")).toBeNull();
    expect(
      screen.getByRole("combobox", { name: "Ingredient 2" }),
    ).not.toHaveAttribute("aria-describedby");
  });

  it("takes a message away once its field is fixed", () => {
    renderForm();
    fillScrambledEggs();
    type("Name", "");

    save();
    expect(screen.getByRole("textbox", { name: "Name" })).toBeInvalid();

    type("Name", "Scrambled eggs");
    expect(screen.getByRole("textbox", { name: "Name" })).toBeValid();
    expect(screen.queryByText(/Give the meal a name/)).toBeNull();
  });

  it("asks for at least one ingredient and one step", () => {
    renderForm();
    fillScrambledEggs();
    fireEvent.click(
      screen.getByRole("button", { name: "Remove ingredient 2" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Remove ingredient 1" }),
    );

    save();

    expect(
      screen.getByRole("button", { name: "+ Add ingredient" }),
    ).toHaveAccessibleDescription("Add at least one ingredient.");
  });

  it.each([
    [
      {
        kind: "invalid",
        message: "Ingredient 1 is not a food in the catalog.",
      },
      "Ingredient 1 is not a food in the catalog.",
    ],
    [{ kind: "tooMany" }, "You’ve added enough for today, try tomorrow"],
    [{ kind: "failed" }, "Couldn’t save, try again"],
  ] as const)(
    "shows a failure at the top and keeps what was typed: %j",
    async (result, text) => {
      vi.mocked(addMeal).mockResolvedValue(result);
      renderForm();
      fillScrambledEggs();

      save();

      expect(await screen.findByRole("alert")).toHaveTextContent(text);
      expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue(
        " Scrambled eggs ",
      );
      expect(
        screen.getByRole("combobox", { name: "Ingredient 2" }),
      ).toHaveValue("Butter");
      expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
      expect(push).not.toHaveBeenCalled();
    },
  );

  it("takes only numbers in a quantity and in servings", () => {
    renderForm();
    type("Ingredient 1: quantity", "2 eggs");
    type("Servings", "4x");

    expect(
      screen.getByRole("textbox", { name: "Ingredient 1: quantity" }),
    ).toHaveValue("2");
    expect(screen.getByRole("textbox", { name: "Servings" })).toHaveValue("4");
  });

  it("counts servings up and down with − and +, from 1 to 100", () => {
    renderForm();
    const servings = screen.getByRole("textbox", { name: "Servings" });
    const fewer = screen.getByRole("button", { name: "Fewer servings" });
    const more = screen.getByRole("button", { name: "More servings" });

    expect(fewer).toBeDisabled();
    fireEvent.click(more);
    expect(servings).toHaveValue("1");
    fireEvent.click(more);
    expect(servings).toHaveValue("2");
    fireEvent.click(fewer);
    expect(servings).toHaveValue("1");
    expect(fewer).toBeDisabled();

    type("Servings", "100");
    expect(more).toBeDisabled();
    fireEvent.click(fewer);
    expect(servings).toHaveValue("99");
  });

  it("numbers steps, adds and removes them", () => {
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "+ Add step" }));
    type("Step 2", "Serve.");
    expect(screen.getByRole("textbox", { name: "Step 2" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Remove step 1" }));

    expect(screen.getByRole("textbox", { name: "Step 1" })).toHaveValue(
      "Serve.",
    );
  });
});

describe("amountTyped", () => {
  it.each([
    ["12", "12"],
    ["1,5", "1,5"],
    ["2 eggs", "2"],
    ["1.5.2", "1.52"],
    ["abc", ""],
    ["-3", "3"],
  ])("keeps %j as %j", (typed, kept) => {
    expect(amountTyped(typed)).toBe(kept);
  });
});

describe("parseAmount", () => {
  it.each([
    ["2", 2],
    ["10,5", 10.5],
    [" 0.25 ", 0.25],
    [".5", 0.5],
  ])("reads %j as %d", (text, amount) => {
    expect(parseAmount(text)).toBe(amount);
  });

  it.each(["", "lots", "1e3", "-1", "1,5,0"])("refuses %j", (text) => {
    expect(parseAmount(text)).toBeNaN();
  });
});
