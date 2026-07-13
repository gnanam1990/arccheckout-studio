import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import HomePage from "./page";
import { ThemeProvider } from "@/components/theme/theme-provider";

function renderWithProviders(ui: React.ReactElement) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

describe("HomePage", () => {
  it("renders the tagline as the hero heading", () => {
    renderWithProviders(<HomePage />);
    expect(
      screen.getByRole("heading", {
        name: /Build stablecoin checkout experiences on Arc/i,
      }),
    ).toBeInTheDocument();
  });

  it("mentions the product name in the navbar", () => {
    renderWithProviders(<HomePage />);
    expect(screen.getAllByText("ArcCheckout Studio").length).toBeGreaterThan(0);
  });

  it("shows the Arc Testnet notice", () => {
    renderWithProviders(<HomePage />);
    expect(screen.getByText("Arc Testnet notice")).toBeInTheDocument();
  });

  it("links to the dashboard and the design system", () => {
    renderWithProviders(<HomePage />);
    const getStarted = screen.getAllByRole("link", { name: /Get started/i });
    expect(getStarted.length).toBeGreaterThan(0);
    for (const link of getStarted) {
      expect(link).toHaveAttribute("href", "/dashboard");
    }
    expect(
      screen.getByRole("link", { name: /View design system/i }),
    ).toHaveAttribute("href", "/design-system");
  });

  it("references the MIT license", () => {
    const { container } = renderWithProviders(<HomePage />);
    const links = within(container).getAllByRole("link", {
      name: /MIT License/i,
    });
    expect(links.length).toBeGreaterThan(0);
  });
});
