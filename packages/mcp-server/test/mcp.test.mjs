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
  assert.equal(toolsRes.result.tools.length, 150, 'Should expose all 150 full-IDE, macro, .lui Language/LSP, LLVM IR, Alive2 TV, CT/WCET, IrToLean, GraphIR, vector-design, Figma/Sketch interop, OS/Hardware, Framework UX, coverage, VCS, agentic, Xcode/VS/JetBrains, dotTrace/dotMemory profiling, AST refactoring, in-browser native binary compiler, Vector Studio, Raster Studio, 2D/3D CAD + OWL Ontology, Dual-Mode PDF 1.7 Studio, Dual-Mode Markdown Studio, Dual-Mode Microsoft Excel Studio, Dual-Mode HTML5 Studio & Dual-Mode Microsoft Visio Studio MCP tools');
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'inspect_llvm_ir'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'convert_llvm_ir_to_lean'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'verify_graph_ir'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'validate_llvm_translation'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'audit_llvm_security_wcet'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'compile_lui_code'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'export_graph_to_lui'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'inspect_lui_lsp'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'inspect_os_hardware'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'simulate_os_hardware_event'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'import_figma_design'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'export_sketch_design'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'import_sketch_design'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'inspect_design_file'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'leanui_vcs_status'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'leanui_agent_propose_changeset'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'generate_vector_design'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'audit_design_heuristics'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'export_figma_design'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'inspect_folder_clusters'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'manage_scratchpad'));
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
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'get_solution_overview'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'set_active_solution'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'select_module'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'manage_solution_items'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'build_solution_targets'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'edit_graph_batch'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'manage_subprogram_or_group'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'manage_design_system'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'manage_control_template'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'manage_lean_proof_nodes'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'run_debugger_session'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'list_ide_capabilities'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'get_architecture_guidelines'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'describe_node_kinds'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'search_solution'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'manage_project_references'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'organize_solution'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'build_viewmodel'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'build_view_ui'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'build_proof_suite'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'manage_data_nodes'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'manage_state_machine'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'manage_module_contracts'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'auto_fix_diagnostics'));
  assert.ok(toolsRes.result.tools.some((t) => t.name === 'render_genui_card'));

  const resList = await mcp.handleRequest({ jsonrpc: '2.0', id: 4, method: 'resources/list' });
  assert.equal(resList.result.resources.length, 7, 'Should expose 7 MCP resources including guidelines');
  assert.ok(resList.result.resources.some((r) => r.uri === 'leanui://guidelines'));
  assert.ok(resList.result.resources.some((r) => r.uri === 'leanui://node-kinds'));
  assert.ok(resList.result.resources.some((r) => r.uri === 'leanui://solution/active'));
  assert.ok(resList.result.resources.some((r) => r.uri === 'leanui://solution/architecture'));

  const nodeKindsRead = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'resources/read',
    params: { uri: 'leanui://node-kinds' }
  });
  const kinds = JSON.parse(nodeKindsRead.result.contents[0].text);
  assert.equal(kinds.length, 246, 'All 246 LeanUI node kinds must be exposed via MCP resource');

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
  assert.equal(promptsRes.result.prompts.length, 6, 'Should expose 6 MCP prompts');
  assert.ok(promptsRes.result.prompts.some((p) => p.name === 'design_verified_ui'));
  assert.ok(promptsRes.result.prompts.some((p) => p.name === 'build_full_solution_app'));
  assert.ok(promptsRes.result.prompts.some((p) => p.name === 'organize_and_audit_solution'));
  assert.ok(promptsRes.result.prompts.some((p) => p.name === 'build_mvvm_feature'));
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
  assert.equal(responses[1].result.structuredContent.presets.length, 66);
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
  assert.equal(tplList.result.structuredContent.solutionTemplates.length, 41);
  assert.equal(tplList.result.structuredContent.projectTemplates.length, 19);
  assert.equal(tplList.result.structuredContent.moduleTemplates.length, 55);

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

test('Full-IDE 41-tool MCP coverage: solution CRUD, batch edits, subprograms, design system, control templates, proofs, debugger & multi-target build', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });

  // 1. Capabilities + Solution overview
  const caps = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 201,
    method: 'tools/call',
    params: { name: 'list_ide_capabilities', arguments: {} }
  });
  assert.equal(caps.result.structuredContent.toolCount, 150);
  assert.equal(caps.result.structuredContent.nodeKindCount, 246);

  // 2. Create fresh MVVM solution, get/set active solution & select module
  await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 202,
    method: 'tools/call',
    params: { name: 'scaffold_solution', arguments: { action: 'create_solution', templateId: 'mvvm_app', name: 'FullIdeTestApp' } }
  });

  const overview = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 203,
    method: 'tools/call',
    params: { name: 'get_solution_overview', arguments: {} }
  });
  assert.equal(overview.result.structuredContent.name, 'FullIdeTestApp');
  const firstModId = overview.result.structuredContent.projects[0].modules[0].id;

  const selRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 204,
    method: 'tools/call',
    params: { name: 'select_module', arguments: { moduleId: firstModId } }
  });
  assert.equal(selRes.result.structuredContent.selected.moduleId, firstModId);

  // 3. Solution item management (rename solution, duplicate module)
  const renSln = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 205,
    method: 'tools/call',
    params: { name: 'manage_solution_items', arguments: { action: 'rename_solution', name: 'RenamedIdeApp' } }
  });
  assert.equal(renSln.result.structuredContent.solutionName, 'RenamedIdeApp');

  const dupMod = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 206,
    method: 'tools/call',
    params: { name: 'manage_solution_items', arguments: { action: 'duplicate_module', moduleId: firstModId } }
  });
  assert.equal(dupMod.result.structuredContent.duplicated, true);

  // 4. Atomic edit_graph_batch with tempId wiring + layout
  const batchRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 207,
    method: 'tools/call',
    params: {
      name: 'edit_graph_batch',
      arguments: {
        addNodes: [
          { tempId: 's1', kind: 'state', name: 'batchVal', props: { leanType: 'Nat', initValue: '5' } },
          { tempId: 'sl1', kind: 'slider', name: 'BatchSlider', props: { label: 'Batch Level', min: 0, max: 50, step: 5 } }
        ],
        connect: [{ fromNode: 's1', fromPort: 'val', toNode: 'sl1', toPort: 'value' }],
        autoLayout: 'grouped'
      }
    }
  });
  assert.equal(batchRes.result.structuredContent.createdNodeIds.length, 2);
  assert.equal(batchRes.result.structuredContent.createdEdgeIds.length, 1);

  // 5. SubProgram / Group / Templates tool
  const tplList = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 208,
    method: 'tools/call',
    params: { name: 'manage_subprogram_or_group', arguments: { action: 'list_templates' } }
  });
  assert.ok(tplList.result.structuredContent.templates.length >= 4);

  const grpRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 209,
    method: 'tools/call',
    params: {
      name: 'manage_subprogram_or_group',
      arguments: { action: 'group', nodeIds: batchRes.result.structuredContent.createdNodeIds, name: 'BatchGroup' }
    }
  });
  assert.equal(grpRes.result.structuredContent.grouped, true);

  // 6. Design System + Control Template + Lean Proof Nodes
  const dsRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 210,
    method: 'tools/call',
    params: {
      name: 'manage_design_system',
      arguments: { action: 'upsert_style', tokenName: 'AgentDark', bgHex: '#0f172a', fgHex: '#f8fafc', minContrastX10: 45 }
    }
  });
  assert.equal(dsRes.result.structuredContent.passesAA, true);
  assert.equal(dsRes.result.structuredContent.style.tokenName, 'AgentDark');

  const ctRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 211,
    method: 'tools/call',
    params: {
      name: 'manage_control_template',
      arguments: { action: 'create', name: 'AgentButton', targetKind: 'button' }
    }
  });
  assert.equal(ctRes.result.structuredContent.created, true);

  const proofNodeRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 212,
    method: 'tools/call',
    params: {
      name: 'manage_lean_proof_nodes',
      arguments: { kind: 'lean_theorem', name: 'batch_always_true', statement: 'True', tactics: 'trivial' }
    }
  });
  assert.equal(proofNodeRes.result.structuredContent.node.name, 'batch_always_true');

  // 7. Interactive Debugger Session with Node trace test suite export
  const dbgRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 213,
    method: 'tools/call',
    params: {
      name: 'run_debugger_session',
      arguments: { preset: 'counter', actions: ['Increment'], watches: ['count'], breakOnViolation: true, exportTestTarget: 'node' }
    }
  });
  assert.equal(dbgRes.result.structuredContent.totalSteps, 1);
  assert.equal(dbgRes.result.structuredContent.allInvariantsHold, true);
  assert.ok(String(dbgRes.result.structuredContent.exportedTestCode).includes('node:test'));

  // 8. Build Solution Targets (lean + html + tsx + lakefile)
  const buildRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 214,
    method: 'tools/call',
    params: {
      name: 'build_solution_targets',
      arguments: { moduleId: firstModId, targets: ['lean', 'html', 'tsx', 'lakefile'], includeCode: true }
    }
  });
  assert.ok(buildRes.result.structuredContent.fileCount >= 4);
  const lakeFile = buildRes.result.structuredContent.files.find((f) => f.path === 'lakefile.lean');
  assert.ok(lakeFile && lakeFile.content.includes('package'));

  // 9. Round-trip get_active_solution -> set_active_solution
  const activeSln = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 215,
    method: 'tools/call',
    params: { name: 'get_active_solution', arguments: {} }
  });
  const setRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 216,
    method: 'tools/call',
    params: { name: 'set_active_solution', arguments: { solution: activeSln.result.structuredContent.solution } }
  });
  assert.equal(setRes.result.structuredContent.updated, true);
});

test('High-velocity macro MCP tools: guidelines, node catalog, search, DAG refs, organize_solution, build_viewmodel, build_view_ui, build_proof_suite, auto_fix & GenUI cards', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });

  // 1. Guidelines & node catalog
  const gRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 301, method: 'tools/call', params: { name: 'get_architecture_guidelines', arguments: { topic: 'all' } } });
  assert.equal(gRes.result.structuredContent.sectionCount, 10);
  assert.ok(gRes.result.structuredContent.markdown.includes('Multi-Project Solution Structure'));

  const descRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 302, method: 'tools/call', params: { name: 'describe_node_kinds', arguments: { kinds: ['state', 'button', 'stat'] } } });
  assert.equal(descRes.result.structuredContent.count, 3);
  assert.ok(descRes.result.structuredContent.nodeKinds[0].outputs.length > 0);

  // 2. build_viewmodel in 1 atomic call
  const vmRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 303,
    method: 'tools/call',
    params: {
      name: 'build_viewmodel',
      arguments: {
        createModule: true,
        name: 'QuotaStore',
        states: [
          { name: 'used', leanType: 'Nat', initValue: '20' },
          { name: 'limit', leanType: 'Nat', initValue: '100' }
        ],
        computeds: [{ name: 'remaining', expr: 'limit - used', leanType: 'Nat' }],
        actions: [{ name: 'AddUsage', expr: 'used = Math.min(limit, used + 10)' }],
        invariants: [{ name: 'withinLimit', expr: 'used <= limit' }]
      }
    }
  });
  assert.equal(vmRes.result.structuredContent.built, true);
  assert.equal(vmRes.result.structuredContent.createdCount, 5);
  assert.equal(vmRes.result.structuredContent.errorCount, 0);

  // 3. build_view_ui in 1 atomic call with WCAG style & bindings
  const viewRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 304,
    method: 'tools/call',
    params: {
      name: 'build_view_ui',
      arguments: {
        styleToken: { name: 'BadContrast', bgHex: '#ffffff', fgHex: '#eeeeee' },
        tree: {
          kind: 'card',
          name: 'QuotaCard',
          children: [
            { kind: 'stat', name: 'UsedStat', props: { label: 'Used Quota' }, bind: { value: 'used' } },
            { kind: 'button', name: 'AddUsageBtn', props: { label: '+10 Usage' }, bind: { onClick: 'AddUsage' } }
          ]
        }
      }
    }
  });
  assert.equal(viewRes.result.structuredContent.built, true);
  assert.equal(viewRes.result.structuredContent.createdNodes.length, 3);
  assert.ok(viewRes.result.structuredContent.wiredBindings >= 2);

  // 4. auto_fix_diagnostics automatically repairs the intentional low-contrast StyleToken!
  const fixRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 305,
    method: 'tools/call',
    params: { name: 'auto_fix_diagnostics', arguments: { scope: 'graph', fixContrast: true } }
  });
  assert.ok(fixRes.result.structuredContent.fixCount >= 1);
  assert.ok(fixRes.result.structuredContent.afterErrors <= fixRes.result.structuredContent.beforeErrors);

  // 5. build_proof_suite + manage_state_machine + manage_data_nodes + manage_module_contracts
  const pfRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 306,
    method: 'tools/call',
    params: {
      name: 'build_proof_suite',
      arguments: {
        theorems: [{ name: 'quota_nonneg', statement: 'True', tactics: 'trivial' }],
        proofRules: [{ name: 'add_usage_safe', ruleKind: 'invariant', expr: 'used <= limit' }]
      }
    }
  });
  assert.equal(pfRes.result.structuredContent.createdCount, 2);

  const fsmRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 307,
    method: 'tools/call',
    params: {
      name: 'manage_state_machine',
      arguments: {
        name: 'ApprovalFSM',
        states: ['Draft', 'Submitted', 'Approved'],
        initialState: 'Draft',
        terminalStates: ['Approved'],
        transitions: [
          { from: 'Draft', to: 'Submitted', event: 'Submit' },
          { from: 'Submitted', to: 'Approved', event: 'Approve' }
        ],
        simulateEvents: ['Submit', 'Approve']
      }
    }
  });
  assert.equal(fsmRes.result.structuredContent.created, true);
  assert.equal(fsmRes.result.structuredContent.simulation[1].to, 'Approved');

  // 6. search_solution & organize_solution & manage_project_references
  const srch = await mcp.handleRequest({ jsonrpc: '2.0', id: 308, method: 'tools/call', params: { name: 'search_solution', arguments: { query: 'Quota' } } });
  assert.ok(srch.result.structuredContent.hitCount >= 2);

  const org = await mcp.handleRequest({ jsonrpc: '2.0', id: 309, method: 'tools/call', params: { name: 'organize_solution', arguments: { dryRun: false } } });
  assert.equal(org.result.structuredContent.dagValid, true);

  const refCheck = await mcp.handleRequest({ jsonrpc: '2.0', id: 310, method: 'tools/call', params: { name: 'manage_project_references', arguments: { action: 'validate_dag' } } });
  assert.equal(refCheck.result.structuredContent.dagValid, true);

  // 7. GenUI cards (all 16 full-IDE widget kinds!)
  for (const kind of [
    'live_preview',
    'genui_spec_app',
    'viewmodel_workbench',
    'fsm_simulator',
    'control_template_showcase',
    'data_explorer',
    'code_inspector',
    'trace_debugger',
    'solution_map',
    'proof_matrix',
    'wcag_palette',
    'kpi_dashboard',
    'diff_summary',
    'action_checklist',
    'interactive_form',
    'guidelines_browser'
  ]) {
    const gen = await mcp.handleRequest({
      jsonrpc: '2.0',
      id: 311,
      method: 'tools/call',
      arguments: undefined,
      params: { name: 'render_genui_card', arguments: { kind, ...(kind === 'diff_summary' ? { basePreset: 'counter' } : {}) } }
    });
    assert.equal(gen.result.structuredContent.rendered, true, `Expected GenUI '${kind}' to render`);
    assert.equal(gen.result.structuredContent.genui.kind, kind);
  }
});

test('MCP node sizing, preview viewport presets, auto-size all, match sizes & size-aware layout', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });
  await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 401,
    method: 'tools/call',
    params: { name: 'load_preset', arguments: { preset: 'counter' } }
  });

  // Add an app_preview node and apply desktop viewport preset via update_node
  const apRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 402,
    method: 'tools/call',
    params: { name: 'add_node', arguments: { kind: 'app_preview', name: 'LiveBoard', x: 100, y: 100 } }
  });
  const apId = apRes.result.structuredContent.node.id;

  const presetRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 403,
    method: 'tools/call',
    params: { name: 'update_node', arguments: { nodeId: apId, props: { viewportPreset: 'desktop' } } }
  });
  assert.equal(presetRes.result.structuredContent.effectiveSize.width, 760);
  assert.equal(presetRes.result.structuredContent.node.previewWidth, 760);
  assert.equal(presetRes.result.structuredContent.node.previewHeight, 500);

  // Auto-size all nodes via manage_subprogram_or_group
  const autoRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 404,
    method: 'tools/call',
    params: { name: 'manage_subprogram_or_group', arguments: { action: 'auto_size_all', density: 'comfortable' } }
  });
  assert.ok(autoRes.result.structuredContent.updatedCount >= 3);

  // Match width across two nodes
  const graphRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 405,
    method: 'tools/call',
    params: { name: 'get_workspace_graph', arguments: {} }
  });
  const twoIds = graphRes.result.structuredContent.graph.nodes
    .filter((n) => n.kind !== 'group' && n.kind !== 'reroute')
    .slice(0, 2)
    .map((n) => n.id);
  const matchRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 406,
    method: 'tools/call',
    params: { name: 'manage_subprogram_or_group', arguments: { action: 'match_width', nodeIds: twoIds } }
  });
  assert.equal(matchRes.result.structuredContent.matchedCount, 2);

  // Size-aware apply_layout with autoSizeNodes: true
  const layRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 407,
    method: 'tools/call',
    params: { name: 'apply_layout', arguments: { mode: 'grouped', autoSizeNodes: true, density: 'compact' } }
  });
  assert.equal(layRes.result.structuredContent.autoSizeNodes, true);
  assert.ok(layRes.result.structuredContent.positions.every((p) => p.width > 0 && p.height > 0));

  // Reset all sizes back to Hug
  const resetRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 408,
    method: 'tools/call',
    params: { name: 'manage_subprogram_or_group', arguments: { action: 'reset_sizes' } }
  });
  assert.ok(resetRes.result.structuredContent.resetCount >= 3);
});

test('MCP 10k-scale inspect_folder_clusters & manage_scratchpad tools', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });

  // Scaffold Scratchpad Showcase & inspect its 3 pre-wired boards
  await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 501,
    method: 'tools/call',
    params: { name: 'scaffold_solution', arguments: { action: 'create_solution', templateId: 'scratchpad_showcase', name: 'McpPadLab' } }
  });

  const listRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 502,
    method: 'tools/call',
    params: { name: 'manage_scratchpad', arguments: { action: 'list' } }
  });
  assert.equal(listRes.result.structuredContent.count, 5);

  const tplRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 5021,
    method: 'tools/call',
    params: { name: 'manage_scratchpad', arguments: { action: 'list_templates' } }
  });
  assert.equal(tplRes.result.structuredContent.count, 7);

  const runRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 5022,
    method: 'tools/call',
    params: { name: 'manage_scratchpad', arguments: { action: 'run_tests', boardId: 'sp_board_fuzz_stress' } }
  });
  assert.ok(runRes.result.structuredContent.totalCases >= 5);
  assert.equal(runRes.result.structuredContent.failedCases, 0);

  const fromTplRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 5023,
    method: 'tools/call',
    params: { name: 'manage_scratchpad', arguments: { action: 'create_from_template', templateId: 'responsive_trio' } }
  });
  assert.equal(fromTplRes.result.structuredContent.created, true);

  const evalRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 503,
    method: 'tools/call',
    params: { name: 'manage_scratchpad', arguments: { action: 'evaluate', boardId: 'sp_board_responsive_matrix' } }
  });
  assert.equal(evalRes.result.structuredContent.cards.length, 3);

  // Step generator & verify updated state
  const stepRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 504,
    method: 'tools/call',
    params: { name: 'manage_scratchpad', arguments: { action: 'step_generator', boardId: 'sp_board_responsive_matrix', dataNodeId: 'sp_rm_gen' } }
  });
  assert.equal(stepRes.result.structuredContent.cards.length, 3);

  // Inspect folder clusters on a project
  const fcRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 505,
    method: 'tools/call',
    params: { name: 'inspect_folder_clusters', arguments: { projectId: 'CoreDesignSystem' } }
  });
  assert.ok(fcRes.result.structuredContent.folderCount >= 1);
});

test('Vector Design & Real Figma Export MCP tools: generate_vector_design, audit_design_heuristics & export_figma_design', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });

  const genRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 601,
    method: 'tools/call',
    params: {
      name: 'generate_vector_design',
      arguments: {
        prompt: 'Dark Mobile Fintech Wallet with emerald accent and KPI cards',
        title: 'FintechWalletDesign'
      }
    }
  });
  assert.equal(genRes.result.isError, undefined);
  assert.equal(genRes.result.structuredContent.archetype, 'mobile_fintech');
  assert.equal(genRes.result.structuredContent.theme, 'Dark');
  assert.ok(genRes.result.structuredContent.auditScore >= 85);

  const auditRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 602,
    method: 'tools/call',
    params: { name: 'audit_design_heuristics', arguments: { autoFix: true, mode: 'Dark' } }
  });
  assert.ok(auditRes.result.structuredContent.score >= 85);

  const exportRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 603,
    method: 'tools/call',
    params: { name: 'export_figma_design', arguments: { format: 'all', mode: 'Dark' } }
  });
  assert.ok(exportRes.result.structuredContent.figmaPluginCode.includes('figma.createFrame'));
  assert.ok(exportRes.result.structuredContent.figmaDocumentJson.includes('"DOCUMENT"'));
  assert.ok(exportRes.result.structuredContent.dtcgTokens.$schema);
  assert.ok(exportRes.result.structuredContent.designSvg.includes('<svg'));
});

test('Rule 11 MCP tools: VCS status/branch/diff/commit/log & Agentic Context + ChangeSet proposals', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR, initialPreset: 'cart' });

  // 1. Capture live context snapshot
  const ctxRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 701,
    method: 'tools/call',
    params: { name: 'leanui_agent_context_snapshot', arguments: { stageMode: 'graph' } }
  });
  assert.equal(ctxRes.result.structuredContent.vcsSummary.branch, 'main');

  // 2. Propose a reversible ChangeSet via /prove
  const propRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 702,
    method: 'tools/call',
    params: { name: 'leanui_agent_propose_changeset', arguments: { command: '/prove' } }
  });
  assert.equal(propRes.result.structuredContent.ok, true);
  const csId = propRes.result.structuredContent.changeSet.id;
  assert.ok(csId);

  // 3. Apply ChangeSet + create verified VCS checkpoint
  const applyRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 703,
    method: 'tools/call',
    params: { name: 'leanui_agent_apply_changeset', arguments: { changeSetId: csId, action: 'apply', createCheckpoint: true } }
  });
  assert.equal(applyRes.result.structuredContent.ok, true);
  assert.ok(applyRes.result.structuredContent.commitShortId);

  // 4. Create branch, check status, diff & log
  const brRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 704,
    method: 'tools/call',
    params: { name: 'leanui_vcs_branch', arguments: { action: 'create', name: 'agent/exp', checkout: true } }
  });
  assert.equal(brRes.result.structuredContent.activeBranch, 'agent/exp');

  const logRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 705,
    method: 'tools/call',
    params: { name: 'leanui_vcs_log', arguments: {} }
  });
  assert.ok(logRes.result.structuredContent.commits.length >= 2);

  // 5. Modify graph on branch and verify all-5-targets generated code diff + combined .patch
  await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 706,
    method: 'tools/call',
    params: { name: 'add_node', arguments: { kind: 'button', name: 'CheckoutBtn', props: { label: 'Checkout Now' } } }
  });
  const allDiffRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 707,
    method: 'tools/call',
    params: { name: 'leanui_vcs_diff', arguments: { target: 'all' } }
  });
  assert.equal(allDiffRes.result.structuredContent.codeTarget, 'all');
  assert.equal(allDiffRes.result.structuredContent.allTargets.length, 5);
  assert.ok(allDiffRes.result.structuredContent.allTargets.some((t) => t.hasChanges));
  assert.ok(allDiffRes.result.structuredContent.combinedPatch.includes('diff --git'));
});

test('MCP Figma (.fig) & Sketch (.sketch) native binary export, inspect, and import tools round-trip cleanly', async () => {
  const mcp = new LeanUIMcpServer();
  await mcp.handleRequest({ jsonrpc: '2.0', id: 800, method: 'initialize', params: {} });

  // Load Vector Design SaaS Studio preset
  await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 801,
    method: 'tools/call',
    params: { name: 'load_preset', arguments: { preset: 'vector_design_saas_studio' } }
  });

  // 1. Export native Figma .fig binary
  const figExp = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 802,
    method: 'tools/call',
    params: { name: 'export_figma_design', arguments: { mode: 'Light' } }
  });
  const figData = figExp.result.structuredContent;
  assert.ok(figData.figBinaryBytes > 500);
  assert.ok(typeof figData.figBinaryBase64 === 'string' && figData.figBinaryBase64.length > 100);
  assert.ok(figData.figmaClipboardHtml.includes('<!--(figma)'));

  // 2. Inspect native .fig binary
  const figInsp = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 803,
    method: 'tools/call',
    params: { name: 'inspect_design_file', arguments: { dataBase64: figData.figBinaryBase64, fileName: 'app.fig' } }
  });
  assert.equal(figInsp.result.structuredContent.detectedFormat, 'figma_fig_zip');
  assert.ok(figInsp.result.structuredContent.totalLayers >= 5);

  // 3. Export native Sketch .sketch archive
  const skExp = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 804,
    method: 'tools/call',
    params: { name: 'export_sketch_design', arguments: { mode: 'Light' } }
  });
  const skData = skExp.result.structuredContent;
  assert.ok(skData.sketchArchiveBytes > 500);
  assert.ok(typeof skData.sketchArchiveBase64 === 'string' && skData.sketchArchiveBase64.length > 100);
  assert.equal(skData.sketchMeta.version, 146);

  // 4. Import .sketch binary back into active workspace
  const skImp = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 805,
    method: 'tools/call',
    params: { name: 'import_sketch_design', arguments: { sketchBase64: skData.sketchArchiveBase64, fileName: 'app.sketch', applyToActive: true } }
  });
  assert.equal(skImp.result.structuredContent.appliedToActive, true);
  assert.equal(skImp.result.structuredContent.format, 'sketch_archive');
  assert.ok(skImp.result.structuredContent.stats.frames >= 1);

  // 5. Import .fig binary back into active workspace
  const figImp = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 806,
    method: 'tools/call',
    params: { name: 'import_figma_design', arguments: { figBase64: figData.figBinaryBase64, fileName: 'app.fig', applyToActive: true } }
  });
  assert.equal(figImp.result.structuredContent.appliedToActive, true);
  assert.equal(figImp.result.structuredContent.format, 'figma_fig');
  assert.ok(figImp.result.structuredContent.stats.components >= 1);
});


test('MCP OS Integration, Hardware, Mobile & Multi-Touch tools inspect and simulate events cleanly', async () => {
  const mcp = new LeanUIMcpServer();
  await mcp.handleRequest({ jsonrpc: '2.0', id: 900, method: 'initialize', params: {} });

  await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 901,
    method: 'tools/call',
    params: { name: 'load_preset', arguments: { preset: 'os_hardware_mobile_studio' } }
  });

  const insp = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 902,
    method: 'tools/call',
    params: { name: 'inspect_os_hardware', arguments: {} }
  });
  assert.equal(insp.result.structuredContent.hasOsHardware, true);
  assert.ok(insp.result.structuredContent.counts.devices >= 4);
  assert.ok(insp.result.structuredContent.capabilitiesUsed.includes('camera'));

  const sim = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 903,
    method: 'tools/call',
    params: {
      name: 'simulate_os_hardware_event',
      arguments: { eventType: 'touch_gesture', payload: { kind: 'pinch_zoom', pointers: 2, scale: 1.5, rotationDeg: 20 } }
    }
  });
  assert.equal(sim.result.structuredContent.runtime.lastGesture.kind, 'pinch_zoom');
  assert.equal(sim.result.structuredContent.runtime.lastGesture.scale, 1.5);

  const cov = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 904,
    method: 'tools/call',
    params: { name: 'inspect_codegen_coverage', arguments: {} }
  });
  assert.equal(cov.result.structuredContent.coverage.coveragePct, 100);
  assert.equal(cov.result.structuredContent.totalCatalogKinds, 246);

  // Also test inspect_framework_ux & simulate_framework_ux_event on framework_ux_studio preset
  await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 905,
    method: 'tools/call',
    params: { name: 'load_preset', arguments: { preset: 'framework_ux_studio' } }
  });
  const uxInsp = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 906,
    method: 'tools/call',
    params: { name: 'inspect_framework_ux', arguments: {} }
  });
  assert.equal(uxInsp.result.structuredContent.hasFrameworkUx, true);
  assert.equal(uxInsp.result.structuredContent.activePillars.length, 8);

  const uxSim = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 907,
    method: 'tools/call',
    params: { name: 'simulate_framework_ux_event', arguments: { eventType: 'set_viewport_width', payload: { widthPx: 390 } } }
  });
  assert.equal(uxSim.result.structuredContent.runtime.activeBreakpoint, 'compact');
});
