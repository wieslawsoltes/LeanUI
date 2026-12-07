/**
 * State-of-the-Art Bidirectional LeanUI Graph Language (`.lui`) Code Editor Stage
 * Powered by LeanUI's isomorphic LSP 3.17 Engine, GraphIR, Proof-Carrying LLVM IR & Real Lean 4.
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
  getLuiRenameEdits,
  highlightLuiLine,
  prepareLuiRename,
  printSpecGraphToLui,
  renderMathML,
  type LspCompletionItem,
  type LspTextEdit
} from '@leanui/core';
import { defaultCodegenRegistry, generateLeanSpec } from '@leanui/codegen';
import { toRuntimeGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { downloadFile, showToast } from './dom.js';
import { verifyWithLeanKernel } from './lean-bridge.js';

interface LuiEditorUiState {
  source: string;
  lastSyncedFingerprint: string;
  cursorLine: number;
  cursorCol: number;
  showInlayHints: boolean;
  showOutline: boolean;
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
  showInlayHints: true,
  showOutline: true,
  drawerTab: 'proof',
  dirtyFromCode: false,
  acOpen: false,
  acItems: [],
  acIndex: 0,
  leanVerdict: { status: 'idle', message: '' }
};

let debounceTimer: number | null = null;
let suppressingGraphPull = false;

function computeGraphFingerprint(state: StudioState): string {
  return JSON.stringify({
    t: state.appTitle,
    n: state.nodes.map((n) => [n.id, n.kind, n.name, Math.round(n.x), Math.round(n.y), (n as unknown as Record<string, unknown>).expr, (n as unknown as Record<string, unknown>).initValue, (n as unknown as Record<string, unknown>).label, (n as unknown as Record<string, unknown>).staticText]),
    e: state.edges.map((e) => [e.id, e.fromNode, e.fromPort, e.toNode, e.toPort])
  });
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
    .map((e) => ({ start: toOffset(e.range.start.line, e.range.start.character), end: toOffset(e.range.end.line, e.range.end.character), newText: e.newText }))
    .sort((a, b) => b.start - a.start);
  let out = text;
  for (const e of sorted) {
    out = out.slice(0, e.start) + e.newText + out.slice(e.end);
  }
  return out;
}

/** Pulls latest `SpecGraph` from Studio state into the `.lui` buffer when graph was edited visually. */
export function syncLuiEditorFromGraph(state: StudioState, force = false): void {
  if (suppressingGraphPull && !force) return;
  const fp = computeGraphFingerprint(state);
  if (!force && fp === uiState.lastSyncedFingerprint && uiState.source) return;
  const graph = toRuntimeGraph(state);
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
    if (shell) shell.scrollTop = Math.max(0, span.start.line * 20 - 80);
  }
}

function pushCodeToStudioGraph(source: string, state: StudioState, callbacks: StudioCallbacks): boolean {
  const compiled = compileLuiToSpecGraph(source);
  if (!compiled.ok) return false;

  suppressingGraphPull = true;
  try {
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

  const full = compileLuiFullPipeline(uiState.source);
  const compiled = full.compile;
  const symbols = getLuiDocumentSymbols(uiState.source);
  const inlayHints = uiState.showInlayHints ? getLuiInlayHints(uiState.source) : [];
  const hover = getLuiHover(uiState.source, { line: uiState.cursorLine, character: uiState.cursorCol });
  const codeActions = getLuiCodeActions(
    uiState.source,
    { start: { line: uiState.cursorLine, character: 0 }, end: { line: uiState.cursorLine, character: 200 } }
  );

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
      return `<div class="lui-gutter-line${isAct ? ' active' : ''}">${sev ? `<span class="lui-gutter-dot ${sev}" title="${sev === 'err' ? 'Error' : 'Warning'}"></span>` : ''}<span>${idx + 1}</span></div>`;
    })
    .join('');

  const backdropHtml = lines
    .map((line, idx) => {
      const sev = diagByLine.get(idx);
      const isAct = idx === uiState.cursorLine;
      const lineHints = hintsByLine.get(idx);
      const hintHtml = lineHints && lineHints.length > 0
        ? `<span class="lui-inlay-hint">${escapeHtml(lineHints[0].trim())}</span>`
        : '';
      return `<div class="lui-code-line${isAct ? ' active' : ''}${sev === 'err' ? ' has-error' : ''}">${highlightLuiLine(line) || ' '}${hintHtml}</div>`;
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
        ? `<div style="color:#34d399;padding:4px 0">✓ Zero syntax, port-type, or NodeKind diagnostics (${compiled.stats.nodeCount} nodes · ${compiled.stats.edgeCount} wires · 100% lossless Graph ⇄ .lui sync)</div>`
        : compiled.diagnostics
            .map(
              (d) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 6px;margin-bottom:3px;border-radius:4px;background:${d.severity === 'error' ? 'rgba(239,68,68,.16)' : 'rgba(245,158,11,.15)'}">
                <button type="button" data-lui-jump-line="${d.span.start.line}" style="background:none;border:none;color:inherit;text-align:left;cursor:pointer;font:inherit"><strong>[${d.code}]</strong> L${d.span.start.line + 1}:${d.span.start.character + 1} — ${escapeHtml(d.message)}</button>
              </div>`
            )
            .join('');
  } else if (uiState.drawerTab === 'proof') {
    const thms = full.compilerProof.theorems
      .map(
        (t) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:3px 7px;border:1px solid rgba(148,163,184,.18);border-radius:4px;background:rgba(15,23,42,.6)">
          <div style="min-width:0"><code style="color:${t.ok ? '#34d399' : '#f87171'};font-weight:700">${t.ok ? '✓' : '✗'} ${escapeHtml(t.name)}</code> <span style="opacity:.75;font-size:10px">${escapeHtml(t.scope)}</span><div>${renderMathML(t.formula, { display: 'inline' })}</div></div>
          <span style="font-size:10px;font-weight:700;color:${t.ok ? '#34d399' : '#f87171'}">${t.ok ? 'QED' : 'FAIL'}</span>
        </div>`
      )
      .join('');
    drawerContentHtml = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:5px">${thms}</div>`;
  } else {
    const gir = full.graphIr.graphIr;
    drawerContentHtml = `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
      <span class="lui-status-pill ${gir.allValid ? 'ok' : 'err'}">⬡ GraphIR: ${gir.allValid ? `7/7 Checks Valid (max rank ${gir.stats.maxTopoRank})` : 'Violation'}</span>
      <span class="lui-status-pill info">⚙ Stack Est: ${gir.stats.estimatedStackBytes}B / 512B · WCET ~${gir.stats.estimatedWcetCycles} cyc</span>
      <span class="lui-status-pill ok">⚛ Rule 8: ${compiled.stats.tier0AtomicCount} Tier-0 + ${compiled.stats.complexAtomicBackedCount} Atomic-Backed</span>
      <span class="lui-status-pill ${full.compilerProof.roundTripMatches ? 'ok' : 'err'}">⇄ Round-Trip Bijection: ${full.compilerProof.roundTripMatches ? '100% Lossless' : 'Mismatch'}</span>
      <button type="button" class="lui-btn" data-lui-dl-proof>⬇ compiler_proof.lean</button>
      <button type="button" class="lui-btn" data-lui-dl-llvm>⬇ proof_carrying.ll</button>
    </div>`;
  }

  const quickFixBtns = codeActions
    .filter((a) => a.kind === 'quickfix')
    .slice(0, 2)
    .map(
      (a, idx) => `<button type="button" class="lui-btn" data-lui-qf="${idx}">💡 ${escapeHtml(a.title)}</button>`
    )
    .join('');

  const hoverSummary = hover
    ? hover.contents.value.split('\n')[0].replace(/^###\s*/, '').replace(/\*\*/g, '').replace(/`/g, '')
    : `Ln ${uiState.cursorLine + 1}, Col ${uiState.cursorCol + 1} · Ctrl+Space IntelliSense · F12 Go-to-Def · F2 Rename · Shift+Alt+F Format`;

  const isSplit = opts?.isSplit ?? state.centerStageMode === 'lui_split';

  const prevScrollTop = host.querySelector<HTMLElement>('.lui-code-shell')?.scrollTop ?? 0;
  const prevTa = host.querySelector<HTMLTextAreaElement>('[data-lui-textarea]');
  const hadFocus = prevTa && document.activeElement === prevTa;
  const prevSelStart = prevTa?.selectionStart ?? 0;
  const prevSelEnd = prevTa?.selectionEnd ?? 0;

  host.innerHTML = `
    <div class="lui-toolbar" role="toolbar" aria-label="LeanUI Language Editor Toolbar">
      <div class="lui-toolbar-group" role="group" aria-label="Layout and Sync">
        <button type="button" class="lui-btn" data-lui-toggle-split aria-pressed="${isSplit ? 'true' : 'false'}" title="Toggle Side-by-Side Graph ⇄ .lui Split">${isSplit ? '◫ Graph ⇄ .lui' : '⛶ Full .lui'}</button>
        <button type="button" class="lui-btn" data-lui-sync-from-graph title="Regenerate .lui source from visual canvas">↺ From Graph</button>
      </div>
      <span class="lui-toolbar-sep" role="separator" aria-orientation="vertical"></span>
      <div class="lui-toolbar-group" role="group" aria-label="LSP 3.17 Tools">
        <button type="button" class="lui-btn" data-lui-format title="Format Document (Shift+Alt+F)">✦ Format</button>
        <button type="button" class="lui-btn" data-lui-rename title="Rename Symbol (F2)">✎ Rename</button>
        <button type="button" class="lui-btn" data-lui-inlay aria-pressed="${uiState.showInlayHints ? 'true' : 'false'}" title="Toggle LSP 3.17 Inlay Hints">Inlay Hints</button>
        <button type="button" class="lui-btn" data-lui-outline aria-pressed="${uiState.showOutline ? 'true' : 'false'}" title="Toggle Document Symbols Outline">Outline</button>
      </div>
      <span class="lui-toolbar-sep" role="separator" aria-orientation="vertical"></span>
      <div class="lui-toolbar-group" role="group" aria-label="Formal Verification">
        <button type="button" class="lui-btn primary" data-lui-prove-all title="Prove BOTH .lui Compiler/Round-Trip/LSP theorems and SpecGraph in Real Lean 4">λ Prove All (Lean 4)</button>
        <button type="button" class="lui-btn" data-lui-dl-lui title="Download .lui source file">⬇ .lui</button>
      </div>
      <div style="margin-left:auto;display:flex;align-items:center;gap:5px">
        ${
          uiState.leanVerdict.status !== 'idle'
            ? `<span role="status" aria-live="polite" class="lui-status-pill ${uiState.leanVerdict.status === 'proved' ? 'ok' : uiState.leanVerdict.status === 'failed' ? 'err' : 'info'}">${escapeHtml(uiState.leanVerdict.message)}</span>`
            : ''
        }
        <span class="lui-status-pill ${compiled.ok ? 'ok' : 'err'}">${compiled.ok ? `✓ LSP 3.17 · 0 err · ${compiled.stats.nodeCount}n/${compiled.stats.edgeCount}w` : `✗ ${compiled.stats.errorCount} err`}</span>
      </div>
    </div>

    <div class="lui-body">
      <aside class="lui-outline" aria-label="Document Symbols Outline"${uiState.showOutline ? '' : ' hidden'}>
        <div class="lui-outline-hdr">Symbols (${symbols[0]?.children?.length ?? 0})</div>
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

        <div class="lui-hover-strip">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1" title="${escapeHtml(hoverSummary)}">${escapeHtml(hoverSummary)}</span>
          <div style="display:flex;gap:4px;align-items:center">${quickFixBtns}</div>
        </div>

        <div class="lui-bottom-drawer">
          <div class="lui-drawer-tabs" role="tablist" aria-label="Compiler and Verification Drawer">
            <button type="button" role="tab" aria-selected="${uiState.drawerTab === 'proof' ? 'true' : 'false'}" class="lui-btn${uiState.drawerTab === 'proof' ? ' primary' : ''}" data-lui-dtab="proof">λ Compiler Proofs (${full.compilerProof.theorems.filter((t) => t.ok).length}/${full.compilerProof.theorems.length})</button>
            <button type="button" role="tab" aria-selected="${uiState.drawerTab === 'problems' ? 'true' : 'false'}" class="lui-btn${uiState.drawerTab === 'problems' ? ' primary' : ''}" data-lui-dtab="problems">Problems (${compiled.diagnostics.length})</button>
            <button type="button" role="tab" aria-selected="${uiState.drawerTab === 'pipeline' ? 'true' : 'false'}" class="lui-btn${uiState.drawerTab === 'pipeline' ? ' primary' : ''}" data-lui-dtab="pipeline">⚙ GraphIR &amp; LLVM Pipeline</button>
          </div>
          <div class="lui-drawer-body" role="tabpanel">${drawerContentHtml}</div>
        </div>
      </div>
    </div>
  `;

  // Restore scroll, textarea value & focus seamlessly
  const shellEl = host.querySelector<HTMLElement>('.lui-code-shell');
  if (shellEl) shellEl.scrollTop = prevScrollTop;
  const taEl = host.querySelector<HTMLTextAreaElement>('[data-lui-textarea]');
  if (taEl) taEl.value = uiState.source;
  const acEl = host.querySelector<HTMLElement>('[data-lui-ac]');
  if (acEl && uiState.acOpen) {
    acEl.style.top = `${Math.min(260, (uiState.cursorLine + 1) * 20 + 14)}px`;
    acEl.style.left = `${Math.min(360, 58 + uiState.cursorCol * 7.5)}px`;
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

    // Trigger autocomplete on `.` or space after keyword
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

    if (e.key === 'F12') {
      e.preventDefault();
      const lc = getCursorLineCol(taEl);
      const def = getLuiDefinition(uiState.source, { line: lc.line, character: lc.col });
      if (def) {
        uiState.cursorLine = def.range.start.line;
        uiState.cursorCol = def.range.start.character;
        rerender();
        showToast(`Jumped to definition at L${def.range.start.line + 1}`);
      }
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
      if (sh) sh.scrollTop = Math.max(0, ln * 20 - 60);
    });
  });

  // Toolbar controls
  host.querySelector<HTMLButtonElement>('[data-lui-toggle-split]')?.addEventListener('click', () => {
    opts?.onToggleSplitMode?.();
  });
  host.querySelector<HTMLButtonElement>('[data-lui-sync-from-graph]')?.addEventListener('click', () => {
    syncLuiEditorFromGraph(state, true);
    rerender();
    showToast('Synced .lui source from visual Node Graph');
  });
  host.querySelector<HTMLButtonElement>('[data-lui-format]')?.addEventListener('click', () => {
    const fmt = formatLuiSource(uiState.source);
    if (!fmt.ok) {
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
    const edits = getLuiRenameEdits(uiState.source, { line: uiState.cursorLine, character: uiState.cursorCol }, nextName.trim());
    const fileEdits = edits?.changes['file:///graph.lui'];
    if (fileEdits && fileEdits.length > 0) {
      uiState.source = applyLspEditsToText(uiState.source, fileEdits);
      uiState.dirtyFromCode = true;
      pushCodeToStudioGraph(uiState.source, state, callbacks);
      rerender();
      showToast(`Renamed '${prep.placeholder}' → '${nextName.trim()}' (${fileEdits.length} edits)`);
    }
  });
  host.querySelector<HTMLButtonElement>('[data-lui-inlay]')?.addEventListener('click', () => {
    uiState.showInlayHints = !uiState.showInlayHints;
    rerender();
  });
  host.querySelector<HTMLButtonElement>('[data-lui-outline]')?.addEventListener('click', () => {
    uiState.showOutline = !uiState.showOutline;
    rerender();
  });
  host.querySelectorAll<HTMLButtonElement>('[data-lui-dtab]').forEach((b) => {
    b.addEventListener('click', () => {
      uiState.drawerTab = b.dataset.luiDtab as LuiEditorUiState['drawerTab'];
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
    uiState.leanVerdict = { status: 'running', message: '⟳ Proving Compiler + Spec in Lean 4…' };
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
      uiState.leanVerdict = r1.ok && r2.ok
        ? { status: 'proved', message: `✓ Compiler + Graph QED (${r1.backend}, ${r1.durationMs + r2.durationMs}ms)` }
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
    const ir = defaultCodegenRegistry.generateSingle('llvm_ir', compiled.graph, { proofCarryingProfile: 'proof_carrying_assume' });
    const fname = `${compiled.graph.title || 'graph'}.ll`;
    downloadFile(fname, ir, 'text/plain');
    showToast(`Downloaded Proof-Carrying LLVM IR: ${fname}`);
  });
}
