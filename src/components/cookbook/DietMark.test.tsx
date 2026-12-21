import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import DietMark from "./DietMark";

describe("DietMark", () => {
  it.each([
    ["vegan", "Vegan"],
    ["vegetarian", "Vegetarian"],
  ] as const)("names a %s Meal and shows the name on hover", (diet, name) => {
    render(<DietMark diet={diet} />);

    const mark = screen.getByRole("img", { name });
    expect(mark).toHaveAttribute("title", name);
    expect(mark.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(mark).not.toHaveTextContent(name);
  });

  it("draws a sprout for vegan and a leaf for vegetarian", () => {
    render(
      <>
        <DietMark diet="vegan" />
        <DietMark diet="vegetarian" />
      </>,
    );

    expect(
      screen.getByRole("img", { name: "Vegan" }).querySelector("svg"),
    ).toHaveAttribute("data-icon", "sprout");
    expect(
      screen.getByRole("img", { name: "Vegetarian" }).querySelector("svg"),
    ).toHaveAttribute("data-icon", "leaf");
  });

  it("can follow the mark with its word, which then names it alone", () => {
    const { container } = render(<DietMark diet="vegan" withWord />);

    expect(container).toHaveTextContent("Vegan");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveAttribute(
      "data-icon",
      "sprout",
    );
  });

  it("shows nothing for a Meal with no Diet", () => {
    const { container } = render(<DietMark diet={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
