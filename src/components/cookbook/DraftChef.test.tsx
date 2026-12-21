import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftMeal, type DraftReply, type DraftRequest } from "@/lib/chef";
import { atLeast } from "@/lib/atLeast";
import DraftChef, { MIN_DRAFT_WORK_MS } from "./DraftChef";

vi.mock("@/lib/chef", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/chef")>()),
  draftMeal: vi.fn(),
}));

// The pot's minimum time is checked in atLeast.test.ts; here replies land at once.
vi.mock("@/lib/atLeast", () => ({
  atLeast: vi.fn((promise: Promise<unknown>) => promise),
}));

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

const REQUEST: DraftRequest = {
  name: "Pancakes",
  servings: null,
  ingredients: [],
  steps: [],
};
const REPLY: DraftReply = { ...REQUEST, servings: 2, ingredients: [] };

beforeEach(() => {
  vi.mocked(draftMeal).mockReset();
  vi.stubGlobal("navigator", {
    ...navigator,
    mediaDevices: {
      getUserMedia: vi
        .fn()
        .mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] }),
    },
  });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function Chef({
  blank = false,
  onDrafted = vi.fn(),
  onUndo = vi.fn(),
  onStartOver = vi.fn(),
  busy: watchBusy = vi.fn(),
}: {
  blank?: boolean;
  onDrafted?: (draft: DraftReply) => void;
  onUndo?: () => void;
  onStartOver?: () => void;
  busy?: (busy: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <DraftChef
      blank={blank}
      request={() => REQUEST}
      busy={busy}
      onBusy={(next) => {
        setBusy(next);
        watchBusy(next);
      }}
      onDrafted={onDrafted}
      canUndo
      onUndo={onUndo}
      onStartOver={onStartOver}
    />
  );
}

const field = () => screen.getByRole("textbox", { name: "Tell the chef" });

async function send(text: string) {
  fireEvent.change(field(), { target: { value: text } });
  await act(async () => {
    fireEvent.keyDown(field(), { key: "Enter" });
  });
}

describe("DraftChef", () => {
  it("asks for a whole recipe on an empty form, up to 4000 characters", () => {
    render(<Chef blank />);

    expect(field()).toHaveAttribute(
      "placeholder",
      "Paste a recipe, tell the chef, or fill in below",
    );
    expect(field()).toHaveAttribute("maxLength", "4000");
    expect(
      screen.queryByRole("button", { name: "Start over" }),
    ).not.toBeInTheDocument();
  });

  it("asks for changes on a filled form", () => {
    render(<Chef />);

    expect(field()).toHaveAttribute(
      "placeholder",
      "Tell the chef what to change",
    );
    expect(field()).not.toHaveAttribute("maxLength");
  });

  it("sends on Enter with the form, then shows the chef's sentence with Undo", async () => {
    vi.mocked(draftMeal).mockResolvedValue({
      kind: "drafted",
      message: "Set 2 servings.",
      draft: REPLY,
    });
    const onDrafted = vi.fn();
    const onUndo = vi.fn();
    render(<Chef onDrafted={onDrafted} onUndo={onUndo} />);

    await send(" for two ");

    expect(draftMeal).toHaveBeenCalledWith("for two", REQUEST);
    expect(onDrafted).toHaveBeenCalledWith(REPLY);
    expect(field()).toHaveValue("");
    expect(screen.getByText("Set 2 servings.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalled();
    expect(screen.queryByText("Set 2 servings.")).not.toBeInTheDocument();
  });

  it("sends with Fill the form, shown once there is text", async () => {
    vi.mocked(draftMeal).mockResolvedValue({
      kind: "drafted",
      message: "Filled in pancakes.",
      draft: REPLY,
    });
    render(<Chef blank />);
    expect(
      screen.queryByRole("button", { name: "Fill the form" }),
    ).not.toBeInTheDocument();
    fireEvent.change(field(), { target: { value: "pancakes:\n2 eggs" } });

    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Fill the form" })),
    );

    expect(draftMeal).toHaveBeenCalledWith("pancakes:\n2 eggs", REQUEST);
  });

  it("offers Send for a change to a filled form", () => {
    render(<Chef />);
    fireEvent.change(field(), { target: { value: "for two" } });

    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
  });

  it("keeps a new line on Shift+Enter", () => {
    render(<Chef />);
    fireEvent.change(field(), { target: { value: "x" } });

    fireEvent.keyDown(field(), { key: "Enter", shiftKey: true });

    expect(draftMeal).not.toHaveBeenCalled();
  });

  it("does not send over 300 characters to a filled form", async () => {
    render(<Chef />);

    await send("ż".repeat(301));

    expect(draftMeal).not.toHaveBeenCalled();
    expect(
      screen.getByText("Start over to paste another recipe"),
    ).toBeInTheDocument();
  });

  it("keeps the pot up for at least a second", async () => {
    vi.mocked(draftMeal).mockResolvedValueOnce({ kind: "off" });
    render(<Chef />);

    await send("for two");

    expect(atLeast).toHaveBeenCalledWith(
      expect.any(Promise),
      MIN_DRAFT_WORK_MS,
    );
    expect(MIN_DRAFT_WORK_MS).toBe(1_000);
  });

  it("locks the line, sets the hat thinking and covers the screen with the pot while the chef works", async () => {
    let finish: (
      value: Awaited<ReturnType<typeof draftMeal>>,
    ) => void = () => {};
    vi.mocked(draftMeal).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const busy = vi.fn();
    render(<Chef busy={busy} />);

    await send("for two");

    expect(busy).toHaveBeenLastCalledWith(true);
    expect(field()).toBeDisabled();
    expect(screen.getByText("The chef is writing…")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Tell the chef" }),
    ).not.toBeInTheDocument();

    await act(async () => finish({ kind: "off" }));
    expect(busy).toHaveBeenLastCalledWith(false);
    expect(field()).toBeEnabled();
  });

  it("drops a reply that lands after the visitor has left", async () => {
    let finish: (
      value: Awaited<ReturnType<typeof draftMeal>>,
    ) => void = () => {};
    vi.mocked(draftMeal).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const onDrafted = vi.fn();
    const { unmount } = render(<Chef onDrafted={onDrafted} />);
    await send("for two");

    unmount();
    await act(async () =>
      finish({
        kind: "drafted",
        message: "Set 2 servings.",
        draft: REPLY,
      }),
    );

    expect(onDrafted).not.toHaveBeenCalled();
  });

  it.each([
    [{ kind: "nothingHeard" } as const, "I didn’t catch that"],
    [{ kind: "tooMany" } as const, "The chef is resting, try again later"],
    [{ kind: "off" } as const, "The chef is off today"],
  ])("says %j and keeps the text", async (result, said) => {
    vi.mocked(draftMeal).mockResolvedValue(result);
    const onDrafted = vi.fn();
    render(<Chef onDrafted={onDrafted} />);

    await send("for two");

    expect(screen.getByText(said)).toBeInTheDocument();
    expect(field()).toHaveValue("for two");
    expect(onDrafted).not.toHaveBeenCalled();
  });

  it("sends a recording when the hat is tapped again", async () => {
    vi.mocked(draftMeal).mockResolvedValue({
      kind: "drafted",
      message: "Filled in pancakes.",
      draft: REPLY,
    });
    render(<Chef blank />);
    const hat = () => screen.getByRole("button", { name: "Tell the chef" });

    await act(async () => fireEvent.click(hat()));
    expect(screen.getByText("Listening…")).toBeInTheDocument();
    await act(async () => fireEvent.click(hat()));

    expect(vi.mocked(draftMeal).mock.calls[0][0]).toBeInstanceOf(Blob);
    expect(screen.getByText("Filled in pancakes.")).toBeInTheDocument();
  });

  it("says the microphone is off when it is refused", async () => {
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: {
        getUserMedia: vi.fn().mockRejectedValue(new Error("denied")),
      },
    });
    render(<Chef />);

    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Tell the chef" })),
    );

    expect(screen.getByText("Microphone access is off")).toBeInTheDocument();
  });

  it("starts over quietly", () => {
    const onStartOver = vi.fn();
    render(<Chef onStartOver={onStartOver} />);

    fireEvent.click(screen.getByRole("button", { name: "Start over" }));

    expect(onStartOver).toHaveBeenCalled();
  });
});
