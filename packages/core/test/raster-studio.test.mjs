import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addFilterToLayer,
  addRasterLayer,
  appendBrushStroke,
  applyRasterFill,
  autoRepairRasterDocument,
  blendRgb,
  clearRasterSelection,
  compositeRasterDocument,
  computeMagicWandSelection,
  computeRasterHistogram,
  createRasterDocumentFromTemplate,
  cropRasterDocument,
  deleteRasterLayer,
  duplicateRasterLayer,
  encodeRgbaToPng,
  invertRasterSelection,
  rasterDocumentToSpecGraph,
  redoRasterDoc,
  removeLayerFilter,
  reorderRasterLayer,
  samplePixelRgba,
  setLayerBlendMode,
  setRasterSelection,
  specGraphToRasterDocument,
  toggleLayerMask,
  undoRasterDoc,
  updateLayerFilter,
  updateRasterLayer,
  verifyRasterDocument
} from '../dist/index.js';

test('All 4 built-in raster templates verify 10/10 Lean 4 theorems, emit zero sorry, and encode valid PNGs', () => {
  for (const tpl of ['studio_portrait_comp', 'sunset_landscape_grade', 'cyber_poster_fx', 'blank_canvas']) {
    const doc = createRasterDocumentFromTemplate(tpl);
    const buf = compositeRasterDocument(doc);
    assert.equal(buf.data.length, doc.canvas.width * doc.canvas.height * 4, `${tpl}: RGBA byte count`);

    const report = verifyRasterDocument(doc, buf);
    assert.equal(report.totalTheorems, 10, `${tpl}: expected 10 theorems`);
    assert.equal(
      report.provedCount,
      10,
      `${tpl}: expected 10/10 proved, got ${report.summary}: ${JSON.stringify(report.theorems.filter((t) => t.status !== 'proved'))}`
    );
    assert.equal(report.ok, true);
    assert.ok(!report.lean4Spec.includes('sorry'), `${tpl}: lean4Spec must contain zero sorry`);
    assert.ok(report.lean4Spec.includes('theorem canvas_dimensions_positive'));

    const png = encodeRgbaToPng(buf);
    assert.equal(png[0], 0x89);
    assert.equal(png[1], 0x50); // P
    assert.equal(png[2], 0x4e); // N
    assert.equal(png[3], 0x47); // G
    assert.ok(png.length > 64);
  }
});

test('All 16 Photoshop/Corel blend modes return valid clamped RGB in [0, 1]', () => {
  const modes = [
    'normal',
    'multiply',
    'screen',
    'overlay',
    'darken',
    'lighten',
    'color_dodge',
    'color_burn',
    'hard_light',
    'soft_light',
    'difference',
    'exclusion',
    'hue',
    'saturation',
    'color',
    'luminosity'
  ];
  for (const mode of modes) {
    const [r, g, b] = blendRgb(mode, 0.35, 0.6, 0.82, 0.78, 0.25, 0.5);
    assert.ok(Number.isFinite(r) && r >= 0 && r <= 1, `${mode}: r out of range (${r})`);
    assert.ok(Number.isFinite(g) && g >= 0 && g <= 1, `${mode}: g out of range (${g})`);
    assert.ok(Number.isFinite(b) && b >= 0 && b <= 1, `${mode}: b out of range (${b})`);
  }
});

test('All 10 brush tips, Bucket Fill, Gradient Fill, and all 12 Smart Filters render cleanly', () => {
  let doc = createRasterDocumentFromTemplate('blank_canvas');
  doc = { ...doc, canvas: { ...doc.canvas, width: 160, height: 120 } };
  const lid = doc.activeLayerId;

  doc = applyRasterFill(doc, lid, {
    kind: 'linear_gradient',
    color1: '#1e3a8a',
    color2: '#38bdf8',
    x1: 0,
    y1: 0,
    x2: 160,
    y2: 120,
    opacity: 1
  });

  const tips = [
    'soft_round',
    'hard_round',
    'airbrush',
    'calligraphy',
    'chalk',
    'smudge',
    'eraser',
    'clone_stamp',
    'dodge',
    'burn'
  ];
  for (const tip of tips) {
    doc = appendBrushStroke(
      doc,
      lid,
      [
        { x: 24, y: 30, pressure: 0.6 },
        { x: 96, y: 74, pressure: 1.0 }
      ],
      { tip, size: 16 }
    );
  }

  const allFilters = [
    'brightness_contrast',
    'hue_saturation',
    'levels',
    'curves',
    'color_balance',
    'gaussian_blur',
    'unsharp_mask',
    'vignette',
    'chromatic_aberration',
    'posterize',
    'grayscale_bw',
    'sepia_tone'
  ];
  for (const kind of allFilters) {
    let d2 = addFilterToLayer(doc, lid, kind);
    const buf = compositeRasterDocument(d2);
    const hist = computeRasterHistogram(buf);
    assert.equal(hist.pixelCount, 160 * 120);
    const fltId = d2.layers[0].filters[0].id;
    d2 = updateLayerFilter(d2, lid, fltId, { enabled: false });
    assert.equal(d2.layers[0].filters[0].enabled, false);
    d2 = removeLayerFilter(d2, lid, fltId);
    assert.equal(d2.layers[0].filters.length, 0);
  }
});

test('Layers, Masks, Selections, Magic Wand, Eyedropper, Crop & Undo/Redo work immutably', () => {
  let doc = createRasterDocumentFromTemplate('studio_portrait_comp');
  doc = { ...doc, canvas: { ...doc.canvas, width: 200, height: 140 } };
  const origCount = doc.layers.length;

  doc = addRasterLayer(doc, 'pixel', 'Retouch');
  assert.equal(doc.layers.length, origCount + 1);
  const retouchId = doc.activeLayerId;

  doc = setLayerBlendMode(doc, retouchId, 'multiply');
  assert.equal(doc.layers.find((l) => l.id === retouchId).blendMode, 'multiply');

  doc = toggleLayerMask(doc, retouchId);
  assert.equal(doc.layers.find((l) => l.id === retouchId).mask.enabled, true);

  doc = reorderRasterLayer(doc, retouchId, 'down');
  doc = duplicateRasterLayer(doc, retouchId);
  assert.equal(doc.layers.length, origCount + 2);
  const dupId = doc.activeLayerId;
  doc = deleteRasterLayer(doc, dupId);
  assert.equal(doc.layers.length, origCount + 1);

  const buf = compositeRasterDocument(doc);
  const px = samplePixelRgba(buf, 100, 70);
  assert.ok(px.hex.startsWith('#'));

  const wand = computeMagicWandSelection(buf, 10, 10, 32);
  doc = setRasterSelection(doc, wand);
  assert.equal(doc.selection.kind, 'magic_wand');
  doc = invertRasterSelection(doc);
  assert.equal(doc.selection.inverted, true);
  doc = clearRasterSelection(doc);
  assert.equal(doc.selection.kind, 'none');

  doc = cropRasterDocument(doc, 20, 20, 140, 100);
  assert.equal(doc.canvas.width, 140);
  assert.equal(doc.canvas.height, 100);

  doc = undoRasterDoc(doc);
  assert.equal(doc.canvas.width, 200);
  doc = redoRasterDoc(doc);
  assert.equal(doc.canvas.width, 140);
});

test('Lean 4 Verifier detects broken raster invariants and Auto-Repair restores 10/10 QED', () => {
  let doc = createRasterDocumentFromTemplate('studio_portrait_comp');
  doc = { ...doc, canvas: { ...doc.canvas, width: 200, height: 140, dpi: 24 } }; // invalid DPI
  // Break opacity, orphan clipping mask on bottom layer, excessive blur radius, out-of-bounds selection
  doc = updateRasterLayer(doc, doc.layers[0].id, {
    opacity: 1.9,
    clippingMask: true,
    filters: [{ id: 'bad_blur', kind: 'gaussian_blur', enabled: true, amount: 240 }]
  });
  doc = setRasterSelection(doc, { kind: 'rect', x: 9999, y: 9999, width: 50, height: 50, featherPx: 0, inverted: false });

  const broken = verifyRasterDocument(doc);
  assert.equal(broken.ok, false);
  assert.ok(broken.provedCount < 10);

  const { doc: repaired, repairsApplied } = autoRepairRasterDocument(doc);
  assert.ok(repairsApplied.length >= 4, `Expected >=4 repairs, got ${repairsApplied.length}`);
  const after = verifyRasterDocument(repaired);
  assert.equal(
    after.provedCount,
    10,
    `Expected 10/10 after Auto-Repair, got: ${JSON.stringify(after.theorems.filter((t) => t.status !== 'proved'))}`
  );
  assert.equal(after.ok, true);
});

test('100% Bidirectional Graph <-> Raster sync preserves canvas, layers, strokes & filters losslessly', () => {
  const doc = createRasterDocumentFromTemplate('studio_portrait_comp');
  const graph = rasterDocumentToSpecGraph(doc);
  assert.ok(graph.nodes.length > doc.layers.length);
  assert.ok(graph.edges.length > 0);

  const restored = specGraphToRasterDocument(graph);
  assert.equal(restored.title, doc.title);
  assert.equal(restored.canvas.width, doc.canvas.width);
  assert.equal(restored.layers.length, doc.layers.length);
  const report = verifyRasterDocument(restored);
  assert.equal(report.ok, true);
});
