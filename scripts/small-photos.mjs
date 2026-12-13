import fs from "node:fs";
import path from "node:path";
import { webpSize } from "./webp-size.mjs";

// Generates the smaller phone copies used by srcset: photos/web/m344/ and photos/web/m516/.
// They are made from the phone copy in photos/web/m/ (same framing, same crop), only narrower,
// so a card on a 2x phone downloads 344 px wide and on a 3x phone 516 px wide instead of 640.
// The build fails if one is missing, so a new photo can never silently skip the small copies.
// Usage: node scripts/small-photos.mjs          (write the files)
//        node scripts/small-photos.mjs --check  (fail if a copy is missing)

const WIDTHS = [344, 516];
const dir = (w) => `photos/web/m${w}/`;

const sources = () =>
  fs
    .readdirSync("photos/web/m")
    .filter((f) => f.endsWith(".webp"))
    .sort();

// The build calls this: every phone copy must have its small copies, or a card would
// silently fall back to the 640 px file on some screens.
export function checkSmallPhotos() {
  const missing = [];
  for (const f of sources())
    for (const w of WIDTHS) {
      const p = path.join(dir(w), f);
      if (!fs.existsSync(p)) missing.push(p);
      else webpSize(p);
    }
  if (missing.length) {
    throw Error("Phone photos with no small copy (run: node scripts/small-photos.mjs):\n  " + missing.join("\n  "));
  }
  return sources().length;
}

async function generate() {
  const { default: sharp } = await import("sharp"); // only needed to make the files, not to build
  const files = sources();
  for (const w of WIDTHS) fs.mkdirSync(dir(w), { recursive: true });
  let made = 0;
  for (const f of files) {
    const src = path.join("photos/web/m", f);
    for (const w of WIDTHS) {
      const out = path.join(dir(w), f);
      const meta = await sharp(src).metadata();
      const width = Math.min(w, meta.width);
      const buf = await sharp(src)
        .resize({ width, kernel: "lanczos3" })
        .webp({ quality: 78, effort: 6 })
        .toBuffer();
      const old = fs.existsSync(out) ? fs.readFileSync(out) : null;
      if (!old || !old.equals(buf)) {
        fs.writeFileSync(out, buf);
        made++;
      }
    }
  }
  console.log(`small photos: ${files.length} sources x ${WIDTHS.length} widths, ${made} files written`);
}

if (process.argv[1] && process.argv[1].endsWith("small-photos.mjs")) {
  if (process.argv.includes("--check")) console.log(checkSmallPhotos() + " phone photos have both small copies");
  else await generate();
}
