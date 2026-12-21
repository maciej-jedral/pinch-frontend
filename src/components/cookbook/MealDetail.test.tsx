import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Cookbook from "./Cookbook";
import { CARBONARA, MEALS, OATS } from "./fixtures";
import MealDetail from "./MealDetail";

const navigation = vi.hoisted(() => ({
  params: {} as { id?: string },
  back: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => navigation.params,
  usePathname: () =>
    navigation.params.id === undefined ? "/" : `/meals/${navigation.params.id}`,
  useRouter: () => ({ back: navigation.back, replace: navigation.replace }),
}));

beforeEach(() => {
  navigation.params = { id: "3" };
  navigation.back.mockReset();
  navigation.replace.mockReset();
});

function renderMeal(meal = CARBONARA) {
  return render(
    <Cookbook meals={MEALS}>
      <MealDetail key={meal.id} meal={meal} withBack />
    </Cookbook>,
  );
}

const tab = (name: string) => screen.getByRole("tab", { name });
const panel = () => screen.getByRole("tabpanel");

describe("MealDetail", () => {
  it("shows the name, the yield and the Ingredients as given", () => {
    renderMeal();

    expect(
      screen.getByRole("heading", { name: "Spaghetti carbonara" }),
    ).toBeInTheDocument();
    expect(within(panel()).getByText("Serves 2")).toBeInTheDocument();
    expect(tab("Ingredients")).toHaveAttribute("aria-selected", "true");
    expect(within(panel()).getByText("3 egg")).toBeInTheDocument();
    expect(within(panel()).getByText("200 g")).toBeInTheDocument();
  });

  it("has no Diet beside the yield when the Meal has none", () => {
    renderMeal();

    expect(within(panel()).getByText("Serves 2")).toHaveTextContent(
      /^Serves 2$/,
    );
    expect(panel().querySelector("[data-icon]")).toBeNull();
  });

  it("names the Meal's Diet beside the yield", () => {
    navigation.params = { id: "2" };
    renderMeal({ ...OATS, diet: "vegetarian" });

    const line = within(panel()).getByText(/^Serves 1/);
    expect(line).toHaveTextContent("Serves 1 · Vegetarian");
    expect(line.querySelector("svg")).toHaveAttribute("data-icon", "leaf");
  });

  it("numbers the Preparation steps", () => {
    renderMeal();

    fireEvent.click(tab("Preparation"));

    const steps = within(panel()).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual([
      "1Crisp the guanciale.",
      "2Boil the spaghetti.",
    ]);
  });

  it("keeps the chosen tab when moving to another Meal", () => {
    const { rerender } = renderMeal();
    fireEvent.click(tab("Nutrition"));

    navigation.params = { id: "2" };
    rerender(
      <Cookbook meals={MEALS}>
        <MealDetail key={OATS.id} meal={OATS} withBack />
      </Cookbook>,
    );

    expect(
      screen.getByRole("heading", { name: "Overnight oats" }),
    ).toBeInTheDocument();
    expect(tab("Nutrition")).toHaveAttribute("aria-selected", "true");
    expect(within(panel()).getByText("Per serving")).toBeInTheDocument();
  });

  it("opens and closes the breakdown beside the nutrition per serving", () => {
    renderMeal();
    fireEvent.click(tab("Nutrition"));
    expect(within(panel()).getByText("891 kcal")).toBeInTheDocument();
    expect(within(panel()).getByText("33.8 g")).toBeInTheDocument();
    expect(within(panel()).queryByText(/Egg\s*75 g/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show breakdown" }));

    expect(within(panel()).getByText(/Egg\s*75 g/)).toBeInTheDocument();
    expect(within(panel()).getByText("107 kcal")).toBeInTheDocument();
    expect(within(panel()).getByText("9.8 g")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Hide breakdown" }),
    ).toHaveTextContent("←");

    fireEvent.click(screen.getByRole("button", { name: "Hide breakdown" }));
    expect(within(panel()).queryByText(/Egg\s*75 g/)).not.toBeInTheDocument();
  });

  it("goes back to the list with ← Meals", () => {
    renderMeal();

    fireEvent.click(screen.getByRole("button", { name: /←\s*Meals/ }));

    expect(navigation.replace).toHaveBeenCalledWith("/", { scroll: false });
  });
});
