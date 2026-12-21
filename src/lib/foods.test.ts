import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addFood, listFoods } from "./foods";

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

const GARLIC = {
  id: "g1",
  name: "Garlic",
  unit: "g",
  categories: ["plant"],
  measures: [{ id: "m1", name: "clove", amount: 5 }],
};
const PER100 = {
  energy: 149,
  protein: 6.4,
  carbohydrate: 33,
  sugar: 1,
  fat: 0.5,
  fibre: 2.1,
};

describe("listFoods", () => {
  it("returns the catalog, never cached", async () => {
    respond(200, [GARLIC]);

    await expect(listFoods()).resolves.toEqual([GARLIC]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/foods$/),
      { cache: "no-store" },
    );
  });

  it("throws when the backend fails", async () => {
    respond(500);

    await expect(listFoods()).rejects.toThrow("GET /api/foods");
  });
});

describe("addFood", () => {
  it("posts only the name and returns a Food the chef just estimated", async () => {
    respond(201, { ...GARLIC, per100: PER100 });

    await expect(addFood("czosnek")).resolves.toEqual({
      kind: "food",
      food: GARLIC,
      per100: PER100,
      created: true,
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/foods");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ name: "czosnek" }));
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("returns a Food that was already in the catalog", async () => {
    respond(200, { ...GARLIC, per100: PER100 });

    await expect(addFood("garlic")).resolves.toMatchObject({
      kind: "food",
      created: false,
    });
  });

  it("knows when the chef says it is not a food", async () => {
    respond(422, { error: "notFood" });

    await expect(addFood("my keyboard")).resolves.toEqual({ kind: "notFood" });
  });

  it("passes on the backend's sentence when a limit is reached", async () => {
    respond(429, {
      error: "You have added enough new foods for today. Try again tomorrow.",
    });

    await expect(addFood("fennel")).resolves.toEqual({
      kind: "limited",
      message: "You have added enough new foods for today. Try again tomorrow.",
    });
  });

  it.each([
    [429, {}],
    [503, { error: "The chef is unavailable." }],
    [422, { error: "A food name has 1 to 80 characters." }],
    [200, { name: "half a food" }],
  ])("is off on %i %j", async (status, body) => {
    respond(status, body);

    await expect(addFood("garlic")).resolves.toEqual({ kind: "off" });
  });

  it("is off without a network", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(addFood("garlic")).resolves.toEqual({ kind: "off" });
  });
});
