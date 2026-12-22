import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftMeal, type DraftResult } from "@/lib/chef";
import { addFood, type Food } from "@/lib/foods";
import { atLeast } from "@/lib/atLeast";
import { addMeal } from "@/lib/meals";
import { mealAdded } from "@/lib/revalidate";
import { CookbookContext } from "./Cookbook";
import MealForm from "./MealForm";
import { MIN_POT_MS } from "./PotLoader";
import { forgetLoadedDraft } from "./useMealDraft";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/meals", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/meals")>()),
  addMeal: vi.fn(),
}));
vi.mock("@/lib/revalidate", () => ({ mealAdded: vi.fn() }));
vi.mock("@/lib/chef", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/chef")>()),
  draftMeal: vi.fn(),
}));

// The pot's minimum time is checked in atLeast.test.ts; here replies land at once.
vi.mock("@/lib/atLeast", () => ({
  atLeast: vi.fn((promise: Promise<unknown>) => promise),
}));
vi.mock("@/lib/foods", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/foods")>()),
  addFood: vi.fn(),
}));

const FOODS: Food[] = [
  {
    id: "egg",
    name: "Egg",
    unit: "g",
    categories: ["plant"],
    measures: [{ id: "m-egg", name: "egg", amount: 50 }],
  },
  {
    id: "butter",
    name: "Butter",
    unit: "g",
    categories: ["plant"],
    measures: [],
  },
];

beforeEach(() => {
  localStorage.clear();
  forgetLoadedDraft();
});

afterEach(() => {
  vi.mocked(draftMeal).mockReset();
  vi.mocked(addFood).mockReset();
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

  it("covers the screen with the pot while saving, for at least two seconds", async () => {
    let finish: (value: Awaited<ReturnType<typeof addMeal>>) => void = () => {};
    vi.mocked(addMeal).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    renderForm();
    fillScrambledEggs();

    save();

    expect(screen.getByText("Saving the recipe…")).toBeInTheDocument();
    expect(atLeast).toHaveBeenCalledWith(expect.any(Promise), MIN_POT_MS);
    await act(async () => finish({ kind: "failed" }));
    expect(screen.queryByText("Saving the recipe…")).not.toBeInTheDocument();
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

const OATS: Food = {
  id: "oats",
  name: "Oats",
  unit: "g",
  categories: ["plant"],
  measures: [{ id: "m-tbsp", name: "tablespoon", amount: 8 }],
};

const PANCAKES = {
  kind: "drafted",
  message: "Filled in pancakes.",
  draft: {
    name: "Pancakes",
    servings: null,
    ingredients: [
      {
        food: "Egg",
        foodId: "egg",
        amount: 2,
        unit: "egg",
        measureId: "m-egg",
        metric: null,
      },
      {
        food: "Oats",
        foodId: null,
        amount: 4,
        unit: "tablespoon",
        measureId: null,
        metric: { amount: 32, unit: "g" },
      },
      {
        food: "oats",
        foodId: null,
        amount: 1,
        unit: "cup",
        measureId: null,
        metric: { amount: 90, unit: "g" },
      },
    ],
    steps: ["Whisk.", "Fry."],
  },
} satisfies DraftResult;

/** Nothing changed: the sent draft comes back, without the metric amounts it was sent without. */
const REFUSAL = {
  kind: "drafted",
  message: "I only help with this recipe.",
  draft: {
    ...PANCAKES.draft,
    ingredients: PANCAKES.draft.ingredients.map((ingredient) => ({
      ...ingredient,
      metric: null,
    })),
  },
} satisfies DraftResult;

const OATS_ADDED = {
  kind: "food",
  food: OATS,
  per100: {
    energy: 379,
    protein: 13,
    carbohydrate: 60,
    sugar: 1,
    fat: 7,
    fibre: 10,
  },
  created: true,
} as const;

async function tellTheChef(text: string, result: DraftResult = PANCAKES) {
  vi.mocked(draftMeal).mockResolvedValueOnce(result);
  const field = screen.getByRole("textbox", { name: "Tell the chef" });
  fireEvent.change(field, { target: { value: text } });
  await act(async () => {
    fireEvent.keyDown(field, { key: "Enter" });
  });
}

const valueOf = (name: string) =>
  (screen.getByRole("textbox", { name }) as HTMLInputElement).value;
const unitOf = (row: number) =>
  (
    screen.getByRole("combobox", {
      name: `Ingredient ${row}: unit`,
    }) as HTMLSelectElement
  ).value;

describe("MealForm with the chef", () => {
  it("fills the form from the chef's draft, an unmatched Food waiting to be added", async () => {
    renderForm();

    await tellTheChef("pancakes: 2 eggs, 4 tbsp oats, a cup of oats");

    expect(draftMeal).toHaveBeenCalledWith(
      "pancakes: 2 eggs, 4 tbsp oats, a cup of oats",
      { name: null, servings: null, ingredients: [], steps: [] },
    );
    expect(valueOf("Name")).toBe("Pancakes");
    expect(valueOf("Servings")).toBe("");
    expect(screen.getByRole("combobox", { name: "Ingredient 1" })).toHaveValue(
      "Egg",
    );
    expect(valueOf("Ingredient 1: quantity")).toBe("2");
    expect(unitOf(1)).toBe("m-egg");
    expect(screen.getByRole("combobox", { name: "Ingredient 2" })).toHaveValue(
      "Oats",
    );
    expect(valueOf("Ingredient 2: quantity")).toBe("4");
    expect(valueOf("Step 2")).toBe("Fry.");
    expect(screen.getByText("Filled in pancakes.")).toBeInTheDocument();
  });

  it("gives an added Food the quantity the chef wrote, to every row waiting for it", async () => {
    vi.mocked(addFood).mockResolvedValue(OATS_ADDED);
    renderForm();
    await tellTheChef("pancakes");

    await act(async () => {
      fireEvent.click(
        screen.getAllByRole("button", { name: "Add “Oats” as a new food" })[0],
      );
    });

    expect(addFood).toHaveBeenCalledTimes(1);
    expect(valueOf("Ingredient 2: quantity")).toBe("4");
    expect(unitOf(2)).toBe("m-tbsp");
    expect(screen.getByRole("combobox", { name: "Ingredient 3" })).toHaveValue(
      "Oats",
    );
    expect(valueOf("Ingredient 3: quantity")).toBe("90");
    expect(unitOf(3)).toBe("");
    expect(
      screen.queryByRole("button", { name: /as a new food/ }),
    ).not.toBeInTheDocument();
  });

  it("counts an added Food's grams for the quantity as edited, not as the chef wrote it", async () => {
    vi.mocked(addFood).mockResolvedValue(OATS_ADDED);
    renderForm();
    await tellTheChef("pancakes");
    type("Ingredient 3: quantity", "");
    type("Ingredient 3: quantity", "2");

    await act(async () => {
      fireEvent.click(
        screen.getAllByRole("button", { name: "Add “Oats” as a new food" })[0],
      );
    });

    expect(valueOf("Ingredient 3: quantity")).toBe("180");
  });

  it("sends the whole form with a change, hand edits included", async () => {
    renderForm();
    await tellTheChef("pancakes");
    type("Servings", "4");

    await tellTheChef("you forgot the apple", {
      kind: "drafted",
      message: "Added an apple.",
      draft: { ...PANCAKES.draft, servings: 4 },
    });

    expect(vi.mocked(draftMeal).mock.calls[1]).toEqual([
      "you forgot the apple",
      {
        name: "Pancakes",
        servings: 4,
        ingredients: [
          { food: "Egg", amount: 2, unit: "egg" },
          { food: "Oats", amount: 4, unit: "tablespoon" },
          { food: "oats", amount: 1, unit: "cup" },
        ],
        steps: ["Whisk.", "Fry."],
      },
    ]);
  });

  it("puts the form back as it was with Undo, while nothing was changed since", async () => {
    renderForm();
    type("Name", "My pancakes");
    await tellTheChef("pancakes");
    expect(valueOf("Name")).toBe("Pancakes");

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));

    expect(valueOf("Name")).toBe("My pancakes");
    expect(
      screen.queryByRole("button", { name: "Undo" }),
    ).not.toBeInTheDocument();
  });

  it("offers no Undo once the form is edited after the reply", async () => {
    renderForm();
    await tellTheChef("pancakes");

    type("Name", "Better pancakes");

    expect(screen.getByText("Filled in pancakes.")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Undo" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the form and the last Undo when the chef changes nothing", async () => {
    renderForm();
    type("Name", "My pancakes");
    await tellTheChef("pancakes");

    await tellTheChef("what's the weather?", REFUSAL);

    expect(
      screen.getByText("I only help with this recipe."),
    ).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(valueOf("Name")).toBe("My pancakes");
  });

  it("keeps a waiting Food's grams when the chef changes nothing", async () => {
    vi.mocked(addFood).mockResolvedValue(OATS_ADDED);
    renderForm();
    await tellTheChef("pancakes");
    await tellTheChef("what's the weather?", REFUSAL);

    await act(async () => {
      fireEvent.click(
        screen.getAllByRole("button", { name: "Add “Oats” as a new food" })[0],
      );
    });

    expect(valueOf("Ingredient 3: quantity")).toBe("90");
  });

  it("locks the form while the chef works", async () => {
    vi.mocked(draftMeal).mockReturnValue(new Promise(() => {}));
    renderForm();
    const field = screen.getByRole("textbox", { name: "Tell the chef" });
    fireEvent.change(field, { target: { value: "pancakes" } });

    await act(async () => {
      fireEvent.keyDown(field, { key: "Enter" });
    });

    expect(screen.getByRole("textbox", { name: "Name" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("keeps the form across a reload, and Start over clears it", async () => {
    const first = renderForm();
    await tellTheChef("pancakes");
    first.unmount();

    forgetLoadedDraft();
    renderForm();
    expect(valueOf("Name")).toBe("Pancakes");
    expect(screen.getByRole("combobox", { name: "Ingredient 2" })).toHaveValue(
      "Oats",
    );

    fireEvent.click(screen.getByRole("button", { name: "Start over" }));

    expect(valueOf("Name")).toBe("");
    expect(localStorage.getItem("pinch.meal.draft")).toBeNull();
  });

  it("forgets the form once the Meal is saved", async () => {
    vi.mocked(addMeal).mockResolvedValue({ kind: "added", id: "new-id" });
    renderForm();
    fillScrambledEggs();
    expect(localStorage.getItem("pinch.meal.draft")).not.toBeNull();

    save();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/meals/new-id"));
    expect(localStorage.getItem("pinch.meal.draft")).toBeNull();
  });

  it("points Save to a Food still waiting to be added", async () => {
    renderForm();
    await tellTheChef("pancakes");
    type("Servings", "2");

    save();

    const picker = screen.getByRole("combobox", { name: "Ingredient 2" });
    expect(picker).toHaveAccessibleDescription("Pick a food.");
    expect(picker).toHaveFocus();
  });
});
