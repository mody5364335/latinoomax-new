import {defineConfig} from 'vite';
import {viteSingleFile} from 'vite-plugin-singlefile';
export default defineConfig({
  base:'./',
  plugins:[viteSingleFile()],
  build:{
    rollupOptions:{input:{menu:'src/app.html',admin:'src/admin.html'}},
    minify:'esbuild'
  }
});
