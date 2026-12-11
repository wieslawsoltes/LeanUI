import { createDefaultNode } from '../graph/operations.js';
import { getAllModules } from '../solution/index.js';
import type { GraphNode, LeanUISolution, RuntimeStateMap, SpecGraph } from '../types.js';
import { cloneGraph, sanitizeIdent, uid } from '../utils.js';
import type {
  DominatorTreeEntry,
  DotMemorySnapshot,
  DotMemorySnapshotDiff,
  HeapObjectCategory,
  HeapObjectRecord,
  MemoryInspectionFinding,
  RetentionPath
} from './types.js';

/* ============================================================================
 * JETBRAINS dotMemory ENGINE:
 * - Managed / Graph Object Allocation Graph (Shallow, Retained, Rule 8 CoW)
 * - Dominator Tree (Biggest Retained Objects)
 * - Shortest Retention Paths to GC Root
 * - Snapshot Comparison (New / Survived / Dead Objects & Byte Deltas)
 * - Automatic Memory Leak & Traffic Inspections (MEM001–MEM005) + Auto-Fix
 * ========================================================================== */

function estimateValueBytes(val: unknown): number {
  if (val === null || val === undefined) return 8;
  if (typeof val === 'number' || typeof val === 'boolean') return 16;
  if (typeof val === 'string') return 48 + val.length * 2;
  if (Array.isArray(val)) {
    return 64 + val.reduce((s, item) => s + estimateValueBytes(item), 0);
  }
  if (typeof val === 'object') {
    return (
      64 +
      Object.entries(val as Record<string, unknown>).reduce(
        (s, [k, v]) => s + 32 + k.length * 2 + estimateValueBytes(v),
        0
      )
    );
  }
  return 32;
}

function classifyNodeHeap(node: GraphNode, runtimeState: RuntimeStateMap): {
  category: HeapObjectCategory;
  shallowBytes: number;
  cowSharedBytes: number;
  generation: 'Gen0' | 'Gen1' | 'Gen2' | 'LOH';
} {
  const jsonBytes = JSON.stringify(node).length * 2;
  const liveVal = runtimeState[node.name];
  const liveBytes = liveVal !== undefined ? estimateValueBytes(liveVal) : 0;

  if (node.kind === 'state') {
    return {
      category: 'StateSlot',
      shallowBytes: 256 + jsonBytes + liveBytes,
      cowSharedBytes: 192,
      generation: 'Gen2'
    };
  }
  if (node.kind === 'collection') {
    const rows = (node as { initialRows?: unknown[] }).initialRows ?? [];
    const bytes = 512 + jsonBytes + Math.max(liveBytes, estimateValueBytes(rows));
    return {
      category: 'CollectionRow',
      shallowBytes: bytes,
      cowSharedBytes: Math.round(bytes * 0.68),
      generation: bytes > 16384 ? 'LOH' : 'Gen2'
    };
  }
  if (node.kind === 'datasource' || node.kind === 'custom_datasource' || node.kind === 'data_query') {
    const rows = (node as { seedRows?: unknown[] }).seedRows ?? [];
    const bytes = 1024 + jsonBytes + Math.max(liveBytes, estimateValueBytes(rows));
    return {
      category: 'DataSourceCache',
      shallowBytes: bytes,
      cowSharedBytes: Math.round(bytes * 0.55),
      generation: bytes > 16384 ? 'LOH' : 'Gen1'
    };
  }
  if (node.kind === 'computed' || node.kind === 'predicate' || node.kind === 'action') {
    return {
      category: 'ComputedCache',
      shallowBytes: 384 + jsonBytes,
      cowSharedBytes: 256,
      generation: 'Gen0'
    };
  }
  if (node.kind === 'style') {
    return {
      category: 'StyleToken',
      shallowBytes: 320 + jsonBytes,
      cowSharedBytes: 1024, // Shared across all bound views via Rule 8 CoW
      generation: 'Gen2'
    };
  }
  if (node.kind === 'invariant' || node.kind === 'proof_rule' || node.kind.startsWith('lean_')) {
    return {
      category: 'ProofAST',
      shallowBytes: 640 + jsonBytes,
      cowSharedBytes: 320,
      generation: 'Gen2'
    };
  }
  if (node.category === 'view') {
    const heavy = node.kind === 'viewport_3d' || node.kind === 'table' || node.kind === 'chart';
    const bytes = (heavy ? 4096 : 896) + jsonBytes;
    return {
      category: 'ViewVNode',
      shallowBytes: bytes,
      cowSharedBytes: Math.round(bytes * 0.72),
      generation: heavy ? 'Gen1' : 'Gen0'
    };
  }
  return {
    category: 'CoWPrototype',
    shallowBytes: 320 + jsonBytes,
    cowSharedBytes: 512,
    generation: 'Gen1'
  };
}

export function captureDotMemorySnapshot(
  solution: LeanUISolution,
  activeGraph: SpecGraph,
  opts?: {
    label?: string;
    runtimeState?: RuntimeStateMap;
  }
): DotMemorySnapshot {
  const runtimeState = opts?.runtimeState || {};
  const label = opts?.label?.trim() || `Snapshot (${new Date().toLocaleTimeString()})`;
  const allMods = getAllModules(solution).map((e) => e.module);
  const targets = allMods.length > 0 ? allMods : [{ id: 'active', name: activeGraph.title || 'ActiveModule', graph: activeGraph }];

  const objects: HeapObjectRecord[] = [];
  const objById = new Map<string, HeapObjectRecord>();

  // Synthetic GC Root
  const rootObj: HeapObjectRecord = {
    objectId: 'gc_root::solution',
    label: `GC Root :: ${solution.name || 'LeanUI Solution'}`,
    category: 'CoWPrototype',
    moduleId: 'solution',
    moduleName: solution.name || 'LeanUI Solution',
    shallowBytes: 1024,
    retainedBytes: 0,
    cowSharedBytes: 0,
    generation: 'Gen2',
    retainedByIds: [],
    retainsIds: []
  };
  objects.push(rootObj);
  objById.set(rootObj.objectId, rootObj);

  const perNodeMemory: DotMemorySnapshot['perNodeMemory'] = {};

  for (const mod of targets) {
    const isAct = mod.id === solution.activeModuleId || targets.length === 1;
    const g = isAct ? activeGraph : mod.graph;
    const modObjId = `mod::${mod.id}`;
    const modObj: HeapObjectRecord = {
      objectId: modObjId,
      label: `Module :: ${mod.name}`,
      category: 'CoWPrototype',
      moduleId: mod.id,
      moduleName: mod.name,
      shallowBytes: 512 + g.nodes.length * 48,
      retainedBytes: 0,
      cowSharedBytes: g.nodes.length * 128,
      generation: 'Gen2',
      retainedByIds: [rootObj.objectId],
      retainsIds: []
    };
    rootObj.retainsIds.push(modObjId);
    objects.push(modObj);
    objById.set(modObjId, modObj);

    const nodeObjId = (nid: string) => `${mod.id}::${nid}`;

    for (const node of g.nodes) {
      const cls = classifyNodeHeap(node, isAct ? runtimeState : {});
      const oid = nodeObjId(node.id);
      const rec: HeapObjectRecord = {
        objectId: oid,
        label: `${node.name} (${node.kind})`,
        category: cls.category,
        moduleId: mod.id,
        moduleName: mod.name,
        nodeId: node.id,
        nodeKind: node.kind,
        shallowBytes: cls.shallowBytes,
        retainedBytes: cls.shallowBytes,
        cowSharedBytes: cls.cowSharedBytes,
        generation: cls.generation,
        retainedByIds: [modObjId],
        retainsIds: []
      };
      modObj.retainsIds.push(oid);
      objects.push(rec);
      objById.set(oid, rec);
    }

    // Wire route buffer object per module + cross-node retention edges
    const wireBufId = `${mod.id}::wires`;
    const wireBytes = Math.max(128, g.edges.length * 288);
    const wireRec: HeapObjectRecord = {
      objectId: wireBufId,
      label: `WireRouteBuffer (${g.edges.length} wires)`,
      category: 'WireRouteBuffer',
      moduleId: mod.id,
      moduleName: mod.name,
      shallowBytes: wireBytes,
      retainedBytes: wireBytes,
      cowSharedBytes: Math.round(wireBytes * 0.45),
      generation: 'Gen1',
      retainedByIds: [modObjId],
      retainsIds: []
    };
    modObj.retainsIds.push(wireBufId);
    objects.push(wireRec);
    objById.set(wireBufId, wireRec);

    for (const e of g.edges) {
      const fromRec = objById.get(nodeObjId(e.fromNode));
      const toRec = objById.get(nodeObjId(e.toNode));
      if (fromRec && toRec) {
        if (!fromRec.retainsIds.includes(toRec.objectId)) fromRec.retainsIds.push(toRec.objectId);
        if (!toRec.retainedByIds.includes(fromRec.objectId)) toRec.retainedByIds.push(fromRec.objectId);
      }
    }

    // Compute retained bytes per node (shallow + dominated children)
    for (const node of g.nodes) {
      const rec = objById.get(nodeObjId(node.id));
      if (!rec) continue;
      let retained = rec.shallowBytes;
      for (const childId of rec.retainsIds) {
        const ch = objById.get(childId);
        if (ch && ch.retainedByIds.length <= 2) {
          retained += Math.round(ch.shallowBytes * 0.5);
        }
      }
      rec.retainedBytes = retained;
      if (isAct) {
        perNodeMemory[node.id] = {
          shallowBytes: rec.shallowBytes,
          retainedBytes: rec.retainedBytes,
          pressure: rec.retainedBytes >= 3200 ? 'heavy' : rec.retainedBytes >= 1400 ? 'moderate' : 'light'
        };
      }
    }

    modObj.retainedBytes =
      modObj.shallowBytes +
      modObj.retainsIds.reduce((s, cid) => s + (objById.get(cid)?.shallowBytes ?? 0), 0);
  }

  const totalShallowBytes = objects.reduce((s, o) => s + o.shallowBytes, 0);
  const totalCowSavedBytes = objects.reduce((s, o) => s + o.cowSharedBytes, 0);
  rootObj.retainedBytes = totalShallowBytes;
  const cowDeduplicationPct =
    totalShallowBytes + totalCowSavedBytes > 0
      ? Math.round((totalCowSavedBytes / (totalShallowBytes + totalCowSavedBytes)) * 100)
      : 0;

  const genBreakdown: DotMemorySnapshot['genBreakdown'] = { Gen0: 0, Gen1: 0, Gen2: 0, LOH: 0 };
  const catMap = new Map<
    HeapObjectCategory,
    { category: HeapObjectCategory; count: number; shallowBytes: number; retainedBytes: number; cowSharedBytes: number }
  >();
  for (const o of objects) {
    genBreakdown[o.generation] += o.shallowBytes;
    const cur = catMap.get(o.category) || {
      category: o.category,
      count: 0,
      shallowBytes: 0,
      retainedBytes: 0,
      cowSharedBytes: 0
    };
    cur.count += 1;
    cur.shallowBytes += o.shallowBytes;
    cur.retainedBytes += o.retainedBytes;
    cur.cowSharedBytes += o.cowSharedBytes;
    catMap.set(o.category, cur);
  }

  const categorySummary = [...catMap.values()].sort((a, b) => b.shallowBytes - a.shallowBytes);

  // Build Dominator Tree (Modules -> Top Retained Objects per Module)
  const dominators: DominatorTreeEntry[] = rootObj.retainsIds
    .map((mid) => objById.get(mid))
    .filter((m): m is HeapObjectRecord => Boolean(m))
    .sort((a, b) => b.retainedBytes - a.retainedBytes)
    .map((modObj) => {
      const children = modObj.retainsIds
        .map((cid) => objById.get(cid))
        .filter((c): c is HeapObjectRecord => Boolean(c))
        .sort((a, b) => b.retainedBytes - a.retainedBytes)
        .slice(0, 8)
        .map((ch) => ({
          objectId: ch.objectId,
          label: ch.label,
          category: ch.category,
          moduleName: ch.moduleName,
          nodeId: ch.nodeId,
          shallowBytes: ch.shallowBytes,
          retainedBytes: ch.retainedBytes,
          retainedPct: Number(((ch.retainedBytes / Math.max(1, totalShallowBytes)) * 100).toFixed(1)),
          childCount: ch.retainsIds.length,
          children: []
        }));
      return {
        objectId: modObj.objectId,
        label: modObj.label,
        category: modObj.category,
        moduleName: modObj.moduleName,
        shallowBytes: modObj.shallowBytes,
        retainedBytes: modObj.retainedBytes,
        retainedPct: Number(((modObj.retainedBytes / Math.max(1, totalShallowBytes)) * 100).toFixed(1)),
        childCount: modObj.retainsIds.length,
        children
      };
    });

  const inspections = runDotMemoryInspections(solution, activeGraph, runtimeState);

  return {
    id: uid('msnap'),
    label,
    capturedAt: Date.now(),
    graphTitle: activeGraph.title || 'ActiveModule',
    totalShallowBytes,
    totalRetainedBytes: totalShallowBytes,
    totalCowSavedBytes,
    cowDeduplicationPct,
    objectCount: objects.length,
    genBreakdown,
    categorySummary,
    objects,
    dominators,
    inspections,
    perNodeMemory
  };
}

export function findShortestRetentionPath(snapshot: DotMemorySnapshot, targetObjectId: string): RetentionPath | null {
  const byId = new Map(snapshot.objects.map((o) => [o.objectId, o]));
  const target = byId.get(targetObjectId) ?? snapshot.objects.find((o) => o.nodeId === targetObjectId);
  if (!target) return null;

  // BFS upward along retainedByIds to gc_root::solution
  const rootId = 'gc_root::solution';
  const queue: Array<{ id: string; trail: Array<{ objectId: string; label: string; edgeLabel: string }> }> = [
    { id: target.objectId, trail: [{ objectId: target.objectId, label: target.label, edgeLabel: 'target' }] }
  ];
  const visited = new Set<string>([target.objectId]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.id === rootId) {
      return {
        targetObjectId: target.objectId,
        targetLabel: target.label,
        retainedBytes: target.retainedBytes,
        hops: [...cur.trail].reverse()
      };
    }
    const obj = byId.get(cur.id);
    if (!obj) continue;
    for (const parentId of obj.retainedByIds) {
      if (visited.has(parentId)) continue;
      visited.add(parentId);
      const parentObj = byId.get(parentId);
      if (!parentObj) continue;
      const edgeLabel = parentId === rootId ? 'owns module' : parentId.startsWith('mod::') ? 'contains node' : 'wires to';
      queue.push({
        id: parentId,
        trail: [...cur.trail, { objectId: parentObj.objectId, label: parentObj.label, edgeLabel }]
      });
    }
  }

  return {
    targetObjectId: target.objectId,
    targetLabel: target.label,
    retainedBytes: target.retainedBytes,
    hops: [
      { objectId: rootId, label: 'GC Root', edgeLabel: 'retains' },
      { objectId: target.objectId, label: target.label, edgeLabel: 'target' }
    ]
  };
}

export function compareDotMemorySnapshots(
  before: DotMemorySnapshot,
  after: DotMemorySnapshot
): DotMemorySnapshotDiff {
  const beforeById = new Map(before.objects.map((o) => [o.objectId, o]));
  const afterById = new Map(after.objects.map((o) => [o.objectId, o]));

  let newObjectCount = 0;
  let survivedObjectCount = 0;
  let deadObjectCount = 0;

  const catDeltaMap = new Map<
    HeapObjectCategory,
    {
      category: HeapObjectCategory;
      newCount: number;
      survivedCount: number;
      deadCount: number;
      beforeBytes: number;
      afterBytes: number;
      deltaBytes: number;
    }
  >();
  const ensureCat = (cat: HeapObjectCategory) => {
    let row = catDeltaMap.get(cat);
    if (!row) {
      row = { category: cat, newCount: 0, survivedCount: 0, deadCount: 0, beforeBytes: 0, afterBytes: 0, deltaBytes: 0 };
      catDeltaMap.set(cat, row);
    }
    return row;
  };

  const topGrowing: DotMemorySnapshotDiff['topGrowingObjects'] = [];

  for (const obj of after.objects) {
    const prev = beforeById.get(obj.objectId);
    const cat = ensureCat(obj.category);
    cat.afterBytes += obj.shallowBytes;
    if (!prev) {
      newObjectCount++;
      cat.newCount++;
      topGrowing.push({
        objectId: obj.objectId,
        label: obj.label,
        category: obj.category,
        nodeId: obj.nodeId,
        status: 'new',
        deltaBytes: obj.shallowBytes
      });
    } else {
      survivedObjectCount++;
      cat.survivedCount++;
      const d = obj.shallowBytes - prev.shallowBytes;
      if (d > 0) {
        topGrowing.push({
          objectId: obj.objectId,
          label: obj.label,
          category: obj.category,
          nodeId: obj.nodeId,
          status: 'grown',
          deltaBytes: d
        });
      }
    }
  }

  for (const prev of before.objects) {
    const cat = ensureCat(prev.category);
    cat.beforeBytes += prev.shallowBytes;
    if (!afterById.has(prev.objectId)) {
      deadObjectCount++;
      cat.deadCount++;
    }
  }

  for (const row of catDeltaMap.values()) {
    row.deltaBytes = row.afterBytes - row.beforeBytes;
  }

  topGrowing.sort((a, b) => b.deltaBytes - a.deltaBytes);

  return {
    beforeId: before.id,
    beforeLabel: before.label,
    afterId: after.id,
    afterLabel: after.label,
    totalByteDelta: after.totalShallowBytes - before.totalShallowBytes,
    newObjectCount,
    survivedObjectCount,
    deadObjectCount,
    categoryDeltas: [...catDeltaMap.values()].sort((a, b) => Math.abs(b.deltaBytes) - Math.abs(a.deltaBytes)),
    topGrowingObjects: topGrowing.slice(0, 12)
  };
}

/* ============================================================================
 * JETBRAINS dotMemory AUTOMATIC INSPECTIONS (MEM001–MEM005) & AUTO-FIX
 * ========================================================================== */

export function runDotMemoryInspections(
  solution: LeanUISolution,
  activeGraph: SpecGraph,
  runtimeState: RuntimeStateMap = {}
): MemoryInspectionFinding[] {
  const findings: MemoryInspectionFinding[] = [];
  const modId = solution.activeModuleId || 'active';
  const modName = activeGraph.title || 'ActiveModule';
  const degree = new Map<string, number>();
  const outMap = new Map<string, number>();

  for (const e of activeGraph.edges) {
    degree.set(e.fromNode, (degree.get(e.fromNode) || 0) + 1);
    degree.set(e.toNode, (degree.get(e.toNode) || 0) + 1);
    outMap.set(e.fromNode, (outMap.get(e.fromNode) || 0) + 1);
  }

  // MEM001: Unbounded Collection Growth
  for (const n of activeGraph.nodes) {
    if (n.kind === 'collection') {
      const guarded = activeGraph.nodes.some(
        (inv) => (inv.kind === 'invariant' || inv.kind === 'proof_rule') && String((inv as { expr?: string }).expr || '').includes(n.name)
      );
      if (!guarded) {
        findings.push({
          id: uid('mem'),
          ruleId: 'MEM001',
          severity: 'warning',
          title: `Unbounded Collection '${n.name}'`,
          moduleId: modId,
          moduleName: modName,
          nodeId: n.id,
          nodeName: n.name,
          wastedBytes: 4096,
          detail: `Collection '${n.name}' has no upper-bound invariant, risking monotonic heap growth.`,
          suggestion: `Add an invariant capping '${n.name}.length <= 500' or trim old rows.`,
          canAutoFix: false
        });
      }
    }
  }

  // MEM002: Unshared View Styling (missing Rule 8 CoW StyleToken)
  const unstyledViews = activeGraph.nodes.filter(
    (n) =>
      n.category === 'view' &&
      !activeGraph.edges.some((e) => e.toNode === n.id && e.toPort === 'style')
  );
  if (unstyledViews.length >= 3) {
    findings.push({
      id: uid('mem'),
      ruleId: 'MEM002',
      severity: 'info',
      title: `${unstyledViews.length} View nodes without shared CoW StyleToken`,
      moduleId: modId,
      moduleName: modName,
      nodeId: unstyledViews[0].id,
      nodeName: unstyledViews[0].name,
      wastedBytes: unstyledViews.length * 384,
      detail: `${unstyledViews.length} View nodes allocate separate style descriptors instead of sharing a Rule 8 Copy-on-Write StyleToken.`,
      suggestion: 'Auto-extract a shared monochrome StyleToken wired to unbound views.',
      canAutoFix: true
    });
  }

  // MEM003: Dead / Orphan Retained Nodes (Memory Leak)
  for (const n of activeGraph.nodes) {
    if ((degree.get(n.id) || 0) === 0 && n.kind !== 'container' && n.kind !== 'lean_theorem') {
      findings.push({
        id: uid('mem'),
        ruleId: 'MEM003',
        severity: 'warning',
        title: `Leaked / Unreferenced Node '${n.name}'`,
        moduleId: modId,
        moduleName: modName,
        nodeId: n.id,
        nodeName: n.name,
        wastedBytes: 640 + JSON.stringify(n).length * 2,
        detail: `'${n.name}' (${n.kind}) has 0 incoming and 0 outgoing wires yet remains retained in the module heap.`,
        suggestion: 'Wire this node into your ViewModel/View or prune it cleanly to reclaim memory.',
        canAutoFix: true
      });
    }
  }

  // MEM004: High-Traffic Fan-Out Node (Transient Allocation Pressure)
  for (const n of activeGraph.nodes) {
    const outs = outMap.get(n.id) || 0;
    if (outs >= 5) {
      findings.push({
        id: uid('mem'),
        ruleId: 'MEM004',
        severity: 'info',
        title: `High-Traffic Allocation Fan-Out on '${n.name}' (${outs} sinks)`,
        moduleId: modId,
        moduleName: modName,
        nodeId: n.id,
        nodeName: n.name,
        wastedBytes: outs * 256,
        detail: `'${n.name}' fans out to ${outs} downstream nodes, amplifying per-frame evaluation traffic.`,
        suggestion: 'Consolidate derived expressions into a memoized Computed node or Sub-Program.',
        canAutoFix: false
      });
    }
  }

  // MEM005: Large Runtime State / Unpaginated DataSource Cache
  for (const [k, v] of Object.entries(runtimeState)) {
    const bytes = estimateValueBytes(v);
    if (bytes > 8192) {
      findings.push({
        id: uid('mem'),
        ruleId: 'MEM005',
        severity: 'warning',
        title: `Large Live State Payload '${k}' (${(bytes / 1024).toFixed(1)} KB)`,
        moduleId: modId,
        moduleName: modName,
        wastedBytes: bytes,
        detail: `Runtime state key '${k}' retains ${(bytes / 1024).toFixed(1)} KB in Gen2/LOH.`,
        suggestion: 'Paginate or slice rows via DataQuery before binding to UI.',
        canAutoFix: false
      });
    }
  }

  return findings;
}

export function applyDotMemoryAutoFix(
  graph: SpecGraph,
  finding: MemoryInspectionFinding
): { graph: SpecGraph; summary: string; reclaimedBytes: number } {
  const next = cloneGraph(graph);

  if (finding.ruleId === 'MEM002') {
    const maxX = next.nodes.reduce((m, n) => Math.max(m, n.x), 80);
    const tok = createDefaultNode('style', next.nodes.length, Math.min(maxX + 240, 1180), 80);
    tok.name = sanitizeIdent('SharedCoWStyle');
    Object.assign(tok, { bgHex: '#ffffff', fgHex: '#18181b', borderHex: '#d4d4d8' });
    next.nodes.push(tok);
    let wired = 0;
    for (const v of next.nodes) {
      if (v.category === 'view' && !next.edges.some((e) => e.toNode === v.id && e.toPort === 'style')) {
        next.edges.push({ id: uid('edge'), fromNode: tok.id, fromPort: 'style', toNode: v.id, toPort: 'style' });
        wired++;
      }
    }
    return {
      graph: next,
      summary: `Promoted shared Rule 8 CoW StyleToken '${tok.name}' across ${wired} View node(s)`,
      reclaimedBytes: wired * 384
    };
  }

  if (finding.ruleId === 'MEM003' && finding.nodeId) {
    next.nodes = next.nodes.filter((n) => n.id !== finding.nodeId);
    next.edges = next.edges.filter((e) => e.fromNode !== finding.nodeId && e.toNode !== finding.nodeId);
    return {
      graph: next,
      summary: `Pruned leaked unreferenced node '${finding.nodeName || finding.nodeId}'`,
      reclaimedBytes: finding.wastedBytes
    };
  }

  return {
    graph: next,
    summary: 'Inspection requires manual architectural review.',
    reclaimedBytes: 0
  };
}
