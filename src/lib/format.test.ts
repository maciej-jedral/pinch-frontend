import { describe, expect, it } from "vitest";
import {
  formatAmountPerServing,
  formatNutrient,
  formatQuantity,
} from "./format";

describe("formatQuantity", () => {
  it("prints the quantity as given", () => {
    expect(formatQuantity(3, "egg")).toBe("3 egg");
    expect(formatQuantity(200, "g")).toBe("200 g");
    expect(formatQuantity(0.25, "lemon")).toBe("0.25 lemon");
  });
});

describe("formatAmountPerServing", () => {
  it("rounds to whole units", () => {
    expect(formatAmountPerServing(75, "g")).toBe("75 g");
    expect(formatAmountPerServing(33.333, "ml")).toBe("33 ml");
  });
});

describe("formatNutrient", () => {
  it("rounds energy to a whole number", () => {
    expect(formatNutrient(890.5, "kcal")).toBe("891 kcal");
  });

  it("gives other Nutrients one decimal", () => {
    expect(formatNutrient(33.75, "g")).toBe("33.8 g");
    expect(formatNutrient(0, "g")).toBe("0.0 g");
  });
});
