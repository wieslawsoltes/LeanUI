import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { leanVerifierVitePlugin } from '@leanui/lean-server';

const leanProjectDir = resolve(import.meta.dirname, '../../lean');

export default defineConfig({
  plugins: [leanVerifierVitePlugin({ leanProjectDir })],
  server: {
    port: 5173,
    strictPort: false
  },
  build: {
    outDir: 'dist',
    sourcemap: true
  }
});
