import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { clonePreset, createDefaultSolution, PRESETS } from '@leanui/core';
import { defaultCodegenRegistry } from '../dist/index.js';

function hasCmd(cmd) {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

test('Tcl/Tk (tcltk) target emits Ttk & Classic Tk apps, headless Tcl store, companions, ttk::notebook Solutions & 50 presets', () => {
  const cart = clonePreset('cart');
  const osGraph = clonePreset('os_hardware_mobile_studio');
  const uxGraph = clonePreset('framework_ux_studio');
  const dbGraph = clonePreset('custom_document_nosql_studio');

  // Aliases
  for (const alias of ['tcltk', 'tcl', 'tk', 'wish', 'ttk', 'tcl_tk']) {
    const p = defaultCodegenRegistry.get(alias);
    assert.ok(p && p.id === 'tcltk', `Alias '${alias}' must resolve to tcltk`);
  }

  // Default: Themed Ttk self-contained app
  const ttkApp = defaultCodegenRegistry.generateSingle('tcltk', cart);
  assert.ok(ttkApp.includes('package require Tk'));
  assert.ok(ttkApp.includes('ttk::frame'));
  assert.ok(ttkApp.includes('ttk::button'));
  assert.ok(ttkApp.includes('proc check_invariants'));
  assert.ok(ttkApp.includes('max(0, int('));

  // Classic Tk + Clam theme
  const classicApp = defaultCodegenRegistry.generateSingle('tcltk', cart, { widgetSet: 'classic' });
  assert.ok(classicApp.includes('button $base.actions.b_'));
  const clamApp = defaultCodegenRegistry.generateSingle('tcltk', cart, { widgetSet: 'ttk', theme: 'clam' });
  assert.ok(clamApp.includes('ttk::style theme use clam'));

  // Model-only & UI-only artifacts
  const modelOnly = defaultCodegenRegistry.generateSingle('tcltk', cart, { artifact: 'model' });
  assert.ok(modelOnly.includes('package require Tcl 8.5'));
  assert.ok(!modelOnly.includes('package require Tk'));
  const uiOnly = defaultCodegenRegistry.generateSingle('tcltk', cart, { artifact: 'ui' });
  assert.ok(uiOnly.includes('namespace eval ::LeanUI::CartCalculator::UI'));

  // Project scaffold + companion auto-sourcing
  const osProj = defaultCodegenRegistry.generateProject('tcltk', osGraph);
  assert.ok(osProj['lib/os_hardware_bridge.tcl']?.includes('TclOsBridge'));
  assert.ok(osProj['main.tcl']?.includes('source [file join $SCRIPT_DIR lib os_hardware_bridge.tcl]'));

  const uxProj = defaultCodegenRegistry.generateProject('tcltk', uxGraph);
  assert.ok(uxProj['lib/framework_ux.tcl']?.includes('classify_breakpoint'));
  const dbProj = defaultCodegenRegistry.generateProject('tcltk', dbGraph);
  assert.ok(dbProj['lib/leanui_features.tcl']?.includes('evaluate_atomic_math'));

  // Syntax highlighter
  const plugin = defaultCodegenRegistry.get('tcltk');
  const hl = plugin.highlightLine('ttk::button $base.btn -text "Add"');
  assert.ok(hl.includes('tok-type') && hl.includes('tok-str'));

  // Multi-screen Solution
  const sln = createDefaultSolution();
  const slnFiles = defaultCodegenRegistry.generateSolutionProject('tcltk', sln);
  assert.ok(slnFiles['main.tcl']?.includes('ttk::notebook .nb'));
  assert.ok(Object.keys(slnFiles).some((k) => k.startsWith('lib/stores/') && k.endsWith('_store.tcl')));
  assert.ok(Object.keys(slnFiles).some((k) => k.startsWith('specs/') && k.endsWith('.lean')));

  // All 50 presets
  for (const [key, g] of Object.entries(PRESETS)) {
    const out = defaultCodegenRegistry.generateSingle('tcltk', g);
    assert.ok(out.length > 200, `tcltk failed on preset '${key}'`);
  }
});

test('Real host tclsh executes generated Tcl/Tk store, tests/store_test.tcl & all 3 Tcl companion scripts', () => {
  if (!hasCmd('tclsh')) return;

  const cart = clonePreset('cart');
  const osGraph = clonePreset('os_hardware_mobile_studio');
  const uxGraph = clonePreset('framework_ux_studio');
  const dbGraph = clonePreset('custom_document_nosql_studio');
  const tmp = mkdtempSync(join(tmpdir(), 'leanui-tcltk-run-'));

  try {
    // 1. Write Cart project and run generated tests/store_test.tcl in real tclsh!
    const cartDir = join(tmp, 'cart');
    const cartProj = defaultCodegenRegistry.generateProject('tcltk', cart);
    for (const [rel, content] of Object.entries(cartProj)) {
      const full = join(cartDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, 'utf8');
    }
    const testOut = execFileSync('tclsh', [join(cartDir, 'tests/store_test.tcl')], { encoding: 'utf8' });
    assert.ok(testOut.includes('PASS:'), `Expected PASS from tclsh store_test.tcl, got: ${testOut}`);

    // 2. Execute live state/computed/dispatch/Nat-clamping assertions in real tclsh!
    const driver = join(cartDir, 'verify_live.tcl');
    writeFileSync(
      driver,
      [
        `source [file join ${JSON.stringify(cartDir)} lib store.tcl]`,
        `::LeanUI::CartCalculator::init`,
        `set p [::LeanUI::CartCalculator::get unitPrice]`,
        `set q0 [::LeanUI::CartCalculator::get qty]`,
        `set sub0 [::LeanUI::CartCalculator::get subtotal]`,
        `if {$sub0 != [expr {$p * $q0}]} { error "bad initial subtotal: $sub0" }`,
        `::LeanUI::CartCalculator::dispatch addOne`,
        `set q1 [::LeanUI::CartCalculator::get qty]`,
        `if {$q1 != [expr {$q0 + 1}]} { error "addOne failed: $q1" }`,
        `::LeanUI::CartCalculator::set_field qty -99`,
        `if {[::LeanUI::CartCalculator::get qty] != 0} { error "Nat clamp failed" }`,
        `if {![::LeanUI::CartCalculator::check_invariants]} { error "invariants failed" }`,
        `puts "TCLSH_OK:$p:$q1"`
      ].join('\n'),
      'utf8'
    );
    const liveOut = execFileSync('tclsh', [driver], { encoding: 'utf8' });
    assert.ok(liveOut.includes('TCLSH_OK:'), `Unexpected tclsh driver output: ${liveOut}`);

    // 3. Real-execute all 3 Tcl companion scripts in tclsh!
    const osProj = defaultCodegenRegistry.generateProject('tcltk', osGraph);
    const uxProj = defaultCodegenRegistry.generateProject('tcltk', uxGraph);
    const dbProj = defaultCodegenRegistry.generateProject('tcltk', dbGraph);
    const compScript = join(tmp, 'verify_companions.tcl');
    writeFileSync(join(tmp, 'os_hardware_bridge.tcl'), osProj['lib/os_hardware_bridge.tcl'], 'utf8');
    writeFileSync(join(tmp, 'framework_ux.tcl'), uxProj['lib/framework_ux.tcl'], 'utf8');
    writeFileSync(join(tmp, 'leanui_features.tcl'), dbProj['lib/leanui_features.tcl'], 'utf8');
    const uxNs = uxProj['lib/framework_ux.tcl'].match(/namespace eval (::LeanUI::\S+)/)?.[1];
    const dbNs = dbProj['lib/leanui_features.tcl'].match(/namespace eval (::LeanUI::\S+)/)?.[1];
    assert.ok(uxNs && dbNs, `Expected Tcl companion namespaces, got ux=${uxNs}, db=${dbNs}`);
    writeFileSync(
      compScript,
      [
        `source ${JSON.stringify(join(tmp, 'os_hardware_bridge.tcl'))}`,
        `source ${JSON.stringify(join(tmp, 'framework_ux.tcl'))}`,
        `source ${JSON.stringify(join(tmp, 'leanui_features.tcl'))}`,
        `set bp [${uxNs}::classify_breakpoint 480]`,
        `if {$bp ne "Compact"} { error "bad breakpoint: $bp" }`,
        `set m [${dbNs}::evaluate_atomic_math]`,
        `puts "COMPANIONS_OK:$bp:$m"`
      ].join('\n'),
      'utf8'
    );
    const compOut = execFileSync('tclsh', [compScript], { encoding: 'utf8' });
    assert.ok(compOut.includes('COMPANIONS_OK:Compact:'), `Companion tclsh execution failed: ${compOut}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
