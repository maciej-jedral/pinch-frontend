import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addFood, type AddFoodResult, type Food } from "@/lib/foods";
import FoodPicker from "./FoodPicker";

vi.mock("@/lib/foods", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/foods")>()),
  addFood: vi.fn(),
}));

const FOODS: Food[] = [
  { id: "1", name: "Egg", unit: "g", categories: ["plant"], measures: [] },
  { id: "2", name: "Eggplant", unit: "g", categories: ["plant"], measures: [] },
  { id: "3", name: "Milk", unit: "ml", categories: ["plant"], measures: [] },
];
const PER100 = {
  energy: 149,
  protein: 6.4,
  carbohydrate: 33,
  sugar: 1,
  fat: 0.5,
  fibre: 2.1,
};
const GARLIC: Food = {
  id: "9",
  name: "Garlic",
  unit: "g",
  categories: ["plant"],
  measures: [],
};

function Picker({
  onPick = vi.fn(),
  onAdded = vi.fn(),
  pending,
}: {
  onPick?: (food: Food | null) => void;
  onAdded?: (food: Food) => void;
  pending?: string;
}) {
  const [food, setFood] = useState<Food | null>(null);
  return (
    <FoodPicker
      foods={FOODS}
      food={food}
      onPick={(next) => {
        setFood(next);
        onPick(next);
      }}
      onAdded={onAdded}
      id="food"
      label="Ingredient 1"
      pending={pending}
    />
  );
}

afterEach(() => {
  vi.mocked(addFood).mockReset();
});

const field = () => screen.getByRole("combobox", { name: "Ingredient 1" });
const options = () =>
  screen.queryAllByRole("option").map((option) => option.textContent);

function type(text: string) {
  fireEvent.focus(field());
  fireEvent.change(field(), { target: { value: text } });
}

describe("FoodPicker", () => {
  it("filters the catalog as you type and offers what was typed as a new food", () => {
    render(<Picker />);

    type("eg");

    expect(field()).toHaveAttribute("aria-expanded", "true");
    expect(options()).toEqual(["Egg", "Eggplant", "Add “eg” as a new food"]);
  });

  it("offers no new food when the text names one exactly", () => {
    render(<Picker />);

    type(" EGG ");

    expect(options()).toEqual(["Egg", "Eggplant"]);
  });

  it("picks a Food with the arrows and Enter", () => {
    const onPick = vi.fn();
    render(<Picker onPick={onPick} />);

    type("egg");
    fireEvent.keyDown(field(), { key: "ArrowDown" });
    fireEvent.keyDown(field(), { key: "Enter" });

    expect(onPick).toHaveBeenLastCalledWith(FOODS[1]);
    expect(field()).toHaveValue("Eggplant");
    expect(field()).toHaveAttribute("aria-expanded", "false");
  });

  it("forgets the Food when the text changes", () => {
    const onPick = vi.fn();
    render(<Picker onPick={onPick} />);
    type("milk");
    fireEvent.click(screen.getByRole("option", { name: "Milk" }));

    type("mil");

    expect(onPick).toHaveBeenLastCalledWith(null);
  });

  it("has the chef weigh a new food, then shows its estimate", async () => {
    let answer: (result: AddFoodResult) => void = () => {};
    vi.mocked(addFood).mockReturnValue(
      new Promise((resolve) => (answer = resolve)),
    );
    const onPick = vi.fn();
    const onAdded = vi.fn();
    render(<Picker onPick={onPick} onAdded={onAdded} />);

    type("czosnek");
    fireEvent.click(
      screen.getByRole("option", { name: "Add “czosnek” as a new food" }),
    );

    expect(addFood).toHaveBeenCalledWith("czosnek");
    expect(screen.getByRole("status")).toHaveTextContent(
      "The chef is weighing it…",
    );
    answer({ kind: "food", food: GARLIC, per100: PER100, created: true });

    await waitFor(() => expect(field()).toHaveValue("Garlic"));
    expect(onAdded).toHaveBeenCalledWith(GARLIC);
    expect(onPick).toHaveBeenLastCalledWith(GARLIC);
    expect(screen.getByRole("status")).toHaveTextContent(
      "New food added, nutrition estimated",
    );
    const per100 =
      "Per 100 g: 149 kcal, protein 6.4 g, carbohydrate 33.0 g, sugar 1.0 g, fat 0.5 g, fibre 2.1 g · estimated by the chef";
    expect(screen.getByText(per100)).not.toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByText(per100)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(screen.getByText(per100)).not.toBeVisible();
  });

  it("simply picks a Food the chef found in the catalog", async () => {
    vi.mocked(addFood).mockResolvedValue({
      kind: "food",
      food: FOODS[0],
      per100: PER100,
      created: false,
    });
    const onAdded = vi.fn();
    const onPick = vi.fn();
    render(<Picker onAdded={onAdded} onPick={onPick} />);

    type("jajko");
    fireEvent.keyDown(field(), { key: "Enter" });

    await waitFor(() => expect(onPick).toHaveBeenLastCalledWith(FOODS[0]));
    expect(onAdded).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it.each([
    ["notFood", "The chef doesn’t think that’s a food."],
    ["off", "The chef is off — pick a food from the list."],
  ] as const)("says so when the chef answers %s", async (kind, text) => {
    vi.mocked(addFood).mockResolvedValue({ kind });
    const onPick = vi.fn();
    render(<Picker onPick={onPick} />);

    type("my keyboard");
    fireEvent.keyDown(field(), { key: "Enter" });

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(text),
    );
    expect(field()).toHaveValue("my keyboard");
    expect(onPick).not.toHaveBeenCalled();
  });

  it("passes on the backend's sentence when a limit is reached", async () => {
    vi.mocked(addFood).mockResolvedValue({
      kind: "limited",
      message: "You have added enough new foods for today. Try again tomorrow.",
    });
    const onPick = vi.fn();
    render(<Picker onPick={onPick} />);

    type("fennel");
    fireEvent.keyDown(field(), { key: "Enter" });

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "You have added enough new foods for today. Try again tomorrow.",
      ),
    );
    expect(onPick).not.toHaveBeenCalled();
  });

  it("starts with a pending name and adds it in one tap", async () => {
    vi.mocked(addFood).mockResolvedValue({
      kind: "food",
      food: GARLIC,
      per100: PER100,
      created: true,
    });
    const onPick = vi.fn();
    render(<Picker pending="Garlic" onPick={onPick} />);
    expect(field()).toHaveValue("Garlic");

    fireEvent.click(
      screen.getByRole("button", { name: "Add “Garlic” as a new food" }),
    );

    await waitFor(() => expect(onPick).toHaveBeenCalledWith(GARLIC));
    expect(addFood).toHaveBeenCalledWith("Garlic");
    expect(
      screen.queryByRole("button", { name: /as a new food/ }),
    ).not.toBeInTheDocument();
  });

  it("offers no ready new food once the pending name is changed", () => {
    render(<Picker pending="Garlic" />);

    type("Mil");
    fireEvent.blur(field());

    expect(
      screen.queryByRole("button", { name: /as a new food/ }),
    ).not.toBeInTheDocument();
  });
});
