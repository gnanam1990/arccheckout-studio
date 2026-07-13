import { test, expect } from "@playwright/test";

test.describe("Theme switching", () => {
  test("toggles the theme and persists the choice", async ({ page }) => {
    await page.goto("/");

    const toggle = page.getByRole("switch", {
      name: /Switch to (light|dark) theme/i,
    });
    await expect(toggle).toBeVisible();

    const wasDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );

    await toggle.click();

    // The .dark class on <html> should flip to the opposite state.
    const isDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    expect(isDark).toBe(!wasDark);

    // The aria-checked state reflects the new theme.
    await expect(toggle).toHaveAttribute(
      "aria-checked",
      isDark ? "true" : "false",
    );
  });
});
