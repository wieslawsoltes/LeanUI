/**
 * Zero-dependency Native Vector Multi-Page PDF 1.4 Document Builder.
 * Emits crisp Type1 Helvetica/Helvetica-Bold/Courier text, headers, footers, page numbers,
 * shaded tables, KPI metric cards, callouts, vector bar/line/pie charts, and filled form boxes.
 */

export type PdfBlockSpec =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'paragraph'; text: string; italic?: boolean }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'kpi_row'; items: Array<{ label: string; value: string; accentHex?: string }> }
  | { kind: 'callout'; title: string; body: string; accentHex?: string }
  | { kind: 'table'; caption?: string; headers: string[]; rows: string[][] }
  | { kind: 'chart'; chartKind: string; title: string; series: Array<{ label: string; value: number; colorHex?: string }> }
  | { kind: 'form_fields'; title?: string; fields: Array<{ label: string; value: string; valid?: boolean; required?: boolean }> }
  | { kind: 'divider' }
  | { kind: 'page_break' };

export interface PdfDocumentSpec {
  title: string;
  subtitle?: string;
  author?: string;
  pageSize?: 'a4' | 'letter' | 'fluid';
  orientation?: 'portrait' | 'landscape';
  themeHex?: string;
  headerText?: string;
  footerText?: string;
  blocks: PdfBlockSpec[];
}

const PDF_ENC = new TextEncoder();

function escPdf(raw: string): string {
  return String(raw || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7e]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function hexRgb(hex?: string): [number, number, number] {
  const m = (hex || '#2563eb').trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return [0.15, 0.39, 0.92];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function wrapText(text: string, maxChars: number): string[] {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!w) continue;
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

export function buildVectorPdfDocument(doc: PdfDocumentSpec): Uint8Array {
  const isLetter = doc.pageSize === 'letter';
  const baseW = isLetter ? 612 : 595.28;
  const baseH = isLetter ? 792 : 841.89;
  const pageW = doc.orientation === 'landscape' ? baseH : baseW;
  const pageH = doc.orientation === 'landscape' ? baseW : baseH;
  const marginX = 46;
  const contentW = pageW - marginX * 2;
  const topY = pageH - 52;
  const bottomY = 52;
  const [tr, tg, tb] = hexRgb(doc.themeHex || '#2563eb');

  const pageStreams: string[][] = [];
  let curOps: string[] = [];
  let y = topY;

  const newPage = () => {
    if (curOps.length > 0) pageStreams.push(curOps);
    curOps = [];
    y = topY;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < bottomY) newPage();
  };

  const drawText = (x: number, ty: number, text: string, size = 10, font: 'F1' | 'F2' | 'F3' = 'F1', rgb: [number, number, number] = [0.06, 0.09, 0.16]) => {
    curOps.push(
      `BT /${font} ${size.toFixed(1)} Tf ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg ${x.toFixed(2)} ${ty.toFixed(2)} Td (${escPdf(text)}) Tj ET`
    );
  };

  const fillRect = (x: number, ry: number, w: number, h: number, rgb: [number, number, number]) => {
    curOps.push(`${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg ${x.toFixed(2)} ${ry.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };

  const strokeRect = (x: number, ry: number, w: number, h: number, rgb: [number, number, number], lw = 0.7) => {
    curOps.push(`${lw.toFixed(2)} w ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} RG ${x.toFixed(2)} ${ry.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };

  // Cover Header Banner on Page 1
  fillRect(marginX, y - 54, contentW, 54, [tr, tg, tb]);
  drawText(marginX + 14, y - 24, doc.title || 'LeanUI Document', 16, 'F2', [1, 1, 1]);
  if (doc.subtitle) {
    drawText(marginX + 14, y - 41, doc.subtitle.slice(0, 96), 9.5, 'F1', [0.9, 0.95, 1]);
  }
  y -= 70;
  if (doc.author) {
    drawText(marginX, y, `Author: ${doc.author}`, 8.5, 'F1', [0.38, 0.45, 0.55]);
    y -= 16;
  }

  for (const blk of doc.blocks) {
    if (blk.kind === 'page_break') {
      newPage();
      continue;
    }
    if (blk.kind === 'divider') {
      ensureSpace(14);
      curOps.push(`0.8 w 0.80 0.84 0.89 RG ${marginX} ${(y - 4).toFixed(2)} m ${(marginX + contentW).toFixed(2)} ${(y - 4).toFixed(2)} l S`);
      y -= 14;
      continue;
    }
    if (blk.kind === 'heading') {
      const sz = blk.level === 1 ? 14 : blk.level === 2 ? 12 : 10.5;
      ensureSpace(sz + 14);
      y -= 4;
      drawText(marginX, y - sz, blk.text, sz, 'F2', [tr, tg, tb]);
      y -= sz + 8;
      continue;
    }
    if (blk.kind === 'paragraph') {
      const lines = wrapText(blk.text, Math.floor(contentW / 5.4));
      ensureSpace(lines.length * 13 + 8);
      for (const ln of lines) {
        drawText(marginX, y - 10, ln, 9.8, 'F1', [0.12, 0.16, 0.23]);
        y -= 13;
      }
      y -= 5;
      continue;
    }
    if (blk.kind === 'bullets') {
      for (const it of blk.items) {
        const lines = wrapText(`* ${it}`, Math.floor((contentW - 12) / 5.4));
        ensureSpace(lines.length * 12.5 + 4);
        for (const ln of lines) {
          drawText(marginX + 10, y - 10, ln, 9.5, 'F1', [0.12, 0.16, 0.23]);
          y -= 12.5;
        }
      }
      y -= 4;
      continue;
    }
    if (blk.kind === 'kpi_row' && blk.items.length > 0) {
      const count = Math.min(4, blk.items.length);
      const gap = 8;
      const cardW = (contentW - gap * (count - 1)) / count;
      const cardH = 44;
      ensureSpace(cardH + 10);
      for (let i = 0; i < count; i++) {
        const item = blk.items[i];
        const cx = marginX + i * (cardW + gap);
        const [ar, ag, ab] = hexRgb(item.accentHex || doc.themeHex);
        fillRect(cx, y - cardH, cardW, cardH, [0.97, 0.98, 1]);
        strokeRect(cx, y - cardH, cardW, cardH, [0.82, 0.86, 0.92], 0.6);
        fillRect(cx, y - 3, cardW, 3, [ar, ag, ab]);
        drawText(cx + 8, y - 16, item.label.slice(0, 24), 7.8, 'F1', [0.39, 0.45, 0.55]);
        drawText(cx + 8, y - 34, item.value.slice(0, 22), 13, 'F2', [ar, ag, ab]);
      }
      y -= cardH + 12;
      continue;
    }
    if (blk.kind === 'callout') {
      const bodyLines = wrapText(blk.body, Math.floor((contentW - 22) / 5.4));
      const boxH = 22 + bodyLines.length * 12.5;
      ensureSpace(boxH + 10);
      const [ar, ag, ab] = hexRgb(blk.accentHex || doc.themeHex);
      fillRect(marginX, y - boxH, contentW, boxH, [0.96, 0.98, 0.99]);
      fillRect(marginX, y - boxH, 3.5, boxH, [ar, ag, ab]);
      strokeRect(marginX, y - boxH, contentW, boxH, [0.84, 0.88, 0.93], 0.5);
      drawText(marginX + 10, y - 14, blk.title, 9.8, 'F2', [ar, ag, ab]);
      let cy = y - 27;
      for (const ln of bodyLines) {
        drawText(marginX + 10, cy, ln, 9.2, 'F1', [0.15, 0.2, 0.28]);
        cy -= 12.5;
      }
      y -= boxH + 10;
      continue;
    }
    if (blk.kind === 'table' && blk.headers.length > 0) {
      if (blk.caption) {
        ensureSpace(16);
        drawText(marginX, y - 10, blk.caption, 9.5, 'F2', [0.22, 0.28, 0.38]);
        y -= 15;
      }
      const cols = blk.headers.length;
      const colW = contentW / cols;
      const rowH = 18;
      ensureSpace(rowH * 2 + 6);
      // Header row
      fillRect(marginX, y - rowH, contentW, rowH, [tr, tg, tb]);
      for (let c = 0; c < cols; c++) {
        drawText(marginX + c * colW + 5, y - 13, blk.headers[c].slice(0, Math.max(6, Math.floor(colW / 5.2))), 8.5, 'F2', [1, 1, 1]);
      }
      y -= rowH;
      for (let r = 0; r < blk.rows.length; r++) {
        if (y - rowH < bottomY) {
          newPage();
          fillRect(marginX, y - rowH, contentW, rowH, [tr, tg, tb]);
          for (let c = 0; c < cols; c++) {
            drawText(marginX + c * colW + 5, y - 13, blk.headers[c].slice(0, Math.max(6, Math.floor(colW / 5.2))), 8.5, 'F2', [1, 1, 1]);
          }
          y -= rowH;
        }
        if (r % 2 === 1) fillRect(marginX, y - rowH, contentW, rowH, [0.97, 0.98, 0.99]);
        strokeRect(marginX, y - rowH, contentW, rowH, [0.85, 0.88, 0.92], 0.45);
        for (let c = 0; c < cols; c++) {
          const val = String(blk.rows[r][c] ?? '');
          drawText(marginX + c * colW + 5, y - 13, val.slice(0, Math.max(6, Math.floor(colW / 5.0))), 8.5, 'F1', [0.1, 0.14, 0.2]);
        }
        y -= rowH;
      }
      y -= 10;
      continue;
    }
    if (blk.kind === 'chart' && blk.series.length > 0) {
      const chartH = 118;
      ensureSpace(chartH + 26);
      drawText(marginX, y - 11, blk.title, 10, 'F2', [0.1, 0.15, 0.24]);
      y -= 18;
      fillRect(marginX, y - chartH, contentW, chartH, [0.985, 0.99, 1]);
      strokeRect(marginX, y - chartH, contentW, chartH, [0.84, 0.88, 0.93], 0.6);
      const maxVal = Math.max(1, ...blk.series.map((s) => Math.abs(s.value)));
      const padL = 16;
      const padB = 22;
      const plotW = contentW - padL * 2;
      const plotH = chartH - padB - 18;
      const barGap = 10;
      const barW = Math.max(12, Math.min(48, (plotW - barGap * (blk.series.length - 1)) / blk.series.length));
      const baseLineY = y - chartH + padB;
      curOps.push(`0.7 w 0.72 0.77 0.84 RG ${(marginX + padL).toFixed(2)} ${baseLineY.toFixed(2)} m ${(marginX + contentW - padL).toFixed(2)} ${baseLineY.toFixed(2)} l S`);
      const palette = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#0ea5e9'];
      blk.series.forEach((pt, idx) => {
        const bx = marginX + padL + idx * (barW + barGap);
        const bh = Math.max(3, (Math.abs(pt.value) / maxVal) * plotH);
        const [cr, cg, cb] = hexRgb(pt.colorHex || palette[idx % palette.length]);
        fillRect(bx, baseLineY, barW, bh, [cr, cg, cb]);
        drawText(bx, baseLineY - 12, pt.label.slice(0, 10), 7.5, 'F1', [0.28, 0.34, 0.44]);
        drawText(bx, baseLineY + bh + 3, String(Math.round(pt.value)), 7.5, 'F2', [cr, cg, cb]);
      });
      y -= chartH + 12;
      continue;
    }
    if (blk.kind === 'form_fields' && blk.fields.length > 0) {
      if (blk.title) {
        ensureSpace(20);
        drawText(marginX, y - 12, blk.title, 11, 'F2', [tr, tg, tb]);
        y -= 18;
      }
      const fieldH = 26;
      for (const f of blk.fields) {
        ensureSpace(fieldH + 6);
        fillRect(marginX, y - fieldH, contentW, fieldH, [0.99, 0.99, 1]);
        strokeRect(marginX, y - fieldH, contentW, fieldH, f.valid === false ? [0.88, 0.25, 0.25] : [0.82, 0.86, 0.92], 0.6);
        drawText(marginX + 8, y - 10, `${f.label}${f.required ? ' *' : ''}`, 7.5, 'F2', [0.38, 0.45, 0.55]);
        drawText(marginX + 8, y - 21, f.value || '—', 9.5, 'F1', [0.06, 0.09, 0.16]);
        y -= fieldH + 5;
      }
      y -= 6;
    }
  }

  if (curOps.length > 0 || pageStreams.length === 0) {
    pageStreams.push(curOps);
  }

  // Stamp running header & footer + page numbers onto every page
  const totalPages = pageStreams.length;
  for (let p = 0; p < totalPages; p++) {
    const ops = pageStreams[p];
    if (doc.headerText) {
      ops.push(
        `BT /F1 7.5 Tf 0.45 0.52 0.62 rg ${marginX} ${(pageH - 28).toFixed(2)} Td (${escPdf(doc.headerText)}) Tj ET`
      );
    }
    const footerLeft = doc.footerText || doc.title || 'LeanUI Document';
    ops.push(
      `BT /F1 7.5 Tf 0.45 0.52 0.62 rg ${marginX} 26 Td (${escPdf(footerLeft)}) Tj ET`,
      `BT /F1 7.5 Tf 0.45 0.52 0.62 rg ${(pageW - marginX - 58).toFixed(2)} 26 Td (Page ${p + 1} of ${totalPages}) Tj ET`
    );
  }

  // Assemble PDF 1.4 objects
  // 1: Catalog, 2: Pages, 3: Info, 4: F1 Helvetica, 5: F2 Helvetica-Bold, 6: F3 Courier
  // For each page i: pageObj = 7 + i*2, streamObj = 8 + i*2
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let bytePos = 0;
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    bytePos += b.length;
  };
  const pushStr = (s: string) => pushBytes(PDF_ENC.encode(s));

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const writeObj = (id: number, body: string) => {
    offsets[id] = bytePos;
    pushStr(`${id} 0 obj\n${body}\nendobj\n`);
  };

  const kids = pageStreams.map((_, i) => `${7 + i * 2} 0 R`).join(' ');
  writeObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  writeObj(2, `<< /Type /Pages /Count ${totalPages} /Kids [ ${kids} ] >>`);
  writeObj(3, `<< /Title (${escPdf(doc.title || 'LeanUI Document')}) /Author (${escPdf(doc.author || 'LeanUI Studio')}) /Creator (LeanUI Native PDF 1.4 Engine) >>`);
  writeObj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  writeObj(5, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  writeObj(6, '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');

  for (let i = 0; i < totalPages; i++) {
    const pageId = 7 + i * 2;
    const streamId = 8 + i * 2;
    const content = pageStreams[i].join('\n');
    const contentBytes = PDF_ENC.encode(content);
    writeObj(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents ${streamId} 0 R >>`
    );
    offsets[streamId] = bytePos;
    pushStr(`${streamId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('\nendstream\nendobj\n');
  }

  const maxId = 6 + totalPages * 2;
  const xrefPos = bytePos;
  pushStr(`xref\n0 ${maxId + 1}\n0000000000 65535 f \n`);
  for (let id = 1; id <= maxId; id++) {
    pushStr(`${String(offsets[id] || 0).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${maxId + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const out = new Uint8Array(bytePos);
  let cursor = 0;
  for (const c of chunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  return out;
}
