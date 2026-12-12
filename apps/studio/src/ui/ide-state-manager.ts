import {
  DEFAULT_BUILD_SCHEMES,
  DEFAULT_INSTALLED_PACKAGES,
  DEFAULT_PREVIEW_ENV_OVERRIDES,
  IDE_PROJECT_ARCHIVE_FORMAT_ID,
  IDE_PROJECT_COLORS,
  IDE_PROJECT_ICONS,
  IDE_STATE_FORMAT_ID,
  IDE_STATE_SCHEMA_VERSION,
  IdeStateRegistry,
  cloneGraph,
  createDefaultSolution,
  createIdeProjectArchive,
  createIdeWorkProject,
  createVcsRepository,
  deserializeRecordMap,
  deserializeStringSet,
  findModuleInSolution,
  getAllModules,
  getProjectFolders,
  parseAndNormalizeSolution,
  parseIdeProjectArchive,
  sanitizeIdent,
  serializeIdeStateEnvelope,
  serializeRecordMap,
  serializeStringSet,
  uid,
  type IdeProjectArchive,
  type IdeStateDiffResult,
  type IdeStateEnvelope,
  type IdeStateRecord,
  type IdeStateRecordMeta,
  type IdeStateRestoreReport,
  type IdeWorkProject,
  type IdeWorkbenchSnapshot,
  type LayoutMode,
  type LeanUISolution,
  type ModuleKind,
  type PresetKey,
  type ProofNotationMode,
  type ProofPresentationStyle,
  type RuntimeStateMap,
  type TemplateDefinition,
  type TutorialProgressSnapshot,
  type VcsRepositoryState,
  type WireRoutingMode
} from '@leanui/core';
import { verifySolution } from '@leanui/verifier';
import { tutorialController } from './tutorial-engine.js';
import { ideWorkbenchController } from './ide-workbench-panels.js';
import { proofVizUi, type ProofVizMode } from './proof-visualizer.js';
import {
  captureLuiEditorUiState,
  restoreLuiEditorUiState,
  type LuiEditorUiSnapshot
} from './lui-editor-stage.js';
import {
  captureDesignCanvasUiState,
  restoreDesignCanvasUiState,
  setDesignSplitSwapped,
  type DesignCanvasUiSnapshot
} from './design-canvas-stage.js';
import { IDE_STATE_DIRTY_EVENT } from './ide-state-events.js';
import {
  syncActiveModuleToSolution,
  syncActiveSubProgramBack,
  syncRuntimeStateSchema,
  type CenterStageMode,
  type DocSplitState,
  type EditorTab,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import type { DockLayoutState, DockManager, DockPresetKey } from './dock-manager.js';
import { downloadFile, showToast } from './dom.js';
import {
  captureMultiPreviewState,
  restoreMultiPreviewState,
  type MultiPreviewSnapshot
} from './preview-renderers.js';
import { saveSolutionToBrowser } from './solution-store.js';
import type { CodeTarget } from './source-map.js';
import {
  captureSpatialCanvasUiState,
  restoreSpatialCanvasUiState,
  type SpatialCanvasUiSnapshot
} from './spatial-canvas-stage.js';
import {
  captureTerminalManagerState,
  restoreTerminalManagerState,
  type TerminalManagerSnapshot
} from './terminal-panel.js';
import {
  captureTestingStudioState,
  restoreTestingStudioState,
  type TestingStudioSnapshot
} from './testing-studio-stage.js';

/* =========================================================================
 * STUDIO CONTEXT PASSED INTO ALL REGISTERED IDE STATE SLICES
 * ========================================================================= */

export interface StudioIdeStateContext {
  state: StudioState;
  callbacks: StudioCallbacks;
  dockManager: DockManager;
  applyThemePreferences: (prefs: {
    colorScheme?: 'light' | 'dark' | 'system';
    contrast?: 'standard' | 'aaa';
    density?: 'compact' | 'comfortable' | 'spacious';
    previewViewport?: 'desktop' | 'tablet' | 'mobile';
  }) => void;
  readThemePreferences: () => {
    colorScheme: 'light' | 'dark' | 'system';
    contrast: 'standard' | 'aaa';
    density: 'compact' | 'comfortable' | 'spacious';
    previewViewport?: 'desktop' | 'tablet' | 'mobile';
  };
  onAfterRestore: (report: IdeStateRestoreReport) => void;
}

/* =========================================================================
 * 14 BUILT-IN VERSIONED IDE FEATURE SLICES (EXTENSIBLE AT RUNTIME!)
 * ========================================================================= */

const VALID_STAGE_MODES: CenterStageMode[] = [
  'graph',
  'design_split',
  'design',
  'lui_split',
  'lui_code',
  'vector',
  'vector_split',
  'raster',
  'raster_split',
  'cad',
  'cad_split',
  'pdf',
  'pdf_split',
  'markdown',
  'markdown_split',
  'excel',
  'excel_split',
  'html',
  'html_split',
  'visio',
  'visio_split',
  'code',
  'spatial_canvas',
  'appflow',
  'explode',
  'orbit3d',
  'multi',
  'scratchpad',
  'testing',
  'prototype',
  'stages'
];

const VALID_LAYOUT_MODES: LayoutMode[] = ['layered', 'hierarchical', 'grouped', 'tree', 'grid'];
const VALID_WIRE_MODES: WireRoutingMode[] = ['bezier', 'orthogonal', 'straight'];

const BUILTIN_TEMPLATE_OVERRIDES_KEY = 'leanui_builtin_template_overrides_v1';
const CUSTOM_TEMPLATES_KEY = 'leanui_custom_templates_v1';
const MCP_PREFS_KEY = 'leanui_mcp_panel_prefs_v1';
const CODEGEN_CONFIG_KEY = 'leanui_codegen_config_v1';

export const studioStateRegistry = new IdeStateRegistry<StudioIdeStateContext>();

function registerBuiltInStudioSlices(): void {
  // 1. Solution Workspace (order 10)
  studioStateRegistry.registerSlice<{ solution: LeanUISolution; solutionClosed: boolean }>({
    id: 'solution',
    label: 'Solution & Modules',
    description: 'All projects, module SpecGraphs, workflows, Spatial Canvases, Scratchpads & Test Suites',
    category: 'solution',
    version: 1,
    restoreOrder: 10,
    defaultData: () => ({
      solution: createDefaultSolution(),
      solutionClosed: false
    }),
    capture: ({ state }) => {
      // Flush any unsaved active subprogram / module edits back into solution cleanly
      const slnCopy = cloneGraph(state.solution);
      if (state.activeModuleId && state.navStack.length === 0) {
        const found = findModuleInSolution(slnCopy, state.activeModuleId);
        if (found) {
          found.module.graph = {
            ...found.module.graph,
            title: state.appTitle,
            nodes: cloneGraph(state.nodes),
            edges: cloneGraph(state.edges)
          };
        }
      }
      return {
        solution: slnCopy,
        solutionClosed: Boolean(state.solutionClosed)
      };
    },
    sanitize: (raw) => {
      const obj = (raw && typeof raw === 'object' ? raw : {}) as { solution?: unknown; solutionClosed?: boolean };
      const sln = obj.solution ? parseAndNormalizeSolution(obj.solution) : createDefaultSolution();
      return {
        solution: sln,
        solutionClosed: Boolean(obj.solutionClosed)
      };
    },
    restore: (data, { state }) => {
      state.solution = data.solution;
      state.solutionClosed = data.solutionClosed;
      state.solutionCache.clear();
      state.solutionVerification = verifySolution(state.solution, state.solutionCache);
      saveSolutionToBrowser(state.solution);
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      const aMods = getAllModules(a.solution);
      const bMods = getAllModules(b.solution);
      if (a.solution.name !== b.solution.name) out.push(`Solution: "${a.solution.name}" → "${b.solution.name}"`);
      if (a.solution.projects.length !== b.solution.projects.length) {
        out.push(`Projects: ${a.solution.projects.length} → ${b.solution.projects.length}`);
      }
      if (aMods.length !== bMods.length) out.push(`Modules: ${aMods.length} → ${bMods.length}`);
      const aCvs = a.solution.canvases?.length ?? 0;
      const bCvs = b.solution.canvases?.length ?? 0;
      if (aCvs !== bCvs) out.push(`Spatial Canvases: ${aCvs} → ${bCvs}`);
      if (out.length === 0) out.push('Module graphs or metadata updated');
      return out;
    }
  });

  // 2. Workspace Navigation, Open Tabs & Active Views (order 20)
  studioStateRegistry.registerSlice<{
    activeModuleId: string;
    openTabs: EditorTab[];
    activeTabId: string;
    centerStageMode: CenterStageMode;
    lastVisualStageMode: Exclude<CenterStageMode, 'code' | 'stages'>;
    activeSpatialCanvasId: string;
    activeScratchpadBoardId: string;
    multiViewModuleIds: string[];
    multiViewColumns: 2 | 3 | 4;
    multiViewDisplay: StudioState['multiViewDisplay'];
    prototypeModuleId: string;
    prototypeHistory: string[];
    prototypeHistoryIndex: number;
    prototypeViewport: StudioState['prototypeViewport'];
    prototypeShowFlowRail: boolean;
    prototypeAutoFollow: boolean;
    workflowViewStyle: 'graph' | 'stages';
    workflowFilterProjectId: string;
    explorerExpandedIds: string[];
    explorerQuery: string;
    explorerKindFilter: ModuleKind | 'all';
    mobileTab: StudioState['mobileTab'];
  }>({
    id: 'workspace',
    label: 'Open Tabs & Active View',
    description: 'Open document tabs, active module, center stage mode, Spatial Canvas, Multi-View & Explorer tree',
    category: 'layout',
    version: 1,
    restoreOrder: 20,
    defaultData: () => ({
      activeModuleId: '',
      openTabs: [] as EditorTab[],
      activeTabId: '',
      centerStageMode: 'graph' as CenterStageMode,
      lastVisualStageMode: 'graph' as Exclude<CenterStageMode, 'code' | 'stages'>,
      activeSpatialCanvasId: '',
      activeScratchpadBoardId: '',
      multiViewModuleIds: [] as string[],
      multiViewColumns: 2 as 2 | 3 | 4,
      multiViewDisplay: 'split' as StudioState['multiViewDisplay'],
      prototypeModuleId: '',
      prototypeHistory: [] as string[],
      prototypeHistoryIndex: 0,
      prototypeViewport: 'desktop' as StudioState['prototypeViewport'],
      prototypeShowFlowRail: true,
      prototypeAutoFollow: true,
      workflowViewStyle: 'graph' as 'graph' | 'stages',
      workflowFilterProjectId: 'all',
      explorerExpandedIds: [] as string[],
      explorerQuery: '',
      explorerKindFilter: 'all' as ModuleKind | 'all',
      mobileTab: 'canvas' as StudioState['mobileTab']
    }),
    capture: ({ state }) => ({
      activeModuleId: state.activeModuleId,
      openTabs: cloneGraph(state.openTabs),
      activeTabId: state.activeTabId,
      centerStageMode: state.centerStageMode,
      lastVisualStageMode: state.lastVisualStageMode,
      activeSpatialCanvasId: state.activeSpatialCanvasId,
      activeScratchpadBoardId: state.activeScratchpadBoardId,
      multiViewModuleIds: [...state.multiViewModuleIds],
      multiViewColumns: state.multiViewColumns,
      multiViewDisplay: state.multiViewDisplay,
      prototypeModuleId: state.prototypeModuleId,
      prototypeHistory: [...state.prototypeHistory],
      prototypeHistoryIndex: state.prototypeHistoryIndex,
      prototypeViewport: state.prototypeViewport,
      prototypeShowFlowRail: state.prototypeShowFlowRail,
      prototypeAutoFollow: state.prototypeAutoFollow,
      workflowViewStyle: state.workflowViewStyle,
      workflowFilterProjectId: state.workflowFilterProjectId,
      explorerExpandedIds: serializeStringSet(state.explorerExpandedIds),
      explorerQuery: state.explorerQuery,
      explorerKindFilter: state.explorerKindFilter,
      mobileTab: state.mobileTab
    }),
    sanitize: (raw) => {
      const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
      const stage: CenterStageMode = VALID_STAGE_MODES.includes(d.centerStageMode) ? d.centerStageMode : 'graph';
      const lastVis =
        VALID_STAGE_MODES.includes(d.lastVisualStageMode) &&
        d.lastVisualStageMode !== 'code' &&
        d.lastVisualStageMode !== 'stages'
          ? (d.lastVisualStageMode as Exclude<CenterStageMode, 'code' | 'stages'>)
          : 'graph';
      return {
        activeModuleId: typeof d.activeModuleId === 'string' ? d.activeModuleId : '',
        openTabs: Array.isArray(d.openTabs) ? d.openTabs.filter((t: any) => t && typeof t.id === 'string') : [],
        activeTabId: typeof d.activeTabId === 'string' ? d.activeTabId : '',
        centerStageMode: stage,
        lastVisualStageMode: lastVis,
        activeSpatialCanvasId: typeof d.activeSpatialCanvasId === 'string' ? d.activeSpatialCanvasId : '',
        activeScratchpadBoardId: typeof d.activeScratchpadBoardId === 'string' ? d.activeScratchpadBoardId : '',
        multiViewModuleIds: Array.isArray(d.multiViewModuleIds) ? d.multiViewModuleIds : [],
        multiViewColumns: d.multiViewColumns === 3 || d.multiViewColumns === 4 ? d.multiViewColumns : 2,
        multiViewDisplay: d.multiViewDisplay === 'ui' || d.multiViewDisplay === 'vm' ? d.multiViewDisplay : 'split',
        prototypeModuleId: typeof d.prototypeModuleId === 'string' ? d.prototypeModuleId : '',
        prototypeHistory: Array.isArray(d.prototypeHistory) ? d.prototypeHistory : [],
        prototypeHistoryIndex: typeof d.prototypeHistoryIndex === 'number' ? d.prototypeHistoryIndex : 0,
        prototypeViewport:
          d.prototypeViewport === 'tablet' || d.prototypeViewport === 'mobile' ? d.prototypeViewport : 'desktop',
        prototypeShowFlowRail: typeof d.prototypeShowFlowRail === 'boolean' ? d.prototypeShowFlowRail : true,
        prototypeAutoFollow: typeof d.prototypeAutoFollow === 'boolean' ? d.prototypeAutoFollow : true,
        workflowViewStyle: d.workflowViewStyle === 'stages' ? 'stages' : 'graph',
        workflowFilterProjectId: typeof d.workflowFilterProjectId === 'string' ? d.workflowFilterProjectId : 'all',
        explorerExpandedIds: Array.isArray(d.explorerExpandedIds) ? d.explorerExpandedIds : [],
        explorerQuery: typeof d.explorerQuery === 'string' ? d.explorerQuery : '',
        explorerKindFilter: (typeof d.explorerKindFilter === 'string' ? d.explorerKindFilter : 'all') as ModuleKind | 'all',
        mobileTab: (typeof d.mobileTab === 'string' ? d.mobileTab : 'canvas') as StudioState['mobileTab']
      };
    },
    restore: (data, { state }) => {
      const allMods = getAllModules(state.solution);
      const validModIds = new Set(allMods.map((m) => m.module.id));
      const fallbackModId = state.solution.activeModuleId || allMods[0]?.module.id || '';

      state.activeModuleId = validModIds.has(data.activeModuleId) ? data.activeModuleId : fallbackModId;
      state.solution.activeModuleId = state.activeModuleId;
      state.openTabs = data.openTabs.filter((t) => {
        if (t.kind === 'module' && t.moduleId) return validModIds.has(t.moduleId);
        if (t.kind === 'canvas' && t.canvasId) {
          return Boolean(state.solution.canvases?.some((c) => c.id === t.canvasId));
        }
        return true;
      });
      if (state.openTabs.length === 0 && state.activeModuleId) {
        const mod = findModuleInSolution(state.solution, state.activeModuleId);
        if (mod) {
          state.openTabs = [
            {
              id: `mod:${mod.module.id}`,
              kind: 'module',
              moduleId: mod.module.id,
              title: mod.module.name,
              projectColor: mod.project.color
            }
          ];
        }
      }
      state.activeTabId = state.openTabs.some((t) => t.id === data.activeTabId)
        ? data.activeTabId
        : state.openTabs[0]?.id || '';
      state.centerStageMode = data.centerStageMode;
      state.lastVisualStageMode = data.lastVisualStageMode;
      state.activeSpatialCanvasId =
        data.activeSpatialCanvasId && state.solution.canvases?.some((c) => c.id === data.activeSpatialCanvasId)
          ? data.activeSpatialCanvasId
          : state.solution.canvases?.[0]?.id || '';
      state.activeScratchpadBoardId = data.activeScratchpadBoardId;
      state.multiViewModuleIds = data.multiViewModuleIds.filter((id) => validModIds.has(id));
      if (state.multiViewModuleIds.length === 0) {
        state.multiViewModuleIds = allMods.slice(0, Math.min(4, allMods.length)).map((m) => m.module.id);
      }
      state.multiViewColumns = data.multiViewColumns;
      state.multiViewDisplay = data.multiViewDisplay;
      state.prototypeModuleId = validModIds.has(data.prototypeModuleId) ? data.prototypeModuleId : state.activeModuleId;
      state.prototypeHistory = data.prototypeHistory.filter((id) => validModIds.has(id));
      state.prototypeHistoryIndex = Math.max(
        0,
        Math.min(Math.max(0, state.prototypeHistory.length - 1), data.prototypeHistoryIndex)
      );
      state.prototypeViewport = data.prototypeViewport;
      state.prototypeShowFlowRail = data.prototypeShowFlowRail;
      state.prototypeAutoFollow = data.prototypeAutoFollow;
      state.workflowViewStyle = data.workflowViewStyle;
      state.workflowFilterProjectId = data.workflowFilterProjectId;
      state.explorerExpandedIds = deserializeStringSet(data.explorerExpandedIds);
      state.explorerQuery = data.explorerQuery;
      state.explorerKindFilter = data.explorerKindFilter as ModuleKind | 'all';
      state.mobileTab = data.mobileTab as StudioState['mobileTab'];
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      if (a.centerStageMode !== b.centerStageMode) out.push(`Stage: ${a.centerStageMode} → ${b.centerStageMode}`);
      if (a.activeModuleId !== b.activeModuleId) out.push(`Active module switched`);
      if (a.openTabs.length !== b.openTabs.length) out.push(`Open tabs: ${a.openTabs.length} → ${b.openTabs.length}`);
      if (a.activeSpatialCanvasId !== b.activeSpatialCanvasId) out.push(`Active Spatial Canvas switched`);
      return out;
    }
  });

  // 3. Active Graph Editor Canvas, Viewport, Selection, SubProgram Nav & Undo History (order 30)
  studioStateRegistry.registerSlice<{
    presetKey: PresetKey;
    appTitle: string;
    nodes: StudioState['nodes'];
    edges: StudioState['edges'];
    selectedNodeIds: string[];
    selectedEdgeId: string | null;
    panX: number;
    panY: number;
    zoom: number;
    interactionMode: 'pan' | 'select';
    snapToGrid: boolean;
    showMinimap: boolean;
    minimapMinimized: boolean;
    layoutMode: LayoutMode;
    autoSizeOnLayout: boolean;
    wireRoutingMode: WireRoutingMode;
    wiringTraceEnabled: boolean;
    previewLocale: string;
    navStack: StudioState['navStack'];
    controlTemplatePreview: StudioState['controlTemplatePreview'];
    historyPast: StudioState['history']['past'];
    historyFuture: StudioState['history']['future'];
  }>({
    id: 'editor',
    label: 'Graph Canvas & Editor',
    description: 'Active node graph buffer, pan/zoom camera, selected nodes, subprogram stack, routing & undo stack',
    category: 'editor',
    version: 1,
    restoreOrder: 30,
    defaultData: () => ({
      presetKey: 'counter' as PresetKey,
      appTitle: 'BoundedCounter',
      nodes: [] as StudioState['nodes'],
      edges: [] as StudioState['edges'],
      selectedNodeIds: [] as string[],
      selectedEdgeId: null as string | null,
      panX: 32,
      panY: 32,
      zoom: 1,
      interactionMode: 'select' as 'pan' | 'select',
      snapToGrid: true,
      showMinimap: true,
      minimapMinimized: false,
      layoutMode: 'layered' as LayoutMode,
      autoSizeOnLayout: false,
      wireRoutingMode: 'bezier' as WireRoutingMode,
      wiringTraceEnabled: false,
      previewLocale: 'en',
      navStack: [] as StudioState['navStack'],
      controlTemplatePreview: { simState: 'normal', simDark: null, showSlotSample: true } as StudioState['controlTemplatePreview'],
      historyPast: [] as StudioState['history']['past'],
      historyFuture: [] as StudioState['history']['future']
    }),
    capture: ({ state }) => ({
      presetKey: state.presetKey,
      appTitle: state.appTitle,
      nodes: cloneGraph(state.nodes),
      edges: cloneGraph(state.edges),
      selectedNodeIds: serializeStringSet(state.selectedNodeIds),
      selectedEdgeId: state.selectedEdgeId,
      panX: state.panX,
      panY: state.panY,
      zoom: state.zoom,
      interactionMode: state.interactionMode,
      snapToGrid: state.snapToGrid,
      showMinimap: state.showMinimap,
      minimapMinimized: state.minimapMinimized,
      layoutMode: state.layoutMode,
      autoSizeOnLayout: state.autoSizeOnLayout,
      wireRoutingMode: state.wireRoutingMode,
      wiringTraceEnabled: state.wiringTraceEnabled,
      previewLocale: state.previewLocale,
      navStack: cloneGraph(state.navStack),
      controlTemplatePreview: cloneGraph(state.controlTemplatePreview),
      historyPast: cloneGraph(state.history.past.slice(-15)),
      historyFuture: cloneGraph(state.history.future.slice(-10))
    }),
    sanitize: (raw) => {
      const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
      return {
        presetKey: (typeof d.presetKey === 'string' ? d.presetKey : 'counter') as PresetKey,
        appTitle: typeof d.appTitle === 'string' && d.appTitle ? d.appTitle : 'BoundedCounter',
        nodes: Array.isArray(d.nodes) ? d.nodes : [],
        edges: Array.isArray(d.edges) ? d.edges : [],
        selectedNodeIds: Array.isArray(d.selectedNodeIds) ? d.selectedNodeIds : [],
        selectedEdgeId: typeof d.selectedEdgeId === 'string' ? d.selectedEdgeId : null,
        panX: typeof d.panX === 'number' && Number.isFinite(d.panX) ? d.panX : 32,
        panY: typeof d.panY === 'number' && Number.isFinite(d.panY) ? d.panY : 32,
        zoom: typeof d.zoom === 'number' && Number.isFinite(d.zoom) ? Math.max(0.15, Math.min(2.5, d.zoom)) : 1,
        interactionMode: d.interactionMode === 'pan' ? ('pan' as const) : ('select' as const),
        snapToGrid: typeof d.snapToGrid === 'boolean' ? d.snapToGrid : true,
        showMinimap: typeof d.showMinimap === 'boolean' ? d.showMinimap : true,
        minimapMinimized: Boolean(d.minimapMinimized),
        layoutMode: VALID_LAYOUT_MODES.includes(d.layoutMode) ? d.layoutMode : 'layered',
        autoSizeOnLayout: Boolean(d.autoSizeOnLayout),
        wireRoutingMode: VALID_WIRE_MODES.includes(d.wireRoutingMode) ? d.wireRoutingMode : 'bezier',
        wiringTraceEnabled: Boolean(d.wiringTraceEnabled),
        previewLocale: typeof d.previewLocale === 'string' && d.previewLocale ? d.previewLocale : 'en',
        navStack: Array.isArray(d.navStack) ? d.navStack : [],
        controlTemplatePreview: d.controlTemplatePreview || { simState: 'normal', simDark: null, showSlotSample: true },
        historyPast: Array.isArray(d.historyPast) ? d.historyPast.slice(-15) : [],
        historyFuture: Array.isArray(d.historyFuture) ? d.historyFuture.slice(-10) : []
      };
    },
    restore: (data, { state }) => {
      state.presetKey = data.presetKey;
      // Restore exact working buffer (including intentionally empty 0-node graphs!)
      if (Array.isArray(data.nodes)) {
        state.appTitle = data.appTitle;
        state.nodes = cloneGraph(data.nodes);
        state.edges = cloneGraph(data.edges);
      } else if (state.activeModuleId) {
        const mod = findModuleInSolution(state.solution, state.activeModuleId);
        if (mod) {
          state.appTitle = mod.module.graph.title || mod.module.name;
          state.nodes = cloneGraph(mod.module.graph.nodes);
          state.edges = cloneGraph(mod.module.graph.edges);
        }
      }
      const nodeIdSet = new Set(state.nodes.map((n) => n.id));
      state.selectedNodeIds = new Set(data.selectedNodeIds.filter((id) => nodeIdSet.has(id)));
      state.selectedEdgeId =
        data.selectedEdgeId && state.edges.some((e) => e.id === data.selectedEdgeId) ? data.selectedEdgeId : null;
      state.panX = data.panX;
      state.panY = data.panY;
      state.zoom = data.zoom;
      state.interactionMode = data.interactionMode;
      state.snapToGrid = data.snapToGrid;
      state.showMinimap = data.showMinimap;
      state.minimapMinimized = data.minimapMinimized;
      state.layoutMode = data.layoutMode;
      state.autoSizeOnLayout = data.autoSizeOnLayout;
      state.wireRoutingMode = data.wireRoutingMode;
      state.wiringTraceEnabled = data.wiringTraceEnabled;
      state.previewLocale = data.previewLocale;
      state.navStack = cloneGraph(data.navStack);
      state.editingTemplate = null;
      state.controlTemplatePreview = cloneGraph(data.controlTemplatePreview);
      state.history = {
        past: cloneGraph(data.historyPast),
        future: cloneGraph(data.historyFuture)
      };
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      if (a.appTitle !== b.appTitle) out.push(`Title: "${a.appTitle}" → "${b.appTitle}"`);
      if (a.nodes.length !== b.nodes.length) out.push(`Nodes: ${a.nodes.length} → ${b.nodes.length}`);
      if (a.edges.length !== b.edges.length) out.push(`Edges: ${a.edges.length} → ${b.edges.length}`);
      if (Math.abs(a.zoom - b.zoom) > 0.02) out.push(`Zoom: ${Math.round(a.zoom * 100)}% → ${Math.round(b.zoom * 100)}%`);
      if (a.selectedNodeIds.length !== b.selectedNodeIds.length) {
        out.push(`Selected nodes: ${a.selectedNodeIds.length} → ${b.selectedNodeIds.length}`);
      }
      return out;
    }
  });

  // 4. Live Running Simulation & Time-Travel Timeline (order 40)
  studioStateRegistry.registerSlice<{
    runtimeState: RuntimeStateMap;
    subRuntimeStates: Record<string, RuntimeStateMap>;
    moduleRuntimeStates: Record<string, RuntimeStateMap>;
    scratchpadCardStates: Record<string, RuntimeStateMap>;
    tableSortState: Record<string, { key: string; dir: 'asc' | 'desc' }>;
    tabsActiveIndex: Record<string, number>;
    runtimeStep: number;
    lastAction: string;
    runtimeTrace: StudioState['runtimeTrace'];
    runtimeTraceIndex: number;
    runtimeTraceSeq: number;
    runtimeTraceFilter: StudioState['runtimeTraceFilter'];
  }>({
    id: 'runtime',
    label: 'Running Simulation & Timeline',
    description: 'Live runtime state values, subprogram & per-module states, table sort, active tabs & trace history',
    category: 'runtime',
    version: 1,
    restoreOrder: 40,
    defaultData: () => ({
      runtimeState: {} as RuntimeStateMap,
      subRuntimeStates: {} as Record<string, RuntimeStateMap>,
      moduleRuntimeStates: {} as Record<string, RuntimeStateMap>,
      scratchpadCardStates: {} as Record<string, RuntimeStateMap>,
      tableSortState: {} as Record<string, { key: string; dir: 'asc' | 'desc' }>,
      tabsActiveIndex: {} as Record<string, number>,
      runtimeStep: 0,
      lastAction: 'Initial State',
      runtimeTrace: [] as StudioState['runtimeTrace'],
      runtimeTraceIndex: 0,
      runtimeTraceSeq: 1,
      runtimeTraceFilter: 'all' as StudioState['runtimeTraceFilter']
    }),
    capture: ({ state }) => ({
      runtimeState: cloneGraph(state.runtimeState),
      subRuntimeStates: cloneGraph(serializeRecordMap(state.subRuntimeStates)),
      moduleRuntimeStates: cloneGraph(serializeRecordMap(state.moduleRuntimeStates)),
      scratchpadCardStates: cloneGraph(serializeRecordMap(state.scratchpadCardStates)),
      tableSortState: cloneGraph(serializeRecordMap(state.tableSortState)),
      tabsActiveIndex: cloneGraph(serializeRecordMap(state.tabsActiveIndex)),
      runtimeStep: state.runtimeStep,
      lastAction: state.lastAction,
      runtimeTrace: cloneGraph(state.runtimeTrace.slice(-40)),
      runtimeTraceIndex: Math.min(state.runtimeTraceIndex, Math.max(0, Math.min(state.runtimeTrace.length, 40) - 1)),
      runtimeTraceSeq: state.runtimeTraceSeq,
      runtimeTraceFilter: state.runtimeTraceFilter
    }),
    restore: (data, { state }) => {
      if (state.runtimeReplayTimer !== null) {
        window.clearInterval(state.runtimeReplayTimer);
        state.runtimeReplayTimer = null;
      }
      state.runtimeState = cloneGraph(data.runtimeState || {});
      state.subRuntimeStates = deserializeRecordMap(data.subRuntimeStates);
      state.moduleRuntimeStates = deserializeRecordMap(data.moduleRuntimeStates);
      state.scratchpadCardStates = deserializeRecordMap(data.scratchpadCardStates);
      state.tableSortState = deserializeRecordMap(data.tableSortState);
      state.tabsActiveIndex = deserializeRecordMap(data.tabsActiveIndex);
      state.runtimeStep = typeof data.runtimeStep === 'number' ? data.runtimeStep : 0;
      state.lastAction = typeof data.lastAction === 'string' ? data.lastAction : 'Initial State';
      state.runtimeTrace = Array.isArray(data.runtimeTrace) ? cloneGraph(data.runtimeTrace) : [];
      state.runtimeTraceIndex = Math.max(
        0,
        Math.min(Math.max(0, state.runtimeTrace.length - 1), typeof data.runtimeTraceIndex === 'number' ? data.runtimeTraceIndex : 0)
      );
      state.runtimeTraceSeq = typeof data.runtimeTraceSeq === 'number' ? data.runtimeTraceSeq : state.runtimeTrace.length + 1;
      state.runtimeTraceFilter =
        data.runtimeTraceFilter === 'changed' || data.runtimeTraceFilter === 'violations'
          ? data.runtimeTraceFilter
          : 'all';
      syncRuntimeStateSchema(state, false);
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      if (a.runtimeStep !== b.runtimeStep) out.push(`Step: #${a.runtimeStep} → #${b.runtimeStep}`);
      if (a.lastAction !== b.lastAction) out.push(`Last action: "${a.lastAction}" → "${b.lastAction}"`);
      if (JSON.stringify(a.runtimeState) !== JSON.stringify(b.runtimeState)) out.push('Live runtime values changed');
      return out;
    }
  });

  // 5. Omnidirectional Debugger (order 45)
  studioStateRegistry.registerSlice<{
    enabled: boolean;
    paused: boolean;
    activePathStep: number;
    breakpoints: string[];
    breakpointConditions: Record<string, string>;
    breakOnViolation: boolean;
    uiInspectMode: boolean;
    highlightedNodeId: string | null;
    highlightedCode: StudioState['debug']['highlightedCode'];
    watches: StudioState['debug']['watches'];
  }>({
    id: 'debugger',
    label: 'Debugger & Breakpoints',
    description: 'Breakpoints, conditional expressions, watches, paused state & UI inspect flags',
    category: 'runtime',
    version: 1,
    restoreOrder: 45,
    defaultData: () => ({
      enabled: false,
      paused: false,
      activePathStep: -1,
      breakpoints: [] as string[],
      breakpointConditions: {} as Record<string, string>,
      breakOnViolation: true,
      uiInspectMode: false,
      highlightedNodeId: null as string | null,
      highlightedCode: null as StudioState['debug']['highlightedCode'],
      watches: [] as StudioState['debug']['watches']
    }),
    capture: ({ state }) => ({
      enabled: state.debug.enabled,
      paused: state.debug.paused,
      activePathStep: state.debug.activePathStep,
      breakpoints: serializeStringSet(state.debug.breakpoints),
      breakpointConditions: serializeRecordMap(state.debug.breakpointConditions),
      breakOnViolation: state.debug.breakOnViolation,
      uiInspectMode: state.debug.uiInspectMode,
      highlightedNodeId: state.debug.highlightedNodeId,
      highlightedCode: state.debug.highlightedCode ? { ...state.debug.highlightedCode } : null,
      watches: cloneGraph(state.debug.watches)
    }),
    restore: (data, { state }) => {
      state.debug.enabled = Boolean(data.enabled);
      state.debug.paused = Boolean(data.paused);
      state.debug.activePathStep = typeof data.activePathStep === 'number' ? data.activePathStep : -1;
      state.debug.breakpoints = deserializeStringSet(data.breakpoints);
      state.debug.breakpointConditions = deserializeRecordMap(data.breakpointConditions);
      state.debug.breakOnViolation = typeof data.breakOnViolation === 'boolean' ? data.breakOnViolation : true;
      state.debug.uiInspectMode = Boolean(data.uiInspectMode);
      state.debug.highlightedNodeId = typeof data.highlightedNodeId === 'string' ? data.highlightedNodeId : null;
      state.debug.highlightedCode = data.highlightedCode ? { ...data.highlightedCode } : null;
      state.debug.watches = Array.isArray(data.watches) ? cloneGraph(data.watches) : [];
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      if (a.breakpoints.length !== b.breakpoints.length) {
        out.push(`Breakpoints: ${a.breakpoints.length} → ${b.breakpoints.length}`);
      }
      if (a.watches.length !== b.watches.length) out.push(`Watches: ${a.watches.length} → ${b.watches.length}`);
      if (a.paused !== b.paused) out.push(`Paused: ${a.paused} → ${b.paused}`);
      return out;
    }
  });

  // 6. IDE Docking Layout & Floating Panels (order 50)
  studioStateRegistry.registerSlice<Partial<DockLayoutState>>({
    id: 'dockLayout',
    label: 'IDE Dock Layout & Floating Panels',
    description: 'Left/Right/Bottom/CenterSplit dock zones, split panes, sizes, collapsed flags & floating panels',
    category: 'layout',
    version: 1,
    restoreOrder: 50,
    defaultData: () => ({ preset: 'ide' }),
    capture: ({ dockManager }) => dockManager.exportLayoutSnapshot(),
    restore: (data, { dockManager }) => {
      if (data && data.zones) {
        dockManager.applyLayoutSnapshot(data);
      } else {
        dockManager.applyPreset((data?.preset as DockPresetKey) || 'ide');
      }
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      if (a.preset !== b.preset) out.push(`Dock preset: ${a.preset || 'ide'} → ${b.preset || 'ide'}`);
      const aFloat = a.floating?.length ?? 0;
      const bFloat = b.floating?.length ?? 0;
      if (aFloat !== bFloat) out.push(`Floating panels: ${aFloat} → ${bFloat}`);
      if (out.length === 0) out.push('Zone sizes, active panels, or splits changed');
      return out;
    }
  });

  // 7. Recursive Multi-Pane Document Split Layout (order 55)
  studioStateRegistry.registerSlice<Partial<DocSplitState>>({
    id: 'docSplit',
    label: 'Document Split Panes',
    description: 'Multi-pane split tree, split ratios, secondary tabs & diff modes',
    category: 'layout',
    version: 1,
    restoreOrder: 55,
    defaultData: () => ({
      orientation: 'none',
      ratio: 0.54,
      root: {
        kind: 'leaf' as const,
        id: 'primary',
        tabs: [],
        activeTabId: null,
        moduleView: 'design' as const,
        codeDiffMode: 'off' as const
      },
      activePaneId: 'primary',
      nextPaneSeq: 1,
      secondaryTabs: [],
      secondaryActiveTabId: null,
      secondaryModuleView: 'design',
      secondaryCodeDiffMode: 'off',
      activeGroup: 'primary'
    }),
    capture: ({ state }) => {
      const stageHost = document.querySelector<HTMLElement>('.center-stage-host');
      return {
        ...cloneGraph(state.docSplit),
        luiSplitLeft: stageHost?.style.getPropertyValue('--lui-split-left') || '',
        luiSplitTop: stageHost?.style.getPropertyValue('--lui-split-top') || '',
        vdSplitLeft: stageHost?.style.getPropertyValue('--vd-split-left') || '',
        vdSplitTop: stageHost?.style.getPropertyValue('--vd-split-top') || '',
        vectorSplitLeft: stageHost?.style.getPropertyValue('--vector-split-left') || '',
        rasterSplitLeft: stageHost?.style.getPropertyValue('--raster-split-left') || '',
        cadSplitLeft: stageHost?.style.getPropertyValue('--cad-split-left') || '',
        pdfSplitLeft: stageHost?.style.getPropertyValue('--pdf-split-left') || '',
        markdownSplitLeft: stageHost?.style.getPropertyValue('--markdown-split-left') || '',
        excelSplitLeft: stageHost?.style.getPropertyValue('--excel-split-left') || '',
        htmlSplitLeft: stageHost?.style.getPropertyValue('--html-split-left') || '',
        visioSplitLeft: stageHost?.style.getPropertyValue('--visio-split-left') || '',
        stageSwapped: Boolean(stageHost?.classList.contains('is-swapped'))
      } as DocSplitState & Record<string, unknown>;
    },
    restore: (data, { state }) => {
      const d = (data || {}) as DocSplitState & {
        luiSplitLeft?: string;
        luiSplitTop?: string;
        vdSplitLeft?: string;
        vdSplitTop?: string;
        vectorSplitLeft?: string;
        rasterSplitLeft?: string;
        cadSplitLeft?: string;
        pdfSplitLeft?: string;
        markdownSplitLeft?: string;
        excelSplitLeft?: string;
        htmlSplitLeft?: string;
        visioSplitLeft?: string;
        stageSwapped?: boolean;
      };
      state.docSplit = {
        ...state.docSplit,
        orientation: d.orientation ?? 'none',
        ratio: typeof d.ratio === 'number' ? d.ratio : 0.54,
        activePaneId: d.activePaneId ?? 'primary',
        nextPaneSeq: typeof d.nextPaneSeq === 'number' ? d.nextPaneSeq : 1,
        secondaryTabs: Array.isArray(d.secondaryTabs) ? cloneGraph(d.secondaryTabs) : [],
        secondaryActiveTabId: d.secondaryActiveTabId ?? null,
        secondaryModuleView: d.secondaryModuleView ?? 'design',
        secondaryCodeDiffMode: d.secondaryCodeDiffMode ?? 'off',
        activeGroup: d.activeGroup ?? 'primary',
        root: d.root
          ? cloneGraph(d.root)
          : {
              kind: 'leaf',
              id: 'primary',
              tabs: [],
              activeTabId: null,
              moduleView: 'design',
              codeDiffMode: 'off'
            }
      } as DocSplitState;
      const stageHost = document.querySelector<HTMLElement>('.center-stage-host');
      const swapped = Boolean(d.stageSwapped);
      setDesignSplitSwapped(swapped);
      if (stageHost) {
        const splitVars: Array<[string, string | undefined]> = [
          ['--lui-split-left', d.luiSplitLeft],
          ['--lui-split-top', d.luiSplitTop],
          ['--vd-split-left', d.vdSplitLeft],
          ['--vd-split-top', d.vdSplitTop],
          ['--vector-split-left', d.vectorSplitLeft],
          ['--raster-split-left', d.rasterSplitLeft],
          ['--cad-split-left', d.cadSplitLeft],
          ['--pdf-split-left', d.pdfSplitLeft],
          ['--markdown-split-left', d.markdownSplitLeft],
          ['--excel-split-left', d.excelSplitLeft],
          ['--html-split-left', d.htmlSplitLeft],
          ['--visio-split-left', d.visioSplitLeft]
        ];
        for (const [cssVar, val] of splitVars) {
          if (val) stageHost.style.setProperty(cssVar, val);
          else stageHost.style.removeProperty(cssVar);
        }
        stageHost.classList.toggle('is-swapped', swapped);
      }
    }
  });

  // 7b. LeanUI Graph Language (.lui) Code Editor UI State (order 58)
  studioStateRegistry.registerSlice<LuiEditorUiSnapshot>({
    id: 'lui_editor',
    label: '.lui Language Editor Layout',
    description: 'Outline visibility, inlay hints, word wrap, bottom drawer open/height & active tab',
    category: 'layout',
    version: 1,
    restoreOrder: 58,
    defaultData: () => ({
      showInlayHints: null,
      showOutline: null,
      wordWrap: false,
      drawerOpen: false,
      drawerHeight: 176,
      drawerTab: 'proof'
    }),
    capture: () => captureLuiEditorUiState(),
    restore: (data) => {
      restoreLuiEditorUiState(data);
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      if (a.showOutline !== b.showOutline) out.push(`Outline: ${String(a.showOutline)} → ${String(b.showOutline)}`);
      if (a.drawerOpen !== b.drawerOpen || a.drawerTab !== b.drawerTab) {
        out.push(`Drawer: ${a.drawerOpen ? a.drawerTab : 'closed'} → ${b.drawerOpen ? b.drawerTab : 'closed'}`);
      }
      if (a.wordWrap !== b.wordWrap) out.push(`Word wrap: ${a.wordWrap} → ${b.wordWrap}`);
      return out;
    }
  });

  // 7c. Visual Design Canvas Layout & Tool State (order 59)
  studioStateRegistry.registerSlice<DesignCanvasUiSnapshot>({
    id: 'design_canvas',
    label: 'Visual Design Canvas Layout',
    description: 'Design canvas pan/zoom, tool mode, grid, guides, layers/properties rails & split side swap',
    category: 'layout',
    version: 1,
    restoreOrder: 59,
    defaultData: () => ({
      panX: 32,
      panY: 32,
      zoom: 0.9,
      tool: 'select',
      showGrid: true,
      showGuides: true,
      showLayersRail: null,
      showPropsRail: null,
      splitSwapped: false,
      activeMode: 'Light'
    }),
    capture: () => captureDesignCanvasUiState(),
    restore: (data) => {
      restoreDesignCanvasUiState(data);
    }
  });

  // 8. CodeGen Targets & Multi-Target Output Configuration (order 60)
  studioStateRegistry.registerSlice<{
    activeCodeTarget: CodeTarget;
    codeStageCategory: string;
    codeStageTargets: CodeTarget[];
    codeStageLayout: StudioState['codeStageLayout'];
    codeDockTargets: CodeTarget[];
    codeDockSplitDir: StudioState['codeDockSplitDir'];
    codegenConfig: Record<string, Record<string, string>>;
    unoMode: StudioState['unoMode'];
    unoMvvmArtifact: StudioState['unoMvvmArtifact'];
    ferroSyntax: StudioState['ferroSyntax'];
    ferroMvvmArtifact: StudioState['ferroMvvmArtifact'];
    codeDiffMode: StudioState['codeDiffMode'];
    codeDiffGutterEnabled: boolean;
  }>({
    id: 'codegen',
    label: 'CodeGen Targets & Config (45 Platforms)',
    description: 'Active code target, multi-target code stage columns, dock targets, per-target options & diff mode',
    category: 'tools',
    version: 1,
    restoreOrder: 60,
    defaultData: () => ({
      activeCodeTarget: 'lean' as CodeTarget,
      codeStageCategory: 'all',
      codeStageTargets: ['lean', 'tsx'] as CodeTarget[],
      codeStageLayout: 'columns' as StudioState['codeStageLayout'],
      codeDockTargets: ['lean'] as CodeTarget[],
      codeDockSplitDir: 'vertical' as StudioState['codeDockSplitDir'],
      codegenConfig: {} as Record<string, Record<string, string>>,
      unoMode: 'reactor' as StudioState['unoMode'],
      unoMvvmArtifact: 'xaml' as StudioState['unoMvvmArtifact'],
      ferroSyntax: 'rsx' as StudioState['ferroSyntax'],
      ferroMvvmArtifact: 'view' as StudioState['ferroMvvmArtifact'],
      codeDiffMode: 'off' as StudioState['codeDiffMode'],
      codeDiffGutterEnabled: true
    }),
    capture: ({ state }) => ({
      activeCodeTarget: state.activeCodeTarget,
      codeStageCategory: state.codeStageCategory,
      codeStageTargets: [...state.codeStageTargets],
      codeStageLayout: state.codeStageLayout,
      codeDockTargets: [...state.codeDockTargets],
      codeDockSplitDir: state.codeDockSplitDir,
      codegenConfig: cloneGraph(state.codegenConfig),
      unoMode: state.unoMode,
      unoMvvmArtifact: state.unoMvvmArtifact,
      ferroSyntax: state.ferroSyntax,
      ferroMvvmArtifact: state.ferroMvvmArtifact,
      codeDiffMode: state.codeDiffMode,
      codeDiffGutterEnabled: state.codeDiffGutterEnabled
    }),
    restore: (data, { state }) => {
      state.activeCodeTarget = data.activeCodeTarget || 'lean';
      state.codeStageCategory = data.codeStageCategory || 'all';
      state.codeStageTargets = Array.isArray(data.codeStageTargets) && data.codeStageTargets.length > 0 ? [...data.codeStageTargets] : ['lean'];
      state.codeStageLayout = data.codeStageLayout || 'columns';
      state.codeDockTargets = Array.isArray(data.codeDockTargets) && data.codeDockTargets.length > 0 ? [...data.codeDockTargets] : ['lean'];
      state.codeDockSplitDir = data.codeDockSplitDir || 'vertical';
      state.codegenConfig = cloneGraph(data.codegenConfig || {});
      state.unoMode = data.unoMode || 'reactor';
      state.unoMvvmArtifact = data.unoMvvmArtifact || 'xaml';
      state.ferroSyntax = data.ferroSyntax || 'rsx';
      state.ferroMvvmArtifact = data.ferroMvvmArtifact || 'view';
      state.codeDiffMode = data.codeDiffMode || 'off';
      state.codeDiffGutterEnabled = typeof data.codeDiffGutterEnabled === 'boolean' ? data.codeDiffGutterEnabled : true;
      try {
        localStorage.setItem(CODEGEN_CONFIG_KEY, JSON.stringify(state.codegenConfig));
      } catch {
        // ignore quota
      }
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      if (a.activeCodeTarget !== b.activeCodeTarget) out.push(`Active target: ${a.activeCodeTarget} → ${b.activeCodeTarget}`);
      if (JSON.stringify(a.codeStageTargets) !== JSON.stringify(b.codeStageTargets)) {
        out.push(`Stage targets: [${a.codeStageTargets.join(', ')}] → [${b.codeStageTargets.join(', ')}]`);
      }
      return out;
    }
  });

  // 8b. Proof Workbench & Mathematical Notation Preferences (order 62)
  studioStateRegistry.registerSlice<{
    mode: ProofVizMode;
    notationMode: ProofNotationMode;
    proofStyle: ProofPresentationStyle;
    treeStyle: 'stacked' | 'gentzen' | 'paperproof';
    blueprintView: 'auto' | 'pipeline' | 'dag';
    selectedTheorem: string;
    selectedBlueprintId: string;
    infoviewStep: number;
    sandboxExpr: string;
  }>({
    id: 'proof_workbench',
    label: 'Proof Workbench & Math Notation',
    description: 'Active proof visualization tab, MathML/Split/Lean/LaTeX notation mode, Stacked/Gentzen/Fitch proof style & formula sandbox',
    category: 'tools',
    version: 1,
    restoreOrder: 62,
    defaultData: () => ({
      mode: 'matrix' as ProofVizMode,
      notationMode: 'math' as ProofNotationMode,
      proofStyle: 'stacked' as ProofPresentationStyle,
      treeStyle: 'stacked' as const,
      blueprintView: 'auto' as const,
      selectedTheorem: 'step_preserves_inv',
      selectedBlueprintId: 'step_preserves_inv',
      infoviewStep: 0,
      sandboxExpr: proofVizUi.sandboxExpr
    }),
    capture: () => ({
      mode: proofVizUi.mode,
      notationMode: proofVizUi.notationMode,
      proofStyle: proofVizUi.proofStyle,
      treeStyle: proofVizUi.treeStyle,
      blueprintView: proofVizUi.blueprintView,
      selectedTheorem: proofVizUi.selectedTheorem,
      selectedBlueprintId: proofVizUi.selectedBlueprintId,
      infoviewStep: proofVizUi.infoviewStep,
      sandboxExpr: proofVizUi.sandboxExpr
    }),
    restore: (data) => {
      proofVizUi.mode = data.mode || 'matrix';
      proofVizUi.notationMode = data.notationMode || 'math';
      proofVizUi.proofStyle = data.proofStyle || 'stacked';
      proofVizUi.treeStyle =
        data.treeStyle === 'paperproof' || data.treeStyle === 'gentzen' || data.treeStyle === 'stacked'
          ? data.treeStyle
          : 'stacked';
      proofVizUi.blueprintView =
        data.blueprintView === 'dag' || data.blueprintView === 'pipeline' || data.blueprintView === 'auto'
          ? data.blueprintView
          : 'auto';
      if (data.selectedTheorem) proofVizUi.selectedTheorem = data.selectedTheorem;
      if (data.selectedBlueprintId) proofVizUi.selectedBlueprintId = data.selectedBlueprintId;
      if (typeof data.infoviewStep === 'number' && Number.isFinite(data.infoviewStep)) {
        proofVizUi.infoviewStep = Math.max(0, Math.floor(data.infoviewStep));
      }
      if (data.sandboxExpr) proofVizUi.sandboxExpr = data.sandboxExpr;
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      if (a.mode !== b.mode) out.push(`Proof tab: ${a.mode} → ${b.mode}`);
      if (a.notationMode !== b.notationMode) out.push(`Math notation: ${a.notationMode} → ${b.notationMode}`);
      if (a.proofStyle !== b.proofStyle) out.push(`Proof style: ${a.proofStyle} → ${b.proofStyle}`);
      if (a.treeStyle !== b.treeStyle) out.push(`Tree style: ${a.treeStyle} → ${b.treeStyle}`);
      if (a.blueprintView !== b.blueprintView) out.push(`Blueprint view: ${a.blueprintView} → ${b.blueprintView}`);
      return out;
    }
  });

  // 9. Multi-Preview Panes & Floating Preview Windows (order 65)
  studioStateRegistry.registerSlice<MultiPreviewSnapshot>({
    id: 'multiPreview',
    label: 'Multi-Preview & TUI/LLVM Panels',
    description: 'Simultaneous Web, TUI, LLVM CFG, Mobile & Sandbox preview panes plus floating preview windows',
    category: 'tools',
    version: 1,
    restoreOrder: 65,
    defaultData: () => ({
      panes: [{ paneId: 'prev_main', rendererId: 'web_live' }],
      layout: 'auto',
      floating: []
    }),
    capture: () => captureMultiPreviewState(),
    restore: (data, { state, callbacks }) => {
      restoreMultiPreviewState(data, state, callbacks);
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      if (a.panes.length !== b.panes.length) out.push(`Preview panes: ${a.panes.length} → ${b.panes.length}`);
      if (a.floating.length !== b.floating.length) out.push(`Floating previews: ${a.floating.length} → ${b.floating.length}`);
      return out;
    }
  });

  // 10. Multi-Terminal Sessions & Command History (order 70)
  studioStateRegistry.registerSlice<TerminalManagerSnapshot>({
    id: 'terminal',
    label: 'Integrated Multi-Terminals',
    description: 'Open terminal sessions, split panes, profiles, working directories, env vars & command history',
    category: 'tools',
    version: 1,
    restoreOrder: 70,
    defaultData: () => ({
      tabs: [],
      activeTabIds: [],
      focusedTabId: '',
      showVfsDrawer: false
    }),
    capture: () => captureTerminalManagerState(),
    restore: (data, { state, callbacks }) => {
      restoreTerminalManagerState(data, state, callbacks);
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      if (a.tabs.length !== b.tabs.length) out.push(`Terminal tabs: ${a.tabs.length} → ${b.tabs.length}`);
      if (a.activeTabIds.length !== b.activeTabIds.length) {
        out.push(`Split terminal panes: ${a.activeTabIds.length} → ${b.activeTabIds.length}`);
      }
      return out;
    }
  });

  // 11. Automated Testing Studio & Universal E2E Config (order 75)
  studioStateRegistry.registerSlice<Partial<TestingStudioSnapshot>>({
    id: 'testing',
    label: 'Testing Studio & E2E Config',
    description: 'Active testing tab, selected scenario, visual diff mode, test generator & Selenium/Appium E2E config',
    category: 'tools',
    version: 1,
    restoreOrder: 75,
    defaultData: () => ({ activeTab: 'trace' }),
    capture: () => captureTestingStudioState(),
    restore: (data) => {
      restoreTestingStudioState(data);
    }
  });

  // 12. Version Control (VCS) & Diff Overlays (order 80)
  studioStateRegistry.registerSlice<{
    vcs: VcsRepositoryState | null;
    vcsDiffOverlayActive: boolean;
    previewDiffOverlayActive: boolean;
    previewDiffViewSide: 'after' | 'before';
    designDiffOverlayActive: boolean;
    agentChangeSets: StudioState['agentChangeSets'];
    agentActiveProposalId: string | null;
  }>({
    id: 'vcs',
    label: 'Source Control (VCS) & Diff Overlays',
    description: 'Local VCS revision DAG, branches, stashes, diff overlays & agent proposals',
    category: 'tools',
    version: 1,
    restoreOrder: 80,
    defaultData: () => ({
      vcs: null as VcsRepositoryState | null,
      vcsDiffOverlayActive: false,
      previewDiffOverlayActive: false,
      previewDiffViewSide: 'after' as 'after' | 'before',
      designDiffOverlayActive: false,
      agentChangeSets: [] as StudioState['agentChangeSets'],
      agentActiveProposalId: null as string | null
    }),
    capture: ({ state }) => ({
      vcs: cloneGraph(state.vcs),
      vcsDiffOverlayActive: state.vcsDiffOverlayActive,
      previewDiffOverlayActive: state.previewDiffOverlayActive,
      previewDiffViewSide: state.previewDiffViewSide,
      designDiffOverlayActive: state.designDiffOverlayActive,
      agentChangeSets: cloneGraph(state.agentChangeSets.slice(-12)),
      agentActiveProposalId: state.agentActiveProposalId
    }),
    restore: (data, { state }) => {
      if (data.vcs) {
        state.vcs = cloneGraph(data.vcs);
      } else {
        state.vcs = createVcsRepository({ title: state.appTitle, nodes: state.nodes, edges: state.edges });
      }
      state.vcsDiffOverlayActive = Boolean(data.vcsDiffOverlayActive);
      state.previewDiffOverlayActive = Boolean(data.previewDiffOverlayActive);
      state.previewDiffViewSide = data.previewDiffViewSide === 'before' ? 'before' : 'after';
      state.designDiffOverlayActive = Boolean(data.designDiffOverlayActive);
      state.agentChangeSets = Array.isArray(data.agentChangeSets) ? cloneGraph(data.agentChangeSets) : [];
      state.agentActiveProposalId = typeof data.agentActiveProposalId === 'string' ? data.agentActiveProposalId : null;
    }
  });

  // 13. Spatial Canvas Viewport & Tools (order 85)
  studioStateRegistry.registerSlice<Partial<SpatialCanvasUiSnapshot>>({
    id: 'spatialCanvas',
    label: 'Infinite Spatial Canvas Camera',
    description: 'Spatial Canvas pan/zoom camera, semantic filter bar, minimap, snap grid & focused card',
    category: 'layout',
    version: 1,
    restoreOrder: 85,
    defaultData: () => ({
      panX: 48,
      panY: 48,
      zoom: 0.72,
      toolMode: 'select',
      showFilters: false,
      showMinimap: true,
      snapGrid: true,
      selectedCardIds: [],
      focusedCardId: null
    }),
    capture: () => captureSpatialCanvasUiState(),
    restore: (data) => {
      restoreSpatialCanvasUiState(data);
    }
  });

  // 14. IDE Theme, Density, Accessibility, MCP & Custom Templates (order 90)
  studioStateRegistry.registerSlice<{
    colorScheme: 'light' | 'dark' | 'system';
    contrast: 'standard' | 'aaa';
    density: 'compact' | 'comfortable' | 'spacious';
    previewViewport: 'desktop' | 'tablet' | 'mobile';
    mcpPrefs: Record<string, unknown> | null;
    customTemplates: TemplateDefinition[];
    builtinTemplateOverrides: Record<string, TemplateDefinition>;
  }>({
    id: 'preferences',
    label: 'Theme, Density & Custom Templates',
    description: 'Light/dark color scheme, AAA contrast, UI density, preview viewport, MCP settings & custom user templates',
    category: 'preferences',
    version: 1,
    restoreOrder: 90,
    defaultData: () => ({
      colorScheme: 'system' as 'light' | 'dark' | 'system',
      contrast: 'standard' as 'standard' | 'aaa',
      density: 'comfortable' as 'compact' | 'comfortable' | 'spacious',
      previewViewport: 'desktop' as 'desktop' | 'tablet' | 'mobile',
      mcpPrefs: null as Record<string, unknown> | null,
      customTemplates: [] as TemplateDefinition[],
      builtinTemplateOverrides: {} as Record<string, TemplateDefinition>
    }),
    capture: ({ readThemePreferences }) => {
      const theme = readThemePreferences();
      let mcpPrefs: Record<string, unknown> | null = null;
      let customTemplates: TemplateDefinition[] = [];
      let builtinTemplateOverrides: Record<string, TemplateDefinition> = {};
      try {
        const rawMcp = localStorage.getItem(MCP_PREFS_KEY);
        if (rawMcp) mcpPrefs = JSON.parse(rawMcp);
      } catch {
        // ignore
      }
      try {
        const rawCustom = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
        if (rawCustom) customTemplates = JSON.parse(rawCustom);
      } catch {
        // ignore
      }
      try {
        const rawOverrides = localStorage.getItem(BUILTIN_TEMPLATE_OVERRIDES_KEY);
        if (rawOverrides) builtinTemplateOverrides = JSON.parse(rawOverrides);
      } catch {
        // ignore
      }
      return {
        colorScheme: theme.colorScheme,
        contrast: theme.contrast,
        density: theme.density,
        previewViewport: theme.previewViewport || 'desktop',
        mcpPrefs,
        customTemplates,
        builtinTemplateOverrides
      };
    },
    restore: (data, { applyThemePreferences }) => {
      applyThemePreferences({
        colorScheme: data.colorScheme,
        contrast: data.contrast,
        density: data.density,
        previewViewport: data.previewViewport
      });
      try {
        if (data.mcpPrefs) localStorage.setItem(MCP_PREFS_KEY, JSON.stringify(data.mcpPrefs));
        if (Array.isArray(data.customTemplates)) {
          localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(data.customTemplates));
        }
        if (data.builtinTemplateOverrides && typeof data.builtinTemplateOverrides === 'object') {
          localStorage.setItem(BUILTIN_TEMPLATE_OVERRIDES_KEY, JSON.stringify(data.builtinTemplateOverrides));
        }
      } catch {
        // ignore quota
      }
    },
    summarizeDiff: (a, b) => {
      const out: string[] = [];
      if (a.colorScheme !== b.colorScheme) out.push(`Theme: ${a.colorScheme} → ${b.colorScheme}`);
      if (a.contrast !== b.contrast) out.push(`Contrast: ${a.contrast} → ${b.contrast}`);
      if (a.density !== b.density) out.push(`Density: ${a.density} → ${b.density}`);
      return out;
    }
  });

  // 15. Guided Visual Tutorials & Showcase Progress (order 92)
  studioStateRegistry.registerSlice<TutorialProgressSnapshot>({
    id: 'tutorials',
    label: 'Guided Tutorials & Showcase Progress',
    description: 'Completed interactive tutorials, last opened help guide & automated showcase playback speed',
    category: 'preferences',
    version: 1,
    restoreOrder: 92,
    defaultData: () => ({
      completedIds: [],
      lastOpenedModuleId: null,
      showcaseSpeed: 1,
      workspaceMode: 'sandbox' as const
    }),
    capture: () => tutorialController.captureProgress(),
    restore: (data) => {
      tutorialController.restoreProgress(data);
    }
  });

  // 16. Pro IDE Workbench (Build Schemes, Destinations, Bookmarks, Packages & Preview Env Overrides) (order 93)
  studioStateRegistry.registerSlice<IdeWorkbenchSnapshot>({
    id: 'ideWorkbench',
    label: 'Build Schemes, Bookmarks, Packages & Preview Env',
    description: 'Active Xcode/VS build scheme, run destination, bookmarks, installed packages, and preview environment overrides',
    category: 'preferences',
    version: 1,
    restoreOrder: 93,
    defaultData: () => ({
      activeSchemeId: DEFAULT_BUILD_SCHEMES[0].id,
      activeDestinationId: 'web_desktop',
      customSchemes: [],
      bookmarks: [],
      installedPackages: [...DEFAULT_INSTALLED_PACKAGES],
      previewEnv: { ...DEFAULT_PREVIEW_ENV_OVERRIDES }
    }),
    capture: () => ideWorkbenchController.captureSnapshot(),
    restore: (data) => {
      ideWorkbenchController.restoreSnapshot(data);
    }
  });
}

registerBuiltInStudioSlices();

// Expose extensible slice registry globally so future modules / user scripts can register custom slices
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__leanuiStateRegistry = studioStateRegistry;
}

/* =========================================================================
 * HIGH-CAPACITY PERSISTENT STORAGE (INDEXEDDB WITH LOCALSTORAGE FALLBACK)
 * ========================================================================= */

const IDB_NAME = 'leanui_ide_state_store_v1';
const IDB_VERSION = 1;
const STORE_META = 'meta';
const STORE_RECORDS = 'records';
const STORE_LIVE = 'live';

const LS_META_KEY = 'leanui_ide_state_meta_v2';
const LS_REC_PREFIX = 'leanui_ide_state_rec_v2:';
const LS_LIVE_KEY = 'leanui_ide_state_live_v2';
const LS_LIVE_LAYOUT_KEY = 'leanui_ide_state_live_layout_v2';

/** Compact layout/UI/tool/preference slices mirrored synchronously so reload NEVER loses IDE layout even on huge solutions. */
export const LIVE_LAYOUT_SLICE_IDS = [
  'workspace',
  'dockLayout',
  'docSplit',
  'lui_editor',
  'design_canvas',
  'codegen',
  'proof_workbench',
  'multiPreview',
  'terminal',
  'testing',
  'spatialCanvas',
  'preferences',
  'tutorials'
] as const;

function parseEnvelopeTimestamp(env: IdeStateEnvelope | null | undefined): number {
  if (!env?.updatedAt) return 0;
  const t = Date.parse(env.updatedAt);
  return Number.isFinite(t) ? t : 0;
}

function buildCompactLayoutEnvelope(env: IdeStateEnvelope): IdeStateEnvelope {
  const slices: IdeStateEnvelope['slices'] = {};
  for (const id of LIVE_LAYOUT_SLICE_IDS) {
    if (env.slices[id]) slices[id] = env.slices[id];
  }
  return {
    ...env,
    slices
  };
}

interface PersistedWorkspaceMeta {
  projects: IdeWorkProject[];
  activeProjectId: string;
  autoSaveLive: boolean;
  safetyCheckpointOnRestore: boolean;
  recordIndex: IdeStateRecordMeta[];
}

class IdeStateStorageBackend {
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  private openDb(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;
    if (typeof indexedDB === 'undefined') {
      this.dbPromise = Promise.resolve(null);
      return this.dbPromise;
    }
    this.dbPromise = new Promise((resolve) => {
      let settled = false;
      const finish = (db: IDBDatabase | null) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(db);
      };
      const timer = window.setTimeout(() => finish(null), 1500);
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
          if (!db.objectStoreNames.contains(STORE_RECORDS)) db.createObjectStore(STORE_RECORDS);
          if (!db.objectStoreNames.contains(STORE_LIVE)) db.createObjectStore(STORE_LIVE);
        };
        req.onsuccess = () => finish(req.result);
        req.onerror = () => finish(null);
        req.onblocked = () => finish(null);
      } catch {
        finish(null);
      }
    });
    return this.dbPromise;
  }

  private async idbGet<T>(storeName: string, key: string): Promise<T | null> {
    const db = await this.openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve((req.result as T) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async idbPut(storeName: string, key: string, value: unknown): Promise<boolean> {
    const db = await this.openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  private async idbDelete(storeName: string, key: string): Promise<boolean> {
    const db = await this.openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  public async readMeta(): Promise<PersistedWorkspaceMeta | null> {
    const fromIdb = await this.idbGet<PersistedWorkspaceMeta>(STORE_META, 'workspace');
    if (fromIdb) return fromIdb;
    try {
      const raw = localStorage.getItem(LS_META_KEY);
      if (raw) return JSON.parse(raw) as PersistedWorkspaceMeta;
    } catch {
      // ignore
    }
    return null;
  }

  public async writeMeta(meta: PersistedWorkspaceMeta): Promise<void> {
    await this.idbPut(STORE_META, 'workspace', meta);
    try {
      localStorage.setItem(LS_META_KEY, JSON.stringify(meta));
    } catch {
      // ignore quota
    }
  }

  public async readRecord(id: string): Promise<IdeStateRecord | null> {
    const fromIdb = await this.idbGet<IdeStateRecord>(STORE_RECORDS, id);
    if (fromIdb) return fromIdb;
    try {
      const raw = localStorage.getItem(`${LS_REC_PREFIX}${id}`);
      if (raw) return JSON.parse(raw) as IdeStateRecord;
    } catch {
      // ignore
    }
    return null;
  }

  public async writeRecord(record: IdeStateRecord): Promise<void> {
    const ok = await this.idbPut(STORE_RECORDS, record.id, record);
    if (!ok) {
      try {
        localStorage.setItem(`${LS_REC_PREFIX}${record.id}`, JSON.stringify(record));
      } catch {
        // ignore quota
      }
    }
  }

  public async deleteRecord(id: string): Promise<void> {
    await this.idbDelete(STORE_RECORDS, id);
    try {
      localStorage.removeItem(`${LS_REC_PREFIX}${id}`);
    } catch {
      // ignore
    }
  }

  public readLiveEnvelopeSync(): IdeStateEnvelope | null {
    try {
      const raw = localStorage.getItem(LS_LIVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as IdeStateEnvelope;
        if (parsed && parsed.format === IDE_STATE_FORMAT_ID) return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  }

  public readLiveLayoutEnvelopeSync(): IdeStateEnvelope | null {
    try {
      const raw = localStorage.getItem(LS_LIVE_LAYOUT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as IdeStateEnvelope;
        if (parsed && parsed.format === IDE_STATE_FORMAT_ID) return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  }

  public writeLiveEnvelopeSync(env: IdeStateEnvelope): void {
    // 1. Always persist compact layout/UI/tool/preference slices synchronously (fits easily in localStorage even for huge solutions)
    try {
      const compact = buildCompactLayoutEnvelope(env);
      localStorage.setItem(LS_LIVE_LAYOUT_KEY, JSON.stringify(compact));
    } catch {
      // ignore quota
    }
    // 2. Also persist full live envelope synchronously whenever under 1.8 MB
    try {
      const json = JSON.stringify(env);
      if (json.length < 1_800_000) {
        localStorage.setItem(LS_LIVE_KEY, json);
      } else {
        // Avoid leaving an older full envelope in localStorage that would be stale compared to IDB
        localStorage.removeItem(LS_LIVE_KEY);
      }
    } catch {
      // ignore quota
    }
  }

  public async writeLiveEnvelopeIdbOnly(env: IdeStateEnvelope): Promise<void> {
    await this.idbPut(STORE_LIVE, 'latest', env);
  }

  public async readLiveEnvelope(): Promise<IdeStateEnvelope | null> {
    const fromIdb = await this.idbGet<IdeStateEnvelope>(STORE_LIVE, 'latest');
    const fromLs = this.readLiveEnvelopeSync();
    let bestFull: IdeStateEnvelope | null = null;
    if (fromIdb && fromLs) {
      bestFull = parseEnvelopeTimestamp(fromLs) >= parseEnvelopeTimestamp(fromIdb) ? fromLs : fromIdb;
    } else {
      bestFull = fromLs || fromIdb || null;
    }

    const layoutOnly = this.readLiveLayoutEnvelopeSync();
    if (bestFull && layoutOnly && parseEnvelopeTimestamp(layoutOnly) > parseEnvelopeTimestamp(bestFull)) {
      bestFull = {
        ...bestFull,
        updatedAt: layoutOnly.updatedAt,
        slices: {
          ...bestFull.slices,
          ...layoutOnly.slices
        }
      };
    }
    return bestFull;
  }

  public async writeLiveEnvelope(env: IdeStateEnvelope): Promise<void> {
    this.writeLiveEnvelopeSync(env);
    await this.idbPut(STORE_LIVE, 'latest', env);
  }

  public async clearLiveEnvelope(): Promise<void> {
    try {
      localStorage.removeItem(LS_LIVE_KEY);
      localStorage.removeItem(LS_LIVE_LAYOUT_KEY);
    } catch {
      // ignore
    }
    await this.idbDelete(STORE_LIVE, 'latest');
  }
}

/* =========================================================================
 * STUDIO IDE STATE & PROJECT SNAPSHOT MANAGER
 * ========================================================================= */

interface FsWritable {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}

interface FsFileHandle {
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<FsWritable>;
}

export class StudioIdeStateManager {
  private storage = new IdeStateStorageBackend();
  private ctx: StudioIdeStateContext | null = null;
  private projects: IdeWorkProject[] = [];
  private activeProjectId = '';
  private recordIndex: IdeStateRecordMeta[] = [];
  private autoSaveLive = true;
  private safetyCheckpointOnRestore = true;
  private initialized = false;
  private hydrationComplete = false;
  private isRestoring = false;
  private sandboxActive = false;
  private sandboxBackupEnvelope: IdeStateEnvelope | null = null;
  private dirtyListenerBound = false;
  private liveAutoSaveTimer: number | null = null;
  private activeFileHandle: FsFileHandle | null = null;
  private lastRestoreReport: IdeStateRestoreReport | null = null;
  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {
        // ignore subscriber errors
      }
    }
  }

  public markHydrationComplete(): void {
    this.hydrationComplete = true;
  }

  public async init(
    ctx: StudioIdeStateContext,
    opts?: { autoRestoreLive?: boolean }
  ): Promise<{ restoredLive: boolean; hasLayoutFallback: boolean }> {
    this.ctx = ctx;
    if (this.initialized) {
      return { restoredLive: false, hasLayoutFallback: false };
    }
    this.initialized = true;

    const meta = await this.storage.readMeta();
    if (meta && Array.isArray(meta.projects) && meta.projects.length > 0) {
      this.projects = meta.projects;
      this.activeProjectId =
        meta.activeProjectId && this.projects.some((p) => p.id === meta.activeProjectId)
          ? meta.activeProjectId
          : this.projects[0].id;
      this.autoSaveLive = typeof meta.autoSaveLive === 'boolean' ? meta.autoSaveLive : true;
      this.safetyCheckpointOnRestore =
        typeof meta.safetyCheckpointOnRestore === 'boolean' ? meta.safetyCheckpointOnRestore : true;
      this.recordIndex = Array.isArray(meta.recordIndex) ? meta.recordIndex : [];
    } else {
      const defProj = createIdeWorkProject({
        name: 'Default Workspace',
        description: 'Organize saved IDE states, layout presets, debug checkpoints, and snapshots',
        color: IDE_PROJECT_COLORS[0],
        icon: IDE_PROJECT_ICONS[0],
        pinned: true
      });
      this.projects = [defProj];
      this.activeProjectId = defProj.id;
      this.recordIndex = [];
      await this.persistMeta();
    }

    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__leanuiStateManager = this;
      if (!this.dirtyListenerBound) {
        this.dirtyListenerBound = true;
        window.addEventListener(IDE_STATE_DIRTY_EVENT, () => {
          this.scheduleLiveAutoSave();
        });
      }
    }

    let restoredLive = false;
    let hasLayoutFallback = false;
    if (opts?.autoRestoreLive && this.autoSaveLive) {
      try {
        const liveEnv = await this.storage.readLiveEnvelope();
        if (liveEnv && liveEnv.format === IDE_STATE_FORMAT_ID && liveEnv.slices && Object.keys(liveEnv.slices).length > 0) {
          await this.restoreEnvelope(liveEnv, { createSafetyCheckpoint: false });
          restoredLive = true;
        } else {
          const layoutOnly = this.storage.readLiveLayoutEnvelopeSync();
          hasLayoutFallback = Boolean(
            layoutOnly && layoutOnly.format === IDE_STATE_FORMAT_ID && Object.keys(layoutOnly.slices || {}).length > 0
          );
        }
      } catch {
        restoredLive = false;
      }
    }

    this.emit();
    return { restoredLive, hasLayoutFallback };
  }

  public async restoreLiveLayoutFallback(): Promise<IdeStateRestoreReport | null> {
    const layoutOnly = this.storage.readLiveLayoutEnvelopeSync();
    if (!layoutOnly || layoutOnly.format !== IDE_STATE_FORMAT_ID) return null;
    return this.restoreEnvelope(layoutOnly, {
      onlySliceIds: [...LIVE_LAYOUT_SLICE_IDS],
      createSafetyCheckpoint: false
    });
  }

  private async persistMeta(): Promise<void> {
    await this.storage.writeMeta({
      projects: this.projects,
      activeProjectId: this.activeProjectId,
      autoSaveLive: this.autoSaveLive,
      safetyCheckpointOnRestore: this.safetyCheckpointOnRestore,
      recordIndex: this.recordIndex
    });
  }

  public getContext(): StudioIdeStateContext | null {
    return this.ctx;
  }

  public getLastRestoreReport(): IdeStateRestoreReport | null {
    return this.lastRestoreReport;
  }

  public isAutoSaveEnabled(): boolean {
    return this.autoSaveLive;
  }

  public async setAutoSaveEnabled(enabled: boolean): Promise<void> {
    this.autoSaveLive = enabled;
    await this.persistMeta();
    this.emit();
  }

  public isSafetyCheckpointEnabled(): boolean {
    return this.safetyCheckpointOnRestore;
  }

  public async setSafetyCheckpointEnabled(enabled: boolean): Promise<void> {
    this.safetyCheckpointOnRestore = enabled;
    await this.persistMeta();
    this.emit();
  }

  /* ----- Work Projects ----- */

  public listProjects(): IdeWorkProject[] {
    return [...this.projects].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }

  public getActiveProject(): IdeWorkProject | null {
    return this.projects.find((p) => p.id === this.activeProjectId) || this.projects[0] || null;
  }

  public async setActiveProject(projectId: string): Promise<void> {
    if (!this.projects.some((p) => p.id === projectId)) return;
    this.activeProjectId = projectId;
    await this.persistMeta();
    this.emit();
  }

  public async createProject(opts: {
    name: string;
    description?: string;
    color?: string;
    icon?: string;
    tags?: string[];
  }): Promise<IdeWorkProject> {
    const color = opts.color || IDE_PROJECT_COLORS[this.projects.length % IDE_PROJECT_COLORS.length];
    const icon = opts.icon || IDE_PROJECT_ICONS[this.projects.length % IDE_PROJECT_ICONS.length];
    const proj = createIdeWorkProject({ ...opts, color, icon });
    this.projects.push(proj);
    this.activeProjectId = proj.id;
    await this.persistMeta();
    this.emit();
    return proj;
  }

  public async updateProject(
    projectId: string,
    patch: Partial<Pick<IdeWorkProject, 'name' | 'description' | 'color' | 'icon' | 'pinned' | 'tags'>>
  ): Promise<void> {
    const proj = this.projects.find((p) => p.id === projectId);
    if (!proj) return;
    if (typeof patch.name === 'string' && patch.name.trim()) proj.name = patch.name.trim();
    if (patch.description !== undefined) proj.description = patch.description.trim() || undefined;
    if (patch.color) proj.color = patch.color;
    if (patch.icon) proj.icon = patch.icon;
    if (typeof patch.pinned === 'boolean') proj.pinned = patch.pinned;
    if (Array.isArray(patch.tags)) proj.tags = [...new Set(patch.tags.map((t) => t.trim()).filter(Boolean))];
    proj.updatedAt = new Date().toISOString();
    await this.persistMeta();
    this.emit();
  }

  public async duplicateProject(projectId: string): Promise<IdeWorkProject | null> {
    const src = this.projects.find((p) => p.id === projectId);
    if (!src) return null;
    const copy = await this.createProject({
      name: `${src.name} (Copy)`,
      description: src.description,
      color: src.color,
      icon: src.icon,
      tags: src.tags
    });
    const srcRecords = this.listRecords(projectId);
    for (const meta of srcRecords) {
      const full = await this.storage.readRecord(meta.id);
      if (!full) continue;
      const newId = uid('idestate');
      const clonedEnv = cloneGraph(full.envelope);
      clonedEnv.id = newId;
      clonedEnv.projectId = copy.id;
      const clonedRec: IdeStateRecord = {
        ...cloneGraph(meta),
        id: newId,
        projectId: copy.id,
        envelope: clonedEnv
      };
      await this.storage.writeRecord(clonedRec);
      this.recordIndex.unshift(stripEnvelope(clonedRec));
    }
    await this.persistMeta();
    this.emit();
    return copy;
  }

  public async deleteProject(projectId: string): Promise<boolean> {
    if (this.projects.length <= 1) {
      showToast('Keep at least one Workspace Project');
      return false;
    }
    const idx = this.projects.findIndex((p) => p.id === projectId);
    if (idx < 0) return false;
    this.projects.splice(idx, 1);

    const removedRecords = this.recordIndex.filter((r) => r.projectId === projectId);
    for (const r of removedRecords) {
      await this.storage.deleteRecord(r.id);
    }
    this.recordIndex = this.recordIndex.filter((r) => r.projectId !== projectId);
    if (this.activeProjectId === projectId) {
      this.activeProjectId = this.projects[0]?.id || '';
    }
    await this.persistMeta();
    this.emit();
    return true;
  }

  /* ----- States & Snapshots ----- */

  public listRecords(projectId?: string): IdeStateRecordMeta[] {
    const list = projectId ? this.recordIndex.filter((r) => r.projectId === projectId) : [...this.recordIndex];
    return list.sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }

  public countRecordsInProject(projectId: string): number {
    return this.recordIndex.filter((r) => r.projectId === projectId).length;
  }

  public async getFullRecord(recordId: string): Promise<IdeStateRecord | null> {
    return this.storage.readRecord(recordId);
  }

  public captureLiveEnvelope(meta?: {
    name?: string;
    description?: string;
    kind?: IdeStateEnvelope['kind'];
    tags?: string[];
    projectId?: string;
    parentSnapshotId?: string | null;
  }): IdeStateEnvelope {
    if (!this.ctx) throw new Error('IDE State Manager is not initialized');
    const { state } = this.ctx;
    // Sync active working buffer cleanly before capture
    if (state.navStack.length === 0 && state.activeModuleId) {
      syncActiveModuleToSolution(state);
    }
    const projId = meta?.projectId || this.activeProjectId;
    return studioStateRegistry.captureEnvelope(this.ctx, {
      name: meta?.name || `${state.solution.name} · ${state.centerStageMode}`,
      description: meta?.description,
      projectId: projId,
      tags: meta?.tags,
      kind: meta?.kind || 'snapshot',
      parentSnapshotId: meta?.parentSnapshotId ?? null
    });
  }

  public async captureAndSave(opts: {
    name: string;
    description?: string;
    kind?: 'state' | 'snapshot' | 'checkpoint';
    tags?: string[];
    projectId?: string;
    overwriteRecordId?: string;
  }): Promise<IdeStateRecordMeta> {
    const projectId = opts.projectId || this.activeProjectId || this.projects[0]?.id;
    const proj = this.projects.find((p) => p.id === projectId);
    const kind = opts.kind || 'snapshot';
    const existingMeta = opts.overwriteRecordId
      ? this.recordIndex.find((r) => r.id === opts.overwriteRecordId)
      : undefined;

    const env = this.captureLiveEnvelope({
      name: opts.name,
      description: opts.description,
      kind,
      tags: opts.tags,
      projectId,
      parentSnapshotId: proj?.activeStateId || null
    });
    if (existingMeta) {
      env.id = existingMeta.id;
      env.createdAt = existingMeta.createdAt;
    }

    const summary = studioStateRegistry.summarizeEnvelope(env);
    const record: IdeStateRecord = {
      id: env.id,
      projectId,
      name: env.name,
      description: env.description,
      kind,
      tags: env.tags || [],
      pinned: existingMeta?.pinned ?? false,
      createdAt: env.createdAt,
      updatedAt: env.updatedAt,
      parentSnapshotId: env.parentSnapshotId ?? null,
      summary,
      envelope: env
    };

    await this.storage.writeRecord(record);
    this.recordIndex = [stripEnvelope(record), ...this.recordIndex.filter((r) => r.id !== record.id)];
    if (proj) {
      proj.activeStateId = record.id;
      proj.updatedAt = record.updatedAt;
    }
    await this.persistMeta();
    this.emit();
    return stripEnvelope(record);
  }

  public async takeQuickSnapshot(label?: string): Promise<IdeStateRecordMeta> {
    const ctx = this.ctx;
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const defaultName = label?.trim() || `${ctx?.state.appTitle || 'Workspace'} Snapshot (${hhmm})`;
    const saved = await this.captureAndSave({
      name: defaultName,
      kind: 'snapshot',
      tags: ctx ? [ctx.state.centerStageMode] : []
    });
    showToast(`📸 Snapshot saved: ${saved.name}`);
    return saved;
  }

  public async restoreRecord(
    recordId: string,
    opts?: { onlySliceIds?: string[]; createSafetyCheckpoint?: boolean }
  ): Promise<IdeStateRestoreReport> {
    const rec = await this.storage.readRecord(recordId);
    if (!rec) {
      throw new Error(`State record "${recordId}" was not found in storage.`);
    }
    const report = await this.restoreEnvelope(rec.envelope, opts);
    const proj = this.projects.find((p) => p.id === rec.projectId);
    if (proj) {
      proj.activeStateId = rec.id;
      proj.updatedAt = new Date().toISOString();
      this.activeProjectId = proj.id;
      await this.persistMeta();
    }
    this.emit();
    return report;
  }

  public async restoreEnvelope(
    rawInput: string | IdeStateEnvelope,
    opts?: { onlySliceIds?: string[]; createSafetyCheckpoint?: boolean }
  ): Promise<IdeStateRestoreReport> {
    if (!this.ctx) throw new Error('IDE State Manager is not initialized');

    const shouldCheckpoint =
      opts?.createSafetyCheckpoint !== undefined ? opts.createSafetyCheckpoint : this.safetyCheckpointOnRestore;

    if (shouldCheckpoint) {
      try {
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        await this.captureAndSave({
          name: `Auto-Checkpoint (${hhmm})`,
          description: 'Automatic safety snapshot taken before restoring IDE state',
          kind: 'checkpoint',
          tags: ['auto-checkpoint']
        });
        // Prune old auto-checkpoints beyond last 8 per project to keep workspace tidy
        const checkpoints = this.recordIndex
          .filter((r) => r.projectId === this.activeProjectId && r.kind === 'checkpoint')
          .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
        for (const old of checkpoints.slice(8)) {
          await this.deleteRecord(old.id);
        }
      } catch {
        // non-fatal
      }
    }

    let report: IdeStateRestoreReport;
    this.isRestoring = true;
    try {
      report = await studioStateRegistry.restoreEnvelope(rawInput, this.ctx, {
        onlySliceIds: opts?.onlySliceIds,
        skipMissingSlices: Boolean(opts?.onlySliceIds)
      });
      this.lastRestoreReport = report;
      this.ctx.onAfterRestore(report);
    } finally {
      this.isRestoring = false;
    }
    if (this.hydrationComplete) {
      this.scheduleLiveAutoSave();
    }
    this.emit();
    return report;
  }

  public async updateRecordMeta(
    recordId: string,
    patch: Partial<Pick<IdeStateRecordMeta, 'name' | 'description' | 'pinned' | 'tags' | 'projectId' | 'kind'>>
  ): Promise<void> {
    const meta = this.recordIndex.find((r) => r.id === recordId);
    if (!meta) return;
    if (typeof patch.name === 'string' && patch.name.trim()) meta.name = patch.name.trim();
    if (patch.description !== undefined) meta.description = patch.description.trim() || undefined;
    if (typeof patch.pinned === 'boolean') meta.pinned = patch.pinned;
    if (Array.isArray(patch.tags)) meta.tags = [...new Set(patch.tags.map((t) => t.trim()).filter(Boolean))];
    if (patch.projectId && this.projects.some((p) => p.id === patch.projectId)) meta.projectId = patch.projectId;
    if (patch.kind) meta.kind = patch.kind;
    meta.updatedAt = new Date().toISOString();

    const full = await this.storage.readRecord(recordId);
    if (full) {
      full.name = meta.name;
      full.description = meta.description;
      full.pinned = meta.pinned;
      full.tags = meta.tags;
      full.projectId = meta.projectId;
      full.kind = meta.kind;
      full.updatedAt = meta.updatedAt;
      full.envelope.name = meta.name;
      full.envelope.description = meta.description;
      full.envelope.tags = meta.tags;
      full.envelope.projectId = meta.projectId;
      full.envelope.updatedAt = meta.updatedAt;
      await this.storage.writeRecord(full);
    }

    await this.persistMeta();
    this.emit();
  }

  public async duplicateRecord(recordId: string): Promise<IdeStateRecordMeta | null> {
    const src = await this.storage.readRecord(recordId);
    if (!src) return null;
    const now = new Date().toISOString();
    const newId = uid('idestate');
    const env = cloneGraph(src.envelope);
    env.id = newId;
    env.name = `${src.name} (Copy)`;
    env.createdAt = now;
    env.updatedAt = now;
    const copy: IdeStateRecord = {
      ...cloneGraph(src),
      id: newId,
      name: env.name,
      pinned: false,
      createdAt: now,
      updatedAt: now,
      parentSnapshotId: src.id,
      envelope: env
    };
    await this.storage.writeRecord(copy);
    this.recordIndex.unshift(stripEnvelope(copy));
    await this.persistMeta();
    this.emit();
    return stripEnvelope(copy);
  }

  public async deleteRecord(recordId: string): Promise<void> {
    await this.storage.deleteRecord(recordId);
    this.recordIndex = this.recordIndex.filter((r) => r.id !== recordId);
    for (const p of this.projects) {
      if (p.activeStateId === recordId) p.activeStateId = null;
    }
    await this.persistMeta();
    this.emit();
  }

  /* ----- Diffing ----- */

  public async diffRecordAgainstLive(recordId: string): Promise<IdeStateDiffResult | null> {
    const rec = await this.storage.readRecord(recordId);
    if (!rec) return null;
    const live = this.captureLiveEnvelope({ name: 'Current Live IDE' });
    return studioStateRegistry.diffEnvelopes(rec.envelope, live);
  }

  public async diffTwoRecords(fromId: string, toId: string): Promise<IdeStateDiffResult | null> {
    const a = await this.storage.readRecord(fromId);
    const b = await this.storage.readRecord(toId);
    if (!a || !b) return null;
    return studioStateRegistry.diffEnvelopes(a.envelope, b.envelope);
  }

  /* ----- File Save / Load (.leanui-state.json & .leanui-projects.json) ----- */

  public async saveCurrentStateToDisk(opts?: { name?: string; saveAs?: boolean }): Promise<{ ok: boolean; fileName: string }> {
    const env = this.captureLiveEnvelope({
      name: opts?.name || `${this.ctx?.state.solution.name || 'LeanUI'}_IDE_State`,
      kind: 'export'
    });
    const json = serializeIdeStateEnvelope(env, true);
    const defaultName = `${sanitizeIdent(env.name, 'LeanUIState')}.leanui-state.json`;
    return this.writeFileToDisk(json, defaultName, 'LeanUI IDE State (.leanui-state.json)', ['.leanui-state.json', '.json'], opts?.saveAs);
  }

  public async exportRecordToDisk(recordId: string): Promise<boolean> {
    const rec = await this.storage.readRecord(recordId);
    if (!rec) return false;
    const json = serializeIdeStateEnvelope(rec.envelope, true);
    const defaultName = `${sanitizeIdent(rec.name, 'LeanUISnapshot')}.leanui-state.json`;
    const res = await this.writeFileToDisk(json, defaultName, 'LeanUI IDE State (.leanui-state.json)', ['.leanui-state.json', '.json'], true);
    return res.ok;
  }

  public async exportProjectsArchiveToDisk(projectId: string | 'all'): Promise<boolean> {
    const targetProjects = projectId === 'all' ? this.projects : this.projects.filter((p) => p.id === projectId);
    if (targetProjects.length === 0) return false;
    const projIdSet = new Set(targetProjects.map((p) => p.id));
    const records: IdeStateRecord[] = [];
    for (const meta of this.recordIndex) {
      if (!projIdSet.has(meta.projectId)) continue;
      const full = await this.storage.readRecord(meta.id);
      if (full) records.push(full);
    }
    const archive: IdeProjectArchive = createIdeProjectArchive(targetProjects, records);
    const json = JSON.stringify(archive, null, 2);
    const baseName =
      projectId === 'all'
        ? 'LeanUI_All_IDE_Projects'
        : sanitizeIdent(targetProjects[0].name, 'LeanUI_Project');
    const fileName = `${baseName}.leanui-projects.json`;
    const res = await this.writeFileToDisk(
      json,
      fileName,
      'LeanUI IDE Projects Archive (.leanui-projects.json)',
      ['.leanui-projects.json', '.json'],
      true
    );
    return res.ok;
  }

  public async importRawJsonText(
    rawText: string,
    opts?: { targetProjectId?: string; restoreImmediately?: boolean }
  ): Promise<{
    kind: 'archive' | 'state';
    importedProjectCount: number;
    importedRecordCount: number;
    restoreReport?: IdeStateRestoreReport;
    notices: IdeStateRestoreReport['notices'];
  }> {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;

    // Case 1: Multi-project archive `.leanui-projects.json`
    if (parsed && parsed.format === IDE_PROJECT_ARCHIVE_FORMAT_ID) {
      const { archive, notices } = parseIdeProjectArchive(parsed, studioStateRegistry);
      const idRemap = new Map<string, string>();
      for (const proj of archive.projects) {
        const exists = this.projects.some((p) => p.id === proj.id);
        const finalId = exists ? uid('ideproj') : proj.id;
        idRemap.set(proj.id, finalId);
        this.projects.push({
          ...proj,
          id: finalId,
          name: exists ? `${proj.name} (Imported)` : proj.name
        });
      }
      for (const rec of archive.records) {
        const pid = idRemap.get(rec.projectId) || this.activeProjectId;
        const newId = this.recordIndex.some((r) => r.id === rec.id) ? uid('idestate') : rec.id;
        rec.id = newId;
        rec.projectId = pid;
        rec.envelope.id = newId;
        rec.envelope.projectId = pid;
        await this.storage.writeRecord(rec);
        this.recordIndex.unshift(stripEnvelope(rec));
      }
      if (archive.projects[0]) {
        this.activeProjectId = idRemap.get(archive.projects[0].id) || this.activeProjectId;
      }
      await this.persistMeta();
      this.emit();
      return {
        kind: 'archive',
        importedProjectCount: archive.projects.length,
        importedRecordCount: archive.records.length,
        notices
      };
    }

    // Case 2: Single IDE state file (`.leanui-state.json`, v1 flat state, or `.leanui-sln.json`)
    const { envelope, notices } = studioStateRegistry.parseAndMigrateEnvelope(parsed);
    const targetProjectId = opts?.targetProjectId || this.activeProjectId || this.projects[0]?.id;
    const newId = this.recordIndex.some((r) => r.id === envelope.id) ? uid('idestate') : envelope.id;
    envelope.id = newId;
    envelope.projectId = targetProjectId;
    const summary = studioStateRegistry.summarizeEnvelope(envelope);
    const rec: IdeStateRecord = {
      id: newId,
      projectId: targetProjectId,
      name: envelope.name,
      description: envelope.description,
      kind: 'state',
      tags: [...new Set([...(envelope.tags || []), 'imported'])],
      pinned: false,
      createdAt: envelope.createdAt,
      updatedAt: new Date().toISOString(),
      parentSnapshotId: envelope.parentSnapshotId ?? null,
      summary,
      envelope
    };
    await this.storage.writeRecord(rec);
    this.recordIndex.unshift(stripEnvelope(rec));
    await this.persistMeta();

    let restoreReport: IdeStateRestoreReport | undefined;
    if (opts?.restoreImmediately !== false) {
      restoreReport = await this.restoreRecord(rec.id);
    } else {
      this.emit();
    }

    return {
      kind: 'state',
      importedProjectCount: 0,
      importedRecordCount: 1,
      restoreReport,
      notices: restoreReport ? restoreReport.notices : notices
    };
  }

  public async openStateFileFromDisk(
    fallbackInput?: HTMLInputElement | null,
    opts?: { targetProjectId?: string; restoreImmediately?: boolean }
  ): Promise<boolean> {
    const w = window as unknown as {
      showOpenFilePicker?: (options?: unknown) => Promise<FsFileHandle[]>;
    };
    if (typeof w.showOpenFilePicker === 'function') {
      try {
        const [handle] = await w.showOpenFilePicker({
          multiple: false,
          types: [
            {
              description: 'LeanUI IDE State / Projects / Solution (.leanui-state.json, .leanui-projects.json)',
              accept: {
                'application/json': ['.leanui-state.json', '.leanui-projects.json', '.leanui-sln.json', '.json']
              }
            }
          ]
        });
        if (!handle) return false;
        const raw = await (await handle.getFile()).text();
        if (handle.name.endsWith('.leanui-state.json')) {
          this.activeFileHandle = handle;
        }
        const res = await this.importRawJsonText(raw, opts);
        if (res.kind === 'archive') {
          showToast(`✓ Imported ${res.importedProjectCount} project(s) & ${res.importedRecordCount} state(s)`);
        } else {
          showToast(`✓ Loaded IDE State: ${res.restoreReport?.envelopeName || handle.name}`);
        }
        return true;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return false;
        showToast(`Failed to open IDE state file: ${err instanceof Error ? err.message : String(err)}`);
        return false;
      }
    }

    if (fallbackInput) {
      fallbackInput.value = '';
      fallbackInput.click();
    }
    return false;
  }

  private async writeFileToDisk(
    json: string,
    defaultName: string,
    description: string,
    extensions: string[],
    saveAs?: boolean
  ): Promise<{ ok: boolean; fileName: string }> {
    const w = window as unknown as {
      showSaveFilePicker?: (options?: unknown) => Promise<FsFileHandle>;
    };
    if (typeof w.showSaveFilePicker === 'function') {
      try {
        let handle = saveAs ? null : this.activeFileHandle;
        if (!handle) {
          handle = await w.showSaveFilePicker({
            suggestedName: defaultName,
            types: [{ description, accept: { 'application/json': extensions } }]
          });
          if (extensions.includes('.leanui-state.json')) {
            this.activeFileHandle = handle;
          }
        }
        const writable = await handle.createWritable();
        await writable.write(json);
        await writable.close();
        showToast(`✓ Saved ${handle.name}`);
        return { ok: true, fileName: handle.name };
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return { ok: false, fileName: defaultName };
        }
      }
    }
    downloadFile(defaultName, json, 'application/json;charset=utf-8');
    showToast(`⬇ Downloaded ${defaultName}`);
    return { ok: true, fileName: defaultName };
  }

  /* ----- Live Session Auto-Save & Reload Recovery ----- */

  public isLearningSandboxActive(): boolean {
    return this.sandboxActive;
  }

  /**
   * Enters an isolated Learning Sandbox workspace:
   * 1. Flushes & snapshots the user's real live workspace first (so it is 100% protected even on crash/reload).
   * 2. Suspends live auto-saves while practicing in the sandbox.
   * 3. Runs `setupFn` (e.g. loads a clean verified learning preset + default dock layout).
   */
  public async enterLearningSandbox(setupFn?: () => void): Promise<boolean> {
    if (!this.ctx) return false;
    if (!this.sandboxActive) {
      this.flushLiveAutoSaveSync();
      try {
        this.sandboxBackupEnvelope = this.captureLiveEnvelope({
          name: 'Pre-Learning Live Workspace Backup',
          kind: 'checkpoint'
        });
      } catch {
        this.sandboxBackupEnvelope = null;
      }
      this.sandboxActive = true;
    }
    if (this.liveAutoSaveTimer !== null) {
      window.clearTimeout(this.liveAutoSaveTimer);
      this.liveAutoSaveTimer = null;
    }
    if (setupFn) {
      this.isRestoring = true;
      try {
        setupFn();
      } finally {
        this.isRestoring = false;
      }
    }
    this.emit();
    return true;
  }

  /**
   * Exits Learning Sandbox mode and restores the user's exact pre-learning live workspace
   * (keeping tutorial completion progress intact).
   */
  public async exitLearningSandbox(): Promise<boolean> {
    if (!this.sandboxActive || !this.ctx) return false;
    const backup = this.sandboxBackupEnvelope;
    const latestTutProgress = tutorialController.captureProgress();
    this.sandboxActive = false;
    this.sandboxBackupEnvelope = null;
    if (backup) {
      // Preserve any tutorials completed during the sandbox session when restoring user's workspace!
      if (backup.slices.tutorials) {
        backup.slices.tutorials = {
          ...backup.slices.tutorials,
          data: latestTutProgress
        };
      }
      await this.restoreEnvelope(backup, { createSafetyCheckpoint: false });
      this.flushLiveAutoSaveSync();
    }
    this.emit();
    return Boolean(backup);
  }

  public scheduleLiveAutoSave(): void {
    if (!this.autoSaveLive || !this.ctx || !this.hydrationComplete || this.isRestoring || this.sandboxActive) return;
    if (this.liveAutoSaveTimer !== null) window.clearTimeout(this.liveAutoSaveTimer);
    this.liveAutoSaveTimer = window.setTimeout(() => {
      this.liveAutoSaveTimer = null;
      void this.flushLiveAutoSave();
    }, 350);
  }

  /**
   * Synchronous live session flush for `pagehide`, `beforeunload`, and `visibilitychange(hidden)`.
   * Writes immediately to `localStorage` (full + compact layout mirror) before the page tears down,
   * then kicks off a best-effort IndexedDB write.
   */
  public flushLiveAutoSaveSync(): void {
    if (!this.autoSaveLive || !this.ctx || !this.hydrationComplete || this.isRestoring || this.sandboxActive) return;
    if (this.liveAutoSaveTimer !== null) {
      window.clearTimeout(this.liveAutoSaveTimer);
      this.liveAutoSaveTimer = null;
    }
    try {
      const modCount = getAllModules(this.ctx.state.solution).length;
      if (modCount > 250) return; // Skip giant synthetic benchmarks
      const env = this.captureLiveEnvelope({
        name: `${this.ctx.state.solution.name} (Auto-Saved Session)`,
        kind: 'autosave'
      });
      this.storage.writeLiveEnvelopeSync(env);
      void this.storage.writeLiveEnvelopeIdbOnly(env);
    } catch {
      // non-fatal
    }
  }

  public async flushLiveAutoSave(): Promise<void> {
    if (!this.autoSaveLive || !this.ctx || !this.hydrationComplete || this.isRestoring || this.sandboxActive) return;
    if (this.liveAutoSaveTimer !== null) {
      window.clearTimeout(this.liveAutoSaveTimer);
      this.liveAutoSaveTimer = null;
    }
    try {
      const modCount = getAllModules(this.ctx.state.solution).length;
      if (modCount > 250) return; // Skip giant synthetic benchmarks
      const env = this.captureLiveEnvelope({
        name: `${this.ctx.state.solution.name} (Auto-Saved Session)`,
        kind: 'autosave'
      });
      await this.storage.writeLiveEnvelope(env);
    } catch {
      // non-fatal
    }
  }

  public async hasSavedLiveSession(): Promise<boolean> {
    const env = await this.storage.readLiveEnvelope();
    if (env && env.format === IDE_STATE_FORMAT_ID) return true;
    const layoutOnly = this.storage.readLiveLayoutEnvelopeSync();
    return Boolean(layoutOnly && layoutOnly.format === IDE_STATE_FORMAT_ID);
  }

  public async restoreLastLiveSession(): Promise<IdeStateRestoreReport | null> {
    const env = await this.storage.readLiveEnvelope();
    if (env) return this.restoreEnvelope(env, { createSafetyCheckpoint: false });
    return this.restoreLiveLayoutFallback();
  }

  /* ----- Reset Layout Only & Reset Full IDE to Factory Default State ----- */

  private buildDefaultEnvelope(opts?: { name?: string; sliceIds?: readonly string[] }): IdeStateEnvelope {
    const now = new Date().toISOString();
    const allowSet = opts?.sliceIds ? new Set(opts.sliceIds) : null;
    const slices: IdeStateEnvelope['slices'] = {};
    for (const slice of studioStateRegistry.listSlices()) {
      if (allowSet && !allowSet.has(slice.id)) continue;
      slices[slice.id] = {
        version: slice.version,
        data: slice.defaultData()
      };
    }

    // If building a full factory-default envelope (including `solution`), wire up the starting module cleanly
    if (slices.solution) {
      const defSln = createDefaultSolution();
      const allMods = getAllModules(defSln);
      const startModId = defSln.activeModuleId || allMods[0]?.module.id || '';
      const startEntry = startModId ? findModuleInSolution(defSln, startModId) : allMods[0] ?? null;

      slices.solution = {
        version: slices.solution.version,
        data: { solution: defSln, solutionClosed: false }
      };

      if (slices.workspace && typeof slices.workspace.data === 'object' && slices.workspace.data) {
        const expanded: string[] = [];
        if (defSln.projects.length <= 5) {
          for (const p of defSln.projects) {
            expanded.push(p.id);
            for (const f of getProjectFolders(p)) expanded.push(`${p.id}::folder::${f}`);
          }
        } else if (defSln.projects[0]) {
          expanded.push(defSln.projects[0].id);
          const firstFolder = getProjectFolders(defSln.projects[0])[0];
          if (firstFolder) expanded.push(`${defSln.projects[0].id}::folder::${firstFolder}`);
        }
        const openTabs: EditorTab[] = startEntry
          ? [
              {
                id: `mod:${startEntry.module.id}`,
                kind: 'module',
                moduleId: startEntry.module.id,
                title: startEntry.module.name,
                projectColor: startEntry.project.color
              }
            ]
          : [];
        slices.workspace = {
          version: slices.workspace.version,
          data: {
            ...(slices.workspace.data as Record<string, unknown>),
            activeModuleId: startEntry?.module.id || '',
            openTabs,
            activeTabId: openTabs[0]?.id || '',
            centerStageMode: 'graph',
            lastVisualStageMode: 'graph',
            multiViewModuleIds: allMods.slice(0, Math.min(4, allMods.length)).map((x) => x.module.id),
            prototypeModuleId: startEntry?.module.id || '',
            prototypeHistory: startEntry ? [startEntry.module.id] : [],
            prototypeHistoryIndex: 0,
            explorerExpandedIds: expanded
          }
        };
      }

      if (slices.editor && typeof slices.editor.data === 'object' && slices.editor.data && startEntry) {
        slices.editor = {
          version: slices.editor.version,
          data: {
            ...(slices.editor.data as Record<string, unknown>),
            appTitle: startEntry.module.graph.title || startEntry.module.name,
            nodes: cloneGraph(startEntry.module.graph.nodes),
            edges: cloneGraph(startEntry.module.graph.edges),
            panX: 32,
            panY: 32,
            zoom: 1
          }
        };
      }
    }

    return {
      format: IDE_STATE_FORMAT_ID,
      schemaVersion: IDE_STATE_SCHEMA_VERSION,
      appVersion: '0.1.0',
      id: uid('idestate_default'),
      name: opts?.name || 'Default IDE State',
      kind: 'state',
      createdAt: now,
      updatedAt: now,
      projectId: this.activeProjectId || this.projects[0]?.id || '',
      slices
    };
  }

  /**
   * Resets IDE layout, dock zones, split panes & ratios, center stage mode, `.lui`/Design/Proofs UI,
   * and panel views back to clean defaults while preserving the current Solution, open tabs,
   * theme, custom templates, and saved snapshots.
   */
  public async resetLayoutToDefault(opts?: { createSafetyCheckpoint?: boolean }): Promise<IdeStateRestoreReport> {
    if (!this.ctx) throw new Error('IDE State Manager is not initialized');
    const layoutResetSlices = LIVE_LAYOUT_SLICE_IDS.filter((id) => id !== 'workspace' && id !== 'preferences');
    const env = this.buildDefaultEnvelope({
      name: 'Default IDE Layout',
      sliceIds: layoutResetSlices
    });
    if (!this.ctx.state.solutionClosed) {
      this.ctx.state.centerStageMode = 'graph';
      this.ctx.state.lastVisualStageMode = 'graph';
    }
    const report = await this.restoreEnvelope(env, {
      onlySliceIds: [...layoutResetSlices],
      createSafetyCheckpoint: opts?.createSafetyCheckpoint ?? false
    });
    this.ctx.applyThemePreferences({ previewViewport: 'desktop' });
    this.flushLiveAutoSaveSync();
    return report;
  }

  /**
   * Resets ALL registered IDE state slices (Solution, Layout, Splits, Docks, Editors, Runtime,
   * Debugger, Previews, Terminals, Proofs & Theme/Density Preferences) back to factory defaults
   * and clears stale live auto-save caches. Preserves saved snapshots and custom user templates.
   */
  public async resetToDefaultState(opts?: { createSafetyCheckpoint?: boolean }): Promise<IdeStateRestoreReport> {
    if (!this.ctx) throw new Error('IDE State Manager is not initialized');
    const shouldCheckpoint =
      opts?.createSafetyCheckpoint !== undefined ? opts.createSafetyCheckpoint : this.safetyCheckpointOnRestore;

    if (shouldCheckpoint) {
      try {
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        await this.captureAndSave({
          name: `Pre-Reset Checkpoint (${hhmm})`,
          description: 'Automatic safety snapshot taken before resetting IDE to factory default state',
          kind: 'checkpoint',
          tags: ['auto-checkpoint', 'pre-reset']
        });
      } catch {
        // non-fatal
      }
    }

    // Preserve user-authored custom templates & MCP settings across factory workspace reset
    let savedCustomTemplates: TemplateDefinition[] = [];
    let savedOverrides: Record<string, TemplateDefinition> = {};
    let savedMcpPrefs: Record<string, unknown> | null = null;
    try {
      const rawCustom = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
      if (rawCustom) savedCustomTemplates = JSON.parse(rawCustom);
      const rawOverrides = localStorage.getItem(BUILTIN_TEMPLATE_OVERRIDES_KEY);
      if (rawOverrides) savedOverrides = JSON.parse(rawOverrides);
      const rawMcp = localStorage.getItem(MCP_PREFS_KEY);
      if (rawMcp) savedMcpPrefs = JSON.parse(rawMcp);
    } catch {
      // ignore
    }

    await this.storage.clearLiveEnvelope();
    try {
      localStorage.removeItem('leanui_dock_layout_v1');
      localStorage.removeItem('leanui_doc_split_prefs_v1');
      localStorage.removeItem('color-scheme');
      localStorage.removeItem('leanui-contrast');
      localStorage.removeItem('leanui-density');
    } catch {
      // ignore
    }

    const defaultEnv = this.buildDefaultEnvelope({ name: 'Factory Default IDE State' });
    if (defaultEnv.slices.preferences && typeof defaultEnv.slices.preferences.data === 'object' && defaultEnv.slices.preferences.data) {
      defaultEnv.slices.preferences.data = {
        ...(defaultEnv.slices.preferences.data as Record<string, unknown>),
        mcpPrefs: savedMcpPrefs,
        customTemplates: savedCustomTemplates,
        builtinTemplateOverrides: savedOverrides
      };
    }
    const report = await this.restoreEnvelope(defaultEnv, { createSafetyCheckpoint: false });
    this.flushLiveAutoSaveSync();
    return report;
  }
}

function stripEnvelope(rec: IdeStateRecord): IdeStateRecordMeta {
  const { envelope: _omit, ...meta } = rec;
  return meta;
}

export const ideStateManager = new StudioIdeStateManager();
