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
  type DocSplitModuleViewMode,
  type DocSplitOrientation,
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
import { showToast } from './dom.js';
import { renderIcon, type UiIconName } from './icons.js';
import { renderLiveModuleUi } from './module-live-renderer.js';
import type { CodeTarget } from './source-map.js';
import { type StudioContextMenuEntry } from './context-menu.js';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';

const DOC_SPLIT_STORAGE_KEY = 'leanui_doc_split_v1';

interface PersistedDocSplit {
  orientation: DocSplitOrientation;
  ratio: number;
  secondaryModuleView: DocSplitModuleViewMode;
  secondaryCodeDiffMode: 'off' | 'inline' | 'split';
}

function saveDocSplitPrefs(state: StudioState): void {
  try {
    const payload: PersistedDocSplit = {
      orientation: state.docSplit.orientation,
      ratio: state.docSplit.ratio,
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
    const parsed = JSON.parse(raw) as Partial<PersistedDocSplit>;
    if (typeof parsed.ratio === 'number' && parsed.ratio >= 0.2 && parsed.ratio <= 0.8) {
      state.docSplit.ratio = parsed.ratio;
    }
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

/**
 * Syncs secondary code tab filenames whenever appTitle or Uno/FerroUI artifact changes.
 */
export function syncDocSplitTabTitles(state: StudioState): void {
  for (const t of state.docSplit.secondaryTabs) {
    if (t.kind === 'code' && t.codeTarget) {
      t.title = getCodeTargetFileName(t.codeTarget, state);
    } else if (t.kind === 'module' && t.moduleId) {
      const found = findModuleInSolution(state.solution, t.moduleId);
      if (found) t.title = found.module.name;
    }
  }
}

/**
 * Opens ANY document tab (Code, Module, Workflow) in the Secondary Split Document Group.
 */
export function openDocumentInSplit(
  state: StudioState,
  callbacks: StudioCallbacks,
  tab: EditorTab,
  orientation: 'horizontal' | 'vertical' = 'horizontal'
): void {
  const ds = state.docSplit;
  if (ds.orientation === 'none') {
    ds.orientation = orientation;
  }
  const existing = ds.secondaryTabs.find((t) => t.id === tab.id);
  if (existing) {
    existing.title = tab.title;
  } else {
    ds.secondaryTabs.push({ ...tab });
  }
  ds.secondaryActiveTabId = tab.id;
  ds.activeGroup = 'secondary';
  saveDocSplitPrefs(state);
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
}

/**
 * Splits an existing Primary Document Tab into the Secondary Document Group (via drag-to-split or context menu).
 * If Primary has only 1 tab, keeps it open in Primary and opens a smart companion document in Secondary!
 */
export function splitDocumentTab(
  state: StudioState,
  callbacks: StudioCallbacks,
  tabId: string,
  orientation: 'horizontal' | 'vertical' = 'horizontal'
): void {
  const idx = state.openTabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return;
  const tab = state.openTabs[idx];

  if (state.openTabs.length > 1) {
    // Move this tab from Primary to Secondary Group
    state.openTabs.splice(idx, 1);
    if (state.activeTabId === tabId) {
      const nextPrimary = state.openTabs[Math.max(0, idx - 1)];
      if (nextPrimary) {
        callbacks.switchTab(nextPrimary.id);
      }
    }
    state.docSplit.orientation = orientation;
    openDocumentInSplit(state, callbacks, tab, orientation);
    window.dispatchEvent(new CustomEvent('leanui:refresh-doc-tabs'));
    showToast(`Split '${tab.title}' ${orientation === 'horizontal' ? 'side-by-side' : 'top / bottom'}`);
    return;
  }

  // Primary has only 1 tab: keep it in Primary and open a smart split companion!
  state.docSplit.orientation = orientation;
  if (tab.kind === 'code') {
    // Splitting a Code tab opens the active module's Design/Preview alongside it
    const activeMod = findModuleInSolution(state.solution, state.activeModuleId);
    const modTab: EditorTab = {
      id: `mod:${activeMod?.module.id || state.activeModuleId || 'active'}`,
      kind: 'module',
      moduleId: activeMod?.module.id || state.activeModuleId,
      title: activeMod?.module.name || state.appTitle || 'Module',
      projectColor: activeMod?.project.color
    };
    openDocumentInSplit(state, callbacks, modTab, orientation);
    showToast(`Opened ${modTab.title} alongside ${tab.title}`);
  } else {
    // Splitting a Module tab opens the active Generated Code document alongside it
    const codeTarget: CodeTarget = state.activeCodeTarget || 'tsx';
    const codeTab: EditorTab = {
      id: `code:${codeTarget}`,
      kind: 'code',
      codeTarget,
      title: getCodeTargetFileName(codeTarget, state)
    };
    openDocumentInSplit(state, callbacks, codeTab, orientation);
    showToast(`Split ${tab.title} | ${codeTab.title}`);
  }
}

export function toggleDocSplitOrientation(state: StudioState, callbacks: StudioCallbacks): void {
  if (state.docSplit.orientation === 'none') return;
  state.docSplit.orientation = state.docSplit.orientation === 'horizontal' ? 'vertical' : 'horizontal';
  saveDocSplitPrefs(state);
  renderDocSplitPane(state, callbacks);
  notifySplitLayoutChanged(callbacks);
}

export function swapDocSplitPanes(state: StudioState, callbacks: StudioCallbacks): void {
  const ds = state.docSplit;
  if (ds.orientation === 'none' || !ds.secondaryActiveTabId) return;
  const pIdx = state.openTabs.findIndex((t) => t.id === state.activeTabId);
  const sIdx = ds.secondaryTabs.findIndex((t) => t.id === ds.secondaryActiveTabId);
  if (pIdx === -1 || sIdx === -1) return;

  const pTab = state.openTabs[pIdx];
  const sTab = ds.secondaryTabs[sIdx];

  // If identical tab IDs, simply switch primary stage mode / code target
  if (pTab.id === sTab.id) {
    showToast('Both panes show the same document');
    return;
  }

  const prevPrimaryMode = state.centerStageMode;
  const prevSecView = ds.secondaryModuleView;

  // Preserve the visual view when a module tab moves from Primary → Secondary
  if (pTab.kind === 'module') {
    if (prevPrimaryMode === 'code') ds.secondaryModuleView = 'code';
    else if (prevPrimaryMode === 'graph') ds.secondaryModuleView = 'graph';
    else if (prevPrimaryMode === 'design' || prevPrimaryMode === 'design_split') ds.secondaryModuleView = 'design';
  }

  // Replace in-place cleanly without creating duplicates
  state.openTabs = state.openTabs.filter((t) => t.id !== sTab.id);
  const insertPrimaryAt = Math.min(pIdx, state.openTabs.length);
  state.openTabs.splice(insertPrimaryAt, 1, sTab);

  ds.secondaryTabs = ds.secondaryTabs.filter((t) => t.id !== pTab.id);
  const insertSecAt = Math.min(sIdx, ds.secondaryTabs.length);
  ds.secondaryTabs.splice(insertSecAt, 1, pTab);
  ds.secondaryActiveTabId = pTab.id;

  callbacks.switchTab(sTab.id);
  if (sTab.kind === 'module') {
    const targetMode = prevSecView === 'code' ? 'code' : prevSecView === 'graph' ? 'graph' : 'design';
    callbacks.setCenterStageMode(targetMode);
  }
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
  showToast(`Swapped ${pTab.title} ⇄ ${sTab.title}`);
}

export function moveSecondaryTabToPrimary(state: StudioState, callbacks: StudioCallbacks, tabId: string): void {
  const ds = state.docSplit;
  const idx = ds.secondaryTabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return;
  const [tab] = ds.secondaryTabs.splice(idx, 1);
  if (!state.openTabs.some((t) => t.id === tab.id)) {
    state.openTabs.push(tab);
  }
  if (ds.secondaryTabs.length === 0) {
    ds.orientation = 'none';
    ds.secondaryActiveTabId = null;
    ds.activeGroup = 'primary';
  } else if (ds.secondaryActiveTabId === tabId) {
    ds.secondaryActiveTabId = ds.secondaryTabs[Math.max(0, idx - 1)].id;
  }
  saveDocSplitPrefs(state);
  callbacks.switchTab(tab.id);
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
}

export function closeSecondaryDocTab(state: StudioState, callbacks: StudioCallbacks, tabId: string): void {
  const ds = state.docSplit;
  const idx = ds.secondaryTabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return;
  ds.secondaryTabs.splice(idx, 1);
  if (ds.secondaryTabs.length === 0) {
    ds.orientation = 'none';
    ds.secondaryActiveTabId = null;
    ds.activeGroup = 'primary';
  } else if (ds.secondaryActiveTabId === tabId) {
    ds.secondaryActiveTabId = ds.secondaryTabs[Math.max(0, idx - 1)].id;
  }
  saveDocSplitPrefs(state);
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
}

export function closeDocSplit(state: StudioState, callbacks: StudioCallbacks, mergeToPrimary = true): void {
  const ds = state.docSplit;
  if (mergeToPrimary) {
    for (const t of ds.secondaryTabs) {
      if (!state.openTabs.some((existing) => existing.id === t.id)) {
        state.openTabs.push(t);
      }
    }
  }
  ds.secondaryTabs = [];
  ds.secondaryActiveTabId = null;
  ds.orientation = 'none';
  ds.activeGroup = 'primary';
  saveDocSplitPrefs(state);
  window.dispatchEvent(new CustomEvent('leanui:refresh-doc-tabs'));
  renderDocSplitPane(state, callbacks);
  syncAgenticIdeSignals(state);
  notifySplitLayoutChanged(callbacks);
}

/**
 * Opens the compact `#docSplitMenuBtn` anchored menu for splitting ANY document (Code, Design, Preview, Graph, or another Module)
 * in Horizontal (Left | Right) or Vertical (Top / Bottom) orientation.
 */
export function openDocSplitMenu(state: StudioState, callbacks: StudioCallbacks, anchorBtn: HTMLElement): void {
  const ds = state.docSplit;
  const isSplit = ds.orientation !== 'none' && ds.secondaryTabs.length > 0;
  const activeMod = findModuleInSolution(state.solution, state.activeModuleId);
  const allMods = getAllModules(state.solution);

  const openCodeSplit = (target: CodeTarget, orientation: 'horizontal' | 'vertical' = 'horizontal') => {
    openDocumentInSplit(
      state,
      callbacks,
      {
        id: `code:${target}`,
        kind: 'code',
        codeTarget: target,
        title: getCodeTargetFileName(target, state)
      },
      orientation
    );
  };

  const openModuleViewSplit = (viewMode: DocSplitModuleViewMode, orientation: 'horizontal' | 'vertical' = 'horizontal') => {
    ds.secondaryModuleView = viewMode;
    openDocumentInSplit(
      state,
      callbacks,
      {
        id: `mod:${activeMod?.module.id || state.activeModuleId || 'active'}`,
        kind: 'module',
        moduleId: activeMod?.module.id || state.activeModuleId,
        title: activeMod?.module.name || state.appTitle || 'Module',
        projectColor: activeMod?.project.color
      },
      orientation
    );
  };

  const items: StudioContextMenuEntry[] = [
    { kind: 'heading', label: 'Split Generated Code Side-by-Side' },
    ...ALL_CODE_TARGETS.map((t) => ({
      id: `dsm_code_${t}`,
      icon: `ico:${CODE_TARGET_META[t].icon}`,
      label: `Split | ${CODE_TARGET_META[t].label} (${getCodeTargetFileName(t, state)})`,
      checked: isSplit && ds.secondaryActiveTabId === `code:${t}`,
      onSelect: () => openCodeSplit(t, ds.orientation === 'vertical' ? 'vertical' : 'horizontal')
    })),
    { kind: 'separator' },
    { kind: 'heading', label: 'Split Visual Document Side-by-Side' },
    {
      id: 'dsm_vis_design',
      icon: 'ico:penTool',
      label: 'Split | Live Vector Design View',
      onSelect: () => openModuleViewSplit('design', ds.orientation === 'vertical' ? 'vertical' : 'horizontal')
    },
    {
      id: 'dsm_vis_preview',
      icon: 'ico:play',
      label: 'Split | Live Interactive Preview',
      onSelect: () => openModuleViewSplit('preview', ds.orientation === 'vertical' ? 'vertical' : 'horizontal')
    },
    {
      id: 'dsm_vis_graph',
      icon: 'ico:graph',
      label: 'Split | Live Graph Diagram',
      onSelect: () => openModuleViewSplit('graph', ds.orientation === 'vertical' ? 'vertical' : 'horizontal')
    },
    ...(allMods.length > 1
      ? [
          { kind: 'separator' as const },
          { kind: 'heading' as const, label: 'Split Another Module' },
          ...allMods
            .filter((m) => m.module.id !== state.activeModuleId)
            .slice(0, 5)
            .map((m) => ({
              id: `dsm_mod_${m.module.id}`,
              icon: 'ico:graph',
              label: `Split | ${m.module.name}`,
              onSelect: () =>
                openDocumentInSplit(
                  state,
                  callbacks,
                  {
                    id: `mod:${m.module.id}`,
                    kind: 'module',
                    moduleId: m.module.id,
                    title: m.module.name,
                    projectColor: m.project.color
                  },
                  ds.orientation === 'vertical' ? 'vertical' : 'horizontal'
                )
            }))
        ]
      : []),
    { kind: 'separator' },
    { kind: 'heading', label: 'Split Layout Controls' },
    {
      id: 'dsm_orient_h',
      icon: 'ico:splitView',
      label: 'Horizontal Split (Left | Right)',
      checked: ds.orientation === 'horizontal',
      onSelect: () => {
        if (!isSplit) {
          splitDocumentTab(state, callbacks, state.activeTabId, 'horizontal');
        } else {
          ds.orientation = 'horizontal';
          saveDocSplitPrefs(state);
          renderDocSplitPane(state, callbacks);
          notifySplitLayoutChanged(callbacks);
        }
      }
    },
    {
      id: 'dsm_orient_v',
      icon: 'ico:layout',
      label: 'Vertical Split (Top / Bottom)',
      checked: ds.orientation === 'vertical',
      onSelect: () => {
        if (!isSplit) {
          splitDocumentTab(state, callbacks, state.activeTabId, 'vertical');
        } else {
          ds.orientation = 'vertical';
          saveDocSplitPrefs(state);
          renderDocSplitPane(state, callbacks);
          notifySplitLayoutChanged(callbacks);
        }
      }
    },
    ...(isSplit
      ? [
          {
            id: 'dsm_swap',
            icon: '⇄',
            label: 'Swap Primary ⇄ Split Document',
            onSelect: () => swapDocSplitPanes(state, callbacks)
          },
          {
            id: 'dsm_close',
            icon: '×',
            label: 'Merge Tabs & Close Split',
            tone: 'danger' as const,
            onSelect: () => closeDocSplit(state, callbacks, true)
          }
        ]
      : [])
  ];

  openAnchoredToolbarMenu(anchorBtn, items, 'doc-split-menu');
}

/**
 * Wires pointer dragging on `#docSplitResizer` (supports Horizontal Left|Right & Vertical Top/Bottom).
 */
export function initDocSplitResizer(state: StudioState, callbacks: StudioCallbacks): void {
  const resizer = document.getElementById('docSplitResizer');
  const shell = document.getElementById('docSplitShell');
  const primary = document.getElementById('docSplitPrimary');
  if (!resizer || !shell || !primary || resizer.dataset.wired) return;
  resizer.dataset.wired = '1';

  resizer.addEventListener('dblclick', () => {
    state.docSplit.ratio = 0.5;
    saveDocSplitPrefs(state);
    renderDocSplitPane(state, callbacks);
    notifySplitLayoutChanged(callbacks);
  });

  resizer.addEventListener('pointerdown', (e) => {
    if (state.docSplit.orientation === 'none') return;
    e.preventDefault();
    const isVert = state.docSplit.orientation === 'vertical';
    const rect = shell.getBoundingClientRect();
    resizer.classList.add('dragging');
    document.body.style.cursor = isVert ? 'row-resize' : 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: PointerEvent) => {
      const rawRatio = isVert
        ? (ev.clientY - rect.top) / Math.max(120, rect.height)
        : (ev.clientX - rect.left) / Math.max(160, rect.width);
      const clamped = Math.max(0.2, Math.min(0.8, rawRatio));
      state.docSplit.ratio = clamped;
      primary.style.flexBasis = `${(clamped * 100).toFixed(2)}%`;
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

  // Track active group focus on pointerdown
  primary.addEventListener('pointerdown', () => {
    if (state.docSplit.activeGroup !== 'primary') {
      state.docSplit.activeGroup = 'primary';
      shell.dataset.activeGroup = 'primary';
      syncAgenticIdeSignals(state);
    }
  });
  document.getElementById('docSplitSecondary')?.addEventListener('pointerdown', () => {
    if (state.docSplit.activeGroup !== 'secondary') {
      state.docSplit.activeGroup = 'secondary';
      shell.dataset.activeGroup = 'secondary';
      syncAgenticIdeSignals(state);
    }
  });
}

/**
 * Renders & keeps the Secondary Split Document Group (`#docSplitSecondary`) 100% live-synced
 * with graph edits, diffs, themes, and active document tabs!
 */
export function renderDocSplitPane(state: StudioState, callbacks: StudioCallbacks): void {
  const shell = document.getElementById('docSplitShell');
  const primary = document.getElementById('docSplitPrimary');
  const resizer = document.getElementById('docSplitResizer');
  const sec = document.getElementById('docSplitSecondary');
  const splitBtn = document.getElementById('docSplitMenuBtn');
  if (!shell || !primary || !resizer || !sec) return;

  syncDocSplitTabTitles(state);
  const ds = state.docSplit;
  const active = ds.orientation !== 'none' && ds.secondaryTabs.length > 0 && !state.solutionClosed;

  if (splitBtn) {
    splitBtn.classList.toggle('active', active);
    splitBtn.setAttribute('aria-pressed', String(active));
  }

  if (!active) {
    shell.dataset.split = 'none';
    shell.dataset.activeGroup = 'primary';
    primary.style.flexBasis = '';
    resizer.hidden = true;
    sec.hidden = true;
    sec.innerHTML = '';
    return;
  }

  if (!ds.secondaryActiveTabId || !ds.secondaryTabs.some((t) => t.id === ds.secondaryActiveTabId)) {
    ds.secondaryActiveTabId = ds.secondaryTabs[0].id;
  }
  const activeTab = ds.secondaryTabs.find((t) => t.id === ds.secondaryActiveTabId) ?? ds.secondaryTabs[0];

  shell.dataset.split = ds.orientation;
  shell.dataset.activeGroup = ds.activeGroup;
  primary.style.flexBasis = `${(ds.ratio * 100).toFixed(2)}%`;
  resizer.hidden = false;
  sec.hidden = false;

  const tabsHtml = ds.secondaryTabs
    .map((t) => {
      const isAct = t.id === activeTab.id;
      return `<div class="ds-tab${isAct ? ' active' : ''}${t.kind === 'code' ? ' is-code-tab' : ''}" role="tab" aria-selected="${isAct}" data-ds-tab="${escapeHtml(t.id)}" title="${escapeHtml(t.title)}">
        <span class="ds-tab-ico">${renderIcon(iconForTab(t), { size: 11 })}</span>
        <span class="ds-tab-title">${escapeHtml(t.title)}</span>
        <button type="button" class="ds-tab-close" data-ds-close="${escapeHtml(t.id)}" aria-label="Close ${escapeHtml(t.title)}">×</button>
      </div>`;
    })
    .join('');

  // Build document-specific sub-toolbar & body container
  let subBarHtml = '';
  if (activeTab.kind === 'code') {
    const target: CodeTarget = activeTab.codeTarget || 'lean';
    const meta = CODE_TARGET_META[target];
    let variantHtml = '';
    if (target === 'uno') {
      variantHtml = `
        <select class="console-select ds-sel" id="dsUnoModeSel" aria-label="Uno Mode">
          <option value="reactor"${state.unoMode === 'reactor' ? ' selected' : ''}>Reactor</option>
          <option value="mvvm_xaml"${state.unoMode === 'mvvm_xaml' ? ' selected' : ''}>MVVM</option>
        </select>
        ${
          state.unoMode === 'mvvm_xaml'
            ? `<div class="stage-mode-seg compact">
                ${(['xaml', 'viewmodel', 'codebehind'] as UnoMvvmArtifact[])
                  .map((a) => `<button type="button" class="stage-seg-btn${state.unoMvvmArtifact === a ? ' active' : ''}" data-ds-uno-art="${a}">${a === 'xaml' ? 'XAML' : a === 'viewmodel' ? 'VM' : '.cs'}</button>`)
                  .join('')}
              </div>`
            : ''
        }`;
    } else if (target === 'ferro') {
      variantHtml = `
        <select class="console-select ds-sel" id="dsFerroSyntaxSel" aria-label="FerroUI Syntax">
          <option value="rsx"${state.ferroSyntax === 'rsx' ? ' selected' : ''}>rsx!</option>
          <option value="builder"${state.ferroSyntax === 'builder' ? ' selected' : ''}>Builder</option>
          <option value="mvvm_xaml"${state.ferroSyntax === 'mvvm_xaml' ? ' selected' : ''}>MVVM</option>
        </select>
        ${
          state.ferroSyntax === 'mvvm_xaml'
            ? `<div class="stage-mode-seg compact">
                ${(['xaml', 'viewmodel', 'view'] as FerroUIMvvmArtifact[])
                  .map((a) => `<button type="button" class="stage-seg-btn${state.ferroMvvmArtifact === a ? ' active' : ''}" data-ds-ferro-art="${a}">${a === 'xaml' ? 'XAML' : a === 'viewmodel' ? 'VM' : '.rs'}</button>`)
                  .join('')}
              </div>`
            : ''
        }`;
    }

    subBarHtml = `
      <div class="ds-subbar">
        <div class="ds-subbar-left">
          <select class="console-select ds-sel" id="dsCodeTargetSel" aria-label="Split Code Target">
            ${ALL_CODE_TARGETS.map((t) => `<option value="${t}"${t === target ? ' selected' : ''}>${escapeHtml(CODE_TARGET_META[t].label)}</option>`).join('')}
          </select>
          ${variantHtml}
        </div>
        <div class="ds-subbar-right">
          <div class="stage-mode-seg compact" role="group" aria-label="Split Code Diff Mode">
            <button type="button" class="stage-seg-btn${ds.secondaryCodeDiffMode === 'off' ? ' active' : ''}" data-ds-diff="off">Code</button>
            <button type="button" class="stage-seg-btn${ds.secondaryCodeDiffMode === 'inline' ? ' active' : ''}" data-ds-diff="inline">Diff</button>
            <button type="button" class="stage-seg-btn${ds.secondaryCodeDiffMode === 'split' ? ' active' : ''}" data-ds-diff="split">Split</button>
          </div>
          <button type="button" class="btn btn-sm" id="dsCopyCodeBtn" title="Copy ${escapeHtml(activeTab.title)}">${renderIcon('copy', { size: 10 })}</button>
          <button type="button" class="btn btn-sm" id="dsPatchCodeBtn" title="Copy Unified .patch">${renderIcon('gitCompare', { size: 10 })}</button>
          ${meta.hasZip ? `<button type="button" class="btn btn-sm" id="dsZipCodeBtn" title="Download ${escapeHtml(meta.label)} project (.zip)">${renderIcon('download', { size: 10 })} .zip</button>` : ''}
          <button type="button" class="btn btn-sm cdoc-agent-btn" id="dsAgentBtn" title="Explain or Review with Agent (Rule 11)">${renderIcon('sparkle', { size: 10 })}</button>
        </div>
      </div>
    `;
  } else if (activeTab.kind === 'module') {
    subBarHtml = `
      <div class="ds-subbar">
        <div class="ds-subbar-left">
          <div class="stage-mode-seg compact" role="group" aria-label="Split Module View Mode">
            <button type="button" class="stage-seg-btn${ds.secondaryModuleView === 'design' ? ' active' : ''}" data-ds-mod-view="design">Design</button>
            <button type="button" class="stage-seg-btn${ds.secondaryModuleView === 'preview' ? ' active' : ''}" data-ds-mod-view="preview">Preview</button>
            <button type="button" class="stage-seg-btn${ds.secondaryModuleView === 'graph' ? ' active' : ''}" data-ds-mod-view="graph">Graph</button>
            <button type="button" class="stage-seg-btn${ds.secondaryModuleView === 'code' ? ' active' : ''}" data-ds-mod-view="code">Code</button>
          </div>
        </div>
        <div class="ds-subbar-right">
          <button type="button" class="btn btn-sm cdoc-agent-btn" id="dsAgentBtn" title="Ask Agent about ${escapeHtml(activeTab.title)}">${renderIcon('sparkle', { size: 10 })} Ask</button>
          <button type="button" class="btn btn-sm" id="dsFocusPrimaryBtn" title="Open ${escapeHtml(activeTab.title)} in Primary Stage">Focus</button>
        </div>
      </div>
    `;
  }

  sec.innerHTML = `
    <div class="ds-tab-bar">
      <div class="ds-tabs-scroll scroller" role="tablist" aria-label="Split Document Tabs">${tabsHtml}</div>
      <div class="ds-tab-acts">
        <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" id="dsAddTabBtn" title="Open Another Document in Split Group">${renderIcon('plus', { size: 11 })}</button>
        <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" id="dsToggleOrientBtn" title="${ds.orientation === 'horizontal' ? 'Switch to Vertical Split (Top / Bottom)' : 'Switch to Horizontal Split (Left | Right)'}">${renderIcon(ds.orientation === 'horizontal' ? 'layout' : 'splitView', { size: 11 })}</button>
        <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" id="dsSwapBtn" title="Swap Primary ⇄ Split Document">⇄</button>
        <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" id="dsMovePrimaryBtn" title="Move Active Tab to Primary Group">←</button>
        <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" id="dsCloseSplitBtn" title="Merge Tabs &amp; Close Split">${renderIcon('close', { size: 11 })}</button>
      </div>
    </div>
    ${subBarHtml}
    <div class="ds-body scroller" id="docSplitSecondaryBody"></div>
  `;

  // Wire secondary tab bar & actions
  sec.querySelectorAll<HTMLElement>('[data-ds-tab]').forEach((el) => {
    const tid = el.dataset.dsTab!;
    el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-ds-close]')) return;
      ds.secondaryActiveTabId = tid;
      ds.activeGroup = 'secondary';
      renderDocSplitPane(state, callbacks);
      syncAgenticIdeSignals(state);
    });
    el.addEventListener('auxclick', (e) => {
      if (e.button === 1) {
        e.preventDefault();
        closeSecondaryDocTab(state, callbacks, tid);
      }
    });
  });
  sec.querySelectorAll<HTMLButtonElement>('[data-ds-close]').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      closeSecondaryDocTab(state, callbacks, b.dataset.dsClose!);
    };
  });

  sec.querySelector<HTMLButtonElement>('#dsAddTabBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openDocSplitMenu(state, callbacks, e.currentTarget as HTMLElement);
  });
  sec.querySelector<HTMLButtonElement>('#dsToggleOrientBtn')?.addEventListener('click', () => {
    toggleDocSplitOrientation(state, callbacks);
  });
  sec.querySelector<HTMLButtonElement>('#dsSwapBtn')?.addEventListener('click', () => {
    swapDocSplitPanes(state, callbacks);
  });
  sec.querySelector<HTMLButtonElement>('#dsMovePrimaryBtn')?.addEventListener('click', () => {
    moveSecondaryTabToPrimary(state, callbacks, activeTab.id);
  });
  sec.querySelector<HTMLButtonElement>('#dsCloseSplitBtn')?.addEventListener('click', () => {
    closeDocSplit(state, callbacks, true);
  });

  // Render live body content for the active secondary tab!
  const body = sec.querySelector<HTMLElement>('#docSplitSecondaryBody')!;
  const theme = detectTheme();

  if (activeTab.kind === 'code') {
    const target: CodeTarget = activeTab.codeTarget || 'lean';
    body.classList.add('is-code-body');
    const pre = document.createElement('pre');
    pre.className = 'code-pre cdoc-pre';
    pre.id = 'docSplitCodeOutput';
    pre.tabIndex = 0;
    body.appendChild(pre);

    const rendered = renderCodeArtifactIntoEl(pre, target, state, ds.secondaryCodeDiffMode, callbacks);

    sec.querySelector<HTMLSelectElement>('#dsCodeTargetSel')?.addEventListener('change', (e) => {
      const nextTarget = (e.target as HTMLSelectElement).value as CodeTarget;
      activeTab.id = `code:${nextTarget}`;
      activeTab.codeTarget = nextTarget;
      activeTab.title = getCodeTargetFileName(nextTarget, state);
      ds.secondaryActiveTabId = activeTab.id;
      renderDocSplitPane(state, callbacks);
    });
    sec.querySelector<HTMLSelectElement>('#dsUnoModeSel')?.addEventListener('change', (e) => {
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
    sec.querySelector<HTMLSelectElement>('#dsFerroSyntaxSel')?.addEventListener('change', (e) => {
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
        ds.secondaryCodeDiffMode = (b.dataset.dsDiff as 'off' | 'inline' | 'split') || 'off';
        saveDocSplitPrefs(state);
        renderDocSplitPane(state, callbacks);
      };
    });
    sec.querySelector<HTMLButtonElement>('#dsCopyCodeBtn')?.addEventListener('click', () => {
      void navigator.clipboard?.writeText(rendered.code);
      showToast(`Copied ${rendered.fileName}`);
    });
    sec.querySelector<HTMLButtonElement>('#dsPatchCodeBtn')?.addEventListener('click', () => {
      if (rendered.baseCode === null) return;
      const patch = formatUnifiedPatch(rendered.fileName, rendered.baseCode, rendered.code);
      if (!patch) {
        showToast(`No diff in ${rendered.fileName}`);
        return;
      }
      void navigator.clipboard?.writeText(patch);
      showToast(`Copied unified .patch for ${rendered.fileName}`);
    });
    sec.querySelector<HTMLButtonElement>('#dsZipCodeBtn')?.addEventListener('click', () => {
      if (target === 'tsx' || target === 'uno' || target === 'ferro') {
        callbacks.downloadCodeTargetZip?.(target);
      }
    });
    sec.querySelector<HTMLButtonElement>('#dsAgentBtn')?.addEventListener('click', () => {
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
        if (nextMode === 'code') {
          openDocumentInSplit(
            state,
            callbacks,
            {
              id: `code:${state.activeCodeTarget}`,
              kind: 'code',
              codeTarget: state.activeCodeTarget,
              title: getCodeTargetFileName(state.activeCodeTarget, state)
            },
            ds.orientation === 'vertical' ? 'vertical' : 'horizontal'
          );
          return;
        }
        ds.secondaryModuleView = nextMode;
        saveDocSplitPrefs(state);
        renderDocSplitPane(state, callbacks);
      };
    });
    sec.querySelector<HTMLButtonElement>('#dsFocusPrimaryBtn')?.addEventListener('click', () => {
      if (activeTab.moduleId) callbacks.openModuleTab(activeTab.moduleId);
    });
    sec.querySelector<HTMLButtonElement>('#dsAgentBtn')?.addEventListener('click', () => {
      callbacks.openInlineAgent?.({
        initialPrompt: `/explain Summarize module ${graph.title}`,
        autoRun: true,
        source: 'doc-split:module'
      });
    });

    if (ds.secondaryModuleView === 'preview') {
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
    } else if (ds.secondaryModuleView === 'code') {
      const pre = document.createElement('pre');
      pre.className = 'code-pre cdoc-pre';
      pre.id = 'docSplitCodeOutput';
      pre.tabIndex = 0;
      body.appendChild(pre);
      const primaryActiveTab = state.openTabs.find((t) => t.id === state.activeTabId);
      const secondaryTarget: CodeTarget =
        primaryActiveTab?.kind === 'code' && primaryActiveTab.codeTarget === state.activeCodeTarget
          ? primaryActiveTab.codeTarget === 'lean'
            ? 'tsx'
            : 'lean'
          : state.activeCodeTarget || 'lean';
      renderCodeArtifactIntoEl(pre, secondaryTarget, state, ds.secondaryCodeDiffMode, callbacks);
    } else if (ds.secondaryModuleView === 'design') {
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
    // Workflow / Solution AppFlow diagram
    const svgRes = renderDiagramSvg(toRuntimeGraph(state), {
      mode: 'appflow',
      solution: state.solution,
      theme,
      background: 'grid',
      showTitle: false
    });
    body.innerHTML = `<div class="ds-svg-stage">${svgRes.svg}</div>`;
  }
}
