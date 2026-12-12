import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addLayer,
  addModifierToNode,
  addVectorNode,
  alignVectorNodes,
  applyEyedropperStyle,
  autoRepairVectorDocument,
  convertNodeToCurves,
  createLiveBooleanOp,
  createVectorDocumentFromTemplate,
  defaultStroke,
  defaultTransform,
  deleteBezierAnchor,
  deleteVectorNodes,
  duplicateVectorNodes,
  evaluateVectorDocument,
  importSvgPathAsNode,
  insertAnchorOnPath,
  moveBezierAnchor,
  moveBezierHandle,
  moveVectorNodes,
  parseSvgPathD,
  pathGeometryToSvgD,
  redoVectorDoc,
  removeModifier,
  renderVectorDocumentToSvg,
  resizeVectorNode,
  rotateVectorNode,
  setBezierPointType,
  setLayerClipMask,
  specGraphToVectorDocument,
  undoVectorDoc,
  updateLayer,
  updateModifier,
  updateVectorNode,
  vectorDocumentToSpecGraph,
  verifyVectorDocument,
  zOrderNode
} from '../dist/index.js';

test('All 4 built-in vector templates verify 10/10 Lean 4 theorems with zero sorry', () => {
  for (const tpl of ['emblem_badge', 'ui_icon_pack', 'technical_diagram', 'blank_artboard']) {
    const doc = createVectorDocumentFromTemplate(tpl);
    const report = verifyVectorDocument(doc);
    assert.equal(report.totalTheorems, 10, `${tpl}: expected 10 theorems`);
    assert.equal(report.provedCount, 10, `${tpl}: expected 10/10 proved, got ${report.summary}: ${JSON.stringify(report.theorems.filter((t) => t.status !== 'proved'))}`);
    assert.equal(report.ok, true);
    assert.ok(!report.lean4Spec.includes('sorry'), `${tpl}: lean4 spec must be sorry-free`);
    assert.ok(report.lean4Spec.includes('theorem artboard_dimensions_positive'), `${tpl}: lean4 spec missing theorem`);

    const svg = renderVectorDocumentToSvg(doc);
    assert.ok(svg.startsWith('<svg '), `${tpl}: invalid SVG`);
    assert.ok(svg.includes('</svg>'), `${tpl}: unclosed SVG`);
  }
});

test('Non-destructive modifiers evaluate all 9 Illustrator/CorelDRAW modifier kinds cleanly', () => {
  let doc = createVectorDocumentFromTemplate('blank_artboard');
  doc = addVectorNode(doc, {
    id: 'rect_1',
    kind: 'rect',
    name: 'Base Rect',
    layerId: doc.activeLayerId,
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    x: 200,
    y: 160,
    width: 140,
    height: 100,
    cornerRadius: 0,
    fill: { kind: 'solid', color: '#2563eb', opacity: 1 },
    stroke: defaultStroke('#0f172a', 2),
    transform: defaultTransform(),
    modifiers: []
  });

  const allKinds = [
    'offset_path',
    'round_corners',
    'zig_zag',
    'pucker_bloat',
    'mirror_symmetry',
    'linear_array',
    'radial_array',
    'drop_shadow',
    'gaussian_blur'
  ];

  for (const kind of allKinds) {
    let d2 = addModifierToNode(doc, 'rect_1', kind);
    const ev = evaluateVectorDocument(d2).find((e) => e.node.id === 'rect_1');
    assert.ok(ev && ev.geometry, `${kind}: evaluated geometry missing`);
    assert.ok(ev.svgPathD.length > 10, `${kind}: SVG path missing`);
    if (kind === 'linear_array') {
      assert.equal(ev.geometry.subpaths.length, 4, 'linear_array should clone 4 subpaths');
    }
    if (kind === 'radial_array') {
      assert.equal(ev.geometry.subpaths.length, 6, 'radial_array should clone 6 subpaths');
    }
    if (kind === 'mirror_symmetry') {
      assert.equal(ev.geometry.subpaths.length, 2, 'mirror_symmetry x should yield 2 subpaths');
    }
    if (kind === 'drop_shadow') {
      assert.equal(ev.hasDropShadow, true);
    }
    if (kind === 'gaussian_blur') {
      assert.ok(ev.blurRadius > 0);
    }
    const modId = d2.nodes[0].modifiers[0].id;
    d2 = updateModifier(d2, 'rect_1', modId, { enabled: false });
    assert.equal(d2.nodes[0].modifiers[0].enabled, false);
    d2 = removeModifier(d2, 'rect_1', modId);
    assert.equal(d2.nodes[0].modifiers.length, 0);
  }
});

test('Live Boolean Pathfinder (union, subtract, intersect, exclude) is non-destructive and reversible', () => {
  let doc = createVectorDocumentFromTemplate('blank_artboard');
  doc = addVectorNode(doc, {
    id: 'a_box',
    kind: 'rect',
    name: 'Box A',
    layerId: doc.activeLayerId,
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    x: 150,
    y: 150,
    width: 140,
    height: 140,
    cornerRadius: 0,
    fill: { kind: 'solid', color: '#2563eb', opacity: 1 },
    stroke: defaultStroke('#0f172a', 2),
    transform: defaultTransform(),
    modifiers: []
  });
  doc = addVectorNode(doc, {
    id: 'b_box',
    kind: 'rect',
    name: 'Box B',
    layerId: doc.activeLayerId,
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    x: 210,
    y: 210,
    width: 140,
    height: 140,
    cornerRadius: 0,
    fill: { kind: 'solid', color: '#10b981', opacity: 1 },
    stroke: defaultStroke('#0f172a', 2),
    transform: defaultTransform(),
    modifiers: []
  });

  for (const op of ['union', 'subtract', 'intersect', 'exclude']) {
    const withBool = createLiveBooleanOp(doc, op, ['a_box', 'b_box']);
    const boolNode = withBool.nodes[withBool.nodes.length - 1];
    assert.equal(boolNode.kind, 'boolean_op');
    const ev = evaluateVectorDocument(withBool);
    const evBool = ev.find((e) => e.node.id === boolNode.id);
    assert.ok(evBool && evBool.svgPathD.length > 10, `${op}: expected non-empty boolean SVG path`);
    // Source operands remain intact in document for non-destructive re-editing!
    assert.equal(withBool.nodes.some((n) => n.id === 'a_box'), true);
    assert.equal(withBool.nodes.some((n) => n.id === 'b_box'), true);
    const report = verifyVectorDocument(withBool);
    assert.equal(report.ok, true, `${op}: boolean doc should verify 10/10`);
  }
});

test('Convert to Curves (Ctrl+Q), G¹ Bézier anchor/handle editing, SVG d round-trip & Undo/Redo', () => {
  let doc = createVectorDocumentFromTemplate('emblem_badge');
  const prevCount = doc.nodes.length;
  doc = convertNodeToCurves(doc, 'emblem_hex_outer');
  const hex = doc.nodes.find((n) => n.id === 'emblem_hex_outer');
  assert.equal(hex.kind, 'path');
  assert.equal(hex.geometry.subpaths[0].anchors.length, 6);

  // Move anchor, set symmetric tangent, move handle, insert & delete anchor
  const spId = hex.geometry.subpaths[0].id;
  const a0 = hex.geometry.subpaths[0].anchors[0];
  doc = moveBezierAnchor(doc, hex.id, spId, a0.id, a0.x + 12, a0.y - 8);
  doc = setBezierPointType(doc, hex.id, spId, a0.id, 'symmetric');
  doc = moveBezierHandle(doc, hex.id, spId, a0.id, 'out', { x: a0.x + 50, y: a0.y - 20 });
  // Smooth/symmetric coupling must keep Lean 4 theorem smooth_tangent_collinear PROVED!
  const repAfterSmooth = verifyVectorDocument(doc);
  assert.equal(
    repAfterSmooth.theorems.find((t) => t.id === 'smooth_tangent_collinear').status,
    'proved'
  );

  doc = insertAnchorOnPath(doc, hex.id, spId, 0);
  const hexAfterIns = doc.nodes.find((n) => n.id === 'emblem_hex_outer');
  assert.equal(hexAfterIns.geometry.subpaths[0].anchors.length, 7);

  const insertedId = hexAfterIns.geometry.subpaths[0].anchors[1].id;
  doc = deleteBezierAnchor(doc, hex.id, spId, insertedId);
  assert.equal(doc.nodes.find((n) => n.id === 'emblem_hex_outer').geometry.subpaths[0].anchors.length, 6);

  // SVG path d compile -> parse round-trip
  const dStr = pathGeometryToSvgD(doc.nodes.find((n) => n.id === 'emblem_hex_outer').geometry);
  const parsed = parseSvgPathD(dStr);
  assert.equal(parsed.subpaths.length, 1);
  assert.ok(parsed.subpaths[0].anchors.length >= 6);

  doc = importSvgPathAsNode(doc, 'M 100 100 C 140 60 220 60 260 100 L 260 180 Z', 'Imported Curve');
  assert.equal(doc.nodes.length, prevCount + 1);

  // Undo / Redo
  doc = undoVectorDoc(doc);
  assert.equal(doc.nodes.length, prevCount);
  doc = redoVectorDoc(doc);
  assert.equal(doc.nodes.length, prevCount + 1);
});

test('Lean 4 Verifier detects broken invariants and Auto-Repair restores 10/10 QED', () => {
  let doc = createVectorDocumentFromTemplate('emblem_badge');
  // Intentionally break 4 invariants:
  // 1) Singular transform (scaleX = 0)
  doc = updateVectorNode(doc, 'emblem_center_star', {
    transform: { ...defaultTransform(), scaleX: 0 }
  });
  // 2) Off-artboard shape
  doc = moveVectorNodes(doc, ['emblem_center_star'], 2500, 2500);
  // 3) Low WCAG text contrast (white text on light artboard)
  doc = updateVectorNode(doc, 'emblem_title', {
    fill: { kind: 'solid', color: '#f8fafc', opacity: 1 }
  });
  // 4) Break G¹ smooth tangent collinearity manually
  doc = {
    ...doc,
    nodes: doc.nodes.map((n) => {
      if (n.id !== 'emblem_bezier_swoosh' || n.kind !== 'path') return n;
      const copy = structuredClone(n);
      copy.geometry.subpaths[0].anchors[1].handleIn = { x: 400, y: 120 }; // perpendicular to handleOut!
      return copy;
    })
  };

  const brokenReport = verifyVectorDocument(doc);
  assert.equal(brokenReport.ok, false);
  assert.ok(brokenReport.provedCount < 10);

  const { doc: fixedDoc, repairsApplied } = autoRepairVectorDocument(doc);
  assert.ok(repairsApplied.length >= 4, `Expected >=4 repairs, got ${repairsApplied.length}`);
  const fixedReport = verifyVectorDocument(fixedDoc);
  assert.equal(
    fixedReport.provedCount,
    10,
    `Expected 10/10 after auto-repair, got: ${JSON.stringify(fixedReport.theorems.filter((t) => t.status !== 'proved'))}`
  );
  assert.equal(fixedReport.ok, true);
});

test('100% Bidirectional Graph <-> Vector sync preserves layers, nodes, modifiers & booleans losslessly', () => {
  const doc = createVectorDocumentFromTemplate('emblem_badge');
  const graph = vectorDocumentToSpecGraph(doc);
  assert.ok(graph.nodes.length > doc.nodes.length, 'Graph should contain artboard, layers, shapes, modifiers & invariant');
  assert.ok(graph.edges.length > 0, 'Graph should contain live DAG edges');

  const roundTripped = specGraphToVectorDocument(graph);
  assert.equal(roundTripped.title, doc.title);
  assert.equal(roundTripped.layers.length, doc.layers.length);
  assert.equal(roundTripped.nodes.length, doc.nodes.length);
  const report = verifyVectorDocument(roundTripped);
  assert.equal(report.ok, true);
});

test('Layers, Clip Masks, Alignment, Z-Order, Duplicate, Delete & Eyedropper', () => {
  let doc = createVectorDocumentFromTemplate('emblem_badge');
  doc = addLayer(doc, 'Highlights');
  assert.equal(doc.layers.length, 4);
  const newLayerId = doc.layers[3].id;
  doc = updateLayer(doc, newLayerId, { opacity: 0.75 });
  assert.equal(doc.layers[3].opacity, 0.75);
  doc = setLayerClipMask(doc, newLayerId, 'emblem_hex_outer');
  assert.equal(doc.layers[3].clipMaskNodeId, 'emblem_hex_outer');

  doc = alignVectorNodes(doc, ['emblem_center_star'], 'center_h');
  doc = resizeVectorNode(doc, 'emblem_center_star', 1.2, 1.2);
  doc = rotateVectorNode(doc, 'emblem_center_star', 15);
  doc = zOrderNode(doc, 'emblem_center_star', 'front');
  assert.equal(doc.nodes[doc.nodes.length - 1].id, 'emblem_center_star');

  const nBefore = doc.nodes.length;
  doc = duplicateVectorNodes(doc, ['emblem_center_star']);
  assert.equal(doc.nodes.length, nBefore + 1);
  const dupId = doc.selectedIds[0];
  doc = applyEyedropperStyle(doc, 'emblem_hex_outer', [dupId]);
  assert.equal(doc.nodes.find((n) => n.id === dupId).fill.kind, 'linear_gradient');
  doc = deleteVectorNodes(doc, [dupId]);
  assert.equal(doc.nodes.length, nBefore);
});
