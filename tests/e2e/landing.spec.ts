import { test, expect } from "@playwright/test";

test.describe("Landing page", () => {
  test("renders the product name, tagline, testnet notice, and MIT notice", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: /ArcCheckout Studio/i }),
    ).toBeVisible();

    await expect(
      page.getByText("Build stablecoin checkout experiences on Arc."),
    ).toBeVisible();

    await expect(page.getByText("Arc Testnet notice")).toBeVisible();

    const mitLink = page.getByRole("link", { name: /MIT License/i });
    await expect(mitLink).toBeVisible();
    await expect(mitLink).toHaveAttribute(
      "href",
      "https://opensource.org/license/mit",
    );
  });
});
