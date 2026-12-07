import {
  CODEGEN_CATEGORY_META,
  defaultCodegenRegistry,
  highlightCodeLine,
  type CodegenCategory,
  type CodegenTargetConfigMap
} from '@leanui/codegen';
import { auditGraphFeatureCoverage, escapeHtml, sanitizeIdent } from '@leanui/core';
import { toRuntimeGraph, type StudioCallbacks, type StudioState } from '../state.js';
import {
  ALL_CODE_TARGETS,
  fromRegistryTargetId,
  getCodeTargetMeta,
  getCodeTargetOptions,
  renderCodePanels,
  setCodeTargetOption,
  toRegistryTargetId
} from './code-panels.js';
import { showToast } from './dom.js';
import { renderIcon } from './icons.js';
import type { CodeTarget } from './source-map.js';

function triggerBinaryDownload(bytes: Uint8Array, filename: string, mime = 'application/zip'): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function guessLangForFile(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.lean')) return 'lean';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.css') || lower.endsWith('.tcss')) return 'css';
  if (lower.endsWith('.vue')) return 'vue';
  if (lower.endsWith('.svelte')) return 'svelte';
  if (lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.cjs')) return 'javascript';
  if (lower.endsWith('.tsx') || lower.endsWith('.ts')) return 'tsx';
  if (lower.endsWith('.cs')) return 'csharp';
  if (lower.endsWith('.vb') || lower.endsWith('.frm') || lower.endsWith('.bas') || lower.endsWith('.cls')) return 'vbnet';
  if (lower.endsWith('.pas') || lower.endsWith('.dpr') || lower.endsWith('.lpr') || lower.endsWith('.dfm') || lower.endsWith('.fmx') || lower.endsWith('.lfm')) return 'pascal';
  if (lower.endsWith('.tcl')) return 'tcl';
  if (lower.endsWith('.dart')) return 'dart';
  if (lower.endsWith('.go')) return 'go';
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.osp') || lower.endsWith('.ospml')) return 'osprey';
  if (lower.endsWith('.rs')) return 'rust';
  if (
    lower.endsWith('.xaml') ||
    lower.endsWith('.xml') ||
    lower.endsWith('.csproj') ||
    lower.endsWith('.vbproj') ||
    lower.endsWith('.dproj') ||
    lower.endsWith('.lpi') ||
    lower.endsWith('.config') ||
    lower.endsWith('.mxml') ||
    lower.endsWith('.ui') ||
    lower.endsWith('.qrc') ||
    lower.endsWith('.appxmanifest')
  ) return 'xaml';
  if (lower.endsWith('.cpp') || lower.endsWith('.hpp') || lower.endsWith('.h') || lower.endsWith('.c') || lower.endsWith('.m') || lower.endsWith('.rc')) return 'cpp';
  if (lower.endsWith('.swift')) return 'swift';
  if (lower.endsWith('.kt') || lower.endsWith('.kts') || lower.endsWith('.java')) return 'kotlin';
  if (lower.endsWith('.as')) return 'actionscript';
  if (lower.endsWith('.qml') || lower.endsWith('.blp')) return 'qml';
  if (lower.endsWith('.asm')) return 'asm';
  if (lower.endsWith('.ll') || lower.endsWith('.ir')) return 'llvm';
  if (lower.endsWith('.cob') || lower.endsWith('.cbl') || lower.endsWith('.cpy')) return 'cobol';
  if (lower.endsWith('.f90') || lower.endsWith('.f95')) return 'fortran';
  return 'text';
}

export function downloadAnyCodeTargetZip(state: StudioState, target: CodeTarget, scope: 'module' | 'solution' = 'module'): void {
  const regId = toRegistryTargetId(target);
  const plugin = defaultCodegenRegistry.require(regId);
  const opts = getCodeTargetOptions(target, state);
  const appSlug = sanitizeIdent(scope === 'solution' ? state.solution.name : state.appTitle || 'GeneratedApp', 'GeneratedApp').toLowerCase();
  const zip =
    scope === 'solution' && plugin.supportsSolutionZip
      ? defaultCodegenRegistry.generateSolutionProjectZip(regId, state.solution, opts)
      : defaultCodegenRegistry.generateProjectZip(regId, toRuntimeGraph(state), opts);
  const filename = `${appSlug}-${regId}${scope === 'solution' ? '-solution' : ''}.zip`;
  triggerBinaryDownload(zip, filename);
  showToast(`Downloaded ${plugin.label} project (${filename})`);
}

export function downloadExportAllZip(
  state: StudioState,
  targetIds: CodeTarget[],
  scope: 'module' | 'solution' = 'module'
): void {
  const regIds = targetIds.map(toRegistryTargetId);
  const cfgMap: CodegenTargetConfigMap = {};
  for (const t of targetIds) {
    cfgMap[toRegistryTargetId(t)] = getCodeTargetOptions(t, state);
  }
  const source =
    scope === 'solution'
      ? ({ kind: 'solution', solution: state.solution } as const)
      : ({ kind: 'graph', graph: toRuntimeGraph(state) } as const);
  const zip = defaultCodegenRegistry.generateExportAllZip(source, regIds, cfgMap);
  const slug = sanitizeIdent(scope === 'solution' ? state.solution.name : state.appTitle || 'GeneratedApp', 'GeneratedApp').toLowerCase();
  const filename = `${slug}-export-all-${regIds.length}targets.zip`;
  triggerBinaryDownload(zip, filename);
  showToast(`Exported ${regIds.length} target${regIds.length === 1 ? '' : 's'} into ${filename}`);
}

export function openExportWizardModal(
  state: StudioState,
  callbacks: StudioCallbacks,
  initialTarget?: CodeTarget
): void {
  document.getElementById('leanuiExportWizardOverlay')?.remove();

  let scope: 'module' | 'solution' = 'module';
  let searchQuery = '';
  let focusedTarget: CodeTarget = initialTarget && ALL_CODE_TARGETS.includes(initialTarget) ? initialTarget : state.activeCodeTarget;
  const selectedTargets = new Set<CodeTarget>(ALL_CODE_TARGETS);
  let activePreviewFile = '';
  let mobilePane: 'list' | 'config' = 'list';

  const overlay = document.createElement('div');
  overlay.id = 'leanuiExportWizardOverlay';
  overlay.className = 'ew-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'LeanUI Multi-Target Export Wizard');

  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKeyDown);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKeyDown);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  const buildCliCommand = (): string => {
    const ids = Array.from(selectedTargets).map(toRegistryTargetId);
    const allSelected = ids.length === ALL_CODE_TARGETS.length;
    const parts = [
      'npx leanui',
      scope === 'solution' ? '--default-solution' : `--preset ${state.presetKey || 'counter'}`,
      `--targets ${allSelected ? 'all' : ids.join(',')}`
    ];
    for (const t of selectedTargets) {
      const regId = toRegistryTargetId(t);
      const saved = state.codegenConfig[t];
      if (saved) {
        const defaults = defaultCodegenRegistry.getDefaultOptions(regId);
        for (const [k, v] of Object.entries(saved)) {
          if (v && defaults[k] !== v) parts.push(`--target-opt ${regId}.${k}=${v}`);
        }
      }
    }
    const slug = sanitizeIdent(scope === 'solution' ? state.solution.name : state.appTitle || 'app', 'app').toLowerCase();
    parts.push(`--export-all-zip dist/${slug}-all.zip`);
    return parts.join(' ');
  };

  const render = () => {
    const groups = defaultCodegenRegistry.listByCategory();
    const q = searchQuery.trim().toLowerCase();

    const listHtml = groups
      .map((g) => {
        const matched = g.plugins.filter((p) => {
          if (!q) return true;
          return (
            p.label.toLowerCase().includes(q) ||
            p.id.toLowerCase().includes(q) ||
            (p.platformSummary || '').toLowerCase().includes(q) ||
            g.label.toLowerCase().includes(q)
          );
        });
        if (!matched.length) return '';
        return `
          <div class="ew-cat-group">
            <div class="ew-cat-head">
              <span>${escapeHtml(g.label)}</span>
              <span class="ew-cat-count">${matched.length}</span>
            </div>
            ${matched
              .map((p) => {
                const tid = fromRegistryTargetId(p.id);
                const meta = getCodeTargetMeta(tid);
                const isSel = selectedTargets.has(tid);
                const isFoc = focusedTarget === tid;
                return `
                  <div class="ew-target-row${isFoc ? ' focused' : ''}${isSel ? ' selected' : ''}" data-ew-focus="${escapeHtml(tid)}">
                    <input type="checkbox" class="ew-chk" data-ew-chk="${escapeHtml(tid)}" ${isSel ? 'checked' : ''} aria-label="Include ${escapeHtml(p.label)}" />
                    <span class="ew-t-ico">${renderIcon(meta.icon, { size: 12 })}</span>
                    <div class="ew-t-info">
                      <span class="ew-t-name">${escapeHtml(p.label)}</span>
                      <span class="ew-t-sub">${escapeHtml(p.platformSummary || p.language)}</span>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        `;
      })
      .join('');

    const focRegId = toRegistryTargetId(focusedTarget);
    const focPlugin = defaultCodegenRegistry.require(focRegId);
    const focMeta = getCodeTargetMeta(focusedTarget);
    const focOpts = getCodeTargetOptions(focusedTarget, state);

    let projectFiles: Record<string, string> = {};
    try {
      projectFiles =
        scope === 'solution' && focPlugin.generateSolutionProject
          ? defaultCodegenRegistry.generateSolutionProject(focRegId, state.solution, focOpts)
          : defaultCodegenRegistry.generateProject(focRegId, toRuntimeGraph(state), focOpts);
    } catch {
      projectFiles = { [focPlugin.getFileName(toRuntimeGraph(state), focOpts)]: focPlugin.generateSingle(toRuntimeGraph(state), focOpts) };
    }
    const fileKeys = Object.keys(projectFiles);
    if (!activePreviewFile || !projectFiles[activePreviewFile]) {
      activePreviewFile = fileKeys[0] || '';
    }
    const previewContent = projectFiles[activePreviewFile] || '';
    const previewLang = guessLangForFile(activePreviewFile);
    const previewLinesHtml = previewContent
      .split('\n')
      .slice(0, 180)
      .map(
        (ln, i) =>
          `<div class="code-line"><span class="line-num">${i + 1}</span><span class="line-code">${highlightCodeLine(previewLang, ln)}</span></div>`
      )
      .join('');

    const effectiveSchema = defaultCodegenRegistry.getEffectiveOptionsSchema(focPlugin.id);
    const focFormal = defaultCodegenRegistry.getFormalVerificationSupport(focPlugin.id);
    const activeVerMode = String(focOpts.verificationMode ?? focFormal?.defaultMode ?? 'runtime_boilerplate');
    const formalBannerHtml = focFormal
      ? `<div class="ew-formal-banner" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;padding:7px 10px;border-radius:var(--radius-md);background:color-mix(in srgb, var(--signal-focus) 9%, var(--bg-surface));border:1px solid color-mix(in srgb, var(--signal-focus) 32%, var(--border));color:var(--text-primary);font-size:11.5px;margin-bottom:8px;">
          <span><strong>λ ${escapeHtml(focFormal.label)}</strong> · ${activeVerMode === 'native_formal' ? 'Zero runtime invariant boilerplate' : activeVerMode === 'hybrid' ? 'Native formal specs + runtime guards' : 'Runtime boilerplate fallback'}</span>
          <code style="font-size:10.5px;padding:1px 6px;border-radius:var(--radius-xs);background:var(--bg-code);border:1px solid var(--border);color:var(--text-code);">${escapeHtml(focFormal.verifyCommand)}</code>
        </div>`
      : '';

    const optionsFieldsHtml = effectiveSchema.length
      ? effectiveSchema
          .map((def) => {
            const val = focOpts[def.key] ?? def.defaultValue;
            return `
              <label class="ew-opt-field">
                <span class="ew-opt-lbl">${escapeHtml(def.label)}</span>
                <select class="console-select ew-opt-sel" data-ew-opt="${escapeHtml(def.key)}">
                  ${def.choices.map((c) => `<option value="${escapeHtml(c.value)}"${c.value === val ? ' selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
                </select>
              </label>
            `;
          })
          .join('')
      : `<div class="ew-no-opts">This target uses zero-config defaults. Ready to export directly.</div>`;

    const cov = auditGraphFeatureCoverage(toRuntimeGraph(state));
    overlay.innerHTML = `
      <div class="ew-dialog">
        <header class="ew-header">
          <div class="ew-header-left">
            <span class="ew-header-ico">${renderIcon('download', { size: 15 })}</span>
            <div>
              <h2 class="ew-title">Multi-Target Export Wizard</h2>
              <p class="ew-subtitle">All ${ALL_CODE_TARGETS.length} codegen targets · ${cov.coveragePct}% node coverage (${cov.coveredNodes}/${cov.totalNodes} nodes · ${cov.atomicCount} Tier-0 atoms · ${cov.activeDomains.length} domains)</p>
            </div>
          </div>
          <div class="ew-header-right">
            <div class="stage-mode-seg compact" role="group" aria-label="Export Scope">
              <button type="button" class="stage-seg-btn${scope === 'module' ? ' active' : ''}" data-ew-scope="module">Module (${escapeHtml(state.appTitle || 'Active')})</button>
              <button type="button" class="stage-seg-btn${scope === 'solution' ? ' active' : ''}" data-ew-scope="solution">Solution (${escapeHtml(state.solution.name)})</button>
            </div>
            <button type="button" class="btn btn-icon btn-ghost tb-icon-btn" id="ewCloseBtn" aria-label="Close Export Wizard">×</button>
          </div>
        </header>

        <div class="ew-mobile-tabs" role="tablist" aria-label="Export Wizard panes">
          <button type="button" class="ew-mobile-tab${mobilePane === 'list' ? ' active' : ''}" role="tab" aria-selected="${mobilePane === 'list'}" data-ew-pane="list">Targets (${selectedTargets.size}/${ALL_CODE_TARGETS.length})</button>
          <button type="button" class="ew-mobile-tab${mobilePane === 'config' ? ' active' : ''}" role="tab" aria-selected="${mobilePane === 'config'}" data-ew-pane="config">Configure · ${escapeHtml(focPlugin.shortLabel)}</button>
        </div>

        <div class="ew-body" data-mobile-pane="${mobilePane}">
          <aside class="ew-left">
            <div class="ew-left-controls">
              <input type="search" class="ew-search" id="ewSearchInput" placeholder="Filter ${ALL_CODE_TARGETS.length} targets (WinUI, Qt, SwiftUI, COBOL…)" value="${escapeHtml(searchQuery)}" />
              <div class="ew-preset-chips">
                <button type="button" class="ew-chip" data-ew-preset="all">All (${ALL_CODE_TARGETS.length})</button>
                ${(Object.keys(CODEGEN_CATEGORY_META) as CodegenCategory[])
                  .map(
                    (cat) =>
                      `<button type="button" class="ew-chip" data-ew-preset="${cat}">${escapeHtml(CODEGEN_CATEGORY_META[cat].shortLabel)}</button>`
                  )
                  .join('')}
                <button type="button" class="ew-chip" data-ew-preset="none">Clear</button>
              </div>
            </div>
            <div class="ew-target-list scroller">${listHtml || '<div class="ew-empty">No targets match filter.</div>'}</div>
          </aside>

          <section class="ew-main">
            <div class="ew-config-head">
              <div>
                <div class="ew-foc-title">
                  <span>${renderIcon(focMeta.icon, { size: 14 })}</span>
                  <strong>${escapeHtml(focPlugin.label)}</strong>
                  <span class="ew-foc-id mono">${escapeHtml(focPlugin.id)}</span>
                </div>
                <div class="ew-foc-sub">${escapeHtml(focPlugin.platformSummary || '')} · ${fileKeys.length} project file${fileKeys.length === 1 ? '' : 's'}</div>
              </div>
              <div class="ew-config-acts">
                <button type="button" class="btn btn-sm" id="ewOpenInCodeBtn" title="Open ${escapeHtml(focPlugin.shortLabel)} in Studio Code View">↗ View in IDE</button>
                <button type="button" class="btn btn-sm" id="ewResetOptsBtn" title="Reset options for ${escapeHtml(focPlugin.shortLabel)}">↺ Reset</button>
                <button type="button" class="btn btn-sm btn-primary" id="ewDownloadOneBtn">${renderIcon('download', { size: 11 })} Download ${escapeHtml(focPlugin.shortLabel)} (.zip)</button>
              </div>
            </div>

            ${formalBannerHtml}
            <div class="ew-options-grid">
              ${optionsFieldsHtml}
            </div>

            <div class="ew-preview-section">
              <div class="ew-file-tabs scroller" role="tablist" aria-label="Generated Project Files">
                ${fileKeys
                  .map(
                    (fk) =>
                      `<button type="button" class="ew-file-tab${fk === activePreviewFile ? ' active' : ''}" data-ew-file="${escapeHtml(fk)}">${escapeHtml(fk)}</button>`
                  )
                  .join('')}
              </div>
              <div class="ew-preview-code scroller">
                <pre class="code-pre ew-pre">${previewLinesHtml}</pre>
              </div>
            </div>
          </section>
        </div>

        <footer class="ew-footer">
          <div class="ew-footer-info">
            <strong>${selectedTargets.size} / ${ALL_CODE_TARGETS.length}</strong> targets selected for Export All
          </div>
          <div class="ew-footer-actions">
            <button type="button" class="btn btn-sm" id="ewCopyCliBtn" title="Copy exact reproducible LeanUI CLI export command">${renderIcon('console', { size: 12 })} Copy CLI Command</button>
            <button type="button" class="btn btn-sm" id="ewAgentReviewBtn" title="Ask Agent to review your multi-target export setup (Rule 11)">${renderIcon('sparkle', { size: 12 })} Agent Review</button>
            <button type="button" class="btn btn-primary" id="ewExportAllBtn"${selectedTargets.size === 0 ? ' disabled' : ''}>
              ${renderIcon('download', { size: 13 })} Export All Selected (${selectedTargets.size}) · .zip
            </button>
          </div>
        </footer>
      </div>
    `;

    // Wire events
    overlay.querySelector('#ewCloseBtn')?.addEventListener('click', close);
    overlay.querySelectorAll<HTMLButtonElement>('[data-ew-pane]').forEach((b) => {
      b.onclick = () => {
        mobilePane = (b.dataset.ewPane as 'list' | 'config') || 'list';
        render();
      };
    });
    overlay.querySelectorAll<HTMLButtonElement>('[data-ew-scope]').forEach((b) => {
      b.onclick = () => {
        scope = (b.dataset.ewScope as 'module' | 'solution') || 'module';
        activePreviewFile = '';
        render();
      };
    });

    const searchInp = overlay.querySelector<HTMLInputElement>('#ewSearchInput');
    if (searchInp) {
      searchInp.addEventListener('input', () => {
        searchQuery = searchInp.value;
        const pos = searchInp.selectionStart ?? searchQuery.length;
        render();
        const fresh = overlay.querySelector<HTMLInputElement>('#ewSearchInput');
        if (fresh) {
          fresh.focus();
          fresh.setSelectionRange(pos, pos);
        }
      });
    }

    overlay.querySelectorAll<HTMLButtonElement>('[data-ew-preset]').forEach((b) => {
      b.onclick = () => {
        const p = b.dataset.ewPreset!;
        selectedTargets.clear();
        if (p === 'all') {
          ALL_CODE_TARGETS.forEach((t) => selectedTargets.add(t));
        } else if (p !== 'none') {
          ALL_CODE_TARGETS.filter((t) => getCodeTargetMeta(t).category === p).forEach((t) => selectedTargets.add(t));
          const first = Array.from(selectedTargets)[0];
          if (first) {
            focusedTarget = first;
            activePreviewFile = '';
          }
        }
        render();
      };
    });

    overlay.querySelectorAll<HTMLElement>('[data-ew-focus]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('input[type="checkbox"]')) return;
        const nextTarget = row.dataset.ewFocus as CodeTarget;
        if (nextTarget === focusedTarget && window.innerWidth <= 860) {
          mobilePane = 'config';
        }
        focusedTarget = nextTarget;
        activePreviewFile = '';
        render();
      });
    });

    overlay.querySelectorAll<HTMLInputElement>('[data-ew-chk]').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        e.stopPropagation();
        const t = chk.dataset.ewChk as CodeTarget;
        if (chk.checked) selectedTargets.add(t);
        else selectedTargets.delete(t);
        render();
      });
    });

    overlay.querySelectorAll<HTMLSelectElement>('[data-ew-opt]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const key = sel.dataset.ewOpt!;
        setCodeTargetOption(focusedTarget, key, sel.value, state);
        renderCodePanels(state, callbacks);
        activePreviewFile = '';
        render();
      });
    });

    overlay.querySelectorAll<HTMLButtonElement>('[data-ew-file]').forEach((btn) => {
      btn.onclick = () => {
        activePreviewFile = btn.dataset.ewFile!;
        render();
      };
    });

    overlay.querySelector('#ewOpenInCodeBtn')?.addEventListener('click', () => {
      close();
      callbacks.openCodeDocumentTab?.(focusedTarget);
    });

    overlay.querySelector('#ewResetOptsBtn')?.addEventListener('click', () => {
      delete state.codegenConfig[focusedTarget];
      const defs = defaultCodegenRegistry.getDefaultOptions(focRegId);
      for (const [k, v] of Object.entries(defs)) {
        setCodeTargetOption(focusedTarget, k, v, state);
      }
      renderCodePanels(state, callbacks);
      activePreviewFile = '';
      render();
      showToast(`Reset options for ${focPlugin.label}`);
    });

    overlay.querySelector('#ewDownloadOneBtn')?.addEventListener('click', () => {
      downloadAnyCodeTargetZip(state, focusedTarget, scope);
    });

    overlay.querySelector('#ewCopyCliBtn')?.addEventListener('click', () => {
      const cmd = buildCliCommand();
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(cmd).catch(() => {
          try {
            const ta = document.createElement('textarea');
            ta.value = cmd;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
          } catch {}
        });
      }
      showToast('Copied reproducible LeanUI CLI export command');
    });

    overlay.querySelector('#ewAgentReviewBtn')?.addEventListener('click', () => {
      const list = Array.from(selectedTargets).slice(0, 8).join(', ');
      close();
      callbacks.openInlineAgent?.({
        initialPrompt: `/review Audit multi-target export configuration for ${selectedTargets.size} targets (${list}${selectedTargets.size > 8 ? ', …' : ''}) and verify Lean 4 invariant parity`,
        autoRun: true,
        source: 'export-wizard'
      });
    });

    overlay.querySelector('#ewExportAllBtn')?.addEventListener('click', () => {
      const list = Array.from(selectedTargets);
      if (!list.length) return;
      downloadExportAllZip(state, list, scope);
    });
  };

  document.body.appendChild(overlay);
  render();
}
