import { test, expect } from "@playwright/test";

// Hosted checkout lifecycle: build a checkout → open it → visit the public
// page → confirm the mobile layout → copy the link. Relies on the seeded
// merchant/products/prices (see src/server/scripts/seed.ts) so the builder
// has options to choose from.

test.describe("Hosted checkout lifecycle", () => {
  test("create, open, view the public checkout, copy the link, and check mobile layout", async ({
    page,
  }) => {
    // 1. Build a new checkout from the dashboard.
    await page.goto("/checkouts/new");
    await expect(page.getByRole("heading", { name: "New checkout" })).toBeVisible();

    // The builder pre-selects the first product/price; just set a quantity and
    // customer email so we can identify this checkout later.
    await page.getByLabel("Quantity 1").fill("3");
    await page.getByLabel("Customer email").fill(` shopper${Date.now()}@example.com`);
    await page.getByLabel("Payment memo").fill("E2E order");

    // The live preview reflects the line total before we submit.
    await page.getByRole("button", { name: "Create checkout" }).click();

    // 2. Lands on the draft checkout detail page.
    await expect(page).toHaveURL(/\/checkouts\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();
    await expect(page.getByText("Draft", { exact: true })).toBeVisible();

    // 3. Open the checkout so the public link becomes active.
    await page.getByRole("button", { name: "Open checkout" }).click();
    // Once open, the immutable notice and copy affordances appear.
    await expect(page.getByText("Open", { exact: true })).toBeVisible();
    await expect(
      page.getByText(/This checkout is opened and immutable/),
    ).toBeVisible();

    // 4. Read the public checkout URL from the code block and visit it.
    const publicUrl = await page
      .locator("code")
      .filter({ hasText: /\/checkout\/cs_/ })
      .first()
      .textContent();
    expect(publicUrl).toMatch(/\/checkout\/cs_[0-9a-f]+/);
    await page.goto(publicUrl!);

    // 5. The public checkout page renders merchant, line items, and totals.
    await expect(page.getByRole("heading", { name: "Acme Store" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Review your order" }),
    ).toBeVisible();
    await expect(page.getByText("E2E order")).toBeVisible();
    await expect(page.getByText(/Arc testnet/i)).toBeVisible();
    // Payment execution is a later milestone, so the Pay button is disabled.
    const payButton = page.getByRole("button", { name: /^Pay / });
    await expect(payButton).toBeVisible();
    await expect(payButton).toBeDisabled();

    // 6. Copy the public link from the public page.
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByText(/Link copied/i)).toBeVisible();

    // 7. Mobile layout: switch to a phone-sized viewport and confirm the page
    //    reflows without horizontal overflow.
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.getByRole("heading", { name: "Review your order" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Acme Store" })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("copy link from the checkout detail page records the action", async ({
    page,
  }) => {
    // Start from the list filtered to open checkouts.
    await page.goto("/checkouts?status=open");
    await expect(page.getByRole("heading", { name: "Checkouts" })).toBeVisible();

    // Open the first open checkout's detail via its "View checkout" link.
    await page.getByRole("link", { name: "View checkout" }).first().click();
    await expect(page).toHaveURL(/\/checkouts\/[0-9a-f-]+$/);

    // The detail page exposes a copy-link action for opened checkouts.
    await page.getByRole("button", { name: "Copy link" }).first().click();
    await expect(page.getByText(/Checkout link copied/i)).toBeVisible();
  });
});