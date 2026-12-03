import { test, expect } from "@playwright/test";

const WA_READY = "رسالتك جاهزة في واتساب. اضغط إرسال هناك لتأكيد الطلب.";

// Adds the first item that can be added without extra choices, then sends the order.
async function sendOrder(page) {
  const cards = page.locator(".card .add");
  await cards.first().waitFor();
  const n = await cards.count();
  for (let i = 0; i < n; i++) {
    await cards.nth(i).click();
    await page.getByRole("button", { name: /أضف للسلة/ }).click();
    if (await page.locator(".floating").count()) break;
    await page.keyboard.press("Escape");
  }
  // Real customers take longer than the 2.5s "added" toast before they send, so wait it out.
  await page.waitForTimeout(3000);
  await page.locator(".floating").click();
  await page.locator("input[name=type]:not(:disabled)").first().check();
  await page.fill("input[name=name]", "Test");
  if (await page.locator("input[name=address]").count()) await page.fill("input[name=address]", "Test street 1");
  await page.fill("input[name=phone]", "01012345678");
  await page.locator("form button.primary.full").click();
}

test("the WhatsApp toast hides itself and can be dismissed", async ({ page }) => {
  await page.addInitScript(() => {
    window.open = () => ({});
  });
  await page.goto("/");
  await sendOrder(page);
  const toast = page.locator(".toast");
  await expect(toast).toHaveText(WA_READY);
  await expect(toast).toBeHidden({ timeout: 9000 });

  await sendOrder(page);
  await expect(toast).toHaveText(WA_READY);
  await toast.click();
  await expect(toast).toBeHidden();
});

test("the toast clears when a new order starts", async ({ page }) => {
  await page.addInitScript(() => {
    window.open = () => ({});
  });
  await page.goto("/");
  await sendOrder(page);
  await expect(page.locator(".toast")).toHaveText(WA_READY);
  await page.locator(".card .add").first().click();
  await expect(page.locator(".toast")).toBeHidden();
});
