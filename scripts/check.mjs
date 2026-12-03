import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { webpSize } from "./webp-size.mjs";
import { buildMobilePhotos } from "./mobile-photos.mjs";

// One-shot repo check: node scripts/check.mjs
// 1. items.json is valid (ids unique, names/categories/prices present)
// 2. every item image exists and has a phone copy of the right size
// 3. src/lib/mobilePhotos.js is up to date
// 4. a fresh build produces exactly the committed index.html and admin.html
let problems = [];
const fail = (m) => problems.push(m);

const data = JSON.parse(fs.readFileSync("items.json", "utf8"));
const ids = new Set();
for (const i of data.items) {
  const id = String(i.id || "");
  if (!id || ids.has(id)) fail("bad or duplicate id: " + JSON.stringify(i.id));
  ids.add(id);
  if (!String(i.name || "").trim()) fail("item " + id + ": empty name");
  if (!String(i.category || "").trim()) fail("item " + id + ": empty category");
  if (!Number.isFinite(+i.price) || +i.price < 0) fail("item " + id + ": bad price");
  if (i.image && !fs.existsSync(i.image)) fail("item " + id + ": missing image " + i.image);
}

try {
  const generated = buildMobilePhotos();
  for (const m of generated.matchAll(/"([^"]+)": \[(\d+), (\d+)\]/g)) {
    const real = webpSize(m[1].replace("photos/web/", "photos/web/m/"));
    if (real[0] !== +m[2] || real[1] !== +m[3]) fail("phone copy size mismatch: " + m[1]);
  }
  if (fs.readFileSync("src/lib/mobilePhotos.js", "utf8") !== generated) {
    fail("src/lib/mobilePhotos.js is out of date (run: node scripts/mobile-photos.mjs)");
  }
} catch (e) {
  fail(e.message);
}

const before = ["index.html", "admin.html"].map((f) => fs.readFileSync(f));
try {
  execFileSync("npm", ["run", "release"], { stdio: "ignore" });
  ["index.html", "admin.html"].forEach((f, n) => {
    if (!fs.readFileSync(f).equals(before[n])) fail(f + " differs from a fresh build (rebuild and commit it)");
  });
} catch {
  fail("npm run release failed");
}
["index.html", "admin.html"].forEach((f, n) => fs.writeFileSync(f, before[n]));

if (problems.length) {
  console.error("CHECK FAILED:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log("check ok:", data.items.length, "items, build matches committed files");
