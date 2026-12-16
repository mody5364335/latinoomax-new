import { test, expect } from "@playwright/test";

// الجاليري: حيطة صور، والضغط على صورة يفتحها ومعاها معلومات المكان، والـ Esc يقفلها.
test("the gallery wall opens a photo with the place info and closes again", async ({ page }) => {
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => /Content Security Policy/i.test(m.text()) && problems.push(m.text()));
  await page.goto("/gallery.html");
  const tiles = page.locator(".tile");
  await expect(tiles.first()).toBeVisible();
  expect(await tiles.count()).toBeGreaterThan(10);
  // الصور كلها من المنيو نفسه، مفيش أي صورة مولّدة
  const srcs = await tiles.evaluateAll((els) => els.map((e) => e.querySelector("img").getAttribute("src")));
  expect(srcs.every((s) => s.startsWith("photos/web/m/") && !s.includes("ai_"))).toBe(true);
  await tiles.nth(2).click({ force: true });
  const view = page.locator(".gv");
  await expect(view).toBeVisible();
  await expect(page.locator(".gv-info h2")).not.toBeEmpty();
  await expect(page.locator(".gv-place")).toContainText("لاتينو ماكس");
  await expect(page.locator(".gv-cta")).toHaveAttribute("href", "./menu.html");
  await page.keyboard.press("Escape");
  await expect(page.locator(".gv")).toHaveCount(0, { timeout: 3000 });
  expect(problems).toEqual([]);
});
