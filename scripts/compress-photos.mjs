import fs from "node:fs";
import path from "node:path";

// Re-encodes the live photos in place: same files, same names, same paths, fewer bytes.
// Width 576 keeps a 3x phone card (516 device px for a 172 px card) pixel-sharp and only trims
// the surplus above that; quality 72 with smart subsampling is the point where a phone screen
// shows no difference on these studio photos. Nothing new is created, so no device has to
// download a URL it does not already have.
// Usage: node scripts/compress-photos.mjs [--dry]

const WIDTH = 576;
const QUALITY = 72;
const DIRS = ["photos/web", "photos/web/m"];

const files = DIRS.flatMap((d) =>
  fs.readdirSync(d).filter((f) => f.endsWith(".webp")).map((f) => path.join(d, f))
).sort();

async function main() {
  const { default: sharp } = await import("sharp");
  let before = 0;
  let after = 0;
  let changed = 0;
  for (const file of files) {
    const src = fs.readFileSync(file);
    before += src.length;
    const meta = await sharp(src).metadata();
    const width = Math.min(WIDTH, meta.width);
    const out = await sharp(src)
      .resize({ width, kernel: "lanczos3" })
      .webp({ quality: QUALITY, effort: 6, smartSubsample: true })
      .toBuffer();
    after += out.length;
    if (out.length < src.length) {
      if (!process.argv.includes("--dry")) fs.writeFileSync(file, out);
      changed++;
    } else after -= out.length - src.length;
  }
  const mb = (n) => (n / 1e6).toFixed(2) + " MB";
  console.log(`${files.length} photos, ${changed} smaller, ${mb(before)} -> ${mb(after)} (-${Math.round(100 * (1 - after / before))}%)`);
}

await main();
