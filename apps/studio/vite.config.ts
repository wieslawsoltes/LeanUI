import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig } from 'vite';
import { leanVerifierVitePlugin } from '@leanui/lean-server';
import { leanMcpVitePlugin } from '@leanui/mcp-server';

const leanProjectDir = resolve(import.meta.dirname, '../../lean');
const publicDir = resolve(import.meta.dirname, 'public');

const coiHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Resource-Policy': 'cross-origin'
};

function leanWasmMissingFileGuard() {
  const guard = (
    req: { url?: string },
    res: { statusCode: number; end: (body?: string) => void },
    next: () => void
  ) => {
    const pathname = (req.url || '').split('?')[0];
    if (
      pathname.startsWith('/lean-wasm/') ||
      pathname.startsWith('/lean-lib/') ||
      pathname.startsWith('/lean-mathlib/')
    ) {
      const target = join(publicDir, pathname.replace(/^\/+/, ''));
      if (!existsSync(target)) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
    }
    next();
  };

  return {
    name: 'leanui-wasm-404-guard',
    configureServer(server: { middlewares: { use: (fn: typeof guard) => void } }) {
      server.middlewares.use(guard);
    },
    configurePreviewServer(server: { middlewares: { use: (fn: typeof guard) => void } }) {
      server.middlewares.use(guard);
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [
    leanWasmMissingFileGuard(),
    leanVerifierVitePlugin({ leanProjectDir }),
    leanMcpVitePlugin({ leanProjectDir })
  ],
  server: {
    port: 5173,
    strictPort: false,
    headers: coiHeaders
  },
  preview: {
    port: 4173,
    headers: coiHeaders
  },
  build: {
    outDir: 'dist',
    sourcemap: true
  }
});
