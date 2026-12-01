import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// بيني كل صفحة لوحدها عشان كل واحدة تطلع ملف واحد مستقل
// (منيو لوحده و محرر لوحده، من غير chunks مشتركة).
const common = {
  base: './',
  plugins: [viteSingleFile()],
  logLevel: 'warn',
  build: { minify: 'esbuild' },
};

await build({
  ...common,
  build: { ...common.build, outDir: 'dist/menu', rollupOptions: { input: 'src/app.html' } },
});
await build({
  ...common,
  build: { ...common.build, outDir: 'dist/admin', rollupOptions: { input: 'src/admin.html' } },
});
console.log('built dist/menu and dist/admin');
