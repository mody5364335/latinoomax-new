// Publish merge for the admin panel. Run: node --test tests/merge.test.mjs
// القاعدة: النشر بيكتب الفرق اللي اللوحة عملته بس، مش المسودة كلها.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeMenu } from "../src/lib/merge.js";

const item = (id, extra = {}) => ({
  id,
  category: "بيتزا",
  name: "صنف " + id,
  description: "وصف المطبخ " + id,
  variant: "",
  price: 100,
  currency: "EGP",
  image: "photos/web/" + id + ".webp",
  priority: 0,
  available: true,
  offer: false,
  addonIds: [],
  section: "main",
  ...extra,
});

const menu = (items, settings = {}) => ({ version: 1, currency: "EGP", settings, items });

// المنيو المنشور بعد الشغل المنسق: صور المطعم وأوصاف المطبخ.
const published = menu([item("1"), item("2"), item("3")], { orderPhone: "201040580225", brand: "LATINOO MAX" });

test("M1: publishing a draft the admin never edited changes nothing", () => {
  const base = structuredClone(published);
  const draft = structuredClone(published);
  const { merged, summary } = mergeMenu(base, draft, published);
  assert.equal(summary.total, 0);
  assert.deepEqual(merged, published);
});

test("M2: the Dec 22 wipe cannot happen - an old menu draft does not replace the curated fields", () => {
  // المسودة القديمة: صور Foodics وأوصاف قديمة، والمنشور فيه صور المطعم وأوصاف المطبخ.
  const old = menu(
    [
      item("1", { image: "https://foodics.example/1.jpeg", description: "وصف قديم" }),
      item("2", { image: "https://foodics.example/2.jpeg", description: "وصف قديم" }),
      item("3", { image: "https://foodics.example/3.jpeg", description: "وصف قديم" }),
    ],
    { orderPhone: "201040580225", brand: "LATINOO MAX" }
  );
  // الأساس هو نفس المنيو القديم (المسودة بدأت منه)، والمنشور اتطور بعده.
  const { merged, summary } = mergeMenu(old, old, published);
  assert.equal(summary.total, 0, "no admin edit, so nothing may be published");
  assert.deepEqual(merged, published, "curated photos and descriptions survive");
});

test("M3: a price edit publishes the price and nothing else", () => {
  const base = structuredClone(published);
  const draft = structuredClone(published);
  draft.items[1].price = 145;
  const { merged, summary } = mergeMenu(base, draft, published);
  assert.deepEqual(summary.fields, { price: 1 });
  assert.equal(merged.items[1].price, 145);
  assert.deepEqual(merged.items[0], published.items[0]);
});

test("M4: edits made on top of a newer published file are kept, newer changes are not lost", () => {
  const base = structuredClone(published);
  const draft = structuredClone(published);
  draft.items[0].price = 120; // تعديل اللوحة
  const newer = structuredClone(published);
  newer.items[0].image = "photos/web/new-photo.webp"; // الموقع اتغير بعده
  newer.items[2].available = false;
  const { merged } = mergeMenu(base, draft, newer);
  assert.equal(merged.items[0].price, 120);
  assert.equal(merged.items[0].image, "photos/web/new-photo.webp");
  assert.equal(merged.items[2].available, false);
});

test("M5: hiding an item publishes the hidden flag only", () => {
  const base = structuredClone(published);
  const draft = structuredClone(published);
  draft.items[2].available = false;
  const { merged, summary } = mergeMenu(base, draft, published);
  assert.deepEqual(summary.fields, { available: 1 });
  assert.equal(merged.items[2].available, false);
  assert.equal(merged.items[2].image, published.items[2].image);
});

test("M6: a new item is added, a deleted item is removed, an item deleted upstream is not resurrected", () => {
  const base = structuredClone(published);
  const draft = structuredClone(published);
  draft.items.push(item("9"));
  draft.items = draft.items.filter((i) => i.id !== "3");
  const newer = structuredClone(published);
  newer.items = newer.items.filter((i) => i.id !== "2"); // حد تاني حذف 2 من الموقع
  const { merged, summary } = mergeMenu(base, draft, newer);
  assert.deepEqual(
    merged.items.map((i) => i.id),
    ["1", "9"]
  );
  assert.equal(summary.added, 1);
  assert.equal(summary.removed, 1);
  assert.equal(summary.skipped.length, 0);
});

test("M7: an item the admin does not know about (added on the site) is left alone", () => {
  const base = structuredClone(published);
  const draft = structuredClone(published);
  const newer = structuredClone(published);
  newer.items.push(item("77", { image: "photos/web/brand-new.webp" }));
  const { merged } = mergeMenu(base, draft, newer);
  assert.ok(merged.items.some((i) => i.id === "77"));
});

test("M8: a field the admin screen does not expose survives a publish", () => {
  const base = structuredClone(published);
  const draft = structuredClone(published);
  draft.items[0].price = 111;
  const newer = structuredClone(published);
  newer.items[0].ingredients = ["جبنة", "لحمة"]; // خانة جديدة على الموقع مش في اللوحة
  const { merged } = mergeMenu(base, draft, newer);
  assert.deepEqual(merged.items[0].ingredients, ["جبنة", "لحمة"]);
  assert.equal(merged.items[0].price, 111);
});

test("M9: only the settings the admin changed are written", () => {
  const base = structuredClone(published);
  const draft = structuredClone(published);
  draft.settings.brand = "لاتينو ماكس";
  const newer = structuredClone(published);
  newer.settings.branches = [{ name: "الفرع", phones: ["01068189818"] }];
  const { merged, summary } = mergeMenu(base, draft, newer);
  assert.equal(summary.settings, 1);
  assert.equal(merged.settings.brand, "لاتينو ماكس");
  assert.deepEqual(merged.settings.branches, [{ name: "الفرع", phones: ["01068189818"] }]);
  assert.equal(merged.settings.orderPhone, "201040580225");
});

test("M10: publishing without a base snapshot is refused", () => {
  assert.throws(() => mergeMenu(null, published, published), /نسخة أساس/);
  assert.throws(() => mergeMenu({}, published, published), /نسخة أساس/);
});
