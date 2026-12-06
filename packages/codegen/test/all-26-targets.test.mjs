import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset, createDefaultSolution } from '@leanui/core';
import { defaultCodegenRegistry } from '../dist/index.js';

test('All 44 targets generate single files, option variants, syntax highlighting, projects, and Export-All ZIP', () => {
  const graph = clonePreset('cart');
  const groups = defaultCodegenRegistry.listByCategory();
  assert.equal(groups.length, 7, 'Should expose 7 platform categories (including TUI)');
  assert.equal(defaultCodegenRegistry.listIds().length, 44);

  // Verify alias resolution
  assert.equal(defaultCodegenRegistry.resolveId('tsx'), 'react');
  assert.equal(defaultCodegenRegistry.resolveId('vuejs'), 'vue');
  assert.equal(defaultCodegenRegistry.resolveId('ng'), 'angular');
  assert.equal(defaultCodegenRegistry.resolveId('svelte5'), 'svelte');
  assert.equal(defaultCodegenRegistry.resolveId('solidjs'), 'solid');
  assert.equal(defaultCodegenRegistry.resolveId('next'), 'nextjs');
  assert.equal(defaultCodegenRegistry.resolveId('js'), 'vanilla_js');
  assert.equal(defaultCodegenRegistry.resolveId('javascript'), 'vanilla_js');
  assert.equal(defaultCodegenRegistry.resolveId('uno'), 'uno_reactor');
  assert.equal(defaultCodegenRegistry.resolveId('ferro'), 'ferroui');
  assert.equal(defaultCodegenRegistry.resolveId('rn'), 'react_native');
  assert.equal(defaultCodegenRegistry.resolveId('dart'), 'flutter');
  assert.equal(defaultCodegenRegistry.resolveId('android'), 'android_java');
  assert.equal(defaultCodegenRegistry.resolveId('kotlin'), 'android_kotlin');
  assert.equal(defaultCodegenRegistry.resolveId('ios'), 'ios_uikit');
  assert.equal(defaultCodegenRegistry.resolveId('ios_swiftui'), 'swiftui');
  assert.equal(defaultCodegenRegistry.resolveId('wp8'), 'windows_phone');
  assert.equal(defaultCodegenRegistry.resolveId('as3'), 'flash');
  assert.equal(defaultCodegenRegistry.resolveId('asm'), 'win32_asm');
  assert.equal(defaultCodegenRegistry.resolveId('vbnet'), 'winforms');
  assert.equal(defaultCodegenRegistry.resolveId('visual_basic_6'), 'vb6');
  assert.equal(defaultCodegenRegistry.resolveId('pascal'), 'delphi');
  assert.equal(defaultCodegenRegistry.resolveId('fmx'), 'delphi');
  assert.equal(defaultCodegenRegistry.resolveId('tcl'), 'tcltk');
  assert.equal(defaultCodegenRegistry.resolveId('wish'), 'tcltk');
  assert.equal(defaultCodegenRegistry.resolveId('osp'), 'osprey');
  assert.equal(defaultCodegenRegistry.resolveId('ospreylang'), 'osprey');
  assert.equal(defaultCodegenRegistry.resolveId('curses'), 'ncurses');
  assert.equal(defaultCodegenRegistry.resolveId('rust_tui'), 'ratatui');
  assert.equal(defaultCodegenRegistry.resolveId('go_tui'), 'bubbletea');
  assert.equal(defaultCodegenRegistry.resolveId('cpp_tui'), 'ftxui');
  assert.equal(defaultCodegenRegistry.resolveId('python_tui'), 'textual');
  assert.equal(defaultCodegenRegistry.resolveId('gui_cs'), 'terminal_gui');
  assert.equal(defaultCodegenRegistry.resolveId('react_tui'), 'ink');

  // Exercise every target and every declared option choice
  for (const plugin of defaultCodegenRegistry.list()) {
    const baseCode = defaultCodegenRegistry.generateSingle(plugin.id, graph);
    assert.ok(baseCode.length > 80, `${plugin.id} base single output should be non-empty`);
    const highlighted = plugin.highlightLine(baseCode.split('\n')[0] || '');
    assert.equal(typeof highlighted, 'string');

    for (const opt of plugin.optionsSchema || []) {
      for (const ch of opt.choices) {
        const variant = defaultCodegenRegistry.generateSingle(plugin.id, graph, { [opt.key]: ch.value });
        assert.ok(variant.length > 50, `${plugin.id} (${opt.key}=${ch.value}) should emit valid code`);
      }
    }

    const projFiles = defaultCodegenRegistry.generateProject(plugin.id, graph);
    assert.ok(Object.keys(projFiles).length >= 1, `${plugin.id} should emit >= 1 project file`);
  }

  // Export-All bundle (Module scope)
  const { files, manifest } = defaultCodegenRegistry.generateExportAllFiles({ kind: 'graph', graph });
  assert.equal(manifest.length, 44);
  assert.ok(files['manifest.json']);
  assert.ok(files['README.md']);
  assert.ok(Object.keys(files).length > 100, 'Export-All across 44 targets should emit > 100 files');

  const allZip = defaultCodegenRegistry.generateExportAllZip({ kind: 'graph', graph });
  assert.equal(allZip[0], 0x50);
  assert.equal(allZip[1], 0x4b);

  // Export-All bundle (Solution scope — subset check for speed + coverage)
  const sln = createDefaultSolution();
  const slnZip = defaultCodegenRegistry.generateExportAllZip(
    { kind: 'solution', solution: sln },
    ['winui', 'wpf', 'winforms', 'maui', 'swiftui', 'qt', 'gtk', 'cobol', 'fortran', 'win32_asm']
  );
  assert.equal(slnZip[0], 0x50);
  assert.equal(slnZip[1], 0x4b);
});
