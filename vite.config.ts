import { defineConfig } from 'vite';

// base './' keeps every asset path relative, so the build runs from any folder
// (GitHub Pages, an artifact host, or simply opening dist/ through a static server).
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
