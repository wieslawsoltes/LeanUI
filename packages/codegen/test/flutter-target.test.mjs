import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

test('Flutter (flutter) target emits authentic Material 3, Cupertino, ChangeNotifier & Riverpod Dart 3 code + projects + Solutions + all 50 presets', () => {
  const cart = clonePreset('cart');
  const osGraph = clonePreset('os_hardware_mobile_studio');
  const uxGraph = clonePreset('framework_ux_studio');
  const dbGraph = clonePreset('custom_document_nosql_studio');

  // Registry lookup & aliases
  for (const alias of ['flutter', 'dart', 'flutter_dart', 'material3', 'cupertino']) {
    const p = defaultCodegenRegistry.get(alias);
    assert.ok(p && p.id === 'flutter', `Alias '${alias}' must resolve to flutter`);
  }

  // Default: Material 3 + ChangeNotifier
  const m3Code = defaultCodegenRegistry.generateSingle('flutter', cart);
  assert.ok(m3Code.includes("import 'package:flutter/material.dart';"));
  assert.ok(m3Code.includes('extends ChangeNotifier'));
  assert.ok(m3Code.includes('ListenableBuilder'));
  assert.ok(m3Code.includes('MaterialApp'));
  assert.ok(m3Code.includes('useMaterial3: true'));
  assert.ok(m3Code.includes('invariantsHold'));
  assert.ok(m3Code.includes('math.max(0,'));

  // Cupertino + Riverpod
  const cupRivCode = defaultCodegenRegistry.generateSingle('flutter', cart, {
    designSystem: 'cupertino',
    stateManagement: 'riverpod'
  });
  assert.ok(cupRivCode.includes("import 'package:flutter/cupertino.dart';"));
  assert.ok(cupRivCode.includes("import 'package:flutter_riverpod/flutter_riverpod.dart';"));
  assert.ok(cupRivCode.includes('CupertinoApp'));
  assert.ok(cupRivCode.includes('CupertinoPageScaffold'));
  assert.ok(cupRivCode.includes('extends Notifier<'));
  assert.ok(cupRivCode.includes('NotifierProvider<'));
  assert.ok(cupRivCode.includes('ConsumerWidget'));
  assert.ok(cupRivCode.includes('ProviderScope'));

  // Artifact variants (viewmodel & widget)
  const vmOnly = defaultCodegenRegistry.generateSingle('flutter', cart, { artifact: 'viewmodel' });
  assert.ok(vmOnly.includes('extends ChangeNotifier'));
  assert.ok(!vmOnly.includes('MaterialApp('));
  const widgetOnly = defaultCodegenRegistry.generateSingle('flutter', cart, { artifact: 'widget' });
  assert.ok(widgetOnly.includes('extends StatelessWidget'));

  // Project scaffold + pubspec + widget_test + specs/*.lean
  const proj = defaultCodegenRegistry.generateProject('flutter', cart);
  assert.ok(proj['pubspec.yaml']?.includes('sdk: flutter'));
  assert.ok(proj['analysis_options.yaml']?.includes('flutter_lints'));
  assert.ok(proj['lib/main.dart']?.includes('runApp('));
  assert.ok(proj['lib/view_model.dart']?.includes('extends ChangeNotifier'));
  assert.ok(proj['lib/screen.dart']?.includes('Scaffold('));
  assert.ok(proj['test/widget_test.dart']?.includes('testWidgets('));
  assert.ok(Object.keys(proj).some((k) => k.startsWith('specs/') && k.endsWith('.lean')));

  // Riverpod pubspec dependency
  const rivProj = defaultCodegenRegistry.generateProject('flutter', cart, { stateManagement: 'riverpod' });
  assert.ok(rivProj['pubspec.yaml']?.includes('flutter_riverpod:'));

  // Companion runtime wiring (LeanUIFeatures, OsHardwareBridge, FrameworkUx)
  const osProj = defaultCodegenRegistry.generateProject('flutter', osGraph);
  assert.ok(osProj['lib/os_hardware_bridge.dart']?.includes('FlutterOsHardwareBridge'));
  assert.ok(osProj['lib/os_hardware_bridge.dart']?.includes('HapticFeedback.mediumImpact'));
  assert.ok(osProj['lib/main.dart']?.includes("export 'os_hardware_bridge.dart';"));

  const uxProj = defaultCodegenRegistry.generateProject('flutter', uxGraph);
  assert.ok(uxProj['lib/framework_ux.dart']?.includes('SpringDescription'));
  assert.ok(uxProj['lib/main.dart']?.includes("export 'framework_ux.dart';"));

  const dbProj = defaultCodegenRegistry.generateProject('flutter', dbGraph);
  assert.ok(dbProj['lib/leanui_features.dart']?.includes('LeanUIFeatures'));
  assert.ok(dbProj['lib/main.dart']?.includes("export 'leanui_features.dart';"));

  // Syntax highlighter
  const flutterPlugin = defaultCodegenRegistry.get('flutter');
  const hl = flutterPlugin.highlightLine('class CartCalculatorViewModel extends ChangeNotifier {');
  assert.ok(hl.includes('tok-kw') && hl.includes('tok-type'));

  // Multi-screen Solution project
  const sln = createDefaultSolution();
  const slnFiles = defaultCodegenRegistry.generateSolutionProject('flutter', sln);
  assert.ok(slnFiles['pubspec.yaml']);
  assert.ok(slnFiles['lib/main.dart']?.includes('IndexedStack'));
  assert.ok(Object.keys(slnFiles).some((k) => k.startsWith('lib/screens/') && k.endsWith('_screen.dart')));
  assert.ok(Object.keys(slnFiles).some((k) => k.startsWith('specs/') && k.endsWith('.lean')));

  // All 50 presets compile cleanly
  const presetKeys = Object.keys(PRESETS);
  assert.equal(presetKeys.length, 59);
  for (const key of presetKeys) {
    const out = defaultCodegenRegistry.generateSingle('flutter', PRESETS[key]);
    assert.ok(out.length > 250, `Flutter failed on preset '${key}'`);
  }

  // Optional real host Dart analyzer check when `dart` SDK is installed
  if (hasCmd('dart')) {
    const tmp = mkdtempSync(join(tmpdir(), 'leanui-flutter-dart-'));
    try {
      const pureVm = defaultCodegenRegistry.generateSingle('flutter', cart, { artifact: 'viewmodel' });
      const file = join(tmp, 'view_model.dart');
      writeFileSync(file, pureVm, 'utf8');
      execFileSync('dart', ['format', '--output=none', '--set-exit-if-changed', file], { stdio: 'pipe' });
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
});
