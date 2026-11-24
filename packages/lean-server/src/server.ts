#!/usr/bin/env node
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { createLeanVerifierMiddleware } from './middleware.js';
import { getLeanStatus } from './runner.js';

export function startLeanServer(options: { port?: number; leanProjectDir?: string } = {}) {
  const port = options.port ?? Number(process.env.LEANUI_SERVER_PORT || 4180);
  const leanProjectDir = resolve(options.leanProjectDir ?? process.env.LEANUI_LEAN_DIR ?? 'lean');
  const middleware = createLeanVerifierMiddleware({ leanProjectDir });

  const server = createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    middleware(req, res, () => {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Not found' }));
    });
  });

  server.listen(port, '127.0.0.1', () => {
    const st = getLeanStatus(leanProjectDir);
    console.log(`[LeanUI Lean Server] Listening on http://127.0.0.1:${port}`);
    console.log(`[LeanUI Lean Server] Lean 4: ${st.available ? st.leanVersion : 'not installed'}`);
  });

  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startLeanServer();
}
