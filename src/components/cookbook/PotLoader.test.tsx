import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PotLoader from "./PotLoader";

describe("PotLoader", () => {
  it("covers the page and keeps the keyboard out of it until it goes", () => {
    const { unmount } = render(<button type="button">Behind the pot</button>);
    const behind = screen.getByRole("button", { name: "Behind the pot" })
      .parentElement as HTMLElement;

    const pot = render(<PotLoader label="Saving the recipe…" />);

    expect(screen.getByRole("status")).toHaveTextContent("Saving the recipe…");
    expect(behind.inert).toBe(true);
    expect(screen.getByRole("status").closest("[inert]")).toBeNull();

    pot.unmount();
    expect(behind.inert).toBe(false);
    unmount();
  });

  it("leaves alone what was inert before", () => {
    const outside = document.createElement("div");
    outside.inert = true;
    document.body.append(outside);

    const pot = render(<PotLoader label="The chef is writing…" />);
    pot.unmount();

    expect(outside.inert).toBe(true);
    outside.remove();
  });
});
