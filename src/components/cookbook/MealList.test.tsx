import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askChef, type ChefResult } from "@/lib/chef";
import { MEALS } from "./fixtures";
import MealList from "./MealList";

vi.mock("@/lib/chef", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/chef")>()),
  askChef: vi.fn(),
}));

function chefAnswers(result: ChefResult) {
  vi.mocked(askChef).mockResolvedValue(result);
}

function found(heard: string, mealIds: string[]): ChefResult {
  return {
    kind: "reply",
    reply: {
      heard,
      actions: [{ type: "searchMeals", mealIds }],
      message: null,
      language: null,
    },
  };
}

function renderList(onChefFound = vi.fn(), welcome = false) {
  return render(
    <MealList
      meals={MEALS}
      shownId="1"
      mealOpen={false}
      welcome={welcome}
      onOpen={vi.fn()}
      onChefFound={onChefFound}
    />,
  );
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.mocked(askChef).mockReset();
  vi.unstubAllGlobals();
});

/** The line above the list: what the chef heard and made of it. */
const line = () => screen.getByRole("status").textContent;

async function expectLine(text: string) {
  await waitFor(() => expect(line()).toBe(text));
}

/** The Meal names listed, without the row that adds one. */
const names = () =>
  screen
    .queryAllByRole("link")
    .map((link) => link.textContent?.trim())
    .filter((name) => name !== "+ Add a recipe");

describe("MealList", () => {
  it("lists the Meals as links and marks the shown one", () => {
    renderList();

    expect(names()).toEqual([
      "Banana oat pancakes",
      "Overnight oats",
      "Spaghetti carbonara",
    ]);
    expect(
      screen.getByRole("link", { name: "Overnight oats Vegan" }),
    ).toHaveAttribute("href", "/meals/2");
    expect(
      screen.getByRole("link", { name: "Banana oat pancakes Vegetarian" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("ends a Meal's row with its Diet mark, and nothing without a Diet", () => {
    renderList();

    const row = (name: string) =>
      screen.getByRole("link", { name: new RegExp(`^${name}`) });
    expect(
      within(row("Overnight oats")).getByRole("img", { name: "Vegan" }),
    ).toHaveAttribute("title", "Vegan");
    expect(
      within(row("Banana oat pancakes")).getByRole("img", {
        name: "Vegetarian",
      }),
    ).toBeInTheDocument();
    expect(
      within(row("Spaghetti carbonara")).queryByRole("img"),
    ).not.toBeInTheDocument();
  });

  it("ends the full list with a row adding a Meal, gone while searching", () => {
    renderList();

    const links = screen.getAllByRole("link");
    expect(links.at(-1)).toHaveTextContent("+ Add a recipe");
    expect(links.at(-1)).toHaveAttribute("href", "/meals/new");

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "oats" },
    });
    expect(screen.queryByRole("link", { name: "+ Add a recipe" })).toBeNull();
  });

  it("filters by name, ignoring case", () => {
    renderList();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), {
      target: { value: "OATS" },
    });

    expect(names()).toEqual(["Overnight oats"]);
  });

  it("focuses search on / and moves through the list with the arrows", () => {
    renderList();
    const search = screen.getByRole("searchbox");

    fireEvent.keyDown(document.body, { key: "/" });
    expect(search).toHaveFocus();

    fireEvent.keyDown(search, { key: "ArrowDown" });
    expect(
      screen.getByRole("link", { name: "Banana oat pancakes Vegetarian" }),
    ).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(
      screen.getByRole("link", { name: "Overnight oats Vegan" }),
    ).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    expect(search).toHaveFocus();
  });

  it("clears search on Esc, then leaves it", () => {
    renderList();
    const search = screen.getByRole("searchbox");
    act(() => search.focus());
    fireEvent.change(search, { target: { value: "oats" } });

    fireEvent.keyDown(search, { key: "Escape" });
    expect(search).toHaveValue("");
    expect(search).toHaveFocus();

    fireEvent.keyDown(search, { key: "Escape" });
    expect(search).not.toHaveFocus();
  });

  it("invites a question in the field and has a hat to ask the chef", () => {
    renderList();

    expect(screen.getByRole("searchbox")).toHaveAttribute(
      "placeholder",
      "Search or ask the chef…",
    );
    expect(
      screen.getByRole("button", { name: "Ask the chef" }),
    ).toBeInTheDocument();
  });

  it("ends the list with a row asking the chef about the typed words", () => {
    renderList();

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "oats " },
    });

    expect(names()).toEqual(["Overnight oats"]);
    expect(
      screen.getByRole("button", { name: /Ask the chef: “oats”/ }),
    ).toBeInTheDocument();
  });

  it("shows only the ask row when no name matches", () => {
    renderList();

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "chcę spaghetti" },
    });

    expect(names()).toEqual([]);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: /Ask the chef: “chcę spaghetti”/ }),
    ).toBeInTheDocument();
  });

  it("reaches the ask row with the arrows", () => {
    renderList();
    const search = screen.getByRole("searchbox");
    act(() => search.focus());
    fireEvent.change(search, { target: { value: "egg" } });

    fireEvent.keyDown(search, { key: "ArrowDown" });

    expect(
      screen.getByRole("button", { name: /Ask the chef: “egg”/ }),
    ).toHaveFocus();
  });

  it("sends the words on Enter and shows only the Meals the chef found, in its order", async () => {
    chefAnswers(found("something sweet", ["2", "unknown", "1"]));
    const onChefFound = vi.fn();
    renderList(onChefFound);
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: " something sweet " } });

    fireEvent.keyDown(search, { key: "Enter" });

    expect(askChef).toHaveBeenCalledWith("something sweet");
    await expectLine("“something sweet” · 2 meals");
    expect(names()).toEqual(["Overnight oats", "Banana oat pancakes"]);
    expect(screen.queryByRole("button", { name: /Ask the chef:/ })).toBeNull();
    expect(onChefFound).toHaveBeenCalledWith([MEALS[1], MEALS[0]]);
  });

  it("sends the words when the ask row is chosen", async () => {
    chefAnswers(found("pasta", ["3"]));
    renderList();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "pasta" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Ask the chef: “pasta”/ }),
    );

    await expectLine("“pasta” · 1 meal");
    expect(names()).toEqual(["Spaghetti carbonara"]);
  });

  it("says when the chef found no meals", async () => {
    chefAnswers(found("sushi", []));
    renderList();
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "sushi" } });

    fireEvent.keyDown(search, { key: "Enter" });

    await expectLine("“sushi” · no meals");
    expect(names()).toEqual([]);
  });

  it("clears the chef's answer with the ×, with Esc and with new typing", async () => {
    chefAnswers(found("pasta", ["3"]));
    renderList();
    const search = screen.getByRole("searchbox");
    const askPasta = async () => {
      fireEvent.change(search, { target: { value: "pasta" } });
      fireEvent.keyDown(search, { key: "Enter" });
      await expectLine("“pasta” · 1 meal");
    };

    await askPasta();
    fireEvent.click(
      screen.getByRole("button", { name: "Clear the chef’s answer" }),
    );
    expect(line()).toBe("");
    expect(search).toHaveValue("pasta");

    await askPasta();
    fireEvent.keyDown(search, { key: "Escape" });
    expect(line()).toBe("");
    expect(search).toHaveValue("pasta");

    await askPasta();
    fireEvent.change(search, { target: { value: "oats" } });
    expect(line()).toBe("");
    expect(names()).toEqual(["Overnight oats"]);
  });

  it.each<[string, ChefResult, string]>([
    [
      "a request not about food",
      {
        kind: "reply",
        reply: {
          heard: "weather?",
          actions: [],
          message: null,
          language: null,
        },
      },
      "“weather?” · I can only search meals for now",
    ],
    [
      "nothing heard",
      {
        kind: "reply",
        reply: { heard: "", actions: [], message: null, language: null },
      },
      "I didn’t catch that",
    ],
    [
      "the chef resting",
      { kind: "resting" },
      "The chef is resting, try again later",
    ],
    ["the chef off", { kind: "off" }, "The chef is off today"],
  ])("leaves the list as it was for %s", async (_, result, text) => {
    chefAnswers(result);
    renderList();
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "oats" } });

    fireEvent.keyDown(search, { key: "Enter" });

    await expectLine(text);
    expect(names()).toEqual(["Overnight oats"]);
  });

  it("drops an answer that arrives after new typing", async () => {
    let answer: (result: ChefResult) => void = () => {};
    vi.mocked(askChef).mockReturnValue(
      new Promise((resolve) => (answer = resolve)),
    );
    renderList();
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "pasta" } });
    fireEvent.keyDown(search, { key: "Enter" });

    fireEvent.change(search, { target: { value: "oats" } });
    answer(found("pasta", ["3"]));

    await waitFor(() => expect(names()).toEqual(["Overnight oats"]));
    expect(line()).toBe("");
  });

  it("says the microphone is off when this browser cannot record", async () => {
    renderList();

    fireEvent.click(screen.getByRole("button", { name: "Ask the chef" }));

    expect(
      await screen.findByText("Microphone access is off"),
    ).toBeInTheDocument();
    expect(askChef).not.toHaveBeenCalled();
  });

  it("lets the microphone go when the browser cannot record it after all", async () => {
    const stop = vi.fn();
    const stream = { getTracks: () => [{ stop }] };
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: { getUserMedia: vi.fn().mockResolvedValue(stream) },
    });
    vi.stubGlobal(
      "MediaRecorder",
      Object.assign(
        vi.fn(function () {
          throw new DOMException("No audio format", "NotSupportedError");
        }),
        { isTypeSupported: () => false },
      ),
    );
    renderList();
    const hat = screen.getByRole("button", { name: "Ask the chef" });

    fireEvent.click(hat);

    await expectLine("Microphone access is off");
    expect(stop).toHaveBeenCalled();
    expect(hat).toHaveAttribute("aria-pressed", "false");
  });

  it("welcomes with the chef until something is searched or answered", async () => {
    chefAnswers(found("pasta", ["3"]));
    renderList(vi.fn(), true);
    const search = screen.getByRole("searchbox");
    const welcome = () => screen.queryByText(/Not sure what to cook\?/);

    // The hat is drawn in the line; screen readers hear "the hat".
    expect(welcome()).toHaveTextContent(
      "Not sure what to cook? Tap the hat and tell the chef.",
    );
    fireEvent.focus(search);
    expect(screen.queryByRole("note")).toBeNull();

    fireEvent.change(search, { target: { value: "pasta" } });
    expect(welcome()).toBeNull();
    fireEvent.keyDown(search, { key: "Enter" });
    await expectLine("“pasta” · 1 meal");
    fireEvent.change(search, { target: { value: "" } });
    expect(welcome()).toBeInTheDocument();
  });

  it("has no welcome while a Meal is open", () => {
    renderList();

    expect(screen.queryByText(/Not sure what to cook\?/)).toBeNull();
  });
});
