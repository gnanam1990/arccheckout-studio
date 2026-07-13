import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import HomePage from "./page";

describe("HomePage", () => {
  it("renders the product name", () => {
    render(<HomePage />);
    expect(
      screen.getByRole("heading", { name: /ArcCheckout Studio/i }),
    ).toBeInTheDocument();
  });

  it("renders the tagline", () => {
    render(<HomePage />);
    expect(
      screen.getByText("Build stablecoin checkout experiences on Arc."),
    ).toBeInTheDocument();
  });

  it("shows the Arc Testnet notice", () => {
    render(<HomePage />);
    expect(screen.getByText("Arc Testnet notice")).toBeInTheDocument();
  });

  it("mentions the MIT license in the footer", () => {
    render(<HomePage />);
    const link = screen.getByRole("link", { name: /MIT License/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "https://opensource.org/license/mit");
  });
});
