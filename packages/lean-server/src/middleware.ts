import type { IncomingMessage, ServerResponse } from 'node:http';
import { getLeanStatus, verifyLeanCode } from './runner.js';

export interface LeanMiddlewareOptions {
  leanProjectDir: string;
  timeoutMs?: number;
}

type NextFunction = () => void;

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const maxBytes = 1024 * 1024; // 1 MiB safety cap

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        rejectBody(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolveBody(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (err) {
        rejectBody(err);
      }
    });

    req.on('error', rejectBody);
  });
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  const payload = JSON.stringify(data);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(payload);
}

export function createLeanVerifierMiddleware(options: LeanMiddlewareOptions) {
  return (req: IncomingMessage, res: ServerResponse, next: NextFunction): void => {
    const urlPath = (req.url || '').split('?')[0];

    if (req.method === 'GET' && urlPath === '/api/lean-status') {
      const status = getLeanStatus(options.leanProjectDir);
      sendJson(res, 200, status);
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/verify-lean') {
      void (async () => {
        try {
          const body = await readJsonBody(req);
          const code = typeof body.code === 'string' ? body.code : '';
          if (!code.trim()) {
            sendJson(res, 400, { error: 'Missing Lean 4 source `code`' });
            return;
          }
          const result = await verifyLeanCode(code, {
            leanProjectDir: options.leanProjectDir,
            timeoutMs: options.timeoutMs
          });
          sendJson(res, 200, result);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          sendJson(res, 500, { error: msg });
        }
      })();
      return;
    }

    next();
  };
}

export function leanVerifierVitePlugin(options: LeanMiddlewareOptions) {
  const middleware = createLeanVerifierMiddleware(options);
  return {
    name: 'leanui-lean-verifier',
    configureServer(server: { middlewares: { use: (fn: typeof middleware) => void } }) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server: { middlewares: { use: (fn: typeof middleware) => void } }) {
      server.middlewares.use(middleware);
    }
  };
}
