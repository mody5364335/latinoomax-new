// Share preview (link card) for the menu site. See docs/specs/share-preview.md.
// Run: node --test tests/share-preview.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const SITE = "https://mody5364335.github.io/latinoomax-new/";
const OG_IMAGE = SITE + "photos/share/og-latino.png";
const built = fs.readFileSync("index.html", "utf8");
const source = fs.readFileSync("src/app.html", "utf8");

const meta = (html, key) => {
  const m = html.match(new RegExp(`<meta\\s+(?:property|name)="${key}"\\s+content="([^"]*)"`, "i"));
  return m ? m[1] : null;
};
const title = (html) => (html.match(/<title>([^<]*)<\/title>/) || [])[1] || null;

test("R1: the built page describes itself in a meta description", () => {
  const d = meta(built, "description");
  assert.ok(d, "no <meta name=description> in index.html");
  assert.ok(d.length >= 60 && d.length <= 160, `description is ${d.length} chars, want 60-160`);
});

test("R1/R2: og:title and og:description are written for a person, not a crawler", () => {
  const t = meta(built, "og:title");
  const d = meta(built, "og:description");
  assert.ok(t && t.trim(), "og:title missing");
  assert.ok(d && d.trim(), "og:description missing");
  assert.notEqual(t, title(built), "og:title should not just repeat the page title");
  assert.ok(d.length <= 120, "og:description should stay short enough for WhatsApp");
});

test("R2: og:url, og:locale, og:site_name, og:type", () => {
  assert.equal(meta(built, "og:url"), SITE);
  assert.equal(meta(built, "og:locale"), "ar_EG");
  assert.equal(meta(built, "og:type"), "website");
  assert.ok(meta(built, "og:site_name"), "og:site_name missing");
});

test("R3: og:image is absolute, exists in the repo, 1200x630, under 500 KB", () => {
  const url = meta(built, "og:image");
  assert.ok(url, "og:image missing");
  assert.equal(url, OG_IMAGE);
  assert.equal(meta(built, "og:image:width"), "1200");
  assert.equal(meta(built, "og:image:height"), "630");
  assert.ok(meta(built, "og:image:alt"), "og:image:alt missing");

  const path = url.slice(SITE.length);
  assert.ok(fs.existsSync(path), `og:image points at ${path}, which is not in the repo`);
  const buf = fs.readFileSync(path);
  assert.equal(buf.slice(1, 4).toString("latin1"), "PNG", "og:image should be a PNG");
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  assert.deepEqual([width, height], [1200, 630], `image is ${width}x${height}`);
  assert.ok(buf.length < 500 * 1024, `image is ${Math.round(buf.length / 1024)} KB, want under 500 KB`);
});

test("R1: the twitter card reuses the same image", () => {
  assert.equal(meta(built, "twitter:card"), "summary_large_image");
  assert.equal(meta(built, "twitter:image"), OG_IMAGE);
});

test("R4: src/app.html carries the tags, so a rebuild keeps them", () => {
  for (const key of ["description", "og:title", "og:description", "og:url", "og:image", "twitter:card"]) {
    const inSource = meta(source, key);
    assert.ok(inSource, `${key} is missing from src/app.html`);
    assert.equal(inSource, meta(built, key), `src/app.html and index.html disagree on ${key}`);
  }
});

test("R5: the page a visitor sees is untouched", () => {
  assert.equal(title(built), "لاتينو ماكس | المنيو");
  assert.equal(title(source), "لاتينو ماكس | المنيو");
  assert.ok(built.includes("Content-Security-Policy"), "CSP meta disappeared");
});
