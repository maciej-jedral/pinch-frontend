import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addMeal,
  fetchMeal,
  fetchMeals,
  MEALS_TAG,
  REVALIDATE_SECONDS,
  type NewMeal,
} from "./meals";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function respond(status: number, body: unknown = {}) {
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

describe("fetchMeals", () => {
  it("returns the list, cached for an hour under the Meals tag", async () => {
    respond(200, [{ id: "a", name: "Overnight oats" }]);

    await expect(fetchMeals()).resolves.toEqual([
      { id: "a", name: "Overnight oats" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/meals$/),
      { next: { revalidate: REVALIDATE_SECONDS, tags: [MEALS_TAG] } },
    );
    expect(REVALIDATE_SECONDS).toBe(3600);
  });

  it("throws on a server error, so nothing is cached", async () => {
    respond(503);

    await expect(fetchMeals()).rejects.toThrow("503");
  });

  it("throws when the backend can't be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    await expect(fetchMeals()).rejects.toThrow("fetch failed");
  });
});

describe("fetchMeal", () => {
  it("asks for the Meal by its id", async () => {
    respond(200, { id: "a/b", name: "Odd" });

    await fetchMeal("a/b");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/meals\/a%2Fb$/),
      expect.anything(),
    );
  });

  it("shows the not-found page for an unknown Meal", async () => {
    respond(404, { error: "Meal not found" });

    await expect(fetchMeal("nope")).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("addMeal", () => {
  const meal: NewMeal = {
    name: "Scrambled eggs",
    servings: 1,
    ingredients: [{ foodId: "egg", amount: 2, measureId: "m-egg" }],
    steps: ["Stir."],
  };

  it("posts the Meal as JSON and returns its id", async () => {
    respond(201, { id: "new-id" });

    await expect(addMeal(meal)).resolves.toEqual({
      kind: "added",
      id: "new-id",
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/meals");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
    expect(init?.body).toBe(JSON.stringify(meal));
  });

  it("returns the backend's message for a refused Meal", async () => {
    respond(422, { error: "Ingredient 1 is not a food in the catalog." });

    await expect(addMeal(meal)).resolves.toEqual({
      kind: "invalid",
      message: "Ingredient 1 is not a food in the catalog.",
    });
  });

  it("knows when the day's limit is used up", async () => {
    respond(429, { error: "…" });

    await expect(addMeal(meal)).resolves.toEqual({ kind: "tooMany" });
  });

  it.each([503, 500, 201])(
    "fails on %i without a usable body",
    async (status) => {
      respond(status, status === 201 ? {} : { error: "…" });

      await expect(addMeal(meal)).resolves.toEqual({ kind: "failed" });
    },
  );

  it("fails without a network", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(addMeal(meal)).resolves.toEqual({ kind: "failed" });
  });
});
