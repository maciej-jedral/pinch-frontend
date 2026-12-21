import { afterEach, describe, expect, it, vi } from "vitest";
import { atLeast } from "./atLeast";

afterEach(() => {
  vi.useRealTimers();
});

describe("atLeast", () => {
  it("holds a fast answer until the time is up", async () => {
    vi.useFakeTimers();
    let done = false;
    const result = atLeast(Promise.resolve("ok"), 1000).then((value) => {
      done = true;
      return value;
    });

    await vi.advanceTimersByTimeAsync(999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toBe("ok");
  });

  it("waits for a slow answer", async () => {
    vi.useFakeTimers();
    let finish: (value: string) => void = () => {};
    const result = atLeast(
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
      10,
    );

    await vi.advanceTimersByTimeAsync(50);
    finish("late");
    await expect(result).resolves.toBe("late");
  });
});
