import { test, expect } from "@playwright/test";

// Covers the core catalogue lifecycle: create product → add price → set default
// price → deactivate product. Uses a unique name per run so the per-merchant slug
// uniqueness constraint never collides with seeded data.
test.describe("Product catalogue lifecycle", () => {
  test("create product, add a price, set it as default, then deactivate", async ({
    page,
  }) => {
    const productName = `E2E Product ${Date.now()}`;

    // 1. Create a product with an initial default price (10 USDC).
    await page.goto("/products/new");
    await expect(page.getByRole("heading", { name: "New product" })).toBeVisible();

    await page.getByLabel("Name").fill(productName);
    // Slug auto-generates from the name; no need to fill it.
    await page.getByLabel("Amount").fill("10");
    await page.getByRole("button", { name: "Create product" }).click();

    // Lands on the product detail page.
    await expect(page).toHaveURL(/\/products\/[0-9a-f-]+$/);
    await expect(
      page.getByRole("heading", { name: productName, exact: true }),
    ).toBeVisible();
    // The initial price is the default.
    const initialRow = page.getByRole("row").filter({ hasText: "10 USDC" });
    await expect(initialRow.getByText("Default")).toBeVisible();

    // 2. Add a second price (25 USDC).
    await page.getByRole("link", { name: "Add price" }).click();
    await expect(page).toHaveURL(/\/products\/[0-9a-f-]+\/prices\/new$/);
    await expect(page.getByRole("heading", { name: "New price" })).toBeVisible();

    await page.getByLabel("Amount").fill("25");
    await page.getByRole("button", { name: "Create price" }).click();

    await expect(page).toHaveURL(/\/products\/[0-9a-f-]+$/);
    await expect(
      page.getByRole("heading", { name: productName, exact: true }),
    ).toBeVisible();

    // 3. Set the new (25 USDC) price as the default.
    const newRow = page.getByRole("row").filter({ hasText: "25 USDC" });
    await newRow.getByRole("button", { name: "Set default" }).click();

    // The 10 USDC row loses the default and now offers "Set default" again.
    await expect(
      initialRow.getByRole("button", { name: "Set default" }),
    ).toBeVisible();
    // The 25 USDC row now carries the Default badge.
    await expect(newRow.getByText("Default")).toBeVisible();

    // 4. Deactivate the product via the confirmation dialog.
    // The product's Deactivate button is the first one in DOM order (PageHeader
    // renders before the prices table, whose active rows also have "Deactivate").
    await page.getByRole("button", { name: "Deactivate" }).first().click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Deactivate product?")).toBeVisible();
    await dialog.getByRole("button", { name: "Deactivate" }).click();

    // Deactivation is confirmed when the product action flips to "Activate".
    // (Both prices remain active, so this is the only "Activate" button on the page.)
    await expect(
      page.getByRole("button", { name: "Activate", exact: true }),
    ).toBeVisible();
  });
});