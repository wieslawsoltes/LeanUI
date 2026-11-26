import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { MCP_PROTOCOL_VERSION, rpcError, type JsonRpcRequest } from './protocol.js';
import { LEANUI_MCP_PROMPTS, LEANUI_MCP_RESOURCES, LEANUI_MCP_TOOLS, LeanUIMcpServer } from './server.js';

export interface LeanMcpHttpOptions {
  leanProjectDir?: string;
  mcpPath?: string;
  /** Optional shared LeanUIMcpServer instance (so /mcp, /acp and /agent share live state!). */
  serverInstance?: LeanUIMcpServer;
}

function readJsonBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Mcp-Session-Id');
  res.end(JSON.stringify(body));
}

/**
 * Create an HTTP middleware implementing Streamable HTTP MCP (`POST /mcp`, `GET /mcp/info`).
 */
export function createMcpHttpMiddleware(options: LeanMcpHttpOptions = {}) {
  const mcpPath = options.mcpPath ?? '/mcp';
  const server = options.serverInstance ?? new LeanUIMcpServer({ leanProjectDir: options.leanProjectDir });

  const middleware = async function mcpMiddleware(
    req: IncomingMessage,
    res: ServerResponse,
    next?: () => void
  ): Promise<void> {
    const url = (req.url || '').split('?')[0];
    if (url !== mcpPath && url !== `${mcpPath}/info`) {
      if (next) next();
      return;
    }

    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {});
      return;
    }

    if (req.method === 'GET') {
      sendJson(res, 200, {
        name: '@leanui/mcp-server',
        version: '0.1.0',
        protocolVersion: MCP_PROTOCOL_VERSION,
        endpoint: mcpPath,
        transport: 'streamable-http',
        toolCount: LEANUI_MCP_TOOLS.length,
        resourceCount: LEANUI_MCP_RESOURCES.length,
        promptCount: LEANUI_MCP_PROMPTS.length,
        activeGraphTitle: server.getGraph().title,
        activeNodeCount: server.getGraph().nodes.length,
        activeSolutionName: server.getSolution().name,
        activeSolutionModules: server.getSolution().projects.reduce((s, p) => s + p.modules.length, 0)
      });
      return;
    }

    if (req.method === 'POST' && url === mcpPath) {
      try {
        const raw = await readJsonBody(req);
        const parsed = JSON.parse(raw) as JsonRpcRequest | JsonRpcRequest[];
        if (Array.isArray(parsed)) {
          const responses = (await Promise.all(parsed.map((r) => server.handleRequest(r)))).filter(Boolean);
          sendJson(res, 200, responses);
          return;
        }
        const resp = await server.handleRequest(parsed);
        if (!resp) {
          res.statusCode = 202;
          res.end();
          return;
        }
        sendJson(res, 200, resp);
      } catch (err) {
        sendJson(res, 400, rpcError(null, -32700, `Invalid JSON-RPC payload: ${err instanceof Error ? err.message : String(err)}`));
      }
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  };

  (middleware as unknown as { mcpServer: LeanUIMcpServer }).mcpServer = server;
  return middleware as typeof middleware & { mcpServer: LeanUIMcpServer };
}

/** Vite plugin mounting the live Streamable HTTP MCP server at `/mcp` inside LeanUI Studio. */
export function leanMcpVitePlugin(options: LeanMcpHttpOptions = {}) {
  const middleware = createMcpHttpMiddleware(options);
  return {
    name: 'leanui-mcp-server',
    configureServer(server: { middlewares: { use: (fn: typeof middleware) => void } }) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server: { middlewares: { use: (fn: typeof middleware) => void } }) {
      server.middlewares.use(middleware);
    }
  };
}

/** Standalone HTTP MCP Server runner (`npm run mcp:http`). */
export function startHttpMcpServer(port = 4178, leanProjectDir?: string) {
  const middleware = createMcpHttpMiddleware({ leanProjectDir });
  const srv = createServer((req, res) => {
    void middleware(req, res, () => {
      sendJson(res, 404, { error: 'Not found — POST JSON-RPC to /mcp or GET /mcp/info' });
    });
  });
  srv.listen(port, () => {
    process.stderr.write(`[LeanUI MCP] Streamable HTTP server listening at http://localhost:${port}/mcp\n`);
  });
  return srv;
}

const isDirectRun = process.argv[1]?.endsWith('/http.js');
if (isDirectRun) {
  const portArg = process.argv.indexOf('--port');
  const port = portArg !== -1 ? Number(process.argv[portArg + 1]) || 4178 : 4178;
  const dirArg = process.argv.indexOf('--lean-project');
  const leanProjectDir = dirArg !== -1 ? process.argv[dirArg + 1] : undefined;
  startHttpMcpServer(port, leanProjectDir);
}
