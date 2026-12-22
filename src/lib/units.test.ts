import { describe, expect, it } from "vitest";
import type { Food } from "./foods";
import { amountText, amountTyped, parseAmount, resolveQuantity } from "./units";

const GARLIC: Food = {
  id: "garlic",
  name: "Garlic",
  unit: "g",
  categories: ["plant"],
  measures: [{ id: "m-clove", name: "Clove", amount: 3 }],
};

describe("resolveQuantity", () => {
  it("takes a Measure of the unit's name, ignoring case", () => {
    expect(
      resolveQuantity(GARLIC, {
        amount: "2",
        unit: "clove",
        metricPerUnit: { amount: 3, unit: "g" },
      }),
    ).toEqual({ amount: "2", measureId: "m-clove" });
  });

  it("keeps an amount in the Food's own unit", () => {
    expect(
      resolveQuantity(GARLIC, { amount: "10", unit: "G", metricPerUnit: null }),
    ).toEqual({ amount: "10", measureId: null });
  });

  it("uses the metric amount when it is in the Food's unit", () => {
    expect(
      resolveQuantity(GARLIC, {
        amount: "1",
        unit: "head",
        metricPerUnit: { amount: 40.1234, unit: "g" },
      }),
    ).toEqual({ amount: "40.123", measureId: null });
  });

  it("counts the metric amount for the quantity in the field", () => {
    expect(
      resolveQuantity(GARLIC, {
        amount: "1,5",
        unit: "head",
        metricPerUnit: { amount: 40, unit: "g" },
      }),
    ).toEqual({ amount: "60", measureId: null });
  });

  it("leaves the amount blank otherwise", () => {
    expect(
      resolveQuantity(GARLIC, {
        amount: "1",
        unit: "cup",
        metricPerUnit: { amount: 240, unit: "ml" },
      }),
    ).toEqual({ amount: "", measureId: null });
    expect(
      resolveQuantity(GARLIC, { amount: "", unit: null, metricPerUnit: null }),
    ).toEqual({ amount: "", measureId: null });
  });
});

describe("amountText", () => {
  it.each([
    [null, ""],
    [2, "2"],
    [0.5, "0.5"],
    [33.33333, "33.333"],
  ])("shows %j as %j", (amount, text) => {
    expect(amountText(amount)).toBe(text);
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
