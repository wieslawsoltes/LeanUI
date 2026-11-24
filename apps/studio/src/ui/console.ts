import { escapeHtml } from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { getRequiredEl } from './dom.js';

export function renderVerificationUI(state: StudioState, callbacks: StudioCallbacks): void {
  const errors = state.diagnostics.filter((d) => d.severity === 'error');
  const warnings = state.diagnostics.filter((d) => d.severity === 'warning');

  const pill = getRequiredEl('verifyStatusPill');
  const pillText = getRequiredEl('verifyPillText');
  if (errors.length === 0) {
    pill.className = 'verify-pill ok';
    pillText.textContent =
      warnings.length > 0 ? `✓ Verified (0 errors, ${warnings.length} warn)` : '✓ Verified (0 errors)';
  } else {
    pill.className = 'verify-pill err';
    pillText.textContent = `✗ ${errors.length} Type/Spec Error${errors.length === 1 ? '' : 's'}`;
  }

  const counts = getRequiredEl('diagCounts');
  counts.innerHTML = `
    ${errors.length ? `<span class="count-err">✗ ${errors.length} error${errors.length === 1 ? '' : 's'}</span>` : `<span class="count-ok">✓ 0 errors</span>`}
    ${warnings.length ? `<span class="count-warn">⚠ ${warnings.length} warning${warnings.length === 1 ? '' : 's'}</span>` : ''}
  `;

  const body = getRequiredEl('consoleBody');
  body.innerHTML = state.diagnostics
    .map((d, idx) => {
      const icon = d.severity === 'error' ? '✗' : d.severity === 'warning' ? '⚠' : '✓';
      return `
        <div class="diag-row ${d.severity}" data-diag-idx="${idx}">
          <span class="diag-tag">${icon} [${escapeHtml(d.code)}]</span>
          <span>${escapeHtml(d.message)}</span>
        </div>
      `;
    })
    .join('');

  body.querySelectorAll<HTMLElement>('.diag-row').forEach((row) => {
    row.addEventListener('click', () => {
      const d = state.diagnostics[Number(row.dataset.diagIdx)];
      if (!d) return;
      if (d.edgeId) {
        state.selectedEdgeId = d.edgeId;
        state.selectedNodeId = null;
        callbacks.renderInspector();
        callbacks.renderNodes();
      } else if (d.nodeId) {
        callbacks.selectNode(d.nodeId);
      }
    });
  });
}
