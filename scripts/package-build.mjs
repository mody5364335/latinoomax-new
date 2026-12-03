import fs from "node:fs";
import crypto from "node:crypto";
import { transform } from "esbuild";

// يبني صفحتين منفصلتين من ناتج البيلد: index.html (المنيو) و admin.html (المحرر).
// كل صفحة بتاخد Content-Security-Policy بالهاش بتاع السكريبت المضمّن،
// عشان أي سكريبت خارجي يتضاف للصفحة مايشتغلش.

async function inlineHtml(file, css) {
  let html = fs.readFileSync(file, "utf8");
  let script = html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
  let { code } = await transform(script, { minify: true, charset: "utf8", lineLimit: 500 });
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/, () => '<script type="module">\n' + code + "\n</script>")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/, () => "<style>\n" + css + "\n</style>");
}

function withCsp(html, { scriptSrc, connectSrc }) {
  // الهاش بيتحسب على نص السكريبت زي ما هو في الصفحة (بالنيو لاين اللي حواليه)،
  // لأن المتصفح بيحسب الـ textContent كامل.
  let m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  if (!m) throw Error("inline script not found");
  let hash = "sha256-" + crypto.createHash("sha256").update(m[1], "utf8").digest("base64");
  let policy = [
    "default-src 'self'",
    `script-src '${hash}' ${scriptSrc}`.trim(),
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
  return html.replace(
    '<meta charset="UTF-8"/>',
    `<meta charset="UTF-8"/><meta http-equiv="Content-Security-Policy" content="${policy}"/>`
  );
}

let css = fs.readFileSync("src/styles/style.css", "utf8");

let menu = withCsp(await inlineHtml("dist/menu/src/app.html", css), {
  scriptSrc: "",
  connectSrc: "",
});
fs.writeFileSync("index.html", menu);

let admin = withCsp(await inlineHtml("dist/admin/src/admin.html", css), {
  scriptSrc: "https://cdn.jsdelivr.net",
  connectSrc: "https://api.github.com",
});
fs.writeFileSync("admin.html", admin);

for (let [name, html] of [
  ["index.html", menu],
  ["admin.html", admin],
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
