import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs,
  highlightCSharpLine,
  highlightHtmlLine,
  highlightLeanLine,
  highlightRustLine,
  highlightTsxLine,
  highlightXamlLine
} from '@leanui/codegen';
import {
  computeLineDiff,
  computeWorkingTreeStatus,
  escapeHtml,
  formatUnifiedPatch,
  sanitizeIdent,
  type LineDiffResult,
  type SpecGraph
} from '@leanui/core';
import {
  getActiveContextResourceBundle,
  getPrimarySelectedNodeId,
  toRuntimeGraph,
  toSpecGraph,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { getRequiredEl, showToast } from './dom.js';
import { renderIcon } from './icons.js';
import { buildSourceMapIndex, type CodeTarget } from './source-map.js';

const OUTPUT_IDS: Record<CodeTarget, string> = {
  lean: 'leanCodeOutput',
  html: 'htmlCodeOutput',
  tsx: 'tsxCodeOutput',
  uno: 'unoCodeOutput',
  ferro: 'ferroCodeOutput'
};

const PANEL_IDS: Record<CodeTarget, string> = {
  lean: 'panel-lean',
  html: 'panel-html',
  tsx: 'panel-tsx',
  uno: 'panel-uno',
  ferro: 'panel-ferro'
};

const FILE_NAME_IDS: Record<CodeTarget, string> = {
  lean: 'leanFileName',
  html: 'htmlFileName',
  tsx: 'tsxFileName',
  uno: 'unoFileName',
  ferro: 'ferroFileName'
};

interface CodeBaselineCacheEntry {
  key: string;
  code: string;
}

const baselineCodeCache = new Map<CodeTarget, CodeBaselineCacheEntry>();
const hunkCursorByTarget = new Map<CodeTarget, number>();

function highlightLineForMode(line: string, mode: CodeTarget, state: StudioState): string {
  const isUnoXaml = mode === 'uno' && state.unoMode === 'mvvm_xaml' && state.unoMvvmArtifact === 'xaml';
  const isFerroXaml = mode === 'ferro' && state.ferroSyntax === 'mvvm_xaml' && state.ferroMvvmArtifact === 'xaml';
  if (mode === 'lean') return highlightLeanLine(line);
  if (mode === 'html') return highlightHtmlLine(line);
  if (isUnoXaml || isFerroXaml) return highlightXamlLine(line);
  if (mode === 'uno') return highlightCSharpLine(line);
  if (mode === 'ferro') return highlightRustLine(line);
  return highlightTsxLine(line);
}

function generateTargetArtifact(graph: SpecGraph, mode: CodeTarget, state: StudioState): string {
  const contextResourceBundle = getActiveContextResourceBundle(state);
  switch (mode) {
    case 'lean':
      return generateLeanSpec(graph, { importLeanUI: true, contextResourceBundle });
    case 'html':
      return generateStandaloneHtml(graph);
    case 'tsx':
      return generateReactTsx(graph);
    case 'uno':
      return generateUnoReactorCs(graph, {
        mode: state.unoMode,
        artifact: state.unoMvvmArtifact
      });
    case 'ferro':
      return generateFerroUIRs(graph, {
        syntax: state.ferroSyntax,
        artifact: state.ferroMvvmArtifact
      });
  }
}

interface ActiveCodeBaseline {
  label: string;
  cacheKeyPrefix: string;
  baseGraph: SpecGraph | null;
  targetOverrideGraph: SpecGraph | null;
  proposalId: string | null;
}

function resolveCodeBaseline(state: StudioState): ActiveCodeBaseline {
  const proposal = state.agentActiveProposalId
    ? state.agentChangeSets.find((c) => c.id === state.agentActiveProposalId && (c.status === 'pending' || c.status === 'partial'))
    : null;
  if (proposal) {
    return {
      label: `Agent Proposal: ${proposal.title}`,
      cacheKeyPrefix: `prop:${proposal.id}`,
      baseGraph: proposal.baseGraph,
      targetOverrideGraph: proposal.proposedGraph,
      proposalId: proposal.id
    };
  }
  const working = toSpecGraph(state);
  const st = computeWorkingTreeStatus(state.vcs, working);
  const head = st.headCommit;
  return {
    label: head ? `${st.branch}@${head.shortId} → Working` : `${st.branch} → Working`,
    cacheKeyPrefix: `head:${head?.id || 'empty'}:${state.unoMode}:${state.unoMvvmArtifact}:${state.ferroSyntax}:${state.ferroMvvmArtifact}`,
    baseGraph: head?.snapshot ?? null,
    targetOverrideGraph: null,
    proposalId: null
  };
}

function getBaselineCodeForTarget(
  mode: CodeTarget,
  baseline: ActiveCodeBaseline,
  state: StudioState
): string | null {
  if (!baseline.baseGraph) return null;
  const key = `${baseline.cacheKeyPrefix}:${mode}`;
  const cached = baselineCodeCache.get(mode);
  if (cached && cached.key === key) return cached.code;
  const code = generateTargetArtifact(baseline.baseGraph, mode, state);
  baselineCodeCache.set(mode, { key, code });
  return code;
}

function computeGutterLineMarkers(diff: LineDiffResult): {
  added: Set<number>;
  modified: Set<number>;
  deletedBefore: Set<number>;
} {
  const added = new Set<number>();
  const modified = new Set<number>();
  const deletedBefore = new Set<number>();
  for (const h of diff.hunks) {
    let i = 0;
    while (i < h.rows.length) {
      const r = h.rows[i];
      if (r.kind === 'del') {
        let delCount = 0;
        while (i < h.rows.length && h.rows[i].kind === 'del') {
          delCount++;
          i++;
        }
        let addCount = 0;
        while (i < h.rows.length && h.rows[i].kind === 'add') {
          const nl = h.rows[i].newLine;
          if (nl !== null) {
            if (addCount < delCount) modified.add(nl);
            else added.add(nl);
          }
          addCount++;
          i++;
        }
        if (addCount === 0) {
          const nextCtx = h.rows[i]?.newLine ?? h.newStart;
          if (nextCtx) deletedBefore.add(nextCtx);
        }
      } else if (r.kind === 'add') {
        if (r.newLine !== null) added.add(r.newLine);
        i++;
      } else {
        i++;
      }
    }
  }
  return { added, modified, deletedBefore };
}

function renderNormalCodeLines(
  containerEl: HTMLElement,
  code: string,
  mode: CodeTarget,
  state: StudioState,
  diff: LineDiffResult | null
): void {
  const lines = code.split('\n');
  const lineMap = state.debug.sourceMap?.lineToNode[mode];
  const selectedId = getPrimarySelectedNodeId(state);
  const activeHl = state.debug.highlightedCode;
  const markers = state.codeDiffGutterEnabled && diff?.hasChanges ? computeGutterLineMarkers(diff) : null;

  const html = lines
    .map((line, i) => {
      const ln = i + 1;
      const binding = lineMap?.get(ln);
      const highlighted = highlightLineForMode(line, mode, state);
      const isJumpTarget = activeHl && activeHl.target === mode && activeHl.line === ln;
      const isLinked = Boolean(binding && selectedId && binding.nodeId === selectedId);
      const hasBp = Boolean(binding && state.debug.breakpoints.has(binding.nodeId));
      const isAdded = Boolean(markers?.added.has(ln));
      const isModified = Boolean(markers?.modified.has(ln));
      const hasDelBefore = Boolean(markers?.deletedBefore.has(ln));
      const cls = [
        'code-line',
        binding ? 'code-line-mappable' : '',
        isLinked ? 'code-line-linked' : '',
        isJumpTarget ? 'code-line-active' : '',
        hasBp ? 'code-line-bp' : '',
        isAdded ? 'code-line-gutter-add' : '',
        isModified ? 'code-line-gutter-mod' : '',
        hasDelBefore ? 'code-line-gutter-del' : ''
      ]
        .filter(Boolean)
        .join(' ');
      const dataAttrs = binding
        ? ` data-code-line="${ln}" data-code-node="${escapeHtml(binding.nodeId)}"`
        : ` data-code-line="${ln}"`;
      const bpAttr = binding
        ? ` title="${hasBp ? 'Remove breakpoint' : 'Toggle breakpoint'} on ${escapeHtml(binding.symbol)} (line ${ln})"`
        : '';
      const nodeHint = binding
        ? `<button type="button" class="code-line-jump" data-jump-node="${escapeHtml(binding.nodeId)}" title="Navigate to node '${escapeHtml(binding.symbol)}' on Canvas &amp; Preview">◈ ${escapeHtml(binding.symbol)}</button>`
        : '';
      return `<div class="${cls}"${dataAttrs}><span class="line-num${hasBp ? ' has-bp' : ''}"${bpAttr}>${ln}</span><span class="line-code">${highlighted || ' '}</span>${nodeHint}</div>`;
    })
    .join('');

  containerEl.classList.remove('is-code-diff-inline', 'is-code-diff-split');
  containerEl.innerHTML = html;
}

function renderInlineDiffLines(
  containerEl: HTMLElement,
  diff: LineDiffResult,
  mode: CodeTarget,
  state: StudioState,
  fileName: string
): void {
  const lineMap = state.debug.sourceMap?.lineToNode[mode];
  const selectedId = getPrimarySelectedNodeId(state);

  if (!diff.hasChanges) {
    containerEl.classList.add('is-code-diff-inline');
    containerEl.classList.remove('is-code-diff-split');
    containerEl.innerHTML = `<div class="code-diff-clean">${renderIcon('checkCircle', { size: 14 })} <span><code>${escapeHtml(fileName)}</code> matches baseline (0 line changes).</span></div>`;
    return;
  }

  const parts: string[] = [];
  diff.hunks.forEach((h, hIdx) => {
    parts.push(
      `<div class="code-diff-hunk-hdr" data-diff-hunk-idx="${hIdx}">@@ -${h.oldStart},${h.oldCount} +${h.newStart},${h.newCount} @@</div>`
    );
    for (const r of h.rows) {
      const highlighted = highlightLineForMode(r.text, mode, state);
      const binding = r.newLine !== null ? lineMap?.get(r.newLine) : undefined;
      const isLinked = Boolean(binding && selectedId && binding.nodeId === selectedId);
      const sig = r.kind === 'add' ? '+' : r.kind === 'del' ? '−' : ' ';
      const dataAttrs = [
        r.newLine !== null ? `data-code-line="${r.newLine}"` : '',
        binding ? `data-code-node="${escapeHtml(binding.nodeId)}"` : ''
      ]
        .filter(Boolean)
        .join(' ');
      const nodeHint = binding
        ? `<button type="button" class="code-line-jump" data-jump-node="${escapeHtml(binding.nodeId)}" title="Navigate to '${escapeHtml(binding.symbol)}'">◈ ${escapeHtml(binding.symbol)}</button>`
        : '';
      parts.push(
        `<div class="code-line code-diff-row diff-${r.kind}${isLinked ? ' code-line-linked' : ''}" ${dataAttrs}>` +
          `<span class="diff-ln old">${r.oldLine ?? ''}</span>` +
          `<span class="diff-ln new">${r.newLine ?? ''}</span>` +
          `<span class="diff-sig">${sig}</span>` +
          `<span class="line-code">${highlighted || ' '}</span>` +
          `${nodeHint}</div>`
      );
    }
  });

  containerEl.classList.add('is-code-diff-inline');
  containerEl.classList.remove('is-code-diff-split');
  containerEl.innerHTML = parts.join('');
}

function renderSplitDiffLines(
  containerEl: HTMLElement,
  diff: LineDiffResult,
  mode: CodeTarget,
  state: StudioState,
  fileName: string
): void {
  if (!diff.hasChanges) {
    containerEl.classList.remove('is-code-diff-inline');
    containerEl.classList.add('is-code-diff-split');
    containerEl.innerHTML = `<div class="code-diff-clean">${renderIcon('checkCircle', { size: 14 })} <span><code>${escapeHtml(fileName)}</code> matches baseline (0 line changes).</span></div>`;
    return;
  }

  const parts: string[] = [];
  diff.hunks.forEach((h, hIdx) => {
    parts.push(
      `<div class="code-diff-hunk-hdr" data-diff-hunk-idx="${hIdx}">@@ -${h.oldStart},${h.oldCount} +${h.newStart},${h.newCount} @@</div>`
    );
    // Pair contiguous del + add blocks side-by-side cleanly!
    let i = 0;
    while (i < h.rows.length) {
      const r = h.rows[i];
      if (r.kind === 'context') {
        const hl = highlightLineForMode(r.text, mode, state);
        parts.push(
          `<div class="code-split-row">` +
            `<div class="code-split-cell diff-context"><span class="diff-ln">${r.oldLine ?? ''}</span><span class="line-code">${hl || ' '}</span></div>` +
            `<div class="code-split-cell diff-context"><span class="diff-ln">${r.newLine ?? ''}</span><span class="line-code">${hl || ' '}</span></div>` +
            `</div>`
        );
        i++;
      } else {
        const dels: typeof h.rows = [];
        const adds: typeof h.rows = [];
        while (i < h.rows.length && h.rows[i].kind === 'del') dels.push(h.rows[i++]);
        while (i < h.rows.length && h.rows[i].kind === 'add') adds.push(h.rows[i++]);
        const pairs = Math.max(dels.length, adds.length);
        for (let k = 0; k < pairs; k++) {
          const d = dels[k];
          const a = adds[k];
          const leftHtml = d
            ? `<div class="code-split-cell diff-del"><span class="diff-ln">${d.oldLine ?? ''}</span><span class="diff-sig">−</span><span class="line-code">${highlightLineForMode(d.text, mode, state) || ' '}</span></div>`
            : `<div class="code-split-cell diff-empty"><span class="diff-ln"></span><span class="line-code"> </span></div>`;
          const rightHtml = a
            ? `<div class="code-split-cell diff-add"><span class="diff-ln">${a.newLine ?? ''}</span><span class="diff-sig">+</span><span class="line-code">${highlightLineForMode(a.text, mode, state) || ' '}</span></div>`
            : `<div class="code-split-cell diff-empty"><span class="diff-ln"></span><span class="line-code"> </span></div>`;
          parts.push(`<div class="code-split-row">${leftHtml}${rightHtml}</div>`);
        }
      }
    }
  });

  containerEl.classList.remove('is-code-diff-inline');
  containerEl.classList.add('is-code-diff-split');
  containerEl.innerHTML = parts.join('');
}

function syncCodePanelDiffChrome(
  mode: CodeTarget,
  fileName: string,
  baseCode: string | null,
  currentCode: string,
  diff: LineDiffResult | null,
  baseline: ActiveCodeBaseline,
  state: StudioState,
  callbacks?: StudioCallbacks
): void {
  const panel = document.getElementById(PANEL_IDS[mode]);
  if (!panel) return;
  const toolbar = panel.querySelector<HTMLElement>('.code-toolbar');
  if (!toolbar) return;

  // 1. Inject/update compact Diff toggle button + live +A -D badge in toolbar
  let ctrl = toolbar.querySelector<HTMLElement>('.code-diff-ctrl');
  if (!ctrl) {
    ctrl = document.createElement('span');
    ctrl.className = 'code-diff-ctrl';
    const copyWrap = toolbar.querySelector('.copy-wrap');
    if (copyWrap) toolbar.insertBefore(ctrl, copyWrap);
    else toolbar.appendChild(ctrl);
  }

  const hasChanges = Boolean(diff?.hasChanges);
  const diffActive = state.codeDiffMode !== 'off';
  const statHtml = hasChanges
    ? `<span class="code-diff-stat" title="${diff!.addedCount} added, ${diff!.removedCount} removed lines vs ${escapeHtml(baseline.label)}"><span class="add">+${diff!.addedCount}</span><span class="del">−${diff!.removedCount}</span></span>`
    : '';
  ctrl.innerHTML = `
    ${statHtml}
    <button type="button" class="btn btn-sm code-diff-toggle-btn${diffActive ? ' btn-primary' : ''}${hasChanges && !diffActive ? ' has-changes' : ''}" data-code-diff-toggle="${mode}" title="${diffActive ? 'Hide Inline Code Diff' : 'Toggle Live Code Diff vs HEAD / Proposal'}">
      ${renderIcon('gitCompare', { size: 11 })} Diff
    </button>
  `;

  ctrl.querySelector<HTMLButtonElement>('[data-code-diff-toggle]')!.onclick = () => {
    state.codeDiffMode = state.codeDiffMode === 'off' ? 'inline' : 'off';
    renderCodePanels(state, callbacks);
    callbacks?.renderScm?.();
  };

  // 2. Slim contextual Code Diff Subbar (visible ONLY when diff mode is active — Rule 9 zero bloat!)
  let subbar = panel.querySelector<HTMLElement>('.code-diff-subbar');
  if (!diffActive) {
    if (subbar) subbar.remove();
    return;
  }

  if (!subbar) {
    subbar = document.createElement('div');
    subbar.className = 'code-diff-subbar';
    toolbar.insertAdjacentElement('afterend', subbar);
  }

  const hunkCount = diff?.hunks.length ?? 0;
  subbar.innerHTML = `
    <span class="cds-label" title="${escapeHtml(baseline.label)}">${renderIcon(baseline.proposalId ? 'sparkle' : 'gitBranch', { size: 11 })} ${escapeHtml(baseline.label)}</span>
    <div class="cds-actions">
      <div class="stage-mode-seg compact" role="group" aria-label="Code Diff View">
        <button type="button" class="stage-seg-btn${state.codeDiffMode === 'inline' ? ' active' : ''}" data-cds-mode="inline" title="Inline Unified Diff">Unified</button>
        <button type="button" class="stage-seg-btn${state.codeDiffMode === 'split' ? ' active' : ''}" data-cds-mode="split" title="Side-by-Side Split Diff">Split</button>
      </div>
      <button type="button" class="btn btn-sm" data-cds-nav="prev" title="Previous Changed Hunk"${hunkCount === 0 ? ' disabled' : ''}>↑</button>
      <button type="button" class="btn btn-sm" data-cds-nav="next" title="Next Changed Hunk"${hunkCount === 0 ? ' disabled' : ''}>↓</button>
      <button type="button" class="btn btn-sm" data-cds-patch="1" title="Copy Git-Compatible Unified .patch"${!hasChanges ? ' disabled' : ''}>${renderIcon('copy', { size: 10 })} .patch</button>
      <button type="button" class="btn btn-sm" data-cds-agent="1" title="Ask Agent to Explain / Review This Code Diff">${renderIcon('sparkle', { size: 10 })} Explain</button>
      <button type="button" class="btn btn-sm" data-cds-workbench="1" title="Open Full 4-Tab Visual Diff Workbench on ${escapeHtml(fileName)}">${renderIcon('maximize', { size: 10 })}</button>
    </div>
  `;

  subbar.querySelectorAll<HTMLButtonElement>('[data-cds-mode]').forEach((b) => {
    b.onclick = () => {
      state.codeDiffMode = (b.dataset.cdsMode as 'inline' | 'split') || 'inline';
      renderCodePanels(state, callbacks);
    };
  });

  subbar.querySelectorAll<HTMLButtonElement>('[data-cds-nav]').forEach((b) => {
    b.onclick = () => {
      const outEl = document.getElementById(OUTPUT_IDS[mode]);
      if (!outEl) return;
      const hunks = Array.from(outEl.querySelectorAll<HTMLElement>('[data-diff-hunk-idx]'));
      if (hunks.length === 0) return;
      const cur = hunkCursorByTarget.get(mode) ?? -1;
      const dir = b.dataset.cdsNav === 'prev' ? -1 : 1;
      const nextIdx = (cur + dir + hunks.length) % hunks.length;
      hunkCursorByTarget.set(mode, nextIdx);
      hunks.forEach((h, i) => h.classList.toggle('is-active-hunk', i === nextIdx));
      hunks[nextIdx].scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
  });

  subbar.querySelector<HTMLButtonElement>('[data-cds-patch]')!.onclick = () => {
    if (baseCode === null) return;
    const patch = formatUnifiedPatch(fileName, baseCode, currentCode);
    if (!patch) {
      showToast(`No diff in ${fileName}`);
      return;
    }
    void navigator.clipboard?.writeText(patch);
    showToast(`Copied unified .patch for ${fileName}`);
  };

  subbar.querySelector<HTMLButtonElement>('[data-cds-agent]')!.onclick = () => {
    callbacks?.openInlineAgent?.({
      initialPrompt: `/review Explain the generated ${fileName} code diff`,
      autoRun: true,
      source: `code-diff:${mode}`
    });
  };

  subbar.querySelector<HTMLButtonElement>('[data-cds-workbench]')!.onclick = () => {
    callbacks?.openVisualDiff?.({
      initialTab: 'code',
      proposalId: baseline.proposalId || undefined
    });
  };
}

function wireContainerDelegates(containerEl: HTMLElement, mode: CodeTarget, state: StudioState, callbacks?: StudioCallbacks): void {
  if (!callbacks || containerEl.dataset.debugWired) return;
  containerEl.dataset.debugWired = '1';
  containerEl.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const jumpBtn = target.closest<HTMLElement>('[data-jump-node]');
    if (jumpBtn) {
      e.stopPropagation();
      const nodeId = jumpBtn.dataset.jumpNode!;
      callbacks.focusNodeEverywhere(nodeId, { pan: true, flashPreview: true });
      return;
    }
    const lineNum = target.closest<HTMLElement>('.line-num');
    const lineRow = target.closest<HTMLElement>('.code-line');
    if (!lineRow) return;
    const nodeId = lineRow.dataset.codeNode;
    if (lineNum && nodeId) {
      e.stopPropagation();
      callbacks.toggleBreakpoint(nodeId);
      return;
    }
    if (nodeId) {
      state.debug.highlightedCode = { target: mode, line: Number(lineRow.dataset.codeLine) };
      callbacks.focusNodeEverywhere(nodeId, { pan: true, flashPreview: true });
    }
  });
}

function renderCodeTargetPanel(
  containerEl: HTMLElement,
  code: string,
  mode: CodeTarget,
  baseline: ActiveCodeBaseline,
  state: StudioState,
  callbacks?: StudioCallbacks
): void {
  const fileName = document.getElementById(FILE_NAME_IDS[mode])?.textContent || `${mode}.txt`;
  const effectiveCode = baseline.targetOverrideGraph
    ? generateTargetArtifact(baseline.targetOverrideGraph, mode, state)
    : code;
  const baseCode = getBaselineCodeForTarget(mode, baseline, state);
  const diff = baseCode !== null ? computeLineDiff(baseCode, effectiveCode) : null;

  syncCodePanelDiffChrome(mode, fileName, baseCode, effectiveCode, diff, baseline, state, callbacks);

  if (state.codeDiffMode === 'inline' && diff) {
    renderInlineDiffLines(containerEl, diff, mode, state, fileName);
  } else if (state.codeDiffMode === 'split' && diff) {
    renderSplitDiffLines(containerEl, diff, mode, state, fileName);
  } else {
    renderNormalCodeLines(containerEl, effectiveCode, mode, state, diff);
  }

  wireContainerDelegates(containerEl, mode, state, callbacks);
}

export function highlightAndScrollCodeLine(
  state: StudioState,
  target: CodeTarget,
  line: number
): void {
  state.debug.highlightedCode = { target, line };
  const container = document.getElementById(OUTPUT_IDS[target]);
  if (!container) return;
  container.querySelectorAll('.code-line-active').forEach((el) => el.classList.remove('code-line-active'));
  const row = container.querySelector<HTMLElement>(`.code-line[data-code-line="${line}"]`);
  if (row) {
    row.classList.add('code-line-active');
    row.scrollIntoView({ block: 'center', inline: 'start', behavior: 'smooth' });
    const scroller = container.closest<HTMLElement>('.code-scroll');
    if (scroller) scroller.scrollLeft = 0;
  }
}

export function syncCodeHighlights(state: StudioState): void {
  const selectedId = getPrimarySelectedNodeId(state);
  (['lean', 'html', 'tsx', 'uno', 'ferro'] as CodeTarget[]).forEach((mode) => {
    const container = document.getElementById(OUTPUT_IDS[mode]);
    if (!container) return;
    container.querySelectorAll<HTMLElement>('.code-line').forEach((row) => {
      const nid = row.dataset.codeNode;
      const isLinked = Boolean(nid && selectedId && nid === selectedId);
      const hasBp = Boolean(nid && state.debug.breakpoints.has(nid));
      row.classList.toggle('code-line-linked', isLinked);
      row.classList.toggle('code-line-bp', hasBp);
      row.querySelector('.line-num')?.classList.toggle('has-bp', hasBp);
    });
  });
}

export function clearCodeBaselineCache(): void {
  baselineCodeCache.clear();
}

export function renderCodePanels(state: StudioState, callbacks?: StudioCallbacks): void {
  const graph = toRuntimeGraph(state);
  const contextResourceBundle = getActiveContextResourceBundle(state);
  const nextLean = generateLeanSpec(graph, { importLeanUI: true, contextResourceBundle });
  const nextLeanStandalone = generateLeanSpec(graph, { importLeanUI: false, contextResourceBundle });

  if (state.leanProof.lastProvedCode && state.leanProof.lastProvedCode !== nextLean) {
    state.leanProof.status = 'idle';
    state.leanProof.progress = null;
    state.leanProof.diagnostics = [];
    state.leanProof.durationMs = null;
  }

  state.generatedLean = nextLean;
  state.generatedLeanStandalone = nextLeanStandalone;
  state.generatedHtml = generateStandaloneHtml(graph);
  state.generatedTsx = generateReactTsx(graph);
  state.generatedUno = generateUnoReactorCs(graph, {
    mode: state.unoMode,
    artifact: state.unoMvvmArtifact
  });
  state.generatedFerro = generateFerroUIRs(graph, {
    syntax: state.ferroSyntax,
    artifact: state.ferroMvvmArtifact
  });

  // Build fast bidirectional source map across Lean 4, HTML, React TSX, Uno 7 (Reactor/MVVM+XAML), and FerroUI
  state.debug.sourceMap = buildSourceMapIndex(
    state.nodes,
    state.generatedLean,
    state.generatedHtml,
    state.generatedTsx,
    state.generatedUno,
    state.generatedFerro
  );

  const appName = sanitizeIdent(state.appTitle || 'GeneratedApp', 'GeneratedApp');
  const appSnake = appName
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .toLowerCase();

  getRequiredEl('leanFileName').textContent = `${appName}.lean`;
  getRequiredEl('htmlFileName').textContent = `${appName}.html`;
  getRequiredEl('tsxFileName').textContent = `${appName}.tsx`;

  const unoFileEl = document.getElementById('unoFileName');
  if (unoFileEl) {
    unoFileEl.textContent =
      state.unoMode === 'mvvm_xaml'
        ? state.unoMvvmArtifact === 'viewmodel'
          ? `${appName}ViewModel.cs`
          : state.unoMvvmArtifact === 'codebehind'
            ? `${appName}Page.xaml.cs`
            : `${appName}Page.xaml`
        : `${appName}Component.cs`;
  }
  const unoSeg = document.getElementById('unoMvvmArtifactSeg');
  if (unoSeg) {
    unoSeg.hidden = state.unoMode !== 'mvvm_xaml';
    unoSeg.querySelectorAll<HTMLButtonElement>('[data-uno-artifact]').forEach((b) => {
      b.classList.toggle('active', b.dataset.unoArtifact === state.unoMvvmArtifact);
    });
  }
  const unoCopyBtn = document.getElementById('copyUnoBtn');
  if (unoCopyBtn) {
    unoCopyBtn.textContent =
      state.unoMode === 'mvvm_xaml' && state.unoMvvmArtifact === 'xaml' ? 'Copy XAML' : 'Copy C#';
  }

  const ferroFileEl = document.getElementById('ferroFileName');
  if (ferroFileEl) {
    ferroFileEl.textContent =
      state.ferroSyntax === 'mvvm_xaml'
        ? state.ferroMvvmArtifact === 'viewmodel'
          ? `${appSnake}_view_model.rs`
          : state.ferroMvvmArtifact === 'view'
            ? `${appSnake}_view.rs`
            : `${appName}View.xaml`
        : `${appName}.rs`;
  }
  const ferroSeg = document.getElementById('ferroMvvmArtifactSeg');
  if (ferroSeg) {
    ferroSeg.hidden = state.ferroSyntax !== 'mvvm_xaml';
    ferroSeg.querySelectorAll<HTMLButtonElement>('[data-ferro-artifact]').forEach((b) => {
      b.classList.toggle('active', b.dataset.ferroArtifact === state.ferroMvvmArtifact);
    });
  }
  const ferroCopyBtn = document.getElementById('copyFerroBtn');
  if (ferroCopyBtn) {
    ferroCopyBtn.textContent =
      state.ferroSyntax === 'mvvm_xaml' && state.ferroMvvmArtifact === 'xaml' ? 'Copy XAML' : 'Copy Rust';
  }

  getRequiredEl('previewUrlLabel').textContent = `leanui://${appName}.html`;

  const baseline = resolveCodeBaseline(state);

  renderCodeTargetPanel(getRequiredEl('leanCodeOutput'), state.generatedLean, 'lean', baseline, state, callbacks);
  renderCodeTargetPanel(getRequiredEl('htmlCodeOutput'), state.generatedHtml, 'html', baseline, state, callbacks);
  renderCodeTargetPanel(getRequiredEl('tsxCodeOutput'), state.generatedTsx, 'tsx', baseline, state, callbacks);
  const unoOut = document.getElementById('unoCodeOutput');
  if (unoOut) renderCodeTargetPanel(unoOut, state.generatedUno, 'uno', baseline, state, callbacks);
  const ferroOut = document.getElementById('ferroCodeOutput');
  if (ferroOut) renderCodeTargetPanel(ferroOut, state.generatedFerro, 'ferro', baseline, state, callbacks);
}
