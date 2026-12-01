import {
  applyActionToState,
  cloneGraph,
  computeCausalTrace,
  computeNeighborhood,
  computeWcagContrastX10,
  escapeHtml,
  evaluateFullEnv,
  formatContrastRatio,
  getAllModules,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getSolutionGraphIndex,
  getViewChildren,
  resolveModuleGraph,
  type GraphNode,
  type LeanUIModule,
  type SpecGraph,
  type ViewNode
} from '@leanui/core';
import {
  recordRuntimeStep,
  toRuntimeGraph,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { showToast } from './dom.js';
import {
  evaluateModuleSummary,
  getModuleRuntimeState,
  propagateWorkflowEffects,
  renderLiveModuleUi
} from './module-live-renderer.js';
import { renderControlTemplateLiveCard } from './preview-nodes.js';
import { updatePreviewBindings } from './preview.js';
import {
  SpatialCameraRig,
  projectOrtho3D,
  quatFromElevAzim,
  quatToCssMatrix3d,
  quatToMat3,
  quatToOrientationAngles,
  transformLocalBoxPoint,
  type Quat,
  type SpatialBox3D
} from './spatial-camera.js';
import { renderViewCubeMarkup, syncViewCubeTransform, wireViewCube } from './view-cube.js';

export type ExplodeScope = 'module' | 'solution';

interface CadItem3D {
  id: string;
  partNo: string;
  label: string;
  kind: string;
  planeIndex: 0 | 1 | 2 | 3;
  planeName: string;
  accent: string;
  x: number;
  y: number;
  z: number;
  rawZ: number;
  w: number;
  h: number;
  subText: string;
  badgeText?: string;
  badgeOk?: boolean;
  sourceNode?: GraphNode;
  sourceModule?: LeanUIModule;
  viewDepth?: number;
}

interface CadPlaneRect {
  idx: 0 | 1 | 2 | 3;
  name: string;
  color: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
}

interface CadLink3D {
  id: string;
  fromId: string;
  toId: string;
  color: string;
  label: string;
  kind: 'state' | 'action' | 'style' | 'hierarchy' | 'flow';
  dashed?: boolean;
}

const PLANE_META = [
  { idx: 0 as const, id: 'state', name: 'L0 · State, Data & Proofs', color: '#3b82f6' },
  { idx: 1 as const, id: 'logic', name: 'L1 · Logic, Actions & Flow', color: '#f59e0b' },
  { idx: 2 as const, id: 'design', name: 'L2 · Design & Templates', color: '#d946ef' },
  { idx: 3 as const, id: 'ui', name: 'L3 · Exploded Live UI Parts', color: '#06b6d4' }
];

class ExplodeStageController {
  private scope: ExplodeScope = 'module';
  private explodeFactor = 0.72;
  /** User-configurable assembly tilt in degrees: 0° = Front-based Upright Layers (+Z), 90° = Floor-to-Roof Horizontal Stack (-Y) */
  private layerTilt = 0;
  private showLeaders = true;
  private showCallouts = true;
  private xrayGlass = true;
  private animateFlow = true;
  private showInspector = true;
  private visiblePlanes = new Set<number>([0, 1, 2, 3]);
  private selectedItemId: string | null = null;
  private hoveredItemId: string | null = null;

  private items: CadItem3D[] = [];
  private planes: CadPlaneRect[] = [];
  private links: CadLink3D[] = [];
  private lastState: StudioState | null = null;
  private lastContextKey = '';
  private needsAutoFit = true;

  private camera: SpatialCameraRig;

  constructor() {
    const homeQuat = this.getOptimalIsoQuat();
    this.camera = new SpatialCameraRig({
      initial: { quat: homeQuat, zoom: 0.78, panX: 0, panY: 0 },
      homeQuat,
      onUpdate: () => this.applyCameraAndConnectors(),
      getFitBoxes: () => this.computeVisibleBoxes(),
      getFitPadding: () => ({ top: 54, right: 124, bottom: 64, left: 28 })
    });
  }

  /** Returns the cleanest Front-based isometric camera angle for the active assembly tilt. */
  private getOptimalIsoQuat(): Quat {
    return this.layerTilt >= 45 ? quatFromElevAzim(48, -22) : quatFromElevAzim(18, -28);
  }

  /** Applies exact `rotateX(+layerTilt)` around assembly centroid: 0° = Upright Front (+Z), 90° = Floor Stack facing TOP (-Y). */
  private toWorldPos(x: number, y: number, z: number): { x: number; y: number; z: number } {
    if (this.layerTilt === 0) return { x, y, z };
    return transformLocalBoxPoint(0, 0, 0, x, y, z, this.layerTilt, 0);
  }

  public setScope(scope: ExplodeScope): void {
    if (this.scope !== scope) {
      this.scope = scope;
      this.selectedItemId = null;
      this.needsAutoFit = true;
    }
  }

  public getScope(): ExplodeScope {
    return this.scope;
  }

  private computeVisibleBoxes(): SpatialBox3D[] {
    const boxes: SpatialBox3D[] = [];
    const rx = this.layerTilt;
    for (const p of this.planes) {
      if (!this.visiblePlanes.has(p.idx)) continue;
      const wp = this.toWorldPos(p.x, p.y, p.z);
      boxes.push({ x: wp.x, y: wp.y, z: wp.z, w: p.w, h: p.h, rotX: rx });
    }
    for (const it of this.items) {
      if (!this.visiblePlanes.has(it.planeIndex)) continue;
      const wp = this.toWorldPos(it.x, it.y, it.z);
      boxes.push({ x: wp.x, y: wp.y, z: wp.z, w: it.w, h: it.h, rotX: rx });
    }
    return boxes;
  }

  private finalizeCentroidsAndPlanes(rawItems: CadItem3D[], layerGap: number): { items: CadItem3D[]; planes: CadPlaneRect[] } {
    if (!rawItems.length) return { items: [], planes: [] };
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const it of rawItems) {
      if (it.rawZ < minZ) minZ = it.rawZ;
      if (it.rawZ > maxZ) maxZ = it.rawZ;
    }
    const midZ = (minZ + maxZ) / 2;
    const items = rawItems.map((it) => ({ ...it, z: it.rawZ - midZ }));

    const planes: CadPlaneRect[] = [];
    for (const pm of PLANE_META) {
      const members = items.filter((i) => i.planeIndex === pm.idx);
      if (!members.length) continue;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const m of members) {
        minX = Math.min(minX, m.x - m.w / 2);
        maxX = Math.max(maxX, m.x + m.w / 2);
        minY = Math.min(minY, m.y - m.h / 2);
        maxY = Math.max(maxY, m.y + m.h / 2);
      }
      const padX = 36;
      const padY = 30;
      const w = Math.max(320, Math.round(maxX - minX + padX * 2));
      const h = Math.max(180, Math.round(maxY - minY + padY * 2 + 16));
      planes.push({
        idx: pm.idx,
        name: pm.name,
        color: pm.color,
        x: Math.round((minX + maxX) / 2),
        y: Math.round((minY + maxY) / 2 + 6),
        z: pm.idx * layerGap - midZ,
        w,
        h
      });
    }
    return { items, planes };
  }

  private buildModuleCadModel(state: StudioState): { items: CadItem3D[]; planes: CadPlaneRect[]; links: CadLink3D[] } {
    const graph = toRuntimeGraph(state);
    const env = evaluateFullEnv(graph, state.runtimeState);
    const rawItems: CadItem3D[] = [];
    const links: CadLink3D[] = [];
    const layerGap = 32 + this.explodeFactor * 124;
    const radialSpread = 1 + this.explodeFactor * 0.28;
    let partSeq = 1;
    const nextPart = () => `#${String(partSeq++).padStart(2, '0')}`;

    const plane0Nodes = graph.nodes.filter((n) =>
      [
        'state',
        'collection',
        'datasource',
        'domain_entity',
        'domain_field',
        'db_mapping',
        'db_column',
        'state_machine',
        'invariant',
        'proof_rule',
        'lean_theorem',
        'lean_type',
        'lean_def'
      ].includes(n.kind)
    );
    const plane1Nodes = graph.nodes.filter((n) =>
      [
        'computed',
        'predicate',
        'action',
        'validator',
        'data_query',
        'effect',
        'module_ref',
        'subprogram',
        'service_contract',
        'service_class',
        'service_method',
        'di_container',
        'di_binding',
        'di_module',
        'mock_service',
        'mock_stub'
      ].includes(n.kind)
    );
    const plane2Nodes = graph.nodes.filter((n) => ['style', 'resource', 'control_template'].includes(n.kind));
    const viewNodes = graph.nodes.filter((n) => n.category === 'view') as ViewNode[];

    const depthByViewId = new Map<string, number>();
    const roots = getRootViews(graph);
    const walkDepth = (nid: string, d: number, seen = new Set<string>()) => {
      if (seen.has(nid)) return;
      seen.add(nid);
      depthByViewId.set(nid, Math.max(depthByViewId.get(nid) ?? 0, d));
      for (const ch of getViewChildren(graph, nid)) {
        walkDepth(ch.id, d + 1, seen);
      }
    };
    roots.forEach((r) => walkDepth(r.id, 0));

    const placeGrid = (
      nodes: GraphNode[],
      planeIdx: 0 | 1 | 2 | 3,
      w: number,
      h: number,
      colsMax: number,
      makeMeta: (n: GraphNode) => { accent: string; subText: string; badgeText?: string; badgeOk?: boolean; zExtra?: number }
    ) => {
      const cols = Math.max(1, Math.min(colsMax, Math.ceil(Math.sqrt(nodes.length * 1.4))));
      const rows = Math.max(1, Math.ceil(nodes.length / cols));
      const stepX = (w + 24) * radialSpread;
      const stepY = (h + 20) * radialSpread;
      nodes.forEach((n, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = (col - (cols - 1) / 2) * stepX;
        const y = (row - (rows - 1) / 2) * stepY;
        const m = makeMeta(n);
        const rawZ = planeIdx * layerGap + (m.zExtra ?? 0);
        rawItems.push({
          id: n.id,
          partNo: nextPart(),
          label: n.name,
          kind: n.kind,
          planeIndex: planeIdx,
          planeName: PLANE_META[planeIdx].name,
          accent: m.accent,
          x,
          y,
          z: rawZ,
          rawZ,
          w,
          h,
          subText: m.subText,
          badgeText: m.badgeText,
          badgeOk: m.badgeOk,
          sourceNode: n,
          viewDepth: depthByViewId.get(n.id) ?? 0
        });
      });
    };

    placeGrid(plane0Nodes, 0, 166, 64, 4, (n) => {
      if (n.kind === 'state') {
        const val = state.runtimeState[n.name];
        return { accent: '#3b82f6', subText: `${n.leanType} := ${JSON.stringify(val ?? n.initValue)}`, badgeText: 'STATE' };
      }
      if (n.kind === 'collection' || n.kind === 'datasource') {
        const rows = Array.isArray(state.runtimeState[n.name]) ? (state.runtimeState[n.name] as unknown[]).length : 0;
        return { accent: '#0ea5e9', subText: `${rows} rows`, badgeText: n.kind === 'datasource' ? 'DATA' : 'LIST' };
      }
      if (n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem') {
        const curTrace = state.runtimeTrace[state.runtimeTraceIndex];
        const st = curTrace?.invariants?.find((iv) => iv.id === n.id);
        return {
          accent: '#10b981',
          subText: n.kind === 'lean_theorem' ? n.statement : n.expr,
          badgeText: st ? (st.holds ? '✓ HOLDS' : '✗ FAIL') : '⊢ PROOF',
          badgeOk: st ? st.holds : true
        };
      }
      if (n.kind === 'domain_entity') {
        return { accent: '#0ea5e9', subText: `${n.entityKind} · ${(n.fields || []).length} fields`, badgeText: 'DOMAIN' };
      }
      if (n.kind === 'domain_field') {
        return { accent: '#38bdf8', subText: `${n.fieldName} : ${n.fieldType}`, badgeText: 'FIELD' };
      }
      if (n.kind === 'db_mapping') {
        return { accent: '#14b8a6', subText: `${n.dialect.toUpperCase()} ${n.tableName}`, badgeText: 'ORM' };
      }
      if (n.kind === 'db_column') {
        return { accent: '#2dd4bf', subText: `${n.column} ${n.sqlType}`, badgeText: 'DB COL' };
      }
      if (n.kind === 'state_machine') {
        return { accent: '#f59e0b', subText: `Active: ${String(state.runtimeState[n.name] ?? n.initialState)}`, badgeText: 'FSM' };
      }
      return { accent: '#6366f1', subText: n.kind, badgeText: 'LEAN' };
    });

    placeGrid(plane1Nodes, 1, 170, 64, 4, (n) => {
      if (n.kind === 'computed' || n.kind === 'predicate') {
        const val = env[n.name];
        return {
          accent: n.kind === 'predicate' ? '#ec4899' : '#8b5cf6',
          subText: `${n.expr} ⇒ ${JSON.stringify(val)}`,
          badgeText: n.kind === 'predicate' ? 'BOOL' : 'COMP'
        };
      }
      if (n.kind === 'service_contract') {
        return { accent: '#6366f1', subText: n.interfaceName, badgeText: 'CONTRACT' };
      }
      if (n.kind === 'service_class') {
        return { accent: '#8b5cf6', subText: `${n.lifetime} ${n.className}`, badgeText: 'SERVICE' };
      }
      if (n.kind === 'service_method') {
        return { accent: '#818cf8', subText: `ƒ ${n.methodName}() : ${n.returnType}`, badgeText: 'METHOD' };
      }
      if (n.kind === 'di_container') {
        return { accent: '#10b981', subText: `${n.environment} · ${(n.registrations || []).length} regs`, badgeText: 'IoC' };
      }
      if (n.kind === 'di_binding') {
        return { accent: '#c084fc', subText: `${n.token} → ${n.implementation}`, badgeText: 'BIND' };
      }
      if (n.kind === 'di_module') {
        return { accent: '#a855f7', subText: `${n.moduleName} (${n.subGraph?.nodes.length ?? 0})`, badgeText: 'DI MOD' };
      }
      if (n.kind === 'mock_service') {
        return { accent: '#f59e0b', subText: `${n.mockMode} → ${n.targetContract}`, badgeText: n.enabled ? 'MOCK ON' : 'MOCK' };
      }
      if (n.kind === 'mock_stub') {
        return { accent: '#fbbf24', subText: `${n.method} ⇒ ${n.returnExpr}`, badgeText: 'STUB' };
      }
      if (n.kind === 'action') {
        return { accent: '#f59e0b', subText: n.expr || 'reducer', badgeText: 'ACTION' };
      }
      return { accent: '#a855f7', subText: n.kind, badgeText: n.kind.toUpperCase() };
    });

    placeGrid(plane2Nodes, 2, 182, 74, 3, (n) => {
      if (n.kind === 'style') {
        const ratio = computeWcagContrastX10(n.fgHex, n.bgHex);
        const ok = ratio >= (n.minContrastX10 || 45);
        return {
          accent: '#e11d48',
          subText: `${n.bgHex} / ${n.fgHex}`,
          badgeText: `WCAG ${formatContrastRatio(ratio)}`,
          badgeOk: ok
        };
      }
      if (n.kind === 'control_template') {
        return {
          accent: '#d946ef',
          subText: `${(n.parts || []).length} parts · ${(n.props || []).length} props`,
          badgeText: 'TEMPLATE'
        };
      }
      if (n.kind === 'resource') {
        return { accent: '#14b8a6', subText: `${(n.locales || []).join(', ')} · ${(n.tokens || []).length} tokens`, badgeText: 'RES' };
      }
      if (n.kind === 'shape_2d') {
        return { accent: '#f472b6', subText: `${n.shapeKind} (${n.xExpr}, ${n.yExpr})`, badgeText: 'SHAPE 2D' };
      }
      if (n.kind === 'drawing_context') {
        return { accent: '#f43f5e', subText: `${(n.commands || []).length} draw ops${n.subGraph?.nodes.length ? ` · ${n.subGraph.nodes.length} sub` : ''}`, badgeText: 'DRAW CTX' };
      }
      if (n.kind === 'draw_cmd_2d') {
        return { accent: '#fb7185', subText: `${n.op} (${n.xExpr || '0'}, ${n.yExpr || '0'})`, badgeText: 'DRAW CMD' };
      }
      if (n.kind === 'draw_group_2d') {
        return { accent: '#e11d48', subText: `${n.subGraph?.nodes.length ?? 0} sub · ×${n.repeatCountExpr || '1'}`, badgeText: 'DRAW GRP' };
      }
      if (n.kind === 'model_3d') {
        return { accent: '#0ea5e9', subText: `${n.primitive} · ${n.segments} segs`, badgeText: 'MODEL 3D' };
      }
      if (n.kind === 'transform_3d') {
        return { accent: '#0284c7', subText: `${n.subGraph?.nodes.length ?? 0} sub · ×${n.repeatCountExpr || '1'}`, badgeText: 'XFORM 3D' };
      }
      if (n.kind === 'camera_3d') {
        return { accent: '#22d3ee', subText: `${n.cameraMode} FOV:${n.fovExpr}°`, badgeText: 'CAM 3D' };
      }
      if (n.kind === 'material_3d') {
        return { accent: '#a855f7', subText: `${n.pattern} · ${n.colorHex}`, badgeText: 'MAT 3D' };
      }
      if (n.kind === 'light_3d') {
        return { accent: '#f59e0b', subText: `${n.lightKind} ×${n.intensity}`, badgeText: 'LIGHT 3D' };
      }
      if (n.kind === 'doc_section') {
        return { accent: '#38bdf8', subText: `H${n.headingLevel} ${n.heading}`, badgeText: 'SECTION' };
      }
      if (n.kind === 'doc_paragraph') {
        return { accent: '#a855f7', subText: `${n.blockKind}`, badgeText: 'DOC BLK' };
      }
      if (n.kind === 'doc_table') {
        return { accent: '#0284c7', subText: `${(n.headers || []).length} cols`, badgeText: 'DOC TBL' };
      }
      if (n.kind === 'doc_callout') {
        return { accent: '#14b8a6', subText: `${n.calloutKind} · ${n.title}`, badgeText: 'CALLOUT' };
      }
      if (n.kind === 'doc_inline') {
        return { accent: '#a855f7', subText: `${n.inlineKind} · ${n.text || n.expr || ''}`, badgeText: 'INLINE' };
      }
      if (n.kind === 'doc_list_item') {
        return { accent: '#22d3ee', subText: `${n.checkedExpr || (n.checked ? 'checked' : 'item')} · ${n.text}`, badgeText: 'LIST ITEM' };
      }
      if (n.kind === 'doc_table_row') {
        return { accent: '#38bdf8', subText: `${n.isHeader ? 'Header' : 'Row'} (${n.cells.length} cells)`, badgeText: 'TBL ROW' };
      }
      if (n.kind === 'doc_fragment') {
        return { accent: '#0284c7', subText: `${n.subGraph?.nodes?.length ?? 0} nodes${n.conditionExpr ? ` · if ${n.conditionExpr}` : ''}`, badgeText: 'FRAGMENT' };
      }
      if (n.kind === 'doc_style') {
        return { accent: '#ec4899', subText: `${n.docTheme} · ${n.pageSize.toUpperCase()}`, badgeText: 'DOC STYLE' };
      }
      if (n.kind === 'report_band') {
        return { accent: '#f59e0b', subText: `${n.bandKind} · ${n.title}`, badgeText: 'RPT BAND' };
      }
      if (n.kind === 'report_field') {
        return { accent: '#fbbf24', subText: `${n.fieldKind} · ${n.label}`, badgeText: 'RPT FLD' };
      }
      if (n.kind === 'report_chart') {
        return { accent: '#f97316', subText: `${n.chartKind} · ${n.title}`, badgeText: 'CHART' };
      }
      if (n.kind === 'form_section') {
        return { accent: '#059669', subText: `Step ${n.stepOrder} · ${n.title}`, badgeText: 'FORM SEC' };
      }
      if (n.kind === 'form_field') {
        return { accent: '#34d399', subText: `${n.fieldType} · ${n.fieldKey}`, badgeText: 'FORM FLD' };
      }
      if (n.kind === 'office_sheet') {
        return { accent: '#16a34a', subText: `${n.sheetName} (${n.columns.length} cols)`, badgeText: 'XLSX' };
      }
      if (n.kind === 'office_slide') {
        return { accent: '#ea580c', subText: `${n.slideLayout} · ${n.title}`, badgeText: 'PPTX' };
      }
      if (n.kind === 'office_section') {
        return { accent: '#2563eb', subText: `H${n.headingLevel} · ${n.heading}`, badgeText: 'DOCX' };
      }
      if (n.kind === 'audio_clip') {
        return { accent: '#34d399', subText: `${n.sourceKind} · ${n.sampleRate}Hz`, badgeText: 'AUDIO' };
      }
      if (n.kind === 'audio_dsp') {
        return { accent: '#059669', subText: `${n.dspKind} (${n.param1Expr})`, badgeText: 'AUDIO DSP' };
      }
      if (n.kind === 'video_clip') {
        return { accent: '#818cf8', subText: `${n.widthPx}×${n.heightPx} · ${n.frameCount}f`, badgeText: 'VIDEO' };
      }
      if (n.kind === 'video_dsp') {
        return { accent: '#4f46e5', subText: `${n.dspKind} (${n.amountExpr})`, badgeText: 'VIDEO DSP' };
      }
      return { accent: '#14b8a6', subText: n.kind, badgeText: 'DESIGN' };
    });

    placeGrid(viewNodes, 3, 180, 80, 4, (n) => {
      const depth = depthByViewId.get(n.id) ?? 0;
      return {
        accent: n.kind === 'button' ? '#f59e0b' : n.kind === 'stat' || n.kind === 'progress' ? '#10b981' : '#06b6d4',
        subText: `Depth ${depth} · <${n.kind}>`,
        badgeText: n.kind.toUpperCase(),
        zExtra: depth * (12 + this.explodeFactor * 22)
      };
    });

    const { items, planes } = this.finalizeCentroidsAndPlanes(rawItems, layerGap);
    const itemSet = new Set(items.map((it) => it.id));
    graph.edges.forEach((e) => {
      if (!itemSet.has(e.fromNode) || !itemSet.has(e.toNode)) return;
      const fromItem = items.find((i) => i.id === e.fromNode)!;
      const toItem = items.find((i) => i.id === e.toNode)!;
      const isHierarchy = e.fromPort === 'children' || e.toPort === 'parent';
      const isStyle = e.toPort === 'style' || e.toPort === 'template' || e.toPort === 'res';
      const isAction = e.fromPort === 'onClick' || e.toPort === 'trigger' || e.toPort === 'mutate' || fromItem.kind === 'action';
      links.push({
        id: e.id,
        fromId: e.fromNode,
        toId: e.toNode,
        color: isStyle ? '#d946ef' : isAction ? '#f59e0b' : isHierarchy ? '#06b6d4' : '#38bdf8',
        label: `${e.fromPort}→${e.toPort}`,
        kind: isStyle ? 'style' : isAction ? 'action' : isHierarchy ? 'hierarchy' : 'state',
        dashed: fromItem.planeIndex !== toItem.planeIndex
      });
    });

    return { items, planes, links };
  }

  private buildSolutionCadModel(state: StudioState): { items: CadItem3D[]; planes: CadPlaneRect[]; links: CadLink3D[] } {
    const idx = getSolutionGraphIndex(state.solution);
    const totalMods = idx.allModules.length;
    let allMods: Array<{ project: { name: string; color: string }; module: LeanUIModule }>;
    if (totalMods > 36) {
      // Safe 10k-scale slice: explode active module's 2-hop neighborhood + active folder slice (capped at 36 layers)
      const activeId = state.activeModuleId || idx.allModules[0]?.module.id;
      const activeEntry = activeId ? idx.moduleById.get(activeId) : null;
      const picked = new Map<string, { project: { name: string; color: string }; module: LeanUIModule }>();
      if (activeEntry) {
        picked.set(activeEntry.module.id, { project: activeEntry.project, module: activeEntry.module });
        const hood = computeNeighborhood(state.solution, activeEntry.module.id, 2);
        for (const id of hood.moduleIds) {
          if (picked.size >= 36) break;
          const e = idx.moduleById.get(id);
          if (e) picked.set(id, { project: e.project, module: e.module });
        }
        for (const m of activeEntry.project.modules) {
          if (picked.size >= 36) break;
          if (!picked.has(m.id)) picked.set(m.id, { project: activeEntry.project, module: m });
        }
      }
      allMods = [...picked.values()];
    } else {
      allMods = idx.allModules.map((e) => ({ project: e.project, module: e.module }));
    }

    const rawItems: CadItem3D[] = [];
    const links: CadLink3D[] = [];
    const layerGap = 40 + this.explodeFactor * 134;
    const radialSpread = 1 + this.explodeFactor * 0.24;
    let partSeq = 1;
    const nextPart = () => `#${String(partSeq++).padStart(2, '0')}`;

    const vmDataMods = allMods.filter((x) => ['viewmodel', 'data', 'proof'].includes(x.module.kind));
    const designMods = allMods.filter((x) => ['design', 'control_template', 'workflow'].includes(x.module.kind));
    const screenMods = allMods.filter((x) => ['screen', 'component'].includes(x.module.kind));

    const placeMods = (
      mods: Array<{ project: { name: string; color: string }; module: LeanUIModule }>,
      planeIdx: 0 | 2 | 3,
      w: number,
      h: number
    ) => {
      const cols = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(mods.length * 1.4))));
      const rows = Math.max(1, Math.ceil(mods.length / cols));
      const stepX = (w + 26) * radialSpread;
      const stepY = (h + 22) * radialSpread;
      mods.forEach(({ project, module }, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = (col - (cols - 1) / 2) * stepX;
        const y = (row - (rows - 1) / 2) * stepY;
        const g = resolveModuleGraph(state.solution, module.id, module.graph);
        const rt = getModuleRuntimeState(state, module.id, g);
        const summary = evaluateModuleSummary(g, rt);
        const rawZ = planeIdx * layerGap;
        rawItems.push({
          id: module.id,
          partNo: nextPart(),
          label: module.name,
          kind: module.kind,
          planeIndex: planeIdx,
          planeName: PLANE_META[planeIdx].name,
          accent: project.color || '#06b6d4',
          x,
          y,
          z: rawZ,
          rawZ,
          w,
          h,
          subText: `${project.name} · ${summary.states.length}S / ${summary.actions.length}A / ${g.nodes.length}N`,
          badgeText: summary.allHold ? '✓ OK' : '✗ INV',
          badgeOk: summary.allHold,
          sourceModule: module
        });
      });
    };

    placeMods(vmDataMods, 0, 194, 80);
    placeMods(designMods, 2, 194, 76);
    placeMods(screenMods, 3, 218, 146);

    const { items, planes } = this.finalizeCentroidsAndPlanes(rawItems, layerGap);
    const itemSet = new Set(items.map((i) => i.id));
    state.solution.workflows.forEach((wf) => {
      if (!itemSet.has(wf.fromModuleId) || !itemSet.has(wf.toModuleId)) return;
      const color =
        wf.kind === 'navigate' ? '#06b6d4' : wf.kind === 'event' ? '#f59e0b' : wf.kind === 'state_sync' ? '#10b981' : '#8b5cf6';
      links.push({
        id: wf.id,
        fromId: wf.fromModuleId,
        toId: wf.toModuleId,
        color,
        label: wf.label || wf.kind,
        kind: 'flow',
        dashed: wf.kind !== 'navigate'
      });
    });

    return { items, planes, links };
  }

  private getHighlightSet(): { nodes: Set<string>; links: Set<string> } | null {
    const activeId = this.hoveredItemId || this.selectedItemId;
    if (!activeId) return null;
    const nodes = new Set<string>([activeId]);
    const links = new Set<string>();

    if (this.scope === 'module' && this.lastState) {
      const trace = computeCausalTrace(this.lastState, [activeId]);
      trace.upstreamNodeIds.forEach((id) => nodes.add(id));
      trace.downstreamNodeIds.forEach((id) => nodes.add(id));
      trace.upstreamEdgeIds.forEach((id) => links.add(id));
      trace.downstreamEdgeIds.forEach((id) => links.add(id));
    } else {
      for (const l of this.links) {
        if (l.fromId === activeId || l.toId === activeId) {
          links.add(l.id);
          nodes.add(l.fromId);
          nodes.add(l.toId);
        }
      }
    }
    return { nodes, links };
  }

  private renderMiniUiWidget(host: HTMLElement, state: StudioState, graph: SpecGraph, node: ViewNode, callbacks: StudioCallbacks): void {
    const env = evaluateFullEnv(graph, state.runtimeState);
    const valEdge = getIncomingEdge(graph.edges, node.id, 'value') || getIncomingEdge(graph.edges, node.id, 'text');
    const valSrc = valEdge ? getNodeById(graph.nodes, valEdge.fromNode) : null;
    const liveVal = valSrc ? env[valSrc.name] : undefined;

    if (node.kind === 'button') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cad-live-btn variant-${node.variant || 'primary'}`;
      btn.textContent = node.label || node.name;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.camera.wasDragRecently()) return;
        const edge = getOutgoingEdge(graph.edges, node.id, 'onClick');
        const act = edge ? getNodeById(graph.nodes, edge.toNode) : null;
        if (act && act.kind === 'action') {
          const before = cloneGraph(state.runtimeState);
          state.runtimeState = applyActionToState(graph, act, state.runtimeState);
          recordRuntimeStep(state, act.name, before, { sourceNodeId: act.id });
          if (state.activeModuleId) {
            state.moduleRuntimeStates.set(state.activeModuleId, state.runtimeState);
            propagateWorkflowEffects(state, state.activeModuleId, state.runtimeState, act.name);
          }
          updatePreviewBindings(state, callbacks);
          this.render(state, callbacks);
          showToast(`⚡ Dispatched ${act.name} from CAD Explode View`);
        }
      });
      host.appendChild(btn);
      return;
    }

    if (node.kind === 'stat') {
      host.innerHTML = `<div class="cad-live-stat"><span class="k">${escapeHtml(node.label)}</span><strong class="v">${escapeHtml(String(liveVal ?? node.staticValue ?? '0'))}${node.unit ? ` <small>${escapeHtml(node.unit)}</small>` : ''}</strong></div>`;
      return;
    }

    if (node.kind === 'progress') {
      const num = Number(liveVal ?? 50) || 0;
      const pct = Math.max(0, Math.min(100, Math.round((num / Math.max(1, node.max || 100)) * 100)));
      host.innerHTML = `<div class="cad-live-prog"><div class="cad-live-prog-lbl"><span>${escapeHtml(node.label || node.name)}</span><span>${pct}%</span></div><div class="cad-live-prog-bar"><span style="width:${pct}%"></span></div></div>`;
      return;
    }

    if (node.kind === 'text' || node.kind === 'badge' || node.kind === 'alert') {
      const txt =
        node.kind === 'text'
          ? `${node.prefixText || ''}${liveVal !== undefined ? String(liveVal) : node.staticText || node.name}${node.suffixText || ''}`
          : node.kind === 'badge'
            ? node.label || String(liveVal ?? 'Badge')
            : node.title || node.staticText || 'Alert';
      host.innerHTML = `<div class="cad-live-text">${escapeHtml(txt)}</div>`;
      return;
    }

    if (node.kind === 'card' || node.kind === 'container' || node.kind === 'grid') {
      const title = node.kind === 'card' ? node.title || node.name : `<${node.kind}> ${node.name}`;
      const childCount = getViewChildren(graph, node.id).length;
      host.innerHTML = `<div class="cad-live-container"><span>${escapeHtml(title)}</span><small>${childCount} child part${childCount === 1 ? '' : 's'}</small></div>`;
      return;
    }

    if (node.kind === 'input' || node.kind === 'slider') {
      host.innerHTML = `<div class="cad-live-input"><span>${escapeHtml(node.label || node.name)}</span><code>${escapeHtml(String(liveVal ?? '—'))}</code></div>`;
      return;
    }

    host.innerHTML = `<div class="cad-live-text">&lt;${escapeHtml(node.kind)}&gt; ${escapeHtml(node.name)}</div>`;
  }

  private applyCameraAndConnectors(): void {
    const vp = document.getElementById('explodeViewport');
    const world = document.getElementById('explodeWorld');
    const svg = document.getElementById('explodeSvgOverlay') as SVGSVGElement | null;
    const gizmo = document.getElementById('explodeAxisGizmo');
    if (!vp || !world || !svg) return;

    const rect = vp.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const cam = this.camera.cam;
    const mat = quatToMat3(cam.quat);
    const mat3dCss = quatToCssMatrix3d(cam.quat);

    world.style.transform = `translate(${(cx + cam.panX).toFixed(1)}px, ${(cy + cam.panY).toFixed(1)}px) scale(${cam.zoom.toFixed(4)}) ${mat3dCss}`;

    if (gizmo) {
      gizmo.style.transform = mat3dCss;
    }
    syncViewCubeTransform('cad', cam.quat);

    const zoomLbl = document.getElementById('cadZoomLbl');
    if (zoomLbl) zoomLbl.textContent = `${Math.round(cam.zoom * 100)}%`;
    const angLbl = document.getElementById('cadAngleLbl');
    if (angLbl) {
      const { elev, azimuth, roll } = quatToOrientationAngles(cam.quat);
      angLbl.textContent = roll !== 0 ? `${elev}° / ${azimuth}° / ↻${roll}°` : `${elev}° / ${azimuth}°`;
    }

    svg.setAttribute('viewBox', `0 0 ${Math.max(1, rect.width)} ${Math.max(1, rect.height)}`);
    const itemMap = new Map(this.items.map((it) => [it.id, it]));
    const hl = this.getHighlightSet();

    const parts: string[] = [];
    if (this.showLeaders) {
      for (const link of this.links) {
        const a = itemMap.get(link.fromId);
        const b = itemMap.get(link.toId);
        if (!a || !b) continue;
        if (!this.visiblePlanes.has(a.planeIndex) || !this.visiblePlanes.has(b.planeIndex)) continue;

        const wa = this.toWorldPos(a.x, a.y, a.z);
        const wb = this.toWorldPos(b.x, b.y, b.z);
        const p1 = projectOrtho3D(wa.x, wa.y, wa.z, cam, cx, cy, mat);
        const p2 = projectOrtho3D(wb.x, wb.y, wb.z, cam, cx, cy, mat);
        const isHighlighted = hl ? hl.links.has(link.id) || (hl.nodes.has(a.id) && hl.nodes.has(b.id)) : false;
        const opacity = hl ? (isHighlighted ? 0.96 : 0.14) : a.planeIndex !== b.planeIndex ? 0.68 : 0.44;
        const strokeW = isHighlighted ? 2.6 : a.planeIndex !== b.planeIndex ? 1.65 : 1.25;

        const mx = (p1.sx + p2.sx) / 2;
        const my = (p1.sy + p2.sy) / 2 - (a.planeIndex !== b.planeIndex ? 14 : 8);
        const cls = `cad-link-path${this.animateFlow && (isHighlighted || a.planeIndex !== b.planeIndex) ? ' animated' : ''}`;
        const dash = link.dashed ? '6 4' : '';
        parts.push(
          `<path class="${cls}" d="M ${p1.sx.toFixed(1)} ${p1.sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.sx.toFixed(1)} ${p2.sy.toFixed(1)}" stroke="${link.color}" stroke-width="${strokeW}" stroke-opacity="${opacity}"${dash ? ` stroke-dasharray="${dash}"` : ''} fill="none" />`
        );
        parts.push(
          `<circle cx="${p1.sx.toFixed(1)}" cy="${p1.sy.toFixed(1)}" r="${isHighlighted ? 3.5 : 2.2}" fill="${link.color}" fill-opacity="${opacity}" />`
        );
        parts.push(
          `<circle cx="${p2.sx.toFixed(1)}" cy="${p2.sy.toFixed(1)}" r="${isHighlighted ? 4 : 2.6}" fill="${link.color}" fill-opacity="${opacity}" />`
        );
      }
    }
    svg.innerHTML = parts.join('');

    world.querySelectorAll<HTMLElement>('[data-cad-item]').forEach((el) => {
      const id = el.dataset.cadItem!;
      el.classList.toggle('selected', id === this.selectedItemId);
      el.classList.toggle('cad-hl', Boolean(hl && hl.nodes.has(id)));
      el.classList.toggle('cad-dim', Boolean(hl && !hl.nodes.has(id)));
    });
  }

  private renderBomInspector(state: StudioState, callbacks: StudioCallbacks): void {
    const bom = document.getElementById('explodeBomBody');
    if (!bom) return;

    const selected = this.items.find((i) => i.id === this.selectedItemId) ?? null;
    let detailHtml = '';
    if (selected) {
      const incoming = this.links.filter((l) => l.toId === selected.id);
      const outgoing = this.links.filter((l) => l.fromId === selected.id);
      const byId = new Map(this.items.map((i) => [i.id, i]));
      detailHtml = `
        <div class="cad-sel-card">
          <div class="cad-sel-head">
            <span class="cad-part-tag">${selected.partNo}</span>
            <strong>${escapeHtml(selected.label)}</strong>
            <span class="cad-kind-pill">${escapeHtml(selected.kind)}</span>
          </div>
          <div class="cad-sel-meta">${escapeHtml(selected.planeName)} · Z=${Math.round(selected.rawZ)}px</div>
          <div class="cad-sel-sub mono">${escapeHtml(selected.subText)}</div>
          <div class="cad-sel-io">
            <div><span class="k">Driven By (${incoming.length}):</span> ${incoming.map((l) => `<code>${escapeHtml(byId.get(l.fromId)?.label || l.fromId)}</code>`).join(', ') || '<span class="muted">root / source</span>'}</div>
            <div><span class="k">Drives (${outgoing.length}):</span> ${outgoing.map((l) => `<code>${escapeHtml(byId.get(l.toId)?.label || l.toId)}</code>`).join(', ') || '<span class="muted">leaf output</span>'}</div>
          </div>
          <div class="cad-sel-acts">
            <button type="button" class="btn btn-sm" id="cadFocusPartCamBtn" title="Center camera on this part">◎ Frame</button>
            ${
              selected.sourceNode
                ? `<button type="button" class="btn btn-sm btn-cyan" id="cadFocusGraphBtn">◈ Graph</button>
                   <button type="button" class="btn btn-sm" id="cadJumpLeanBtn">λ Lean</button>`
                : selected.sourceModule
                  ? `<button type="button" class="btn btn-sm btn-cyan" id="cadOpenModBtn">↗ Open</button>`
                  : ''
            }
            <button type="button" class="btn btn-sm" id="cadClearSelBtn">Clear</button>
          </div>
        </div>
      `;
    }

    const grouped = PLANE_META.map((plane) => {
      const planeItems = this.items.filter((i) => i.planeIndex === plane.idx);
      if (!planeItems.length) return '';
      return `
        <div class="cad-bom-group">
          <div class="cad-bom-grp-hdr">
            <span class="cad-dot" style="background:${plane.color}"></span>
            <span>${escapeHtml(plane.name)}</span>
            <span class="cad-cnt">${planeItems.length}</span>
          </div>
          <div class="cad-bom-items">
            ${planeItems
              .map(
                (it) => `
                <button type="button" class="cad-bom-row${it.id === this.selectedItemId ? ' active' : ''}" data-bom-select="${escapeHtml(it.id)}">
                  <span class="cad-part-tag">${it.partNo}</span>
                  <span class="cad-bom-name">${escapeHtml(it.label)}</span>
                  <span class="cad-bom-kind">${escapeHtml(it.kind)}</span>
                </button>`
              )
              .join('')}
          </div>
        </div>
      `;
    }).join('');

    bom.innerHTML = detailHtml + grouped;

    bom.querySelectorAll<HTMLButtonElement>('[data-bom-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.bomSelect!;
        this.selectedItemId = this.selectedItemId === id ? null : id;
        this.applyCameraAndConnectors();
        this.renderBomInspector(state, callbacks);
      });
    });
    document.getElementById('cadFocusPartCamBtn')?.addEventListener('click', () => {
      if (!selected) return;
      const wp = this.toWorldPos(selected.x, selected.y, selected.z);
      this.camera.fitToView({
        animate: true,
        boxes: [{ x: wp.x, y: wp.y, z: wp.z, w: selected.w * 2.2, h: selected.h * 2.2, rotX: this.layerTilt }]
      });
    });
    document.getElementById('cadFocusGraphBtn')?.addEventListener('click', () => {
      if (!selected?.sourceNode) return;
      callbacks.setCenterStageMode('graph');
      callbacks.focusNodeEverywhere(selected.sourceNode.id, { pan: true, focusInspector: true });
    });
    document.getElementById('cadJumpLeanBtn')?.addEventListener('click', () => {
      if (selected?.sourceNode) callbacks.jumpToCode('lean', selected.sourceNode.id);
    });
    document.getElementById('cadOpenModBtn')?.addEventListener('click', () => {
      if (selected?.sourceModule) {
        callbacks.openModuleTab(selected.sourceModule.id);
        callbacks.setCenterStageMode('graph');
      }
    });
    document.getElementById('cadClearSelBtn')?.addEventListener('click', () => {
      this.selectedItemId = null;
      this.applyCameraAndConnectors();
      this.renderBomInspector(state, callbacks);
    });
  }

  public render(state: StudioState, callbacks: StudioCallbacks): void {
    this.lastState = state;

    const host = document.getElementById('explodeStage');
    if (!host || host.hidden) return;

    const ctxKey = `${this.scope}:${state.solution.id}:${state.activeModuleId}`;
    if (this.lastContextKey !== ctxKey) {
      this.lastContextKey = ctxKey;
      this.needsAutoFit = true;
    }

    const model = this.scope === 'solution' ? this.buildSolutionCadModel(state) : this.buildModuleCadModel(state);
    this.items = model.items;
    this.planes = model.planes;
    this.links = model.links;

    const activePlanes = PLANE_META.filter((p) => this.items.some((i) => i.planeIndex === p.idx));
    const graph = toRuntimeGraph(state);

    host.innerHTML = `
      <div class="spatial-toolbar">
        <div class="spatial-tb-group">
          <div class="stage-mode-seg compact" role="group" aria-label="CAD Explode Scope">
            <button type="button" class="stage-seg-btn${this.scope === 'module' ? ' active' : ''}" data-cad-scope="module">◈ Module CAD</button>
            <button type="button" class="stage-seg-btn${this.scope === 'solution' ? ' active' : ''}" data-cad-scope="solution">⬡ App Flow CAD</button>
          </div>
          <div class="stage-mode-seg compact" role="group" aria-label="Exploded Layer Orientation">
            <button type="button" class="stage-seg-btn${this.layerTilt < 45 ? ' active' : ''}" data-cad-orient="front" title="Front-Facing Upright Layers (0°)">▥ Front</button>
            <button type="button" class="stage-seg-btn${this.layerTilt >= 45 ? ' active' : ''}" data-cad-orient="floor" title="Horizontal Floor-to-Roof Stack (90°)">▤ Floor</button>
          </div>
          <label class="spatial-slider-ctrl" title="CAD Explode Separation Distance">
            <span>Explode</span>
            <input type="range" id="explodeDistSlider" min="0" max="100" value="${Math.round(this.explodeFactor * 100)}" />
            <code id="explodeDistVal">${Math.round(this.explodeFactor * 100)}%</code>
          </label>
          <label class="spatial-slider-ctrl" title="Custom Layer Tilt Angle (0° Front ↔ 90° Floor)">
            <span>Tilt</span>
            <input type="range" id="explodeTiltSlider" min="0" max="90" value="${Math.round(this.layerTilt)}" />
            <code id="explodeTiltVal">${Math.round(this.layerTilt)}°</code>
          </label>
        </div>
        <div class="spatial-tb-group">
          <button type="button" class="hud-btn" data-cad-cam="iso" title="Clean Isometric View (Auto-Fit)">Iso</button>
          <button type="button" class="hud-btn" data-cad-cam="front" title="Front Elevation">Front</button>
          <button type="button" class="hud-btn" data-cad-cam="right" title="Right Side Profile">Side</button>
          <button type="button" class="hud-btn" data-cad-cam="top" title="Top-Down X-Ray">Top</button>
          <span class="sel-bar-sep"></span>
          <button type="button" class="hud-btn${this.showLeaders ? ' active' : ''}" id="cadToggleLeaders">Beams</button>
          <button type="button" class="hud-btn${this.showCallouts ? ' active' : ''}" id="cadToggleCallouts">#Parts</button>
          <button type="button" class="hud-btn${this.xrayGlass ? ' active' : ''}" id="cadToggleXray">X-Ray</button>
          <button type="button" class="hud-btn${this.showInspector ? ' active' : ''}" id="cadToggleInsp" title="Toggle CAD BOM Inspector">⚙ BOM</button>
          <button type="button" class="btn btn-sm btn-cyan" id="cadToOrbitBtn" title="Switch to 3D Isometric Orbit Timeline Stack">🧊 3D Orbit →</button>
        </div>
      </div>

      <div class="spatial-body">
        <div class="spatial-viewport${this.xrayGlass ? ' xray' : ''}" id="explodeViewport">
          <div class="spatial-hud-pills">
            ${activePlanes
              .map(
                (p) =>
                  `<button type="button" class="cad-layer-chip${this.visiblePlanes.has(p.idx) ? ' active' : ''}" data-cad-layer="${p.idx}" style="--layer-c:${p.color}"><span class="cad-dot" style="background:${p.color}"></span>${escapeHtml(p.name)}</button>`
              )
              .join('')}
          </div>

          <div class="spatial-3d-world" id="explodeWorld">
            ${this.planes
              .filter((p) => this.visiblePlanes.has(p.idx))
              .map((p) => {
                const wp = this.toWorldPos(p.x, p.y, p.z);
                const rotCss = this.layerTilt !== 0 ? ` rotateX(${this.layerTilt}deg)` : '';
                return `
                  <div class="cad-plane" data-plane-idx="${p.idx}" style="--plane-c:${p.color};width:${p.w}px;height:${p.h}px;transform:translate3d(${Math.round(wp.x - p.w / 2)}px, ${Math.round(wp.y - p.h / 2)}px, ${Math.round(wp.z)}px)${rotCss}">
                    <div class="cad-plane-label">${escapeHtml(p.name)}</div>
                  </div>
                `;
              })
              .join('')}
          </div>

          <svg class="spatial-svg-overlay" id="explodeSvgOverlay" aria-hidden="true"></svg>

          <!-- AutoCAD-style 3D ViewCube (Front-Based: 6 Faces, 12 Edges, 8 Corners + Drag-to-Orbit + Roll) -->
          ${renderViewCubeMarkup('cad')}

          <!-- Interactive 3D Axis Orientation Gizmo (X=Right, Y=Top, Z=Front) -->
          <div class="spatial-gizmo-wrap" title="Click X/Y/Z axes to snap · Level 360° Turntable Orbit · Alt+Drag Roll · Space+Drag Pan · Double-Click Fit">
            <div class="spatial-gizmo" id="explodeAxisGizmo">
              <button type="button" class="axis-btn axis-x" data-cad-cam="right" title="Snap Right (+X)">X</button>
              <button type="button" class="axis-btn axis-y" data-cad-cam="top" title="Snap Top (-Y)">Y</button>
              <button type="button" class="axis-btn axis-z" data-cad-cam="front" title="Snap Front (+Z)">Z</button>
            </div>
            <span class="spatial-angle-lbl mono" id="cadAngleLbl">18° / -28°</span>
          </div>

          <!-- Bottom-Right Ergonomic AutoCAD 3D Camera HUD -->
          <div class="spatial-cam-hud" role="toolbar" aria-label="3D Viewport Camera Controls">
            <button type="button" class="hud-btn${this.camera.toolMode === 'orbit' ? ' active' : ''}" id="cadModeOrbitBtn" title="Intuitive Level 360° Turntable Orbit (Alt+Drag to Roll)">Orbit</button>
            <button type="button" class="hud-btn${this.camera.toolMode === 'ring' ? ' active' : ''}" id="cadModeRingBtn" title="AutoCAD 3DFORBIT Ring: Inside = Free Trackball, 4 Handles = Axis Orbit, Outside = Z-Roll">◎ Ring</button>
            <button type="button" class="hud-btn${this.camera.toolMode === 'pan' ? ' active' : ''}" id="cadModePanBtn" title="Drag to Pan Camera (or hold Space/Shift)">Pan</button>
            <span class="sel-bar-sep"></span>
            <button type="button" class="hud-btn" id="cadZoomOutBtn" title="Zoom Out (−)">−</button>
            <button type="button" class="hud-btn mono" id="cadZoomLbl" title="Reset Zoom to 100%">${Math.round(this.camera.cam.zoom * 100)}%</button>
            <button type="button" class="hud-btn" id="cadZoomInBtn" title="Zoom In (+)">+</button>
            <button type="button" class="hud-btn" id="cadLevelBtn" title="Level Horizon / Remove Roll (L)">Level</button>
            <button type="button" class="hud-btn" id="cadFitViewBtn" title="Fit Entire 3D Assembly to Viewport (F or Double-Click)">Fit</button>
          </div>
        </div>

        <aside class="spatial-inspector scroller"${this.showInspector ? '' : ' hidden'}>
          <div class="spatial-insp-hdr">
            <span>CAD Assembly BOM (${this.items.length} parts · ${this.links.length} flows)</span>
          </div>
          <div id="explodeBomBody" class="spatial-insp-body"></div>
        </aside>
      </div>
    `;

    const world = host.querySelector<HTMLElement>('#explodeWorld')!;
    const activeRes = getNodesByKind(state.nodes, 'resource')[0] ?? null;

    for (const item of this.items) {
      if (!this.visiblePlanes.has(item.planeIndex)) continue;
      const card = document.createElement('div');
      card.className = `cad-part-card plane-${item.planeIndex}`;
      card.dataset.cadItem = item.id;
      card.style.setProperty('--part-accent', item.accent);
      card.style.width = `${item.w}px`;
      card.style.minHeight = `${item.h}px`;
      const wp = this.toWorldPos(item.x, item.y, item.z + 6);
      const rotCss = this.layerTilt !== 0 ? ` rotateX(${this.layerTilt}deg)` : '';
      card.style.transform = `translate3d(${Math.round(wp.x - item.w / 2)}px, ${Math.round(wp.y - item.h / 2)}px, ${Math.round(wp.z)}px)${rotCss}`;

      card.innerHTML = `
        <div class="cad-card-head">
          ${this.showCallouts ? `<span class="cad-part-tag">${item.partNo}</span>` : ''}
          <span class="cad-card-title" title="${escapeHtml(item.label)}">${escapeHtml(item.label)}</span>
          ${item.badgeText ? `<span class="cad-card-badge${item.badgeOk === false ? ' err' : ''}">${escapeHtml(item.badgeText)}</span>` : ''}
        </div>
        <div class="cad-card-body"></div>
      `;

      const body = card.querySelector<HTMLElement>('.cad-card-body')!;
      if (this.scope === 'module' && item.sourceNode) {
        if (item.sourceNode.category === 'view') {
          this.renderMiniUiWidget(body, state, graph, item.sourceNode as ViewNode, callbacks);
        } else if (item.sourceNode.kind === 'control_template') {
          const mini = document.createElement('div');
          mini.className = 'cad-tpl-mini';
          renderControlTemplateLiveCard(mini, item.sourceNode, { bundle: activeRes, showSlotSample: false });
          body.appendChild(mini);
        } else if (item.sourceNode.kind === 'style') {
          body.innerHTML = `<div class="cad-swatch-row"><span class="cad-swatch" style="background:${escapeHtml(item.sourceNode.bgHex)};color:${escapeHtml(item.sourceNode.fgHex)};border-color:${escapeHtml(item.sourceNode.borderHex)}">Aa</span><span class="mono">${escapeHtml(item.subText)}</span></div>`;
        } else {
          body.innerHTML = `<div class="cad-card-sub mono">${escapeHtml(item.subText)}</div>`;
        }
      } else if (this.scope === 'solution' && item.sourceModule) {
        if (item.planeIndex === 3) {
          const liveBox = document.createElement('div');
          liveBox.className = 'cad-screen-mini';
          const modGraph = resolveModuleGraph(state.solution, item.sourceModule.id, item.sourceModule.graph);
          const rt = getModuleRuntimeState(state, item.sourceModule.id, modGraph);
          renderLiveModuleUi({
            mountEl: liveBox,
            graph: modGraph,
            rtState: rt,
            locale: state.previewLocale,
            onStateMutated: (nextState, actionName) => {
              state.moduleRuntimeStates.set(item.sourceModule!.id, nextState);
              if (item.sourceModule!.id === state.activeModuleId) {
                const before = cloneGraph(state.runtimeState);
                state.runtimeState = nextState;
                recordRuntimeStep(state, actionName, before);
                updatePreviewBindings(state, callbacks);
              }
              propagateWorkflowEffects(state, item.sourceModule!.id, nextState, actionName);
              this.render(state, callbacks);
            }
          });
          body.appendChild(liveBox);
        } else {
          body.innerHTML = `<div class="cad-card-sub mono">${escapeHtml(item.subText)}</div>`;
        }
      }

      card.addEventListener('pointerenter', () => {
        this.hoveredItemId = item.id;
        this.applyCameraAndConnectors();
      });
      card.addEventListener('pointerleave', () => {
        if (this.hoveredItemId === item.id) {
          this.hoveredItemId = null;
          this.applyCameraAndConnectors();
        }
      });
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.camera.wasDragRecently()) return;
        this.selectedItemId = this.selectedItemId === item.id ? null : item.id;
        this.applyCameraAndConnectors();
        this.renderBomInspector(state, callbacks);
      });

      world.appendChild(card);
    }

    const vp = host.querySelector<HTMLElement>('#explodeViewport')!;
    this.camera.attachViewport(vp);
    wireViewCube('cad', this.camera);

    // Wire toolbar controls
    host.querySelectorAll<HTMLButtonElement>('[data-cad-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.scope = (btn.dataset.cadScope as ExplodeScope) || 'module';
        this.selectedItemId = null;
        this.needsAutoFit = true;
        this.render(state, callbacks);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-cad-orient]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTilt = btn.dataset.cadOrient === 'floor' ? 90 : 0;
        this.layerTilt = nextTilt;
        const isoQ = this.getOptimalIsoQuat();
        this.camera.setHomeQuat(isoQ);
        this.render(state, callbacks);
        requestAnimationFrame(() => this.camera.fitToView({ quat: isoQ, animate: true }));
      });
    });

    const slider = host.querySelector<HTMLInputElement>('#explodeDistSlider');
    slider?.addEventListener('input', () => {
      this.explodeFactor = Number(slider.value) / 100;
      const lbl = host.querySelector('#explodeDistVal');
      if (lbl) lbl.textContent = `${slider.value}%`;
      this.render(state, callbacks);
    });

    const tiltSlider = host.querySelector<HTMLInputElement>('#explodeTiltSlider');
    tiltSlider?.addEventListener('input', () => {
      this.layerTilt = Number(tiltSlider.value) || 0;
      this.camera.setHomeQuat(this.getOptimalIsoQuat());
      const lbl = host.querySelector('#explodeTiltVal');
      if (lbl) lbl.textContent = `${Math.round(this.layerTilt)}°`;
      this.render(state, callbacks);
    });

    host.querySelectorAll<HTMLButtonElement>('[data-cad-cam]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const preset = btn.dataset.cadCam;
        if (preset === 'iso') this.camera.resetHome(true);
        else if (preset === 'front') this.camera.snapToDirection(0, 0, 1, true);
        else if (preset === 'side' || preset === 'right') this.camera.snapToDirection(1, 0, 0, true);
        else if (preset === 'top') this.camera.snapToDirection(0, -1, 0, true);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-cad-layer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cadLayer);
        if (this.visiblePlanes.has(idx)) {
          if (this.visiblePlanes.size > 1) this.visiblePlanes.delete(idx);
        } else {
          this.visiblePlanes.add(idx);
        }
        this.needsAutoFit = true;
        this.render(state, callbacks);
      });
    });

    host.querySelector('#cadToggleLeaders')?.addEventListener('click', () => {
      this.showLeaders = !this.showLeaders;
      this.render(state, callbacks);
    });
    host.querySelector('#cadToggleCallouts')?.addEventListener('click', () => {
      this.showCallouts = !this.showCallouts;
      this.render(state, callbacks);
    });
    host.querySelector('#cadToggleXray')?.addEventListener('click', () => {
      this.xrayGlass = !this.xrayGlass;
      this.render(state, callbacks);
    });
    host.querySelector('#cadToggleInsp')?.addEventListener('click', () => {
      this.showInspector = !this.showInspector;
      this.needsAutoFit = true;
      this.render(state, callbacks);
    });
    host.querySelector('#cadToOrbitBtn')?.addEventListener('click', () => {
      callbacks.setCenterStageMode('orbit3d');
    });

    // Bottom-right AutoCAD Camera HUD
    const syncCadToolBtns = () => {
      host.querySelector('#cadModeOrbitBtn')?.classList.toggle('active', this.camera.toolMode === 'orbit');
      host.querySelector('#cadModeRingBtn')?.classList.toggle('active', this.camera.toolMode === 'ring');
      host.querySelector('#cadModePanBtn')?.classList.toggle('active', this.camera.toolMode === 'pan');
    };
    host.querySelector('#cadModeOrbitBtn')?.addEventListener('click', () => {
      this.camera.setToolMode('orbit');
      syncCadToolBtns();
    });
    host.querySelector('#cadModeRingBtn')?.addEventListener('click', () => {
      this.camera.setToolMode(this.camera.toolMode === 'ring' ? 'orbit' : 'ring');
      syncCadToolBtns();
    });
    host.querySelector('#cadModePanBtn')?.addEventListener('click', () => {
      this.camera.setToolMode('pan');
      syncCadToolBtns();
    });
    host.querySelector('#cadZoomOutBtn')?.addEventListener('click', () => this.camera.zoomByFactor(0.84, true));
    host.querySelector('#cadZoomInBtn')?.addEventListener('click', () => this.camera.zoomByFactor(1.2, true));
    host.querySelector('#cadZoomLbl')?.addEventListener('click', () => this.camera.animateTo({ zoom: 1 }, 200));
    host.querySelector('#cadLevelBtn')?.addEventListener('click', () => this.camera.levelHorizon(true));
    host.querySelector('#cadFitViewBtn')?.addEventListener('click', () => this.camera.fitToView({ animate: true }));

    this.renderBomInspector(state, callbacks);
    requestAnimationFrame(() => {
      if (this.needsAutoFit) {
        this.needsAutoFit = false;
        this.camera.fitToView({ animate: false });
      } else {
        this.applyCameraAndConnectors();
      }
    });
  }
}

const explodeController = new ExplodeStageController();

export function setExplodeScope(scope: ExplodeScope): void {
  explodeController.setScope(scope);
}

export function renderExplodeStage(state: StudioState, callbacks: StudioCallbacks): void {
  explodeController.render(state, callbacks);
}

export function dropModuleOntoExplode(state: StudioState, callbacks: StudioCallbacks, moduleId: string): void {
  callbacks.openModuleTab(moduleId);
  explodeController.setScope('module');
  explodeController.render(state, callbacks);
  const mod = getSolutionGraphIndex(state.solution).moduleById.get(moduleId)?.module;
  showToast(`Exploding '${mod?.name || moduleId}' in 3D CAD Layers`);
}
