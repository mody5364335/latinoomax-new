import { defineConfig } from 'vite';
import { common } from './scripts/vite-common.mjs';

export default defineConfig({
  ...common,
  build: { ...common.build, rollupOptions: { input: { menu: 'src/app.html', admin: 'src/admin.html' } } },
});
