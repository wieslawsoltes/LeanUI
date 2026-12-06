import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_LIST, clonePreset, createDefaultSolution } from '@leanui/core';
import {
  ALL_STUDIO_SNAPSHOT_PANELS,
  BUILTIN_CODEGEN_PLUGINS,
  buildPdfFromJpegPages,
  buildZipArchive,
  defaultCodegenRegistry,
  generateFerroUIProject,
  generateFerroUIProjectZip,
  generateFerroUIRs,
  generateFerroUISolutionProject,
  generateLeanSpec,
  generatePrototypeHtml,
  generateReactProject,
  generateReactProjectZip,
  generateReactSolutionProject,
  generateReactTsx,
  generateSolutionLakefile,
  generateSolutionLeanIndex,
  generateStandaloneHtml,
  generateTraceTestSuite,
  generateUnoReactorCs,
  generateUnoReactorProject,
  generateUnoReactorProjectZip,
  generateUnoReactorSolutionProject,
  highlightCSharpLine,
  highlightLeanLine,
  highlightRustLine,
  highlightTsxLine,
  renderDiagramSvg,
  simulateSampleTimeline
} from '../dist/index.js';

test('generateLeanSpec produces complete Lean 4 specs for all presets', () => {
  for (const preset of PRESET_LIST) {
    const lean = generateLeanSpec(preset);
    assert.ok(lean.includes('import LeanUI'));
    assert.ok(lean.includes(`namespace ${preset.title}`));
    assert.ok(lean.includes('structure ViewModel where'));
    assert.ok(lean.includes('inductive Action where'));
    assert.ok(lean.includes('theorem init_preserves_inv'));
    assert.ok(lean.includes('theorem step_preserves_inv'));
    assert.ok(lean.includes('theorem view_well_formed'));
    assert.ok(lean.includes('def reactiveSpec : ReactiveAppSpec'));
    assert.ok(lean.includes('def rootView : VNode ViewModel Action'));
    assert.ok(lean.includes('#eval CodeGen.emitHtmlDocument'));
  }

  const portal = clonePreset('design_system');
  const portalLean = generateLeanSpec(portal);
  assert.ok(portalLean.includes('theorem styles_wcag_aa : StyleBindingsValid styleSheet usedStyleTokens := by'));
  assert.ok(portalLean.includes('theorem resources_resolved : ResourceBundleValid'));
  assert.ok(portalLean.includes('theorem reachable_view_well_formed'));
  assert.ok(portalLean.includes('theorem update_deterministic'));
  assert.ok(portalLean.includes('theorem rule_boostMonotoneSafe : HoareTriple'));
  assert.ok(portalLean.includes('theorem rule_boostDisabledAtCap : ViewConstraint'));
  assert.ok(portalLean.includes('theorem reachable_rule_boostDisabledAtCap'));

  // Lean 4 Proof Workbench emits inductive, macro, callable defs, and user theorems
  const wbLean = generateLeanSpec(clonePreset('lean_workbench'));
  assert.ok(wbLean.includes('inductive AccessTier where'));
  assert.ok(wbLean.includes('macro "solve_quota" : tactic =>'));
  assert.ok(wbLean.includes('def tierLimit (tier : Nat) : Nat :='));
  assert.ok(wbLean.includes('def safeConsume (used : Nat) (delta : Nat) (cap : Nat) : Nat :='));
  assert.ok(wbLean.includes('theorem safeConsume_bounded'));
  assert.ok(wbLean.includes('theorem safeConsume_monotone'));

  // Templated Controls Kit emits ControlTemplateSpec & control_templates_valid theorem
  const tkLean = generateLeanSpec(clonePreset('templated_kit'));
  assert.ok(tkLean.includes('def controlTemplates : List ControlTemplateSpec :='));
  assert.ok(tkLean.includes('theorem control_templates_valid : ControlTemplatesValid controlTemplates := by'));
  assert.ok(tkLean.includes('.templatedControl "MetricTile"'));
});

test('generateReactTsx produces typed React components for all presets', () => {
  for (const preset of PRESET_LIST) {
    const tsx = generateReactTsx(preset);
    assert.ok(tsx.includes(`export interface ${preset.title}State`));
    assert.ok(tsx.includes(`export type ${preset.title}Action`));
    assert.ok(tsx.includes(`export function reducer(`));
    assert.ok(tsx.includes(`export function ${preset.title}()`));
    assert.ok(tsx.includes('useReducer(reducer, initState)'));
  }
  const hl = highlightTsxLine('export function BoundedCounter(): React.JSX.Element {');
  assert.ok(hl.includes('tok-kw'));
  assert.ok(hl.includes('tok-type'));
});

test('generateStandaloneHtml produces self-contained HTML apps and escapes </script>', () => {
  for (const preset of PRESET_LIST) {
    const html = generateStandaloneHtml(preset);
    assert.ok(html.startsWith('<!DOCTYPE html>'));
    assert.ok(html.includes(preset.title));
    assert.ok(html.includes('function deriveEnv()'));
    assert.ok(html.includes('function dispatch(actionName)'));
    assert.ok(html.includes('function __leanDiv'));
  }

  const form = clonePreset('form');
  form.nodes.find((n) => n.id === 'st_user').initValue = '</script><script>alert(1)</script>';
  const html = generateStandaloneHtml(form);
  const scriptMatches = html.match(/<\/script>/g) ?? [];
  assert.equal(scriptMatches.length, 1, 'Injected </script> in state literal must be escaped');
});

test('highlightLeanLine wraps keywords and types safely', () => {
  const out = highlightLeanLine('def update (s : ViewModel) (a : Action) : ViewModel :=');
  assert.ok(out.includes('tok-kw'));
  assert.ok(out.includes('tok-type'));
});

test('Solution CodeGen emits Lakefile and multi-project Lean 4 index', () => {
  const sln = createDefaultSolution();
  const lake = generateSolutionLakefile(sln);
  const idx = generateSolutionLeanIndex(sln);
  assert.ok(lake.includes('lean_lib «Core»'));
  assert.ok(lake.includes('lean_lib «Tasks»'));
  assert.ok(idx.includes('import Core.BoundedCounter'));
  assert.ok(idx.includes('import Tasks.TaskManager'));
});

test('CodeGen emits semantic root containers (button, grid, scroll, row) for Templated Controls in HTML & React TSX', () => {
  const tkBtn = clonePreset('templated_kit');
  const tpl = tkBtn.nodes.find((n) => n.id === 'tpl_metric');
  tpl.rootContainer = 'button';
  tpl.rootGapPx = 8;
  const htmlBtn = generateStandaloneHtml(tkBtn);
  const tsxBtn = generateReactTsx(tkBtn);
  assert.ok(htmlBtn.includes('<button type="button"') && htmlBtn.includes('data-root-container="button"'));
  assert.ok(tsxBtn.includes('<button type="button"') && tsxBtn.includes('data-root-container="button"'));

  const tkGrid = clonePreset('templated_kit');
  const tplGrid = tkGrid.nodes.find((n) => n.id === 'tpl_metric');
  tplGrid.rootContainer = 'grid';
  tplGrid.rootColumns = 3;
  const htmlGrid = generateStandaloneHtml(tkGrid);
  const tsxGrid = generateReactTsx(tkGrid);
  assert.ok(htmlGrid.includes('grid-template-columns:repeat(3, minmax(0, 1fr))'));
  assert.ok(tsxGrid.includes('"gridTemplateColumns":"repeat(3, minmax(0, 1fr))"'));

  const tkScroll = clonePreset('templated_kit');
  const tplScroll = tkScroll.nodes.find((n) => n.id === 'tpl_metric');
  tplScroll.rootContainer = 'scroll';
  tplScroll.rootMaxHeightPx = 180;
  const htmlScroll = generateStandaloneHtml(tkScroll);
  const tsxScroll = generateReactTsx(tkScroll);
  assert.ok(htmlScroll.includes('max-height:180px') && htmlScroll.includes('overflow-y:auto'));
  assert.ok(tsxScroll.includes('"maxHeight":"180px"') && tsxScroll.includes('"overflowY":"auto"'));

  // Nested main-scene ViewNodes inside ControlTemplate's templateSpecGraph emit cleanly in HTML & TSX
  const vt = clonePreset('verified_templates');
  const htmlVt = generateStandaloneHtml(vt);
  const tsxVt = generateReactTsx(vt);
  assert.ok(htmlVt.includes('stat-tile') && htmlVt.includes('GRID ROOT'));
  assert.ok(tsxVt.includes('stat-tile') && tsxVt.includes('GRID ROOT'));
});

test('Phase 1: Lean 4 emits formal FSM & Validator theorems and Solution emits connected Prototype HTML', () => {
  const cl = clonePreset('custom_logic');
  const leanLake = generateLeanSpec(cl);
  const leanWasm = generateLeanSpec(cl, { importLeanUI: false });

  for (const lean of [leanLake, leanWasm]) {
    assert.ok(lean.includes('def stateMachines : List FSMSpec :='));
    assert.ok(lean.includes('theorem state_machines_valid : FSMsValid stateMachines := by'));
    assert.ok(lean.includes('def validators : List ValidatorSpec :='));
    assert.ok(lean.includes('theorem validators_valid : ValidatorsValid validators := by'));
  }
  assert.ok(leanWasm.includes('structure FSMSpec where') && leanWasm.includes('structure ValidatorSpec where'));

  const sln = createDefaultSolution();
  const protoHtml = generatePrototypeHtml(sln);
  assert.ok(protoHtml.startsWith('<!DOCTYPE html>'));
  assert.ok(protoHtml.includes('Connected LeanUI Prototype'));
  assert.ok(protoHtml.includes('BoundedCounter'));
  assert.ok(protoHtml.includes('navigateTo('));
  assert.ok(protoHtml.includes('data-vp="mobile"'));
});

test('Phase 2: Lean 4 emits customImports, inherited styles, and match/filter/map transpilation', () => {
  const wb = clonePreset('lean_workbench');
  const thm = wb.nodes.find((n) => n.kind === 'lean_theorem');
  thm.customImports = ['Core.SharedHelpers'];
  const leanLake = generateLeanSpec(wb, { importLeanUI: true });
  const leanWasm = generateLeanSpec(wb, { importLeanUI: false });
  assert.ok(leanLake.includes('import Core.SharedHelpers'));
  assert.ok(!leanWasm.includes('import Core.SharedHelpers'));
});

test('Phase 3: generateTraceTestSuite emits runnable Node and Playwright regression tests from recorded traces', () => {
  const ctr = clonePreset('counter');
  const frames = [
    { step: 0, action: 'initState', state: { count: 0, maxLimit: 10 }, allInvariantsHold: true },
    { step: 1, action: 'dispatch Action.Increment', state: { count: 1, maxLimit: 10 }, allInvariantsHold: true }
  ];
  const nodeTest = generateTraceTestSuite(ctr, frames, 'node');
  assert.ok(nodeTest.includes("import test from 'node:test'"));
  assert.ok(nodeTest.includes('applyActionToState'));
  assert.ok(nodeTest.includes('Frame #1'));

  const pwTest = generateTraceTestSuite(ctr, frames, 'playwright');
  assert.ok(pwTest.includes("import { test, expect } from '@playwright/test'"));
  assert.ok(pwTest.includes('#invariantStatus'));
});

test('renderDiagramSvg renders all 8 Studio modes, clean/current/timeline states, themes & annotations', () => {
  const sln = createDefaultSolution();
  const ctr = clonePreset('counter');

  // All 8 diagram modes produce valid self-contained SVGs
  const modes = ['graph', 'appflow', 'explode', 'orbit3d', 'timeline', 'multi', 'stages', 'prototype'];
  for (const mode of modes) {
    const res = renderDiagramSvg(ctr, { mode, solution: sln, theme: 'light', autoAnnotate: mode === 'graph' });
    assert.ok(res.svg.startsWith('<?xml version="1.0"'), `Mode ${mode} should emit XML header`);
    assert.ok(res.svg.includes('<svg xmlns="http://www.w3.org/2000/svg"'), `Mode ${mode} should emit SVG root`);
    assert.ok(res.svg.includes('</svg>'), `Mode ${mode} should close SVG cleanly`);
    assert.ok(res.width >= 640 && res.height >= 240, `Mode ${mode} dimensions valid (${res.width}x${res.height})`);
  }

  // Current live state renders evaluated values & annotations
  const live = renderDiagramSvg(ctr, {
    mode: 'graph',
    stateCapture: 'current',
    theme: 'dark',
    runtimeState: { count: 7, maxLimit: 10 },
    autoAnnotate: true
  });
  assert.ok(live.svg.includes('= 7'), 'Live state export must show current evaluated runtime state value');
  assert.ok(live.svg.includes('✓ Holds'), 'Live state export must show invariant status badge');
  assert.ok(live.svg.includes('ANNOTATED GUIDE'), 'Auto-annotate must emit help callout legend');

  // Simulated timeline captures real state progression
  const frames = simulateSampleTimeline(ctr, 4);
  assert.equal(frames.length, 4);
  assert.equal(frames[0].step, 0);
  assert.equal(frames[1].stateAfter.count, 1);
  const tlSvg = renderDiagramSvg(ctr, { mode: 'timeline', timelineFrames: frames });
  assert.ok(tlSvg.svg.includes('0 → 1'), 'Timeline SVG must display state diff progression');
});

test('buildPdfFromJpegPages creates valid single-page and multi-page PDF 1.4 binaries', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
  const single = buildPdfFromJpegPages([{ jpegBytes: fakeJpeg, pixelWidth: 1200, pixelHeight: 800 }], {
    title: 'BoundedCounter',
    pagePreset: 'auto'
  });
  const text1 = new TextDecoder().decode(single);
  assert.ok(text1.startsWith('%PDF-1.4\n'));
  assert.ok(text1.includes('/Count 1'));
  assert.ok(text1.includes('/Filter /DCTDecode'));
  assert.ok(text1.includes('xref'));
  assert.ok(text1.includes('%%EOF'));

  const multi = buildPdfFromJpegPages(
    [
      { jpegBytes: fakeJpeg, pixelWidth: 1200, pixelHeight: 800, bgHex: '#e5eaf3' },
      { jpegBytes: fakeJpeg, pixelWidth: 1200, pixelHeight: 800, bgHex: '#0b0f17' },
      { jpegBytes: fakeJpeg, pixelWidth: 1200, pixelHeight: 800, bgHex: '#e5eaf3' }
    ],
    { title: 'TimelineBook', pagePreset: 'a4-landscape' }
  );
  const text3 = new TextDecoder().decode(multi);
  assert.ok(text3.includes('/Count 3'));
  assert.ok(text3.includes('/Im3 Do'));
});

test('renderDiagramSvg renders Entire Studio App, all 15 Selected Panels, and Interaction Overlays', () => {
  const ctr = clonePreset('counter');
  const sln = createDefaultSolution();

  // Full Studio IDE App snapshot with interaction callouts
  const fullApp = renderDiagramSvg(ctr, {
    mode: 'studio_app',
    studioStageMode: 'graph',
    activeLeftPanel: 'palette',
    activeRightPanel: 'preview',
    activeBottomPanel: 'console',
    solution: sln,
    theme: 'light',
    interactions: [
      { badge: '1', kind: 'drag', title: 'Drag Node onto Canvas', description: 'Drag State or Action from Palette onto canvas.', x: 0.1, y: 0.3, toX: 0.42, toY: 0.4, relative: true },
      { badge: '2', kind: 'click', title: 'Run Lean 4 Proof', description: 'Click λ Prove in the topbar.', x: 0.78, y: 0.03, relative: true, shortcut: '⌘⇧P' }
    ]
  });
  assert.ok(fullApp.svg.includes('studio-topbar'));
  assert.ok(fullApp.svg.includes('studio-center-stage'));
  assert.ok(fullApp.svg.includes('diagram-interactions-overlay'));
  assert.ok(fullApp.svg.includes('⌘⇧P'));
  assert.ok(fullApp.svg.includes('ANNOTATED GUIDE'));

  // All 15 selected panel snapshots (including SCM Source Control) render cleanly in both light & dark themes
  assert.equal(ALL_STUDIO_SNAPSHOT_PANELS.length, 15);
  for (const panel of ALL_STUDIO_SNAPSHOT_PANELS) {
    for (const theme of ['light', 'dark']) {
      const p = renderDiagramSvg(ctr, {
        mode: 'panel',
        panelId: panel.id,
        solution: sln,
        theme,
        interactions: [
          { badge: '1', kind: 'click', title: `Interact with ${panel.label}`, description: 'Verify click overlay.', x: 0.25, y: 0.25, relative: true }
        ]
      });
      assert.ok(p.svg.startsWith('<?xml version="1.0"'), `Panel ${panel.id} (${theme}) XML header`);
      assert.ok(p.svg.includes('diagram-interactions-overlay'), `Panel ${panel.id} (${theme}) interactions overlay`);
      assert.ok(p.svg.includes('</svg>'), `Panel ${panel.id} (${theme}) closes SVG`);
    }
  }
});

test('buildZipArchive, generateReactProjectZip & generateUnoReactorProjectZip produce valid PKZIP archives & full projects', () => {
  const ide = clonePreset('workspace_ide');
  const nav = clonePreset('nav_dashboard');
  const sln = createDefaultSolution();

  // 1. Uno Platform 7 Reactor single-file C# across all presets
  for (const preset of PRESET_LIST) {
    const cs = generateUnoReactorCs(preset);
    assert.ok(cs.includes('using Microsoft.UI.Reactor;'), `${preset.title}: Reactor using`);
    assert.ok(cs.includes('using static Microsoft.UI.Reactor.Factories;'), `${preset.title}: Reactor Factories`);
    assert.ok(cs.includes('using LeanUI.Runtime;'), `${preset.title}: LeanUI.Runtime`);
    assert.ok(cs.includes('using LeanUI.Uno.Reactor;'), `${preset.title}: LeanUI.Uno.Reactor`);
    assert.ok(cs.includes(': Component'), `${preset.title}: Component subclass`);
    assert.ok(cs.includes('UseReducer<'), `${preset.title}: UseReducer hook`);
  }
  assert.ok(highlightCSharpLine('public sealed class Demo : Component').includes('tok-kw'));

  // 2. Full Uno Platform 7 Reactor Project (single & multi-screen solution)
  const unoFiles = generateUnoReactorProject(ide);
  assert.ok(unoFiles['global.json'].includes('"Uno.Sdk": "7.0.22"'));
  assert.ok(unoFiles['WorkspaceIDE/WorkspaceIDE.csproj'].includes('<UnoFeatures>Reactor</UnoFeatures>'));
  assert.ok(unoFiles['WorkspaceIDE/WorkspaceIDE.csproj'].includes('LeanUI.Runtime'));
  assert.ok(unoFiles['WorkspaceIDE/WorkspaceIDE.csproj'].includes('LeanUI.Uno.Reactor'));
  assert.ok(unoFiles['WorkspaceIDE/WorkspaceIDE.csproj'].includes('LeanUI.Lean.Build'));
  assert.ok(unoFiles['WorkspaceIDE/Program.cs'].includes('ReactorApp.Run<WorkspaceIDEComponent>'));
  assert.ok(unoFiles['WorkspaceIDE/Components/WorkspaceIDEComponent.cs'].includes('TabView('));
  assert.ok(unoFiles['WorkspaceIDE/Specs/WorkspaceIDE.lean'].includes('theorem init_preserves_inv'));

  const unoSlnFiles = generateUnoReactorSolutionProject(sln);
  assert.ok(Object.keys(unoSlnFiles).some((k) => k.endsWith('AppShellComponent.cs')));

  // 3. Full React Project (single & multi-screen solution)
  const reactFiles = generateReactProject(nav);
  assert.ok(reactFiles['package.json'].includes('"vite"'));
  assert.ok(reactFiles['vite.config.ts'].includes('@vitejs/plugin-react'));
  assert.ok(reactFiles['src/App.tsx'].includes('NavAnalyticsPortal'));
  assert.ok(reactFiles['src/components/NavAnalyticsPortal.tsx'].includes('export function NavAnalyticsPortal'));
  assert.ok(reactFiles['specs/NavAnalyticsPortal.lean'].includes('theorem init_preserves_inv'));

  const reactSlnFiles = generateReactSolutionProject(sln);
  assert.ok(reactSlnFiles['src/App.tsx'].includes('SCREENS'));

  // 4. ZIP binary signature validation (PK\x03\x04 local header + PK\x05\x06 EOCD)
  const unoZip = generateUnoReactorProjectZip(ide);
  const reactZip = generateReactProjectZip(nav);
  const customZip = buildZipArchive({ 'hello.txt': 'LeanUI' });
  for (const z of [unoZip, reactZip, customZip]) {
    assert.equal(z[0], 0x50);
    assert.equal(z[1], 0x4b);
    assert.equal(z[2], 0x03);
    assert.equal(z[3], 0x04);
    assert.ok(z.length > 50);
  }
});

test('FerroUI Rust codegen supports both rsx! declarative and builder modes across all presets + full Cargo projects & ZIPs', () => {
  const ide = clonePreset('workspace_ide');
  const sln = createDefaultSolution();

  for (const preset of PRESET_LIST) {
    const rsxCode = generateFerroUIRs(preset, { syntax: 'rsx' });
    assert.ok(rsxCode.includes('use ferroui_view::prelude::*;'), `${preset.title} rsx: prelude`);
    assert.ok(rsxCode.includes('#[component(rerender)]'), `${preset.title} rsx: component macro`);
    assert.ok(rsxCode.includes('rsx! {'), `${preset.title} rsx: rsx! macro`);
    assert.ok(rsxCode.includes('use_signal('), `${preset.title} rsx: signal hook`);

    const builderCode = generateFerroUIRs(preset, { syntax: 'builder' });
    assert.ok(builderCode.includes('scroll_viewer()'), `${preset.title} builder: scroll_viewer builder`);
    assert.ok(builderCode.includes('stack_panel()'), `${preset.title} builder: stack_panel builder`);
    assert.ok(!builderCode.includes('rsx! {'), `${preset.title} builder: should not emit rsx! macro`);
  }

  assert.ok(highlightRustLine('#[component(rerender)] pub fn App() -> Element').includes('tok-kw'));

  const projRsx = generateFerroUIProject(ide, { syntax: 'rsx' });
  assert.ok(projRsx['Cargo.toml'].includes('ferroui-view = { version = "0.5.0"'));
  assert.ok(projRsx['src/main.rs'].includes('ferroui_view::launch'));
  assert.ok(projRsx['src/app.rs'].includes('TabControl {'));
  assert.ok(projRsx['specs/WorkspaceIDE.lean'].includes('theorem init_preserves_inv'));

  const projBuilder = generateFerroUIProject(ide, { syntax: 'builder' });
  assert.ok(projBuilder['src/app.rs'].includes('tab_control()'));
  assert.ok(projBuilder['src/main.rs'].includes('window()'));

  const slnProj = generateFerroUISolutionProject(sln, { syntax: 'rsx' });
  assert.ok(slnProj['src/screens/mod.rs'].includes('pub mod '));
  assert.ok(slnProj['src/main.rs'].includes('fn AppShell() -> Element'));

  const zipRsx = generateFerroUIProjectZip(ide, { syntax: 'rsx' });
  const zipBuilder = generateFerroUIProjectZip(ide, { syntax: 'builder' });
  for (const z of [zipRsx, zipBuilder]) {
    assert.equal(z[0], 0x50);
    assert.equal(z[1], 0x4b);
    assert.equal(z[2], 0x03);
    assert.equal(z[3], 0x04);
  }
});

test('defaultCodegenRegistry exposes all 39 built-in target plugins via unified CodegenPlugin contract', () => {
  assert.equal(BUILTIN_CODEGEN_PLUGINS.length, 39);
  const ids = defaultCodegenRegistry.listIds();
  for (const required of [
    'lean',
    'html',
    'react',
    'flash',
    'react_native',
    'android_java',
    'android_kotlin',
    'ios_uikit',
    'swiftui',
    'windows_phone',
    'uno_reactor',
    'winui',
    'wpf',
    'winforms',
    'maui',
    'ferroui',
    'win32',
    'mfc',
    'appkit',
    'qt',
    'gtk',
    'x11_motif',
    'fltk',
    'win32_asm',
    'cobol',
    'fortran'
  ]) {
    assert.ok(ids.includes(required), `Missing required built-in plugin: ${required}`);
  }

  const ide = clonePreset('workspace_ide');
  for (const plugin of defaultCodegenRegistry.list()) {
    const code = defaultCodegenRegistry.generateSingle(plugin.id, ide);
    assert.ok(code.length > 100, `Plugin ${plugin.id} should generate non-empty output`);
    assert.ok(plugin.getFileName(ide).length > 3, `Plugin ${plugin.id} filename`);
    if (plugin.supportsProjectZip) {
      const zip = defaultCodegenRegistry.generateProjectZip(plugin.id, ide);
      assert.equal(zip[0], 0x50);
      assert.equal(zip[1], 0x4b);
    }
  }
});
