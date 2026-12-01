import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset } from '@leanui/core';
import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs,
  renderDiagramSvg
} from '../dist/index.js';

test('All 5 maintained CodeGen targets + SVG diagrams support DCS / SCADA / HMI graphs', () => {
  for (const key of ['dcs_process_plant_studio', 'scada_power_water_telemetry']) {
    const graph = clonePreset(key);

    // 1. Lean 4 with decidable bounds theorems
    const lean = generateLeanSpec(graph, { importLeanUI: false });
    assert.ok(lean.includes('structure DcsTagSpec'), `${key}: Lean 4 must emit DcsTagSpec`);
    assert.ok(lean.includes('structure DcsPidSpec'), `${key}: Lean 4 must emit DcsPidSpec`);
    assert.ok(lean.includes('dcsLoopCatalog_nonempty'), `${key}: Lean 4 must emit decidable dcsLoopCatalog_nonempty theorem`);
    assert.ok(lean.includes(':= by decide'), `${key}: Lean 4 must emit decidable proofs`);

    // 2. React TSX
    const react = generateReactTsx(graph);
    assert.ok(react.includes('LEANUI_DCS_LOOPS'), `${key}: React TSX must emit LEANUI_DCS_LOOPS`);
    assert.ok(react.includes('LeanHmiDcsConsoleView'), `${key}: React TSX must emit LeanHmiDcsConsoleView`);

    // 3. Standalone HTML
    const html = generateStandaloneHtml(graph);
    assert.ok(html.includes('__LEANUI_DCS_SPEC'), `${key}: Standalone HTML must emit __LEANUI_DCS_SPEC`);
    assert.ok(html.includes('data-lean-dcs-console'), `${key}: Standalone HTML must emit data-lean-dcs-console`);

    // 4. Uno Platform 7 C#
    const uno = generateUnoReactorCs(graph);
    assert.ok(uno.includes('PidControllerEngine'), `${key}: Uno 7 C# must emit PidControllerEngine`);
    assert.ok(uno.includes('FopdtPlantSimulator'), `${key}: Uno 7 C# must emit FopdtPlantSimulator`);

    // 5. FerroUI Rust
    const rust = generateFerroUIRs(graph);
    assert.ok(rust.includes('step_pid_closed_loop'), `${key}: FerroUI Rust must emit step_pid_closed_loop`);
    assert.ok(rust.includes('LEANUI_DCS_LOOPS'), `${key}: FerroUI Rust must emit LEANUI_DCS_LOOPS`);

    // 6. SVG Diagram
    const svg = renderDiagramSvg(graph, { mode: 'graph', theme: 'dark' });
    assert.ok(svg.svg.includes('<svg') && svg.svg.includes('DCS HMI'), `${key}: SVG diagram must render DCS HMI badge`);
  }
});
