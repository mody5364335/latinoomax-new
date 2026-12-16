import { test, expect } from "@playwright/test";

// Fixes requested by Yousef (Dec 4, 2026):
// 1) The cart must not empty before WhatsApp actually opens, and a saved copy
//    of the last order must be restorable.
// 2) In table (dine-in) mode the delivery-fee notice must not appear; it stays for delivery/takeaway.

const DISCLAIMER = "الأسعار بدون رسوم التوصيل.";

// Adds the first item that can be added without extra choices.
async function addOneItem(page) {
  const cards = page.locator(".card .add");
  await cards.first().waitFor();
  const n = await cards.count();
  for (let i = 0; i < n; i++) {
    await cards.nth(i).click();
    await page.getByRole("button", { name: /أضف للسلة/ }).click();
    if (await page.locator(".floating").count()) break;
    await page.keyboard.press("Escape");
  }
  await expect(page.locator(".floating")).toBeVisible();
  // Let the 2.5s "added" toast pass before interacting with the cart.
  await page.waitForTimeout(3000);
}

// Opens the cart, fills the order form and taps "continue on WhatsApp".
async function fillAndSubmit(page) {
  await page.locator(".floating").click();
  await page.locator("input[name=type]:not(:disabled)").first().check();
  await page.fill("input[name=name]", "Test");
  if (await page.locator("input[name=address]").count()) await page.fill("input[name=address]", "Test street 1");
  await page.fill("input[name=phone]", "01012345678");
  await page.locator("form button.primary.full").click();
}

test("table mode has no delivery-fee notice and shows the table number", async ({ page }) => {
  await page.goto("/menu.html?table=7");
  await addOneItem(page);
  await page.locator(".floating").click();
  await expect(page.locator("dialog")).toBeVisible();
  await expect(page.getByText(DISCLAIMER, { exact: true })).toBeHidden();
  await expect(page.getByText("ترابيزة 7")).toBeVisible();
});

test("delivery mode still shows the delivery-fee notice", async ({ page }) => {
  await page.goto("/menu.html");
  await addOneItem(page);
  await page.locator(".floating").click();
  await expect(page.getByText(DISCLAIMER, { exact: true })).toBeVisible();
});

test("ordering opens WhatsApp in the same tab and keeps a restorable copy", async ({ page }) => {
  await page.route("https://wa.me/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html><body><h1>WhatsApp</h1></body></html>" })
  );
  await page.goto("/menu.html");
  await addOneItem(page);
  await fillAndSubmit(page);
  // Same-tab navigation to WhatsApp: no pop-up permission is ever involved.
  await expect(page).toHaveURL(/wa\.me/);
  await expect(page.locator("h1")).toHaveText("WhatsApp");
  // Coming back from WhatsApp: the cart is empty and the last order restores in one tap.
  await page.goBack();
  // The cart emptied as WhatsApp opened, with a saved copy in the browser.
  expect(await page.evaluate(() => localStorage.getItem("latino-order-backup-v1"))).toBeTruthy();
  const storedCart = await page.evaluate(() => localStorage.getItem("latino-react-cart-v2"));
  expect(storedCart === null || JSON.parse(storedCart).length === 0).toBeTruthy();
  await page.locator("header button.primary").click();
  await expect(page.getByRole("button", { name: "استرجاع آخر طلب" })).toBeVisible();
  await page.getByRole("button", { name: "استرجاع آخر طلب" }).click();
  await expect(page.locator(".cart-line")).toHaveCount(1);
  await expect(page.locator("header .bubble")).toHaveText("1");
});

test("if WhatsApp cannot load, the order stays restorable from the saved copy", async ({ page }) => {
  await page.route("https://wa.me/**", (route) => route.abort());
  await page.goto("/menu.html");
  await addOneItem(page);
  await fillAndSubmit(page);
  // The navigation failed (no internet, WhatsApp down); the customer returns to the menu
  // and the saved copy brings the order back in one tap.
  await page.goto("/menu.html");
  await page.locator("header button.primary").click();
  await expect(page.getByRole("button", { name: "استرجاع آخر طلب" })).toBeVisible();
  await page.getByRole("button", { name: "استرجاع آخر طلب" }).click();
  await expect(page.locator(".cart-line")).toHaveCount(1);
  // A restored cart can be ordered again; the restore button disappears after one use.
  await page.locator(".clear-cart").click();
  await expect(page.getByRole("button", { name: "استرجاع آخر طلب" })).toBeHidden();
});
