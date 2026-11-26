import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import test from 'node:test';
import { LeanUIMcpServer, MCP_PROTOCOL_VERSION } from '../dist/index.js';

const LEAN_PROJECT_DIR = resolve(import.meta.dirname, '../../../lean');

test('MCP protocol handshake: initialize, ping, tools/list, resources/list, prompts/list', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });

  const init = await mcp.handleRequest({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.protocolVersion, MCP_PROTOCOL_VERSION);
  assert.equal(init.result.serverInfo.name, '@leanui/mcp-server');

  const ping = await mcp.handleRequest({ jsonrpc: '2.0', id: 2, method: 'ping' });
  assert.deepEqual(ping.result, {});

  const toolsRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
  assert.ok(toolsRes.result.tools.length >= 17, 'Should expose >= 17 MCP tools');
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'prove_lean'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'add_proof_rule'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'trace_wiring'));

  const resList = await mcp.handleRequest({ jsonrpc: '2.0', id: 4, method: 'resources/list' });
  assert.ok(resList.result.resources.some((r) => r.uri === 'leanui://node-kinds'));

  const nodeKindsRead = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'resources/read',
    params: { uri: 'leanui://node-kinds' }
  });
  const kinds = JSON.parse(nodeKindsRead.result.contents[0].text);
  assert.equal(kinds.length, 42, 'All 42 LeanUI node kinds must be exposed via MCP resource');

  const provRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 55,
    method: 'tools/call',
    params: { name: 'list_data_providers', arguments: {} }
  });
  assert.equal(provRes.result.structuredContent.providerCount, 9);

  const queryRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 56,
    method: 'tools/call',
    params: { name: 'query_data_source', arguments: { preset: 'access_crm' } }
  });
  assert.equal(queryRes.result.structuredContent.sources.length, 2);
  assert.equal(queryRes.result.structuredContent.queries.length, 1);
  assert.ok(queryRes.result.structuredContent.queries[0].rowCount >= 4);
  assert.equal(queryRes.result.structuredContent.sources[1].fkViolations.length, 0);

  const promptsRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 6, method: 'prompts/list' });
  assert.ok(promptsRes.result.prompts.some((p) => p.name === 'design_verified_ui'));
});

test('MCP end-to-end graph construction, wiring, grouped layout, WCAG check, static verify & REAL Lean 4 proof', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });

  // Build a verified counter app purely via MCP tools
  await mcp.handleRequest({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'create_spec_graph', arguments: { title: 'McpVerifiedWidget' } } });

  const stRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 11,
    method: 'tools/call',
    params: { name: 'add_node', arguments: { kind: 'state', name: 'level', props: { leanType: 'Nat', initValue: '10' } } }
  });
  const stateId = stRes.result.structuredContent.node.id;

  const actRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 12,
    method: 'tools/call',
    params: { name: 'add_node', arguments: { kind: 'action', name: 'StepUp', props: { expr: 'level = Math.min(50, level + 5)' } } }
  });
  const actId = actRes.result.structuredContent.node.id;

  await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 13,
    method: 'tools/call',
    params: { name: 'add_node', arguments: { kind: 'invariant', name: 'levelBounded', props: { expr: 'level <= 50' } } }
  });

  const styRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 14,
    method: 'tools/call',
    params: { name: 'add_node', arguments: { kind: 'style', name: 'DarkCard', props: { tokenName: 'darkCard', bgHex: '#0f172a', fgHex: '#f8fafc', minContrastX10: 45 } } }
  });
  const styId = styRes.result.structuredContent.node.id;

  const cardRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 15,
    method: 'tools/call',
    params: { name: 'add_node', arguments: { kind: 'card', name: 'RootCard', props: { title: 'MCP Verified Card' } } }
  });
  const cardId = cardRes.result.structuredContent.node.id;

  const navRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 16,
    method: 'tools/call',
    params: { name: 'add_node', arguments: { kind: 'navbar', name: 'TopNav', props: { brand: 'LeanUI MCP', links: ['Home', 'Proofs'] } } }
  });
  const navId = navRes.result.structuredContent.node.id;

  const sliderRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 17,
    method: 'tools/call',
    params: { name: 'add_node', arguments: { kind: 'slider', name: 'LevelSlider', props: { label: 'Power', min: 0, max: 50, step: 5, unit: '%' } } }
  });
  const sliderId = sliderRes.result.structuredContent.node.id;

  const btnRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 18,
    method: 'tools/call',
    params: { name: 'add_node', arguments: { kind: 'button', name: 'StepBtn', props: { label: '+5%' } } }
  });
  const btnId = btnRes.result.structuredContent.node.id;

  // Wire ports
  await mcp.handleRequest({ jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'connect_ports', arguments: { fromNode: styId, fromPort: 'style', toNode: cardId, toPort: 'style' } } });
  await mcp.handleRequest({ jsonrpc: '2.0', id: 21, method: 'tools/call', params: { name: 'connect_ports', arguments: { fromNode: cardId, fromPort: 'children', toNode: navId, toPort: 'parent' } } });
  await mcp.handleRequest({ jsonrpc: '2.0', id: 22, method: 'tools/call', params: { name: 'connect_ports', arguments: { fromNode: cardId, fromPort: 'children', toNode: sliderId, toPort: 'parent' } } });
  await mcp.handleRequest({ jsonrpc: '2.0', id: 23, method: 'tools/call', params: { name: 'connect_ports', arguments: { fromNode: cardId, fromPort: 'children', toNode: btnId, toPort: 'parent' } } });
  await mcp.handleRequest({ jsonrpc: '2.0', id: 24, method: 'tools/call', params: { name: 'connect_ports', arguments: { fromNode: stateId, fromPort: 'val', toNode: sliderId, toPort: 'value' } } });
  await mcp.handleRequest({ jsonrpc: '2.0', id: 25, method: 'tools/call', params: { name: 'connect_ports', arguments: { fromNode: btnId, fromPort: 'onClick', toNode: actId, toPort: 'trigger' } } });

  // Add user-defined Hoare transition rule
  const ruleRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 26,
    method: 'tools/call',
    params: {
      name: 'add_proof_rule',
      arguments: {
        name: 'stepUpSafe',
        ruleKind: 'transition',
        targetActionName: 'StepUp',
        preconditionExpr: 'level <= 50',
        expr: 'level <= 50'
      }
    }
  });
  assert.equal(ruleRes.result.structuredContent.staticVerification.ok, true);

  // Run grouped auto-layout & trace wiring
  const layRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 27, method: 'tools/call', params: { name: 'apply_layout', arguments: { mode: 'grouped' } } });
  assert.equal(layRes.result.structuredContent.layoutMode, 'grouped');

  const traceRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 28, method: 'tools/call', params: { name: 'trace_wiring', arguments: { nodeIds: [stateId] } } });
  assert.ok(traceRes.result.structuredContent.downstreamNodeIds.includes(sliderId));

  // Verify WCAG contrast tool
  const wcagRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 29, method: 'tools/call', params: { name: 'check_wcag_contrast', arguments: { fgHex: '#f8fafc', bgHex: '#0f172a' } } });
  assert.equal(wcagRes.result.structuredContent.passesAA, true);

  // Prove with REAL Lean 4 compiler!
  const proofRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 30, method: 'tools/call', params: { name: 'prove_lean', arguments: { standalone: false } } });
  assert.equal(
    proofRes.result.structuredContent.ok,
    true,
    `MCP prove_lean must succeed: ${JSON.stringify(proofRes.result.structuredContent)}`
  );
  assert.ok(proofRes.result.structuredContent.theoremsProved.includes('view_well_formed'));
  assert.ok(proofRes.result.structuredContent.theoremsProved.includes('styles_wcag_aa'));
  assert.ok(proofRes.result.structuredContent.theoremsProved.includes('rule_stepUpSafe'));
});

test('STDIO MCP transport responds cleanly to JSON-RPC initialize & tools/list', async () => {
  const stdioBin = resolve(import.meta.dirname, '../dist/stdio.js');
  const child = spawn(process.execPath, [stdioBin, '--lean-project', LEAN_PROJECT_DIR], {
    stdio: ['pipe', 'pipe', 'pipe']
  });

  const responses = [];
  const done = new Promise((resolveDone, rejectDone) => {
    let buf = '';
    child.stdout.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';
      for (const line of lines) {
        if (line.trim()) responses.push(JSON.parse(line));
      }
      if (responses.length >= 2) {
        child.kill();
        resolveDone();
      }
    });
    child.on('error', rejectDone);
    setTimeout(() => {
      child.kill();
      rejectDone(new Error('STDIO MCP test timed out'));
    }, 8000);
  });

  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })}\n`);
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list_presets', arguments: {} } })}\n`);
  await done;

  assert.equal(responses[0].result.serverInfo.name, '@leanui/mcp-server');
  assert.equal(responses[1].result.structuredContent.presets.length, 13);
});
