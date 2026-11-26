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
  assert.equal(toolsRes.result.tools.length, 28, 'Should expose all 28 MCP tools');
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'scaffold_solution'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'analyze_solution_architecture'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'prove_lean'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'add_proof_rule'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'trace_wiring'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'inspect_control_template'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'set_template_root_container'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'run_runtime_trace'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'step_state_machine'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'diff_workspace_graph'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'manage_solution_workflow'));

  const resList = await mcp.handleRequest({ jsonrpc: '2.0', id: 4, method: 'resources/list' });
  assert.ok(resList.result.resources.some((r) => r.uri === 'leanui://node-kinds'));

  const nodeKindsRead = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'resources/read',
    params: { uri: 'leanui://node-kinds' }
  });
  const kinds = JSON.parse(nodeKindsRead.result.contents[0].text);
  assert.equal(kinds.length, 67, 'All 67 LeanUI node kinds must be exposed via MCP resource');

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

test('Phase 4 MCP tools: ControlTemplates, Runtime Trace, FSM stepping, Graph Diff & Solution Workflow/Prototype', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR, initialPreset: 'verified_templates' });

  // 1. Inspect ControlTemplates on verified_templates preset
  const inspectRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 101,
    method: 'tools/call',
    params: { name: 'inspect_control_template', arguments: {} }
  });
  assert.ok(inspectRes.result.structuredContent.templateCount >= 2);
  const firstTpl = inspectRes.result.structuredContent.templates[0];
  assert.ok(firstTpl.id);

  // 2. Reconfigure rootContainer + custom events via set_template_root_container
  const rootRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 102,
    method: 'tools/call',
    params: {
      name: 'set_template_root_container',
      arguments: {
        templateId: firstTpl.id,
        rootContainer: 'grid',
        rootColumns: 2,
        rootGapPx: 10,
        events: ['onApprove', 'onReset']
      }
    }
  });
  assert.equal(rootRes.result.structuredContent.updated.rootContainer, 'grid');
  assert.equal(rootRes.result.structuredContent.updated.rootColumns, 2);
  assert.deepEqual(rootRes.result.structuredContent.updated.events, ['onApprove', 'onReset']);

  // 3. Diff modified workspace against pristine verified_templates preset
  const diffRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 103,
    method: 'tools/call',
    params: { name: 'diff_workspace_graph', arguments: { basePreset: 'verified_templates' } }
  });
  assert.equal(diffRes.result.structuredContent.hasChanges, true);
  assert.ok(diffRes.result.structuredContent.summary.modifiedNodes >= 1);

  // 4. Simulate runtime trace on counter preset (Increment -> Increment -> Reset -> Increment = 1)
  const traceRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 104,
    method: 'tools/call',
    params: {
      name: 'run_runtime_trace',
      arguments: { preset: 'counter', actions: ['Increment', 'Increment', 'Reset', 'Increment'] }
    }
  });
  assert.equal(traceRes.result.structuredContent.totalSteps, 4);
  assert.equal(traceRes.result.structuredContent.allInvariantsHold, true);
  assert.equal(traceRes.result.structuredContent.finalState.count, 1);

  // 5. Step State Machine on custom_logic preset (draft -> reviewed -> approved -> dispatched)
  const fsmRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 105,
    method: 'tools/call',
    params: {
      name: 'step_state_machine',
      arguments: { preset: 'custom_logic', events: ['next', 'next', 'next'] }
    }
  });
  assert.equal(fsmRes.result.structuredContent.history.length, 3);
  assert.equal(fsmRes.result.structuredContent.stepCount, 3);
  assert.equal(fsmRes.result.structuredContent.currentState, 'dispatched');
  assert.equal(fsmRes.result.structuredContent.isTerminal, true);

  // 6. Manage Solution Workflows & export Connected Multi-Screen Prototype HTML
  const listWf = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 106,
    method: 'tools/call',
    params: { name: 'manage_solution_workflow', arguments: { action: 'list' } }
  });
  assert.ok(listWf.result.structuredContent.moduleCount >= 10);
  const initialCount = listWf.result.structuredContent.workflows.length;

  const addWf = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 107,
    method: 'tools/call',
    params: {
      name: 'manage_solution_workflow',
      arguments: {
        action: 'add',
        fromModuleId: 'mod_verified_templates',
        toModuleId: 'mod_custom_logic',
        kind: 'navigate',
        label: 'Open Custom Logic'
      }
    }
  });
  assert.equal(addWf.result.structuredContent.workflowCount, initialCount + 1);
  const addedId = addWf.result.structuredContent.added.id;

  const protoRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 108,
    method: 'tools/call',
    params: { name: 'manage_solution_workflow', arguments: { action: 'export_prototype', startModuleId: 'mod_verified_templates' } }
  });
  assert.ok(protoRes.result.structuredContent.html.includes('Connected LeanUI Prototype'));
  assert.ok(protoRes.result.structuredContent.bytes > 20000);

  const remWf = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 109,
    method: 'tools/call',
    params: { name: 'manage_solution_workflow', arguments: { action: 'remove', linkId: addedId } }
  });
  assert.equal(remWf.result.structuredContent.removed, true);
  assert.equal(remWf.result.structuredContent.workflowCount, initialCount);

  // 7. Scaffold Solution from template, add Project + Item + nested folder, export & reload JSON
  const tplList = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 110,
    method: 'tools/call',
    params: { name: 'scaffold_solution', arguments: { action: 'list_templates' } }
  });
  assert.equal(tplList.result.structuredContent.solutionTemplates.length, 6);
  assert.equal(tplList.result.structuredContent.projectTemplates.length, 6);
  assert.equal(tplList.result.structuredContent.moduleTemplates.length, 14);

  const createdSln = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 111,
    method: 'tools/call',
    params: { name: 'scaffold_solution', arguments: { action: 'create_solution', templateId: 'mvvm_app', name: 'McpMvvmApp' } }
  });
  assert.equal(createdSln.result.structuredContent.projectCount, 3);
  assert.equal(createdSln.result.structuredContent.errorCount, 0);

  const addedItem = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 112,
    method: 'tools/call',
    params: {
      name: 'scaffold_solution',
      arguments: { action: 'add_item', templateId: 'lean_proof_module', name: 'BillingProofs', folder: 'Proofs/Billing' }
    }
  });
  assert.equal(addedItem.result.structuredContent.addedModule.kind, 'proof');
  assert.equal(addedItem.result.structuredContent.errorCount, 0);

  const exported = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 113,
    method: 'tools/call',
    params: { name: 'scaffold_solution', arguments: { action: 'export_json' } }
  });
  const reloaded = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 114,
    method: 'tools/call',
    params: { name: 'scaffold_solution', arguments: { action: 'load_json', solutionJson: exported.result.structuredContent.json } }
  });
  assert.equal(reloaded.result.structuredContent.loaded, true);
  assert.equal(reloaded.result.structuredContent.solutionName, 'McpMvvmApp');
  assert.equal(reloaded.result.structuredContent.errorCount, 0);

  // 8. Analyze App Flow architecture, compute swimlanes layout & simulate live workflow via MCP
  const archAnalyze = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 115,
    method: 'tools/call',
    params: { name: 'analyze_solution_architecture', arguments: { action: 'analyze' } }
  });
  assert.ok(archAnalyze.result.structuredContent.analysis.totalModules >= 7);

  const archLayout = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 116,
    method: 'tools/call',
    params: { name: 'analyze_solution_architecture', arguments: { action: 'layout', layoutMode: 'swimlanes' } }
  });
  assert.ok(archLayout.result.structuredContent.frameCount >= 2);

  const archClusters = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 117,
    method: 'tools/call',
    params: { name: 'analyze_solution_architecture', arguments: { action: 'clusters' } }
  });
  assert.equal(archClusters.result.structuredContent.clusters.length, 3);
});
