import { test, expect } from "@playwright/test";
import fs from "node:fs";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const XLSX = createRequire(import.meta.url)("../vendor/xlsx.full.min.js");
const itemsBytes = fs.readFileSync("items.json");
const blobSha = (b) =>
  crypto
    .createHash("sha1")
    .update("blob " + b.length + "\0")
    .update(b)
    .digest("hex");
const SERVED_SHA = blobSha(itemsBytes);

// Opens the admin page, creates the local login, and records CSP violations and page errors.
async function openAdmin(page, problems) {
  page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (/Content Security Policy|violates/i.test(m.text())) problems.push("csp: " + m.text());
  });
  page.on("dialog", (d) => (d.type() === "prompt" ? d.accept("ghp_test_token") : d.accept()));
  await page.goto("/admin/");
  // التوكن بيتحفظ في التاب ده بس (لوحة النشر بتطلبه مرة واحدة)، فبنحطه قبل النشر
  await page.evaluate(() => sessionStorage.setItem("latino-gh-token-v1", "ghp_test_token"));
  await login(page);
}

async function login(page) {
  await page.fill("input[name=username]", "tester");
  await page.fill("input[name=password]", "correct horse battery");
  await page.locator("form button.primary").click();
  await expect(page.locator(".nav-item").first()).toBeVisible();
}

// Fake GitHub API: GET returns `remoteSha` and the file content, PUT records the request body.
async function mockGithub(page, remoteSha, puts, content = JSON.parse(itemsBytes)) {
  await page.route("https://api.github.com/**", async (route) => {
    const req = route.request();
    if (req.method() === "PUT") {
      puts.push(JSON.parse(req.postData()));
      return route.fulfill({ json: { content: { sha: "newsha000" } } });
    }
    return route.fulfill({
      json: { sha: remoteSha, encoding: "base64", content: Buffer.from(JSON.stringify(content)).toString("base64") },
    });
  });
}

// Imports an Excel file that changes the price of the first item, using the real upload input.
async function importExcel(page, tmp) {
  const items = JSON.parse(itemsBytes).items;
  const rows = items.map((i) => ({
    Section: i.section,
    Category: i.category,
    Item: i.name,
    Description: i.description,
    "Size/Variant": i.variant,
    Group: i.group || "",
    Size: i.size || "",
    Price: i.id === items[0].id ? 4321 : i.price,
    ID: i.id,
    Image: i.image,
    Priority: i.priority,
    Available: i.available,
    Offer: i.offer,
    "Addon IDs": (i.addonIds || []).join(","),
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Menu");
  fs.mkdirSync(tmp, { recursive: true });
  const file = tmp + "/import.xlsx";
  fs.writeFileSync(file, XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  // استيراد Excel في صفحة الإعدادات
  await page.locator(".nav-item").nth(3).click();
  await page.locator("input[type=file]").setInputFiles(file);
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("latino-draft-v1") || "null")?.items[0].price))
    .toBe(4321);
}

test("admin: Excel import works, draft remembers its base, publish sends the matching sha", async ({ page }, info) => {
  const problems = [],
    puts = [];
  await openAdmin(page, problems);
  await mockGithub(page, SERVED_SHA, puts);
  await importExcel(page, info.outputDir);
  // the base sha is the blob sha of the served items.json
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("latino-draft-base-v1") || "null")?.sha))
    .toBe(SERVED_SHA);
  await page.getByRole("button", { name: "نشر التعديلات" }).first().click();
  await expect(page.locator(".flash")).toContainText("اتنشر.");
  expect(puts).toHaveLength(1);
  expect(puts[0].sha).toBe(SERVED_SHA);
  expect(JSON.parse(Buffer.from(puts[0].content, "base64").toString()).items[0].price).toBe(4321);
  // after publishing, the base moves to the new file
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("latino-draft-base-v1")).sha)).toBe("newsha000");
  expect(problems).toEqual([]);
});

test("admin: publishing after the site moved on keeps the newer version and applies only the draft's edits", async ({ page }, info) => {
  const problems = [],
    puts = [];
  // الموقع اتطور بعد ما المسودة بدأت: صورة منسقة وخانة جديدة على الموقع مش موجودة في اللوحة
  const newer = JSON.parse(itemsBytes);
  newer.items[0].image = "photos/web/curated.webp";
  newer.items[0].ingredients = ["جبنة", "لحمة"];
  await openAdmin(page, problems);
  await mockGithub(page, "someone-else-published-0000000000000000", puts, newer);
  await importExcel(page, info.outputDir);
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem("latino-draft-base-v1"))).toBe(true);
  await page.getByRole("button", { name: "نشر التعديلات" }).first().click();
  await expect(page.locator(".flash")).toContainText("اتنشر.");
  await expect(page.locator(".flash")).toContainText("الموقع كان اتعدل بعد ما بدأت المسودة");
  expect(puts).toHaveLength(1);
  const sent = JSON.parse(Buffer.from(puts[0].content, "base64").toString());
  // التعديل اللي في اللوحة اتنشر
  expect(sent.items[0].price).toBe(4321);
  // وحاجة اللوحة ما شايفهاش فضلت زي ما هي على الموقع
  expect(sent.items[0].image).toBe("photos/web/curated.webp");
  expect(sent.items[0].ingredients).toEqual(["جبنة", "لحمة"]);
  expect(problems).toEqual([]);
});

test("admin: a price change publishes that price and keeps every curated field", async ({ page }) => {
  const problems = [],
    puts = [];
  await openAdmin(page, problems);
  await mockGithub(page, SERVED_SHA, puts);
  // تعديل عادي من اللوحة: سعر صنف واحد
  await page.locator(".nav-item").nth(1).click();
  await page.locator(".item-main").first().click();
  await page.locator(".sheet input[type=number]").first().fill("777");
  await page.getByRole("button", { name: "حفظ الصنف" }).click();
  await expect(page.locator(".sheet")).toHaveCount(0);
  await page.getByRole("button", { name: "نشر التعديلات" }).first().click();
  await expect(page.locator(".flash")).toContainText("اتنشر.");
  expect(puts).toHaveLength(1);
  const sent = JSON.parse(Buffer.from(puts[0].content, "base64").toString());
  const was = JSON.parse(itemsBytes);
  // السعر بس اللي اتغير
  const edited = sent.items.filter((i) => i.price === 777);
  expect(edited).toHaveLength(1);
  expect(was.items.find((i) => i.id === edited[0].id).price).not.toBe(777);
  // وكل حاجة تانية زي ما هي: صور المطعم، أوصاف المطبخ، الأصناف المخفية، تركيب الإضافات، الترتيب
  expect(sent.items.map((i) => i.id)).toEqual(was.items.map((i) => i.id));
  expect(sent.items.map((i) => i.image)).toEqual(was.items.map((i) => i.image));
  expect(sent.items.map((i) => i.description)).toEqual(was.items.map((i) => i.description));
  expect(sent.items.map((i) => i.available)).toEqual(was.items.map((i) => i.available));
  expect(sent.items.map((i) => (i.addonIds || []).join(","))).toEqual(was.items.map((i) => (i.addonIds || []).join(",")));
  expect(sent.items.map((i) => i.group || "")).toEqual(was.items.map((i) => i.group || ""));
  expect(sent.settings).toEqual(was.settings);
  expect(problems).toEqual([]);
});

test("admin: a draft with no base snapshot cannot publish (the Dec 22 wipe)", async ({ page }) => {
  const problems = [],
    puts = [];
  await openAdmin(page, problems);
  await mockGithub(page, SERVED_SHA, puts);
  // جهاز عليه مسودة قديمة من قبل ما اللوحة تسجل نسخة الأساس: صور Foodics وأوصاف قديمة
  const old = JSON.parse(itemsBytes);
  old.items = old.items.map((i) => ({ ...i, image: "https://foodics.example/" + i.id + ".jpeg" }));
  await page.evaluate((draft) => {
    localStorage.setItem("latino-draft-v1", JSON.stringify(draft));
    localStorage.setItem("latino-admin-dirty-v1", JSON.stringify({ items: true, zones: false }));
    localStorage.removeItem("latino-draft-snapshot-v1");
  }, old);
  await page.reload();
  await login(page);
  await page.getByRole("button", { name: "نشر التعديلات" }).first().click();
  await expect(page.locator(".flash.bad")).toContainText("قديمة");
  expect(puts).toHaveLength(0);
  expect(problems).toEqual([]);
});

test("menu page loads under its CSP with no errors", async ({ page }) => {
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => /Content Security Policy/i.test(m.text()) && problems.push(m.text()));
  await page.goto("/menu.html");
  await expect(page.locator(".card, article").first()).toBeVisible();
  expect(problems).toEqual([]);
});
