// Draws the 1200x630 share card (photos/share/og-latino.png) from the real brand logo
// and the site's own typeface (Cairo), then renders it with headless Chrome.
// Run: node scripts/make-og-image.mjs
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const OUT = "photos/share/og-latino.png";
const WORK = ".tmp-og";
const CHROME = process.env.CHROME || "/usr/bin/google-chrome";

fs.mkdirSync(WORK, { recursive: true });
fs.mkdirSync(path.dirname(OUT), { recursive: true });

// the logo lives in the app as a data URI; write it out as a real file for the card
const logoSource = fs.readFileSync("src/assets/brandLogo.js", "utf8");
const base64 = (logoSource.match(/base64,([A-Za-z0-9+/=]+)/) || [])[1];
if (!base64) throw new Error("brand logo data URI not found in src/assets/brandLogo.js");
fs.writeFileSync(path.join(WORK, "logo.webp"), Buffer.from(base64, "base64"));

const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"/>
<style>
  @font-face{font-family:Cairo;font-weight:400;src:url("fonts/cairo-1.woff2") format("woff2")}
  @font-face{font-family:Cairo;font-weight:700;src:url("fonts/cairo-2.woff2") format("woff2")}
  @font-face{font-family:Cairo;font-weight:900;src:url("fonts/cairo-3.woff2") format("woff2")}
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:1200px;height:630px;overflow:hidden}
  body{background:radial-gradient(ellipse 900px 380px at 50% -60px,#e8b04a2e,transparent 70%),#170f0a;
       font-family:Cairo,"Noto Sans Arabic",sans-serif;color:#f6ead6;
       display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;position:relative}
  .frame{position:absolute;inset:26px;border:1px solid #4a3320;border-radius:18px;
         box-shadow:inset 0 0 60px #e8b04a14}
  img.logo{width:430px;height:auto;display:block;margin-bottom:34px}
  h1{font-weight:900;font-size:74px;line-height:1.1;letter-spacing:-1px}
  .rule{width:110px;height:5px;background:#e8b04a;border-radius:3px;margin:22px 0 20px}
  .sub{font-weight:400;font-size:33px;color:#c2b196;line-height:1.5}
  .pill{margin-top:30px;background:#e8b04a;color:#170f0a;font-weight:700;font-size:31px;
        padding:12px 38px;border-radius:999px}
</style></head><body>
  <div class="frame"></div>
  <img class="logo" src="logo.webp" alt="لاتينو ماكس"/>
  <h1>منيو المطعم والأسعار</h1>
  <div class="rule"></div>
  <div class="sub">تيك أوي وتوصيل من ١١ الصبح لـ ٣ الفجر · الجمعة من ١:٣٠ الضهر</div>
  <div class="sub" style="font-size:29px;color:#8d7b66">فاقوس · شارع العدوي</div>
  <div class="pill">اطلب على واتساب</div>
</body></html>`;
fs.writeFileSync(path.join(WORK, "card.html"), html);

execFileSync(
  CHROME,
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--window-size=1200,630",
    "--virtual-time-budget=4000",
    `--screenshot=${path.resolve(OUT)}`,
    `file://${path.resolve(WORK, "card.html")}`,
  ],
  { stdio: "inherit" }
);

const buf = fs.readFileSync(OUT);
const width = buf.readUInt32BE(16);
const height = buf.readUInt32BE(20);
console.log(`${OUT}: ${width}x${height}, ${Math.round(buf.length / 1024)} KB`);
if (width !== 1200 || height !== 630) throw new Error(`wrong size ${width}x${height}`);
