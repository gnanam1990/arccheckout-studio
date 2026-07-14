import { test, expect } from "@playwright/test";

test.describe("Dashboard navigation", () => {
  test("navigates between sections from the sidebar", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();

    const cases = [
      {
        label: "Products",
        heading: "Products",
        assertion: /Define products and stablecoin prices for your checkout flows/i,
      },
      {
        label: "Checkouts",
        heading: "Checkouts",
        assertion: /Generate hosted, branded checkout pages tied to your products and prices/i,
      },
      {
        label: "Payments",
        heading: "Payments",
        assertion: /No payment history yet/i,
      },
      {
        label: "Webhooks",
        heading: "Webhooks",
        assertion: /No webhook endpoints configured/i,
      },
      {
        label: "Settings",
        heading: "Settings",
        assertion: /Business profile/i,
      },
    ];

    for (const c of cases) {
      await page.getByRole("link", { name: c.label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/${c.heading.toLowerCase()}`));
      await expect(
        page.getByRole("heading", { name: c.heading }),
      ).toBeVisible();
      await expect(page.getByText(c.assertion)).toBeVisible();
    }

    // Tools section: design system
    await page.getByRole("link", { name: "Design system" }).click();
    await expect(page).toHaveURL(/\/design-system$/);
    await expect(
      page.getByRole("heading", { name: "Design system" }),
    ).toBeVisible();
  });
});
