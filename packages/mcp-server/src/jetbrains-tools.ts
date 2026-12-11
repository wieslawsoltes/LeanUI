import {
  BUILTIN_LIVE_TEMPLATES,
  BUILTIN_SSR_TEMPLATES,
  DEFAULT_HTTP_SCRATCH_SCRIPT,
  applyStructuralReplace,
  auditSafeDeleteNode,
  executeJetBrainsHttpRequest,
  executeSafeDeleteNode,
  expandLiveTemplate,
  generateDataSourceFromHttpResult,
  inlineComputedNode,
  introduceStateVariable,
  parseJetBrainsHttpFile,
  previewLiveTemplateLui,
  recordLocalHistoryRevision,
  runJetBrainsCodeCleanup,
  runStructuralSearch,
  type LeanUISolution,
  type LocalHistoryRevision,
  type SpecGraph,
  type StructuralSearchTemplateId
} from '@leanui/core';
import { toolJsonResult, type McpToolCallResult, type McpToolDefinition } from './protocol.js';

export const JETBRAINS_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_jb_structural_search_replace',
    description:
      'JetBrains Structural Search & Replace (SSR): search Solution graphs by AST/structural anti-pattern templates (unguarded states, unguarded actions, unlabeled buttons, unsafe division, unused computed) or custom kind/name patterns, and apply atomic batch replacements.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list_templates', 'search', 'replace'], description: 'Default: search' },
        templateId: {
          type: 'string',
          enum: ['ssr_unguarded_states', 'ssr_unguarded_actions', 'ssr_unlabeled_buttons', 'ssr_unsafe_division', 'ssr_unused_computed']
        },
        kind: { type: 'string' },
        namePattern: { type: 'string' },
        exprContains: { type: 'string' }
      }
    }
  },
  {
    name: 'leanui_jb_refactor_and_safe_delete',
    description:
      'JetBrains Refactor This (Ctrl+Alt+T), Safe Delete (Alt+Delete) & Batch Code Cleanup: audit cross-solution usages before deleting a node, inline a Computed/Predicate node into consumers, introduce a typed State variable, or run full JetBrains Code Cleanup.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['audit_safe_delete', 'safe_delete', 'inline_computed', 'introduce_state', 'code_cleanup'],
          description: 'Refactoring action to execute.'
        },
        nodeId: { type: 'string' },
        varName: { type: 'string' },
        initialValue: { type: 'string' }
      },
      required: ['action']
    }
  },
  {
    name: 'leanui_jb_local_history_and_live_templates',
    description:
      'JetBrains Local History Time Machine & Parameterized Live Templates ($VAR$ / $MAX$): list/preview/expand parameterized Live Templates (state.inv, act.btn, state.slider, thm.omega, fsm.guard) onto the graph or record a labeled Local History checkpoint.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list_templates', 'preview_template', 'expand_template', 'record_checkpoint'], description: 'Default: list_templates' },
        templateId: { type: 'string' },
        params: { type: 'object', description: 'Key/value parameter substitutions (e.g. { varName: "shield", maxVal: "250" }).' },
        label: { type: 'string', description: 'Label for Local History checkpoint.' }
      }
    }
  },
  {
    name: 'leanui_jb_http_client_and_schema',
    description:
      'JetBrains .http Scratch Client + 1-Click Typed DataSource Generator: parse JetBrains .http files with {{env}} variables, execute requests with assertion checks, infer typed schemas & rows, and optionally drop a typed DataSourceNode directly onto the active graph.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['parse', 'execute', 'generate_datasource'], description: 'Default: execute' },
        script: { type: 'string', description: 'JetBrains .http file contents (defaults to built-in multi-request scratch).' },
        requestIndex: { type: 'number', description: '0-based index of request to execute (default: 0).' }
      }
    }
  }
];

export interface JetBrainsToolContext {
  getGraph: () => SpecGraph;
  setGraph: (g: SpecGraph) => void;
  getSolution: () => LeanUISolution;
  syncActiveGraphToSolution: () => void;
}

const mcpLocalHistory: LocalHistoryRevision[] = [];

export async function handleJetBrainsMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: JetBrainsToolContext
): Promise<McpToolCallResult | null> {
  if (name === 'leanui_jb_structural_search_replace') {
    ctx.syncActiveGraphToSolution();
    const action = String(args.action || 'search');
    if (action === 'list_templates') {
      return toolJsonResult({ count: BUILTIN_SSR_TEMPLATES.length, templates: BUILTIN_SSR_TEMPLATES });
    }
    if (action === 'replace') {
      const tplId = (args.templateId as StructuralSearchTemplateId) || 'ssr_unlabeled_buttons';
      const res = applyStructuralReplace(ctx.getGraph(), tplId);
      if (res.modifiedCount > 0) {
        ctx.setGraph(res.graph);
        ctx.syncActiveGraphToSolution();
      }
      return toolJsonResult({
        ok: true,
        templateId: tplId,
        modifiedCount: res.modifiedCount,
        addedNodeIds: res.addedNodeIds,
        summary: res.summary
      });
    }
    const matches = runStructuralSearch(ctx.getSolution(), ctx.getGraph(), {
      templateId: args.templateId as StructuralSearchTemplateId | undefined,
      kind: args.kind ? String(args.kind) : undefined,
      namePattern: args.namePattern ? String(args.namePattern) : undefined,
      exprContains: args.exprContains ? String(args.exprContains) : undefined
    });
    return toolJsonResult({ count: matches.length, matches });
  }

  if (name === 'leanui_jb_refactor_and_safe_delete') {
    ctx.syncActiveGraphToSolution();
    const graph = ctx.getGraph();
    const action = String(args.action || 'audit_safe_delete');
    const targetId = String(args.nodeId || graph.nodes[0]?.id || '');

    if (action === 'audit_safe_delete') {
      const audit = auditSafeDeleteNode(ctx.getSolution(), graph, targetId);
      return toolJsonResult(audit ? { ok: true, ...audit } : { ok: false, error: `Node not found: ${targetId}` });
    }
    if (action === 'safe_delete') {
      const audit = auditSafeDeleteNode(ctx.getSolution(), graph, targetId);
      const next = executeSafeDeleteNode(graph, targetId);
      ctx.setGraph(next);
      ctx.syncActiveGraphToSolution();
      return toolJsonResult({ ok: true, deletedNodeId: targetId, priorUsageCount: audit?.usageCount ?? 0, totalNodesNow: next.nodes.length });
    }
    if (action === 'inline_computed') {
      const compId = args.nodeId
        ? String(args.nodeId)
        : graph.nodes.find((n) => n.kind === 'computed' || n.kind === 'predicate')?.id || '';
      const res = inlineComputedNode(graph, compId);
      if (res.ok) {
        ctx.setGraph(res.graph);
        ctx.syncActiveGraphToSolution();
      }
      return toolJsonResult({ ok: res.ok, replacedCount: res.replacedCount, summary: res.summary });
    }
    if (action === 'introduce_state') {
      const res = introduceStateVariable(
        graph,
        targetId,
        String(args.varName || 'extractedThreshold'),
        args.initialValue !== undefined ? String(args.initialValue) : 10
      );
      if (res.ok) {
        ctx.setGraph(res.graph);
        ctx.syncActiveGraphToSolution();
      }
      return toolJsonResult({ ok: res.ok, addedNodeId: res.addedNodeId, summary: res.summary });
    }
    if (action === 'code_cleanup') {
      const rep = runJetBrainsCodeCleanup(ctx.getSolution(), graph);
      if (rep.fixedCount > 0) {
        ctx.setGraph(rep.graph);
        ctx.syncActiveGraphToSolution();
      }
      return toolJsonResult({
        ok: true,
        beforeScore: rep.beforeScore,
        afterScore: rep.afterScore,
        fixedCount: rep.fixedCount,
        actionsApplied: rep.actionsApplied
      });
    }
    return toolJsonResult({ ok: false, error: `Unknown JetBrains refactor action: ${action}` });
  }

  if (name === 'leanui_jb_local_history_and_live_templates') {
    const action = String(args.action || 'list_templates');
    if (action === 'list_templates') {
      return toolJsonResult({ count: BUILTIN_LIVE_TEMPLATES.length, templates: BUILTIN_LIVE_TEMPLATES });
    }
    if (action === 'record_checkpoint') {
      const nextHist = recordLocalHistoryRevision(mcpLocalHistory, ctx.getGraph(), String(args.label || 'MCP Checkpoint'), 'manual');
      mcpLocalHistory.length = 0;
      mcpLocalHistory.push(...nextHist);
      return toolJsonResult({
        ok: true,
        revisionCount: mcpLocalHistory.length,
        latest: {
          id: mcpLocalHistory[0].id,
          label: mcpLocalHistory[0].label,
          deltaSummary: mcpLocalHistory[0].deltaSummary,
          nodeCount: mcpLocalHistory[0].nodeCount
        }
      });
    }
    const tpl = BUILTIN_LIVE_TEMPLATES.find((t) => t.id === args.templateId) ?? BUILTIN_LIVE_TEMPLATES[0];
    const params = (args.params && typeof args.params === 'object' ? args.params : {}) as Record<string, string>;
    if (action === 'preview_template') {
      return toolJsonResult({ templateId: tpl.id, abbreviation: tpl.abbreviation, luiPreview: previewLiveTemplateLui(tpl, params) });
    }
    const res = expandLiveTemplate(ctx.getGraph(), tpl, params, 320, 140);
    ctx.setGraph(res.graph);
    ctx.syncActiveGraphToSolution();
    return toolJsonResult({
      ok: true,
      templateId: tpl.id,
      addedNodeIds: res.addedNodeIds,
      summary: res.summary,
      totalNodesNow: res.graph.nodes.length
    });
  }

  if (name === 'leanui_jb_http_client_and_schema') {
    const action = String(args.action || 'execute');
    const script = String(args.script || DEFAULT_HTTP_SCRATCH_SCRIPT);
    const reqs = parseJetBrainsHttpFile(script);
    if (action === 'parse') {
      return toolJsonResult({ count: reqs.length, requests: reqs });
    }
    const idx = typeof args.requestIndex === 'number' ? Math.max(0, Math.min(reqs.length - 1, args.requestIndex)) : 0;
    const req = reqs[idx];
    if (!req) return toolJsonResult({ ok: false, error: 'No valid HTTP request found in script.' });
    const execRes = executeJetBrainsHttpRequest(req);
    if (action === 'generate_datasource') {
      const gen = generateDataSourceFromHttpResult(ctx.getGraph(), execRes, 420, 140);
      ctx.setGraph(gen.graph);
      ctx.syncActiveGraphToSolution();
      return toolJsonResult({
        ok: true,
        addedNodeId: gen.addedNodeId,
        summary: gen.summary,
        httpResult: execRes
      });
    }
    return toolJsonResult({ ok: true, httpResult: execRes });
  }

  return null;
}
