/**
 * Shared Studio Math Notation UI Helpers & Osprey-Style Math Sheet Workbench
 */
import {
  MATH_SYMBOL_CATALOG,
  buildMathProofSheet,
  escapeHtml,
  exportProofSheetHtml,
  exportProofSheetLatex,
  renderFitchProofHtml,
  renderGentzenTreeHtml,
  renderLatex,
  renderResponsiveMathHtml,
  renderSpokenMath,
  renderStackedDeductionHtml,
  renderUnicodeMath,
  type ProofNotationMode,
  type ProofPresentationStyle
} from '@leanui/core';
import { toSpecGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { showToast } from './dom.js';
import { notifyIdeStateDirty } from './ide-state-events.js';

export const SANDBOX_PRESETS: Array<{ label: string; expr: string }> = [
  { label: 'Induction', expr: '∀ (s : ViewModel) (a : Action), Invariant s → Invariant (update s a)' },
  { label: 'Gauss Sum', expr: '\\sum_{i=1}^{n} i = \\frac{n \\cdot (n + 1)}{2}' },
  { label: 'Piecewise Clamp', expr: 'clamp(x, a, b) := if x < a then a else if x > b then b else x' },
  { label: 'Hoare Triple', expr: '{ 0 ≤ s.count ∧ s.count < 10 } .Increment { s.count ≤ 10 }' },
  { label: 'Quadratic Root', expr: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4 \\cdot a \\cdot c}}{2 \\cdot a}' },
  { label: 'Safe Set', expr: '\\{ s : ViewModel \\mid 0 \\le s.count \\land s.count \\le 10 \\}' }
];

/** Format explainer prose safely, rendering inline `code` spans instead of raw backticks. */
export function formatProseWithCode(text: string): string {
  return escapeHtml(text || '').replace(/`([^`]+)`/g, '<code class="pv-inline-code">$1</code>');
}

/** Render any proof/formula in the user's chosen notation mode (MathML, Split, Lean, or LaTeX). */
export function renderFormulaBlock(
  expr: string,
  notationMode: ProofNotationMode,
  options?: { compact?: boolean; display?: 'inline' | 'block'; showCopyTex?: boolean }
): string {
  const cleanExpr = (expr || '').trim() || 'True';
  const compactCls = options?.compact ? ' inline-compact' : '';
  const display = options?.display ?? 'inline';
  const latex = renderLatex(cleanExpr);
  const copyBtn =
    options?.showCopyTex !== false
      ? `<button type="button" class="proof-copy-tex-btn" data-copy-tex="${escapeHtml(latex)}" title="Copy LaTeX: ${escapeHtml(latex)}">TeX</button>`
      : '';

  if (notationMode === 'lean') {
    return `<div class="proof-math-box${compactCls}"><div class="proof-math-rendered"><code class="proof-formula" style="margin:0;border:0;padding:0;background:transparent">${escapeHtml(cleanExpr)}</code>${copyBtn}</div></div>`;
  }

  if (notationMode === 'latex') {
    return `<div class="proof-math-box${compactCls}"><div class="proof-math-rendered"><code class="proof-math-tex-code">${escapeHtml(latex)}</code>${copyBtn}</div></div>`;
  }

  const mathml = renderResponsiveMathHtml(cleanExpr, { display });
  if (notationMode === 'split') {
    return `
      <div class="proof-math-box${compactCls}">
        <div class="proof-math-rendered">${mathml}${copyBtn}</div>
        <div class="proof-math-sub-lean">λ ${escapeHtml(cleanExpr)}</div>
      </div>
    `;
  }

  // Default: 'math' — pure typeset mathematical notation (Osprey Proof Workbench style)
  return `<div class="proof-math-box${compactCls}"><div class="proof-math-rendered">${mathml}${copyBtn}</div></div>`;
}

/** Render inline MathML for compact contexts (like hypothesis types or branch headers) respecting notationMode. */
export function renderInlineNotation(expr: string, notationMode: ProofNotationMode): string {
  const cleanExpr = (expr || '').trim();
  if (!cleanExpr) return '';
  if (notationMode === 'lean') return `<code>${escapeHtml(cleanExpr)}</code>`;
  if (notationMode === 'latex') return `<code class="proof-math-tex-code">${escapeHtml(renderLatex(cleanExpr))}</code>`;
  return renderResponsiveMathHtml(cleanExpr, { display: 'inline' });
}

/** Render a compact clickable Math Symbol Palette strip for quick insertion. */
export function renderCompactSymbolStrip(targetInputId: string, maxItems = 18): string {
  const featured = [
    '∀', '∃', '∧', '∨', '¬', '→', '↔', '≤', '≥', '≠', '∈', '⊆', 'ℕ', 'ℤ', 'ℝ', 'a/b', '√x', '∑', '⊢', '{P} c {Q}'
  ];
  const entries = featured
    .map((sym) => MATH_SYMBOL_CATALOG.find((e) => e.symbol === sym))
    .filter((e): e is NonNullable<typeof e> => Boolean(e))
    .slice(0, maxItems);

  return `
    <div class="math-sym-grid" role="group" aria-label="Insert mathematical symbol">
      ${entries
        .map(
          (e) =>
            `<button type="button" class="math-sym-btn" data-insert-math-target="${escapeHtml(targetInputId)}" data-insert-math-snippet="${escapeHtml(e.snippet)}" title="${escapeHtml(e.name)} (${escapeHtml(e.latex)}) — ${escapeHtml(e.description)}">${escapeHtml(e.symbol)}</button>`
        )
        .join('')}
    </div>
  `;
}

/** Bind copy-LaTeX buttons & symbol-insert buttons inside any container. */
export function bindMathUtilityEvents(container: HTMLElement, onInsert?: (inputEl: HTMLInputElement | HTMLTextAreaElement) => void): void {
  container.querySelectorAll<HTMLButtonElement>('[data-copy-tex]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const tex = btn.dataset.copyTex || '';
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(tex).then(
          () => showToast(`Copied LaTeX: ${tex.slice(0, 48)}${tex.length > 48 ? '…' : ''}`),
          () => showToast('Could not access clipboard')
        );
      } else {
        showToast(`LaTeX: ${tex.slice(0, 64)}`);
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-insert-math-target]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetId = btn.dataset.insertMathTarget!;
      const snippet = btn.dataset.insertMathSnippet || '';
      const el = document.getElementById(targetId) as HTMLInputElement | HTMLTextAreaElement | null;
      if (!el) return;
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      el.value = el.value.slice(0, start) + snippet + el.value.slice(end);
      el.focus();
      const nextPos = start + snippet.length;
      el.setSelectionRange?.(nextPos, nextPos);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      onInsert?.(el);
    });
  });
}

function triggerFileDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Render the Osprey-Style Publication Math Sheet & Interactive Formula Sandbox view. */
export function renderMathSheetView(
  state: StudioState,
  ui: {
    notationMode: ProofNotationMode;
    proofStyle: ProofPresentationStyle;
    sandboxExpr: string;
  }
): string {
  const errorDiags = state.diagnostics.filter((d) => d.severity === 'error');
  const leanProved = state.leanProof.status === 'proved' && state.leanProof.lastProvedCode === state.generatedLean;
  const sheet = buildMathProofSheet(toSpecGraph(state), {
    kernelVerified: leanProved,
    errorNodeIds: new Set(errorDiags.map((d) => d.nodeId).filter((x): x is string => Boolean(x))),
    errorCodes: new Set(errorDiags.map((d) => d.code))
  });

  const stateTupleExpr = sheet.stateFields.length
    ? `\\mathcal{S} := (${sheet.stateFields.map((f) => `${f.name} : ${f.type}`).join(', ')})`
    : `\\mathcal{S} := \\text{Unit}`;
  const initExpr = sheet.stateFields.length
    ? `s_0 := { ${sheet.stateFields.map((f) => `${f.name} := ${f.initValue}`).join(', ')} }`
    : `s_0 := {}`;
  const invExpr = sheet.invariants.length
    ? `I(s) := ${sheet.invariants.map((i) => i.expr).join(' ∧ ')}`
    : `I(s) := True`;

  const defsHtml = sheet.leanDefs.length
    ? sheet.leanDefs
        .map(
          (d) => `
        <div class="math-sheet-def-row">
          <span class="math-sheet-def-lbl">Def</span>
          ${renderResponsiveMathHtml(`${d.name}${d.params ? ` ${d.params}` : ''} : ${d.returnType} := ${d.body}`, { display: 'inline' })}
        </div>`
        )
        .join('')
    : '';

  const styleButtons: Array<{ id: ProofPresentationStyle; label: string }> = [
    { id: 'stacked', label: 'Stacked' },
    { id: 'gentzen', label: 'Gentzen' },
    { id: 'fitch', label: 'Fitch' },
    { id: 'textbook', label: 'Prose' }
  ];

  const thmCardsHtml = sheet.theorems
    .map((thm) => {
      const badgeCls = thm.status === 'err' ? 'err' : thm.status === 'proved' ? 'proved' : 'ok';
      const badgeTxt = thm.status === 'err' ? '✗ Refuted' : thm.status === 'proved' ? '✓ Lean 4 QED' : '✓ Ready';

      let proofBodyHtml = '';
      if (ui.proofStyle === 'stacked') {
        proofBodyHtml = renderStackedDeductionHtml(thm.gentzen);
      } else if (ui.proofStyle === 'gentzen') {
        proofBodyHtml = `<div class="gentzen-scroll scroller">${renderGentzenTreeHtml(thm.gentzen)}</div>`;
      } else if (ui.proofStyle === 'fitch') {
        proofBodyHtml = renderFitchProofHtml(thm.fitch);
      } else {
        proofBodyHtml = `
          <div class="math-textbook-prose">
            <strong>Proof.</strong>
            <ol>${thm.proseSteps.map((s) => `<li>${formatProseWithCode(s)}</li>`).join('')}</ol>
            <div class="math-textbook-qed">${thm.status === 'err' ? '✗ Counterexample found' : '∎ Q.E.D.'}</div>
          </div>
        `;
      }

      return `
        <article class="math-sheet-card status-${thm.status}">
          <div class="proof-row-top">
            <div class="proof-thm-title-wrap">
              <span class="proof-badge ${badgeCls}">${escapeHtml(thm.kind)}</span>
              <code class="proof-thm-name">${escapeHtml(thm.name)}</code>
            </div>
            <div class="proof-rule-actions">
              <button type="button" class="proof-mini-btn" data-proof-lean-thm="${escapeHtml(thm.name)}" title="Jump to Lean 4 source">λ</button>
              <span class="proof-badge ${badgeCls}">${badgeTxt}</span>
            </div>
          </div>
          <div class="proof-row-meta">${escapeHtml(thm.scope)}</div>
          ${renderFormulaBlock(thm.formula, ui.notationMode, { display: 'block' })}
          ${proofBodyHtml}
        </article>
      `;
    })
    .join('');

  const curSandbox = ui.sandboxExpr || SANDBOX_PRESETS[0].expr;
  const sandboxMathML = renderResponsiveMathHtml(curSandbox, { display: 'block', align: 'center' });
  const sandboxTex = renderLatex(curSandbox);
  const sandboxUnicode = renderUnicodeMath(curSandbox);
  const sandboxSpoken = renderSpokenMath(curSandbox);

  return `
    <div class="pv-card">
      <div class="pv-card-head">
        <div>
          <div class="pv-card-title">Typeset Math Sheet &amp; Proof Paper</div>
          <div class="pv-card-sub">Native W3C MathML Core — switch vertical Stacked deduction, Gentzen bars, Fitch boxes, or textbook prose.</div>
        </div>
        <div class="pv-head-ctrls">
          <div class="pv-notation-group" role="group" aria-label="Proof presentation style">
            ${styleButtons
              .map(
                (b) =>
                  `<button type="button" class="pv-notation-btn" data-ms-proof-style="${b.id}" aria-pressed="${ui.proofStyle === b.id}">${escapeHtml(b.label)}</button>`
              )
              .join('')}
          </div>
        </div>
      </div>

      <div class="pv-stepper-bar">
        <span class="pv-step-counter">${sheet.theorems.length} theorem(s) · ${sheet.leanDefs.length} def(s) · ${sheet.invariants.length} invariant(s)</span>
        <div class="pv-stepper-btns">
          <button type="button" class="timeline-btn" id="msCopyTexPaperBtn" title="Copy full LaTeX paper to clipboard">Copy .tex</button>
          <button type="button" class="timeline-btn" id="msDownloadTexBtn" title="Download publication LaTeX document">↓ .tex</button>
          <button type="button" class="timeline-btn primary" id="msDownloadHtmlBtn" title="Download standalone MathML proof paper">↓ MathML .html</button>
        </div>
      </div>

      <div class="math-sheet-card">
        <div class="pv-band-tag">1. FORMAL MATHEMATICAL MODEL (${escapeHtml(sheet.title)})</div>
        <div class="math-sheet-model-grid">
          <div class="math-sheet-def-row">
            <span class="math-sheet-def-lbl">State</span>
            ${renderResponsiveMathHtml(stateTupleExpr, { display: 'inline' })}
          </div>
          <div class="math-sheet-def-row">
            <span class="math-sheet-def-lbl">Init</span>
            ${renderResponsiveMathHtml(initExpr, { display: 'inline' })}
          </div>
          <div class="math-sheet-def-row">
            <span class="math-sheet-def-lbl">Invariant</span>
            ${renderResponsiveMathHtml(invExpr, { display: 'inline' })}
          </div>
          ${defsHtml}
        </div>
      </div>

      ${thmCardsHtml}

      <div class="math-sandbox-box">
        <div class="pv-card-head">
          <div>
            <div class="pv-card-title">Interactive Math Notation Sandbox &amp; Symbol Palette</div>
            <div class="pv-card-sub">Type any Lean 4 theorem, Hoare triple, piecewise expression, or LaTeX formula to inspect live MathML, LaTeX, Unicode &amp; A11y speech.</div>
          </div>
        </div>
        <div class="math-sym-grid">
          ${SANDBOX_PRESETS.map(
            (p) =>
              `<button type="button" class="proof-copy-tex-btn" data-ms-sandbox-preset="${escapeHtml(p.expr)}">${escapeHtml(p.label)}</button>`
          ).join('')}
        </div>
        ${renderCompactSymbolStrip('msSandboxInput', 20)}
        <textarea id="msSandboxInput" class="textarea-ctrl mono" rows="2" aria-label="Mathematical formula sandbox input">${escapeHtml(curSandbox)}</textarea>
        <div class="math-sandbox-preview" id="msSandboxPreview">${sandboxMathML}</div>
        <div class="math-sandbox-outputs">
          <div class="math-sandbox-out-row">
            <span class="math-sandbox-out-tag">LaTeX</span>
            <code class="math-sandbox-out-val" id="msSandboxLatex">${escapeHtml(sandboxTex)}</code>
            <button type="button" class="proof-copy-tex-btn" id="msSandboxCopyTexBtn" data-copy-tex="${escapeHtml(sandboxTex)}">Copy</button>
          </div>
          <div class="math-sandbox-out-row">
            <span class="math-sandbox-out-tag">Unicode</span>
            <code class="math-sandbox-out-val" id="msSandboxUnicode">${escapeHtml(sandboxUnicode)}</code>
          </div>
          <div class="math-sandbox-out-row">
            <span class="math-sandbox-out-tag">Spoken</span>
            <span class="math-sandbox-out-val" id="msSandboxSpoken">${escapeHtml(sandboxSpoken)}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

/** Bind interactive events for the Math Sheet & Sandbox view. */
export function bindMathSheetEvents(
  container: HTMLElement,
  state: StudioState,
  ui: {
    notationMode: ProofNotationMode;
    proofStyle: ProofPresentationStyle;
    sandboxExpr: string;
  },
  callbacks: StudioCallbacks,
  rerender: () => void
): void {
  container.querySelectorAll<HTMLButtonElement>('[data-ms-proof-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.proofStyle = (btn.dataset.msProofStyle as ProofPresentationStyle) || 'stacked';
      rerender();
    });
  });

  const getSheet = () => {
    const errorDiags = state.diagnostics.filter((d) => d.severity === 'error');
    const leanProved = state.leanProof.status === 'proved' && state.leanProof.lastProvedCode === state.generatedLean;
    return buildMathProofSheet(toSpecGraph(state), {
      kernelVerified: leanProved,
      errorNodeIds: new Set(errorDiags.map((d) => d.nodeId).filter((x): x is string => Boolean(x))),
      errorCodes: new Set(errorDiags.map((d) => d.code))
    });
  };

  container.querySelector('#msCopyTexPaperBtn')?.addEventListener('click', () => {
    const tex = exportProofSheetLatex(getSheet());
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(tex).then(
        () => showToast('✓ Copied full LaTeX proof paper (.tex) to clipboard'),
        () => showToast('Could not write to clipboard')
      );
    }
  });

  container.querySelector('#msDownloadTexBtn')?.addEventListener('click', () => {
    const sheet = getSheet();
    const tex = exportProofSheetLatex(sheet);
    triggerFileDownload(`${sheet.title || 'LeanUI'}_proofs.tex`, tex, 'application/x-tex;charset=utf-8');
    showToast(`✓ Downloaded ${sheet.title || 'LeanUI'}_proofs.tex`);
  });

  container.querySelector('#msDownloadHtmlBtn')?.addEventListener('click', () => {
    const sheet = getSheet();
    const html = exportProofSheetHtml(sheet);
    triggerFileDownload(`${sheet.title || 'LeanUI'}_proof_paper.html`, html, 'text/html;charset=utf-8');
    showToast(`✓ Downloaded ${sheet.title || 'LeanUI'}_proof_paper.html`);
  });

  const updateSandboxLive = (expr: string) => {
    ui.sandboxExpr = expr;
    notifyIdeStateDirty('proof_sandbox');
    const prevEl = container.querySelector('#msSandboxPreview');
    const texEl = container.querySelector('#msSandboxLatex');
    const uniEl = container.querySelector('#msSandboxUnicode');
    const spkEl = container.querySelector('#msSandboxSpoken');
    const copyBtn = container.querySelector<HTMLButtonElement>('#msSandboxCopyTexBtn');
    const tex = renderLatex(expr);
    if (prevEl) prevEl.innerHTML = renderResponsiveMathHtml(expr, { display: 'block', align: 'center' });
    if (texEl) texEl.textContent = tex;
    if (uniEl) uniEl.textContent = renderUnicodeMath(expr);
    if (spkEl) spkEl.textContent = renderSpokenMath(expr);
    if (copyBtn) copyBtn.dataset.copyTex = tex;
  };

  const sandboxInput = container.querySelector<HTMLTextAreaElement>('#msSandboxInput');
  sandboxInput?.addEventListener('input', () => {
    updateSandboxLive(sandboxInput.value);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-ms-sandbox-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const expr = btn.dataset.msSandboxPreset || '';
      if (sandboxInput) sandboxInput.value = expr;
      updateSandboxLive(expr);
    });
  });

  bindMathUtilityEvents(container, (el) => {
    if (el.id === 'msSandboxInput') updateSandboxLive(el.value);
  });

  void callbacks;
}
