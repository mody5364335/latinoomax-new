import { build } from "vite";
import fs from "node:fs";
import { common } from "./vite-common.mjs";
import { buildMobilePhotos } from "./mobile-photos.mjs";
import { buildGalleryPhotos } from "./gallery-photos.mjs";

// Fail early (and refresh the generated map) if any item photo has no phone copy.
fs.writeFileSync("src/lib/mobilePhotos.js", buildMobilePhotos());
// نفس الحكاية للجاليري: قايمة الصور بتتولد من items.json قبل البيلد.
fs.writeFileSync("src/lib/galleryPhotos.js", buildGalleryPhotos());

// Each page is built on its own so each comes out as one standalone file
// (menu alone, admin alone, no shared chunks).
await build({
  ...common,
  build: { ...common.build, outDir: "dist/menu", rollupOptions: { input: "src/app.html" } },
});
await build({
  ...common,
  build: { ...common.build, outDir: "dist/landing", rollupOptions: { input: "src/landing.html" } },
});
await build({
  ...common,
  build: { ...common.build, outDir: "dist/gallery", rollupOptions: { input: "src/gallery.html" } },
});
await build({
  ...common,
  build: { ...common.build, outDir: "dist/admin", rollupOptions: { input: "src/admin.html" } },
});
console.log("built dist/menu, dist/landing, dist/gallery and dist/admin");
