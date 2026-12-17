import { afterEach, describe, expect, it, vi } from "vitest";
import { askChef } from "./chef";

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
      },
    });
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
