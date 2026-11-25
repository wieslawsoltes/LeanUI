#!/usr/bin/env node
import { LeanUIMcpServer } from './server.js';
import type { JsonRpcRequest } from './protocol.js';

/**
 * Executable STDIO MCP Server (`leanui-mcp`).
 * Supports BOTH standard newline-delimited JSON-RPC (MCP 2024-11-05 / 2025-03-26)
 * AND Content-Length framed JSON-RPC for maximum compatibility across MCP clients.
 */
export function startStdioMcpServer(leanProjectDir?: string): void {
  const server = new LeanUIMcpServer({ leanProjectDir });
  let buffer = '';

  const sendMessage = (payload: unknown): void => {
    process.stdout.write(`${JSON.stringify(payload)}\n`);
  };

  const processLine = async (raw: string): Promise<void> => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed) as JsonRpcRequest;
      const resp = await server.handleRequest(msg);
      if (resp) sendMessage(resp);
    } catch (err) {
      sendMessage({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: `Parse error: ${err instanceof Error ? err.message : String(err)}` }
      });
    }
  };

  const drainBuffer = async (): Promise<void> => {
    while (buffer.length > 0) {
      // Handle optional Content-Length header framing
      if (buffer.startsWith('Content-Length:')) {
        const headerEnd = buffer.indexOf('\r\n\r\n');
        if (headerEnd === -1) return;
        const header = buffer.slice(0, headerEnd);
        const lenMatch = header.match(/Content-Length:\s*(\d+)/i);
        const contentLen = lenMatch ? Number(lenMatch[1]) : 0;
        const totalNeeded = headerEnd + 4 + contentLen;
        if (Buffer.byteLength(buffer, 'utf8') < totalNeeded) return;
        const body = buffer.slice(headerEnd + 4, headerEnd + 4 + contentLen);
        buffer = buffer.slice(headerEnd + 4 + contentLen);
        await processLine(body);
        continue;
      }

      const nlIdx = buffer.indexOf('\n');
      if (nlIdx === -1) return;
      const line = buffer.slice(0, nlIdx);
      buffer = buffer.slice(nlIdx + 1);
      await processLine(line);
    }
  };

  process.stdin.setEncoding('utf8');
  let queue = Promise.resolve();
  process.stdin.on('data', (chunk: string) => {
    buffer += chunk;
    queue = queue.then(() => drainBuffer());
  });
}

// Auto-start when invoked directly as a CLI entrypoint
const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('/stdio.js') || process.argv[1].endsWith('leanui-mcp'));

if (isDirectRun) {
  const dirArgIdx = process.argv.indexOf('--lean-project');
  const leanProjectDir = dirArgIdx !== -1 ? process.argv[dirArgIdx + 1] : undefined;
  startStdioMcpServer(leanProjectDir);
}
