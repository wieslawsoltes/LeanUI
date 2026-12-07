import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTEXTUAL_SUB_PALETTES,
  DEFAULT_NODE_WIDTH,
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
  computeControlSnapGuides,
  computeDesignDropSlot,
  computePanelHelperGuides,
  computeSmartResize,
  createDefaultNode,
  cycleDesignAutoLayout,
  decomposeComplexNodeToAtomicGraph,
  deleteDesignNodes,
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
  getViewChildren,
  getNodePorts,
  isAtomicNodeKind,
  isDesignArtboardNode,
  isDesignLayerContainer,
  isNodeKindValidForDesignCanvas,
  projectGraphToDesignScene,
  reorderDesignLayerStep,
  reparentOrReorderDesignLayer,
  resetDesignLayerOverrides,
  resetNodeSizes,
  setNodeSize,
  unwrapDesignContainer,
  wrapDesignNodesInFrame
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
  assert.equal(TIER0_ATOMIC_NODE_KINDS.size, 82);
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

test('Updated Catalog Counts: 49 Presets, 34 Solution, 19 Project & 55 Item Templates', () => {
  assert.equal(PRESET_LIST.length, 59);
  assert.equal(SOLUTION_TEMPLATES.length, 41);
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
        assert.equal(
          eff.width,
          DEFAULT_NODE_WIDTH,
          `${key}:${n.name} graph card width should stay compact ${DEFAULT_NODE_WIDTH}px (not artboard width ${n.width})`
        );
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
    assert.equal(getEffectiveNodeSize(frame).width, DEFAULT_NODE_WIDTH);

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

test('Container/Panel-Aware Drop Slots, Per-Panel Helper Guides, Control Snap Guides, In-Designer Reorder/Reparent & Layout-Aware Smart Resize', () => {
  // 1. Per-Panel Helper Guides on Auto-Layout VERTICAL & HORIZONTAL containers
  const saas = clonePreset('vector_design_saas_studio');
  const saasScene = projectGraphToDesignScene(saas, 'Light');
  const mainArtboard = saasScene.flatLayers.find((l) => l.sourceNodeId === 'df_main');
  const headerRow = saasScene.flatLayers.find((l) => l.sourceNodeId === 'df_header');
  assert.ok(mainArtboard && headerRow);
  assert.equal(isDesignLayerContainer(mainArtboard), true);

  const vGuides = computePanelHelperGuides(mainArtboard);
  assert.ok(vGuides.some((g) => g.kind === 'padding'), 'VERTICAL container must emit padding helper guides');
  assert.ok(vGuides.some((g) => g.kind === 'gap'), 'VERTICAL container with multiple children must emit gap helper guides');
  assert.ok(vGuides.some((g) => g.kind === 'badge' && g.label?.includes('VERTICAL')), 'Must include panel layout mode badge');

  const hGuides = computePanelHelperGuides(headerRow);
  assert.ok(hGuides.some((g) => g.kind === 'badge' && g.label?.includes('HORIZONTAL')));

  // 2. Specialized Panel Helper Guides & Drop Slots for Dock (5-zone), Grid & Split panels
  const panelGraph = {
    title: 'PanelsShowcase',
    nodes: [
      { id: 'dk1', category: 'view', kind: 'dock_layout', name: 'WorkspaceDock', x: 0, y: 0, designMeta: { x: 40, y: 40, width: 400, height: 300 } },
      { id: 'gr1', category: 'view', kind: 'grid', name: 'MetricsGrid', x: 300, y: 0, designMeta: { x: 480, y: 40, width: 360, height: 240 } },
      { id: 'sp1', category: 'view', kind: 'split_view', name: 'MainSplit', x: 600, y: 0, designMeta: { x: 40, y: 380, width: 400, height: 200 } }
    ],
    edges: []
  };
  const panelScene = projectGraphToDesignScene(panelGraph);
  const dockLayer = panelScene.flatLayers.find((l) => l.sourceNodeId === 'dk1');
  const gridLayer = panelScene.flatLayers.find((l) => l.sourceNodeId === 'gr1');
  const splitLayer = panelScene.flatLayers.find((l) => l.sourceNodeId === 'sp1');
  assert.ok(dockLayer && gridLayer && splitLayer);

  const dockGuides = computePanelHelperGuides(dockLayer, 'left');
  assert.equal(dockGuides.filter((g) => g.kind === 'dock_zone').length, 5, 'Dock panel must render 5 compass zones');
  assert.equal(dockGuides.find((g) => g.kind === 'dock_zone' && g.active)?.label, 'LEFT');

  const dockSlotTop = computeDesignDropSlot(panelScene, dockLayer.absX + 200, dockLayer.absY + 20);
  assert.equal(dockSlotTop.panelSubtype, 'dock_panel');
  assert.equal(dockSlotTop.dockZone, 'top');
  const dockSlotCenter = computeDesignDropSlot(panelScene, dockLayer.absX + 200, dockLayer.absY + 150);
  assert.equal(dockSlotCenter.dockZone, 'center');

  const gridSlot = computeDesignDropSlot(panelScene, gridLayer.absX + 300, gridLayer.absY + 200);
  assert.equal(gridSlot.panelSubtype, 'grid_panel');
  assert.ok(gridSlot.panelGuides.some((g) => g.kind === 'grid_line'));
  assert.ok(gridSlot.slotLabel.includes('Grid Cell'));

  const splitLeft = computeDesignDropSlot(panelScene, splitLayer.absX + 60, splitLayer.absY + 100);
  const splitRight = computeDesignDropSlot(panelScene, splitLayer.absX + 340, splitLayer.absY + 100);
  assert.equal(splitLeft.panelSubtype, 'split_panel');
  assert.equal(splitLeft.insertIndex, 0);
  assert.ok(splitLeft.slotLabel.includes('Left Pane'));
  assert.ok(splitRight.slotLabel.includes('Right Pane'));
  assert.ok(splitLeft.panelGuides.some((g) => g.kind === 'split_divider'));

  // 3. Auto-Layout VERTICAL & HORIZONTAL exact slot index calculation
  const topSlot = computeDesignDropSlot(saasScene, mainArtboard.absX + 120, mainArtboard.absY + 20);
  assert.equal(topSlot.targetContainerId, 'df_main');
  assert.equal(topSlot.panelSubtype, 'autolayout_col');
  assert.equal(topSlot.insertIndex, 0);
  assert.equal(topSlot.insertLine?.orientation, 'horizontal');

  const rowSlotLeft = computeDesignDropSlot(saasScene, headerRow.absX + 12, headerRow.absY + headerRow.height / 2);
  assert.equal(rowSlotLeft.targetContainerId, 'df_header');
  assert.equal(rowSlotLeft.panelSubtype, 'autolayout_row');
  assert.equal(rowSlotLeft.insertIndex, 0);
  assert.equal(rowSlotLeft.insertLine?.orientation, 'vertical');

  // 4. Ordered Palette Drop at `insertIndex: 0` inserts at exact front of container children!
  const counter = clonePreset('counter');
  const counterScene0 = projectGraphToDesignScene(counter);
  const cardLayer = counterScene0.flatLayers.find((l) => l.sourceNodeKind === 'container');
  assert.ok(cardLayer && cardLayer.children.length >= 2);
  const dropFirst = dropNodeOntoDesignCanvas(counter, {
    kind: 'button',
    worldX: cardLayer.absX + 40,
    worldY: cardLayer.absY + 16,
    targetLayerNodeId: cardLayer.sourceNodeId,
    insertIndex: 0
  });
  assert.equal(dropFirst.ok, true);
  const counterScene1 = projectGraphToDesignScene(counter);
  const cardLayer1 = counterScene1.flatLayers.find((l) => l.sourceNodeId === cardLayer.sourceNodeId);
  assert.equal(cardLayer1.children[0].sourceNodeId, dropFirst.node.id, 'Dropped button with insertIndex=0 must appear FIRST in container');

  // 5. In-Designer Layer Reorder, Cross-Container Reparent, Cycle Prevention & Root Detach
  const lastChildId = cardLayer1.children[cardLayer1.children.length - 1].sourceNodeId;
  const origEdgesRef = counter.edges;
  const reorderPlan = computeDesignDropSlot(counterScene1, cardLayer1.absX + 40, cardLayer1.absY + 12, {
    draggedNodeId: lastChildId
  });
  assert.equal(reorderPlan.targetContainerId, cardLayer1.sourceNodeId);
  assert.equal(reorderPlan.insertIndex, 0);
  const reorderRes = reparentOrReorderDesignLayer(counter, lastChildId, reorderPlan);
  assert.equal(reorderRes.ok, true);
  assert.equal(counter.edges, origEdgesRef, 'reparentOrReorderDesignLayer must mutate graph.edges in-place');
  const counterScene2 = projectGraphToDesignScene(counter);
  const cardLayer2 = counterScene2.flatLayers.find((l) => l.sourceNodeId === cardLayer.sourceNodeId);
  assert.equal(cardLayer2.children[0].sourceNodeId, lastChildId, 'Reordered last child must move to slot #0');

  // Cycle prevention: dropping parent container into its own child must be rejected!
  const badCycleRes = reparentOrReorderDesignLayer(saas, 'df_main', {
    ...rowSlotLeft,
    targetContainerId: 'df_header'
  });
  assert.equal(badCycleRes.ok, false, 'Cycle guard must reject dropping parent into its own descendant');

  // Detach a child to root canvas absolute coordinates
  const detachPlan = computeDesignDropSlot(saasScene, 1400, 900, { draggedNodeId: 'dv_sparkline' });
  assert.equal(detachPlan.targetContainerId, null);
  const detachRes = reparentOrReorderDesignLayer(saas, 'dv_sparkline', detachPlan);
  assert.equal(detachRes.ok, true);
  const saasAfterDetach = projectGraphToDesignScene(saas, 'Light');
  assert.ok(saasAfterDetach.rootLayers.some((l) => l.sourceNodeId === 'dv_sparkline'), 'Detached layer must move to root canvas');

  // 6. Control Smart Alignment & Equal-Spacing Guides
  const siblings = [
    { id: 'a', absX: 100, absY: 100, width: 120, height: 40 },
    { id: 'b', absX: 100, absY: 200, width: 120, height: 40 }
  ];
  const snap = computeControlSnapGuides({ x: 103, y: 156, width: 120, height: 40 }, siblings, { threshold: 6 });
  assert.equal(snap.snappedX, 100, 'Should snap left edge within 6px to sibling X=100');
  assert.ok(snap.guides.some((g) => g.orientation === 'vertical' && g.pos === 100 && g.kind === 'edge'));
  assert.ok(snap.guides.some((g) => g.kind === 'spacing'), 'Should emit spacing distance measurement pill to neighbor');

  // 7. Layout-Aware Smart Resize across all 3 modes: layout_child, layout_container & absolute
  const saasFresh = projectGraphToDesignScene(clonePreset('vector_design_saas_studio'), 'Light');
  const freshMain = saasFresh.flatLayers.find((l) => l.sourceNodeId === 'df_main');
  const freshSpark = saasFresh.flatLayers.find((l) => l.sourceNodeId === 'dv_sparkline');
  assert.ok(freshMain && freshSpark);

  // 7a. Flow Child inside VERTICAL Auto-Layout: snaps cross-axis to Fill Parent W without fighting parent (x, y)
  const parentInnerW = freshMain.width - freshMain.paddingLeft - freshMain.paddingRight;
  const childResize = computeSmartResize(saasFresh, freshSpark.sourceNodeId, 'e', parentInnerW - freshSpark.width - 4, 0, {
    origRect: { x: freshSpark.x, y: freshSpark.y, absX: freshSpark.absX, absY: freshSpark.absY, width: freshSpark.width, height: freshSpark.height }
  });
  assert.equal(childResize.mode, 'layout_child');
  assert.equal(childResize.snappedFillWidth, true, 'Cross-axis resize within 10px of inner width must snap to Fill Parent W');
  assert.equal(childResize.width, Math.round(parentInnerW));
  assert.equal(childResize.x, freshSpark.x, 'Flow child resize must not clobber parent-managed X');
  assert.ok(childResize.badgeText.includes('Fill W'));
  assert.ok(childResize.guides.some((g) => g.kind === 'layout_snap'));

  // 7b. Auto-Layout Container resize snaps to Hug Contents & emits panel guides
  const contResize = computeSmartResize(saasFresh, freshMain.sourceNodeId, 'se', 40, 20, {
    origRect: { x: freshMain.x, y: freshMain.y, absX: freshMain.absX, absY: freshMain.absY, width: freshMain.width, height: freshMain.height }
  });
  assert.equal(contResize.mode, 'layout_container');
  assert.ok(contResize.panelGuides.length > 0, 'Auto-Layout container resize must emit live panel helper guides');
  assert.ok(contResize.badgeText.includes('Auto-Layout'));

  // 7c. Absolute freeform resize with Shift ratio lock & Alt center-outward resize
  const absGraph = {
    title: 'AbsCanvas',
    nodes: [
      { id: 'v1', category: 'design', kind: 'design_vector_atom', name: 'Box1', shapeKind: 'rectangle', designX: 100, designY: 100, width: 120, height: 60, cornerRadius: 8, fillColor: '#2563eb', opacity: 1, x: 0, y: 0 },
      { id: 'v2', category: 'design', kind: 'design_vector_atom', name: 'Box2', shapeKind: 'rectangle', designX: 300, designY: 100, width: 100, height: 60, cornerRadius: 8, fillColor: '#10b981', opacity: 1, x: 200, y: 0 }
    ],
    edges: []
  };
  const absScene = projectGraphToDesignScene(absGraph);
  const b1 = absScene.flatLayers.find((l) => l.sourceNodeId === 'v1');
  const ratioResize = computeSmartResize(absScene, 'v1', 'se', 80, 10, {
    origRect: { x: b1.x, y: b1.y, absX: b1.absX, absY: b1.absY, width: b1.width, height: b1.height },
    shiftLockAspect: true
  });
  assert.equal(ratioResize.mode, 'absolute');
  assert.equal(ratioResize.width, 200);
  assert.equal(ratioResize.height, 100, 'Shift lock must preserve 2:1 aspect ratio');

  const centerResize = computeSmartResize(absScene, 'v1', 'e', 20, 0, {
    origRect: { x: b1.x, y: b1.y, absX: b1.absX, absY: b1.absY, width: b1.width, height: b1.height },
    altFromCenter: true
  });
  assert.equal(centerResize.width, 160, 'Alt center-outward resize doubles delta');
  assert.equal(centerResize.x, 80, 'Alt center-outward resize shifts X symmetrically');
});

test('Designer Editing Commands: In-place Delete (safe-promote & cascade), Reorder Step, Wrap/Unwrap Frame, Cycle Auto-Layout & Reset Overrides', () => {
  // 1. Safe-promote delete vs Cascade delete (both mutate nodes/edges in-place!)
  const saas = clonePreset('vector_design_saas_studio');
  const origNodesRef = saas.nodes;
  const origEdgesRef = saas.edges;

  // Delete `df_header` WITHOUT cascade: its children (`dt_heading`, `di_cta`) must survive & be promoted into `df_main`!
  const safeDel = deleteDesignNodes(saas, ['df_header'], { cascadeChildren: false });
  assert.equal(saas.nodes, origNodesRef, 'deleteDesignNodes must mutate graph.nodes in-place');
  assert.equal(saas.edges, origEdgesRef, 'deleteDesignNodes must mutate graph.edges in-place');
  assert.deepEqual(safeDel.deletedIds, ['df_header']);
  assert.ok(safeDel.promotedChildIds.includes('dt_heading'));
  assert.ok(saas.nodes.some((n) => n.id === 'dt_heading'), 'Child dt_heading must survive non-cascade container delete');
  assert.equal(saas.nodes.some((n) => n.id === 'df_header'), false);

  // Cascade delete `df_kpi_row`: removes `df_kpi_row` AND all nested cards & text children!
  const cascDel = deleteDesignNodes(saas, ['df_kpi_row'], { cascadeChildren: true });
  assert.ok(cascDel.deletedIds.includes('df_kpi_row'));
  assert.ok(cascDel.deletedIds.includes('df_kpi_1'));
  assert.ok(cascDel.deletedIds.includes('dt_kpi_1_val'));
  assert.equal(saas.nodes.some((n) => n.id === 'df_kpi_1'), false);

  // 2. Reorder Step (`up`, `down`, `front`, `back`) inside Auto-Layout container
  const counter = clonePreset('counter');
  const sc0 = projectGraphToDesignScene(counter);
  const card0 = sc0.flatLayers.find((l) => l.sourceNodeKind === 'container');
  const lastId = card0.children[card0.children.length - 1].sourceNodeId;

  const frontRes = reorderDesignLayerStep(counter, lastId, 'front');
  assert.equal(frontRes.ok, true);
  assert.equal(frontRes.changed, true);
  const sc1 = projectGraphToDesignScene(counter);
  const card1 = sc1.flatLayers.find((l) => l.sourceNodeKind === 'container');
  assert.equal(card1.children[0].sourceNodeId, lastId, 'front reorder must move layer to slot #0');

  const downRes = reorderDesignLayerStep(counter, lastId, 'down');
  assert.equal(downRes.changed, true);
  const sc2 = projectGraphToDesignScene(counter);
  const card2 = sc2.flatLayers.find((l) => l.sourceNodeKind === 'container');
  assert.equal(card2.children[1].sourceNodeId, lastId, 'down reorder must advance layer to slot #1');

  // 3. Wrap selected layers in Auto-Layout Frame (`⌘G`) & Unwrap Container (`⌘⇧G`)
  const wrapTargets = [card2.children[0].sourceNodeId, card2.children[1].sourceNodeId];
  const wrapRes = wrapDesignNodesInFrame(counter, wrapTargets, 'HORIZONTAL');
  assert.equal(wrapRes.ok, true);
  assert.ok(wrapRes.wrapperNode);
  const scWrapped = projectGraphToDesignScene(counter);
  const wrapLayer = scWrapped.flatLayers.find((l) => l.sourceNodeId === wrapRes.wrapperNode.id);
  assert.ok(wrapLayer);
  assert.equal(wrapLayer.layoutMode, 'HORIZONTAL');
  assert.equal(wrapLayer.children.length, 2);

  const unwrapRes = unwrapDesignContainer(counter, wrapRes.wrapperNode.id);
  assert.equal(unwrapRes.ok, true);
  assert.equal(unwrapRes.promotedIds.length, 2);
  assert.equal(counter.nodes.some((n) => n.id === wrapRes.wrapperNode.id), false);

  // 4. Cycle Auto-Layout (`Shift+A`) & Reset Visual Overrides
  const cNode = counter.nodes.find((n) => n.kind === 'container');
  const cyc1 = cycleDesignAutoLayout(counter, cNode.id);
  assert.equal(cyc1.ok, true);
  assert.equal(cyc1.nextMode, 'HORIZONTAL');
  const cyc2 = cycleDesignAutoLayout(counter, cNode.id);
  assert.equal(cyc2.nextMode, 'NONE');
  const cyc3 = cycleDesignAutoLayout(counter, cNode.id);
  assert.equal(cyc3.nextMode, 'VERTICAL');

  applyDesignLayerPatch(counter, cNode.id, { fillColor: '#ff00aa', cornerRadius: 32 });
  assert.equal(cNode.designMeta?.fillColor, '#ff00aa');
  const rst = resetDesignLayerOverrides(counter, cNode.id);
  assert.equal(rst.ok, true);
  assert.equal(cNode.designMeta, undefined);
});

test('Design & Live Preview Layout/Style Parity: unified child ordering, live runtime values, Industrial Grayscale variants & full-width stretch', () => {
  const cart = clonePreset('cart');
  const scene = projectGraphToDesignScene(cart, 'Light');
  const root = scene.flatLayers.find((l) => l.sourceNodeId === 'vw_cart');
  assert.ok(root, 'CartContainer root layer must exist');

  // 1. Exact child ordering parity between getViewChildren (Preview/CodeGen) and projectGraphToDesignScene (Designer)
  const previewChildIds = getViewChildren(cart, 'vw_cart').map((n) => n.id);
  const designChildIds = root.children.map((c) => c.sourceNodeId);
  assert.deepEqual(designChildIds, previewChildIds, 'Design and Preview must display children in identical order');
  assert.deepEqual(previewChildIds, [
    'vw_title',
    'vw_in_price',
    'vw_in_qty',
    'vw_subtotal',
    'vw_add_btn',
    'vw_rem_btn'
  ]);

  // 2. Reordering in Designer immediately updates getViewChildren (Live Preview) order identically!
  const moveRes = reorderDesignLayerStep(cart, 'vw_rem_btn', 'front');
  assert.equal(moveRes.changed, true);
  const previewAfter = getViewChildren(cart, 'vw_cart').map((n) => n.id);
  const designAfter = projectGraphToDesignScene(cart, 'Light').flatLayers.find((l) => l.sourceNodeId === 'vw_cart').children.map((c) => c.sourceNodeId);
  assert.deepEqual(designAfter, previewAfter);
  assert.equal(previewAfter[0], 'vw_rem_btn');

  // 3. Container spacing & card styling match Preview `.gen-container.variant-card`
  assert.equal(root.itemSpacing, 12);
  assert.equal(root.paddingTop, 16);
  assert.equal(root.cornerRadius, 10);

  // 4. Live evaluated values match Live Preview (`Subtotal: $50`, inputs show `25` and `2`, and live state updates flow through!)
  const subtotalLayer = root.children.find((c) => c.sourceNodeId === 'vw_subtotal');
  assert.equal(subtotalLayer.characters, 'Subtotal: $50');
  assert.equal(subtotalLayer.semanticVariant, 'badge');
  assert.equal(subtotalLayer.cornerRadius, 999);
  assert.ok(subtotalLayer.width < root.width - 32, 'Badge pill hugs content width like fit-content in Preview');

  const priceInput = root.children.find((c) => c.sourceNodeId === 'vw_in_price');
  assert.equal(priceInput.semanticVariant, 'field');
  assert.equal(priceInput.fieldLabel, 'Unit Price ($)');
  assert.equal(priceInput.fieldValue, '25');
  assert.equal(priceInput.width, root.width - root.paddingLeft - root.paddingRight, 'Input stretches to fill parent width');

  // Live runtimeState override updates Design Canvas values identically to Live Preview
  const liveScene = projectGraphToDesignScene(cart, 'Light', { runtimeState: { unitPrice: 25, qty: 3 } });
  const liveSub = liveScene.flatLayers.find((l) => l.sourceNodeId === 'vw_subtotal');
  const liveQty = liveScene.flatLayers.find((l) => l.sourceNodeId === 'vw_in_qty');
  assert.equal(liveSub.characters, 'Subtotal: $75');
  assert.equal(liveQty.fieldValue, '3');

  // 5. Primary vs Secondary Industrial Grayscale button styling matches Preview (NOT both royal blue!)
  const addBtn = root.children.find((c) => c.sourceNodeId === 'vw_add_btn');
  const remBtn = root.children.find((c) => c.sourceNodeId === 'vw_rem_btn');
  assert.equal(addBtn.fillColor, '#18181b', 'Primary button uses Industrial obsidian fill in Light mode');
  assert.equal(addBtn.textColor, '#ffffff');
  assert.equal(remBtn.fillColor, '#f4f4f5', 'Secondary button uses Industrial neutral surface fill in Light mode');
  assert.equal(remBtn.textColor, '#18181b');
  assert.equal(addBtn.width, root.width - root.paddingLeft - root.paddingRight, 'Button stretches full container inner width');
  assert.equal(addBtn.height, 40);
  assert.equal(addBtn.cornerRadius, 6);

  // 6. Heading tag typography matches Preview `.gen-h2` & whole preset scores A+ on Design Heuristics!
  const titleLayer = root.children.find((c) => c.sourceNodeId === 'vw_title');
  assert.equal(titleLayer.fontSize, 17);
  assert.equal(titleLayer.fontWeight, 700);
  const cartAudit = auditDesignHeuristics(clonePreset('cart'), 'Light');
  assert.ok(cartAudit.score >= 95, `CartCalculator should score >= 95/100 (A+) in Design Mode, got ${cartAudit.score}`);
});
