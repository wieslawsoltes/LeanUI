import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_LIST, clonePreset, createDefaultSolution } from '@leanui/core';
import {
  ferroUiCodegenPlugin,
  generateFerroUIMvvmXamlBundle,
  generateFerroUIMvvmXamlProject,
  generateFerroUIMvvmXamlProjectZip,
  generateFerroUIMvvmXamlSolutionProject,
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

test('@leanui/codegen-ferroui emits FerroUI MVVM + Views + Compiled XAML across all presets, Cargo projects & ZIPs', () => {
  for (const preset of PRESET_LIST) {
    const bundle = generateFerroUIMvvmXamlBundle(preset);
    assert.ok(bundle.viewXaml.includes('<UserControl'));
    assert.ok(bundle.viewXaml.includes('x:CompileBindings="True"'));
    assert.ok(bundle.viewXaml.includes('{CompiledBinding proof_status_text}'));
    assert.ok(bundle.viewModelRs.includes('ViewModel'));
    assert.ok(bundle.viewModelRs.includes('pub fn reset_command(&mut self)'));
    assert.ok(bundle.viewRs.includes('include_str!("../../views/'));
  }

  const ide = clonePreset('workspace_ide');
  const mvvmProj = generateFerroUIMvvmXamlProject(ide);
  assert.ok(mvvmProj['Cargo.toml'].includes('ferroui-markup-xaml-loader'));
  assert.ok(mvvmProj['Cargo.toml'].includes('ferroui-reactiveui'));
  assert.ok(mvvmProj['views/WorkspaceIDEView.xaml'].includes('x:DataType="vm:WorkspaceIDEViewModel"'));
  assert.ok(mvvmProj['src/view_models/workspace_ide_view_model.rs'].includes('pub struct WorkspaceIDEViewModel'));
  assert.ok(mvvmProj['src/views/workspace_ide_view.rs'].includes('pub const XAML_SOURCE'));
  assert.ok(mvvmProj['specs/WorkspaceIDE.lean'].includes('theorem init_preserves_inv'));

  // Unified delegation & plugin
  const delegated = generateFerroUIProject(ide, { syntax: 'mvvm_xaml' });
  assert.ok('views/WorkspaceIDEView.xaml' in delegated);
  assert.equal(ferroUiCodegenPlugin.getFileName(ide, { syntax: 'mvvm_xaml', artifact: 'xaml' }), 'WorkspaceIDEView.xaml');
  assert.equal(
    ferroUiCodegenPlugin.getFileName(ide, { syntax: 'mvvm_xaml', artifact: 'viewmodel' }),
    'workspace_ide_view_model.rs'
  );

  const slnMvvm = generateFerroUIMvvmXamlSolutionProject(createDefaultSolution());
  assert.ok('views/AppShellView.xaml' in slnMvvm);
  assert.ok('src/view_models/app_shell_view_model.rs' in slnMvvm);
  assert.ok('src/views/app_shell_view.rs' in slnMvvm);

  const zip = generateFerroUIMvvmXamlProjectZip(ide);
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
});
