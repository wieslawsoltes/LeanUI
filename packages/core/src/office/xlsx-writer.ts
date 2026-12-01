import { buildOpenXmlZip, escapeXml } from './zip.js';

/**
 * Genuine Microsoft Excel OpenXML (.xlsx) binary workbook builder.
 * Emits multi-sheet workbooks with Shared Strings, bold styled headers, frozen top row,
 * AutoFilter, numeric cells, AND real Excel `<f>` formulas (`SUM`, `AVERAGE`, `COUNT`, `MIN`, `MAX`).
 */

export interface XlsxSheetSpec {
  name: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  formulaRows?: Array<{ label: string; formulas: string[] }>;
  freezeHeaderRow?: boolean;
  autoFilter?: boolean;
}

export interface XlsxWorkbookSpec {
  title: string;
  author?: string;
  sheets: XlsxSheetSpec[];
}

function colLetter(idx0: number): string {
  let n = idx0 + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function sanitizeSheetName(raw: string, idx: number): string {
  const cleaned = String(raw || `Sheet${idx + 1}`)
    .replace(/[\\/*?:[\]]/g, '_')
    .trim()
    .slice(0, 31);
  return cleaned || `Sheet${idx + 1}`;
}

export function evaluateExcelFormula(formula: string, dataRows: Array<Array<string | number>>): number | null {
  const m = formula.trim().match(/^=\s*(SUM|AVERAGE|AVG|COUNT|MIN|MAX)\s*\(\s*([A-Z]+)(\d+)\s*:\s*([A-Z]+)(\d+)\s*\)$/i);
  if (!m) return null;
  const fn = m[1].toUpperCase();
  const colIdx = m[2].toUpperCase().charCodeAt(0) - 65;
  const rStart = Math.max(0, Number(m[3]) - 2);
  const rEnd = Math.min(dataRows.length - 1, Number(m[5]) - 2);
  const nums: number[] = [];
  for (let r = rStart; r <= rEnd; r++) {
    const v = Number(String(dataRows[r]?.[colIdx] ?? '').replace(/[^0-9.-]/g, ''));
    if (!Number.isNaN(v)) nums.push(v);
  }
  if (fn === 'COUNT') return nums.length;
  if (!nums.length) return 0;
  if (fn === 'SUM') return nums.reduce((a, b) => a + b, 0);
  if (fn === 'AVERAGE' || fn === 'AVG') return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100;
  if (fn === 'MIN') return Math.min(...nums);
  if (fn === 'MAX') return Math.max(...nums);
  return null;
}

export function buildXlsxPackage(wb: XlsxWorkbookSpec): { bytes: Uint8Array; files: Record<string, string> } {
  const sharedStrings: string[] = [];
  const sharedIndex = new Map<string, number>();
  const intern = (s: string): number => {
    const existing = sharedIndex.get(s);
    if (existing !== undefined) return existing;
    const idx = sharedStrings.length;
    sharedStrings.push(s);
    sharedIndex.set(s, idx);
    return idx;
  };

  const sheets = wb.sheets.length
    ? wb.sheets
    : [{ name: 'Summary', headers: ['Item', 'Value'], rows: [['Status', 'Ready']] }];

  const files: Record<string, string> = {};
  const sheetOverrides: string[] = [];
  const wbRels: string[] = [
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>'
  ];
  const wbSheetsXml: string[] = [];

  sheets.forEach((sh, sIdx) => {
    const safeName = sanitizeSheetName(sh.name, sIdx);
    const sheetNum = sIdx + 1;
    const rId = `rId${sheetNum + 2}`;
    sheetOverrides.push(
      `  <Override PartName="/xl/worksheets/sheet${sheetNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    );
    wbRels.push(
      `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sheetNum}.xml"/>`
    );
    wbSheetsXml.push(`    <sheet name="${escapeXml(safeName)}" sheetId="${sheetNum}" r:id="${rId}"/>`);

    const rowXmls: string[] = [];
    // Row 1: Header
    const hdrCells = sh.headers
      .map((h, ci) => `<c r="${colLetter(ci)}1" t="s" s="1"><v>${intern(h)}</v></c>`)
      .join('');
    rowXmls.push(`    <row r="1">${hdrCells}</row>`);

    // Data Rows (2..N+1)
    sh.rows.forEach((row, ri) => {
      const rNum = ri + 2;
      const cells = sh.headers
        .map((_, ci) => {
          const raw = row[ci] ?? '';
          const ref = `${colLetter(ci)}${rNum}`;
          if (typeof raw === 'number' && Number.isFinite(raw)) {
            return `<c r="${ref}"><v>${raw}</v></c>`;
          }
          const str = String(raw).trim();
          if (str.startsWith('=')) {
            const cached = evaluateExcelFormula(str, sh.rows);
            return `<c r="${ref}" s="2"><f>${escapeXml(str.slice(1))}</f>${cached !== null ? `<v>${cached}</v>` : ''}</c>`;
          }
          if (/^-?\d+(\.\d+)?$/.test(str)) {
            return `<c r="${ref}"><v>${Number(str)}</v></c>`;
          }
          return `<c r="${ref}" t="s"><v>${intern(str)}</v></c>`;
        })
        .join('');
      rowXmls.push(`    <row r="${rNum}">${cells}</row>`);
    });

    // Formula summary rows
    (sh.formulaRows || []).forEach((fr, fi) => {
      const rNum = sh.rows.length + 2 + fi;
      const cells = sh.headers
        .map((_, ci) => {
          const expr = fr.formulas[ci] ?? (ci === 0 ? fr.label : '');
          const ref = `${colLetter(ci)}${rNum}`;
          if (expr.trim().startsWith('=')) {
            const cached = evaluateExcelFormula(expr, sh.rows);
            return `<c r="${ref}" s="2"><f>${escapeXml(expr.trim().slice(1))}</f>${cached !== null ? `<v>${cached}</v>` : ''}</c>`;
          }
          return `<c r="${ref}" t="s" s="2"><v>${intern(expr)}</v></c>`;
        })
        .join('');
      rowXmls.push(`    <row r="${rNum}">${cells}</row>`);
    });

    const lastCol = colLetter(Math.max(0, sh.headers.length - 1));
    const lastRow = Math.max(1, sh.rows.length + 1);
    const sheetViews = sh.freezeHeaderRow
      ? `<sheetViews><sheetView tabSelected="${sIdx === 0 ? 1 : 0}" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      : `<sheetViews><sheetView tabSelected="${sIdx === 0 ? 1 : 0}" workbookViewId="0"/></sheetViews>`;
    const autoFilter = sh.autoFilter ? `<autoFilter ref="A1:${lastCol}${lastRow}"/>` : '';

    files[`xl/worksheets/sheet${sheetNum}.xml`] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${sheetViews}
  <sheetData>
${rowXmls.join('\n')}
  </sheetData>
  ${autoFilter}
</worksheet>`;
  });

  files['[Content_Types].xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
${sheetOverrides.join('\n')}
</Types>`;

  files['_rels/.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  files['xl/workbook.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
${wbSheetsXml.join('\n')}
  </sheets>
</workbook>`;

  files['xl/_rels/workbook.xml.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${wbRels.join('\n  ')}
</Relationships>`;

  files['xl/styles.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF185ABD"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

  files['xl/sharedStrings.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sharedStrings.length}" uniqueCount="${sharedStrings.length}">
  ${sharedStrings.map((s) => `<si><t>${escapeXml(s)}</t></si>`).join('')}
</sst>`;

  return { bytes: buildOpenXmlZip(files), files };
}
