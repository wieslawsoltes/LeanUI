/**
 * Zero-dependency, browser + Node.js compatible PKZIP archive builder (STORE method + CRC32).
 * Produces standard .zip archives verifiable with `unzip -t`, macOS Archive Utility, Windows Explorer, and Linux `unzip`.
 */

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function encodeUtf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function toDosTimeDate(date: Date): { time: number; dosDate: number } {
  const year = Math.max(1980, date.getUTCFullYear());
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = Math.floor(date.getUTCSeconds() / 2);
  const time = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { time, dosDate };
}

export type ZipFileMap = Record<string, string | Uint8Array>;

/**
 * Build a deterministic, valid PKZIP archive from a map of relative POSIX paths -> UTF-8 string or raw bytes.
 */
export function buildZipArchive(files: ZipFileMap, timestamp: Date = new Date()): Uint8Array {
  const entries = Object.entries(files)
    .map(([rawPath, content]) => {
      const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
      const nameBytes = encodeUtf8(normalized);
      const dataBytes = typeof content === 'string' ? encodeUtf8(content) : content;
      const crc = computeCrc32(dataBytes);
      return { path: normalized, nameBytes, dataBytes, crc };
    })
    .filter((entry) => entry.path.length > 0)
    .sort((a, b) => a.path.localeCompare(b.path));

  const { time, dosDate } = toDosTimeDate(timestamp);

  let localTotal = 0;
  let centralTotal = 0;
  for (const e of entries) {
    localTotal += 30 + e.nameBytes.length + e.dataBytes.length;
    centralTotal += 46 + e.nameBytes.length;
  }

  const totalSize = localTotal + centralTotal + 22;
  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer);

  const offsets: number[] = [];
  let cursor = 0;

  // 1. Local file headers + payloads
  for (const e of entries) {
    offsets.push(cursor);
    view.setUint32(cursor, 0x04034b50, true); // Local file header signature
    view.setUint16(cursor + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(cursor + 6, 0x0800, true); // General purpose bit flag (UTF-8 filenames)
    view.setUint16(cursor + 8, 0, true); // Compression method: 0 = STORE
    view.setUint16(cursor + 10, time, true);
    view.setUint16(cursor + 12, dosDate, true);
    view.setUint32(cursor + 14, e.crc, true);
    view.setUint32(cursor + 18, e.dataBytes.length, true); // Compressed size
    view.setUint32(cursor + 22, e.dataBytes.length, true); // Uncompressed size
    view.setUint16(cursor + 26, e.nameBytes.length, true);
    view.setUint16(cursor + 28, 0, true); // Extra field length
    cursor += 30;

    output.set(e.nameBytes, cursor);
    cursor += e.nameBytes.length;

    output.set(e.dataBytes, cursor);
    cursor += e.dataBytes.length;
  }

  // 2. Central directory headers
  const centralDirOffset = cursor;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    view.setUint32(cursor, 0x02014b50, true); // Central directory signature
    view.setUint16(cursor + 4, 20, true); // Version made by
    view.setUint16(cursor + 6, 20, true); // Version needed
    view.setUint16(cursor + 8, 0x0800, true); // UTF-8 flag
    view.setUint16(cursor + 10, 0, true); // STORE
    view.setUint16(cursor + 12, time, true);
    view.setUint16(cursor + 14, dosDate, true);
    view.setUint32(cursor + 16, e.crc, true);
    view.setUint32(cursor + 20, e.dataBytes.length, true);
    view.setUint32(cursor + 24, e.dataBytes.length, true);
    view.setUint16(cursor + 28, e.nameBytes.length, true);
    view.setUint16(cursor + 30, 0, true); // Extra len
    view.setUint16(cursor + 32, 0, true); // Comment len
    view.setUint16(cursor + 34, 0, true); // Disk number start
    view.setUint16(cursor + 36, 0, true); // Internal file attributes
    view.setUint32(cursor + 38, 0, true); // External file attributes
    view.setUint32(cursor + 42, offsets[i], true); // Relative offset of local header
    cursor += 46;

    output.set(e.nameBytes, cursor);
    cursor += e.nameBytes.length;
  }

  // 3. End of central directory record (EOCD)
  view.setUint32(cursor, 0x06054b50, true);
  view.setUint16(cursor + 4, 0, true); // Disk number
  view.setUint16(cursor + 6, 0, true); // Disk where central dir starts
  view.setUint16(cursor + 8, entries.length, true);
  view.setUint16(cursor + 10, entries.length, true);
  view.setUint32(cursor + 12, centralTotal, true);
  view.setUint32(cursor + 16, centralDirOffset, true);
  view.setUint16(cursor + 20, 0, true); // Comment length

  return output;
}
