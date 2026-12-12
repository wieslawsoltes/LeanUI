/**
 * Print-Accurate Zero-DOM SVG Renderer for LeanUI PDF Studio.
 * Renders any PdfPage (with OCG layers, typography, tables, charts, vector paths,
 * AcroForm widgets, annotations, QR codes, non-destructive watermarks, running headers/footers,
 * Bates stamps, crop/bleed marks & redaction overlays) into crisp interactive SVG.
 */
import type { PdfDocument, PdfElement, PdfPage } from './types.js';

function esc(s: string | undefined): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function svgFontFamily(fam: string | undefined): string {
  if (fam === 'Times-Roman') return 'Georgia, "Times New Roman", serif';
  if (fam === 'Courier') return '"SFMono-Regular", Menlo, Consolas, monospace';
  return 'Inter, -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif';
}

function wrapLines(text: string, maxWidthPt: number, fontSize: number): string[] {
  const avgW = Math.max(3, fontSize * 0.52);
  const maxChars = Math.max(8, Math.floor(maxWidthPt / avgW));
  const out: string[] = [];
  for (const para of String(text || '').split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push('');
      continue;
    }
    let cur = words[0];
    for (let i = 1; i < words.length; i++) {
      if ((cur + ' ' + words[i]).length <= maxChars) cur += ' ' + words[i];
      else {
        out.push(cur);
        cur = words[i];
      }
    }
    out.push(cur);
  }
  return out;
}

function qrMatrix(payload: string, size = 13): boolean[][] {
  const mat: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const finder = (ox: number, oy: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (oy + r < size && ox + c < size) {
          mat[oy + r][ox + c] = r === 0 || r === 4 || c === 0 || c === 4 || (r === 2 && c === 2);
        }
      }
    }
  };
  finder(0, 0);
  finder(size - 5, 0);
  finder(0, size - 5);
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if ((r < 5 && c < 5) || (r < 5 && c >= size - 5) || (r >= size - 5 && c < 5)) continue;
      h ^= (r * 31 + c * 17) & 0xff;
      h = Math.imul(h, 16777619);
      mat[r][c] = ((h >>> 16) & 1) === 1;
    }
  }
  return mat;
}

function renderElementSvg(el: PdfElement, isSelected: boolean, interactive: boolean): string {
  const dataAttr = interactive ? ` data-pdf-el="${esc(el.id)}" style="cursor:pointer"` : '';
  const op = el.opacity !== undefined && el.opacity < 1 ? ` opacity="${el.opacity}"` : '';
  const rot =
    el.rotationDeg && Math.abs(el.rotationDeg) > 0.01
      ? ` transform="rotate(${el.rotationDeg} ${(el.x + el.width / 2).toFixed(1)} ${(el.y + el.height / 2).toFixed(1)})"`
      : '';
  const parts: string[] = [`<g${dataAttr}${op}${rot}>`];

  if (el.kind === 'rect') {
    parts.push(
      `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${el.cornerRadius || 0}" fill="${esc(el.fill)}" stroke="${esc(el.stroke)}" stroke-width="${el.strokeWidth}" />`
    );
  } else if (el.kind === 'ellipse') {
    parts.push(
      `<ellipse cx="${el.x + el.width / 2}" cy="${el.y + el.height / 2}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${esc(el.fill)}" stroke="${esc(el.stroke)}" stroke-width="${el.strokeWidth}" />`
    );
  } else if (el.kind === 'line') {
    const dash = el.dashed ? ' stroke-dasharray="6 4"' : '';
    parts.push(
      `<line x1="${el.x}" y1="${el.y}" x2="${el.x2}" y2="${el.y2}" stroke="${esc(el.stroke)}" stroke-width="${el.strokeWidth}"${dash} />`
    );
  } else if (el.kind === 'path') {
    parts.push(
      `<g transform="translate(${el.x},${el.y})"><path d="${esc(el.d)}" fill="${esc(el.fill)}" stroke="${esc(el.stroke)}" stroke-width="${el.strokeWidth}" /></g>`
    );
  } else if (el.kind === 'text_block') {
    if (el.backgroundColor && el.backgroundColor !== 'transparent') {
      parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="3" fill="${esc(el.backgroundColor)}" />`);
    }
    const fs = Math.max(6, el.fontSize);
    const lh = fs * (el.lineHeight || 1.35);
    const lines = wrapLines(el.text, Math.max(30, el.width - 6), fs);
    const anchor = el.align === 'center' ? 'middle' : el.align === 'right' ? 'end' : 'start';
    const tx = el.align === 'center' ? el.x + el.width / 2 : el.align === 'right' ? el.x + el.width - 3 : el.x + 3;
    const fw = el.bold ? '700' : '400';
    const fi = el.italic ? 'italic' : 'normal';
    lines.forEach((ln, idx) => {
      const ty = el.y + fs + idx * lh;
      if (ty > el.y + el.height + fs) return;
      parts.push(
        `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}" fill="${esc(el.color)}" font-family='${svgFontFamily(el.fontFamily)}' font-size="${fs}" font-weight="${fw}" font-style="${fi}">${esc(ln)}</text>`
      );
    });
  } else if (el.kind === 'table') {
    const cols = Math.max(1, el.headers.length);
    const colW = el.width / cols;
    const rowH = Math.max(16, Math.min(26, el.height / Math.max(2, el.rows.length + 1)));
    parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${rowH}" fill="${esc(el.headerBg)}" />`);
    el.headers.forEach((h, cIdx) => {
      parts.push(
        `<text x="${(el.x + cIdx * colW + 6).toFixed(1)}" y="${(el.y + rowH * 0.66).toFixed(1)}" fill="${esc(el.headerColor)}" font-family='${svgFontFamily('Helvetica')}' font-size="${el.fontSize}" font-weight="700">${esc(h)}</text>`
      );
    });
    el.rows.forEach((row, rIdx) => {
      const ry = el.y + (rIdx + 1) * rowH;
      if (rIdx % 2 === 1) {
        parts.push(`<rect x="${el.x}" y="${ry}" width="${el.width}" height="${rowH}" fill="${esc(el.stripeBg)}" />`);
      }
      parts.push(`<rect x="${el.x}" y="${ry}" width="${el.width}" height="${rowH}" fill="none" stroke="${esc(el.borderColor)}" stroke-width="0.6" />`);
      row.slice(0, cols).forEach((cell, cIdx) => {
        parts.push(
          `<text x="${(el.x + cIdx * colW + 6).toFixed(1)}" y="${(ry + rowH * 0.66).toFixed(1)}" fill="#0f172a" font-family='${svgFontFamily('Helvetica')}' font-size="${el.fontSize}">${esc(cell)}</text>`
        );
      });
    });
    parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${rowH * (el.rows.length + 1)}" fill="none" stroke="${esc(el.borderColor)}" stroke-width="0.8" />`);
  } else if (el.kind === 'chart_bar') {
    parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.8" />`);
    parts.push(`<text x="${el.x + 10}" y="${el.y + 16}" fill="#0f172a" font-family='${svgFontFamily('Helvetica')}' font-size="9.5" font-weight="700">${esc(el.title)}</text>`);
    const maxV = Math.max(1, ...el.values);
    const plotW = el.width - 28;
    const plotH = el.height - 46;
    const step = plotW / Math.max(1, el.values.length);
    const bw = Math.max(10, step * 0.58);
    el.values.forEach((v, idx) => {
      const bh = Math.max(2, (v / maxV) * plotH);
      const bx = el.x + 14 + idx * step + (step - bw) / 2;
      const by = el.y + el.height - 20 - bh;
      parts.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${esc(el.barColor)}" />`);
      parts.push(`<text x="${(bx + bw / 2).toFixed(1)}" y="${(by - 3).toFixed(1)}" text-anchor="middle" fill="#334155" font-family='${svgFontFamily('Courier')}' font-size="7.5">${v}</text>`);
      parts.push(`<text x="${(bx + bw / 2).toFixed(1)}" y="${(el.y + el.height - 7).toFixed(1)}" text-anchor="middle" fill="#475569" font-family='${svgFontFamily('Helvetica')}' font-size="7.5">${esc(el.labels[idx] || `#${idx + 1}`)}</text>`);
    });
  } else if (el.kind === 'image') {
    const acc = el.accentColor || '#25589c';
    parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="4" fill="#f1f5f9" stroke="${esc(acc)}" stroke-width="1" />`);
    if (el.dataUrl) {
      parts.push(`<image href="${esc(el.dataUrl)}" x="${el.x + 2}" y="${el.y + 2}" width="${el.width - 4}" height="${el.height - 18}" preserveAspectRatio="xMidYMid meet" />`);
    } else {
      // Crisp vector diagram emblem placeholder
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2 - 4;
      parts.push(`<circle cx="${cx}" cy="${cy}" r="${Math.min(el.width, el.height) * 0.22}" fill="${esc(acc)}" opacity="0.16" />`);
      parts.push(`<path d="M ${cx - 18} ${cy + 10} L ${cx - 5} ${cy - 8} L ${cx + 5} ${cy + 2} L ${cx + 14} ${cy - 6} L ${cx + 22} ${cy + 10} Z" fill="${esc(acc)}" opacity="0.7" />`);
    }
    parts.push(`<text x="${el.x + el.width / 2}" y="${el.y + el.height - 6}" text-anchor="middle" fill="#334155" font-family='${svgFontFamily('Helvetica')}' font-size="8">${esc(el.caption || el.altText)}</text>`);
  } else if (el.kind === 'form_text') {
    parts.push(`<text x="${el.x}" y="${el.y - 3}" fill="#334155" font-family='${svgFontFamily('Helvetica')}' font-size="8" font-weight="600">${esc(el.label)}${el.required ? ' *' : ''}</text>`);
    parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="3" fill="#eff6ff" stroke="#25589c" stroke-width="0.9" />`);
    parts.push(`<text x="${el.x + 6}" y="${el.y + el.height * 0.64}" fill="${el.value ? '#0f172a' : '#64748b'}" font-family='${svgFontFamily('Courier')}' font-size="9.5">${esc(el.value || el.placeholder || '')}</text>`);
  } else if (el.kind === 'form_checkbox') {
    const b = Math.min(14, el.height);
    parts.push(`<rect x="${el.x}" y="${el.y}" width="${b}" height="${b}" rx="2" fill="${el.checked ? '#25589c' : '#ffffff'}" stroke="#25589c" stroke-width="1" />`);
    if (el.checked) {
      parts.push(`<path d="M ${el.x + 3} ${el.y + b * 0.52} L ${el.x + b * 0.42} ${el.y + b - 3} L ${el.x + b - 2.5} ${el.y + 3}" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />`);
    }
    parts.push(`<text x="${el.x + b + 6}" y="${el.y + b * 0.78}" fill="#0f172a" font-family='${svgFontFamily('Helvetica')}' font-size="9.5">${esc(el.label)}</text>`);
  } else if (el.kind === 'form_signature') {
    parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="4" fill="#f0fdf4" stroke="#059669" stroke-width="1" stroke-dasharray="4 2" />`);
    parts.push(`<text x="${el.x + 8}" y="${el.y + 15}" fill="#047857" font-family='${svgFontFamily('Helvetica')}' font-size="9" font-weight="700">${el.verified ? '✓ DIGITALLY SIGNED · ' : 'SIGNATURE · '}${esc(el.signerName)}</text>`);
    parts.push(`<text x="${el.x + 8}" y="${el.y + el.height - 8}" fill="#475569" font-family='${svgFontFamily('Courier')}' font-size="7.5">AcroForm /Sig (${esc(el.fieldName)}) · ${esc(el.signedAt)}</text>`);
  } else if (el.kind === 'annot_note') {
    parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="4" fill="${esc(el.color || '#fef08a')}" stroke="#ca8a04" stroke-width="0.9" />`);
    parts.push(`<text x="${el.x + 7}" y="${el.y + 13}" fill="#713f12" font-family='${svgFontFamily('Helvetica')}' font-size="8" font-weight="700">📌 ${esc(el.author)}</text>`);
    parts.push(`<text x="${el.x + 7}" y="${el.y + 25}" fill="#422006" font-family='${svgFontFamily('Helvetica')}' font-size="8">${esc(el.comment)}</text>`);
  } else if (el.kind === 'annot_highlight') {
    parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="2" fill="${esc(el.color || '#fde047')}" opacity="0.45" />`);
  } else if (el.kind === 'annot_link') {
    const col = el.color || '#25589c';
    parts.push(`<text x="${el.x + 2}" y="${el.y + 12}" fill="${esc(col)}" font-family='${svgFontFamily('Helvetica')}' font-size="9.5" text-decoration="underline">${esc(el.label)}</text>`);
  } else if (el.kind === 'barcode_qr') {
    const mat = qrMatrix(el.payload, 13);
    const side = Math.min(el.width, el.height - (el.caption ? 12 : 0));
    const cell = side / mat.length;
    parts.push(`<rect x="${el.x - 2}" y="${el.y - 2}" width="${side + 4}" height="${side + 4}" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.6" />`);
    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat[r].length; c++) {
        if (!mat[r][c]) continue;
        parts.push(`<rect x="${(el.x + c * cell).toFixed(2)}" y="${(el.y + r * cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" fill="${esc(el.fgColor || '#0f172a')}" />`);
      }
    }
    if (el.caption) {
      parts.push(`<text x="${el.x + side / 2}" y="${el.y + side + 10}" text-anchor="middle" fill="#334155" font-family='${svgFontFamily('Courier')}' font-size="7">${esc(el.caption)}</text>`);
    }
  }

  if (isSelected) {
    const bx = el.kind === 'line' ? Math.min(el.x, el.x2) - 3 : el.x - 2;
    const by = el.kind === 'line' ? Math.min(el.y, el.y2) - 3 : el.y - 2;
    const bw = el.kind === 'line' ? Math.abs(el.x2 - el.x) + 6 : el.width + 4;
    const bh = el.kind === 'line' ? Math.abs(el.y2 - el.y) + 6 : el.height + 4;
    parts.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="none" stroke="#25589c" stroke-width="1.3" stroke-dasharray="4 2" />`);
    parts.push(`<rect x="${bx - 3}" y="${by - 3}" width="6" height="6" fill="#ffffff" stroke="#25589c" stroke-width="1.2" />`);
    parts.push(`<rect x="${bx + bw - 3}" y="${by - 3}" width="6" height="6" fill="#ffffff" stroke="#25589c" stroke-width="1.2" />`);
    parts.push(`<rect x="${bx - 3}" y="${by + bh - 3}" width="6" height="6" fill="#ffffff" stroke="#25589c" stroke-width="1.2" />`);
    parts.push(`<rect x="${bx + bw - 3}" y="${by + bh - 3}" width="6" height="6" fill="#ffffff" stroke="#25589c" stroke-width="1.2" />`);
  }

  parts.push('</g>');
  return parts.join('');
}

export function renderPdfPageToSvg(
  doc: PdfDocument,
  pageIndex = doc.activePageIndex,
  opts?: { interactive?: boolean; showSelection?: boolean }
): string {
  const idx = Math.max(0, Math.min(doc.pages.length - 1, pageIndex));
  const page: PdfPage | undefined = doc.pages[idx];
  if (!page) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842"></svg>';
  }

  const interactive = opts?.interactive !== false;
  const showSel = opts?.showSelection !== false;
  const W = page.widthPt;
  const H = page.heightPt;
  const visibleLayers = new Set(doc.layers.filter((l) => l.visible).map((l) => l.id));
  const selectedSet = new Set(showSel ? doc.selectedIds : []);

  const subVars = (s: string | undefined) =>
    (s || '')
      .replace(/\{\{page\}\}/g, String(idx + 1))
      .replace(/\{\{totalPages\}\}/g, String(doc.pages.length))
      .replace(/\{\{title\}\}/g, doc.metadata.title);

  const chunks: string[] = [];
  chunks.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(2)} ${H.toFixed(2)}" width="${W.toFixed(0)}" height="${H.toFixed(0)}">`
  );
  chunks.push(`<rect x="0" y="0" width="${W.toFixed(2)}" height="${H.toFixed(2)}" fill="${esc(page.backgroundColor || '#ffffff')}" />`);

  // Optional 20pt layout grid
  if (doc.showGrid) {
    for (let gx = 20; gx < W; gx += 20) {
      chunks.push(`<line x1="${gx}" y1="0" x2="${gx}" y2="${H}" stroke="rgba(148,163,184,0.2)" stroke-width="0.5" />`);
    }
    for (let gy = 20; gy < H; gy += 20) {
      chunks.push(`<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="rgba(148,163,184,0.2)" stroke-width="0.5" />`);
    }
  }

  // Optional safe margin guides
  if (doc.showMargins && page.marginPt > 0) {
    const m = page.marginPt;
    chunks.push(
      `<rect x="${m}" y="${m}" width="${(W - m * 2).toFixed(2)}" height="${(H - m * 2).toFixed(2)}" fill="none" stroke="rgba(37,88,156,0.22)" stroke-width="0.7" stroke-dasharray="4 4" pointer-events="none" />`
    );
  }

  // Render elements on visible OCG layers
  for (const el of page.elements) {
    if (doc.layers.length > 0 && !visibleLayers.has(el.layerId)) continue;
    chunks.push(renderElementSvg(el, selectedSet.has(el.id), interactive));
  }

  // Non-destructive page effects
  for (const eff of doc.effects) {
    if (!eff.enabled) continue;
    if (eff.kind === 'watermark') {
      const ang = eff.angleDeg ?? -35;
      const op = eff.opacity ?? 0.14;
      const fs = eff.fontSize ?? 48;
      chunks.push(
        `<text x="${(W / 2).toFixed(1)}" y="${(H / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="${esc(eff.color || '#64748b')}" opacity="${op}" font-family='${svgFontFamily('Helvetica')}' font-size="${fs}" font-weight="800" transform="rotate(${ang} ${(W / 2).toFixed(1)} ${(H / 2).toFixed(1)})" pointer-events="none">${esc(eff.text || 'CONFIDENTIAL')}</text>`
      );
    } else if (eff.kind === 'header_footer') {
      const m = Math.max(20, page.marginPt);
      if (eff.headerLeft || eff.headerRight) {
        chunks.push(`<line x1="${m}" y1="28" x2="${W - m}" y2="28" stroke="#cbd5e1" stroke-width="0.6" pointer-events="none" />`);
        chunks.push(`<text x="${m}" y="21" fill="#64748b" font-family='${svgFontFamily('Helvetica')}' font-size="8" pointer-events="none">${esc(subVars(eff.headerLeft))}</text>`);
        chunks.push(`<text x="${W - m}" y="21" text-anchor="end" fill="#64748b" font-family='${svgFontFamily('Helvetica')}' font-size="8" pointer-events="none">${esc(subVars(eff.headerRight))}</text>`);
      }
      if (eff.footerLeft || eff.footerRight) {
        chunks.push(`<line x1="${m}" y1="${H - 28}" x2="${W - m}" y2="${H - 28}" stroke="#cbd5e1" stroke-width="0.6" pointer-events="none" />`);
        chunks.push(`<text x="${m}" y="${H - 14}" fill="#64748b" font-family='${svgFontFamily('Helvetica')}' font-size="8" pointer-events="none">${esc(subVars(eff.footerLeft))}</text>`);
        chunks.push(`<text x="${W - m}" y="${H - 14}" text-anchor="end" fill="#64748b" font-family='${svgFontFamily('Helvetica')}' font-size="8" pointer-events="none">${esc(subVars(eff.footerRight))}</text>`);
      }
    } else if (eff.kind === 'bates_stamp') {
      const stamp = `${eff.prefix || 'LEANUI-'}${String((eff.startNumber ?? 1) + idx).padStart(6, '0')}`;
      chunks.push(`<text x="${W - 22}" y="${H - 10}" text-anchor="end" fill="#25589c" font-family='${svgFontFamily('Courier')}' font-size="8.5" font-weight="700" pointer-events="none">${esc(stamp)}</text>`);
    } else if (eff.kind === 'crop_bleed_marks' || doc.showBleedMarks) {
      const b = Math.max(9, page.bleedPt || 9);
      chunks.push(`<g stroke="#0f172a" stroke-width="0.6" pointer-events="none">`);
      chunks.push(`<line x1="0" y1="${b}" x2="${b - 2}" y2="${b}" /><line x1="${b}" y1="0" x2="${b}" y2="${b - 2}" />`);
      chunks.push(`<line x1="${W}" y1="${b}" x2="${W - b + 2}" y2="${b}" /><line x1="${W - b}" y1="0" x2="${W - b}" y2="${b - 2}" />`);
      chunks.push(`<line x1="0" y1="${H - b}" x2="${b - 2}" y2="${H - b}" /><line x1="${b}" y1="${H}" x2="${b}" y2="${H - b + 2}" />`);
      chunks.push(`<line x1="${W}" y1="${H - b}" x2="${W - b + 2}" y2="${H - b}" /><line x1="${W - b}" y1="${H}" x2="${W - b}" y2="${H - b + 2}" />`);
      chunks.push('</g>');
    } else if (eff.kind === 'redaction_mask' && eff.rect) {
      chunks.push(`<rect x="${eff.rect.x}" y="${eff.rect.y}" width="${eff.rect.width}" height="${eff.rect.height}" fill="#000000" pointer-events="none" />`);
    }
  }

  chunks.push('</svg>');
  return chunks.join('');
}
