import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_LIST, clonePreset, createDefaultSolution } from '@leanui/core';
import {
  ferroUiCodegenPlugin,
  generateFerroUIProject,
  generateFerroUIProjectZip,
  generateFerroUIRs,
  generateFerroUISolutionProject
} from '../dist/index.js';

test('@leanui/codegen-ferroui emits both rsx! and fluent builder Rust + Cargo projects & ZIPs', () => {
  for (const preset of PRESET_LIST) {
    const rsx = generateFerroUIRs(preset, { syntax: 'rsx' });
    assert.ok(rsx.includes('rsx! {'));
    assert.ok(rsx.includes('#[component(rerender)]'));

    const builder = generateFerroUIRs(preset, { syntax: 'builder' });
    assert.ok(builder.includes('scroll_viewer()'));
    assert.ok(!builder.includes('rsx! {'));
  }

  const ide = clonePreset('workspace_ide');
  const proj = generateFerroUIProject(ide, { syntax: 'rsx' });
  assert.ok(proj['Cargo.toml'].includes('ferroui-view = { version = "0.5.0"'));
  assert.ok(proj['specs/WorkspaceIDE.lean'].includes('theorem init_preserves_inv'));

  const sln = generateFerroUISolutionProject(createDefaultSolution(), { syntax: 'builder' });
  assert.ok(sln['src/screens/mod.rs'].includes('pub mod '));

  const zip = generateFerroUIProjectZip(ide, { syntax: 'builder' });
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(ferroUiCodegenPlugin.id, 'ferroui');
});
