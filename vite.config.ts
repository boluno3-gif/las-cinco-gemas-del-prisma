import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Todo se compila en un único index.html autocontenido: funciona desde
// file://, desde el protocolo local de Electron y sin ninguna petición de red.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: {
    outDir: 'dist',
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    target: 'es2022',
  },
  server: { port: 5173 },
});
