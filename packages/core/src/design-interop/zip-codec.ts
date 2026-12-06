/**
 * Zero-dependency RFC 1951 DEFLATE/INFLATE, ZLIB, and PKZIP Reader/Writer.
 * Works identically in browsers and Node.js with zero external dependencies.
 * Used for native binary `.fig` (Figma ZIP + fig-kiwi DEFLATE chunks) and `.sketch` (Sketch ZIP archives).
 */

const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  const MOD = 65521;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % MOD;
    b = (b + a) % MOD;
  }
  return ((b << 16) | a) >>> 0;
}

/* =========================================================================
 * 1. RFC 1951 RAW INFLATE (Full Spec: Stored + Fixed Huffman + Dynamic Huffman)
 * ========================================================================= */

const LEN_BASE = new Uint16Array([
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258
]);
const LEN_EXTRA = new Uint8Array([
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0
]);
const DIST_BASE = new Uint16Array([
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145,
  8193, 12289, 16385, 24577
]);
const DIST_EXTRA = new Uint8Array([
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13
]);
const CL_ORDER = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);

interface HuffTable {
  counts: Int32Array;
  symbols: Int32Array;
  maxBits: number;
}

function buildHuffTable(lengths: Uint8Array, offset: number, count: number): HuffTable {
  const counts = new Int32Array(16);
  let maxBits = 0;
  for (let i = 0; i < count; i++) {
    const l = lengths[offset + i];
    if (l > 0) {
      counts[l]++;
      if (l > maxBits) maxBits = l;
    }
  }
  const offsets = new Int32Array(16);
  let total = 0;
  for (let b = 1; b <= 15; b++) {
    offsets[b] = total;
    total += counts[b];
  }
  const symbols = new Int32Array(Math.max(1, total));
  for (let i = 0; i < count; i++) {
    const l = lengths[offset + i];
    if (l > 0) {
      symbols[offsets[l]++] = i;
    }
  }
  return { counts, symbols, maxBits };
}

const FIXED_LIT_TABLE: HuffTable = (() => {
  const lens = new Uint8Array(288);
  for (let i = 0; i <= 143; i++) lens[i] = 8;
  for (let i = 144; i <= 255; i++) lens[i] = 9;
  for (let i = 256; i <= 279; i++) lens[i] = 7;
  for (let i = 280; i <= 287; i++) lens[i] = 8;
  return buildHuffTable(lens, 0, 288);
})();

const FIXED_DIST_TABLE: HuffTable = (() => {
  const lens = new Uint8Array(32);
  lens.fill(5);
  return buildHuffTable(lens, 0, 32);
})();

class BitReader {
  private bytePos = 0;
  private bitBuf = 0;
  private bitCount = 0;
  constructor(private readonly data: Uint8Array) {}

  readBits(n: number): number {
    while (this.bitCount < n) {
      if (this.bytePos >= this.data.length) {
        throw new Error('Unexpected end of DEFLATE stream');
      }
      this.bitBuf |= this.data[this.bytePos++] << this.bitCount;
      this.bitCount += 8;
    }
    const val = this.bitBuf & ((1 << n) - 1);
    this.bitBuf >>>= n;
    this.bitCount -= n;
    return val;
  }

  alignToByte(): void {
    this.bitBuf = 0;
    this.bitCount = 0;
  }

  readUint16LE(): number {
    this.alignToByte();
    if (this.bytePos + 2 > this.data.length) throw new Error('Unexpected EOF in stored DEFLATE block');
    const lo = this.data[this.bytePos++];
    const hi = this.data[this.bytePos++];
    return lo | (hi << 8);
  }

  readBytes(n: number): Uint8Array {
    this.alignToByte();
    if (this.bytePos + n > this.data.length) throw new Error('Unexpected EOF reading stored DEFLATE bytes');
    const slice = this.data.subarray(this.bytePos, this.bytePos + n);
    this.bytePos += n;
    return slice;
  }

  decodeSymbol(table: HuffTable): number {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len <= table.maxBits; len++) {
      code |= this.readBits(1);
      const count = table.counts[len];
      if (code - count < first) {
        return table.symbols[index + (code - first)];
      }
      index += count;
      first = (first + count) << 1;
      code <<= 1;
    }
    throw new Error('Invalid Huffman code in DEFLATE stream');
  }
}

export function inflateRaw(data: Uint8Array): Uint8Array {
  const reader = new BitReader(data);
  let out = new Uint8Array(Math.max(256, data.length * 3));
  let outLen = 0;

  const ensureCapacity = (extra: number) => {
    if (outLen + extra <= out.length) return;
    let nextCap = out.length * 2;
    while (nextCap < outLen + extra) nextCap *= 2;
    const grown = new Uint8Array(nextCap);
    grown.set(out.subarray(0, outLen));
    out = grown;
  };

  let bfinal = 0;
  do {
    bfinal = reader.readBits(1);
    const btype = reader.readBits(2);
    if (btype === 0) {
      const len = reader.readUint16LE();
      const nlen = reader.readUint16LE();
      if ((len ^ 0xffff) !== nlen) {
        throw new Error('Corrupt stored block length in DEFLATE stream');
      }
      const raw = reader.readBytes(len);
      ensureCapacity(len);
      out.set(raw, outLen);
      outLen += len;
    } else if (btype === 1 || btype === 2) {
      let litTable: HuffTable;
      let distTable: HuffTable;
      if (btype === 1) {
        litTable = FIXED_LIT_TABLE;
        distTable = FIXED_DIST_TABLE;
      } else {
        const hlit = reader.readBits(5) + 257;
        const hdist = reader.readBits(5) + 1;
        const hclen = reader.readBits(4) + 4;
        const clLens = new Uint8Array(19);
        for (let i = 0; i < hclen; i++) {
          clLens[CL_ORDER[i]] = reader.readBits(3);
        }
        const clTable = buildHuffTable(clLens, 0, 19);
        const totalLens = hlit + hdist;
        const lens = new Uint8Array(totalLens);
        let idx = 0;
        while (idx < totalLens) {
          const sym = reader.decodeSymbol(clTable);
          if (sym < 16) {
            lens[idx++] = sym;
          } else if (sym === 16) {
            if (idx === 0) throw new Error('Invalid repeat code in dynamic Huffman header');
            const rep = reader.readBits(2) + 3;
            const prev = lens[idx - 1];
            for (let r = 0; r < rep && idx < totalLens; r++) lens[idx++] = prev;
          } else if (sym === 17) {
            const rep = reader.readBits(3) + 3;
            for (let r = 0; r < rep && idx < totalLens; r++) lens[idx++] = 0;
          } else if (sym === 18) {
            const rep = reader.readBits(7) + 11;
            for (let r = 0; r < rep && idx < totalLens; r++) lens[idx++] = 0;
          } else {
            throw new Error(`Invalid code length symbol ${sym}`);
          }
        }
        litTable = buildHuffTable(lens, 0, hlit);
        distTable = buildHuffTable(lens, hlit, hdist);
      }

      for (;;) {
        const sym = reader.decodeSymbol(litTable);
        if (sym < 256) {
          ensureCapacity(1);
          out[outLen++] = sym;
        } else if (sym === 256) {
          break;
        } else {
          const lenIdx = sym - 257;
          if (lenIdx < 0 || lenIdx >= LEN_BASE.length) {
            throw new Error(`Invalid DEFLATE length symbol ${sym}`);
          }
          const length = LEN_BASE[lenIdx] + (LEN_EXTRA[lenIdx] ? reader.readBits(LEN_EXTRA[lenIdx]) : 0);
          const distSym = reader.decodeSymbol(distTable);
          if (distSym < 0 || distSym >= DIST_BASE.length) {
            throw new Error(`Invalid DEFLATE distance symbol ${distSym}`);
          }
          const dist = DIST_BASE[distSym] + (DIST_EXTRA[distSym] ? reader.readBits(DIST_EXTRA[distSym]) : 0);
          if (dist > outLen) {
            throw new Error(`DEFLATE back-reference distance ${dist} exceeds output size ${outLen}`);
          }
          ensureCapacity(length);
          for (let k = 0; k < length; k++) {
            out[outLen] = out[outLen - dist];
            outLen++;
          }
        }
      }
    } else {
      throw new Error(`Invalid DEFLATE block type ${btype}`);
    }
  } while (!bfinal);

  return out.subarray(0, outLen);
}

/** Auto-detect ZLIB (0x78 ...) vs Raw DEFLATE and decompress. */
export function inflateAuto(data: Uint8Array): Uint8Array {
  if (data.length >= 6) {
    const cmf = data[0];
    const flg = data[1];
    if ((cmf & 0x0f) === 8 && (cmf >>> 4) <= 7 && ((cmf << 8) + flg) % 31 === 0) {
      const fdict = (flg & 0x20) !== 0;
      const start = fdict ? 6 : 2;
      try {
        return inflateRaw(data.subarray(start, data.length - 4));
      } catch {
        // Fallback to raw inflate below
      }
    }
  }
  return inflateRaw(data);
}

/* =========================================================================
 * 2. RFC 1951 RAW DEFLATE (LZ77 + Fixed Huffman Encoder — Zero Dependencies)
 * ========================================================================= */

function reverseBits(code: number, bits: number): number {
  let res = 0;
  for (let i = 0; i < bits; i++) {
    res = (res << 1) | ((code >>> i) & 1);
  }
  return res;
}

const FIXED_LIT_CODES = new Uint16Array(288);
const FIXED_LIT_BITS = new Uint8Array(288);
(() => {
  for (let i = 0; i <= 143; i++) {
    FIXED_LIT_CODES[i] = reverseBits(0x30 + i, 8);
    FIXED_LIT_BITS[i] = 8;
  }
  for (let i = 144; i <= 255; i++) {
    FIXED_LIT_CODES[i] = reverseBits(0x190 + (i - 144), 9);
    FIXED_LIT_BITS[i] = 9;
  }
  for (let i = 256; i <= 279; i++) {
    FIXED_LIT_CODES[i] = reverseBits(i - 256, 7);
    FIXED_LIT_BITS[i] = 7;
  }
  for (let i = 280; i <= 287; i++) {
    FIXED_LIT_CODES[i] = reverseBits(0xc0 + (i - 280), 8);
    FIXED_LIT_BITS[i] = 8;
  }
})();

const FIXED_DIST_CODES = new Uint16Array(32);
(() => {
  for (let i = 0; i < 32; i++) FIXED_DIST_CODES[i] = reverseBits(i, 5);
})();

class BitWriter {
  private buf: Uint8Array;
  private bytePos = 0;
  private bitBuf = 0;
  private bitCount = 0;

  constructor(initialCap = 1024) {
    this.buf = new Uint8Array(initialCap);
  }

  private ensure(extra: number): void {
    if (this.bytePos + extra <= this.buf.length) return;
    const grown = new Uint8Array(Math.max(this.buf.length * 2, this.bytePos + extra));
    grown.set(this.buf.subarray(0, this.bytePos));
    this.buf = grown;
  }

  writeBits(value: number, bits: number): void {
    this.bitBuf |= value << this.bitCount;
    this.bitCount += bits;
    while (this.bitCount >= 8) {
      this.ensure(1);
      this.buf[this.bytePos++] = this.bitBuf & 0xff;
      this.bitBuf >>>= 8;
      this.bitCount -= 8;
    }
  }

  finish(): Uint8Array {
    if (this.bitCount > 0) {
      this.ensure(1);
      this.buf[this.bytePos++] = this.bitBuf & 0xff;
      this.bitBuf = 0;
      this.bitCount = 0;
    }
    return this.buf.subarray(0, this.bytePos);
  }
}

function findLengthCode(len: number): { sym: number; extraBits: number; extraVal: number } {
  for (let i = LEN_BASE.length - 1; i >= 0; i--) {
    if (len >= LEN_BASE[i]) {
      return { sym: 257 + i, extraBits: LEN_EXTRA[i], extraVal: len - LEN_BASE[i] };
    }
  }
  return { sym: 257, extraBits: 0, extraVal: 0 };
}

function findDistCode(dist: number): { sym: number; extraBits: number; extraVal: number } {
  for (let i = DIST_BASE.length - 1; i >= 0; i--) {
    if (dist >= DIST_BASE[i]) {
      return { sym: i, extraBits: DIST_EXTRA[i], extraVal: dist - DIST_BASE[i] };
    }
  }
  return { sym: 0, extraBits: 0, extraVal: 0 };
}

export function deflateRaw(input: Uint8Array): Uint8Array {
  const n = input.length;
  // For tiny buffers, emit a single stored block
  if (n <= 16) {
    const out = new Uint8Array(5 + n);
    out[0] = 0x01; // BFINAL=1, BTYPE=00
    out[1] = n & 0xff;
    out[2] = (n >>> 8) & 0xff;
    const nlen = (~n) & 0xffff;
    out[3] = nlen & 0xff;
    out[4] = (nlen >>> 8) & 0xff;
    out.set(input, 5);
    return out;
  }

  const writer = new BitWriter(Math.max(256, n));
  // Single final block using Fixed Huffman (BTYPE=01, BFINAL=1)
  writer.writeBits(1, 1);
  writer.writeBits(1, 2);

  // Fast hash-chained LZ77 (3-byte hash, 32 KiB sliding window)
  const HASH_SIZE = 1 << 15;
  const HASH_MASK = HASH_SIZE - 1;
  const head = new Int32Array(HASH_SIZE).fill(-1);
  const prev = new Int32Array(n).fill(-1);

  const hash3 = (pos: number): number =>
    (((input[pos] << 10) ^ (input[pos + 1] << 5) ^ input[pos + 2]) & HASH_MASK) >>> 0;

  let pos = 0;
  while (pos < n) {
    let bestLen = 0;
    let bestDist = 0;

    if (pos + 2 < n) {
      const h = hash3(pos);
      let candidate = head[h];
      prev[pos] = candidate;
      head[h] = pos;

      let steps = 0;
      const maxLen = Math.min(258, n - pos);
      while (candidate !== -1 && pos - candidate <= 32768 && steps < 48) {
        if (input[candidate + bestLen] === input[pos + bestLen] && input[candidate] === input[pos]) {
          let m = 0;
          while (m < maxLen && input[candidate + m] === input[pos + m]) m++;
          if (m >= 3 && m > bestLen) {
            bestLen = m;
            bestDist = pos - candidate;
            if (m >= 64) break;
          }
        }
        candidate = prev[candidate];
        steps++;
      }
    }

    if (bestLen >= 3) {
      const lc = findLengthCode(bestLen);
      writer.writeBits(FIXED_LIT_CODES[lc.sym], FIXED_LIT_BITS[lc.sym]);
      if (lc.extraBits > 0) writer.writeBits(lc.extraVal, lc.extraBits);

      const dc = findDistCode(bestDist);
      writer.writeBits(FIXED_DIST_CODES[dc.sym], 5);
      if (dc.extraBits > 0) writer.writeBits(dc.extraVal, dc.extraBits);

      // Update hash chain for skipped positions
      for (let k = 1; k < bestLen; k++) {
        const p = pos + k;
        if (p + 2 < n) {
          const h = hash3(p);
          prev[p] = head[h];
          head[h] = p;
        }
      }
      pos += bestLen;
    } else {
      const b = input[pos++];
      writer.writeBits(FIXED_LIT_CODES[b], FIXED_LIT_BITS[b]);
    }
  }

  // End-of-block symbol (256)
  writer.writeBits(FIXED_LIT_CODES[256], FIXED_LIT_BITS[256]);
  return writer.finish();
}

export function deflateZlib(input: Uint8Array): Uint8Array {
  const body = deflateRaw(input);
  const out = new Uint8Array(2 + body.length + 4);
  out[0] = 0x78;
  out[1] = 0x9c;
  out.set(body, 2);
  const checksum = adler32(input);
  const view = new DataView(out.buffer);
  view.setUint32(2 + body.length, checksum, false);
  return out;
}

/* =========================================================================
 * 3. PKZIP READER & WRITER (STORE + DEFLATE, UTF-8, CRC32)
 * ========================================================================= */

const UTF8_ENC = new TextEncoder();
const UTF8_DEC = new TextDecoder('utf-8');

export interface ZipWriteOptions {
  compress?: boolean;
  timestamp?: Date;
}

export function writeZipArchive(
  files: Record<string, string | Uint8Array>,
  options: ZipWriteOptions = {}
): Uint8Array {
  const useDeflate = options.compress !== false;
  const timestamp = options.timestamp ?? new Date();

  const entries = Object.entries(files)
    .map(([rawPath, content]) => {
      const path = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
      const nameBytes = UTF8_ENC.encode(path);
      const rawBytes = typeof content === 'string' ? UTF8_ENC.encode(content) : content;
      const checksum = crc32(rawBytes);
      let method = 0;
      let storedBytes = rawBytes;
      if (useDeflate && rawBytes.length > 32 && !/\.(png|jpg|jpeg|webp|zip)$/i.test(path)) {
        const compressed = deflateRaw(rawBytes);
        if (compressed.length < rawBytes.length) {
          method = 8;
          storedBytes = compressed;
        }
      }
      return { path, nameBytes, rawBytes, storedBytes, method, crc: checksum };
    })
    .filter((e) => e.path.length > 0)
    .sort((a, b) => a.path.localeCompare(b.path));

  const year = Math.max(1980, timestamp.getUTCFullYear());
  const dosTime =
    ((timestamp.getUTCHours() & 0x1f) << 11) |
    ((timestamp.getUTCMinutes() & 0x3f) << 5) |
    (Math.floor(timestamp.getUTCSeconds() / 2) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((timestamp.getUTCMonth() + 1) & 0x0f) << 5) |
    (timestamp.getUTCDate() & 0x1f);

  let localSize = 0;
  let centralSize = 0;
  for (const e of entries) {
    localSize += 30 + e.nameBytes.length + e.storedBytes.length;
    centralSize += 46 + e.nameBytes.length;
  }
  const out = new Uint8Array(localSize + centralSize + 22);
  const view = new DataView(out.buffer);
  const offsets: number[] = [];
  let pos = 0;

  for (const e of entries) {
    offsets.push(pos);
    view.setUint32(pos, 0x04034b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 0x0800, true);
    view.setUint16(pos + 8, e.method, true);
    view.setUint16(pos + 10, dosTime, true);
    view.setUint16(pos + 12, dosDate, true);
    view.setUint32(pos + 14, e.crc, true);
    view.setUint32(pos + 18, e.storedBytes.length, true);
    view.setUint32(pos + 22, e.rawBytes.length, true);
    view.setUint16(pos + 26, e.nameBytes.length, true);
    view.setUint16(pos + 28, 0, true);
    pos += 30;
    out.set(e.nameBytes, pos);
    pos += e.nameBytes.length;
    out.set(e.storedBytes, pos);
    pos += e.storedBytes.length;
  }

  const centralOffset = pos;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    view.setUint32(pos, 0x02014b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 20, true);
    view.setUint16(pos + 8, 0x0800, true);
    view.setUint16(pos + 10, e.method, true);
    view.setUint16(pos + 12, dosTime, true);
    view.setUint16(pos + 14, dosDate, true);
    view.setUint32(pos + 16, e.crc, true);
    view.setUint32(pos + 20, e.storedBytes.length, true);
    view.setUint32(pos + 24, e.rawBytes.length, true);
    view.setUint16(pos + 28, e.nameBytes.length, true);
    view.setUint16(pos + 30, 0, true);
    view.setUint16(pos + 32, 0, true);
    view.setUint16(pos + 34, 0, true);
    view.setUint16(pos + 36, 0, true);
    view.setUint32(pos + 38, 0, true);
    view.setUint32(pos + 42, offsets[i], true);
    pos += 46;
    out.set(e.nameBytes, pos);
    pos += e.nameBytes.length;
  }

  view.setUint32(pos, 0x06054b50, true);
  view.setUint16(pos + 4, 0, true);
  view.setUint16(pos + 6, 0, true);
  view.setUint16(pos + 8, entries.length, true);
  view.setUint16(pos + 10, entries.length, true);
  view.setUint32(pos + 12, centralSize, true);
  view.setUint32(pos + 16, centralOffset, true);
  view.setUint16(pos + 20, 0, true);

  return out;
}

export function isZipArchive(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);
}

export interface ZipEntryInfo {
  path: string;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  crc32: number;
  data: Uint8Array;
}

export function readZipArchive(bytes: Uint8Array): Record<string, Uint8Array> {
  const entries = readZipEntries(bytes);
  const out: Record<string, Uint8Array> = {};
  for (const e of entries) {
    out[e.path] = e.data;
  }
  return out;
}

export function readZipEntries(bytes: Uint8Array): ZipEntryInfo[] {
  if (!isZipArchive(bytes)) {
    throw new Error('Not a valid PKZIP archive (missing PK signature)');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Locate End of Central Directory (EOCD: 0x06054b50) searching backwards from end (max 65557 bytes)
  const minEocd = Math.max(0, bytes.length - 65557);
  let eocdPos = -1;
  for (let i = bytes.length - 22; i >= minEocd; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) {
    throw new Error('Corrupt ZIP archive: End of Central Directory record not found');
  }

  const totalEntries = view.getUint16(eocdPos + 10, true);
  const cdOffset = view.getUint32(eocdPos + 16, true);
  const results: ZipEntryInfo[] = [];

  let pos = cdOffset;
  for (let i = 0; i < totalEntries && pos + 46 <= bytes.length; i++) {
    const sig = view.getUint32(pos, true);
    if (sig !== 0x02014b50) break;
    const method = view.getUint16(pos + 10, true);
    const expectedCrc = view.getUint32(pos + 16, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const uncompressedSize = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localHeaderOffset = view.getUint32(pos + 42, true);

    const path = UTF8_DEC.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;

    // Skip directory entries
    if (path.endsWith('/')) continue;

    if (localHeaderOffset + 30 > bytes.length || view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
      throw new Error(`Invalid local file header for ZIP entry "${path}"`);
    }
    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compSlice = bytes.subarray(dataStart, dataStart + compressedSize);

    let data: Uint8Array;
    if (method === 0) {
      data = new Uint8Array(compSlice);
    } else if (method === 8) {
      data = inflateRaw(compSlice);
    } else {
      throw new Error(`Unsupported ZIP compression method ${method} for "${path}"`);
    }

    results.push({
      path,
      method,
      compressedSize,
      uncompressedSize: uncompressedSize || data.length,
      crc32: expectedCrc,
      data
    });
  }

  return results;
}

/** Generate a tiny valid 24-bit RGB PNG thumbnail (solid background + frame preview blocks) for `.fig` and `.sketch` archives. */
export function buildMinimalPreviewPng(
  width = 160,
  height = 100,
  bgRgb: [number, number, number] = [248, 250, 252],
  accentRgb: [number, number, number] = [59, 130, 246]
): Uint8Array {
  const stride = 1 + width * 3;
  const raw = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // Filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const p = rowStart + 1 + x * 3;
      const inCard = x >= 14 && x < width - 14 && y >= 14 && y < height - 14;
      const inHeader = inCard && y < 30;
      const inBorder = inCard && (x === 14 || x === width - 15 || y === 14 || y === height - 15);
      if (inHeader) {
        raw[p] = accentRgb[0];
        raw[p + 1] = accentRgb[1];
        raw[p + 2] = accentRgb[2];
      } else if (inBorder) {
        raw[p] = 203;
        raw[p + 1] = 213;
        raw[p + 2] = 225;
      } else if (inCard) {
        raw[p] = 255;
        raw[p + 1] = 255;
        raw[p + 2] = 255;
      } else {
        raw[p] = bgRgb[0];
        raw[p + 1] = bgRgb[1];
        raw[p + 2] = bgRgb[2];
      }
    }
  }

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = deflateZlib(raw);

  const makeChunk = (type: string, data: Uint8Array): Uint8Array => {
    const chunk = new Uint8Array(12 + data.length);
    const v = new DataView(chunk.buffer);
    v.setUint32(0, data.length, false);
    for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
    chunk.set(data, 8);
    const crcVal = crc32(chunk.subarray(4, 8 + data.length));
    v.setUint32(8 + data.length, crcVal, false);
    return chunk;
  };

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const cIhdr = makeChunk('IHDR', ihdr);
  const cIdat = makeChunk('IDAT', idat);
  const cIend = makeChunk('IEND', new Uint8Array(0));

  const png = new Uint8Array(sig.length + cIhdr.length + cIdat.length + cIend.length);
  let off = 0;
  png.set(sig, off); off += sig.length;
  png.set(cIhdr, off); off += cIhdr.length;
  png.set(cIdat, off); off += cIdat.length;
  png.set(cIend, off);
  return png;
}
