import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Wordmark } from "./Wordmark";

describe("Wordmark", () => {
  it("links the logo and the name to the front page", () => {
    render(<Wordmark />);

    expect(screen.getByRole("link", { name: "Pinch" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});
