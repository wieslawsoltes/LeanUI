import { clonePreset } from '../presets/index.js';
import type {
  GraphEdge,
  GraphNode,
  LeanUIModule,
  LeanUIProject,
  LeanUISolution,
  ModuleContractPort,
  ModuleKind,
  SpecGraph,
  WorkflowLink
} from '../types.js';
import { cloneGraph, sanitizeIdent, uid } from '../utils.js';

export interface SolutionTreeRow {
  id: string;
  rowType: 'project' | 'folder' | 'module';
  depth: number;
  label: string;
  projectId: string;
  moduleId?: string;
  folderPath?: string;
  kind?: ModuleKind;
  color?: string;
  count?: number;
  expanded?: boolean;
  tags?: string[];
  nodeCount?: number;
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
  'workflow'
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
  for (const project of solution.projects) {
    const mod = project.modules.find((m) => m.id === moduleId);
    if (mod) return { project, module: mod };
  }
  return null;
}

export function findProjectInSolution(solution: LeanUISolution, projectId: string): LeanUIProject | null {
  return solution.projects.find((p) => p.id === projectId) || null;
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
    }
  ];

  return {
    id: 'sln_enterprise',
    name: 'LeanUI Enterprise Suite',
    version: '2.0.0',
    activeModuleId: 'mod_counter',
    projects,
    workflows
  };
}

/**
 * Deterministically generate an enterprise-scale Solution with `targetModuleCount` (default 1,200)
 * Views & ViewModels across 12 domain Projects + a 249-node Stress Graph module for live performance testing.
 */
export function generateLargeScaleSolution(targetModuleCount = 1200): LeanUISolution {
  const domainSpecs: Array<{ name: string; ns: string; color: string; folders: string[] }> = [
    { name: 'CoreDesignSystem', ns: 'Core', color: '#8b5cf6', folders: ['Atoms', 'Molecules', 'Layouts', 'Hooks'] },
    { name: 'IdentityAuth', ns: 'Auth', color: '#3b82f6', folders: ['Login', 'SSO', 'Permissions', 'Sessions'] },
    { name: 'BillingLedger', ns: 'Billing', color: '#10b981', folders: ['Invoices', 'Subscriptions', 'Tax', 'Payouts'] },
    { name: 'OrderFulfillment', ns: 'Orders', color: '#06b6d4', folders: ['Queue', 'Shipping', 'Returns', 'Tracking'] },
    { name: 'InventoryWMS', ns: 'WMS', color: '#f59e0b', folders: ['Bins', 'Receiving', 'Audits', 'Transfers'] },
    { name: 'CustomerCRM', ns: 'CRM', color: '#ec4899', folders: ['Accounts', 'Contacts', 'Pipeline', 'Tickets'] },
    { name: 'AnalyticsBI', ns: 'BI', color: '#0ea5e9', folders: ['Dashboards', 'Reports', 'Funnels', 'Alerts'] },
    { name: 'WorkflowEngine', ns: 'Flow', color: '#a855f7', folders: ['Triggers', 'Approvals', 'Schedulers', 'Logs'] },
    { name: 'CatalogPIM', ns: 'Catalog', color: '#14b8a6', folders: ['Products', 'Variants', 'Pricing', 'Media'] },
    { name: 'ComplianceAudit', ns: 'Audit', color: '#f97316', folders: ['Policies', 'Proofs', 'Exports', 'Reviews'] },
    { name: 'NotificationsHub', ns: 'Notify', color: '#6366f1', folders: ['Templates', 'Channels', 'Digests', 'Rules'] },
    { name: 'AdminConsole', ns: 'Admin', color: '#ef4444', folders: ['Tenants', 'Flags', 'Quotas', 'Health'] }
  ];

  const kinds: ModuleKind[] = ['screen', 'viewmodel', 'component', 'workflow'];
  const perProject = Math.max(1, Math.ceil(targetModuleCount / domainSpecs.length));
  const projects: LeanUIProject[] = [];
  const workflows: WorkflowLink[] = [];
  let created = 0;

  domainSpecs.forEach((spec, pIdx) => {
    const projId = `proj_scale_${pIdx}`;
    const modules: LeanUIModule[] = [];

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
      created++;
    }

    while (modules.length < perProject && created < targetModuleCount) {
      const mIdx = modules.length + 1;
      const folder = spec.folders[mIdx % spec.folders.length];
      const kind = kinds[mIdx % kinds.length];
      const modName = `${spec.ns}${folder}${kind === 'viewmodel' ? 'VM' : kind === 'component' ? 'Widget' : kind === 'workflow' ? 'Flow' : 'View'}_${mIdx}`;
      const modId = `mod_s_${pIdx}_${mIdx}`;
      const cap = 10 + (mIdx % 90);

      const graph: SpecGraph = {
        title: modName,
        nodes: [
          { id: `${modId}_st`, category: 'viewmodel', kind: 'state', name: 'count', leanType: 'Nat', initValue: '0', x: 40, y: 40 },
          { id: `${modId}_act`, category: 'viewmodel', kind: 'action', name: 'Advance', expr: `count = Math.min(${cap}, count + 1)`, x: 40, y: 195 },
          { id: `${modId}_pred`, category: 'viewmodel', kind: 'predicate', name: 'isComplete', expr: `count >= ${cap}`, x: 330, y: 40 },
          { id: `${modId}_inv`, category: 'viewmodel', kind: 'invariant', name: 'withinCap', expr: `count <= ${cap}`, x: 330, y: 195 },
          { id: `${modId}_card`, category: 'view', kind: 'container', name: `${modName}Card`, tag: 'section', layout: 'col', styleVariant: 'card', x: 620, y: 95 },
          { id: `${modId}_txt`, category: 'view', kind: 'text', name: 'StatusBadge', tag: 'badge', staticText: '0', prefixText: `${folder}: `, suffixText: ` / ${cap}`, x: 910, y: 40 },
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
      created++;
    }

    projects.push({
      id: projId,
      name: spec.name,
      namespace: spec.ns,
      description: `${spec.name} domain (${modules.length} Views & ViewModels)`,
      color: spec.color,
      references: pIdx > 0 ? ['proj_scale_0'] : [],
      modules
    });
  });

  // Connect representative cross-project workflows between the 12 projects
  for (let i = 1; i < projects.length; i++) {
    const prevMod = projects[i - 1].modules[0];
    const curMod = projects[i].modules[0];
    if (prevMod && curMod) {
      workflows.push({
        id: `wf_scale_${i}`,
        fromModuleId: prevMod.id,
        fromPort: 'Advance',
        toModuleId: curMod.id,
        toPort: 'Advance',
        kind: i % 3 === 0 ? 'navigate' : i % 3 === 1 ? 'event' : 'dependency',
        label: `${projects[i - 1].namespace} → ${projects[i].namespace}`
      });
    }
  }

  return {
    id: 'sln_scale_1200',
    name: `Enterprise Scale (${created} Modules)`,
    version: '2.0.0',
    activeModuleId: 'mod_stress_240',
    projects,
    workflows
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

    if (isFiltering && matchingModules.length === 0) continue;

    const projExpanded = isFiltering || expandedIds.has(proj.id);
    rows.push({
      id: proj.id,
      rowType: 'project',
      depth: 0,
      label: proj.name,
      projectId: proj.id,
      color: proj.color,
      count: matchingModules.length,
      expanded: projExpanded
    });

    if (!projExpanded) continue;

    // Build nested folder tree (supports slash-separated paths like "Proofs/Logic" + explicit empty folders)
    interface FolderTreeNode {
      name: string;
      path: string;
      children: Map<string, FolderTreeNode>;
      modules: LeanUIModule[];
      totalModules: number;
    }

    const rootFolderNode: FolderTreeNode = {
      name: '',
      path: '',
      children: new Map(),
      modules: [],
      totalModules: 0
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
          child = { name: seg, path: acc, children: new Map(), modules: [], totalModules: 0 };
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

    const computeCounts = (node: FolderTreeNode): number => {
      let total = node.modules.length;
      for (const child of node.children.values()) {
        total += computeCounts(child);
      }
      node.totalModules = total;
      return total;
    };
    computeCounts(rootFolderNode);

    const emitFolderChildren = (parent: FolderTreeNode, depth: number) => {
      const sortedFolders = [...parent.children.values()].sort((a, b) => a.name.localeCompare(b.name));
      for (const folder of sortedFolders) {
        if (isFiltering && folder.totalModules === 0) continue;
        const folderId = `${proj.id}::folder::${folder.path}`;
        const folderExpanded = isFiltering || expandedIds.has(folderId);
        rows.push({
          id: folderId,
          rowType: 'folder',
          depth,
          label: folder.name,
          projectId: proj.id,
          folderPath: folder.path,
          count: folder.totalModules,
          expanded: folderExpanded
        });
        if (!folderExpanded) continue;
        emitFolderChildren(folder, depth + 1);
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
