import { test, expect } from "@playwright/test";

// الجاليري: صور عايمة على الظلمة. الضغط على صورة يفتحها ومعاها معلومات المكان، والـ Esc يقفلها.
test("the floating wall opens a photo with the place info and closes again", async ({ page }) => {
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => /Content Security Policy/i.test(m.text()) && problems.push(m.text()));
  await page.goto("/gallery.html");
  const shots = page.locator(".shot");
  await expect(shots.first()).toBeVisible();
  expect(await shots.count()).toBeGreaterThan(10);
  // الصور كلها من المنيو نفسه، مفيش أي صورة مولّدة
  const srcs = await shots.evaluateAll((els) => els.map((e) => e.querySelector("img").getAttribute("src")));
  expect(srcs.every((s) => s.startsWith("photos/web/") && !s.includes("ai_"))).toBe(true);
  // استنى لحد ما كل صورة تحمّل، لأن naturalWidth بيساوي صفر قبل كده
  await page.waitForFunction(
    () => [...document.querySelectorAll(".shot img")].every((i) => i.complete && i.naturalWidth > 0),
    null,
    { timeout: 20000 }
  );
  // كل صورة محتفظة بشكلها: نسبة الصورة زي نسبتها الأصلية، وفيه طولية وعرضية
  const shapes = await shots.evaluateAll((els) =>
    els.map((e) => {
      const img = e.querySelector("img");
      const r = e.getBoundingClientRect();
      return { box: r.width / r.height, photo: img.naturalWidth / img.naturalHeight };
    })
  );
  expect(shapes.every((s) => Math.abs(s.box - s.photo) / s.photo < 0.05)).toBe(true);
  expect(shapes.some((s) => s.photo < 1)).toBe(true);
  expect(shapes.some((s) => s.photo > 1)).toBe(true);
  await shots.nth(2).click({ force: true });
  const view = page.locator(".gv");
  await expect(view).toBeVisible();
  await expect(page.locator(".gv-info h2")).not.toBeEmpty();
  await expect(page.locator(".gv-place")).toContainText("شارع العدوي");
  await expect(page.locator(".gv-cta")).toHaveAttribute("href", "./menu.html");
  await page.keyboard.press("Escape");
  await expect(page.locator(".gv")).toHaveCount(0, { timeout: 3000 });
  expect(problems).toEqual([]);
});
