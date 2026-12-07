#!/usr/bin/env node
/**
 * Standard LSP 3.17 STDIO JSON-RPC 2.0 Server (`leanui-lsp`).
 * Reusable across VS Code, Cursor, Neovim, Helix, Zed, Emacs, Sublime Text, and CI pipelines.
 */
import { LeanUILspServer, type JsonRpcMessage } from './server.js';

function writeFrame(msg: JsonRpcMessage): void {
  const payload = JSON.stringify(msg);
  const bytes = Buffer.byteLength(payload, 'utf8');
  process.stdout.write(`Content-Length: ${bytes}\r\n\r\n${payload}`);
}

const server = new LeanUILspServer({
  onNotification: (notif) => writeFrame(notif)
});

let buffer = Buffer.alloc(0);

process.stdin.on('data', (chunk: Buffer) => {
  buffer = Buffer.concat([buffer, chunk]);
  while (true) {
    const headerEnd = buffer.indexOf('\r\n\r\n');
    if (headerEnd === -1) break;
    const headerStr = buffer.subarray(0, headerEnd).toString('utf8');
    const lenMatch = headerStr.match(/Content-Length:\s*(\d+)/i);
    if (!lenMatch) {
      buffer = buffer.subarray(headerEnd + 4);
      continue;
    }
    const contentLength = Number(lenMatch[1]);
    const totalNeeded = headerEnd + 4 + contentLength;
    if (buffer.length < totalNeeded) break;
    const bodyStr = buffer.subarray(headerEnd + 4, totalNeeded).toString('utf8');
    buffer = buffer.subarray(totalNeeded);

    try {
      const msg = JSON.parse(bodyStr) as JsonRpcMessage;
      const resp = server.handleMessage(msg);
      if (resp) writeFrame(resp);
      if (msg.method === 'exit') {
        process.exit(server.isShutdown() ? 0 : 1);
      }
    } catch (err) {
      writeFrame({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: `Parse error: ${err instanceof Error ? err.message : String(err)}` }
      });
    }
  }
});

process.stdin.resume();
