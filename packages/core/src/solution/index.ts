import { clonePreset } from '../presets/index.js';
import type {
  GraphEdge,
  GraphNode,
  LeanUIModule,
  LeanUIProject,
  LeanUISolution,
  ModuleContractPort,
  ModuleKind,
  ScratchpadBoard,
  SpatialCanvasDocument,
  SpecGraph,
  WorkflowLink
} from '../types.js';
import { cloneGraph, sanitizeIdent, uid } from '../utils.js';
import { getSolutionGraphIndex } from './scale-index.js';
import { normalizeSpatialCanvasDocument } from './spatial-canvas.js';

export interface SolutionTreeRow {
  id: string;
  rowType: 'project' | 'folder' | 'module' | 'canvas';
  depth: number;
  label: string;
  projectId: string;
  moduleId?: string;
  canvasId?: string;
  folderPath?: string;
  kind?: ModuleKind;
  color?: string;
  count?: number;
  expanded?: boolean;
  tags?: string[];
  nodeCount?: number;
  cardCount?: number;
}

export function normalizeFolderPath(raw?: string, fallback = 'Views'): string {
  const cleaned = String(raw ?? '')
    .replace(/\\/g, '/')
    .split('/')
    .map((seg) => seg.trim())
    .filter((seg) => seg.length > 0 && seg !== '.' && seg !== '..')
    .join('/');
  return cleaned || fallback;
}

/** Collect every folder path in a project (explicit folders + module folders + all ancestor folders). */
export function getProjectFolders(project: LeanUIProject): string[] {
  const set = new Set<string>();
  const addWithAncestors = (path: string) => {
    const norm = normalizeFolderPath(path, '');
    if (!norm) return;
    const parts = norm.split('/');
    for (let i = 1; i <= parts.length; i++) {
      set.add(parts.slice(0, i).join('/'));
    }
  };
  for (const f of project.folders ?? []) addWithAncestors(f);
  for (const m of project.modules) addWithAncestors(m.folder || 'Views');
  return [...set].sort((a, b) => a.localeCompare(b));
}

export function createFolderInProject(solution: LeanUISolution, projectId: string, rawFolderPath: string): string | null {
  const proj = findProjectInSolution(solution, projectId);
  if (!proj) return null;
  const norm = normalizeFolderPath(rawFolderPath, '');
  if (!norm) return null;
  if (!proj.folders) proj.folders = [];
  const parts = norm.split('/');
  for (let i = 1; i <= parts.length; i++) {
    const p = parts.slice(0, i).join('/');
    if (!proj.folders.includes(p)) proj.folders.push(p);
  }
  proj.folders.sort((a, b) => a.localeCompare(b));
  solution.updatedAt = new Date().toISOString();
  return norm;
}

export function renameFolderInProject(
  solution: LeanUISolution,
  projectId: string,
  oldRawPath: string,
  newRawPath: string
): string | null {
  const proj = findProjectInSolution(solution, projectId);
  if (!proj) return null;
  const oldPath = normalizeFolderPath(oldRawPath, '');
  const newPath = normalizeFolderPath(newRawPath, '');
  if (!oldPath || !newPath || oldPath === newPath) return null;
  const prefix = `${oldPath}/`;

  proj.folders = (proj.folders ?? []).map((f) => {
    const nf = normalizeFolderPath(f, '');
    if (nf === oldPath) return newPath;
    if (nf.startsWith(prefix)) return `${newPath}/${nf.slice(prefix.length)}`;
    return nf;
  });
  if (!proj.folders.includes(newPath)) proj.folders.push(newPath);
  proj.folders = [...new Set(proj.folders)].sort((a, b) => a.localeCompare(b));

  for (const mod of proj.modules) {
    const mf = normalizeFolderPath(mod.folder, '');
    if (mf === oldPath) {
      mod.folder = newPath;
      mod.version = (mod.version ?? 1) + 1;
    } else if (mf.startsWith(prefix)) {
      mod.folder = `${newPath}/${mf.slice(prefix.length)}`;
      mod.version = (mod.version ?? 1) + 1;
    }
  }
  solution.updatedAt = new Date().toISOString();
  return newPath;
}

export function deleteFolderInProject(solution: LeanUISolution, projectId: string, rawFolderPath: string): {
  deleted: boolean;
  movedModules: number;
} {
  const proj = findProjectInSolution(solution, projectId);
  if (!proj) return { deleted: false, movedModules: 0 };
  const target = normalizeFolderPath(rawFolderPath, '');
  if (!target) return { deleted: false, movedModules: 0 };
  const prefix = `${target}/`;
  const parentFolder = target.includes('/') ? target.slice(0, target.lastIndexOf('/')) : 'Root';

  let movedModules = 0;
  for (const mod of proj.modules) {
    const mf = normalizeFolderPath(mod.folder, '');
    if (mf === target || mf.startsWith(prefix)) {
      mod.folder = parentFolder;
      mod.version = (mod.version ?? 1) + 1;
      movedModules++;
    }
  }
  proj.folders = (proj.folders ?? []).filter((f) => {
    const nf = normalizeFolderPath(f, '');
    return nf !== target && !nf.startsWith(prefix);
  });
  if (movedModules > 0 && !proj.folders.includes(parentFolder)) {
    proj.folders.push(parentFolder);
  }
  solution.updatedAt = new Date().toISOString();
  return { deleted: true, movedModules };
}

export function renameSolution(solution: LeanUISolution, rawName: string): string {
  const clean = rawName.trim() || solution.name || 'LeanUI Solution';
  solution.name = clean;
  solution.updatedAt = new Date().toISOString();
  return clean;
}

export function renameProject(solution: LeanUISolution, projectId: string, rawName: string, rawNamespace?: string): boolean {
  const proj = findProjectInSolution(solution, projectId);
  if (!proj) return false;
  const cleanName = sanitizeIdent(rawName, proj.name);
  proj.name = cleanName;
  proj.namespace = sanitizeIdent(rawNamespace || cleanName, proj.namespace);
  solution.updatedAt = new Date().toISOString();
  return true;
}

export function deleteProjectFromSolution(solution: LeanUISolution, projectId: string): boolean {
  const idx = solution.projects.findIndex((p) => p.id === projectId);
  if (idx === -1) return false;
  const removedModIds = new Set(solution.projects[idx].modules.map((m) => m.id));
  solution.projects.splice(idx, 1);
  for (const p of solution.projects) {
    p.references = p.references.filter((r) => r !== projectId);
  }
  solution.workflows = solution.workflows.filter(
    (w) => !removedModIds.has(w.fromModuleId) && !removedModIds.has(w.toModuleId)
  );
  if (removedModIds.has(solution.activeModuleId)) {
    solution.activeModuleId = getAllModules(solution)[0]?.module.id ?? '';
  }
  if (solution.canvases) {
    for (const c of solution.canvases) {
      if (c.projectId === projectId) c.projectId = undefined;
    }
  }
  solution.updatedAt = new Date().toISOString();
  return true;
}

export function renameModuleInSolution(solution: LeanUISolution, moduleId: string, rawName: string): LeanUIModule | null {
  const found = findModuleInSolution(solution, moduleId);
  if (!found) return null;
  const clean = sanitizeIdent(rawName, found.module.name);
  found.module.name = clean;
  found.module.graph.title = clean;
  found.module.version = (found.module.version ?? 1) + 1;
  solution.updatedAt = new Date().toISOString();
  return found.module;
}

export function duplicateModuleInSolution(solution: LeanUISolution, moduleId: string): LeanUIModule | null {
  const found = findModuleInSolution(solution, moduleId);
  if (!found) return null;
  const existing = new Set(found.project.modules.map((m) => m.name));
  let suffix = 2;
  let candidate = `${found.module.name}Copy`;
  while (existing.has(candidate)) {
    candidate = `${found.module.name}Copy${suffix++}`;
  }
  const clonedGraph = cloneGraph(found.module.graph);
  clonedGraph.title = candidate;
  const copy: LeanUIModule = {
    id: uid('mod'),
    projectId: found.project.id,
    name: candidate,
    folder: found.module.folder,
    kind: found.module.kind,
    description: found.module.description,
    tags: [...found.module.tags],
    graph: clonedGraph,
    version: 1
  };
  found.project.modules.push(copy);
  solution.updatedAt = new Date().toISOString();
  return copy;
}

export function moveModuleToFolder(
  solution: LeanUISolution,
  moduleId: string,
  targetProjectId: string,
  rawTargetFolder: string
): boolean {
  const found = findModuleInSolution(solution, moduleId);
  const targetProj = findProjectInSolution(solution, targetProjectId);
  if (!found || !targetProj) return false;
  const folder = normalizeFolderPath(rawTargetFolder, 'Views');
  if (found.project.id !== targetProj.id) {
    found.project.modules = found.project.modules.filter((m) => m.id !== moduleId);
    found.module.projectId = targetProj.id;
    targetProj.modules.push(found.module);
  }
  found.module.folder = folder;
  found.module.version = (found.module.version ?? 1) + 1;
  createFolderInProject(solution, targetProj.id, folder);
  solution.updatedAt = new Date().toISOString();
  return true;
}

export function createModuleFromGraph(
  solution: LeanUISolution,
  projectId: string,
  rawName: string,
  kind: ModuleKind,
  rawFolder: string,
  graph: SpecGraph,
  opts?: { description?: string; tags?: string[] }
): LeanUIModule | null {
  const proj = findProjectInSolution(solution, projectId);
  if (!proj) return null;
  const baseName = sanitizeIdent(rawName, `Module${proj.modules.length + 1}`);
  const existing = new Set(proj.modules.map((m) => m.name));
  let name = baseName;
  let n = 2;
  while (existing.has(name)) {
    name = `${baseName}${n++}`;
  }
  const folder = normalizeFolderPath(rawFolder, 'Views');
  const cloned = cloneGraph(graph);
  cloned.title = name;
  const mod: LeanUIModule = {
    id: uid('mod'),
    projectId: proj.id,
    name,
    folder,
    kind,
    description: opts?.description,
    tags: opts?.tags ? [...opts.tags] : [kind, proj.namespace.toLowerCase()],
    graph: cloned,
    version: 1
  };
  proj.modules.push(mod);
  createFolderInProject(solution, proj.id, folder);
  solution.updatedAt = new Date().toISOString();
  return mod;
}

export function serializeSolution(solution: LeanUISolution): string {
  const normalized: LeanUISolution = {
    ...solution,
    schemaVersion: 2,
    updatedAt: new Date().toISOString()
  };
  return JSON.stringify(normalized, null, 2);
}

const VALID_MODULE_KINDS = new Set<ModuleKind>([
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
]);

/** Validate, migrate (v1 -> v2), and normalize any `.leanui-sln.json` string or object. */
export function parseAndNormalizeSolution(input: string | unknown): LeanUISolution {
  const raw = typeof input === 'string' ? JSON.parse(input) : input;
  if (!raw || typeof raw !== 'object') {
    throw new Error('Solution JSON must be an object');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.projects)) {
    throw new Error('Solution JSON must contain a `projects` array');
  }

  const projects: LeanUIProject[] = obj.projects.map((pRaw, pIdx) => {
    const p = (pRaw ?? {}) as Record<string, unknown>;
    const projId = typeof p.id === 'string' && p.id.trim() ? p.id : uid('proj');
    const name = typeof p.name === 'string' && p.name.trim() ? p.name.trim() : `Project${pIdx + 1}`;
    const namespace = sanitizeIdent(typeof p.namespace === 'string' ? p.namespace : name, `Project${pIdx + 1}`);
    const rawMods = Array.isArray(p.modules) ? p.modules : [];
    const modules: LeanUIModule[] = rawMods.map((mRaw, mIdx) => {
      const m = (mRaw ?? {}) as Record<string, unknown>;
      const modId = typeof m.id === 'string' && m.id.trim() ? m.id : uid('mod');
      const modName = sanitizeIdent(typeof m.name === 'string' ? m.name : `Module${mIdx + 1}`, `Module${mIdx + 1}`);
      const rawKind = String(m.kind ?? 'screen') as ModuleKind;
      const kind: ModuleKind = VALID_MODULE_KINDS.has(rawKind) ? rawKind : 'screen';
      const rawGraph = (m.graph ?? {}) as Record<string, unknown>;
      const graph: SpecGraph = {
        title: typeof rawGraph.title === 'string' && rawGraph.title.trim() ? rawGraph.title : modName,
        nodes: Array.isArray(rawGraph.nodes) ? (cloneGraph(rawGraph.nodes) as GraphNode[]) : [],
        edges: Array.isArray(rawGraph.edges) ? (cloneGraph(rawGraph.edges) as GraphEdge[]) : []
      };
      return {
        id: modId,
        projectId: projId,
        name: modName,
        folder: normalizeFolderPath(typeof m.folder === 'string' ? m.folder : 'Views', 'Views'),
        kind,
        description: typeof m.description === 'string' ? m.description : undefined,
        tags: Array.isArray(m.tags) ? m.tags.map((t) => String(t)) : [kind],
        graph,
        version: typeof m.version === 'number' && Number.isFinite(m.version) ? m.version : 1
      };
    });

    const explicitFolders = Array.isArray(p.folders)
      ? p.folders.map((f) => normalizeFolderPath(String(f), '')).filter(Boolean)
      : [];
    const proj: LeanUIProject = {
      id: projId,
      name,
      namespace,
      description: typeof p.description === 'string' ? p.description : `${name} project`,
      color: typeof p.color === 'string' && p.color.trim() ? p.color : '#3b82f6',
      references: Array.isArray(p.references) ? p.references.map((r) => String(r)) : [],
      folders: explicitFolders,
      modules
    };
    proj.folders = getProjectFolders(proj);
    return proj;
  });

  const allModIds = new Set(projects.flatMap((p) => p.modules.map((m) => m.id)));
  const workflows: WorkflowLink[] = Array.isArray(obj.workflows)
    ? obj.workflows
        .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
        .map((w) => ({
          id: typeof w.id === 'string' && w.id.trim() ? w.id : uid('wf'),
          fromModuleId: String(w.fromModuleId ?? ''),
          fromPort: String(w.fromPort ?? 'output'),
          toModuleId: String(w.toModuleId ?? ''),
          toPort: String(w.toPort ?? 'input'),
          kind: (['navigate', 'event', 'state_sync', 'dependency'].includes(String(w.kind))
            ? String(w.kind)
            : 'navigate') as WorkflowLink['kind'],
          label: typeof w.label === 'string' ? w.label : 'Link',
          ...(typeof w.guardExpr === 'string' && w.guardExpr.trim() ? { guardExpr: w.guardExpr.trim() } : {}),
          ...(typeof w.transition === 'string' && ['none', 'fade', 'slide', 'modal'].includes(w.transition)
            ? { transition: w.transition as WorkflowLink['transition'] }
            : {}),
          ...(typeof w.payloadMapping === 'string' && w.payloadMapping.trim() ? { payloadMapping: w.payloadMapping.trim() } : {})
        }))
    : [];

  const activeCandidate = typeof obj.activeModuleId === 'string' ? obj.activeModuleId : '';
  const activeModuleId = allModIds.has(activeCandidate)
    ? activeCandidate
    : (projects.flatMap((p) => p.modules)[0]?.id ?? '');

  const entryCandidate = typeof obj.entryModuleId === 'string' ? obj.entryModuleId : '';
  const entryModuleId = allModIds.has(entryCandidate) ? entryCandidate : undefined;

  const rawLayout = obj.appFlowLayout && typeof obj.appFlowLayout === 'object' ? (obj.appFlowLayout as Record<string, unknown>) : null;
  let appFlowLayout: LeanUISolution['appFlowLayout'];
  if (rawLayout) {
    const positions: Record<string, { x: number; y: number }> = {};
    if (rawLayout.positions && typeof rawLayout.positions === 'object') {
      for (const [k, v] of Object.entries(rawLayout.positions as Record<string, unknown>)) {
        if (v && typeof v === 'object') {
          const pt = v as Record<string, unknown>;
          if (typeof pt.x === 'number' && typeof pt.y === 'number' && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
            positions[k] = { x: Math.round(pt.x), y: Math.round(pt.y) };
          }
        }
      }
    }
    const modeRaw = String(rawLayout.mode ?? '');
    appFlowLayout = {
      ...(modeRaw === 'layered' || modeRaw === 'swimlanes' || modeRaw === 'clusters' ? { mode: modeRaw } : {}),
      positions,
      ...(Array.isArray(rawLayout.collapsedProjects)
        ? { collapsedProjects: rawLayout.collapsedProjects.map((x) => String(x)) }
        : {})
    };
  }

  const scratchpads: ScratchpadBoard[] | undefined = Array.isArray(obj.scratchpads)
    ? (cloneGraph(obj.scratchpads) as ScratchpadBoard[]).filter(
        (b): b is ScratchpadBoard => Boolean(b && typeof b === 'object' && typeof b.id === 'string')
      )
    : undefined;

  const canvases: SpatialCanvasDocument[] | undefined = Array.isArray(obj.canvases)
    ? obj.canvases
        .map((c, idx) => normalizeSpatialCanvasDocument(c, idx + 1))
        .filter((c): c is SpatialCanvasDocument => Boolean(c))
    : undefined;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : uid('sln'),
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : 'Untitled Solution',
    description: typeof obj.description === 'string' ? obj.description : undefined,
    version: typeof obj.version === 'string' && obj.version.trim() ? obj.version : '2.0.0',
    schemaVersion: 2,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
    activeModuleId,
    ...(entryModuleId ? { entryModuleId } : {}),
    ...(appFlowLayout ? { appFlowLayout } : {}),
    ...(scratchpads && scratchpads.length > 0 ? { scratchpads } : {}),
    ...(canvases && canvases.length > 0 ? { canvases } : {}),
    projects,
    workflows
  };
}

export function extractModuleExports(mod: LeanUIModule): ModuleContractPort[] {
  const ports: ModuleContractPort[] = [];
  for (const n of mod.graph.nodes) {
    if (n.kind === 'state') {
      ports.push({ name: n.name, kind: 'state', portType: n.leanType });
    } else if (n.kind === 'collection' || n.kind === 'datasource' || n.kind === 'data_query') {
      ports.push({ name: n.name, kind: 'collection', portType: 'List' });
    } else if (n.kind === 'computed') {
      ports.push({ name: n.name, kind: 'computed', portType: n.leanType });
    } else if (n.kind === 'predicate') {
      ports.push({ name: n.name, kind: 'predicate', portType: 'Bool' });
    } else if (n.kind === 'action') {
      ports.push({ name: n.name, kind: 'action', portType: 'Event' });
    }
  }
  return ports;
}

export function getAllModules(solution: LeanUISolution): Array<{ project: LeanUIProject; module: LeanUIModule }> {
  const list: Array<{ project: LeanUIProject; module: LeanUIModule }> = [];
  for (const project of solution.projects) {
    for (const module of project.modules) {
      list.push({ project, module });
    }
  }
  return list;
}

export function findModuleInSolution(
  solution: LeanUISolution,
  moduleId: string
): { project: LeanUIProject; module: LeanUIModule } | null {
  const entry = getSolutionGraphIndex(solution).moduleById.get(moduleId);
  return entry ? { project: entry.project, module: entry.module } : null;
}

export function findProjectInSolution(solution: LeanUISolution, projectId: string): LeanUIProject | null {
  return getSolutionGraphIndex(solution).projectById.get(projectId) ?? null;
}

/** Build a large verified stress-test graph (e.g., 240 nodes across 8 organized groups) for Culling/LOD/Minimap testing. */
export function buildStressTestGraph(clusterCount = 8): SpecGraph {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const colors = ['#3b82f6', '#8b5cf6', '#10b981', '#06b6d4', '#f59e0b', '#ec4899', '#0ea5e9', '#a855f7'];

  const rootContainerId = 'stress_root';
  nodes.push({
    id: rootContainerId,
    category: 'view',
    kind: 'container',
    name: 'EnterpriseDashboard',
    tag: 'main',
    layout: 'grid',
    styleVariant: 'plain',
    x: 40,
    y: 40
  });

  for (let c = 0; c < clusterCount; c++) {
    const col = c % 4;
    const row = Math.floor(c / 4);
    const gx = 320 + col * 860;
    const gy = 40 + row * 680;

    nodes.push({
      id: `grp_c${c}`,
      category: 'organization',
      kind: 'group',
      name: `Domain Cluster ${c + 1}`,
      x: gx - 20,
      y: gy - 36,
      width: 810,
      height: 610,
      color: colors[c % colors.length]
    });

    // Each cluster has 30 nodes (8 * 30 = 240 nodes + 8 groups + 1 root = 249 nodes!)
    for (let u = 0; u < 5; u++) {
      const idx = c * 5 + u + 1;
      const uy = gy + u * 114;
      const stId = `st_m${idx}`;
      const cmpId = `cmp_m${idx}`;
      const actId = `act_m${idx}`;
      const invId = `inv_m${idx}`;
      const cardId = `vw_c${idx}`;
      const txtId = `vw_t${idx}`;

      nodes.push(
        {
          id: stId,
          category: 'viewmodel',
          kind: 'state',
          name: `metric${idx}`,
          leanType: 'Nat',
          initValue: String(idx % 5),
          x: gx,
          y: uy
        },
        {
          id: cmpId,
          category: 'viewmodel',
          kind: 'computed',
          name: `atCap${idx}`,
          leanType: 'Bool',
          expr: `metric${idx} >= 100`,
          x: gx + 250,
          y: uy
        },
        {
          id: actId,
          category: 'viewmodel',
          kind: 'action',
          name: `BumpMetric${idx}`,
          expr: `metric${idx} = Math.min(100, metric${idx} + 1)`,
          x: gx + 500,
          y: uy
        },
        {
          id: invId,
          category: 'viewmodel',
          kind: 'invariant',
          name: `boundMetric${idx}`,
          expr: `metric${idx} <= 100`,
          x: gx + 250,
          y: uy + 52
        },
        {
          id: cardId,
          category: 'view',
          kind: 'container',
          name: `MetricCard${idx}`,
          tag: 'section',
          layout: 'row',
          styleVariant: 'bordered',
          x: gx + 500,
          y: uy + 52
        },
        {
          id: txtId,
          category: 'view',
          kind: 'text',
          name: `MetricBadge${idx}`,
          tag: 'badge',
          staticText: '0',
          prefixText: `M${idx}: `,
          suffixText: '',
          x: gx + 750,
          y: uy
        }
      );

      edges.push(
        { id: `e_s_c_${idx}`, fromNode: stId, fromPort: 'val', toNode: cmpId, toPort: 'in' },
        { id: `e_s_i_${idx}`, fromNode: stId, fromPort: 'val', toNode: invId, toPort: 'check' },
        { id: `e_a_s_${idx}`, fromNode: actId, fromPort: 'effect', toNode: stId, toPort: 'mutate' },
        { id: `e_r_c_${idx}`, fromNode: rootContainerId, fromPort: 'children', toNode: cardId, toPort: 'parent' },
        { id: `e_c_t_${idx}`, fromNode: cardId, fromPort: 'children', toNode: txtId, toPort: 'parent' },
        { id: `e_s_t_${idx}`, fromNode: stId, fromPort: 'val', toNode: txtId, toPort: 'text' }
      );
    }
  }

  return {
    title: 'EnterpriseStressGrid',
    nodes,
    edges
  };
}

/** Default multi-project Enterprise SaaS Solution showcasing all 5 presets + shared ViewModels + cross-module Workflows. */
export function createDefaultSolution(): LeanUISolution {
  const counterPreset = clonePreset('counter');
  const cartPreset = clonePreset('cart');
  const formPreset = clonePreset('form');
  const tasksPreset = clonePreset('tasks');
  const inventoryPreset = clonePreset('inventory');
  const designPortalPreset = clonePreset('design_system');
  const hackerNewsPreset = clonePreset('hacker_news');
  const accessCrmPreset = clonePreset('access_crm');
  const firebaseBoardPreset = clonePreset('firebase_board');

  const sharedSessionGraph: SpecGraph = {
    title: 'SessionStore',
    nodes: [
      { id: 'sess_user', category: 'viewmodel', kind: 'state', name: 'operatorName', leanType: 'String', initValue: 'Architect', x: 40, y: 50 },
      { id: 'sess_quota', category: 'viewmodel', kind: 'state', name: 'apiQuota', leanType: 'Nat', initValue: '50', x: 40, y: 195 },
      { id: 'sess_ok', category: 'viewmodel', kind: 'predicate', name: 'hasQuota', expr: 'apiQuota > 0', x: 330, y: 120 },
      { id: 'sess_consume', category: 'viewmodel', kind: 'action', name: 'ConsumeQuota', expr: 'apiQuota = Math.max(0, apiQuota - 1)', x: 40, y: 340 },
      { id: 'sess_inv', category: 'viewmodel', kind: 'invariant', name: 'quotaNonNeg', expr: 'apiQuota >= 0', x: 330, y: 270 },
      { id: 'sess_card', category: 'view', kind: 'container', name: 'SessionBanner', tag: 'header', layout: 'row', styleVariant: 'bordered', x: 620, y: 120 },
      { id: 'sess_txt', category: 'view', kind: 'text', name: 'QuotaBadge', tag: 'badge', staticText: '50', prefixText: 'API Quota: ', suffixText: '', x: 900, y: 120 }
    ],
    edges: [
      { id: 'se1', fromNode: 'sess_quota', fromPort: 'val', toNode: 'sess_ok', toPort: 'in' },
      { id: 'se2', fromNode: 'sess_quota', fromPort: 'val', toNode: 'sess_inv', toPort: 'check' },
      { id: 'se3', fromNode: 'sess_consume', fromPort: 'effect', toNode: 'sess_quota', toPort: 'mutate' },
      { id: 'se4', fromNode: 'sess_card', fromPort: 'children', toNode: 'sess_txt', toPort: 'parent' },
      { id: 'se5', fromNode: 'sess_quota', fromPort: 'val', toNode: 'sess_txt', toPort: 'text' }
    ]
  };

  // Wire a cross-module ModuleRef in TaskManager pointing to CoreDesignSystem.SessionStore
  tasksPreset.nodes.push({
    id: 'mref_session',
    category: 'viewmodel',
    kind: 'module_ref',
    name: 'SessionRef',
    targetModuleId: 'mod_session',
    targetProjectId: 'proj_core',
    targetModuleName: 'SessionStore',
    importedSymbol: 'hasQuota',
    leanType: 'Bool',
    x: 40,
    y: 785
  });

  const projects: LeanUIProject[] = [
    {
      id: 'proj_core',
      name: 'CoreDesignSystem',
      namespace: 'Core',
      description: 'Shared verified ViewModels, Session stores, and primitive controls',
      color: '#8b5cf6',
      references: [],
      modules: [
        {
          id: 'mod_counter',
          projectId: 'proj_core',
          name: 'BoundedCounter',
          folder: 'Primitives',
          kind: 'component',
          description: 'Formally bounded Nat counter component',
          tags: ['core', 'proved', 'counter'],
          graph: counterPreset,
          version: 1
        },
        {
          id: 'mod_session',
          projectId: 'proj_core',
          name: 'SessionStore',
          folder: 'ViewModels',
          kind: 'viewmodel',
          description: 'Shared operator session & API quota guard',
          tags: ['auth', 'shared', 'viewmodel'],
          graph: sharedSessionGraph,
          version: 1
        },
        {
          id: 'mod_design_portal',
          projectId: 'proj_core',
          name: 'VerifiedDesignPortal',
          folder: 'DesignSystem',
          kind: 'design',
          description: 'Formally verified WCAG styles, localized i18n resources, Hoare rules & View constraints',
          tags: ['styles', 'i18n', 'proofs', 'wcag'],
          graph: designPortalPreset,
          version: 1
        },
        {
          id: 'mod_lean_workbench',
          projectId: 'proj_core',
          name: 'LeanTheoremWorkbench',
          folder: 'Proofs',
          kind: 'proof',
          description: 'Full Lean 4 proof workbench (inductive, macro, def, theorem/lemma) bridged directly into live App UI',
          tags: ['lean4', 'proofs', 'tactics', 'workbench'],
          graph: clonePreset('lean_workbench'),
          version: 1
        },
        {
          id: 'mod_templated_kit',
          projectId: 'proj_core',
          name: 'TemplatedDesignStudio',
          folder: 'Templates',
          kind: 'control_template',
          description: 'Reusable ControlTemplates with Resource Dictionary tokens, ContentPresenter & expanded UI widgets',
          tags: ['templates', 'resources', 'controls', 'widgets'],
          graph: clonePreset('templated_kit'),
          version: 1
        },
        {
          id: 'mod_verified_templates',
          projectId: 'proj_core',
          name: 'VerifiedTemplatesStudio',
          folder: 'Templates',
          kind: 'control_template',
          description: 'Multi-root ControlTemplates (Card, Grid, <button>) formally verified with WCAG AAA, Hoare triples & Lean 4 theorems',
          tags: ['templates', 'proofs', 'wcag', 'multi-root'],
          graph: clonePreset('verified_templates'),
          version: 1
        },
        {
          id: 'mod_custom_logic',
          projectId: 'proj_core',
          name: 'CustomLogicEngine',
          folder: 'Proofs/Logic',
          kind: 'workflow',
          description: 'Custom Lean 4 pricing defs, algebraic theorems, Multi-Rule Validator & Order Workflow FSM',
          tags: ['custom-logic', 'lean4', 'fsm', 'validator'],
          graph: clonePreset('custom_logic'),
          version: 1
        }
      ]
    },
    {
      id: 'proj_tasks',
      name: 'TaskWorkspace',
      namespace: 'Tasks',
      description: 'Task board screens with typed list collections and predicates',
      color: '#3b82f6',
      references: ['proj_core'],
      modules: [
        {
          id: 'mod_tasks',
          projectId: 'proj_tasks',
          name: 'TaskManager',
          folder: 'Screens',
          kind: 'screen',
          description: 'Verified task board with List.length_filter_le proof',
          tags: ['list', 'predicates', 'proved'],
          graph: tasksPreset,
          version: 1
        }
      ]
    },
    {
      id: 'proj_ops',
      name: 'InventoryOps',
      namespace: 'Ops',
      description: 'Warehouse inventory tables and composable audit sub-programs',
      color: '#10b981',
      references: ['proj_core'],
      modules: [
        {
          id: 'mod_inventory',
          projectId: 'proj_ops',
          name: 'InventoryDashboard',
          folder: 'Dashboards',
          kind: 'screen',
          description: 'Sortable hardware table + nested AuditCounter sub-program',
          tags: ['table', 'subprogram', 'proved'],
          graph: inventoryPreset,
          version: 1
        }
      ]
    },
    {
      id: 'proj_commerce',
      name: 'CommerceSuite',
      namespace: 'Commerce',
      description: 'Shopping cart and validated checkout registration flows',
      color: '#06b6d4',
      references: ['proj_core'],
      modules: [
        {
          id: 'mod_cart',
          projectId: 'proj_commerce',
          name: 'CartCalculator',
          folder: 'Checkout',
          kind: 'screen',
          description: 'Reactive cart pricing & quantity invariant screen',
          tags: ['commerce', 'cart'],
          graph: cartPreset,
          version: 1
        },
        {
          id: 'mod_form',
          projectId: 'proj_commerce',
          name: 'ValidatedForm',
          folder: 'Onboarding',
          kind: 'screen',
          description: 'Username & terms validated submission workflow',
          tags: ['form', 'validation'],
          graph: formPreset,
          version: 1
        }
      ]
    },
    {
      id: 'proj_datahub',
      name: 'DataConnectors',
      namespace: 'DataHub',
      description: 'Live Hacker News API, MS Access relational DB & Firebase Firestore / Local CSV apps',
      color: '#f97316',
      references: ['proj_core'],
      modules: [
        {
          id: 'mod_hacker_news',
          projectId: 'proj_datahub',
          name: 'HackerNewsReader',
          folder: 'OnlineFeeds',
          kind: 'data',
          description: 'Live Hacker News reader powered by official Firebase REST API & DataQuery filters',
          tags: ['hackernews', 'rest', 'firebase', 'online'],
          graph: hackerNewsPreset,
          version: 1
        },
        {
          id: 'mod_access_crm',
          projectId: 'proj_datahub',
          name: 'AccessOrderDatabase',
          folder: 'RelationalDB',
          kind: 'data',
          description: 'MS Access–style relational Customers & Orders DB with FK proofs & INNER JOIN query',
          tags: ['ms-access', 'sql', 'relational', 'fk'],
          graph: accessCrmPreset,
          version: 1
        },
        {
          id: 'mod_firebase_board',
          projectId: 'proj_datahub',
          name: 'FirebaseLiveWorkspace',
          folder: 'CloudAndFiles',
          kind: 'data',
          description: 'Modern Firebase Firestore realtime multi-tab sync & local CSV/JSON file importer',
          tags: ['firebase', 'firestore', 'csv', 'realtime'],
          graph: firebaseBoardPreset,
          version: 1
        }
      ]
    }
  ];

  const workflows: WorkflowLink[] = [
    {
      id: 'wf_1',
      fromModuleId: 'mod_session',
      fromPort: 'hasQuota',
      toModuleId: 'mod_tasks',
      toPort: 'AddTask',
      kind: 'dependency',
      label: 'Imports Session.hasQuota'
    },
    {
      id: 'wf_2',
      fromModuleId: 'mod_inventory',
      fromPort: 'RestockSample',
      toModuleId: 'mod_tasks',
      toPort: 'AddTask',
      kind: 'event',
      label: 'Low Stock → Create Task'
    },
    {
      id: 'wf_3',
      fromModuleId: 'mod_cart',
      fromPort: 'AddOne',
      toModuleId: 'mod_form',
      toPort: 'Submit',
      kind: 'navigate',
      label: 'Proceed to Checkout Form'
    },
    {
      id: 'wf_4',
      fromModuleId: 'mod_counter',
      fromPort: 'count',
      toModuleId: 'mod_inventory',
      toPort: 'items',
      kind: 'state_sync',
      label: 'Shared Bound Contract'
    },
    {
      id: 'wf_5',
      fromModuleId: 'mod_counter',
      fromPort: 'Increment',
      toModuleId: 'mod_cart',
      toPort: 'input',
      kind: 'navigate',
      label: 'Open Cart Calculator'
    },
    {
      id: 'wf_6',
      fromModuleId: 'mod_form',
      fromPort: 'Submit',
      toModuleId: 'mod_tasks',
      toPort: 'input',
      kind: 'navigate',
      label: 'Continue to Task Board'
    },
    {
      id: 'wf_7',
      fromModuleId: 'mod_design_portal',
      fromPort: 'output',
      toModuleId: 'mod_counter',
      toPort: 'input',
      kind: 'navigate',
      label: 'Inspect Bounded Counter'
    },
    {
      id: 'wf_8',
      fromModuleId: 'mod_session',
      fromPort: 'hasQuota',
      toModuleId: 'mod_cart',
      toPort: 'import_in',
      kind: 'dependency',
      label: 'Session Quota Guard → Cart'
    },
    {
      id: 'wf_9',
      fromModuleId: 'mod_session',
      fromPort: 'operatorName',
      toModuleId: 'mod_form',
      toPort: 'import_in',
      kind: 'dependency',
      label: 'Operator Context → Form'
    },
    {
      id: 'wf_10',
      fromModuleId: 'mod_session',
      fromPort: 'hasQuota',
      toModuleId: 'mod_custom_logic',
      toPort: 'import_in',
      kind: 'dependency',
      label: 'Quota Gate → Order FSM'
    },
    {
      id: 'wf_11',
      fromModuleId: 'mod_cart',
      fromPort: 'output',
      toModuleId: 'mod_custom_logic',
      toPort: 'input',
      kind: 'navigate',
      label: 'Checkout → Order Workflow'
    },
    {
      id: 'wf_12',
      fromModuleId: 'mod_custom_logic',
      fromPort: 'output',
      toModuleId: 'mod_inventory',
      toPort: 'RestockSample',
      kind: 'event',
      label: 'Fulfilled Order → Inventory Sync'
    },
    {
      id: 'wf_13',
      fromModuleId: 'mod_design_portal',
      fromPort: 'output',
      toModuleId: 'mod_templated_kit',
      toPort: 'import_in',
      kind: 'dependency',
      label: 'WCAG Tokens → Template Kit'
    },
    {
      id: 'wf_14',
      fromModuleId: 'mod_templated_kit',
      fromPort: 'output',
      toModuleId: 'mod_verified_templates',
      toPort: 'import_in',
      kind: 'dependency',
      label: 'Base Templates → Verified Suite'
    },
    {
      id: 'wf_15',
      fromModuleId: 'mod_lean_workbench',
      fromPort: 'output',
      toModuleId: 'mod_custom_logic',
      toPort: 'import_in',
      kind: 'dependency',
      label: 'Lean 4 Proofs → Pricing Engine'
    },
    {
      id: 'wf_16',
      fromModuleId: 'mod_access_crm',
      fromPort: 'output',
      toModuleId: 'mod_inventory',
      toPort: 'import_in',
      kind: 'dependency',
      label: 'Orders SQL JOIN → Ops Dashboard'
    },
    {
      id: 'wf_17',
      fromModuleId: 'mod_firebase_board',
      fromPort: 'output',
      toModuleId: 'mod_tasks',
      toPort: 'import_in',
      kind: 'state_sync',
      label: 'Realtime Firestore → Task Board'
    },
    {
      id: 'wf_18',
      fromModuleId: 'mod_hacker_news',
      fromPort: 'output',
      toModuleId: 'mod_firebase_board',
      toPort: 'import_in',
      kind: 'event',
      label: 'Live Feed Story → Pin Workspace'
    }
  ];

  const scratchpads: ScratchpadBoard[] = [
    {
      id: 'sp_enterprise_sandbox',
      name: 'Enterprise Multi-View & Test Data Lab',
      description: 'Compare BoundedCounter, CartCalculator & ValidatedForm live while driving them with Scenario presets & a Boundary Generator.',
      snapGrid: true,
      cards: [
        {
          id: 'sp_card_counter_mob',
          moduleId: 'mod_counter',
          title: 'BoundedCounter (Mobile)',
          x: 420,
          y: 40,
          width: 340,
          height: 360,
          viewport: 'mobile'
        },
        {
          id: 'sp_card_cart_desk',
          moduleId: 'mod_cart',
          title: 'CartCalculator (Desktop)',
          x: 800,
          y: 40,
          width: 480,
          height: 410,
          viewport: 'tablet'
        },
        {
          id: 'sp_card_form_tab',
          moduleId: 'mod_form',
          title: 'ValidatedForm (Tablet)',
          x: 420,
          y: 440,
          width: 460,
          height: 390,
          viewport: 'tablet'
        }
      ],
      dataNodes: [
        {
          id: 'sp_dn_scenarios',
          title: 'Commerce Scenarios',
          kind: 'scenario',
          x: 36,
          y: 40,
          color: '#8b5cf6',
          values: { count: 4, qty: 2, unitPrice: 25, username: 'AdaLovelace', agreed: true },
          activeScenarioId: 'scen_happy',
          scenarios: [
            {
              id: 'scen_happy',
              name: 'Happy Path',
              values: { count: 4, qty: 2, unitPrice: 25, username: 'AdaLovelace', agreed: true }
            },
            {
              id: 'scen_empty',
              name: 'Zero / Empty',
              values: { count: 0, qty: 0, unitPrice: 15, username: '', agreed: false }
            },
            {
              id: 'scen_limit',
              name: 'Max Boundary',
              values: { count: 10, qty: 20, unitPrice: 99, username: 'EnterpriseArchitect', agreed: true }
            }
          ]
        },
        {
          id: 'sp_dn_gen',
          title: 'Quantity Sweeper',
          kind: 'generator',
          x: 36,
          y: 360,
          color: '#10b981',
          values: { count: 4 },
          generator: {
            field: 'count',
            min: 0,
            max: 10,
            step: 2,
            mode: 'boundary',
            current: 4
          }
        }
      ],
      wires: [
        {
          id: 'sp_w_1',
          fromKind: 'data',
          fromNodeId: 'sp_dn_scenarios',
          fromField: '*',
          toCardId: 'sp_card_cart_desk',
          toField: '*',
          label: 'Scenario → Cart',
          enabled: true
        },
        {
          id: 'sp_w_2',
          fromKind: 'data',
          fromNodeId: 'sp_dn_scenarios',
          fromField: '*',
          toCardId: 'sp_card_form_tab',
          toField: '*',
          label: 'Scenario → Form',
          enabled: true
        },
        {
          id: 'sp_w_3',
          fromKind: 'data',
          fromNodeId: 'sp_dn_gen',
          fromField: 'count',
          toCardId: 'sp_card_counter_mob',
          toField: 'count',
          label: 'Sweep count',
          enabled: true
        },
        {
          id: 'sp_w_4',
          fromKind: 'preview',
          fromNodeId: 'sp_card_counter_mob',
          fromField: 'count',
          toCardId: 'sp_card_cart_desk',
          toField: 'qty',
          transformExpr: 'x',
          label: 'Counter → Cart qty',
          enabled: true
        }
      ],
      assertions: [
        {
          id: 'sp_ast_ent_1',
          name: 'BoundedCounter stays within [0..10]',
          cardId: 'sp_card_counter_mob',
          kind: 'invariant_holds',
          enabled: true
        },
        {
          id: 'sp_ast_ent_2',
          name: 'CartCalculator invariants hold across sweep',
          cardId: 'sp_card_cart_desk',
          kind: 'invariant_holds',
          enabled: true
        },
        {
          id: 'sp_ast_ent_3',
          name: 'Cart quantity mirrors counter non-negatively',
          cardId: 'sp_card_cart_desk',
          kind: 'expr',
          expr: 'qty >= 0',
          enabled: true
        }
      ]
    },
    {
      id: 'sp_enterprise_ops',
      name: 'Session, Tasks & Order FSM Test Harness',
      description: 'Inspect shared SessionStore quota alongside TaskManager, InventoryDashboard, and CustomLogicEngine.',
      snapGrid: true,
      cards: [
        {
          id: 'sp_ops_sess',
          moduleId: 'mod_session',
          title: 'SessionStore (Auth VM)',
          x: 410,
          y: 40,
          width: 360,
          height: 300,
          viewport: 'mobile'
        },
        {
          id: 'sp_ops_tasks',
          moduleId: 'mod_tasks',
          title: 'TaskManager (Workspace)',
          x: 810,
          y: 40,
          width: 470,
          height: 410,
          viewport: 'tablet'
        },
        {
          id: 'sp_ops_logic',
          moduleId: 'mod_custom_logic',
          title: 'CustomLogicEngine (FSM + Pricing)',
          x: 410,
          y: 380,
          width: 500,
          height: 410,
          viewport: 'tablet'
        }
      ],
      dataNodes: [
        {
          id: 'sp_ops_scen',
          title: 'Operator Quota Scenarios',
          kind: 'scenario',
          x: 36,
          y: 40,
          color: '#06b6d4',
          values: { operatorName: 'ReleaseLead', apiQuota: 50 },
          activeScenarioId: 'ops_active',
          scenarios: [
            { id: 'ops_active', name: 'Active Quota (50)', values: { operatorName: 'ReleaseLead', apiQuota: 50 } },
            { id: 'ops_low', name: 'Low Quota (1)', values: { operatorName: 'OnCallSRE', apiQuota: 1 } },
            { id: 'ops_zero', name: 'Exhausted (0)', values: { operatorName: 'GuestUser', apiQuota: 0 } }
          ]
        }
      ],
      wires: [
        {
          id: 'sp_ops_w1',
          fromKind: 'data',
          fromNodeId: 'sp_ops_scen',
          fromField: '*',
          toCardId: 'sp_ops_sess',
          toField: '*',
          label: 'Inject Operator Session',
          enabled: true
        }
      ],
      assertions: [
        {
          id: 'sp_ast_ops_1',
          name: 'SessionStore quota remains non-negative',
          cardId: 'sp_ops_sess',
          kind: 'invariant_holds',
          enabled: true
        },
        {
          id: 'sp_ast_ops_2',
          name: 'All Ops views satisfy invariants',
          cardId: '*',
          kind: 'invariant_holds',
          enabled: true
        }
      ]
    }
  ];

  return {
    id: 'sln_enterprise',
    name: 'LeanUI Enterprise Suite',
    version: '2.0.0',
    activeModuleId: 'mod_counter',
    projects,
    workflows,
    scratchpads
  };
}

/**
 * Deterministically generate an enterprise or hyper-scale Solution with `targetModuleCount`
 * (supports 1,200 to 10,000+ Views & ViewModels!) across up to 20 domain Projects × 5 folders,
 * complete with intra-domain folder flows, cross-domain workflows, a 249-node Stress Graph,
 * and pre-wired Scratchpad boards for live multi-view testing.
 */
export function generateLargeScaleSolution(targetModuleCount = 1200): LeanUISolution {
  const allDomainSpecs: Array<{ name: string; ns: string; color: string; folders: string[] }> = [
    { name: 'CoreDesignSystem', ns: 'Core', color: '#8b5cf6', folders: ['Atoms', 'Molecules', 'Layouts', 'Hooks', 'Tokens'] },
    { name: 'IdentityAuth', ns: 'Auth', color: '#3b82f6', folders: ['Login', 'SSO', 'Permissions', 'Sessions', 'MFA'] },
    { name: 'BillingLedger', ns: 'Billing', color: '#10b981', folders: ['Invoices', 'Subscriptions', 'Tax', 'Payouts', 'Disputes'] },
    { name: 'OrderFulfillment', ns: 'Orders', color: '#06b6d4', folders: ['Queue', 'Shipping', 'Returns', 'Tracking', 'SLA'] },
    { name: 'InventoryWMS', ns: 'WMS', color: '#f59e0b', folders: ['Bins', 'Receiving', 'Audits', 'Transfers', 'Forecasting'] },
    { name: 'CustomerCRM', ns: 'CRM', color: '#ec4899', folders: ['Accounts', 'Contacts', 'Pipeline', 'Tickets', 'Playbooks'] },
    { name: 'AnalyticsBI', ns: 'BI', color: '#0ea5e9', folders: ['Dashboards', 'Reports', 'Funnels', 'Alerts', 'Cohorts'] },
    { name: 'WorkflowEngine', ns: 'Flow', color: '#a855f7', folders: ['Triggers', 'Approvals', 'Schedulers', 'Logs', 'Webhooks'] },
    { name: 'CatalogPIM', ns: 'Catalog', color: '#14b8a6', folders: ['Products', 'Variants', 'Pricing', 'Media', 'Bundles'] },
    { name: 'ComplianceAudit', ns: 'Audit', color: '#f97316', folders: ['Policies', 'Proofs', 'Exports', 'Reviews', 'Evidence'] },
    { name: 'NotificationsHub', ns: 'Notify', color: '#6366f1', folders: ['Templates', 'Channels', 'Digests', 'Rules', 'Delivery'] },
    { name: 'AdminConsole', ns: 'Admin', color: '#ef4444', folders: ['Tenants', 'Flags', 'Quotas', 'Health', 'Backups'] },
    { name: 'PaymentsGateway', ns: 'Pay', color: '#22c55e', folders: ['Cards', 'ACH', 'Fraud', 'Settlements', 'Refunds'] },
    { name: 'SupplyChainERP', ns: 'ERP', color: '#eab308', folders: ['Vendors', 'PurchaseOrders', 'Customs', 'Freight', 'Contracts'] },
    { name: 'SupportDesk', ns: 'Support', color: '#f43f5e', folders: ['Inbox', 'Macros', 'KnowledgeBase', 'Escalations', 'CSAT'] },
    { name: 'TelemetryAPM', ns: 'APM', color: '#0284c7', folders: ['Traces', 'Metrics', 'Spans', 'Incidents', 'SLOs'] },
    { name: 'AIFeatureStudio', ns: 'AI', color: '#7c3aed', folders: ['Prompts', 'Evals', 'Agents', 'Guardrails', 'Datasets'] },
    { name: 'PartnerPortal', ns: 'Partner', color: '#0d9488', folders: ['Onboarding', 'Commissions', 'APIKeys', 'Sandbox', 'Docs'] },
    { name: 'MobileFieldOps', ns: 'Field', color: '#d97706', folders: ['Dispatch', 'Routes', 'Checklists', 'OfflineSync', 'Photos'] },
    { name: 'EnterpriseSecurity', ns: 'Sec', color: '#dc2626', folders: ['SIEM', 'Vault', 'RBAC', 'ZeroTrust', 'KeyRotation'] }
  ];

  // Keep 12 domains for classic <= 2,400 scale, expand to all 20 domains for 5,000–10,000+ hyper-scale!
  const domainSpecs = targetModuleCount > 2400 ? allDomainSpecs : allDomainSpecs.slice(0, 12);
  const kinds: ModuleKind[] = ['screen', 'viewmodel', 'component', 'workflow', 'control_template', 'data'];
  const perProject = Math.max(1, Math.ceil(targetModuleCount / domainSpecs.length));
  const projects: LeanUIProject[] = [];
  const workflows: WorkflowLink[] = [];
  let created = 0;

  domainSpecs.forEach((spec, pIdx) => {
    const projId = `proj_scale_${pIdx}`;
    const modules: LeanUIModule[] = [];
    const folderHeads = new Map<string, string>();

    // Put the flagship 249-node stress graph as module #1 in CoreDesignSystem
    if (pIdx === 0) {
      modules.push({
        id: 'mod_stress_240',
        projectId: projId,
        name: 'StressGrid_240Nodes',
        folder: 'Benchmarks',
        kind: 'screen',
        description: '249-node multi-cluster canvas benchmark for Frustum Culling, Zoom LOD & Minimap',
        tags: ['benchmark', 'stress', 'lod'],
        graph: buildStressTestGraph(8),
        version: 1
      });
      folderHeads.set('Benchmarks', 'mod_stress_240');
      created++;
    }

    while (modules.length < perProject && created < targetModuleCount) {
      const mIdx = modules.length + 1;
      const folder = spec.folders[mIdx % spec.folders.length];
      const kind = kinds[mIdx % kinds.length];
      const suffix =
        kind === 'viewmodel'
          ? 'VM'
          : kind === 'component'
            ? 'Widget'
            : kind === 'workflow'
              ? 'Flow'
              : kind === 'control_template'
                ? 'Template'
                : kind === 'data'
                  ? 'Store'
                  : 'View';
      const modName = `${spec.ns}${folder}${suffix}_${mIdx}`;
      const modId = `mod_s_${pIdx}_${mIdx}`;
      // Use a small deterministic set of caps (25/50/75/100) so structural graph verification caches cleanly at 10k scale!
      const cap = [25, 50, 75, 100][mIdx % 4];
      const initVal = String((mIdx * 3) % Math.min(15, cap));

      const graph: SpecGraph = {
        title: modName,
        nodes: [
          { id: `${modId}_st`, category: 'viewmodel', kind: 'state', name: 'count', leanType: 'Nat', initValue: initVal, x: 40, y: 40 },
          { id: `${modId}_act`, category: 'viewmodel', kind: 'action', name: 'Advance', expr: `count = Math.min(${cap}, count + 1)`, x: 40, y: 195 },
          { id: `${modId}_pred`, category: 'viewmodel', kind: 'predicate', name: 'isComplete', expr: `count >= ${cap}`, x: 330, y: 40 },
          { id: `${modId}_inv`, category: 'viewmodel', kind: 'invariant', name: 'withinCap', expr: `count <= ${cap}`, x: 330, y: 195 },
          { id: `${modId}_card`, category: 'view', kind: 'container', name: `${modName}Card`, tag: 'section', layout: 'col', styleVariant: 'card', x: 620, y: 95 },
          { id: `${modId}_txt`, category: 'view', kind: 'text', name: 'StatusBadge', tag: 'badge', staticText: initVal, prefixText: `${folder}: `, suffixText: ` / ${cap}`, x: 910, y: 40 },
          { id: `${modId}_btn`, category: 'view', kind: 'button', name: 'AdvanceBtn', label: `Advance ${folder}`, variant: 'primary', x: 910, y: 195 }
        ],
        edges: [
          { id: `${modId}_e1`, fromNode: `${modId}_st`, fromPort: 'val', toNode: `${modId}_pred`, toPort: 'in' },
          { id: `${modId}_e2`, fromNode: `${modId}_st`, fromPort: 'val', toNode: `${modId}_inv`, toPort: 'check' },
          { id: `${modId}_e3`, fromNode: `${modId}_act`, fromPort: 'effect', toNode: `${modId}_st`, toPort: 'mutate' },
          { id: `${modId}_e4`, fromNode: `${modId}_card`, fromPort: 'children', toNode: `${modId}_txt`, toPort: 'parent' },
          { id: `${modId}_e5`, fromNode: `${modId}_card`, fromPort: 'children', toNode: `${modId}_btn`, toPort: 'parent' },
          { id: `${modId}_e6`, fromNode: `${modId}_st`, fromPort: 'val', toNode: `${modId}_txt`, toPort: 'text' },
          { id: `${modId}_e7`, fromNode: `${modId}_pred`, fromPort: 'out', toNode: `${modId}_btn`, toPort: 'disabled' },
          { id: `${modId}_e8`, fromNode: `${modId}_btn`, fromPort: 'onClick', toNode: `${modId}_act`, toPort: 'trigger' }
        ]
      };

      modules.push({
        id: modId,
        projectId: projId,
        name: modName,
        folder,
        kind,
        tags: [spec.ns.toLowerCase(), folder.toLowerCase(), kind],
        graph,
        version: 1
      });
      if (!folderHeads.has(folder)) {
        folderHeads.set(folder, modId);
      }
      created++;
    }

    // Wire intra-project folder-to-folder hub links + local chain links so folder sub-clusters & neighborhood view are richly connected!
    const headList = [...folderHeads.values()];
    for (let h = 1; h < headList.length; h++) {
      workflows.push({
        id: `wf_folder_${pIdx}_${h}`,
        fromModuleId: headList[h - 1],
        fromPort: headList[h - 1] === 'mod_stress_240' ? 'output' : 'Advance',
        toModuleId: headList[h],
        toPort: 'Advance',
        kind: h % 2 === 0 ? 'navigate' : 'state_sync',
        label: `${spec.ns}: ${spec.folders[(h - 1) % spec.folders.length]} → ${spec.folders[h % spec.folders.length]}`
      });
    }
    // Add deterministic local workflow chains inside the project (every 5th module links to next)
    for (let k = 1; k < modules.length; k += 5) {
      const prev = modules[k - 1];
      const cur = modules[k];
      if (prev && cur) {
        workflows.push({
          id: `wf_in_${pIdx}_${k}`,
          fromModuleId: prev.id,
          fromPort: prev.id === 'mod_stress_240' ? 'output' : 'Advance',
          toModuleId: cur.id,
          toPort: 'Advance',
          kind: k % 15 === 0 ? 'event' : k % 10 === 0 ? 'state_sync' : 'navigate',
          label: `${prev.folder} → ${cur.folder}`
        });
      }
    }

    projects.push({
      id: projId,
      name: spec.name,
      namespace: spec.ns,
      description: `${spec.name} domain (${modules.length.toLocaleString()} Views & ViewModels across ${spec.folders.length} folders)`,
      color: spec.color,
      references: pIdx > 0 ? ['proj_scale_0'] : [],
      folders: pIdx === 0 ? ['Benchmarks', ...spec.folders] : [...spec.folders],
      modules
    });
  });

  // Connect representative cross-project workflows between adjacent & hub domains
  for (let i = 1; i < projects.length; i++) {
    const prevMod = projects[i - 1].modules[1] ?? projects[i - 1].modules[0];
    const curMod = projects[i].modules[0];
    if (prevMod && curMod) {
      workflows.push({
        id: `wf_scale_${i}`,
        fromModuleId: prevMod.id,
        fromPort: prevMod.id === 'mod_stress_240' ? 'output' : 'Advance',
        toModuleId: curMod.id,
        toPort: 'Advance',
        kind: i % 3 === 0 ? 'navigate' : i % 3 === 1 ? 'event' : 'dependency',
        label: `${projects[i - 1].namespace} → ${projects[i].namespace}`
      });
    }
    // Also link every 4th domain back to CoreDesignSystem hub or AnalyticsBI
    if (i >= 2 && i % 4 === 0 && projects[0].modules[1] && curMod) {
      workflows.push({
        id: `wf_hub_${i}`,
        fromModuleId: projects[0].modules[1].id,
        fromPort: 'count',
        toModuleId: curMod.id,
        toPort: 'count',
        kind: 'state_sync',
        label: `Core → ${projects[i].namespace} Telemetry`
      });
    }
  }

  // Build 2 pre-wired Scratchpad boards inspecting representative views across domains!
  const sampleMods = [
    projects[1]?.modules[0],
    projects[2]?.modules[0],
    projects[3]?.modules[0],
    projects[4]?.modules[0]
  ].filter((m): m is LeanUIModule => Boolean(m));

  const scratchpads: ScratchpadBoard[] = [];
  if (sampleMods.length >= 3) {
    scratchpads.push({
      id: 'sp_scale_cross_domain',
      name: 'Cross-Domain Live Inspection (10k Scale)',
      description: `Live Scratchpad probing ${created.toLocaleString()}-module enterprise views side-by-side with shared scenario & generator test data.`,
      snapGrid: true,
      cards: [
        {
          id: 'sp_sc_1',
          moduleId: sampleMods[0].id,
          title: `${sampleMods[0].name} (Mobile)`,
          x: 420,
          y: 40,
          width: 340,
          height: 310,
          viewport: 'mobile'
        },
        {
          id: 'sp_sc_2',
          moduleId: sampleMods[1].id,
          title: `${sampleMods[1].name} (Tablet)`,
          x: 800,
          y: 40,
          width: 440,
          height: 310,
          viewport: 'tablet'
        },
        {
          id: 'sp_sc_3',
          moduleId: sampleMods[2].id,
          title: `${sampleMods[2].name} (Derived 2×)`,
          x: 420,
          y: 390,
          width: 440,
          height: 310,
          viewport: 'tablet'
        }
      ],
      dataNodes: [
        {
          id: 'sp_sc_scen',
          title: 'Load Profile Scenarios',
          kind: 'scenario',
          x: 36,
          y: 40,
          color: '#8b5cf6',
          values: { count: 12 },
          activeScenarioId: 'sc_nominal',
          scenarios: [
            { id: 'sc_idle', name: 'Idle (0)', values: { count: 0 } },
            { id: 'sc_nominal', name: 'Nominal (12)', values: { count: 12 } },
            { id: 'sc_peak', name: 'Peak Cap (25)', values: { count: 25 } },
            { id: 'sc_breach', name: 'Invariant Breach (120)', values: { count: 120 } }
          ]
        },
        {
          id: 'sp_sc_gen',
          title: 'Boundary Stress Sweeper',
          kind: 'generator',
          x: 36,
          y: 340,
          color: '#10b981',
          values: { count: 0 },
          generator: {
            field: 'count',
            min: 0,
            max: 110,
            step: 15,
            mode: 'boundary',
            current: 0
          }
        }
      ],
      wires: [
        {
          id: 'sp_sc_w1',
          fromKind: 'data',
          fromNodeId: 'sp_sc_scen',
          fromField: 'count',
          toCardId: 'sp_sc_1',
          toField: 'count',
          label: 'Scenario count',
          enabled: true
        },
        {
          id: 'sp_sc_w2',
          fromKind: 'data',
          fromNodeId: 'sp_sc_gen',
          fromField: 'count',
          toCardId: 'sp_sc_2',
          toField: 'count',
          label: 'Sweep count',
          enabled: true
        },
        {
          id: 'sp_sc_w3',
          fromKind: 'preview',
          fromNodeId: 'sp_sc_1',
          fromField: 'count',
          toCardId: 'sp_sc_3',
          toField: 'count',
          transformExpr: 'x * 2',
          label: '2× Cascade',
          enabled: true
        }
      ],
      assertions: [
        {
          id: 'sp_sc_ast_1',
          name: 'Auth & Billing views hold invariants at nominal load',
          cardId: 'sp_sc_1',
          kind: 'invariant_holds',
          enabled: true
        },
        {
          id: 'sp_sc_ast_2',
          name: 'Derived Orders count stays non-negative',
          cardId: 'sp_sc_3',
          kind: 'expr',
          expr: 'count >= 0',
          enabled: true
        }
      ]
    });

    scratchpads.push({
      id: 'sp_scale_responsive_trio',
      name: 'Responsive 3-Viewport Audit (10k View)',
      description: `Verify ${sampleMods[0].name} simultaneously across Mobile, Tablet, and Desktop viewports with automated invariant assertions.`,
      snapGrid: true,
      cards: [
        { id: 'sp_rt_m', moduleId: sampleMods[0].id, title: `${sampleMods[0].name} · Mobile`, x: 400, y: 40, width: 340, height: 320, viewport: 'mobile' },
        { id: 'sp_rt_t', moduleId: sampleMods[0].id, title: `${sampleMods[0].name} · Tablet`, x: 780, y: 40, width: 460, height: 320, viewport: 'tablet' },
        { id: 'sp_rt_d', moduleId: sampleMods[0].id, title: `${sampleMods[0].name} · Desktop`, x: 400, y: 400, width: 620, height: 340, viewport: 'desktop' }
      ],
      dataNodes: [
        {
          id: 'sp_rt_scen',
          title: 'Viewport Test Scenarios',
          kind: 'scenario',
          x: 36,
          y: 40,
          color: '#06b6d4',
          values: { count: 8 },
          activeScenarioId: 'rt_nom',
          scenarios: [
            { id: 'rt_zero', name: 'Zero (0)', values: { count: 0 } },
            { id: 'rt_nom', name: 'Nominal (8)', values: { count: 8 } },
            { id: 'rt_cap', name: 'At Cap (25)', values: { count: 25 } }
          ]
        }
      ],
      wires: [
        { id: 'sp_rt_w1', fromKind: 'data', fromNodeId: 'sp_rt_scen', fromField: '*', toCardId: 'sp_rt_m', toField: '*', label: '→ Mobile', enabled: true },
        { id: 'sp_rt_w2', fromKind: 'data', fromNodeId: 'sp_rt_scen', fromField: '*', toCardId: 'sp_rt_t', toField: '*', label: '→ Tablet', enabled: true },
        { id: 'sp_rt_w3', fromKind: 'data', fromNodeId: 'sp_rt_scen', fromField: '*', toCardId: 'sp_rt_d', toField: '*', label: '→ Desktop', enabled: true }
      ],
      assertions: [
        { id: 'sp_rt_ast_1', name: 'All 3 responsive viewports satisfy invariants', cardId: '*', kind: 'invariant_holds', enabled: true }
      ]
    });
  }

  return {
    id: targetModuleCount >= 5000 ? 'sln_scale_10k' : 'sln_scale_1200',
    name:
      targetModuleCount >= 5000
        ? `Hyper-Scale Enterprise Cloud (${created.toLocaleString()} Modules)`
        : `Enterprise Scale (${created.toLocaleString()} Modules)`,
    description: `${created.toLocaleString()} formally verified Views & ViewModels across ${projects.length} domain projects with hierarchical folder sub-clusters and pre-wired Scratchpad boards.`,
    version: '2.0.0',
    schemaVersion: 2,
    activeModuleId: projects[1]?.modules[0]?.id ?? 'mod_stress_240',
    entryModuleId: projects[1]?.modules[0]?.id ?? 'mod_stress_240',
    projects,
    workflows,
    scratchpads
  };
}

export function createNewProject(solution: LeanUISolution, rawName: string, color = '#3b82f6'): LeanUIProject {
  const name = sanitizeIdent(rawName, `Project${solution.projects.length + 1}`);
  const project: LeanUIProject = {
    id: uid('proj'),
    name,
    namespace: name,
    description: `${name} LeanUI project`,
    color,
    references: solution.projects[0] ? [solution.projects[0].id] : [],
    modules: []
  };
  solution.projects.push(project);
  return project;
}

export function createNewModule(
  solution: LeanUISolution,
  projectId: string,
  rawName: string,
  kind: ModuleKind = 'screen',
  folder = 'Views'
): LeanUIModule | null {
  const proj = findProjectInSolution(solution, projectId);
  if (!proj) return null;
  const name = sanitizeIdent(rawName, `Module${proj.modules.length + 1}`);
  const id = uid('mod');
  const mod: LeanUIModule = {
    id,
    projectId: proj.id,
    name,
    folder: folder.trim() || 'Views',
    kind,
    tags: [kind, proj.namespace.toLowerCase()],
    version: 1,
    graph: {
      title: name,
      nodes: [
        { id: uid('st'), category: 'viewmodel', kind: 'state', name: 'value', leanType: 'Nat', initValue: '0', x: 40, y: 50 },
        { id: uid('act'), category: 'viewmodel', kind: 'action', name: 'Increment', expr: 'value = Math.min(10, value + 1)', x: 40, y: 205 },
        { id: uid('inv'), category: 'viewmodel', kind: 'invariant', name: 'withinBound', expr: 'value <= 10', x: 330, y: 50 },
        { id: uid('vw'), category: 'view', kind: 'container', name: `${name}Card`, tag: 'section', layout: 'col', styleVariant: 'card', x: 620, y: 90 },
        { id: uid('txt'), category: 'view', kind: 'text', name: 'ValueText', tag: 'badge', staticText: '0', prefixText: `${name}: `, suffixText: '', x: 910, y: 40 },
        { id: uid('btn'), category: 'view', kind: 'button', name: 'IncBtn', label: '+ Increment', variant: 'primary', x: 910, y: 195 }
      ],
      edges: []
    }
  };
  const [st, act, inv, card, txt, btn] = mod.graph.nodes;
  mod.graph.edges.push(
    { id: uid('e'), fromNode: st.id, fromPort: 'val', toNode: inv.id, toPort: 'check' },
    { id: uid('e'), fromNode: act.id, fromPort: 'effect', toNode: st.id, toPort: 'mutate' },
    { id: uid('e'), fromNode: card.id, fromPort: 'children', toNode: txt.id, toPort: 'parent' },
    { id: uid('e'), fromNode: card.id, fromPort: 'children', toNode: btn.id, toPort: 'parent' },
    { id: uid('e'), fromNode: st.id, fromPort: 'val', toNode: txt.id, toPort: 'text' },
    { id: uid('e'), fromNode: btn.id, fromPort: 'onClick', toNode: act.id, toPort: 'trigger' }
  );
  proj.modules.push(mod);
  return mod;
}

export function deleteModuleFromSolution(solution: LeanUISolution, moduleId: string): boolean {
  for (const proj of solution.projects) {
    const idx = proj.modules.findIndex((m) => m.id === moduleId);
    if (idx !== -1) {
      proj.modules.splice(idx, 1);
      solution.workflows = solution.workflows.filter((w) => w.fromModuleId !== moduleId && w.toModuleId !== moduleId);
      if (solution.activeModuleId === moduleId) {
        const next = getAllModules(solution)[0];
        solution.activeModuleId = next ? next.module.id : '';
      }
      return true;
    }
  }
  return false;
}

export function addWorkflowLink(solution: LeanUISolution, link: Omit<WorkflowLink, 'id'>): WorkflowLink {
  const created: WorkflowLink = { id: uid('wf'), ...link };
  solution.workflows.push(created);
  return created;
}

export function removeWorkflowLink(solution: LeanUISolution, linkId: string): void {
  solution.workflows = solution.workflows.filter((w) => w.id !== linkId);
}

/**
 * Flatten a Solution hierarchy (`Project -> Folder -> Module`) into a linear array
 * of currently visible rows for O(1) Virtual Scrolling of 1,000+ modules.
 */
export function flattenSolutionTree(
  solution: LeanUISolution,
  expandedIds: Set<string>,
  filterQuery = '',
  kindFilter: ModuleKind | 'all' = 'all'
): SolutionTreeRow[] {
  const q = filterQuery.trim().toLowerCase();
  const isFiltering = q.length > 0 || kindFilter !== 'all';
  const rows: SolutionTreeRow[] = [];

  const allCanvases = solution.canvases ?? [];
  const validProjIds = new Set(solution.projects.map((p) => p.id));

  // Emit Solution-level Spatial Canvases folder when present (hidden only if filtered to a specific module kind)
  const solutionCanvases = allCanvases.filter((c) => {
    if (c.projectId && validProjIds.has(c.projectId)) return false;
    if (kindFilter !== 'all') return false;
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.description || '').toLowerCase().includes(q) ||
      'canvas'.includes(q)
    );
  });

  if (solutionCanvases.length > 0) {
    const slnCanvasFolderId = '__solution__::canvases';
    const slnCanvasExpanded = isFiltering || expandedIds.has(slnCanvasFolderId) || !expandedIds.has('__collapsed_sln_canvases__');
    rows.push({
      id: slnCanvasFolderId,
      rowType: 'folder',
      depth: 0,
      label: 'Solution Canvases',
      projectId: '__solution__',
      folderPath: 'Canvases',
      count: solutionCanvases.length,
      expanded: slnCanvasExpanded
    });
    if (slnCanvasExpanded) {
      for (const c of solutionCanvases) {
        rows.push({
          id: `canvas_row:${c.id}`,
          rowType: 'canvas',
          depth: 1,
          label: `${c.name}.canvas`,
          projectId: '__solution__',
          folderPath: c.folder || 'Canvases',
          canvasId: c.id,
          cardCount: c.cards.filter((x) => x.kind !== 'group').length
        });
      }
    }
  }

  for (const proj of solution.projects) {
    const matchingModules = proj.modules.filter((m) => {
      if (kindFilter !== 'all' && m.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.folder.toLowerCase().includes(q) ||
        proj.name.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    const matchingProjCanvases = allCanvases.filter((c) => {
      if (c.projectId !== proj.id) return false;
      if (kindFilter !== 'all') return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.folder || 'Canvases').toLowerCase().includes(q) ||
        proj.name.toLowerCase().includes(q) ||
        'canvas'.includes(q)
      );
    });

    if (isFiltering && matchingModules.length === 0 && matchingProjCanvases.length === 0) continue;

    const projExpanded = isFiltering || expandedIds.has(proj.id);
    rows.push({
      id: proj.id,
      rowType: 'project',
      depth: 0,
      label: proj.name,
      projectId: proj.id,
      color: proj.color,
      count: matchingModules.length + matchingProjCanvases.length,
      expanded: projExpanded
    });

    if (!projExpanded) continue;

    // Build nested folder tree (supports slash-separated paths like "Proofs/Logic" + explicit empty folders + Canvases)
    interface FolderTreeNode {
      name: string;
      path: string;
      children: Map<string, FolderTreeNode>;
      modules: LeanUIModule[];
      canvases: SpatialCanvasDocument[];
      totalItems: number;
    }

    const rootFolderNode: FolderTreeNode = {
      name: '',
      path: '',
      children: new Map(),
      modules: [],
      canvases: [],
      totalItems: 0
    };

    const ensureFolderNode = (rawPath: string): FolderTreeNode => {
      const norm = normalizeFolderPath(rawPath, 'Root');
      const parts = norm.split('/');
      let cur = rootFolderNode;
      let acc = '';
      for (const seg of parts) {
        acc = acc ? `${acc}/${seg}` : seg;
        let child = cur.children.get(seg);
        if (!child) {
          child = { name: seg, path: acc, children: new Map(), modules: [], canvases: [], totalItems: 0 };
          cur.children.set(seg, child);
        }
        cur = child;
      }
      return cur;
    };

    // Include explicit folders (even when empty!) when not filtering
    if (!isFiltering && Array.isArray(proj.folders)) {
      for (const f of proj.folders) {
        if (f && f.trim()) ensureFolderNode(f);
      }
    }

    for (const m of matchingModules) {
      const node = ensureFolderNode(m.folder || 'Root');
      node.modules.push(m);
    }

    for (const c of matchingProjCanvases) {
      const node = ensureFolderNode(c.folder || 'Canvases');
      node.canvases.push(c);
    }

    const computeCounts = (node: FolderTreeNode): number => {
      let total = node.modules.length + node.canvases.length;
      for (const child of node.children.values()) {
        total += computeCounts(child);
      }
      node.totalItems = total;
      return total;
    };
    computeCounts(rootFolderNode);

    const emitFolderChildren = (parent: FolderTreeNode, depth: number) => {
      const sortedFolders = [...parent.children.values()].sort((a, b) => a.name.localeCompare(b.name));
      for (const folder of sortedFolders) {
        if (isFiltering && folder.totalItems === 0) continue;
        const folderId = `${proj.id}::folder::${folder.path}`;
        const folderExpanded = isFiltering || expandedIds.has(folderId);
        rows.push({
          id: folderId,
          rowType: 'folder',
          depth,
          label: folder.name,
          projectId: proj.id,
          folderPath: folder.path,
          count: folder.totalItems,
          expanded: folderExpanded
        });
        if (!folderExpanded) continue;
        emitFolderChildren(folder, depth + 1);
        for (const c of folder.canvases) {
          rows.push({
            id: `canvas_row:${c.id}`,
            rowType: 'canvas',
            depth: depth + 1,
            label: `${c.name}.canvas`,
            projectId: proj.id,
            folderPath: folder.path,
            canvasId: c.id,
            cardCount: c.cards.filter((x) => x.kind !== 'group').length
          });
        }
        for (const mod of folder.modules) {
          rows.push({
            id: mod.id,
            rowType: 'module',
            depth: depth + 1,
            label: mod.name,
            projectId: proj.id,
            folderPath: folder.path,
            moduleId: mod.id,
            kind: mod.kind,
            tags: mod.tags,
            nodeCount: mod.graph.nodes.length
          });
        }
      }
    };

    emitFolderChildren(rootFolderNode, 1);
  }

  return rows;
}

export function cloneSolution(solution: LeanUISolution): LeanUISolution {
  return cloneGraph(solution);
}

export * from './templates.js';
export * from './architecture.js';
export * from './module-graph.js';
export * from './scale-index.js';
export * from './scratchpad.js';
export * from './spatial-canvas.js';
