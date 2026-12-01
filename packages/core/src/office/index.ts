import { ExprEngine } from '../expr/index.js';
import {
  interpolateDocText,
  parseMarkdownToBlocks,
  serializeInlinesToPlainText
} from '../richtext/index.js';
import type {
  DocTableRowNode,
  FormBuilderNode,
  FormFieldNode,
  FormSectionNode,
  GraphEdge,
  GraphNode,
  OfficeDocumentNode,
  OfficeSectionNode,
  OfficeSheetNode,
  OfficeSlideNode,
  ReportAggregateFn,
  ReportBandNode,
  ReportChartNode,
  ReportDocumentNode,
  ReportFieldNode,
  ReportValueFormat,
  RuntimeRecord,
  RuntimeStateMap,
  SpecGraph
} from '../types.js';
import { escapeHtml } from '../utils.js';
import { buildDocxPackage } from './docx-writer.js';
import { buildVectorPdfDocument, type PdfBlockSpec, type PdfDocumentSpec } from './pdf-writer.js';
import { buildPptxPackage, type PptxSlideSpec } from './pptx-writer.js';
import { buildXlsxPackage, evaluateExcelFormula, type XlsxSheetSpec } from './xlsx-writer.js';

export * from './zip.js';
export * from './pdf-writer.js';
export * from './docx-writer.js';
export * from './xlsx-writer.js';
export * from './pptx-writer.js';

const OFFICE_REPORT_FORM_KINDS = new Set([
  'report_document',
  'report_band',
  'report_field',
  'report_chart',
  'form_builder',
  'form_section',
  'form_field',
  'office_document',
  'office_sheet',
  'office_slide',
  'office_section'
]);

export interface EffectiveOfficeReportFormCollection {
  reports: ReportDocumentNode[];
  reportBands: ReportBandNode[];
  reportFields: ReportFieldNode[];
  reportCharts: ReportChartNode[];
  forms: FormBuilderNode[];
  formSections: FormSectionNode[];
  formFields: FormFieldNode[];
  officeDocs: OfficeDocumentNode[];
  officeSheets: OfficeSheetNode[];
  officeSlides: OfficeSlideNode[];
  officeSections: OfficeSectionNode[];
  allNodes: GraphNode[];
}

export function collectEffectiveOfficeReportFormNodes(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>
): EffectiveOfficeReportFormCollection {
  const res: EffectiveOfficeReportFormCollection = {
    reports: [],
    reportBands: [],
    reportFields: [],
    reportCharts: [],
    forms: [],
    formSections: [],
    formFields: [],
    officeDocs: [],
    officeSheets: [],
    officeSlides: [],
    officeSections: [],
    allNodes: []
  };
  const seen = new Set<string>();

  const walk = (nodes: readonly GraphNode[], depth: number) => {
    if (depth > 6) return;
    for (const n of nodes) {
      if (OFFICE_REPORT_FORM_KINDS.has(n.kind) && !seen.has(n.id)) {
        seen.add(n.id);
        res.allNodes.push(n);
        if (n.kind === 'report_document') res.reports.push(n);
        else if (n.kind === 'report_band') res.reportBands.push(n);
        else if (n.kind === 'report_field') res.reportFields.push(n);
        else if (n.kind === 'report_chart') res.reportCharts.push(n);
        else if (n.kind === 'form_builder') res.forms.push(n);
        else if (n.kind === 'form_section') res.formSections.push(n);
        else if (n.kind === 'form_field') res.formFields.push(n);
        else if (n.kind === 'office_document') res.officeDocs.push(n);
        else if (n.kind === 'office_sheet') res.officeSheets.push(n);
        else if (n.kind === 'office_slide') res.officeSlides.push(n);
        else if (n.kind === 'office_section') res.officeSections.push(n);
      }
      if ('subGraph' in n && n.subGraph && Array.isArray(n.subGraph.nodes) && n.subGraph.nodes.length > 0) {
        walk(n.subGraph.nodes, depth + 1);
      }
    }
  };
  walk(graph.nodes, 0);
  return res;
}

function evalExprSafe(expr: string | undefined, env: RuntimeStateMap): unknown {
  const trimmed = String(expr ?? '').trim();
  if (!trimmed) return undefined;
  if (trimmed in env) return env[trimmed];
  try {
    const ast = ExprEngine.parse(trimmed);
    return ExprEngine.evaluate(ast, env);
  } catch {
    return undefined;
  }
}

function evalBoolSafe(expr: string | undefined, env: RuntimeStateMap, fallback = true): boolean {
  const trimmed = String(expr ?? '').trim();
  if (!trimmed) return fallback;
  const v = evalExprSafe(trimmed, env);
  if (v === undefined) return fallback;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.length > 0 && v !== 'false';
  return Boolean(v);
}

export function formatReportValue(
  raw: unknown,
  format: ReportValueFormat = 'text',
  currencySymbol = '$',
  decimals = 0
): string {
  if (raw === undefined || raw === null) return '';
  const num = typeof raw === 'number' ? raw : Number(String(raw).replace(/[^0-9.-]/g, ''));
  if (format === 'currency' && !Number.isNaN(num)) {
    return `${currencySymbol}${num.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
  }
  if (format === 'percent' && !Number.isNaN(num)) {
    return `${num.toFixed(decimals)}%`;
  }
  if (format === 'number' && !Number.isNaN(num)) {
    return num.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }
  return String(raw);
}

function computeAggregate(fn: ReportAggregateFn, rows: RuntimeRecord[], fieldName: string, expr?: string): number {
  if (fn === 'count') return rows.length;
  const nums: number[] = [];
  for (const r of rows) {
    const raw = expr?.trim() ? evalExprSafe(expr, r as RuntimeStateMap) : r[fieldName];
    const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').replace(/[^0-9.-]/g, ''));
    if (!Number.isNaN(n)) nums.push(n);
  }
  if (!nums.length) return 0;
  if (fn === 'sum') return nums.reduce((a, b) => a + b, 0);
  if (fn === 'avg') return nums.reduce((a, b) => a + b, 0) / nums.length;
  if (fn === 'min') return Math.min(...nums);
  if (fn === 'max') return Math.max(...nums);
  return 0;
}

function resolveWiredRows(targetId: string, portId: string, graph: SpecGraph, env: RuntimeStateMap): RuntimeRecord[] {
  const edge = graph.edges.find((e) => e.toNode === targetId && e.toPort === portId);
  if (!edge) return [];
  const src = graph.nodes.find((n) => n.id === edge.fromNode);
  if (!src) return [];
  const val = env[src.name];
  return Array.isArray(val) ? (val as RuntimeRecord[]) : [];
}

/* =========================================================================
 * 1. DATA-DRIVEN BANDED REPORTING ENGINE
 * ========================================================================= */

export interface EvaluatedReportChart {
  id: string;
  title: string;
  chartKind: ReportChartNode['chartKind'];
  series: Array<{ label: string; value: number; colorHex: string }>;
  svg: string;
}

export interface EvaluatedReportGroup {
  key: string;
  rows: RuntimeRecord[];
  aggregates: Record<string, string>;
}

export interface EvaluatedReportModel {
  title: string;
  subtitle: string;
  author: string;
  pageSize: ReportDocumentNode['pageSize'];
  orientation: ReportDocumentNode['orientation'];
  themeHex: string;
  headerText: string;
  footerText: string;
  rows: RuntimeRecord[];
  groupByField: string;
  groups: EvaluatedReportGroup[];
  columns: Array<{ key: string; label: string; format: ReportValueFormat; currencySymbol: string; decimals: number; align: 'left' | 'center' | 'right'; expr?: string }>;
  kpis: Array<{ label: string; value: string; accentHex: string }>;
  charts: EvaluatedReportChart[];
  callouts: Array<{ title: string; body: string; accentHex: string }>;
  bands: Array<{ id: string; bandKind: ReportBandNode['bandKind']; title: string }>;
  pdfSpec: PdfDocumentSpec;
}

export function renderReportChartSvg(
  chart: Pick<ReportChartNode, 'chartKind' | 'title' | 'showLegend' | 'showValues' | 'widthPx' | 'heightPx'>,
  series: Array<{ label: string; value: number; colorHex: string }>
): string {
  const w = Math.max(240, chart.widthPx || 440);
  const h = Math.max(140, chart.heightPx || 200);
  if (!series.length) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" height="${h}"><rect width="${w}" height="${h}" rx="8" fill="#f8fafc" stroke="#e2e8f0"/><text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-size="12" fill="#64748b">No data series</text></svg>`;
  }

  const maxV = Math.max(1, ...series.map((s) => Math.abs(s.value)));
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" style="max-height:${h}px;display:block">`,
    `<rect width="${w}" height="${h}" rx="8" fill="#ffffff" stroke="#e2e8f0"/>`,
    `<text x="14" y="22" font-family="Inter,system-ui,sans-serif" font-size="12" font-weight="700" fill="#0f172a">${escapeHtml(chart.title)}</text>`
  ];

  if (chart.chartKind === 'pie' || chart.chartKind === 'donut') {
    const cx = Math.min(w * 0.34, 120);
    const cy = h * 0.56;
    const r = Math.min(cx - 20, h * 0.34);
    const total = Math.max(1, series.reduce((a, b) => a + Math.abs(b.value), 0));
    let angle = -Math.PI / 2;
    series.forEach((pt, idx) => {
      const slice = (Math.abs(pt.value) / total) * Math.PI * 2;
      const x1 = cx + r * Math.cos(angle);
      const y1 = cy + r * Math.sin(angle);
      const x2 = cx + r * Math.cos(angle + slice);
      const y2 = cy + r * Math.sin(angle + slice);
      const large = slice > Math.PI ? 1 : 0;
      parts.push(`<path d="M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${escapeHtml(pt.colorHex)}" stroke="#fff" stroke-width="1.5"/>`);
      angle += slice;
      const ly = 44 + idx * 20;
      if (ly < h - 8) {
        parts.push(`<rect x="${Math.round(cx + r + 24)}" y="${ly - 9}" width="10" height="10" rx="2" fill="${escapeHtml(pt.colorHex)}"/>`);
        parts.push(`<text x="${Math.round(cx + r + 40)}" y="${ly}" font-family="Inter,system-ui,sans-serif" font-size="10.5" fill="#334155">${escapeHtml(pt.label)} (${Math.round((Math.abs(pt.value) / total) * 100)}%)</text>`);
      }
    });
    if (chart.chartKind === 'donut') {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="${Math.round(r * 0.52)}" fill="#ffffff"/>`);
    }
  } else if (chart.chartKind === 'line' || chart.chartKind === 'area' || chart.chartKind === 'sparkline') {
    const padL = 24;
    const padR = 16;
    const padT = 36;
    const padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const pts = series.map((pt, idx) => {
      const x = padL + (series.length === 1 ? plotW / 2 : (idx / (series.length - 1)) * plotW);
      const y = padT + plotH - (Math.abs(pt.value) / maxV) * plotH;
      return { x, y, pt };
    });
    const stroke = series[0]?.colorHex || '#2563eb';
    const dLine = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    if (chart.chartKind === 'area') {
      const dArea = `${dLine} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
      parts.push(`<path d="${dArea}" fill="${escapeHtml(stroke)}" fill-opacity="0.16"/>`);
    }
    parts.push(`<path d="${dLine}" fill="none" stroke="${escapeHtml(stroke)}" stroke-width="2.4" stroke-linecap="round"/>`);
    pts.forEach(({ x, y, pt }) => {
      parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="${escapeHtml(pt.colorHex)}"/>`);
      parts.push(`<text x="${x.toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="9.5" fill="#64748b">${escapeHtml(pt.label.slice(0, 10))}</text>`);
    });
  } else if (chart.chartKind === 'horizontal_bar') {
    const padL = 92;
    const padR = 46;
    const padT = 34;
    const rowH = Math.max(18, Math.min(28, (h - padT - 12) / series.length));
    series.forEach((pt, idx) => {
      const y = padT + idx * rowH;
      const bw = Math.max(4, (Math.abs(pt.value) / maxV) * (w - padL - padR));
      parts.push(`<text x="${padL - 8}" y="${y + rowH * 0.65}" text-anchor="end" font-size="10" fill="#334155">${escapeHtml(pt.label.slice(0, 14))}</text>`);
      parts.push(`<rect x="${padL}" y="${y + 3}" width="${bw.toFixed(1)}" height="${Math.max(8, rowH - 8)}" rx="3" fill="${escapeHtml(pt.colorHex)}"/>`);
      parts.push(`<text x="${(padL + bw + 6).toFixed(1)}" y="${y + rowH * 0.65}" font-size="10" font-weight="600" fill="#0f172a">${Math.round(pt.value).toLocaleString()}</text>`);
    });
  } else {
    // vertical bar
    const padL = 22;
    const padR = 16;
    const padT = 38;
    const padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const gap = 10;
    const bw = Math.max(14, Math.min(54, (plotW - gap * (series.length - 1)) / series.length));
    parts.push(`<line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="#cbd5e1" stroke-width="1"/>`);
    series.forEach((pt, idx) => {
      const x = padL + idx * (bw + gap);
      const bh = Math.max(4, (Math.abs(pt.value) / maxV) * plotH);
      const y = padT + plotH - bh;
      parts.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${escapeHtml(pt.colorHex)}"/>`);
      if (chart.showValues !== false) {
        parts.push(`<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="#0f172a">${Math.round(pt.value).toLocaleString()}</text>`);
      }
      parts.push(`<text x="${(x + bw / 2).toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="9.5" fill="#64748b">${escapeHtml(pt.label.slice(0, 10))}</text>`);
    });
  }

  parts.push('</svg>');
  return parts.join('');
}

export function evaluateReportDocument(
  reportNode: ReportDocumentNode,
  graph: SpecGraph,
  env: RuntimeStateMap
): EvaluatedReportModel {
  let rows = resolveWiredRows(reportNode.id, 'data', graph, env);
  const collectedBands: ReportBandNode[] = [];
  const collectedFields: ReportFieldNode[] = [];
  const collectedCharts: ReportChartNode[] = [];
  const callouts: Array<{ title: string; body: string; accentHex: string }> = [];

  const collectFromScope = (scope: SpecGraph, targetId: string | null, depth: number) => {
    if (depth > 5) return;
    const candidates = targetId
      ? scope.edges
          .filter((e) => e.toNode === targetId && (e.toPort === 'bands' || e.toPort === 'parts' || e.toPort === 'blocks'))
          .map((e) => scope.nodes.find((n) => n.id === e.fromNode))
          .filter((n): n is GraphNode => Boolean(n))
          .sort((a, b) => a.y - b.y || a.x - b.x)
      : [...scope.nodes].sort((a, b) => a.y - b.y || a.x - b.x);

    for (const n of candidates) {
      if (n.kind === 'report_band') {
        collectedBands.push(n);
        if (!rows.length) {
          const bandRows = resolveWiredRows(n.id, 'data', scope, env);
          if (bandRows.length) rows = bandRows;
        }
        collectFromScope(scope, n.id, depth + 1);
        if (n.subGraph?.nodes?.length) collectFromScope(n.subGraph, null, depth + 1);
      } else if (n.kind === 'report_field') {
        collectedFields.push(n);
      } else if (n.kind === 'report_chart') {
        collectedCharts.push(n);
      } else if (n.kind === 'doc_callout') {
        callouts.push({
          title: interpolateDocText(n.title || n.name, env),
          body: interpolateDocText(n.body || '', env),
          accentHex: n.accentHex || reportNode.themeHex || '#2563eb'
        });
      } else if (n.kind === 'subprogram' && n.subGraph?.nodes?.length) {
        collectFromScope(n.subGraph, null, depth + 1);
      } else if (n.kind === 'doc_fragment' && n.subGraph?.nodes?.length && evalBoolSafe(n.conditionExpr, env, true)) {
        collectFromScope(n.subGraph, null, depth + 1);
      }
    }
  };

  if (reportNode.subGraph?.nodes?.length) collectFromScope(reportNode.subGraph, null, 0);
  collectFromScope(graph, reportNode.id, 0);

  // Filter & Sort rows based on detail band or report settings
  const detailBand = collectedBands.find((b) => b.bandKind === 'detail');
  if (detailBand?.filterExpr?.trim()) {
    rows = rows.filter((r) => evalBoolSafe(detailBand.filterExpr, { ...env, ...r }, true));
  }
  const sortField = reportNode.sortByField || detailBand?.sortByField || '';
  const sortDir = reportNode.sortDir || detailBand?.sortDir || 'asc';
  if (sortField) {
    rows = [...rows].sort((a, b) => {
      const av = a[sortField];
      const bv = b[sortField];
      const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av ?? '').localeCompare(String(bv ?? ''));
      return sortDir === 'desc' ? -cmp : cmp;
    });
  }

  // Columns from column/formula report_fields (or inferred from rows)
  const colFields = collectedFields.filter((f) => f.fieldKind === 'column' || f.fieldKind === 'formula');
  const columns = colFields.length
    ? colFields.map((f) => ({
        key: f.fieldName || f.name,
        label: interpolateDocText(f.label || f.fieldName || f.name, env),
        format: f.format || 'text',
        currencySymbol: f.currencySymbol || '$',
        decimals: f.decimals ?? 0,
        align: f.align || (f.format === 'currency' || f.format === 'number' || f.format === 'percent' ? 'right' : 'left'),
        expr: f.fieldKind === 'formula' ? f.expr : undefined
      }))
    : rows.length
      ? Object.keys(rows[0]).map((k) => ({
          key: k,
          label: k,
          format: 'text' as ReportValueFormat,
          currencySymbol: '$',
          decimals: 0,
          align: 'left' as const,
          expr: undefined as string | undefined
        }))
      : [];

  // KPIs & Aggregates
  const kpiFields = collectedFields.filter((f) => f.fieldKind === 'kpi' || f.fieldKind === 'aggregate');
  const kpis = kpiFields.map((f) => {
    const val = f.fieldKind === 'aggregate'
      ? computeAggregate(f.aggregateFn || 'sum', rows, f.fieldName, f.expr)
      : f.expr?.trim()
        ? evalExprSafe(f.expr, env) ?? computeAggregate(f.aggregateFn || 'sum', rows, f.fieldName)
        : computeAggregate(f.aggregateFn || 'sum', rows, f.fieldName);
    return {
      label: interpolateDocText(f.label || f.name, env),
      value: formatReportValue(val, f.format, f.currencySymbol || '$', f.decimals ?? 0),
      accentHex: f.accentHex || reportNode.themeHex || '#2563eb'
    };
  });

  // Grouping
  const groupBand = collectedBands.find((b) => b.bandKind === 'group_header' && b.groupByField);
  const groupByField = reportNode.groupByField || groupBand?.groupByField || '';
  const groups: EvaluatedReportGroup[] = [];
  if (groupByField && rows.length > 0) {
    const byKey = new Map<string, RuntimeRecord[]>();
    for (const r of rows) {
      const k = String(r[groupByField] ?? 'Other');
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k)!.push(r);
    }
    for (const [key, gRows] of byKey.entries()) {
      const aggregates: Record<string, string> = {};
      for (const f of kpiFields) {
        const v = computeAggregate(f.aggregateFn || 'sum', gRows, f.fieldName, f.expr);
        aggregates[f.label || f.fieldName] = formatReportValue(v, f.format, f.currencySymbol || '$', f.decimals ?? 0);
      }
      groups.push({ key, rows: gRows, aggregates });
    }
  } else {
    groups.push({ key: 'All Records', rows, aggregates: {} });
  }

  // Charts
  const defaultPalette = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#0ea5e9'];
  const charts: EvaluatedReportChart[] = collectedCharts.map((ch) => {
    const chRows = resolveWiredRows(ch.id, 'data', graph, env);
    const srcRows = chRows.length ? chRows : rows;
    const palette = (ch.paletteHex || '').split(',').map((s) => s.trim()).filter(Boolean);
    const colors = palette.length ? palette : defaultPalette;
    // Aggregate by labelField so grouped charts never duplicate labels
    const aggMap = new Map<string, number>();
    for (const r of srcRows) {
      const lbl = String(r[ch.labelField] ?? 'Item');
      const rawV = ch.seriesExpr?.trim() ? evalExprSafe(ch.seriesExpr, { ...env, ...r }) : r[ch.valueField];
      const v = typeof rawV === 'number' ? rawV : Number(String(rawV ?? 0).replace(/[^0-9.-]/g, '')) || 0;
      aggMap.set(lbl, (aggMap.get(lbl) ?? 0) + v);
    }
    const series = [...aggMap.entries()].map(([label, value], idx) => ({
      label,
      value,
      colorHex: colors[idx % colors.length]
    }));
    return {
      id: ch.id,
      title: interpolateDocText(ch.title || ch.name, env),
      chartKind: ch.chartKind || 'bar',
      series,
      svg: renderReportChartSvg(ch, series)
    };
  });

  // Build unified PdfDocumentSpec (used for PDF, Word .docx, Excel .xlsx, PowerPoint .pptx!)
  const pdfBlocks: PdfBlockSpec[] = [];
  if (kpis.length > 0) pdfBlocks.push({ kind: 'kpi_row', items: kpis });
  for (const ch of charts) {
    pdfBlocks.push({ kind: 'chart', chartKind: ch.chartKind, title: ch.title, series: ch.series });
  }
  for (const grp of groups) {
    if (groupByField) {
      const aggSummary = Object.entries(grp.aggregates).map(([k, v]) => `${k}: ${v}`).join('  |  ');
      pdfBlocks.push({ kind: 'heading', level: 2, text: `${groupByField}: ${grp.key}${aggSummary ? ` (${aggSummary})` : ''}` });
    }
    if (columns.length > 0) {
      pdfBlocks.push({
        kind: 'table',
        headers: columns.map((c) => c.label),
        rows: grp.rows.map((r) =>
          columns.map((c) => {
            const raw = c.expr ? evalExprSafe(c.expr, { ...env, ...r }) : r[c.key];
            return formatReportValue(raw, c.format, c.currencySymbol, c.decimals);
          })
        )
      });
    }
  }
  for (const co of callouts) {
    pdfBlocks.push({ kind: 'callout', title: co.title, body: co.body, accentHex: co.accentHex });
  }

  const title = interpolateDocText(reportNode.title || reportNode.name, env);
  const subtitle = interpolateDocText(reportNode.subtitle || '', env);
  const author = interpolateDocText(reportNode.author || '', env);
  const headerText = interpolateDocText(reportNode.headerText || '', env);
  const footerText = interpolateDocText(reportNode.footerText || '', env);

  return {
    title,
    subtitle,
    author,
    pageSize: reportNode.pageSize || 'a4',
    orientation: reportNode.orientation || 'portrait',
    themeHex: reportNode.themeHex || '#2563eb',
    headerText,
    footerText,
    rows,
    groupByField,
    groups,
    columns,
    kpis,
    charts,
    callouts,
    bands: collectedBands.map((b) => ({ id: b.id, bandKind: b.bandKind, title: b.title })),
    pdfSpec: {
      title,
      subtitle,
      author,
      pageSize: reportNode.pageSize || 'a4',
      orientation: reportNode.orientation || 'portrait',
      themeHex: reportNode.themeHex || '#2563eb',
      headerText,
      footerText,
      blocks: pdfBlocks
    }
  };
}

export function exportReportToFormat(
  model: EvaluatedReportModel,
  format: 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'csv'
): { bytes: Uint8Array; mime: string; ext: string; files?: Record<string, string> } {
  if (format === 'pdf') {
    return { bytes: buildVectorPdfDocument(model.pdfSpec), mime: 'application/pdf', ext: 'pdf' };
  }
  if (format === 'docx') {
    const pkg = buildDocxPackage(model.pdfSpec);
    return { bytes: pkg.bytes, mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: 'docx', files: pkg.files };
  }
  if (format === 'xlsx') {
    const headers = model.columns.map((c) => c.label);
    const dataRows = model.rows.map((r) =>
      model.columns.map((c) => {
        const raw = c.expr ? evalExprSafe(c.expr, r as RuntimeStateMap) : r[c.key];
        return typeof raw === 'number' ? raw : String(raw ?? '');
      })
    );
    const lastR = dataRows.length + 1;
    const sumFormulas = model.columns.map((c, idx) =>
      idx === 0 ? 'Total' : c.format === 'currency' || c.format === 'number' ? `=SUM(${String.fromCharCode(65 + idx)}2:${String.fromCharCode(65 + idx)}${lastR})` : ''
    );
    const sheets: XlsxSheetSpec[] = [
      {
        name: 'ReportData',
        headers: headers.length ? headers : ['Item'],
        rows: dataRows,
        formulaRows: dataRows.length > 0 ? [{ label: 'Total', formulas: sumFormulas }] : [],
        freezeHeaderRow: true,
        autoFilter: true
      }
    ];
    if (model.kpis.length > 0) {
      sheets.push({
        name: 'SummaryKPIs',
        headers: ['Metric', 'Value'],
        rows: model.kpis.map((k) => [k.label, k.value]),
        freezeHeaderRow: true
      });
    }
    const pkg = buildXlsxPackage({ title: model.title, author: model.author, sheets });
    return { bytes: pkg.bytes, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: 'xlsx', files: pkg.files };
  }
  if (format === 'pptx') {
    const slides: PptxSlideSpec[] = [
      {
        title: model.title,
        subtitle: model.subtitle || `Generated from ${model.rows.length} live records`,
        bullets: model.kpis.map((k) => `${k.label}: ${k.value}`),
        accentHex: model.themeHex
      }
    ];
    for (const grp of model.groups.slice(0, 6)) {
      slides.push({
        title: model.groupByField ? `${model.groupByField}: ${grp.key}` : 'Detailed Breakdown',
        subtitle: Object.entries(grp.aggregates).map(([k, v]) => `${k}: ${v}`).join(' · '),
        bullets: [],
        table: {
          headers: model.columns.map((c) => c.label),
          rows: grp.rows.slice(0, 6).map((r) => model.columns.map((c) => formatReportValue(r[c.key], c.format, c.currencySymbol, c.decimals)))
        },
        accentHex: model.themeHex
      });
    }
    const pkg = buildPptxPackage({ title: model.title, author: model.author, themeHex: model.themeHex, slides });
    return { bytes: pkg.bytes, mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ext: 'pptx', files: pkg.files };
  }
  // CSV
  const csvLines = [
    model.columns.map((c) => `"${c.label.replace(/"/g, '""')}"`).join(','),
    ...model.rows.map((r) => model.columns.map((c) => `"${String(r[c.key] ?? '').replace(/"/g, '""')}"`).join(','))
  ].join('\n');
  return { bytes: new TextEncoder().encode(csvLines), mime: 'text/csv;charset=utf-8', ext: 'csv' };
}

/* =========================================================================
 * 2. DATA-DRIVEN & PROVABLE FORMS ENGINE
 * ========================================================================= */

export interface EvaluatedFormField {
  node: FormFieldNode;
  fieldKey: string;
  label: string;
  value: string | number | boolean;
  visible: boolean;
  enabled: boolean;
  valid: boolean;
  errorMessage: string | null;
}

export interface EvaluatedFormSection {
  id: string;
  title: string;
  subtitle: string;
  stepOrder: number;
  columns: 1 | 2 | 3;
  visible: boolean;
  valid: boolean;
  fields: EvaluatedFormField[];
}

export interface EvaluatedFormModel {
  title: string;
  subtitle: string;
  layoutMode: FormBuilderNode['layoutMode'];
  sections: EvaluatedFormSection[];
  values: Record<string, string | number | boolean>;
  errors: Array<{ fieldKey: string; label: string; message: string }>;
  isValid: boolean;
  completionPct: number;
  pdfSpec: PdfDocumentSpec;
}

export function evaluateFormDocument(
  formNode: FormBuilderNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  liveOverrides: Record<string, string | number | boolean> = {}
): EvaluatedFormModel {
  const sectionsRaw: Array<{ sec: FormSectionNode; fields: FormFieldNode[] }> = [];
  const standaloneFields: FormFieldNode[] = [];

  const collectSectionFields = (sec: FormSectionNode, scope: SpecGraph, depth: number): FormFieldNode[] => {
    const out: FormFieldNode[] = [];
    const wired = scope.edges
      .filter((e) => e.toNode === sec.id && e.toPort === 'fields')
      .map((e) => scope.nodes.find((n) => n.id === e.fromNode))
      .filter((n): n is FormFieldNode => Boolean(n && n.kind === 'form_field'))
      .sort((a, b) => a.y - b.y || a.x - b.x);
    out.push(...wired);
    if (sec.subGraph?.nodes?.length && depth < 5) {
      const subF = sec.subGraph.nodes
        .filter((n): n is FormFieldNode => n.kind === 'form_field')
        .sort((a, b) => a.y - b.y || a.x - b.x);
      out.push(...subF);
    }
    return out;
  };

  const collectFormScope = (scope: SpecGraph, targetId: string | null, depth: number) => {
    if (depth > 5) return;
    const items = targetId
      ? scope.edges
          .filter((e) => e.toNode === targetId && (e.toPort === 'sections' || e.toPort === 'fields'))
          .map((e) => scope.nodes.find((n) => n.id === e.fromNode))
          .filter((n): n is GraphNode => Boolean(n))
          .sort((a, b) => a.y - b.y || a.x - b.x)
      : [...scope.nodes].sort((a, b) => a.y - b.y || a.x - b.x);

    for (const n of items) {
      if (n.kind === 'form_section') {
        sectionsRaw.push({ sec: n, fields: collectSectionFields(n, scope, depth + 1) });
      } else if (n.kind === 'form_field') {
        standaloneFields.push(n);
      } else if (n.kind === 'subprogram' && n.subGraph?.nodes?.length) {
        collectFormScope(n.subGraph, null, depth + 1);
      }
    }
  };

  if (formNode.subGraph?.nodes?.length) collectFormScope(formNode.subGraph, null, 0);
  collectFormScope(graph, formNode.id, 0);

  if (standaloneFields.length > 0 && sectionsRaw.length === 0) {
    sectionsRaw.push({
      sec: {
        id: `${formNode.id}_default_sec`,
        category: 'design',
        kind: 'form_section',
        name: 'General',
        title: formNode.title,
        stepOrder: 1,
        columns: formNode.layoutMode === 'grid_2col' ? 2 : 1,
        x: 0,
        y: 0
      },
      fields: standaloneFields
    });
  }
  sectionsRaw.sort((a, b) => (a.sec.stepOrder || 1) - (b.sec.stepOrder || 1));

  // First pass: resolve initial/live field values into combined formEnv so computed & validation expressions see sibling fields!
  const values: Record<string, string | number | boolean> = {};
  const formEnv: RuntimeStateMap = { ...env };

  for (const { fields } of sectionsRaw) {
    for (const f of fields) {
      let val: string | number | boolean;
      if (f.fieldKey in liveOverrides) {
        val = liveOverrides[f.fieldKey];
      } else if (f.bindState && f.bindState in env) {
        val = env[f.bindState] as string | number | boolean;
      } else if (f.fieldType === 'checkbox' || f.fieldType === 'toggle') {
        val = f.defaultValue === 'true' || f.defaultValue === '1';
      } else if (f.fieldType === 'number' || f.fieldType === 'currency' || f.fieldType === 'slider' || f.fieldType === 'rating') {
        val = Number(f.defaultValue ?? f.min ?? 0) || 0;
      } else {
        val = f.defaultValue ?? (f.options?.[0] ?? '');
      }
      values[f.fieldKey] = val;
      formEnv[f.fieldKey] = val;
    }
  }

  // Second pass: evaluate computed fields, visibility, enabled, and formal validation rules
  const errors: Array<{ fieldKey: string; label: string; message: string }> = [];
  let totalVisibleRequired = 0;
  let totalSatisfied = 0;

  const sections: EvaluatedFormSection[] = sectionsRaw.map(({ sec, fields }) => {
    const secVisible = evalBoolSafe(sec.visibleExpr, formEnv, true);
    const evalFields: EvaluatedFormField[] = fields.map((f) => {
      if (f.fieldType === 'computed' || f.computedExpr?.trim()) {
        const comp = evalExprSafe(f.computedExpr, formEnv);
        if (comp !== undefined) {
          values[f.fieldKey] = comp as string | number | boolean;
          formEnv[f.fieldKey] = comp as string | number | boolean;
        }
      }
      const visible = secVisible && evalBoolSafe(f.visibleExpr, formEnv, true);
      const enabled = evalBoolSafe(f.enabledExpr, formEnv, true);
      const val = values[f.fieldKey];
      let errorMessage: string | null = null;

      if (visible) {
        if (f.required) {
          totalVisibleRequired++;
          const empty =
            val === '' || val === undefined || val === null || (f.fieldType === 'checkbox' && val === false);
          if (empty) {
            errorMessage = f.validationMessage || `${f.label} is required`;
          }
        }
        if (!errorMessage && (f.fieldType === 'number' || f.fieldType === 'currency' || f.fieldType === 'slider' || f.fieldType === 'rating')) {
          const n = Number(val);
          if (f.min !== undefined && n < f.min) errorMessage = f.validationMessage || `${f.label} must be >= ${f.min}`;
          if (f.max !== undefined && n > f.max) errorMessage = f.validationMessage || `${f.label} must be <= ${f.max}`;
        }
        if (!errorMessage && typeof val === 'string') {
          if (f.fieldType === 'email' && val.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) {
            errorMessage = f.validationMessage || 'Enter a valid email address';
          }
          if (f.minLength !== undefined && val.length < f.minLength) {
            errorMessage = f.validationMessage || `Minimum ${f.minLength} characters`;
          }
          if (f.maxLength !== undefined && val.length > f.maxLength) {
            errorMessage = f.validationMessage || `Maximum ${f.maxLength} characters`;
          }
          if (f.pattern && val.trim()) {
            try {
              if (!new RegExp(f.pattern).test(val)) errorMessage = f.validationMessage || `Format does not match ${f.pattern}`;
            } catch {
              // invalid pattern caught by Verifier FRM002
            }
          }
        }
        if (!errorMessage && f.validationExpr?.trim()) {
          if (!evalBoolSafe(f.validationExpr, formEnv, false)) {
            errorMessage = f.validationMessage || `Rule failed: ${f.validationExpr}`;
          }
        }
        if (errorMessage) {
          errors.push({ fieldKey: f.fieldKey, label: f.label, message: errorMessage });
        } else if (f.required) {
          totalSatisfied++;
        }
      }

      return {
        node: f,
        fieldKey: f.fieldKey,
        label: interpolateDocText(f.label, formEnv),
        value: val,
        visible,
        enabled,
        valid: errorMessage === null,
        errorMessage
      };
    });

    const secValid =
      evalFields.every((ef) => ef.valid) &&
      (!sec.validationExpr?.trim() || evalBoolSafe(sec.validationExpr, formEnv, true));
    return {
      id: sec.id,
      title: interpolateDocText(sec.title, formEnv),
      subtitle: interpolateDocText(sec.subtitle || '', formEnv),
      stepOrder: sec.stepOrder || 1,
      columns: sec.columns || 2,
      visible: secVisible,
      valid: secValid,
      fields: evalFields
    };
  });

  const completionPct =
    totalVisibleRequired === 0 ? 100 : Math.round((totalSatisfied / totalVisibleRequired) * 100);

  const title = interpolateDocText(formNode.title || formNode.name, formEnv);
  const subtitle = interpolateDocText(formNode.subtitle || '', formEnv);
  const pdfSpec: PdfDocumentSpec = {
    title,
    subtitle,
    author: 'LeanUI Provable Forms Engine',
    pageSize: 'a4',
    orientation: 'portrait',
    themeHex: '#10b981',
    headerText: `${title} · Validation: ${errors.length === 0 ? 'PASSED' : `${errors.length} issue(s)`}`,
    footerText: 'Generated with LeanUI Provable Forms Builder',
    blocks: sections
      .filter((s) => s.visible)
      .map((s) => ({
        kind: 'form_fields' as const,
        title: s.title,
        fields: s.fields
          .filter((f) => f.visible)
          .map((f) => ({
            label: f.label,
            value: typeof f.value === 'boolean' ? (f.value ? 'Yes (Checked)' : 'No') : String(f.value ?? ''),
            valid: f.valid,
            required: Boolean(f.node.required)
          }))
      }))
  };

  return {
    title,
    subtitle,
    layoutMode: formNode.layoutMode || 'wizard_steps',
    sections,
    values,
    errors,
    isValid: errors.length === 0 && sections.every((s) => !s.visible || s.valid),
    completionPct,
    pdfSpec
  };
}

export function exportFormToFormat(
  model: EvaluatedFormModel,
  format: 'pdf' | 'docx' | 'json'
): { bytes: Uint8Array; mime: string; ext: string } {
  if (format === 'pdf') {
    return { bytes: buildVectorPdfDocument(model.pdfSpec), mime: 'application/pdf', ext: 'pdf' };
  }
  if (format === 'docx') {
    const pkg = buildDocxPackage(model.pdfSpec);
    return { bytes: pkg.bytes, mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: 'docx' };
  }
  const payload = JSON.stringify({ title: model.title, isValid: model.isValid, completionPct: model.completionPct, values: model.values, errors: model.errors }, null, 2);
  return { bytes: new TextEncoder().encode(payload), mime: 'application/json;charset=utf-8', ext: 'json' };
}

/* =========================================================================
 * 3. UNIFIED OFFICE OPENXML (.docx, .xlsx, .pptx) & PDF DOCUMENT COMPOSER
 * ========================================================================= */

export interface EvaluatedOfficeModel {
  title: string;
  subject: string;
  author: string;
  company: string;
  officeFormat: OfficeDocumentNode['officeFormat'];
  themeHex: string;
  pageSize: OfficeDocumentNode['pageSize'];
  orientation: OfficeDocumentNode['orientation'];
  sections: Array<{ heading: string; level: number; body: string; headerText?: string; footerText?: string; watermarkText?: string }>;
  sheets: Array<XlsxSheetSpec & { evaluatedFormulaRows: Array<{ label: string; values: string[] }> }>;
  slides: PptxSlideSpec[];
  pdfSpec: PdfDocumentSpec;
  docxPackage: { bytes: Uint8Array; files: Record<string, string> };
  xlsxPackage: { bytes: Uint8Array; files: Record<string, string> };
  pptxPackage: { bytes: Uint8Array; files: Record<string, string> };
  pdfBytes: Uint8Array;
}

export function evaluateOfficeDocument(
  officeNode: OfficeDocumentNode,
  graph: SpecGraph,
  env: RuntimeStateMap
): EvaluatedOfficeModel {
  const sections: EvaluatedOfficeModel['sections'] = [];
  const sheets: EvaluatedOfficeModel['sheets'] = [];
  const slides: PptxSlideSpec[] = [];
  const pdfBlocks: PdfBlockSpec[] = [];

  const title = interpolateDocText(officeNode.title || officeNode.name, env);
  const subject = interpolateDocText(officeNode.subject || '', env);
  const author = interpolateDocText(officeNode.author || 'LeanUI Office Suite', env);
  const company = interpolateDocText(officeNode.company || '', env);
  const themeHex = officeNode.themeHex || '#185abd';

  const processPart = (n: GraphNode, scope: SpecGraph, depth: number) => {
    if (depth > 5) return;
    if (n.kind === 'office_section') {
      if (!evalBoolSafe(n.conditionExpr, env, true)) return;
      const h = interpolateDocText(n.heading || n.name, env);
      const body = interpolateDocText(n.bodyMarkdown || '', env);
      sections.push({
        heading: h,
        level: n.headingLevel || 1,
        body,
        headerText: n.headerText ? interpolateDocText(n.headerText, env) : undefined,
        footerText: n.footerText ? interpolateDocText(n.footerText, env) : undefined,
        watermarkText: n.watermarkText ? interpolateDocText(n.watermarkText, env) : undefined
      });
      if (n.pageBreakBefore) pdfBlocks.push({ kind: 'page_break' });
      pdfBlocks.push({ kind: 'heading', level: n.headingLevel || 1, text: h });
      if (body.trim()) {
        for (const blk of parseMarkdownToBlocks(body)) {
          if (blk.kind === 'paragraph') pdfBlocks.push({ kind: 'paragraph', text: serializeInlinesToPlainText(blk.inlines) });
          else if (blk.kind === 'heading') pdfBlocks.push({ kind: 'heading', level: blk.level, text: serializeInlinesToPlainText(blk.inlines) });
          else if (blk.kind === 'list') pdfBlocks.push({ kind: 'bullets', items: blk.items.map((i) => i.text) });
          else if (blk.kind === 'callout') pdfBlocks.push({ kind: 'callout', title: blk.title, body: serializeInlinesToPlainText(blk.inlines), accentHex: themeHex });
        }
      }
      if (n.subGraph?.nodes?.length) {
        [...n.subGraph.nodes].sort((a, b) => a.y - b.y).forEach((sn) => processPart(sn, n.subGraph!, depth + 1));
      }
      scope.edges
        .filter((e) => e.toNode === n.id && e.toPort === 'blocks')
        .map((e) => scope.nodes.find((cn) => cn.id === e.fromNode))
        .filter((cn): cn is GraphNode => Boolean(cn))
        .sort((a, b) => a.y - b.y)
        .forEach((cn) => processPart(cn, scope, depth + 1));
    } else if (n.kind === 'office_sheet') {
      const liveRows = resolveWiredRows(n.id, 'rows', scope, env);
      const visualRows = [
        ...(n.subGraph?.nodes || []).filter((sn): sn is DocTableRowNode => sn.kind === 'doc_table_row'),
        ...scope.edges
          .filter((e) => e.toNode === n.id && e.toPort === 'rowNodes')
          .map((e) => scope.nodes.find((cn) => cn.id === e.fromNode))
          .filter((cn): cn is DocTableRowNode => Boolean(cn && cn.kind === 'doc_table_row'))
      ];
      const headers = (n.columns || []).length
        ? n.columns.map((c) => interpolateDocText(c.header, env))
        : visualRows.find((r) => r.isHeader)?.cells || (liveRows.length ? Object.keys(liveRows[0]) : ['Item', 'Value']);
      const rows: Array<Array<string | number>> = liveRows.length
        ? liveRows.map((rec) =>
            (n.columns.length ? n.columns.map((c) => c.key) : Object.keys(rec)).map((k) => {
              const v = rec[k];
              return typeof v === 'number' ? v : String(v ?? '');
            })
          )
        : [
            ...(n.staticRows || []).map((r) => r.map((c) => interpolateDocText(c, env))),
            ...visualRows.filter((r) => !r.isHeader).map((r) => r.cells.map((c) => interpolateDocText(c, env)))
          ];

      const formulaRows = n.formulaRows || [];
      const evaluatedFormulaRows = formulaRows.map((fr) => ({
        label: fr.label,
        values: headers.map((_, ci) => {
          const expr = fr.formulas[ci] ?? (ci === 0 ? fr.label : '');
          if (expr.trim().startsWith('=')) {
            const v = evaluateExcelFormula(expr, rows);
            return v !== null ? `${v.toLocaleString()} (${expr})` : expr;
          }
          return expr;
        })
      }));

      sheets.push({
        name: n.sheetName || n.name,
        headers,
        rows,
        formulaRows,
        freezeHeaderRow: n.freezeHeaderRow,
        autoFilter: n.autoFilter,
        evaluatedFormulaRows
      });
      pdfBlocks.push({
        kind: 'table',
        caption: `Worksheet · ${n.sheetName || n.name}`,
        headers,
        rows: [
          ...rows.map((r) => r.map(String)),
          ...evaluatedFormulaRows.map((ef) => ef.values)
        ]
      });
    } else if (n.kind === 'office_slide') {
      const sTitle = interpolateDocText(n.title || n.name, env);
      const sSub = interpolateDocText(n.subtitle || '', env);
      const sBullets = (n.bullets || []).map((b) => interpolateDocText(b, env));
      const slideTable = sheets.length > 0 && n.slideLayout === 'table_chart'
        ? { headers: sheets[0].headers, rows: sheets[0].rows.map((r) => r.map(String)) }
        : undefined;
      slides.push({
        title: sTitle,
        subtitle: sSub,
        bullets: sBullets,
        table: slideTable,
        speakerNotes: n.speakerNotes ? interpolateDocText(n.speakerNotes, env) : undefined,
        accentHex: n.accentHex || themeHex
      });
      pdfBlocks.push({ kind: 'heading', level: 2, text: `Slide · ${sTitle}` });
      if (sSub) pdfBlocks.push({ kind: 'paragraph', text: sSub, italic: true });
      if (sBullets.length) pdfBlocks.push({ kind: 'bullets', items: sBullets });
    } else if (n.kind === 'doc_callout') {
      pdfBlocks.push({
        kind: 'callout',
        title: interpolateDocText(n.title || n.name, env),
        body: interpolateDocText(n.body || '', env),
        accentHex: n.accentHex || themeHex
      });
    } else if (n.kind === 'doc_fragment' && n.subGraph?.nodes?.length && evalBoolSafe(n.conditionExpr, env, true)) {
      [...n.subGraph.nodes].sort((a, b) => a.y - b.y).forEach((sn) => processPart(sn, n.subGraph!, depth + 1));
    } else if (n.kind === 'doc_section') {
      const h = interpolateDocText(n.heading || n.name, env);
      pdfBlocks.push({ kind: 'heading', level: n.headingLevel || 2, text: h });
      if (n.bodyMarkdown?.trim()) pdfBlocks.push({ kind: 'paragraph', text: interpolateDocText(n.bodyMarkdown, env) });
    } else if (n.kind === 'doc_paragraph' && n.text?.trim()) {
      pdfBlocks.push({ kind: 'paragraph', text: interpolateDocText(n.text, env) });
    } else if (n.kind === 'report_chart') {
      const chRows = resolveWiredRows(n.id, 'data', scope, env);
      const fallbackRows = chRows.length ? chRows : resolveWiredRows(officeNode.id, 'data', graph, env);
      const series = fallbackRows.map((r) => ({
        label: String(r[n.labelField] ?? 'Item'),
        value: Number(r[n.valueField] ?? 0) || 0
      }));
      if (series.length) {
        pdfBlocks.push({ kind: 'chart', chartKind: n.chartKind, title: interpolateDocText(n.title, env), series });
      }
    } else if (n.kind === 'subprogram' && n.subGraph?.nodes?.length) {
      [...n.subGraph.nodes].sort((a, b) => a.y - b.y).forEach((sn) => processPart(sn, n.subGraph!, depth + 1));
    }
  };

  if (officeNode.subGraph?.nodes?.length) {
    [...officeNode.subGraph.nodes].sort((a, b) => a.y - b.y).forEach((sn) => processPart(sn, officeNode.subGraph!, 0));
  }
  const wiredParts = graph.edges
    .filter((e) => e.toNode === officeNode.id && (e.toPort === 'parts' || e.toPort === 'blocks'))
    .map((e) => graph.nodes.find((n) => n.id === e.fromNode))
    .filter((n): n is GraphNode => Boolean(n))
    .sort((a, b) => a.y - b.y || a.x - b.x);
  for (const p of wiredParts) processPart(p, graph, 0);

  // Auto-generate cover slide if slides exist without a title slide, or synthesize slides from sections
  const effectiveSlides: PptxSlideSpec[] = slides.length
    ? slides
    : [
        { title, subtitle: subject, bullets: sections.map((s) => s.heading), accentHex: themeHex },
        ...sections.map((s) => ({ title: s.heading, bullets: [s.body.slice(0, 140)], accentHex: themeHex }))
      ];

  const effectiveSheets: XlsxSheetSpec[] = sheets.length
    ? sheets
    : [{ name: 'Overview', headers: ['Property', 'Value'], rows: [['Title', title], ['Author', author], ['Sections', sections.length]], freezeHeaderRow: true }];

  const pdfSpec: PdfDocumentSpec = {
    title,
    subtitle: subject,
    author,
    pageSize: officeNode.pageSize || 'a4',
    orientation: officeNode.orientation || 'portrait',
    themeHex,
    headerText: sections[0]?.headerText || company || title,
    footerText: sections[0]?.footerText || `${company ? `${company} · ` : ''}LeanUI Office OpenXML Suite`,
    blocks: pdfBlocks.length ? pdfBlocks : [{ kind: 'paragraph', text: subject || title }]
  };

  const docxPackage = buildDocxPackage(pdfSpec);
  const xlsxPackage = buildXlsxPackage({ title, author, sheets: effectiveSheets });
  const pptxPackage = buildPptxPackage({ title, author, themeHex, slides: effectiveSlides });
  const pdfBytes = buildVectorPdfDocument(pdfSpec);

  return {
    title,
    subject,
    author,
    company,
    officeFormat: officeNode.officeFormat || 'all',
    themeHex,
    pageSize: officeNode.pageSize || 'a4',
    orientation: officeNode.orientation || 'portrait',
    sections,
    sheets,
    slides: effectiveSlides,
    pdfSpec,
    docxPackage,
    xlsxPackage,
    pptxPackage,
    pdfBytes
  };
}

/* =========================================================================
 * 4. BIDIRECTIONAL "⇄ TO NODES" SUB-PROGRAM CONVERTERS
 * ========================================================================= */

export function reportDocumentToSubGraph(node: ReportDocumentNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const bandId = `${node.id}_detail`;
  const fldId = `${node.id}_kpi`;
  return {
    title: `${node.name} Report Sub-Program`,
    nodes: [
      {
        id: bandId,
        category: 'design',
        kind: 'report_band',
        name: 'DetailBand',
        bandKind: 'detail',
        title: 'Detail Records',
        repeatPerRow: true,
        columns: 1,
        x: 340,
        y: 80
      },
      {
        id: fldId,
        category: 'design',
        kind: 'report_field',
        name: 'TotalRecordsKpi',
        fieldKind: 'aggregate',
        label: 'Total Records',
        fieldName: 'id',
        aggregateFn: 'count',
        format: 'number',
        x: 60,
        y: 80
      }
    ],
    edges: [{ id: `${node.id}_e1`, fromNode: fldId, fromPort: 'part', toNode: bandId, toPort: 'parts' }]
  };
}

export function reportBandToSubGraph(node: ReportBandNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Band Sub-Program`,
    nodes: [
      {
        id: `${node.id}_f1`,
        category: 'design',
        kind: 'report_field',
        name: 'PrimaryField',
        fieldKind: 'column',
        label: 'Value',
        fieldName: 'value',
        format: 'number',
        x: 80,
        y: 80
      }
    ],
    edges: []
  };
}

export function formBuilderToSubGraph(node: FormBuilderNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const secId = `${node.id}_s1`;
  const fId = `${node.id}_f1`;
  return {
    title: `${node.name} Form Sub-Program`,
    nodes: [
      {
        id: fId,
        category: 'design',
        kind: 'form_field',
        name: 'OrgNameField',
        fieldType: 'text',
        fieldKey: 'orgName',
        label: 'Organization Name',
        required: true,
        colSpan: 1,
        x: 60,
        y: 80
      },
      {
        id: secId,
        category: 'design',
        kind: 'form_section',
        name: 'GeneralStep',
        title: 'Step 1 · General Info',
        stepOrder: 1,
        columns: 2,
        x: 360,
        y: 80
      }
    ],
    edges: [{ id: `${node.id}_fe1`, fromNode: fId, fromPort: 'field', toNode: secId, toPort: 'fields' }]
  };
}

export function formSectionToSubGraph(node: FormSectionNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Section Sub-Program`,
    nodes: [
      {
        id: `${node.id}_fld1`,
        category: 'design',
        kind: 'form_field',
        name: 'InputField1',
        fieldType: 'text',
        fieldKey: `${node.name.toLowerCase()}_val`,
        label: 'Field Value',
        required: true,
        colSpan: 1,
        x: 80,
        y: 80
      }
    ],
    edges: []
  };
}

export function officeDocumentToSubGraph(node: OfficeDocumentNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Office Package Sub-Program`,
    nodes: [
      {
        id: `${node.id}_sec`,
        category: 'design',
        kind: 'office_section',
        name: 'OverviewSection',
        heading: node.title || 'Executive Overview',
        headingLevel: 1,
        bodyMarkdown: 'Composed inside an embedded **OfficeDocument** visual sub-program.',
        columns: 1,
        x: 80,
        y: 60
      },
      {
        id: `${node.id}_sh`,
        category: 'design',
        kind: 'office_sheet',
        name: 'MetricsSheet',
        sheetName: 'Metrics',
        freezeHeaderRow: true,
        autoFilter: true,
        columns: [
          { header: 'Metric', key: 'metric', format: 'text' },
          { header: 'Value', key: 'value', format: 'number' }
        ],
        staticRows: [['Verified Modules', '12']],
        x: 80,
        y: 230
      }
    ],
    edges: []
  };
}

export function officeSheetToSubGraph(node: OfficeSheetNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const nodes: GraphNode[] = [];
  if (node.columns.length) {
    nodes.push({
      id: `${node.id}_hdr`,
      category: 'design',
      kind: 'doc_table_row',
      name: 'SheetHeaderRow',
      isHeader: true,
      cells: node.columns.map((c) => c.header),
      x: 80,
      y: 60
    });
  }
  (node.staticRows || []).forEach((r, idx) => {
    nodes.push({
      id: `${node.id}_r${idx + 1}`,
      category: 'design',
      kind: 'doc_table_row',
      name: `SheetRow${idx + 1}`,
      isHeader: false,
      cells: [...r],
      x: 80,
      y: 190 + idx * 120
    });
  });
  return { title: `${node.sheetName || node.name} Sheet Rows`, nodes, edges: [] };
}

export function officeSlideToSubGraph(node: OfficeSlideNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const nodes: GraphNode[] = (node.bullets || ['Key takeaway']).map((b, idx) => ({
    id: `${node.id}_b${idx + 1}`,
    category: 'design',
    kind: 'doc_paragraph',
    name: `Bullet${idx + 1}`,
    blockKind: 'paragraph',
    text: b,
    align: 'left',
    x: 80,
    y: 60 + idx * 125
  }));
  return { title: `${node.name} Slide Sub-Program`, nodes, edges: [] };
}

export function officeSectionToSubGraph(node: OfficeSectionNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const parsed = parseMarkdownToBlocks(node.bodyMarkdown || 'Section body');
  const nodes: GraphNode[] = (parsed.length ? parsed : [{ kind: 'paragraph' as const, inlines: [{ kind: 'text' as const, text: 'Section content' }] }]).map((blk, idx) => ({
    id: `${node.id}_p${idx + 1}`,
    category: 'design',
    kind: 'doc_paragraph',
    name: `Clause${idx + 1}`,
    blockKind: 'paragraph',
    text: blk.kind === 'paragraph' || blk.kind === 'heading' ? serializeInlinesToPlainText(blk.inlines) : 'Content',
    align: 'left',
    x: 80,
    y: 60 + idx * 125
  }));
  return { title: `${node.name} Section Sub-Program`, nodes, edges: [] };
}
