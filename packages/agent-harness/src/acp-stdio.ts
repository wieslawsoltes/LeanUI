#!/usr/bin/env node
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { LeanUIMcpServer } from '@leanui/mcp-server';
import { LeanUIAcpAgent } from './acp-server.js';
import type { AcpJsonRpcRequest, AgentProviderId } from './types.js';

/**
 * Strict ACP v1 STDIO transport runner (`npm run acp:stdio`).
 * Only valid single-line UTF-8 JSON-RPC 2.0 messages are written to stdout;
 * all diagnostics go strictly to stderr.
 */
export function runStdioAcpServer(opts: { leanProjectDir?: string; defaultProvider?: AgentProviderId } = {}): void {
  const mcpServer = new LeanUIMcpServer({ leanProjectDir: opts.leanProjectDir });
  const agent = new LeanUIAcpAgent({
    mcpServer,
    defaultProvider: opts.defaultProvider ?? 'leanui_builtin',
    onNotification: (note) => {
      process.stdout.write(`${JSON.stringify(note)}\n`);
    }
  });

  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    void (async () => {
      try {
        const req = JSON.parse(trimmed) as AcpJsonRpcRequest;
        const resp = await agent.handleRequest(req);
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

  process.stderr.write('[LeanUI ACP] Ready on stdio (ACP v1 + 41 LeanUI MCP tools)\n');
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
