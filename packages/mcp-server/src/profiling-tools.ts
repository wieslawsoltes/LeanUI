import {
  applyDotMemoryAutoFix,
  captureDotMemorySnapshot,
  compareDotMemorySnapshots,
  compareDotTraceRuns,
  findShortestRetentionPath,
  runDotMemoryInspections,
  runDotTraceProfile,
  type DotMemorySnapshot,
  type DotTracePerformanceReport,
  type LeanUISolution,
  type ProfilerMode,
  type RuntimeStateMap,
  type SpecGraph
} from '@leanui/core';
import { toolJsonResult, type McpToolCallResult, type McpToolDefinition } from './protocol.js';

export const PROFILING_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_profile_dottrace_cpu',
    description:
      'JetBrains dotTrace CPU & Performance Profiler: run timeline/tracing/sampling CPU profile, generate multi-lane Timeline Swimlanes, hierarchical Flame Graph, Top-Down Call Tree, Bottom-Up Hot Spots, Speedscope JSON export, and compare against previous runs.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['timeline', 'tracing', 'sampling'], description: 'Default: timeline' },
        frameCount: { type: 'number', description: 'Number of timeline frames to profile (12–120, default: 36).' },
        includeSpeedscope: { type: 'boolean', description: 'Include Speedscope JSON payload (default: false).' },
        compareWithPrevious: { type: 'boolean', description: 'Compare against last recorded run if available.' }
      }
    }
  },
  {
    name: 'leanui_profile_dotmemory_heap',
    description:
      'JetBrains dotMemory Heap Profiler: capture a structured heap snapshot with Rule 8 CoW deduplication %, GC generation breakdown (Gen0/Gen1/Gen2/LOH), Dominator Tree (biggest retained objects), Shortest Retention Path to GC Root for any node, and New/Survived/Dead Snapshot Diff.',
    inputSchema: {
      type: 'object',
      properties: {
        label: { type: 'string', description: 'Optional snapshot label.' },
        retentionTargetNodeId: { type: 'string', description: 'Optional nodeId/objectId to trace Shortest Retention Path to GC Root.' },
        compareWithPrevious: { type: 'boolean', description: 'Diff against previous captured snapshot (New/Survived/Dead).' }
      }
    }
  },
  {
    name: 'leanui_profile_memory_inspections',
    description:
      'JetBrains dotMemory Automatic Leak & Traffic Inspections (MEM001–MEM005): detect unbounded collections, duplicate unshared view styles (MEM002), leaked orphan nodes (MEM003), high-traffic fan-out (MEM004), and large payloads (MEM005), with optional 1-click Auto-Fix.',
    inputSchema: {
      type: 'object',
      properties: {
        autoFixRuleId: {
          type: 'string',
          enum: ['MEM002', 'MEM003'],
          description: 'Optional rule ID to auto-fix cleanly on the active graph.'
        }
      }
    }
  }
];

export interface ProfilingToolContext {
  getGraph: () => SpecGraph;
  setGraph: (g: SpecGraph) => void;
  getSolution: () => LeanUISolution;
  getRuntimeState?: () => RuntimeStateMap;
  syncActiveGraphToSolution: () => void;
}

const lastDotTraceBySession: DotTracePerformanceReport[] = [];
const lastDotMemoryBySession: DotMemorySnapshot[] = [];

export async function handleProfilingMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ProfilingToolContext
): Promise<McpToolCallResult | null> {
  if (name === 'leanui_profile_dottrace_cpu') {
    ctx.syncActiveGraphToSolution();
    const mode = (args.mode as ProfilerMode | undefined) ?? 'timeline';
    const frameCount = typeof args.frameCount === 'number' ? args.frameCount : 36;
    const runtime = ctx.getRuntimeState ? ctx.getRuntimeState() : {};
    const report = runDotTraceProfile(ctx.getSolution(), ctx.getGraph(), { mode, frameCount, runtimeState: runtime });
    const prev = lastDotTraceBySession[lastDotTraceBySession.length - 1];
    lastDotTraceBySession.push(report);
    if (lastDotTraceBySession.length > 8) lastDotTraceBySession.shift();

    const comparison = args.compareWithPrevious && prev ? compareDotTraceRuns(prev, report) : undefined;
    const { speedscopeJson, ...rest } = report;
    return toolJsonResult({
      ...rest,
      ...(args.includeSpeedscope ? { speedscopeJson } : {}),
      ...(comparison ? { comparison } : {})
    });
  }

  if (name === 'leanui_profile_dotmemory_heap') {
    ctx.syncActiveGraphToSolution();
    const runtime = ctx.getRuntimeState ? ctx.getRuntimeState() : {};
    const snap = captureDotMemorySnapshot(ctx.getSolution(), ctx.getGraph(), {
      label: args.label ? String(args.label) : undefined,
      runtimeState: runtime
    });
    const prev = lastDotMemoryBySession[lastDotMemoryBySession.length - 1];
    lastDotMemoryBySession.push(snap);
    if (lastDotMemoryBySession.length > 8) lastDotMemoryBySession.shift();

    const targetId = args.retentionTargetNodeId
      ? String(args.retentionTargetNodeId)
      : ctx.getGraph().nodes[0]?.id || '';
    const retentionPath = targetId ? findShortestRetentionPath(snap, targetId) : null;
    const diff = args.compareWithPrevious && prev ? compareDotMemorySnapshots(prev, snap) : undefined;

    return toolJsonResult({
      id: snap.id,
      label: snap.label,
      totalShallowBytes: snap.totalShallowBytes,
      totalCowSavedBytes: snap.totalCowSavedBytes,
      cowDeduplicationPct: snap.cowDeduplicationPct,
      objectCount: snap.objectCount,
      genBreakdown: snap.genBreakdown,
      categorySummary: snap.categorySummary,
      dominators: snap.dominators.slice(0, 6),
      inspections: snap.inspections,
      retentionPath,
      ...(diff ? { diff } : {})
    });
  }

  if (name === 'leanui_profile_memory_inspections') {
    ctx.syncActiveGraphToSolution();
    const graph = ctx.getGraph();
    const runtime = ctx.getRuntimeState ? ctx.getRuntimeState() : {};
    const findings = runDotMemoryInspections(ctx.getSolution(), graph, runtime);
    if (args.autoFixRuleId) {
      const target = findings.find((f) => f.ruleId === args.autoFixRuleId && f.canAutoFix);
      if (target) {
        const res = applyDotMemoryAutoFix(graph, target);
        ctx.setGraph(res.graph);
        ctx.syncActiveGraphToSolution();
        const remaining = runDotMemoryInspections(ctx.getSolution(), res.graph, runtime);
        return toolJsonResult({
          ok: true,
          fixedFinding: target,
          summary: res.summary,
          reclaimedBytes: res.reclaimedBytes,
          remainingCount: remaining.length,
          remaining
        });
      }
    }
    return toolJsonResult({ count: findings.length, findings });
  }

  return null;
}
