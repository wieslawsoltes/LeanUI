import {
  escapeHtml,
  evaluateFormDocument,
  evaluateOfficeDocument,
  evaluateReportDocument,
  exportFormToFormat,
  exportReportToFormat,
  formatReportValue,
  type FormBuilderNode,
  type OfficeDocumentNode,
  type ReportDocumentNode,
  type RuntimeStateMap,
  type SpecGraph
} from '@leanui/core';
import { showToast } from './dom.js';

function triggerBinaryDownload(bytes: Uint8Array, fileName: string, mime: string): void {
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slug(raw: string): string {
  return (raw || 'document').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'document';
}

/* =========================================================================
 * 1. INTERACTIVE BANDED REPORT VIEWER & MULTI-FORMAT EXPORTER
 * ========================================================================= */

const reportFilterState = new Map<string, string>();

export function mountReportDocumentControl(
  host: HTMLElement,
  node: ReportDocumentNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  hooks?: { onExport?: () => void }
): void {
  const model = evaluateReportDocument(node, graph, env);
  const filterQ = (reportFilterState.get(node.id) || '').toLowerCase();
  const theme = model.themeHex || '#2563eb';

  const exportBar = node.showExportBar
    ? `<div class="rpt-toolbar" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;padding:8px 12px;background:#f8fafc;border-bottom:1px solid #e2e8f0">
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
          <span style="font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:4px;background:${escapeHtml(theme)}18;color:${escapeHtml(theme)}">${escapeHtml(model.pageSize.toUpperCase())} · ${escapeHtml(model.orientation)}</span>
          <span style="font-size:11px;color:#475569">${model.rows.length} rows · ${model.groups.length} group(s) · ${model.charts.length} chart(s)</span>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          <button type="button" class="btn btn-sm btn-primary" data-rpt-exp="pdf" title="Export Native Vector PDF 1.4">⬇ PDF</button>
          <button type="button" class="btn btn-sm" data-rpt-exp="docx" title="Export Microsoft Word (.docx)">⬇ Word</button>
          <button type="button" class="btn btn-sm" data-rpt-exp="xlsx" title="Export Microsoft Excel (.xlsx) with formulas">⬇ Excel</button>
          <button type="button" class="btn btn-sm" data-rpt-exp="pptx" title="Export Microsoft PowerPoint (.pptx)">⬇ PPTX</button>
          <button type="button" class="btn btn-sm" data-rpt-exp="csv" title="Export CSV">⬇ CSV</button>
        </div>
      </div>`
    : '';

  const kpiHtml = model.kpis.length
    ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:12px">
        ${model.kpis
          .map(
            (k) => `<div style="padding:10px 12px;border-radius:8px;border:1px solid #e2e8f0;border-top:3px solid ${escapeHtml(k.accentHex)};background:#ffffff">
              <div style="font-size:10.5px;color:#64748b;text-transform:uppercase;letter-spacing:0.03em">${escapeHtml(k.label)}</div>
              <div style="font-size:18px;font-weight:700;color:${escapeHtml(k.accentHex)};margin-top:2px">${escapeHtml(k.value)}</div>
            </div>`
          )
          .join('')}
      </div>`
    : '';

  const chartsHtml = model.charts.length
    ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-bottom:14px">
        ${model.charts.map((c) => `<div>${c.svg}</div>`).join('')}
      </div>`
    : '';

  const groupsHtml = model.groups
    .map((grp) => {
      const visibleRows = filterQ
        ? grp.rows.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(filterQ)))
        : grp.rows;
      if (filterQ && visibleRows.length === 0) return '';
      const aggBadges = Object.entries(grp.aggregates)
        .map(([k, v]) => `<span style="font-size:10.5px;padding:2px 6px;border-radius:4px;background:#e2e8f0;color:#0f172a">${escapeHtml(k)}: <strong>${escapeHtml(v)}</strong></span>`)
        .join(' ');
      const headerRow = model.columns
        .map((c) => `<th style="text-align:${c.align};padding:7px 9px;background:${escapeHtml(theme)};color:#ffffff;font-size:11px;font-weight:600">${escapeHtml(c.label)}</th>`)
        .join('');
      const bodyRows = visibleRows
        .map((r, ri) => {
          const cells = model.columns
            .map((c) => {
              let raw = r[c.key];
              if (c.expr) {
                const nums = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v]));
                raw = model.pdfSpec.blocks
                  .filter((b) => b.kind === 'table')
                  .flatMap((b) => (b.kind === 'table' ? b.rows : []))
                  .find((rowArr) => rowArr[0] === String(r[model.columns[0]?.key] ?? ''))?.[model.columns.indexOf(c)] ?? raw;
                void nums;
              }
              const formatted = c.expr ? String(raw ?? '') : formatReportValue(raw, c.format, c.currencySymbol, c.decimals);
              return `<td style="text-align:${c.align};padding:6px 9px;border-bottom:1px solid #e2e8f0;font-size:11.5px;color:#0f172a">${escapeHtml(formatted)}</td>`;
            })
            .join('');
          return `<tr style="background:${ri % 2 === 1 ? '#f8fafc' : '#ffffff'}">${cells}</tr>`;
        })
        .join('');
      return `<details open style="margin-bottom:10px;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;background:#ffffff">
        <summary style="cursor:pointer;padding:7px 11px;background:#f1f5f9;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:600;color:#0f172a">
          <span>${model.groupByField ? `${escapeHtml(model.groupByField)}: ${escapeHtml(grp.key)}` : escapeHtml(grp.key)} (${visibleRows.length})</span>
          <span style="display:flex;gap:5px;flex-wrap:wrap">${aggBadges}</span>
        </summary>
        <div style="overflow-x:auto">
          <table style="width:100%;border-collapse:collapse"><thead><tr>${headerRow}</tr></thead><tbody>${bodyRows}</tbody></table>
        </div>
      </details>`;
    })
    .join('');

  const calloutsHtml = model.callouts
    .map(
      (co) => `<div style="border-left:4px solid ${escapeHtml(co.accentHex)};background:#f8fafc;padding:9px 12px;border-radius:6px;margin-top:8px">
        <div style="font-size:12px;font-weight:700;color:${escapeHtml(co.accentHex)}">${escapeHtml(co.title)}</div>
        <div style="font-size:11.5px;color:#334155;margin-top:3px">${escapeHtml(co.body)}</div>
      </div>`
    )
    .join('');

  host.innerHTML = `<article class="lean-report-surface" style="border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;background:#ffffff;color:#0f172a;font-family:Inter,system-ui,sans-serif">
    ${exportBar}
    <div style="padding:14px 16px">
      <div style="border-left:4px solid ${escapeHtml(theme)};padding-left:10px;margin-bottom:12px">
        <h2 style="margin:0;font-size:16px;color:#0f172a">${escapeHtml(model.title)}</h2>
        ${model.subtitle ? `<p style="margin:3px 0 0;font-size:11.5px;color:#64748b">${escapeHtml(model.subtitle)}</p>` : ''}
      </div>
      ${node.showGroupControls ? `<div style="margin-bottom:10px"><input type="search" data-rpt-filter value="${escapeHtml(reportFilterState.get(node.id) || '')}" placeholder="Filter report records..." style="width:100%;padding:6px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;background:#ffffff;color:#0f172a" /></div>` : ''}
      ${kpiHtml}
      ${chartsHtml}
      ${groupsHtml}
      ${calloutsHtml}
    </div>
  </article>`;

  const filterInput = host.querySelector<HTMLInputElement>('[data-rpt-filter]');
  filterInput?.addEventListener('input', () => {
    reportFilterState.set(node.id, filterInput.value);
    mountReportDocumentControl(host, node, graph, env, hooks);
  });

  host.querySelectorAll<HTMLButtonElement>('[data-rpt-exp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fmt = btn.dataset.rptExp as 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'csv';
      const out = exportReportToFormat(model, fmt);
      triggerBinaryDownload(out.bytes, `${slug(model.title)}.${out.ext}`, out.mime);
      showToast(`Exported ${model.title} as .${out.ext} (${out.bytes.length.toLocaleString()} bytes)`);
      hooks?.onExport?.();
    });
  });
}

/* =========================================================================
 * 2. INTERACTIVE PROVABLE MULTI-STEP FORM BUILDER & EXPORTER
 * ========================================================================= */

const formLiveValuesMap = new Map<string, Record<string, string | number | boolean>>();
const formActiveStepMap = new Map<string, number>();

export function mountFormBuilderControl(
  host: HTMLElement,
  node: FormBuilderNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  hooks?: { onSubmit?: () => void; onChange?: () => void }
): void {
  const liveOverrides = formLiveValuesMap.get(node.id) || {};
  const model = evaluateFormDocument(node, graph, env, liveOverrides);
  const visibleSections = model.sections.filter((s) => s.visible);
  const isWizard = node.layoutMode === 'wizard_steps' || node.layoutMode === 'tabs';
  const activeStep = Math.min(Math.max(0, formActiveStepMap.get(node.id) ?? 0), Math.max(0, visibleSections.length - 1));
  formActiveStepMap.set(node.id, activeStep);

  const stepperHtml =
    isWizard && visibleSections.length > 1
      ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
          ${visibleSections
            .map(
              (s, idx) => `<button type="button" data-frm-step="${idx}" style="padding:5px 10px;border-radius:6px;border:1px solid ${idx === activeStep ? '#10b981' : '#cbd5e1'};background:${idx === activeStep ? '#10b981' : s.valid ? '#f0fdf4' : '#fef2f2'};color:${idx === activeStep ? '#ffffff' : '#0f172a'};font-size:11.5px;font-weight:600;cursor:pointer">${s.valid ? '✓ ' : '! '}${escapeHtml(s.title)}</button>`
            )
            .join('')}
        </div>`
      : '';

  const progressHtml = node.showProgressBar
    ? `<div style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;font-size:11px;color:#475569;margin-bottom:4px">
          <span>Completion: <strong>${model.completionPct}%</strong></span>
          <span style="font-weight:700;color:${model.isValid ? '#10b981' : '#ef4444'}">${model.isValid ? '✓ All Formal Rules Valid' : `✗ ${model.errors.length} Validation Issue(s)`}</span>
        </div>
        <div style="height:6px;background:#e2e8f0;border-radius:999px;overflow:hidden"><div style="height:100%;width:${model.completionPct}%;background:${model.isValid ? '#10b981' : '#f59e0b'};transition:width .2s"></div></div>
      </div>`
    : '';

  const sectionsToRender = isWizard && visibleSections.length > 0 ? [visibleSections[activeStep]] : visibleSections;

  const sectionsHtml = sectionsToRender
    .map((sec) => {
      const fieldsHtml = sec.fields
        .filter((f) => f.visible)
        .map((f) => {
          const span = Math.min(sec.columns, Math.max(1, f.node.colSpan || 1));
          const valStr = String(f.value ?? '');
          const dis = f.enabled ? '' : ' disabled';
          let ctrlHtml = '';
          if (f.node.fieldType === 'computed') {
            ctrlHtml = `<div style="padding:7px 10px;border-radius:6px;background:#ecfdf5;border:1px solid #a7f3d0;font-weight:700;color:#047857;font-family:ui-monospace,monospace">${escapeHtml(valStr)}</div>`;
          } else if (f.node.fieldType === 'select') {
            ctrlHtml = `<select data-frm-key="${escapeHtml(f.fieldKey)}"${dis} style="padding:7px 9px;border:1px solid ${f.valid ? '#cbd5e1' : '#ef4444'};border-radius:6px;background:#ffffff;color:#0f172a;font-size:12px">${(f.node.options || []).map((o) => `<option value="${escapeHtml(o)}"${o === valStr ? ' selected' : ''}>${escapeHtml(o)}</option>`).join('')}</select>`;
          } else if (f.node.fieldType === 'checkbox' || f.node.fieldType === 'toggle') {
            ctrlHtml = `<label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#0f172a;cursor:pointer;padding:4px 0"><input type="checkbox" data-frm-key="${escapeHtml(f.fieldKey)}" data-frm-bool="1"${f.value ? ' checked' : ''}${dis} /> <span>${escapeHtml(f.label)}${f.node.required ? ' *' : ''}</span></label>`;
          } else if (f.node.fieldType === 'textarea') {
            ctrlHtml = `<textarea data-frm-key="${escapeHtml(f.fieldKey)}" rows="3"${dis} style="padding:7px 9px;border:1px solid ${f.valid ? '#cbd5e1' : '#ef4444'};border-radius:6px;background:#ffffff;color:#0f172a;font-size:12px">${escapeHtml(valStr)}</textarea>`;
          } else if (f.node.fieldType === 'signature') {
            ctrlHtml = `<input type="text" data-frm-key="${escapeHtml(f.fieldKey)}" value="${escapeHtml(valStr)}" placeholder="Type full signature..."${dis} style="padding:8px 10px;border:1px dashed #0284c7;border-radius:6px;background:#f8fafc;color:#0f172a;font-family:Georgia,cursive;font-style:italic;font-size:14px" />`;
          } else {
            const inpType = f.node.fieldType === 'number' || f.node.fieldType === 'currency' ? 'number' : f.node.fieldType === 'email' ? 'email' : f.node.fieldType === 'date' ? 'date' : f.node.fieldType === 'slider' ? 'range' : 'text';
            ctrlHtml = `<input type="${inpType}" data-frm-key="${escapeHtml(f.fieldKey)}" data-frm-num="${inpType === 'number' || inpType === 'range' ? '1' : ''}" value="${escapeHtml(valStr)}" placeholder="${escapeHtml(f.node.placeholder || '')}"${f.node.min !== undefined ? ` min="${f.node.min}"` : ''}${f.node.max !== undefined ? ` max="${f.node.max}"` : ''}${dis} style="padding:7px 9px;border:1px solid ${f.valid ? '#cbd5e1' : '#ef4444'};border-radius:6px;background:#ffffff;color:#0f172a;font-size:12px" />`;
          }
          const isBool = f.node.fieldType === 'checkbox' || f.node.fieldType === 'toggle';
          return `<div style="grid-column:span ${span};display:flex;flex-direction:column;gap:4px">
            ${!isBool ? `<label style="font-size:11.5px;font-weight:600;color:#334155">${escapeHtml(f.label)}${f.node.required ? ' <span style="color:#ef4444">*</span>' : ''}</label>` : ''}
            ${ctrlHtml}
            ${f.errorMessage ? `<span style="font-size:10.5px;color:#dc2626">${escapeHtml(f.errorMessage)}</span>` : f.node.helpText ? `<span style="font-size:10.5px;color:#64748b">${escapeHtml(f.node.helpText)}</span>` : ''}
          </div>`;
        })
        .join('');
      return `<fieldset style="border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:0 0 12px;background:#ffffff">
        <legend style="font-size:12.5px;font-weight:700;color:#0f172a;padding:0 6px">${escapeHtml(sec.title)}</legend>
        ${sec.subtitle ? `<p style="margin:0 0 10px;font-size:11px;color:#64748b">${escapeHtml(sec.subtitle)}</p>` : ''}
        <div style="display:grid;grid-template-columns:repeat(${sec.columns},minmax(0,1fr));gap:10px">${fieldsHtml}</div>
      </fieldset>`;
    })
    .join('');

  host.innerHTML = `<section class="lean-form-surface" style="border:1px solid #cbd5e1;border-radius:10px;padding:14px 16px;background:#ffffff;color:#0f172a;font-family:Inter,system-ui,sans-serif">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:10px">
      <div>
        <h2 style="margin:0;font-size:16px;color:#0f172a">${escapeHtml(model.title)}</h2>
        ${model.subtitle ? `<p style="margin:2px 0 0;font-size:11.5px;color:#64748b">${escapeHtml(model.subtitle)}</p>` : ''}
      </div>
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        ${node.allowPdfExport ? '<button type="button" class="btn btn-sm" data-frm-exp="pdf">⬇ PDF</button>' : ''}
        ${node.allowDocxExport ? '<button type="button" class="btn btn-sm" data-frm-exp="docx">⬇ Word</button>' : ''}
        <button type="button" class="btn btn-sm" data-frm-exp="json">⬇ JSON</button>
      </div>
    </div>
    ${progressHtml}
    ${stepperHtml}
    ${sectionsHtml}
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px">
      <div style="display:flex;gap:6px">
        ${isWizard && activeStep > 0 ? '<button type="button" class="btn btn-sm" data-frm-prev>← Back</button>' : ''}
        ${isWizard && activeStep < visibleSections.length - 1 ? '<button type="button" class="btn btn-sm btn-primary" data-frm-next>Next Step →</button>' : ''}
      </div>
      <div style="display:flex;gap:6px">
        <button type="button" class="btn btn-sm" data-frm-reset>${escapeHtml(node.resetLabel || 'Reset')}</button>
        <button type="button" class="btn btn-sm btn-primary" data-frm-submit${model.isValid ? '' : ' style="opacity:0.75"'}>${escapeHtml(node.submitLabel || 'Submit')}</button>
      </div>
    </div>
  </section>`;

  host.querySelectorAll<HTMLElement>('[data-frm-key]').forEach((ctrl) => {
    const key = ctrl.dataset.frmKey!;
    const isBool = ctrl.dataset.frmBool === '1';
    const isNum = ctrl.dataset.frmNum === '1';
    const evName = isBool || ctrl.tagName === 'SELECT' ? 'change' : 'input';
    ctrl.addEventListener(evName, () => {
      const next = { ...(formLiveValuesMap.get(node.id) || {}) };
      if (isBool) next[key] = (ctrl as HTMLInputElement).checked;
      else if (isNum) next[key] = Number((ctrl as HTMLInputElement).value);
      else next[key] = (ctrl as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
      formLiveValuesMap.set(node.id, next);
      mountFormBuilderControl(host, node, graph, env, hooks);
      hooks?.onChange?.();
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-frm-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      formActiveStepMap.set(node.id, Number(btn.dataset.frmStep) || 0);
      mountFormBuilderControl(host, node, graph, env, hooks);
    });
  });
  host.querySelector('[data-frm-prev]')?.addEventListener('click', () => {
    formActiveStepMap.set(node.id, Math.max(0, activeStep - 1));
    mountFormBuilderControl(host, node, graph, env, hooks);
  });
  host.querySelector('[data-frm-next]')?.addEventListener('click', () => {
    formActiveStepMap.set(node.id, Math.min(visibleSections.length - 1, activeStep + 1));
    mountFormBuilderControl(host, node, graph, env, hooks);
  });
  host.querySelector('[data-frm-reset]')?.addEventListener('click', () => {
    formLiveValuesMap.delete(node.id);
    formActiveStepMap.set(node.id, 0);
    mountFormBuilderControl(host, node, graph, env, hooks);
  });
  host.querySelector('[data-frm-submit]')?.addEventListener('click', () => {
    if (!model.isValid) {
      showToast(`Fix ${model.errors.length} validation issue(s) before submitting: ${model.errors[0]?.message || ''}`);
      return;
    }
    showToast(`✓ Submitted '${model.title}' (${Object.keys(model.values).length} verified fields)`);
    hooks?.onSubmit?.();
  });
  host.querySelectorAll<HTMLButtonElement>('[data-frm-exp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fmt = btn.dataset.frmExp as 'pdf' | 'docx' | 'json';
      const out = exportFormToFormat(model, fmt);
      triggerBinaryDownload(out.bytes, `${slug(model.title)}.${out.ext}`, out.mime);
      showToast(`Exported filled form as .${out.ext} (${out.bytes.length.toLocaleString()} bytes)`);
    });
  });
}

/* =========================================================================
 * 3. UNIFIED OFFICE OPENXML (.docx, .xlsx, .pptx) & VECTOR PDF VIEWER
 * ========================================================================= */

const officeActiveTabMap = new Map<string, 'docx' | 'xlsx' | 'pptx' | 'pdf' | 'pkg'>();

export function mountOfficeDocumentControl(
  host: HTMLElement,
  node: OfficeDocumentNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  hooks?: { onExport?: () => void }
): void {
  const model = evaluateOfficeDocument(node, graph, env);
  const defaultTab = node.officeFormat === 'all' ? 'docx' : node.officeFormat;
  const activeTab = officeActiveTabMap.get(node.id) || defaultTab;
  const theme = model.themeHex || '#185abd';

  const tabs: Array<{ id: 'docx' | 'xlsx' | 'pptx' | 'pdf' | 'pkg'; label: string }> = [
    { id: 'docx', label: `📄 Word (.docx)` },
    { id: 'xlsx', label: `📊 Excel (.xlsx · ${model.sheets.length})` },
    { id: 'pptx', label: `📽 PowerPoint (.pptx · ${model.slides.length})` },
    { id: 'pdf', label: `📕 Vector PDF` },
    ...(node.showPackageInspector ? [{ id: 'pkg' as const, label: `📦 OpenXML Tree` }] : [])
  ];

  let bodyHtml = '';
  if (activeTab === 'docx') {
    bodyHtml = `<div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:6px;padding:18px 20px;box-shadow:0 2px 10px rgba(15,23,42,0.06)">
      ${model.sections[0]?.headerText ? `<div style="font-size:10px;color:#64748b;text-transform:uppercase;border-bottom:1px solid #e2e8f0;padding-bottom:6px;margin-bottom:12px;display:flex;justify-content:space-between"><span>${escapeHtml(model.sections[0].headerText)}</span>${model.sections[0].watermarkText ? `<span style="color:#94a3b8;font-weight:700">${escapeHtml(model.sections[0].watermarkText)}</span>` : ''}</div>` : ''}
      <h1 style="margin:0 0 4px;font-size:19px;color:${escapeHtml(theme)}">${escapeHtml(model.title)}</h1>
      ${model.subject ? `<p style="margin:0 0 12px;font-size:12px;color:#64748b">${escapeHtml(model.subject)}</p>` : ''}
      ${model.sections.map((s) => `<section style="margin-bottom:12px"><h2 style="margin:0 0 5px;font-size:14.5px;color:#0f172a">${escapeHtml(s.heading)}</h2><p style="margin:0;font-size:12.5px;line-height:1.6;color:#334155;white-space:pre-line">${escapeHtml(s.body)}</p></section>`).join('')}
      ${model.sheets.map((sh) => `<div style="margin:12px 0"><div style="font-size:11.5px;font-weight:700;color:#0f172a;margin-bottom:4px">Embedded Worksheet: ${escapeHtml(sh.name)}</div><table style="width:100%;border-collapse:collapse;font-size:11.5px"><thead><tr>${sh.headers.map((h) => `<th style="background:${escapeHtml(theme)};color:#fff;padding:6px 8px;text-align:left">${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${sh.rows.map((r) => `<tr>${r.map((c) => `<td style="border:1px solid #e2e8f0;padding:5px 8px">${escapeHtml(String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`).join('')}
    </div>`;
  } else if (activeTab === 'xlsx') {
    bodyHtml = model.sheets
      .map((sh) => {
        const colLetters = sh.headers.map((_, idx) => `<th style="background:#f1f5f9;color:#475569;padding:4px 8px;border:1px solid #cbd5e1;font-size:10px;text-align:center">${String.fromCharCode(65 + idx)}</th>`).join('');
        const hdrs = sh.headers.map((h) => `<th style="background:#16a34a;color:#ffffff;padding:6px 8px;border:1px solid #15803d;font-size:11.5px;text-align:left">${escapeHtml(h)}${sh.autoFilter ? ' ▾' : ''}</th>`).join('');
        const rows = sh.rows
          .map((r, ri) => `<tr><td style="background:#f1f5f9;color:#64748b;padding:4px 6px;border:1px solid #cbd5e1;font-size:10px;text-align:center">${ri + 2}</td>${r.map((c) => `<td style="padding:5px 8px;border:1px solid #e2e8f0;font-size:11.5px">${escapeHtml(String(c))}</td>`).join('')}</tr>`)
          .join('');
        const fRows = sh.evaluatedFormulaRows
          .map((fr, fi) => `<tr style="background:#f0fdf4;font-weight:700"><td style="background:#dcfce7;color:#166534;padding:4px 6px;border:1px solid #86efac;font-size:10px;text-align:center">${sh.rows.length + 2 + fi}</td>${fr.values.map((v) => `<td style="padding:5px 8px;border:1px solid #86efac;font-size:11.5px;color:#166534">${escapeHtml(v)}</td>`).join('')}</tr>`)
          .join('');
        return `<div style="margin-bottom:12px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <strong style="font-size:12px;color:#15803d">Worksheet: ${escapeHtml(sh.name)}</strong>
            <span style="font-size:10.5px;color:#64748b">${sh.freezeHeaderRow ? 'Frozen Row 1 · ' : ''}${sh.autoFilter ? 'AutoFilter · ' : ''}${sh.rows.length} rows</span>
          </div>
          <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;background:#ffffff"><thead><tr><th style="background:#f1f5f9;border:1px solid #cbd5e1;width:28px"></th>${colLetters}</tr><tr><th style="background:#16a34a;color:#fff;border:1px solid #15803d;font-size:10px">1</th>${hdrs}</tr></thead><tbody>${rows}${fRows}</tbody></table></div>
        </div>`;
      })
      .join('');
  } else if (activeTab === 'pptx') {
    bodyHtml = `<div style="display:grid;grid-template-columns:1fr;gap:12px">
      ${model.slides
        .map(
          (sl, idx) => `<div style="border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;background:#ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.06)">
            <div style="background:${escapeHtml(sl.accentHex || theme)};color:#ffffff;padding:12px 16px;display:flex;justify-content:space-between;align-items:center">
              <div><div style="font-size:14.5px;font-weight:700">${escapeHtml(sl.title)}</div>${sl.subtitle ? `<div style="font-size:11px;opacity:0.9;margin-top:2px">${escapeHtml(sl.subtitle)}</div>` : ''}</div>
              <span style="font-size:10.5px;background:rgba(255,255,255,0.2);padding:2px 7px;border-radius:999px">Slide ${idx + 1} / ${model.slides.length}</span>
            </div>
            <div style="padding:12px 16px">
              ${sl.bullets.length ? `<ul style="margin:0 0 8px;padding-left:18px;font-size:12px;color:#1e293b;line-height:1.6">${sl.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
              ${sl.table ? `<table style="width:100%;border-collapse:collapse;font-size:11px;margin-top:6px"><thead><tr>${sl.table.headers.map((h) => `<th style="background:#f1f5f9;padding:5px 7px;border:1px solid #cbd5e1;text-align:left">${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${sl.table.rows.map((r) => `<tr>${r.map((c) => `<td style="padding:4px 7px;border:1px solid #e2e8f0">${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
              ${sl.speakerNotes ? `<div style="margin-top:8px;padding-top:6px;border-top:1px dashed #cbd5e1;font-size:10.5px;color:#64748b"><strong>Notes:</strong> ${escapeHtml(sl.speakerNotes)}</div>` : ''}
            </div>
          </div>`
        )
        .join('')}
    </div>`;
  } else if (activeTab === 'pdf') {
    bodyHtml = `<div style="background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:16px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <strong style="font-size:13px;color:#dc2626">Native Vector PDF 1.4 Binary Ready</strong>
        <span class="mono" style="font-size:11px;color:#475569">${model.pdfBytes.length.toLocaleString()} bytes · %PDF-1.4 · ${model.pageSize.toUpperCase()}</span>
      </div>
      <p style="font-size:12px;color:#334155;margin:0 0 10px">Compiled with Type1 Helvetica/Helvetica-Bold fonts, running headers/footers, page numbers, shaded tables, KPI cards, and vector charts (${model.pdfSpec.blocks.length} blocks).</p>
      <button type="button" class="btn btn-sm btn-primary" data-off-exp="pdf">⬇ Download ${escapeHtml(slug(model.title))}.pdf</button>
    </div>`;
  } else {
    const mkTree = (label: string, files: Record<string, string>) =>
      `<div style="margin-bottom:10px"><div style="font-size:11.5px;font-weight:700;color:#0f172a;margin-bottom:4px">${label} (${Object.keys(files).length} XML parts)</div><div class="mono" style="font-size:10.5px;background:#0f172a;color:#e2e8f0;padding:8px 10px;border-radius:6px;max-height:130px;overflow:auto">${Object.entries(files).map(([p, c]) => `${escapeHtml(p)}  <span style="color:#38bdf8">(${c.length} B)</span>`).join('<br/>')}</div></div>`;
    bodyHtml = mkTree('Word OpenXML (.docx)', model.docxPackage.files) + mkTree('Excel OpenXML (.xlsx)', model.xlsxPackage.files) + mkTree('PowerPoint OpenXML (.pptx)', model.pptxPackage.files);
  }

  host.innerHTML = `<article class="lean-office-surface" style="border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;background:#f8fafc;color:#0f172a;font-family:Inter,system-ui,sans-serif">
    <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;padding:8px 12px;background:#ffffff;border-bottom:1px solid #e2e8f0">
      <div style="display:flex;gap:4px;flex-wrap:wrap">
        ${tabs.map((t) => `<button type="button" class="btn btn-sm${activeTab === t.id ? ' btn-primary' : ''}" data-off-tab="${t.id}">${t.label}</button>`).join('')}
      </div>
      ${node.showExportBar ? `<div style="display:flex;gap:4px;flex-wrap:wrap">
        <button type="button" class="btn btn-sm" data-off-exp="docx">⬇ .docx</button>
        <button type="button" class="btn btn-sm" data-off-exp="xlsx">⬇ .xlsx</button>
        <button type="button" class="btn btn-sm" data-off-exp="pptx">⬇ .pptx</button>
        <button type="button" class="btn btn-sm btn-primary" data-off-exp="pdf">⬇ .pdf</button>
      </div>` : ''}
    </div>
    <div style="padding:12px 14px">${bodyHtml}</div>
  </article>`;

  host.querySelectorAll<HTMLButtonElement>('[data-off-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      officeActiveTabMap.set(node.id, btn.dataset.offTab as 'docx' | 'xlsx' | 'pptx' | 'pdf' | 'pkg');
      mountOfficeDocumentControl(host, node, graph, env, hooks);
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-off-exp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fmt = btn.dataset.offExp as 'docx' | 'xlsx' | 'pptx' | 'pdf';
      if (fmt === 'docx') {
        triggerBinaryDownload(model.docxPackage.bytes, `${slug(model.title)}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        showToast(`Exported Word OpenXML .docx (${model.docxPackage.bytes.length.toLocaleString()} bytes)`);
      } else if (fmt === 'xlsx') {
        triggerBinaryDownload(model.xlsxPackage.bytes, `${slug(model.title)}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        showToast(`Exported Excel OpenXML .xlsx (${model.xlsxPackage.bytes.length.toLocaleString()} bytes)`);
      } else if (fmt === 'pptx') {
        triggerBinaryDownload(model.pptxPackage.bytes, `${slug(model.title)}.pptx`, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
        showToast(`Exported PowerPoint OpenXML .pptx (${model.pptxPackage.bytes.length.toLocaleString()} bytes)`);
      } else {
        triggerBinaryDownload(model.pdfBytes, `${slug(model.title)}.pdf`, 'application/pdf');
        showToast(`Exported Native Vector PDF (${model.pdfBytes.length.toLocaleString()} bytes)`);
      }
      hooks?.onExport?.();
    });
  });
}
