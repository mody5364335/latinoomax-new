import { viteSingleFile } from "vite-plugin-singlefile";

// Shared by vite.config.js (dev server) and scripts/build.mjs (production), so they cannot drift.
export const common = {
  base: "./",
  plugins: [viteSingleFile()],
  logLevel: "warn",
  build: { minify: "esbuild" },
};
