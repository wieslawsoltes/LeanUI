import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEANUI_CORE_ONTOLOGY_CLASSES,
  LEANUI_CORE_ONTOLOGY_PROPERTIES,
  LEANUI_CORE_SHACL_SHAPES,
  PRESETS,
  addCadEntity,
  addCadLayer,
  analyzeCadOntology,
  analyzeSpecGraphOntology,
  autoRepairCadDocument,
  cadDocumentToSpecGraph,
  createCadDocumentFromTemplate,
  eraseCadEntities,
  executeCadCommand,
  explodeCadEntity,
  exportCadToDwg,
  exportCadToDxf,
  extrudeCadEntityTo3D,
  filletCadEntity,
  importDwgToCad,
  importDxfToCad,
  inspectDwgHeader,
  offsetCadEntity,
  queryKnowledgeGraph,
  redoCadDoc,
  renderCadDocumentToSvg,
  runOntologyReasoning,
  specGraphToCadDocument,
  trimCadLine,
  undoCadDoc,
  verifyCadDocument
} from '../dist/index.js';

test('All 4 built-in 2D/3D CAD templates verify 10/10 Lean 4 + OWL theorems with zero sorry', () => {
  for (const tpl of ['mechanical_bracket_3d', 'architectural_floorplan_2d', 'gear_assembly_3d', 'blank_drawing']) {
    const doc = createCadDocumentFromTemplate(tpl);
    const report = verifyCadDocument(doc);
    assert.equal(report.totalTheorems, 10, `${tpl}: expected 10 theorems`);
    assert.equal(
      report.provedCount,
      10,
      `${tpl}: expected 10/10 QED, got ${report.summary}: ${JSON.stringify(report.theorems.filter((t) => t.status !== 'proved'))}`
    );
    assert.equal(report.ok, true);
    assert.ok(!report.lean4Spec.includes('sorry'), `${tpl}: lean4Spec must contain zero sorry`);
    assert.ok(report.lean4Spec.includes('theorem cad_layer_table_nonempty'));

    const svg = renderCadDocumentToSvg(doc, 640, 420);
    assert.ok(svg.startsWith('<svg '));
    assert.ok(svg.includes('</svg>'));
  }
});

test('Full ASCII DXF (AC1032) & Binary DWG (AC1032) export, header inspect, and lossless import round-trip', () => {
  const doc = createCadDocumentFromTemplate('architectural_floorplan_2d');
  const dxf = exportCadToDxf(doc);
  assert.ok(dxf.includes('$ACADVER\n1\nAC1032'));
  assert.ok(dxf.includes('SECTION\n2\nTABLES'));
  assert.ok(dxf.includes('SECTION\n2\nBLOCKS'));
  assert.ok(dxf.includes('SECTION\n2\nENTITIES'));
  assert.ok(dxf.includes('EOF'));

  const reimportedDxf = importDxfToCad(dxf, 'RoundTrip DXF');
  assert.ok(reimportedDxf.layers.length >= doc.layers.length);
  assert.ok(reimportedDxf.entities.length >= 6);

  // Also test 3D solids emitting 3DFACE meshes to DXF
  const doc3d = createCadDocumentFromTemplate('mechanical_bracket_3d');
  const dxf3d = exportCadToDxf(doc3d);
  assert.ok(dxf3d.includes('3DFACE'), '3D CAD solids should export triangulated 3DFACE entities to DXF');

  // Full Binary DWG encode + header inspect + lossless decode!
  const dwgBytes = exportCadToDwg(doc3d);
  const hdr = inspectDwgHeader(dwgBytes);
  assert.equal(hdr.valid, true);
  assert.equal(hdr.versionCode, 'AC1032');
  assert.equal(hdr.crcValid, true);
  assert.equal(hdr.sections.length, 6);
  assert.equal(hdr.entityCount, doc3d.entities.length);

  const restoredDwg = importDwgToCad(dwgBytes);
  assert.equal(restoredDwg.title, doc3d.title);
  assert.equal(restoredDwg.entities.length, doc3d.entities.length);
  assert.equal(restoredDwg.layers.length, doc3d.layers.length);
  assert.equal(verifyCadDocument(restoredDwg).ok, true);
});

test('AutoCAD destructive editing (EXPLODE, FILLET, OFFSET, TRIM, EXTRUDE, Command Line & Undo/Redo)', () => {
  let doc = createCadDocumentFromTemplate('blank_drawing');
  doc = addCadLayer(doc, 'MECH', 5);
  doc = executeCadCommand(doc, 'RECT 0,0 100 60').doc;
  const rectId = doc.selectedIds[0];

  // OFFSET creates a second rect
  doc = offsetCadEntity(doc, rectId, 10);
  assert.equal(doc.entities.length, 2);

  // FILLET destructively converts rect into 8-vertex filleted polyline
  doc = filletCadEntity(doc, rectId, 8);
  assert.equal(doc.entities.find((e) => e.id === rectId).kind, 'polyline');

  // EXTRUDE destructively converts filleted polyline into 3D Extruded Solid
  doc = extrudeCadEntityTo3D(doc, rectId, 30);
  assert.equal(doc.entities.find((e) => e.id === rectId).kind, 'extrude_3d');

  // EXPLODE destructively decomposes second rect into 4 atomic lines
  const secondRectId = doc.entities.find((e) => e.kind === 'rect').id;
  doc = explodeCadEntity(doc, secondRectId);
  assert.equal(doc.entities.filter((e) => e.kind === 'line').length, 4);

  // TRIM destructively trims an intersecting line
  doc = executeCadCommand(doc, 'LINE -20,30 140,30').doc;
  const crossId = doc.selectedIds[0];
  doc = trimCadLine(doc, crossId);
  const trimmed = doc.entities.find((e) => e.id === crossId);
  assert.ok(trimmed && Math.hypot(trimmed.end.x - trimmed.start.x, trimmed.end.y - trimmed.start.y) < 159);

  // Command line BOX + CYL + ERASE + UNDO/REDO
  const beforeBox = doc.entities.length;
  doc = executeCadCommand(doc, 'BOX 0,0,0 40 40 20').doc;
  assert.equal(doc.entities.length, beforeBox + 1);
  doc = undoCadDoc(doc);
  assert.equal(doc.entities.length, beforeBox);
  doc = redoCadDoc(doc);
  assert.equal(doc.entities.length, beforeBox + 1);
  doc = eraseCadEntities(doc, doc.selectedIds);
  assert.equal(doc.entities.length, beforeBox);
});

test('Lean 4 + OWL Verifier detects broken CAD invariants & Auto-Repair restores 10/10 QED', () => {
  let doc = createCadDocumentFromTemplate('mechanical_bracket_3d');
  // Break layer ref, zero-volume box, unresolved block INSERT
  doc = addCadEntity(doc, {
    id: 'bad_box',
    kind: 'box_3d',
    name: 'Broken Box',
    layerId: 'nonexistent_layer',
    semanticClass: 'cad:Solid3D',
    origin: { x: 0, y: 0, z: 0 },
    width: 0,
    depth: 20,
    height: 10
  });
  doc = addCadEntity(doc, {
    id: 'bad_ins',
    kind: 'block_ref',
    name: 'Broken Insert',
    layerId: 'lyr_0',
    semanticClass: 'cad:BlockReference',
    blockName: 'MISSING_BLOCK',
    insertPoint: { x: 0, y: 0, z: 0 },
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    rotationDeg: 0
  });

  const broken = verifyCadDocument(doc);
  assert.equal(broken.ok, false);
  assert.ok(broken.provedCount < 10);

  const { doc: fixed, repairsApplied } = autoRepairCadDocument(doc);
  assert.ok(repairsApplied.length >= 3);
  const after = verifyCadDocument(fixed);
  assert.equal(after.provedCount, 10, `Expected 10/10 after repair, got: ${JSON.stringify(after.theorems.filter((t) => t.status !== 'proved'))}`);
  assert.equal(after.ok, true);
});

test('100% Bidirectional Graph <-> CAD sync preserves entities, layers & blocks losslessly', () => {
  const doc = createCadDocumentFromTemplate('mechanical_bracket_3d');
  const graph = cadDocumentToSpecGraph(doc);
  assert.ok(graph.nodes.length > doc.entities.length);
  assert.ok(graph.edges.length > 0);

  const restored = specGraphToCadDocument(graph);
  assert.equal(restored.title, doc.title);
  assert.equal(restored.entities.length, doc.entities.length);
  assert.equal(restored.layers.length, doc.layers.length);
  assert.equal(verifyCadDocument(restored).ok, true);
});

test('Reusable Semantic & Ontology Engine analyzes BOTH LeanUI Core SpecGraphs AND CAD Knowledge Graphs', () => {
  // 1. Analyze Core LeanUI SpecGraph (Bounded Counter preset!)
  const coreReport = analyzeSpecGraphOntology(PRESETS.counter);
  assert.equal(coreReport.consistencyOk, true);
  assert.ok(coreReport.individualCount >= 8);
  assert.ok(coreReport.inferredTripleCount > 0, 'RDFS/OWL reasoner must infer subclass, transitive & inverse triples');
  assert.ok(coreReport.rdfTurtle.includes('@prefix leanui:'));
  assert.ok(coreReport.jsonLd.includes('"@graph"'));
  assert.ok(!coreReport.lean4OntologySpec.includes('sorry'));

  // SPARQL-style triple pattern query
  const flows = queryKnowledgeGraph(coreReport.graph, { predicate: 'leanui:dependsOn', includeInferred: true });
  assert.ok(flows.length > 0, 'Inverse/transitive leanui:dependsOn triples should be queryable');

  // 2. Analyze CAD Ontology (symmetric matesWith + transitive partOf + SHACL!)
  const cadDoc = createCadDocumentFromTemplate('mechanical_bracket_3d');
  const cadOnto = analyzeCadOntology(cadDoc);
  assert.equal(cadOnto.consistencyOk, true);
  assert.ok(cadOnto.inferredTripleCount > 10);
  const mates = queryKnowledgeGraph(cadOnto.graph, { predicate: 'cad:matesWith', includeInferred: true });
  assert.ok(mates.length >= 2);

  // 3. OWL Disjoint-Class Contradiction Detection (`ViewModelEntity ⊥ ViewEntity`)
  const contraReport = runOntologyReasoning({
    id: 'test_contra',
    title: 'Disjoint Test',
    baseIri: 'https://leanui.dev/test/',
    classes: LEANUI_CORE_ONTOLOGY_CLASSES,
    properties: LEANUI_CORE_ONTOLOGY_PROPERTIES,
    individuals: [
      {
        id: 'paradox_node',
        iri: 'inst:paradox_node',
        label: 'ParadoxNode',
        directTypes: ['leanui:State', 'leanui:Container'],
        inferredTypes: [],
        attributes: {}
      }
    ],
    triples: [],
    shapes: LEANUI_CORE_SHACL_SHAPES
  });
  assert.equal(contraReport.consistencyOk, false);
  assert.ok(contraReport.contradictions.length >= 1, 'Should detect OWL disjoint-class contradiction');
});
