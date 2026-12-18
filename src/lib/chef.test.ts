import { afterEach, describe, expect, it, vi } from "vitest";
import { askChef, draftMeal, type DraftRequest } from "./chef";

function respond(status: number, body: unknown = {}) {
  const fetch = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("askChef", () => {
  it("sends typed words as JSON and returns the reply", async () => {
    const fetch = respond(200, {
      heard: "chcę spaghetti",
      actions: [{ type: "searchMeals", mealIds: ["3"] }],
      message: null,
    });

    const result = await askChef("chcę spaghetti");

    expect(result).toEqual({
      kind: "reply",
      reply: {
        heard: "chcę spaghetti",
        actions: [{ type: "searchMeals", mealIds: ["3"] }],
        message: null,
        language: null,
      },
    });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/chef");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(init.body).toBe(JSON.stringify({ text: "chcę spaghetti" }));
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("sends a recording as the audio file of a form", async () => {
    const fetch = respond(200, { heard: "", actions: [], message: null });

    await askChef(new Blob(["…"], { type: "audio/mp4" }));

    const init = fetch.mock.calls[0][1];
    expect(init.headers).toBeUndefined();
    const audio = (init.body as FormData).get("audio") as File;
    expect(audio.name).toBe("ask.mp4");
    expect(audio.type).toBe("audio/mp4");
  });

  it("names a WebM recording ask.webm", async () => {
    const fetch = respond(200, { heard: "", actions: [], message: null });

    await askChef(new Blob(["…"], { type: "audio/webm;codecs=opus" }));

    const audio = (fetch.mock.calls[0][1].body as FormData).get(
      "audio",
    ) as File;
    expect(audio.name).toBe("ask.webm");
  });

  it("keeps out Action types it does not know", async () => {
    respond(200, {
      heard: "set a timer",
      actions: [
        { type: "startTimer", minutes: 5 },
        { type: "searchMeals", mealIds: ["1", 2] },
      ],
      message: null,
    });

    const result = await askChef("set a timer");

    expect(result).toEqual({
      kind: "reply",
      reply: {
        heard: "set a timer",
        actions: [{ type: "searchMeals", mealIds: ["1"] }],
        message: null,
        language: null,
      },
    });
  });

  it("sends the Meal and the Conversation with typed words", async () => {
    const fetch = respond(200, {
      heard: "and then?",
      actions: [],
      message: "Stir it in off the heat.",
      language: "en",
    });
    const history = [{ heard: "how many eggs?", message: "Two." }];

    const result = await askChef("and then?", { mealId: "3", history });

    expect(fetch.mock.calls[0][1].body).toBe(
      JSON.stringify({ text: "and then?", mealId: "3", history }),
    );
    expect(result).toEqual({
      kind: "reply",
      reply: {
        heard: "and then?",
        actions: [],
        message: "Stir it in off the heat.",
        language: "en",
      },
    });
  });

  it("sends the Meal and the Conversation as form fields with a recording", async () => {
    const fetch = respond(200, { heard: "", actions: [], message: null });
    const history = [{ heard: "ile jajek?", message: "Dwa." }];

    await askChef(new Blob(["…"], { type: "audio/webm" }), {
      mealId: "3",
      history,
    });

    const form = fetch.mock.calls[0][1].body as FormData;
    expect(form.get("mealId")).toBe("3");
    expect(form.get("history")).toBe(JSON.stringify(history));
  });

  it("sends only the latest 20 Exchanges", async () => {
    const fetch = respond(200, { heard: "", actions: [], message: null });
    const history = Array.from({ length: 25 }, (_, i) => ({
      heard: `q${i}`,
      message: `a${i}`,
    }));

    await askChef("and then?", { mealId: "3", history });

    const sent = JSON.parse(fetch.mock.calls[0][1].body as string);
    expect(sent.history).toHaveLength(20);
    expect(sent.history[0]).toEqual({ heard: "q5", message: "a5" });
  });

  it("drops a language it has no voice for", async () => {
    respond(200, { heard: "x", actions: [], message: "Hallo", language: "de" });

    const result = await askChef("x", { mealId: "3", history: [] });

    expect(result.kind === "reply" && result.reply.language).toBeNull();
  });

  it("says the chef is resting on 429", async () => {
    respond(429, { error: "Too many requests to the chef." });

    expect(await askChef("pasta")).toEqual({ kind: "resting" });
  });

  it.each([503, 400, 413, 500])(
    "says the chef is off on %i",
    async (status) => {
      respond(status, { error: "…" });

      expect(await askChef("pasta")).toEqual({ kind: "off" });
    },
  );

  it("says the chef is off without a network", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("failed")));

    expect(await askChef("pasta")).toEqual({ kind: "off" });
  });

  it("says the chef is off when it does not answer in time", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError")),
    );

    expect(await askChef("pasta")).toEqual({ kind: "off" });
  });

  it("says the chef is off when the reply has another shape", async () => {
    respond(200, { hello: "world" });

    expect(await askChef("pasta")).toEqual({ kind: "off" });
  });
});

const EMPTY: DraftRequest = {
  name: null,
  servings: null,
  ingredients: [],
  steps: [],
};

describe("draftMeal", () => {
  const drafted = {
    heard: "pancakes",
    message: "Filled in pancakes.",
    draft: {
      name: "Pancakes",
      servings: 2,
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
      steps: ["Whisk."],
    },
  };

  it("sends typed words and the draft as JSON and returns the chef's draft", async () => {
    const fetch = respond(200, drafted);
    const draft: DraftRequest = {
      ...EMPTY,
      name: "Pancakes",
      ingredients: [{ food: "Egg", amount: 2, unit: "egg" }],
    };

    const result = await draftMeal("add oats", draft);

    expect(result).toEqual({
      kind: "drafted",
      message: "Filled in pancakes.",
      draft: drafted.draft,
    });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/chef/meal-draft");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(init.body).toBe(JSON.stringify({ text: "add oats", draft }));
  });

  it("sends a recording with the draft as a JSON string", async () => {
    const fetch = respond(200, drafted);

    await draftMeal(new Blob(["…"], { type: "audio/mp4" }), EMPTY);

    const init = fetch.mock.calls[0][1];
    expect(init.headers).toBeUndefined();
    const form = init.body as FormData;
    expect((form.get("audio") as File).name).toBe("ask.mp4");
    expect(form.get("draft")).toBe(JSON.stringify(EMPTY));
  });

  it("hears nothing in silence", async () => {
    respond(200, { heard: "", message: null, draft: EMPTY });

    expect(await draftMeal(new Blob(["…"]), EMPTY)).toEqual({
      kind: "nothingHeard",
    });
  });

  it("drops Ingredients without a name and fields of the wrong kind", async () => {
    respond(200, {
      heard: "x",
      message: 7,
      draft: {
        name: 3,
        servings: "2",
        ingredients: [
          { food: "" },
          { food: "Salt", amount: "1", metric: { amount: 1, unit: "cup" } },
        ],
        steps: ["Stir.", 4],
      },
    });

    expect(await draftMeal("x", EMPTY)).toEqual({
      kind: "drafted",
      message: null,
      draft: {
        name: null,
        servings: null,
        ingredients: [
          {
            food: "Salt",
            foodId: null,
            amount: null,
            unit: null,
            measureId: null,
            metric: null,
          },
        ],
        steps: ["Stir."],
      },
    });
  });

  it.each([
    [429, { kind: "tooMany" }],
    [503, { kind: "off" }],
    [400, { kind: "off" }],
  ])("answers %i with %j", async (status, expected) => {
    respond(status, { error: "…" });

    expect(await draftMeal("x", EMPTY)).toEqual(expected);
  });

  it("is off without a network or with a reply it can't read", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect(await draftMeal("x", EMPTY)).toEqual({ kind: "off" });

    respond(200, { heard: "x", draft: { ingredients: "egg" } });
    expect(await draftMeal("x", EMPTY)).toEqual({ kind: "off" });
  });
});
