import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MEALS } from "./fixtures";
import MealList from "./MealList";

function renderList() {
  return render(
    <MealList meals={MEALS} shownId="1" mealOpen={false} onOpen={vi.fn()} />,
  );
}

const names = () =>
  screen.queryAllByRole("link").map((link) => link.textContent);

describe("MealList", () => {
  it("lists the Meals as links and marks the shown one", () => {
    renderList();

    expect(names()).toEqual([
      "Banana oat pancakes",
      "Overnight oats",
      "Spaghetti carbonara",
    ]);
    expect(
      screen.getByRole("link", { name: "Overnight oats" }),
    ).toHaveAttribute("href", "/meals/2");
    expect(
      screen.getByRole("link", { name: "Banana oat pancakes" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("filters by name, ignoring case", () => {
    renderList();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), {
      target: { value: "OATS" },
    });

    expect(names()).toEqual(["Overnight oats"]);
  });

  it("offers to clear a search that matches nothing", () => {
    renderList();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "xyz" },
    });

    expect(screen.getByText("No meals match")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));

    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(names()).toHaveLength(3);
  });

  it("focuses search on / and moves through the list with the arrows", () => {
    renderList();
    const search = screen.getByRole("searchbox");

    fireEvent.keyDown(document.body, { key: "/" });
    expect(search).toHaveFocus();

    fireEvent.keyDown(search, { key: "ArrowDown" });
    expect(
      screen.getByRole("link", { name: "Banana oat pancakes" }),
    ).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(screen.getByRole("link", { name: "Overnight oats" })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    expect(search).toHaveFocus();
  });

  it("clears search on Esc, then leaves it", () => {
    renderList();
    const search = screen.getByRole("searchbox");
    search.focus();
    fireEvent.change(search, { target: { value: "oats" } });

    fireEvent.keyDown(search, { key: "Escape" });
    expect(search).toHaveValue("");
    expect(search).toHaveFocus();

    fireEvent.keyDown(search, { key: "Escape" });
    expect(search).not.toHaveFocus();
  });
});
