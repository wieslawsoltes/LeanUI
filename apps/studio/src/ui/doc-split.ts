import { renderDiagramSvg, type FerroUIMvvmArtifact, type FerroUISyntax, type UnoMvvmArtifact } from '@leanui/codegen';
import {
  computeInitialStateMap,
  escapeHtml,
  exportGraphToFigmaBundle,
  findModuleInSolution,
  formatUnifiedPatch,
  getAllModules,
  type SpecGraph
} from '@leanui/core';
import {
  toRuntimeGraph,
  type DocLayoutBranch,
  type DocLayoutLeaf,
  type DocLayoutNode,
  type DocSplitDirection,
  type DocSplitModuleViewMode,
  type EditorTab,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { syncAgenticIdeSignals } from './agent-bridge.js';
import {
  ALL_CODE_TARGETS,
  CODE_TARGET_META,
  clearCodeBaselineCache,
  getCodeTargetFileName,
  renderCodeArtifactIntoEl,
  renderCodePanels
} from './code-panels.js';
import { type StudioContextMenuEntry } from './context-menu.js';
import { showToast } from './dom.js';
import { renderIcon, type UiIconName } from './icons.js';
import { renderLiveModuleUi } from './module-live-renderer.js';
import type { CodeTarget } from './source-map.js';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';

const DOC_SPLIT_STORAGE_KEY = 'leanui_doc_split_v2';
const MAX_SPLIT_LEAVES = 6; // Primary + up to 5 simultaneous secondary split panes

export type DocSplitPresetId =
  | 'all_5_outputs'
  | 'design_two_outputs'
  | 'quad_2x2'
  | 'web_3col'
  | 'native_3col'
  | 'top_bottom_outputs';

interface PersistedDocSplitPrefs {
  secondaryModuleView: DocSplitModuleViewMode;
  secondaryCodeDiffMode: 'off' | 'inline' | 'split';
}

let lastTreeStructureSig = '';

function makePrimaryLeaf(): DocLayoutLeaf {
  return {
    kind: 'leaf',
    id: 'primary',
    tabs: [],
    activeTabId: null,
    moduleView: 'design',
    codeDiffMode: 'off'
  };
}

function nextPaneId(state: StudioState): string {
  const id = `pane_${state.docSplit.nextPaneSeq++}`;
  return id;
}

function nextBranchId(state: StudioState): string {
  const id = `branch_${state.docSplit.nextPaneSeq++}`;
  return id;
}

function saveDocSplitPrefs(state: StudioState): void {
  try {
    const payload: PersistedDocSplitPrefs = {
      secondaryModuleView: state.docSplit.secondaryModuleView,
      secondaryCodeDiffMode: state.docSplit.secondaryCodeDiffMode
    };
    localStorage.setItem(DOC_SPLIT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function loadDocSplitPrefs(state: StudioState): void {
  try {
    const raw = localStorage.getItem(DOC_SPLIT_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<PersistedDocSplitPrefs>;
    if (parsed.secondaryModuleView && ['design', 'preview', 'graph', 'code'].includes(parsed.secondaryModuleView)) {
      state.docSplit.secondaryModuleView = parsed.secondaryModuleView;
    }
    if (parsed.secondaryCodeDiffMode && ['off', 'inline', 'split'].includes(parsed.secondaryCodeDiffMode)) {
      state.docSplit.secondaryCodeDiffMode = parsed.secondaryCodeDiffMode;
    }
  } catch {
    // ignore
  }
}

function detectTheme(): 'light' | 'dark' {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === 'dark' || explicit === 'light') return explicit;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content?.trim();
  if (meta === 'dark' || meta === 'light') return meta;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function notifySplitLayoutChanged(callbacks: StudioCallbacks): void {
  requestAnimationFrame(() => {
    callbacks.renderEdges();
    window.dispatchEvent(new CustomEvent('leanui:doc-split-resized'));
  });
}

function iconForTab(tab: EditorTab): UiIconName {
  if (tab.kind === 'code') {
    return CODE_TARGET_META[tab.codeTarget || 'lean'].icon;
  }
  if (tab.kind === 'workflow') return 'workflow';
  return 'graph';
}

function resolveTabGraph(state: StudioState, tab: EditorTab): SpecGraph {
  if (tab.kind === 'module' && tab.moduleId && tab.moduleId !== state.activeModuleId) {
    const found = findModuleInSolution(state.solution, tab.moduleId);
    if (found) return found.module.graph;
  }
  return toRuntimeGraph(state);
}

/* =========================================================================
 * RECURSIVE SPLIT TREE HELPERS
 * ========================================================================= */

export function collectDocLeaves(node: DocLayoutNode, out: DocLayoutLeaf[] = []): DocLayoutLeaf[] {
  if (node.kind === 'leaf') {
    out.push(node);
    return out;
  }
  for (const ch of node.children) collectDocLeaves(ch, out);
  return out;
}

function findLeafById(node: DocLayoutNode, id: string): DocLayoutLeaf | null {
  if (node.kind === 'leaf') return node.id === id ? node : null;
  for (const ch of node.children) {
    const found = findLeafById(ch, id);
    if (found) return found;
  }
  return null;
}

function computeTreeOrientation(root: DocLayoutNode): 'none' | 'horizontal' | 'vertical' | 'tree' {
  if (root.kind === 'leaf') return 'none';
  const hasNestedBranch = root.children.some((c) => c.kind === 'branch');
  if (hasNestedBranch) return 'tree';
  return root.direction;
}

function computeStructureSig(node: DocLayoutNode): string {
  if (node.kind === 'leaf') return `L:${node.id}`;
  return `B:${node.id}:${node.direction}:[${node.children.map(computeStructureSig).join(',')}]`;
}

function syncLegacyDocSplitFields(state: StudioState): void {
  const ds = state.docSplit;
  const leaves = collectDocLeaves(ds.root);
  const secondaryLeaves = leaves.filter((l) => l.id !== 'primary');
  ds.orientation = computeTreeOrientation(ds.root);

  if (secondaryLeaves.length === 0) {
    ds.activePaneId = 'primary';
    ds.activeGroup = 'primary';
    ds.secondaryTabs = [];
    ds.secondaryActiveTabId = null;
    return;
  }

  const activeSec = secondaryLeaves.find((l) => l.id === ds.activePaneId) || secondaryLeaves[0];
  ds.secondaryTabs = activeSec.tabs;
  ds.secondaryActiveTabId = activeSec.activeTabId;
  ds.secondaryModuleView = activeSec.moduleView;
  ds.secondaryCodeDiffMode = activeSec.codeDiffMode;
  ds.activeGroup = ds.activePaneId === 'primary' ? 'primary' : 'secondary';
}

function normalizeTree(node: DocLayoutNode): DocLayoutNode {
  if (node.kind === 'leaf') return node;
  const nextChildren: DocLayoutNode[] = [];
  const nextWeights: number[] = [];
  for (let i = 0; i < node.children.length; i++) {
    const norm = normalizeTree(node.children[i]);
    const w = node.weights[i] > 0 ? node.weights[i] : 1;
    // Flatten nested branch of identical direction to keep resizers clean & flat
    if (norm.kind === 'branch' && norm.direction === node.direction) {
      const sumW = norm.weights.reduce((a, b) => a + b, 0) || 1;
      for (let j = 0; j < norm.children.length; j++) {
        nextChildren.push(norm.children[j]);
        nextWeights.push((norm.weights[j] / sumW) * w);
      }
    } else {
      nextChildren.push(norm);
      nextWeights.push(w);
    }
  }
  if (nextChildren.length === 0) return makePrimaryLeaf();
  if (nextChildren.length === 1) return nextChildren[0];
  return {
    kind: 'branch',
    id: node.id,
    direction: node.direction,
    children: nextChildren,
    weights: nextWeights
  };
}

function insertSplitLeafIntoTree(
  root: DocLayoutNode,
  state: StudioState,
  targetPaneId: string,
  newLeaf: DocLayoutLeaf,
  direction: DocSplitDirection,
  position: 'before' | 'after'
): { root: DocLayoutNode; inserted: boolean } {
  if (root.kind === 'leaf') {
    if (root.id !== targetPaneId) return { root, inserted: false };
    const children = position === 'before' ? [newLeaf, root] : [root, newLeaf];
    return {
      root: {
        kind: 'branch',
        id: nextBranchId(state),
        direction,
        children,
        weights: [1, 1]
      },
      inserted: true
    };
  }

  // If target leaf is a direct child AND branch direction matches, insert adjacent cleanly!
  const directIdx = root.children.findIndex((c) => c.kind === 'leaf' && c.id === targetPaneId);
  if (directIdx !== -1 && root.direction === direction) {
    const insertIdx = position === 'before' ? directIdx : directIdx + 1;
    const share = (root.weights[directIdx] || 1) * 0.5;
    const nextChildren = [...root.children];
    const nextWeights = [...root.weights];
    nextWeights[directIdx] = share;
    nextChildren.splice(insertIdx, 0, newLeaf);
    nextWeights.splice(insertIdx, 0, share);
    return {
      root: { ...root, children: nextChildren, weights: nextWeights },
      inserted: true
    };
  }

  for (let i = 0; i < root.children.length; i++) {
    const res = insertSplitLeafIntoTree(root.children[i], state, targetPaneId, newLeaf, direction, position);
    if (res.inserted) {
      const nextChildren = [...root.children];
      nextChildren[i] = res.root;
      return {
        root: { ...root, children: nextChildren },
        inserted: true
      };
    }
  }
  return { root, inserted: false };
}

function removeLeafFromTree(node: DocLayoutNode, paneId: string): DocLayoutNode | null {
  if (node.kind === 'leaf') {
    return node.id === paneId ? null : node;
  }
  const nextChildren: DocLayoutNode[] = [];
  const nextWeights: number[] = [];
  for (let i = 0; i < node.children.length; i++) {
    const kept = removeLeafFromTree(node.children[i], paneId);
    if (kept) {
      nextChildren.push(kept);
      nextWeights.push(node.weights[i] || 1);
    }
  }
  if (nextChildren.length === 0) return null;
  if (nextChildren.length === 1) return nextChildren[0];
  return { ...node, children: nextChildren, weights: nextWeights };
}

function equalizeBranchWeights(node: DocLayoutNode): void {
  if (node.kind === 'leaf') return;
  node.weights = node.children.map(() => 1);
  for (const ch of node.children) equalizeBranchWeights(ch);
}

function pickNextUnopenedCodeTarget(state: StudioState): CodeTarget {
  const openTargets = new Set<CodeTarget>();
  const pTab = state.openTabs.find((t) => t.id === state.activeTabId);
  if (pTab?.kind === 'code' && pTab.codeTarget) openTargets.add(pTab.codeTarget);
  if (state.centerStageMode === 'code') openTargets.add(state.activeCodeTarget);
  for (const leaf of collectDocLeaves(state.docSplit.root)) {
    if (leaf.id === 'primary') continue;
    const active = leaf.tabs.find((t) => t.id === leaf.activeTabId) || leaf.tabs[0];
    if (active?.kind === 'code' && active.codeTarget) openTargets.add(active.codeTarget);
  }
  const preferredOrder: CodeTarget[] = ['tsx', 'lean', 'html', 'uno', 'ferro'];
  return preferredOrder.find((t) => !openTargets.has(t)) || 'tsx';
}

function makeCodeTab(target: CodeTarget, state: StudioState): EditorTab {
  return {
    id: `code:${target}`,
    kind: 'code',
    codeTarget: target,
    title: getCodeTargetFileName(target, state)
  };
}

function makeActiveModuleTab(state: StudioState, moduleId?: string): EditorTab {
  const found = findModuleInSolution(state.solution, moduleId || state.activeModuleId);
  return {
    id: `mod:${found?.module.id || state.activeModuleId || 'active'}`,
    kind: 'module',
    moduleId: found?.module.id || state.activeModuleId,
    title: found?.module.name || state.appTitle || 'Module',
    projectColor: found?.project.color
  };
}

/**
 * Syncs all split code/module tab filenames whenever appTitle or Uno/FerroUI artifact changes.
 */
export function syncDocSplitTabTitles(state: StudioState): void {
  for (const leaf of collectDocLeaves(state.docSplit.root)) {
    if (leaf.id === 'primary') continue;
    for (const t of leaf.tabs) {
      if (t.kind === 'code' && t.codeTarget) {
        t.title = getCodeTargetFileName(t.codeTarget, state);
      } else if (t.kind === 'module' && t.moduleId) {
        const found = findModuleInSolution(state.solution, t.moduleId);
        if (found) t.title = found.module.name;
      }
    }
  }
}

/* =========================================================================
 * PUBLIC SPLIT ACTIONS
 * ========================================================================= */

/**
 * Opens ANY document tab in a split pane — either creating a NEW recursive split pane
 * (`newPane: true`, default when adding another output/document) or adding to a specific pane.
 */
export function openDocumentInSplit(
  state: StudioState,
  callbacks: StudioCallbacks,
  tab: EditorTab,
  direction: DocSplitDirection = 'horizontal',
  opts?: {
    targetPaneId?: string;
    position?: 'before' | 'after';
    newPane?: boolean;
    moduleView?: DocSplitModuleViewMode;
  }
): void {
  const ds = state.docSplit;
  const leaves = collectDocLeaves(ds.root);
  const targetPaneId = opts?.targetPaneId || 'primary';
  const position = opts?.position || 'after';
  const forceNewPane = opts?.newPane ?? true;

  // If targeting a specific existing secondary pane without creating a new pane, add/focus tab inside it
  if (!forceNewPane && targetPaneId !== 'primary') {
    const existingLeaf = findLeafById(ds.root, targetPaneId);
    if (existingLeaf) {
      const existingTab = existingLeaf.tabs.find((t) => t.id === tab.id);
      if (existingTab) existingTab.title = tab.title;
      else existingLeaf.tabs.push({ ...tab });
      existingLeaf.activeTabId = tab.id;
      if (opts?.moduleView) existingLeaf.moduleView = opts.moduleView;
      ds.activePaneId = existingLeaf.id;
      syncLegacyDocSplitFields(state);
      saveDocSplitPrefs(state);
      renderDocSplitPane(state, callbacks);
      syncAgenticIdeSignals(state);
      return;
    }
  }

  // If max leaves reached, add as tab inside the last secondary pane instead of blocking
  if (leaves.length >= MAX_SPLIT_LEAVES) {
    const fallbackLeaf = leaves.find((l) => l.id === targetPaneId && l.id !== 'primary') || leaves[leaves.length - 1];
    if (fallbackLeaf && fallbackLeaf.id !== 'primary') {
      const existingTab = fallbackLeaf.tabs.find((t) => t.id === tab.id);
      if (existingTab) existingTab.title = tab.title;
      else fallbackLeaf.tabs.push({ ...tab });
      fallbackLeaf.activeTabId = tab.id;
      if (opts?.moduleView) fallbackLeaf.moduleView = opts.moduleView;
      ds.activePaneId = fallbackLeaf.id;
      syncLegacyDocSplitFields(state);
      saveDocSplitPrefs(state);
      renderDocSplitPane(state, callbacks);
      syncAgenticIdeSignals(state);
      showToast(`Added ${tab.title} as tab (max ${MAX_SPLIT_LEAVES} simultaneous split panes)`);
      return;
    }
  }

  const newLeaf: DocLayoutLeaf = {
    kind: 'leaf',
    id: nextPaneId(state),
    tabs: [{ ...tab }],
    activeTabId: tab.id,
    moduleView: opts?.moduleView ?? ds.secondaryModuleView ?? 'design',
    codeDiffMode: ds.secondaryCodeDiffMode ?? 'off'
  };

  const res = insertSplitLeafIntoTree(ds.root, state, targetPaneId, newLeaf, direction, position);
  ds.root = normalizeTree(res.root);
  ds.activePaneId = newLeaf.id;
  syncLegacyDocSplitFields(state);
  saveDocSplitPrefs(state);
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
}

/**
 * Splits an existing Primary Document Tab into a new Split Pane (via drag-to-split or tab context menu).
 */
export function splitDocumentTab(
  state: StudioState,
  callbacks: StudioCallbacks,
  tabId: string,
  direction: DocSplitDirection = 'horizontal',
  targetPaneId = 'primary',
  position: 'before' | 'after' = 'after'
): void {
  const idx = state.openTabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return;
  const tab = state.openTabs[idx];

  if (state.openTabs.length > 1) {
    state.openTabs.splice(idx, 1);
    if (state.activeTabId === tabId) {
      const nextPrimary = state.openTabs[Math.max(0, idx - 1)];
      if (nextPrimary) callbacks.switchTab(nextPrimary.id);
    }
    openDocumentInSplit(state, callbacks, tab, direction, { targetPaneId, position, newPane: true });
    window.dispatchEvent(new CustomEvent('leanui:refresh-doc-tabs'));
    showToast(`Split '${tab.title}' ${direction === 'horizontal' ? 'side-by-side' : 'top / bottom'}`);
    return;
  }

  // Primary has only 1 tab: keep it in Primary and open a smart companion output/module in the new pane!
  if (tab.kind === 'code') {
    const modTab = makeActiveModuleTab(state);
    openDocumentInSplit(state, callbacks, modTab, direction, { targetPaneId, position, newPane: true, moduleView: 'design' });
    showToast(`Opened ${modTab.title} alongside ${tab.title}`);
  } else {
    const nextTarget = pickNextUnopenedCodeTarget(state);
    const codeTab = makeCodeTab(nextTarget, state);
    openDocumentInSplit(state, callbacks, codeTab, direction, { targetPaneId, position, newPane: true });
    showToast(`Split ${tab.title} | ${codeTab.title}`);
  }
}

/**
 * Handles universal 5-zone drag-and-drop (`left`, `right`, `top`, `bottom`, `center`) from Primary tabs or Split Pane tabs!
 */
export function dropDocumentOnPane(
  state: StudioState,
  callbacks: StudioCallbacks,
  tab: EditorTab,
  targetPaneId: string,
  zone: 'left' | 'right' | 'top' | 'bottom' | 'center',
  sourcePaneId?: string
): void {
  const ds = state.docSplit;

  // Drop on center of Primary -> move tab to Primary
  if (zone === 'center' && targetPaneId === 'primary') {
    if (sourcePaneId && sourcePaneId !== 'primary') {
      moveSecondaryTabToPrimary(state, callbacks, sourcePaneId, tab.id);
    }
    return;
  }

  // Drop on center of a secondary pane -> dock tab into that pane
  if (zone === 'center' && targetPaneId !== 'primary') {
    if (sourcePaneId === targetPaneId) return;
    if (sourcePaneId === 'primary' && state.openTabs.length > 1) {
      const idx = state.openTabs.findIndex((t) => t.id === tab.id);
      if (idx !== -1) {
        state.openTabs.splice(idx, 1);
        if (state.activeTabId === tab.id && state.openTabs[0]) {
          callbacks.switchTab(state.openTabs[Math.max(0, idx - 1)].id);
        }
        window.dispatchEvent(new CustomEvent('leanui:refresh-doc-tabs'));
      }
    } else if (sourcePaneId && sourcePaneId !== 'primary') {
      const srcLeaf = findLeafById(ds.root, sourcePaneId);
      if (srcLeaf) {
        srcLeaf.tabs = srcLeaf.tabs.filter((t) => t.id !== tab.id);
        if (srcLeaf.tabs.length === 0) {
          ds.root = normalizeTree(removeLeafFromTree(ds.root, sourcePaneId) || makePrimaryLeaf());
        } else if (srcLeaf.activeTabId === tab.id) {
          srcLeaf.activeTabId = srcLeaf.tabs[0].id;
        }
      }
    }
    openDocumentInSplit(state, callbacks, tab, 'horizontal', { targetPaneId, newPane: false });
    showToast(`Docked '${tab.title}' into split pane`);
    return;
  }

  const direction: DocSplitDirection = zone === 'left' || zone === 'right' ? 'horizontal' : 'vertical';
  const position: 'before' | 'after' = zone === 'left' || zone === 'top' ? 'before' : 'after';

  if (sourcePaneId === 'primary') {
    splitDocumentTab(state, callbacks, tab.id, direction, targetPaneId, position);
    return;
  }

  // Dragging from one secondary pane to split another pane
  if (sourcePaneId && sourcePaneId !== 'primary') {
    const srcLeaf = findLeafById(ds.root, sourcePaneId);
    if (srcLeaf) {
      if (sourcePaneId === targetPaneId && srcLeaf.tabs.length <= 1) return;
      srcLeaf.tabs = srcLeaf.tabs.filter((t) => t.id !== tab.id);
      if (srcLeaf.tabs.length === 0) {
        ds.root = normalizeTree(removeLeafFromTree(ds.root, sourcePaneId) || makePrimaryLeaf());
      } else if (srcLeaf.activeTabId === tab.id) {
        srcLeaf.activeTabId = srcLeaf.tabs[0].id;
      }
    }
  }
  openDocumentInSplit(state, callbacks, tab, direction, { targetPaneId, position, newPane: true });
  showToast(`Split '${tab.title}' ${zone}`);
}

/**
 * Applies rich multi-output & complex recursive document layout presets in 1 click!
 */
export function applyDocSplitPreset(state: StudioState, callbacks: StudioCallbacks, preset: DocSplitPresetId): void {
  const ds = state.docSplit;
  const primary = makePrimaryLeaf();
  const makeCodeLeaf = (target: CodeTarget): DocLayoutLeaf => ({
    kind: 'leaf',
    id: nextPaneId(state),
    tabs: [makeCodeTab(target, state)],
    activeTabId: `code:${target}`,
    moduleView: 'code',
    codeDiffMode: ds.secondaryCodeDiffMode
  });
  const makeModLeaf = (view: DocSplitModuleViewMode): DocLayoutLeaf => {
    const tab = makeActiveModuleTab(state);
    return {
      kind: 'leaf',
      id: nextPaneId(state),
      tabs: [tab],
      activeTabId: tab.id,
      moduleView: view,
      codeDiffMode: ds.secondaryCodeDiffMode
    };
  };

  if (preset === 'all_5_outputs') {
    // Primary = Lean 4 (Code stage) + 4 simultaneous output panes in a crisp 3+2 Matrix!
    state.activeCodeTarget = 'lean';
    state.codeStageTargets = ['lean'];
    callbacks.setCenterStageMode('code');
    const tsxLeaf = makeCodeLeaf('tsx');
    const htmlLeaf = makeCodeLeaf('html');
    const unoLeaf = makeCodeLeaf('uno');
    const ferroLeaf = makeCodeLeaf('ferro');
    ds.root = normalizeTree({
      kind: 'branch',
      id: nextBranchId(state),
      direction: 'vertical',
      weights: [1, 1],
      children: [
        {
          kind: 'branch',
          id: nextBranchId(state),
          direction: 'horizontal',
          weights: [1, 1, 1],
          children: [primary, tsxLeaf, htmlLeaf]
        },
        {
          kind: 'branch',
          id: nextBranchId(state),
          direction: 'horizontal',
          weights: [1, 1],
          children: [unoLeaf, ferroLeaf]
        }
      ]
    });
    ds.activePaneId = tsxLeaf.id;
    showToast('All 5 Generated Outputs (Lean 4 · React · HTML · Uno C# · FerroUI)');
  } else if (preset === 'design_two_outputs') {
    callbacks.setCenterStageMode('design');
    const tsxLeaf = makeCodeLeaf('tsx');
    const leanLeaf = makeCodeLeaf('lean');
    ds.root = normalizeTree({
      kind: 'branch',
      id: nextBranchId(state),
      direction: 'horizontal',
      weights: [1.15, 1],
      children: [
        primary,
        {
          kind: 'branch',
          id: nextBranchId(state),
          direction: 'vertical',
          weights: [1, 1],
          children: [tsxLeaf, leanLeaf]
        }
      ]
    });
    ds.activePaneId = tsxLeaf.id;
    showToast('L-Split: Design | (React TSX / Lean 4)');
  } else if (preset === 'quad_2x2') {
    callbacks.setCenterStageMode('graph');
    const designLeaf = makeModLeaf('design');
    const leanLeaf = makeCodeLeaf('lean');
    const tsxLeaf = makeCodeLeaf('tsx');
    ds.root = normalizeTree({
      kind: 'branch',
      id: nextBranchId(state),
      direction: 'vertical',
      weights: [1, 1],
      children: [
        {
          kind: 'branch',
          id: nextBranchId(state),
          direction: 'horizontal',
          weights: [1, 1],
          children: [primary, designLeaf]
        },
        {
          kind: 'branch',
          id: nextBranchId(state),
          direction: 'horizontal',
          weights: [1, 1],
          children: [leanLeaf, tsxLeaf]
        }
      ]
    });
    ds.activePaneId = designLeaf.id;
    showToast('2×2 Quad: (Graph | Design) / (Lean 4 | React TSX)');
  } else if (preset === 'web_3col') {
    const tsxLeaf = makeCodeLeaf('tsx');
    const htmlLeaf = makeCodeLeaf('html');
    ds.root = normalizeTree({
      kind: 'branch',
      id: nextBranchId(state),
      direction: 'horizontal',
      weights: [1, 1, 1],
      children: [primary, tsxLeaf, htmlLeaf]
    });
    ds.activePaneId = tsxLeaf.id;
    showToast('3-Column Web Split: Primary | React TSX | HTML');
  } else if (preset === 'native_3col') {
    const unoLeaf = makeCodeLeaf('uno');
    const ferroLeaf = makeCodeLeaf('ferro');
    ds.root = normalizeTree({
      kind: 'branch',
      id: nextBranchId(state),
      direction: 'horizontal',
      weights: [1, 1, 1],
      children: [primary, unoLeaf, ferroLeaf]
    });
    ds.activePaneId = unoLeaf.id;
    showToast('3-Column Native Split: Primary | Uno C# | FerroUI Rust');
  } else {
    // top_bottom_outputs: Primary on top, Lean 4 | React TSX side-by-side on bottom
    const leanLeaf = makeCodeLeaf('lean');
    const tsxLeaf = makeCodeLeaf('tsx');
    ds.root = normalizeTree({
      kind: 'branch',
      id: nextBranchId(state),
      direction: 'vertical',
      weights: [1.1, 1],
      children: [
        primary,
        {
          kind: 'branch',
          id: nextBranchId(state),
          direction: 'horizontal',
          weights: [1, 1],
          children: [leanLeaf, tsxLeaf]
        }
      ]
    });
    ds.activePaneId = leanLeaf.id;
    showToast('T-Split: Primary / (Lean 4 | React TSX)');
  }

  syncLegacyDocSplitFields(state);
  saveDocSplitPrefs(state);
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
}

export function openAllGeneratedOutputsSplit(state: StudioState, callbacks: StudioCallbacks): void {
  applyDocSplitPreset(state, callbacks, 'all_5_outputs');
}

export function toggleDocSplitOrientation(state: StudioState, callbacks: StudioCallbacks): void {
  const ds = state.docSplit;
  if (ds.root.kind !== 'branch') return;
  ds.root.direction = ds.root.direction === 'horizontal' ? 'vertical' : 'horizontal';
  ds.root = normalizeTree(ds.root);
  syncLegacyDocSplitFields(state);
  saveDocSplitPrefs(state);
  renderDocSplitPane(state, callbacks);
  notifySplitLayoutChanged(callbacks);
}

export function equalizeDocSplitPanes(state: StudioState, callbacks: StudioCallbacks): void {
  equalizeBranchWeights(state.docSplit.root);
  lastTreeStructureSig = '';
  renderDocSplitPane(state, callbacks);
  notifySplitLayoutChanged(callbacks);
  showToast('Equalized all split pane sizes');
}

export function swapDocSplitPanes(state: StudioState, callbacks: StudioCallbacks, paneId?: string): void {
  const ds = state.docSplit;
  const leaves = collectDocLeaves(ds.root).filter((l) => l.id !== 'primary');
  const secLeaf = (paneId ? leaves.find((l) => l.id === paneId) : leaves.find((l) => l.id === ds.activePaneId)) || leaves[0];
  if (!secLeaf || !secLeaf.activeTabId) return;

  const pIdx = state.openTabs.findIndex((t) => t.id === state.activeTabId);
  const sIdx = secLeaf.tabs.findIndex((t) => t.id === secLeaf.activeTabId);
  if (pIdx === -1 || sIdx === -1) return;

  const pTab = state.openTabs[pIdx];
  const sTab = secLeaf.tabs[sIdx];
  if (pTab.id === sTab.id) {
    showToast('Both panes show the same document');
    return;
  }

  const prevPrimaryMode = state.centerStageMode;
  const prevSecView = secLeaf.moduleView;

  if (pTab.kind === 'module') {
    if (prevPrimaryMode === 'code') secLeaf.moduleView = 'code';
    else if (prevPrimaryMode === 'graph') secLeaf.moduleView = 'graph';
    else if (prevPrimaryMode === 'design' || prevPrimaryMode === 'design_split') secLeaf.moduleView = 'design';
  }

  state.openTabs = state.openTabs.filter((t) => t.id !== sTab.id);
  const insertPrimaryAt = Math.min(pIdx, state.openTabs.length);
  state.openTabs.splice(insertPrimaryAt, 1, sTab);

  secLeaf.tabs = secLeaf.tabs.filter((t) => t.id !== pTab.id);
  const insertSecAt = Math.min(sIdx, secLeaf.tabs.length);
  secLeaf.tabs.splice(insertSecAt, 1, pTab);
  secLeaf.activeTabId = pTab.id;

  callbacks.switchTab(sTab.id);
  if (sTab.kind === 'module') {
    const targetMode = prevSecView === 'code' ? 'code' : prevSecView === 'graph' ? 'graph' : 'design';
    callbacks.setCenterStageMode(targetMode);
  }
  syncLegacyDocSplitFields(state);
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
  showToast(`Swapped ${pTab.title} ⇄ ${sTab.title}`);
}

export function moveSecondaryTabToPrimary(
  state: StudioState,
  callbacks: StudioCallbacks,
  paneId: string,
  tabId: string
): void {
  const ds = state.docSplit;
  const leaf = findLeafById(ds.root, paneId);
  if (!leaf || leaf.id === 'primary') return;
  const idx = leaf.tabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return;
  const [tab] = leaf.tabs.splice(idx, 1);
  if (!state.openTabs.some((t) => t.id === tab.id)) {
    state.openTabs.push(tab);
  }
  if (leaf.tabs.length === 0) {
    ds.root = normalizeTree(removeLeafFromTree(ds.root, paneId) || makePrimaryLeaf());
  } else if (leaf.activeTabId === tabId) {
    leaf.activeTabId = leaf.tabs[Math.max(0, idx - 1)].id;
  }
  syncLegacyDocSplitFields(state);
  saveDocSplitPrefs(state);
  callbacks.switchTab(tab.id);
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
}

export function closeSecondaryDocTab(
  state: StudioState,
  callbacks: StudioCallbacks,
  paneId: string,
  tabId: string
): void {
  const ds = state.docSplit;
  const leaf = findLeafById(ds.root, paneId);
  if (!leaf || leaf.id === 'primary') return;
  const idx = leaf.tabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return;
  leaf.tabs.splice(idx, 1);
  if (leaf.tabs.length === 0) {
    ds.root = normalizeTree(removeLeafFromTree(ds.root, paneId) || makePrimaryLeaf());
  } else if (leaf.activeTabId === tabId) {
    leaf.activeTabId = leaf.tabs[Math.max(0, idx - 1)].id;
  }
  syncLegacyDocSplitFields(state);
  saveDocSplitPrefs(state);
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
}

export function closeSecondaryPane(
  state: StudioState,
  callbacks: StudioCallbacks,
  paneId: string,
  mergeToPrimary = false
): void {
  const ds = state.docSplit;
  const leaf = findLeafById(ds.root, paneId);
  if (!leaf || leaf.id === 'primary') return;
  if (mergeToPrimary) {
    for (const t of leaf.tabs) {
      if (!state.openTabs.some((existing) => existing.id === t.id)) {
        state.openTabs.push(t);
      }
    }
    window.dispatchEvent(new CustomEvent('leanui:refresh-doc-tabs'));
  }
  ds.root = normalizeTree(removeLeafFromTree(ds.root, paneId) || makePrimaryLeaf());
  syncLegacyDocSplitFields(state);
  saveDocSplitPrefs(state);
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
}

export function closeDocSplit(state: StudioState, callbacks: StudioCallbacks, mergeToPrimary = true): void {
  const ds = state.docSplit;
  if (mergeToPrimary) {
    for (const leaf of collectDocLeaves(ds.root)) {
      if (leaf.id === 'primary') continue;
      for (const t of leaf.tabs) {
        if (!state.openTabs.some((existing) => existing.id === t.id)) {
          state.openTabs.push(t);
        }
      }
    }
  }
  ds.root = makePrimaryLeaf();
  ds.activePaneId = 'primary';
  syncLegacyDocSplitFields(state);
  saveDocSplitPrefs(state);
  window.dispatchEvent(new CustomEvent('leanui:refresh-doc-tabs'));
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
}

/* =========================================================================
 * TOP `#docSplitMenuBtn` LAYOUT & MULTI-OUTPUT GALLERY MENU
 * ========================================================================= */

export function openDocSplitMenu(state: StudioState, callbacks: StudioCallbacks, anchorBtn: HTMLElement): void {
  const ds = state.docSplit;
  const secLeaves = collectDocLeaves(ds.root).filter((l) => l.id !== 'primary');
  const isSplit = secLeaves.length > 0;
  const activeMod = findModuleInSolution(state.solution, state.activeModuleId);
  const allMods = getAllModules(state.solution);

  const openTargets = new Set<CodeTarget>();
  for (const l of secLeaves) {
    const a = l.tabs.find((t) => t.id === l.activeTabId) || l.tabs[0];
    if (a?.kind === 'code' && a.codeTarget) openTargets.add(a.codeTarget);
  }

  const addCodePane = (target: CodeTarget, dir: DocSplitDirection = 'horizontal') => {
    openDocumentInSplit(state, callbacks, makeCodeTab(target, state), dir, {
      targetPaneId: ds.activePaneId || 'primary',
      newPane: true
    });
  };

  const addModViewPane = (view: DocSplitModuleViewMode, dir: DocSplitDirection = 'horizontal') => {
    openDocumentInSplit(state, callbacks, makeActiveModuleTab(state), dir, {
      targetPaneId: ds.activePaneId || 'primary',
      newPane: true,
      moduleView: view
    });
  };

  const otherModules = allMods.filter((m) => m.module.id !== activeMod?.module.id).slice(0, 5);

  const items: StudioContextMenuEntry[] = [
    { kind: 'heading', label: `Multi-Output & Complex Layouts (${1 + secLeaves.length} pane${secLeaves.length ? 's' : ''})` },
    {
      id: 'dsm_preset_all5',
      icon: '⊞',
      label: 'All 5 Generated Outputs (3+2 Grid)',
      onSelect: () => applyDocSplitPreset(state, callbacks, 'all_5_outputs')
    },
    {
      id: 'dsm_preset_l',
      icon: '◫',
      label: 'Design + Stacked Outputs (Design | TSX / Lean)',
      onSelect: () => applyDocSplitPreset(state, callbacks, 'design_two_outputs')
    },
    {
      id: 'dsm_preset_quad',
      icon: '⊞',
      label: '2×2 Quad (Graph | Design / Lean | TSX)',
      onSelect: () => applyDocSplitPreset(state, callbacks, 'quad_2x2')
    },
    {
      id: 'dsm_preset_web3',
      icon: '◫',
      label: '3-Column Web (Primary | React TSX | HTML)',
      onSelect: () => applyDocSplitPreset(state, callbacks, 'web_3col')
    },
    {
      id: 'dsm_preset_native3',
      icon: '◫',
      label: '3-Column Native (Primary | Uno C# | FerroUI)',
      onSelect: () => applyDocSplitPreset(state, callbacks, 'native_3col')
    },
    {
      id: 'dsm_preset_tb',
      icon: '⬓',
      label: 'T-Split (Primary / Lean 4 | React TSX)',
      onSelect: () => applyDocSplitPreset(state, callbacks, 'top_bottom_outputs')
    },
    { kind: 'separator' },
    { kind: 'heading', label: 'Add Generated Output Pane' },
    ...ALL_CODE_TARGETS.map((t) => ({
      id: `dsm_code_${t}`,
      icon: '+',
      label: `${CODE_TARGET_META[t].label} (${getCodeTargetFileName(t, state)})`,
      checked: openTargets.has(t),
      onSelect: () => addCodePane(t, 'horizontal')
    })),
    { kind: 'separator' },
    { kind: 'heading', label: 'Add Live Module Pane' },
    { id: 'dsm_mod_design', icon: '◫', label: 'Live Vector Design View', onSelect: () => addModViewPane('design', 'horizontal') },
    { id: 'dsm_mod_preview', icon: '▶', label: 'Live Interactive Preview', onSelect: () => addModViewPane('preview', 'horizontal') },
    { id: 'dsm_mod_graph', icon: '◈', label: 'Live Graph Diagram', onSelect: () => addModViewPane('graph', 'horizontal') },
    ...(otherModules.length
      ? [
          { kind: 'separator' as const },
          { kind: 'heading' as const, label: 'Add Solution Module Pane' },
          ...otherModules.map(({ module: mod }) => ({
            id: `dsm_mod_${mod.id}`,
            icon: '◫',
            label: mod.name,
            onSelect: () =>
              openDocumentInSplit(state, callbacks, makeActiveModuleTab(state, mod.id), 'horizontal', {
                targetPaneId: ds.activePaneId || 'primary',
                newPane: true,
                moduleView: 'design'
              })
          }))
        ]
      : []),
    { kind: 'separator' },
    { kind: 'heading', label: 'Split Direction & Controls' },
    {
      id: 'dsm_orient_h',
      icon: '◫',
      label: 'Split Right (Add Column)',
      onSelect: () => splitDocumentTab(state, callbacks, state.activeTabId, 'horizontal', ds.activePaneId || 'primary', 'after')
    },
    {
      id: 'dsm_orient_v',
      icon: '⬓',
      label: 'Split Down (Add Row)',
      onSelect: () => splitDocumentTab(state, callbacks, state.activeTabId, 'vertical', ds.activePaneId || 'primary', 'after')
    },
    ...(isSplit
      ? [
          {
            id: 'dsm_flip_root',
            icon: '↻',
            label: 'Flip Root Split (Columns ⇄ Rows)',
            onSelect: () => toggleDocSplitOrientation(state, callbacks)
          },
          {
            id: 'dsm_equalize',
            icon: '⚖',
            label: 'Equalize All Pane Sizes',
            onSelect: () => equalizeDocSplitPanes(state, callbacks)
          },
          {
            id: 'dsm_swap',
            icon: '⇄',
            label: 'Swap Primary ⇄ Active Pane',
            onSelect: () => swapDocSplitPanes(state, callbacks)
          },
          {
            id: 'dsm_close',
            icon: '×',
            label: 'Merge Tabs & Close All Splits',
            tone: 'danger' as const,
            onSelect: () => closeDocSplit(state, callbacks, true)
          }
        ]
      : [])
  ];

  openAnchoredToolbarMenu(anchorBtn, items, 'doc-split-menu');
}

/* =========================================================================
 * INITIALIZATION & POINTER FOCUS TRACKING
 * ========================================================================= */

export function initDocSplitResizer(state: StudioState, _callbacks: StudioCallbacks): void {
  const shell = document.getElementById('docSplitShell');
  const primary = document.getElementById('docSplitPrimary');
  if (!shell || !primary || primary.dataset.docSplitWired) return;
  primary.dataset.docSplitWired = '1';

  primary.addEventListener('pointerdown', () => {
    if (state.docSplit.activePaneId !== 'primary') {
      state.docSplit.activePaneId = 'primary';
      state.docSplit.activeGroup = 'primary';
      shell.dataset.activeGroup = 'primary';
      shell.querySelectorAll('.doc-split-secondary.is-active-pane').forEach((el) => el.classList.remove('is-active-pane'));
      syncAgenticIdeSignals(state);
    }
  });
}

/* =========================================================================
 * RECURSIVE DOM TREE BUILDER + IN-PLACE PANE RENDERER
 * ========================================================================= */

function wireBranchResizer(
  resizer: HTMLElement,
  branch: DocLayoutBranch,
  leftIdx: number,
  leftEl: HTMLElement,
  rightEl: HTMLElement,
  state: StudioState,
  callbacks: StudioCallbacks
): void {
  const isVert = branch.direction === 'vertical';

  resizer.addEventListener('dblclick', () => {
    branch.weights = branch.children.map(() => 1);
    const parent = resizer.parentElement;
    if (parent) {
      let childIdx = 0;
      for (const el of Array.from(parent.children)) {
        if ((el as HTMLElement).classList.contains('doc-split-resizer')) continue;
        (el as HTMLElement).style.flex = `${branch.weights[childIdx++] || 1} 1 0px`;
      }
    }
    notifySplitLayoutChanged(callbacks);
  });

  resizer.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    resizer.classList.add('dragging');
    document.body.style.cursor = isVert ? 'row-resize' : 'col-resize';
    document.body.style.userSelect = 'none';

    const startPos = isVert ? e.clientY : e.clientX;
    const leftRect = leftEl.getBoundingClientRect();
    const rightRect = rightEl.getBoundingClientRect();
    const leftSize = isVert ? leftRect.height : leftRect.width;
    const rightSize = isVert ? rightRect.height : rightRect.width;
    const combinedPx = Math.max(120, leftSize + rightSize);
    const wLeft = branch.weights[leftIdx] || 1;
    const wRight = branch.weights[leftIdx + 1] || 1;
    const combinedW = wLeft + wRight;

    const onMove = (ev: PointerEvent) => {
      const delta = (isVert ? ev.clientY : ev.clientX) - startPos;
      const minPx = Math.min(120, combinedPx * 0.25);
      const nextLeftPx = Math.max(minPx, Math.min(combinedPx - minPx, leftSize + delta));
      const frac = nextLeftPx / combinedPx;
      branch.weights[leftIdx] = Math.max(0.15, combinedW * frac);
      branch.weights[leftIdx + 1] = Math.max(0.15, combinedW * (1 - frac));
      leftEl.style.flex = `${branch.weights[leftIdx]} 1 0px`;
      rightEl.style.flex = `${branch.weights[leftIdx + 1]} 1 0px`;
    };

    const onUp = () => {
      resizer.classList.remove('dragging');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      saveDocSplitPrefs(state);
      notifySplitLayoutChanged(callbacks);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
}

function buildLayoutDomNode(
  node: DocLayoutNode,
  primaryEl: HTMLElement,
  state: StudioState,
  callbacks: StudioCallbacks
): HTMLElement {
  if (node.kind === 'leaf') {
    if (node.id === 'primary') {
      primaryEl.style.flex = '1 1 0px';
      return primaryEl;
    }
    const sec = document.createElement('section');
    sec.className = 'doc-split-secondary';
    sec.dataset.docPaneId = node.id;
    sec.setAttribute('aria-label', `Split Document Pane ${node.id}`);
    sec.style.flex = '1 1 0px';
    return sec;
  }

  const branchEl = document.createElement('div');
  branchEl.className = `doc-split-branch is-${node.direction}`;
  branchEl.dataset.branchId = node.id;
  branchEl.dataset.direction = node.direction;

  const childEls: HTMLElement[] = [];
  for (let i = 0; i < node.children.length; i++) {
    const chEl = buildLayoutDomNode(node.children[i], primaryEl, state, callbacks);
    const w = node.weights[i] > 0 ? node.weights[i] : 1;
    chEl.style.flex = `${w} 1 0px`;
    childEls.push(chEl);
  }

  for (let i = 0; i < childEls.length; i++) {
    branchEl.appendChild(childEls[i]);
    if (i < childEls.length - 1) {
      const resizer = document.createElement('div');
      resizer.className = `doc-split-resizer is-${node.direction}`;
      resizer.title = 'Drag to resize panes (double-click to equalize)';
      resizer.setAttribute('role', 'separator');
      resizer.setAttribute('aria-orientation', node.direction === 'vertical' ? 'horizontal' : 'vertical');
      wireBranchResizer(resizer, node, i, childEls[i], childEls[i + 1], state, callbacks);
      branchEl.appendChild(resizer);
    }
  }
  return branchEl;
}

function wireSecondaryTabDragToSplit(
  tabBtn: HTMLElement,
  tab: EditorTab,
  sourcePaneId: string,
  state: StudioState,
  callbacks: StudioCallbacks
): void {
  tabBtn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.ds-tab-close')) return;
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    let activeTarget: { paneId: string; zone: 'left' | 'right' | 'top' | 'bottom' | 'center' } | null = null;
    const shell = document.getElementById('docSplitShell');
    const preview = document.getElementById('docSplitDropPreview');

    const onMove = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 12) return;
      dragging = true;
      tabBtn.classList.add('is-dragging');
      if (!shell || !preview) return;
      const hit = hitTestDocSplitDropZone(ev.clientX, ev.clientY, shell);
      activeTarget = hit ? { paneId: hit.paneId, zone: hit.zone } : null;
      renderDropPreviewOverlay(preview, shell, hit, tab.title);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      tabBtn.classList.remove('is-dragging');
      if (preview) preview.hidden = true;
      if (dragging && activeTarget) {
        dropDocumentOnPane(state, callbacks, tab, activeTarget.paneId, activeTarget.zone, sourcePaneId);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
}

export interface DocSplitDropHit {
  paneId: string;
  zone: 'left' | 'right' | 'top' | 'bottom' | 'center';
  paneRect: DOMRect;
}

export function hitTestDocSplitDropZone(clientX: number, clientY: number, shell: HTMLElement): DocSplitDropHit | null {
  const panes = Array.from(shell.querySelectorAll<HTMLElement>('[data-doc-pane-id]'));
  for (const pane of panes) {
    const r = pane.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) continue;
    const rx = (clientX - r.left) / r.width;
    const ry = (clientY - r.top) / r.height;
    const paneId = pane.dataset.docPaneId || 'primary';
    let zone: 'left' | 'right' | 'top' | 'bottom' | 'center' = 'center';
    if (rx > 0.74) zone = 'right';
    else if (rx < 0.26) zone = 'left';
    else if (ry > 0.74) zone = 'bottom';
    else if (ry < 0.26) zone = 'top';
    else zone = 'center';
    return { paneId, zone, paneRect: r };
  }
  return null;
}

export function renderDropPreviewOverlay(
  preview: HTMLElement,
  shell: HTMLElement,
  hit: DocSplitDropHit | null,
  tabTitle: string
): void {
  if (!hit) {
    preview.hidden = true;
    return;
  }
  const sr = shell.getBoundingClientRect();
  const pr = hit.paneRect;
  let left = pr.left - sr.left + 4;
  let top = pr.top - sr.top + 4;
  let width = pr.width - 8;
  let height = pr.height - 8;
  let label = `Dock "${tabTitle}" into Pane`;

  if (hit.zone === 'right') {
    left += width * 0.5;
    width *= 0.5;
    label = `◫ Split Right — ${tabTitle}`;
  } else if (hit.zone === 'left') {
    width *= 0.5;
    label = `◧ Split Left — ${tabTitle}`;
  } else if (hit.zone === 'bottom') {
    top += height * 0.5;
    height *= 0.5;
    label = `⬓ Split Down — ${tabTitle}`;
  } else if (hit.zone === 'top') {
    height *= 0.5;
    label = `⬒ Split Up — ${tabTitle}`;
  } else if (hit.paneId === 'primary') {
    label = `← Move "${tabTitle}" to Primary`;
  }

  preview.hidden = false;
  preview.style.left = `${Math.round(left)}px`;
  preview.style.top = `${Math.round(top)}px`;
  preview.style.width = `${Math.max(40, Math.round(width))}px`;
  preview.style.height = `${Math.max(40, Math.round(height))}px`;
  preview.innerHTML = `<span class="doc-split-drop-lbl">${escapeHtml(label)}</span>`;
}

function renderSingleSecondaryLeaf(
  sec: HTMLElement,
  leaf: DocLayoutLeaf,
  state: StudioState,
  callbacks: StudioCallbacks,
  totalLeaves: number
): void {
  const ds = state.docSplit;
  const activeTab = leaf.tabs.find((t) => t.id === leaf.activeTabId) || leaf.tabs[0];
  if (!activeTab) return;
  leaf.activeTabId = activeTab.id;

  sec.classList.toggle('is-active-pane', ds.activePaneId === leaf.id);

  // Preserve scroll position of existing code/body container on in-place refreshes!
  const prevBody = sec.querySelector<HTMLElement>('.ds-body');
  const savedScrollTop = prevBody?.scrollTop ?? 0;
  const savedScrollLeft = prevBody?.scrollLeft ?? 0;

  const tabsHtml = leaf.tabs
    .map((t) => {
      const isActive = t.id === activeTab.id;
      const ico = renderIcon(iconForTab(t), { size: 11 });
      return `
        <div class="ds-tab${isActive ? ' active' : ''}${t.kind === 'code' ? ' is-code-tab' : ''}" data-ds-tab="${escapeHtml(t.id)}" role="tab" aria-selected="${isActive ? 'true' : 'false'}" title="${escapeHtml(t.title)} (Drag to split into any pane)">
          <span class="ds-tab-ico">${ico}</span>
          <span class="ds-tab-title">${escapeHtml(t.title)}</span>
          <button type="button" class="ds-tab-close" data-ds-close="${escapeHtml(t.id)}" title="Close ${escapeHtml(t.title)}" aria-label="Close ${escapeHtml(t.title)}">×</button>
        </div>
      `;
    })
    .join('');

  let subBarHtml = '';
  if (activeTab.kind === 'code') {
    const target: CodeTarget = activeTab.codeTarget || 'tsx';
    const meta = CODE_TARGET_META[target];
    let variantHtml = '';
    if (target === 'uno') {
      variantHtml = `
        <select class="console-select ds-sel" data-ds-uno-mode aria-label="Uno Mode">
          <option value="reactor"${state.unoMode === 'reactor' ? ' selected' : ''}>Reactor</option>
          <option value="mvvm_xaml"${state.unoMode === 'mvvm_xaml' ? ' selected' : ''}>MVVM</option>
        </select>
        ${
          state.unoMode === 'mvvm_xaml'
            ? `<div class="stage-mode-seg compact">
                ${(['xaml', 'viewmodel', 'codebehind'] as UnoMvvmArtifact[])
                  .map(
                    (a) => `<button type="button" class="stage-seg-btn${state.unoMvvmArtifact === a ? ' active' : ''}" data-ds-uno-art="${a}">${a === 'xaml' ? 'XAML' : a === 'viewmodel' ? 'VM' : '.cs'}</button>`
                  )
                  .join('')}
              </div>`
            : ''
        }
      `;
    } else if (target === 'ferro') {
      variantHtml = `
        <select class="console-select ds-sel" data-ds-ferro-syntax aria-label="FerroUI Syntax">
          <option value="rsx"${state.ferroSyntax === 'rsx' ? ' selected' : ''}>rsx!</option>
          <option value="builder"${state.ferroSyntax === 'builder' ? ' selected' : ''}>Builder</option>
          <option value="mvvm_xaml"${state.ferroSyntax === 'mvvm_xaml' ? ' selected' : ''}>MVVM</option>
        </select>
        ${
          state.ferroSyntax === 'mvvm_xaml'
            ? `<div class="stage-mode-seg compact">
                ${(['xaml', 'viewmodel', 'view'] as FerroUIMvvmArtifact[])
                  .map(
                    (a) => `<button type="button" class="stage-seg-btn${state.ferroMvvmArtifact === a ? ' active' : ''}" data-ds-ferro-art="${a}">${a === 'xaml' ? 'XAML' : a === 'viewmodel' ? 'VM' : '.rs'}</button>`
                  )
                  .join('')}
              </div>`
            : ''
        }
      `;
    }

    subBarHtml = `
      <div class="ds-subbar">
        <div class="ds-subbar-left">
          <select class="console-select ds-sel" data-ds-target-sel aria-label="Switch Generated Code Target">
            ${ALL_CODE_TARGETS.map((t) => `<option value="${t}"${t === target ? ' selected' : ''}>${escapeHtml(CODE_TARGET_META[t].label)}</option>`).join('')}
          </select>
          ${variantHtml}
        </div>
        <div class="ds-subbar-right">
          <div class="stage-mode-seg compact" role="group" aria-label="Split Code Diff Mode">
            <button type="button" class="stage-seg-btn${leaf.codeDiffMode === 'off' ? ' active' : ''}" data-ds-diff="off" title="Full Code">Code</button>
            <button type="button" class="stage-seg-btn${leaf.codeDiffMode === 'inline' ? ' active' : ''}" data-ds-diff="inline" title="Inline Unified Diff">Diff</button>
            <button type="button" class="stage-seg-btn${leaf.codeDiffMode === 'split' ? ' active' : ''}" data-ds-diff="split" title="Side-by-Side Diff">Split</button>
          </div>
          <button type="button" class="btn btn-sm" data-ds-copy title="Copy generated code">${renderIcon('copy', { size: 11 })}</button>
          <button type="button" class="btn btn-sm" data-ds-patch title="Copy unified .patch">${renderIcon('gitCompare', { size: 11 })}</button>
          ${meta.hasZip ? `<button type="button" class="btn btn-sm" data-ds-zip title="Download runnable project ZIP">${renderIcon('download', { size: 11 })} .zip</button>` : ''}
          <button type="button" class="btn btn-sm" data-ds-agent title="Ask Agent about this generated file">${renderIcon('sparkle', { size: 11 })}</button>
        </div>
      </div>
    `;
  } else if (activeTab.kind === 'module') {
    subBarHtml = `
      <div class="ds-subbar">
        <div class="ds-subbar-left">
          <div class="stage-mode-seg compact" role="group" aria-label="Split Module View">
            <button type="button" class="stage-seg-btn${leaf.moduleView === 'design' ? ' active' : ''}" data-ds-mod-view="design">Design</button>
            <button type="button" class="stage-seg-btn${leaf.moduleView === 'preview' ? ' active' : ''}" data-ds-mod-view="preview">Preview</button>
            <button type="button" class="stage-seg-btn${leaf.moduleView === 'graph' ? ' active' : ''}" data-ds-mod-view="graph">Graph</button>
            <button type="button" class="stage-seg-btn${leaf.moduleView === 'code' ? ' active' : ''}" data-ds-mod-view="code">Code</button>
          </div>
        </div>
        <div class="ds-subbar-right">
          <button type="button" class="btn btn-sm" data-ds-focus-primary title="Open this module in Primary Stage">↗ Edit</button>
          <button type="button" class="btn btn-sm" data-ds-agent title="Ask Agent to explain this module">${renderIcon('sparkle', { size: 11 })} Ask</button>
        </div>
      </div>
    `;
  }

  const canSplitMore = totalLeaves < MAX_SPLIT_LEAVES;

  sec.innerHTML = `
    <div class="ds-tab-bar">
      <div class="ds-tabs-scroll" role="tablist" aria-label="Split Document Tabs">${tabsHtml}</div>
      <div class="ds-tab-acts">
        <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" data-ds-add-tab title="Add Tab to this Split Pane" aria-label="Add Tab">${renderIcon('plus', { size: 11 })}</button>
        ${
          canSplitMore
            ? `<button type="button" class="btn btn-icon btn-ghost tb-icon-btn" data-ds-split-right title="Split This Pane Right (Add New Output Column)" aria-label="Split Pane Right">◫</button>
               <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" data-ds-split-down title="Split This Pane Down (Add New Output Row)" aria-label="Split Pane Down">⬓</button>`
            : ''
        }
        <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" data-ds-swap title="Swap with Primary Document" aria-label="Swap with Primary">⇄</button>
        <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" data-ds-move-primary title="Move Active Tab to Primary" aria-label="Move to Primary">←</button>
        <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" data-ds-close-pane title="Close This Split Pane" aria-label="Close Split Pane">×</button>
      </div>
    </div>
    ${subBarHtml}
    <div class="ds-body scroller${activeTab.kind === 'code' || (activeTab.kind === 'module' && leaf.moduleView === 'code') ? ' is-code-body' : ''}"></div>
  `;

  // Focus tracking
  sec.onpointerdown = () => {
    if (ds.activePaneId !== leaf.id) {
      ds.activePaneId = leaf.id;
      ds.activeGroup = 'secondary';
      syncLegacyDocSplitFields(state);
      const shell = document.getElementById('docSplitShell');
      if (shell) {
        shell.dataset.activeGroup = 'secondary';
        shell.querySelectorAll('.doc-split-secondary.is-active-pane').forEach((el) => el.classList.remove('is-active-pane'));
      }
      sec.classList.add('is-active-pane');
      syncAgenticIdeSignals(state);
    }
  };

  // Wire tab clicks, closes & drag-to-split
  sec.querySelectorAll<HTMLElement>('[data-ds-tab]').forEach((tabEl) => {
    const id = tabEl.dataset.dsTab!;
    const tabObj = leaf.tabs.find((t) => t.id === id);
    tabEl.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.ds-tab-close')) return;
      leaf.activeTabId = id;
      ds.activePaneId = leaf.id;
      syncLegacyDocSplitFields(state);
      renderDocSplitPane(state, callbacks);
      syncAgenticIdeSignals(state);
    });
    if (tabObj) wireSecondaryTabDragToSplit(tabEl, tabObj, leaf.id, state, callbacks);
  });

  sec.querySelectorAll<HTMLButtonElement>('[data-ds-close]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeSecondaryDocTab(state, callbacks, leaf.id, btn.dataset.dsClose!);
    });
  });

  sec.querySelector<HTMLButtonElement>('[data-ds-add-tab]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const anchor = e.currentTarget as HTMLElement;
    const menuItems: StudioContextMenuEntry[] = [
      { kind: 'heading', label: 'Add Output Tab to This Pane' },
      ...ALL_CODE_TARGETS.map((t) => ({
        id: `ds_add_tab_${leaf.id}_${t}`,
        icon: '+',
        label: `${CODE_TARGET_META[t].label} (${getCodeTargetFileName(t, state)})`,
        onSelect: () =>
          openDocumentInSplit(state, callbacks, makeCodeTab(t, state), 'horizontal', {
            targetPaneId: leaf.id,
            newPane: false
          })
      })),
      { kind: 'separator' },
      { kind: 'heading', label: 'Add Module View Tab' },
      {
        id: `ds_add_mod_design_${leaf.id}`,
        icon: '◫',
        label: 'Live Vector Design View',
        onSelect: () =>
          openDocumentInSplit(state, callbacks, makeActiveModuleTab(state), 'horizontal', {
            targetPaneId: leaf.id,
            newPane: false,
            moduleView: 'design'
          })
      },
      {
        id: `ds_add_mod_preview_${leaf.id}`,
        icon: '▶',
        label: 'Live Interactive Preview',
        onSelect: () =>
          openDocumentInSplit(state, callbacks, makeActiveModuleTab(state), 'horizontal', {
            targetPaneId: leaf.id,
            newPane: false,
            moduleView: 'preview'
          })
      },
      {
        id: `ds_add_mod_graph_${leaf.id}`,
        icon: '◈',
        label: 'Live Graph Diagram',
        onSelect: () =>
          openDocumentInSplit(state, callbacks, makeActiveModuleTab(state), 'horizontal', {
            targetPaneId: leaf.id,
            newPane: false,
            moduleView: 'graph'
          })
      }
    ];
    openAnchoredToolbarMenu(anchor, menuItems, `ds-add-tab-${leaf.id}`);
  });

  sec.querySelector<HTMLButtonElement>('[data-ds-split-right]')?.addEventListener('click', () => {
    const nextT = pickNextUnopenedCodeTarget(state);
    openDocumentInSplit(state, callbacks, makeCodeTab(nextT, state), 'horizontal', {
      targetPaneId: leaf.id,
      position: 'after',
      newPane: true
    });
  });

  sec.querySelector<HTMLButtonElement>('[data-ds-split-down]')?.addEventListener('click', () => {
    const nextT = pickNextUnopenedCodeTarget(state);
    openDocumentInSplit(state, callbacks, makeCodeTab(nextT, state), 'vertical', {
      targetPaneId: leaf.id,
      position: 'after',
      newPane: true
    });
  });

  sec.querySelector<HTMLButtonElement>('[data-ds-swap]')?.addEventListener('click', () => {
    swapDocSplitPanes(state, callbacks, leaf.id);
  });

  sec.querySelector<HTMLButtonElement>('[data-ds-move-primary]')?.addEventListener('click', () => {
    moveSecondaryTabToPrimary(state, callbacks, leaf.id, activeTab.id);
  });

  sec.querySelector<HTMLButtonElement>('[data-ds-close-pane]')?.addEventListener('click', () => {
    closeSecondaryPane(state, callbacks, leaf.id, false);
  });

  // Render body content
  const body = sec.querySelector<HTMLElement>('.ds-body');
  if (!body) return;
  const theme = detectTheme();

  if (activeTab.kind === 'code') {
    const target: CodeTarget = activeTab.codeTarget || 'tsx';
    const pre = document.createElement('pre');
    pre.className = 'code-pre cdoc-pre';
    pre.dataset.docSplitCode = target;
    pre.tabIndex = 0;
    body.appendChild(pre);

    const rendered = renderCodeArtifactIntoEl(pre, target, state, leaf.codeDiffMode, callbacks);

    sec.querySelector<HTMLSelectElement>('[data-ds-target-sel]')?.addEventListener('change', (e) => {
      const nextTarget = (e.target as HTMLSelectElement).value as CodeTarget;
      activeTab.id = `code:${nextTarget}`;
      activeTab.codeTarget = nextTarget;
      activeTab.title = getCodeTargetFileName(nextTarget, state);
      leaf.activeTabId = activeTab.id;
      renderDocSplitPane(state, callbacks);
      syncAgenticIdeSignals(state);
    });
    sec.querySelector<HTMLSelectElement>('[data-ds-uno-mode]')?.addEventListener('change', (e) => {
      state.unoMode = (e.target as HTMLSelectElement).value as 'reactor' | 'mvvm_xaml';
      clearCodeBaselineCache();
      renderCodePanels(state, callbacks);
      renderDocSplitPane(state, callbacks);
    });
    sec.querySelectorAll<HTMLButtonElement>('[data-ds-uno-art]').forEach((b) => {
      b.onclick = () => {
        state.unoMvvmArtifact = b.dataset.dsUnoArt as UnoMvvmArtifact;
        clearCodeBaselineCache();
        renderCodePanels(state, callbacks);
        renderDocSplitPane(state, callbacks);
      };
    });
    sec.querySelector<HTMLSelectElement>('[data-ds-ferro-syntax]')?.addEventListener('change', (e) => {
      state.ferroSyntax = (e.target as HTMLSelectElement).value as FerroUISyntax;
      clearCodeBaselineCache();
      renderCodePanels(state, callbacks);
      renderDocSplitPane(state, callbacks);
    });
    sec.querySelectorAll<HTMLButtonElement>('[data-ds-ferro-art]').forEach((b) => {
      b.onclick = () => {
        state.ferroMvvmArtifact = b.dataset.dsFerroArt as FerroUIMvvmArtifact;
        clearCodeBaselineCache();
        renderCodePanels(state, callbacks);
        renderDocSplitPane(state, callbacks);
      };
    });
    sec.querySelectorAll<HTMLButtonElement>('[data-ds-diff]').forEach((b) => {
      b.onclick = () => {
        leaf.codeDiffMode = (b.dataset.dsDiff as 'off' | 'inline' | 'split') || 'off';
        ds.secondaryCodeDiffMode = leaf.codeDiffMode;
        saveDocSplitPrefs(state);
        renderDocSplitPane(state, callbacks);
      };
    });
    sec.querySelector<HTMLButtonElement>('[data-ds-copy]')?.addEventListener('click', () => {
      void navigator.clipboard?.writeText(rendered.code);
      showToast(`Copied ${rendered.fileName}`);
    });
    sec.querySelector<HTMLButtonElement>('[data-ds-patch]')?.addEventListener('click', () => {
      if (rendered.baseCode === null) return;
      const patch = formatUnifiedPatch(rendered.fileName, rendered.baseCode, rendered.code);
      if (!patch) {
        showToast(`No diff in ${rendered.fileName}`);
        return;
      }
      void navigator.clipboard?.writeText(patch);
      showToast(`Copied unified .patch for ${rendered.fileName}`);
    });
    sec.querySelector<HTMLButtonElement>('[data-ds-zip]')?.addEventListener('click', () => {
      if (target === 'tsx' || target === 'uno' || target === 'ferro') {
        callbacks.downloadCodeTargetZip?.(target);
      }
    });
    sec.querySelector<HTMLButtonElement>('[data-ds-agent]')?.addEventListener('click', () => {
      callbacks.openInlineAgent?.({
        initialPrompt: rendered.diff?.hasChanges
          ? `/review Explain the generated ${rendered.fileName} diff`
          : `/explain Explain ${rendered.fileName}`,
        autoRun: true,
        source: `doc-split:${target}`
      });
    });
  } else if (activeTab.kind === 'module') {
    const graph = resolveTabGraph(state, activeTab);
    const isSameMod = !activeTab.moduleId || activeTab.moduleId === state.activeModuleId;

    sec.querySelectorAll<HTMLButtonElement>('[data-ds-mod-view]').forEach((b) => {
      b.onclick = () => {
        const nextMode = b.dataset.dsModView as DocSplitModuleViewMode;
        leaf.moduleView = nextMode;
        ds.secondaryModuleView = nextMode;
        saveDocSplitPrefs(state);
        renderDocSplitPane(state, callbacks);
      };
    });
    sec.querySelector<HTMLButtonElement>('[data-ds-focus-primary]')?.addEventListener('click', () => {
      if (activeTab.moduleId) callbacks.openModuleTab(activeTab.moduleId);
    });
    sec.querySelector<HTMLButtonElement>('[data-ds-agent]')?.addEventListener('click', () => {
      callbacks.openInlineAgent?.({
        initialPrompt: `/explain Summarize module ${graph.title}`,
        autoRun: true,
        source: 'doc-split:module'
      });
    });

    if (leaf.moduleView === 'preview') {
      const wrap = document.createElement('div');
      wrap.className = 'ds-preview-wrap';
      const rt = isSameMod ? state.runtimeState : computeInitialStateMap(graph);
      renderLiveModuleUi({
        mountEl: wrap,
        graph,
        rtState: rt,
        onStateMutated: (nextState) => {
          if (isSameMod) {
            state.runtimeState = nextState;
            callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
          } else {
            renderLiveModuleUi({
              mountEl: wrap,
              graph,
              rtState: nextState,
              onStateMutated: () => {}
            });
          }
        }
      });
      body.appendChild(wrap);
    } else if (leaf.moduleView === 'code') {
      const pre = document.createElement('pre');
      pre.className = 'code-pre cdoc-pre';
      pre.dataset.docSplitCode = 'module';
      pre.tabIndex = 0;
      body.appendChild(pre);
      const primaryActiveTab = state.openTabs.find((t) => t.id === state.activeTabId);
      const secondaryTarget: CodeTarget =
        primaryActiveTab?.kind === 'code' && primaryActiveTab.codeTarget === state.activeCodeTarget
          ? primaryActiveTab.codeTarget === 'lean'
            ? 'tsx'
            : 'lean'
          : state.activeCodeTarget || 'lean';
      renderCodeArtifactIntoEl(pre, secondaryTarget, state, leaf.codeDiffMode, callbacks);
    } else if (leaf.moduleView === 'design') {
      const modeName = theme === 'dark' ? 'Dark' : 'Light';
      const bundle = exportGraphToFigmaBundle(graph, modeName);
      body.innerHTML = `<div class="ds-svg-stage ds-design-stage">${bundle.designSvg}</div>`;
    } else {
      const svgRes = renderDiagramSvg(graph, {
        mode: 'graph',
        theme,
        background: 'grid',
        showTitle: false,
        showRuntimeValues: true,
        runtimeState: isSameMod ? state.runtimeState : computeInitialStateMap(graph),
        selectedNodeIds: isSameMod ? Array.from(state.selectedNodeIds) : []
      });
      body.innerHTML = `<div class="ds-svg-stage">${svgRes.svg}</div>`;
    }
  } else {
    const svgRes = renderDiagramSvg(toRuntimeGraph(state), {
      mode: 'appflow',
      solution: state.solution,
      theme,
      background: 'grid',
      showTitle: false
    });
    body.innerHTML = `<div class="ds-svg-stage">${svgRes.svg}</div>`;
  }

  // Restore scroll cleanly
  if (savedScrollTop > 0) body.scrollTop = savedScrollTop;
  if (savedScrollLeft > 0) body.scrollLeft = savedScrollLeft;
}

/**
 * Renders the Recursive Document Split Tree & updates all live secondary panes without ever destroying `#docSplitPrimary`!
 */
export function renderDocSplitPane(state: StudioState, callbacks: StudioCallbacks): void {
  const shell = document.getElementById('docSplitShell');
  const host = document.getElementById('docSplitTreeHost');
  const primaryEl = document.getElementById('docSplitPrimary');
  const splitBtn = document.getElementById('docSplitMenuBtn');
  if (!shell || !host || !primaryEl) return;

  syncDocSplitTabTitles(state);
  syncLegacyDocSplitFields(state);

  const ds = state.docSplit;
  const leaves = collectDocLeaves(ds.root);
  const secLeaves = leaves.filter((l) => l.id !== 'primary');
  const isSplit = secLeaves.length > 0;

  shell.dataset.split = isSplit ? ds.orientation : 'none';
  shell.dataset.activeGroup = ds.activeGroup;
  shell.dataset.paneCount = String(leaves.length);
  if (splitBtn) {
    splitBtn.classList.toggle('active', isSplit);
    splitBtn.title = isSplit
      ? `Split Documents (${leaves.length} panes · Click for multi-output presets, layouts & close)`
      : 'Split Document View (Multi-Output Grids, Complex Layouts, Code | Design | Graph)';
  }

  const sig = computeStructureSig(ds.root);
  if (sig !== lastTreeStructureSig) {
    lastTreeStructureSig = sig;
    // Preserve #docSplitPrimary DOM instance intact (never recreate canvas/WebGL/listeners!)
    if (primaryEl.parentElement) primaryEl.parentElement.removeChild(primaryEl);
    host.innerHTML = '';

    if (!isSplit) {
      primaryEl.style.flex = '1 1 auto';
      host.appendChild(primaryEl);
      return;
    }

    const treeEl = buildLayoutDomNode(ds.root, primaryEl, state, callbacks);
    treeEl.style.flex = '1 1 auto';
    host.appendChild(treeEl);
  } else if (!isSplit) {
    return;
  }

  // Re-render each secondary leaf pane in-place!
  for (const leaf of secLeaves) {
    const paneEl = host.querySelector<HTMLElement>(`.doc-split-secondary[data-doc-pane-id="${leaf.id}"]`);
    if (paneEl) {
      renderSingleSecondaryLeaf(paneEl, leaf, state, callbacks, leaves.length);
    }
  }
}
