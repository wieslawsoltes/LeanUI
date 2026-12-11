import type { NodeKind } from '../types.js';

/* ============================================================================
 * JETBRAINS dotTrace (CPU / TIMELINE / FLAMEGRAPH) & dotMemory (HEAP / LEAKS)
 * CORE PROFILING TYPES
 * ========================================================================== */

export type ProfilerMode = 'sampling' | 'tracing' | 'timeline';

export type ProfilerSubsystem =
  | 'GraphEval'
  | 'ActionDispatch'
  | 'CanvasRender'
  | 'PreviewDOM'
  | 'LeanVerify'
  | 'CodeGen'
  | 'GC_CoW';

export interface ProfilerLiveSpan {
  id: string;
  subsystem: ProfilerSubsystem;
  label: string;
  nodeId?: string;
  nodeName?: string;
  nodeKind?: NodeKind;
  moduleId?: string;
  startMs: number;
  durationMs: number;
  allocBytes: number;
  cowReusedBytes: number;
}

export interface TimelineFrameSample {
  frameIndex: number;
  startMs: number;
  totalMs: number;
  evalMs: number;
  renderMs: number;
  verifyMs: number;
  gcMs: number;
  allocBytes: number;
  janky: boolean; // > 16.67ms
}

export interface FlameGraphNode {
  id: string;
  name: string;
  subsystem: ProfilerSubsystem;
  nodeId?: string;
  totalMs: number;
  selfMs: number;
  pct: number;
  samples: number;
  depth: number;
  children: FlameGraphNode[];
}

export interface CallTreeRow {
  id: string;
  name: string;
  subsystem: ProfilerSubsystem;
  nodeId?: string;
  nodeKind?: NodeKind;
  totalMs: number;
  ownMs: number;
  callCount: number;
  pct: number;
  allocBytes: number;
  heat: 'hot' | 'warm' | 'cool';
}

export interface DotTracePerformanceReport {
  id: string;
  capturedAt: number;
  mode: ProfilerMode;
  graphTitle: string;
  totalDurationMs: number;
  avgFrameMs: number;
  p95FrameMs: number;
  estimatedFps: number;
  jankyFrameCount: number;
  totalSamples: number;
  totalAllocBytes: number;
  totalCowReusedBytes: number;
  subsystemBreakdown: Array<{ subsystem: ProfilerSubsystem; durationMs: number; pct: number; allocBytes: number }>;
  frames: TimelineFrameSample[];
  flameRoot: FlameGraphNode;
  callTree: CallTreeRow[];
  hotSpots: CallTreeRow[];
  perNodeMetrics: Record<string, { cpuMs: number; allocBytes: number; calls: number; heat: 'hot' | 'warm' | 'cool' }>;
  speedscopeJson: string;
}

export interface DotTraceRunComparison {
  baselineId: string;
  targetId: string;
  durationDeltaMs: number;
  fpsDelta: number;
  allocDeltaBytes: number;
  regressions: Array<{ name: string; nodeId?: string; beforeMs: number; afterMs: number; deltaMs: number }>;
  improvements: Array<{ name: string; nodeId?: string; beforeMs: number; afterMs: number; deltaMs: number }>;
}

/* ============================================================================
 * JETBRAINS dotMemory TYPES (OBJECTS, DOMINATOR TREE, RETENTION, DIFF, LEAKS)
 * ========================================================================== */

export type HeapObjectCategory =
  | 'StateSlot'
  | 'CollectionRow'
  | 'ComputedCache'
  | 'ViewVNode'
  | 'WireRouteBuffer'
  | 'StyleToken'
  | 'ProofAST'
  | 'DataSourceCache'
  | 'CoWPrototype';

export interface HeapObjectRecord {
  objectId: string;
  label: string;
  category: HeapObjectCategory;
  moduleId: string;
  moduleName: string;
  nodeId?: string;
  nodeKind?: NodeKind;
  shallowBytes: number;
  retainedBytes: number;
  cowSharedBytes: number;
  generation: 'Gen0' | 'Gen1' | 'Gen2' | 'LOH';
  retainedByIds: string[];
  retainsIds: string[];
}

export interface DominatorTreeEntry {
  objectId: string;
  label: string;
  category: HeapObjectCategory;
  moduleName: string;
  nodeId?: string;
  shallowBytes: number;
  retainedBytes: number;
  retainedPct: number;
  childCount: number;
  children: DominatorTreeEntry[];
}

export interface RetentionPath {
  targetObjectId: string;
  targetLabel: string;
  retainedBytes: number;
  hops: Array<{ objectId: string; label: string; edgeLabel: string }>;
}

export type MemoryInspectionRuleId = 'MEM001' | 'MEM002' | 'MEM003' | 'MEM004' | 'MEM005';

export interface MemoryInspectionFinding {
  id: string;
  ruleId: MemoryInspectionRuleId;
  severity: 'error' | 'warning' | 'info';
  title: string;
  moduleId: string;
  moduleName: string;
  nodeId?: string;
  nodeName?: string;
  wastedBytes: number;
  detail: string;
  suggestion: string;
  canAutoFix: boolean;
}

export interface DotMemorySnapshot {
  id: string;
  label: string;
  capturedAt: number;
  graphTitle: string;
  totalShallowBytes: number;
  totalRetainedBytes: number;
  totalCowSavedBytes: number;
  cowDeduplicationPct: number;
  objectCount: number;
  genBreakdown: Record<'Gen0' | 'Gen1' | 'Gen2' | 'LOH', number>;
  categorySummary: Array<{
    category: HeapObjectCategory;
    count: number;
    shallowBytes: number;
    retainedBytes: number;
    cowSharedBytes: number;
  }>;
  objects: HeapObjectRecord[];
  dominators: DominatorTreeEntry[];
  inspections: MemoryInspectionFinding[];
  perNodeMemory: Record<string, { shallowBytes: number; retainedBytes: number; pressure: 'heavy' | 'moderate' | 'light' }>;
}

export interface DotMemorySnapshotDiff {
  beforeId: string;
  beforeLabel: string;
  afterId: string;
  afterLabel: string;
  totalByteDelta: number;
  newObjectCount: number;
  survivedObjectCount: number;
  deadObjectCount: number;
  categoryDeltas: Array<{
    category: HeapObjectCategory;
    newCount: number;
    survivedCount: number;
    deadCount: number;
    beforeBytes: number;
    afterBytes: number;
    deltaBytes: number;
  }>;
  topGrowingObjects: Array<{
    objectId: string;
    label: string;
    category: HeapObjectCategory;
    nodeId?: string;
    status: 'new' | 'grown';
    deltaBytes: number;
  }>;
}
