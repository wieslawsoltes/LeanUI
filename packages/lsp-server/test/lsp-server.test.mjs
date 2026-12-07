import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRESETS, printSpecGraphToLui } from '../../core/dist/index.js';
import { LeanUILspServer } from '../dist/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STDIO_ENTRY = path.resolve(__dirname, '../dist/stdio.js');

function frameRpc(obj) {
  const json = JSON.stringify(obj);
  return `Content-Length: ${Buffer.byteLength(json, 'utf8')}\r\n\r\n${json}`;
}

test('LeanUILspServer supports all LSP 3.17 features & full verification pipeline', () => {
  const notifications = [];
  const server = new LeanUILspServer({ onNotification: (n) => notifications.push(n) });
  const uri = 'file:///workspace/counter.lui';
  const source = printSpecGraphToLui(PRESETS.counter);

  const init = server.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.serverInfo.name, 'leanui-lsp');
  assert.equal(init.result.capabilities.hoverProvider, true);
  assert.equal(init.result.capabilities.inlayHintProvider, true);
  assert.ok(init.result.capabilities.semanticTokensProvider.legend.tokenTypes.includes('decorator'));

  server.handleMessage({ jsonrpc: '2.0', method: 'textDocument/didOpen', params: { textDocument: { uri, text: source, version: 1 } } });
  assert.ok(notifications.some((n) => n.method === 'textDocument/publishDiagnostics'));
  const openDiag = notifications[notifications.length - 1];
  assert.equal(openDiag.params.diagnostics.filter((d) => d.severity === 1).length, 0);

  const syms = server.handleMessage({ jsonrpc: '2.0', id: 2, method: 'textDocument/documentSymbol', params: { textDocument: { uri } } });
  assert.equal(syms.result.length, 1);
  assert.ok(syms.result[0].children.length >= PRESETS.counter.nodes.length);

  const sem = server.handleMessage({ jsonrpc: '2.0', id: 3, method: 'textDocument/semanticTokens/full', params: { textDocument: { uri } } });
  assert.ok(sem.result.data.length > 50);

  const hints = server.handleMessage({ jsonrpc: '2.0', id: 4, method: 'textDocument/inlayHint', params: { textDocument: { uri } } });
  assert.ok(hints.result.length >= PRESETS.counter.nodes.length);

  const lenses = server.handleMessage({ jsonrpc: '2.0', id: 5, method: 'textDocument/codeLens', params: { textDocument: { uri } } });
  assert.ok(lenses.result.length >= 3);

  const folds = server.handleMessage({ jsonrpc: '2.0', id: 6, method: 'textDocument/foldingRange', params: { textDocument: { uri } } });
  assert.ok(folds.result.length >= 1);

  // Locate first wire line to test hover, definition, references & rename
  const lines = source.split('\n');
  const wireLineIdx = lines.findIndex((l) => l.trim().startsWith('wire '));
  assert.ok(wireLineIdx >= 0);
  const wireStartCol = lines[wireLineIdx].indexOf('wire ') + 5;

  const hover = server.handleMessage({ jsonrpc: '2.0', id: 7, method: 'textDocument/hover', params: { textDocument: { uri }, position: { line: wireLineIdx, character: wireStartCol } } });
  assert.ok(hover.result?.contents?.value?.includes('Wire'));

  const def = server.handleMessage({ jsonrpc: '2.0', id: 8, method: 'textDocument/definition', params: { textDocument: { uri }, position: { line: wireLineIdx, character: wireStartCol } } });
  assert.equal(def.result?.uri, uri);

  const refs = server.handleMessage({ jsonrpc: '2.0', id: 9, method: 'textDocument/references', params: { textDocument: { uri }, position: { line: wireLineIdx, character: wireStartCol } } });
  assert.ok(refs.result.length >= 2);

  const ren = server.handleMessage({ jsonrpc: '2.0', id: 10, method: 'textDocument/rename', params: { textDocument: { uri }, position: { line: wireLineIdx, character: wireStartCol }, newName: 'renamed_slot' } });
  assert.ok(ren.result.changes[uri].length >= 2);

  // Test completion for `view `
  const compSource = `${source}\n  view `;
  server.handleMessage({ jsonrpc: '2.0', method: 'textDocument/didChange', params: { textDocument: { uri, version: 2 }, contentChanges: [{ text: compSource }] } });
  const comp = server.handleMessage({ jsonrpc: '2.0', id: 11, method: 'textDocument/completion', params: { textDocument: { uri }, position: { line: compSource.split('\n').length - 1, character: 7 } } });
  assert.ok(comp.result.items.length >= 30);

  // Restore clean source and run full end-to-end formal verification pipeline
  server.handleMessage({ jsonrpc: '2.0', method: 'textDocument/didChange', params: { textDocument: { uri, version: 3 }, contentChanges: [{ text: source }] } });
  const pipe = server.handleMessage({ jsonrpc: '2.0', id: 12, method: 'leanui/verifyFullPipeline', params: { uri } });
  assert.equal(pipe.result.ok, true);
  assert.equal(pipe.result.graphIrValid, true);
  assert.equal(pipe.result.compilerProofCertified, true);
  assert.equal(pipe.result.translationValidationRefined, true);
  assert.equal(pipe.result.irOwnershipSafe, true);
  assert.ok(pipe.result.artifacts.llvmIr.includes('declare void @llvm.assume(i1)'));
  assert.ok(pipe.result.artifacts.compilerProofLean.includes('theorem lui_compiler_pipeline_certified'));
});

test('STDIO Content-Length framed leanui-lsp server responds cleanly over real child-process pipes', async () => {
  const child = spawn(process.execPath, [STDIO_ENTRY], { stdio: ['pipe', 'pipe', 'pipe'] });
  const received = [];
  let buf = Buffer.alloc(0);

  const waitForId = (targetId) =>
    new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error(`Timeout waiting for LSP response id=${targetId}`)), 5000);
      const check = () => {
        const hit = received.find((m) => m.id === targetId);
        if (hit) {
          clearTimeout(timeout);
          resolve(hit);
        }
      };
      child.stdout.on('data', (chunk) => {
        buf = Buffer.concat([buf, chunk]);
        while (true) {
          const end = buf.indexOf('\r\n\r\n');
          if (end === -1) break;
          const len = Number(buf.subarray(0, end).toString('utf8').match(/Content-Length:\s*(\d+)/i)?.[1] ?? 0);
          if (buf.length < end + 4 + len) break;
          const body = buf.subarray(end + 4, end + 4 + len).toString('utf8');
          buf = buf.subarray(end + 4 + len);
          received.push(JSON.parse(body));
          check();
        }
      });
      check();
    });

  child.stdin.write(frameRpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }));
  const initResp = await waitForId(1);
  assert.equal(initResp.result.serverInfo.name, 'leanui-lsp');

  child.stdin.write(frameRpc({ jsonrpc: '2.0', id: 2, method: 'shutdown' }));
  await waitForId(2);
  child.stdin.write(frameRpc({ jsonrpc: '2.0', method: 'exit' }));
  await new Promise((r) => child.on('exit', r));
});
