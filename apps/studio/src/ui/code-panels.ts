import {
  CODEGEN_CATEGORY_META,
  defaultCodegenRegistry,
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
  highlightXamlLine,
  type CodegenCategory,
  type CodegenOptionDef,
  type FerroUIMvvmArtifact,
  type FerroUISyntax,
  type UnoMvvmArtifact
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
import { type StudioContextMenuEntry, type StudioContextMenuFilterTab } from './context-menu.js';
import { getRequiredEl, showToast } from './dom.js';
import { renderIcon, type UiIconName } from './icons.js';
import { notifyIdeStateDirty } from './ide-state-events.js';
import { buildSourceMapIndex, indexExtraTargetLines, type CodeTarget } from './source-map.js';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';

const CODEGEN_CONFIG_STORAGE_KEY = 'leanui_codegen_config_v1';

export const CORE_CODE_TARGETS: CodeTarget[] = ['lean', 'html', 'tsx', 'uno', 'ferro'];

export function toRegistryTargetId(target: CodeTarget): string {
  if (target === 'tsx') return 'react';
  if (target === 'uno') return 'uno_reactor';
  if (target === 'ferro') return 'ferroui';
  return defaultCodegenRegistry.resolveId(target);
}

export function fromRegistryTargetId(regId: string): CodeTarget {
  if (regId === 'react') return 'tsx';
  if (regId === 'uno_reactor') return 'uno';
  if (regId === 'ferroui') return 'ferro';
  return regId;
}

export interface StudioCodeTargetMeta {
  id: CodeTarget;
  registryId: string;
  label: string;
  shortLabel: string;
  icon: UiIconName;
  runtimeLabel: string;
  category: CodegenCategory;
  hasZip: boolean;
  optionsSchema: readonly CodegenOptionDef[];
  formalVerificationLabel?: string;
  formalVerifyCommand?: string;
}

function iconForTargetId(id: string, category: CodegenCategory): UiIconName {
  if (id === 'lean') return 'leanLambda';
  if (id === 'html') return 'htmlCode';
  if (id === 'tsx' || id === 'react' || id === 'react_native') return 'reactAtom';
  if (id === 'uno' || id === 'uno_reactor' || id === 'flash') return 'unoBolt';
  if (id === 'ferro' || id === 'ferroui') return 'rustGear';
  if (category === 'mobile') return 'mobile';
  if (category === 'dotnet') return 'layout';
  if (category === 'systems') return 'console';
  return 'htmlCode';
}

export const ALL_CODE_TARGETS: CodeTarget[] = defaultCodegenRegistry.listIds().map(fromRegistryTargetId);

export const CODE_TARGET_META: Record<string, StudioCodeTargetMeta> = Object.fromEntries(
  defaultCodegenRegistry.list().map((p) => {
    const id = fromRegistryTargetId(p.id);
    const cat: CodegenCategory = p.category ?? 'native';
    const fv = defaultCodegenRegistry.getFormalVerificationSupport(p.id);
    return [
      id,
      {
        id,
        registryId: p.id,
        label: p.label,
        shortLabel: p.shortLabel,
        icon: iconForTargetId(id, cat),
        runtimeLabel: p.platformSummary || p.label,
        category: cat,
        hasZip: p.supportsProjectZip,
        optionsSchema: defaultCodegenRegistry.getEffectiveOptionsSchema(p.id),
        formalVerificationLabel: fv?.shortLabel,
        formalVerifyCommand: fv?.verifyCommand
      } satisfies StudioCodeTargetMeta
    ];
  })
);

export function getCodeTargetMeta(target: CodeTarget): StudioCodeTargetMeta {
  return CODE_TARGET_META[target] || CODE_TARGET_META.lean;
}

export function loadCodegenConfig(state: StudioState): void {
  try {
    const raw = localStorage.getItem(CODEGEN_CONFIG_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, Record<string, string>>;
    if (parsed && typeof parsed === 'object') {
      state.codegenConfig = parsed;
    }
  } catch {
    // ignore storage errors
  }
}

export function saveCodegenConfig(state: StudioState): void {
  try {
    localStorage.setItem(CODEGEN_CONFIG_STORAGE_KEY, JSON.stringify(state.codegenConfig));
  } catch {
    // ignore
  }
}

export function getCodeTargetOptions(target: CodeTarget, state: StudioState): Record<string, string> {
  const regId = toRegistryTargetId(target);
  const defaults = defaultCodegenRegistry.has(regId) ? defaultCodegenRegistry.getDefaultOptions(regId) : {};
  const saved = state.codegenConfig[target] || state.codegenConfig[regId] || {};
  const merged = { ...defaults, ...saved };
  if (target === 'uno') {
    merged.mode = state.unoMode;
    merged.artifact = state.unoMvvmArtifact;
  } else if (target === 'ferro') {
    merged.syntax = state.ferroSyntax;
    merged.artifact = state.ferroMvvmArtifact;
  }
  return merged;
}

export function setCodeTargetOption(target: CodeTarget, key: string, value: string, state: StudioState): void {
  state.codegenConfig[target] = { ...(state.codegenConfig[target] || {}), [key]: value };
  if (target === 'uno') {
    if (key === 'mode') state.unoMode = value as 'reactor' | 'mvvm_xaml';
    if (key === 'artifact') state.unoMvvmArtifact = value as UnoMvvmArtifact;
  } else if (target === 'ferro') {
    if (key === 'syntax') state.ferroSyntax = value as FerroUISyntax;
    if (key === 'artifact') state.ferroMvvmArtifact = value as FerroUIMvvmArtifact;
  }
  saveCodegenConfig(state);
  clearCodeBaselineCache();
}

export function buildGroupedTargetSelectOptionsHtml(selectedTarget: CodeTarget): string {
  const groups = defaultCodegenRegistry.listByCategory();
  return groups
    .map(
      (g) =>
        `<optgroup label="${escapeHtml(g.label)} (${g.plugins.length})">${g.plugins
          .map((p) => {
            const id = fromRegistryTargetId(p.id);
            return `<option value="${escapeHtml(id)}"${id === selectedTarget ? ' selected' : ''}>${escapeHtml(p.label)}</option>`;
          })
          .join('')}</optgroup>`
    )
    .join('');
}

/**
 * Returns compact category filter tabs (`Web`, `Mobile`, `.NET`, `Native`, `TUI`, `Systems`, `All 44`)
 * derived live from the codegen registry for categorized searchable Studio menus.
 */
export function buildCodeTargetFilterTabs(opts: {
  leadingTabs?: StudioContextMenuFilterTab[];
  includeFormalTab?: boolean;
  includeAllTab?: boolean;
} = {}): StudioContextMenuFilterTab[] {
  const groups = defaultCodegenRegistry.listByCategory();
  const tabs: StudioContextMenuFilterTab[] = [...(opts.leadingTabs ?? [])];
  for (const g of groups) {
    if (g.category === 'formal' && !opts.includeFormalTab) continue;
    const catMeta = CODEGEN_CATEGORY_META[g.category];
    const compactLabel =
      g.category === 'web'
        ? 'Web'
        : g.category === 'native'
          ? 'Native'
          : catMeta.shortLabel;
    tabs.push({ id: g.category, label: compactLabel, count: g.plugins.length });
  }
  if (opts.includeAllTab !== false) {
    tabs.push({ id: 'all', label: 'All', count: ALL_CODE_TARGETS.length });
  }
  return tabs;
}

/**
 * Builds clean, concise, categorized menu entries for all 44 codegen targets with muted
 * right-aligned filenames (`meta`) and rich search keywords (full label, platform, aliases, filename).
 */
export function buildCategorizedCodeTargetMenuEntries(
  state: StudioState,
  opts: {
    idPrefix: string;
    onSelect: (target: CodeTarget) => void;
    isChecked?: (target: CodeTarget) => boolean;
    coreGroupId?: string;
    includeCategoryHeadings?: boolean;
  }
): StudioContextMenuEntry[] {
  const coreSet = new Set<CodeTarget>(CORE_CODE_TARGETS);
  const groups = defaultCodegenRegistry.listByCategory();
  const entries: StudioContextMenuEntry[] = [];

  for (const g of groups) {
    if (opts.includeCategoryHeadings !== false) {
      entries.push({
        kind: 'heading',
        label: `${g.label} (${g.plugins.length})`,
        filterGroup: [g.category, 'all']
      });
    }
    for (const p of g.plugins) {
      const targetId = fromRegistryTargetId(p.id);
      const meta = getCodeTargetMeta(targetId);
      const fileName = getCodeTargetFileName(targetId, state);
      const fg: string[] = [g.category, 'all'];
      if (opts.coreGroupId && coreSet.has(targetId)) {
        fg.push(opts.coreGroupId);
      }
      entries.push({
        id: `${opts.idPrefix}_${targetId}`,
        icon: `ico:${meta.icon}`,
        label: meta.shortLabel,
        meta: fileName,
        title: `${meta.label} (${fileName})`,
        checked: opts.isChecked ? opts.isChecked(targetId) : undefined,
        filterGroup: fg,
        keywords: `${meta.label} ${meta.shortLabel} ${meta.runtimeLabel} ${p.id} ${g.label} ${g.category} ${fileName}`,
        onSelect: () => opts.onSelect(targetId)
      });
    }
  }
  return entries;
}

export function renderTargetOptionsControlsHtml(
  target: CodeTarget,
  state: StudioState,
  attrPrefix: string
): string {
  const meta = getCodeTargetMeta(target);
  if (!meta.optionsSchema.length) return '';
  const opts = getCodeTargetOptions(target, state);
  return meta.optionsSchema
    .map((def) => {
      // Hide artifact picker when Uno/Ferro is not in MVVM mode
      if (target === 'uno' && def.key === 'artifact' && state.unoMode !== 'mvvm_xaml') return '';
      if (target === 'ferro' && def.key === 'artifact' && state.ferroSyntax !== 'mvvm_xaml') return '';
      const val = opts[def.key] ?? def.defaultValue;
      return `<select class="console-select cdoc-variant-sel" data-${attrPrefix}-opt="${escapeHtml(def.key)}" title="${escapeHtml(def.label)}" aria-label="${escapeHtml(def.label)}">
        ${def.choices.map((ch) => `<option value="${escapeHtml(ch.value)}"${ch.value === val ? ' selected' : ''}>${escapeHtml(ch.label)}</option>`).join('')}
      </select>`;
    })
    .join('');
}

export function wireTargetOptionsControls(
  root: HTMLElement,
  target: CodeTarget,
  state: StudioState,
  attrPrefix: string,
  onChanged: () => void
): void {
  const attr = `data-${attrPrefix}-opt`;
  root.querySelectorAll<HTMLSelectElement>(`[${attr}]`).forEach((sel) => {
    sel.addEventListener('change', () => {
      const key = sel.getAttribute(attr);
      if (!key) return;
      setCodeTargetOption(target, key, sel.value, state);
      onChanged();
    });
  });
}

export function getCodeTargetFileName(target: CodeTarget, state: StudioState): string {
  const appName = sanitizeIdent(state.appTitle || 'GeneratedApp', 'GeneratedApp');
  const appSnake = appName
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .toLowerCase();
  switch (target) {
    case 'lean':
      return `${appName}.lean`;
    case 'html':
      return `${appName}.html`;
    case 'tsx':
      return `${appName}.tsx`;
    case 'uno': {
      const unoOpts = getCodeTargetOptions('uno', state);
      const ext = unoOpts.language === 'vbnet' ? '.vb' : '.cs';
      return state.unoMode === 'mvvm_xaml'
        ? state.unoMvvmArtifact === 'viewmodel'
          ? `${appName}ViewModel${ext}`
          : state.unoMvvmArtifact === 'codebehind'
            ? `${appName}Page.xaml${ext}`
            : `${appName}Page.xaml`
        : unoOpts.language === 'vbnet'
          ? `${appName}ViewModel.vb`
          : `${appName}Component.cs`;
    }
    case 'ferro':
      return state.ferroSyntax === 'mvvm_xaml'
        ? state.ferroMvvmArtifact === 'viewmodel'
          ? `${appSnake}_view_model.rs`
          : state.ferroMvvmArtifact === 'view'
            ? `${appSnake}_view.rs`
            : `${appName}View.xaml`
        : `${appName}.rs`;
    default: {
      const regId = toRegistryTargetId(target);
      if (defaultCodegenRegistry.has(regId)) {
        const plugin = defaultCodegenRegistry.require(regId);
        return plugin.getFileName(toRuntimeGraph(state), getCodeTargetOptions(target, state));
      }
      return `${appName}.txt`;
    }
  }
}

export function getGeneratedCodeForTarget(target: CodeTarget, state: StudioState): string {
  switch (target) {
    case 'lean':
      return state.generatedLean;
    case 'html':
      return state.generatedHtml;
    case 'tsx':
      return state.generatedTsx;
    case 'uno':
      return state.generatedUno;
    case 'ferro':
      return state.generatedFerro;
    default: {
      const regId = toRegistryTargetId(target);
      if (defaultCodegenRegistry.has(regId)) {
        return defaultCodegenRegistry.generateSingle(regId, toRuntimeGraph(state), getCodeTargetOptions(target, state));
      }
      return '';
    }
  }
}

const OUTPUT_IDS: Record<string, string> = {
  lean: 'leanCodeOutput',
  html: 'htmlCodeOutput',
  tsx: 'tsxCodeOutput',
  uno: 'unoCodeOutput',
  ferro: 'ferroCodeOutput'
};

const PANEL_IDS: Record<string, string> = {
  lean: 'panel-lean',
  html: 'panel-html',
  tsx: 'panel-tsx',
  uno: 'panel-uno',
  ferro: 'panel-ferro'
};

const FILE_NAME_IDS: Record<string, string> = {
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
  if (mode === 'uno') {
    const unoOpts = getCodeTargetOptions('uno', state);
    return defaultCodegenRegistry.require('uno_reactor').highlightLine(line, unoOpts);
  }
  if (mode === 'ferro') return highlightRustLine(line);
  if (mode === 'tsx') return highlightTsxLine(line);
  const regId = toRegistryTargetId(mode);
  if (defaultCodegenRegistry.has(regId)) {
    return defaultCodegenRegistry.require(regId).highlightLine(line, getCodeTargetOptions(mode, state));
  }
  return escapeHtml(line);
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
      return defaultCodegenRegistry.generateSingle('uno_reactor', graph, getCodeTargetOptions('uno', state));
    case 'ferro':
      return defaultCodegenRegistry.generateSingle('ferroui', graph, getCodeTargetOptions('ferro', state));
    default: {
      const regId = toRegistryTargetId(mode);
      if (defaultCodegenRegistry.has(regId)) {
        return defaultCodegenRegistry.generateSingle(regId, graph, getCodeTargetOptions(mode, state));
      }
      return '';
    }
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
    cacheKeyPrefix: `head:${head?.id || 'empty'}:${state.unoMode}:${state.unoMvvmArtifact}:${getCodeTargetOptions('uno', state).language || 'csharp'}:${state.ferroSyntax}:${state.ferroMvvmArtifact}`,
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
): LineDiffResult | null {
  const fileName = document.getElementById(FILE_NAME_IDS[mode])?.textContent || getCodeTargetFileName(mode, state);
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
  return diff;
}

/**
 * Synchronizes the unified `#panel-code` 5-target switcher strip & visible pane.
 */
export function syncCodeDockTargetUI(
  state: StudioState,
  callbacks?: StudioCallbacks,
  diffByTarget?: Map<CodeTarget, LineDiffResult | null>
): void {
  const strip = document.getElementById('codePanelTargetStrip');
  const active = state.activeCodeTarget;
  if (!state.codeDockTargets.length) state.codeDockTargets = [active];
  const visibleSet = new Set(state.codeDockTargets);
  const isMultiDock = state.codeDockTargets.length > 1;

  const toggleDockTarget = (t: CodeTarget) => {
    if (visibleSet.has(t)) {
      if (state.codeDockTargets.length > 1) {
        state.codeDockTargets = state.codeDockTargets.filter((x) => x !== t);
        if (state.activeCodeTarget === t) state.activeCodeTarget = state.codeDockTargets[0];
      }
    } else {
      state.codeDockTargets = [...state.codeDockTargets, t];
      state.activeCodeTarget = t;
    }
    notifyIdeStateDirty('codegen_targets');
    syncCodeDockTargetUI(state, callbacks);
    if (state.centerStageMode === 'code') renderCodeDocumentStage(state, callbacks);
  };

  if (strip) {
    const targetSel = strip.querySelector<HTMLSelectElement>('#codeDockTargetSelect');
    if (targetSel) {
      if (!targetSel.dataset.populated) {
        targetSel.dataset.populated = '1';
        targetSel.innerHTML = buildGroupedTargetSelectOptionsHtml(active);
        targetSel.addEventListener('change', () => {
          const next = targetSel.value as CodeTarget;
          state.codeDockTargets = [next];
          if (callbacks?.selectCodeTarget) callbacks.selectCodeTarget(next);
          else {
            state.activeCodeTarget = next;
            syncCodeDockTargetUI(state, callbacks);
            if (state.centerStageMode === 'code') renderCodeDocumentStage(state, callbacks);
          }
          notifyIdeStateDirty('codegen_target');
        });
      }
      targetSel.value = active;
    }

    strip.querySelectorAll<HTMLButtonElement>('[data-code-target]').forEach((btn) => {
      const t = btn.dataset.codeTarget as CodeTarget;
      const isAct = t === active;
      const isVis = visibleSet.has(t);
      btn.classList.toggle('active', isAct);
      btn.classList.toggle('split-visible', isMultiDock && isVis && !isAct);
      btn.setAttribute('aria-selected', String(isVis));

      const icoEl = btn.querySelector<HTMLElement>('[data-ct-ico]');
      if (icoEl && !icoEl.dataset.hydrated) {
        icoEl.dataset.hydrated = '1';
        icoEl.innerHTML = renderIcon(getCodeTargetMeta(t).icon, { size: 11 });
      }

      const deltaEl = btn.querySelector<HTMLElement>('[data-ct-delta]');
      if (deltaEl && diffByTarget) {
        const d = diffByTarget.get(t);
        const total = d ? d.addedCount + d.removedCount : 0;
        deltaEl.hidden = total === 0;
        deltaEl.textContent = total > 0 ? `${total}` : '';
      }

      if (!btn.dataset.targetWired) {
        btn.dataset.targetWired = '1';
        btn.addEventListener('click', (e) => {
          if (e.shiftKey || e.metaKey || e.ctrlKey) {
            toggleDockTarget(t);
            return;
          }
          state.codeDockTargets = [t];
          if (callbacks?.selectCodeTarget) {
            callbacks.selectCodeTarget(t);
          } else {
            state.activeCodeTarget = t;
            syncCodeDockTargetUI(state, callbacks);
            if (state.centerStageMode === 'code') renderCodeDocumentStage(state, callbacks);
          }
          notifyIdeStateDirty('codegen_target');
        });
        btn.addEventListener('dblclick', () => {
          callbacks?.openCodeDocumentTab?.(t);
        });
      }
    });

    const splitBtn = strip.querySelector<HTMLButtonElement>('#codeDockSplitBtn');
    if (splitBtn) {
      splitBtn.classList.toggle('active', isMultiDock);
      if (!splitBtn.dataset.wired) {
        splitBtn.dataset.wired = '1';
        splitBtn.innerHTML = renderIcon('splitView', { size: 12 });
        splitBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const curSet = new Set(state.codeDockTargets);
          const menuItems: StudioContextMenuEntry[] = [
            { kind: 'heading', label: `Quick Multi-Platform Stacks (${state.codeDockTargets.length} visible)`, filterGroup: 'stacks' },
            {
              id: 'cdock_set_web',
              icon: '◫',
              label: 'Web Stack',
              meta: 'Lean · React · HTML',
              filterGroup: 'stacks',
              onSelect: () => {
                state.codeDockTargets = ['lean', 'tsx', 'html'];
                state.activeCodeTarget = 'lean';
                syncCodeDockTargetUI(state, callbacks);
              }
            },
            {
              id: 'cdock_set_dotnet',
              icon: '◫',
              label: 'Microsoft .NET',
              meta: 'WinUI · WPF · WinForms · MAUI',
              filterGroup: 'stacks',
              onSelect: () => {
                state.codeDockTargets = ['winui', 'wpf', 'winforms', 'maui'];
                state.activeCodeTarget = 'winui';
                syncCodeDockTargetUI(state, callbacks);
              }
            },
            {
              id: 'cdock_set_mobile',
              icon: '◫',
              label: 'Mobile Suite',
              meta: 'Flutter · SwiftUI · Kotlin · RN',
              filterGroup: 'stacks',
              onSelect: () => {
                state.codeDockTargets = ['flutter', 'swiftui', 'android_kotlin', 'react_native'];
                state.activeCodeTarget = 'flutter';
                syncCodeDockTargetUI(state, callbacks);
              }
            },
            {
              id: 'cdock_set_web_frameworks',
              icon: '◫',
              label: 'Modern Web',
              meta: 'Vue · Angular · Svelte · Solid · Next',
              filterGroup: 'stacks',
              onSelect: () => {
                state.codeDockTargets = ['vue', 'angular', 'svelte', 'solid', 'nextjs'];
                state.activeCodeTarget = 'vue';
                syncCodeDockTargetUI(state, callbacks);
              }
            },
            {
              id: 'cdock_set_tui',
              icon: '◫',
              label: 'Terminal UI (TUI)',
              meta: 'Ratatui · Bubble Tea · Textual · Ink',
              filterGroup: 'stacks',
              onSelect: () => {
                state.codeDockTargets = ['ratatui', 'bubbletea', 'textual', 'ink'];
                state.activeCodeTarget = 'ratatui';
                syncCodeDockTargetUI(state, callbacks);
              }
            },
            {
              id: 'cdock_set_native',
              icon: '◫',
              label: 'Native OS',
              meta: 'Win32 · Qt 6 · GTK 4 · AppKit',
              filterGroup: 'stacks',
              onSelect: () => {
                state.codeDockTargets = ['win32', 'qt', 'gtk', 'appkit'];
                state.activeCodeTarget = 'win32';
                syncCodeDockTargetUI(state, callbacks);
              }
            },
            {
              id: 'cdock_set_systems',
              icon: '◫',
              label: 'Systems, LLVM IR & Mainframe',
              meta: 'LLVM IR · Win32 ASM · COBOL · Fortran',
              filterGroup: 'stacks',
              onSelect: () => {
                state.codeDockTargets = ['llvm_ir', 'win32_asm', 'cobol', 'fortran'];
                state.activeCodeTarget = 'llvm_ir';
                syncCodeDockTargetUI(state, callbacks);
              }
            },
            {
              id: 'cdock_set_single',
              icon: '□',
              label: 'Single Output Only',
              filterGroup: 'stacks',
              onSelect: () => {
                state.codeDockTargets = [state.activeCodeTarget];
                syncCodeDockTargetUI(state, callbacks);
              }
            },
            { kind: 'separator', filterGroup: 'stacks' },
            { kind: 'heading', label: 'Split Direction & Tools', filterGroup: 'stacks' },
            {
              id: 'cdock_dir_v',
              icon: '⬓',
              label: 'Stack Outputs Vertically',
              checked: state.codeDockSplitDir === 'vertical',
              filterGroup: 'stacks',
              onSelect: () => {
                state.codeDockSplitDir = 'vertical';
                syncCodeDockTargetUI(state, callbacks);
              }
            },
            {
              id: 'cdock_dir_h',
              icon: '◫',
              label: 'Side-by-Side Columns',
              checked: state.codeDockSplitDir === 'horizontal',
              filterGroup: 'stacks',
              onSelect: () => {
                state.codeDockSplitDir = 'horizontal';
                syncCodeDockTargetUI(state, callbacks);
              }
            },
            {
              id: 'cdock_open_wizard',
              icon: '⚙',
              label: `Export Wizard (${ALL_CODE_TARGETS.length} Targets)…`,
              filterGroup: 'stacks',
              onSelect: () => callbacks?.openExportWizard?.(state.activeCodeTarget)
            },
            {
              id: 'cdock_open_center_all5',
              icon: '⤢',
              label: 'Open 5 Core Outputs in Center Grid',
              filterGroup: 'stacks',
              onSelect: () => {
                window.dispatchEvent(new CustomEvent('leanui:open-all-outputs-split'));
              }
            },
            ...buildCategorizedCodeTargetMenuEntries(state, {
              idPrefix: 'cdock_tog',
              isChecked: (t) => curSet.has(t),
              onSelect: (t) => toggleDockTarget(t)
            })
          ];
          openAnchoredToolbarMenu(splitBtn, menuItems, 'code-dock-multi-menu', {
            searchable: true,
            searchPlaceholder: `Filter stacks or ${ALL_CODE_TARGETS.length} targets…`,
            defaultFilterTab: 'stacks',
            filterTabs: [
              { id: 'stacks', label: 'Stacks & Layout' },
              { id: 'all', label: 'Pick Targets', count: ALL_CODE_TARGETS.length }
            ]
          });
        });
      }
    }

    const wizardBtn = strip.querySelector<HTMLButtonElement>('#codeDockWizardBtn');
    if (wizardBtn && !wizardBtn.dataset.wired) {
      wizardBtn.dataset.wired = '1';
      wizardBtn.innerHTML = renderIcon('settings', { size: 12 });
      wizardBtn.addEventListener('click', () => {
        callbacks?.openExportWizard?.(state.activeCodeTarget);
      });
    }

    const popoutBtn = strip.querySelector<HTMLButtonElement>('#codeDockOpenDocBtn');
    if (popoutBtn && !popoutBtn.dataset.wired) {
      popoutBtn.dataset.wired = '1';
      popoutBtn.innerHTML = renderIcon('maximize', { size: 12 });
      popoutBtn.addEventListener('click', () => {
        callbacks?.openCodeDocumentTab?.(state.activeCodeTarget);
      });
    }
  }

  // Show all selected core target panes inside `#panel-code`
  const panesHost = document.getElementById('codeDockPanes');
  if (panesHost) {
    panesHost.dataset.splitDir = state.codeDockSplitDir;
    panesHost.dataset.multiCount = String(state.codeDockTargets.length);
  }
  const panelCode = document.getElementById('panel-code');
  panelCode?.querySelectorAll<HTMLElement>('[data-code-pane]').forEach((pane) => {
    const t = pane.dataset.codePane as CodeTarget;
    pane.hidden = !visibleSet.has(t);
    pane.classList.toggle('is-multi-dock-pane', isMultiDock && visibleSet.has(t));
  });

  // Dynamically render any non-core targets selected (WinUI, WPF, WinForms, MAUI, Win32, MFC, SwiftUI, AppKit, Qt, GTK, Android, iOS, React Native, COBOL, Fortran, ASM, Flash...)
  const dynHost = document.getElementById('codeDockDynamicHost');
  if (dynHost) {
    const extraTargets = state.codeDockTargets.filter((t) => !CORE_CODE_TARGETS.includes(t));
    dynHost.hidden = extraTargets.length === 0;
    dynHost.innerHTML = '';
    for (const t of extraTargets) {
      const m = getCodeTargetMeta(t);
      const fname = getCodeTargetFileName(t, state);
      const pane = document.createElement('div');
      pane.className = `code-target-pane is-dynamic-target-pane${isMultiDock ? ' is-multi-dock-pane' : ''}`;
      pane.dataset.dynamicCodePane = t;
      pane.innerHTML = `
        <div class="code-toolbar">
          <span class="code-filename" title="${escapeHtml(m.runtimeLabel)}">
            <span class="ct-ico">${renderIcon(m.icon, { size: 11 })}</span>
            <span>${escapeHtml(fname)}</span>
          </span>
          <span class="copy-wrap">
            ${renderTargetOptionsControlsHtml(t, state, 'cdock')}
            ${m.hasZip ? `<button class="btn btn-sm" type="button" data-dyn-zip="${t}" title="Download ${escapeHtml(m.label)} project (.zip)">⬇ .zip</button>` : ''}
            <button class="btn btn-sm btn-primary" type="button" data-dyn-copy="${t}" title="Copy ${escapeHtml(fname)}">Copy</button>
          </span>
        </div>
        <div class="code-scroll scroller">
          <pre class="code-pre" data-dyn-code-out="${t}" tabindex="0"></pre>
        </div>
      `;
      dynHost.appendChild(pane);
      const pre = pane.querySelector<HTMLElement>('[data-dyn-code-out]')!;
      const res = renderCodeArtifactIntoEl(pre, t, state, state.codeDiffMode, callbacks);
      wireTargetOptionsControls(pane, t, state, 'cdock', () => {
        syncCodeDockTargetUI(state, callbacks);
        if (state.centerStageMode === 'code') renderCodeDocumentStage(state, callbacks);
      });
      pane.querySelector<HTMLButtonElement>('[data-dyn-copy]')?.addEventListener('click', () => {
        void navigator.clipboard?.writeText(res.code);
        showToast(`Copied ${res.fileName}`);
      });
      pane.querySelector<HTMLButtonElement>('[data-dyn-zip]')?.addEventListener('click', () => {
        callbacks?.downloadCodeTargetZip?.(t);
      });
    }
  }
}

/**
 * Renders the full-width Center Stage Generated Code Document View (`#codeDocumentStage`),
 * allowing engineers to work with Lean 4, HTML, React TSX, Uno C#, and FerroUI Rust
 * in full-screen document space with Syntax Highlighting, Unified & Wide Split Diff,
 * Bidirectional Source-Map Node Navigation, and Rule 11 Agentic Integration.
 */
export function renderCodeDocumentStage(state: StudioState, callbacks?: StudioCallbacks): void {
  const host = document.getElementById('codeDocumentStage');
  if (!host || host.hidden) return;

  const target = state.activeCodeTarget;
  const meta = getCodeTargetMeta(target);
  const fileName = getCodeTargetFileName(target, state);
  const baseline = resolveCodeBaseline(state);

  if (!state.codeStageTargets.length) state.codeStageTargets = [state.activeCodeTarget];
  const stageTargets = state.codeStageTargets;
  const isMultiStage = stageTargets.length > 1;
  const stageTargetSet = new Set(stageTargets);

  // Determine which targets show quick pills in the bar (either active category's targets or core 5 + active)
  const activeCat = state.codeStageCategory || 'all';
  const catTargets =
    activeCat === 'all'
      ? Array.from(new Set([...CORE_CODE_TARGETS, ...stageTargets, target]))
      : ALL_CODE_TARGETS.filter((t) => getCodeTargetMeta(t).category === activeCat);
  const pillTargets = catTargets.length ? catTargets : CORE_CODE_TARGETS;

  // Compute diffs only for visible/pill targets (keeps 26-target Studio instantaneous at 60fps!)
  const diffTargetList = Array.from(new Set([...CORE_CODE_TARGETS, ...stageTargets, target]));
  const diffByTarget = new Map<CodeTarget, LineDiffResult | null>();
  for (const t of diffTargetList) {
    const cur = baseline.targetOverrideGraph
      ? generateTargetArtifact(baseline.targetOverrideGraph, t, state)
      : getGeneratedCodeForTarget(t, state);
    const base = getBaselineCodeForTarget(t, baseline, state);
    diffByTarget.set(t, base !== null ? computeLineDiff(base, cur) : null);
  }

  const effectiveCode = baseline.targetOverrideGraph
    ? generateTargetArtifact(baseline.targetOverrideGraph, target, state)
    : getGeneratedCodeForTarget(target, state);
  if (!CORE_CODE_TARGETS.includes(target)) {
    indexExtraTargetLines(state.debug.sourceMap, target, state.nodes, effectiveCode);
  }
  const baseCode = getBaselineCodeForTarget(target, baseline, state);
  const diff = diffByTarget.get(target) ?? null;
  const hasChanges = Boolean(diff?.hasChanges);
  const hunkCount = diff?.hunks.length ?? 0;
  const lineCount = effectiveCode ? effectiveCode.split('\n').length : 0;
  const isPinnedTab = state.openTabs.some((t) => t.kind === 'code' && t.codeTarget === target);

  const targetPillsHtml = pillTargets
    .map((t) => {
      const m = getCodeTargetMeta(t);
      const d = diffByTarget.get(t);
      const deltaHtml = d?.hasChanges
        ? `<span class="cdoc-pill-delta"><span class="add">+${d.addedCount}</span><span class="del">−${d.removedCount}</span></span>`
        : '';
      const isAct = t === target;
      const isVis = stageTargetSet.has(t);
      return `<button type="button" class="cdoc-target-pill${isAct ? ' active' : ''}${isMultiStage && isVis && !isAct ? ' split-visible' : ''}" data-cdoc-target="${t}" title="${escapeHtml(m.runtimeLabel)} (Shift+Click to show simultaneously)">
      ${renderIcon(m.icon, { size: 12 })}
      <span>${escapeHtml(m.shortLabel)}</span>
      ${deltaHtml}
    </button>`;
    })
    .join('');

  const variantControlsHtml = renderTargetOptionsControlsHtml(target, state, 'cdoc');

  const categorySelectHtml = `
    <select class="console-select cdoc-target-sel" id="cdocTargetSelect" aria-label="All ${ALL_CODE_TARGETS.length} CodeGen Targets" title="Pick any of the ${ALL_CODE_TARGETS.length} generated targets">
      ${buildGroupedTargetSelectOptionsHtml(target)}
    </select>
    <select class="console-select cdoc-cat-sel" id="cdocCategorySelect" aria-label="Filter target category" title="Filter target pills by platform family">
      <option value="all"${activeCat === 'all' ? ' selected' : ''}>Core + Active (${ALL_CODE_TARGETS.length})</option>
      ${(Object.keys(CODEGEN_CATEGORY_META) as CodegenCategory[])
        .map(
          (cat) =>
            `<option value="${cat}"${activeCat === cat ? ' selected' : ''}>${escapeHtml(CODEGEN_CATEGORY_META[cat].shortLabel)} (${ALL_CODE_TARGETS.filter((t) => getCodeTargetMeta(t).category === cat).length})</option>`
        )
        .join('')}
    </select>
  `;

  host.innerHTML = `
    <div class="cdoc-shell">
      <div class="cdoc-bar">
        <div class="cdoc-bar-left">
          ${categorySelectHtml}
          <div class="cdoc-target-group" role="tablist" aria-label="Code Document Targets">${targetPillsHtml}</div>
          <button type="button" class="btn btn-sm cdoc-multi-btn${isMultiStage ? ' active' : ''}" id="cdocMultiBtn" aria-haspopup="menu" title="Show multiple generated outputs simultaneously (Columns · Rows · Grid · 44 Targets)">
            ${renderIcon('splitView', { size: 11 })} ${isMultiStage ? `Multi (${stageTargets.length})` : 'Multi'}
          </button>
          ${!isMultiStage ? variantControlsHtml : ''}
        </div>
        <div class="cdoc-bar-right">
          <div class="stage-mode-seg compact" role="group" aria-label="Code Diff Mode">
            <button type="button" class="stage-seg-btn${state.codeDiffMode === 'off' ? ' active' : ''}" data-cdoc-diff="off" title="Full Code View with Subtle Gutter Diff Markers">Code</button>
            <button type="button" class="stage-seg-btn${state.codeDiffMode === 'inline' ? ' active' : ''}" data-cdoc-diff="inline" title="Inline Unified Diff vs HEAD">Unified</button>
            <button type="button" class="stage-seg-btn${state.codeDiffMode === 'split' ? ' active' : ''}" data-cdoc-diff="split" title="Full-Width Side-by-Side Split Diff">Split</button>
          </div>
          ${
            state.codeDiffMode !== 'off'
              ? `<button type="button" class="btn btn-sm" data-cdoc-nav="prev" title="Previous Changed Hunk"${hunkCount === 0 ? ' disabled' : ''}>↑</button>
                 <button type="button" class="btn btn-sm" data-cdoc-nav="next" title="Next Changed Hunk"${hunkCount === 0 ? ' disabled' : ''}>↓</button>`
              : ''
          }
          <button type="button" class="btn btn-sm" id="cdocExportWizardBtn" title="Open Multi-Target Export Wizard &amp; Export All ${ALL_CODE_TARGETS.length} Targets">${renderIcon('settings', { size: 11 })} Export All</button>
          <button type="button" class="btn btn-sm" id="cdocPinTabBtn" title="${isPinnedTab ? 'Opened as Document Tab in Tab Bar' : `Pin ${fileName} as a closable Document Tab in the top Tab Bar`}">
            ${renderIcon(isPinnedTab ? 'check' : 'plus', { size: 11 })} ${isPinnedTab ? 'Tab' : 'Pin Tab'}
          </button>
          <button type="button" class="btn btn-sm" id="cdocCopyBtn" title="Copy ${escapeHtml(fileName)}">${renderIcon('copy', { size: 11 })} Copy</button>
          ${
            hasChanges
              ? `<button type="button" class="btn btn-sm" id="cdocPatchBtn" title="Copy Unified Git .patch for ${escapeHtml(fileName)}">${renderIcon('gitCompare', { size: 11 })} .patch</button>`
              : ''
          }
          <button type="button" class="btn btn-sm" id="cdocDlFileBtn" title="Download ${escapeHtml(fileName)}">${renderIcon('download', { size: 11 })} File</button>
          ${
            meta.hasZip
              ? `<button type="button" class="btn btn-sm" id="cdocDlZipBtn" title="Download complete runnable ${escapeHtml(meta.label)} project (.zip)">${renderIcon('download', { size: 11 })} .zip</button>`
              : ''
          }
          <button type="button" class="btn btn-sm cdoc-agent-btn" id="cdocAgentBtn" title="Ask Agent to Explain or Review ${escapeHtml(fileName)} (Rule 11)">${renderIcon('sparkle', { size: 11 })} Explain</button>
          <button type="button" class="btn btn-sm" id="cdocBackGraphBtn" title="Return to Node Graph Editor">${renderIcon('graph', { size: 11 })} Graph</button>
        </div>
      </div>

      ${
        !isMultiStage && state.codeDiffMode === 'split' && hasChanges
          ? `<div class="cdoc-split-header">
              <span>Before · ${escapeHtml(baseline.label.split('→')[0].trim())}</span>
              <span>After · ${escapeHtml(fileName)} (${diff ? `+${diff.addedCount} −${diff.removedCount}` : ''})</span>
            </div>`
          : ''
      }

      ${
        isMultiStage
          ? `<div class="cdoc-multi-grid" id="cdocMultiGrid" data-layout="${state.codeStageLayout}" data-count="${stageTargets.length}"></div>`
          : `<div class="cdoc-scroll scroller">
              <pre class="code-pre cdoc-pre" id="codeDocOutput" tabindex="0"></pre>
            </div>`
      }

      <div class="cdoc-status-bar">
        <span class="cdoc-st-item mono"><strong>${isMultiStage ? `${stageTargets.length} Outputs (${stageTargets.map((t) => CODE_TARGET_META[t].shortLabel).join(' · ')})` : escapeHtml(fileName)}</strong></span>
        <span class="cdoc-st-sep">·</span>
        <span class="cdoc-st-item">${isMultiStage ? `Layout: ${state.codeStageLayout}` : escapeHtml(meta.runtimeLabel)}</span>
        ${
          !isMultiStage
            ? `<span class="cdoc-st-sep">·</span>
               <span class="cdoc-st-item mono">${lineCount} lines</span>`
            : ''
        }
        <span class="cdoc-st-sep">·</span>
        <span class="cdoc-st-item mono">${escapeHtml(baseline.label)}</span>
        ${
          !isMultiStage
            ? hasChanges
              ? `<span class="cdoc-st-delta"><span class="add">+${diff!.addedCount}</span> <span class="del">−${diff!.removedCount}</span> (${hunkCount} hunk${hunkCount === 1 ? '' : 's'})</span>`
              : `<span class="cdoc-st-clean">${renderIcon('checkCircle', { size: 11 })} Clean vs HEAD</span>`
            : ''
        }
        <span class="cdoc-st-hint">Shift+Click target pills to compare multiple outputs · Click any mapped line to focus node</span>
      </div>
    </div>
  `;

  let docOut: HTMLElement | null = null;
  if (isMultiStage) {
    const grid = host.querySelector<HTMLElement>('#cdocMultiGrid')!;
    for (const t of stageTargets) {
      const m = CODE_TARGET_META[t];
      const tFile = getCodeTargetFileName(t, state);
      const tDiff = diffByTarget.get(t) ?? null;
      const tile = document.createElement('section');
      tile.className = 'cdoc-tile';
      tile.dataset.cdocTile = t;
      tile.innerHTML = `
        <div class="cdoc-tile-head">
          <div class="cdoc-tile-title">
            <span class="cdoc-tile-ico">${renderIcon(m.icon, { size: 11 })}</span>
            <strong>${escapeHtml(m.label)}</strong>
            <span class="cdoc-tile-file">${escapeHtml(tFile)}</span>
            ${
              tDiff?.hasChanges
                ? `<span class="cdoc-pill-delta"><span class="add">+${tDiff.addedCount}</span><span class="del">−${tDiff.removedCount}</span></span>`
                : ''
            }
          </div>
          <div class="cdoc-tile-acts">
            <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" data-tile-copy="${t}" title="Copy ${escapeHtml(tFile)}">${renderIcon('copy', { size: 11 })}</button>
            ${m.hasZip ? `<button type="button" class="btn btn-sm" data-tile-zip="${t}" title="Download ${escapeHtml(m.label)} project ZIP">${renderIcon('download', { size: 10 })} .zip</button>` : ''}
            <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" data-tile-agent="${t}" title="Ask Agent about ${escapeHtml(tFile)}">${renderIcon('sparkle', { size: 11 })}</button>
            <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" data-tile-close="${t}" title="Hide ${escapeHtml(m.label)} from multi-output view">×</button>
          </div>
        </div>
        <div class="cdoc-tile-scroll scroller">
          <pre class="code-pre cdoc-pre cdoc-tile-pre" data-cdoc-tile-pre="${t}" tabindex="0"></pre>
        </div>
      `;
      grid.appendChild(tile);
      const tilePre = tile.querySelector<HTMLElement>('[data-cdoc-tile-pre]')!;
      const res = renderCodeArtifactIntoEl(tilePre, t, state, state.codeDiffMode, callbacks);
      tile.querySelector<HTMLButtonElement>('[data-tile-copy]')?.addEventListener('click', () => {
        void navigator.clipboard?.writeText(res.code);
        showToast(`Copied ${res.fileName}`);
      });
      tile.querySelector<HTMLButtonElement>('[data-tile-zip]')?.addEventListener('click', () => {
        callbacks?.downloadCodeTargetZip?.(t);
      });
      tile.querySelector<HTMLButtonElement>('[data-tile-agent]')?.addEventListener('click', () => {
        callbacks?.openInlineAgent?.({
          initialPrompt: res.diff?.hasChanges
            ? `/review Explain the generated ${res.fileName} diff`
            : `/explain Explain ${res.fileName}`,
          autoRun: true,
          source: `code-multi:${t}`
        });
      });
      tile.querySelector<HTMLButtonElement>('[data-tile-close]')?.addEventListener('click', () => {
        state.codeStageTargets = state.codeStageTargets.filter((x) => x !== t);
        if (!state.codeStageTargets.length) state.codeStageTargets = [state.activeCodeTarget];
        else if (state.activeCodeTarget === t) state.activeCodeTarget = state.codeStageTargets[0];
        renderCodeDocumentStage(state, callbacks);
      });
    }
  } else {
    docOut = host.querySelector<HTMLElement>('#codeDocOutput')!;
    if (state.codeDiffMode === 'inline' && diff) {
      renderInlineDiffLines(docOut, diff, target, state, fileName);
    } else if (state.codeDiffMode === 'split' && diff) {
      renderSplitDiffLines(docOut, diff, target, state, fileName);
    } else {
      renderNormalCodeLines(docOut, effectiveCode, target, state, diff);
    }
    wireContainerDelegates(docOut, target, state, callbacks);
  }

  const toggleStageTarget = (t: CodeTarget) => {
    if (state.codeStageTargets.includes(t)) {
      if (state.codeStageTargets.length > 1) {
        state.codeStageTargets = state.codeStageTargets.filter((x) => x !== t);
        if (state.activeCodeTarget === t) state.activeCodeTarget = state.codeStageTargets[0];
      }
    } else {
      state.codeStageTargets = [...state.codeStageTargets, t];
      state.activeCodeTarget = t;
    }
    if (state.codeStageTargets.length >= 4 && state.codeStageLayout === 'columns') {
      state.codeStageLayout = 'grid';
    }
    renderCodeDocumentStage(state, callbacks);
  };

  // Wire Document Bar interactions
  host.querySelector<HTMLSelectElement>('#cdocTargetSelect')?.addEventListener('change', (e) => {
    const next = (e.target as HTMLSelectElement).value as CodeTarget;
    state.codeStageTargets = [next];
    if (callbacks?.selectCodeTarget) callbacks.selectCodeTarget(next);
    else {
      state.activeCodeTarget = next;
      syncCodeDockTargetUI(state, callbacks);
      renderCodeDocumentStage(state, callbacks);
    }
  });
  host.querySelector<HTMLSelectElement>('#cdocCategorySelect')?.addEventListener('change', (e) => {
    state.codeStageCategory = (e.target as HTMLSelectElement).value || 'all';
    renderCodeDocumentStage(state, callbacks);
  });
  host.querySelector<HTMLButtonElement>('#cdocExportWizardBtn')?.addEventListener('click', () => {
    callbacks?.openExportWizard?.(target);
  });
  wireTargetOptionsControls(host, target, state, 'cdoc', () => {
    renderCodePanels(state, callbacks);
  });

  host.querySelectorAll<HTMLButtonElement>('[data-cdoc-target]').forEach((b) => {
    b.onclick = (e) => {
      const next = b.dataset.cdocTarget as CodeTarget;
      if (e.shiftKey || e.metaKey || e.ctrlKey) {
        toggleStageTarget(next);
        return;
      }
      state.codeStageTargets = [next];
      if (callbacks?.selectCodeTarget) callbacks.selectCodeTarget(next);
      else {
        state.activeCodeTarget = next;
        syncCodeDockTargetUI(state, callbacks);
        renderCodeDocumentStage(state, callbacks);
      }
    };
  });

  host.querySelector<HTMLButtonElement>('#cdocMultiBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const anchor = e.currentTarget as HTMLElement;
    const curSet = new Set(state.codeStageTargets);
    const items: StudioContextMenuEntry[] = [
      { kind: 'heading', label: `Platform Stack Presets (${state.codeStageTargets.length} visible)`, filterGroup: 'stacks' },
      {
        id: 'cdoc_m_all5',
        icon: '⊞',
        label: '5 Core Outputs',
        meta: 'Lean · HTML · React · Uno · Ferro',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageTargets = [...CORE_CODE_TARGETS];
          state.codeStageLayout = 'grid';
          renderCodeDocumentStage(state, callbacks);
        }
      },
      {
        id: 'cdoc_m_dotnet',
        icon: '⊞',
        label: 'Microsoft .NET Suite',
        meta: 'WinUI · WPF · WinForms · MAUI',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageTargets = ['winui', 'wpf', 'winforms', 'maui'];
          state.codeStageLayout = 'grid';
          renderCodeDocumentStage(state, callbacks);
        }
      },
      {
        id: 'cdoc_m_mobile',
        icon: '⊞',
        label: 'Mobile Suite',
        meta: 'Flutter · SwiftUI · Kotlin · RN',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageTargets = ['flutter', 'swiftui', 'android_kotlin', 'react_native'];
          state.codeStageLayout = 'grid';
          renderCodeDocumentStage(state, callbacks);
        }
      },
      {
        id: 'cdoc_m_web_frameworks',
        icon: '⊞',
        label: 'Modern Web',
        meta: 'Vue · Angular · Svelte · Solid · Next',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageTargets = ['vue', 'angular', 'svelte', 'solid', 'nextjs'];
          state.codeStageLayout = 'grid';
          renderCodeDocumentStage(state, callbacks);
        }
      },
      {
        id: 'cdoc_m_tui',
        icon: '⊞',
        label: 'Terminal UI (TUI)',
        meta: 'Ratatui · Bubble Tea · Textual · Ink',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageTargets = ['ratatui', 'bubbletea', 'textual', 'ink'];
          state.codeStageLayout = 'grid';
          renderCodeDocumentStage(state, callbacks);
        }
      },
      {
        id: 'cdoc_m_native',
        icon: '⊞',
        label: 'Native OS',
        meta: 'Win32 · MFC · AppKit · Qt 6 · GTK 4',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageTargets = ['win32', 'mfc', 'appkit', 'qt', 'gtk'];
          state.codeStageLayout = 'grid';
          renderCodeDocumentStage(state, callbacks);
        }
      },
      {
        id: 'cdoc_m_systems',
        icon: '◫',
        label: 'Systems, LLVM IR & Mainframe',
        meta: 'LLVM IR · Win32 ASM · COBOL · Fortran',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageTargets = ['llvm_ir', 'win32_asm', 'cobol', 'fortran'];
          state.codeStageLayout = 'columns';
          renderCodeDocumentStage(state, callbacks);
        }
      },
      {
        id: 'cdoc_m_web',
        icon: '◫',
        label: 'Web & Flash',
        meta: 'Lean · React · HTML · Flash AS3',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageTargets = ['lean', 'tsx', 'html', 'flash'];
          state.codeStageLayout = 'grid';
          renderCodeDocumentStage(state, callbacks);
        }
      },
      {
        id: 'cdoc_m_single',
        icon: '□',
        label: 'Single Output View',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageTargets = [state.activeCodeTarget];
          renderCodeDocumentStage(state, callbacks);
        }
      },
      { kind: 'separator', filterGroup: 'stacks' },
      { kind: 'heading', label: 'Multi-Output Layout', filterGroup: 'stacks' },
      {
        id: 'cdoc_l_cols',
        icon: '◫',
        label: 'Side-by-Side Columns',
        checked: state.codeStageLayout === 'columns',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageLayout = 'columns';
          renderCodeDocumentStage(state, callbacks);
        }
      },
      {
        id: 'cdoc_l_rows',
        icon: '⬓',
        label: 'Stacked Rows',
        checked: state.codeStageLayout === 'rows',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageLayout = 'rows';
          renderCodeDocumentStage(state, callbacks);
        }
      },
      {
        id: 'cdoc_l_grid',
        icon: '⊞',
        label: 'Auto Tile Grid (2×2 / 3×2)',
        checked: state.codeStageLayout === 'grid',
        filterGroup: 'stacks',
        onSelect: () => {
          state.codeStageLayout = 'grid';
          renderCodeDocumentStage(state, callbacks);
        }
      },
      {
        id: 'cdoc_m_tree',
        icon: '⤢',
        label: 'Open 5 Core Outputs as Split Panes',
        filterGroup: 'stacks',
        onSelect: () => {
          window.dispatchEvent(new CustomEvent('leanui:open-all-outputs-split'));
        }
      },
      ...buildCategorizedCodeTargetMenuEntries(state, {
        idPrefix: 'cdoc_m_tog',
        isChecked: (t) => curSet.has(t),
        onSelect: (t) => toggleStageTarget(t)
      })
    ];
    openAnchoredToolbarMenu(anchor, items, 'cdoc-multi-menu', {
      searchable: true,
      searchPlaceholder: `Filter stacks or ${ALL_CODE_TARGETS.length} targets…`,
      defaultFilterTab: 'stacks',
      filterTabs: [
        { id: 'stacks', label: 'Stacks & Layout' },
        { id: 'all', label: 'Pick Targets', count: ALL_CODE_TARGETS.length }
      ]
    });
  });

  host.querySelector<HTMLSelectElement>('#cdocUnoModeSel')?.addEventListener('change', (e) => {
    state.unoMode = (e.target as HTMLSelectElement).value as 'reactor' | 'mvvm_xaml';
    const dockSel = document.getElementById('unoModeSelect') as HTMLSelectElement | null;
    if (dockSel) dockSel.value = state.unoMode;
    clearCodeBaselineCache();
    renderCodePanels(state, callbacks);
  });
  host.querySelectorAll<HTMLButtonElement>('[data-cdoc-uno-art]').forEach((b) => {
    b.onclick = () => {
      state.unoMvvmArtifact = b.dataset.cdocUnoArt as UnoMvvmArtifact;
      clearCodeBaselineCache();
      renderCodePanels(state, callbacks);
    };
  });
  host.querySelector<HTMLSelectElement>('#cdocFerroSyntaxSel')?.addEventListener('change', (e) => {
    state.ferroSyntax = (e.target as HTMLSelectElement).value as FerroUISyntax;
    const dockSel = document.getElementById('ferroSyntaxSelect') as HTMLSelectElement | null;
    if (dockSel) dockSel.value = state.ferroSyntax;
    clearCodeBaselineCache();
    renderCodePanels(state, callbacks);
  });
  host.querySelectorAll<HTMLButtonElement>('[data-cdoc-ferro-art]').forEach((b) => {
    b.onclick = () => {
      state.ferroMvvmArtifact = b.dataset.cdocFerroArt as FerroUIMvvmArtifact;
      clearCodeBaselineCache();
      renderCodePanels(state, callbacks);
    };
  });

  host.querySelectorAll<HTMLButtonElement>('[data-cdoc-diff]').forEach((b) => {
    b.onclick = () => {
      state.codeDiffMode = (b.dataset.cdocDiff as 'off' | 'inline' | 'split') || 'off';
      renderCodePanels(state, callbacks);
      callbacks?.renderScm?.();
    };
  });

  host.querySelectorAll<HTMLButtonElement>('[data-cdoc-nav]').forEach((b) => {
    b.onclick = () => {
      if (!docOut) return;
      const hunks = Array.from(docOut.querySelectorAll<HTMLElement>('[data-diff-hunk-idx]'));
      if (!hunks.length) return;
      const cur = hunkCursorByTarget.get(target) ?? -1;
      const dir = b.dataset.cdocNav === 'prev' ? -1 : 1;
      const nextIdx = (cur + dir + hunks.length) % hunks.length;
      hunkCursorByTarget.set(target, nextIdx);
      hunks.forEach((h, i) => h.classList.toggle('is-active-hunk', i === nextIdx));
      hunks[nextIdx].scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
  });

  host.querySelector<HTMLButtonElement>('#cdocPinTabBtn')?.addEventListener('click', () => {
    callbacks?.openCodeDocumentTab?.(target);
  });

  host.querySelector<HTMLButtonElement>('#cdocCopyBtn')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(effectiveCode);
    showToast(`Copied ${fileName}`);
  });

  host.querySelector<HTMLButtonElement>('#cdocPatchBtn')?.addEventListener('click', () => {
    if (baseCode === null) return;
    const patch = formatUnifiedPatch(fileName, baseCode, effectiveCode);
    if (!patch) return;
    void navigator.clipboard?.writeText(patch);
    showToast(`Copied unified .patch for ${fileName}`);
  });

  host.querySelector<HTMLButtonElement>('#cdocDlFileBtn')?.addEventListener('click', () => {
    callbacks?.downloadCodeTargetFile?.(target);
  });

  host.querySelector<HTMLButtonElement>('#cdocDlZipBtn')?.addEventListener('click', () => {
    callbacks?.downloadCodeTargetZip?.(target);
  });

  host.querySelector<HTMLButtonElement>('#cdocAgentBtn')?.addEventListener('click', () => {
    callbacks?.openInlineAgent?.({
      initialPrompt: hasChanges
        ? `/review Explain the generated ${fileName} code diff`
        : `/explain Explain the generated ${fileName} architecture and proofs`,
      autoRun: true,
      source: `code-doc:${target}`
    });
  });

  host.querySelector<HTMLButtonElement>('#cdocBackGraphBtn')?.addEventListener('click', () => {
    callbacks?.setCenterStageMode('graph');
  });
}

export function highlightAndScrollCodeLine(
  state: StudioState,
  target: CodeTarget,
  line: number
): void {
  state.debug.highlightedCode = { target, line };
  const containers: Array<HTMLElement | null> = [document.getElementById(OUTPUT_IDS[target])];
  if (state.centerStageMode === 'code' && state.activeCodeTarget === target) {
    containers.push(document.getElementById('codeDocOutput'));
  }
  for (const container of containers) {
    if (!container) continue;
    container.querySelectorAll('.code-line-active').forEach((el) => el.classList.remove('code-line-active'));
    const row = container.querySelector<HTMLElement>(`.code-line[data-code-line="${line}"]`);
    if (row) {
      row.classList.add('code-line-active');
      row.scrollIntoView({ block: 'center', inline: 'start', behavior: 'smooth' });
      const scroller = container.closest<HTMLElement>('.code-scroll, .cdoc-scroll');
      if (scroller) scroller.scrollLeft = 0;
    }
  }
}

export function syncCodeHighlights(state: StudioState): void {
  const selectedId = getPrimarySelectedNodeId(state);
  const containers: Array<HTMLElement | null> = [
    ...ALL_CODE_TARGETS.map((mode) => document.getElementById(OUTPUT_IDS[mode])),
    document.getElementById('codeDocOutput'),
    ...Array.from(document.querySelectorAll<HTMLElement>('[data-cdoc-tile-pre], [data-doc-split-code]'))
  ];
  for (const container of containers) {
    if (!container) continue;
    container.querySelectorAll<HTMLElement>('.code-line').forEach((row) => {
      const nid = row.dataset.codeNode;
      const isLinked = Boolean(nid && selectedId && nid === selectedId);
      const hasBp = Boolean(nid && state.debug.breakpoints.has(nid));
      row.classList.toggle('code-line-linked', isLinked);
      row.classList.toggle('code-line-bp', hasBp);
      row.querySelector('.line-num')?.classList.toggle('has-bp', hasBp);
    });
  }
}

export function renderCodeArtifactIntoEl(
  containerEl: HTMLElement,
  target: CodeTarget,
  state: StudioState,
  diffMode: 'off' | 'inline' | 'split',
  callbacks?: StudioCallbacks
): { fileName: string; code: string; baseCode: string | null; diff: LineDiffResult | null; baselineLabel: string } {
  const baseline = resolveCodeBaseline(state);
  const fileName = getCodeTargetFileName(target, state);
  const effectiveCode = baseline.targetOverrideGraph
    ? generateTargetArtifact(baseline.targetOverrideGraph, target, state)
    : getGeneratedCodeForTarget(target, state);
  if (!CORE_CODE_TARGETS.includes(target)) {
    indexExtraTargetLines(state.debug.sourceMap, target, state.nodes, effectiveCode);
  }
  const baseCode = getBaselineCodeForTarget(target, baseline, state);
  const diff = baseCode !== null ? computeLineDiff(baseCode, effectiveCode) : null;

  if (diffMode === 'inline' && diff) {
    renderInlineDiffLines(containerEl, diff, target, state, fileName);
  } else if (diffMode === 'split' && diff) {
    renderSplitDiffLines(containerEl, diff, target, state, fileName);
  } else {
    renderNormalCodeLines(containerEl, effectiveCode, target, state, diff);
  }
  wireContainerDelegates(containerEl, target, state, callbacks);
  return { fileName, code: effectiveCode, baseCode, diff, baselineLabel: baseline.label };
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
  const unoOpts = getCodeTargetOptions('uno', state);
  state.generatedUno = defaultCodegenRegistry.generateSingle('uno_reactor', graph, unoOpts);
  const ferroOpts = getCodeTargetOptions('ferro', state);
  state.generatedFerro = defaultCodegenRegistry.generateSingle('ferroui', graph, ferroOpts);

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

  getRequiredEl('leanFileName').textContent = getCodeTargetFileName('lean', state);
  getRequiredEl('htmlFileName').textContent = getCodeTargetFileName('html', state);
  getRequiredEl('tsxFileName').textContent = getCodeTargetFileName('tsx', state);

  const unoFileEl = document.getElementById('unoFileName');
  if (unoFileEl) unoFileEl.textContent = getCodeTargetFileName('uno', state);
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
      state.unoMode === 'mvvm_xaml' && state.unoMvvmArtifact === 'xaml'
        ? 'Copy XAML'
        : unoOpts.language === 'vbnet'
          ? 'Copy VB.NET'
          : 'Copy C#';
  }

  const ferroFileEl = document.getElementById('ferroFileName');
  if (ferroFileEl) ferroFileEl.textContent = getCodeTargetFileName('ferro', state);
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
  const diffByTarget = new Map<CodeTarget, LineDiffResult | null>();

  diffByTarget.set('lean', renderCodeTargetPanel(getRequiredEl('leanCodeOutput'), state.generatedLean, 'lean', baseline, state, callbacks));
  diffByTarget.set('html', renderCodeTargetPanel(getRequiredEl('htmlCodeOutput'), state.generatedHtml, 'html', baseline, state, callbacks));
  diffByTarget.set('tsx', renderCodeTargetPanel(getRequiredEl('tsxCodeOutput'), state.generatedTsx, 'tsx', baseline, state, callbacks));
  const unoOut = document.getElementById('unoCodeOutput');
  if (unoOut) diffByTarget.set('uno', renderCodeTargetPanel(unoOut, state.generatedUno, 'uno', baseline, state, callbacks));
  const ferroOut = document.getElementById('ferroCodeOutput');
  if (ferroOut) diffByTarget.set('ferro', renderCodeTargetPanel(ferroOut, state.generatedFerro, 'ferro', baseline, state, callbacks));

  syncCodeDockTargetUI(state, callbacks, diffByTarget);

  // Sync open Code Document Tabs' titles when appTitle or Uno/FerroUI artifact changes
  let tabTitleChanged = false;
  for (const t of state.openTabs) {
    if (t.kind === 'code' && t.codeTarget) {
      const nextTitle = getCodeTargetFileName(t.codeTarget, state);
      if (t.title !== nextTitle) {
        t.title = nextTitle;
        tabTitleChanged = true;
      }
    }
  }
  if (tabTitleChanged) {
    window.dispatchEvent(new CustomEvent('leanui:refresh-doc-tabs'));
  }

  // Re-render full-space Code Document Stage live if currently visible!
  if (state.centerStageMode === 'code') {
    renderCodeDocumentStage(state, callbacks);
  }
}
