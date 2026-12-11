/**
 * State-of-the-Art Bidirectional LeanUI Graph Language (`.lui`) Code Editor Stage
 * Powered by LeanUI's isomorphic LSP 3.17 Engine, GraphIR, Proof-Carrying LLVM IR & Real Lean 4.
 * Follows LeanUI Industrial Grayscale Design System (Light + Dark) with space-first split ergonomics.
 */
import {
  compileLuiFullPipeline,
  compileLuiToSpecGraph,
  escapeHtml,
  formatLuiSource,
  getLuiCodeActions,
  getLuiCompletions,
  getLuiDefinition,
  getLuiDocumentSymbols,
  getLuiHover,
  getLuiInlayHints,
  getLuiReferences,
  getLuiRenameEdits,
  highlightLuiLine,
  prepareLuiRename,
  printSpecGraphToLui,
  renderResponsiveMathHtml,
  type LspCompletionItem,
  type LspTextEdit
} from '@leanui/core';
import { defaultCodegenRegistry, generateLeanSpec } from '@leanui/codegen';
import { pushHistory, toSpecGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { downloadFile, showToast } from './dom.js';
import { notifyIdeStateDirty } from './ide-state-events.js';
import { verifyWithLeanKernel } from './lean-bridge.js';
import { openAstRefactoringModal } from './refactoring-workbench-ui.js';

interface LuiEditorUiState {
  source: string;
  lastSyncedFingerprint: string;
  cursorLine: number;
  cursorCol: number;
  /** null = auto (OFF in narrow Split mode, ON in Full .lui mode) */
  showInlayHints: boolean | null;
  /** null = auto (OFF in Split mode to maximize code width, ON in Full .lui mode) */
  showOutline: boolean | null;
  wordWrap: boolean;
  drawerOpen: boolean;
  drawerHeight: number;
  drawerTab: 'problems' | 'proof' | 'pipeline';
  dirtyFromCode: boolean;
  acOpen: boolean;
  acItems: LspCompletionItem[];
  acIndex: number;
  leanVerdict: { status: 'idle' | 'running' | 'proved' | 'failed'; message: string };
}

const uiState: LuiEditorUiState = {
  source: '',
  lastSyncedFingerprint: '',
  cursorLine: 0,
  cursorCol: 0,
  showInlayHints: null,
  showOutline: null,
  wordWrap: false,
  drawerOpen: false,
  drawerHeight: 176,
  drawerTab: 'proof',
  dirtyFromCode: false,
  acOpen: false,
  acItems: [],
  acIndex: 0,
  leanVerdict: { status: 'idle', message: '' }
};

let debounceTimer: number | null = null;
let suppressingGraphPull = false;

export interface LuiEditorUiSnapshot {
  showInlayHints: boolean | null;
  showOutline: boolean | null;
  wordWrap: boolean;
  drawerOpen: boolean;
  drawerHeight: number;
  drawerTab: 'problems' | 'proof' | 'pipeline';
}

export function captureLuiEditorUiState(): LuiEditorUiSnapshot {
  return {
    showInlayHints: uiState.showInlayHints,
    showOutline: uiState.showOutline,
    wordWrap: uiState.wordWrap,
    drawerOpen: uiState.drawerOpen,
    drawerHeight: uiState.drawerHeight,
    drawerTab: uiState.drawerTab
  };
}

export function restoreLuiEditorUiState(data: Partial<LuiEditorUiSnapshot> | null | undefined): void {
  if (!data || typeof data !== 'object') return;
  uiState.showInlayHints = typeof data.showInlayHints === 'boolean' ? data.showInlayHints : null;
  uiState.showOutline = typeof data.showOutline === 'boolean' ? data.showOutline : null;
  uiState.wordWrap = Boolean(data.wordWrap);
  uiState.drawerOpen = Boolean(data.drawerOpen);
  uiState.drawerHeight =
    typeof data.drawerHeight === 'number' && Number.isFinite(data.drawerHeight)
      ? Math.max(96, Math.min(560, Math.round(data.drawerHeight)))
      : 176;
  uiState.drawerTab =
    data.drawerTab === 'problems' || data.drawerTab === 'pipeline' || data.drawerTab === 'proof'
      ? data.drawerTab
      : 'proof';
  const host = document.getElementById('luiEditorStage');
  if (host) {
    host.style.setProperty('--lui-drawer-h', `${uiState.drawerHeight}px`);
  }
}

export function cancelLuiDebounce(): void {
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
    debounceTimer = null;
  }
}

function computeGraphFingerprint(state: StudioState): string {
  // Full active-module graph fingerprint so EVERY Inspector property edit syncs into .lui!
  return JSON.stringify(toSpecGraph(state));
}

function getCursorLineCol(ta: HTMLTextAreaElement): { line: number; col: number } {
  const pos = ta.selectionStart || 0;
  const before = ta.value.slice(0, pos);
  const parts = before.split('\n');
  return { line: parts.length - 1, col: parts[parts.length - 1].length };
}

function applyLspEditsToText(text: string, edits: LspTextEdit[]): string {
  const lines = text.split('\n');
  const lineStarts: number[] = [0];
  for (let i = 0; i < lines.length; i++) {
    lineStarts.push(lineStarts[i] + lines[i].length + 1);
  }
  const toOffset = (line: number, ch: number) => {
    const l = Math.max(0, Math.min(line, lines.length));
    return Math.min(text.length, (lineStarts[l] ?? text.length) + Math.max(0, ch));
  };
  const sorted = [...edits]
    .map((e) => ({
      start: toOffset(e.range.start.line, e.range.start.character),
      end: toOffset(e.range.end.line, e.range.end.character),
      newText: e.newText
    }))
    .sort((a, b) => b.start - a.start);
  let out = text;
  for (const e of sorted) {
    out = out.slice(0, e.start) + e.newText + out.slice(e.end);
  }
  return out;
}

/** Pulls latest active-module `SpecGraph` from Studio state into the `.lui` buffer when graph was edited visually. */
export function syncLuiEditorFromGraph(state: StudioState, force = false): void {
  if (suppressingGraphPull && !force) return;
  if (uiState.dirtyFromCode && !force) return;
  const fp = computeGraphFingerprint(state);
  if (!force && fp === uiState.lastSyncedFingerprint && uiState.source) return;
  cancelLuiDebounce();
  const graph = toSpecGraph(state);
  uiState.source = printSpecGraphToLui(graph, { includeLayout: true, sectionComments: true });
  uiState.lastSyncedFingerprint = fp;
  uiState.dirtyFromCode = false;
}

/** Scrolls & highlights a canvas-selected node inside the `.lui` editor. */
export function focusLuiNodeInEditor(nodeId: string): void {
  if (!uiState.source) return;
  const compiled = compileLuiToSpecGraph(uiState.source);
  const span = compiled.sourceMap.nodeIdToSpan.get(nodeId);
  if (!span) return;
  uiState.cursorLine = span.start.line;
  uiState.cursorCol = span.start.character;
  const ta = document.querySelector<HTMLTextAreaElement>('#luiEditorStage [data-lui-textarea]');
  if (ta) {
    ta.setSelectionRange(span.start.offset, span.end.offset);
    const shell = document.querySelector<HTMLElement>('#luiEditorStage .lui-code-shell');
    if (shell) shell.scrollTop = Math.max(0, span.start.line * 19 - 80);
  }
}

function pushCodeToStudioGraph(source: string, state: StudioState, callbacks: StudioCallbacks): boolean {
  const compiled = compileLuiToSpecGraph(source);
  if (!compiled.ok) return false;

  suppressingGraphPull = true;
  try {
    pushHistory(state);
    state.appTitle = compiled.graph.title || state.appTitle;
    state.nodes = compiled.graph.nodes;
    state.edges = compiled.graph.edges;
    uiState.lastSyncedFingerprint = computeGraphFingerprint(state);
    uiState.dirtyFromCode = false;
    callbacks.renderNodes();
    callbacks.renderEdges();
    callbacks.refreshAll({ rebuildPreview: true });
  } finally {
    suppressingGraphPull = false;
  }
  return true;
}

export function renderLuiEditorStage(
  state: StudioState,
  callbacks: StudioCallbacks,
  opts?: {
    onToggleSplitMode?: () => void;
    isSplit?: boolean;
  }
): void {
  const host = document.getElementById('luiEditorStage');
  if (!host || host.hidden) return;

  if (!uiState.dirtyFromCode) {
    syncLuiEditorFromGraph(state);
  }

  const isSplit = opts?.isSplit ?? state.centerStageMode === 'lui_split';
  // Space-first defaults: maximize code viewport in Split mode; full outline/hints in Full .lui mode
  const outlineVisible = uiState.showOutline !== null ? uiState.showOutline : !isSplit;
  const hintsVisible = uiState.showInlayHints !== null ? uiState.showInlayHints : !isSplit;

  host.classList.toggle('is-word-wrap', uiState.wordWrap);
  host.style.setProperty('--lui-drawer-h', `${uiState.drawerHeight}px`);

  const full = compileLuiFullPipeline(uiState.source);
  const compiled = full.compile;
  const symbols = getLuiDocumentSymbols(uiState.source);
  const inlayHints = hintsVisible ? getLuiInlayHints(uiState.source) : [];
  const hover = getLuiHover(uiState.source, { line: uiState.cursorLine, character: uiState.cursorCol });
  const codeActions = getLuiCodeActions(uiState.source, {
    start: { line: uiState.cursorLine, character: 0 },
    end: { line: uiState.cursorLine, character: 200 }
  });

  const lines = uiState.source.split('\n');
  const diagByLine = new Map<number, 'err' | 'warn'>();
  for (const d of compiled.diagnostics) {
    const prev = diagByLine.get(d.span.start.line);
    if (d.severity === 'error') diagByLine.set(d.span.start.line, 'err');
    else if (d.severity === 'warning' && prev !== 'err') diagByLine.set(d.span.start.line, 'warn');
  }
  const hintsByLine = new Map<number, string[]>();
  for (const h of inlayHints) {
    const arr = hintsByLine.get(h.position.line) ?? [];
    arr.push(h.label);
    hintsByLine.set(h.position.line, arr);
  }

  const gutterHtml = lines
    .map((_, idx) => {
      const sev = diagByLine.get(idx);
      const isAct = idx === uiState.cursorLine;
      return `<div class="lui-gutter-line${isAct ? ' active' : ''}">${
        sev ? `<span class="lui-gutter-dot ${sev}" title="${sev === 'err' ? 'Error' : 'Warning'}"></span>` : ''
      }<span>${idx + 1}</span></div>`;
    })
    .join('');

  const backdropHtml = lines
    .map((line, idx) => {
      const sev = diagByLine.get(idx);
      const isAct = idx === uiState.cursorLine;
      const lineHints = hintsByLine.get(idx);
      const hintHtml =
        lineHints && lineHints.length > 0
          ? `<span class="lui-inlay-hint">${escapeHtml(lineHints[0].trim())}</span>`
          : '';
      return `<div class="lui-code-line${isAct ? ' active' : ''}${sev === 'err' ? ' has-error' : ''}">${
        highlightLuiLine(line) || ' '
      }${hintHtml}</div>`;
    })
    .join('');

  const outlineItems = (symbols[0]?.children ?? [])
    .map((sym) => {
      const active = uiState.cursorLine >= sym.range.start.line && uiState.cursorLine <= sym.range.end.line;
      return `<button type="button" class="lui-outline-item${active ? ' active' : ''}" data-lui-jump-line="${sym.range.start.line}">
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(sym.name)}</span>
        <span class="lui-outline-kind">${escapeHtml((sym.detail || '').split('·')[0].trim())}</span>
      </button>`;
    })
    .join('');

  let drawerContentHtml = '';
  if (uiState.drawerTab === 'problems') {
    drawerContentHtml =
      compiled.diagnostics.length === 0
        ? `<div class="lui-diag-ok">✓ Zero syntax, port-type, or NodeKind diagnostics (${compiled.stats.nodeCount} nodes · ${compiled.stats.edgeCount} wires · 100% lossless Graph ⇄ .lui sync)</div>`
        : compiled.diagnostics
            .map(
              (d) => `<div class="lui-diag-item ${d.severity === 'error' ? 'err' : 'warn'}">
                <button type="button" class="lui-diag-jump" data-lui-jump-line="${d.span.start.line}"><strong>[${d.code}]</strong> L${d.span.start.line + 1}:${d.span.start.character + 1} — ${escapeHtml(d.message)}</button>
              </div>`
            )
            .join('');
  } else if (uiState.drawerTab === 'proof') {
    const thms = full.compilerProof.theorems
      .map(
        (t) => `<div class="lui-proof-card">
          <div style="min-width:0;flex:1">
            <div class="lui-proof-hdr"><code class="lui-proof-name${t.ok ? '' : ' fail'}">${t.ok ? '✓' : '✗'} ${escapeHtml(t.name)}</code><span class="lui-proof-scope">${escapeHtml(t.scope)}</span></div>
            <div class="lui-proof-math">${renderResponsiveMathHtml(t.formula, { display: 'inline' })}</div>
          </div>
          <span class="lui-proof-badge${t.ok ? '' : ' fail'}">${t.ok ? 'QED' : 'FAIL'}</span>
        </div>`
      )
      .join('');
    drawerContentHtml = `<div class="lui-proof-grid">${thms}</div>`;
  } else {
    const gir = full.graphIr.graphIr;
    drawerContentHtml = `<div class="lui-pipeline-row">
      <span class="lui-status-pill ${gir.allValid ? 'ok' : 'err'}">⬡ GraphIR: ${
        gir.allValid ? `7/7 Valid (rank ${gir.stats.maxTopoRank})` : 'Violation'
      }</span>
      <span class="lui-status-pill info">⚙ Stack ${gir.stats.estimatedStackBytes}B/512B · WCET ~${gir.stats.estimatedWcetCycles} cyc</span>
      <span class="lui-status-pill ok">⚛ Rule 8: ${compiled.stats.tier0AtomicCount} Tier-0 + ${compiled.stats.complexAtomicBackedCount} Backed</span>
      <span class="lui-status-pill ${full.compilerProof.roundTripMatches ? 'ok' : 'err'}">⇄ Bijection: ${
        full.compilerProof.roundTripMatches ? '100% Lossless' : 'Mismatch'
      }</span>
      <button type="button" class="lui-btn surface" data-lui-dl-proof>⬇ compiler_proof.lean</button>
      <button type="button" class="lui-btn surface" data-lui-dl-llvm>⬇ proof_carrying.ll</button>
    </div>`;
  }

  const quickFixBtns = codeActions
    .filter((a) => a.kind === 'quickfix')
    .slice(0, 1)
    .map((a, idx) => `<button type="button" class="lui-btn surface" data-lui-qf="${idx}">💡 ${escapeHtml(a.title)}</button>`)
    .join('');

  const hoverSummary = hover
    ? hover.contents.value.split('\n')[0].replace(/^###\s*/, '').replace(/\*\*/g, '').replace(/`/g, '')
    : `Ctrl+Space IntelliSense · F12 Def · F2 Rename`;

  const passedProofs = full.compilerProof.theorems.filter((t) => t.ok).length;
  const totalProofs = full.compilerProof.theorems.length;

  const prevShell = host.querySelector<HTMLElement>('.lui-code-shell');
  const prevScrollTop = prevShell?.scrollTop ?? 0;
  const prevScrollLeft = prevShell?.scrollLeft ?? 0;
  const prevTa = host.querySelector<HTMLTextAreaElement>('[data-lui-textarea]');
  const hadFocus = prevTa && document.activeElement === prevTa;
  const prevSelStart = prevTa?.selectionStart ?? 0;
  const prevSelEnd = prevTa?.selectionEnd ?? 0;

  host.innerHTML = `
    <div class="lui-toolbar" role="toolbar" aria-label="LeanUI Language Editor Toolbar">
      <div class="lui-toolbar-group" role="group" aria-label="View Layout">
        <button type="button" class="lui-btn surface" data-lui-toggle-split aria-pressed="${isSplit ? 'true' : 'false'}" title="${isSplit ? 'Expand to Full .lui Code Editor' : 'Split Side-by-Side: Graph ⇄ .lui'}">${isSplit ? '◫ Split' : '⛶ Full'}</button>
        ${isSplit ? '<button type="button" class="lui-btn" data-lui-swap-split title="Swap Graph / .lui Sides">⇄</button>' : ''}
        <button type="button" class="lui-btn" data-lui-outline aria-pressed="${outlineVisible ? 'true' : 'false'}" title="Toggle Document Symbols Outline">☰<span class="lui-btn-ext"> Outline</span></button>
        <button type="button" class="lui-btn" data-lui-wrap aria-pressed="${uiState.wordWrap ? 'true' : 'false'}" title="Toggle Soft Word Wrap">↩<span class="lui-btn-ext"> Wrap</span></button>
        <button type="button" class="lui-btn" data-lui-inlay aria-pressed="${hintsVisible ? 'true' : 'false'}" title="Toggle LSP 3.17 Inlay Hints">ⓘ<span class="lui-btn-ext"> Hints</span></button>
      </div>
      <span class="lui-toolbar-sep" role="separator" aria-orientation="vertical"></span>
      <div class="lui-toolbar-group" role="group" aria-label="LSP 3.17 Editing Tools">
        <button type="button" class="lui-btn" data-lui-format title="Format Document (Shift+Alt+F)">✦<span class="lui-btn-ext"> Format</span></button>
        <button type="button" class="lui-btn" data-lui-rename title="Rename Symbol (F2)">✎<span class="lui-btn-ext"> Rename</span></button>
        <button type="button" class="lui-btn" data-lui-refactor title="AST Refactoring &amp; Diff Preview for .lui, Graph &amp; Lean 4 (Ctrl+Alt+T)">🛠<span class="lui-btn-ext"> Refactor</span></button>
        <button type="button" class="lui-btn" data-lui-refs title="Find All References (Shift+F12)">⊕<span class="lui-btn-ext"> Refs</span></button>
        <button type="button" class="lui-btn" data-lui-sync-from-graph title="Regenerate .lui from Visual Graph">↺<span class="lui-btn-ext"> Sync</span></button>
        <button type="button" class="lui-btn" data-lui-dl-lui title="Download .lui Source File">⬇<span class="lui-btn-ext"> .lui</span></button>
      </div>
      <div class="lui-toolbar-right">
        ${
          uiState.leanVerdict.status !== 'idle'
            ? `<button type="button" role="status" aria-live="polite" class="lui-status-pill ${
                uiState.leanVerdict.status === 'proved' ? 'ok' : uiState.leanVerdict.status === 'failed' ? 'err' : 'info'
              }" data-lui-open-proofs title="Open Compiler Proofs Drawer">${escapeHtml(uiState.leanVerdict.message)}</button>`
            : `<button type="button" class="lui-status-pill ${compiled.ok ? 'ok' : 'err'}" data-lui-open-problems title="LSP 3.17 Diagnostics — click to toggle Problems drawer">${
                compiled.ok ? `✓ ${compiled.stats.nodeCount}n/${compiled.stats.edgeCount}w` : `✗ ${compiled.stats.errorCount} err`
              }</button>`
        }
        <button type="button" class="lui-btn primary" data-lui-prove-all title="Prove BOTH .lui Compiler/Round-Trip/LSP theorems and SpecGraph in Real Lean 4">λ Prove<span class="lui-btn-ext"> All</span></button>
      </div>
    </div>

    <div class="lui-body">
      <aside class="lui-outline" aria-label="Document Symbols Outline"${outlineVisible ? '' : ' hidden'}>
        <div class="lui-outline-hdr">
          <span>Symbols (${symbols[0]?.children?.length ?? 0})</span>
          <button type="button" class="lui-outline-close" data-lui-outline-close title="Hide Symbols Outline" aria-label="Hide Symbols Outline">×</button>
        </div>
        <div class="lui-outline-list">${outlineItems}</div>
      </aside>

      <div class="lui-editor-col">
        <div class="lui-code-shell">
          <div class="lui-code-grid">
            <div class="lui-gutter" aria-hidden="true">${gutterHtml}</div>
            <div class="lui-code-layers">
              <pre class="lui-code-backdrop" aria-hidden="true">${backdropHtml}</pre>
              <textarea class="lui-code-textarea" data-lui-textarea spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" aria-label="LeanUI Language (.lui) Source Editor">${escapeHtml(uiState.source)}</textarea>
            </div>
          </div>
          <div class="lui-ac-popup" role="listbox" aria-label="LSP Completions" data-lui-ac${uiState.acOpen && uiState.acItems.length > 0 ? '' : ' hidden'}>
            ${uiState.acItems
              .slice(0, 14)
              .map(
                (it, idx) => `<button type="button" role="option" aria-selected="${idx === uiState.acIndex ? 'true' : 'false'}" class="lui-ac-item${idx === uiState.acIndex ? ' selected' : ''}" data-lui-ac-pick="${idx}">
                  <span>${escapeHtml(it.label)}</span>
                  <span class="lui-ac-detail">${escapeHtml(it.detail || '')}</span>
                </button>`
              )
              .join('')}
          </div>
        </div>

        <div class="lui-drawer-resizer" data-lui-drawer-resizer role="separator" aria-orientation="horizontal" title="Drag to resize bottom drawer"${uiState.drawerOpen ? '' : ' hidden'}></div>

        <div class="lui-bottom-drawer ${uiState.drawerOpen ? 'is-open' : 'is-collapsed'}">
          <div class="lui-drawer-header">
            <div class="lui-drawer-tabs" role="tablist" aria-label="Compiler and Verification Drawer">
              <button type="button" role="tab" aria-selected="${uiState.drawerOpen && uiState.drawerTab === 'proof' ? 'true' : 'false'}" class="lui-dtab" data-lui-dtab="proof">λ Proofs (${passedProofs}/${totalProofs})</button>
              <button type="button" role="tab" aria-selected="${uiState.drawerOpen && uiState.drawerTab === 'problems' ? 'true' : 'false'}" class="lui-dtab${compiled.stats.errorCount > 0 ? ' has-err' : ''}" data-lui-dtab="problems">Problems (${compiled.diagnostics.length})</button>
              <button type="button" role="tab" aria-selected="${uiState.drawerOpen && uiState.drawerTab === 'pipeline' ? 'true' : 'false'}" class="lui-dtab" data-lui-dtab="pipeline">⚙ Pipeline</button>
            </div>
            <div class="lui-drawer-meta">
              ${quickFixBtns}
              <span class="lui-hover-text" title="${escapeHtml(hoverSummary)}">${escapeHtml(hoverSummary)}</span>
              <span style="font-family:var(--font-mono);white-space:nowrap">Ln ${uiState.cursorLine + 1}, Col ${uiState.cursorCol + 1}</span>
              <button type="button" class="lui-btn" style="height:20px;min-inline-size:20px;padding:0 4px" data-lui-drawer-toggle title="${uiState.drawerOpen ? 'Collapse Drawer' : 'Expand Proofs / Problems Drawer'}" aria-expanded="${uiState.drawerOpen ? 'true' : 'false'}">${uiState.drawerOpen ? '▾' : '▴'}</button>
            </div>
          </div>
          <div class="lui-drawer-body" role="tabpanel"${uiState.drawerOpen ? '' : ' hidden'}>${drawerContentHtml}</div>
        </div>
      </div>
    </div>
  `;

  // Restore scroll, textarea value & focus seamlessly
  const shellEl = host.querySelector<HTMLElement>('.lui-code-shell');
  if (shellEl) {
    shellEl.scrollTop = prevScrollTop;
    shellEl.scrollLeft = prevScrollLeft;
  }
  const taEl = host.querySelector<HTMLTextAreaElement>('[data-lui-textarea]');
  if (taEl) taEl.value = uiState.source;
  const acEl = host.querySelector<HTMLElement>('[data-lui-ac]');
  if (acEl && uiState.acOpen) {
    // Position directly below active cursor line inside the scrolled code shell (never clamped off-screen!)
    acEl.style.top = `${(uiState.cursorLine + 1) * 19 + 10}px`;
    acEl.style.left = `${Math.max(46, Math.min((shellEl?.clientWidth ?? 420) - 270, 52 + uiState.cursorCol * 7.2))}px`;
  }
  if (taEl && hadFocus) {
    taEl.focus();
    taEl.setSelectionRange(prevSelStart, prevSelEnd);
  }

  const rerender = () => renderLuiEditorStage(state, callbacks, opts);

  const insertCompletion = (item: LspCompletionItem) => {
    if (!taEl) return;
    const pos = taEl.selectionStart;
    const before = uiState.source.slice(0, pos);
    const after = uiState.source.slice(taEl.selectionEnd);
    const wordMatch = before.match(/[A-Za-z0-9_@-]+$/);
    const replaceStart = wordMatch ? pos - wordMatch[0].length : pos;
    const insertText = item.insertText ?? item.label;
    uiState.source = uiState.source.slice(0, replaceStart) + insertText + after;
    uiState.dirtyFromCode = true;
    uiState.acOpen = false;
    pushCodeToStudioGraph(uiState.source, state, callbacks);
    rerender();
    const nextTa = host.querySelector<HTMLTextAreaElement>('[data-lui-textarea]');
    if (nextTa) {
      const nextPos = replaceStart + insertText.length;
      nextTa.focus();
      nextTa.setSelectionRange(nextPos, nextPos);
    }
  };

  // Wire live typing -> debounced bidirectional Code -> Graph -> UI sync!
  taEl?.addEventListener('input', () => {
    uiState.source = taEl.value;
    uiState.dirtyFromCode = true;
    const lc = getCursorLineCol(taEl);
    uiState.cursorLine = lc.line;
    uiState.cursorCol = lc.col;

    const lineText = uiState.source.split('\n')[lc.line]?.slice(0, lc.col) ?? '';
    if (lineText.endsWith('.') || /\b(?:view|atomic|node|wire)\s+$/.test(lineText) || lineText.endsWith('-> ')) {
      uiState.acItems = getLuiCompletions(uiState.source, { line: lc.line, character: lc.col });
      uiState.acIndex = 0;
      uiState.acOpen = uiState.acItems.length > 0;
    } else {
      uiState.acOpen = false;
    }

    if (debounceTimer !== null) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      pushCodeToStudioGraph(uiState.source, state, callbacks);
      rerender();
    }, 180);
  });

  // Cursor movement -> live bidirectional Code Cursor -> Visual Canvas selection!
  const syncCursorAndHover = () => {
    if (!taEl) return;
    const lc = getCursorLineCol(taEl);
    if (lc.line !== uiState.cursorLine || lc.col !== uiState.cursorCol) {
      uiState.cursorLine = lc.line;
      uiState.cursorCol = lc.col;
      const hitNodeId = compiled.sourceMap.lineToNodeId.get(lc.line);
      if (hitNodeId && !state.selectedNodeIds.has(hitNodeId)) {
        state.selectedNodeIds.clear();
        state.selectedNodeIds.add(hitNodeId);
        state.selectedEdgeId = null;
        callbacks.renderNodes();
      }
      rerender();
    }
  };
  taEl?.addEventListener('click', syncCursorAndHover);
  taEl?.addEventListener('keyup', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) {
      syncCursorAndHover();
    }
  });

  // IME-safe keyboard shortcuts (Ctrl+Space, Tab, Enter, F12, F2, Shift+Alt+F, Escape)
  taEl?.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;

    if (uiState.acOpen && uiState.acItems.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        uiState.acIndex = (uiState.acIndex + 1) % Math.min(14, uiState.acItems.length);
        rerender();
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        const cap = Math.min(14, uiState.acItems.length);
        uiState.acIndex = (uiState.acIndex - 1 + cap) % cap;
        rerender();
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        insertCompletion(uiState.acItems[uiState.acIndex]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        uiState.acOpen = false;
        rerender();
        return;
      }
    }

    if (e.ctrlKey && e.key === ' ') {
      e.preventDefault();
      const lc = getCursorLineCol(taEl);
      uiState.cursorLine = lc.line;
      uiState.cursorCol = lc.col;
      uiState.acItems = getLuiCompletions(uiState.source, { line: lc.line, character: lc.col });
      uiState.acIndex = 0;
      uiState.acOpen = uiState.acItems.length > 0;
      rerender();
      return;
    }

    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const start = taEl.selectionStart;
      const end = taEl.selectionEnd;
      uiState.source = uiState.source.slice(0, start) + '  ' + uiState.source.slice(end);
      uiState.dirtyFromCode = true;
      rerender();
      const nextTa = host.querySelector<HTMLTextAreaElement>('[data-lui-textarea]');
      if (nextTa) {
        nextTa.focus();
        nextTa.setSelectionRange(start + 2, start + 2);
      }
      return;
    }

    if (e.key === 'F12' && !e.shiftKey) {
      e.preventDefault();
      const lc = getCursorLineCol(taEl);
      const def = getLuiDefinition(uiState.source, { line: lc.line, character: lc.col });
      if (def) {
        uiState.cursorLine = def.range.start.line;
        uiState.cursorCol = def.range.start.character;
        const linesBefore = uiState.source.split('\n').slice(0, def.range.start.line);
        const offset = linesBefore.reduce((sum, l) => sum + l.length + 1, 0) + def.range.start.character;
        rerender();
        const nextTa = host.querySelector<HTMLTextAreaElement>('[data-lui-textarea]');
        const sh = host.querySelector<HTMLElement>('.lui-code-shell');
        if (nextTa) {
          nextTa.focus();
          nextTa.setSelectionRange(offset, offset);
        }
        if (sh) sh.scrollTop = Math.max(0, def.range.start.line * 19 - 60);
        showToast(`Jumped to definition at L${def.range.start.line + 1}`);
      }
      return;
    }

    if (e.key === 'F12' && e.shiftKey) {
      e.preventDefault();
      host.querySelector<HTMLButtonElement>('[data-lui-refs]')?.click();
      return;
    }

    if (e.key === 'F2') {
      e.preventDefault();
      host.querySelector<HTMLButtonElement>('[data-lui-rename]')?.click();
      return;
    }

    if (e.shiftKey && e.altKey && (e.key === 'F' || e.key === 'f')) {
      e.preventDefault();
      host.querySelector<HTMLButtonElement>('[data-lui-format]')?.click();
    }
  });

  // Autocomplete mouse clicks
  host.querySelectorAll<HTMLButtonElement>('[data-lui-ac-pick]').forEach((b) => {
    b.addEventListener('click', () => {
      const idx = Number(b.dataset.luiAcPick);
      if (uiState.acItems[idx]) insertCompletion(uiState.acItems[idx]);
    });
  });

  // Outline & Problems jump-to-line
  host.querySelectorAll<HTMLButtonElement>('[data-lui-jump-line]').forEach((b) => {
    b.addEventListener('click', () => {
      const ln = Number(b.dataset.luiJumpLine);
      uiState.cursorLine = ln;
      uiState.cursorCol = 2;
      const hitNodeId = compiled.sourceMap.lineToNodeId.get(ln);
      if (hitNodeId) {
        state.selectedNodeIds.clear();
        state.selectedNodeIds.add(hitNodeId);
        callbacks.renderNodes();
      }
      rerender();
      const sh = host.querySelector<HTMLElement>('.lui-code-shell');
      if (sh) sh.scrollTop = Math.max(0, ln * 19 - 60);
    });
  });

  // Draggable vertical bottom drawer resizer
  const drawerResizer = host.querySelector<HTMLElement>('[data-lui-drawer-resizer]');
  if (drawerResizer) {
    drawerResizer.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      drawerResizer.classList.add('dragging');
      const startY = e.clientY;
      const startH = uiState.drawerHeight;
      const maxH = Math.max(220, Math.round(host.getBoundingClientRect().height * 0.62));
      const onMove = (me: PointerEvent) => {
        const nextH = Math.max(96, Math.min(maxH, Math.round(startH + (startY - me.clientY))));
        uiState.drawerHeight = nextH;
        host.style.setProperty('--lui-drawer-h', `${nextH}px`);
      };
      const onUp = () => {
        drawerResizer.classList.remove('dragging');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        notifyIdeStateDirty('lui_drawer_resize');
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }

  // Toolbar controls
  host.querySelector<HTMLButtonElement>('[data-lui-toggle-split]')?.addEventListener('click', () => {
    opts?.onToggleSplitMode?.();
  });
  host.querySelector<HTMLButtonElement>('[data-lui-swap-split]')?.addEventListener('click', () => {
    const stageHost = document.querySelector<HTMLElement>('.center-stage-host');
    if (stageHost) {
      stageHost.classList.toggle('is-swapped');
      requestAnimationFrame(() => callbacks.renderEdges());
      notifyIdeStateDirty('lui_swap_split');
    }
  });
  host.querySelector<HTMLButtonElement>('[data-lui-sync-from-graph]')?.addEventListener('click', () => {
    syncLuiEditorFromGraph(state, true);
    rerender();
    showToast('Synced .lui source from visual Node Graph');
  });
  host.querySelector<HTMLButtonElement>('[data-lui-format]')?.addEventListener('click', () => {
    const fmt = formatLuiSource(uiState.source);
    if (!fmt.ok) {
      uiState.drawerTab = 'problems';
      uiState.drawerOpen = true;
      rerender();
      showToast('Fix syntax errors before formatting');
      return;
    }
    uiState.source = fmt.formatted;
    pushCodeToStudioGraph(uiState.source, state, callbacks);
    rerender();
    showToast('Formatted .lui document cleanly');
  });
  host.querySelector<HTMLButtonElement>('[data-lui-rename]')?.addEventListener('click', () => {
    const prep = prepareLuiRename(uiState.source, { line: uiState.cursorLine, character: uiState.cursorCol });
    if (!prep) {
      showToast('Place cursor on a node name, @id, or wire reference to rename');
      return;
    }
    const nextName = window.prompt(`Rename symbol '${prep.placeholder}' across declarations & wires:`, prep.placeholder);
    if (!nextName || !nextName.trim() || nextName.trim() === prep.placeholder) return;
    const edits = getLuiRenameEdits(
      uiState.source,
      { line: uiState.cursorLine, character: uiState.cursorCol },
      nextName.trim()
    );
    const fileEdits = edits?.changes['file:///graph.lui'];
    if (fileEdits && fileEdits.length > 0) {
      uiState.source = applyLspEditsToText(uiState.source, fileEdits);
      uiState.dirtyFromCode = true;
      pushCodeToStudioGraph(uiState.source, state, callbacks);
      rerender();
      showToast(`Renamed '${prep.placeholder}' → '${nextName.trim()}' (${fileEdits.length} edits)`);
    }
  });
  host.querySelector<HTMLButtonElement>('[data-lui-refactor]')?.addEventListener('click', () => {
    const hitNodeId = compiled.sourceMap.lineToNodeId.get(uiState.cursorLine);
    openAstRefactoringModal({
      domain: 'lui',
      targetNodeIds: hitNodeId ? [hitNodeId] : undefined
    });
  });
  host.querySelector<HTMLButtonElement>('[data-lui-refs]')?.addEventListener('click', () => {
    const refs = getLuiReferences(uiState.source, { line: uiState.cursorLine, character: uiState.cursorCol });
    if (refs.length === 0) {
      showToast('Place cursor on a node name, @id, or wire reference to find references');
      return;
    }
    const lineNums = refs.map((r) => `L${r.range.start.line + 1}`).join(', ');
    showToast(`Found ${refs.length} reference(s): ${lineNums}`);
  });
  host.querySelector<HTMLButtonElement>('[data-lui-inlay]')?.addEventListener('click', () => {
    uiState.showInlayHints = !hintsVisible;
    notifyIdeStateDirty('lui_inlay');
    rerender();
  });
  host.querySelector<HTMLButtonElement>('[data-lui-outline]')?.addEventListener('click', () => {
    uiState.showOutline = !outlineVisible;
    notifyIdeStateDirty('lui_outline');
    rerender();
  });
  host.querySelector<HTMLButtonElement>('[data-lui-outline-close]')?.addEventListener('click', () => {
    uiState.showOutline = false;
    notifyIdeStateDirty('lui_outline');
    rerender();
  });
  host.querySelector<HTMLButtonElement>('[data-lui-wrap]')?.addEventListener('click', () => {
    uiState.wordWrap = !uiState.wordWrap;
    notifyIdeStateDirty('lui_wrap');
    rerender();
  });
  host.querySelector<HTMLElement>('[data-lui-open-problems]')?.addEventListener('click', () => {
    const wasOpen = uiState.drawerOpen && uiState.drawerTab === 'problems';
    uiState.drawerTab = 'problems';
    uiState.drawerOpen = !wasOpen;
    notifyIdeStateDirty('lui_drawer');
    rerender();
  });
  host.querySelector<HTMLElement>('[data-lui-open-proofs]')?.addEventListener('click', () => {
    uiState.drawerTab = 'proof';
    uiState.drawerOpen = true;
    notifyIdeStateDirty('lui_drawer');
    rerender();
  });
  host.querySelector<HTMLButtonElement>('[data-lui-drawer-toggle]')?.addEventListener('click', () => {
    uiState.drawerOpen = !uiState.drawerOpen;
    notifyIdeStateDirty('lui_drawer');
    rerender();
  });
  host.querySelectorAll<HTMLButtonElement>('[data-lui-dtab]').forEach((b) => {
    b.addEventListener('click', () => {
      const targetTab = b.dataset.luiDtab as LuiEditorUiState['drawerTab'];
      if (uiState.drawerOpen && uiState.drawerTab === targetTab) {
        uiState.drawerOpen = false;
      } else {
        uiState.drawerTab = targetTab;
        uiState.drawerOpen = true;
      }
      notifyIdeStateDirty('lui_drawer');
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-lui-qf]').forEach((b) => {
    b.addEventListener('click', () => {
      const idx = Number(b.dataset.luiQf);
      const qf = codeActions.filter((a) => a.kind === 'quickfix')[idx];
      const edits = qf?.edit?.changes['file:///graph.lui'];
      if (edits) {
        uiState.source = applyLspEditsToText(uiState.source, edits);
        uiState.dirtyFromCode = true;
        pushCodeToStudioGraph(uiState.source, state, callbacks);
        rerender();
        showToast(`Applied ${qf.title}`);
      }
    });
  });
  host.querySelector<HTMLButtonElement>('[data-lui-prove-all]')?.addEventListener('click', async () => {
    uiState.leanVerdict = { status: 'running', message: '⟳ Proving…' };
    uiState.drawerTab = 'proof';
    uiState.drawerOpen = true;
    rerender();
    try {
      const r1 = await verifyWithLeanKernel({
        backend: state.leanProof.backend,
        lakeCode: full.compilerProof.leanCode,
        standaloneCode: full.compilerProof.leanCode
      });
      const specCode = generateLeanSpec(compiled.graph);
      const r2 = await verifyWithLeanKernel({
        backend: state.leanProof.backend,
        lakeCode: specCode,
        standaloneCode: full.graphIr.leanCode
      });
      uiState.leanVerdict =
        r1.ok && r2.ok
          ? { status: 'proved', message: `✓ QED (${r1.durationMs + r2.durationMs}ms)` }
          : { status: 'failed', message: `✗ ${r1.errorMessage || r2.errorMessage || 'Kernel rejected'}` };
    } catch (err) {
      uiState.leanVerdict = { status: 'failed', message: `✗ ${err instanceof Error ? err.message : String(err)}` };
    }
    rerender();
  });
  host.querySelector<HTMLButtonElement>('[data-lui-dl-lui]')?.addEventListener('click', () => {
    const fname = `${compiled.graph.title || 'graph'}.lui`;
    downloadFile(fname, uiState.source, 'text/plain');
    showToast(`Downloaded ${fname}`);
  });
  host.querySelector<HTMLButtonElement>('[data-lui-dl-proof]')?.addEventListener('click', () => {
    const fname = `${full.compilerProof.moduleName}_lui_compiler_proof.lean`;
    downloadFile(fname, full.compilerProof.leanCode, 'text/plain');
    showToast(`Downloaded ${fname}`);
  });
  host.querySelector<HTMLButtonElement>('[data-lui-dl-llvm]')?.addEventListener('click', () => {
    const ir = defaultCodegenRegistry.generateSingle('llvm_ir', compiled.graph, {
      proofCarryingProfile: 'proof_carrying_assume'
    });
    const fname = `${compiled.graph.title || 'graph'}.ll`;
    downloadFile(fname, ir, 'text/plain');
    showToast(`Downloaded Proof-Carrying LLVM IR: ${fname}`);
  });
}
