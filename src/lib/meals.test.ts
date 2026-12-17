import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchMeal, fetchMeals, REVALIDATE_SECONDS } from "./meals";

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
  it("returns the list, cached for an hour", async () => {
    respond(200, [{ id: "a", name: "Overnight oats" }]);

    await expect(fetchMeals()).resolves.toEqual([
      { id: "a", name: "Overnight oats" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/meals$/),
      { next: { revalidate: REVALIDATE_SECONDS } },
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
