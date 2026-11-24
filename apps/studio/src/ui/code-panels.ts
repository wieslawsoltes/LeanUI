import {
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  highlightHtmlLine,
  highlightLeanLine,
  highlightTsxLine
} from '@leanui/codegen';
import { sanitizeIdent } from '@leanui/core';
import { toSpecGraph, type StudioState } from '../state.js';
import { getRequiredEl } from './dom.js';

function renderCodeLines(containerEl: HTMLElement, code: string, mode: 'lean' | 'html' | 'tsx'): void {
  const lines = code.split('\n');
  const html = lines
    .map((line, i) => {
      const highlighted =
        mode === 'lean'
          ? highlightLeanLine(line)
          : mode === 'html'
            ? highlightHtmlLine(line)
            : highlightTsxLine(line);
      return `<div class="code-line"><span class="line-num">${i + 1}</span><span class="line-code">${highlighted || ' '}</span></div>`;
    })
    .join('');
  containerEl.innerHTML = html;
}

export function renderCodePanels(state: StudioState): void {
  const graph = toSpecGraph(state);
  const nextLean = generateLeanSpec(graph, { importLeanUI: true });
  const nextLeanStandalone = generateLeanSpec(graph, { importLeanUI: false });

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

  const appName = sanitizeIdent(state.appTitle || 'GeneratedApp', 'GeneratedApp');
  getRequiredEl('leanFileName').textContent = `${appName}.lean`;
  getRequiredEl('htmlFileName').textContent = `${appName}.html`;
  getRequiredEl('tsxFileName').textContent = `${appName}.tsx`;
  getRequiredEl('previewUrlLabel').textContent = `leanui://${appName}.html`;

  renderCodeLines(getRequiredEl('leanCodeOutput'), state.generatedLean, 'lean');
  renderCodeLines(getRequiredEl('htmlCodeOutput'), state.generatedHtml, 'html');
  renderCodeLines(getRequiredEl('tsxCodeOutput'), state.generatedTsx, 'tsx');
}
