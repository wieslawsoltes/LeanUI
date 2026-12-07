import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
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
const distDocsDir = resolve(import.meta.dirname, 'dist/docs');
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
  const docsBuildScript = join(repoRoot, 'scripts/build-docs.mjs');
  const watchTargets = [
    join(repoRoot, 'docs'),
    join(repoRoot, 'scripts/build-docs.mjs'),
    join(repoRoot, 'scripts/doc-studio-snapshots.mjs'),
    join(repoRoot, 'scripts/doc-tutorial-diagrams.mjs'),
    join(repoRoot, 'scripts/doc-architecture-diagrams.mjs'),
    join(repoRoot, 'packages/codegen-diagrams/dist'),
    join(repoRoot, 'packages/codegen/dist'),
    join(repoRoot, 'packages/core/dist')
  ];

  const getMaxMtime = (targetPath: string): number => {
    if (!existsSync(targetPath)) return 0;
    try {
      const st = statSync(targetPath);
      if (!st.isDirectory()) return st.mtimeMs;
      let latest = st.mtimeMs;
      for (const entry of readdirSync(targetPath, { withFileTypes: true })) {
        const child = join(targetPath, entry.name);
        const childMtime = entry.isDirectory() ? getMaxMtime(child) : statSync(child).mtimeMs;
        if (childMtime > latest) latest = childMtime;
      }
      return latest;
    } catch {
      return 0;
    }
  };

  const getSourcesMtime = (): number => {
    let latest = 0;
    for (const p of watchTargets) {
      const m = getMaxMtime(p);
      if (m > latest) latest = m;
    }
    return latest;
  };

  let lastCheckAt = 0;
  let lastBuiltMtime = 0;

  const ensureDevDocsFresh = (force = false) => {
    const now = Date.now();
    const indexPath = join(devDocsDir, 'index.html');
    if (!force && now - lastCheckAt < 1500 && lastBuiltMtime > 0 && existsSync(indexPath)) return;
    lastCheckAt = now;

    const indexMtime = existsSync(indexPath) ? statSync(indexPath).mtimeMs : 0;
    const srcMtime = getSourcesMtime();
    if (!force && indexMtime > 0 && indexMtime >= srcMtime && lastBuiltMtime >= srcMtime) {
      return;
    }
    if (!force && indexMtime > 0 && indexMtime >= srcMtime) {
      lastBuiltMtime = indexMtime;
      return;
    }

    try {
      execFileSync(process.execPath, [docsBuildScript, devDocsDir], {
        cwd: repoRoot,
        stdio: 'inherit'
      });
      lastBuiltMtime = Date.now();
    } catch (err) {
      console.warn('[leanui-docs] Failed to regenerate dev docs:', err instanceof Error ? err.message : String(err));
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
    ensureDevDocsFresh();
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

  const previewRedirect = (
    req: { url?: string },
    res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (body?: string) => void },
    next: () => void
  ) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/docs') {
      res.statusCode = 302;
      res.setHeader('Location', '/docs/');
      res.end();
      return;
    }
    next();
  };

  return {
    name: 'leanui-docs-auto',
    configureServer(server: { middlewares: { use: (fn: typeof middleware) => void } }) {
      ensureDevDocsFresh();
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server: { middlewares: { use: (fn: typeof previewRedirect) => void } }) {
      server.middlewares.use(previewRedirect);
    },
    closeBundle() {
      if (process.env.LEANUI_SKIP_DOCS_BUILD === '1') return;
      if (!existsSync(docsBuildScript)) return;
      execFileSync(process.execPath, [docsBuildScript, distDocsDir], {
        cwd: repoRoot,
        stdio: 'inherit'
      });
    }
  };
}

function leanGitBridgeVitePlugin() {
  const runGit = (args: string[]): string =>
    execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', timeout: 4000 }).trim();

  const sendJson = (
    res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (b?: string) => void },
    code: number,
    data: unknown
  ) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
  };

  const middleware = (
    req: { url?: string; method?: string; on?: (ev: string, cb: (c: Buffer) => void) => void },
    res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (b?: string) => void },
    next: () => void
  ) => {
    const pathname = (req.url || '').split('?')[0];
    if (!pathname.startsWith('/api/git/')) {
      next();
      return;
    }

    const readBody = (): Promise<Record<string, unknown>> =>
      new Promise((resolveBody) => {
        if (!req.on || req.method === 'GET') {
          resolveBody({});
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          try {
            const txt = Buffer.concat(chunks).toString('utf8');
            resolveBody(txt ? (JSON.parse(txt) as Record<string, unknown>) : {});
          } catch {
            resolveBody({});
          }
        });
      });

    void readBody().then((body) => {
      try {
        if (pathname === '/api/git/status') {
          const branch = runGit(['rev-parse', '--abbrev-ref', 'HEAD']);
          const headSha = runGit(['rev-parse', '--short', 'HEAD']);
          const repoName = repoRoot.split('/').pop() || 'LeanUI';
          const porcelain = runGit(['status', '--porcelain=v1']);
          const files = porcelain
            ? porcelain.split('\n').filter(Boolean).map((line) => ({
                status: line.slice(0, 2).trim() || 'M',
                path: line.slice(3).trim()
              }))
            : [];
          const branches = runGit(['branch', '--format=%(refname:short)']).split('\n').filter(Boolean);
          const logRaw = runGit(['log', '-n', '15', '--pretty=format:%h|%an|%at|%s']);
          const commits = logRaw
            ? logRaw.split('\n').filter(Boolean).map((l) => {
                const [shortId, author, ts, ...msgParts] = l.split('|');
                return { shortId, author, timestamp: Number(ts) * 1000, message: msgParts.join('|') };
              })
            : [];
          sendJson(res, 200, {
            available: true,
            repoName,
            branch,
            headSha,
            dirtyCount: files.length,
            files,
            branches,
            commits
          });
          return;
        }

        if (pathname === '/api/git/diff') {
          const targetPath = typeof body.path === 'string' && body.path.trim() ? body.path.trim() : null;
          const args = targetPath ? ['diff', '--', targetPath] : ['diff'];
          const diffText = runGit(args);
          sendJson(res, 200, { ok: true, diff: diffText });
          return;
        }

        if (pathname === '/api/git/commit' && req.method === 'POST') {
          const msg = String(body.message || '').trim();
          if (!msg) {
            sendJson(res, 400, { ok: false, error: 'Commit message is required.' });
            return;
          }
          if (body.stageAll) {
            runGit(['add', '-A']);
          }
          const out = runGit(['commit', '-m', msg]);
          const headSha = runGit(['rev-parse', '--short', 'HEAD']);
          sendJson(res, 200, { ok: true, headSha, output: out });
          return;
        }

        sendJson(res, 404, { ok: false, error: 'Unknown Git bridge endpoint' });
      } catch (err) {
        sendJson(res, 200, {
          available: false,
          ok: false,
          error: err instanceof Error ? err.message : String(err)
        });
      }
    });
  };

  return {
    name: 'leanui-git-bridge',
    configureServer(server: { middlewares: { use: (fn: typeof middleware) => void } }) {
      server.middlewares.use(middleware);
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [
    leanDocsDevPlugin(),
    leanWasmMissingFileGuard(),
    leanGitBridgeVitePlugin(),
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
          if (id.includes('/packages/codegen')) return 'leanui-codegen';
          if (id.includes('/packages/lean-wasm/')) return 'leanui-wasm';
          if (
            id.includes('/apps/studio/src/ui/proof-visualizer') ||
            id.includes('/apps/studio/src/ui/proofs-panel') ||
            id.includes('/apps/studio/src/ui/math-render-helpers') ||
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
