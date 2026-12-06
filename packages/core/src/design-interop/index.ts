/**
 * Unified Design File Interop Engine (Figma `.fig` / `.figma.json` / Clipboard & Sketch `.sketch` / `.sketch.json`).
 * Zero-dependency full read & write implementation for both Node.js and Browser.
 */

import type { LeanUISolution, SpecGraph } from '../types.js';
import { exportGraphToFigmaBundle } from '../vector-design/index.js';
import {
  bytesToBase64,
  base64ToBytes,
  decodeFigKiwiStream,
  encodeFigKiwiStream,
  exportGraphToFigBinary,
  exportGraphToFigmaClipboardHtml,
  exportGraphToRawFigKiwi,
  exportSolutionToFigBinary,
  importFigmaToGraph,
  isFigKiwiStream,
  parseFigmaClipboardHtml,
  parseFigmaInput,
  parseFigmaRestJson,
  type FigExportOptions,
  type ParsedFigKiwiStream
} from './figma-codec.js';
import {
  buildImportResultFromCanonicalDocument,
  buildSpecGraphFromCanonicalPage,
  type CanonicalDesignDocument,
  type CanonicalDesignLayer,
  type CanonicalDesignPage,
  type CanonicalDesignVariable,
  type DesignImportOptions,
  type DesignImportResult,
  type DesignImportStats
} from './import-builder.js';
import {
  decodeKiwiMessage,
  decodeKiwiSchema,
  encodeKiwiMessage,
  encodeKiwiSchema,
  FIGMA_KIWI_SCHEMA,
  KiwiByteBuffer,
  type KiwiDefinition,
  type KiwiField,
  type KiwiSchema
} from './kiwi-codec.js';
import {
  exportGraphToSketchArchive,
  exportGraphToSketchJsonBundle,
  exportSolutionToSketchArchive,
  importSketchToGraph,
  parseSketchInput,
  type SketchExportOptions,
  type SketchJsonBundle
} from './sketch-codec.js';
import {
  adler32,
  buildMinimalPreviewPng,
  crc32,
  deflateRaw,
  deflateZlib,
  inflateAuto,
  inflateRaw,
  isZipArchive,
  readZipArchive,
  readZipEntries,
  writeZipArchive,
  type ZipEntryInfo,
  type ZipWriteOptions
} from './zip-codec.js';

export {
  // ZIP & DEFLATE/INFLATE
  adler32,
  buildMinimalPreviewPng,
  crc32,
  deflateRaw,
  deflateZlib,
  inflateAuto,
  inflateRaw,
  isZipArchive,
  readZipArchive,
  readZipEntries,
  writeZipArchive,
  type ZipEntryInfo,
  type ZipWriteOptions,
  // Kiwi Codec
  decodeKiwiMessage,
  decodeKiwiSchema,
  encodeKiwiMessage,
  encodeKiwiSchema,
  FIGMA_KIWI_SCHEMA,
  KiwiByteBuffer,
  type KiwiDefinition,
  type KiwiField,
  type KiwiSchema,
  // Canonical Import Builder
  buildImportResultFromCanonicalDocument,
  buildSpecGraphFromCanonicalPage,
  type CanonicalDesignDocument,
  type CanonicalDesignLayer,
  type CanonicalDesignPage,
  type CanonicalDesignVariable,
  type DesignImportOptions,
  type DesignImportResult,
  type DesignImportStats,
  // Figma Read/Write
  bytesToBase64,
  base64ToBytes,
  decodeFigKiwiStream,
  encodeFigKiwiStream,
  exportGraphToFigBinary,
  exportGraphToFigmaClipboardHtml,
  exportGraphToRawFigKiwi,
  exportSolutionToFigBinary,
  importFigmaToGraph,
  isFigKiwiStream,
  parseFigmaClipboardHtml,
  parseFigmaInput,
  parseFigmaRestJson,
  type FigExportOptions,
  type ParsedFigKiwiStream,
  // Sketch Read/Write
  exportGraphToSketchArchive,
  exportGraphToSketchJsonBundle,
  exportSolutionToSketchArchive,
  importSketchToGraph,
  parseSketchInput,
  type SketchExportOptions,
  type SketchJsonBundle
};

const UTF8_ENC = new TextEncoder();
const UTF8_DEC = new TextDecoder('utf-8');

export type DetectedDesignFormat =
  | 'figma_fig_zip'
  | 'figma_kiwi'
  | 'figma_clipboard'
  | 'figma_json'
  | 'sketch_archive'
  | 'sketch_json'
  | 'unknown';

export type DesignExportFormat =
  | 'figma_fig'
  | 'figma_json'
  | 'figma_plugin_zip'
  | 'figma_clipboard'
  | 'sketch'
  | 'sketch_json'
  | 'dtcg_tokens'
  | 'svg';

export interface DesignFileInspection {
  detectedFormat: DetectedDesignFormat;
  document: CanonicalDesignDocument;
  archiveEntries?: Array<{ path: string; compressedSize: number; uncompressedSize: number }>;
  totalLayers: number;
  pageSummaries: Array<{ index: number; name: string; layerCount: number; backgroundColor: string }>;
}

export interface DesignExportArtifact {
  format: DesignExportFormat;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  text?: string;
  archiveEntries?: Array<{ path: string; compressedSize: number; uncompressedSize: number }>;
}

/** Auto-detect whether a binary buffer or text string is Figma (.fig / Kiwi / REST JSON / Clipboard) or Sketch (.sketch / JSON). */
export function detectDesignFileFormat(
  input: Uint8Array | string | Record<string, unknown>,
  fileName = ''
): DetectedDesignFormat {
  if (input instanceof Uint8Array) {
    if (isFigKiwiStream(input)) return 'figma_kiwi';
    if (isZipArchive(input)) {
      try {
        const entries = readZipEntries(input);
        const paths = new Set(entries.map((e) => e.path));
        if (paths.has('canvas.fig') || paths.has('document.figma.json')) return 'figma_fig_zip';
        if (paths.has('document.json') && [...paths].some((p) => p.startsWith('pages/'))) return 'sketch_archive';
        if (paths.has('document.json')) return 'sketch_archive';
      } catch {
        // fall through
      }
      if (/\.sketch$/i.test(fileName)) return 'sketch_archive';
      if (/\.fig$/i.test(fileName)) return 'figma_fig_zip';
      return 'unknown';
    }
    const text = UTF8_DEC.decode(input).trim();
    return detectDesignFileFormat(text, fileName);
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed.includes('<!--(figma)')) return 'figma_clipboard';
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as Record<string, unknown>;
        return detectDesignFileFormat(parsed, fileName);
      } catch {
        return 'unknown';
      }
    }
    return 'unknown';
  }

  if (input && typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    if (
      obj._class === 'document' ||
      obj._class === 'page' ||
      obj._class === 'artboard' ||
      obj._class === 'symbolMaster' ||
      (obj.document && typeof (obj.document as Record<string, unknown>)._class === 'string')
    ) {
      return 'sketch_json';
    }
    if (
      (obj.document && (obj.document as Record<string, unknown>).type === 'DOCUMENT') ||
      obj.type === 'DOCUMENT' ||
      obj.type === 'CANVAS' ||
      obj.type === 'FRAME' ||
      Array.isArray(obj.rootLayers) ||
      Array.isArray(obj.variableCollections)
    ) {
      return 'figma_json';
    }
  }

  return 'unknown';
}

function countLayersRec(layers: CanonicalDesignLayer[]): number {
  let total = 0;
  for (const l of layers) total += 1 + countLayersRec(l.children);
  return total;
}

/** Inspect ANY Figma or Sketch file (binary or JSON) without mutating the active workspace. */
export function inspectDesignFile(
  input: Uint8Array | string | Record<string, unknown>,
  fileName = 'design'
): DesignFileInspection {
  const detectedFormat = detectDesignFileFormat(input, fileName);
  let archiveEntries: Array<{ path: string; compressedSize: number; uncompressedSize: number }> | undefined;
  if (input instanceof Uint8Array && isZipArchive(input)) {
    archiveEntries = readZipEntries(input).map((e) => ({
      path: e.path,
      compressedSize: e.compressedSize,
      uncompressedSize: e.uncompressedSize
    }));
  }

  let doc: CanonicalDesignDocument;
  if (detectedFormat === 'sketch_archive' || detectedFormat === 'sketch_json') {
    doc = parseSketchInput(input, fileName);
  } else if (
    detectedFormat === 'figma_fig_zip' ||
    detectedFormat === 'figma_kiwi' ||
    detectedFormat === 'figma_clipboard' ||
    detectedFormat === 'figma_json'
  ) {
    doc = parseFigmaInput(input, fileName);
  } else {
    throw new Error(
      `Unsupported or unrecognized design file "${fileName}". Supported formats: Figma (.fig, .figma.json, Figma clipboard) and Sketch (.sketch, .sketch.json).`
    );
  }

  const pageSummaries = doc.pages.map((p, index) => ({
    index,
    name: p.name,
    layerCount: countLayersRec(p.layers),
    backgroundColor: p.backgroundColor
  }));
  const totalLayers = pageSummaries.reduce((sum, p) => sum + p.layerCount, 0);

  return {
    detectedFormat,
    document: doc,
    archiveEntries,
    totalLayers,
    pageSummaries
  };
}

/** Universal 1-call importer for ANY Figma (`.fig`, `.figma.json`, clipboard) or Sketch (`.sketch`, `.sketch.json`) file. */
export function importDesignFile(
  input: Uint8Array | string | Record<string, unknown>,
  options: DesignImportOptions & { fileName?: string } = {}
): DesignImportResult {
  const inspection = inspectDesignFile(input, options.fileName || 'design');
  return buildImportResultFromCanonicalDocument(inspection.document, options);
}

/** Universal 1-call exporter for Figma (`.fig`, `.figma.json`, Plugin `.zip`, Clipboard) & Sketch (`.sketch`, `.sketch.json`). */
export function exportDesignFile(
  source: SpecGraph | LeanUISolution,
  format: DesignExportFormat,
  options: { mode?: 'Light' | 'Dark' | 'Compact'; fileName?: string } = {}
): DesignExportArtifact {
  const isSolution = 'projects' in source && Array.isArray((source as LeanUISolution).projects);
  const activeGraph: SpecGraph = isSolution
    ? (source as LeanUISolution).projects[0]?.modules[0]?.graph || { title: (source as LeanUISolution).name, nodes: [], edges: [] }
    : (source as SpecGraph);
  const baseName = (options.fileName || (isSolution ? (source as LeanUISolution).name : activeGraph.title) || 'LeanUI_Design')
    .replace(/[^a-zA-Z0-9._-]/g, '_');

  if (format === 'figma_fig') {
    const bytes = isSolution
      ? exportSolutionToFigBinary(source as LeanUISolution, { mode: options.mode, fileName: baseName })
      : exportGraphToFigBinary(activeGraph, { mode: options.mode, fileName: baseName });
    const entries = readZipEntries(bytes).map((e) => ({
      path: e.path,
      compressedSize: e.compressedSize,
      uncompressedSize: e.uncompressedSize
    }));
    return {
      format,
      fileName: `${baseName}.fig`,
      mimeType: 'application/octet-stream',
      bytes,
      archiveEntries: entries
    };
  }

  if (format === 'sketch') {
    const bytes = isSolution
      ? exportSolutionToSketchArchive(source as LeanUISolution, { mode: options.mode, fileName: baseName })
      : exportGraphToSketchArchive(activeGraph, { mode: options.mode, fileName: baseName });
    const entries = readZipEntries(bytes).map((e) => ({
      path: e.path,
      compressedSize: e.compressedSize,
      uncompressedSize: e.uncompressedSize
    }));
    return {
      format,
      fileName: `${baseName}.sketch`,
      mimeType: 'application/octet-stream',
      bytes,
      archiveEntries: entries
    };
  }

  if (format === 'sketch_json') {
    const bundle = exportGraphToSketchJsonBundle(activeGraph, { mode: options.mode, fileName: baseName });
    const text = JSON.stringify(bundle, null, 2);
    return {
      format,
      fileName: `${baseName}.sketch.json`,
      mimeType: 'application/json',
      bytes: UTF8_ENC.encode(text),
      text
    };
  }

  if (format === 'figma_clipboard') {
    const text = exportGraphToFigmaClipboardHtml(activeGraph, { mode: options.mode, fileName: baseName });
    return {
      format,
      fileName: `${baseName}.figma-clipboard.html`,
      mimeType: 'text/html',
      bytes: UTF8_ENC.encode(text),
      text
    };
  }

  const figmaBundle = exportGraphToFigmaBundle(activeGraph, options.mode);

  if (format === 'figma_plugin_zip') {
    const bytes = writeZipArchive({
      'manifest.json': figmaBundle.figmaPluginManifest,
      'code.js': figmaBundle.figmaPluginCode,
      [`${baseName}.figma.json`]: figmaBundle.figmaDocumentJson,
      [`${baseName}.tokens.json`]: figmaBundle.dtcgTokensJson,
      [`${baseName}.svg`]: figmaBundle.designSvg
    });
    const entries = readZipEntries(bytes).map((e) => ({
      path: e.path,
      compressedSize: e.compressedSize,
      uncompressedSize: e.uncompressedSize
    }));
    return {
      format,
      fileName: `${baseName}_figma_plugin.zip`,
      mimeType: 'application/zip',
      bytes,
      archiveEntries: entries
    };
  }

  if (format === 'dtcg_tokens') {
    return {
      format,
      fileName: `${baseName}.tokens.json`,
      mimeType: 'application/json',
      bytes: UTF8_ENC.encode(figmaBundle.dtcgTokensJson),
      text: figmaBundle.dtcgTokensJson
    };
  }

  if (format === 'svg') {
    return {
      format,
      fileName: `${baseName}.svg`,
      mimeType: 'image/svg+xml',
      bytes: UTF8_ENC.encode(figmaBundle.designSvg),
      text: figmaBundle.designSvg
    };
  }

  // Default: figma_json
  return {
    format: 'figma_json',
    fileName: `${baseName}.figma.json`,
    mimeType: 'application/json',
    bytes: UTF8_ENC.encode(figmaBundle.figmaDocumentJson),
    text: figmaBundle.figmaDocumentJson
  };
}
