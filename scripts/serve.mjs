import http from "node:http";
import fs from "node:fs";
import path from "node:path";

// Tiny static server for the browser tests (serves the repo root, like GitHub Pages).
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
};
http
  .createServer((req, res) => {
    const file = path.join(process.cwd(), decodeURIComponent(new URL(req.url, "http://x").pathname));
    const target = file.endsWith("/") ? file + "index.html" : file;
    if (!target.startsWith(process.cwd()) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": types[path.extname(target)] || "application/octet-stream" });
    fs.createReadStream(target).pipe(res);
  })
  .listen(4173, "127.0.0.1");
