import {
  collectEffectiveOfficeReportFormNodes,
  computeInitialStateMap,
  evaluateFormDocument,
  evaluateFullEnv,
  evaluateOfficeDocument,
  evaluateReportDocument,
  sanitizeIdent,
  type SpecGraph
} from '@leanui/core';

export function hasOfficeReportFormNodes(graph: SpecGraph): boolean {
  return collectEffectiveOfficeReportFormNodes(graph).allNodes.length > 0;
}

function esc(s: string | undefined): string {
  return JSON.stringify(s ?? '');
}

/* =========================================================================
 * 1. LEAN 4 FORMAL REPORTING, PROVABLE FORMS & OFFICE SUITE SPECIFICATIONS
 * ========================================================================= */
export function emitLeanOfficeReportsForms(graph: SpecGraph): string[] {
  if (!hasOfficeReportFormNodes(graph)) return [];
  const eff = collectEffectiveOfficeReportFormNodes(graph);
  const lines: string[] = [
    '',
    '/-- =========================================================================',
    '    Data-Driven Reporting, Provable Forms & Office OpenXML / PDF Certificates',
    '    ========================================================================= -/',
    'structure ReportSpec where',
    '  name : String',
    '  title : String',
    '  pageSize : String',
    '  bandCount : Nat',
    '  chartCount : Nat',
    '  deriving Repr, BEq',
    '',
    'structure FormFieldSpec where',
    '  fieldKey : String',
    '  fieldType : String',
    '  required : Bool',
    '  minVal : Int',
    '  maxVal : Int',
    '  deriving Repr, BEq',
    '',
    'structure FormSpec where',
    '  name : String',
    '  title : String',
    '  layoutMode : String',
    '  sectionCount : Nat',
    '  fieldCount : Nat',
    '  deriving Repr, BEq',
    '',
    'structure OfficeSheetSpec where',
    '  sheetName : String',
    '  colCount : Nat',
    '  hasFormulas : Bool',
    '  deriving Repr, BEq',
    '',
    'structure OfficeDocumentSpec where',
    '  name : String',
    '  title : String',
    '  format : String',
    '  sheetCount : Nat',
    '  slideCount : Nat',
    '  sectionCount : Nat',
    '  deriving Repr, BEq',
    ''
  ];

  eff.reports.forEach((r) => {
    const id = sanitizeIdent(r.name, 'rpt');
    lines.push(
      `def report_${id} : ReportSpec := { name := ${esc(r.name)}, title := ${esc(r.title)}, pageSize := ${esc(r.pageSize)}, bandCount := ${eff.reportBands.length}, chartCount := ${eff.reportCharts.length} }`
    );
  });

  eff.formFields.forEach((f) => {
    const id = sanitizeIdent(f.name, 'ff');
    const minV = f.min ?? f.minLength ?? 0;
    const maxV = f.max ?? f.maxLength ?? Math.max(minV, 10000);
    lines.push(
      `def formField_${id} : FormFieldSpec := { fieldKey := ${esc(f.fieldKey)}, fieldType := ${esc(f.fieldType)}, required := ${Boolean(f.required)}, minVal := ${Math.trunc(minV)}, maxVal := ${Math.trunc(maxV)} }`
    );
  });

  eff.forms.forEach((fm) => {
    const id = sanitizeIdent(fm.name, 'frm');
    lines.push(
      `def form_${id} : FormSpec := { name := ${esc(fm.name)}, title := ${esc(fm.title)}, layoutMode := ${esc(fm.layoutMode)}, sectionCount := ${eff.formSections.length}, fieldCount := ${eff.formFields.length} }`
    );
  });

  eff.officeSheets.forEach((sh) => {
    const id = sanitizeIdent(sh.name, 'osh');
    lines.push(
      `def officeSheet_${id} : OfficeSheetSpec := { sheetName := ${esc(sh.sheetName)}, colCount := ${Math.max(1, sh.columns.length)}, hasFormulas := ${Boolean(sh.formulaRows && sh.formulaRows.length > 0)} }`
    );
  });

  eff.officeDocs.forEach((od) => {
    const id = sanitizeIdent(od.name, 'odoc');
    lines.push(
      `def officeDoc_${id} : OfficeDocumentSpec := { name := ${esc(od.name)}, title := ${esc(od.title)}, format := ${esc(od.officeFormat)}, sheetCount := ${eff.officeSheets.length}, slideCount := ${eff.officeSlides.length}, sectionCount := ${eff.officeSections.length} }`
    );
  });

  lines.push('');
  eff.reports.forEach((r) => {
    const id = sanitizeIdent(r.name, 'rpt');
    lines.push(`theorem report_${id}_title_nonempty : report_${id}.title != "" := by decide`);
  });
  eff.formFields.forEach((f) => {
    if (f.min !== undefined && f.max !== undefined && f.min <= f.max) {
      const id = sanitizeIdent(f.name, 'ff');
      lines.push(`theorem formField_${id}_bounds_valid : formField_${id}.minVal <= formField_${id}.maxVal := by decide`);
    }
  });
  eff.forms.forEach((fm) => {
    const id = sanitizeIdent(fm.name, 'frm');
    lines.push(`theorem form_${id}_title_nonempty : form_${id}.title != "" := by decide`);
  });
  eff.officeSheets.forEach((sh) => {
    const id = sanitizeIdent(sh.name, 'osh');
    if (sh.sheetName.length >= 1 && sh.sheetName.length <= 31) {
      lines.push(
        `theorem officeSheet_${id}_name_excel_valid : officeSheet_${id}.sheetName.length >= 1 ∧ officeSheet_${id}.sheetName.length <= 31 := by decide`
      );
    }
  });
  eff.officeDocs.forEach((od) => {
    const id = sanitizeIdent(od.name, 'odoc');
    lines.push(`theorem officeDoc_${id}_title_nonempty : officeDoc_${id}.title != "" := by decide`);
  });

  return lines;
}

/* =========================================================================
 * 2. REACT / TYPESCRIPT REPORTING, FORMS & OFFICE SUITE RUNTIME EMITTER
 * ========================================================================= */
export function emitTsOfficeReportsFormsRuntime(graph: SpecGraph): string {
  if (!hasOfficeReportFormNodes(graph)) return '';
  const eff = collectEffectiveOfficeReportFormNodes(graph);
  const env = evaluateFullEnv(graph, computeInitialStateMap(graph));
  const reportPayloads = eff.reports.map((r) => {
    const m = evaluateReportDocument(r, graph, env);
    return { name: r.name, title: m.title, subtitle: m.subtitle, kpis: m.kpis, columns: m.columns.map((c) => c.label), rowCount: m.rows.length, charts: m.charts.map((c) => ({ title: c.title, chartKind: c.chartKind, series: c.series })) };
  });
  const formPayloads = eff.forms.map((fm) => {
    const m = evaluateFormDocument(fm, graph, env);
    return { name: fm.name, title: m.title, layoutMode: m.layoutMode, sections: m.sections.map((s) => ({ title: s.title, fields: s.fields.map((f) => ({ key: f.fieldKey, label: f.label, type: f.node.fieldType, required: Boolean(f.node.required), defaultValue: f.value })) })) };
  });
  const officePayloads = eff.officeDocs.map((od) => {
    const m = evaluateOfficeDocument(od, graph, env);
    return { name: od.name, title: m.title, format: m.officeFormat, sheets: m.sheets.map((s) => ({ name: s.name, headers: s.headers, rows: s.rows })), slides: m.slides.map((s) => ({ title: s.title, bullets: s.bullets })), docxParts: Object.keys(m.docxPackage.files), xlsxParts: Object.keys(m.xlsxPackage.files), pptxParts: Object.keys(m.pptxPackage.files) };
  });

  return `
/* === Data-Driven Reporting, Provable Forms & Office OpenXML / PDF Runtime === */
export const LEANUI_REPORTS = ${JSON.stringify(reportPayloads, null, 2)} as const;
export const LEANUI_FORMS = ${JSON.stringify(formPayloads, null, 2)} as const;
export const LEANUI_OFFICE_DOCS = ${JSON.stringify(officePayloads, null, 2)} as const;

export function LeanReportView(props: { name: string; title: string; subtitle?: string }) {
  const spec = LEANUI_REPORTS.find((r) => r.name === props.name) || LEANUI_REPORTS[0];
  return (
    <section style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: 16, background: '#ffffff', color: '#0f172a' }}>
      <h2 style={{ margin: '0 0 4px', color: '#2563eb' }}>{spec?.title || props.title}</h2>
      {props.subtitle && <p style={{ margin: '0 0 12px', color: '#64748b', fontSize: 13 }}>{props.subtitle}</p>}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        {(spec?.kpis || []).map((k, i) => (
          <div key={i} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
            <div style={{ fontSize: 11, color: '#64748b' }}>{k.label}</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: k.accentHex }}>{k.value}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 12, color: '#475569' }}>{spec?.rowCount ?? 0} live rows · {(spec?.charts || []).length} vector chart(s) · PDF/DOCX/XLSX/PPTX export ready</div>
    </section>
  );
}

export function LeanFormBuilderView(props: { name: string; title: string; onSubmit?: () => void }) {
  const spec = LEANUI_FORMS.find((f) => f.name === props.name) || LEANUI_FORMS[0];
  const [vals, setVals] = React.useState<Record<string, string>>({});
  return (
    <form onSubmit={(e) => { e.preventDefault(); props.onSubmit?.(); }} style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: 16, background: '#ffffff', color: '#0f172a' }}>
      <h2 style={{ margin: '0 0 10px', color: '#10b981' }}>{spec?.title || props.title}</h2>
      {(spec?.sections || []).map((sec, si) => (
        <fieldset key={si} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12, marginBottom: 10 }}>
          <legend style={{ fontWeight: 600, fontSize: 13 }}>{sec.title}</legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {sec.fields.map((f) => (
              <label key={f.key} style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                <span>{f.label}{f.required ? ' *' : ''}</span>
                <input value={vals[f.key] ?? String(f.defaultValue ?? '')} onChange={(e) => setVals((prev) => ({ ...prev, [f.key]: e.target.value }))} style={{ padding: '6px 8px', border: '1px solid #cbd5e1', borderRadius: 6 }} />
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <button type="submit" style={{ padding: '8px 14px', borderRadius: 6, background: '#10b981', color: '#fff', border: 'none', fontWeight: 600 }}>Submit Verified Form</button>
    </form>
  );
}

export function LeanOfficeDocumentView(props: { name: string; title: string }) {
  const spec = LEANUI_OFFICE_DOCS.find((o) => o.name === props.name) || LEANUI_OFFICE_DOCS[0];
  return (
    <section style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: 16, background: '#ffffff', color: '#0f172a' }}>
      <h2 style={{ margin: '0 0 8px', color: '#185abd' }}>{spec?.title || props.title}</h2>
      <div style={{ fontSize: 12, color: '#475569' }}>
        Word (.docx: {spec?.docxParts.length ?? 0} parts) · Excel (.xlsx: {spec?.sheets.length ?? 0} sheets) · PowerPoint (.pptx: {spec?.slides.length ?? 0} slides) · Vector PDF
      </div>
    </section>
  );
}
`;
}

/* =========================================================================
 * 3. STANDALONE HTML / JS REPORTING, FORMS & OFFICE RUNTIME EMITTER
 * ========================================================================= */
export function emitJsOfficeReportsFormsRuntime(graph: SpecGraph): string {
  if (!hasOfficeReportFormNodes(graph)) return '';
  const eff = collectEffectiveOfficeReportFormNodes(graph);
  const env = evaluateFullEnv(graph, computeInitialStateMap(graph));
  const reports = eff.reports.map((r) => {
    const m = evaluateReportDocument(r, graph, env);
    return { name: r.name, title: m.title, kpis: m.kpis, columns: m.columns.map((c) => c.label), rowCount: m.rows.length };
  });
  const forms = eff.forms.map((f) => {
    const m = evaluateFormDocument(f, graph, env);
    return { name: f.name, title: m.title, sections: m.sections.map((s) => ({ title: s.title, fieldCount: s.fields.length })), isValid: m.isValid };
  });
  const offices = eff.officeDocs.map((o) => {
    const m = evaluateOfficeDocument(o, graph, env);
    return { name: o.name, title: m.title, sheets: m.sheets.length, slides: m.slides.length, sections: m.sections.length };
  });
  return `
    /* === Standalone Browser Reporting, Provable Forms & Office OpenXML Runtime === */
    const __LEANUI_REPORTS__ = ${JSON.stringify(reports)};
    const __LEANUI_FORMS__ = ${JSON.stringify(forms)};
    const __LEANUI_OFFICE_DOCS__ = ${JSON.stringify(offices)};
`;
}

/* =========================================================================
 * 4. UNO PLATFORM / C# REPORTING, FORMS & OFFICE OPENXML EMITTER
 * ========================================================================= */
export function emitCSharpOfficeReportsForms(graph: SpecGraph, nsName: string): string {
  if (!hasOfficeReportFormNodes(graph)) return '';
  const eff = collectEffectiveOfficeReportFormNodes(graph);
  return [
    '',
    `// === Data-Driven Reporting, Provable Forms & Office OpenXML Suite (${nsName}) ===`,
    `namespace ${nsName}.OfficeSuite;`,
    '',
    'public sealed record ReportDefinitionSpec(string Name, string Title, string GroupByField, int BandCount, int ChartCount);',
    'public sealed record FormFieldDefinitionSpec(string FieldKey, string FieldType, string Label, bool Required, double? Min, double? Max);',
    'public sealed record OfficeWorkbookSheetSpec(string SheetName, string[] Columns, bool HasFormulas);',
    'public sealed record OfficeSlideDeckSpec(string Title, string Layout, int BulletCount);',
    '',
    'public static class LeanUiOfficeSuiteCatalog',
    '{',
    '    public static IReadOnlyList<ReportDefinitionSpec> Reports { get; } = new ReportDefinitionSpec[]',
    '    {',
    ...eff.reports.map((r) => `        new(${esc(r.name)}, ${esc(r.title)}, ${esc(r.groupByField || '')}, ${eff.reportBands.length}, ${eff.reportCharts.length}),`),
    '    };',
    '    public static IReadOnlyList<FormFieldDefinitionSpec> FormFields { get; } = new FormFieldDefinitionSpec[]',
    '    {',
    ...eff.formFields.map((f) => `        new(${esc(f.fieldKey)}, ${esc(f.fieldType)}, ${esc(f.label)}, ${Boolean(f.required)}, ${f.min !== undefined ? f.min : 'null'}, ${f.max !== undefined ? f.max : 'null'}),`),
    '    };',
    '    public static IReadOnlyList<OfficeWorkbookSheetSpec> Sheets { get; } = new OfficeWorkbookSheetSpec[]',
    '    {',
    ...eff.officeSheets.map((s) => `        new(${esc(s.sheetName)}, new[] { ${s.columns.map((c) => esc(c.header)).join(', ')} }, ${Boolean(s.formulaRows && s.formulaRows.length)}),`),
    '    };',
    '    public static IReadOnlyList<OfficeSlideDeckSpec> Slides { get; } = new OfficeSlideDeckSpec[]',
    '    {',
    ...eff.officeSlides.map((s) => `        new(${esc(s.title)}, ${esc(s.slideLayout)}, ${s.bullets.length}),`),
    '    };',
    '}'
  ].join('\n');
}

/* =========================================================================
 * 5. FERROUI / RUST REPORTING, FORMS & OFFICE OPENXML EMITTER
 * ========================================================================= */
export function emitRustOfficeReportsForms(graph: SpecGraph): string {
  if (!hasOfficeReportFormNodes(graph)) return '';
  const eff = collectEffectiveOfficeReportFormNodes(graph);
  return [
    '',
    '// === FerroUI Data-Driven Reporting, Provable Forms & Office OpenXML Suite ===',
    '#[derive(Debug, Clone)]',
    'pub struct ReportCatalogItem { pub name: &\'static str, pub title: &\'static str, pub bands: usize, pub charts: usize }',
    '#[derive(Debug, Clone)]',
    'pub struct FormFieldSpec { pub key: &\'static str, pub field_type: &\'static str, pub required: bool }',
    '#[derive(Debug, Clone)]',
    'pub struct OfficeSheetSpec { pub sheet_name: &\'static str, pub columns: usize, pub has_formulas: bool }',
    '',
    'pub const REPORT_CATALOG: &[ReportCatalogItem] = &[',
    ...eff.reports.map((r) => `    ReportCatalogItem { name: ${esc(r.name)}, title: ${esc(r.title)}, bands: ${eff.reportBands.length}, charts: ${eff.reportCharts.length} },`),
    '];',
    'pub const FORM_FIELDS: &[FormFieldSpec] = &[',
    ...eff.formFields.map((f) => `    FormFieldSpec { key: ${esc(f.fieldKey)}, field_type: ${esc(f.fieldType)}, required: ${Boolean(f.required)} },`),
    '];',
    'pub const OFFICE_SHEETS: &[OfficeSheetSpec] = &[',
    ...eff.officeSheets.map((s) => `    OfficeSheetSpec { sheet_name: ${esc(s.sheetName)}, columns: ${s.columns.length}, has_formulas: ${Boolean(s.formulaRows && s.formulaRows.length)} },`),
    '];'
  ].join('\n');
}
