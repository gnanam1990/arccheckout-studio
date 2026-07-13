import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeToggle } from "./theme-toggle";
import { ThemeProvider } from "./theme/theme-provider";

beforeEach(() => {
  document.documentElement.classList.remove("dark");
  try {
    window.localStorage.clear();
  } catch {
    /* ignore */
  }
});

describe("ThemeToggle", () => {
  it("renders an accessible switch", () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );
    expect(screen.getByRole("switch")).toBeInTheDocument();
  });

  it("toggles the theme and persists the choice", async () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );
    const sw = screen.getByRole("switch");

    // Let ThemeProvider apply the initial theme (effect).
    await new Promise((r) => setTimeout(r, 0));

    const initialChecked = sw.getAttribute("aria-checked");
    const initialDark = document.documentElement.classList.contains("dark");

    await userEvent.click(sw);

    // Both the switch state and the <html> class flip.
    expect(sw.getAttribute("aria-checked")).toBe(
      initialChecked === "true" ? "false" : "true",
    );
    expect(document.documentElement.classList.contains("dark")).toBe(
      !initialDark,
    );

    // The choice is persisted to localStorage.
    const stored = window.localStorage.getItem("arccheckout-theme");
    expect(stored === "light" || stored === "dark").toBe(true);
  });
});
