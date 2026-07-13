import { test, expect } from "@playwright/test";

test.describe("Landing page", () => {
  test("renders the hero, testnet notice, and key CTAs", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        name: /Build stablecoin checkout experiences on Arc/i,
      }),
    ).toBeVisible();

    await expect(page.getByText("Arc Testnet notice")).toBeVisible();

    await expect(
      page.getByRole("link", { name: /Get started/i }),
    ).toHaveAttribute("href", "/dashboard");

    await expect(
      page.getByRole("link", { name: /View design system/i }),
    ).toHaveAttribute("href", "/design-system");
  });

  test("shows the merchant benefits and hosted checkout sections", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        name: /Built for merchants accepting stablecoins/i,
      }),
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: /One link to collect stablecoin payments/i,
      }),
    ).toBeVisible();
  });
});
