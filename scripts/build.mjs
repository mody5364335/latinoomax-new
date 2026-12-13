import { build } from "vite";
import fs from "node:fs";
import { common } from "./vite-common.mjs";
import { buildMobilePhotos } from "./mobile-photos.mjs";
import { checkSmallPhotos } from "./small-photos.mjs";

// Fail early (and refresh the generated map) if any item photo has no phone copy.
fs.writeFileSync("src/lib/mobilePhotos.js", buildMobilePhotos());
// Fail early if any phone photo has no 344/516 px copy for the srcset.
checkSmallPhotos();

// Each page is built on its own so each comes out as one standalone file
// (menu alone, admin alone, no shared chunks).
await build({
  ...common,
  build: { ...common.build, outDir: "dist/menu", rollupOptions: { input: "src/app.html" } },
});
await build({
  ...common,
  build: { ...common.build, outDir: "dist/admin", rollupOptions: { input: "src/admin.html" } },
});
console.log("built dist/menu and dist/admin");
