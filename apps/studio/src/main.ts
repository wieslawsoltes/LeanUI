import './styles/tokens.css';
import './styles/layout.css';
import './styles/canvas.css';
import './styles/panels.css';
import './styles/preview.css';
import './styles/dialogs.css';
import './styles/ide-dock.css';
import './styles/app-flow.css';
import './styles/scratchpad.css';
import './styles/agent-workbench.css';
import './styles/spatial-views.css';
import './styles/spatial-canvas.css';
import './styles/studio-dnd.css';
import './styles/design-canvas.css';
import './styles/ui-hierarchy.css';
import './styles/scm-agent.css';
import './styles/terminal-preview.css';
import './styles/testing-studio.css';
import './styles/ide-state-manager.css';
import './styles/math-notation.css';
import './styles/lui-editor.css';
import './styles/vector-studio.css';
import './styles/raster-studio.css';
import './styles/cad-studio.css';
import './styles/pdf-studio.css';
import './styles/markdown-studio.css';
import './styles/excel-studio.css';
import './styles/html-studio.css';
import './styles/visio-studio.css';
import './styles/tutorials.css';
import './styles/ide-workbench.css';

import {
  COMPACT_VIEW_CSS,
  defaultCodegenRegistry,
  generateFerroUIProjectZip,
  generateFerroUISolutionProjectZip,
  generatePrototypeHtml,
  generateReactProjectZip,
  generateReactSolutionProjectZip,
  generateSolutionLakefile,
  type FerroUIMvvmArtifact,
  type FerroUISyntax,
  type UnoGeneratorMode,
  type UnoMvvmArtifact
} from '@leanui/codegen';
import {
  CONTAINER_VIEW_KINDS,
  CONTROL_TEMPLATE_ROOT_CONTAINERS,
  PRESET_LIST,
  PRESETS,
  SINGLE_INPUT_PORTS,
  alignNodes,
  globalProfilerCollector,
  applyAutoSizeToNodes,
  applyLayoutMode,
  autoFitGroupFrames,
  buildPresetPhaseGraph,
  cloneGraph,
  cloneComplexBlockOnTheFly,
  clonePreset,
  classifyNodeForDesignCanvas,
  controlTemplateToSpecGraph,
  copySelection as copySelectionOp,
  createBlankSolution,
  createDefaultNode,
  isNodeKindValidForDesignCanvas,
  designArtboardViewToSubGraph,
  designComponentToSubGraph,
  designFrameToSubGraph,
  designInstanceToSubGraph,
  designPageToSubGraph,
  designSystemBoardToSubGraph,
  designTextToSubGraph,
  createGroupForSelection,
  createModuleFromGraph,
  testSuiteToSpecGraph,
  createTemplateFromSelection,
  customDataSourceToSubGraph,
  dataMigrationToSubGraph,
  dataSchemaToSubGraph,
  dbMappingToSubGraph,
  dbWorkbenchToSubGraph,
  dcsControlLoopToSubGraph,
  dcsHistorianToSubGraph,
  dcsMimicScreenToSubGraph,
  dcsPidToSubGraph,
  dcsPlantToSubGraph,
  diContainerToSubGraph,
  distributeNodes,
  domainEntityToSubGraph,
  drawingCommandsToSubGraph,
  docCalloutToSubGraph,
  docParagraphToSubGraph,
  docSectionToSubGraph,
  docTableToSubGraph,
  formBuilderToSubGraph,
  formSectionToSubGraph,
  getSubPaletteForKind,
  hmiDcsConsoleToSubGraph,
  hmiTrendHistorianToSubGraph,
  shaderComputeStudioToSubGraph,
  shaderComputeToSubGraph,
  shaderFragmentToSubGraph,
  shaderPipelineToSubGraph,
  shaderVertexToSubGraph,
  uiShaderEffectToSubGraph,
  uiShaderSurfaceToSubGraph,
  matrixScriptToSubGraph,
  numericWorkspaceToSubGraph,
  dynsysSubsystemToSubGraph,
  odeSolverToSubGraph,
  dynsysModelToSubGraph,
  matrixWorkbenchViewToSubGraph,
  dynsysScopeViewToSubGraph,
  isComplexNodeKind,
  resolveEffectiveAtomicGraph,
  material3DToSubGraph,
  mockServiceToSubGraph,
  model3DToSubGraph,
  officeDocumentToSubGraph,
  officeSectionToSubGraph,
  officeSheetToSubGraph,
  officeSlideToSubGraph,
  physicsBodyToSubGraph,
  physicsForceToSubGraph,
  physicsWorldToSubGraph,
  reportBandToSubGraph,
  reportDocumentToSubGraph,
  ribbonContainerToSubGraph,
  richDocumentToSubGraph,
  serviceClassToSubGraph,
  serviceContractToSubGraph,
  audioDspToSubGraph,
  videoDspToSubGraph,
  duplicateSelection as duplicateSelectionOp,
  escapeHtml,
  extractSelectionToSubProgram,
  findModuleInSolution,
  findSpatialCanvasInSolution,
  findWireInsertPlan,
  getAllModules,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getNodePorts,
  getProjectFolders,
  healBypassNode as healBypassNodeOp,
  isPortCompatible,
  matchNodeSizes,
  parseAndNormalizeSolution,
  pasteClipboard as pasteClipboardOp,
  resetNodeSizes as resetNodeSizesOp,
  sanitizeIdent,
  spliceNodeOnEdge,
  spliceRerouteOnEdge,
  splitEdgeWithPortals as splitEdgeWithPortalsOp,
  uid,
  type AlignmentKind,
  type AutoConnectSuggestion,
  type AutoSizeDensity,
  type GraphNode,
  type LayoutMode,
  type LeanUISolution,
  type NodeKind,
  type PresetKey,
  type SpecGraph,
  type TemplateDefinition,
  type WireInsertPlan
} from '@leanui/core';
import { verifyGraph, verifySolution } from '@leanui/verifier';
import {
  applySnapshot,
  captureSnapshot,
  clearHistory,
  createStudioState,
  getActiveContextResourceBundle,
  getActiveControlTemplateFrame,
  getPrimarySelectedNodeId,
  isInControlTemplateScope,
  pushHistory,
  syncActiveModuleToSolution,
  syncActiveSubProgramBack,
  syncRuntimeStateSchema,
  toRuntimeGraph,
  toSpecGraph,
  type StudioCallbacks,
  type StudioState
} from './state.js';
import {
  applyCanvasTransform,
  cancelWiring,
  fitGraphToView,
  initCanvasEvents,
  renderEdges,
  renderNodes
} from './ui/canvas.js';
import {
  ALL_CODE_TARGETS,
  CODE_TARGET_META,
  getCodeTargetFileName,
  getCodeTargetOptions,
  getGeneratedCodeForTarget,
  highlightAndScrollCodeLine,
  loadCodegenConfig,
  renderCodeDocumentStage,
  renderCodePanels,
  buildCategorizedCodeTargetMenuEntries,
  buildCodeTargetFilterTabs,
  syncCodeDockTargetUI,
  syncCodeHighlights
} from './ui/code-panels.js';
import {
  downloadAnyCodeTargetZip,
  downloadExportAllZip,
  openExportWizardModal
} from './ui/export-wizard.js';
import { renderVerificationUI } from './ui/console.js';
import { notifyIdeStateDirty } from './ui/ide-state-events.js';
import {
  focusLuiNodeInEditor,
  renderLuiEditorStage,
  syncLuiEditorFromGraph
} from './ui/lui-editor-stage.js';
import {
  handleVectorStageKeydown,
  renderVectorStudioStage
} from './ui/vector-studio-stage.js';
import {
  handleRasterStageKeydown,
  renderRasterStudioStage
} from './ui/raster-studio-stage.js';
import {
  handleCadStageKeydown,
  renderCadStudioStage
} from './ui/cad-studio-stage.js';
import {
  handlePdfStageKeydown,
  renderPdfStudioStage
} from './ui/pdf-studio-stage.js';
import {
  handleMarkdownStageKeydown,
  renderMarkdownStudioStage
} from './ui/markdown-studio-stage.js';
import {
  handleExcelStageKeydown,
  renderExcelStudioStage
} from './ui/excel-studio-stage.js';
import {
  handleHtmlStageKeydown,
  renderHtmlStudioStage
} from './ui/html-studio-stage.js';
import {
  handleVisioStageKeydown,
  renderVisioStudioStage
} from './ui/visio-studio-stage.js';
import { initDebuggerPanel, renderDebuggerPanel } from './ui/debugger.js';
import { openDiagramExportDialog } from './ui/diagram-export.js';
import {
  downloadQuickDesignExport,
  openDesignInteropDialog,
  type OpenDesignInteropOptions
} from './ui/design-interop-dialog.js';
import { DockManager, type DockPanelId, type DockPresetKey } from './ui/dock-manager.js';
import { DocumentTabsController } from './ui/doc-tabs.js';
import {
  closeDocSplit,
  dropDocumentOnPane,
  initDocSplitResizer,
  loadDocSplitPrefs,
  openAllGeneratedOutputsSplit,
  openDocSplitMenu,
  openDocumentInSplit,
  renderDocSplitPane,
  splitDocumentTab
} from './ui/doc-split.js';
import { bindCopyCommands, downloadFile, getRequiredEl, showToast } from './ui/dom.js';
import {
  connectAndWriteLocalFolder,
  openSolutionFromLocalFolder,
  pullModulesFromLocalFolder
} from './ui/folder-sync.js';
import { applyCanvasDiffHighlights, openGraphDiffDialog, syncLiveCanvasDiffOverlay } from './ui/graph-diff.js';
import { renderScmPanel, resetScmForLoadedGraph } from './ui/scm-panel.js';
import {
  applyAgentProposalById,
  openInlineAgentBar,
  rejectAgentProposalById,
  syncAgenticIdeSignals
} from './ui/agent-bridge.js';
import { openSampleSelectorDialog } from './ui/sample-selector-dialog.js';
import { openNewItemDialog, openNewProjectDialog, openSolutionHubDialog } from './ui/solution-dialogs.js';
import {
  clearActiveSolutionFileHandle,
  listSavedSolutions,
  loadLastActiveSolutionFromBrowser,
  loadSavedSolutionFromBrowser,
  openSolutionFromDisk,
  saveSolutionToBrowser,
  saveSolutionToDisk,
  scheduleSolutionAutoSave
} from './ui/solution-store.js';
import { ideStateManager } from './ui/ide-state-manager.js';
import { openIdeStateManagerDialog } from './ui/ide-state-manager-dialog.js';
import { tutorialController } from './ui/tutorial-engine.js';
import { ideWorkbenchController } from './ui/ide-workbench-panels.js';
import {
  openAstRefactoringModal,
  openUndoRedoPreviewPopover,
  registerRefactoringWorkbenchCallbacks
} from './ui/refactoring-workbench-ui.js';
import { renderInspector } from './ui/inspector.js';
import {
  ensureCrossOriginIsolation,
  probeLeanBackends,
  verifyWithLeanKernel,
  type LeanBackendMode
} from './ui/lean-bridge.js';
import { LogicEditorController } from './ui/logic-editor.js';
import { initMcpPanel } from './ui/mcp-panel.js';
import { renderAppFlowStage } from './ui/app-flow-stage.js';
import {
  dropPaletteNodeOntoDesignStage,
  renderDesignCanvasStage,
  syncDesignCanvasIfVisible,
  type DesignStageCallbacks
} from './ui/design-canvas-stage.js';
import { isStudioContextMenuOpen, positionFloatingMenu, showStudioContextMenu, type StudioContextMenuEntry } from './ui/context-menu.js';
import { initKeyboardShortcutsHelp, openKeyboardShortcutsModal } from './ui/keybindings.js';
import { openAnchoredToolbarMenu } from './ui/studio-toolbar.js';
import { getPaletteGroupIconName, hydrateStaticStudioIcons, renderIcon, renderNodeKindIcon } from './ui/icons.js';
import { renderExplodeStage, setExplodeScope } from './ui/explode-stage.js';
import { renderMultiViewStage } from './ui/multi-view-stage.js';
import { measureAllLiveContentHints } from './ui/node-resizer.js';
import { renderOrbit3dStage } from './ui/orbit-3d-stage.js';
import {
  applyPreviewNodeHighlight,
  initPreviewUiInspector,
  renderPreviewStructure,
  updatePreviewBindings
} from './ui/preview.js';
import { renderProofsPanel } from './ui/proofs-panel.js';
import { renderPrototypeStage } from './ui/prototype-stage.js';
import { addModuleToScratchpad, renderScratchpadStage } from './ui/scratchpad-stage.js';
import { invalidateSpatialCanvasCaches, renderSpatialCanvasStage } from './ui/spatial-canvas-stage.js';
import { openSpatialCanvasWizardModal } from './ui/spatial-canvas-wizard.js';
import { initRuntimeMonitor, renderRuntimeMonitor } from './ui/runtime-monitor.js';
import { initMultiPreviewBar, syncMultiPreviewHost } from './ui/preview-renderers.js';
import { initTerminalPanel, syncTerminalVfs, writeFilesToTerminalVfs } from './ui/terminal-panel.js';
import { configureTestingStudioBridge, renderTestingStudioStage } from './ui/testing-studio-stage.js';
import { SolutionExplorerController } from './ui/solution-explorer.js';
import { getLeanLineForTheorem, getPrimaryLineForNode, type CodeTarget } from './ui/source-map.js';
import {
  getOriginalBuiltinTemplate,
  resetBuiltinTemplateOverride,
  saveBuiltinTemplateOverride,
  upsertCustomTemplate
} from './ui/template-store.js';
import { initSearchDialog, initTemplatesDialog } from './ui/templates-dialog.js';
import { renderWorkflowView } from './ui/workflow-view.js';

const state = createStudioState();
let logicEditor: LogicEditorController;
let dockManager: DockManager;
let solutionExplorer: SolutionExplorerController;
let docTabsController: DocumentTabsController | null = null;
type StudioInteractionZone = 'graph' | 'design' | 'preview' | 'explorer' | 'palette' | 'timeline' | 'console' | 'other';
let lastInteractionZone: StudioInteractionZone = 'graph';

function getDesignStageCallbacks(): DesignStageCallbacks {
  return {
    refreshAll,
    setStageMode: (m) => setCenterStageMode(m),
    openSubProgram: (id) => enterSubProgram(id),
    showToast,
    copySelection,
    cutSelection,
    pasteClipboard,
    duplicateSelection,
    focusInspector: () => dockManager?.focusPanel('inspector'),
    isDesignInteractionFocused: () =>
      state.centerStageMode === 'design' ||
      (state.centerStageMode === 'design_split' && lastInteractionZone !== 'graph')
  };
}

const callbacks: StudioCallbacks = {
  refreshAll,
  selectNode,
  setSelection,
  deleteNode,
  deleteSelection,
  deleteEdge,
  duplicateSelection,
  copySelection,
  cutSelection,
  pasteClipboard,
  groupSelection,
  extractSubProgram,
  alignSelection,
  distributeSelection,
  autoSizeAllNodes,
  autoSizeSelection,
  resetNodeSizes: resetNodeSizesAction,
  matchSelectionSizes,
  autoFitGroups: autoFitGroupsAction,
  toggleAutoSizeOnLayout,
  openDiagramExport: () => openDiagramExportDialog(state),
  openLogicEditor: (nodeId) => logicEditor.open(state, callbacks, nodeId),
  openTemplateEditor: (nodeId) => enterControlTemplate(nodeId),
  enterTemplateEditMode,
  enterSubProgram,
  navigateBreadcrumb,
  openContextMenu,
  openEdgeContextMenu,
  openQuickWirePicker,
  spliceReroute,
  splitEdgeWithPortals,
  healBypassNode,
  connectPorts,
  dropNodeFromPalette,
  announceCanvasStatus,
  jumpToPortalPeer,
  addNodeAt,
  openModuleTab,
  openSpatialCanvasTab,
  openSpatialCanvasWizard: (opts) => openSpatialCanvasWizardModal(state, callbacks, opts),
  refreshSolutionExplorer: () => solutionExplorer?.render(),
  renderDocumentTabs: () => renderDocumentTabs(),
  renderRuntimeMonitor: () => renderRuntimeMonitor(state, callbacks),
  openCodeDocumentTab,
  splitDocumentTab: (tabId, orientation) => splitDocumentTab(state, callbacks, tabId, orientation),
  openDocumentInSplit: (tab, orientation) => openDocumentInSplit(state, callbacks, tab, orientation),
  closeDocSplit: (mergeToPrimary = true) => closeDocSplit(state, callbacks, mergeToPrimary),
  selectCodeTarget,
  downloadCodeTargetFile,
  downloadCodeTargetZip,
  openExportWizard: (initialTarget) => openExportWizardModal(state, callbacks, initialTarget),
  closeTab,
  closeAllTabs,
  closeSolution,
  createBlankSolutionNow,
  openSampleSelector,
  switchTab,
  openWorkflowTab,
  setCenterStageMode,
  pinModuleToMultiView,
  unpinModuleFromMultiView,
  navigatePrototypeTo,
  loadSolution,
  verifyEntireSolution,
  runLeanProof: () => {
    void runRealLeanVerification();
  },
  recordHistory: () => {
    pushHistory(state);
    updateHistoryButtons();
  },
  syncRuntimeStateSchema: (resetAll = false) => syncRuntimeStateSchema(state, resetAll),
  renderInspector: () => renderInspector(state, callbacks),
  renderNodes: () => renderNodes(state, callbacks),
  renderEdges: () => renderEdges(state, callbacks),
  focusNodeEverywhere,
  jumpToCode,
  jumpToProof,
  toggleBreakpoint,
  setDebugPathStep,
  toggleUiInspectMode,
  highlightPreviewNode: (nodeId) => applyPreviewNodeHighlight(state, nodeId),
  renderDebugger: () => renderDebuggerPanel(state, callbacks),
  renderSpatialStages: () => {
    if (state.centerStageMode === 'spatial_canvas') {
      invalidateSpatialCanvasCaches(state.activeModuleId);
      renderSpatialCanvasStage(state, callbacks);
    } else if (state.centerStageMode === 'explode') renderExplodeStage(state, callbacks);
    else if (state.centerStageMode === 'orbit3d') renderOrbit3dStage(state, callbacks);
    else if (state.centerStageMode === 'design' || state.centerStageMode === 'design_split') {
      renderDesignCanvasStage(state, getDesignStageCallbacks());
    } else if (state.centerStageMode === 'lui_split' || state.centerStageMode === 'lui_code') {
      syncLuiEditorFromGraph(state);
      renderLuiEditorStage(state, callbacks, {
        isSplit: state.centerStageMode === 'lui_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'lui_split' ? 'lui_code' : 'lui_split')
      });
    } else if (state.centerStageMode === 'vector' || state.centerStageMode === 'vector_split') {
      renderVectorStudioStage(state, callbacks, {
        isSplit: state.centerStageMode === 'vector_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'vector_split' ? 'vector' : 'vector_split')
      });
    } else if (state.centerStageMode === 'raster' || state.centerStageMode === 'raster_split') {
      renderRasterStudioStage(state, callbacks, {
        isSplit: state.centerStageMode === 'raster_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'raster_split' ? 'raster' : 'raster_split')
      });
    } else if (state.centerStageMode === 'cad' || state.centerStageMode === 'cad_split') {
      renderCadStudioStage(state, callbacks, {
        isSplit: state.centerStageMode === 'cad_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'cad_split' ? 'cad' : 'cad_split')
      });
    } else if (state.centerStageMode === 'pdf' || state.centerStageMode === 'pdf_split') {
      renderPdfStudioStage(state, callbacks, {
        isSplit: state.centerStageMode === 'pdf_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'pdf_split' ? 'pdf' : 'pdf_split')
      });
    } else if (state.centerStageMode === 'markdown' || state.centerStageMode === 'markdown_split') {
      renderMarkdownStudioStage(state, callbacks, {
        isSplit: state.centerStageMode === 'markdown_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'markdown_split' ? 'markdown' : 'markdown_split')
      });
    } else if (state.centerStageMode === 'excel' || state.centerStageMode === 'excel_split') {
      renderExcelStudioStage(state, callbacks, {
        isSplit: state.centerStageMode === 'excel_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'excel_split' ? 'excel' : 'excel_split')
      });
    } else if (state.centerStageMode === 'html' || state.centerStageMode === 'html_split') {
      renderHtmlStudioStage(state, callbacks, {
        isSplit: state.centerStageMode === 'html_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'html_split' ? 'html' : 'html_split')
      });
    } else if (state.centerStageMode === 'visio' || state.centerStageMode === 'visio_split') {
      renderVisioStudioStage(state, callbacks, {
        isSplit: state.centerStageMode === 'visio_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'visio_split' ? 'visio' : 'visio_split')
      });
    }
  },
  renderScm: () => renderScmPanel(state, callbacks),
  openVisualDiff: (opts) => openGraphDiffDialog(state, callbacks, opts),
  openInlineAgent: (opts) => openInlineAgentBar(state, callbacks, opts),
  applyProposalChangeSet: (changeSetId, opts) => {
    applyAgentProposalById(state, callbacks, changeSetId, opts);
  },
  rejectProposalChangeSet: (changeSetId, hunkId) => {
    rejectAgentProposalById(state, callbacks, changeSetId, hunkId);
  }
};

function focusNodeEverywhere(
  nodeId: string,
  opts: { pan?: boolean; openCode?: CodeTarget; focusInspector?: boolean; flashPreview?: boolean } = {}
): void {
  const node = getNodeById(state.nodes, nodeId);
  if (!node) return;
  state.debug.highlightedNodeId = nodeId;
  selectNode(nodeId);
  if (opts.pan !== false) {
    const vpEl = document.getElementById('canvasViewport');
    if (vpEl && !vpEl.hidden) {
      const vp = vpEl.getBoundingClientRect();
      if (vp.width > 0 && vp.height > 0) {
        state.panX = Math.round(vp.width / 2 - (node.x + 98) * state.zoom);
        state.panY = Math.round(vp.height / 2 - (node.y + 48) * state.zoom);
        applyCanvasTransform(state, callbacks);
      }
    }
  }
  if (opts.flashPreview !== false) {
    applyPreviewNodeHighlight(state, nodeId);
  }
  if (opts.focusInspector) {
    dockManager?.focusPanel('inspector');
  }
  if (opts.openCode) {
    jumpToCode(opts.openCode, nodeId);
  }
  syncCodeHighlights(state);
  renderDebuggerPanel(state, callbacks);
}

function selectCodeTarget(target: CodeTarget): void {
  state.activeCodeTarget = target;
  const activeTab = state.openTabs.find((t) => t.id === state.activeTabId);
  if (activeTab?.kind === 'code') {
    const existing = state.openTabs.find((t) => t.kind === 'code' && t.codeTarget === target);
    if (existing) state.activeTabId = existing.id;
  }
  syncCodeDockTargetUI(state, callbacks);
  if (state.centerStageMode === 'code') {
    renderCodeDocumentStage(state, callbacks);
  }
  syncAgenticIdeSignals(state);
  renderDocumentTabs();
}

function openCodeDocumentTab(target: CodeTarget, opts?: { focusOnly?: boolean }): void {
  state.activeCodeTarget = target;
  const tabId = `code:${target}`;
  const title = getCodeTargetFileName(target, state);
  const existing = state.openTabs.find((t) => t.id === tabId);
  if (existing) {
    existing.title = title;
  } else {
    state.openTabs.push({
      id: tabId,
      kind: 'code',
      codeTarget: target,
      title
    });
  }
  if (state.centerStageMode !== 'code' && state.centerStageMode !== 'stages') {
    state.lastVisualStageMode = state.centerStageMode;
  }
  state.activeTabId = tabId;
  state.centerStageMode = 'code';
  syncCodeDockTargetUI(state, callbacks);
  renderDocumentTabs();
  renderBreadcrumbs();
  syncAgenticIdeSignals(state);
  if (!opts?.focusOnly) {
    showToast(`Opened ${title} in full-space Code Document View`);
  }
}

function downloadCodeTargetFile(target: CodeTarget): void {
  const fileName = getCodeTargetFileName(target, state);
  const content = getGeneratedCodeForTarget(target, state);
  downloadFile(fileName, content, 'text/plain;charset=utf-8');
}

function downloadCodeTargetZip(target: CodeTarget): void {
  if (target === 'tsx') {
    document.getElementById('panelDownloadReactZipBtn')?.click();
  } else if (target === 'uno') {
    document.getElementById('panelDownloadUnoZipBtn')?.click();
  } else if (target === 'ferro') {
    document.getElementById('panelDownloadFerroZipBtn')?.click();
  } else {
    downloadAnyCodeTargetZip(state, target, 'module');
  }
}

function jumpToCode(target: CodeTarget, nodeIdOrTheorem: string, opts?: { line?: number }): void {
  const srcMap = state.debug.sourceMap;
  let line = opts?.line ?? getPrimaryLineForNode(srcMap, target, nodeIdOrTheorem);
  if (!line && target === 'lean') {
    line = getLeanLineForTheorem(srcMap, nodeIdOrTheorem);
  }
  state.activeCodeTarget = target;
  syncCodeDockTargetUI(state, callbacks);
  const hasOpenCodeDoc =
    state.centerStageMode === 'code' || state.openTabs.some((t) => t.kind === 'code' && t.codeTarget === target);
  if (hasOpenCodeDoc) {
    if (state.centerStageMode !== 'code') {
      openCodeDocumentTab(target, { focusOnly: true });
    } else {
      renderCodeDocumentStage(state, callbacks);
    }
  } else {
    dockManager?.focusPanel('code');
  }
  if (line) {
    requestAnimationFrame(() => highlightAndScrollCodeLine(state, target, line!));
  } else {
    showToast(`Opened ${CODE_TARGET_META[target].label} code view`);
  }
}

function jumpToProof(nodeIdOrTheorem: string): void {
  dockManager?.focusPanel('proofs');
  requestAnimationFrame(() => {
    const el =
      document.querySelector<HTMLElement>(`[data-proof-select="${nodeIdOrTheorem}"]`) ??
      document.querySelector<HTMLElement>(`[data-proof-thm="${nodeIdOrTheorem}"]`);
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el.classList.add('proof-flash');
      window.setTimeout(() => el.classList.remove('proof-flash'), 1200);
    }
  });
}

function toggleBreakpoint(nodeId: string): void {
  const node = getNodeById(state.nodes, nodeId);
  if (state.debug.breakpoints.has(nodeId)) {
    state.debug.breakpoints.delete(nodeId);
    showToast(`Removed breakpoint on '${node?.name || nodeId}'`);
  } else {
    state.debug.breakpoints.add(nodeId);
    showToast(`● Breakpoint set on '${node?.name || nodeId}'`);
  }
  syncCodeHighlights(state);
  renderNodes(state, callbacks);
  renderInspector(state, callbacks);
  renderProofsPanel(state, callbacks);
  renderDebuggerPanel(state, callbacks);
}

function setDebugPathStep(stepIndex: number, opts?: { pause?: boolean }): void {
  const entry = state.runtimeTrace[state.runtimeTraceIndex];
  if (!entry || !entry.executionSteps.length) return;
  const clamped = Math.max(0, Math.min(entry.executionSteps.length - 1, stepIndex));
  state.debug.activePathStep = clamped;
  if (opts?.pause) state.debug.paused = true;
  const step = entry.executionSteps[clamped];
  if (step) {
    focusNodeEverywhere(step.nodeId, { pan: true, flashPreview: true });
  }
  renderNodes(state, callbacks);
  renderEdges(state, callbacks);
  renderDebuggerPanel(state, callbacks);
}

function toggleUiInspectMode(force?: boolean): void {
  const next = typeof force === 'boolean' ? force : !state.debug.uiInspectMode;
  state.debug.uiInspectMode = next;
  if (next) {
    dockManager?.focusPanel('preview');
    showToast('⌖ UI Inspect active — click any Preview element to trace its Canvas node, State & Code');
  }
  renderDebuggerPanel(state, callbacks);
}

function updateHistoryButtons(): void {
  getRequiredEl<HTMLButtonElement>('undoBtn').disabled = state.history.past.length === 0;
  getRequiredEl<HTMLButtonElement>('redoBtn').disabled = state.history.future.length === 0;
}

function syncAppTitleInput(): void {
  const input = getRequiredEl<HTMLInputElement>('appTitleInput');
  if (document.activeElement !== input) {
    input.value = state.appTitle;
  }
}

function getDocTabsController(): DocumentTabsController {
  if (!docTabsController) {
    docTabsController = new DocumentTabsController(
      {
        listEl: getRequiredEl('docTabsList'),
        prevBtn: document.getElementById('docTabsPrevBtn') as HTMLButtonElement | null,
        nextBtn: document.getElementById('docTabsNextBtn') as HTMLButtonElement | null,
        overflowBtn: document.getElementById('docTabsOverflowBtn') as HTMLButtonElement | null
      },
      {
        getTabs: () => state.openTabs,
        getActiveTabId: () => state.activeTabId,
        onSwitchTab: (tabId) => switchTab(tabId),
        onCloseTab: (tabId) => closeTab(tabId),
        onReorderTab: (fromIdx, toIdx) => {
          if (fromIdx < 0 || fromIdx >= state.openTabs.length) return;
          const [moved] = state.openTabs.splice(fromIdx, 1);
          const clamped = Math.max(0, Math.min(state.openTabs.length, toIdx));
          state.openTabs.splice(clamped, 0, moved);
        },
        onCloseOtherTabs: (keepTabId) => {
          const keep = state.openTabs.find((t) => t.id === keepTabId);
          if (!keep) return;
          state.openTabs = [keep];
          if (state.activeTabId !== keepTabId) {
            switchTab(keepTabId);
          } else {
            renderDocumentTabs();
          }
        },
        onCloseAllTabs: () => {
          closeAllTabs();
        },
        onSplitTab: (tabId, orientation) => {
          splitDocumentTab(state, callbacks, tabId, orientation);
        },
        onDropTabOnPane: (tabId, paneId, zone) => {
          const tab = state.openTabs.find((t) => t.id === tabId);
          if (tab) dropDocumentOnPane(state, callbacks, tab, paneId, zone, 'primary');
        }
      }
    );
  }
  return docTabsController;
}

function syncSamplePickerLabel(overrideLabel?: string): void {
  const lblEl = document.getElementById('samplePickerLabel');
  if (!lblEl) return;
  if (overrideLabel) {
    lblEl.textContent = overrideLabel;
    return;
  }
  const preset = PRESETS[state.presetKey];
  lblEl.textContent = preset?.label || state.appTitle || 'Browse Samples';
}

function renderWorkspaceEmptyStage(): void {
  const host = document.getElementById('workspaceEmptyStage');
  if (!host) return;

  if (state.solutionClosed) {
    const saved = listSavedSolutions().slice(0, 6);
    host.innerHTML = `
      <div class="workspace-empty-card">
        <div class="workspace-empty-head">
          <div class="workspace-empty-icon">◻</div>
          <div>
            <h2 class="workspace-empty-title">No Solution Open</h2>
            <p class="workspace-empty-sub">Create a Blank Solution from scratch, launch the granular New Solution Wizard, open a saved workspace, or explore all ${PRESET_LIST.length} verified samples.</p>
          </div>
        </div>
        <div class="workspace-empty-actions">
          <button type="button" class="btn btn-hero" data-empty-act="new-sln">+ New Solution Wizard…</button>
          <button type="button" class="btn" data-empty-act="blank-sln">◻ Blank Solution</button>
          <button type="button" class="btn" data-empty-act="open-sln">📂 Open / Saved Solutions…</button>
          <button type="button" class="btn" data-empty-act="samples">📚 Browse ${PRESET_LIST.length} Samples…</button>
        </div>
        ${
          saved.length > 0
            ? `
          <div class="workspace-empty-recent">
            <span class="sln-section-label">Recent Browser Solutions</span>
            <div class="workspace-empty-chips">
              ${saved
                .map(
                  (s) =>
                    `<button type="button" class="btn btn-sm" data-empty-open-saved="${escapeHtml(s.id)}">◈ ${escapeHtml(s.name)} <span style="opacity:0.65">(${s.projectCount}p/${s.moduleCount}m)</span></button>`
                )
                .join('')}
            </div>
          </div>
        `
            : ''
        }
      </div>
    `;
  } else if (state.solution.projects.length === 0) {
    host.innerHTML = `
      <div class="workspace-empty-card">
        <div class="workspace-empty-head">
          <div class="workspace-empty-icon">◻</div>
          <div>
            <h2 class="workspace-empty-title">${escapeHtml(state.solution.name)} — Blank Solution</h2>
            <p class="workspace-empty-sub">This empty solution has 0 projects. Use the New Project Wizard to scaffold your first formally verified project, or open a sample.</p>
          </div>
        </div>
        <div class="workspace-empty-actions">
          <button type="button" class="btn btn-hero" data-empty-act="new-proj">+ Add First Project…</button>
          <button type="button" class="btn" data-empty-act="samples">📚 Browse 50 Samples…</button>
          <button type="button" class="btn" data-empty-act="new-sln">+ New Solution…</button>
          <button type="button" class="btn" data-empty-act="close-sln">⊘ Close Solution</button>
        </div>
      </div>
    `;
  } else {
    const mods = getAllModules(state.solution).slice(0, 10);
    host.innerHTML = `
      <div class="workspace-empty-card">
        <div class="workspace-empty-head">
          <div class="workspace-empty-icon">◈</div>
          <div>
            <h2 class="workspace-empty-title">All Documents Closed — ${escapeHtml(state.solution.name)}</h2>
            <p class="workspace-empty-sub">${state.solution.projects.length} project(s) • ${getAllModules(state.solution).length} module(s) ready in Solution Explorer. Pick a document below, create a new Item, or close the solution.</p>
          </div>
        </div>
        <div class="workspace-empty-actions">
          <button type="button" class="btn btn-hero" data-empty-act="new-item">+ New Item Wizard…</button>
          <button type="button" class="btn" data-empty-act="new-proj">+ New Project…</button>
          <button type="button" class="btn" data-empty-act="samples">📚 Browse 50 Samples…</button>
          <button type="button" class="btn" data-empty-act="stages">⇄ Solution Stages</button>
          <button type="button" class="btn" data-empty-act="close-sln">⊘ Close Solution</button>
        </div>
        ${
          mods.length > 0
            ? `
          <div class="workspace-empty-recent">
            <span class="sln-section-label">Quick-Open Module from Solution</span>
            <div class="workspace-empty-chips">
              ${mods
                .map(
                  (entry) =>
                    `<button type="button" class="btn btn-sm" data-empty-open-mod="${escapeHtml(entry.module.id)}"><span class="dot" style="background:${escapeHtml(entry.project.color)}"></span>${escapeHtml(entry.module.name)}</button>`
                )
                .join('')}
            </div>
          </div>
        `
            : ''
        }
      </div>
    `;
  }

  host.querySelectorAll<HTMLButtonElement>('[data-empty-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.emptyAct;
      if (act === 'new-sln') openSolutionHubDialog(state, callbacks, 'create');
      else if (act === 'blank-sln') createBlankSolutionNow();
      else if (act === 'open-sln') openSolutionHubDialog(state, callbacks, 'open');
      else if (act === 'samples') openSampleSelector();
      else if (act === 'new-proj') openNewProjectDialog(state, callbacks);
      else if (act === 'new-item') openNewItemDialog(state, callbacks);
      else if (act === 'stages') setCenterStageMode('stages');
      else if (act === 'close-sln') closeSolution();
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-empty-open-mod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modId = btn.dataset.emptyOpenMod;
      if (modId) openModuleTab(modId);
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-empty-open-saved]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.emptyOpenSaved;
      if (!id) return;
      const sln = loadSavedSolutionFromBrowser(id);
      if (sln) {
        clearActiveSolutionFileHandle();
        loadSolution(sln);
        showToast(`✓ Opened '${sln.name}'`);
      }
    });
  });
}

function renderDocumentTabs(): void {
  getDocTabsController().render();

  const closeAllBtn = document.getElementById('closeAllTabsBtn') as HTMLButtonElement | null;
  if (closeAllBtn) {
    closeAllBtn.disabled = state.openTabs.length === 0;
  }

  const activeTab = state.openTabs.find((t) => t.id === state.activeTabId);
  const mode =
    activeTab?.kind === 'workflow'
      ? 'stages'
      : activeTab?.kind === 'code'
        ? 'code'
        : activeTab?.kind === 'canvas'
          ? 'spatial_canvas'
          : state.centerStageMode;
  const isDesignSplit = mode === 'design_split';
  const isLuiSplit = mode === 'lui_split';
  const isLuiMode = isLuiSplit || mode === 'lui_code';
  const isVectorSplit = mode === 'vector_split';
  const isVectorMode = mode === 'vector' || isVectorSplit;
  const isRasterSplit = mode === 'raster_split';
  const isRasterMode = mode === 'raster' || isRasterSplit;
  const isCadSplit = mode === 'cad_split';
  const isCadMode = mode === 'cad' || isCadSplit;
  const isPdfSplit = mode === 'pdf_split';
  const isPdfMode = mode === 'pdf' || isPdfSplit;
  const isMarkdownSplit = mode === 'markdown_split';
  const isMarkdownMode = mode === 'markdown' || isMarkdownSplit;
  const isExcelSplit = mode === 'excel_split';
  const isExcelMode = mode === 'excel' || isExcelSplit;
  const isHtmlSplit = mode === 'html_split';
  const isHtmlMode = mode === 'html' || isHtmlSplit;
  const isVisioSplit = mode === 'visio_split';
  const isVisioMode = mode === 'visio' || isVisioSplit;
  const showEmptyStage = state.solutionClosed || (state.openTabs.length === 0 && (mode === 'graph' || mode === 'design' || isDesignSplit || isLuiMode || isVectorMode || isRasterMode || isCadMode || isPdfMode || isMarkdownMode || isExcelMode || isHtmlMode || isVisioMode || mode === 'code'));

  const emptyEl = document.getElementById('workspaceEmptyStage');
  if (emptyEl) emptyEl.hidden = !showEmptyStage;

  const stageHostEl = document.querySelector<HTMLElement>('.center-stage-host');
  if (stageHostEl) {
    stageHostEl.classList.toggle('is-design-split', !showEmptyStage && isDesignSplit);
    stageHostEl.classList.toggle('is-lui-split', !showEmptyStage && isLuiSplit);
    stageHostEl.classList.toggle('is-vector-split', !showEmptyStage && isVectorSplit);
    stageHostEl.classList.toggle('is-raster-split', !showEmptyStage && isRasterSplit);
    stageHostEl.classList.toggle('is-cad-split', !showEmptyStage && isCadSplit);
    stageHostEl.classList.toggle('is-pdf-split', !showEmptyStage && isPdfSplit);
    stageHostEl.classList.toggle('is-markdown-split', !showEmptyStage && isMarkdownSplit);
    stageHostEl.classList.toggle('is-excel-split', !showEmptyStage && isExcelSplit);
    stageHostEl.classList.toggle('is-html-split', !showEmptyStage && isHtmlSplit);
    stageHostEl.classList.toggle('is-visio-split', !showEmptyStage && isVisioSplit);
  }

  getRequiredEl('canvasViewport').hidden = showEmptyStage || (mode !== 'graph' && !isDesignSplit && !isLuiSplit && !isVectorSplit && !isRasterSplit && !isCadSplit && !isPdfSplit && !isMarkdownSplit && !isExcelSplit && !isHtmlSplit && !isVisioSplit);
  const splitResizerEl = document.getElementById('designSplitResizer');
  if (splitResizerEl) {
    splitResizerEl.hidden = showEmptyStage || (!isDesignSplit && !isLuiSplit && !isVectorSplit && !isRasterSplit && !isCadSplit && !isPdfSplit && !isMarkdownSplit && !isExcelSplit && !isHtmlSplit && !isVisioSplit);
    splitResizerEl.title = isLuiSplit
      ? 'Drag to resize Graph / .lui Editor split (double-click to reset)'
      : isVectorSplit
        ? 'Drag to resize Graph / Vector Studio split (double-click to reset)'
        : isRasterSplit
          ? 'Drag to resize Graph / Raster Studio split (double-click to reset)'
          : isCadSplit
            ? 'Drag to resize Graph / 2D-3D CAD Studio split (double-click to reset)'
            : isPdfSplit
              ? 'Drag to resize Graph / PDF Studio split (double-click to reset)'
              : isMarkdownSplit
                ? 'Drag to resize Graph / Markdown Studio split (double-click to reset)'
                : isExcelSplit
                  ? 'Drag to resize Graph / Excel Studio split (double-click to reset)'
                  : isHtmlSplit
                    ? 'Drag to resize Graph / HTML5 Studio split (double-click to reset)'
                    : isVisioSplit
                      ? 'Drag to resize Graph / Visio Studio split (double-click to reset)'
                      : 'Drag to resize Graph / Design split (double-click for 50/50)';
  }
  const designStageEl = document.getElementById('designStage');
  if (designStageEl) designStageEl.hidden = showEmptyStage || (mode !== 'design' && !isDesignSplit);
  const luiStageEl = document.getElementById('luiEditorStage');
  if (luiStageEl) luiStageEl.hidden = showEmptyStage || !isLuiMode;
  const vectorStageEl = document.getElementById('vectorStage');
  if (vectorStageEl) vectorStageEl.hidden = showEmptyStage || !isVectorMode;
  const rasterStageEl = document.getElementById('rasterStage');
  if (rasterStageEl) rasterStageEl.hidden = showEmptyStage || !isRasterMode;
  const cadStageEl = document.getElementById('cadStage');
  if (cadStageEl) cadStageEl.hidden = showEmptyStage || !isCadMode;
  const pdfStageEl = document.getElementById('pdfStage');
  if (pdfStageEl) pdfStageEl.hidden = showEmptyStage || !isPdfMode;
  const markdownStageEl = document.getElementById('markdownStage');
  if (markdownStageEl) markdownStageEl.hidden = showEmptyStage || !isMarkdownMode;
  const excelStageEl = document.getElementById('excelStage');
  if (excelStageEl) excelStageEl.hidden = showEmptyStage || !isExcelMode;
  const htmlStageEl = document.getElementById('htmlStage');
  if (htmlStageEl) htmlStageEl.hidden = showEmptyStage || !isHtmlMode;
  const visioStageEl = document.getElementById('visioStage');
  if (visioStageEl) visioStageEl.hidden = showEmptyStage || !isVisioMode;
  const codeDocStageEl = document.getElementById('codeDocumentStage');
  if (codeDocStageEl) codeDocStageEl.hidden = showEmptyStage || mode !== 'code';

  const palForDesign = document.getElementById('panel-palette');
  if (palForDesign) {
    const inDesign = !showEmptyStage && (mode === 'design' || isDesignSplit);
    palForDesign.dataset.designMode = inDesign ? 'true' : 'false';
    if (inDesign) {
      const tplScope = isInControlTemplateScope(state);
      palForDesign.querySelectorAll<HTMLElement>('.palette-btn[data-add-kind]').forEach((btn) => {
        const k = btn.dataset.addKind as NodeKind | undefined;
        if (k) btn.dataset.designValid = isNodeKindValidForDesignCanvas(k, tplScope) ? 'true' : 'false';
      });
    }
  }
  const spatialCanvasStageEl = document.getElementById('spatialCanvasStage');
  if (spatialCanvasStageEl) spatialCanvasStageEl.hidden = state.solutionClosed || mode !== 'spatial_canvas';
  getRequiredEl('appFlowStage').hidden = state.solutionClosed || mode !== 'appflow';
  getRequiredEl('explodeStage').hidden = state.solutionClosed || mode !== 'explode';
  getRequiredEl('orbit3dStage').hidden = state.solutionClosed || mode !== 'orbit3d';
  getRequiredEl('multiViewStage').hidden = state.solutionClosed || mode !== 'multi';
  getRequiredEl('scratchpadStage').hidden = state.solutionClosed || mode !== 'scratchpad';
  const testingStageEl = document.getElementById('testingStudioStage');
  if (testingStageEl) testingStageEl.hidden = state.solutionClosed || mode !== 'testing';
  getRequiredEl('prototypeStage').hidden = state.solutionClosed || mode !== 'prototype';
  getRequiredEl('workflowStage').hidden = state.solutionClosed || mode !== 'stages';

  document.querySelectorAll<HTMLButtonElement>('[data-stage-mode]').forEach((btn) => {
    const isMatch =
      btn.dataset.stageMode === mode ||
      (btn.dataset.stageMode === 'lui_split' && mode === 'lui_code') ||
      (btn.dataset.stageMode === 'vector' && mode === 'vector_split') ||
      (btn.dataset.stageMode === 'raster' && mode === 'raster_split') ||
      (btn.dataset.stageMode === 'cad' && mode === 'cad_split') ||
      (btn.dataset.stageMode === 'pdf' && mode === 'pdf_split') ||
      (btn.dataset.stageMode === 'markdown' && mode === 'markdown_split') ||
      (btn.dataset.stageMode === 'excel' && mode === 'excel_split') ||
      (btn.dataset.stageMode === 'html' && mode === 'html_split') ||
      (btn.dataset.stageMode === 'visio' && mode === 'visio_split');
    btn.classList.toggle('active', !showEmptyStage && isMatch);
  });

  const moreBtn = document.getElementById('moreStagesMenuBtn');
  if (moreBtn) {
    const secondaryLabels: Record<string, string> = {
      spatial_canvas: '∞ Canvas ▾',
      appflow: '⬡ Flow ▾',
      explode: '❖ Explode ▾',
      orbit3d: '🧊 3D Orbit ▾',
      multi: '⊞ Multi ▾',
      scratchpad: '✎ Scratchpad ▾',
      testing: '🧪 Testing Studio ▾',
      prototype: '▶ Proto ▾',
      stages: '⇄ Stages ▾'
    };
    const lbl = !showEmptyStage ? secondaryLabels[mode] : undefined;
    moreBtn.textContent = lbl || 'Views ▾';
    moreBtn.classList.toggle('active', Boolean(lbl));
  }
  const mobStageLbl = document.getElementById('mobileStageTabLbl');
  if (mobStageLbl) {
    const mobileStageNames: Record<string, string> = {
      graph: 'Graph',
      design: 'Design',
      design_split: 'Split',
      lui_split: 'λ .lui',
      lui_code: 'λ .lui',
      vector: '✒ Vector',
      vector_split: '✒ Vector',
      raster: '🎨 Raster',
      raster_split: '🎨 Raster',
      cad: '📐 CAD',
      cad_split: '📐 CAD',
      pdf: '📄 PDF',
      pdf_split: '📄 PDF',
      markdown: '📝 MD',
      markdown_split: '📝 MD',
      excel: '📊 Excel',
      excel_split: '📊 Excel',
      html: '🌐 HTML',
      html_split: '🌐 HTML',
      visio: '❖ Visio',
      visio_split: '❖ Visio',
      code: 'Code',
      spatial_canvas: 'Canvas',
      appflow: 'Flow',
      explode: 'Explode',
      orbit3d: '3D',
      multi: 'Multi',
      scratchpad: 'Scratch',
      testing: 'Tests',
      prototype: 'Proto',
      stages: 'Stages'
    };
    mobStageLbl.textContent = mobileStageNames[mode] || 'Stage';
  }

  if (showEmptyStage) {
    renderWorkspaceEmptyStage();
    return;
  }

  if (mode === 'code') {
    renderCodeDocumentStage(state, callbacks);
  } else if (mode === 'lui_split' || mode === 'lui_code') {
    syncLuiEditorFromGraph(state, false);
    renderLuiEditorStage(state, callbacks, {
      isSplit: mode === 'lui_split',
      onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'lui_split' ? 'lui_code' : 'lui_split')
    });
    if (mode === 'lui_split') {
      requestAnimationFrame(() => callbacks.renderEdges());
    }
  } else if (mode === 'vector' || mode === 'vector_split') {
    renderVectorStudioStage(state, callbacks, {
      isSplit: mode === 'vector_split',
      onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'vector_split' ? 'vector' : 'vector_split')
    });
    if (mode === 'vector_split') {
      requestAnimationFrame(() => callbacks.renderEdges());
    }
  } else if (mode === 'raster' || mode === 'raster_split') {
    renderRasterStudioStage(state, callbacks, {
      isSplit: mode === 'raster_split',
      onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'raster_split' ? 'raster' : 'raster_split')
    });
    if (mode === 'raster_split') {
      requestAnimationFrame(() => callbacks.renderEdges());
    }
  } else if (mode === 'cad' || mode === 'cad_split') {
    renderCadStudioStage(state, callbacks, {
      isSplit: mode === 'cad_split',
      onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'cad_split' ? 'cad' : 'cad_split')
    });
    if (mode === 'cad_split') {
      requestAnimationFrame(() => callbacks.renderEdges());
    }
  } else if (mode === 'pdf' || mode === 'pdf_split') {
    renderPdfStudioStage(state, callbacks, {
      isSplit: mode === 'pdf_split',
      onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'pdf_split' ? 'pdf' : 'pdf_split')
    });
    if (mode === 'pdf_split') {
      requestAnimationFrame(() => callbacks.renderEdges());
    }
  } else if (mode === 'markdown' || mode === 'markdown_split') {
    renderMarkdownStudioStage(state, callbacks, {
      isSplit: mode === 'markdown_split',
      onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'markdown_split' ? 'markdown' : 'markdown_split')
    });
    if (mode === 'markdown_split') {
      requestAnimationFrame(() => callbacks.renderEdges());
    }
  } else if (mode === 'excel' || mode === 'excel_split') {
    renderExcelStudioStage(state, callbacks, {
      isSplit: mode === 'excel_split',
      onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'excel_split' ? 'excel' : 'excel_split')
    });
    if (mode === 'excel_split') {
      requestAnimationFrame(() => callbacks.renderEdges());
    }
  } else if (mode === 'html' || mode === 'html_split') {
    renderHtmlStudioStage(state, callbacks, {
      isSplit: mode === 'html_split',
      onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'html_split' ? 'html' : 'html_split')
    });
    if (mode === 'html_split') {
      requestAnimationFrame(() => callbacks.renderEdges());
    }
  } else if (mode === 'visio' || mode === 'visio_split') {
    renderVisioStudioStage(state, callbacks, {
      isSplit: mode === 'visio_split',
      onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'visio_split' ? 'visio' : 'visio_split')
    });
    if (mode === 'visio_split') {
      requestAnimationFrame(() => callbacks.renderEdges());
    }
  } else if (mode === 'spatial_canvas') {
    renderSpatialCanvasStage(state, callbacks);
  } else if (mode === 'design' || isDesignSplit) {
    renderDesignCanvasStage(state, getDesignStageCallbacks());
    if (isDesignSplit) {
      requestAnimationFrame(() => callbacks.renderEdges());
    }
  } else if (mode === 'stages') {
    renderWorkflowView(state, callbacks);
  } else if (mode === 'appflow') {
    renderAppFlowStage(state, callbacks);
  } else if (mode === 'explode') {
    renderExplodeStage(state, callbacks);
  } else if (mode === 'orbit3d') {
    renderOrbit3dStage(state, callbacks);
  } else if (mode === 'multi') {
    renderMultiViewStage(state, callbacks);
  } else if (mode === 'scratchpad') {
    renderScratchpadStage(state, callbacks);
  } else if (mode === 'testing') {
    renderTestingStudioStage(state, callbacks);
  } else if (mode === 'prototype') {
    renderPrototypeStage(state, callbacks);
  } else {
    requestAnimationFrame(() => callbacks.renderEdges());
  }
}

function setCenterStageMode(
  mode: 'graph' | 'design_split' | 'design' | 'lui_split' | 'lui_code' | 'vector' | 'vector_split' | 'raster' | 'raster_split' | 'cad' | 'cad_split' | 'pdf' | 'pdf_split' | 'markdown' | 'markdown_split' | 'excel' | 'excel_split' | 'html' | 'html_split' | 'visio' | 'visio_split' | 'code' | 'spatial_canvas' | 'appflow' | 'explode' | 'orbit3d' | 'multi' | 'scratchpad' | 'testing' | 'prototype' | 'stages',
  opts?: { moduleId?: string; pinModules?: string[]; codeTarget?: CodeTarget }
): void {
  const prevMode = state.centerStageMode;
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  if (prevMode !== 'code' && prevMode !== 'stages') {
    state.lastVisualStageMode = prevMode;
  }
  if (opts?.codeTarget) {
    state.activeCodeTarget = opts.codeTarget;
    syncCodeDockTargetUI(state, callbacks);
  }
  if (mode === 'explode' && prevMode === 'appflow') {
    setExplodeScope('solution');
  } else if (mode === 'explode' && prevMode === 'graph') {
    setExplodeScope('module');
  }
  state.centerStageMode = mode;

  // If leaving workflow or code pseudo-tab back to a visual stage, switch back to active module tab
  const activeTab = state.openTabs.find((t) => t.id === state.activeTabId);
  if (mode !== 'stages' && activeTab?.kind === 'workflow') {
    const modTab = state.openTabs.find((t) => t.kind === 'module');
    if (modTab) state.activeTabId = modTab.id;
  } else if (mode !== 'code' && activeTab?.kind === 'code') {
    const modTab = state.openTabs.find((t) => t.kind === 'module' && t.moduleId === state.activeModuleId) ?? state.openTabs.find((t) => t.kind === 'module');
    if (modTab) state.activeTabId = modTab.id;
  } else if (mode !== 'spatial_canvas' && activeTab?.kind === 'canvas') {
    const modTab = state.openTabs.find((t) => t.kind === 'module' && t.moduleId === state.activeModuleId) ?? state.openTabs.find((t) => t.kind === 'module');
    if (modTab) state.activeTabId = modTab.id;
  }

  if (opts?.pinModules?.length) {
    state.multiViewModuleIds = [...new Set(opts.pinModules)];
  }
  if (mode === 'scratchpad' && opts?.moduleId) {
    renderDocumentTabs();
    renderBreadcrumbs();
    addModuleToScratchpad(state, callbacks, opts.moduleId);
    notifyIdeStateDirty('stage_mode');
    return;
  }
  if (mode === 'prototype') {
    const targetMod = opts?.moduleId || state.prototypeModuleId || state.activeModuleId;
    if (targetMod) {
      if (state.prototypeModuleId !== targetMod) {
        navigatePrototypeTo(targetMod, { pushHistory: true });
        notifyIdeStateDirty('stage_mode');
        return;
      }
      state.prototypeModuleId = targetMod;
    }
  }
  renderDocumentTabs();
  renderBreadcrumbs();
  notifyIdeStateDirty('stage_mode');
}

function pinModuleToMultiView(moduleId: string, switchToMulti = false): void {
  if (!state.multiViewModuleIds.includes(moduleId)) {
    state.multiViewModuleIds.push(moduleId);
  }
  if (switchToMulti) {
    setCenterStageMode('multi');
  } else if (state.centerStageMode === 'multi') {
    renderMultiViewStage(state, callbacks);
  }
}

function unpinModuleFromMultiView(moduleId: string): void {
  state.multiViewModuleIds = state.multiViewModuleIds.filter((id) => id !== moduleId);
  if (state.centerStageMode === 'multi') {
    renderMultiViewStage(state, callbacks);
  }
}

function navigatePrototypeTo(moduleId: string, opts?: { pushHistory?: boolean }): void {
  const found = findModuleInSolution(state.solution, moduleId);
  if (!found) return;
  if (opts?.pushHistory !== false) {
    if (state.prototypeHistory[state.prototypeHistoryIndex] !== moduleId) {
      state.prototypeHistory = state.prototypeHistory.slice(0, state.prototypeHistoryIndex + 1);
      state.prototypeHistory.push(moduleId);
      state.prototypeHistoryIndex = state.prototypeHistory.length - 1;
    }
  }
  state.prototypeModuleId = moduleId;
  state.centerStageMode = 'prototype';
  renderDocumentTabs();
  renderBreadcrumbs();
}

function renderBreadcrumbs(): void {
  const bar = getRequiredEl('breadcrumbBar');
  const activeTab = state.openTabs.find((t) => t.id === state.activeTabId);
  if (activeTab?.kind === 'workflow') {
    bar.hidden = true;
    bar.innerHTML = '';
    return;
  }

  // Visual Node-Based Template Editing Mode Banner (for Built-In Verified & Custom Templates)
  if (state.editingTemplate && state.navStack.length === 0) {
    const sess = state.editingTemplate;
    bar.hidden = false;
    const cats: TemplateDefinition['category'][] = [
      'ViewModel',
      'Data & Lists',
      'Forms & Controls',
      'Architecture',
      'Lean 4 Proofs',
      'Design & Templates'
    ];
    bar.innerHTML = `
      <div class="tpl-edit-banner-inputs">
        <span class="tpl-edit-banner-tag">❖ ${sess.isBuiltIn ? 'Built-In Verified Template' : 'Custom Template'}</span>
        <input class="input-ctrl tpl-edit-banner-name" id="tplBannerNameInp" value="${escapeHtml(sess.name)}" aria-label="Template Name" title="Template Name" placeholder="Template Name" />
        <select class="select-ctrl tpl-edit-banner-name" id="tplBannerCatSel" style="width:136px" aria-label="Template Category">
          ${cats.map((c) => `<option value="${escapeHtml(c)}"${sess.category === c ? ' selected' : ''}>${escapeHtml(c)}</option>`).join('')}
        </select>
        <input class="input-ctrl tpl-edit-banner-name" id="tplBannerDescInp" style="width:210px" value="${escapeHtml(sess.description || '')}" aria-label="Template Description" title="Template Description" placeholder="Description…" />
      </div>
      <div class="tpl-edit-banner-actions">
        <button type="button" class="btn btn-sm" id="tplBannerProveBtn" title="Run real Lean 4 theorem prover on this template">λ Prove</button>
        <button type="button" class="btn btn-sm btn-emerald" id="tplBannerSaveBtn">✓ Save Template</button>
        <button type="button" class="btn btn-sm" id="tplBannerSaveCopyBtn" title="Save edited graph as a new custom template copy">⧉ Save Copy</button>
        ${sess.isBuiltIn ? `<button type="button" class="btn btn-sm" id="tplBannerResetBtn" title="Restore original built-in verified template">↺ Reset Default</button>` : ''}
        <button type="button" class="btn btn-sm" id="tplBannerExitBtn">✕ Exit</button>
      </div>
    `;
    getRequiredEl<HTMLInputElement>('tplBannerNameInp').addEventListener('input', (e) => {
      if (state.editingTemplate) state.editingTemplate.name = (e.currentTarget as HTMLInputElement).value;
    });
    getRequiredEl<HTMLSelectElement>('tplBannerCatSel').addEventListener('change', (e) => {
      if (state.editingTemplate) {
        state.editingTemplate.category = (e.currentTarget as HTMLSelectElement).value as TemplateDefinition['category'];
      }
    });
    getRequiredEl<HTMLInputElement>('tplBannerDescInp').addEventListener('input', (e) => {
      if (state.editingTemplate) state.editingTemplate.description = (e.currentTarget as HTMLInputElement).value;
    });
    getRequiredEl('tplBannerProveBtn').addEventListener('click', () => callbacks.runLeanProof());
    getRequiredEl('tplBannerSaveBtn').addEventListener('click', () => saveEditingTemplate());
    getRequiredEl('tplBannerSaveCopyBtn').addEventListener('click', () => saveEditingTemplateAsCopy());
    document.getElementById('tplBannerResetBtn')?.addEventListener('click', () => resetEditingTemplateToDefault());
    getRequiredEl('tplBannerExitBtn').addEventListener('click', () => exitTemplateEditMode(false));
    return;
  }

  if (state.navStack.length === 0) {
    bar.hidden = true;
    bar.innerHTML = '';
    return;
  }

  bar.hidden = false;
  const activeTplFrame = getActiveControlTemplateFrame(state);
  const rootLabel = state.editingTemplate
    ? `❖ Template: ${state.editingTemplate.name}`
    : `⌂ ${state.navStack[0].parentGraph.title || 'Root'}`;
  const crumbs: string[] = [
    `<button type="button" class="crumb-btn" data-crumb-idx="0">${escapeHtml(rootLabel)}</button>`
  ];
  state.navStack.forEach((frame, idx) => {
    const isLast = idx === state.navStack.length - 1;
    const prefix = frame.scopeKind === 'control_template' ? '❖ ControlTemplate' : 'Sub-Program';
    crumbs.push(`<span class="crumb-sep">›</span>`);
    if (isLast) {
      crumbs.push(`<span class="crumb-current">${prefix}: ${escapeHtml(state.appTitle || frame.title)}</span>`);
    } else {
      crumbs.push(
        `<button type="button" class="crumb-btn" data-crumb-idx="${idx + 1}">${prefix}: ${escapeHtml(frame.title)}</button>`
      );
    }
  });

  if (activeTplFrame) {
    const rootNode = getNodesByKind(state.nodes, 'tpl_root')[0] || null;
    const resName = activeTplFrame.resourceBundle?.name;
    bar.innerHTML = `
      <div class="crumb-list">
        ${crumbs.join('')}
        ${resName ? `<span class="tpl-edit-banner-tag" style="margin-left:6px">RES: ${escapeHtml(resName)}</span>` : ''}
      </div>
      <div class="tpl-edit-banner-actions">
        ${
          rootNode
            ? `<input class="input-ctrl mono tpl-edit-banner-name" id="ctBannerNameInp" style="width:130px" value="${escapeHtml(rootNode.templateName)}" aria-label="Template Name" title="Template Name" />
               <select class="select-ctrl mono tpl-edit-banner-name" id="ctBannerTargetSel" style="width:86px" aria-label="Target Kind" title="Target Control Role">
                 ${(['card', 'button', 'stat', 'badge', 'banner', 'custom'] as const)
                   .map((k) => `<option value="${k}"${rootNode.targetKind === k ? ' selected' : ''}>${k}</option>`)
                   .join('')}
               </select>
               <select class="select-ctrl mono tpl-edit-banner-name" id="ctBannerRootSel" style="width:118px" aria-label="Root Container" title="Root Container Element & Layout">
                 ${CONTROL_TEMPLATE_ROOT_CONTAINERS.map(
                   (rc) =>
                     `<option value="${rc.id}"${(rootNode.rootContainer || 'border') === rc.id ? ' selected' : ''}>root: ${rc.shortLabel}</option>`
                 ).join('')}
               </select>`
            : ''
        }
        <button type="button" class="btn btn-sm${state.centerStageMode === 'design_split' ? ' btn-primary' : ''}" id="ctBannerSplitToggleBtn" title="Live Side-by-Side Split: Template Graph ⇄ WYSIWYG Visual Design">◫ Split</button>
        <button type="button" class="btn btn-sm${state.centerStageMode === 'design' ? ' btn-primary' : ''}" id="ctBannerDesignToggleBtn" title="Toggle Bidirectional WYSIWYG Vector Design Canvas for this ControlTemplate">${state.centerStageMode === 'design' ? '◈ Graph' : '🎨 Design'}</button>
        <button type="button" class="btn btn-sm" id="ctBannerProveBtn" title="Verify control_templates_valid in real Lean 4">λ Prove</button>
        <button type="button" class="btn btn-sm btn-emerald" id="crumbBackBtn">✓ Apply &amp; Back</button>
        <button type="button" class="btn btn-sm" id="ctBannerCancelBtn" title="Discard edits and return to parent graph">✕ Cancel</button>
      </div>
    `;
    bar.querySelectorAll<HTMLButtonElement>('[data-crumb-idx]').forEach((btn) => {
      btn.addEventListener('click', () => navigateBreadcrumb(Number(btn.dataset.crumbIdx)));
    });
    document.getElementById('ctBannerSplitToggleBtn')?.addEventListener('click', () => {
      setCenterStageMode(state.centerStageMode === 'design_split' ? 'graph' : 'design_split');
    });
    document.getElementById('ctBannerDesignToggleBtn')?.addEventListener('click', () => {
      setCenterStageMode(state.centerStageMode === 'design' ? 'graph' : 'design');
    });
    document.getElementById('ctBannerNameInp')?.addEventListener('input', (e) => {
      if (!rootNode) return;
      rootNode.templateName = (e.currentTarget as HTMLInputElement).value;
      rootNode.name = rootNode.templateName || 'TemplateRoot';
      state.appTitle = rootNode.templateName || state.appTitle;
      refreshAll({ rebuildPreview: true, skipInspector: true });
    });
    document.getElementById('ctBannerTargetSel')?.addEventListener('change', (e) => {
      if (!rootNode) return;
      rootNode.targetKind = (e.currentTarget as HTMLSelectElement).value as typeof rootNode.targetKind;
      refreshAll({ rebuildPreview: true, skipInspector: true });
    });
    document.getElementById('ctBannerRootSel')?.addEventListener('change', (e) => {
      if (!rootNode) return;
      pushHistory(state);
      rootNode.rootContainer = (e.currentTarget as HTMLSelectElement).value as typeof rootNode.rootContainer;
      refreshAll({ rebuildPreview: true });
      showToast(`Changed template root container to ${rootNode.rootContainer}`);
    });
    document.getElementById('ctBannerProveBtn')?.addEventListener('click', () => callbacks.runLeanProof());
    getRequiredEl('crumbBackBtn').addEventListener('click', () => navigateBreadcrumb(state.navStack.length - 1));
    getRequiredEl('ctBannerCancelBtn').addEventListener('click', () => cancelControlTemplateEdit());
    return;
  }

  bar.innerHTML = `
    <div class="crumb-list">${crumbs.join('')}</div>
    <button type="button" class="btn btn-sm btn-cyan" id="crumbBackBtn">← Back to Parent</button>
  `;

  bar.querySelectorAll<HTMLButtonElement>('[data-crumb-idx]').forEach((btn) => {
    btn.addEventListener('click', () => navigateBreadcrumb(Number(btn.dataset.crumbIdx)));
  });
  getRequiredEl('crumbBackBtn').addEventListener('click', () => navigateBreadcrumb(state.navStack.length - 1));
}

function refreshAll(opts: { rebuildPreview?: boolean; skipInspector?: boolean } = {}): void {
  const { rebuildPreview = true, skipInspector = false } = opts;
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);

  const result = globalProfilerCollector.measure(
    'LeanVerify',
    `verifyGraph(${state.appTitle || 'Module'})`,
    () => verifyGraph(toRuntimeGraph(state), { contextResourceBundle: getActiveContextResourceBundle(state) }),
    { allocBytes: state.nodes.length * 320, cowReusedBytes: state.nodes.length * 192 }
  );
  state.diagnostics = result.diagnostics;
  state.invalidEdgeIds = result.invalidEdgeIds;
  state.invalidNodeIds = result.invalidNodeIds;

  // Adapt Node Palette scope visibility dynamically for ControlTemplate vs Built-In Template vs App mode + Design Mode UI-droppable tags
  const paletteEl = document.getElementById('panel-palette');
  if (paletteEl) {
    const tplScope = isInControlTemplateScope(state);
    paletteEl.dataset.editorScope = tplScope
      ? 'control_template'
      : state.editingTemplate
        ? 'builtin_template'
        : 'app';
    const inDesignStage = state.centerStageMode === 'design' || state.centerStageMode === 'design_split';
    paletteEl.dataset.designMode = inDesignStage ? 'true' : 'false';
    if (inDesignStage) {
      paletteEl.querySelectorAll<HTMLElement>('.palette-btn[data-add-kind]').forEach((btn) => {
        const k = btn.dataset.addKind as NodeKind | undefined;
        if (!k) return;
        const ok = isNodeKindValidForDesignCanvas(k, tplScope);
        btn.dataset.designValid = ok ? 'true' : 'false';
      });
    }
  }
  renderContextualSubPalette();

  // Update incremental cache entry for the active module so Solution Explorer & Console status stay live
  if (state.activeModuleId) {
    const found = findModuleInSolution(state.solution, state.activeModuleId);
    if (found) {
      state.solutionCache.set(found.module.id, { version: found.module.version ?? 1, result });
      if (state.solutionVerification) {
        state.solutionVerification = verifySolution(state.solution, state.solutionCache);
      }
    }
  }

  renderDocumentTabs();
  renderBreadcrumbs();
  globalProfilerCollector.measure('CodeGen', 'renderCodePanels', () => renderCodePanels(state, callbacks), {
    allocBytes: state.nodes.length * 220
  });
  renderDocSplitPane(state, callbacks);
  renderVerificationUI(state, callbacks);
  renderProofsPanel(state, callbacks);
  globalProfilerCollector.measure('CanvasRender', `renderNodes(${state.nodes.length})`, () => renderNodes(state, callbacks), {
    allocBytes: state.edges.length * 280
  });
  syncLiveCanvasDiffOverlay(state, callbacks);
  applyCanvasDiffHighlights();
  if (!skipInspector) renderInspector(state, callbacks);
  globalProfilerCollector.measure(
    'PreviewDOM',
    rebuildPreview ? 'renderPreviewStructure' : 'updatePreviewBindings',
    () => {
      if (rebuildPreview) renderPreviewStructure(state, callbacks);
      else updatePreviewBindings(state, callbacks);
    },
    { allocBytes: state.nodes.length * 512, cowReusedBytes: state.nodes.length * 320 }
  );
  if (state.centerStageMode === 'lui_split' || state.centerStageMode === 'lui_code') {
    syncLuiEditorFromGraph(state);
    renderLuiEditorStage(state, callbacks, {
      isSplit: state.centerStageMode === 'lui_split',
      onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'lui_split' ? 'lui_code' : 'lui_split')
    });
  }
  renderDebuggerPanel(state, callbacks);
  renderScmPanel(state, callbacks);
  ideWorkbenchController.renderAll();
  syncAgenticIdeSignals(state);
  syncTerminalVfs();
  solutionExplorer?.render();
  syncAppTitleInput();
  updateHistoryButtons();
  if (!state.solutionClosed && !ideStateManager.isLearningSandboxActive()) {
    scheduleSolutionAutoSave(state.solution);
    ideStateManager.scheduleLiveAutoSave();
  }
}

function verifyEntireSolution(): void {
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  const res = verifySolution(state.solution, state.solutionCache);
  state.solutionVerification = res;
  renderVerificationUI(state, callbacks);
  solutionExplorer?.render();
  const activeTab = state.openTabs.find((t) => t.id === state.activeTabId);
  if (activeTab?.kind === 'workflow') {
    renderWorkflowView(state, callbacks);
  }
  showToast(
    `Solution verified: ${res.verifiedModuleCount}/${res.totalModuleCount} modules OK (${res.errorCount} err, ${res.durationMs}ms)`
  );
}

function openModuleTab(moduleId: string): void {
  const found = findModuleInSolution(state.solution, moduleId);
  if (!found) return;
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  state.editingTemplate = null;

  const tabId = `mod:${found.module.id}`;
  if (!state.openTabs.some((t) => t.id === tabId)) {
    state.openTabs.push({
      id: tabId,
      kind: 'module',
      moduleId: found.module.id,
      title: found.module.name,
      projectColor: found.project.color
    });
  }
  state.activeTabId = tabId;
  state.activeModuleId = found.module.id;
  state.solution.activeModuleId = found.module.id;
  if (state.centerStageMode === 'stages') {
    state.centerStageMode = 'graph';
  }

  // Sync preset dropdown if this is one of the built-in preset modules
  const presetSel = document.getElementById('presetSelect') as HTMLSelectElement | null;
  const presetMap: Record<string, PresetKey> = {
    mod_counter: 'counter',
    mod_cart: 'cart',
    mod_form: 'form',
    mod_tasks: 'tasks',
    mod_inventory: 'inventory',
    mod_design_portal: 'design_system',
    mod_hacker_news: 'hacker_news',
    mod_access_crm: 'access_crm',
    mod_firebase_board: 'firebase_board',
    mod_lean_workbench: 'lean_workbench',
    mod_templated_kit: 'templated_kit',
    mod_verified_templates: 'verified_templates',
    mod_custom_logic: 'custom_logic'
  };
  if (presetSel && presetMap[moduleId]) {
    presetSel.value = presetMap[moduleId];
    state.presetKey = presetMap[moduleId];
    syncSamplePickerLabel();
  } else {
    syncSamplePickerLabel(found.module.name);
  }

  loadSpecGraph(found.module.graph, true);
}

function openSpatialCanvasTab(canvasId: string): void {
  const cdoc = findSpatialCanvasInSolution(state.solution, canvasId);
  if (!cdoc) return;
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  const tabId = `canvas:${cdoc.id}`;
  const existing = state.openTabs.find((t) => t.id === tabId);
  if (existing) {
    existing.title = `${cdoc.name}.canvas`;
  } else {
    state.openTabs.push({
      id: tabId,
      kind: 'canvas',
      canvasId: cdoc.id,
      title: `${cdoc.name}.canvas`,
      projectColor: '#6366f1'
    });
  }
  state.activeSpatialCanvasId = cdoc.id;
  state.activeTabId = tabId;
  state.centerStageMode = 'spatial_canvas';
  renderDocumentTabs();
  renderBreadcrumbs();
  solutionExplorer?.render();
}

function openWorkflowTab(): void {
  setCenterStageMode('stages');
}

function switchTab(tabId: string): void {
  const tab = state.openTabs.find((t) => t.id === tabId);
  if (!tab) return;
  if (tab.kind === 'workflow') {
    state.activeTabId = tab.id;
    renderDocumentTabs();
    renderBreadcrumbs();
    return;
  }
  if (tab.kind === 'canvas' && tab.canvasId) {
    state.activeSpatialCanvasId = tab.canvasId;
    state.activeTabId = tab.id;
    state.centerStageMode = 'spatial_canvas';
    renderDocumentTabs();
    renderBreadcrumbs();
    solutionExplorer?.render();
    return;
  }
  if (tab.kind === 'code' && tab.codeTarget) {
    if (state.centerStageMode !== 'code' && state.centerStageMode !== 'stages') {
      state.lastVisualStageMode = state.centerStageMode;
    }
    state.activeCodeTarget = tab.codeTarget;
    state.activeTabId = tab.id;
    state.centerStageMode = 'code';
    syncCodeDockTargetUI(state, callbacks);
    renderDocumentTabs();
    renderBreadcrumbs();
    syncAgenticIdeSignals(state);
    return;
  }
  if (tab.moduleId) {
    if (state.centerStageMode === 'code' || state.centerStageMode === 'spatial_canvas') {
      state.centerStageMode = state.lastVisualStageMode === 'spatial_canvas' ? 'graph' : (state.lastVisualStageMode || 'graph');
    }
    if (tab.moduleId === state.activeModuleId) {
      state.activeTabId = tab.id;
      renderDocumentTabs();
      renderBreadcrumbs();
      requestAnimationFrame(() => callbacks.renderEdges());
    } else {
      openModuleTab(tab.moduleId);
    }
  }
}

function resetEmptyEditorCanvas(): void {
  state.navStack = [];
  state.editingTemplate = null;
  state.activeTabId = '';
  state.activeModuleId = '';
  state.nodes = [];
  state.edges = [];
  state.selectedNodeIds.clear();
  state.selectedEdgeId = null;
  state.appTitle = state.solutionClosed ? 'No Solution' : state.solution.name || 'BlankSolution';
  state.centerStageMode = 'graph';
  clearHistory(state);
  syncRuntimeStateSchema(state, true);
  renderDocumentTabs();
  renderBreadcrumbs();
  renderNodes(state, callbacks);
  renderInspector(state, callbacks);
  renderPreviewStructure(state, callbacks);
  renderCodePanels(state, callbacks);
  renderVerificationUI(state, callbacks);
  renderProofsPanel(state, callbacks);
  solutionExplorer?.render();
  syncAppTitleInput();
  updateHistoryButtons();
}

function closeTab(tabId: string): void {
  const idx = state.openTabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return;
  if (state.activeTabId === tabId) {
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
  }
  state.openTabs.splice(idx, 1);
  if (state.openTabs.length === 0) {
    resetEmptyEditorCanvas();
    return;
  }
  if (state.activeTabId === tabId) {
    const next = state.openTabs[Math.max(0, idx - 1)];
    switchTab(next.id);
  } else {
    renderDocumentTabs();
  }
  notifyIdeStateDirty('documents');
}

function closeAllTabs(): void {
  if (state.openTabs.length === 0) return;
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  state.openTabs = [];
  resetEmptyEditorCanvas();
  showToast('Closed all open documents');
}

function closeSolution(): void {
  if (state.solutionClosed) return;
  const prevName = state.solution.name;
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  if (state.solution.projects.length > 0 || getAllModules(state.solution).length > 0) {
    saveSolutionToBrowser(state.solution);
  }
  clearActiveSolutionFileHandle();
  state.solutionClosed = true;
  state.solution = createBlankSolution('No Solution Open');
  state.openTabs = [];
  state.solutionCache.clear();
  state.solutionVerification = null;
  state.moduleRuntimeStates.clear();
  state.multiViewModuleIds = [];
  state.prototypeModuleId = '';
  state.prototypeHistory = [];
  state.prototypeHistoryIndex = 0;
  state.explorerExpandedIds = new Set();
  syncSamplePickerLabel('Browse Samples');
  resetEmptyEditorCanvas();
  showToast(`Closed solution '${prevName}'`);
}

function createBlankSolutionNow(): void {
  const blank = createBlankSolution('BlankSolution');
  clearActiveSolutionFileHandle();
  saveSolutionToBrowser(blank);
  loadSolution(blank);
  showToast(`✓ Created Blank Solution '${blank.name}' (0 projects)`);
}

function openSampleSelector(): void {
  openSampleSelectorDialog(state, callbacks, (key) => {
    loadPreset(key);
    showToast(`Opened sample: ${PRESETS[key].label}`);
  });
}

function loadSolution(sln: LeanUISolution): void {
  state.solutionClosed = false;
  state.solution = sln;
  state.activeModuleId = '';
  state.activeTabId = '';
  state.navStack = [];
  state.solutionCache.clear();
  state.openTabs = [];
  state.moduleRuntimeStates.clear();
  const slnMods = getAllModules(sln);
  state.multiViewModuleIds = slnMods.slice(0, Math.min(4, slnMods.length)).map((x) => x.module.id);
  const protoStart = sln.activeModuleId || slnMods[0]?.module.id || '';
  state.prototypeModuleId = protoStart;
  state.prototypeHistory = protoStart ? [protoStart] : [];
  state.prototypeHistoryIndex = 0;
  state.workflowFilterProjectId = 'all';
  state.explorerExpandedIds = new Set<string>();
  if (sln.projects.length <= 5) {
    sln.projects.forEach((p) => {
      state.explorerExpandedIds.add(p.id);
      for (const f of getProjectFolders(p)) {
        state.explorerExpandedIds.add(`${p.id}::folder::${f}`);
      }
    });
  } else if (sln.projects[0]) {
    state.explorerExpandedIds.add(sln.projects[0].id);
    const firstFolder = getProjectFolders(sln.projects[0])[0];
    if (firstFolder) state.explorerExpandedIds.add(`${sln.projects[0].id}::folder::${firstFolder}`);
  }

  saveSolutionToBrowser(sln);
  state.solutionVerification = verifySolution(sln, state.solutionCache);
  const startModId = sln.activeModuleId || getAllModules(sln)[0]?.module.id;
  if (startModId) {
    openModuleTab(startModId);
  } else {
    syncSamplePickerLabel(sln.name);
    resetEmptyEditorCanvas();
  }
  solutionExplorer?.render();
}

function undo(): void {
  const prev = state.history.past.pop();
  if (!prev) return;
  const label = prev.meta?.label || 'Previous State';
  state.history.future.push(captureSnapshot(state, { label: `Redo: ${label}`, category: prev.meta?.category || 'edit', domain: prev.meta?.domain || 'graph' }));
  applySnapshot(state, prev);
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`↶ Undo: ${label}`);
}

function redo(): void {
  const next = state.history.future.pop();
  if (!next) return;
  const label = next.meta?.label || 'Next State';
  state.history.past.push(captureSnapshot(state, { label: label.replace(/^Redo:\s*/, ''), category: next.meta?.category || 'edit', domain: next.meta?.domain || 'graph' }));
  applySnapshot(state, next);
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`↷ ${label}`);
}

function jumpHistory(direction: 'undo' | 'redo', steps: number): void {
  const count = Math.max(1, Math.round(steps));
  let lastLabel = '';
  for (let i = 0; i < count; i++) {
    if (direction === 'undo') {
      const prev = state.history.past.pop();
      if (!prev) break;
      lastLabel = prev.meta?.label || `Step -${i + 1}`;
      state.history.future.push(
        captureSnapshot(state, {
          label: `Redo: ${lastLabel}`,
          category: prev.meta?.category || 'edit',
          domain: prev.meta?.domain || 'graph'
        })
      );
      applySnapshot(state, prev);
    } else {
      const next = state.history.future.pop();
      if (!next) break;
      lastLabel = next.meta?.label || `Step +${i + 1}`;
      state.history.past.push(
        captureSnapshot(state, {
          label: lastLabel.replace(/^Redo:\s*/, ''),
          category: next.meta?.category || 'edit',
          domain: next.meta?.domain || 'graph'
        })
      );
      applySnapshot(state, next);
    }
  }
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`${direction === 'undo' ? '↶ Undid' : '↷ Redid'} ${count} step(s): ${lastLabel}`);
}

async function runRealLeanVerification(): Promise<void> {
  if (state.leanProof.status === 'running') return;
  state.leanProof.status = 'running';
  state.leanProof.progress =
    state.leanProof.backend === 'wasm' ? 'Booting Lean 4 WASM kernel…' : 'Running lake env lean…';
  state.leanProof.diagnostics = [];
  dockManager.focusPanel('console');
  renderVerificationUI(state, callbacks);

  const res = await verifyWithLeanKernel({
    backend: state.leanProof.backend,
    lakeCode: state.generatedLean,
    standaloneCode: state.generatedLeanStandalone,
    onProgress: (msg) => {
      state.leanProof.progress = msg;
      renderVerificationUI(state, callbacks);
    }
  });

  state.leanProof.progress = null;
  state.leanProof.available = res.available;
  state.leanProof.leanVersion = res.leanVersion;
  state.leanProof.durationMs = res.durationMs;
  state.leanProof.diagnostics = res.diagnostics;

  const label = res.backend === 'wasm' ? 'Lean 4 WASM' : 'Lean 4 Native';
  if (!res.available) {
    state.leanProof.status = 'idle';
    showToast(res.errorMessage || `${label} unavailable`);
  } else if (res.ok) {
    state.leanProof.status = 'proved';
    state.leanProof.lastProvedCode = state.generatedLean;
    showToast(`${label} formal proof verified (${res.durationMs}ms)`);
  } else {
    state.leanProof.status = 'failed';
    state.leanProof.lastProvedCode = state.generatedLean;
    showToast(`${label} verification failed — inspect console diagnostics`);
  }
  renderVerificationUI(state, callbacks);
  renderProofsPanel(state, callbacks);
}

function selectNode(nodeId: string, opts: { additive?: boolean; toggle?: boolean } = {}): void {
  if (opts.toggle) {
    if (state.selectedNodeIds.has(nodeId)) state.selectedNodeIds.delete(nodeId);
    else state.selectedNodeIds.add(nodeId);
  } else if (opts.additive) {
    state.selectedNodeIds.add(nodeId);
  } else {
    state.selectedNodeIds = new Set([nodeId]);
  }
  state.selectedEdgeId = null;
  state.debug.highlightedNodeId = getPrimarySelectedNodeId(state);
  renderInspector(state, callbacks);
  renderNodes(state, callbacks);
  syncCodeHighlights(state);
  applyPreviewNodeHighlight(state, state.debug.highlightedNodeId);
  renderDebuggerPanel(state, callbacks);
  if (state.centerStageMode === 'design_split') callbacks.renderSpatialStages?.();
  if (state.centerStageMode === 'lui_split' && state.debug.highlightedNodeId) {
    focusLuiNodeInEditor(state.debug.highlightedNodeId);
    callbacks.renderSpatialStages?.();
  }
}

function setSelection(nodeIds: Iterable<string>): void {
  state.selectedNodeIds = new Set(nodeIds);
  state.selectedEdgeId = null;
  state.debug.highlightedNodeId = getPrimarySelectedNodeId(state);
  renderInspector(state, callbacks);
  renderNodes(state, callbacks);
  syncCodeHighlights(state);
  applyPreviewNodeHighlight(state, state.debug.highlightedNodeId);
  renderDebuggerPanel(state, callbacks);
  if (state.centerStageMode === 'design_split') callbacks.renderSpatialStages?.();
  if (state.centerStageMode === 'lui_split' && state.debug.highlightedNodeId) {
    focusLuiNodeInEditor(state.debug.highlightedNodeId);
    callbacks.renderSpatialStages?.();
  }
}

function deleteNode(nodeId: string): void {
  if (state.wiring && state.wiring.nodeId === nodeId) cancelWiring(state, callbacks);
  const target = getNodeById(state.nodes, nodeId);
  pushHistory(state);
  if (target?.kind === 'reroute') {
    const spec = toSpecGraph(state);
    const { healedCount } = healBypassNodeOp(spec, nodeId);
    state.nodes = spec.nodes;
    state.edges = spec.edges;
    state.selectedNodeIds.delete(nodeId);
    syncRuntimeStateSchema(state, false);
    refreshAll({ rebuildPreview: true });
    showToast(healedCount > 0 ? `Removed waypoint & healed ${healedCount} wire(s)` : 'Reroute waypoint deleted');
    return;
  }
  state.nodes = state.nodes.filter((n) => n.id !== nodeId);
  state.edges = state.edges.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId);
  state.selectedNodeIds.delete(nodeId);
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast('Node deleted');
}

function deleteSelection(): void {
  if (state.selectedNodeIds.size === 0) return;
  const ids = new Set(state.selectedNodeIds);
  if (state.wiring && ids.has(state.wiring.nodeId)) cancelWiring(state, callbacks);
  pushHistory(state);
  if (ids.size === 1) {
    const singleId = [...ids][0];
    const target = getNodeById(state.nodes, singleId);
    if (target?.kind === 'reroute') {
      const spec = toSpecGraph(state);
      const { healedCount } = healBypassNodeOp(spec, singleId);
      state.nodes = spec.nodes;
      state.edges = spec.edges;
      state.selectedNodeIds.clear();
      syncRuntimeStateSchema(state, false);
      refreshAll({ rebuildPreview: true });
      showToast(healedCount > 0 ? `Removed waypoint & healed ${healedCount} wire(s)` : 'Reroute waypoint deleted');
      return;
    }
  }
  state.nodes = state.nodes.filter((n) => !ids.has(n.id));
  state.edges = state.edges.filter((e) => !ids.has(e.fromNode) && !ids.has(e.toNode));
  state.selectedNodeIds.clear();
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`Deleted ${ids.size} node${ids.size === 1 ? '' : 's'}`);
}

function deleteEdge(edgeId: string): void {
  pushHistory(state);
  state.edges = state.edges.filter((e) => e.id !== edgeId);
  if (state.selectedEdgeId === edgeId) state.selectedEdgeId = null;
  refreshAll({ rebuildPreview: true });
}

function spliceReroute(edgeId: string, worldX: number, worldY: number): void {
  pushHistory(state);
  const rer = spliceRerouteOnEdge(toSpecGraph(state), edgeId, worldX, worldY);
  if (rer) {
    state.selectedNodeIds = new Set([rer.id]);
    refreshAll({ rebuildPreview: false });
    showToast('Inserted Reroute waypoint on wire');
    announceCanvasStatus('Inserted Reroute waypoint on wire');
  }
}

function splitEdgeWithPortals(edgeId: string, worldX: number, worldY: number): void {
  pushHistory(state);
  const spec = toSpecGraph(state);
  const res = splitEdgeWithPortalsOp(spec, edgeId, worldX, worldY);
  if (res) {
    state.nodes = spec.nodes;
    state.edges = spec.edges;
    state.selectedNodeIds = new Set([res.sendNode.id, res.recvNode.id]);
    state.selectedEdgeId = null;
    refreshAll({ rebuildPreview: true });
    const msg = `Split wire into wireless Portal pair (#${res.sendNode.channel})`;
    showToast(msg);
    announceCanvasStatus(msg);
  }
}

function healBypassNode(nodeId: string): void {
  const node = getNodeById(state.nodes, nodeId);
  if (!node) return;
  if (state.wiring && state.wiring.nodeId === nodeId) cancelWiring(state, callbacks);
  pushHistory(state);
  const spec = toSpecGraph(state);
  const { healedCount } = healBypassNodeOp(spec, nodeId);
  state.nodes = spec.nodes;
  state.edges = spec.edges;
  state.selectedNodeIds.delete(nodeId);
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  const msg =
    healedCount > 0
      ? `Bypassed '${node.name}' and healed ${healedCount} wire(s)`
      : `Removed '${node.name}' (no compatible pass-through wires to heal)`;
  showToast(msg);
  announceCanvasStatus(msg);
}

function connectPorts(fromNode: string, fromPort: string, toNode: string, toPort: string): boolean {
  if (fromNode === toNode) {
    showToast('Cannot connect a node to itself');
    return false;
  }
  const exists = state.edges.some(
    (e) => e.fromNode === fromNode && e.fromPort === fromPort && e.toNode === toNode && e.toPort === toPort
  );
  if (exists) {
    showToast('Connection already exists');
    return false;
  }
  pushHistory(state);
  if (SINGLE_INPUT_PORTS.has(toPort)) {
    state.edges = state.edges.filter((e) => !(e.toNode === toNode && e.toPort === toPort));
  }
  if (fromPort === 'onClick') {
    state.edges = state.edges.filter((e) => !(e.fromNode === fromNode && e.fromPort === 'onClick'));
  }
  state.edges.push({
    id: uid('edge'),
    fromNode,
    fromPort,
    toNode,
    toPort
  });
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  refreshAll({ rebuildPreview: true });
  announceCanvasStatus(`Connected ${fromPort} to ${toPort}`);
  return true;
}

function announceCanvasStatus(message: string): void {
  const region = document.getElementById('canvasAriaLive');
  if (!region) return;
  region.textContent = '';
  requestAnimationFrame(() => {
    region.textContent = message;
  });
}

function jumpToPortalPeer(nodeId: string): void {
  const node = getNodeById(state.nodes, nodeId);
  if (!node || (node.kind !== 'portal_in' && node.kind !== 'portal_out')) return;
  const peerKind = node.kind === 'portal_in' ? 'portal_out' : 'portal_in';
  const peer = state.nodes.find((n) => n.kind === peerKind && n.channel === node.channel);
  if (!peer) {
    showToast(`No matching ${peerKind} found for channel '${node.channel}'`);
    return;
  }
  const vp = getRequiredEl('canvasViewport').getBoundingClientRect();
  state.panX = Math.round(vp.width / 2 - (peer.x + 98) * state.zoom);
  state.panY = Math.round(vp.height / 2 - (peer.y + 48) * state.zoom);
  applyCanvasTransform(state, callbacks);
  selectNode(peer.id);
  showToast(`Jumped to ${peer.name} (#${node.channel})`);
}

function copySelection(): void {
  if (state.selectedNodeIds.size === 0) return;
  state.clipboard = copySelectionOp(state, state.selectedNodeIds);
  showToast(`Copied ${state.clipboard.nodes.length} node(s)`);
}

function cutSelection(): void {
  if (state.selectedNodeIds.size === 0) return;
  state.clipboard = copySelectionOp(state, state.selectedNodeIds);
  deleteSelection();
  showToast(`Cut ${state.clipboard.nodes.length} node(s)`);
}

function pasteClipboard(atPos?: { x: number; y: number }): void {
  if (!state.clipboard || state.clipboard.nodes.length === 0) {
    showToast('Clipboard is empty');
    return;
  }
  pushHistory(state);
  let dx = 44;
  let dy = 44;
  if (atPos && state.clipboard.nodes.length > 0) {
    const minX = Math.min(...state.clipboard.nodes.map((n) => n.x));
    const minY = Math.min(...state.clipboard.nodes.map((n) => n.y));
    dx = Math.round(atPos.x - minX);
    dy = Math.round(atPos.y - minY);
  }
  const pasted = pasteClipboardOp(state.nodes, state.clipboard, dx, dy);
  state.nodes.push(...pasted.nodes);
  state.edges.push(...pasted.edges);
  state.selectedNodeIds = new Set(pasted.nodes.map((n) => n.id));
  state.selectedEdgeId = null;
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`Pasted ${pasted.nodes.length} node(s)`);
}

function duplicateSelection(): void {
  if (state.selectedNodeIds.size === 0) return;
  pushHistory(state);
  const dup = duplicateSelectionOp(state, state.selectedNodeIds, 44, 44);
  state.nodes.push(...dup.nodes);
  state.edges.push(...dup.edges);
  state.selectedNodeIds = new Set(dup.nodes.map((n) => n.id));
  state.selectedEdgeId = null;
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`Duplicated ${dup.nodes.length} node(s)`);
}

function groupSelection(): void {
  if (state.selectedNodeIds.size === 0) return;
  const grpCount = state.nodes.filter((n) => n.kind === 'group').length + 1;
  const grp = createGroupForSelection(state.nodes, state.selectedNodeIds, `Group ${grpCount}`);
  if (!grp) {
    showToast('Select at least one non-group node to create a Group');
    return;
  }
  pushHistory(state);
  state.nodes.push(grp);
  state.selectedNodeIds = new Set([grp.id]);
  refreshAll({ rebuildPreview: false });
  showToast(`Created group '${grp.name}'`);
}

function extractSubProgram(): void {
  if (state.selectedNodeIds.size === 0) return;
  const subCount = state.nodes.filter((n) => n.kind === 'subprogram').length + 1;
  const res = extractSelectionToSubProgram(toSpecGraph(state), state.selectedNodeIds, `SubModule${subCount}`);
  if (!res) {
    showToast('Select at least one non-group node to extract into a Sub-Program');
    return;
  }
  pushHistory(state);
  state.nodes = [...res.remainingNodes, res.subProgram];
  state.edges = res.remainingEdges;
  state.selectedNodeIds = new Set([res.subProgram.id]);
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`Extracted Sub-Program '${res.subProgram.name}' (double-click to edit)`);
}

function alignSelection(alignment: AlignmentKind): void {
  if (state.selectedNodeIds.size < 2) return;
  pushHistory(state);
  alignNodes(state.nodes, state.selectedNodeIds, alignment);
  refreshAll({ rebuildPreview: false });
}

function distributeSelection(axis: 'horizontal' | 'vertical'): void {
  if (state.selectedNodeIds.size < 3) return;
  pushHistory(state);
  distributeNodes(state.nodes, state.selectedNodeIds, axis);
  refreshAll({ rebuildPreview: false });
}

function autoSizeAllNodes(density: AutoSizeDensity = 'comfortable'): void {
  if (!state.nodes.length) return;
  pushHistory(state);
  const hints = measureAllLiveContentHints(state);
  const updated = applyAutoSizeToNodes(state.nodes, null, {
    density,
    contentHints: hints,
    resolveOverlaps: true,
    respectLock: true
  });
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  renderNodes(state, callbacks);
  renderEdges(state, callbacks);
  renderInspector(state, callbacks);
  updateHistoryButtons();
  const msg = `⊡ Auto-sized ${updated} node(s) (${density})`;
  showToast(msg);
  announceCanvasStatus(msg);
}

function autoSizeSelection(density: AutoSizeDensity = 'comfortable'): void {
  if (state.selectedNodeIds.size === 0) {
    autoSizeAllNodes(density);
    return;
  }
  pushHistory(state);
  const hints = measureAllLiveContentHints(state);
  const updated = applyAutoSizeToNodes(state.nodes, state.selectedNodeIds, {
    density,
    contentHints: hints,
    resolveOverlaps: false,
    respectLock: true
  });
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  renderNodes(state, callbacks);
  renderEdges(state, callbacks);
  renderInspector(state, callbacks);
  updateHistoryButtons();
  const msg = updated > 0 ? `⊡ Auto-sized ${updated} selected node(s)` : 'Selected node(s) are locked or fixed-size';
  showToast(msg);
  announceCanvasStatus(msg);
}

function resetNodeSizesAction(selectedOnly = false): void {
  const targets = selectedOnly && state.selectedNodeIds.size > 0 ? state.selectedNodeIds : null;
  pushHistory(state);
  const count = resetNodeSizesOp(state.nodes, targets);
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  renderNodes(state, callbacks);
  renderEdges(state, callbacks);
  renderInspector(state, callbacks);
  updateHistoryButtons();
  const msg = `↺ Reset ${count} node(s) to default Hug size`;
  showToast(msg);
  announceCanvasStatus(msg);
}

function matchSelectionSizes(axis: 'width' | 'height' | 'both'): void {
  if (state.selectedNodeIds.size < 2) {
    showToast('Select at least 2 nodes to match sizes');
    return;
  }
  pushHistory(state);
  const count = matchNodeSizes(state.nodes, state.selectedNodeIds, axis, 'max');
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  renderNodes(state, callbacks);
  renderEdges(state, callbacks);
  renderInspector(state, callbacks);
  updateHistoryButtons();
  const label = axis === 'width' ? 'width' : axis === 'height' ? 'height' : 'width & height';
  showToast(count >= 2 ? `Matched ${label} across ${count} node(s)` : 'Select at least 2 unlocked nodes');
}

function autoFitGroupsAction(): void {
  pushHistory(state);
  autoFitGroupFrames(state.nodes);
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  renderNodes(state, callbacks);
  renderEdges(state, callbacks);
  renderInspector(state, callbacks);
  updateHistoryButtons();
  showToast('⊞ Auto-fitted all Group frames around their nodes');
}

function toggleAutoSizeOnLayout(): void {
  state.autoSizeOnLayout = !state.autoSizeOnLayout;
  try {
    localStorage.setItem('leanui-autosize-on-layout', state.autoSizeOnLayout ? '1' : '0');
  } catch {
    /* ignore */
  }
  showToast(
    state.autoSizeOnLayout
      ? 'Auto-Size on Layout enabled (auto-sizes all nodes before laying out)'
      : 'Auto-Size on Layout disabled'
  );
}

function enterTemplateEditMode(template: TemplateDefinition, isBuiltIn: boolean): void {
  cancelWiring(state, callbacks);
  if (state.navStack.length > 0) {
    navigateBreadcrumb(0);
  }
  const returnGraph = state.editingTemplate ? state.editingTemplate.returnGraph : cloneGraph(toSpecGraph(state));
  const returnModuleId = state.editingTemplate ? state.editingTemplate.returnModuleId : state.activeModuleId;
  const returnPan = state.editingTemplate
    ? state.editingTemplate.returnPan
    : { panX: state.panX, panY: state.panY, zoom: state.zoom };

  state.editingTemplate = {
    id: template.id,
    isBuiltIn,
    name: template.name,
    category: template.category,
    description: template.description,
    returnGraph,
    returnModuleId,
    returnPan
  };

  state.centerStageMode = 'graph';
  clearHistory(state);
  state.appTitle = sanitizeIdent(template.name, 'TemplateSpec');
  state.nodes = cloneGraph(template.nodes);
  state.edges = cloneGraph(template.edges);
  state.selectedNodeIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
  state.selectedEdgeId = null;
  state.leanProof.status = 'idle';
  state.leanProof.diagnostics = [];
  syncRuntimeStateSchema(state, true);
  renderDocumentTabs();
  refreshAll({ rebuildPreview: true });
  requestAnimationFrame(() => fitGraphToView(state, callbacks.renderEdges, callbacks));
  showToast(`Opened '${template.name}' in Node-Based Visual Template Editor`);
}

function saveEditingTemplate(): void {
  const sess = state.editingTemplate;
  if (!sess) return;
  const saved = createTemplateFromSelection({
    name: sess.name.trim() || 'Template',
    category: sess.category,
    description: sess.description,
    nodes: state.nodes,
    edges: state.edges,
    existingId: sess.id
  });
  if (sess.isBuiltIn) {
    saveBuiltinTemplateOverride(saved);
  } else {
    upsertCustomTemplate(saved);
  }
  exitTemplateEditMode(true, saved.name);
}

function resetEditingTemplateToDefault(): void {
  const sess = state.editingTemplate;
  if (!sess || !sess.isBuiltIn) return;
  const orig = resetBuiltinTemplateOverride(sess.id) || getOriginalBuiltinTemplate(sess.id);
  if (!orig) return;
  sess.name = orig.name;
  sess.category = orig.category;
  sess.description = orig.description;
  clearHistory(state);
  state.appTitle = sanitizeIdent(orig.name, 'TemplateSpec');
  state.nodes = cloneGraph(orig.nodes);
  state.edges = cloneGraph(orig.edges);
  state.selectedNodeIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
  state.selectedEdgeId = null;
  syncRuntimeStateSchema(state, true);
  refreshAll({ rebuildPreview: true });
  requestAnimationFrame(() => fitGraphToView(state, callbacks.renderEdges, callbacks));
  showToast(`Restored built-in verified template '${orig.name}' to default`);
}

function exitTemplateEditMode(saved = false, savedName?: string): void {
  const sess = state.editingTemplate;
  if (!sess) return;
  state.editingTemplate = null;
  cancelWiring(state, callbacks);
  clearHistory(state);
  state.activeModuleId = sess.returnModuleId;
  state.appTitle = sess.returnGraph.title;
  state.nodes = cloneGraph(sess.returnGraph.nodes);
  state.edges = cloneGraph(sess.returnGraph.edges);
  state.panX = sess.returnPan.panX;
  state.panY = sess.returnPan.panY;
  state.zoom = sess.returnPan.zoom;
  state.selectedNodeIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
  state.selectedEdgeId = null;
  state.leanProof.status = 'idle';
  state.leanProof.diagnostics = [];
  syncRuntimeStateSchema(state, true);
  applyCanvasTransform(state, callbacks);
  refreshAll({ rebuildPreview: true });
  showToast(saved ? `Saved visual template '${savedName || sess.name}'` : `Exited template editor`);
}

function saveEditingTemplateAsCopy(): void {
  const sess = state.editingTemplate;
  if (!sess) return;
  const copy = createTemplateFromSelection({
    name: `${sess.name.trim() || 'Template'} (Copy)`,
    category: sess.category,
    description: sess.description,
    nodes: state.nodes,
    edges: state.edges
  });
  upsertCustomTemplate(copy);
  showToast(`Saved copy '${copy.name}' to My Custom Templates`);
}

function enterControlTemplate(nodeId: string, sampleProps?: Record<string, string>): void {
  const rawNode = getNodeById(state.nodes, nodeId);
  if (!rawNode) return;

  let tplNode = rawNode.kind === 'control_template' ? rawNode : null;
  let initialSampleProps = sampleProps;

  if (rawNode.kind === 'templated_control') {
    initialSampleProps = { ...(rawNode.propValues || {}) };
    const edge = getIncomingEdge(state.edges, rawNode.id, 'template');
    const wired = edge ? getNodeById(state.nodes, edge.fromNode) : null;
    if (wired?.kind === 'module_ref' && wired.binding) {
      const owner = findModuleInSolution(state.solution, wired.targetModuleId);
      const imported = owner && getNodeById(owner.module.graph.nodes, wired.binding.nodeId);
      if (owner && imported?.kind === 'control_template') {
        openModuleTab(owner.module.id);
        enterControlTemplate(imported.id, initialSampleProps);
        return;
      }
    }
    if (wired && wired.kind === 'control_template') {
      tplNode = wired;
    } else {
      tplNode =
        getNodesByKind(state.nodes, 'control_template').find(
          (t) => t.templateName === rawNode.templateName || t.name === rawNode.templateName
        ) || null;
    }
  }

  if (!tplNode) {
    showToast('Wire a ControlTemplate node first to edit it visually on the Canvas');
    return;
  }

  // Resolve bound ResourceBundleNode from templated_control, control_template, or parent graph
  const graph = toRuntimeGraph(state);
  const ownResEdge = rawNode.kind === 'templated_control' ? getIncomingEdge(graph.edges, rawNode.id, 'res') : null;
  const ownRes = ownResEdge ? getNodeById(graph.nodes, ownResEdge.fromNode) : null;
  const tplResEdge = getIncomingEdge(graph.edges, tplNode.id, 'res');
  const tplRes = tplResEdge ? getNodeById(graph.nodes, tplResEdge.fromNode) : null;
  const boundResource =
    ownRes && ownRes.kind === 'resource'
      ? ownRes
      : tplRes && tplRes.kind === 'resource'
        ? tplRes
        : getNodesByKind(graph.nodes, 'resource')[0] || null;

  cancelWiring(state, callbacks);
  state.navStack.push({
    subProgramId: tplNode.id,
    title: tplNode.templateName || tplNode.name,
    scopeKind: 'control_template',
    resourceBundle: boundResource ? cloneGraph(boundResource) : null,
    parentGraph: cloneGraph(toSpecGraph(state)),
    parentPan: { panX: state.panX, panY: state.panY, zoom: state.zoom }
  });

  const tplGraph = controlTemplateToSpecGraph(tplNode, boundResource, initialSampleProps);
  state.centerStageMode = 'graph';
  clearHistory(state);
  state.appTitle = tplNode.templateName || tplNode.name;
  state.nodes = cloneGraph(tplGraph.nodes);
  state.edges = cloneGraph(tplGraph.edges);
  state.controlTemplatePreview.simState = 'normal';
  state.controlTemplatePreview.showSlotSample = true;
  const firstPart = state.nodes.find((n) => n.kind === 'tpl_part');
  state.selectedNodeIds = new Set(firstPart ? [firstPart.id] : state.nodes[0] ? [state.nodes[0].id] : []);
  state.selectedEdgeId = null;
  state.leanProof.status = 'idle';
  state.leanProof.diagnostics = [];
  syncRuntimeStateSchema(state, true);
  refreshAll({ rebuildPreview: true });
  requestAnimationFrame(() => fitGraphToView(state, callbacks.renderEdges, callbacks));
  showToast(`Entered ControlTemplate Visual Graph: ${tplNode.templateName || tplNode.name}`);
}

function cancelControlTemplateEdit(): void {
  const top = state.navStack[state.navStack.length - 1];
  if (!top || top.scopeKind !== 'control_template') return;
  const frame = state.navStack.pop()!;
  cancelWiring(state, callbacks);
  clearHistory(state);
  state.appTitle = frame.parentGraph.title;
  state.nodes = cloneGraph(frame.parentGraph.nodes);
  state.edges = cloneGraph(frame.parentGraph.edges);
  state.panX = frame.parentPan.panX;
  state.panY = frame.parentPan.panY;
  state.zoom = frame.parentPan.zoom;
  state.selectedNodeIds = new Set([frame.subProgramId]);
  state.selectedEdgeId = null;
  state.leanProof.status = 'idle';
  state.leanProof.diagnostics = [];
  syncRuntimeStateSchema(state, true);
  applyCanvasTransform(state, callbacks);
  refreshAll({ rebuildPreview: true });
  showToast(`Cancelled ControlTemplate edits`);
}

function renderContextualSubPalette(): void {
  const host = document.getElementById('contextualSubPalette');
  if (!host) return;
  const topFrame = state.navStack.length > 0 ? state.navStack[state.navStack.length - 1] : null;
  const scopeKind = topFrame?.scopeKind;
  if (!scopeKind || scopeKind === 'control_template') {
    host.hidden = true;
    host.innerHTML = '';
    return;
  }
  const paletteLookupKind = scopeKind === 'atomic_block' ? topFrame?.atomicTargetKind || 'atomic_block' : scopeKind;
  const spec = getSubPaletteForKind(paletteLookupKind);
  if (!spec) {
    host.hidden = true;
    host.innerHTML = '';
    return;
  }
  host.hidden = false;
  const cowBanner =
    scopeKind === 'atomic_block'
      ? `<div style="font-size:10px;padding:4px 6px;margin-bottom:5px;border-radius:var(--radius-xs);background:var(--bg-850);border:1px solid var(--border-strong);color:var(--text-primary)">✎ Copy-on-Write Clone · Original Ref: <code>${escapeHtml(topFrame?.atomicReferenceId || `proto:${paletteLookupKind}`)}</code> preserved</div>`
      : '';
  const buttonsHtml = spec.recommendedKinds
    .map((k) => {
      const existing = document.querySelector<HTMLButtonElement>(`#panel-palette .palette-btn[data-add-kind="${k}"]`);
      const inner = existing
        ? existing.innerHTML
        : `${renderNodeKindIcon(k, { size: 14, className: 'palette-node-ico' })}<span class="palette-btn-lbl">${escapeHtml(k)}</span>`;
      return `<button type="button" class="palette-btn sub-palette-btn" data-add-kind="${k}" draggable="true">${inner}</button>`;
    })
    .join('');
  host.innerHTML = `
    <div class="palette-group-label">${renderIcon(getPaletteGroupIconName(spec.title), { size: 12, className: 'palette-grp-ico' })}<span>${escapeHtml(spec.title)}</span></div>
    ${cowBanner}
    <div style="font-size:10px;color:var(--text-muted);margin:-2px 0 6px">${escapeHtml(spec.subtitle)}</div>
    <div class="palette-grid">${buttonsHtml}</div>
  `;
  host.querySelectorAll<HTMLButtonElement>('.sub-palette-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.addKind as NodeKind | undefined;
      if (kind) addNodeAt(kind);
    });
    btn.addEventListener('dragstart', (ev) => {
      if (ev.dataTransfer && btn.dataset.addKind) {
        ev.dataTransfer.setData('application/x-leanui-node-kind', btn.dataset.addKind);
        ev.dataTransfer.effectAllowed = 'copy';
      }
    });
  });
}

function enterSubProgram(nodeId: string): void {
  const node = getNodeById(state.nodes, nodeId);
  if (!node) return;
  const isSpecializedContainer =
    node.kind === 'subprogram' ||
    node.kind === 'drawing_context' ||
    node.kind === 'draw_group_2d' ||
    node.kind === 'transform_3d' ||
    node.kind === 'model_3d' ||
    node.kind === 'material_3d' ||
    node.kind === 'audio_dsp' ||
    node.kind === 'video_dsp' ||
    node.kind === 'ribbon' ||
    node.kind === 'ribbon_tab' ||
    node.kind === 'ribbon_group' ||
    node.kind === 'physics_world' ||
    node.kind === 'physics_force' ||
    node.kind === 'physics_body' ||
    node.kind === 'domain_entity' ||
    node.kind === 'db_mapping' ||
    node.kind === 'service_contract' ||
    node.kind === 'service_class' ||
    node.kind === 'di_container' ||
    node.kind === 'mock_service' ||
    node.kind === 'di_module' ||
    node.kind === 'rich_document' ||
    node.kind === 'doc_section' ||
    node.kind === 'doc_paragraph' ||
    node.kind === 'doc_table' ||
    node.kind === 'doc_callout' ||
    node.kind === 'doc_list_item' ||
    node.kind === 'doc_fragment' ||
    node.kind === 'report_document' ||
    node.kind === 'report_band' ||
    node.kind === 'form_builder' ||
    node.kind === 'form_section' ||
    node.kind === 'office_document' ||
    node.kind === 'office_sheet' ||
    node.kind === 'office_slide' ||
    node.kind === 'office_section' ||
    node.kind === 'data_schema' ||
    node.kind === 'custom_datasource' ||
    node.kind === 'data_migration' ||
    node.kind === 'db_workbench' ||
    node.kind === 'dcs_pid_controller' ||
    node.kind === 'dcs_process_plant' ||
    node.kind === 'dcs_control_loop' ||
    node.kind === 'dcs_historian' ||
    node.kind === 'dcs_mimic_screen' ||
    node.kind === 'hmi_dcs_console' ||
    node.kind === 'hmi_trend_historian' ||
    node.kind === 'shader_vertex_stage' ||
    node.kind === 'shader_fragment_stage' ||
    node.kind === 'shader_compute_stage' ||
    node.kind === 'shader_pipeline' ||
    node.kind === 'ui_shader_effect' ||
    node.kind === 'ui_shader_surface' ||
    node.kind === 'shader_compute_studio' ||
    node.kind === 'matrix_script' ||
    node.kind === 'numeric_workspace' ||
    node.kind === 'dynsys_subsystem' ||
    node.kind === 'ode_solver' ||
    node.kind === 'dynsys_model' ||
    node.kind === 'matrix_workbench_view' ||
    node.kind === 'dynsys_scope_view' ||
    node.kind === 'design_frame' ||
    node.kind === 'design_text' ||
    node.kind === 'design_component' ||
    node.kind === 'design_instance' ||
    node.kind === 'design_page' ||
    node.kind === 'design_artboard_view' ||
    node.kind === 'design_system_board';

  // Universal Copy-on-Write Atomic Block drill-down for ALL other complex blocks!
  if (!isSpecializedContainer) {
    if (!isComplexNodeKind(node.kind)) return;
    const origRefId = node.atomicBlockRef?.clonedFromId || node.atomicBlockRef?.prototypeId || `proto:${node.kind}`;
    const editableAtomicGraph = node.atomicBlockRef?.customAtomicGraph
      ? node.atomicBlockRef.customAtomicGraph
      : cloneComplexBlockOnTheFly(node);
    cancelWiring(state, callbacks);
    state.navStack.push({
      subProgramId: node.id,
      title: node.name,
      scopeKind: 'atomic_block',
      atomicTargetKind: node.kind,
      atomicReferenceId: origRefId,
      parentGraph: cloneGraph(toSpecGraph(state)),
      parentPan: { panX: state.panX, panY: state.panY, zoom: state.zoom }
    });
    clearHistory(state);
    state.appTitle = editableAtomicGraph.title || `${node.name} · Atomic Block`;
    state.nodes = cloneGraph(editableAtomicGraph.nodes);
    state.edges = cloneGraph(editableAtomicGraph.edges);
    state.selectedNodeIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
    state.selectedEdgeId = null;
    state.leanProof.status = 'idle';
    state.leanProof.diagnostics = [];
    syncRuntimeStateSchema(state, true);
    refreshAll({ rebuildPreview: true });
    requestAnimationFrame(() => fitGraphToView(state, callbacks.renderEdges, callbacks));
    showToast(`Editing Copy-on-Write Atomic Block: ${node.name} (Original ref '${origRefId}' preserved)`);
    return;
  }
  void resolveEffectiveAtomicGraph;

  let subGraph = node.subGraph;
  if (!subGraph || subGraph.nodes.length === 0) {
    if (node.kind === 'drawing_context') {
      subGraph = drawingCommandsToSubGraph(node.name, node.commands || [], node.script);
      node.subGraph = subGraph;
    } else if (node.kind === 'draw_group_2d') {
      subGraph = {
        title: `${node.name} Draw Sub-Program`,
        nodes: [createDefaultNode('draw_cmd_2d', 1, 120, 100)],
        edges: []
      };
      node.subGraph = subGraph;
    } else if (node.kind === 'transform_3d') {
      subGraph = {
        title: `${node.name} 3D Sub-Program`,
        nodes: [createDefaultNode('model_3d', 1, 140, 100)],
        edges: []
      };
      node.subGraph = subGraph;
    } else if (node.kind === 'domain_entity') {
      subGraph = domainEntityToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'db_mapping') {
      subGraph = dbMappingToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'service_contract') {
      subGraph = serviceContractToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'service_class') {
      subGraph = serviceClassToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'di_container') {
      subGraph = diContainerToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'mock_service') {
      subGraph = mockServiceToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'rich_document') {
      subGraph = richDocumentToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'doc_section') {
      subGraph = docSectionToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'doc_paragraph') {
      subGraph = docParagraphToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'doc_table') {
      subGraph = docTableToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'doc_callout') {
      subGraph = docCalloutToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'doc_list_item') {
      subGraph = {
        title: `${node.name} Inline Runs`,
        nodes: [createDefaultNode('doc_inline', 1, 100, 80)],
        edges: []
      };
      node.subGraph = subGraph;
    } else if (node.kind === 'doc_fragment') {
      subGraph = {
        title: `${node.fragmentName || node.name} Sub-Program`,
        nodes: [createDefaultNode('doc_section', 1, 100, 80)],
        edges: []
      };
      node.subGraph = subGraph;
    } else if (node.kind === 'report_document') {
      subGraph = reportDocumentToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'report_band') {
      subGraph = reportBandToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'form_builder') {
      subGraph = formBuilderToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'form_section') {
      subGraph = formSectionToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'office_document') {
      subGraph = officeDocumentToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'office_sheet') {
      subGraph = officeSheetToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'office_slide') {
      subGraph = officeSlideToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'office_section') {
      subGraph = officeSectionToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'physics_world') {
      subGraph = physicsWorldToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'physics_force') {
      subGraph = physicsForceToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'physics_body') {
      subGraph = physicsBodyToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'model_3d') {
      subGraph = model3DToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'material_3d') {
      subGraph = material3DToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'audio_dsp') {
      subGraph = audioDspToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'video_dsp') {
      subGraph = videoDspToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'ribbon' || node.kind === 'ribbon_tab' || node.kind === 'ribbon_group') {
      subGraph = ribbonContainerToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'data_schema') {
      subGraph = dataSchemaToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'custom_datasource') {
      subGraph = customDataSourceToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'data_migration') {
      subGraph = dataMigrationToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'db_workbench') {
      subGraph = dbWorkbenchToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'dcs_pid_controller') {
      subGraph = dcsPidToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'dcs_process_plant') {
      subGraph = dcsPlantToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'dcs_control_loop') {
      subGraph = dcsControlLoopToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'dcs_historian') {
      subGraph = dcsHistorianToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'dcs_mimic_screen') {
      subGraph = dcsMimicScreenToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'hmi_dcs_console') {
      subGraph = hmiDcsConsoleToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'hmi_trend_historian') {
      subGraph = hmiTrendHistorianToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'shader_vertex_stage') {
      subGraph = shaderVertexToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'shader_fragment_stage') {
      subGraph = shaderFragmentToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'shader_compute_stage') {
      subGraph = shaderComputeToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'shader_pipeline') {
      subGraph = shaderPipelineToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'ui_shader_effect') {
      subGraph = uiShaderEffectToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'ui_shader_surface') {
      subGraph = uiShaderSurfaceToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'shader_compute_studio') {
      subGraph = shaderComputeStudioToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'matrix_script') {
      subGraph = matrixScriptToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'numeric_workspace') {
      subGraph = numericWorkspaceToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'dynsys_subsystem') {
      subGraph = dynsysSubsystemToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'ode_solver') {
      subGraph = odeSolverToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'dynsys_model') {
      subGraph = dynsysModelToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'matrix_workbench_view') {
      subGraph = matrixWorkbenchViewToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'dynsys_scope_view') {
      subGraph = dynsysScopeViewToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'design_frame') {
      subGraph = designFrameToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'design_text') {
      subGraph = designTextToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'design_component') {
      subGraph = designComponentToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'design_instance') {
      subGraph = designInstanceToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'design_page') {
      subGraph = designPageToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'design_artboard_view') {
      subGraph = designArtboardViewToSubGraph(node);
      node.subGraph = subGraph;
    } else if (node.kind === 'design_system_board') {
      subGraph = designSystemBoardToSubGraph(node);
      node.subGraph = subGraph;
    } else {
      subGraph = { title: node.name, nodes: [], edges: [] };
      node.subGraph = subGraph;
    }
  }

  cancelWiring(state, callbacks);
  state.navStack.push({
    subProgramId: node.id,
    title: node.name,
    scopeKind: node.kind,
    parentGraph: cloneGraph(toSpecGraph(state)),
    parentPan: { panX: state.panX, panY: state.panY, zoom: state.zoom }
  });
  clearHistory(state);
  state.appTitle = subGraph.title || node.name;
  state.nodes = cloneGraph(subGraph.nodes);
  state.edges = cloneGraph(subGraph.edges);
  state.selectedNodeIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
  state.selectedEdgeId = null;
  state.leanProof.status = 'idle';
  state.leanProof.diagnostics = [];
  syncRuntimeStateSchema(state, true);
  refreshAll({ rebuildPreview: true });
  requestAnimationFrame(() => fitGraphToView(state, callbacks.renderEdges, callbacks));
  const scopeLabels: Record<string, string> = {
    drawing_context: 'DrawingContext Sub-Program',
    draw_group_2d: '2D DrawGroup Sub-Program',
    transform_3d: '3D Transform Sub-Program',
    domain_entity: 'Domain Entity Sub-Program',
    db_mapping: 'ORM DbMapping Sub-Program',
    service_contract: 'Service Contract Sub-Program',
    service_class: 'Service Class Sub-Program',
    di_container: 'IoC Container Sub-Program',
    mock_service: 'Mock Service Sub-Program',
    di_module: 'DI Module Sub-Program',
    rich_document: 'Rich Document Sub-Program',
    doc_section: 'Doc Section Sub-Program',
    doc_paragraph: 'Doc Paragraph Sub-Program',
    doc_table: 'Doc Table Sub-Program',
    doc_callout: 'Doc Callout Sub-Program',
    doc_list_item: 'List Item Inlines Sub-Program',
    doc_fragment: 'Reusable Doc Fragment Sub-Program',
    report_document: 'Banded Report Sub-Program',
    report_band: 'Report Band Sub-Program',
    form_builder: 'Provable Form Sub-Program',
    form_section: 'Form Section Sub-Program',
    office_document: 'Office Package Sub-Program',
    office_sheet: 'Excel Sheet Sub-Program',
    office_slide: 'PowerPoint Slide Sub-Program',
    office_section: 'Word/PDF Section Sub-Program',
    physics_world: '2D Physics World Sub-Program',
    physics_force: 'Physics Force Math Sub-Program',
    physics_body: 'Physics Body Kinematics Sub-Program',
    model_3d: '3D Atomic Geometry Sub-Program',
    material_3d: '3D Atomic Shader Sub-Program',
    audio_dsp: 'Audio DSP Atomic Sub-Program',
    video_dsp: 'Video Pixel Kernel Sub-Program',
    ribbon: 'Office Ribbon Sub-Program',
    ribbon_tab: 'Ribbon Tab Sub-Program',
    ribbon_group: 'Ribbon Group Sub-Program',
    data_schema: 'Visual Data Schema Sub-Program',
    custom_datasource: 'Custom Data Source Sub-Program',
    data_migration: 'DB Build & Init Sub-Program',
    db_workbench: 'DB Workbench Sub-Program',
    dcs_pid_controller: 'PID Controller Atomic Sub-Program',
    dcs_process_plant: 'Plant Simulator Sub-Program',
    dcs_control_loop: 'Control Loop Sub-Program',
    dcs_historian: 'Swinging-Door Historian Sub-Program',
    dcs_mimic_screen: 'ISA-101 Mimic Screen Sub-Program',
    hmi_dcs_console: 'DCS Operator Console Sub-Program',
    hmi_trend_historian: 'HMI Trend Historian Sub-Program',
    shader_vertex_stage: '@vertex WGSL Stage Sub-Program',
    shader_fragment_stage: '@fragment Pixel Stage Sub-Program',
    shader_compute_stage: '@compute GPGPU Kernel Sub-Program',
    shader_pipeline: 'GPU Shader Pipeline Sub-Program',
    ui_shader_effect: 'UI Shader Effect Sub-Program',
    ui_shader_surface: 'WebGPU UI Shader Surface Sub-Program',
    shader_compute_studio: 'WebGPU Compute Lab Sub-Program',
    matrix_script: 'matrix-script .m Script Sub-Program',
    numeric_workspace: 'Matrix Engine Workspace Sub-Program',
    dynsys_subsystem: 'Dynamic Systems Masked Subsystem',
    ode_solver: 'Dynamic Systems ODE45 GPU Solver Sub-Program',
    dynsys_model: 'Dynamic Systems Block Diagram Model',
    matrix_workbench_view: 'Matrix Engine Workbench Sub-Program',
    dynsys_scope_view: 'Dynamic Systems Scope Sub-Program',
    design_frame: 'Vector Design Frame Sub-Program',
    design_text: 'Design Typography Sub-Program',
    design_component: 'Master Design Component Sub-Program',
    design_instance: 'Component Instance Overrides Sub-Program',
    design_page: 'Design Page Settings Sub-Program',
    design_artboard_view: 'Vector Artboard View Sub-Program',
    design_system_board: 'Design System Spec Board Sub-Program'
  };
  showToast(`Entered ${scopeLabels[node.kind] || 'Sub-Program'}: ${node.name}`);
}

function navigateBreadcrumb(depthIndex: number): void {
  if (depthIndex < 0 || depthIndex >= state.navStack.length) return;
  syncActiveSubProgramBack(state);
  cancelWiring(state, callbacks);

  let targetFrame = state.navStack[state.navStack.length - 1];
  while (state.navStack.length > depthIndex) {
    targetFrame = state.navStack.pop()!;
  }
  clearHistory(state);
  state.appTitle = targetFrame.parentGraph.title;
  state.nodes = cloneGraph(targetFrame.parentGraph.nodes);
  state.edges = cloneGraph(targetFrame.parentGraph.edges);
  state.panX = targetFrame.parentPan.panX;
  state.panY = targetFrame.parentPan.panY;
  state.zoom = targetFrame.parentPan.zoom;
  state.selectedNodeIds = new Set([targetFrame.subProgramId]);
  state.selectedEdgeId = null;
  state.leanProof.status = 'idle';
  state.leanProof.diagnostics = [];
  syncRuntimeStateSchema(state, true);
  applyCanvasTransform(state, callbacks);
  refreshAll({ rebuildPreview: true });
  showToast(`Returned to ${state.appTitle}`);
}

function addNodeAt(kind: NodeKind, worldPos?: { x: number; y: number }): void {
  pushHistory(state);
  const count = state.nodes.filter((n) => n.kind === kind).length + 1;
  let x: number;
  let y: number;
  if (worldPos) {
    x = Math.round(worldPos.x);
    y = Math.round(worldPos.y);
  } else {
    const viewport = getRequiredEl('canvasViewport').getBoundingClientRect();
    x = Math.round((viewport.width * 0.42 - state.panX) / state.zoom + (Math.random() * 50 - 25));
    y = Math.round((viewport.height * 0.35 - state.panY) / state.zoom + (Math.random() * 50 - 25));
  }

  const newNode = createDefaultNode(kind, count, x, y);
  state.nodes.push(newNode);
  if (newNode.kind === 'tpl_part') {
    const selPrimary = getNodeById(state.nodes, getPrimarySelectedNodeId(state));
    if (selPrimary && selPrimary.category === 'view' && CONTAINER_VIEW_KINDS.has(selPrimary.kind)) {
      state.edges.push({ id: uid('edge'), fromNode: selPrimary.id, fromPort: 'children', toNode: newNode.id, toPort: 'parent' });
    } else {
      const root = getNodesByKind(state.nodes, 'tpl_root')[0];
      if (root) {
        state.edges.push({ id: uid('edge'), fromNode: newNode.id, fromPort: 'part', toNode: root.id, toPort: 'parts' });
      }
    }
  } else if (newNode.kind === 'tpl_trigger') {
    const root = getNodesByKind(state.nodes, 'tpl_root')[0];
    if (root) {
      state.edges.push({ id: uid('edge'), fromNode: newNode.id, fromPort: 'trigger', toNode: root.id, toPort: 'triggers' });
    }
  } else if (isInControlTemplateScope(state) && newNode.category === 'view') {
    const selPrimary = getNodeById(state.nodes, getPrimarySelectedNodeId(state));
    if (selPrimary && selPrimary.category === 'view' && CONTAINER_VIEW_KINDS.has(selPrimary.kind)) {
      state.edges.push({ id: uid('edge'), fromNode: selPrimary.id, fromPort: 'children', toNode: newNode.id, toPort: 'parent' });
    } else {
      const root = getNodesByKind(state.nodes, 'tpl_root')[0];
      if (root) {
        state.edges.push({ id: uid('edge'), fromNode: root.id, fromPort: 'children', toNode: newNode.id, toPort: 'parent' });
      }
    }
  }
  state.selectedNodeIds = new Set([newNode.id]);
  state.selectedEdgeId = null;
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`Added ${kind} node '${newNode.name}'`);
  announceCanvasStatus(`Added ${kind} node ${newNode.name}`);
}

function dropNodeFromPalette(
  kind: NodeKind,
  worldPos: { x: number; y: number },
  opts?: {
    wirePlan?: WireInsertPlan | null;
    autoConnects?: AutoConnectSuggestion[];
    extraProps?: Partial<GraphNode>;
  }
): void {
  pushHistory(state);
  const count = state.nodes.filter((n) => n.kind === kind).length + 1;
  const newNode = Object.assign(
    createDefaultNode(kind, count, Math.round(worldPos.x), Math.round(worldPos.y)),
    opts?.extraProps || {}
  );

  let feedbackMsg = `Placed ${kind} '${newNode.name}'`;

  if (opts?.wirePlan) {
    const spec = toSpecGraph(state);
    const applied = spliceNodeOnEdge(spec, opts.wirePlan.edgeId, newNode, opts.wirePlan);
    state.nodes = spec.nodes;
    state.edges = spec.edges;
    if (applied) {
      feedbackMsg =
        applied.mode === 'split'
          ? `✂ Split wire with ${kind} '${newNode.name}'`
          : `⑂ Tapped wire into ${kind} '${newNode.name}.${applied.inPortId}'`;
    }
  } else {
    state.nodes.push(newNode);
    const connects = opts?.autoConnects ?? [];
    let wiredCount = 0;
    for (const s of connects) {
      const fromNode = s.direction === 'incoming' ? s.existingNodeId : newNode.id;
      const fromPort = s.direction === 'incoming' ? s.existingPortId : s.candidatePortId;
      const toNode = s.direction === 'incoming' ? newNode.id : s.existingNodeId;
      const toPort = s.direction === 'incoming' ? s.candidatePortId : s.existingPortId;
      if (SINGLE_INPUT_PORTS.has(toPort)) {
        state.edges = state.edges.filter((e) => !(e.toNode === toNode && e.toPort === toPort));
      }
      if (fromPort === 'onClick') {
        state.edges = state.edges.filter((e) => !(e.fromNode === fromNode && e.fromPort === 'onClick'));
      }
      const dup = state.edges.some(
        (e) => e.fromNode === fromNode && e.fromPort === fromPort && e.toNode === toNode && e.toPort === toPort
      );
      if (!dup && fromNode !== toNode) {
        state.edges.push({ id: uid('edge'), fromNode, fromPort, toNode, toPort });
        wiredCount++;
      }
    }
    if (wiredCount > 0) {
      feedbackMsg = `⚡ Dropped & auto-connected '${newNode.name}' (${wiredCount} wire${wiredCount > 1 ? 's' : ''})`;
    } else if (newNode.kind === 'tpl_part') {
      const root = getNodesByKind(state.nodes, 'tpl_root')[0];
      if (root) {
        state.edges.push({ id: uid('edge'), fromNode: newNode.id, fromPort: 'part', toNode: root.id, toPort: 'parts' });
        feedbackMsg = `⚡ Placed Visual Part '${newNode.name}' & wired → Template Root`;
      }
    } else if (newNode.kind === 'tpl_trigger') {
      const root = getNodesByKind(state.nodes, 'tpl_root')[0];
      if (root) {
        state.edges.push({ id: uid('edge'), fromNode: newNode.id, fromPort: 'trigger', toNode: root.id, toPort: 'triggers' });
        feedbackMsg = `⚡ Placed State Trigger '${newNode.name}' & wired → Template Root`;
      }
    } else if (isInControlTemplateScope(state) && newNode.category === 'view') {
      const root = getNodesByKind(state.nodes, 'tpl_root')[0];
      if (root) {
        state.edges.push({ id: uid('edge'), fromNode: root.id, fromPort: 'children', toNode: newNode.id, toPort: 'parent' });
        feedbackMsg = `⚡ Placed ${kind} '${newNode.name}' inside Template Root`;
      }
    }
  }

  state.selectedNodeIds = new Set([newNode.id]);
  state.selectedEdgeId = null;
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(feedbackMsg);
  announceCanvasStatus(feedbackMsg);
}

/** Dedicated right-click Wire Context Menu: Reroute, Insert Compatible Node, Split to Portals, Delete. */
function openEdgeContextMenu(
  clientX: number,
  clientY: number,
  edgeId: string,
  worldPos: { x: number; y: number }
): void {
  const edge = state.edges.find((e) => e.id === edgeId);
  if (!edge) return;
  const menu = getRequiredEl('canvasContextMenu');
  const fromNode = getNodeById(state.nodes, edge.fromNode);
  const toNode = getNodeById(state.nodes, edge.toNode);

  const insertKinds: Array<[NodeKind, string]> = [
    ['computed', 'Computed Transform'],
    ['predicate', 'Predicate Guard'],
    ['conditional', 'Conditional Wrapper'],
    ['card', 'Card Surface'],
    ['scroll', 'Scroll View Wrapper'],
    ['container', 'Container Wrapper'],
    ['accordion', 'Accordion Wrapper'],
    ['invariant', 'Invariant (Tap)'],
    ['proof_rule', 'Proof Rule (Tap)'],
    ['text', 'Text View (Tap)'],
    ['alert', 'Alert Banner (Tap)'],
    ['effect', 'Effect (Tap)']
  ];

  const compatibleButtons: string[] = [];
  for (const [k, label] of insertKinds) {
    const sample = createDefaultNode(k, 1, 0, 0);
    const plan = findWireInsertPlan(state, edge, sample);
    if (plan) {
      const icon = plan.mode === 'split' ? '✂' : '⑂';
      compatibleButtons.push(
        `<button type="button" class="ctx-item" data-edge-insert="${k}">${icon} Insert ${escapeHtml(label)}</button>`
      );
    }
  }

  menu.innerHTML = [
    `<div class="ctx-heading">Wire: ${escapeHtml(fromNode?.name || '?')}.${escapeHtml(edge.fromPort)} → ${escapeHtml(toNode?.name || '?')}.${escapeHtml(edge.toPort)}</div>`,
    `<button type="button" class="ctx-item accent" data-edge-act="reroute">• Insert Reroute Waypoint <span class="ctx-kbd">DblClick</span></button>`,
    `<button type="button" class="ctx-item accent" data-edge-act="portals">⇄ Split into Wireless Portals</button>`,
    ...(compatibleButtons.length
      ? [`<div class="ctx-sep"></div>`, `<div class="ctx-heading">Insert Compatible Node</div>`, ...compatibleButtons.slice(0, 7)]
      : []),
    `<div class="ctx-sep"></div>`,
    `<button type="button" class="ctx-item danger" data-edge-act="delete">✕ Delete Wire <span class="ctx-kbd">Del</span></button>`
  ].join('');

  const closePopover = () => {
    try {
      if (menu.matches(':popover-open')) menu.hidePopover();
    } catch {
      menu.style.display = 'none';
    }
  };

  menu.querySelectorAll<HTMLButtonElement>('[data-edge-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closePopover();
      const act = btn.dataset.edgeAct;
      if (act === 'reroute') spliceReroute(edgeId, worldPos.x, worldPos.y);
      else if (act === 'portals') splitEdgeWithPortals(edgeId, worldPos.x, worldPos.y);
      else if (act === 'delete') deleteEdge(edgeId);
    });
  });

  menu.querySelectorAll<HTMLButtonElement>('[data-edge-insert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closePopover();
      const kind = btn.dataset.edgeInsert as NodeKind;
      const sample = createDefaultNode(kind, 1, 0, 0);
      const plan = findWireInsertPlan(state, edge, sample);
      if (plan) {
        dropNodeFromPalette(kind, { x: worldPos.x - 112, y: worldPos.y - 64 }, { wirePlan: plan });
      }
    });
  });

  try {
    menu.showPopover();
  } catch {
    menu.style.display = 'block';
  }
  positionFloatingMenu(menu, clientX, clientY);
}

/** Smart Wire-to-Space Picker: shows compatible nodes for the active wire and auto-connects on click. */
function openQuickWirePicker(clientX: number, clientY: number, worldPos: { x: number; y: number }): void {
  const wire = state.wiring;
  if (!wire) return;
  const menu = getRequiredEl('canvasContextMenu');

  const candidateKinds: NodeKind[] = [
    'reroute',
    'portal_out',
    'portal_in',
    'app_preview',
    'template_preview',
    'computed',
    'predicate',
    'action',
    'invariant',
    'text',
    'input',
    'button',
    'conditional',
    'alert',
    'progress',
    'list',
    'table',
    'container'
  ];

  const compatible: Array<{ kind: NodeKind; portId: string; label: string }> = [];
  for (const kind of candidateKinds) {
    const sample = createDefaultNode(kind, 1, 0, 0);
    const ports = getNodePorts(sample);
    if (wire.dir === 'out') {
      const match = ports.inputs.find((p) => isPortCompatible({ portType: wire.portType }, p));
      if (match) compatible.push({ kind, portId: match.id, label: `${kind} (.${match.id})` });
    } else {
      const targetNode = getNodeById(state.nodes, wire.nodeId);
      const targetPort = targetNode ? getNodePorts(targetNode).inputs.find((p) => p.id === wire.portId) : null;
      const match = ports.outputs.find((p) => isPortCompatible(p, targetPort));
      if (match) compatible.push({ kind, portId: match.id, label: `${kind} (.${match.id})` });
    }
  }

  menu.innerHTML = [
    `<div class="ctx-heading">Smart Add &amp; Auto-Wire (${escapeHtml(wire.portType)})</div>`,
    ...compatible
      .slice(0, 12)
      .map(
        (c) =>
          `<button type="button" class="ctx-item accent" data-wire-add="${c.kind}" data-wire-port="${c.portId}">+ ${escapeHtml(c.label)}</button>`
      ),
    `<div class="ctx-sep"></div>`,
    `<button type="button" class="ctx-item danger" data-wire-cancel="1">Cancel Wiring (Esc)</button>`
  ].join('');

  const closePopover = () => {
    try {
      if (menu.matches(':popover-open')) menu.hidePopover();
    } catch {
      menu.style.display = 'none';
    }
  };

  menu.querySelectorAll<HTMLButtonElement>('[data-wire-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closePopover();
      const kind = btn.dataset.wireAdd as NodeKind;
      const targetPort = btn.dataset.wirePort!;
      const startWire = state.wiring;
      cancelWiring(state, callbacks);
      if (!startWire) return;

      pushHistory(state);
      const count = state.nodes.filter((n) => n.kind === kind).length + 1;
      const created = createDefaultNode(kind, count, worldPos.x, worldPos.y);
      state.nodes.push(created);
      state.edges.push(
        startWire.dir === 'out'
          ? { id: uid('edge'), fromNode: startWire.nodeId, fromPort: startWire.portId, toNode: created.id, toPort: targetPort }
          : { id: uid('edge'), fromNode: created.id, fromPort: targetPort, toNode: startWire.nodeId, toPort: startWire.portId }
      );
      state.selectedNodeIds = new Set([created.id]);
      syncRuntimeStateSchema(state, false);
      refreshAll({ rebuildPreview: true });
      showToast(`Created & wired ${kind} '${created.name}'`);
    });
  });

  menu.querySelector<HTMLButtonElement>('[data-wire-cancel]')?.addEventListener('click', () => {
    closePopover();
    cancelWiring(state, callbacks);
  });

  try {
    menu.showPopover();
  } catch {
    menu.style.display = 'block';
  }
  positionFloatingMenu(menu, clientX, clientY);
}

function openContextMenu(clientX: number, clientY: number, targetNodeId?: string | null): void {
  const menu = getRequiredEl('canvasContextMenu');
  const vpRect = getRequiredEl('canvasViewport').getBoundingClientRect();
  const worldPos = {
    x: (clientX - vpRect.left - state.panX) / state.zoom,
    y: (clientY - vpRect.top - state.panY) / state.zoom
  };

  const targetNode = targetNodeId
    ? getNodeById(state.nodes, targetNodeId)
    : getNodeById(state.nodes, getPrimarySelectedNodeId(state));
  const hasSel = state.selectedNodeIds.size > 0;
  const isLogic =
    targetNode &&
    ['computed', 'predicate', 'invariant', 'action', 'proof_rule', 'lean_theorem'].includes(targetNode.kind);
  const isTpl = targetNode && (targetNode.kind === 'control_template' || targetNode.kind === 'templated_control');
  const isSub = targetNode && targetNode.kind === 'subprogram';
  const isModRef = targetNode && targetNode.kind === 'module_ref' && targetNode.targetModuleId;

  const items: string[] = [];
  if (isLogic && targetNode) {
    items.push(`<button type="button" class="ctx-item accent" data-ctx="logic">ƒ Open Logic / Tactic Editor</button>`);
  }
  if (isTpl && targetNode) {
    items.push(`<button type="button" class="ctx-item accent" data-ctx="tpl">❖ Open Visual Template Designer</button>`);
  }
  if (isSub && targetNode) {
    items.push(`<button type="button" class="ctx-item accent" data-ctx="sub">↗ Open Sub-Program</button>`);
  }
  if (isModRef && targetNode && targetNode.kind === 'module_ref') {
    items.push(`<button type="button" class="ctx-item accent" data-ctx="openref">↗ Open '${escapeHtml(targetNode.targetModuleName)}'</button>`);
  }
  if (hasSel) {
    if (targetNode && state.selectedNodeIds.size === 1) {
      items.push(`<button type="button" class="ctx-item" data-ctx="rename">✎ Rename Node <span class="ctx-kbd">F2</span></button>`);
      if (isNodeKindValidForDesignCanvas(targetNode.kind, isInControlTemplateScope(state))) {
        items.push(`<button type="button" class="ctx-item accent" data-ctx="openDesign">🎨 Edit in Vector Design Mode</button>`);
      }
      items.push(`<button type="button" class="ctx-item" data-ctx="toggleBp">${state.debug.breakpoints.has(targetNode.id) ? '● Remove Breakpoint' : '○ Toggle Breakpoint'} <span class="ctx-kbd">F9</span></button>`);
    }
    items.push(`<button type="button" class="ctx-item accent" data-ctx="agentAsk">✦ Ask Agent about Selection… <span class="ctx-kbd">⌘I</span></button>`);
    items.push(`<button type="button" class="ctx-item" data-ctx="nodeDiff">⇄ Visual Diff vs HEAD</button>`);
    items.push(`<button type="button" class="ctx-item" data-ctx="inspect">⚙ Inspect Properties</button>`);
    items.push(`<button type="button" class="ctx-item" data-ctx="dup">Duplicate <span class="ctx-kbd">⌘D</span></button>`);
    items.push(`<button type="button" class="ctx-item" data-ctx="copy">Copy <span class="ctx-kbd">⌘C</span></button>`);
    items.push(`<button type="button" class="ctx-item" data-ctx="cut">Cut <span class="ctx-kbd">⌘X</span></button>`);
    items.push(`<button type="button" class="ctx-item" data-ctx="group">Group Selected <span class="ctx-kbd">⌘G</span></button>`);
    items.push(`<button type="button" class="ctx-item" data-ctx="extract">↗ Extract to Sub-Program</button>`);
    items.push(`<div class="ctx-sep"></div>`);
    items.push(`<div class="ctx-heading">Node Sizing</div>`);
    items.push(`<button type="button" class="ctx-item accent" data-ctx="autoSizeSel">⊡ Auto-Size Selected to Content</button>`);
    if (state.selectedNodeIds.size >= 2) {
      items.push(`<button type="button" class="ctx-item" data-ctx="matchW">↔ Match Width</button>`);
      items.push(`<button type="button" class="ctx-item" data-ctx="matchH">↕ Match Height</button>`);
      items.push(`<button type="button" class="ctx-item" data-ctx="matchBoth">⤢ Match Size (W &amp; H)</button>`);
    }
    items.push(`<button type="button" class="ctx-item" data-ctx="resetSizeSel">↺ Reset Selected to Hug</button>`);
    items.push(`<div class="ctx-sep"></div>`);
  }
  if (state.clipboard && state.clipboard.nodes.length > 0) {
    items.push(`<button type="button" class="ctx-item" data-ctx="paste">Paste Here <span class="ctx-kbd">⌘V</span></button>`);
  }
  items.push(`<button type="button" class="ctx-item" data-ctx="selAll">Select All <span class="ctx-kbd">⌘A</span></button>`);
  items.push(`<div class="ctx-sep"></div>`);
  items.push(`<div class="ctx-heading">Auto-Size Graph</div>`);
  items.push(`<button type="button" class="ctx-item accent" data-ctx="autoSizeAll">⊡ Auto-Size All Nodes (Comfortable)</button>`);
  items.push(`<button type="button" class="ctx-item" data-ctx="autoSizeCompact">⊡ Auto-Size All (Compact)</button>`);
  items.push(`<button type="button" class="ctx-item" data-ctx="autoSizeExpanded">⊡ Auto-Size All (Expanded)</button>`);
  items.push(`<button type="button" class="ctx-item" data-ctx="autoFitGroups">⊞ Auto-Fit Group Frames</button>`);
  items.push(`<button type="button" class="ctx-item" data-ctx="resetSizeAll">↺ Reset All Sizes (Hug)</button>`);
  items.push(`<button type="button" class="ctx-item" data-ctx="toggleAutoSizeLayout">${state.autoSizeOnLayout ? '✓' : '○'} Auto-Size on Layout</button>`);
  items.push(`<button type="button" class="ctx-item accent" data-ctx="exportDiagram">🖼 Export Diagram (SVG / PNG / PDF)…</button>`);
  items.push(`<button type="button" class="ctx-item" data-ctx="fitView">⊞ Fit View <span class="ctx-kbd">F</span></button>`);
  items.push(`<button type="button" class="ctx-item" data-ctx="autoLayout">⊞ Run Auto-Layout <span class="ctx-kbd">⌥L</span></button>`);
  items.push(`<button type="button" class="ctx-item" data-ctx="shortcuts">⌨ Keyboard Shortcuts &amp; Help <span class="ctx-kbd">?</span></button>`);
  items.push(`<div class="ctx-sep"></div>`);
  items.push(`<div class="ctx-heading">Quick Add Here</div>`);
  const quickKinds: Array<[NodeKind, string]> = isInControlTemplateScope(state)
    ? [
        ['tpl_prop', 'Template Prop ({tpl:...})'],
        ['tpl_resource', 'Resource Token ({res:...})'],
        ['tpl_part', 'Visual Part'],
        ['tpl_trigger', 'Visual State Trigger'],
        ['reroute', 'Reroute Waypoint'],
        ['portal_out', 'Portal Out (Wireless)'],
        ['portal_in', 'Portal In (Wireless)'],
        ['group', 'Group Frame']
      ]
    : [
        ['state', 'State Field'],
        ['collection', 'Collection (List)'],
        ['predicate', 'Predicate'],
        ['module_ref', 'Module Ref (Cross-Graph)'],
        ['app_preview', 'Live App View Preview'],
        ['template_preview', 'Control Template Preview'],
        ['reroute', 'Reroute Waypoint'],
        ['portal_out', 'Portal Out (Wireless)'],
        ['portal_in', 'Portal In (Wireless)'],
        ['list', 'List View'],
        ['table', 'Data Table'],
        ['group', 'Group Frame']
      ];
  quickKinds.forEach(([k, label]) => {
    items.push(`<button type="button" class="ctx-item" data-ctx-add="${k}">+ ${label}</button>`);
  });
  if (hasSel) {
    items.push(`<div class="ctx-sep"></div>`);
    if (targetNode && state.selectedNodeIds.size === 1) {
      items.push(`<button type="button" class="ctx-item" data-ctx="bypass">⤨ Bypass &amp; Heal Wires <span class="ctx-kbd">⌥⌫</span></button>`);
    }
    items.push(`<button type="button" class="ctx-item danger" data-ctx="del">Delete Selected</button>`);
  }

  menu.innerHTML = items.join('');

  const closePopover = () => {
    try {
      if (menu.matches(':popover-open')) menu.hidePopover();
    } catch {
      menu.style.display = 'none';
    }
  };

  menu.querySelectorAll<HTMLButtonElement>('[data-ctx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closePopover();
      switch (btn.dataset.ctx) {
        case 'logic':
          if (targetNode) callbacks.openLogicEditor(targetNode.id);
          break;
        case 'tpl':
          if (targetNode) callbacks.openTemplateEditor(targetNode.id);
          break;
        case 'sub':
          if (targetNode) enterSubProgram(targetNode.id);
          break;
        case 'openref':
          if (targetNode && targetNode.kind === 'module_ref' && targetNode.targetModuleId) {
            openModuleTab(targetNode.targetModuleId);
          }
          break;
        case 'rename':
          if (targetNode) {
            const next = window.prompt(`Rename "${targetNode.name}":`, targetNode.name);
            if (next && next.trim() && next.trim() !== targetNode.name) {
              pushHistory(state);
              targetNode.name = next.trim();
              refreshAll({ rebuildPreview: true });
              showToast(`✎ Renamed to "${targetNode.name}"`);
            }
          }
          break;
        case 'openDesign':
          if (targetNode) {
            setSelection([targetNode.id]);
            setCenterStageMode('design');
          }
          break;
        case 'toggleBp':
          if (targetNode) toggleBreakpoint(targetNode.id);
          break;
        case 'agentAsk':
          openInlineAgentBar(state, callbacks, {
            focusNodeIds: targetNode ? [targetNode.id] : Array.from(state.selectedNodeIds),
            source: 'graph-context-menu'
          });
          break;
        case 'nodeDiff':
          openGraphDiffDialog(state, callbacks, {
            initialTab: 'nodes',
            focusNodeId: targetNode?.id
          });
          break;
        case 'fitView':
          fitGraphToView(state, callbacks.renderEdges, callbacks, { selectedOnly: state.selectedNodeIds.size > 0 });
          break;
        case 'autoLayout':
          document.getElementById('autoLayoutBtn')?.click();
          break;
        case 'shortcuts':
          openKeyboardShortcutsModal('graph');
          break;
        case 'inspect':
          dockManager.focusPanel('inspector');
          break;
        case 'dup':
          duplicateSelection();
          break;
        case 'copy':
          copySelection();
          break;
        case 'cut':
          cutSelection();
          break;
        case 'paste':
          pasteClipboard(worldPos);
          break;
        case 'group':
          groupSelection();
          break;
        case 'extract':
          extractSubProgram();
          break;
        case 'selAll':
          setSelection(state.nodes.map((n) => n.id));
          break;
        case 'autoSizeSel':
          autoSizeSelection('comfortable');
          break;
        case 'matchW':
          matchSelectionSizes('width');
          break;
        case 'matchH':
          matchSelectionSizes('height');
          break;
        case 'matchBoth':
          matchSelectionSizes('both');
          break;
        case 'resetSizeSel':
          resetNodeSizesAction(true);
          break;
        case 'autoSizeAll':
          autoSizeAllNodes('comfortable');
          break;
        case 'autoSizeCompact':
          autoSizeAllNodes('compact');
          break;
        case 'autoSizeExpanded':
          autoSizeAllNodes('expanded');
          break;
        case 'autoFitGroups':
          autoFitGroupsAction();
          break;
        case 'resetSizeAll':
          resetNodeSizesAction(false);
          break;
        case 'toggleAutoSizeLayout':
          toggleAutoSizeOnLayout();
          break;
        case 'exportDiagram':
          openDiagramExportDialog(state);
          break;
        case 'bypass':
          if (targetNode) healBypassNode(targetNode.id);
          break;
        case 'del':
          deleteSelection();
          break;
      }
    });
  });

  menu.querySelectorAll<HTMLButtonElement>('[data-ctx-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closePopover();
      addNodeAt(btn.dataset.ctxAdd as NodeKind, worldPos);
    });
  });

  try {
    menu.showPopover();
  } catch {
    menu.style.display = 'block';
  }
  positionFloatingMenu(menu, clientX, clientY);
}

function loadSpecGraph(
  graph: SpecGraph,
  resetHistory = true,
  historyMeta?: { label?: string; category?: 'refactor' | 'edit' | 'lui' | 'lean4' | 'layout' | 'ai'; domain?: 'graph' | 'lui' | 'lean4' | 'cross' }
): void {
  state.navStack = [];
  state.editingTemplate = null;
  if (resetHistory) clearHistory(state);
  else pushHistory(state, historyMeta?.label, historyMeta?.category, historyMeta?.domain);
  state.appTitle = graph.title || 'GeneratedApp';
  state.nodes = cloneGraph(graph.nodes);
  state.edges = cloneGraph(graph.edges);
  state.selectedNodeIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
  state.selectedEdgeId = null;
  state.leanProof.status = 'idle';
  state.leanProof.diagnostics = [];
  state.leanProof.durationMs = null;
  state.leanProof.lastProvedCode = null;
  cancelWiring(state, callbacks);
  syncRuntimeStateSchema(state, true);
  if (resetHistory) {
    resetScmForLoadedGraph(state, 'loaded snapshot');
  }
  refreshAll({ rebuildPreview: true });
  requestAnimationFrame(() => fitGraphToView(state, callbacks.renderEdges, callbacks));
}

function loadPreset(key: PresetKey): void {
  const modMap: Record<PresetKey, string> = {
    counter: 'mod_counter',
    cart: 'mod_cart',
    form: 'mod_form',
    tasks: 'mod_tasks',
    inventory: 'mod_inventory',
    design_system: 'mod_design_portal',
    hacker_news: 'mod_hacker_news',
    access_crm: 'mod_access_crm',
    firebase_board: 'mod_firebase_board',
    lean_workbench: 'mod_lean_workbench',
    templated_kit: 'mod_templated_kit',
    verified_templates: 'mod_verified_templates',
    custom_logic: 'mod_custom_logic',
    workspace_ide: 'mod_workspace_ide',
    nav_dashboard: 'mod_nav_dashboard',
    di_simple: 'mod_di_simple',
    clean_arch_orm: 'mod_clean_arch_orm',
    di_node_graph_studio: 'mod_di_node_graph_studio',
    di_modular_subprograms: 'mod_di_modular_subprograms',
    canvas_2d_studio: 'mod_canvas_2d_studio',
    webgl_3d_studio: 'mod_webgl_3d_studio',
    draw_ctx_program_studio: 'mod_draw_ctx_program_studio',
    procedural_3d_assembly: 'mod_procedural_3d_assembly',
    hybrid_2d_3d_cad_hud: 'mod_hybrid_2d_3d_cad_hud',
    rich_doc_editor: 'mod_rich_doc_editor',
    contract_report_builder: 'mod_contract_report_builder',
    rich_doc_node_graph: 'mod_rich_doc_node_graph',
    rich_doc_subprograms: 'mod_rich_doc_subprograms',
    audio_dsp_studio: 'mod_audio_dsp_studio',
    video_frame_dsp_studio: 'mod_video_frame_dsp_studio',
    office_ribbon_word: 'mod_office_ribbon_word',
    office_ribbon_spreadsheet: 'mod_office_ribbon_spreadsheet',
    enterprise_reporting_studio: 'mod_enterprise_reporting_studio',
    provable_forms_wizard: 'mod_provable_forms_wizard',
    office_suite_publisher: 'mod_office_suite_publisher',
    physics_engine_studio: 'mod_physics_engine_studio',
    atomic_primitives_showcase: 'mod_atomic_primitives_showcase',
    custom_relational_db_studio: 'mod_custom_relational_db_studio',
    custom_document_nosql_studio: 'mod_custom_document_nosql_studio',
    atomic_block_factory_studio: 'mod_atomic_block_factory_studio',
    dcs_process_plant_studio: 'mod_dcs_process_plant_studio',
    scada_power_water_telemetry: 'mod_scada_power_water_telemetry',
    shader_webgpu_ui_pipeline_studio: 'mod_shader_webgpu_ui_pipeline_studio',
    shader_compute_physics_lab: 'mod_shader_compute_physics_lab',
    matrix_engine_gpu_studio: 'mod_matrix_engine_gpu_studio',
    dynsys_flight_control_studio: 'mod_dynsys_flight_control_studio',
    vector_design_saas_studio: 'mod_vector_design_saas_studio',
    design_component_kit_studio: 'mod_design_component_kit_studio',
    os_hardware_mobile_studio: 'mod_os_hardware_mobile_studio',
    framework_ux_studio: 'mod_framework_ux_studio',
    e2e_ecommerce_checkout_testing: 'mod_e2e_ecommerce_checkout_testing',
    e2e_auth_rbac_security_testing: 'mod_e2e_auth_rbac_security_testing',
    appium_mobile_banking_testing: 'mod_appium_mobile_banking_testing',
    visual_diff_design_system_testing: 'mod_visual_diff_design_system_testing',
    lean_proof_driven_testing_lab: 'mod_lean_proof_driven_testing_lab',
    llvm_ir_compiler_workbench: 'mod_llvm_ir_compiler_workbench',
    llvm_ir_wasm_native_kernel: 'mod_llvm_ir_wasm_native_kernel',
    math_proof_workbench: 'mod_math_proof_workbench',
    osprey_verified_math_lab: 'mod_osprey_verified_math_lab',
    ir_to_lean_ownership_verifier: 'mod_ir_to_lean_ownership_verifier',
    graph_ir_self_verifier: 'mod_graph_ir_self_verifier',
    llvm_alive2_translation_validation_lab: 'mod_llvm_alive2_translation_validation_lab',
    llvm_constant_time_crypto_lab: 'mod_llvm_constant_time_crypto_lab',
    llvm_ebpf_wcet_embedded_verifier: 'mod_llvm_ebpf_wcet_embedded_verifier',
    lui_language_compiler_studio: 'mod_lui_language_compiler_studio',
    lui_verified_fullstack_pipeline: 'mod_lui_verified_fullstack_pipeline'
  };
  const presetSel = document.getElementById('presetSelect') as HTMLSelectElement | null;
  if (presetSel) presetSel.value = key;
  state.presetKey = key;
  syncSamplePickerLabel();

  if (state.solutionClosed) {
    const preset = clonePreset(key);
    const slnName = sanitizeIdent(preset.title || preset.label, 'SampleWorkspace');
    const sln = createBlankSolution(slnName, `Sample workspace for ${preset.label}`);
    const projId = uid('proj');
    sln.projects.push({
      id: projId,
      name: `${slnName}App`,
      namespace: slnName,
      description: `Loaded sample: ${preset.label}`,
      color: '#3b82f6',
      references: [],
      folders: ['Samples'],
      modules: []
    });
    const mod = createModuleFromGraph(sln, projId, slnName, 'screen', 'Samples', preset);
    sln.activeModuleId = mod?.id ?? '';
    sln.entryModuleId = mod?.id ?? '';
    loadSolution(sln);
    state.presetKey = key;
    syncSamplePickerLabel();
    return;
  }

  const existing = findModuleInSolution(state.solution, modMap[key]);
  if (existing) {
    openModuleTab(existing.module.id);
    state.presetKey = key;
    syncSamplePickerLabel();
    return;
  }
  const preset = clonePreset(key);
  if (state.openTabs.length === 0) {
    const firstProj = state.solution.projects[0];
    if (firstProj) {
      const mod = createModuleFromGraph(
        state.solution,
        firstProj.id,
        sanitizeIdent(preset.title || key, 'SampleView'),
        'screen',
        'Samples',
        preset
      );
      if (mod) {
        openModuleTab(mod.id);
        state.presetKey = key;
        syncSamplePickerLabel();
        return;
      }
    } else {
      state.solutionClosed = true;
      loadPreset(key);
      return;
    }
  }
  loadSpecGraph(preset, true);
}

function bootstrap(): void {
  ensureCrossOriginIsolation();
  hydrateStaticStudioIcons(document);
  const previewStyle = document.createElement('style');
  previewStyle.textContent = COMPACT_VIEW_CSS;
  document.head.appendChild(previewStyle);
  dockManager = new DockManager(() => {
    requestAnimationFrame(() => callbacks.renderEdges());
  });
  logicEditor = new LogicEditorController();
  solutionExplorer = new SolutionExplorerController(state, callbacks);
  const templatesDialog = initTemplatesDialog(state, callbacks);
  const searchDialog = initSearchDialog(state, callbacks, dockManager);

  initCanvasEvents(state, callbacks);
  initMcpPanel(state, callbacks, (mcpGraph) => loadSpecGraph(mcpGraph, false));
  initRuntimeMonitor(state, callbacks);
  initDebuggerPanel(state, callbacks);
  initTerminalPanel(state, callbacks);
  initMultiPreviewBar(state, callbacks);
  configureTestingStudioBridge({
    onOpenAsTestGraph: (title, suite) => {
      const testGraph = testSuiteToSpecGraph(suite);
      const targetProj = state.solution.projects[0];
      if (targetProj) {
        const newMod = createModuleFromGraph(state.solution, targetProj.id, title, 'screen', 'Tests', testGraph);
        if (newMod) {
          openModuleTab(newMod.id);
          setCenterStageMode('graph');
          solutionExplorer?.render();
          showToast(`Opened Atomic Test Node Graph '${newMod.name}' (${testGraph.nodes.length} nodes)`);
        }
      }
    },
    onWriteFilesToVfs: (prefix, files) => writeFilesToTerminalVfs(prefix, files)
  });
  initPreviewUiInspector(state, callbacks);

  // Probe both Browser WASM and Local Native Lean 4 backends
  void probeLeanBackends().then((st) => {
    state.leanProof.wasmAvailable = st.wasmAvailable;
    state.leanProof.wasmVersion = st.wasmVersion;
    state.leanProof.nativeAvailable = st.nativeAvailable;
    state.leanProof.nativeVersion = st.nativeVersion;
    if (st.wasmAvailable) {
      state.leanProof.backend = 'wasm';
      state.leanProof.available = true;
      state.leanProof.leanVersion = st.wasmVersion;
    } else if (st.nativeAvailable) {
      state.leanProof.backend = 'native';
      state.leanProof.available = true;
      state.leanProof.leanVersion = st.nativeVersion;
    } else {
      state.leanProof.available = false;
    }
    renderVerificationUI(state, callbacks);
  });

  const leanBackendSelect = getRequiredEl<HTMLSelectElement>('leanBackendSelect');
  leanBackendSelect.addEventListener('click', (e) => e.stopPropagation());
  leanBackendSelect.addEventListener('change', (e) => {
    e.stopPropagation();
    const mode = leanBackendSelect.value as LeanBackendMode;
    state.leanProof.backend = mode;
    state.leanProof.status = 'idle';
    state.leanProof.progress = null;
    state.leanProof.diagnostics = [];
    state.leanProof.durationMs = null;
    state.leanProof.available = mode === 'wasm' ? state.leanProof.wasmAvailable : state.leanProof.nativeAvailable;
    state.leanProof.leanVersion = mode === 'wasm' ? state.leanProof.wasmVersion : state.leanProof.nativeVersion;
    renderVerificationUI(state, callbacks);
    showToast(`Switched Lean 4 backend to ${mode === 'wasm' ? 'WASM (Browser)' : 'Native (Local)'}`);
  });

  getRequiredEl('verifySolutionBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    verifyEntireSolution();
  });

  // Layout Preset selector
  getRequiredEl<HTMLSelectElement>('layoutPresetSelect').addEventListener('change', (e) => {
    const preset = (e.target as HTMLSelectElement).value as DockPresetKey;
    dockManager.applyPreset(preset);
    showToast(`Applied layout: ${preset}`);
  });

  // Editable app title
  const appTitleInput = getRequiredEl<HTMLInputElement>('appTitleInput');
  let titleRecorded = false;
  appTitleInput.addEventListener('focus', () => {
    titleRecorded = false;
  });
  appTitleInput.addEventListener('input', () => {
    if (!titleRecorded) {
      pushHistory(state);
      titleRecorded = true;
    }
    state.appTitle = appTitleInput.value.trim() || 'GeneratedApp';
    refreshAll({ rebuildPreview: false, skipInspector: true });
  });

  // Preset selector (synced hidden <select> + visual searchable Sample Picker button)
  const presetSelect = getRequiredEl<HTMLSelectElement>('presetSelect');
  presetSelect.addEventListener('change', () => {
    const key = presetSelect.value as PresetKey;
    loadPreset(key);
    showToast(`Opened module: ${PRESETS[key].title}`);
  });
  document.getElementById('samplePickerBtn')?.addEventListener('click', () => openSampleSelector());
  document.getElementById('closeAllTabsBtn')?.addEventListener('click', () => closeAllTabs());

  // Templates, Search, Workflow Tab, Center Split, Maximize & Light/Dark Theme Toggle
  getRequiredEl('templatesBtn').addEventListener('click', () => templatesDialog.open());
  getRequiredEl('paletteTemplatesBtn').addEventListener('click', () => templatesDialog.open());
  getRequiredEl('searchNodesBtn').addEventListener('click', () => searchDialog.open());
  document.getElementById('topbarAgentBtn')?.addEventListener('click', () => {
    openInlineAgentBar(state, callbacks, { source: 'topbar' });
  });
  document.getElementById('topbarBranchPill')?.addEventListener('click', () => {
    dockManager.focusPanel('scm');
    renderScmPanel(state, callbacks);
  });
  window.addEventListener('leanui:open-visual-diff', (ev) => {
    const detail = (ev as CustomEvent<{ proposalId?: string }>).detail;
    openGraphDiffDialog(state, callbacks, { proposalId: detail?.proposalId });
  });
  window.addEventListener('leanui:open-inline-agent', (ev) => {
    const detail = (ev as CustomEvent<{ initialPrompt?: string; autoRun?: boolean; focusNodeIds?: string[]; source?: string }>).detail;
    openInlineAgentBar(state, callbacks, detail || {});
  });
  window.addEventListener('leanui:handoff-agent-workbench', (ev) => {
    const detail = (ev as CustomEvent<{ prompt?: string }>).detail;
    dockManager.focusPanel('mcp');
    requestAnimationFrame(() => {
      const ta = document.getElementById('agentPromptInput') as HTMLTextAreaElement | null;
      if (ta && detail?.prompt) {
        ta.value = detail.prompt;
        ta.focus();
      }
    });
  });
  getRequiredEl('openWorkflowTabBtn').addEventListener('click', () => setCenterStageMode('stages'));
  document.getElementById('stageGraphBtn')?.addEventListener('click', () => setCenterStageMode('graph'));
  document.getElementById('stageDesignSplitBtn')?.addEventListener('click', () => setCenterStageMode('design_split'));
  document.getElementById('stageDesignBtn')?.addEventListener('click', () => setCenterStageMode('design'));
  document.getElementById('stageLuiSplitBtn')?.addEventListener('click', () => setCenterStageMode('lui_split'));
  document.getElementById('stageVectorBtn')?.addEventListener('click', () => setCenterStageMode('vector'));
  document.getElementById('stageRasterBtn')?.addEventListener('click', () => setCenterStageMode('raster'));
  document.getElementById('stageCadBtn')?.addEventListener('click', () => setCenterStageMode('cad'));
  document.getElementById('stagePdfBtn')?.addEventListener('click', () => setCenterStageMode('pdf'));
  document.getElementById('stageMarkdownBtn')?.addEventListener('click', () => setCenterStageMode('markdown'));
  document.getElementById('stageExcelBtn')?.addEventListener('click', () => setCenterStageMode('excel'));
  document.getElementById('stageHtmlBtn')?.addEventListener('click', () => setCenterStageMode('html'));
  document.getElementById('stageVisioBtn')?.addEventListener('click', () => setCenterStageMode('visio'));
  document.getElementById('stageCodeBtn')?.addEventListener('click', () => setCenterStageMode('code'));
  loadDocSplitPrefs(state);
  loadCodegenConfig(state);
  initDocSplitResizer(state, callbacks);
  document.getElementById('openExportWizardBtn')?.addEventListener('click', () => {
    document.getElementById('exportMenu')?.classList.remove('open');
    openExportWizardModal(state, callbacks, state.activeCodeTarget);
  });
  document.getElementById('exportAllTargetsZipBtn')?.addEventListener('click', () => {
    document.getElementById('exportMenu')?.classList.remove('open');
    downloadExportAllZip(state, [...ALL_CODE_TARGETS], 'module');
  });

  const openInterop = (opts: OpenDesignInteropOptions = {}) => {
    openDesignInteropDialog(
      state,
      {
        studioCallbacks: callbacks,
        onLoadImportedGraph: (result, destination) => {
          if (destination === 'replace') {
            loadSpecGraph(result.graph, false);
            setCenterStageMode('design_split');
            showToast(result.summary);
            return;
          }
          const targetProject = state.solution.projects[0];
          if (!targetProject) {
            loadSpecGraph(result.graph, false);
            setCenterStageMode('design_split');
            showToast(result.summary);
            return;
          }
          const itemsToAdd =
            destination === 'all_pages'
              ? result.pageGraphs
              : [{ pageName: result.stats.importedPageName || result.graph.title, graph: result.graph }];
          let lastModId = '';
          for (const item of itemsToAdd) {
            const modId = `mod_imp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            const modName = sanitizeIdent(item.pageName || item.graph.title || 'ImportedDesign', 'ImportedDesign');
            targetProject.modules.push({
              id: modId,
              projectId: targetProject.id,
              name: modName,
              kind: 'screen',
              folder: 'Views',
              tags: ['imported', result.format],
              description: `Imported from ${result.format} (${result.document.fileName})`,
              graph: item.graph
            });
            lastModId = modId;
          }
          if (lastModId) {
            openModuleTab(lastModId);
            setCenterStageMode('design_split');
          }
          solutionExplorer?.render();
          showToast(
            destination === 'all_pages'
              ? `Imported ${itemsToAdd.length} page(s) from ${result.document.fileName} into Solution`
              : result.summary
          );
        }
      },
      opts
    );
  };

  document.getElementById('openDesignInteropBtn')?.addEventListener('click', () => {
    document.getElementById('exportMenu')?.classList.remove('open');
    openInterop({ initialTab: 'export' });
  });
  document.getElementById('importDesignFileBtn')?.addEventListener('click', () => {
    document.getElementById('exportMenu')?.classList.remove('open');
    openInterop({ initialTab: 'import' });
  });
  document.getElementById('exportFigmaBinaryBtn')?.addEventListener('click', () => {
    document.getElementById('exportMenu')?.classList.remove('open');
    downloadQuickDesignExport(state, 'figma_fig', 'module', 'Light');
  });
  document.getElementById('exportSketchArchiveBtn')?.addEventListener('click', () => {
    document.getElementById('exportMenu')?.classList.remove('open');
    downloadQuickDesignExport(state, 'sketch', 'module', 'Light');
  });
  window.addEventListener('leanui:open-design-interop', (ev) => {
    const detail = (ev as CustomEvent<OpenDesignInteropOptions>).detail || {};
    openInterop(detail);
  });
  // Global drag-and-drop for native .fig / .sketch / .figma.json files anywhere on Studio
  window.addEventListener('dragover', (e) => {
    if (e.dataTransfer?.types.includes('Files')) {
      e.preventDefault();
    }
  });
  window.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (!file || !/\.(fig|sketch|figma\.json|sketch\.json)$/i.test(file.name)) return;
    e.preventDefault();
    void file.arrayBuffer().then((buf) => {
      openInterop({ initialTab: 'import', initialFile: { name: file.name, bytes: new Uint8Array(buf) } });
    });
  });
  document.getElementById('docSplitMenuBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openDocSplitMenu(state, callbacks, e.currentTarget as HTMLElement);
  });
  window.addEventListener('leanui:refresh-doc-tabs', () => {
    renderDocumentTabs();
    renderDocSplitPane(state, callbacks);
  });
  window.addEventListener('leanui:doc-split-resized', () => {
    if (state.centerStageMode === 'design' || state.centerStageMode === 'design_split') {
      renderDesignCanvasStage(state, getDesignStageCallbacks());
    }
  });
  window.addEventListener('keydown', (e) => {
    if (state.centerStageMode === 'vector' || state.centerStageMode === 'vector_split') {
      const handled = handleVectorStageKeydown(e, state, callbacks, {
        isSplit: state.centerStageMode === 'vector_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'vector_split' ? 'vector' : 'vector_split')
      });
      if (handled) return;
    } else if (state.centerStageMode === 'raster' || state.centerStageMode === 'raster_split') {
      const handled = handleRasterStageKeydown(e, state, callbacks, {
        isSplit: state.centerStageMode === 'raster_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'raster_split' ? 'raster' : 'raster_split')
      });
      if (handled) return;
    } else if (state.centerStageMode === 'cad' || state.centerStageMode === 'cad_split') {
      const handled = handleCadStageKeydown(e, state, callbacks, {
        isSplit: state.centerStageMode === 'cad_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'cad_split' ? 'cad' : 'cad_split')
      });
      if (handled) return;
    } else if (state.centerStageMode === 'pdf' || state.centerStageMode === 'pdf_split') {
      const handled = handlePdfStageKeydown(e, state, callbacks, {
        isSplit: state.centerStageMode === 'pdf_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'pdf_split' ? 'pdf' : 'pdf_split')
      });
      if (handled) return;
    } else if (state.centerStageMode === 'markdown' || state.centerStageMode === 'markdown_split') {
      const handled = handleMarkdownStageKeydown(e, state, callbacks, {
        isSplit: state.centerStageMode === 'markdown_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'markdown_split' ? 'markdown' : 'markdown_split')
      });
      if (handled) return;
    } else if (state.centerStageMode === 'excel' || state.centerStageMode === 'excel_split') {
      const handled = handleExcelStageKeydown(e, state, callbacks, {
        isSplit: state.centerStageMode === 'excel_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'excel_split' ? 'excel' : 'excel_split')
      });
      if (handled) return;
    } else if (state.centerStageMode === 'html' || state.centerStageMode === 'html_split') {
      const handled = handleHtmlStageKeydown(e, state, callbacks, {
        isSplit: state.centerStageMode === 'html_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'html_split' ? 'html' : 'html_split')
      });
      if (handled) return;
    } else if (state.centerStageMode === 'visio' || state.centerStageMode === 'visio_split') {
      const handled = handleVisioStageKeydown(e, state, callbacks, {
        isSplit: state.centerStageMode === 'visio_split',
        onToggleSplitMode: () => setCenterStageMode(state.centerStageMode === 'visio_split' ? 'visio' : 'visio_split')
      });
      if (handled) return;
    }
  });
  window.addEventListener('leanui:open-all-outputs-split', () => {
    openAllGeneratedOutputsSplit(state, callbacks);
  });

  // Draggable Splitter for Live Graph | Design AND Graph | .lui Split Modes (Horizontal on desktop, Vertical on mobile <= 760px)
  const designSplitResizer = document.getElementById('designSplitResizer');
  const stageHostForSplit = document.querySelector<HTMLElement>('.center-stage-host');
  if (designSplitResizer && stageHostForSplit) {
    designSplitResizer.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      designSplitResizer.classList.add('dragging');
      const rect = stageHostForSplit.getBoundingClientRect();
      const isVertical = window.innerWidth <= 760;
      const isLui = stageHostForSplit.classList.contains('is-lui-split');
      const isVec = stageHostForSplit.classList.contains('is-vector-split');
      const isRst = stageHostForSplit.classList.contains('is-raster-split');
      const isCad = stageHostForSplit.classList.contains('is-cad-split');
      const isPdf = stageHostForSplit.classList.contains('is-pdf-split');
      const isMd = stageHostForSplit.classList.contains('is-markdown-split');
      const isXl = stageHostForSplit.classList.contains('is-excel-split');
      const isHtml = stageHostForSplit.classList.contains('is-html-split');
      const isVisio = stageHostForSplit.classList.contains('is-visio-split');
      const varLeft = isLui ? '--lui-split-left' : isVec ? '--vector-split-left' : isRst ? '--raster-split-left' : isCad ? '--cad-split-left' : isPdf ? '--pdf-split-left' : isMd ? '--markdown-split-left' : isXl ? '--excel-split-left' : isHtml ? '--html-split-left' : isVisio ? '--visio-split-left' : '--vd-split-left';
      const varTop = isLui ? '--lui-split-top' : '--vd-split-top';
      const onMove = (me: PointerEvent) => {
        if (isVertical) {
          if (rect.height <= 0) return;
          const pct = Math.max(24, Math.min(76, ((me.clientY - rect.top) / rect.height) * 100));
          stageHostForSplit.style.setProperty(varTop, `${pct.toFixed(1)}%`);
        } else {
          if (rect.width <= 0) return;
          const pct = Math.max(20, Math.min(78, ((me.clientX - rect.left) / rect.width) * 100));
          stageHostForSplit.style.setProperty(varLeft, `${pct.toFixed(1)}%`);
        }
        callbacks.renderEdges();
      };
      const onUp = () => {
        designSplitResizer.classList.remove('dragging');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        callbacks.renderEdges();
        notifyIdeStateDirty('split_resizer');
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
    designSplitResizer.addEventListener('dblclick', () => {
      const studioSplitMap: Array<[string, string]> = [
        ['is-vector-split', '--vector-split-left'],
        ['is-raster-split', '--raster-split-left'],
        ['is-cad-split', '--cad-split-left'],
        ['is-pdf-split', '--pdf-split-left'],
        ['is-markdown-split', '--markdown-split-left'],
        ['is-excel-split', '--excel-split-left'],
        ['is-html-split', '--html-split-left'],
        ['is-visio-split', '--visio-split-left']
      ];
      const matchedStudio = studioSplitMap.find(([cls]) => stageHostForSplit.classList.contains(cls));
      if (matchedStudio) {
        stageHostForSplit.style.setProperty(matchedStudio[1], '36%');
      } else {
        const isLui = stageHostForSplit.classList.contains('is-lui-split');
        stageHostForSplit.style.setProperty(isLui ? '--lui-split-left' : '--vd-split-left', isLui ? '38%' : '50%');
        stageHostForSplit.style.setProperty(isLui ? '--lui-split-top' : '--vd-split-top', isLui ? '40%' : '50%');
      }
      callbacks.renderEdges();
      notifyIdeStateDirty('split_resizer');
    });
  }
  document.getElementById('stageAppFlowBtn')?.addEventListener('click', () => setCenterStageMode('appflow'));
  document.getElementById('stageExplodeBtn')?.addEventListener('click', () => setCenterStageMode('explode'));
  document.getElementById('stageOrbit3dBtn')?.addEventListener('click', () => setCenterStageMode('orbit3d'));
  document.getElementById('stageMultiBtn')?.addEventListener('click', () => setCenterStageMode('multi'));
  document.getElementById('stageScratchpadBtn')?.addEventListener('click', () => setCenterStageMode('scratchpad'));
  document.getElementById('stageProtoBtn')?.addEventListener('click', () => setCenterStageMode('prototype'));
  document.getElementById('splitCenterBtn')?.addEventListener('click', () => {
    const opened = dockManager.toggleCenterSplit('code');
    showToast(opened ? 'Opened side-by-side Center Split pane' : 'Closed Center Split pane');
  });
  document.getElementById('maximizeCenterBtn')?.addEventListener('click', () => {
    const maxed = dockManager.toggleMaximizeCenter();
    showToast(maxed ? 'Maximized canvas stage (click ⤢ to restore)' : 'Restored docked IDE panels');
  });

  // Light / Dark / System Theme Toggle (follows modern-web-guidance `dark-mode-toggle`)
  const colorSchemeMeta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const darkMql = window.matchMedia('(prefers-color-scheme: dark)');
  const getSystemScheme = (): 'light' | 'dark' => (darkMql.matches ? 'dark' : 'light');
  const getStoredScheme = (): 'light' | 'dark' | null => {
    try {
      const v = localStorage.getItem('color-scheme');
      return v === 'light' || v === 'dark' ? v : null;
    } catch {
      return null;
    }
  };
  const applySchemeMeta = (stored: 'light' | 'dark' | null) => {
    const resolved: 'light' | 'dark' = stored ?? getSystemScheme();
    if (colorSchemeMeta) colorSchemeMeta.content = stored ?? 'light dark';
    document.documentElement.dataset.theme = resolved;
    requestAnimationFrame(() => {
      callbacks.renderNodes();
      renderPreviewStructure(state, callbacks);
      syncDesignCanvasIfVisible();
      if (state.centerStageMode === 'spatial_canvas') renderSpatialCanvasStage(state, callbacks);
      if (state.centerStageMode === 'testing') renderTestingStudioStage(state, callbacks);
      if (state.docSplit.orientation !== 'none') renderDocSplitPane(state, callbacks);
    });
  };
  // Initialize dataset.theme immediately on startup so canvas/SVG/testing renderers match Light/Dark mode
  document.documentElement.dataset.theme = getStoredScheme() ?? getSystemScheme();

  // Keep #presetSelect & sample picker counts dynamically synced with PRESET_LIST (all 66 presets)
  const dynPresetSel = document.getElementById('presetSelect') as HTMLSelectElement | null;
  if (dynPresetSel) {
    const existingVals = new Set(Array.from(dynPresetSel.options).map((o) => o.value));
    for (const p of PRESET_LIST) {
      if (!existingVals.has(p.key)) {
        const opt = document.createElement('option');
        opt.value = p.key;
        opt.textContent = p.label;
        dynPresetSel.appendChild(opt);
      }
    }
  }
  const sampleCountEl = document.querySelector('#samplePickerBtn .sample-picker-count');
  if (sampleCountEl) sampleCountEl.textContent = String(PRESET_LIST.length);
  const samplePickerBtnEl = document.getElementById('samplePickerBtn');
  if (samplePickerBtnEl) samplePickerBtnEl.title = `Browse & Search All ${PRESET_LIST.length} Verified Samples`;
  const browseSamplesMenuEl = document.getElementById('browseSamplesMenuBtn');
  if (browseSamplesMenuEl) browseSamplesMenuEl.innerHTML = `<span class="dot" style="background:var(--signal-focus)"></span>📚 Browse Samples (${PRESET_LIST.length})…`;

  document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
    const system = getSystemScheme();
    const rendered = getStoredScheme() ?? system;
    const target: 'light' | 'dark' = rendered === 'dark' ? 'light' : 'dark';
    const nextStored = target === system ? null : target;
    try {
      if (nextStored) localStorage.setItem('color-scheme', nextStored);
      else localStorage.removeItem('color-scheme');
    } catch {
      // storage blocked — still apply in-memory via meta
    }
    applySchemeMeta(nextStored);
    notifyIdeStateDirty('theme');
    showToast(nextStored ? `Theme: ${nextStored === 'light' ? 'Light' : 'Dark'} mode` : `Theme: System (${system})`);
  });

  window.addEventListener('storage', (e) => {
    if (e.key === 'color-scheme') {
      applySchemeMeta(getStoredScheme());
    }
  });
  darkMql.addEventListener('change', () => {
    // Sync dataset.theme & re-render canvases when OS theme changes (never delete a stored manual override!)
    applySchemeMeta(getStoredScheme());
  });

  // High-Contrast WCAG AAA Studio Theme Toggle & Density Presets
  const contrastBtn = document.getElementById('contrastToggleBtn') as HTMLButtonElement | null;
  const applyContrast = (aaa: boolean) => {
    if (aaa) document.documentElement.setAttribute('data-contrast', 'aaa');
    else document.documentElement.removeAttribute('data-contrast');
    contrastBtn?.setAttribute('aria-pressed', String(aaa));
    contrastBtn?.classList.toggle('active', aaa);
    try {
      localStorage.setItem('leanui-contrast', aaa ? 'aaa' : 'standard');
    } catch {}
  };
  try {
    if (localStorage.getItem('leanui-contrast') === 'aaa') applyContrast(true);
  } catch {}
  contrastBtn?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-contrast') !== 'aaa';
    applyContrast(next);
    notifyIdeStateDirty('contrast');
    showToast(next ? 'High Contrast WCAG AAA Studio mode enabled' : 'Standard contrast mode restored');
  });

  const densitySel = document.getElementById('densitySelect') as HTMLSelectElement | null;
  const applyDensity = (d: string) => {
    document.documentElement.setAttribute('data-density', d);
    if (densitySel) densitySel.value = d;
    try {
      localStorage.setItem('leanui-density', d);
    } catch {}
  };
  try {
    const savedD = localStorage.getItem('leanui-density');
    if (savedD === 'compact' || savedD === 'comfortable' || savedD === 'touch') applyDensity(savedD);
  } catch {}
  densitySel?.addEventListener('change', () => {
    applyDensity(densitySel.value);
    notifyIdeStateDirty('density');
    showToast(`UI Density: ${densitySel.value}`);
  });

  // Main Preview Viewport Switcher (Desktop / Tablet / Mobile)
  const previewFrame = document.querySelector<HTMLElement>('.preview-browser-frame');
  const applyPreviewViewport = (vp: 'desktop' | 'tablet' | 'mobile') => {
    document.querySelectorAll<HTMLButtonElement>('[data-preview-vp]').forEach((b) => {
      b.classList.toggle('active', (b.dataset.previewVp || 'desktop') === vp);
    });
    if (previewFrame) {
      previewFrame.classList.remove('vp-tablet', 'vp-mobile');
      if (vp === 'tablet') previewFrame.classList.add('vp-tablet');
      else if (vp === 'mobile') previewFrame.classList.add('vp-mobile');
    }
  };
  document.querySelectorAll<HTMLButtonElement>('[data-preview-vp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.previewVp || 'desktop';
      const vp: 'desktop' | 'tablet' | 'mobile' = raw === 'tablet' || raw === 'mobile' ? raw : 'desktop';
      applyPreviewViewport(vp);
      notifyIdeStateDirty('preview_viewport');
      showToast(`Preview viewport: ${vp}`);
    });
  });

  // Preview Locale Switcher
  const previewLocaleSel = document.getElementById('previewLocaleSelect') as HTMLSelectElement | null;
  previewLocaleSel?.addEventListener('change', () => {
    state.previewLocale = previewLocaleSel.value;
    renderPreviewStructure(state, callbacks);
    notifyIdeStateDirty('preview_locale');
    showToast(`Switched preview locale to ${state.previewLocale.toUpperCase()}`);
  });

  // Floating Selection Action Bar buttons
  getRequiredEl('selBarDup').addEventListener('click', duplicateSelection);
  getRequiredEl('selBarGroup').addEventListener('click', groupSelection);
  getRequiredEl('selBarExtract').addEventListener('click', extractSubProgram);
  document.getElementById('selBarAutoSize')?.addEventListener('click', () => autoSizeSelection('comfortable'));
  document.querySelectorAll<HTMLButtonElement>('[data-bar-match]').forEach((b) => {
    b.addEventListener('click', () =>
      matchSelectionSizes(b.dataset.barMatch as 'width' | 'height' | 'both')
    );
  });
  getRequiredEl('selBarDel').addEventListener('click', deleteSelection);
  document.getElementById('autoSizeAllBtn')?.addEventListener('click', () => autoSizeAllNodes('comfortable'));
  document.getElementById('exportDiagramHudBtn')?.addEventListener('click', () => openDiagramExportDialog(state));
  document.querySelectorAll<HTMLButtonElement>('[data-bar-align]').forEach((b) => {
    b.addEventListener('click', () => alignSelection(b.dataset.barAlign as AlignmentKind));
  });
  document.querySelectorAll<HTMLButtonElement>('[data-bar-dist]').forEach((b) => {
    b.addEventListener('click', () => distributeSelection(b.dataset.barDist as 'horizontal' | 'vertical'));
  });

  // Mobile Bottom Navigation Bar (Full access to Canvas + Core Panels + All 14 Studio Panels via More sheet)
  const appShell = document.querySelector<HTMLElement>('.app-shell')!;
  const MOBILE_PRIMARY_TABS = new Set(['canvas', 'palette', 'inspector', 'preview', 'explorer']);
  const setMobileTab = (tab: StudioState['mobileTab']) => {
    const legacyCodeTarget =
      tab === 'lean' || tab === 'html' || tab === 'tsx' || tab === 'uno' || tab === 'ferro'
        ? tab
        : null;
    const effectiveTab: StudioState['mobileTab'] = legacyCodeTarget ? 'code' : tab;
    if (legacyCodeTarget) {
      state.activeCodeTarget = legacyCodeTarget;
      renderCodePanels(state, callbacks);
    }
    state.mobileTab = effectiveTab;
    appShell.dataset.mobileTab = effectiveTab;
    const isSecondary = !MOBILE_PRIMARY_TABS.has(effectiveTab);
    document.querySelectorAll<HTMLButtonElement>('[data-mobile-panel]').forEach((b) => {
      const key = b.dataset.mobilePanel || '';
      const isAct = key === effectiveTab || (key === 'more' && isSecondary);
      b.classList.toggle('active', isAct);
      if (isAct) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    if (effectiveTab === 'canvas') {
      requestAnimationFrame(() => {
        callbacks.renderEdges();
        if (state.centerStageMode === 'design' || state.centerStageMode === 'design_split') {
          renderDesignCanvasStage(state, getDesignStageCallbacks());
        }
      });
    } else {
      if ((effectiveTab === 'console' || effectiveTab === 'debug' || effectiveTab === 'terminal') && dockManager.layout.zones.bottom.collapsed) {
        dockManager.toggleZoneCollapse('bottom');
      }
      dockManager.focusPanel(effectiveTab as DockPanelId, { promoteFromSplit: true });
      if (effectiveTab === 'preview') {
        syncMultiPreviewHost(state, callbacks);
      }
    }
  };

  document.querySelectorAll<HTMLButtonElement>('[data-mobile-panel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.mobilePanel;
      if (target === 'more') {
        openAnchoredToolbarMenu(
          btn,
          [
            { kind: 'heading', label: 'Generated Code & Export (44 Targets)' },
            { id: 'mob_code', icon: 'λ', label: 'Generated Code Output (44 Targets)', checked: state.mobileTab === 'code', onSelect: () => setMobileTab('code') },
            { id: 'mob_export_wizard', icon: '⚙', label: 'Multi-Target Export Wizard (44)…', onSelect: () => openExportWizardModal(state, callbacks) },
            { id: 'mob_samples', icon: '◈', label: 'Sample Gallery (50 Samples)…', onSelect: () => openSampleSelector() },
            { kind: 'separator' },
            { kind: 'heading', label: 'Verification & Debugging' },
            { id: 'mob_console', icon: '▤', label: 'Verification Console', checked: state.mobileTab === 'console', onSelect: () => setMobileTab('console') },
            { id: 'mob_terminal', icon: '>_', label: 'Integrated Terminal (CLI & VFS)', checked: state.mobileTab === 'terminal', onSelect: () => setMobileTab('terminal') },
            { id: 'mob_testing_studio', icon: '🧪', label: 'Automated Testing Studio (Visual · E2E)', checked: state.centerStageMode === 'testing' && state.mobileTab === 'canvas', onSelect: () => { setCenterStageMode('testing'); setMobileTab('canvas'); } },
            { id: 'mob_debug', icon: '⌖', label: 'Omnidirectional Debugger', checked: state.mobileTab === 'debug', onSelect: () => setMobileTab('debug') },
            { id: 'mob_proofs', icon: '✓', label: 'Formal Proofs & Visualizer', checked: state.mobileTab === 'proofs', onSelect: () => setMobileTab('proofs') },
            { id: 'mob_monitor', icon: '⏱', label: 'State & Invariant Timeline', checked: state.mobileTab === 'monitor', onSelect: () => setMobileTab('monitor') },
            { kind: 'separator' },
            { kind: 'heading', label: 'AI, Source Control & Diff' },
            { id: 'mob_inline_agent', icon: '✨', label: 'Inline Agent Bar (⌘I)', onSelect: () => openInlineAgentBar(state, callbacks, { source: 'mobile-menu' }) },
            { id: 'mob_scm', icon: 'ico:gitBranch', label: 'Source Control & Changes', checked: state.mobileTab === 'scm', onSelect: () => setMobileTab('scm') },
            { id: 'mob_navigate', icon: 'ico:search', label: 'Symbols, Search & Refactor', checked: state.mobileTab === 'navigate', onSelect: () => setMobileTab('navigate') },
            { id: 'mob_profiler', icon: 'ico:timeline', label: 'Instruments, Schemes & Metrics', checked: state.mobileTab === 'profiler', onSelect: () => setMobileTab('profiler') },
            { id: 'mob_vdiff', icon: 'ico:gitCompare', label: 'Visual Graph & Code Diff…', onSelect: () => openGraphDiffDialog(state, callbacks) },
            { id: 'mob_mcp', icon: '🤖', label: 'AI Agent & MCP Workbench', checked: state.mobileTab === 'mcp', onSelect: () => setMobileTab('mcp') }
          ],
          'Studio Panels'
        );
        return;
      }
      setMobileTab(target as StudioState['mobileTab']);
    });
  });

  // Keep mobile Stage label synced & re-adapt Design rails on orientation/viewport resize
  let mobileResizeRaf = 0;
  window.addEventListener('resize', () => {
    if (mobileResizeRaf) cancelAnimationFrame(mobileResizeRaf);
    mobileResizeRaf = requestAnimationFrame(() => {
      mobileResizeRaf = 0;
      if (state.centerStageMode === 'design' || state.centerStageMode === 'design_split') {
        renderDesignCanvasStage(state, getDesignStageCallbacks());
      }
      callbacks.renderEdges();
    });
  });

  // On narrow viewports, start with Console collapsed so Graph Canvas gets full vertical room
  if (window.innerWidth <= 900 && !dockManager.layout.zones.bottom.collapsed) {
    dockManager.toggleZoneCollapse('bottom');
  }

  // Dropdown menus (including responsive compact Tools overflow menu)
  const quickAddBtn = getRequiredEl('quickAddBtn');
  const quickAddMenu = getRequiredEl('quickAddMenu');
  const panelsMenuBtn = document.getElementById('panelsMenuBtn');
  const panelsMenu = document.getElementById('panelsMenu');
  const exportMenuBtn = getRequiredEl('exportMenuBtn');
  const exportMenu = getRequiredEl('exportMenu');
  const mobileToolsBtn = document.getElementById('mobileToolsBtn');
  const mobileToolsMenu = document.getElementById('mobileToolsMenu');

  const closeMenus = () => {
    quickAddMenu.classList.remove('open');
    quickAddBtn.setAttribute('aria-expanded', 'false');
    panelsMenu?.classList.remove('open');
    panelsMenuBtn?.setAttribute('aria-expanded', 'false');
    exportMenu.classList.remove('open');
    exportMenuBtn.setAttribute('aria-expanded', 'false');
    mobileToolsMenu?.classList.remove('open');
    mobileToolsBtn?.setAttribute('aria-expanded', 'false');
  };

  panelsMenuBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    quickAddMenu.classList.remove('open');
    exportMenu.classList.remove('open');
    mobileToolsMenu?.classList.remove('open');
    const open = panelsMenu?.classList.toggle('open') ?? false;
    panelsMenuBtn.setAttribute('aria-expanded', String(open));
  });

  panelsMenu?.querySelectorAll<HTMLButtonElement>('[data-focus-panel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeMenus();
      const pid = btn.dataset.focusPanel as DockPanelId;
      dockManager.focusPanel(pid);
    });
  });
  panelsMenu?.querySelectorAll<HTMLButtonElement>('[data-open-code-doc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeMenus();
      const target = btn.dataset.openCodeDoc as CodeTarget;
      openCodeDocumentTab(target);
    });
  });

  document.getElementById('resetDockPanelsBtn')?.addEventListener('click', () => {
    closeMenus();
    void ideStateManager.resetLayoutToDefault({ createSafetyCheckpoint: false }).then(() => {
      showToast('↺ Reset IDE layout, splits & docks to defaults');
    });
  });

  document.getElementById('resetFullIdeStateBtn')?.addEventListener('click', () => {
    closeMenus();
    const cpNote = ideStateManager.isSafetyCheckpointEnabled()
      ? '\n\nA safety checkpoint of your current session will be saved first.'
      : '';
    if (
      !window.confirm(
        `Reset the entire LeanUI IDE (Solution, Layout, Splits, Docks, Editors, Runtime & Preferences) back to factory defaults?${cpNote}`
      )
    ) {
      return;
    }
    void ideStateManager.resetToDefaultState().then(() => {
      showToast('↺ Reset LeanUI IDE to factory default state');
    });
  });

  document.getElementById('syncGitFolderBtn')?.addEventListener('click', () => {
    closeMenus();
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    void connectAndWriteLocalFolder(state.solution);
  });

  document.getElementById('pullGitFolderBtn')?.addEventListener('click', () => {
    closeMenus();
    void pullModulesFromLocalFolder(state.solution).then((count) => {
      if (count > 0 && state.activeModuleId) {
        const cur = findModuleInSolution(state.solution, state.activeModuleId);
        if (cur) loadSpecGraph(cur.module.graph, false);
        verifyEntireSolution();
      }
    });
  });

  document.getElementById('visualDiffBtn')?.addEventListener('click', () => {
    closeMenus();
    openGraphDiffDialog(state, callbacks);
  });

  quickAddBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    exportMenu.classList.remove('open');
    exportMenuBtn.setAttribute('aria-expanded', 'false');
    mobileToolsMenu?.classList.remove('open');
    mobileToolsBtn?.setAttribute('aria-expanded', 'false');
    const open = quickAddMenu.classList.toggle('open');
    quickAddBtn.setAttribute('aria-expanded', String(open));
  });

  const exportMenuFilter = document.getElementById('exportMenuFilter') as HTMLInputElement | null;
  const applyExportMenuFilter = (rawQuery: string) => {
    const q = rawQuery.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const children = Array.from(exportMenu.children) as HTMLElement[];
    let curHeading: HTMLElement | null = null;
    let curHeadingVisibleCount = 0;

    const flushHeading = () => {
      if (curHeading) curHeading.hidden = q.length > 0 && curHeadingVisibleCount === 0;
    };

    for (const child of children) {
      if (child.classList.contains('dropdown-search-wrap')) continue;
      if (child.classList.contains('dropdown-heading')) {
        flushHeading();
        curHeading = child;
        curHeadingVisibleCount = 0;
        continue;
      }
      if (child.classList.contains('dropdown-item')) {
        const text = `${child.textContent || ''} ${curHeading?.textContent || ''}`.toLowerCase();
        const show = tokens.length === 0 || tokens.every((tok) => text.includes(tok));
        child.hidden = !show;
        if (show) curHeadingVisibleCount++;
      }
    }
    flushHeading();
  };

  exportMenuFilter?.addEventListener('click', (e) => e.stopPropagation());
  exportMenuFilter?.addEventListener('input', () => applyExportMenuFilter(exportMenuFilter.value));
  exportMenuFilter?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      exportMenuFilter.value = '';
      applyExportMenuFilter('');
      closeMenus();
    } else if (e.key === 'Enter') {
      const firstVisible = exportMenu.querySelector<HTMLButtonElement>('.dropdown-item:not([hidden])');
      if (firstVisible) {
        e.preventDefault();
        firstVisible.click();
      }
    }
  });

  exportMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    quickAddMenu.classList.remove('open');
    quickAddBtn.setAttribute('aria-expanded', 'false');
    mobileToolsMenu?.classList.remove('open');
    mobileToolsBtn?.setAttribute('aria-expanded', 'false');
    const open = exportMenu.classList.toggle('open');
    exportMenuBtn.setAttribute('aria-expanded', String(open));
    if (exportMenuFilter) {
      exportMenuFilter.value = '';
      applyExportMenuFilter('');
      if (open && window.innerWidth > 768) {
        window.requestAnimationFrame(() => exportMenuFilter.focus({ preventScroll: true }));
      }
    }
  });

  mobileToolsBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    quickAddMenu.classList.remove('open');
    quickAddBtn.setAttribute('aria-expanded', 'false');
    exportMenu.classList.remove('open');
    exportMenuBtn.setAttribute('aria-expanded', 'false');
    const open = mobileToolsMenu?.classList.toggle('open') ?? false;
    mobileToolsBtn.setAttribute('aria-expanded', String(open));
  });

  mobileToolsMenu?.querySelectorAll<HTMLButtonElement>('[data-mtool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeMenus();
      const act = btn.dataset.mtool;
      if (act === 'ide-states') openIdeStateManagerDialog();
      else if (act === 'ide-snapshot') void ideStateManager.takeQuickSnapshot();
      else if (act === 'tutorials') tutorialController.openHub();
      else if (act === 'undo') document.getElementById('undoBtn')?.click();
      else if (act === 'redo') document.getElementById('redoBtn')?.click();
      else if (act === 'layout') document.getElementById('autoLayoutBtn')?.click();
      else if (act === 'templates') document.getElementById('templatesBtn')?.click();
      else if (act === 'export-diagram') openDiagramExportDialog(state);
      else if (act === 'export-lean') document.getElementById('exportLeanBtn')?.click();
      else if (act === 'export-html') document.getElementById('exportHtmlBtn')?.click();
      else if (act === 'export-tsx') document.getElementById('exportTsxBtn')?.click();
      else if (act === 'export-react-zip') document.getElementById('exportReactZipBtn')?.click();
      else if (act === 'export-uno') document.getElementById('exportUnoBtn')?.click();
      else if (act === 'export-uno-zip') document.getElementById('exportUnoZipBtn')?.click();
      else if (act === 'export-ferro') document.getElementById('exportFerroBtn')?.click();
      else if (act === 'export-ferro-zip') document.getElementById('exportFerroZipBtn')?.click();
      else if (act === 'save-json') document.getElementById('saveJsonBtn')?.click();
      else if (act === 'console') {
        if (window.innerWidth <= 900) setMobileTab('canvas');
        dockManager.toggleZoneCollapse('bottom');
      }
    });
  });

  document.addEventListener('click', closeMenus);

  // Main Node Palette Live Search & Stratification Tier Filter (All / Atomic / Composite / Views)
  const paletteSearchInput = document.getElementById('paletteSearchInput') as HTMLInputElement | null;
  const paletteTierWrap = document.getElementById('paletteTierFilter');
  let activePaletteTier: 'all' | 'atomic' | 'composite' | 'view' = 'all';
  const ATOMIC_KINDS = new Set([
    'state', 'math_const', 'math_op', 'domain_field', 'db_column', 'service_method', 'di_binding', 'mock_stub',
    'draw_cmd_2d', 'mesh_vertex_3d', 'shader_op_3d', 'doc_inline', 'doc_list_item', 'doc_table_row', 'doc_style',
    'audio_osc', 'video_pixel_op', 'ribbon_command', 'report_field', 'form_field', 'form_rule', 'office_cell',
    'office_run', 'ui_atom', 'schema_field', 'schema_relation', 'schema_index', 'data_seed',
    'fsm_state_atom', 'query_op_atom', 'style_prop_atom', 'ui_event_atom', 'chart_series_atom',
    'lean_axiom_atom', 'audio_sample_atom', 'video_frame_atom',
    'dcs_tag_atom', 'dcs_signal_atom', 'dcs_interlock_atom', 'dcs_alarm_atom', 'dcs_mimic_atom',
    'shader_uniform_atom', 'shader_expr_atom', 'shader_vertex_attr_atom', 'shader_buffer_atom', 'shader_workgroup_atom',
    'matrix_array_atom', 'matrix_op_atom', 'compute_gpu_kernel_atom', 'dynsys_signal_atom', 'dynsys_block_atom',
    'tpl_prop', 'tpl_resource', 'tpl_part', 'tpl_trigger', 'reroute', 'portal_out', 'portal_in',
    'os_clipboard_atom', 'os_picker_atom', 'os_window_atom', 'os_permission_atom', 'hw_device_atom', 'mobile_touch_atom'
  ]);
  const VIEW_PALETTE_KINDS = new Set([
    'container', 'grid', 'split_view', 'scroll', 'card', 'modal', 'drawer', 'accordion', 'conditional', 'tabs',
    'text', 'stat', 'chart', 'code_block', 'image', 'input', 'slider', 'date_picker', 'color_picker', 'rating',
    'chip_group', 'textarea', 'select', 'toggle', 'button', 'progress', 'stepper', 'breadcrumb', 'alert', 'list',
    'table', 'tree_view', 'navbar', 'nav_rail', 'command_bar', 'dock_layout', 'dock_pane', 'tab_view', 'tab_page',
    'badge', 'avatar', 'divider', 'templated_control', 'canvas_2d', 'viewport_3d', 'rich_document', 'audio_editor',
    'video_editor', 'ribbon', 'report_document', 'form_builder', 'office_document', 'physics_world', 'ui_atom', 'db_workbench',
    'hmi_dcs_console', 'hmi_trend_historian', 'ui_shader_surface', 'shader_compute_studio', 'matrix_workbench_view', 'dynsys_scope_view', 'design_artboard_view', 'design_system_board', 'os_integration_workbench', 'hw_mobile_workbench', 'ui_virtual_list', 'ui_framework_workbench'
  ]);
  const applyPaletteFilter = () => {
    const q = (paletteSearchInput?.value || '').trim().toLowerCase();
    document.querySelectorAll<HTMLElement>('#panel-palette .palette-group:not(.palette-sub-scope):not(.palette-group-tpl-scope)').forEach((grp) => {
      let visibleCount = 0;
      grp.querySelectorAll<HTMLButtonElement>('.palette-btn').forEach((btn) => {
        const k = btn.dataset.addKind || '';
        const text = `${btn.textContent || ''} ${k}`.toLowerCase();
        const matchesQuery = !q || text.includes(q);
        const matchesTier =
          activePaletteTier === 'all'
            ? true
            : activePaletteTier === 'atomic'
              ? btn.dataset.tier === 'atomic' || ATOMIC_KINDS.has(k)
              : activePaletteTier === 'view'
                ? btn.dataset.tier === 'view' || VIEW_PALETTE_KINDS.has(k)
                : !ATOMIC_KINDS.has(k) && !VIEW_PALETTE_KINDS.has(k);
        const show = matchesQuery && matchesTier;
        btn.hidden = !show;
        if (show) visibleCount++;
      });
      grp.hidden = visibleCount === 0;
    });
  };
  paletteSearchInput?.addEventListener('input', applyPaletteFilter);
  paletteTierWrap?.querySelectorAll<HTMLButtonElement>('[data-tier-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      activePaletteTier = (chip.dataset.tierFilter as typeof activePaletteTier) || 'all';
      paletteTierWrap.querySelectorAll('.filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
      applyPaletteFilter();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-add-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeMenus();
      const kind = btn.dataset.addKind as NodeKind | undefined;
      if (!kind) return;
      const partKind = btn.dataset.partKind;
      if (kind === 'tpl_part' && partKind) {
        const vp = getRequiredEl('canvasViewport').getBoundingClientRect();
        const wx = Math.round((vp.width * 0.42 - state.panX) / state.zoom + (Math.random() * 40 - 20));
        const wy = Math.round((vp.height * 0.35 - state.panY) / state.zoom + (Math.random() * 40 - 20));
        const extraProps = {
          partKind,
          name: `${partKind}_${state.nodes.filter((n) => n.kind === 'tpl_part').length + 1}`,
          ...(partKind === 'badge'
            ? { text: 'VERIFIED', bg: '{res:brandAccent}', fg: '#ffffff' }
            : partKind === 'button'
              ? { text: 'Action', bg: '{res:brandAccent}', fg: '#ffffff' }
              : partKind === 'progress'
                ? { valueExpr: '72', bg: '{res:brandAccent}', text: undefined }
                : partKind === 'content_presenter'
                  ? { padding: '6px 0 0 0', text: undefined }
                  : partKind === 'divider'
                    ? { text: undefined }
                    : partKind === 'icon'
                      ? { text: '✦', fg: '{res:brandAccent}', fontSize: '18px' }
                      : {})
        } as Partial<GraphNode>;
        dropNodeFromPalette(kind, { x: wx, y: wy }, { extraProps });
      } else {
        addNodeAt(kind);
      }
      // On mobile/narrow viewports, return cleanly to the Canvas stage after tap-to-add
      if (window.innerWidth <= 900 && state.mobileTab === 'palette') {
        setMobileTab('canvas');
      }
    });
  });

  // Undo / Redo / Auto-Layout
  getRequiredEl('undoBtn').addEventListener('click', undo);
  getRequiredEl('redoBtn').addEventListener('click', redo);
  document.getElementById('historyPreviewBtn')?.addEventListener('click', () => {
    openUndoRedoPreviewPopover();
  });

  const layoutModeSelect = document.getElementById('layoutModeSelect') as HTMLSelectElement | null;
  layoutModeSelect?.addEventListener('change', () => {
    state.layoutMode = layoutModeSelect.value as LayoutMode;
    pushHistory(state);
    applyLayoutMode(state.nodes, state.edges, state.layoutMode, {
      autoSizeNodes: state.autoSizeOnLayout
    });
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    renderNodes(state, callbacks);
    fitGraphToView(state, callbacks.renderEdges, callbacks);
    updateHistoryButtons();
    showToast(`Applied ${state.layoutMode} auto-layout${state.autoSizeOnLayout ? ' + auto-size' : ''}`);
  });

  getRequiredEl('autoLayoutBtn').addEventListener('click', () => {
    pushHistory(state);
    applyLayoutMode(state.nodes, state.edges, state.layoutMode, {
      autoSizeNodes: state.autoSizeOnLayout
    });
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    renderNodes(state, callbacks);
    fitGraphToView(state, callbacks.renderEdges, callbacks);
    updateHistoryButtons();
    showToast(`Applied ${state.layoutMode} auto-layout${state.autoSizeOnLayout ? ' + auto-size' : ''}`);
  });

  // Solution Hub, Blank Solution, Sample Browser, Close All Docs, Close Solution, File Save / Open
  document.getElementById('newSolutionMenuBtn')?.addEventListener('click', () => {
    closeMenus();
    openSolutionHubDialog(state, callbacks, 'create');
  });

  document.getElementById('newBlankSolutionMenuBtn')?.addEventListener('click', () => {
    closeMenus();
    createBlankSolutionNow();
  });

  document.getElementById('browseSamplesMenuBtn')?.addEventListener('click', () => {
    closeMenus();
    openSampleSelector();
  });

  document.getElementById('closeAllDocsMenuBtn')?.addEventListener('click', () => {
    closeMenus();
    closeAllTabs();
  });

  document.getElementById('closeSolutionMenuBtn')?.addEventListener('click', () => {
    closeMenus();
    closeSolution();
  });

  document.getElementById('openSolutionHubMenuBtn')?.addEventListener('click', () => {
    closeMenus();
    openSolutionHubDialog(state, callbacks, 'open');
  });

  document.getElementById('openLocalFolderMenuBtn')?.addEventListener('click', () => {
    closeMenus();
    void openSolutionFromLocalFolder().then((loaded) => {
      if (loaded) {
        saveSolutionToBrowser(loaded);
        loadSolution(loaded);
      }
    });
  });

  // IDE State & Snapshot Manager toolbar, Export menu & disk file handlers
  document.getElementById('ideStateBtn')?.addEventListener('click', () => {
    closeMenus();
    openIdeStateManagerDialog();
  });
  document.getElementById('openIdeStateManagerBtn')?.addEventListener('click', () => {
    closeMenus();
    openIdeStateManagerDialog();
  });
  document.getElementById('quickIdeSnapshotBtn')?.addEventListener('click', () => {
    closeMenus();
    void ideStateManager.takeQuickSnapshot();
  });
  document.getElementById('saveIdeStateFileBtn')?.addEventListener('click', () => {
    closeMenus();
    void ideStateManager.saveCurrentStateToDisk({ saveAs: true });
  });
  const loadIdeStateInput = document.getElementById('loadIdeStateInput') as HTMLInputElement | null;
  document.getElementById('loadIdeStateFileBtn')?.addEventListener('click', () => {
    closeMenus();
    void ideStateManager.openStateFileFromDisk(loadIdeStateInput, { restoreImmediately: true });
  });
  loadIdeStateInput?.addEventListener('change', () => {
    const file = loadIdeStateInput.files?.[0];
    if (!file) return;
    void file.text().then(async (raw) => {
      try {
        const res = await ideStateManager.importRawJsonText(raw, { restoreImmediately: true });
        if (res.kind === 'archive') {
          showToast(`✓ Imported ${res.importedProjectCount} project(s) & ${res.importedRecordCount} state(s)`);
        } else {
          showToast(`✓ Restored IDE State: ${res.restoreReport?.envelopeName || file.name}`);
        }
      } catch (err) {
        showToast(`Failed to open IDE state file: ${err instanceof Error ? err.message : String(err)}`);
      }
    });
  });

  getRequiredEl('saveSolutionBtn').addEventListener('click', () => {
    closeMenus();
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    void saveSolutionToDisk(state.solution, { saveAs: false }).then(() => solutionExplorer?.render());
  });

  const loadSolutionInput = getRequiredEl<HTMLInputElement>('loadSolutionInput');
  getRequiredEl('loadSolutionBtn').addEventListener('click', () => {
    closeMenus();
    void openSolutionFromDisk(loadSolutionInput).then((loaded) => {
      if (loaded) {
        loadSolution(loaded);
        showToast(`Loaded Solution: ${loaded.name}`);
      }
    });
  });
  loadSolutionInput.addEventListener('change', () => {
    const file = loadSolutionInput.files?.[0];
    if (!file) return;
    void file.text().then((raw) => {
      try {
        const parsed = parseAndNormalizeSolution(raw);
        saveSolutionToBrowser(parsed);
        loadSolution(parsed);
        showToast(`Loaded Solution: ${parsed.name}`);
      } catch (err) {
        showToast(`Failed to load Solution: ${err instanceof Error ? err.message : String(err)}`);
      }
    });
  });

  getRequiredEl('exportLakefileBtn').addEventListener('click', () => {
    closeMenus();
    downloadFile('lakefile.lean', generateSolutionLakefile(state.solution), 'text/plain;charset=utf-8');
  });

  // Single Module JSON Save / Load
  getRequiredEl('saveJsonBtn').addEventListener('click', () => {
    closeMenus();
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    downloadFile(`${name}.leanui.json`, JSON.stringify(toSpecGraph(state), null, 2), 'application/json;charset=utf-8');
  });

  const loadJsonInput = getRequiredEl<HTMLInputElement>('loadJsonInput');
  getRequiredEl('loadJsonBtn').addEventListener('click', () => {
    closeMenus();
    loadJsonInput.value = '';
    loadJsonInput.click();
  });

  loadJsonInput.addEventListener('change', () => {
    const file = loadJsonInput.files?.[0];
    if (!file) return;
    void file.text().then((raw) => {
      try {
        const parsed = JSON.parse(raw) as SpecGraph;
        if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
          throw new Error('JSON must contain `nodes` and `edges` arrays');
        }
        loadSpecGraph(parsed, false);
        showToast(`Loaded graph: ${parsed.title || file.name}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        showToast(`Failed to load JSON: ${msg}`);
      }
    });
  });

  // Visual Diagram Exporter (SVG / PNG / Multi-Page PDF)
  document.getElementById('exportDiagramBtn')?.addEventListener('click', () => {
    closeMenus();
    openDiagramExportDialog(state);
  });

  // Code Exports (.lean, .html, .tsx)
  getRequiredEl('exportLeanBtn').addEventListener('click', () => {
    closeMenus();
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    downloadFile(`${name}.lean`, state.generatedLean, 'text/plain;charset=utf-8');
  });

  getRequiredEl('exportHtmlBtn').addEventListener('click', () => {
    closeMenus();
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    downloadFile(`${name}.html`, state.generatedHtml, 'text/html;charset=utf-8');
  });

  document.getElementById('exportPrototypeBtn')?.addEventListener('click', () => {
    closeMenus();
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    const name = sanitizeIdent(state.solution.name || 'LeanUIPrototype', 'LeanUIPrototype');
    const html = generatePrototypeHtml(state.solution, state.prototypeModuleId || state.activeModuleId || undefined);
    downloadFile(`${name}-prototype.html`, html, 'text/html;charset=utf-8');
    showToast(`Exported connected multi-screen prototype (${name}-prototype.html)`);
  });

  getRequiredEl('exportTsxBtn').addEventListener('click', () => {
    closeMenus();
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    downloadFile(`${name}.tsx`, state.generatedTsx, 'text/plain;charset=utf-8');
  });

  const downloadCurrentReactZip = () => {
    closeMenus();
    syncActiveSubProgramBack(state);
    const graph = toRuntimeGraph(state);
    const name = sanitizeIdent(graph.title || state.appTitle || 'GeneratedApp', 'GeneratedApp');
    const zipBytes = generateReactProjectZip(graph);
    downloadFile(`${name}-react-project.zip`, zipBytes, 'application/zip');
  };

  document.getElementById('exportReactZipBtn')?.addEventListener('click', downloadCurrentReactZip);
  document.getElementById('panelDownloadReactZipBtn')?.addEventListener('click', downloadCurrentReactZip);

  document.getElementById('exportReactSolutionZipBtn')?.addEventListener('click', () => {
    closeMenus();
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    const name = sanitizeIdent(state.solution.name || 'LeanUISolution', 'LeanUISolution');
    const zipBytes = generateReactSolutionProjectZip(state.solution);
    downloadFile(`${name}-react-solution.zip`, zipBytes, 'application/zip');
  });

  document.getElementById('unoModeSelect')?.addEventListener('change', (ev) => {
    const val = (ev.target as HTMLSelectElement).value;
    state.unoMode = (val === 'mvvm_xaml' ? 'mvvm_xaml' : 'reactor') as UnoGeneratorMode;
    renderCodePanels(state, callbacks);
    showToast(
      `Uno 7 mode switched to ${state.unoMode === 'mvvm_xaml' ? 'MVVM + Views + XAML' : 'Reactor (C# MVU)'}`
    );
  });

  document.querySelectorAll<HTMLButtonElement>('[data-uno-artifact]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.unoMvvmArtifact = btn.dataset.unoArtifact as UnoMvvmArtifact;
      renderCodePanels(state, callbacks);
    });
  });

  document.getElementById('exportUnoBtn')?.addEventListener('click', () => {
    closeMenus();
    const fileName = getCodeTargetFileName('uno', state);
    downloadFile(fileName, state.generatedUno, 'text/plain;charset=utf-8');
  });

  const downloadUnoZip = (mode: UnoGeneratorMode) => {
    closeMenus();
    syncActiveSubProgramBack(state);
    const graph = toRuntimeGraph(state);
    const name = sanitizeIdent(graph.title || state.appTitle || 'GeneratedApp', 'GeneratedApp');
    const unoOpts: Record<string, string> = { ...getCodeTargetOptions('uno', state), mode };
    const zipBytes = defaultCodegenRegistry.generateProjectZip('uno_reactor', graph, unoOpts);
    const langSuffix = unoOpts.language === 'vbnet' ? '-vb' : '';
    const suffix = mode === 'mvvm_xaml' ? `uno7-mvvm-xaml${langSuffix}` : `uno7-reactor${langSuffix}`;
    downloadFile(`${name}-${suffix}.zip`, zipBytes, 'application/zip');
  };

  document.getElementById('exportUnoZipBtn')?.addEventListener('click', () => downloadUnoZip(state.unoMode));
  document.getElementById('panelDownloadUnoZipBtn')?.addEventListener('click', () => downloadUnoZip(state.unoMode));
  document.getElementById('exportUnoMvvmZipBtn')?.addEventListener('click', () => downloadUnoZip('mvvm_xaml'));

  const downloadUnoSolutionZip = (mode: UnoGeneratorMode) => {
    closeMenus();
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    const name = sanitizeIdent(state.solution.name || 'LeanUISolution', 'LeanUISolution');
    const unoOpts: Record<string, string> = { ...getCodeTargetOptions('uno', state), mode };
    const zipBytes = defaultCodegenRegistry.generateSolutionProjectZip('uno_reactor', state.solution, unoOpts);
    const langSuffix = unoOpts.language === 'vbnet' ? '-vb' : '';
    const suffix = mode === 'mvvm_xaml' ? `uno7-mvvm-xaml${langSuffix}-solution` : `uno7-reactor${langSuffix}-solution`;
    downloadFile(`${name}-${suffix}.zip`, zipBytes, 'application/zip');
  };

  document.getElementById('exportUnoSolutionZipBtn')?.addEventListener('click', () => downloadUnoSolutionZip(state.unoMode));
  document.getElementById('exportUnoMvvmSolutionZipBtn')?.addEventListener('click', () => downloadUnoSolutionZip('mvvm_xaml'));

  document.getElementById('ferroSyntaxSelect')?.addEventListener('change', (ev) => {
    const val = (ev.target as HTMLSelectElement).value;
    state.ferroSyntax = (val === 'builder' ? 'builder' : val === 'mvvm_xaml' ? 'mvvm_xaml' : 'rsx') as FerroUISyntax;
    renderCodePanels(state, callbacks);
    const label =
      state.ferroSyntax === 'mvvm_xaml'
        ? 'MVVM + Views + Compiled XAML'
        : state.ferroSyntax === 'builder'
          ? 'Fluent Builder'
          : 'rsx! (React-like declarative)';
    showToast(`FerroUI mode switched to ${label}`);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-ferro-artifact]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.ferroMvvmArtifact = btn.dataset.ferroArtifact as FerroUIMvvmArtifact;
      renderCodePanels(state, callbacks);
    });
  });

  document.getElementById('exportFerroBtn')?.addEventListener('click', () => {
    closeMenus();
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    const snake = name
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[^a-zA-Z0-9_]+/g, '_')
      .toLowerCase();
    const fileName =
      state.ferroSyntax === 'mvvm_xaml'
        ? state.ferroMvvmArtifact === 'viewmodel'
          ? `${snake}_view_model.rs`
          : state.ferroMvvmArtifact === 'view'
            ? `${snake}_view.rs`
            : `${name}View.xaml`
        : `${name}.rs`;
    downloadFile(fileName, state.generatedFerro, 'text/plain;charset=utf-8');
  });

  const downloadFerroZip = (syntax: FerroUISyntax) => {
    closeMenus();
    syncActiveSubProgramBack(state);
    const graph = toRuntimeGraph(state);
    const name = sanitizeIdent(graph.title || state.appTitle || 'GeneratedApp', 'GeneratedApp');
    const zipBytes = generateFerroUIProjectZip(graph, { syntax });
    downloadFile(`${name}-ferroui-${syntax}.zip`, zipBytes, 'application/zip');
  };

  document.getElementById('exportFerroZipBtn')?.addEventListener('click', () => downloadFerroZip(state.ferroSyntax));
  document.getElementById('panelDownloadFerroZipBtn')?.addEventListener('click', () => downloadFerroZip(state.ferroSyntax));
  document.getElementById('exportFerroMvvmZipBtn')?.addEventListener('click', () => downloadFerroZip('mvvm_xaml'));

  const downloadFerroSolutionZip = (syntax: FerroUISyntax) => {
    closeMenus();
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    const name = sanitizeIdent(state.solution.name || 'LeanUISolution', 'LeanUISolution');
    const zipBytes = generateFerroUISolutionProjectZip(state.solution, { syntax });
    downloadFile(`${name}-ferroui-solution-${syntax}.zip`, zipBytes, 'application/zip');
  };

  document.getElementById('exportFerroSolutionZipBtn')?.addEventListener('click', () => downloadFerroSolutionZip(state.ferroSyntax));
  document.getElementById('exportFerroMvvmSolutionZipBtn')?.addEventListener('click', () => downloadFerroSolutionZip('mvvm_xaml'));

  getRequiredEl('proveLeanBtn').addEventListener('click', () => {
    void runRealLeanVerification();
  });

  document.getElementById('previewDiffOverlayBtn')?.addEventListener('click', () => {
    state.previewDiffOverlayActive = !state.previewDiffOverlayActive;
    if (!state.previewDiffOverlayActive) {
      state.previewDiffViewSide = 'after';
    }
    syncLiveCanvasDiffOverlay(state, callbacks);
    renderScmPanel(state, callbacks);
  });

  bindCopyCommands((targetId) => {
    if (targetId === 'leanCodeOutput') return { text: state.generatedLean, toast: 'Copied Lean 4 specification' };
    if (targetId === 'htmlCodeOutput') return { text: state.generatedHtml, toast: 'Copied generated HTML' };
    if (targetId === 'tsxCodeOutput') return { text: state.generatedTsx, toast: 'Copied generated React TSX' };
    if (targetId === 'unoCodeOutput') {
      const lbl =
        state.unoMode === 'mvvm_xaml'
          ? `Uno 7 MVVM (${state.unoMvvmArtifact})`
          : 'Uno Platform 7 Reactor C#';
      return { text: state.generatedUno, toast: `Copied ${lbl}` };
    }
    if (targetId === 'ferroCodeOutput') {
      const lbl =
        state.ferroSyntax === 'mvvm_xaml'
          ? `FerroUI MVVM (${state.ferroMvvmArtifact})`
          : `FerroUI Rust (${state.ferroSyntax})`;
      return { text: state.generatedFerro, toast: `Copied ${lbl}` };
    }
    return null;
  });

  getRequiredEl('resetRuntimeBtn').addEventListener('click', () => {
    syncRuntimeStateSchema(state, true);
    renderPreviewStructure(state, callbacks);
    showToast('Reset runtime state to initState');
  });

  getRequiredEl('verifyStatusPill').addEventListener('click', () => {
    dockManager.focusPanel('console');
  });

  // Initialize Keyboard Shortcuts Help button & modal (? / F1)
  initKeyboardShortcutsHelp();

  // Wire Refined Topbar Menus (Rule 9: Progressive Disclosure — Layout, View Preferences & Secondary Views)
  document.getElementById('layoutMenuBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const btn = e.currentTarget as HTMLElement;
    const algos: Array<[LayoutMode, string]> = [
      ['layered', 'DAG Layered'],
      ['hierarchical', 'Swimlanes'],
      ['grouped', 'Auto-Grouped'],
      ['tree', 'View Tree'],
      ['grid', 'Compact Grid']
    ];
    const presets: Array<[DockPresetKey, string]> = [
      ['ide', 'IDE Default (70%+ Canvas)'],
      ['graph', 'Graph Focus'],
      ['design', 'Design & UI Focus'],
      ['architecture', 'Proofs & Code']
    ];
    const panels: Array<[DockPanelId, string]> = [
      ['palette', '◈ Node Palette (Toolbox)'],
      ['explorer', '⊞ Solution Explorer'],
      ['inspector', '⚙ Property Inspector'],
      ['scm', '⎇ Source Control & Visual Diff'],
      ['navigate', '⑂ Symbols, Workspace Search & Refactor'],
      ['profiler', '📊 Instruments, Build Schemes & Packages'],
      ['preview', '▶ Live Preview'],
      ['code', `</> Generated Code (${ALL_CODE_TARGETS.length} Targets)`],
      ['monitor', '⏱ State & Invariant Timeline'],
      ['debug', '⌖ Omnidirectional Debugger'],
      ['proofs', '✓ Formal Proofs & Visualizer'],
      ['console', '▤ Verification Console'],
      ['terminal', '>_ Integrated Terminal (Multi-Tab & VFS)'],
      ['mcp', '✦ Agent & MCP']
    ];
    openAnchoredToolbarMenu(
      btn,
      [
        {
          id: 'lay_run',
          icon: '⊞',
          label: 'Run Auto-Layout on Graph',
          shortcut: '⌥L',
          tone: 'accent',
          filterGroup: 'layout',
          onSelect: () => document.getElementById('autoLayoutBtn')?.click()
        },
        { kind: 'separator', filterGroup: 'layout' },
        { kind: 'heading', label: 'Graph Layout Algorithm', filterGroup: 'layout' },
        ...algos.map(([mode, label]) => ({
          id: `lay_algo_${mode}`,
          label,
          checked: state.layoutMode === mode,
          filterGroup: 'layout',
          onSelect: () => {
            state.layoutMode = mode;
            const sel = document.getElementById('layoutModeSelect') as HTMLSelectElement | null;
            if (sel) sel.value = mode;
            document.getElementById('autoLayoutBtn')?.click();
          }
        })),
        { kind: 'separator', filterGroup: 'layout' },
        { kind: 'heading', label: 'Workspace Dock Preset', filterGroup: 'layout' },
        ...presets.map(([pk, label]) => ({
          id: `lay_preset_${pk}`,
          label,
          checked: dockManager.layout.preset === pk,
          filterGroup: 'layout',
          onSelect: () => dockManager.applyPreset(pk)
        })),
        { kind: 'separator', filterGroup: 'layout' },
        {
          id: 'lay_reset',
          icon: '↺',
          label: 'Reset Default IDE Layout',
          filterGroup: 'layout',
          onSelect: () => {
            void ideStateManager.resetLayoutToDefault({ createSafetyCheckpoint: false }).then(() => {
              showToast('↺ Reset IDE layout, splits & docks to defaults');
            });
          }
        },
        {
          id: 'lay_reset_full',
          icon: '↺',
          label: 'Reset to Default State…',
          filterGroup: 'layout',
          onSelect: () => {
            const cpNote = ideStateManager.isSafetyCheckpointEnabled()
              ? '\n\nA safety checkpoint of your current session will be saved first.'
              : '';
            if (
              !window.confirm(
                `Reset the entire LeanUI IDE (Solution, Layout, Splits, Docks, Editors, Runtime & Preferences) back to factory defaults?${cpNote}`
              )
            ) {
              return;
            }
            void ideStateManager.resetToDefaultState().then(() => {
              showToast('↺ Reset LeanUI IDE to factory default state');
            });
          }
        },
        { kind: 'separator', filterGroup: 'layout' },
        {
          id: 'lay_ide_states',
          icon: '💾',
          label: 'IDE State & Snapshot Manager…',
          filterGroup: 'layout',
          onSelect: () => openIdeStateManagerDialog()
        },
        {
          id: 'lay_ide_snapshot',
          icon: '📸',
          label: 'Quick Snapshot Current IDE State',
          filterGroup: 'layout',
          onSelect: () => void ideStateManager.takeQuickSnapshot()
        },
        { kind: 'heading', label: 'Show / Focus Dock Panel', filterGroup: 'panels' },
        ...panels.map(([pid, label]) => ({
          id: `lay_panel_${pid}`,
          label,
          filterGroup: 'panels',
          onSelect: () => dockManager.focusPanel(pid)
        }))
      ],
      'topbar-layout-menu',
      {
        searchable: true,
        searchPlaceholder: 'Filter layouts, presets, or dock panels…',
        defaultFilterTab: 'layout',
        filterTabs: [
          { id: 'layout', label: 'Layout & Presets' },
          { id: 'panels', label: 'Dock Panels', count: panels.length }
        ]
      }
    );
  });

  document.getElementById('viewPrefsMenuBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const btn = e.currentTarget as HTMLElement;
    const isAAA = document.documentElement.dataset.contrast === 'high';
    const curDensity = (document.getElementById('densitySelect') as HTMLSelectElement | null)?.value || 'comfortable';
    const setDensity = (val: string) => {
      const sel = document.getElementById('densitySelect') as HTMLSelectElement | null;
      if (sel) {
        sel.value = val;
        sel.dispatchEvent(new Event('change'));
      }
    };
    openAnchoredToolbarMenu(
      btn,
      [
        { kind: 'heading', label: 'Quick Actions' },
        {
          id: 'vp_templates',
          icon: '❖',
          label: 'Insert Reusable Multi-Node Template…',
          tone: 'accent',
          onSelect: () => document.getElementById('templatesBtn')?.click()
        },
        {
          id: 'vp_samples',
          icon: '📚',
          label: 'Browse All 50 Verified Samples…',
          onSelect: () => document.getElementById('samplePickerBtn')?.click()
        },
        { kind: 'separator' },
        { kind: 'heading', label: 'UI Density' },
        { id: 'vp_d_norm', label: 'Normal', checked: curDensity === 'comfortable', onSelect: () => setDensity('comfortable') },
        { id: 'vp_d_comp', label: 'Compact', checked: curDensity === 'compact', onSelect: () => setDensity('compact') },
        { id: 'vp_d_touch', label: 'Touch', checked: curDensity === 'touch', onSelect: () => setDensity('touch') },
        { kind: 'separator' },
        { kind: 'heading', label: 'Accessibility & Help' },
        {
          id: 'vp_aaa',
          label: 'High Contrast WCAG AAA',
          checked: isAAA,
          onSelect: () => document.getElementById('contrastToggleBtn')?.click()
        },
        {
          id: 'vp_tutorials',
          icon: '🎓',
          label: 'Guided Visual Tutorials & Automated Showcases…',
          shortcut: 'Alt+G',
          onSelect: () => tutorialController.openHub()
        },
        {
          id: 'vp_shortcuts',
          icon: '⌨',
          label: 'Keyboard Shortcuts & Context Menus…',
          shortcut: '?',
          onSelect: () => openKeyboardShortcutsModal()
        },
        {
          id: 'vp_docs',
          icon: '📖',
          label: 'Open LeanUI Documentation Portal ↗',
          onSelect: () => window.open('./docs/', '_blank', 'noopener')
        }
      ],
      'topbar-prefs-menu'
    );
  });

  document.getElementById('moreStagesMenuBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const btn = e.currentTarget as HTMLElement;
    const creativeStudios: Array<{ mode: Parameters<typeof setCenterStageMode>[0]; splitMode: Parameters<typeof setCenterStageMode>[0]; icon: string; label: string; keywords: string }> = [
      { mode: 'vector', splitMode: 'vector_split', icon: '✒', label: 'Vector Graphics Studio (Illustrator / CorelDRAW)', keywords: 'vector svg bezier illustrator coreldraw layers path boolean' },
      { mode: 'raster', splitMode: 'raster_split', icon: '🎨', label: 'Raster Graphics Studio (Photoshop / PHOTO-PAINT)', keywords: 'raster photoshop pixel brush filter layer blend mask' },
      { mode: 'cad', splitMode: 'cad_split', icon: '📐', label: '2D/3D CAD & OWL 2 Ontology Studio (AutoCAD DXF/DWG)', keywords: 'cad 2d 3d autocad dxf dwg owl ontology semantic reasoner' },
      { mode: 'pdf', splitMode: 'pdf_split', icon: '📄', label: 'PDF 1.7 / PDF/A-2b Document Studio (Acrobat / InDesign)', keywords: 'pdf acrobat indesign acroform pdfa document vector' },
      { mode: 'markdown', splitMode: 'markdown_split', icon: '📝', label: 'Markdown & Knowledge Studio (GFM / Obsidian)', keywords: 'markdown md gfm obsidian wiki mermaid math table' },
      { mode: 'excel', splitMode: 'excel_split', icon: '📊', label: 'Microsoft Excel (.xlsx) Spreadsheet Studio', keywords: 'excel xlsx spreadsheet formula ooxml pivot chart sheet' },
      { mode: 'html', splitMode: 'html_split', icon: '🌐', label: 'HTML5 & Semantic Web Studio (CSS3 / WCAG 2.2 AA)', keywords: 'html html5 css3 dom wcag semantic web sandbox' },
      { mode: 'visio', splitMode: 'visio_split', icon: '❖', label: 'Microsoft Visio (.vsdx) Diagramming Studio', keywords: 'visio vsdx opc stencil swimlane flowchart bpmn architecture' }
    ];
    const secondaryStages: Array<{ mode: Parameters<typeof setCenterStageMode>[0]; icon: string; label: string; shortcut?: string; keywords: string }> = [
      { mode: 'spatial_canvas', icon: '∞', label: 'Infinite Spatial Canvas', shortcut: '⌥0', keywords: 'infinite spatial canvas board graphs codegen previews panels semantic workspace' },
      { mode: 'testing', icon: '🧪', label: 'Automated Testing Studio (Unit · UI · Visual · E2E)', keywords: 'testing unit ui headless visual diff tree diff e2e fuzz coverage playwright vitest 44 targets' },
      { mode: 'appflow', icon: '⬡', label: 'App Flow Architecture', shortcut: '⌥5', keywords: 'flow navigation routes screens map' },
      { mode: 'explode', icon: '❖', label: '3D CAD Explode View', shortcut: '⌥6', keywords: '3d layers explode cad stack inspection' },
      { mode: 'orbit3d', icon: '🧊', label: '3D Orbit Timeline', shortcut: '⌥7', keywords: '3d orbit time travel animation timeline' },
      { mode: 'multi', icon: '⊞', label: 'Multi-View Comparison', shortcut: '⌥8', keywords: 'compare split side by side multi view' },
      { mode: 'scratchpad', icon: '✎', label: 'Scratchpad Live Testing', shortcut: '⌥9', keywords: 'sandbox playground live test scratchpad' },
      { mode: 'prototype', icon: '▶', label: 'Interactive Prototype Runner', keywords: 'prototype clickable demo preview runner' },
      { mode: 'stages', icon: '⇄', label: '3-Stage MVVM Workflow Map', keywords: 'mvvm workflow stages pipeline map' }
    ];
    const codeEntries = buildCategorizedCodeTargetMenuEntries(state, {
      idPrefix: 'mst_code',
      coreGroupId: 'views',
      isChecked: (t) => state.centerStageMode === 'code' && state.activeCodeTarget === t,
      onSelect: (t) => openCodeDocumentTab(t)
    });
    const filterTabs = buildCodeTargetFilterTabs({
      leadingTabs: [{ id: 'views', label: 'Views & Studios' }],
      includeFormalTab: false,
      includeAllTab: true
    });
    openAnchoredToolbarMenu(
      btn,
      [
        { kind: 'heading', label: 'Creative & Document Studios (8 · Dual-Mode)', filterGroup: 'views' },
        ...creativeStudios.map((s) => ({
          id: `mst_studio_${s.mode}`,
          icon: s.icon,
          label: s.label,
          checked: state.centerStageMode === s.mode || state.centerStageMode === s.splitMode,
          filterGroup: 'views',
          keywords: `studio dual mode wysiwyg graph ${s.mode} ${s.keywords}`,
          onSelect: () => setCenterStageMode(s.mode)
        })),
        { kind: 'separator', filterGroup: 'views' },
        { kind: 'heading', label: 'Inspection & Simulation Views', filterGroup: 'views' },
        ...secondaryStages.map((s) => ({
          id: `mst_${s.mode}`,
          icon: s.icon,
          label: s.label,
          shortcut: s.shortcut,
          checked: state.centerStageMode === s.mode,
          filterGroup: 'views',
          keywords: `view stage ${s.mode} ${s.keywords}`,
          onSelect: () => setCenterStageMode(s.mode)
        })),
        { kind: 'separator', filterGroup: 'views' },
        { kind: 'heading', label: `Core Code Tabs (5 of ${ALL_CODE_TARGETS.length})`, filterGroup: 'views' },
        ...codeEntries,
        { kind: 'separator', filterGroup: ['views', 'all'] },
        {
          id: 'mst_spatial_wizard',
          icon: '✦',
          label: 'New Infinite Canvas Wizard…',
          tone: 'accent',
          filterGroup: 'views',
          keywords: 'wizard new infinite spatial canvas board project codegen',
          onSelect: () => openSpatialCanvasWizardModal(state, callbacks)
        },
        {
          id: 'mst_export_wizard',
          icon: '⚙',
          label: `Export Wizard & All ${ALL_CODE_TARGETS.length} Targets…`,
          tone: 'accent',
          filterGroup: ['views', 'all'],
          keywords: 'export wizard bundle zip all targets configure',
          onSelect: () => openExportWizardModal(state, callbacks)
        }
      ],
      'stage-more-views',
      {
        searchable: true,
        searchPlaceholder: `Filter views or ${ALL_CODE_TARGETS.length} code targets…`,
        defaultFilterTab: 'views',
        filterTabs
      }
    );
  });

  // App-Wide Right-Click Context Menus: Node Palette, Live UI Preview, Code Panels & Spatial Stages
  document.getElementById('panel-palette')?.addEventListener('contextmenu', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-add-kind]');
    if (!btn) return;
    e.preventDefault();
    const kind = btn.dataset.addKind as NodeKind;
    const label = (btn.textContent || kind).trim();
    const cap = classifyNodeForDesignCanvas(kind, isInControlTemplateScope(state));
    const entries: StudioContextMenuEntry[] = [
      { kind: 'heading', label: `${label} (${kind})` },
      {
        id: 'pal_add_graph',
        icon: '◆',
        label: 'Add to Graph Canvas',
        tone: 'accent',
        onSelect: () => addNodeAt(kind)
      },
      {
        id: 'pal_add_design',
        icon: '🎨',
        label: cap.valid ? 'Insert onto Design Canvas' : 'Not Valid for Design Canvas',
        disabled: !cap.valid,
        title: cap.reason || undefined,
        onSelect: () => {
          if (state.centerStageMode !== 'design' && state.centerStageMode !== 'design_split') {
            setCenterStageMode('design');
          }
          const vp = document.querySelector<HTMLElement>('#designStage #vdViewport');
          const r = vp?.getBoundingClientRect();
          dropPaletteNodeOntoDesignStage(state, getDesignStageCallbacks(), {
            kind,
            clientX: r ? r.left + r.width / 2 : window.innerWidth / 2,
            clientY: r ? r.top + r.height / 2 : window.innerHeight / 2,
            targetLayerNodeId: null
          });
        }
      },
      { kind: 'separator' },
      {
        id: 'pal_copy_kind',
        icon: '📋',
        label: `Copy Kind ID ("${kind}")`,
        onSelect: () => {
          void navigator.clipboard?.writeText(kind);
          showToast(`Copied node kind "${kind}"`);
        }
      },
      {
        id: 'pal_docs',
        icon: '📖',
        label: 'Open Node Catalog Docs ↗',
        onSelect: () => window.open('./docs/02-graph-editor-and-nodes.html', '_blank', 'noopener')
      },
      {
        id: 'pal_shortcuts',
        icon: '⌨',
        label: 'Keyboard Shortcuts & Help',
        shortcut: '?',
        onSelect: () => openKeyboardShortcutsModal('palette')
      }
    ];
    showStudioContextMenu(e.clientX, e.clientY, entries, { scope: 'palette' });
  });

  document.getElementById('panel-preview')?.addEventListener('contextmenu', (e) => {
    const targetEl = e.target as HTMLElement;
    const ctrlEl = targetEl.closest<HTMLElement>('[data-preview-node-id], [data-node-id]');
    const nodeId = ctrlEl?.dataset.previewNodeId || ctrlEl?.dataset.nodeId || null;
    const node = nodeId ? getNodeById(state.nodes, nodeId) : null;
    e.preventDefault();
    const entries: StudioContextMenuEntry[] = [];
    if (node) {
      entries.push(
        { kind: 'heading', label: `Preview Control: ${node.name} (${node.kind})` },
        {
          id: 'prev_graph',
          icon: '◆',
          label: 'Select & Focus in Graph',
          tone: 'accent',
          onSelect: () => {
            setCenterStageMode('graph');
            focusNodeEverywhere(node.id, { pan: true, focusInspector: true, flashPreview: true });
          }
        },
        {
          id: 'prev_design',
          icon: '🎨',
          label: 'Open & Select in Vector Design Mode',
          tone: 'accent',
          onSelect: () => {
            setSelection([node.id]);
            setCenterStageMode('design');
          }
        },
        {
          id: 'prev_inspect',
          icon: '⚙',
          label: 'Inspect Properties',
          onSelect: () => {
            selectNode(node.id);
            dockManager.focusPanel('inspector');
          }
        },
        {
          id: 'prev_dup',
          icon: '⧉',
          label: 'Duplicate Control',
          shortcut: '⌘D',
          onSelect: () => {
            setSelection([node.id]);
            duplicateSelection();
          }
        },
        {
          id: 'prev_del',
          icon: '🗑',
          label: 'Delete Control',
          shortcut: 'Del',
          tone: 'danger',
          onSelect: () => {
            setSelection([node.id]);
            deleteSelection();
          }
        },
        { kind: 'separator' }
      );
    } else {
      entries.push({ kind: 'heading', label: 'Live UI Preview' });
    }
    entries.push(
      {
        id: 'prev_ui_inspect',
        icon: '⌖',
        label: state.debug.uiInspectMode ? 'Exit UI Inspect Mode' : 'Toggle UI Inspect Overlay',
        onSelect: () => toggleUiInspectMode()
      },
      {
        id: 'prev_reset',
        icon: '↺',
        label: 'Reset Runtime State (initState)',
        onSelect: () => {
          syncRuntimeStateSchema(state, true);
          renderPreviewStructure(state, callbacks);
          showToast('Reset runtime state to initState');
        }
      },
      {
        id: 'prev_open_design',
        icon: '🎨',
        label: 'Switch to Design Canvas',
        shortcut: '⌥3',
        onSelect: () => setCenterStageMode('design')
      },
      {
        id: 'prev_shortcuts',
        icon: '⌨',
        label: 'Keyboard Shortcuts & Help',
        shortcut: '?',
        onSelect: () => openKeyboardShortcutsModal('preview')
      }
    );
    showStudioContextMenu(e.clientX, e.clientY, entries, { scope: 'preview' });
  });

  // Code Viewer Context Menus (Lean 4, HTML, React TSX, Uno C#, FerroUI Rust)
  const codePanelSpecs: Array<[string, CodeTarget, string, () => string]> = [
    ['panel-lean', 'lean', 'Lean 4 Specification', () => state.generatedLean],
    ['panel-html', 'html', 'Standalone HTML', () => state.generatedHtml],
    ['panel-tsx', 'tsx', 'React TSX Component', () => state.generatedTsx],
    ['panel-uno', 'uno', 'Uno Platform 7 C# / XAML', () => state.generatedUno],
    ['panel-ferro', 'ferro', 'FerroUI Rust / XAML', () => state.generatedFerro]
  ];
  for (const [panelId, targetKey, title, getCode] of codePanelSpecs) {
    document.getElementById(panelId)?.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showStudioContextMenu(
        e.clientX,
        e.clientY,
        [
          { kind: 'heading', label: title },
          {
            id: `code_open_doc_${panelId}`,
            icon: 'ico:maximize',
            label: 'Open as Full-Space Document Tab',
            tone: 'accent',
            onSelect: () => openCodeDocumentTab(targetKey)
          },
          {
            id: `code_copy_${panelId}`,
            icon: '📋',
            label: `Copy ${title}`,
            tone: 'accent',
            onSelect: () => {
              void navigator.clipboard?.writeText(getCode());
              showToast(`Copied ${title}`);
            }
          },
          {
            id: `code_prove_${panelId}`,
            icon: 'λ',
            label: 'Run Real Lean 4 Verification',
            shortcut: '⌘⇧L',
            onSelect: () => void runRealLeanVerification()
          },
          {
            id: `code_ast_refactor_${panelId}`,
            icon: '🛠',
            label: 'AST Refactor & Live Diff Preview…',
            shortcut: 'Ctrl+Alt+T',
            tone: 'accent',
            onSelect: () => openAstRefactoringModal({ domain: targetKey === 'lean' ? 'lean4' : 'all' })
          },
          { kind: 'separator' },
          {
            id: `code_diagram_${panelId}`,
            icon: '🖼',
            label: 'Export Diagram (SVG / PNG / PDF)…',
            onSelect: () => openDiagramExportDialog(state)
          },
          {
            id: `code_help_${panelId}`,
            icon: '⌨',
            label: 'Keyboard Shortcuts & Help',
            shortcut: '?',
            onSelect: () => openKeyboardShortcutsModal()
          }
        ],
        { scope: `code-${panelId}` }
      );
    });
  }

  // Spatial & Multi-Stage Viewports Context Menus
  const stagePanelIds = [
    ['appFlowStage', 'App Flow Architecture'],
    ['scratchpadStage', 'Scratchpad Testing'],
    ['multiViewStage', 'Multi-View Comparison'],
    ['prototypeStage', 'Interactive Prototype'],
    ['explodeStage', '3D CAD Explode View'],
    ['orbit3dStage', '3D Orbit Stage'],
    ['workflowStage', '3-Stage MVVM Workflow']
  ] as const;
  for (const [stageId, stageTitle] of stagePanelIds) {
    document.getElementById(stageId)?.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      showStudioContextMenu(
        e.clientX,
        e.clientY,
        [
          { kind: 'heading', label: stageTitle },
          { id: 'st_graph', icon: '◆', label: 'Switch to Graph Editor', shortcut: '⌥1', onSelect: () => setCenterStageMode('graph') },
          { id: 'st_split', icon: '◫', label: 'Switch to Graph | Design Split', shortcut: '⌥2', onSelect: () => setCenterStageMode('design_split') },
          { id: 'st_design', icon: '🎨', label: 'Switch to Vector Design Canvas', shortcut: '⌥3', onSelect: () => setCenterStageMode('design') },
          { id: 'st_flow', icon: '◈', label: 'Switch to Flow Mode', shortcut: '⌥4', onSelect: () => setCenterStageMode('appflow') },
          { id: 'st_scratch', icon: '⚡', label: 'Switch to Scratchpad', shortcut: '⌥8', onSelect: () => setCenterStageMode('scratchpad') },
          { kind: 'separator' },
          { id: 'st_prove', icon: 'λ', label: 'Run Real Lean 4 Prove', shortcut: '⌘⇧L', tone: 'accent', onSelect: () => void runRealLeanVerification() },
          { id: 'st_export', icon: '🖼', label: 'Export Diagram (SVG / PNG / PDF)…', onSelect: () => openDiagramExportDialog(state) },
          { id: 'st_help', icon: '⌨', label: 'Keyboard Shortcuts & Help', shortcut: '?', onSelect: () => openKeyboardShortcutsModal() }
        ],
        { scope: stageId }
      );
    });
  }

  // Track the user's most recent interaction zone across Studio so Graph, Designer, Split Mode,
  // Preview, Timeline, Explorer & Palette shortcuts always route cleanly to the active surface!
  let lastInteractionInCanvas = false;
  window.addEventListener(
    'pointerdown',
    (ev) => {
      const t = ev.target as HTMLElement | null;
      if (t?.closest('#canvasViewport')) {
        lastInteractionZone = 'graph';
        lastInteractionInCanvas = true;
      } else if (t?.closest('#designStage')) {
        lastInteractionZone = 'design';
        lastInteractionInCanvas = false;
      } else if (t?.closest('#panel-preview')) {
        lastInteractionZone = 'preview';
        lastInteractionInCanvas = false;
      } else if (t?.closest('#panel-explorer')) {
        lastInteractionZone = 'explorer';
        lastInteractionInCanvas = false;
      } else if (t?.closest('#panel-palette')) {
        lastInteractionZone = 'palette';
        lastInteractionInCanvas = false;
      } else if (t?.closest('#runtimeMonitorPanel, #panel-timeline')) {
        lastInteractionZone = 'timeline';
        lastInteractionInCanvas = false;
      } else if (t?.closest('#panel-console')) {
        lastInteractionZone = 'console';
        lastInteractionInCanvas = false;
      } else {
        lastInteractionZone = 'other';
        lastInteractionInCanvas = false;
      }
    },
    true
  );

  // Keyboard shortcuts (Command Palette ⌘K/⌘P, Shortcuts Help ?/F1, Stage Alt+1..9, Undo/Redo, Graph & Designer)
  document.addEventListener('keydown', (e) => {
    const anyModalOpen = Boolean(document.querySelector('dialog[open]')) || isStudioContextMenuOpen();
    const activeEl = document.activeElement as HTMLElement | null;
    const tag = (activeEl?.tagName || '').toLowerCase();
    const inFormField =
      ['input', 'textarea', 'select'].includes(tag) || Boolean(activeEl?.isContentEditable);
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();

    if (mod && (key === 'k' || key === 'p')) {
      e.preventDefault();
      searchDialog.open();
      return;
    }
    if (mod && !e.shiftKey && key === 'i') {
      e.preventDefault();
      openInlineAgentBar(state, callbacks, { source: 'shortcut-cmd-i' });
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === '`') {
      e.preventDefault();
      if (dockManager.layout.zones.bottom.collapsed) {
        dockManager.toggleZoneCollapse('bottom');
      }
      dockManager.focusPanel('terminal');
      const termInp = document.querySelector<HTMLInputElement>('#panel-terminal .term-cmd-input');
      termInp?.focus();
      return;
    }
    if (mod && e.shiftKey && key === 'g') {
      e.preventDefault();
      dockManager.focusPanel('scm');
      renderScmPanel(state, callbacks);
      return;
    }
    if (mod && key === 's') {
      e.preventDefault();
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      void saveSolutionToDisk(state.solution, { saveAs: e.shiftKey }).then(() => solutionExplorer?.render());
      return;
    }
    if (mod && e.shiftKey && key === 'l') {
      e.preventDefault();
      void runRealLeanVerification();
      return;
    }
    if (mod && e.shiftKey && key === 'f') {
      e.preventDefault();
      dockManager.focusPanel('palette');
      const palInp = document.getElementById('paletteSearchInput') as HTMLInputElement | null;
      palInp?.focus();
      palInp?.select();
      return;
    }
    if ((e.key === 'F1' || (mod && e.key === '/')) && !anyModalOpen) {
      e.preventDefault();
      openKeyboardShortcutsModal();
      return;
    }
    if (anyModalOpen || inFormField) return;

    if (e.key === '?' && !mod && !e.altKey) {
      e.preventDefault();
      openKeyboardShortcutsModal();
      return;
    }

    // Toggle IDE sidebars (⌘B left dock, ⌘J bottom console)
    if (mod && key === 'b') {
      e.preventDefault();
      const leftDock = document.getElementById('dockLeft');
      if (leftDock) {
        const nextHidden = !leftDock.hidden;
        leftDock.hidden = nextHidden;
        showToast(nextHidden ? 'Collapsed Left Sidebar (⌘B)' : 'Expanded Left Sidebar (⌘B)');
      }
      return;
    }
    if (mod && key === 'j') {
      e.preventDefault();
      const bottomDock = document.getElementById('dockBottom');
      if (bottomDock) {
        const nextHidden = !bottomDock.hidden;
        bottomDock.hidden = nextHidden;
        if (!nextHidden) dockManager.focusPanel('console');
        showToast(nextHidden ? 'Collapsed Verification Console (⌘J)' : 'Expanded Verification Console (⌘J)');
      }
      return;
    }

    // Xcode / Visual Studio Pro IDE Shortcuts: ⇧⌘F (Search), ⇧⌘B (Build Scheme), ⇧F12 (Find Refs), ⌘. (Quick Actions), Alt+Shift+I (Instruments)
    if (mod && e.shiftKey && key === 'f') {
      e.preventDefault();
      ideWorkbenchController.openWorkspaceSearch();
      return;
    }
    if (mod && e.shiftKey && key === 'b') {
      e.preventDefault();
      ideWorkbenchController.runActiveBuild(true);
      return;
    }
    if (e.shiftKey && !mod && e.key === 'F12') {
      e.preventDefault();
      ideWorkbenchController.findReferencesForSelection();
      return;
    }
    if (mod && !e.shiftKey && e.key === '.') {
      e.preventDefault();
      ideWorkbenchController.openQuickRefactorMenu();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 'i') {
      e.preventDefault();
      ideWorkbenchController.openProfilerTab('instruments');
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 'b') {
      e.preventDefault();
      ideWorkbenchController.toggleBookmarkForSelection();
      return;
    }
    // Round 2 Xcode / Visual Studio Shortcuts: Alt+F12 (Peek Def), Alt+←/→ (Nav History), ⇧⌘L (Snippets), Alt+⇧+A (Analyzer), Alt+⇧+O (Organizer), Alt+⇧+T (Tests)
    if (e.altKey && !e.shiftKey && !mod && e.key === 'F12') {
      e.preventDefault();
      ideWorkbenchController.openPeekDefinition();
      return;
    }
    if (e.altKey && !e.shiftKey && !mod && e.key === 'ArrowLeft') {
      e.preventDefault();
      ideWorkbenchController.navigateBack();
      return;
    }
    if (e.altKey && !e.shiftKey && !mod && e.key === 'ArrowRight') {
      e.preventDefault();
      ideWorkbenchController.navigateForward();
      return;
    }
    if (mod && e.shiftKey && key === 'l') {
      e.preventDefault();
      ideWorkbenchController.openSnippetsLibrary();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 'a') {
      e.preventDefault();
      ideWorkbenchController.openStaticAnalyzer();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 'o') {
      e.preventDefault();
      ideWorkbenchController.openOrganizer();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 't') {
      e.preventDefault();
      ideWorkbenchController.openTestNavigator(true);
      return;
    }
    // Round 3 Xcode / Visual Studio Shortcuts: ⇧⌘O / Ctrl+T (Quick Open Omnibox), Alt+⇧+D (Architecture .dgml), Alt+⇧+C (Git Changes & Stash)
    if ((mod && e.shiftKey && key === 'o') || (e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && key === 't')) {
      e.preventDefault();
      ideWorkbenchController.openQuickOpen();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 'd') {
      e.preventDefault();
      ideWorkbenchController.openArchitecture();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 'c') {
      e.preventDefault();
      ideWorkbenchController.openGitChanges();
      return;
    }
    // JetBrains Pro IDE Shortcuts: Alt+Delete (Safe Delete), Ctrl+Alt+T (Refactor This), Alt+Shift+H (HTTP Client & Code Cleanup)
    if (e.altKey && !e.shiftKey && !mod && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault();
      ideWorkbenchController.openJetBrainsTab('refactor');
      return;
    }
    if (e.ctrlKey && e.altKey && !e.shiftKey && key === 't') {
      e.preventDefault();
      openAstRefactoringModal({ domain: 'all' });
      return;
    }
    if (e.ctrlKey && e.altKey && !e.shiftKey && key === 'z') {
      e.preventDefault();
      openUndoRedoPreviewPopover();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 'h') {
      e.preventDefault();
      ideWorkbenchController.openJetBrainsHttpClient();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 'm') {
      e.preventDefault();
      ideWorkbenchController.openDotMemory();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 'p') {
      e.preventDefault();
      ideWorkbenchController.cycleCanvasHeatMode();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 'b') {
      e.preventDefault();
      ideWorkbenchController.openNativeCompiler();
      return;
    }

    // Alt+Shift+S = Open IDE State & Snapshot Manager, Alt+Shift+K = Instant Quick Snapshot, Alt+G = Guided Tutorials Hub
    if (e.altKey && !e.shiftKey && !mod && key === 'g') {
      e.preventDefault();
      tutorialController.openHub();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 's') {
      e.preventDefault();
      openIdeStateManagerDialog();
      return;
    }
    if (e.altKey && e.shiftKey && !mod && key === 'k') {
      e.preventDefault();
      void ideStateManager.takeQuickSnapshot();
      return;
    }

    // Alt+1 .. Alt+9 instant Stage Mode switcher
    if (e.altKey && !mod && !e.shiftKey && /^[1-9]$/.test(e.key)) {
      const stageMap: Record<string, Parameters<typeof setCenterStageMode>[0]> = {
        '1': 'graph',
        '2': 'design_split',
        '3': 'design',
        '4': 'code',
        '5': 'appflow',
        '6': 'explode',
        '7': 'orbit3d',
        '8': 'multi',
        '9': 'scratchpad'
      };
      const nextMode = stageMap[e.key];
      if (nextMode) {
        e.preventDefault();
        setCenterStageMode(nextMode);
        return;
      }
    }

    // In full Design Mode (or Split Mode while focused in Designer), let design-canvas-stage.ts own canvas shortcuts
    const inDesignerFocus =
      state.centerStageMode === 'design' ||
      (state.centerStageMode === 'design_split' && lastInteractionZone === 'design');

    const canvasFocused =
      !inDesignerFocus &&
      (state.centerStageMode === 'graph' || state.centerStageMode === 'design_split') &&
      lastInteractionInCanvas &&
      (!activeEl || activeEl === document.body || Boolean(activeEl.closest('#canvasViewport')));

    if (mod && key === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && key === 'y') {
      e.preventDefault();
      redo();
      return;
    }
    if (mod && key === 'a' && canvasFocused) {
      e.preventDefault();
      setSelection(state.nodes.map((n) => n.id));
      showToast(`Selected all ${state.nodes.length} nodes`);
      return;
    }
    if (mod && key === 'c' && canvasFocused && state.selectedNodeIds.size > 0) {
      e.preventDefault();
      copySelection();
      return;
    }
    if (mod && key === 'x' && canvasFocused && state.selectedNodeIds.size > 0) {
      e.preventDefault();
      cutSelection();
      return;
    }
    if (mod && key === 'v' && canvasFocused && state.clipboard) {
      e.preventDefault();
      pasteClipboard();
      return;
    }
    if (mod && key === 'd' && canvasFocused && state.selectedNodeIds.size > 0) {
      e.preventDefault();
      duplicateSelection();
      return;
    }
    if (mod && key === 'g' && canvasFocused && state.selectedNodeIds.size > 0) {
      e.preventDefault();
      groupSelection();
      return;
    }

    // Graph Canvas F2 rename, Alt+L auto-layout & Arrow nudge
    if (canvasFocused && e.key === 'F2' && state.selectedNodeIds.size === 1) {
      e.preventDefault();
      const target = getNodeById(state.nodes, getPrimarySelectedNodeId(state));
      if (target) {
        const next = window.prompt(`Rename "${target.name}":`, target.name);
        if (next && next.trim() && next.trim() !== target.name) {
          pushHistory(state);
          target.name = next.trim();
          refreshAll({ rebuildPreview: true });
          showToast(`✎ Renamed to "${target.name}"`);
        }
      }
      return;
    }
    if (canvasFocused && e.altKey && !mod && key === 'l') {
      e.preventDefault();
      document.getElementById('autoLayoutBtn')?.click();
      return;
    }
    if (
      canvasFocused &&
      !mod &&
      !e.altKey &&
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) &&
      state.selectedNodeIds.size > 0
    ) {
      e.preventDefault();
      const step = e.shiftKey ? 32 : 8;
      const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
      const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
      pushHistory(state);
      for (const id of state.selectedNodeIds) {
        const n = getNodeById(state.nodes, id);
        if (n) {
          n.x = Math.round(n.x + dx);
          n.y = Math.round(n.y + dy);
        }
      }
      callbacks.renderNodes();
      callbacks.renderEdges();
      return;
    }

    if (e.key === 'Escape' && !inDesignerFocus) {
      if (state.wiring) cancelWiring(state, callbacks);
      else if (state.selectedNodeIds.size > 0) setSelection([]);
    } else if ((e.key === 'f' || e.key === 'F') && !mod && !e.altKey && canvasFocused) {
      e.preventDefault();
      fitGraphToView(state, callbacks.renderEdges, callbacks, {
        selectedOnly: state.selectedNodeIds.size > 0
      });
    } else if (e.key === '0' && !mod && !e.altKey && canvasFocused) {
      e.preventDefault();
      state.zoom = 1;
      state.panX = 40;
      state.panY = 40;
      applyCanvasTransform(state, callbacks);
      showToast('Reset canvas view to origin (0, 0) at 100%');
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && canvasFocused) {
      if (e.altKey && state.selectedNodeIds.size === 1) {
        e.preventDefault();
        const primary = getPrimarySelectedNodeId(state);
        if (primary) healBypassNode(primary);
      } else if (state.selectedEdgeId) {
        e.preventDefault();
        deleteEdge(state.selectedEdgeId);
      } else if (state.selectedNodeIds.size > 0) {
        e.preventDefault();
        deleteSelection();
      }
    }
  });

  window.addEventListener('resize', () => {
    requestAnimationFrame(() => callbacks.renderEdges());
  });

  // JetBrains Iconic Double-Shift ("Search Everywhere") listener
  let lastShiftTapAt = 0;
  window.addEventListener('keyup', (e) => {
    if (e.key !== 'Shift' || e.ctrlKey || e.metaKey || e.altKey) {
      lastShiftTapAt = 0;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    const now = Date.now();
    if (now - lastShiftTapAt > 40 && now - lastShiftTapAt < 340) {
      lastShiftTapAt = 0;
      ideWorkbenchController.openQuickOpen();
    } else {
      lastShiftTapAt = now;
    }
  });

  // Initialize Xcode & Visual Studio Pro IDE Workbench (Symbols, Search, Instruments, Build Schemes, Packages, Catalogs & Metrics)
  ideWorkbenchController.init({
    state,
    callbacks,
    focusPanel: (panel) => {
      dockManager.focusPanel(panel);
    },
    applyGraph: (nextGraph, pushHistory = true) => {
      if (pushHistory) callbacks.recordHistory();
      loadSpecGraph(nextGraph, false);
    },
    openAgentWithPrompt: (promptText) => {
      dockManager.focusPanel('mcp');
      requestAnimationFrame(() => {
        const inp = document.querySelector<HTMLTextAreaElement | HTMLInputElement>('#panel-mcp textarea, #panel-mcp input[type="text"]');
        if (inp) {
          inp.value = promptText;
          inp.focus();
        }
      });
    },
    launchTutorial: (tutorialId) => {
      void tutorialController.startGuidedTutorial(tutorialId);
    }
  });

  // Register Unified AST Refactoring Workbench & Transactional Undo/Redo Preview callbacks
  registerRefactoringWorkbenchCallbacks({
    state,
    applyRefactoredGraph: (nextGraph, label, category, domain) => {
      loadSpecGraph(nextGraph, false, { label, category, domain });
      ideWorkbenchController.renderAll();
    },
    jumpHistory,
    onRerenderWorkbench: () => ideWorkbenchController.renderAll()
  });

  // Initialize Rule 12 Interactive Guided Visual Tutorials, Feature Help, From-Scratch Builder & Compact Showcase Player
  tutorialController.init({
    setStageMode: (mode) => setCenterStageMode(mode),
    focusDockPanel: (panel) => {
      dockManager.focusPanel(panel);
    },
    selectNodeByIndex: (index) => {
      const target = state.nodes[Math.max(0, Math.min(state.nodes.length - 1, index))];
      if (target) setSelection([target.id]);
    },
    loadPreset: (presetKey) => {
      if (presetKey in PRESETS) loadPreset(presetKey as PresetKey);
    },
    buildPresetPhase: (presetKey, phase) => {
      const phaseGraph = buildPresetPhaseGraph(presetKey, phase);
      state.solutionClosed = false;
      state.presetKey = presetKey;
      loadSpecGraph(phaseGraph, true);
      requestAnimationFrame(() => fitGraphToView(state, callbacks.renderEdges, callbacks));
    },
    createBlankSolution: (name) => {
      const sln = createBlankSolution(name || 'Learning Sandbox');
      state.solutionClosed = false;
      loadSolution(sln);
      requestAnimationFrame(() => fitGraphToView(state, callbacks.renderEdges, callbacks));
    },
    enterLearningSandbox: (setupFn) => ideStateManager.enterLearningSandbox(setupFn),
    exitLearningSandbox: () => ideStateManager.exitLearningSandbox(),
    isLearningSandboxActive: () => ideStateManager.isLearningSandboxActive(),
    openDialog: (dlg) => {
      if (dlg === 'ide_states') openIdeStateManagerDialog();
      else if (dlg === 'samples') openSampleSelector();
      else if (dlg === 'export_wizard') openExportWizardModal(state, callbacks, state.activeCodeTarget);
      else if (dlg === 'design_interop') document.getElementById('openDesignInteropBtn')?.click();
      else if (dlg === 'shortcuts') openKeyboardShortcutsModal();
      else if (dlg === 'command_palette') searchDialog.open();
    },
    closeDialogs: () => {
      document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((d) => {
        if (d.id !== 'tutorialHubDialog') d.close();
      });
    },
    getCurrentStageMode: () => state.centerStageMode,
    getActiveDockPanels: () =>
      (['left', 'right', 'bottom', 'centerSplit'] as const)
        .map((z) => dockManager.layout.zones[z].active)
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
  });

  document.getElementById('tutorialsHubBtn')?.addEventListener('click', () => {
    tutorialController.openHub();
  });

  window.addEventListener('leanui:open-panel-tutorial', (ev) => {
    const detail = (ev as CustomEvent<{ panelId: Parameters<typeof tutorialController.startForDockPanel>[0]; mode: 'guided' | 'showcase' | 'help' }>).detail;
    if (detail?.panelId) {
      tutorialController.startForDockPanel(detail.panelId, detail.mode || 'guided');
    }
  });

  window.addEventListener('leanui:open-sample-tutorial', (ev) => {
    const detail = (ev as CustomEvent<{ presetKey: PresetKey; mode: 'guided' | 'showcase' | 'help' }>).detail;
    if (detail?.presetKey) {
      tutorialController.startForSamplePreset(detail.presetKey, detail.mode || 'guided');
    }
  });

  // Initialize Full Versioned IDE State & Project Snapshot Manager
  const syncTopbarIdeStateBadge = () => {
    const badge = document.getElementById('ideStateBadge');
    const btn = document.getElementById('ideStateBtn');
    const activeProj = ideStateManager.getActiveProject();
    const count = activeProj ? ideStateManager.countRecordsInProject(activeProj.id) : 0;
    if (badge) {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    }
    if (btn && activeProj) {
      btn.title = `IDE State & Snapshot Manager — Project: ${activeProj.name} (${count} saved) · Alt+Shift+S`;
    }
  };
  ideStateManager.subscribe(syncTopbarIdeStateBadge);

  const flushLiveOnUnload = () => {
    ideStateManager.flushLiveAutoSaveSync();
  };
  window.addEventListener('pagehide', flushLiveOnUnload);
  window.addEventListener('beforeunload', flushLiveOnUnload);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      ideStateManager.flushLiveAutoSaveSync();
    }
  });

  void ideStateManager
    .init(
      {
        state,
        callbacks,
        dockManager,
        readThemePreferences: () => {
          const rawDensity = document.documentElement.getAttribute('data-density');
          const density: 'compact' | 'comfortable' | 'spacious' =
            rawDensity === 'compact'
              ? 'compact'
              : rawDensity === 'touch' || rawDensity === 'spacious'
                ? 'spacious'
                : 'comfortable';
          const previewViewport: 'desktop' | 'tablet' | 'mobile' = previewFrame?.classList.contains('vp-mobile')
            ? 'mobile'
            : previewFrame?.classList.contains('vp-tablet')
              ? 'tablet'
              : 'desktop';
          return {
            colorScheme: getStoredScheme() ?? 'system',
            contrast: document.documentElement.getAttribute('data-contrast') === 'aaa' ? 'aaa' : 'standard',
            density,
            previewViewport
          };
        },
        applyThemePreferences: (prefs) => {
          if (prefs.colorScheme) {
            const nextStored = prefs.colorScheme === 'system' ? null : prefs.colorScheme;
            try {
              if (nextStored) localStorage.setItem('color-scheme', nextStored);
              else localStorage.removeItem('color-scheme');
            } catch {
              // ignore
            }
            applySchemeMeta(nextStored);
          }
          if (prefs.contrast) {
            applyContrast(prefs.contrast === 'aaa');
          }
          if (prefs.density) {
            applyDensity(prefs.density === 'spacious' ? 'touch' : prefs.density);
          }
          if (prefs.previewViewport) {
            applyPreviewViewport(prefs.previewViewport);
          }
        },
        onAfterRestore: () => {
          syncSamplePickerLabel(state.solution.name);
          syncCodeDockTargetUI(state, callbacks);
          if (previewLocaleSel) previewLocaleSel.value = state.previewLocale || 'en';
          renderNodes(state, callbacks);
          setCenterStageMode(state.centerStageMode);
          applyCanvasTransform(state, callbacks);
          refreshAll({ rebuildPreview: true });
          renderDocSplitPane(state, callbacks);
          callbacks.renderRuntimeMonitor?.();
          renderDocumentTabs();
          solutionExplorer?.render();
          syncTopbarIdeStateBadge();
          requestAnimationFrame(() => callbacks.renderEdges());
        }
      },
      { autoRestoreLive: true }
    )
    .then(async ({ restoredLive, hasLayoutFallback }) => {
      if (!restoredLive) {
        const restored = loadLastActiveSolutionFromBrowser();
        loadSolution(restored ?? state.solution);
        if (hasLayoutFallback) {
          await ideStateManager.restoreLiveLayoutFallback();
        }
      }
      ideStateManager.markHydrationComplete();
      syncTopbarIdeStateBadge();
    })
    .catch(() => {
      const restored = loadLastActiveSolutionFromBrowser();
      loadSolution(restored ?? state.solution);
      ideStateManager.markHydrationComplete();
      syncTopbarIdeStateBadge();
    });
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
