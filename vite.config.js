import { defineConfig } from 'vite';
import { common } from './scripts/vite-common.mjs';

// `npm run dev` serves both pages (src/app.html and src/admin.html). A plain `vite build` builds the menu page only;
// the real production build is `npm run release` (scripts/build.mjs + scripts/package-build.mjs).
export default defineConfig({
  ...common,
  build: { ...common.build, rollupOptions: { input: 'src/app.html' } },
});
