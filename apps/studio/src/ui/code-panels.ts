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
import { escapeHtml, sanitizeIdent } from '@leanui/core';
import {
  getActiveContextResourceBundle,
  getPrimarySelectedNodeId,
  toRuntimeGraph,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { getRequiredEl } from './dom.js';
import { buildSourceMapIndex, type CodeTarget } from './source-map.js';

const OUTPUT_IDS: Record<CodeTarget, string> = {
  lean: 'leanCodeOutput',
  html: 'htmlCodeOutput',
  tsx: 'tsxCodeOutput',
  uno: 'unoCodeOutput',
  ferro: 'ferroCodeOutput'
};

function renderCodeLines(
  containerEl: HTMLElement,
  code: string,
  mode: CodeTarget,
  state: StudioState,
  callbacks?: StudioCallbacks
): void {
  const lines = code.split('\n');
  const lineMap = state.debug.sourceMap?.lineToNode[mode];
  const selectedId = getPrimarySelectedNodeId(state);
  const activeHl = state.debug.highlightedCode;

  const html = lines
    .map((line, i) => {
      const ln = i + 1;
      const binding = lineMap?.get(ln);
      const isUnoXaml = mode === 'uno' && state.unoMode === 'mvvm_xaml' && state.unoMvvmArtifact === 'xaml';
      const isFerroXaml = mode === 'ferro' && state.ferroSyntax === 'mvvm_xaml' && state.ferroMvvmArtifact === 'xaml';
      const highlighted =
        mode === 'lean'
          ? highlightLeanLine(line)
          : mode === 'html'
            ? highlightHtmlLine(line)
            : isUnoXaml || isFerroXaml
              ? highlightXamlLine(line)
              : mode === 'uno'
                ? highlightCSharpLine(line)
                : mode === 'ferro'
                  ? highlightRustLine(line)
                  : highlightTsxLine(line);
      const isJumpTarget = activeHl && activeHl.target === mode && activeHl.line === ln;
      const isLinked = Boolean(binding && selectedId && binding.nodeId === selectedId);
      const hasBp = Boolean(binding && state.debug.breakpoints.has(binding.nodeId));
      const cls = [
        'code-line',
        binding ? 'code-line-mappable' : '',
        isLinked ? 'code-line-linked' : '',
        isJumpTarget ? 'code-line-active' : '',
        hasBp ? 'code-line-bp' : ''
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

  containerEl.innerHTML = html;

  if (!callbacks) return;

  // Bind delegated click handlers once per container
  if (!containerEl.dataset.debugWired) {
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

  renderCodeLines(getRequiredEl('leanCodeOutput'), state.generatedLean, 'lean', state, callbacks);
  renderCodeLines(getRequiredEl('htmlCodeOutput'), state.generatedHtml, 'html', state, callbacks);
  renderCodeLines(getRequiredEl('tsxCodeOutput'), state.generatedTsx, 'tsx', state, callbacks);
  const unoOut = document.getElementById('unoCodeOutput');
  if (unoOut) renderCodeLines(unoOut, state.generatedUno, 'uno', state, callbacks);
  const ferroOut = document.getElementById('ferroCodeOutput');
  if (ferroOut) renderCodeLines(ferroOut, state.generatedFerro, 'ferro', state, callbacks);
}
