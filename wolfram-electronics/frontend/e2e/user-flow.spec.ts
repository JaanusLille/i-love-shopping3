import { expect, test } from "@playwright/test";

test.describe("Browser user-flow smoke tests", () => {
  test("login flow shows API error for invalid credentials", async ({ page }) => {
    await page.route("**/api/users/login", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ message: "Invalid email or password" }),
      });
    });

    await page.goto("/login");
    await page.getByLabel("Email").fill("wrong@example.com");
    await page.getByLabel("Password").fill("incorrect-password");
    await page.locator("form.login-form button[type='submit']").click();

    await expect(page.getByText("Invalid email or password")).toBeVisible();
  });

  test("checkout route redirects to cart without reserved order id", async ({ page }) => {
    await page.route("**/api/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([]),
      });
    });

    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByRole("heading", { name: "Shopping Cart" })).toBeVisible();
  });
});
