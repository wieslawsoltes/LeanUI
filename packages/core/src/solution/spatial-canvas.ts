import type {
  LeanUIModule,
  LeanUIProject,
  LeanUISolution,
  ModuleKind,
  ModuleRefNode,
  SpatialCanvasCard,
  SpatialCanvasCardKind,
  SpatialCanvasDocument,
  SpatialCanvasFilterState,
  SpatialCanvasLayoutMode,
  SpatialCanvasLink,
  SpatialCanvasLinkKind,
  SpatialCanvasPanelKind
} from '../types.js';
import { cloneGraph, sanitizeIdent, uid } from '../utils.js';
import { getSolutionGraphIndex } from './scale-index.js';

export const SPATIAL_CARD_DEFAULT_SIZES: Record<SpatialCanvasCardKind, { width: number; height: number }> = {
  graph: { width: 340, height: 248 },
  preview: { width: 320, height: 290 },
  design: { width: 320, height: 250 },
  code: { width: 380, height: 276 },
  spec: { width: 360, height: 260 },
  panel: { width: 360, height: 292 },
  group: { width: 760, height: 480 },
  note: { width: 260, height: 170 }
};

export const SPATIAL_CARD_KIND_META: Record<SpatialCanvasCardKind, { label: string; shortLabel: string; color: string; icon: string }> = {
  graph: { label: 'Node Graph', shortLabel: 'Graphs', color: '#6366f1', icon: '◈' },
  preview: { label: 'Live Preview', shortLabel: 'Previews', color: '#10b981', icon: '▶' },
  design: { label: 'Design View', shortLabel: 'Design', color: '#ec4899', icon: '◫' },
  code: { label: 'Generated Code', shortLabel: 'Code', color: '#0ea5e9', icon: '</>' },
  spec: { label: 'Solution Spec', shortLabel: 'Specs', color: '#8b5cf6', icon: 'λ' },
  panel: { label: 'Studio Panel', shortLabel: 'Panels', color: '#f59e0b', icon: '⊞' },
  group: { label: 'Group Frame', shortLabel: 'Groups', color: '#64748b', icon: '▢' },
  note: { label: 'Sticky Note', shortLabel: 'Notes', color: '#eab308', icon: '✎' }
};

export const SPATIAL_PANEL_META: Record<SpatialCanvasPanelKind, { label: string; shortLabel: string; color: string; icon: string; description: string }> = {
  debug: { label: 'Omnidirectional Debugger', shortLabel: 'Debugger', color: '#f59e0b', icon: '⌖', description: 'Step-through execution path, breakpoints & live watches' },
  monitor: { label: 'State & Invariant Timeline', shortLabel: 'Timeline', color: '#06b6d4', icon: '⏱', description: 'Time-travel scrubber, state diffs & replay controls' },
  proofs: { label: 'Formal Proofs & Lean 4', shortLabel: 'Proofs', color: '#8b5cf6', icon: '✓', description: 'Live invariants, proof obligations & Lean 4 verification' },
  console: { label: 'Verification Console', shortLabel: 'Console', color: '#10b981', icon: '▤', description: 'Solution-wide diagnostics, errors & warnings' },
  inspector: { label: 'Property Inspector', shortLabel: 'Inspector', color: '#3b82f6', icon: '⚙', description: 'Live selected module/node metadata & state controls' },
  scm: { label: 'Source Control & Diff', shortLabel: 'SCM / Diff', color: '#ec4899', icon: '⎇', description: 'Changed modules, commits & visual diff launcher' },
  mcp: { label: 'AI Agent & MCP', shortLabel: 'Agent', color: '#a855f7', icon: '✦', description: 'Prompt LeanUI Agent & inspect live tool traces' },
  simulator: { label: 'Action Simulator', shortLabel: 'Simulator', color: '#14b8a6', icon: '⚡', description: 'Dispatch actions & mutate runtime state directly on canvas' }
};

export const SPATIAL_LINK_META: Record<SpatialCanvasLinkKind, { label: string; color: string; dashed?: boolean }> = {
  viewmodel_binding: { label: 'View ↔ ViewModel', color: '#8b5cf6' },
  model_data: { label: 'Model / Data', color: '#06b6d4' },
  module_dependency: { label: 'Module Dependency', color: '#3b82f6', dashed: true },
  code_projection: { label: 'Codegen Output', color: '#0ea5e9', dashed: true },
  live_preview: { label: 'Live Preview', color: '#10b981' },
  verification: { label: 'Verification / Tool', color: '#f59e0b', dashed: true },
  custom: { label: 'Semantic Link', color: '#ec4899' }
};

export const ALL_SPATIAL_CARD_KINDS: SpatialCanvasCardKind[] = [
  'graph',
  'preview',
  'design',
  'code',
  'spec',
  'panel',
  'group',
  'note'
];

export const ALL_SPATIAL_MODULE_KINDS: ModuleKind[] = [
  'screen',
  'viewmodel',
  'component',
  'control_template',
  'proof',
  'design',
  'data',
  'workflow',
  'domain',
  'service'
];

export function createDefaultSpatialCanvasFilter(): SpatialCanvasFilterState {
  return {
    scope: 'solution',
    projectIds: [],
    cardKinds: [...ALL_SPATIAL_CARD_KINDS],
    moduleKinds: [...ALL_SPATIAL_MODULE_KINDS],
    codeCategories: [],
    verificationStatus: 'all',
    searchQuery: '',
    filterMode: 'hide',
    showAutoLinks: true,
    showCustomLinks: true,
    focusSemanticNeighborhood: false
  };
}

export function normalizeSpatialCanvasDocument(raw: unknown, fallbackIndex = 1): SpatialCanvasDocument | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : uid('canvas');
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : `Canvas${fallbackIndex}`;
  const rawLayout = String(obj.layoutMode ?? 'mvvm_pipeline') as SpatialCanvasLayoutMode;
  const layoutMode: SpatialCanvasLayoutMode = (
    ['mvvm_pipeline', 'project_swimlanes', 'semantic_flow', 'compact_grid', 'radial'] as SpatialCanvasLayoutMode[]
  ).includes(rawLayout)
    ? rawLayout
    : 'mvvm_pipeline';

  const validKinds = new Set<SpatialCanvasCardKind>(ALL_SPATIAL_CARD_KINDS);
  const cards: SpatialCanvasCard[] = Array.isArray(obj.cards)
    ? obj.cards
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .map((c, idx) => {
          const kRaw = String(c.kind ?? 'graph') as SpatialCanvasCardKind;
          const kind: SpatialCanvasCardKind = validKinds.has(kRaw) ? kRaw : 'graph';
          const defSize = SPATIAL_CARD_DEFAULT_SIZES[kind];
          return {
            id: typeof c.id === 'string' && c.id.trim() ? c.id.trim() : uid('sc_card'),
            kind,
            title: typeof c.title === 'string' && c.title.trim() ? c.title.trim() : `Card ${idx + 1}`,
            ...(typeof c.subtitle === 'string' ? { subtitle: c.subtitle } : {}),
            x: typeof c.x === 'number' && Number.isFinite(c.x) ? Math.round(c.x) : 40 + (idx % 4) * 380,
            y: typeof c.y === 'number' && Number.isFinite(c.y) ? Math.round(c.y) : 40 + Math.floor(idx / 4) * 300,
            width: typeof c.width === 'number' && Number.isFinite(c.width) ? Math.max(160, Math.round(c.width)) : defSize.width,
            height: typeof c.height === 'number' && Number.isFinite(c.height) ? Math.max(96, Math.round(c.height)) : defSize.height,
            ...(typeof c.zIndex === 'number' && Number.isFinite(c.zIndex) ? { zIndex: c.zIndex } : {}),
            ...(c.collapsed === true ? { collapsed: true } : {}),
            ...(c.locked === true ? { locked: true } : {}),
            ...(c.pinned === true ? { pinned: true } : {}),
            ...(typeof c.color === 'string' && c.color.trim() ? { color: c.color.trim() } : {}),
            ...(typeof c.projectId === 'string' && c.projectId.trim() ? { projectId: c.projectId.trim() } : {}),
            ...(typeof c.moduleId === 'string' && c.moduleId.trim() ? { moduleId: c.moduleId.trim() } : {}),
            ...(typeof c.moduleKind === 'string' ? { moduleKind: c.moduleKind as ModuleKind } : {}),
            ...(typeof c.codeTarget === 'string' && c.codeTarget.trim() ? { codeTarget: c.codeTarget.trim() } : {}),
            ...(typeof c.panelKind === 'string' && c.panelKind.trim() ? { panelKind: c.panelKind.trim() as SpatialCanvasPanelKind } : {}),
            ...(typeof c.specFormat === 'string' ? { specFormat: c.specFormat as SpatialCanvasCard['specFormat'] } : {}),
            ...(typeof c.noteText === 'string' ? { noteText: c.noteText } : {}),
            ...(Array.isArray(c.tags) ? { tags: c.tags.map((t) => String(t)) } : {}),
            ...(typeof c.groupFrameId === 'string' ? { groupFrameId: c.groupFrameId } : {})
          };
        })
    : [];

  const cardIdSet = new Set(cards.map((c) => c.id));
  const validLinkKinds = new Set<SpatialCanvasLinkKind>([
    'viewmodel_binding',
    'model_data',
    'module_dependency',
    'code_projection',
    'live_preview',
    'verification',
    'custom'
  ]);
  const links: SpatialCanvasLink[] = Array.isArray(obj.links)
    ? obj.links
        .filter((l): l is Record<string, unknown> => Boolean(l && typeof l === 'object'))
        .map((l) => {
          const lk = String(l.kind ?? 'custom') as SpatialCanvasLinkKind;
          return {
            id: typeof l.id === 'string' && l.id.trim() ? l.id.trim() : uid('sc_lnk'),
            fromCardId: String(l.fromCardId ?? ''),
            toCardId: String(l.toCardId ?? ''),
            kind: validLinkKinds.has(lk) ? lk : 'custom',
            ...(typeof l.label === 'string' ? { label: l.label } : {}),
            ...(l.auto === true ? { auto: true } : {}),
            ...(typeof l.color === 'string' ? { color: l.color } : {}),
            ...(l.dashed === true ? { dashed: true } : {})
          };
        })
        .filter((l) => cardIdSet.has(l.fromCardId) && cardIdSet.has(l.toCardId) && l.fromCardId !== l.toCardId)
    : [];

  const vpRaw = obj.viewport && typeof obj.viewport === 'object' ? (obj.viewport as Record<string, unknown>) : null;
  const viewport =
    vpRaw &&
    typeof vpRaw.panX === 'number' &&
    typeof vpRaw.panY === 'number' &&
    typeof vpRaw.zoom === 'number' &&
    Number.isFinite(vpRaw.panX) &&
    Number.isFinite(vpRaw.panY) &&
    Number.isFinite(vpRaw.zoom)
      ? { panX: vpRaw.panX, panY: vpRaw.panY, zoom: Math.max(0.05, Math.min(3, vpRaw.zoom)) }
      : undefined;

  return {
    id,
    name,
    ...(typeof obj.description === 'string' ? { description: obj.description } : {}),
    ...(typeof obj.projectId === 'string' && obj.projectId.trim() ? { projectId: obj.projectId.trim() } : {}),
    folder: typeof obj.folder === 'string' && obj.folder.trim() ? obj.folder.trim() : 'Canvases',
    layoutMode,
    cards,
    links,
    ...(obj.filters && typeof obj.filters === 'object' ? { filters: cloneGraph(obj.filters) as Partial<SpatialCanvasFilterState> } : {}),
    ...(viewport ? { viewport } : {}),
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString()
  };
}

export function createEmptySpatialCanvas(
  rawName: string,
  opts: { projectId?: string; folder?: string; description?: string; layoutMode?: SpatialCanvasLayoutMode } = {}
): SpatialCanvasDocument {
  const now = new Date().toISOString();
  return {
    id: uid('canvas'),
    name: sanitizeIdent(rawName, 'ArchitectureCanvas'),
    description: opts.description,
    projectId: opts.projectId || undefined,
    folder: opts.folder || 'Canvases',
    layoutMode: opts.layoutMode || 'mvvm_pipeline',
    cards: [],
    links: [],
    filters: createDefaultSpatialCanvasFilter(),
    viewport: { panX: 48, panY: 48, zoom: 0.72 },
    createdAt: now,
    updatedAt: now
  };
}

export function findSpatialCanvasInSolution(solution: LeanUISolution, canvasId: string): SpatialCanvasDocument | null {
  return (solution.canvases ?? []).find((c) => c.id === canvasId) ?? null;
}

export function addSpatialCanvasToSolution(solution: LeanUISolution, canvas: SpatialCanvasDocument): SpatialCanvasDocument {
  if (!solution.canvases) solution.canvases = [];
  const existingNames = new Set(solution.canvases.map((c) => c.name));
  const base = sanitizeIdent(canvas.name, 'ArchitectureCanvas');
  let name = base;
  let suffix = 2;
  while (existingNames.has(name)) {
    name = `${base}${suffix++}`;
  }
  canvas.name = name;
  canvas.updatedAt = new Date().toISOString();
  solution.canvases.push(canvas);
  solution.updatedAt = canvas.updatedAt;
  return canvas;
}

export function renameSpatialCanvasInSolution(
  solution: LeanUISolution,
  canvasId: string,
  rawName: string
): SpatialCanvasDocument | null {
  const canvas = findSpatialCanvasInSolution(solution, canvasId);
  if (!canvas) return null;
  canvas.name = sanitizeIdent(rawName, canvas.name);
  canvas.updatedAt = new Date().toISOString();
  solution.updatedAt = canvas.updatedAt;
  return canvas;
}

export function duplicateSpatialCanvasInSolution(
  solution: LeanUISolution,
  canvasId: string
): SpatialCanvasDocument | null {
  const source = findSpatialCanvasInSolution(solution, canvasId);
  if (!source) return null;
  const copy = cloneGraph(source);
  copy.id = uid('canvas');
  copy.name = `${source.name}Copy`;
  copy.createdAt = new Date().toISOString();
  copy.updatedAt = copy.createdAt;
  return addSpatialCanvasToSolution(solution, copy);
}

export function deleteSpatialCanvasFromSolution(solution: LeanUISolution, canvasId: string): boolean {
  if (!solution.canvases) return false;
  const idx = solution.canvases.findIndex((c) => c.id === canvasId);
  if (idx === -1) return false;
  solution.canvases.splice(idx, 1);
  solution.updatedAt = new Date().toISOString();
  return true;
}

export interface SpatialCanvasWizardConfig {
  name: string;
  description?: string;
  /** Owning project ID in Solution tree (undefined = Solution root). */
  ownerProjectId?: string;
  folder?: string;
  /** Which projects to populate from (empty or includeAllProjects=true => entire solution). */
  projectIds?: string[];
  /** Explicit module IDs to populate from (overrides project/role filter when non-empty). */
  moduleIds?: string[];
  /** Active module ID in Studio (prioritized first in layout & used for active-module scope). */
  activeModuleId?: string;
  includeAllProjects?: boolean;
  layoutMode: SpatialCanvasLayoutMode;
  includeGraphs?: boolean;
  includePreviews?: boolean;
  includeDesigns?: boolean;
  includeSpecs?: boolean;
  /** Module roles to include (empty => all roles). */
  moduleKinds?: ModuleKind[];
  /** Selected codegen target IDs from all 45 targets. */
  codeTargets?: string[];
  /** Optional target short-label resolver so generated code cards get crisp titles. */
  resolveCodeTargetLabel?: (targetId: string) => string;
  /** Embedded Studio panels to place on the canvas. */
  panels?: SpatialCanvasPanelKind[];
  /** Maximum modules to populate (safety guard for 10k-module synthetic benchmarks; default 64). */
  maxModules?: number;
  /** Whether to auto-discover and display semantic links. */
  autoLink?: boolean;
}

export interface SpatialCanvasSolutionSummary {
  totalProjects: number;
  totalModules: number;
  activeModuleId: string | null;
  activeModuleName: string | null;
  activeProjectId: string | null;
  activeProjectName: string | null;
  activeModuleNeighborhoodIds: string[];
  unplacedModuleIds: string[];
  existingCanvasCount: number;
  recommendedLayout: SpatialCanvasLayoutMode;
}

/**
 * Inspects the current solution + optional active canvas to compute smart, context-aware
 * wizard defaults (active module neighborhood, unplaced modules, best layout mode).
 */
export function analyzeSolutionForSpatialWizard(
  solution: LeanUISolution,
  activeModuleId?: string | null,
  activeCanvas?: SpatialCanvasDocument | null
): SpatialCanvasSolutionSummary {
  const idx = getSolutionGraphIndex(solution);
  const resolvedActiveId =
    (activeModuleId && idx.moduleById.has(activeModuleId) ? activeModuleId : null) ??
    (solution.activeModuleId && idx.moduleById.has(solution.activeModuleId) ? solution.activeModuleId : null) ??
    idx.allModules[0]?.module.id ??
    null;

  const activeEntry = resolvedActiveId ? idx.moduleById.get(resolvedActiveId) ?? null : null;

  // Compute direct semantic neighborhood of the active module (workflow links + module_ref dependencies)
  const neighSet = new Set<string>();
  if (resolvedActiveId) {
    neighSet.add(resolvedActiveId);
    for (const wl of solution.workflows ?? []) {
      if (wl.fromModuleId === resolvedActiveId && idx.moduleById.has(wl.toModuleId)) neighSet.add(wl.toModuleId);
      if (wl.toModuleId === resolvedActiveId && idx.moduleById.has(wl.fromModuleId)) neighSet.add(wl.fromModuleId);
    }
    for (const { module } of idx.allModules) {
      for (const n of module.graph.nodes) {
        if (n.kind === 'module_ref') {
          const refId = (n as ModuleRefNode).targetModuleId;
          if (module.id === resolvedActiveId && refId && idx.moduleById.has(refId)) neighSet.add(refId);
          if (refId === resolvedActiveId) neighSet.add(module.id);
        }
      }
    }
  }

  const placedModuleIds = new Set<string>(
    (activeCanvas?.cards ?? []).map((c) => c.moduleId).filter((id): id is string => Boolean(id))
  );
  const unplacedModuleIds = idx.allModules
    .map((e) => e.module.id)
    .filter((id) => !placedModuleIds.has(id));

  let recommendedLayout: SpatialCanvasLayoutMode = 'mvvm_pipeline';
  if (idx.allModules.length >= 24) {
    recommendedLayout = 'compact_grid';
  } else if (solution.projects.length >= 2 && idx.allModules.length >= 4) {
    recommendedLayout = 'project_swimlanes';
  } else if ((solution.workflows?.length ?? 0) >= 2) {
    recommendedLayout = 'semantic_flow';
  }

  return {
    totalProjects: solution.projects.length,
    totalModules: idx.allModules.length,
    activeModuleId: resolvedActiveId,
    activeModuleName: activeEntry?.module.name ?? null,
    activeProjectId: activeEntry?.project.id ?? null,
    activeProjectName: activeEntry?.project.name ?? null,
    activeModuleNeighborhoodIds: [...neighSet],
    unplacedModuleIds,
    existingCanvasCount: (solution.canvases ?? []).length,
    recommendedLayout
  };
}

export interface SpatialCanvasSyncResult {
  addedCards: number;
  removedCards: number;
  keptCards: number;
  totalCards: number;
}

/**
 * Non-destructively synchronizes an existing SpatialCanvasDocument with the current Solution:
 * - Prunes stale cards whose source modules were deleted from the solution (optional, default true)
 * - Refreshes titles/subtitles/colors for existing module cards
 * - Appends only missing module graphs, previews, designs, specs, code targets & panels
 * - Optionally re-organizes layout (or places new cards cleanly to the right of existing cards without moving manual layouts!)
 */
export function syncSpatialCanvasWithSolution(
  canvas: SpatialCanvasDocument,
  solution: LeanUISolution,
  config: Omit<SpatialCanvasWizardConfig, 'name'> & { pruneStale?: boolean; reorganize?: boolean }
): SpatialCanvasSyncResult {
  const idx = getSolutionGraphIndex(solution);
  const pruneStale = config.pruneStale !== false;
  let removedCards = 0;

  if (pruneStale) {
    const before = canvas.cards.length;
    const removedIds = new Set<string>();
    canvas.cards = canvas.cards.filter((c) => {
      if (c.moduleId && !idx.moduleById.has(c.moduleId)) {
        removedIds.add(c.id);
        return false;
      }
      return true;
    });
    if (removedIds.size > 0) {
      canvas.links = canvas.links.filter((l) => !removedIds.has(l.fromCardId) && !removedIds.has(l.toCardId));
    }
    removedCards = before - canvas.cards.length;
  }

  // Refresh metadata on kept module cards so renamed modules/projects stay synced
  for (const c of canvas.cards) {
    if (!c.moduleId) continue;
    const found = idx.moduleById.get(c.moduleId);
    if (!found) continue;
    c.projectId = found.project.id;
    c.moduleKind = found.module.kind;
    if (c.kind === 'graph') {
      c.title = found.module.name;
      c.subtitle = `${found.project.name} · ${found.module.folder}`;
      c.color = found.project.color;
    } else if (c.kind === 'preview') {
      c.title = `${found.module.name} Preview`;
      c.subtitle = `${found.project.name} · Live UI`;
    } else if (c.kind === 'design') {
      c.title = `${found.module.name} Design`;
      c.subtitle = `${found.project.name} · Vector Layout`;
    }
  }

  const keptCards = canvas.cards.filter((c) => c.kind !== 'group').length;

  // Build desired cards using the same generator rules, then append only those not yet present
  const desired = generateSpatialCanvasForSolution(solution, {
    ...config,
    name: canvas.name
  });

  const existingKeys = new Set<string>();
  for (const c of canvas.cards) {
    if (c.kind === 'group') continue;
    if (c.kind === 'panel' && c.panelKind) existingKeys.add(`panel:${c.panelKind}`);
    else if (c.kind === 'code' && c.moduleId && c.codeTarget) existingKeys.add(`code:${c.moduleId}:${c.codeTarget}`);
    else if (c.moduleId) existingKeys.add(`${c.kind}:${c.moduleId}`);
  }

  const toAdd = desired.cards.filter((c) => {
    if (c.kind === 'group') return false;
    if (c.kind === 'panel' && c.panelKind) return !existingKeys.has(`panel:${c.panelKind}`);
    if (c.kind === 'code' && c.moduleId && c.codeTarget) return !existingKeys.has(`code:${c.moduleId}:${c.codeTarget}`);
    if (c.moduleId) return !existingKeys.has(`${c.kind}:${c.moduleId}`);
    return true;
  });

  if (toAdd.length > 0) {
    let maxRight = 40;
    let minTop = 60;
    let maxZ = 1;
    for (const c of canvas.cards) {
      maxRight = Math.max(maxRight, c.x + c.width + 64);
      minTop = Math.min(minTop, c.y);
      maxZ = Math.max(maxZ, c.zIndex ?? 1);
    }
    const cols = Math.max(1, Math.min(3, Math.ceil(Math.sqrt(toAdd.length))));
    toAdd.forEach((c, i) => {
      c.x = Math.round(maxRight + (i % cols) * (c.width + 36));
      c.y = Math.round(minTop + Math.floor(i / cols) * (c.height + 32));
      c.zIndex = ++maxZ;
      canvas.cards.push(c);
    });
  }

  // Also sync missing semantic links from desired.links when autoLink is enabled
  if (config.autoLink !== false && desired.links.length > 0) {
    const cardKeyOf = (c: SpatialCanvasCard): string | null => {
      if (c.kind === 'group') return null;
      if (c.kind === 'panel' && c.panelKind) return `panel:${c.panelKind}`;
      if (c.kind === 'code' && c.moduleId && c.codeTarget) return `code:${c.moduleId}:${c.codeTarget}`;
      if (c.moduleId) return `${c.kind}:${c.moduleId}`;
      return null;
    };
    const keyToCanvasCardId = new Map<string, string>();
    for (const c of canvas.cards) {
      const k = cardKeyOf(c);
      if (k && !keyToCanvasCardId.has(k)) keyToCanvasCardId.set(k, c.id);
    }
    const desiredIdToKey = new Map<string, string>();
    for (const c of desired.cards) {
      const k = cardKeyOf(c);
      if (k) desiredIdToKey.set(c.id, k);
    }
    const existingLinkSig = new Set(canvas.links.map((l) => `${l.fromCardId}|${l.toCardId}|${l.kind}`));
    for (const dl of desired.links) {
      const fk = desiredIdToKey.get(dl.fromCardId);
      const tk = desiredIdToKey.get(dl.toCardId);
      const fromId = fk ? keyToCanvasCardId.get(fk) : undefined;
      const toId = tk ? keyToCanvasCardId.get(tk) : undefined;
      if (!fromId || !toId || fromId === toId) continue;
      const sig = `${fromId}|${toId}|${dl.kind}`;
      if (existingLinkSig.has(sig)) continue;
      existingLinkSig.add(sig);
      canvas.links.push({
        ...dl,
        id: `scl_sync_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        fromCardId: fromId,
        toCardId: toId
      });
    }
  }

  if (config.reorganize) {
    autoOrganizeSpatialCanvas(canvas, solution, config.layoutMode || canvas.layoutMode);
  }

  canvas.updatedAt = new Date().toISOString();
  return {
    addedCards: toAdd.length,
    removedCards,
    keptCards,
    totalCards: canvas.cards.filter((c) => c.kind !== 'group').length
  };
}

function classifyMvvmLane(card: SpatialCanvasCard): number {
  if (card.kind === 'panel') return 5;
  if (card.kind === 'code' || card.kind === 'spec') return 4;
  if (card.kind === 'preview' || card.kind === 'design') return 3;
  if (card.kind === 'note') return 5;
  const mk = card.moduleKind;
  if (mk === 'data' || mk === 'domain') return 0;
  if (mk === 'viewmodel' || mk === 'proof' || mk === 'service') return 1;
  return 2; // screen, component, control_template, design, workflow
}

const MVVM_LANE_META: Array<{ title: string; subtitle: string; color: string }> = [
  { title: 'Models & Data', subtitle: 'Schemas, Domain Entities & Data Sources', color: '#06b6d4' },
  { title: 'ViewModels & Proofs', subtitle: 'State Machines, Logic, Services & Formal Theorems', color: '#8b5cf6' },
  { title: 'Views & Components', subtitle: 'Screens, Workflows, Templates & Design Systems', color: '#3b82f6' },
  { title: 'Live Previews & Design', subtitle: 'Interactive UI Previews & Vector Wireframes', color: '#10b981' },
  { title: 'Generated Code Targets', subtitle: 'Live Multi-Platform Codegen Projections', color: '#0ea5e9' },
  { title: 'Workspace Panels & Tools', subtitle: 'Debugger, Timeline, Proofs, Console & Notes', color: '#f59e0b' }
];

/**
 * Generates a fully organized, semantically linked SpatialCanvasDocument for a Solution or specific Project(s).
 */
export function generateSpatialCanvasForSolution(
  solution: LeanUISolution,
  config: SpatialCanvasWizardConfig
): SpatialCanvasDocument {
  const canvas = createEmptySpatialCanvas(config.name || `${solution.name}Canvas`, {
    projectId: config.ownerProjectId || undefined,
    folder: config.folder || 'Canvases',
    description: config.description,
    layoutMode: config.layoutMode || 'mvvm_pipeline'
  });

  const idx = getSolutionGraphIndex(solution);
  const explicitModSet =
    config.moduleIds && config.moduleIds.length > 0 ? new Set<string>(config.moduleIds) : null;
  const projFilter =
    !explicitModSet && !config.includeAllProjects && config.projectIds && config.projectIds.length > 0
      ? new Set(config.projectIds)
      : null;
  const kindFilter =
    !explicitModSet && config.moduleKinds && config.moduleKinds.length > 0 ? new Set<ModuleKind>(config.moduleKinds) : null;
  const maxModules = Math.max(1, config.maxModules ?? 64);

  const filteredEntries = idx.allModules.filter(({ project, module }) => {
    if (explicitModSet) return explicitModSet.has(module.id);
    if (projFilter && !projFilter.has(project.id)) return false;
    if (kindFilter && !kindFilter.has(module.kind)) return false;
    return true;
  });

  // Prioritize active module first so the user's current module is prominently placed at the top-left of its lane
  if (config.activeModuleId) {
    filteredEntries.sort((a, b) => {
      if (a.module.id === config.activeModuleId) return -1;
      if (b.module.id === config.activeModuleId) return 1;
      return 0;
    });
  }

  const selectedEntries = filteredEntries.slice(0, maxModules);

  const includeGraphs = config.includeGraphs !== false;
  const includePreviews = Boolean(config.includePreviews);
  const includeDesigns = Boolean(config.includeDesigns);
  const includeSpecs = Boolean(config.includeSpecs);
  const codeTargets = Array.from(new Set(config.codeTargets ?? []));
  const panels = Array.from(new Set(config.panels ?? []));

  let z = 1;
  for (const { project, module } of selectedEntries) {
    if (includeGraphs) {
      canvas.cards.push({
        id: uid('sc_g'),
        kind: 'graph',
        title: module.name,
        subtitle: `${project.name} · ${module.folder}`,
        x: 0,
        y: 0,
        ...SPATIAL_CARD_DEFAULT_SIZES.graph,
        zIndex: z++,
        color: project.color,
        projectId: project.id,
        moduleId: module.id,
        moduleKind: module.kind,
        tags: [...module.tags]
      });
    }

    const isVisualModule =
      module.kind === 'screen' ||
      module.kind === 'component' ||
      module.kind === 'control_template' ||
      module.kind === 'design' ||
      module.kind === 'workflow';

    if (includePreviews && isVisualModule) {
      canvas.cards.push({
        id: uid('sc_p'),
        kind: 'preview',
        title: `${module.name} Preview`,
        subtitle: `${project.name} · Live UI`,
        x: 0,
        y: 0,
        ...SPATIAL_CARD_DEFAULT_SIZES.preview,
        zIndex: z++,
        color: '#10b981',
        projectId: project.id,
        moduleId: module.id,
        moduleKind: module.kind
      });
    }

    if (includeDesigns && isVisualModule) {
      canvas.cards.push({
        id: uid('sc_d'),
        kind: 'design',
        title: `${module.name} Design`,
        subtitle: `${project.name} · Vector Layout`,
        x: 0,
        y: 0,
        ...SPATIAL_CARD_DEFAULT_SIZES.design,
        zIndex: z++,
        color: '#ec4899',
        projectId: project.id,
        moduleId: module.id,
        moduleKind: module.kind
      });
    }

    if (includeSpecs) {
      canvas.cards.push({
        id: uid('sc_s'),
        kind: 'spec',
        title: `${module.name}.leanui.json`,
        subtitle: `${project.name} · Spec AST`,
        x: 0,
        y: 0,
        ...SPATIAL_CARD_DEFAULT_SIZES.spec,
        zIndex: z++,
        color: '#8b5cf6',
        projectId: project.id,
        moduleId: module.id,
        moduleKind: module.kind,
        specFormat: 'leanui_json'
      });
    }

    for (const targetId of codeTargets) {
      const targetLabel = config.resolveCodeTargetLabel ? config.resolveCodeTargetLabel(targetId) : targetId.toUpperCase();
      canvas.cards.push({
        id: uid('sc_c'),
        kind: 'code',
        title: `${module.name} · ${targetLabel}`,
        subtitle: `${project.name} · ${targetLabel}`,
        x: 0,
        y: 0,
        ...SPATIAL_CARD_DEFAULT_SIZES.code,
        zIndex: z++,
        color: '#0ea5e9',
        projectId: project.id,
        moduleId: module.id,
        moduleKind: module.kind,
        codeTarget: targetId
      });
    }
  }

  for (const panelKind of panels) {
    const pm = SPATIAL_PANEL_META[panelKind];
    canvas.cards.push({
      id: uid('sc_pan'),
      kind: 'panel',
      title: pm.label,
      subtitle: pm.description,
      x: 0,
      y: 0,
      ...SPATIAL_CARD_DEFAULT_SIZES.panel,
      zIndex: z++,
      color: pm.color,
      panelKind
    });
  }

  canvas.filters = {
    ...createDefaultSpatialCanvasFilter(),
    scope: projFilter ? 'project' : 'solution',
    projectIds: projFilter ? [...projFilter] : [],
    showAutoLinks: config.autoLink !== false
  };

  autoOrganizeSpatialCanvas(canvas, solution, config.layoutMode);
  return canvas;
}

/**
 * Re-organizes all non-locked cards in a SpatialCanvasDocument according to the chosen layout strategy,
 * automatically creating/updating semantic backdrop group frames for swimlane & MVVM pipeline layouts.
 */
export function autoOrganizeSpatialCanvas(
  canvas: SpatialCanvasDocument,
  solution: LeanUISolution,
  mode: SpatialCanvasLayoutMode = canvas.layoutMode
): void {
  canvas.layoutMode = mode;

  // Preserve manual group frames, regenerate auto-generated swimlane frames (`sc_auto_grp_*`)
  const manualGroups = canvas.cards.filter((c) => c.kind === 'group' && !c.id.startsWith('sc_auto_grp_'));
  const items = canvas.cards.filter((c) => c.kind !== 'group');
  const autoFrames: SpatialCanvasCard[] = [];

  const GAP_X = 40;
  const GAP_Y = 34;
  const FRAME_PAD_X = 28;
  const FRAME_PAD_TOP = 54;
  const FRAME_PAD_BOT = 28;

  if (mode === 'mvvm_pipeline') {
    const buckets = new Map<number, SpatialCanvasCard[]>();
    for (const c of items) {
      const lane = classifyMvvmLane(c);
      let arr = buckets.get(lane);
      if (!arr) {
        arr = [];
        buckets.set(lane, arr);
      }
      arr.push(c);
    }

    let cursorX = 60;
    const laneIndices = [...buckets.keys()].sort((a, b) => a - b);
    for (const laneIdx of laneIndices) {
      const laneCards = buckets.get(laneIdx)!;
      laneCards.sort((a, b) => (a.projectId || '').localeCompare(b.projectId || '') || a.title.localeCompare(b.title));
      const cols = laneCards.length > 5 ? 2 : 1;
      const colWidths: number[] = Array(cols).fill(0);
      const colYs: number[] = Array(cols).fill(60 + FRAME_PAD_TOP);

      laneCards.forEach((card, i) => {
        const col = i % cols;
        if (card.width > colWidths[col]) colWidths[col] = card.width;
      });

      const colXs: number[] = [];
      let cx = cursorX + FRAME_PAD_X;
      for (let c = 0; c < cols; c++) {
        colXs.push(cx);
        cx += colWidths[c] + GAP_X;
      }

      let maxBottom = 60 + FRAME_PAD_TOP + 120;
      laneCards.forEach((card, i) => {
        const col = i % cols;
        if (!card.locked) {
          card.x = colXs[col];
          card.y = colYs[col];
        }
        const h = card.collapsed ? 52 : card.height;
        colYs[col] += h + GAP_Y;
        if (colYs[col] > maxBottom) maxBottom = colYs[col];
      });

      const frameW = cx - GAP_X + FRAME_PAD_X - cursorX;
      const frameH = maxBottom - 60 + FRAME_PAD_BOT - GAP_Y;
      const meta = MVVM_LANE_META[laneIdx] || MVVM_LANE_META[2];
      autoFrames.push({
        id: `sc_auto_grp_lane_${laneIdx}`,
        kind: 'group',
        title: `${meta.title} (${laneCards.length})`,
        subtitle: meta.subtitle,
        x: cursorX,
        y: 60,
        width: Math.max(360, frameW),
        height: Math.max(240, frameH),
        zIndex: 0,
        color: meta.color
      });
      cursorX += Math.max(360, frameW) + 56;
    }
  } else if (mode === 'project_swimlanes') {
    const projById = new Map<string, LeanUIProject>(solution.projects.map((p) => [p.id, p]));
    const byProject = new Map<string, SpatialCanvasCard[]>();
    for (const c of items) {
      const key = c.projectId || (c.kind === 'panel' ? '__tools__' : '__solution__');
      let arr = byProject.get(key);
      if (!arr) {
        arr = [];
        byProject.set(key, arr);
      }
      arr.push(c);
    }

    let cursorY = 60;
    const keys = [...byProject.keys()].sort((a, b) => {
      if (a === '__tools__') return 1;
      if (b === '__tools__') return -1;
      return (projById.get(a)?.name || a).localeCompare(projById.get(b)?.name || b);
    });

    for (const key of keys) {
      const list = byProject.get(key)!;
      list.sort((a, b) => classifyMvvmLane(a) - classifyMvvmLane(b) || a.title.localeCompare(b.title));
      const maxPerRow = Math.max(3, Math.min(6, Math.ceil(Math.sqrt(list.length * 1.4))));
      let rowX = 60 + FRAME_PAD_X;
      let rowY = cursorY + FRAME_PAD_TOP;
      let rowMaxH = 0;
      let maxRight = rowX + 360;

      list.forEach((card, i) => {
        if (i > 0 && i % maxPerRow === 0) {
          rowX = 60 + FRAME_PAD_X;
          rowY += rowMaxH + GAP_Y;
          rowMaxH = 0;
        }
        if (!card.locked) {
          card.x = rowX;
          card.y = rowY;
        }
        const h = card.collapsed ? 52 : card.height;
        rowX += card.width + GAP_X;
        if (rowX - GAP_X > maxRight) maxRight = rowX - GAP_X;
        if (h > rowMaxH) rowMaxH = h;
      });

      const proj = projById.get(key);
      const frameW = maxRight + FRAME_PAD_X - 60;
      const frameH = rowY + rowMaxH + FRAME_PAD_BOT - cursorY;
      autoFrames.push({
        id: `sc_auto_grp_proj_${key}`,
        kind: 'group',
        title: proj ? `${proj.name} (${list.length})` : key === '__tools__' ? `Workspace Panels & Tools (${list.length})` : `Solution Scope (${list.length})`,
        subtitle: proj ? proj.namespace : 'Shared workspace artifacts',
        x: 60,
        y: cursorY,
        width: Math.max(420, frameW),
        height: Math.max(240, frameH),
        zIndex: 0,
        color: proj?.color || '#f59e0b'
      });
      cursorY += Math.max(240, frameH) + 52;
    }
  } else if (mode === 'semantic_flow') {
    // Topological layered layout driven by semantic links
    const links = computeSpatialSemanticLinks(canvas, solution);
    const inDeg = new Map<string, number>();
    const outAdj = new Map<string, string[]>();
    for (const c of items) {
      inDeg.set(c.id, 0);
      outAdj.set(c.id, []);
    }
    for (const lnk of links) {
      if (!inDeg.has(lnk.fromCardId) || !inDeg.has(lnk.toCardId)) continue;
      outAdj.get(lnk.fromCardId)!.push(lnk.toCardId);
      inDeg.set(lnk.toCardId, (inDeg.get(lnk.toCardId) ?? 0) + 1);
    }

    const depth = new Map<string, number>();
    const queue: string[] = [];
    for (const c of items) {
      if ((inDeg.get(c.id) ?? 0) === 0) {
        depth.set(c.id, 0);
        queue.push(c.id);
      }
    }
    let head = 0;
    while (head < queue.length) {
      const u = queue[head++];
      const d = depth.get(u) ?? 0;
      for (const v of outAdj.get(u) ?? []) {
        const nextD = Math.min(8, d + 1);
        if ((depth.get(v) ?? -1) < nextD) depth.set(v, nextD);
        const rem = (inDeg.get(v) ?? 1) - 1;
        inDeg.set(v, rem);
        if (rem === 0) queue.push(v);
      }
    }
    for (const c of items) {
      if (!depth.has(c.id)) depth.set(c.id, classifyMvvmLane(c));
    }

    const layers = new Map<number, SpatialCanvasCard[]>();
    for (const c of items) {
      const d = depth.get(c.id) ?? 0;
      let arr = layers.get(d);
      if (!arr) {
        arr = [];
        layers.set(d, arr);
      }
      arr.push(c);
    }

    let cursorX = 60;
    const sortedDepths = [...layers.keys()].sort((a, b) => a - b);
    for (const d of sortedDepths) {
      const layerCards = layers.get(d)!;
      let cursorY = 60;
      let maxW = 320;
      for (const card of layerCards) {
        if (!card.locked) {
          card.x = cursorX;
          card.y = cursorY;
        }
        const h = card.collapsed ? 52 : card.height;
        cursorY += h + GAP_Y;
        if (card.width > maxW) maxW = card.width;
      }
      cursorX += maxW + 96;
    }
  } else if (mode === 'radial') {
    const sorted = [...items].sort((a, b) => classifyMvvmLane(a) - classifyMvvmLane(b));
    const rings = new Map<number, SpatialCanvasCard[]>();
    for (const c of sorted) {
      const rIdx = c.kind === 'graph' ? 0 : c.kind === 'preview' || c.kind === 'design' ? 1 : c.kind === 'code' || c.kind === 'spec' ? 2 : 3;
      let arr = rings.get(rIdx);
      if (!arr) {
        arr = [];
        rings.set(rIdx, arr);
      }
      arr.push(c);
    }
    const centerX = 1200;
    const centerY = 900;
    let radius = 0;
    for (const rIdx of [0, 1, 2, 3]) {
      const ring = rings.get(rIdx);
      if (!ring || ring.length === 0) continue;
      if (ring.length === 1 && radius === 0) {
        if (!ring[0].locked) {
          ring[0].x = Math.round(centerX - ring[0].width / 2);
          ring[0].y = Math.round(centerY - ring[0].height / 2);
        }
        radius = 480;
        continue;
      }
      const circumferenceNeeded = ring.reduce((acc, c) => acc + Math.max(c.width, c.height) + 52, 0);
      radius = Math.max(radius + 420, Math.round(circumferenceNeeded / (Math.PI * 2)));
      ring.forEach((card, i) => {
        const angle = (i / ring.length) * Math.PI * 2 - Math.PI / 2;
        if (!card.locked) {
          card.x = Math.round(centerX + Math.cos(angle) * radius - card.width / 2);
          card.y = Math.round(centerY + Math.sin(angle) * radius - card.height / 2);
        }
      });
    }
  } else {
    // compact_grid (O(N) fast shelf packing for 1,000+ cards)
    const sorted = [...items].sort((a, b) => a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title));
    const cols = Math.max(2, Math.ceil(Math.sqrt(sorted.length * 1.25)));
    const colXs: number[] = [];
    const colYs: number[] = Array(cols).fill(60);
    const colW = 400;
    for (let i = 0; i < cols; i++) colXs.push(60 + i * (colW + GAP_X));
    sorted.forEach((card, i) => {
      const col = i % cols;
      if (!card.locked) {
        card.x = colXs[col];
        card.y = colYs[col];
      }
      colYs[col] += (card.collapsed ? 52 : card.height) + GAP_Y;
    });
  }

  canvas.cards = [...autoFrames, ...manualGroups, ...items];
  canvas.updatedAt = new Date().toISOString();
}

/**
 * Dynamically discovers semantic links between cards on a SpatialCanvasDocument from the live Solution AST,
 * workflows, module references, code projections, live previews, and verification panels, merged with custom links.
 */
export function computeSpatialSemanticLinks(
  canvas: SpatialCanvasDocument,
  solution: LeanUISolution
): SpatialCanvasLink[] {
  const autoLinks: SpatialCanvasLink[] = [];
  const seen = new Set<string>();

  const graphCardsByModule = new Map<string, SpatialCanvasCard[]>();
  const allCardsByModule = new Map<string, SpatialCanvasCard[]>();
  const panelCards: SpatialCanvasCard[] = [];

  for (const card of canvas.cards) {
    if (card.kind === 'panel') {
      panelCards.push(card);
      continue;
    }
    if (!card.moduleId) continue;
    let allArr = allCardsByModule.get(card.moduleId);
    if (!allArr) {
      allArr = [];
      allCardsByModule.set(card.moduleId, allArr);
    }
    allArr.push(card);
    if (card.kind === 'graph') {
      let gArr = graphCardsByModule.get(card.moduleId);
      if (!gArr) {
        gArr = [];
        graphCardsByModule.set(card.moduleId, gArr);
      }
      gArr.push(card);
    }
  }

  const pushAuto = (fromCardId: string, toCardId: string, kind: SpatialCanvasLinkKind, label?: string) => {
    if (fromCardId === toCardId) return;
    const key = `${fromCardId}->${toCardId}:${kind}`;
    if (seen.has(key)) return;
    seen.add(key);
    const meta = SPATIAL_LINK_META[kind];
    autoLinks.push({
      id: `auto:${key}`,
      fromCardId,
      toCardId,
      kind,
      label: label || meta.label,
      auto: true,
      color: meta.color,
      dashed: meta.dashed
    });
  };

  // 1. Module Graph -> Preview / Design / Code / Spec projections for the same module
  for (const [modId, cards] of allCardsByModule.entries()) {
    const primaryGraph = graphCardsByModule.get(modId)?.[0];
    if (!primaryGraph) continue;
    for (const c of cards) {
      if (c.id === primaryGraph.id) continue;
      if (c.kind === 'code' || c.kind === 'spec') {
        pushAuto(primaryGraph.id, c.id, 'code_projection', c.codeTarget ? `emit ${c.codeTarget}` : 'spec');
      } else if (c.kind === 'preview' || c.kind === 'design') {
        pushAuto(primaryGraph.id, c.id, 'live_preview', c.kind === 'preview' ? 'live UI' : 'design');
      }
    }
  }

  // 2. Solution Workflows & cross-module `module_ref` semantic links
  const idx = getSolutionGraphIndex(solution);
  const classifyModuleLink = (fromMod: LeanUIModule, toMod: LeanUIModule, wfKind?: string): SpatialCanvasLinkKind => {
    if (toMod.kind === 'data' || toMod.kind === 'domain') return 'model_data';
    if (toMod.kind === 'viewmodel' || toMod.kind === 'service' || wfKind === 'state_sync') return 'viewmodel_binding';
    if (fromMod.kind === 'viewmodel' && toMod.kind === 'screen') return 'viewmodel_binding';
    return 'module_dependency';
  };

  for (const wf of solution.workflows) {
    const fromCard = graphCardsByModule.get(wf.fromModuleId)?.[0] || allCardsByModule.get(wf.fromModuleId)?.[0];
    const toCard = graphCardsByModule.get(wf.toModuleId)?.[0] || allCardsByModule.get(wf.toModuleId)?.[0];
    if (!fromCard || !toCard) continue;
    const fromEntry = idx.moduleById.get(wf.fromModuleId);
    const toEntry = idx.moduleById.get(wf.toModuleId);
    if (!fromEntry || !toEntry) continue;
    const lk = classifyModuleLink(fromEntry.module, toEntry.module, wf.kind);
    pushAuto(fromCard.id, toCard.id, lk, wf.label || wf.kind);
  }

  // Also inspect explicit `module_ref` nodes inside each placed module's graph
  for (const [modId, cards] of graphCardsByModule.entries()) {
    const fromEntry = idx.moduleById.get(modId);
    if (!fromEntry) continue;
    const fromCard = cards[0];
    for (const node of fromEntry.module.graph.nodes) {
      if (node.kind !== 'module_ref') continue;
      const refNode = node as ModuleRefNode;
      if (!refNode.targetModuleId || refNode.targetModuleId === modId) continue;
      const toCard = graphCardsByModule.get(refNode.targetModuleId)?.[0] || allCardsByModule.get(refNode.targetModuleId)?.[0];
      const toEntry = idx.moduleById.get(refNode.targetModuleId);
      if (!toCard || !toEntry) continue;
      const lk = classifyModuleLink(fromEntry.module, toEntry.module);
      pushAuto(fromCard.id, toCard.id, lk, refNode.targetModuleName || 'ref');
    }
  }

  // 3. Connect Verification / Debug / Timeline / Simulator panels lightly to the active module (or first graph card)
  if (panelCards.length > 0 && graphCardsByModule.size > 0) {
    const anchorCard =
      graphCardsByModule.get(solution.activeModuleId)?.[0] ||
      graphCardsByModule.values().next().value?.[0];
    if (anchorCard) {
      for (const pCard of panelCards) {
        if (
          pCard.panelKind === 'debug' ||
          pCard.panelKind === 'monitor' ||
          pCard.panelKind === 'proofs' ||
          pCard.panelKind === 'console' ||
          pCard.panelKind === 'simulator'
        ) {
          pushAuto(anchorCard.id, pCard.id, 'verification', pCard.panelKind);
        }
      }
    }
  }

  // Merge user-authored custom links
  const customLinks = (canvas.links ?? []).filter((l) => !l.auto);
  return [...autoLinks, ...customLinks];
}

export interface SemanticNeighborhood {
  centerId: string;
  upstreamIds: Set<string>;
  downstreamIds: Set<string>;
  relatedCardIds: Set<string>;
  relatedLinkIds: Set<string>;
}

export function computeSemanticNeighborhood(
  cardId: string,
  links: readonly SpatialCanvasLink[]
): SemanticNeighborhood {
  const upstreamIds = new Set<string>();
  const downstreamIds = new Set<string>();
  const relatedCardIds = new Set<string>([cardId]);
  const relatedLinkIds = new Set<string>();

  for (const lnk of links) {
    if (lnk.fromCardId === cardId) {
      downstreamIds.add(lnk.toCardId);
      relatedCardIds.add(lnk.toCardId);
      relatedLinkIds.add(lnk.id);
    } else if (lnk.toCardId === cardId) {
      upstreamIds.add(lnk.fromCardId);
      relatedCardIds.add(lnk.fromCardId);
      relatedLinkIds.add(lnk.id);
    }
  }

  return { centerId: cardId, upstreamIds, downstreamIds, relatedCardIds, relatedLinkIds };
}

export interface SpatialFilterEvaluation {
  matchedIds: Set<string>;
  visibleIds: Set<string>;
  dimmedIds: Set<string>;
  totalCount: number;
  matchedCount: number;
}

/**
 * Fast O(N) multi-dimensional filter over SpatialCanvasCard lists by project scope, card kind,
 * module semantic role, codegen category, verification status, and multi-token search query.
 */
export function filterSpatialCanvasCards(
  cards: readonly SpatialCanvasCard[],
  filter: SpatialCanvasFilterState,
  opts: {
    resolveCodeCategory?: (targetId: string) => string;
    moduleHasIssues?: (moduleId: string) => boolean;
    projectNameById?: Map<string, string>;
  } = {}
): SpatialFilterEvaluation {
  const projSet = filter.scope === 'project' && filter.projectIds.length > 0 ? new Set(filter.projectIds) : null;
  const cardKindSet = new Set<SpatialCanvasCardKind>(filter.cardKinds);
  const modKindSet = new Set<ModuleKind>(filter.moduleKinds);
  const codeCatSet = filter.codeCategories.length > 0 ? new Set<string>(filter.codeCategories) : null;
  const tokens = filter.searchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const matchedIds = new Set<string>();
  const visibleIds = new Set<string>();
  const dimmedIds = new Set<string>();

  for (const card of cards) {
    let matches = true;

    if (!cardKindSet.has(card.kind)) {
      matches = false;
    }

    if (matches && projSet && card.projectId && !projSet.has(card.projectId)) {
      matches = false;
    }

    if (matches && card.moduleKind && card.kind !== 'panel' && card.kind !== 'note' && card.kind !== 'group') {
      if (!modKindSet.has(card.moduleKind)) matches = false;
    }

    if (matches && card.kind === 'code' && codeCatSet && card.codeTarget && opts.resolveCodeCategory) {
      const cat = opts.resolveCodeCategory(card.codeTarget);
      if (!codeCatSet.has(cat)) matches = false;
    }

    if (matches && filter.verificationStatus !== 'all' && card.moduleId && opts.moduleHasIssues) {
      const hasIssues = opts.moduleHasIssues(card.moduleId);
      if (filter.verificationStatus === 'verified' && hasIssues) matches = false;
      if (filter.verificationStatus === 'issues' && !hasIssues) matches = false;
    }

    if (matches && tokens.length > 0) {
      const projName = card.projectId ? opts.projectNameById?.get(card.projectId) || '' : '';
      const hay = `${card.title} ${card.subtitle || ''} ${card.kind} ${card.moduleKind || ''} ${card.codeTarget || ''} ${card.panelKind || ''} ${projName} ${(card.tags || []).join(' ')} ${card.noteText || ''}`.toLowerCase();
      if (!tokens.every((t) => hay.includes(t))) {
        matches = false;
      }
    }

    if (matches) {
      matchedIds.add(card.id);
      visibleIds.add(card.id);
    } else if (filter.filterMode === 'dim') {
      visibleIds.add(card.id);
      dimmedIds.add(card.id);
    }
  }

  return {
    matchedIds,
    visibleIds,
    dimmedIds,
    totalCount: cards.length,
    matchedCount: matchedIds.size
  };
}

/**
 * Generates synthetic scale-benchmark cards (e.g. 500–2,000 cards) referencing real Solution modules & targets
 * so users & tests can verify O(1) spatial culling and 60fps Canvas2D LOD rendering at massive scale.
 */
export function appendSyntheticStressCards(
  canvas: SpatialCanvasDocument,
  solution: LeanUISolution,
  count: number,
  sampleTargets: readonly string[] = ['lean', 'tsx', 'html', 'vue', 'flutter', 'uno', 'ferro', 'ratatui', 'swiftui', 'qt']
): number {
  const idx = getSolutionGraphIndex(solution);
  const mods = idx.allModules;
  if (mods.length === 0 || count <= 0) return 0;

  const startCount = canvas.cards.length;
  const cols = Math.max(8, Math.ceil(Math.sqrt(count * 1.4)));
  const startY = canvas.cards.reduce((acc, c) => Math.max(acc, c.y + c.height + 120), 80);

  for (let i = 0; i < count; i++) {
    const entry = mods[i % mods.length];
    const mode = i % 4;
    const kind: SpatialCanvasCardKind = mode === 0 ? 'graph' : mode === 1 ? 'code' : mode === 2 ? 'preview' : 'design';
    const target = kind === 'code' ? sampleTargets[i % sampleTargets.length] : undefined;
    const defSize = SPATIAL_CARD_DEFAULT_SIZES[kind];
    const col = i % cols;
    const row = Math.floor(i / cols);
    canvas.cards.push({
      id: uid('sc_bench'),
      kind,
      title: kind === 'code' ? `${entry.module.name} · ${target}` : `${entry.module.name} #${i + 1}`,
      subtitle: `${entry.project.name} · ${entry.module.folder}`,
      x: 60 + col * 420,
      y: startY + row * 330,
      width: defSize.width,
      height: defSize.height,
      zIndex: startCount + i + 1,
      color: entry.project.color,
      projectId: entry.project.id,
      moduleId: entry.module.id,
      moduleKind: entry.module.kind,
      ...(target ? { codeTarget: target } : {}),
      tags: ['scale-benchmark']
    });
  }
  canvas.updatedAt = new Date().toISOString();
  return count;
}
