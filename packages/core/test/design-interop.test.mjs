import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync, deflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  FIGMA_KIWI_SCHEMA,
  PRESETS,
  KiwiByteBuffer,
  createDefaultSolution,
  decodeFigKiwiStream,
  decodeKiwiMessage,
  decodeKiwiSchema,
  deflateRaw,
  deflateZlib,
  detectDesignFileFormat,
  encodeKiwiMessage,
  encodeKiwiSchema,
  executeBuiltInAgentCommand,
  exportDesignFile,
  exportGraphToFigBinary,
  exportGraphToFigmaBundle,
  exportGraphToFigmaClipboardHtml,
  exportGraphToRawFigKiwi,
  exportGraphToSketchArchive,
  exportGraphToSketchJsonBundle,
  exportSolutionToFigBinary,
  exportSolutionToSketchArchive,
  importDesignFile,
  importFigmaToGraph,
  importSketchToGraph,
  inflateAuto,
  inflateRaw,
  inspectDesignFile,
  isFigKiwiStream,
  isZipArchive,
  readZipArchive,
  writeZipArchive
} from '../dist/index.js';

test('Pure-JS RFC 1951 DEFLATE/INFLATE & PKZIP round-trips cleanly and decodes native zlib dynamic Huffman', () => {
  const sampleText = Array.from({ length: 80 }, (_, i) => `LeanUI-Figma-Sketch-Row-${i}: {"x":${i * 8},"y":${i * 12},"color":"#2563eb"}\n`).join('');
  const rawBytes = new TextEncoder().encode(sampleText);

  // 1. Our own deflateRaw -> inflateRaw
  const comp = deflateRaw(rawBytes);
  assert.ok(comp.length < rawBytes.length, 'deflateRaw should compress repetitive JSON');
  const decomp = inflateRaw(comp);
  assert.equal(new TextDecoder().decode(decomp), sampleText);

  // 2. Native Node zlib dynamic Huffman raw deflate -> our inflateRaw
  const nativeRaw = new Uint8Array(deflateRawSync(rawBytes, { level: 9 }));
  const inflatedNative = inflateRaw(nativeRaw);
  assert.equal(new TextDecoder().decode(inflatedNative), sampleText);

  // 3. Native Node zlib wrapper -> our inflateAuto
  const nativeZlib = new Uint8Array(deflateSync(rawBytes, { level: 9 }));
  const inflatedZlib = inflateAuto(nativeZlib);
  assert.equal(new TextDecoder().decode(inflatedZlib), sampleText);

  // 4. Our deflateZlib -> inflateAuto
  const ourZlib = deflateZlib(rawBytes);
  assert.equal(new TextDecoder().decode(inflateAuto(ourZlib)), sampleText);

  // 5. PKZIP multi-file round-trip + OS unzip -t validation
  const zipBytes = writeZipArchive({
    'meta.json': '{"ok":true}',
    'pages/main.json': sampleText,
    'bin/data.bin': new Uint8Array([0, 1, 2, 255, 128, 64])
  });
  assert.ok(isZipArchive(zipBytes));
  const files = readZipArchive(zipBytes);
  assert.equal(new TextDecoder().decode(files['meta.json']), '{"ok":true}');
  assert.equal(new TextDecoder().decode(files['pages/main.json']), sampleText);
  assert.deepEqual(Array.from(files['bin/data.bin']), [0, 1, 2, 255, 128, 64]);

  const dir = mkdtempSync(join(tmpdir(), 'leanui-zip-test-'));
  try {
    const zipPath = join(dir, 'test.zip');
    writeFileSync(zipPath, zipBytes);
    execFileSync('unzip', ['-t', zipPath], { stdio: 'pipe' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Kiwi binary schema & message wire codec round-trips primitives, floats, enums, structs & messages', () => {
  const bb = new KiwiByteBuffer();
  bb.writeVarUint(300);
  bb.writeVarInt(-12345);
  bb.writeVarFloat(0);
  bb.writeVarFloat(3.14159);
  bb.writeVarFloat(-42.5);
  bb.writeString('LeanUI 🎨');
  bb.writeVarUint64(9007199254740993n);
  bb.writeVarInt64(-9876543210n);

  const reader = new KiwiByteBuffer(bb.toUint8Array());
  assert.equal(reader.readVarUint(), 300);
  assert.equal(reader.readVarInt(), -12345);
  assert.equal(reader.readVarFloat(), 0);
  assert.ok(Math.abs(reader.readVarFloat() - 3.14159) < 1e-4);
  assert.ok(Math.abs(reader.readVarFloat() - -42.5) < 1e-4);
  assert.equal(reader.readString(), 'LeanUI 🎨');
  assert.equal(reader.readVarUint64(), 9007199254740993n);
  assert.equal(reader.readVarInt64(), -9876543210n);

  const encodedSchema = encodeKiwiSchema(FIGMA_KIWI_SCHEMA);
  const decodedSchema = decodeKiwiSchema(encodedSchema);
  assert.equal(decodedSchema.definitions.length, FIGMA_KIWI_SCHEMA.definitions.length);

  const sampleMsg = {
    type: 'NODE_CHANGES',
    sessionID: 7,
    ackID: 1,
    nodeChanges: [
      {
        guid: { sessionID: 0, localID: 0 },
        type: 'DOCUMENT',
        name: 'TestDoc',
        visible: true,
        opacity: 1
      }
    ],
    blobs: []
  };
  const encodedMsg = encodeKiwiMessage(decodedSchema, sampleMsg, 'Message');
  const decodedMsg = decodeKiwiMessage(decodedSchema, encodedMsg, 'Message');
  assert.equal(decodedMsg.type, 'NODE_CHANGES');
  assert.equal(decodedMsg.sessionID, 7);
  assert.equal(decodedMsg.nodeChanges.length, 1);
  assert.equal(decodedMsg.nodeChanges[0].name, 'TestDoc');
});

test('Full Figma native binary (.fig ZIP + raw fig-kiwi + Clipboard HTML + REST JSON) read/write round-trip', () => {
  const sourceGraph = PRESETS.vector_design_saas_studio;

  // 1. Native .fig ZIP archive
  const figBytes = exportGraphToFigBinary(sourceGraph, { mode: 'Light' });
  assert.ok(isZipArchive(figBytes));
  assert.equal(detectDesignFileFormat(figBytes, 'SaaS.fig'), 'figma_fig_zip');

  const dir = mkdtempSync(join(tmpdir(), 'leanui-fig-test-'));
  try {
    const figPath = join(dir, 'SaaS.fig');
    writeFileSync(figPath, figBytes);
    execFileSync('unzip', ['-t', figPath], { stdio: 'pipe' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const figEntries = readZipArchive(figBytes);
  assert.ok(figEntries['canvas.fig'], '.fig must include canvas.fig');
  assert.ok(figEntries['meta.json'], '.fig must include meta.json');
  assert.ok(figEntries['thumbnail.png'], '.fig must include thumbnail.png');
  assert.ok(isFigKiwiStream(figEntries['canvas.fig']), 'canvas.fig must start with fig-kiwi');
  assert.deepEqual(Array.from(figEntries['thumbnail.png'].slice(0, 4)), [137, 80, 78, 71]);

  const parsedKiwi = decodeFigKiwiStream(figEntries['canvas.fig']);
  assert.equal(parsedKiwi.prelude, 'fig-kiwi');
  assert.ok(parsedKiwi.message.nodeChanges.length > 10);

  // Re-import native .fig binary into LeanUI SpecGraph
  const importedFromFig = importDesignFile(figBytes, { fileName: 'SaaS.fig' });
  assert.equal(importedFromFig.format, 'figma_fig');
  assert.ok(importedFromFig.stats.frames >= 1);
  assert.ok(importedFromFig.stats.components >= 1);
  assert.ok(importedFromFig.stats.texts >= 1);
  assert.ok(importedFromFig.stats.variables >= 1);
  assert.ok(importedFromFig.graph.nodes.length >= 10);

  // 2. Raw fig-kiwi stream round-trip
  const rawKiwi = exportGraphToRawFigKiwi(sourceGraph, { mode: 'Dark' });
  assert.equal(detectDesignFileFormat(rawKiwi), 'figma_kiwi');
  const importedRaw = importFigmaToGraph(rawKiwi, { fileName: 'raw.fig' });
  assert.ok(importedRaw.stats.frames >= 1);

  // 3. Figma Clipboard HTML round-trip
  const clipHtml = exportGraphToFigmaClipboardHtml(sourceGraph, { mode: 'Light' });
  assert.ok(clipHtml.includes('<!--(figmeta)'));
  assert.ok(clipHtml.includes('<!--(figma)'));
  assert.equal(detectDesignFileFormat(clipHtml), 'figma_clipboard');
  const importedClip = importFigmaToGraph(clipHtml);
  assert.equal(importedClip.format, 'figma_clipboard');
  assert.ok(importedClip.stats.frames >= 1);

  // 4. Figma REST JSON round-trip
  const figBundle = exportGraphToFigmaBundle(sourceGraph, 'Light');
  assert.equal(detectDesignFileFormat(figBundle.figmaDocumentJson), 'figma_json');
  const importedRest = importFigmaToGraph(figBundle.figmaDocumentJson, { fileName: 'SaaS.figma.json' });
  assert.equal(importedRest.format, 'figma_json');
  assert.ok(importedRest.stats.frames >= 1);
  assert.ok(importedRest.stats.variables >= 1);

  // 5. Multi-page Solution .fig archive
  const sln = createDefaultSolution();
  const slnFig = exportSolutionToFigBinary(sln, { mode: 'Light' });
  const slnInspect = inspectDesignFile(slnFig, 'Enterprise.fig');
  assert.equal(slnInspect.detectedFormat, 'figma_fig_zip');
  assert.ok(slnInspect.pageSummaries.length >= 2, 'Solution .fig must preserve multiple pages');
});

test('Full Sketch native archive (.sketch v146 + JSON + Bezier paths + cross-format Figma <-> Sketch) round-trip', () => {
  const sourceGraph = PRESETS.vector_design_saas_studio;

  // 1. Native .sketch archive
  const sketchBytes = exportGraphToSketchArchive(sourceGraph, { mode: 'Light' });
  assert.ok(isZipArchive(sketchBytes));
  assert.equal(detectDesignFileFormat(sketchBytes, 'SaaS.sketch'), 'sketch_archive');

  const dir = mkdtempSync(join(tmpdir(), 'leanui-sketch-test-'));
  try {
    const skPath = join(dir, 'SaaS.sketch');
    writeFileSync(skPath, sketchBytes);
    execFileSync('unzip', ['-t', skPath], { stdio: 'pipe' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const skFiles = readZipArchive(sketchBytes);
  assert.ok(skFiles['document.json'], '.sketch must include document.json');
  assert.ok(skFiles['meta.json'], '.sketch must include meta.json');
  assert.ok(skFiles['user.json'], '.sketch must include user.json');
  assert.ok(skFiles['previews/preview.png'], '.sketch must include previews/preview.png');
  const pageKeys = Object.keys(skFiles).filter((k) => k.startsWith('pages/') && k.endsWith('.json'));
  assert.equal(pageKeys.length, 1);

  const meta = JSON.parse(new TextDecoder().decode(skFiles['meta.json']));
  assert.equal(meta.app, 'com.bohemiancoding.sketch3');
  assert.equal(meta.version, 146);

  // Re-import native .sketch binary into LeanUI SpecGraph
  const importedFromSketch = importDesignFile(sketchBytes, { fileName: 'SaaS.sketch' });
  assert.equal(importedFromSketch.format, 'sketch_archive');
  assert.ok(importedFromSketch.stats.frames >= 1);
  assert.ok(importedFromSketch.stats.components >= 1);
  assert.ok(importedFromSketch.stats.texts >= 1);
  assert.ok(importedFromSketch.stats.vectors >= 1);
  assert.ok(importedFromSketch.stats.variables >= 1);

  // 2. Sketch JSON bundle round-trip
  const jsonBundle = exportGraphToSketchJsonBundle(sourceGraph, { mode: 'Light' });
  assert.equal(detectDesignFileFormat(jsonBundle), 'sketch_json');
  const importedJson = importSketchToGraph(jsonBundle, { fileName: 'SaaS.sketch.json' });
  assert.equal(importedJson.format, 'sketch_json');
  assert.ok(importedJson.stats.frames >= 1);

  // 3. Cross-format chain: LeanUI -> .fig -> LeanUI -> .sketch -> LeanUI
  const fig1 = exportDesignFile(sourceGraph, 'figma_fig', { mode: 'Light' });
  const g1 = importDesignFile(fig1.bytes, { fileName: fig1.fileName }).graph;
  const sk1 = exportDesignFile(g1, 'sketch', { mode: 'Light' });
  const g2 = importDesignFile(sk1.bytes, { fileName: sk1.fileName }).graph;
  assert.ok(g2.nodes.length >= 10, 'Cross-format .fig -> .sketch -> LeanUI should preserve design structure');

  // 4. Multi-page Solution .sketch archive
  const sln = createDefaultSolution();
  const slnSketch = exportSolutionToSketchArchive(sln, { mode: 'Light' });
  const slnInspect = inspectDesignFile(slnSketch, 'Enterprise.sketch');
  assert.equal(slnInspect.detectedFormat, 'sketch_archive');
  assert.ok(slnInspect.pageSummaries.length >= 2, 'Solution .sketch must preserve multiple pages');
});

test('Agentic IDE /figma and /sketch contextual commands inspect native binary archives', () => {
  const graph = PRESETS.vector_design_saas_studio;
  const ctx = {
    moduleId: 'mod_1',
    moduleName: graph.title,
    stageMode: 'design',
    activeCodeTarget: 'lean',
    selectedNodeIds: [],
    selectedNodeDetails: [],
    graphStats: { nodeCount: graph.nodes.length, edgeCount: graph.edges.length, kindCounts: {} },
    diagnosticSummary: { errorCount: 0, warningCount: 0, diagnostics: [] },
    vcsSummary: { branch: 'main', headCommitId: 'c1', stagedCount: 0, unstagedCount: 0, hasChanges: false },
    diffSurfaces: []
  };

  const figmaRes = executeBuiltInAgentCommand('/figma', ctx, graph);
  assert.equal(figmaRes.ok, true);
  assert.ok(figmaRes.markdownReport?.includes('fig-kiwi'));
  assert.ok(figmaRes.markdownReport?.includes('canvas.fig'));

  const sketchRes = executeBuiltInAgentCommand('/sketch', ctx, graph);
  assert.equal(sketchRes.ok, true);
  assert.ok(sketchRes.markdownReport?.includes('Sketch Native Archive'));
  assert.ok(sketchRes.markdownReport?.includes('document.json'));
});
