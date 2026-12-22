import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import type { Food } from "@/lib/foods";
import {
  EMPTY_DRAFT,
  emptyIngredient,
  emptyStep,
  forgetLoadedDraft,
  fromReply,
  isBlank,
  toRequest,
  useMealDraft,
  type MealFormDraft,
} from "./useMealDraft";

const EGG: Food = {
  id: "egg",
  name: "Egg",
  unit: "g",
  categories: ["egg"],
  measures: [{ id: "m-egg", name: "egg", amount: 50 }],
};

const FILLED: MealFormDraft = {
  name: " Pancakes ",
  servings: "2",
  ingredients: [
    { ...emptyIngredient(), food: EGG, amount: "2", measureId: "m-egg" },
    { ...emptyIngredient(), food: EGG, amount: "10,5" },
    {
      ...emptyIngredient(),
      pending: "Oat flake",
      amount: "4",
      unit: "tablespoon",
      metricPerUnit: { amount: 8, unit: "g" },
    },
    { ...emptyIngredient(), amount: "3" },
  ],
  steps: [
    { ...emptyStep(), text: " Whisk. " },
    { ...emptyStep(), text: "  " },
  ],
};

beforeEach(() => {
  localStorage.clear();
  forgetLoadedDraft();
});

describe("useMealDraft", () => {
  it("starts empty and keeps the draft across a reload", () => {
    const first = renderHook(() => useMealDraft());
    expect(first.result.current.draft).toBe(EMPTY_DRAFT);

    act(() =>
      first.result.current.setDraft((draft) => ({ ...draft, name: "Soup" })),
    );
    expect(first.result.current.draft.name).toBe("Soup");
    first.unmount();

    forgetLoadedDraft();
    const second = renderHook(() => useMealDraft());
    expect(second.result.current.draft.name).toBe("Soup");
    expect(second.result.current.draft.ingredients[0].key).not.toBe(
      "first-ingredient",
    );
  });

  it("keeps picked Foods and pending names", () => {
    const { result } = renderHook(() => useMealDraft());
    act(() => result.current.setDraft(FILLED));

    forgetLoadedDraft();
    const { draft } = renderHook(() => useMealDraft()).result.current;

    expect(draft.ingredients[0].food).toEqual(EGG);
    expect(draft.ingredients[0].measureId).toBe("m-egg");
    expect(draft.ingredients[2].pending).toBe("Oat flake");
    expect(draft.ingredients[2].metricPerUnit).toEqual({
      amount: 8,
      unit: "g",
    });
  });

  it("keeps a Food stored before Food Categories, with none", () => {
    const { result } = renderHook(() => useMealDraft());
    act(() => result.current.setDraft(FILLED));
    const stored = JSON.parse(localStorage.getItem("pinch.meal.draft") ?? "");
    delete stored.ingredients[0].food.categories;
    localStorage.setItem("pinch.meal.draft", JSON.stringify(stored));

    forgetLoadedDraft();
    const { draft } = renderHook(() => useMealDraft()).result.current;

    expect(draft.ingredients[0].food).toEqual({ ...EGG, categories: [] });
  });

  it("forgets the draft when cleared", () => {
    const { result } = renderHook(() => useMealDraft());
    act(() => result.current.setDraft(FILLED));

    act(() => result.current.clear());

    expect(result.current.draft).toBe(EMPTY_DRAFT);
    expect(localStorage.getItem("pinch.meal.draft")).toBeNull();
  });

  it("starts empty from a stored draft it can't read", () => {
    localStorage.setItem("pinch.meal.draft", "{oops");

    expect(renderHook(() => useMealDraft()).result.current.draft).toBe(
      EMPTY_DRAFT,
    );
  });
});

describe("isBlank", () => {
  it("is blank only with nothing filled in", () => {
    expect(isBlank(EMPTY_DRAFT)).toBe(true);
    expect(isBlank({ ...EMPTY_DRAFT, servings: "2" })).toBe(false);
    expect(isBlank(FILLED)).toBe(false);
  });
});

describe("toRequest", () => {
  it("gives the chef names, numbers and units, blanks as null", () => {
    expect(toRequest(FILLED)).toEqual({
      name: "Pancakes",
      servings: 2,
      ingredients: [
        { food: "Egg", amount: 2, unit: "egg" },
        { food: "Egg", amount: 10.5, unit: "g" },
        { food: "Oat flake", amount: 4, unit: "tablespoon" },
      ],
      steps: ["Whisk."],
    });
    expect(toRequest({ ...EMPTY_DRAFT, servings: "0" })).toEqual({
      name: null,
      servings: null,
      ingredients: [],
      steps: [],
    });
  });
});

describe("fromReply", () => {
  it("fills rows from the catalog and keeps unmatched names pending", () => {
    const draft = fromReply(
      {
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
            food: "Oat flake",
            foodId: null,
            amount: 4,
            unit: "tablespoon",
            measureId: null,
            metric: { amount: 32, unit: "g" },
          },
        ],
        steps: [],
      },
      [EGG],
    );

    expect(draft.name).toBe("Pancakes");
    expect(draft.servings).toBe("");
    expect(draft.ingredients).toMatchObject([
      { food: EGG, pending: null, amount: "2", measureId: "m-egg" },
      {
        food: null,
        pending: "Oat flake",
        amount: "4",
        unit: "tablespoon",
        metricPerUnit: { amount: 8, unit: "g" },
      },
    ]);
    expect(draft.steps).toMatchObject([{ text: "" }]);
  });
});
