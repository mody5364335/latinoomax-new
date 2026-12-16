import { test, expect } from "@playwright/test";

const ADDED = "اتضاف للسلة ✓";

// Adds the first item that can be added without extra choices.
async function addOneItem(page) {
  const cards = page.locator(".card .add");
  await cards.first().waitFor();
  const n = await cards.count();
  for (let i = 0; i < n; i++) {
    await cards.nth(i).click();
    await page.getByRole("button", { name: /أضف للسلة/ }).click();
    if (await page.locator(".floating").count()) return;
    await page.keyboard.press("Escape");
  }
  throw new Error("no addable item found");
}

test("the added toast hides itself and can be dismissed", async ({ page }) => {
  await page.goto("/menu.html");
  await addOneItem(page);
  const toast = page.locator(".toast");
  await expect(toast).toHaveText(ADDED);
  await expect(toast).toBeHidden({ timeout: 5000 });

  await addOneItem(page);
  await expect(toast).toHaveText(ADDED);
  await toast.click();
  await expect(toast).toBeHidden();
});

test("the toast clears when a new item is opened", async ({ page }) => {
  await page.goto("/menu.html");
  await addOneItem(page);
  await expect(page.locator(".toast")).toHaveText(ADDED);
  await page.locator(".card .add").first().click();
  await expect(page.locator(".toast")).toBeHidden();
});
