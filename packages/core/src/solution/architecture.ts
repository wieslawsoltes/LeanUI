import { ExprEngine } from '../expr/index.js';
import {
  advanceStateMachine,
  applyActionToState,
  computeInitialStateMap,
  evaluateFullEnv,
  getCollectionSchemas,
  getLeanDefFunctions,
  getNodesByKind
} from '../graph/index.js';
import type {
  ArchitectureLayoutMode,
  LeanUIModule,
  LeanUIProject,
  LeanUISolution,
  ModuleKind,
  RouteTransitionKind,
  RuntimeStateMap,
  WorkflowLink,
  WorkflowLinkKind
} from '../types.js';
import { findModuleInSolution, getAllModules } from './index.js';
import { getSolutionGraphIndex } from './scale-index.js';

export type ArchLayerRole = 'viewmodel' | 'component' | 'view';

export interface ArchPortDef {
  id: string;
  symbol: string;
  label: string;
  dir: 'in' | 'out';
  channel: 'navigate' | 'event' | 'state_sync' | 'dependency';
  typeBadge?: string;
}

export interface ModuleArchSummary {
  moduleId: string;
  projectId: string;
  name: string;
  kind: ModuleKind;
  layer: ArchLayerRole;
  folder: string;
  inputs: ArchPortDef[];
  outputs: ArchPortDef[];
  stateNames: string[];
  computedNames: string[];
  actionNames: string[];
  fsmNames: string[];
  invariantCount: number;
  viewCount: number;
  totalNodes: number;
  /** All valid output port symbols for contract checking & dropdowns. */
  exportSymbols: string[];
  /** All valid input port symbols for contract checking & dropdowns. */
  importSymbols: string[];
}

export interface ArchLayoutFrame {
  id: string;
  label: string;
  subtitle: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ArchLayoutResult {
  mode: ArchitectureLayoutMode;
  positions: Record<string, { x: number; y: number }>;
  frames: ArchLayoutFrame[];
}

export interface ProjectClusterNode {
  projectId: string;
  name: string;
  namespace: string;
  color: string;
  x: number;
  y: number;
  moduleCount: number;
  viewCount: number;
  vmCount: number;
  templateCount: number;
  proofCount: number;
}

export interface ProjectClusterEdge {
  fromProjectId: string;
  toProjectId: string;
  count: number;
  kinds: Record<WorkflowLinkKind, number>;
}

export interface BrokenWorkflowPort {
  linkId: string;
  label: string;
  side: 'from' | 'to';
  moduleId: string;
  moduleName: string;
  port: string;
}

export interface SolutionArchitectureAnalysis {
  entryModuleId: string | null;
  totalModules: number;
  viewLayerCount: number;
  componentLayerCount: number;
  viewModelLayerCount: number;
  totalWorkflows: number;
  linkCountsByKind: Record<WorkflowLinkKind, number>;
  reachableModuleIds: string[];
  unreachableViewIds: string[];
  deadEndViewIds: string[];
  sharedViewModelIds: string[];
  brokenPortLinks: BrokenWorkflowPort[];
}

export interface SolutionSimulationHop {
  linkId: string;
  kind: WorkflowLinkKind;
  fromModuleId: string;
  fromModuleName: string;
  toModuleId: string;
  toModuleName: string;
  label: string;
  detail: string;
  transition?: RouteTransitionKind;
}

export interface SolutionSimulationStepResult {
  sourceModuleId: string;
  actionName: string;
  updatedModuleIds: string[];
  firedLinkIds: string[];
  navigatedToModuleId: string | null;
  activeTransition: RouteTransitionKind;
  hops: SolutionSimulationHop[];
}

export const ARCH_NODE_WIDTH = 268;
export const ARCH_NODE_HEIGHT = 178;

const GENERIC_PORTS = new Set(['input', 'output', 'route_in', 'import_in', 'nav', 'any', '']);

export function classifyModuleLayer(kind: ModuleKind): ArchLayerRole {
  if (kind === 'viewmodel' || kind === 'proof' || kind === 'data' || kind === 'domain' || kind === 'service') return 'viewmodel';
  if (kind === 'component' || kind === 'control_template' || kind === 'design') return 'component';
  return 'view';
}

/** Extract macro-level typed input/output ports and architectural metrics from any View or ViewModel module. */
export function extractModuleArchSummary(module: LeanUIModule, projectId = module.projectId): ModuleArchSummary {
  const nodes = module.graph.nodes;
  const states = getNodesByKind(nodes, 'state');
  const collections = getNodesByKind(nodes, 'collection');
  const dataSources = getNodesByKind(nodes, 'datasource');
  const domainEntities = getNodesByKind(nodes, 'domain_entity');
  const dbMappings = getNodesByKind(nodes, 'db_mapping');
  const serviceContracts = getNodesByKind(nodes, 'service_contract');
  const serviceClasses = getNodesByKind(nodes, 'service_class');
  const diContainers = getNodesByKind(nodes, 'di_container');
  const mockServices = getNodesByKind(nodes, 'mock_service');
  const computeds = getNodesByKind(nodes, 'computed');
  const predicates = getNodesByKind(nodes, 'predicate');
  const actions = getNodesByKind(nodes, 'action');
  const fsms = getNodesByKind(nodes, 'state_machine');
  const invariants = getNodesByKind(nodes, 'invariant');
  const viewNodes = nodes.filter((n) => n.category === 'view');

  const layer = classifyModuleLayer(module.kind);
  const inputs: ArchPortDef[] = [];
  const outputs: ArchPortDef[] = [];

  if (layer !== 'viewmodel') {
    inputs.push({
      id: 'route_in',
      symbol: 'input',
      label: 'Route In',
      dir: 'in',
      channel: 'navigate',
      typeBadge: 'Screen'
    });
  }
  inputs.push({
    id: 'import_in',
    symbol: 'import_in',
    label: 'VM / Data In',
    dir: 'in',
    channel: 'dependency',
    typeBadge: 'Bind'
  });

  // Top state/collection sync inputs & outputs (keep macro cards crisp while exposing full symbols in dropdowns)
  const stateSymbols: Array<{ name: string; type: string }> = [
    ...states.map((s) => ({ name: s.name, type: s.leanType })),
    ...collections.map((c) => ({ name: c.name, type: 'List' })),
    ...dataSources.map((d) => ({ name: d.name, type: 'Rows' })),
    ...dbMappings.map((m) => ({ name: m.name, type: 'Repo' })),
    ...domainEntities.map((e) => ({ name: e.name, type: 'Entity' })),
    ...serviceContracts.map((c) => ({ name: c.interfaceName || c.name, type: 'Contract' })),
    ...serviceClasses.map((s) => ({ name: s.className || s.name, type: s.lifetime })),
    ...diContainers.map((d) => ({ name: d.containerName || d.name, type: 'IoC' })),
    ...mockServices.map((m) => ({ name: m.name, type: 'Mock' }))
  ];

  stateSymbols.slice(0, 3).forEach((s) => {
    inputs.push({
      id: `state_in:${s.name}`,
      symbol: s.name,
      label: s.name,
      dir: 'in',
      channel: 'state_sync',
      typeBadge: s.type
    });
    outputs.push({
      id: `state_out:${s.name}`,
      symbol: s.name,
      label: s.name,
      dir: 'out',
      channel: 'state_sync',
      typeBadge: s.type
    });
  });

  // Expose top computed/predicate exports (especially useful on ViewModel hubs!)
  const derivedExports = [
    ...predicates.map((p) => ({ name: p.name, type: 'Bool' })),
    ...computeds.map((c) => ({ name: c.name, type: c.leanType }))
  ];
  derivedExports.slice(0, 2).forEach((d) => {
    outputs.push({
      id: `dep_out:${d.name}`,
      symbol: d.name,
      label: d.name,
      dir: 'out',
      channel: 'dependency',
      typeBadge: d.type
    });
  });

  // Action & FSM event ports
  const actionSymbols = [...actions.map((a) => a.name), ...fsms.map((f) => f.name)];
  actionSymbols.slice(0, 3).forEach((aName) => {
    inputs.push({
      id: `event_in:${aName}`,
      symbol: aName,
      label: aName,
      dir: 'in',
      channel: 'event',
      typeBadge: 'Event'
    });
    outputs.push({
      id: `action_out:${aName}`,
      symbol: aName,
      label: aName,
      dir: 'out',
      channel: layer === 'viewmodel' ? 'event' : 'navigate',
      typeBadge: 'Action'
    });
  });

  if (outputs.length === 0) {
    outputs.push({
      id: 'nav_out:output',
      symbol: 'output',
      label: 'Next View',
      dir: 'out',
      channel: 'navigate',
      typeBadge: 'Route'
    });
  }

  const exportSymbols = [
    'output',
    ...stateSymbols.map((s) => s.name),
    ...derivedExports.map((d) => d.name),
    ...actionSymbols
  ];
  const importSymbols = ['input', 'route_in', 'import_in', ...stateSymbols.map((s) => s.name), ...actionSymbols];

  return {
    moduleId: module.id,
    projectId,
    name: module.name,
    kind: module.kind,
    layer,
    folder: module.folder,
    inputs,
    outputs,
    stateNames: stateSymbols.map((s) => s.name),
    computedNames: derivedExports.map((d) => d.name),
    actionNames: actions.map((a) => a.name),
    fsmNames: fsms.map((f) => f.name),
    invariantCount: invariants.length,
    viewCount: viewNodes.length,
    totalNodes: nodes.length,
    exportSymbols: [...new Set(exportSymbols)],
    importSymbols: [...new Set(importSymbols)]
  };
}

/** Auto-classify a port-to-port drag wire on the App Flow canvas into the right WorkflowLinkKind & label. */
export function classifyMacroConnection(
  fromMod: LeanUIModule,
  fromPort: ArchPortDef,
  toMod: LeanUIModule,
  toPort: ArchPortDef
): { kind: WorkflowLinkKind; fromSymbol: string; toSymbol: string; label: string; transition?: RouteTransitionKind } {
  if (toPort.id === 'route_in' || toPort.channel === 'navigate') {
    return {
      kind: 'navigate',
      fromSymbol: fromPort.symbol || 'output',
      toSymbol: 'input',
      label: fromPort.symbol && fromPort.symbol !== 'output' ? `On ${fromPort.symbol} → ${toMod.name}` : `Go to ${toMod.name}`,
      transition: 'slide'
    };
  }
  if (toPort.channel === 'event' || fromPort.id.startsWith('action_out:')) {
    return {
      kind: 'event',
      fromSymbol: fromPort.symbol || 'output',
      toSymbol: toPort.symbol || 'input',
      label: `${fromPort.symbol || 'Event'} → ${toMod.name}.${toPort.symbol || 'Action'}`
    };
  }
  if (toPort.channel === 'state_sync' && (fromPort.channel === 'state_sync' || fromPort.channel === 'dependency')) {
    return {
      kind: 'state_sync',
      fromSymbol: fromPort.symbol,
      toSymbol: toPort.symbol,
      label: `Sync ${fromPort.symbol} ⇄ ${toPort.symbol}`
    };
  }
  return {
    kind: 'dependency',
    fromSymbol: fromPort.symbol || 'output',
    toSymbol: toPort.symbol || 'import_in',
    label: `Uses ${fromMod.name}.${fromPort.symbol || 'export'}`
  };
}

/**
 * Compute deterministic macro layout coordinates for all Views & ViewModels in a Solution.
 * Supports 3 modes: `layered` (topological flow DAG), `swimlanes` (MVVM 3-tier bands), and `clusters` (C4 project frames).
 */
export function computeArchitectureLayout(
  solution: LeanUISolution,
  mode: ArchitectureLayoutMode = 'layered',
  filterProjectId = 'all'
): ArchLayoutResult {
  const all = getAllModules(solution).filter((x) => filterProjectId === 'all' || x.project.id === filterProjectId);
  const positions: Record<string, { x: number; y: number }> = {};
  const frames: ArchLayoutFrame[] = [];
  if (all.length === 0) return { mode, positions, frames };

  const colW = ARCH_NODE_WIDTH + 96;
  const rowH = ARCH_NODE_HEIGHT + 58;

  if (mode === 'swimlanes') {
    const laneDefs: Array<{ role: ArchLayerRole; title: string; subtitle: string; color: string }> = [
      {
        role: 'viewmodel',
        title: 'ViewModels, Stores, Proofs & Data Layer',
        subtitle: 'Shared domain state, invariants, formal Lean 4 proofs & relational connectors',
        color: '#8b5cf6'
      },
      {
        role: 'component',
        title: 'Components, Control Templates & Design System',
        subtitle: 'Reusable verified widgets, multi-root ControlTemplates & WCAG tokens',
        color: '#d946ef'
      },
      {
        role: 'view',
        title: 'Interactive Views, Screens & Navigation Flows',
        subtitle: 'User-facing screens, dashboards, forms & state-machine workflows',
        color: '#06b6d4'
      }
    ];

    let curY = 48;
    for (const lane of laneDefs) {
      const items = all.filter((x) => classifyModuleLayer(x.module.kind) === lane.role);
      if (items.length === 0) continue;
      const perRow = Math.max(1, Math.min(5, Math.ceil(Math.sqrt(items.length * 1.8))));
      const rowsCount = Math.ceil(items.length / perRow);
      const frameW = Math.max(620, perRow * colW + 44);
      const frameH = rowsCount * rowH + 64;

      frames.push({
        id: `lane_${lane.role}`,
        label: lane.title,
        subtitle: `${items.length} module${items.length === 1 ? '' : 's'} · ${lane.subtitle}`,
        color: lane.color,
        x: 36,
        y: curY,
        width: frameW,
        height: frameH
      });

      items.forEach(({ module }, idx) => {
        const c = idx % perRow;
        const r = Math.floor(idx / perRow);
        positions[module.id] = {
          x: 64 + c * colW,
          y: curY + 56 + r * rowH
        };
      });

      curY += frameH + 40;
    }

    return { mode, positions, frames };
  }

  if (mode === 'clusters') {
    const projects = solution.projects.filter(
      (p) => (filterProjectId === 'all' || p.id === filterProjectId) && p.modules.length > 0
    );
    let curX = 40;
    let curY = 48;
    let rowMaxH = 0;
    const maxRowWidth = 1750;

    for (const proj of projects) {
      const mods = proj.modules;
      const cols = Math.max(1, Math.min(3, Math.ceil(Math.sqrt(mods.length))));
      const rows = Math.ceil(mods.length / cols);
      const fw = cols * colW + 40;
      const fh = rows * rowH + 66;

      if (curX > 40 && curX + fw > maxRowWidth) {
        curX = 40;
        curY += rowMaxH + 48;
        rowMaxH = 0;
      }

      frames.push({
        id: `cluster_${proj.id}`,
        label: proj.name,
        subtitle: `${proj.namespace} · ${mods.length} module${mods.length === 1 ? '' : 's'}`,
        color: proj.color || '#3b82f6',
        x: curX,
        y: curY,
        width: fw,
        height: fh
      });

      mods.forEach((m, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        positions[m.id] = {
          x: curX + 26 + c * colW,
          y: curY + 56 + r * rowH
        };
      });

      curX += fw + 56;
      rowMaxH = Math.max(rowMaxH, fh);
    }

    return { mode, positions, frames };
  }

  // Default: 'layered' — Topological Sugiyama-inspired left-to-right flow DAG
  const idSet = new Set(all.map((x) => x.module.id));
  const outAdj = new Map<string, string[]>();
  const inDeg = new Map<string, number>();
  for (const { module } of all) {
    outAdj.set(module.id, []);
    inDeg.set(module.id, 0);
  }

  for (const wf of solution.workflows) {
    if (wf.fromModuleId === wf.toModuleId) continue;
    if (!idSet.has(wf.fromModuleId) || !idSet.has(wf.toModuleId)) continue;
    outAdj.get(wf.fromModuleId)!.push(wf.toModuleId);
    inDeg.set(wf.toModuleId, (inDeg.get(wf.toModuleId) ?? 0) + 1);
  }

  // Longest-path rank with cycle guard, nudging ViewModels toward column 0 and connected Screens rightward
  const rank = new Map<string, number>();
  for (const { module } of all) {
    const role = classifyModuleLayer(module.kind);
    rank.set(module.id, role === 'viewmodel' ? 0 : role === 'component' ? 1 : 1);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDeg.entries()) {
    if (deg === 0) queue.push(id);
  }
  const seen = new Set<string>();
  let head = 0;
  let guard = 0;
  while (head < queue.length && guard++ < all.length * 4) {
    const u = queue[head++]!;
    seen.add(u);
    const ru = rank.get(u) ?? 0;
    for (const v of outAdj.get(u) ?? []) {
      const nextRank = Math.min(8, Math.max(rank.get(v) ?? 0, ru + 1));
      rank.set(v, nextRank);
      const rem = (inDeg.get(v) ?? 1) - 1;
      inDeg.set(v, rem);
      if (rem <= 0 && !seen.has(v)) queue.push(v);
    }
  }

  // Group into columns
  const byCol = new Map<number, Array<{ project: LeanUIProject; module: LeanUIModule }>>();
  for (const item of all) {
    const c = rank.get(item.module.id) ?? 0;
    const list = byCol.get(c) ?? [];
    list.push(item);
    byCol.set(c, list);
  }

  const sortedCols = [...byCol.keys()].sort((a, b) => a - b);
  let visualColCursor = 0;
  sortedCols.forEach((colKey) => {
    const items = byCol.get(colKey)!;
    // Sort within column by project then name for clean visual grouping
    items.sort((a, b) => a.project.name.localeCompare(b.project.name) || a.module.name.localeCompare(b.module.name));
    // Wrap tall columns (> 6 nodes, e.g. 100-module project drill-down) into balanced 2D sub-columns
    const maxPerCol = items.length > 8 ? Math.min(10, Math.ceil(Math.sqrt(items.length))) : items.length;
    const subColsUsed = Math.max(1, Math.ceil(items.length / maxPerCol));
    items.forEach(({ module }, idx) => {
      const subCol = Math.floor(idx / maxPerCol);
      const rowIdx = idx % maxPerCol;
      positions[module.id] = {
        x: 60 + (visualColCursor + subCol) * colW,
        y: 60 + rowIdx * rowH
      };
    });
    visualColCursor += subColsUsed;
  });

  return { mode, positions, frames };
}

/**
 * Compute Macro Bird's-Eye Project Cluster Super-Nodes & aggregated inter-project edges.
 * Designed for instant 60 FPS comprehension of 100–1,200+ module Solutions at LOD 0.
 */
export function computeProjectClusterGraph(solution: LeanUISolution): {
  clusters: ProjectClusterNode[];
  edges: ProjectClusterEdge[];
} {
  const modToProj = new Map<string, string>();
  const cols = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(solution.projects.length))));
  const clusters: ProjectClusterNode[] = solution.projects.map((p, idx) => {
    for (const m of p.modules) modToProj.set(m.id, p.id);
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    return {
      projectId: p.id,
      name: p.name,
      namespace: p.namespace,
      color: p.color || '#3b82f6',
      x: 80 + c * 360,
      y: 70 + r * 240,
      moduleCount: p.modules.length,
      viewCount: p.modules.filter((m) => m.kind === 'screen' || m.kind === 'workflow').length,
      vmCount: p.modules.filter((m) => m.kind === 'viewmodel' || m.kind === 'data').length,
      templateCount: p.modules.filter((m) => m.kind === 'control_template' || m.kind === 'component' || m.kind === 'design').length,
      proofCount: p.modules.filter((m) => m.kind === 'proof').length
    };
  });

  const edgeMap = new Map<string, ProjectClusterEdge>();
  const addEdge = (fromProj: string, toProj: string, kind: WorkflowLinkKind) => {
    if (!fromProj || !toProj || fromProj === toProj) return;
    const key = `${fromProj}->${toProj}`;
    let rec = edgeMap.get(key);
    if (!rec) {
      rec = {
        fromProjectId: fromProj,
        toProjectId: toProj,
        count: 0,
        kinds: { navigate: 0, event: 0, state_sync: 0, dependency: 0 }
      };
      edgeMap.set(key, rec);
    }
    rec.count++;
    rec.kinds[kind]++;
  };

  for (const wf of solution.workflows) {
    const fp = modToProj.get(wf.fromModuleId);
    const tp = modToProj.get(wf.toModuleId);
    if (fp && tp) addEdge(fp, tp, wf.kind);
  }
  for (const p of solution.projects) {
    for (const refId of p.references) {
      addEdge(refId, p.id, 'dependency');
    }
  }

  return { clusters, edges: [...edgeMap.values()] };
}

/**
 * Compute 1-hop or 2-hop ego-network neighborhood around a focal View or ViewModel module.
 * Essential for focusing on a single user journey inside 100–1,200 module apps.
 */
export function computeNeighborhood(
  solution: LeanUISolution,
  centerModuleId: string,
  hops: 1 | 2 = 1
): { moduleIds: Set<string>; linkIds: Set<string> } {
  const idx = getSolutionGraphIndex(solution);
  const moduleIds = new Set<string>([centerModuleId]);
  const linkIds = new Set<string>();
  let frontier = new Set<string>([centerModuleId]);

  for (let step = 0; step < hops; step++) {
    const nextFrontier = new Set<string>();
    for (const curId of frontier) {
      const outs = idx.outLinks.get(curId);
      if (outs) {
        for (const wf of outs) {
          linkIds.add(wf.id);
          if (!moduleIds.has(wf.toModuleId)) {
            moduleIds.add(wf.toModuleId);
            nextFrontier.add(wf.toModuleId);
          }
        }
      }
      const ins = idx.inLinks.get(curId);
      if (ins) {
        for (const wf of ins) {
          linkIds.add(wf.id);
          if (!moduleIds.has(wf.fromModuleId)) {
            moduleIds.add(wf.fromModuleId);
            nextFrontier.add(wf.fromModuleId);
          }
        }
      }
    }
    frontier = nextFrontier;
    if (frontier.size === 0) break;
  }

  return { moduleIds, linkIds };
}

/**
 * Analyze an entire Solution's navigation reachability, orphan screens, dead-end screens,
 * shared ViewModel hubs, and broken WorkflowLink port contracts.
 * Optimized to O(V + E) via SolutionGraphIndex so 10,000+ modules analyze in ~20ms.
 */
export function analyzeSolutionArchitecture(solution: LeanUISolution): SolutionArchitectureAnalysis {
  const idx = getSolutionGraphIndex(solution);
  const all = idx.allModules;
  let viewLayerCount = 0;
  let componentLayerCount = 0;
  let viewModelLayerCount = 0;

  for (const entry of all) {
    const layer = classifyModuleLayer(entry.module.kind);
    if (layer === 'view') viewLayerCount++;
    else if (layer === 'component') componentLayerCount++;
    else viewModelLayerCount++;
  }

  const linkCountsByKind: Record<WorkflowLinkKind, number> = {
    navigate: 0,
    event: 0,
    state_sync: 0,
    dependency: 0
  };
  const brokenPortLinks: BrokenWorkflowPort[] = [];
  const vmConsumers = new Map<string, Set<string>>();
  const outNavCount = new Map<string, number>();

  for (const wf of solution.workflows) {
    linkCountsByKind[wf.kind]++;
    const fromEntry = idx.moduleById.get(wf.fromModuleId);
    const toEntry = idx.moduleById.get(wf.toModuleId);

    // Only extract full port summaries for modules actually participating in non-generic workflow port checks!
    const checkFromPort = Boolean(fromEntry && wf.fromPort && !GENERIC_PORTS.has(wf.fromPort));
    const checkToPort = Boolean(toEntry && wf.toPort && !GENERIC_PORTS.has(wf.toPort));

    if (checkFromPort && fromEntry) {
      const fromS = idx.getSummary(fromEntry.module.id)!;
      if (!fromS.exportSymbols.includes(wf.fromPort)) {
        brokenPortLinks.push({
          linkId: wf.id,
          label: wf.label,
          side: 'from',
          moduleId: fromS.moduleId,
          moduleName: fromS.name,
          port: wf.fromPort
        });
      }
    }
    if (checkToPort && toEntry) {
      const toS = idx.getSummary(toEntry.module.id)!;
      if (!toS.importSymbols.includes(wf.toPort)) {
        brokenPortLinks.push({
          linkId: wf.id,
          label: wf.label,
          side: 'to',
          moduleId: toS.moduleId,
          moduleName: toS.name,
          port: wf.toPort
        });
      }
    }

    if (wf.kind === 'navigate' || wf.kind === 'event') {
      outNavCount.set(wf.fromModuleId, (outNavCount.get(wf.fromModuleId) ?? 0) + 1);
    }

    const fromLayer = fromEntry ? classifyModuleLayer(fromEntry.module.kind) : null;
    const toLayer = toEntry ? classifyModuleLayer(toEntry.module.kind) : null;
    if (fromLayer === 'viewmodel' && toEntry && toEntry.module.id !== fromEntry!.module.id) {
      let set = vmConsumers.get(fromEntry!.module.id);
      if (!set) {
        set = new Set<string>();
        vmConsumers.set(fromEntry!.module.id, set);
      }
      set.add(toEntry.module.id);
    }
    if (toLayer === 'viewmodel' && fromEntry && fromEntry.module.id !== toEntry!.module.id) {
      let set = vmConsumers.get(toEntry!.module.id);
      if (!set) {
        set = new Set<string>();
        vmConsumers.set(toEntry!.module.id, set);
      }
      set.add(fromEntry.module.id);
    }
  }

  // Entry screen resolution: explicit entryModuleId -> activeModuleId -> first screen/workflow -> first module
  const entryModuleId =
    (solution.entryModuleId && idx.moduleById.has(solution.entryModuleId) ? solution.entryModuleId : null) ||
    (solution.activeModuleId && idx.moduleById.has(solution.activeModuleId) ? solution.activeModuleId : null) ||
    all.find((x) => x.module.kind === 'screen')?.module.id ||
    all[0]?.module.id ||
    null;

  // O(V + E) BFS reachability using pre-indexed outLinks + head pointer (zero Array.shift!)
  const reachable = new Set<string>();
  if (entryModuleId) {
    const q = [entryModuleId];
    reachable.add(entryModuleId);
    let head = 0;
    while (head < q.length) {
      const cur = q[head++]!;
      const outs = idx.outLinks.get(cur);
      if (!outs) continue;
      for (const wf of outs) {
        if (idx.moduleById.has(wf.toModuleId) && !reachable.has(wf.toModuleId)) {
          reachable.add(wf.toModuleId);
          q.push(wf.toModuleId);
        }
      }
    }
  }

  const unreachableViewIds: string[] = [];
  const deadEndViewIds: string[] = [];
  for (const { module } of all) {
    if (module.kind === 'screen') {
      if (!reachable.has(module.id)) unreachableViewIds.push(module.id);
      if ((outNavCount.get(module.id) ?? 0) === 0) deadEndViewIds.push(module.id);
    }
  }

  const sharedViewModelIds = [...vmConsumers.entries()]
    .filter(([, consumers]) => consumers.size >= 1)
    .map(([vmId]) => vmId);

  return {
    entryModuleId,
    totalModules: all.length,
    viewLayerCount,
    componentLayerCount,
    viewModelLayerCount,
    totalWorkflows: solution.workflows.length,
    linkCountsByKind,
    reachableModuleIds: [...reachable],
    unreachableViewIds,
    deadEndViewIds,
    sharedViewModelIds,
    brokenPortLinks
  };
}

/**
 * Pure, deterministic cross-module reactive workflow simulator.
 * Dispatches `actionName` on `sourceModuleId`, evaluates guard expressions on outgoing WorkflowLinks,
 * synchronizes `state_sync` fields, fires downstream `event` actions/FSMs (with cycle guard),
 * and returns the navigation target & complete hop trace for live canvas animation!
 */
export function simulateSolutionWorkflowStep(
  solution: LeanUISolution,
  runtimeStates: Map<string, RuntimeStateMap>,
  sourceModuleId: string,
  actionName: string
): SolutionSimulationStepResult {
  const updatedModuleIds = new Set<string>();
  const firedLinkIds = new Set<string>();
  const hops: SolutionSimulationHop[] = [];
  let navigatedToModuleId: string | null = null;
  let activeTransition: RouteTransitionKind = 'none';

  const ensureState = (mod: LeanUIModule): RuntimeStateMap => {
    let st = runtimeStates.get(mod.id);
    if (!st) {
      st = computeInitialStateMap(mod.graph);
      runtimeStates.set(mod.id, st);
    }
    return st;
  };

  const checkGuard = (mod: LeanUIModule, st: RuntimeStateMap, guardExpr?: string): boolean => {
    if (!guardExpr || !guardExpr.trim()) return true;
    try {
      const env = evaluateFullEnv(mod.graph, st);
      const schemas = getCollectionSchemas(mod.graph.nodes);
      const customFuncs = getLeanDefFunctions(mod.graph.nodes);
      return Boolean(ExprEngine.evaluate(ExprEngine.parse(guardExpr), env, schemas, customFuncs));
    } catch {
      return false;
    }
  };

  const propagate = (modId: string, triggeredAction: string, visited: Set<string>) => {
    const visitKey = `${modId}::${triggeredAction}`;
    if (visited.has(visitKey) || visited.size > 24) return;
    visited.add(visitKey);

    const srcFound = findModuleInSolution(solution, modId);
    if (!srcFound) return;
    const srcMod = srcFound.module;
    const srcState = ensureState(srcMod);
    const srcEnv = evaluateFullEnv(srcMod.graph, srcState);

    const outWfs = getSolutionGraphIndex(solution).outLinks.get(modId) ?? [];
    for (const wf of outWfs) {
      if (wf.toModuleId === modId) continue;
      if (!checkGuard(srcMod, srcState, wf.guardExpr)) continue;
      const dstFound = findModuleInSolution(solution, wf.toModuleId);
      if (!dstFound) continue;
      const dstMod = dstFound.module;
      const dstState = ensureState(dstMod);

      if (wf.kind === 'state_sync') {
        const srcField = wf.fromPort && wf.fromPort !== 'output' ? wf.fromPort : '';
        const dstField = wf.toPort && wf.toPort !== 'input' ? wf.toPort : srcField;
        if (srcField && dstField && srcField in srcEnv) {
          const val = srcEnv[srcField];
          const targetSt = getNodesByKind(dstMod.graph.nodes, 'state').find((s) => s.name === dstField);
          if (targetSt && dstState[dstField] !== val) {
            dstState[dstField] = val as RuntimeStateMap[string];
            updatedModuleIds.add(dstMod.id);
            firedLinkIds.add(wf.id);
            hops.push({
              linkId: wf.id,
              kind: 'state_sync',
              fromModuleId: srcMod.id,
              fromModuleName: srcMod.name,
              toModuleId: dstMod.id,
              toModuleName: dstMod.name,
              label: wf.label || `Sync ${srcField} → ${dstField}`,
              detail: `${dstField} := ${String(val)}`
            });
          } else {
            // Even if target field is a collection/summary, still animate the contract pulse when source changed
            firedLinkIds.add(wf.id);
            hops.push({
              linkId: wf.id,
              kind: 'state_sync',
              fromModuleId: srcMod.id,
              fromModuleName: srcMod.name,
              toModuleId: dstMod.id,
              toModuleName: dstMod.name,
              label: wf.label || `Sync ${srcField}`,
              detail: `${srcField} = ${String(val)}`
            });
          }
        }
      } else if (wf.kind === 'event') {
        const matchesTrigger = !wf.fromPort || wf.fromPort === 'output' || wf.fromPort === triggeredAction;
        if (!matchesTrigger) continue;
        const targetActName = wf.toPort && wf.toPort !== 'input' ? wf.toPort : '';
        const targetAct = getNodesByKind(dstMod.graph.nodes, 'action').find(
          (a) => (targetActName ? a.name === targetActName : true)
        );
        if (targetAct) {
          const nextDst = applyActionToState(dstMod.graph, targetAct, dstState);
          runtimeStates.set(dstMod.id, nextDst);
          updatedModuleIds.add(dstMod.id);
          firedLinkIds.add(wf.id);
          hops.push({
            linkId: wf.id,
            kind: 'event',
            fromModuleId: srcMod.id,
            fromModuleName: srcMod.name,
            toModuleId: dstMod.id,
            toModuleName: dstMod.name,
            label: wf.label || `Event → ${targetAct.name}`,
            detail: `Dispatched ${dstMod.name}.${targetAct.name}`
          });
          propagate(dstMod.id, targetAct.name, visited);
        } else {
          const fsm = getNodesByKind(dstMod.graph.nodes, 'state_machine')[0];
          if (fsm) {
            const nextDst = advanceStateMachine(dstMod.graph, fsm.id, dstState, targetActName || undefined);
            runtimeStates.set(dstMod.id, nextDst);
            updatedModuleIds.add(dstMod.id);
            firedLinkIds.add(wf.id);
            hops.push({
              linkId: wf.id,
              kind: 'event',
              fromModuleId: srcMod.id,
              fromModuleName: srcMod.name,
              toModuleId: dstMod.id,
              toModuleName: dstMod.name,
              label: wf.label || `FSM ${fsm.name}`,
              detail: `${fsm.name} → ${String(nextDst[fsm.name])}`
            });
          }
        }
      } else if (wf.kind === 'navigate') {
        const matchesRoute = !wf.fromPort || wf.fromPort === 'output' || wf.fromPort === triggeredAction;
        if (matchesRoute && !navigatedToModuleId) {
          navigatedToModuleId = dstMod.id;
          activeTransition = wf.transition ?? 'slide';
          firedLinkIds.add(wf.id);
          hops.push({
            linkId: wf.id,
            kind: 'navigate',
            fromModuleId: srcMod.id,
            fromModuleName: srcMod.name,
            toModuleId: dstMod.id,
            toModuleName: dstMod.name,
            label: wf.label || `Navigate → ${dstMod.name}`,
            detail: `Route → ${dstMod.name} (${activeTransition})`,
            transition: activeTransition
          });
        }
      }
    }
  };

  const srcFound = findModuleInSolution(solution, sourceModuleId);
  if (srcFound) {
    const srcMod = srcFound.module;
    const curState = ensureState(srcMod);
    const act = getNodesByKind(srcMod.graph.nodes, 'action').find((a) => a.name === actionName || a.id === actionName);
    if (act) {
      const next = applyActionToState(srcMod.graph, act, curState);
      runtimeStates.set(srcMod.id, next);
      updatedModuleIds.add(srcMod.id);
      propagate(srcMod.id, act.name, new Set());
    } else {
      const fsm = getNodesByKind(srcMod.graph.nodes, 'state_machine').find((f) => f.name === actionName || f.id === actionName);
      if (fsm) {
        const next = advanceStateMachine(srcMod.graph, fsm.id, curState);
        runtimeStates.set(srcMod.id, next);
        updatedModuleIds.add(srcMod.id);
        propagate(srcMod.id, fsm.name, new Set());
      } else {
        // Allow pure navigation trigger even when actionName === 'output'
        propagate(srcMod.id, actionName, new Set());
      }
    }
  }

  return {
    sourceModuleId,
    actionName,
    updatedModuleIds: [...updatedModuleIds],
    firedLinkIds: [...firedLinkIds],
    navigatedToModuleId,
    activeTransition,
    hops
  };
}
