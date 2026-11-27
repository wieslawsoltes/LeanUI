#!/usr/bin/env node
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { LEANUI_MCP_TOOLS, LeanUIMcpServer } from '@leanui/mcp-server';
import { LeanUIAcpAgent } from './acp-server.js';
import type {
  AcpJsonRpcRequest,
  AcpJsonRpcResponse,
  AcpPermissionOutcome,
  AcpPermissionRequestParams,
  AgentProviderId
} from './types.js';

/**
 * Strict ACP v1 / v2 Latest STDIO transport runner (`npm run acp:stdio`).
 * Supports full bidirectional JSON-RPC 2.0 (client->agent requests AND agent->client `session/request_permission`).
 * Only valid single-line UTF-8 JSON-RPC 2.0 messages are written to stdout;
 * all diagnostics go strictly to stderr.
 */
export function runStdioAcpServer(opts: { leanProjectDir?: string; defaultProvider?: AgentProviderId } = {}): void {
  const mcpServer = new LeanUIMcpServer({ leanProjectDir: opts.leanProjectDir });
  let nextServerReqId = 1;
  const pendingClientResponses = new Map<string, (resp: AcpJsonRpcResponse) => void>();

  const sendClientRequest = (method: string, params: Record<string, unknown>, timeoutMs = 60000): Promise<unknown> => {
    const id = `srv_${nextServerReqId++}`;
    return new Promise((resolveReq, rejectReq) => {
      const timer = setTimeout(() => {
        if (pendingClientResponses.has(id)) {
          pendingClientResponses.delete(id);
          rejectReq(new Error(`Client did not respond to '${method}' within ${timeoutMs}ms`));
        }
      }, timeoutMs);
      pendingClientResponses.set(id, (resp) => {
        clearTimeout(timer);
        if (resp.error) rejectReq(new Error(`Client error ${resp.error.code}: ${resp.error.message}`));
        else resolveReq(resp.result);
      });
      process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  };

  const agent = new LeanUIAcpAgent({
    mcpServer,
    defaultProvider: opts.defaultProvider ?? 'leanui_builtin',
    onNotification: (note) => {
      process.stdout.write(`${JSON.stringify(note)}\n`);
    },
    onPermissionRequest: async (params: AcpPermissionRequestParams): Promise<AcpPermissionOutcome> => {
      try {
        const res = (await sendClientRequest(
          'session/request_permission',
          params as unknown as Record<string, unknown>
        )) as AcpPermissionOutcome | undefined;
        if (res && res.outcome) return res;
      } catch {
        // Fallback to cancelled on timeout or disconnect
      }
      return { outcome: { outcome: 'cancelled' } };
    }
  });

  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    void (async () => {
      try {
        const msg = JSON.parse(trimmed) as AcpJsonRpcRequest & AcpJsonRpcResponse;
        // Response to an agent->client request (e.g. session/request_permission)
        if (!msg.method && msg.id !== undefined && msg.id !== null) {
          const resolver = pendingClientResponses.get(String(msg.id));
          if (resolver) {
            pendingClientResponses.delete(String(msg.id));
            resolver(msg);
          }
          return;
        }
        const resp = await agent.handleRequest(msg);
        if (resp) {
          process.stdout.write(`${JSON.stringify(resp)}\n`);
        }
      } catch (err) {
        const errResp = {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: `Parse error: ${err instanceof Error ? err.message : String(err)}` }
        };
        process.stdout.write(`${JSON.stringify(errResp)}\n`);
      }
    })();
  });

  process.stderr.write(`[LeanUI ACP] Ready on stdio (ACP v1/v2 + ${LEANUI_MCP_TOOLS.length} LeanUI MCP tools)\n`);
}

const isDirectRun = process.argv[1]?.endsWith('/acp-stdio.js');
if (isDirectRun) {
  const dirIdx = process.argv.indexOf('--lean-project');
  const leanProjectDir = dirIdx !== -1 && process.argv[dirIdx + 1] ? resolve(process.argv[dirIdx + 1]) : undefined;
  const provIdx = process.argv.indexOf('--provider');
  const defaultProvider =
    provIdx !== -1 && process.argv[provIdx + 1] ? (process.argv[provIdx + 1] as AgentProviderId) : 'leanui_builtin';
  runStdioAcpServer({ leanProjectDir, defaultProvider });
}
