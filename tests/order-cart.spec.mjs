import { test, expect } from "@playwright/test";
import { money } from "../src/lib/format.js";
import { orderTotals } from "../src/lib/order.js";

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
  await expect(page.getByText("طاولة 7")).toBeVisible();
});

test("delivery mode still shows the delivery-fee notice", async ({ page }) => {
  await page.goto("/menu.html");
  await addOneItem(page);
  await page.locator(".floating").click();
  await expect(page.getByText(DISCLAIMER, { exact: true })).toBeVisible();
  await expect(page.getByText("Service 12%", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("رقم الهاتف للتواصل *", { exact: true })).toBeVisible();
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
  const message = new URL(page.url()).searchParams.get("text");
  expect(message).toContain("رقم الهاتف للتواصل: 01012345678");
  expect(message).not.toContain("Service 12%");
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

test("dine-in service rounds to the nearest piastre; delivery has no service", () => {
  expect(orderTotals(155.55, { type: "dineIn", table: "7" })).toEqual({ service: 18.67, grandTotal: 174.22 });
  expect(orderTotals(155.55, { type: "delivery" })).toEqual({ service: null, grandTotal: 155.55 });
  expect(orderTotals(155.55, { type: "takeaway" })).toEqual({ service: null, grandTotal: 155.55 });
  expect(orderTotals(155.55, { type: "dineIn" })).toEqual({ service: null, grandTotal: 155.55 });
});

test("table 7 stays dine-in, with required phone and matching service totals in the cart and WhatsApp", async ({
  page,
}) => {
  await page.route("https://wa.me/**", (route) => route.fulfill({ body: "WhatsApp test" }));
  await page.goto("/menu.html?table=7");
  await addOneItem(page);
  await page.locator(".floating").click();
  await expect(page.locator("input[name=type][value=dineIn]")).toBeChecked();
  await expect(page.locator("input[name=type][value=delivery]")).toBeDisabled();
  await expect(page.getByLabel("رقم الهاتف للتواصل *", { exact: true })).toBeVisible();
  const rows = page.locator("dialog .total");
  await expect(rows).toHaveCount(3);
  const [subtotal, service, total] = await rows.locator("b").allTextContents();
  const decimal = (price) =>
    Number(
      price
        .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
        .replace("٫", ".")
        .replace(/[^\d.]/g, "")
    );
  const expected = orderTotals(decimal(subtotal), { type: "dineIn", table: "7" });
  expect(service).toBe(money(expected.service));
  expect(total).toBe(money(expected.grandTotal));
  await page.fill("input[name=name]", "Test");
  await page.fill("input[name=phone]", "01012345678");
  const request = page.waitForRequest("https://wa.me/**");
  await page.getByRole("button", { name: "متابعة على واتساب" }).click();
  const url = new URL((await request).url());
  const text = url.searchParams.get("text");
  expect(url.pathname).toBe("/201040580225");
  expect(text).toContain("نوع الطلب: صالة\nالاسم: Test\nطاولة: 7\nرقم الهاتف للتواصل: 01012345678");
  expect(text).toContain(`إجمالي الأصناف: ${subtotal}\nService 12%: ${service}\nالإجمالي بعد الخدمة: ${total}`);
  expect(text).not.toContain(DISCLAIMER);
});

test("the landline has a plain phone link and no WhatsApp icon", async ({ page }) => {
  await page.goto("/menu.html");
  const row = page.locator(".branch-plain");
  await expect(row.getByRole("link", { name: "0553967280" })).toHaveAttribute("href", "tel:0553967280");
  await expect(row.locator("svg, .branch-whatsapp, .branch-call")).toHaveCount(0);
  await expect(page.locator(".branch-whatsapp")).toHaveCount(2);
});
