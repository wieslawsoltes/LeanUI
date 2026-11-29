/**
 * Zero-dependency, standards-compliant PDF 1.4 Multi-Page Document Builder.
 * Works identically in browsers (for Studio Export -> PDF) and Node.js.
 * Embeds high-DPI JPEG rasterized SVG pages via `/Filter /DCTDecode` with exact
 * `/MediaBox`, cross-reference table (`xref`), and document info metadata.
 */

export type PdfPagePreset = 'auto' | 'a4-landscape' | 'letter-landscape' | 'slide-16x9';

export interface PdfImagePage {
  /** Raw JPEG bytes (without data URI prefix). */
  jpegBytes: Uint8Array;
  /** Intrinsic pixel width of the JPEG image. */
  pixelWidth: number;
  /** Intrinsic pixel height of the JPEG image. */
  pixelHeight: number;
  /** Optional page background hex color (used when fitting inside fixed paper sizes). */
  bgHex?: string;
}

export interface PdfBuildOptions {
  title?: string;
  author?: string;
  pagePreset?: PdfPagePreset;
  marginPt?: number;
}

const enc = new TextEncoder();

function escapePdfString(raw: string): string {
  return String(raw || '')
    .replace(/[^\x20-\x7e]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function hexToPdfRgb(hex?: string): [number, number, number] {
  const m = (hex || '#ffffff').trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return [1, 1, 1];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function resolvePageSizePt(
  preset: PdfPagePreset,
  pixelWidth: number,
  pixelHeight: number
): { pageW: number; pageH: number } {
  if (preset === 'a4-landscape') return { pageW: 841.89, pageH: 595.28 };
  if (preset === 'letter-landscape') return { pageW: 792, pageH: 612 };
  if (preset === 'slide-16x9') return { pageW: 960, pageH: 540 };
  // Auto-fit: scale comfortably around 842pt wide while preserving exact diagram aspect ratio
  const safeW = Math.max(100, pixelWidth);
  const safeH = Math.max(100, pixelHeight);
  const targetW = Math.min(1190, Math.max(540, safeW * 0.5));
  const targetH = Math.round((targetW * safeH) / safeW);
  return { pageW: targetW, pageH: Math.max(240, targetH) };
}

/** Decode a `data:image/jpeg;base64,...` data URL into raw `Uint8Array` bytes. */
export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const idx = dataUrl.indexOf(',');
  const b64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Build a valid multi-page PDF 1.4 binary from one or more JPEG page images. */
export function buildPdfFromJpegPages(pages: PdfImagePage[], opts: PdfBuildOptions = {}): Uint8Array {
  if (!pages.length) {
    throw new Error('buildPdfFromJpegPages requires at least one page');
  }
  const preset: PdfPagePreset = opts.pagePreset ?? 'auto';
  const marginPt = opts.marginPt ?? (preset === 'auto' ? 0 : 20);

  // Object numbering:
  // 1: Catalog, 2: Pages, 3: Info
  // For each page i (0..N-1):
  //   pageObjId    = 4 + i * 3
  //   contentObjId = 5 + i * 3
  //   imageObjId   = 6 + i * 3
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let bytePos = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    bytePos += bytes.length;
  };
  const pushStr = (s: string) => pushBytes(enc.encode(s));

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const writeObj = (id: number, body: string | Uint8Array, binaryStream?: { header: string; data: Uint8Array }) => {
    offsets[id] = bytePos;
    pushStr(`${id} 0 obj\n`);
    if (binaryStream) {
      pushStr(binaryStream.header);
      pushStr('\nstream\n');
      pushBytes(binaryStream.data);
      pushStr('\nendstream\n');
    } else if (typeof body === 'string') {
      pushStr(body);
      pushStr('\n');
    } else {
      pushBytes(body);
      pushStr('\n');
    }
    pushStr('endobj\n');
  };

  const pageIds = pages.map((_, i) => 4 + i * 3);

  writeObj(1, `<< /Type /Catalog /Pages 2 0 R >>`);
  writeObj(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  writeObj(
    3,
    `<< /Title (${escapePdfString(opts.title || 'LeanUI Diagram')}) /Author (${escapePdfString(
      opts.author || 'LeanUI Studio'
    )}) /Creator (LeanUI Studio) /Producer (LeanUI PDF Builder) >>`
  );

  pages.forEach((pg, i) => {
    const pageObjId = 4 + i * 3;
    const contentObjId = 5 + i * 3;
    const imageObjId = 6 + i * 3;
    const imgName = `Im${i + 1}`;
    const { pageW, pageH } = resolvePageSizePt(preset, pg.pixelWidth, pg.pixelHeight);

    const availW = Math.max(40, pageW - marginPt * 2);
    const availH = Math.max(40, pageH - marginPt * 2);
    const scale = Math.min(availW / Math.max(1, pg.pixelWidth), availH / Math.max(1, pg.pixelHeight));
    const drawW = +(pg.pixelWidth * scale).toFixed(2);
    const drawH = +(pg.pixelHeight * scale).toFixed(2);
    const drawX = +((pageW - drawW) / 2).toFixed(2);
    const drawY = +((pageH - drawH) / 2).toFixed(2);

    const [r, g, b] = hexToPdfRgb(pg.bgHex);
    const contentStr = [
      `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`,
      `0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)} re f`,
      'q',
      `${drawW} 0 0 ${drawH} ${drawX} ${drawY} cm`,
      `/${imgName} Do`,
      'Q'
    ].join('\n');
    const contentBytes = enc.encode(contentStr);

    writeObj(
      pageObjId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /${imgName} ${imageObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>`
    );

    writeObj(contentObjId, '', {
      header: `<< /Length ${contentBytes.length} >>`,
      data: contentBytes
    });

    writeObj(imageObjId, '', {
      header: `<< /Type /XObject /Subtype /Image /Width ${Math.round(pg.pixelWidth)} /Height ${Math.round(
        pg.pixelHeight
      )} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBytes.length} >>`,
      data: pg.jpegBytes
    });
  });

  const totalObjs = 4 + pages.length * 3;
  const xrefPos = bytePos;
  pushStr(`xref\n0 ${totalObjs}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjs; id++) {
    const off = String(offsets[id] || 0).padStart(10, '0');
    pushStr(`${off} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjs} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`
  );

  const merged = new Uint8Array(bytePos);
  let cursor = 0;
  for (const ch of chunks) {
    merged.set(ch, cursor);
    cursor += ch.length;
  }
  return merged;
}
