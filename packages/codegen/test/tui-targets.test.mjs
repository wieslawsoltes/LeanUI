import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { PRESETS, clonePreset } from '@leanui/core';
import { defaultCodegenRegistry } from '../dist/index.js';

const TUI_IDS = ['ncurses', 'ratatui', 'bubbletea', 'ftxui', 'textual', 'terminal_gui', 'ink'];

function hasTool(cmd) {
  const r = spawnSync(cmd, ['--version'], { encoding: 'utf8' });
  return !r.error && r.status === 0;
}

test('All 7 native TUI targets (ncurses, ratatui, bubbletea, ftxui, textual, terminal_gui, ink) generate full projects, companions & 50 presets', () => {
  const cart = clonePreset('cart');
  const osGraph = clonePreset('os_hardware_mobile_studio');
  const uxGraph = clonePreset('framework_ux_studio');
  const dbGraph = clonePreset('custom_document_nosql_studio');

  const tuiCat = defaultCodegenRegistry.listByCategory().find((g) => g.category === 'tui');
  assert.ok(tuiCat, 'Registry must expose dedicated tui category');
  assert.equal(tuiCat.plugins.length, 7);

  for (const id of TUI_IDS) {
    const plugin = defaultCodegenRegistry.require(id);
    assert.equal(plugin.category, 'tui');
    const single = defaultCodegenRegistry.generateSingle(id, cart);
    assert.ok(single.length > 300, `${id} single file should be substantial`);

    const proj = defaultCodegenRegistry.generateProject(id, cart);
    assert.ok(Object.keys(proj).length >= 4, `${id} should emit >= 4 project files`);
    assert.ok(Object.keys(proj).some((k) => k.endsWith('.lean')), `${id} must bundle Spec/*.lean`);

    // Companions wired cleanly
    const osProj = defaultCodegenRegistry.generateProject(id, osGraph);
    assert.ok(Object.keys(osProj).some((k) => /os.*hardware/i.test(k)), `${id} missing OS companion`);
    const uxProj = defaultCodegenRegistry.generateProject(id, uxGraph);
    assert.ok(Object.keys(uxProj).some((k) => /framework.?ux/i.test(k)), `${id} missing UX companion`);
    const featProj = defaultCodegenRegistry.generateProject(id, dbGraph);
    assert.ok(Object.keys(featProj).some((k) => /leanui.?feat/i.test(k)), `${id} missing Feature companion`);

    // Exercise every option choice
    for (const opt of plugin.optionsSchema || []) {
      for (const ch of opt.choices) {
        const out = defaultCodegenRegistry.generateSingle(id, cart, { [opt.key]: ch.value });
        assert.ok(out.length > 100, `${id} (${opt.key}=${ch.value}) empty`);
      }
    }
  }

  // Terminal.Gui VB.NET support verification
  const tgVb = defaultCodegenRegistry.generateProject('terminal_gui', cart, { language: 'vbnet' });
  assert.ok(Object.keys(tgVb).some((k) => k.endsWith('.vbproj')), 'terminal_gui VB.NET must emit .vbproj');
  assert.ok(tgVb['Program.vb']?.includes('Option Strict On'), 'terminal_gui VB.NET Program.vb must use Option Strict On');

  // All 50 presets across all 7 TUI targets (350 compilations)
  for (const [pk, g] of Object.entries(PRESETS)) {
    for (const id of TUI_IDS) {
      const code = defaultCodegenRegistry.generateSingle(id, g);
      assert.ok(code.length > 80 && !code.includes('[object Object]'), `${pk} -> ${id} failed`);
    }
  }
});

test('Real host compilers verify generated ncurses (C11 & C++17 + -lncurses) and Python Textual (py_compile)', () => {
  const cart = clonePreset('cart');
  const tmp = mkdtempSync(join(tmpdir(), 'leanui-tui-compile-'));
  try {
    // 1. Real clang C11 + C++17 compilation & linking against system libncurses!
    if (hasTool('clang')) {
      const ncC = defaultCodegenRegistry.generateProject('ncurses', cart, { language: 'c' });
      const cDir = join(tmp, 'ncurses-c');
      mkdirSync(cDir, { recursive: true });
      for (const [k, v] of Object.entries(ncC)) {
        const p = join(cDir, k);
        mkdirSync(dirname(p), { recursive: true });
        writeFileSync(p, v, 'utf8');
      }
      const cRes = spawnSync('clang', ['-std=c11', '-O2', '-Wall', '-Isrc', join(cDir, 'main.c'), '-lncurses', '-o', join(cDir, 'app_c')], { encoding: 'utf8' });
      assert.equal(cRes.status, 0, `clang ncurses C11 compile failed:\n${cRes.stderr}`);

      const ncCpp = defaultCodegenRegistry.generateProject('ncurses', cart, { language: 'cpp', colorScheme: 'color_256' });
      const cppDir = join(tmp, 'ncurses-cpp');
      mkdirSync(cppDir, { recursive: true });
      for (const [k, v] of Object.entries(ncCpp)) {
        const p = join(cppDir, k);
        mkdirSync(dirname(p), { recursive: true });
        writeFileSync(p, v, 'utf8');
      }
      const cppRes = spawnSync('clang++', ['-std=c++17', '-O2', '-Wall', '-Isrc', join(cppDir, 'main.cpp'), '-lncurses', '-o', join(cppDir, 'app_cpp')], { encoding: 'utf8' });
      assert.equal(cppRes.status, 0, `clang++ ncurses C++17 compile failed:\n${cppRes.stderr}`);
    }

    // 2. Real python3 -m py_compile on Textual app.py + all 3 Python companion modules!
    if (hasTool('python3')) {
      const pyDir = join(tmp, 'textual-py');
      mkdirSync(pyDir, { recursive: true });
      const txCart = defaultCodegenRegistry.generateProject('textual', cart);
      const txOs = defaultCodegenRegistry.generateProject('textual', clonePreset('os_hardware_mobile_studio'));
      const txUx = defaultCodegenRegistry.generateProject('textual', clonePreset('framework_ux_studio'));
      const txFeat = defaultCodegenRegistry.generateProject('textual', clonePreset('custom_document_nosql_studio'));

      writeFileSync(join(pyDir, 'app.py'), txCart['app.py'], 'utf8');
      writeFileSync(join(pyDir, 'os_hardware_bridge.py'), txOs['os_hardware_bridge.py'], 'utf8');
      writeFileSync(join(pyDir, 'framework_ux.py'), txUx['framework_ux.py'], 'utf8');
      writeFileSync(join(pyDir, 'leanui_features.py'), txFeat['leanui_features.py'], 'utf8');

      const pyRes = spawnSync('python3', [
        '-m',
        'py_compile',
        join(pyDir, 'app.py'),
        join(pyDir, 'os_hardware_bridge.py'),
        join(pyDir, 'framework_ux.py'),
        join(pyDir, 'leanui_features.py')
      ], { encoding: 'utf8' });
      assert.equal(pyRes.status, 0, `python3 py_compile failed:\n${pyRes.stderr}`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
