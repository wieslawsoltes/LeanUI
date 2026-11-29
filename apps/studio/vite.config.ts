import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { defineConfig } from 'vite';
import { leanVerifierVitePlugin } from '@leanui/lean-server';
import { LeanUIMcpServer, leanMcpVitePlugin } from '@leanui/mcp-server';
import { leanAgentAcpVitePlugin } from '@leanui/agent-harness';

const repoRoot = resolve(import.meta.dirname, '../..');
const leanProjectDir = resolve(repoRoot, 'lean');
const publicDir = resolve(import.meta.dirname, 'public');
const devDocsDir = resolve(import.meta.dirname, '.vite/docs-site');
const sharedMcpServer = new LeanUIMcpServer({ leanProjectDir });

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

function leanDocsDevPlugin() {
  let built = false;
  const ensureBuilt = () => {
    if (built && existsSync(join(devDocsDir, 'index.html'))) return;
    try {
      execFileSync(process.execPath, [join(repoRoot, 'scripts/build-docs.mjs'), devDocsDir], {
        stdio: 'ignore'
      });
      built = true;
    } catch {
      // ignore if script unavailable
    }
  };

  const middleware = (
    req: { url?: string },
    res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (body?: string | Buffer) => void },
    next: () => void
  ) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/docs') {
      res.statusCode = 302;
      res.setHeader('Location', '/docs/');
      res.end();
      return;
    }
    if (!pathname.startsWith('/docs/')) {
      next();
      return;
    }
    ensureBuilt();
    const rel = pathname === '/docs/' ? 'index.html' : pathname.slice('/docs/'.length);
    const safeRel = rel.replace(/\.\./g, '');
    const target = join(devDocsDir, safeRel);
    if (!existsSync(target)) {
      next();
      return;
    }
    const ext = target.split('.').pop()?.toLowerCase();
    const ct =
      ext === 'html'
        ? 'text/html; charset=utf-8'
        : ext === 'css'
          ? 'text/css; charset=utf-8'
          : ext === 'svg'
            ? 'image/svg+xml; charset=utf-8'
            : ext === 'json'
              ? 'application/json; charset=utf-8'
              : 'application/octet-stream';
    res.statusCode = 200;
    res.setHeader('Content-Type', ct);
    res.end(readFileSync(target));
  };

  return {
    name: 'leanui-docs-dev',
    configureServer(server: { middlewares: { use: (fn: typeof middleware) => void } }) {
      ensureBuilt();
      server.middlewares.use(middleware);
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [
    leanDocsDevPlugin(),
    leanWasmMissingFileGuard(),
    leanVerifierVitePlugin({ leanProjectDir }),
    leanMcpVitePlugin({ leanProjectDir, serverInstance: sharedMcpServer }),
    leanAgentAcpVitePlugin({
      leanProjectDir,
      mcpServer: sharedMcpServer,
      mcpEndpointUrl: 'http://localhost:5173/mcp'
    })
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
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/packages/core/')) return 'leanui-core';
          if (id.includes('/packages/verifier/')) return 'leanui-verifier';
          if (id.includes('/packages/codegen/')) return 'leanui-codegen';
          if (id.includes('/packages/lean-wasm/')) return 'leanui-wasm';
          if (
            id.includes('/apps/studio/src/ui/proof-visualizer') ||
            id.includes('/apps/studio/src/ui/proofs-panel') ||
            id.includes('/apps/studio/src/ui/logic-editor') ||
            id.includes('/apps/studio/src/ui/workflow-view') ||
            id.includes('/apps/studio/src/ui/app-flow-stage') ||
            id.includes('/apps/studio/src/ui/solution-explorer') ||
            id.includes('/apps/studio/src/ui/solution-dialogs') ||
            id.includes('/apps/studio/src/ui/solution-store') ||
            id.includes('/apps/studio/src/ui/mcp-panel') ||
            id.includes('/apps/studio/src/ui/genui-renderer') ||
            id.includes('/apps/studio/src/ui/folder-sync') ||
            id.includes('/apps/studio/src/ui/graph-diff') ||
            id.includes('/apps/studio/src/ui/templates-dialog') ||
            id.includes('/apps/studio/src/ui/code-panels') ||
            id.includes('/apps/studio/src/ui/console')
          ) {
            return 'studio-tools';
          }
          if (id.includes('/apps/studio/src/ui/')) return 'studio-workspace';
          return undefined;
        }
      }
    }
  }
});
