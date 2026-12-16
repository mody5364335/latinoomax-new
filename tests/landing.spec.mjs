import { test, expect } from "@playwright/test";

// صفحة البداية: لازم تفتح قبل المنيو، والزرار يودّي على المنيو، ولينك الترابيزة يفضل شغال.
test("the landing page opens first and its menu button opens the menu", async ({ page }) => {
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => /Content Security Policy/i.test(m.text()) && problems.push(m.text()));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "لاتينو ماكس" })).toBeVisible();
  const menu = page.locator("a.landing-btn.primary");
  await expect(menu).toHaveAttribute("href", "./menu.html");
  await menu.click();
  await expect(page.locator(".card").first()).toBeVisible();
  expect(problems).toEqual([]);
});

test("a table link on the landing page forwards to the menu with the table kept", async ({ page }) => {
  await page.goto("/?table=7");
  await expect(page).toHaveURL(/\/menu\.html\?table=7$/);
  await expect(page.locator(".card").first()).toBeVisible();
});
