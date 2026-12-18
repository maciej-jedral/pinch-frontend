import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askChef, type ChefResult, type Exchange } from "@/lib/chef";
import MealChef from "./MealChef";

vi.mock("@/lib/chef", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/chef")>()),
  askChef: vi.fn(),
}));

/** A recorder that hands over one chunk when stopped, as the browser does. */
class FakeRecorder {
  static isTypeSupported = () => true;
  mimeType = "audio/webm";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start() {}
  stop() {
    this.ondataavailable?.({ data: new Blob(["…"], { type: "audio/webm" }) });
    this.onstop?.();
  }
}

const speech = {
  speaking: false,
  getVoices: () => [
    { lang: "pl-PL", default: false, localService: true },
    { lang: "en-US", default: true, localService: true },
  ],
  speak: vi.fn(),
  cancel: vi.fn(),
};

beforeEach(() => {
  localStorage.clear();
  vi.mocked(askChef).mockReset();
  speech.speak.mockReset();
  speech.cancel.mockReset();
  vi.stubGlobal("navigator", {
    ...navigator,
    mediaDevices: {
      getUserMedia: vi
        .fn()
        .mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] }),
    },
  });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("speechSynthesis", speech);
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      voice = null;
      lang = "";
      constructor(public text: string) {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function answers(heard: string, message: string, language: "pl" | "en") {
  const result: ChefResult = {
    kind: "reply",
    reply: { heard, actions: [], message, language },
  };
  vi.mocked(askChef).mockResolvedValueOnce(result);
}

const INVITATION = "Missing an ingredient? Unsure of a step? Ask the chef.";

const hat = () =>
  screen.getByRole("button", { name: /Ask the chef about this meal|Stop/ });

/** Tap the hat, then tap it again to send what was "said". */
async function speakToTheChef() {
  await act(async () => {
    fireEvent.click(hat());
  });
  await act(async () => {
    fireEvent.click(hat());
  });
}

function stored(exchanges: Exchange[], at = Date.now()) {
  localStorage.setItem("pinch.chef.meal.3", JSON.stringify({ exchanges, at }));
}

describe("MealChef", () => {
  it("invites a spoken question and has no text field", () => {
    render(<MealChef mealId="3" />);

    expect(screen.getByText(INVITATION)).toBeInTheDocument();
    expect(hat()).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("starts listening when the invitation is tapped", async () => {
    render(<MealChef mealId="3" />);

    await act(async () => {
      fireEvent.click(screen.getByText(INVITATION));
    });

    expect(hat()).toHaveAttribute("aria-pressed", "true");
  });

  it("sends the recording about this Meal, shows the answer and reads it aloud", async () => {
    answers("ile jajek?", "Dwa, jak w przepisie.", "pl");
    render(<MealChef mealId="3" />);

    await speakToTheChef();

    expect(askChef).toHaveBeenCalledWith(expect.any(Blob), {
      mealId: "3",
      history: [],
    });
    expect(
      await screen.findByText("Dwa, jak w przepisie."),
    ).toBeInTheDocument();
    expect(screen.getByText("“ile jajek?”")).toBeInTheDocument();
    const spoken = speech.speak.mock.calls.at(-1)?.[0];
    expect(spoken.text).toBe("Dwa, jak w przepisie.");
    expect(spoken.voice.lang).toBe("pl-PL");
  });

  it("sends the Conversation so far and shows only the latest Exchange, the earlier on request", async () => {
    stored([
      { heard: "how many eggs?", message: "Two." },
      { heard: "and cheese?", message: "Pecorino." },
    ]);
    answers("how long for the pasta?", "Ten minutes.", "en");
    render(<MealChef mealId="3" />);

    expect(screen.getByText("Pecorino.")).toBeInTheDocument();
    expect(screen.queryByText("Two.")).toBeNull();

    await speakToTheChef();
    await screen.findByText("Ten minutes.");

    expect(vi.mocked(askChef).mock.calls[0][1]?.history).toHaveLength(2);
    expect(screen.queryByText("Pecorino.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Earlier (2)" }));
    expect(screen.getByText("Two.")).toBeInTheDocument();
    expect(screen.getByText("Pecorino.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(screen.queryByText("Two.")).toBeNull();
  });

  it("clears the Conversation and stops speaking with the ×", () => {
    stored([{ heard: "how many eggs?", message: "Two." }]);
    render(<MealChef mealId="3" />);

    fireEvent.click(
      screen.getByRole("button", { name: "Clear the conversation" }),
    );

    expect(screen.queryByText("Two.")).toBeNull();
    expect(screen.getByText(INVITATION)).toBeInTheDocument();
    expect(speech.cancel).toHaveBeenCalled();
    expect(localStorage.getItem("pinch.chef.meal.3")).toBeNull();
  });

  it.each([
    [{ kind: "resting" } as ChefResult, "The chef is resting, try again later"],
    [{ kind: "off" } as ChefResult, "The chef is off today"],
    [
      {
        kind: "reply",
        reply: { heard: "", actions: [], message: null, language: null },
      } as ChefResult,
      "I didn’t catch that",
    ],
  ])(
    "says what went wrong and keeps it out of the Conversation",
    async (result, text) => {
      vi.mocked(askChef).mockResolvedValueOnce(result);
      render(<MealChef mealId="3" />);

      await speakToTheChef();

      expect(await screen.findByText(text)).toBeInTheDocument();
      expect(localStorage.getItem("pinch.chef.meal.3")).toBeNull();
    },
  );

  it("shows the text alone when there is no voice for the language", async () => {
    answers("what about wine?", "A dry white, an estimate of joy.", "en");
    vi.stubGlobal("speechSynthesis", { ...speech, getVoices: () => [] });
    render(<MealChef mealId="3" />);

    await speakToTheChef();

    expect(
      await screen.findByText("A dry white, an estimate of joy."),
    ).toBeInTheDocument();
    expect(speech.speak).not.toHaveBeenCalledWith(
      expect.objectContaining({ text: "A dry white, an estimate of joy." }),
    );
  });

  it("says the microphone is off when it is refused", async () => {
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: {
        getUserMedia: vi.fn().mockRejectedValue(new Error("denied")),
      },
    });
    render(<MealChef mealId="3" />);

    await act(async () => {
      fireEvent.click(hat());
    });

    expect(
      await screen.findByText("Microphone access is off"),
    ).toBeInTheDocument();
    expect(askChef).not.toHaveBeenCalled();
  });

  it("throws the recording away on Esc", async () => {
    render(<MealChef mealId="3" />);

    await act(async () => {
      fireEvent.click(hat());
    });
    fireEvent.keyDown(document, { key: "Escape" });

    expect(hat()).toHaveAttribute("aria-pressed", "false");
    expect(askChef).not.toHaveBeenCalled();
  });

  it("keeps an answer that arrives after leaving the Meal, without saying it", async () => {
    let answer: (result: ChefResult) => void = () => {};
    vi.mocked(askChef).mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const { unmount } = render(<MealChef mealId="3" />);
    await speakToTheChef();
    speech.speak.mockClear();

    unmount();
    await act(async () => {
      answer({
        kind: "reply",
        reply: {
          heard: "how long?",
          actions: [],
          message: "Ten minutes.",
          language: "en",
        },
      });
    });

    expect(speech.speak).not.toHaveBeenCalled();
    expect(
      JSON.parse(localStorage.getItem("pinch.chef.meal.3") ?? "{}").exchanges,
    ).toEqual([{ heard: "how long?", message: "Ten minutes." }]);
  });
});
