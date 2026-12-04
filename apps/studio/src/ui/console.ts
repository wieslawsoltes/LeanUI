import { escapeHtml } from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { showStudioContextMenu, type StudioContextMenuEntry } from './context-menu.js';
import { getRequiredEl, showToast } from './dom.js';
import { renderIcon } from './icons.js';
import { openKeyboardShortcutsModal } from './keybindings.js';

export function renderVerificationUI(state: StudioState, callbacks: StudioCallbacks): void {
  const staticErrors = state.diagnostics.filter((d) => d.severity === 'error');
  const staticWarnings = state.diagnostics.filter((d) => d.severity === 'warning');
  const leanErrors = state.leanProof.diagnostics.filter((d) => d.severity === 'error');
  const leanWarnings = state.leanProof.diagnostics.filter((d) => d.severity === 'warning');

  const totalErrors = staticErrors.length + leanErrors.length;
  const totalWarnings = staticWarnings.length + leanWarnings.length;

  const backendSelect = document.getElementById('leanBackendSelect') as HTMLSelectElement | null;
  if (backendSelect) {
    backendSelect.value = state.leanProof.backend;
    const wasmOpt = backendSelect.querySelector<HTMLOptionElement>('option[value="wasm"]');
    const nativeOpt = backendSelect.querySelector<HTMLOptionElement>('option[value="native"]');
    if (wasmOpt) wasmOpt.textContent = state.leanProof.wasmAvailable ? 'WASM (Browser)' : 'WASM (no assets)';
    if (nativeOpt) nativeOpt.textContent = state.leanProof.nativeAvailable ? 'Native (Local)' : 'Native (offline)';
  }

  const backendLabel = state.leanProof.backend === 'wasm' ? 'Lean 4 WASM' : 'Lean 4 Native';
  const activeAvailable =
    state.leanProof.backend === 'wasm' ? state.leanProof.wasmAvailable : state.leanProof.nativeAvailable;

  // Update real Lean 4 kernel badge & button
  const kernelBadge = getRequiredEl('leanKernelBadge');
  const proveBtn = getRequiredEl<HTMLButtonElement>('proveLeanBtn');
  const proveBtnText = getRequiredEl('proveLeanBtnText');

  if (!activeAvailable) {
    kernelBadge.className = 'lean-kernel-badge';
    kernelBadge.textContent = `${backendLabel}: offline`;
    proveBtn.disabled = false;
    proveBtnText.textContent = 'λ Prove';
  } else if (state.leanProof.status === 'running') {
    kernelBadge.className = 'lean-kernel-badge running';
    kernelBadge.textContent = state.leanProof.progress
      ? `${backendLabel}: ${state.leanProof.progress}`
      : `${backendLabel}: proving…`;
    proveBtn.disabled = true;
    proveBtnText.textContent = 'λ Proving…';
  } else if (state.leanProof.status === 'proved') {
    kernelBadge.className = 'lean-kernel-badge proved';
    kernelBadge.textContent = `✓ ${backendLabel} Proved (${state.leanProof.durationMs ?? 0}ms)`;
    proveBtn.disabled = false;
    proveBtnText.textContent = 'λ Re-Prove';
  } else if (state.leanProof.status === 'failed') {
    kernelBadge.className = 'lean-kernel-badge failed';
    kernelBadge.textContent = `✗ ${backendLabel} Failed (${leanErrors.length} err)`;
    proveBtn.disabled = false;
    proveBtnText.textContent = 'λ Prove';
  } else {
    kernelBadge.className = 'lean-kernel-badge';
    kernelBadge.textContent = `${backendLabel} ready`;
    proveBtn.disabled = false;
    proveBtnText.textContent = 'λ Prove';
  }

  // Top Verification Pill
  const pill = getRequiredEl('verifyStatusPill');
  const pillText = getRequiredEl('verifyPillText');
  if (totalErrors === 0) {
    pill.className = 'verify-pill ok';
    if (state.leanProof.status === 'proved') {
      pillText.textContent = `Proved (${state.leanProof.durationMs ?? 0}ms)`;
    } else {
      pillText.textContent =
        totalWarnings > 0 ? `Verified (${totalWarnings} warn)` : 'Verified (0 err)';
    }
  } else {
    pill.className = 'verify-pill err';
    pillText.textContent = `${totalErrors} Error${totalErrors === 1 ? '' : 's'}`;
  }

  const counts = getRequiredEl('diagCounts');
  counts.innerHTML = `
    ${totalErrors ? `<span class="count-err">✗ ${totalErrors} error${totalErrors === 1 ? '' : 's'}</span>` : `<span class="count-ok">✓ 0 errors</span>`}
    ${totalWarnings ? `<span class="count-warn">⚠ ${totalWarnings} warning${totalWarnings === 1 ? '' : 's'}</span>` : ''}
  `;

  const leanRows: string[] = [];
  if (state.leanProof.status === 'running' && state.leanProof.progress) {
    leanRows.push(`
      <div class="diag-row info">
        <span class="diag-tag">⏳ [${backendLabel.toUpperCase()}]</span>
        <span>${escapeHtml(state.leanProof.progress)}</span>
      </div>
    `);
  }
  if (state.leanProof.status === 'proved') {
    leanRows.push(`
      <div class="diag-row info">
        <span class="diag-tag">✓ [${backendLabel.toUpperCase()} KERNEL]</span>
        <span>Machine-checked by ${escapeHtml(state.leanProof.leanVersion || backendLabel)} in ${state.leanProof.durationMs ?? 0}ms — init_preserves_inv &amp; step_preserves_inv proved (0 errors, ${leanWarnings.length} warnings)</span>
      </div>
    `);
  }
  state.leanProof.diagnostics.forEach((d) => {
    const sevClass = d.severity === 'error' ? 'error' : d.severity === 'warning' ? 'warning' : 'info';
    const icon = renderIcon(d.severity === 'error' ? 'errorCircle' : d.severity === 'warning' ? 'alertTriangle' : 'infoCircle', { size: 12 });
    leanRows.push(`
      <div class="diag-row ${sevClass}">
        <span class="diag-tag" style="display:inline-flex;align-items:center;gap:4px">${icon} [LEAN4 L${d.line}:${d.column}]</span>
        <span>${escapeHtml(d.message)}</span>
      </div>
    `);
  });

  const staticRows = state.diagnostics.map((d, idx) => {
    const icon = renderIcon(d.severity === 'error' ? 'errorCircle' : d.severity === 'warning' ? 'alertTriangle' : 'checkCircle', { size: 12 });
    const fixBtn =
      d.severity === 'error' || d.severity === 'warning'
        ? `<button type="button" class="diag-fix-btn" data-diag-fix="${idx}" title="Fix diagnostic [${escapeHtml(d.code)}] with Agent">${renderIcon('sparkle', { size: 10 })} Fix</button>`
        : '';
    return `
      <div class="diag-row ${d.severity}" data-diag-idx="${idx}">
        <span class="diag-tag" style="display:inline-flex;align-items:center;gap:4px">${icon} [${escapeHtml(d.code)}]</span>
        <span>${escapeHtml(d.message)}</span>
        ${fixBtn}
      </div>
    `;
  });

  const slnVer = state.solutionVerification;
  const slnSummaryRows: string[] = [];
  if (slnVer) {
    slnSummaryRows.push(`
      <div class="diag-row ${slnVer.errorCount === 0 ? 'info' : 'error'}">
        <span class="diag-tag">${slnVer.errorCount === 0 ? '✓' : '✗'} [SOLUTION]</span>
        <span>${slnVer.verifiedModuleCount.toLocaleString()}/${slnVer.totalModuleCount.toLocaleString()} modules verified across ${state.solution.projects.length} projects (${slnVer.errorCount} err, ${slnVer.warningCount} warn • ${slnVer.durationMs}ms)</span>
      </div>
    `);
    slnVer.diagnostics
      .filter((d) => d.severity === 'error' && d.moduleId !== state.activeModuleId)
      .slice(0, 10)
      .forEach((d) => {
        slnSummaryRows.push(`
          <div class="diag-row error" data-sln-mod="${escapeHtml(d.moduleId || '')}">
            <span class="diag-tag">✗ [${escapeHtml(d.moduleName || d.code)}]</span>
            <span>${escapeHtml(d.message)}</span>
          </div>
        `);
      });
  }

  const body = getRequiredEl('consoleBody');
  body.innerHTML = [...leanRows, ...slnSummaryRows, ...staticRows].join('');

  body.querySelectorAll<HTMLElement>('[data-sln-mod]').forEach((row) => {
    row.addEventListener('click', () => {
      if (row.dataset.slnMod) callbacks.openModuleTab(row.dataset.slnMod);
    });
  });

  body.querySelectorAll<HTMLButtonElement>('[data-diag-fix]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const d = state.diagnostics[Number(btn.dataset.diagFix)];
      if (!d) return;
      callbacks.openInlineAgent?.({
        initialPrompt: `/fix [${d.code}] ${d.message}`,
        autoRun: true,
        focusNodeIds: d.nodeId ? [d.nodeId] : undefined,
        source: 'console-diagnostic'
      });
    });
  });

  body.querySelectorAll<HTMLElement>('.diag-row[data-diag-idx]').forEach((row) => {
    row.addEventListener('click', () => {
      const d = state.diagnostics[Number(row.dataset.diagIdx)];
      if (!d) return;
      if (d.edgeId) {
        state.selectedEdgeId = d.edgeId;
        state.selectedNodeIds.clear();
        callbacks.renderInspector();
        callbacks.renderNodes();
      } else if (d.nodeId) {
        callbacks.selectNode(d.nodeId);
      }
    });
    row.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const d = state.diagnostics[Number(row.dataset.diagIdx)];
      if (!d) return;
      const entries: StudioContextMenuEntry[] = [
        { kind: 'heading', label: `Diagnostic [${d.code}]` }
      ];
      if (d.nodeId) {
        const nid = d.nodeId;
        entries.push(
          {
            id: 'diag_jump_graph',
            icon: '◆',
            label: 'Focus Node in Graph',
            tone: 'accent',
            onSelect: () => {
              callbacks.setCenterStageMode('graph');
              callbacks.focusNodeEverywhere(nid, { pan: true, focusInspector: true });
            }
          },
          {
            id: 'diag_jump_design',
            icon: '🎨',
            label: 'Open Node in Design Mode',
            onSelect: () => {
              callbacks.selectNode(nid);
              callbacks.setCenterStageMode('design');
            }
          }
        );
      }
      entries.push(
        {
          id: 'diag_copy',
          icon: '📋',
          label: 'Copy Diagnostic Message',
          onSelect: () => {
            void navigator.clipboard?.writeText(`[${d.code}] ${d.message}`);
            showToast('Copied diagnostic message');
          }
        },
        { kind: 'separator' },
        {
          id: 'diag_verify_sln',
          icon: '✓',
          label: 'Verify Entire Solution',
          onSelect: () => callbacks.verifyEntireSolution()
        },
        {
          id: 'diag_prove',
          icon: 'λ',
          label: 'Run Real Lean 4 Prove',
          shortcut: '⌘⇧L',
          onSelect: () => document.getElementById('proveLeanBtn')?.click()
        },
        {
          id: 'diag_help',
          icon: '⌨',
          label: 'Keyboard Shortcuts & Help',
          shortcut: '?',
          onSelect: () => openKeyboardShortcutsModal()
        }
      );
      showStudioContextMenu(e.clientX, e.clientY, entries, { scope: 'console-diagnostic' });
    });
  });

  if (!body.dataset.ctxBound) {
    body.dataset.ctxBound = '1';
    body.addEventListener('contextmenu', (e) => {
      if ((e.target as HTMLElement).closest('.diag-row[data-diag-idx]')) return;
      e.preventDefault();
      showStudioContextMenu(
        e.clientX,
        e.clientY,
        [
          { kind: 'heading', label: 'Verification Console' },
          {
            id: 'cons_prove',
            icon: 'λ',
            label: 'Run Real Lean 4 Verification',
            shortcut: '⌘⇧L',
            tone: 'accent',
            onSelect: () => document.getElementById('proveLeanBtn')?.click()
          },
          {
            id: 'cons_verify_sln',
            icon: '✓',
            label: 'Verify Entire Solution',
            onSelect: () => callbacks.verifyEntireSolution()
          },
          {
            id: 'cons_copy_all',
            icon: '📋',
            label: 'Copy All Console Output',
            onSelect: () => {
              void navigator.clipboard?.writeText(body.innerText || '');
              showToast('Copied console diagnostics');
            }
          },
          { kind: 'separator' },
          {
            id: 'cons_help',
            icon: '⌨',
            label: 'Keyboard Shortcuts & Help',
            shortcut: '?',
            onSelect: () => openKeyboardShortcutsModal()
          }
        ],
        { scope: 'console' }
      );
    });
  }
}
