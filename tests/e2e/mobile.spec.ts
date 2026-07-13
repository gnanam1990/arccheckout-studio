import { test, expect } from "@playwright/test";

test.describe("Mobile menu", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens the sidebar drawer and navigates", async ({ page }) => {
    await page.goto("/dashboard");

    // Desktop sidebar is hidden on mobile; nav links are not yet visible.
    const menuButton = page.getByRole("button", {
      name: /Open navigation menu/i,
    });
    await expect(menuButton).toBeVisible();

    await menuButton.click();

    // The drawer reveals the primary nav links, scoped to the open dialog.
    const dialog = page.getByRole("dialog", { name: "Navigation" });
    const productsLink = dialog.getByRole("link", {
      name: "Products",
      exact: true,
    });
    await expect(productsLink).toBeVisible();
    await productsLink.click();

    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByRole("heading", { name: "Products" })).toBeVisible();
  });
});
