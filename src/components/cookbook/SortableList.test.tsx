import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import SortableList from "./SortableList";

function Steps({ initial }: { initial: string[] }) {
  const [items, setItems] = useState(
    initial.map((text) => ({ key: text, text })),
  );
  return (
    <SortableList
      items={items}
      name={(i) => `Step ${i + 1}`}
      onMove={(from, to) =>
        setItems((list) => {
          const next = [...list];
          const [moved] = next.splice(from, 1);
          next.splice(to, 0, moved);
          return next;
        })
      }
    >
      {(item, _index, handle) => (
        <>
          {handle}
          <span>{item.text}</span>
        </>
      )}
    </SortableList>
  );
}

const order = () =>
  screen.getAllByRole("listitem").map((item) => item.textContent?.slice(2));
const live = () => document.querySelector("[aria-live]")?.textContent;

describe("SortableList from the keyboard", () => {
  it("picks a row up with Space, moves it with the arrows and drops it with Space", () => {
    render(<Steps initial={["Boil", "Drain", "Serve"]} />);
    const handle = screen.getByRole("button", { name: "Move Step 1" });
    handle.focus();

    fireEvent.keyDown(handle, { key: " " });
    expect(handle).toHaveAttribute("aria-pressed", "true");
    expect(live()).toMatch(/Step 1 picked up/);

    fireEvent.keyDown(handle, { key: "ArrowDown" });
    expect(order()).toEqual(["Drain", "Boil", "Serve"]);
    expect(live()).toBe("Moved to position 2 of 3.");

    const moved = screen.getByRole("button", { name: "Move Step 2" });
    expect(moved).toHaveFocus();
    fireEvent.keyDown(moved, { key: "ArrowDown" });
    expect(order()).toEqual(["Drain", "Serve", "Boil"]);

    fireEvent.keyDown(document.activeElement as Element, { key: " " });
    expect(live()).toBe("Step 3 dropped.");
    expect(screen.getByRole("button", { name: "Move Step 3" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("moves nothing until a row is picked up, and nothing past the ends", () => {
    render(<Steps initial={["Boil", "Drain"]} />);
    const handle = screen.getByRole("button", { name: "Move Step 1" });

    fireEvent.keyDown(handle, { key: "ArrowDown" });
    expect(order()).toEqual(["Boil", "Drain"]);

    fireEvent.keyDown(handle, { key: " " });
    fireEvent.keyDown(handle, { key: "ArrowUp" });
    expect(order()).toEqual(["Boil", "Drain"]);
  });

  it("drops on Esc", () => {
    render(<Steps initial={["Boil", "Drain"]} />);
    const handle = screen.getByRole("button", { name: "Move Step 2" });

    fireEvent.keyDown(handle, { key: " " });
    fireEvent.keyDown(handle, { key: "Escape" });
    fireEvent.keyDown(handle, { key: "ArrowUp" });

    expect(order()).toEqual(["Boil", "Drain"]);
    expect(live()).toBe("Step 2 dropped.");
  });
});
