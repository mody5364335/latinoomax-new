import fs from "node:fs";
import crypto from "node:crypto";
import { transform } from "esbuild";

// يبني أربع صفحات منفصلة من ناتج البيلد:
// index.html (صفحة البداية)، menu.html (المنيو)، gallery.html (الجاليري)، admin/index.html (لوحة التحكم).
// كل صفحة بتاخد Content-Security-Policy بالهاش بتاع السكريبت المضمّن،
// عشان أي سكريبت خارجي يتضاف للصفحة مايشتغلش.

async function inlineHtml(file, css) {
  let html = fs.readFileSync(file, "utf8");
  if (/<script[^>]*\ssrc=/i.test(html))
    throw Error(file + ": unexpected external <script src>; the page must be one inline script");
  let styles = html.match(/<style[^>]*>[\s\S]*?<\/style>/g) || [];
  if (styles.length !== 1) throw Error(file + ": expected exactly one <style>, found " + styles.length);
  let scripts = html.match(/<script[^>]*>[\s\S]*?<\/script>/g) || [];
  if (!scripts.length) throw Error(file + ": no inline <script> found");
  // every inline script is minified and rewritten as a plain module script
  for (let tag of scripts) {
    let { code } = await transform(tag.replace(/^<script[^>]*>|<\/script>$/g, ""), {
      minify: true,
      charset: "utf8",
      lineLimit: 500,
    });
    html = html.replace(tag, () => '<script type="module">\n' + code + "\n</script>");
  }
  return html.replace(styles[0], () => "<style>\n" + css + "\n</style>");
}

function withCsp(html, { scriptSrc, connectSrc }) {
  // الهاش بيتحسب على نص السكريبت زي ما هو في الصفحة (بالنيو لاين اللي حواليه)،
  // لأن المتصفح بيحسب الـ textContent كامل. كل سكريبت مضمّن ليه هاش.
  let hashes = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map(
    (m) => "'sha256-" + crypto.createHash("sha256").update(m[1], "utf8").digest("base64") + "'"
  );
  if (!hashes.length) throw Error("inline script not found");
  let policy = [
    "default-src 'self'",
    `script-src ${hashes.join(" ")} ${scriptSrc}`.trim(),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "media-src 'self'",
    `connect-src 'self' ${connectSrc}`.trim(),
    "base-uri 'none'",
    "form-action 'self'",
    "object-src 'none'",
    "frame-src 'none'",
  ].join("; ");
  let out = html.replace(
    '<meta charset="UTF-8"/>',
    `<meta charset="UTF-8"/><meta http-equiv="Content-Security-Policy" content="${policy}"/>`
  );
  // If the meta tag in the page ever changes, fail the build instead of shipping a page with no CSP.
  if (out === html || !out.includes("Content-Security-Policy")) {
    throw Error('CSP was not added: <meta charset="UTF-8"/> not found in the page');
  }
  return out;
}

let css = fs.readFileSync("src/styles/style.css", "utf8");
// لوحة التحكم ليها ستايل زيادة بيتحمّل مع صفحتها بس، عشان المنيو يفضل خفيف.
let adminCss = css + "\n" + fs.readFileSync("src/styles/admin.css", "utf8");
// صفحة البداية والجاليري بياخدوا نفس الـ CSS الأساسي (الخط، الألوان، زر الموسيقى) + ستايلهم.
let landingCss = css + "\n" + fs.readFileSync("src/styles/landing.css", "utf8");

let landing = withCsp(await inlineHtml("dist/landing/src/landing.html", landingCss), {
  scriptSrc: "",
  connectSrc: "",
});
fs.writeFileSync("index.html", landing);

let menu = withCsp(await inlineHtml("dist/menu/src/app.html", css), {
  scriptSrc: "",
  // عدادات الزيارات والطلبات اللي لوحة التحكم بتقراها
  connectSrc: "https://abacus.jasoncameron.dev",
});
fs.writeFileSync("menu.html", menu);

let gallery = withCsp(await inlineHtml("dist/gallery/src/gallery.html", landingCss), {
  scriptSrc: "",
  connectSrc: "",
});
fs.writeFileSync("gallery.html", gallery);

// لوحة التحكم على رابط لوحدها: /admin/ (مش مربوطة بأي زرار في الموقع).
let admin = withCsp(await inlineHtml("dist/admin/src/admin.html", adminCss), {
  scriptSrc: "'self'",
  connectSrc: "https://api.github.com https://abacus.jasoncameron.dev",
});
fs.mkdirSync("admin", { recursive: true });
fs.writeFileSync("admin/index.html", admin);

for (let [name, html] of [
  ["index.html", landing],
  ["menu.html", menu],
  ["gallery.html", gallery],
  ["admin/index.html", admin],
]) {
  let external = (html.match(/<script[^>]*src=/g) || []).length;
  console.log(
    name,
    html.length,
    "chars, external scripts:",
    external,
    ", max line",
    Math.max(...html.split("\n").map((s) => s.length))
  );
}
