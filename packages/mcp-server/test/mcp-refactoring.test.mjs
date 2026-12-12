import assert from 'node:assert/strict';
import test from 'node:test';
import { LeanUIMcpServer } from '../dist/server.js';

test('MCP Unified AST Refactoring tools work end-to-end (108 total tools, Rule 11 parity)', async () => {
  const mcp = new LeanUIMcpServer({ initialPreset: 'counter' });
  const listRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.ok(listRes.result.tools.length >= 108, 'Expected >= 108 total MCP tools including 4 AST refactoring tools');

  for (const toolName of [
    'leanui_refactor_discover',
    'leanui_refactor_preview',
    'leanui_refactor_apply',
    'leanui_refactor_lean4_ast'
  ]) {
    assert.ok(listRes.result.tools.some((t) => t.name === toolName), `Missing MCP tool: ${toolName}`);
  }

  // 1. Discover refactorings across all domains
  const discRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'leanui_refactor_discover', arguments: { domain: 'all', selectedNodeIds: ['count'] } }
  });
  const disc = discRes.result.structuredContent;
  assert.ok(disc.totalCount >= 20);
  assert.ok(disc.applicableCount >= 10);

  // 2. Preview AST Safe Rename ('count' -> 'totalCount') with Graph + .lui + Lean 4 diffs
  const prevRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'leanui_refactor_preview',
      arguments: {
        kind: 'ast_rename_symbol',
        targetNodeIds: ['count'],
        params: { newName: 'totalCount' }
      }
    }
  });
  const prev = prevRes.result.structuredContent;
  assert.equal(prev.canApply, true);
  assert.equal(prev.safe, true);
  assert.ok(prev.luiDiff.additions > 0);
  assert.ok(prev.leanDiff.additions > 0);

  // 3. Apply AST Safe Rename & verify transaction metadata
  const appRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'leanui_refactor_apply',
      arguments: {
        kind: 'ast_rename_symbol',
        targetNodeIds: ['count'],
        params: { newName: 'totalCount' }
      }
    }
  });
  assert.equal(appRes.result.structuredContent.ok, true);
  assert.ok(appRes.result.structuredContent.summary.includes('totalCount'));

  // 4. Parse & rename standalone Lean 4 AST source
  const leanRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: {
      name: 'leanui_refactor_lean4_ast',
      arguments: {
        leanSource: 'theorem safe_bound (n : Nat) : n <= n := by\n  omega',
        renameFrom: 'n',
        renameTo: 'k'
      }
    }
  });
  const leanData = leanRes.result.structuredContent;
  assert.equal(leanData.ast.declarations.length, 1);
  assert.equal(leanData.renamed.changed, true);
  assert.ok(leanData.renamed.source.includes('(k : Nat) : k <= k'));
});
