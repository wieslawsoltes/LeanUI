import { buildOpenXmlZip, escapeXml } from './zip.js';
import type { PdfBlockSpec, PdfDocumentSpec } from './pdf-writer.js';

/**
 * Genuine Microsoft Word OpenXML (.docx) binary package builder.
 * Emits standard OOXML WordprocessingML (`word/document.xml`, `word/styles.xml`,
 * `word/header1.xml`, `word/footer1.xml`, `[Content_Types].xml`, `_rels/.rels`, `docProps/core.xml`).
 */

function stripHash(hex?: string): string {
  const m = (hex || '#2563eb').trim().match(/^#?([0-9a-f]{6})$/i);
  return m ? m[1].toUpperCase() : '2563EB';
}

function wParagraph(text: string, opts?: { bold?: boolean; italic?: boolean; sizeHalfPt?: number; colorHex?: string; style?: string; shadeHex?: string; pageBreakBefore?: boolean }): string {
  const pPr: string[] = [];
  if (opts?.style) pPr.push(`<w:pStyle w:val="${escapeXml(opts.style)}"/>`);
  if (opts?.pageBreakBefore) pPr.push('<w:pageBreakBefore/>');
  if (opts?.shadeHex) pPr.push(`<w:shd w:val="clear" w:color="auto" w:fill="${stripHash(opts.shadeHex)}"/>`);
  const rPr: string[] = [];
  if (opts?.bold) rPr.push('<w:b/>');
  if (opts?.italic) rPr.push('<w:i/>');
  if (opts?.sizeHalfPt) rPr.push(`<w:sz w:val="${opts.sizeHalfPt}"/><w:szCs w:val="${opts.sizeHalfPt}"/>`);
  if (opts?.colorHex) rPr.push(`<w:color w:val="${stripHash(opts.colorHex)}"/>`);
  return `<w:p>${pPr.length ? `<w:pPr>${pPr.join('')}</w:pPr>` : ''}<w:r>${rPr.length ? `<w:rPr>${rPr.join('')}</w:rPr>` : ''}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

function wTable(headers: string[], rows: string[][], themeHex: string): string {
  const thFill = stripHash(themeHex);
  const trs: string[] = [];
  trs.push(
    `<w:tr>${headers
      .map(
        (h) =>
          `<w:tc><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="${thFill}"/></w:tcPr>${wParagraph(h, { bold: true, colorHex: 'FFFFFF', sizeHalfPt: 20 })}</w:tc>`
      )
      .join('')}</w:tr>`
  );
  rows.forEach((r, ri) => {
    const fill = ri % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
    trs.push(
      `<w:tr>${headers
        .map(
          (_, ci) =>
            `<w:tc><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="${fill}"/></w:tcPr>${wParagraph(String(r[ci] ?? ''), { sizeHalfPt: 20 })}</w:tc>`
        )
        .join('')}</w:tr>`
    );
  });
  return `<w:tbl><w:tblPr><w:tblW w:w="9600" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:color="E2E8F0"/><w:insideV w:val="single" w:sz="4" w:color="E2E8F0"/></w:tblBorders></w:tblPr>${trs.join('')}</w:tbl>`;
}

function blockToWordXml(blk: PdfBlockSpec, themeHex: string): string {
  switch (blk.kind) {
    case 'page_break':
      return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    case 'divider':
      return '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="CBD5E1"/></w:pBdr></w:pPr></w:p>';
    case 'heading':
      return wParagraph(blk.text, {
        bold: true,
        colorHex: themeHex,
        sizeHalfPt: blk.level === 1 ? 32 : blk.level === 2 ? 26 : 22,
        style: `Heading${Math.min(3, Math.max(1, blk.level))}`
      });
    case 'paragraph':
      return wParagraph(blk.text, { italic: blk.italic, sizeHalfPt: 22 });
    case 'bullets':
      return blk.items.map((it) => wParagraph(`• ${it}`, { sizeHalfPt: 21 })).join('');
    case 'kpi_row':
      return wTable(
        blk.items.map((i) => i.label),
        [blk.items.map((i) => i.value)],
        themeHex
      );
    case 'callout':
      return (
        wParagraph(blk.title, { bold: true, colorHex: blk.accentHex || themeHex, shadeHex: 'F1F5F9', sizeHalfPt: 22 }) +
        wParagraph(blk.body, { shadeHex: 'F8FAFC', sizeHalfPt: 21 })
      );
    case 'table':
      return (blk.caption ? wParagraph(blk.caption, { bold: true, sizeHalfPt: 21 }) : '') + wTable(blk.headers, blk.rows, themeHex);
    case 'chart':
      return (
        wParagraph(`Chart · ${blk.title} (${blk.chartKind})`, { bold: true, colorHex: themeHex, sizeHalfPt: 22 }) +
        wTable(
          ['Category', 'Value'],
          blk.series.map((s) => [s.label, String(s.value)]),
          themeHex
        )
      );
    case 'form_fields':
      return (
        (blk.title ? wParagraph(blk.title, { bold: true, colorHex: themeHex, sizeHalfPt: 24 }) : '') +
        wTable(
          ['Field', 'Value', 'Status'],
          blk.fields.map((f) => [`${f.label}${f.required ? ' *' : ''}`, f.value || '—', f.valid === false ? 'Invalid' : 'Valid']),
          themeHex
        )
      );
  }
}

export function buildDocxPackage(doc: PdfDocumentSpec): { bytes: Uint8Array; files: Record<string, string> } {
  const theme = stripHash(doc.themeHex);
  const nowIso = new Date().toISOString();
  const isLandscape = doc.orientation === 'landscape';
  const pgW = doc.pageSize === 'letter' ? (isLandscape ? 15840 : 12240) : isLandscape ? 16838 : 11906;
  const pgH = doc.pageSize === 'letter' ? (isLandscape ? 12240 : 15840) : isLandscape ? 11906 : 16838;

  const bodyParts = [
    wParagraph(doc.title || 'LeanUI Word Document', { bold: true, colorHex: theme, sizeHalfPt: 40, style: 'Title' }),
    doc.subtitle ? wParagraph(doc.subtitle, { italic: true, colorHex: '475569', sizeHalfPt: 24 }) : '',
    doc.author ? wParagraph(`Author: ${doc.author}`, { colorHex: '64748B', sizeHalfPt: 19 }) : '',
    ...doc.blocks.map((b) => blockToWordXml(b, theme))
  ].filter(Boolean);

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${bodyParts.join('\n    ')}
    <w:sectPr>
      <w:headerReference w:type="default" r:id="rId2"/>
      <w:footerReference w:type="default" r:id="rId3"/>
      <w:pgSz w:w="${pgW}" w:h="${pgH}"${isLandscape ? ' w:orient="landscape"' : ''}/>
      <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="540" w:footer="540" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:color w:val="${theme}"/><w:sz w:val="40"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:color w:val="${theme}"/><w:sz w:val="32"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:color w:val="${theme}"/><w:sz w:val="26"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:rPr><w:b/><w:color w:val="${theme}"/><w:sz w:val="22"/></w:rPr></w:style>
</w:styles>`;

  const headerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  ${wParagraph(doc.headerText || doc.title || 'LeanUI Document', { colorHex: '64748B', sizeHalfPt: 17 })}
</w:hdr>`;

  const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  ${wParagraph(doc.footerText || 'Generated with LeanUI Studio Office OpenXML Publisher', { colorHex: '64748B', sizeHalfPt: 17 })}
</w:ftr>`;

  const files: Record<string, string> = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`,
    'docProps/core.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${escapeXml(doc.title)}</dc:title>
  <dc:creator>${escapeXml(doc.author || 'LeanUI Studio')}</dc:creator>
  <dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>
</cp:coreProperties>`,
    'word/_rels/document.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>`,
    'word/styles.xml': stylesXml,
    'word/header1.xml': headerXml,
    'word/footer1.xml': footerXml,
    'word/document.xml': documentXml
  };

  return { bytes: buildOpenXmlZip(files), files };
}
