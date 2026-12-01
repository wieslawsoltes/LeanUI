import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTEXTUAL_SUB_PALETTES,
  MODULE_TEMPLATES,
  PRESET_LIST,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  TIER0_ATOMIC_NODE_KINDS,
  alignDesignNodes,
  applyDesignLayerPatch,
  auditDesignHeuristics,
  autoFixDesignHeuristics,
  classifyNodeForDesignCanvas,
  clonePreset,
  createDefaultNode,
  decomposeComplexNodeToAtomicGraph,
  designArtboardViewToSubGraph,
  designComponentToSubGraph,
  designFrameToSubGraph,
  designInstanceToSubGraph,
  designPageToSubGraph,
  designSystemBoardToSubGraph,
  designTextToSubGraph,
  dropNodeOntoDesignCanvas,
  exportGraphToFigmaBundle,
  generateDesignGraphFromPrompt,
  getEffectiveNodeSize,
  getNodePorts,
  isAtomicNodeKind,
  isDesignArtboardNode,
  isNodeKindValidForDesignCanvas,
  projectGraphToDesignScene,
  resetNodeSizes,
  setNodeSize
} from '../dist/index.js';

const DESIGN_ATOMIC_KINDS = [
  'design_paint_atom',
  'design_effect_atom',
  'design_vector_atom',
  'design_layout_atom',
  'design_variable_atom'
];

const DESIGN_COMPLEX_KINDS = [
  'design_frame',
  'design_text',
  'design_component',
  'design_instance',
  'design_page',
  'design_artboard_view',
  'design_system_board'
];

test('All 12 Vector Design kinds have defaults, typed ports, sub-palettes & pure Tier 0 Rule 8 decomposition', () => {
  assert.equal(TIER0_ATOMIC_NODE_KINDS.size, 63);
  for (const kind of DESIGN_ATOMIC_KINDS) {
    assert.equal(isAtomicNodeKind(kind), true, `${kind} must be Tier 0 atomic`);
    const node = createDefaultNode(kind, 1, 0, 0);
    const ports = getNodePorts(node);
    assert.ok(ports.outputs.length >= 1, `${kind} must have >=1 output port`);
  }
  for (const kind of DESIGN_COMPLEX_KINDS) {
    assert.equal(isAtomicNodeKind(kind), false, `${kind} must be complex`);
    assert.ok(CONTEXTUAL_SUB_PALETTES[kind], `${kind} must have a contextual sub-palette`);
    const node = createDefaultNode(kind, 1, 0, 0);
    const decomp = decomposeComplexNodeToAtomicGraph(node);
    assert.ok(decomp.nodes.length >= 3, `${kind} decomposition must contain atomic nodes`);
    for (const atom of decomp.nodes) {
      assert.equal(isAtomicNodeKind(atom.kind), true, `${kind} decomposition node ${atom.kind} must be Tier 0`);
    }
  }
});

test('All 7 bidirectional Vector Design toSubGraph converters produce valid sub-graphs', () => {
  const f = createDefaultNode('design_frame', 1, 0, 0);
  const t = createDefaultNode('design_text', 1, 0, 0);
  const c = createDefaultNode('design_component', 1, 0, 0);
  const i = createDefaultNode('design_instance', 1, 0, 0);
  const p = createDefaultNode('design_page', 1, 0, 0);
  const a = createDefaultNode('design_artboard_view', 1, 0, 0);
  const b = createDefaultNode('design_system_board', 1, 0, 0);
  for (const g of [
    designFrameToSubGraph(f),
    designTextToSubGraph(t),
    designComponentToSubGraph(c),
    designInstanceToSubGraph(i),
    designPageToSubGraph(p),
    designArtboardViewToSubGraph(a),
    designSystemBoardToSubGraph(b)
  ]) {
    assert.ok(g.nodes.length >= 1);
  }
});

test('Bidirectional Scene Projection, Auto-Layout Flexbox Solver & SpecGraph Write-Back', () => {
  const g = clonePreset('vector_design_saas_studio');
  const scene = projectGraphToDesignScene(g, 'Light');
  assert.ok(scene.rootLayers.length >= 1);
  assert.ok(scene.variables.length >= 4);
  assert.ok(scene.components.length >= 1);

  // Direct manipulation patch mutates real SpecGraph node
  const frameNode = g.nodes.find((n) => n.kind === 'design_frame');
  assert.ok(frameNode);
  const patched = applyDesignLayerPatch(g, frameNode.id, { width: 800, cornerRadius: 24, itemSpacing: 24 });
  assert.equal(patched, true);
  assert.equal(frameNode.width, 800);
  assert.equal(frameNode.cornerRadius, 24);

  // Align helper works across multiple design nodes
  const ids = g.nodes.filter((n) => n.kind === 'design_frame').slice(0, 2).map((n) => n.id);
  const aligned = alignDesignNodes(g, ids, 'left');
  assert.equal(aligned, 2);

  // Also projects ControlTemplate scope (`tpl_root`/`tpl_part`) seamlessly!
  const tplGraph = {
    title: 'PrimaryBtnTpl',
    nodes: [
      { id: 'r1', category: 'template', kind: 'tpl_root', name: 'BtnRoot', templateName: 'PrimaryBtn', targetKind: 'button', rootContainer: 'border', x: 0, y: 0 },
      { id: 'p1', category: 'template', kind: 'tpl_part', name: 'LabelPart', partRole: 'presenter', label: 'Submit', x: 100, y: 0 }
    ],
    edges: [{ id: 'e1', fromNode: 'r1', fromPort: 'parts', toNode: 'p1', toPort: 'parent' }]
  };
  const tplScene = projectGraphToDesignScene(tplGraph);
  assert.equal(tplScene.isTemplateScope, true);
  assert.equal(tplScene.flatLayers.length, 2);
});

test('10-Rule Heuristic Design Auditor detects issues & 1-Click Auto-Fix raises score cleanly', () => {
  const flawed = {
    title: 'FlawedDraft',
    nodes: [
      {
        id: 'f1', category: 'design', kind: 'design_frame', name: 'Card', frameName: 'Card', presetSize: 'card',
        designX: 13, designY: 17, width: 301, height: 203, clipContent: true, fillColor: '#ffffff',
        strokeWeight: 0, cornerRadius: 12, opacity: 1, layoutMode: 'NONE',
        primaryAxisSizingMode: 'FIXED', counterAxisSizingMode: 'FIXED',
        primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'MIN',
        itemSpacing: 7, paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0, shadowElevation: 'none', x: 0, y: 0
      },
      {
        id: 't1', category: 'design', kind: 'design_text', name: 'LowContrastText', characters: 'Faint label',
        fontFamily: 'Inter', fontSize: 10, fontWeight: 400, lineHeight: 14, letterSpacing: 0,
        textAlignHorizontal: 'LEFT', textAutoResize: 'NONE', fillColor: '#e2e8f0', opacity: 1,
        designX: 5, designY: 7, width: 121, height: 15, x: 200, y: 0
      },
      {
        id: 'c1', category: 'design', kind: 'design_component', name: 'TinyButton', componentName: 'Button / Tiny',
        variantGroup: 'Button', variantProps: 'size=xs', designX: 5, designY: 7, width: 83, height: 26,
        fillColor: '#2563eb', cornerRadius: 20, layoutMode: 'HORIZONTAL', itemSpacing: 4, padding: 4, exposedProps: ['label'], x: 400, y: 0
      }
    ],
    edges: [
      { id: 'e1', fromNode: 't1', fromPort: 'layer', toNode: 'f1', toPort: 'children' },
      { id: 'e2', fromNode: 'c1', fromPort: 'layer', toNode: 'f1', toPort: 'children' }
    ]
  };

  const before = auditDesignHeuristics(flawed);
  assert.ok(before.findings.some((f) => f.category === 'wcag_contrast'));
  assert.ok(before.findings.some((f) => f.category === 'touch_target'));
  assert.ok(before.findings.some((f) => f.category === 'grid_rhythm'));

  const fixRes = autoFixDesignHeuristics(flawed);
  assert.ok(fixRes.fixedCount >= 5);
  assert.ok(fixRes.scoreAfter > fixRes.scoreBefore, `Score should improve (${fixRes.scoreBefore} -> ${fixRes.scoreAfter})`);
});

test('Heuristic Design Generator & Real Figma Export Suite produce valid Figma REST JSON, Plugin & DTCG Tokens', () => {
  const gen = generateDesignGraphFromPrompt('Dark Mobile Fintech Wallet with emerald accent and glassmorphism');
  assert.equal(gen.archetype, 'mobile_fintech');
  assert.equal(gen.theme, 'Dark');
  assert.ok(gen.audit.score >= 88, `Generated design score should be >= 88 (got ${gen.audit.score})`);

  const bundle = exportGraphToFigmaBundle(gen.graph, gen.theme);
  const doc = JSON.parse(bundle.figmaDocumentJson);
  assert.equal(doc.document.type, 'DOCUMENT');
  assert.equal(doc.document.children[0].type, 'CANVAS');
  assert.ok(doc.variableCollections.length >= 1);
  assert.ok(Object.keys(doc.components).length >= 1);

  const manifest = JSON.parse(bundle.figmaPluginManifest);
  assert.equal(manifest.main, 'code.js');
  assert.deepEqual(manifest.editorType, ['figma']);
  assert.ok(bundle.figmaPluginCode.includes('figma.variables.createVariableCollection'));
  assert.ok(bundle.figmaPluginCode.includes('figma.createComponent'));
  assert.ok(bundle.figmaPluginCode.includes('figma.createFrame'));
  assert.ok(bundle.figmaPluginCode.includes('figma.createText'));

  const dtcg = JSON.parse(bundle.dtcgTokensJson);
  assert.ok(dtcg.$schema);
  assert.ok(bundle.designSvg.includes('<svg'));
});

test('Updated Catalog Counts: 48 Presets, 34 Solution, 19 Project & 55 Item Templates', () => {
  assert.equal(PRESET_LIST.length, 48);
  assert.equal(SOLUTION_TEMPLATES.length, 34);
  assert.equal(PROJECT_TEMPLATES.length, 19);
  assert.equal(MODULE_TEMPLATES.length, 55);
});

test('Compact Graph Canvas card sizing separates Artboard pixel size from Graph Card size & both flagship presets score A+ with grouped columns', () => {
  for (const key of ['vector_design_saas_studio', 'design_component_kit_studio']) {
    const g = clonePreset(key);
    const groups = g.nodes.filter((n) => n.kind === 'group');
    assert.ok(groups.length >= 5, `${key} should be organized into >= 5 visual story groups`);

    // Verify NO design_frame/component/text/vector node explodes to artboard size on the Graph Canvas!
    for (const n of g.nodes) {
      if (isDesignArtboardNode(n)) {
        const eff = getEffectiveNodeSize(n);
        assert.equal(eff.width, 222, `${key}:${n.name} graph card width should stay compact 222px (not artboard width ${n.width})`);
        assert.ok(eff.height <= 220, `${key}:${n.name} graph card height should stay compact (got ${eff.height})`);
      }
    }

    // Verify setNodeSize / resetNodeSizes on Graph Canvas never clobber Artboard geometry
    const frame = g.nodes.find((n) => n.kind === 'design_frame');
    const origArtW = frame.width;
    const origArtH = frame.height;
    setNodeSize(frame, { width: 260, height: 140 });
    assert.equal(frame.width, origArtW, 'Graph card resize must not alter artboard width');
    assert.equal(frame.height, origArtH, 'Graph card resize must not alter artboard height');
    assert.equal(getEffectiveNodeSize(frame).width, 260);
    resetNodeSizes(g.nodes, new Set([frame.id]));
    assert.equal(frame.width, origArtW, 'resetNodeSizes must preserve artboard width');
    assert.equal(getEffectiveNodeSize(frame).width, 222);

    // Verify both flagship presets score A+ out-of-the-box
    const audit = auditDesignHeuristics(g);
    assert.ok(audit.score >= 95, `${key} should score >= 95/100 (A+), got ${audit.score}`);
    assert.equal(audit.grade, 'A+');
  }
});

test('Universal Design Mode works seamlessly on ALL existing non-design samples without refactoring (projection, designMeta write-back, hybrid insert & Figma export)', () => {
  const counter = clonePreset('counter');
  const scene0 = projectGraphToDesignScene(counter);
  assert.ok(scene0.flatLayers.length >= 4, 'Counter preset should project all view nodes into Design Scene');

  const btn = counter.nodes.find((n) => n.kind === 'button');
  assert.ok(btn);
  const origCardW = btn.width;
  applyDesignLayerPatch(counter, btn.id, {
    fillColor: '#059669',
    cornerRadius: 16,
    characters: '+1 Verified',
    width: 184,
    height: 48
  });
  assert.equal(btn.label, '+1 Verified', 'Semantic button label should sync directly to SpecGraph');
  assert.equal(btn.designMeta?.fillColor, '#059669', 'Visual overrides store non-destructively in designMeta');
  assert.equal(btn.designMeta?.cornerRadius, 16);
  assert.equal(btn.width, origCardW, 'Design Mode resize must NOT mutate Graph Canvas card width on standard UI nodes');

  // Hybrid editing: adding a design_vector_atom alongside Counter UI keeps ALL existing Counter layers visible!
  const rect = createDefaultNode('design_vector_atom', 1, 900, 120);
  counter.nodes.push(rect);
  const hybridScene = projectGraphToDesignScene(counter);
  assert.equal(hybridScene.flatLayers.length, scene0.flatLayers.length + 1, 'Hybrid Design Scene must preserve existing app UI layers alongside new design_* nodes');

  // Heuristic Auto-Fix + Real Figma Export work cleanly on existing presets too!
  const fix = autoFixDesignHeuristics(counter);
  assert.ok(fix.scoreAfter >= fix.scoreBefore);
  const figma = exportGraphToFigmaBundle(counter);
  assert.ok(figma.figmaPluginCode.includes('figma.createFrame'));
  assert.ok(figma.designSvg.includes('+1 Verified'));

  // Verify ALL 48 built-in presets project cleanly into Design Mode without refactoring!
  for (const preset of PRESET_LIST) {
    const g = clonePreset(preset.key);
    const sc = projectGraphToDesignScene(g);
    assert.ok(sc.flatLayers.length >= 1, `Preset ${preset.key} should project cleanly into Design Mode without refactoring`);
  }
});

test('Palette Drag & Drop to Designer: UI validity classifier & smart auto-wiring engine', () => {
  // 1. Valid UI / Design / Style / Variable kinds
  for (const k of [
    'design_frame', 'design_text', 'design_vector_atom', 'design_component', 'design_instance',
    'design_paint_atom', 'design_effect_atom', 'design_layout_atom', 'design_variable_atom',
    'style', 'resource', 'container', 'card', 'button', 'text', 'input', 'stat', 'badge',
    'nav_rail', 'tab_view', 'ribbon', 'canvas_2d', 'viewport_3d', 'hmi_dcs_console',
    'ui_shader_surface', 'shader_compute_studio', 'matrix_workbench_view', 'dynsys_scope_view'
  ]) {
    assert.equal(isNodeKindValidForDesignCanvas(k, false), true, `${k} must be valid for Designer DnD`);
  }

  // 2. Non-UI kinds strictly rejected for Designer DnD
  for (const k of [
    'state', 'computed', 'action', 'invariant', 'lean_theorem', 'lean_def',
    'domain_entity', 'db_column', 'di_container', 'dcs_pid_controller',
    'shader_math_atom', 'matrix_op', 'audio_oscillator', 'physics_body', 'group', 'reroute',
    'app_preview', 'design_artboard_view', 'design_system_board'
  ]) {
    const cap = classifyNodeForDesignCanvas(k, false);
    assert.equal(cap.valid, false, `${k} must be rejected as non-UI on Designer`);
    assert.ok(cap.reason);
  }

  // 3. ControlTemplate parts valid ONLY in template scope
  assert.equal(isNodeKindValidForDesignCanvas('tpl_part', false), false);
  assert.equal(isNodeKindValidForDesignCanvas('tpl_part', true), true);

  // 4. Smart drop & auto-wiring onto a Design Frame nests child cleanly
  const saas = clonePreset('vector_design_saas_studio');
  const mainFrame = saas.nodes.find((n) => n.id === 'df_main');
  const dropText = dropNodeOntoDesignCanvas(saas, {
    kind: 'design_text',
    worldX: 125,
    worldY: 83,
    targetLayerNodeId: mainFrame.id
  });
  assert.equal(dropText.ok, true);
  assert.equal(dropText.nestedIntoName, mainFrame.name);
  assert.equal(dropText.node.designX, 128, 'Should snap to 8pt grid');
  assert.equal(dropText.addedEdgeIds.length, 1);

  // 5. Dropping a design_paint_atom onto a frame wires its paint port automatically
  const dropPaint = dropNodeOntoDesignCanvas(saas, {
    kind: 'design_paint_atom',
    worldX: 100,
    worldY: 100,
    targetLayerNodeId: mainFrame.id
  });
  assert.equal(dropPaint.ok, true);
  assert.equal(dropPaint.appliedToName, mainFrame.name);
  assert.equal(dropPaint.addedEdgeIds.length, 1);

  // 6. Dropping a standard UI button onto Counter's container nests inside CounterCard with 0 orphan warnings!
  const counter = clonePreset('counter');
  const card = counter.nodes.find((n) => n.kind === 'container');
  const dropBtn = dropNodeOntoDesignCanvas(counter, {
    kind: 'button',
    worldX: 64,
    worldY: 96,
    targetLayerNodeId: card.id
  });
  assert.equal(dropBtn.ok, true);
  assert.equal(dropBtn.nestedIntoName, card.name);
  assert.equal(dropBtn.node.designMeta?.x, 64);
  assert.equal(dropBtn.node.width, undefined, 'Must not bloat Graph Canvas card width');

  // 7. Rejecting a non-UI node (`lean_theorem`) never mutates the graph!
  const beforeLen = counter.nodes.length;
  const rej = dropNodeOntoDesignCanvas(counter, { kind: 'lean_theorem', worldX: 40, worldY: 40 });
  assert.equal(rej.ok, false);
  assert.equal(counter.nodes.length, beforeLen);
});
