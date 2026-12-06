import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { PRESETS, clonePreset, createDefaultSolution } from '@leanui/core';
import { defaultCodegenRegistry } from '../dist/index.js';

const DOTNET_TARGETS = ['winui', 'wpf', 'winforms', 'maui', 'uno_reactor', 'windows_phone'];

function resolveDotnetBin() {
  for (const candidate of ['dotnet', '/Users/wieslawsoltes/.dotnet/dotnet', '/usr/local/share/dotnet/dotnet']) {
    const res = spawnSync(candidate, ['--version'], { encoding: 'utf8' });
    if (!res.error && res.status === 0) return candidate;
  }
  return null;
}

test('All 6 .NET targets support VB.NET alongside C# (single-file, .vbproj, .vb companions, highlighting & Solutions)', () => {
  const cart = clonePreset('cart');
  const osGraph = clonePreset('os_hardware_mobile_studio');
  const uxGraph = clonePreset('framework_ux_studio');
  const dbGraph = clonePreset('custom_document_nosql_studio');
  const sln = createDefaultSolution();

  for (const tid of DOTNET_TARGETS) {
    const plugin = defaultCodegenRegistry.require(tid);
    const langOpt = (plugin.optionsSchema || []).find((o) => o.key === 'language');
    assert.ok(langOpt, `${tid} must declare a language option in optionsSchema`);
    assert.ok(
      langOpt.choices.some((c) => c.value === 'csharp') && langOpt.choices.some((c) => c.value === 'vbnet'),
      `${tid} language option must include both csharp and vbnet`
    );

    // ViewModel single-file VB.NET preview
    const vmOpts = tid === 'uno_reactor' ? { language: 'vbnet', mode: 'mvvm_xaml', artifact: 'viewmodel' } : { language: 'vbnet', artifact: 'viewmodel' };
    const vmCode = defaultCodegenRegistry.generateSingle(tid, cart, vmOpts);
    assert.ok(vmCode.includes('Option Strict On'), `${tid} VB.NET ViewModel must include Option Strict On`);
    assert.ok(vmCode.includes('Implements INotifyPropertyChanged'), `${tid} VB.NET ViewModel must implement INotifyPropertyChanged`);
    assert.ok(vmCode.includes('Math.Max(0,'), `${tid} VB.NET ViewModel must enforce Nat floor clamping`);
    assert.ok(plugin.getFileName(cart, vmOpts).endsWith('.vb'), `${tid} getFileName in VB.NET mode must end with .vb`);

    const hl = plugin.highlightLine('Public Property Qty As Integer = 2', vmOpts);
    assert.ok(hl.includes('tok-kw') && hl.includes('tok-type'), `${tid} VB.NET line highlighter must wrap VB keywords & types`);

    // Full VB.NET project scaffold
    const proj = defaultCodegenRegistry.generateProject(tid, cart, { language: 'vbnet' });
    const keys = Object.keys(proj);
    assert.ok(keys.some((k) => k.endsWith('.vbproj')), `${tid} VB.NET project must emit a .vbproj (${keys.join(', ')})`);
    assert.ok(keys.some((k) => k.endsWith('.vb')), `${tid} VB.NET project must emit .vb source files`);
    assert.ok(keys.some((k) => k.endsWith('.lean')), `${tid} VB.NET project must bundle Spec/*.lean`);

    // VB.NET companion modules (.vb)
    const findFile = (files, suffix) => {
      const k = Object.keys(files).find((key) => key === suffix || key.endsWith(`/${suffix}`));
      return k ? files[k] : undefined;
    };
    const osProj = defaultCodegenRegistry.generateProject(tid, osGraph, { language: 'vbnet' });
    assert.ok(findFile(osProj, 'OsHardwareBridge.vb'), `${tid} VB.NET project must emit OsHardwareBridge.vb`);
    const uxProj = defaultCodegenRegistry.generateProject(tid, uxGraph, { language: 'vbnet' });
    assert.ok(findFile(uxProj, 'FrameworkUx.vb'), `${tid} VB.NET project must emit FrameworkUx.vb`);
    const dbProj = defaultCodegenRegistry.generateProject(tid, dbGraph, { language: 'vbnet' });
    assert.ok(findFile(dbProj, 'LeanUIFeatures.vb'), `${tid} VB.NET project must emit LeanUIFeatures.vb`);

    // Multi-screen Solution in VB.NET
    const slnFiles = defaultCodegenRegistry.generateSolutionProject(tid, sln, { language: 'vbnet' });
    assert.ok(Object.keys(slnFiles).some((k) => k.endsWith('.vbproj')), `${tid} VB.NET Solution must include .vbproj`);
  }
});

test('Real dotnet SDK compiles & executes generated Option-Strict VB.NET ViewModel + all 3 companion modules', () => {
  const dotnetBin = resolveDotnetBin();
  if (!dotnetBin) return; // Skip cleanly on runners without .NET SDK

  const verRes = spawnSync(dotnetBin, ['--list-sdks'], { encoding: 'utf8' });
  const majorMatch = /(\d+)\.\d+\.\d+/.exec(verRes.stdout || '');
  const tfm = `net${majorMatch ? majorMatch[1] : '8'}.0`;

  const tmp = mkdtempSync(join(tmpdir(), 'leanui-vbnet-real-'));
  try {
    const cart = clonePreset('cart');
    const vm = defaultCodegenRegistry.generateSingle('winforms', cart, { language: 'vbnet', artifact: 'viewmodel' });
    const osProj = defaultCodegenRegistry.generateProject('uno_reactor', clonePreset('os_hardware_mobile_studio'), { language: 'vbnet' });
    const uxProj = defaultCodegenRegistry.generateProject('uno_reactor', clonePreset('framework_ux_studio'), { language: 'vbnet' });
    const dbProj = defaultCodegenRegistry.generateProject('uno_reactor', clonePreset('custom_document_nosql_studio'), { language: 'vbnet' });

    writeFileSync(
      join(tmp, 'LeanUiVbVerify.vbproj'),
      `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>${tfm}</TargetFramework>
    <RootNamespace></RootNamespace>
    <OptionStrict>On</OptionStrict>
    <OptionExplicit>On</OptionExplicit>
  </PropertyGroup>
</Project>
`
    );
    const findFile = (files, suffix) => {
      const k = Object.keys(files).find((key) => key === suffix || key.endsWith(`/${suffix}`));
      return k ? files[k] : undefined;
    };
    writeFileSync(join(tmp, 'CartCalculatorViewModel.vb'), vm);
    writeFileSync(join(tmp, 'OsHardwareBridge.vb'), findFile(osProj, 'OsHardwareBridge.vb'));
    writeFileSync(join(tmp, 'FrameworkUx.vb'), findFile(uxProj, 'FrameworkUx.vb'));
    writeFileSync(join(tmp, 'LeanUIFeatures.vb'), findFile(dbProj, 'LeanUIFeatures.vb'));
    writeFileSync(
      join(tmp, 'Program.vb'),
      `Option Strict On
Option Explicit On
Imports System
Imports CartCalculatorWinForms

Module Program
    Sub Main()
        Dim vm As New CartCalculatorViewModel()
        If vm.Subtotal <> 50 Then Throw New Exception("Expected init subtotal 50")
        vm.AddOne()
        If vm.Subtotal <> 75 Then Throw New Exception("Expected subtotal 75 after AddOne")
        vm.RemoveOne()
        vm.RemoveOne()
        vm.RemoveOne()
        vm.RemoveOne()
        If vm.Qty <> 0 OrElse vm.Subtotal <> 0 OrElse Not vm.AllInvariantsHold Then
            Throw New Exception("Nat floor clamping or invariant check failed")
        End If
        Console.WriteLine("VBNET_VERIFIED_OK")
    End Sub
End Module
`
    );

    const runRes = spawnSync(dotnetBin, ['run', '--project', tmp], { encoding: 'utf8' });
    assert.equal(runRes.status, 0, `dotnet run failed:\n${runRes.stdout}\n${runRes.stderr}`);
    assert.ok(runRes.stdout.includes('VBNET_VERIFIED_OK'), `Unexpected dotnet output: ${runRes.stdout}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('Visual Basic 6.0 (vb6) target emits authentic .vbp/.frm/.cls/.bas, companion wiring, Solution & all 50 presets', () => {
  const cart = clonePreset('cart');
  const sln = createDefaultSolution();
  assert.equal(defaultCodegenRegistry.resolveId('visual_basic_6'), 'vb6');
  assert.equal(defaultCodegenRegistry.resolveId('vbclassic'), 'vb6');

  // All 4 artifact views
  const frm = defaultCodegenRegistry.generateSingle('vb6', cart, { artifact: 'form' });
  assert.ok(frm.startsWith('VERSION 5.00'));
  assert.ok(frm.includes('Begin VB.Form frmCartCalculator'));
  assert.ok(frm.includes('Attribute VB_Name = "frmCartCalculator"'));
  assert.ok(frm.includes('Option Explicit'));

  const cls = defaultCodegenRegistry.generateSingle('vb6', cart, { artifact: 'class' });
  assert.ok(cls.startsWith('VERSION 1.0 CLASS'));
  assert.ok(cls.includes('Attribute VB_Name = "clsCartCalculatorViewModel"'));
  assert.ok(cls.includes('Public Event StateChanged()'));
  assert.ok(cls.includes('Public Function CheckInvariants() As Boolean'));

  const mod = defaultCodegenRegistry.generateSingle('vb6', cart, { artifact: 'module', architecture: 'form_module' });
  assert.ok(mod.includes('Attribute VB_Name = "modCartCalculator"'));
  assert.ok(mod.includes('Public Sub Main()'));

  const allCombined = defaultCodegenRegistry.generateSingle('vb6', cart, { artifact: 'all' });
  assert.ok(allCombined.includes('VERSION 5.00') && allCombined.includes('VERSION 1.0 CLASS'));

  // Project layout + P-Code option
  const projPcode = defaultCodegenRegistry.generateProject('vb6', cart, { compileTarget: 'pcode' });
  assert.ok(projPcode['CartCalculator.vbp'].includes('CompilationType=-1'));
  assert.ok(projPcode['CartCalculatorForm.frm']);
  assert.ok(projPcode['CartCalculatorViewModel.cls']);
  assert.ok(projPcode['modCartCalculator.bas']);
  assert.ok(projPcode['build.bat'].includes('/make CartCalculator.vbp'));
  assert.ok(projPcode['Spec/CartCalculator.lean']);

  // Companion wiring inside .vbp
  const osProj = defaultCodegenRegistry.generateProject('vb6', clonePreset('os_hardware_mobile_studio'));
  assert.ok(osProj['modOsHardware.bas'], 'VB6 OS project must emit modOsHardware.bas');
  const osVbpKey = Object.keys(osProj).find((k) => k.endsWith('.vbp'));
  assert.ok(osVbpKey && osProj[osVbpKey].includes('Module=modOsHardware; modOsHardware.bas'), 'VB6 .vbp must register modOsHardware.bas');

  const uxProj = defaultCodegenRegistry.generateProject('vb6', clonePreset('framework_ux_studio'));
  assert.ok(uxProj['modFrameworkUx.bas'], 'VB6 UX project must emit modFrameworkUx.bas');

  // Multi-form Solution
  const slnFiles = defaultCodegenRegistry.generateSolutionProject('vb6', sln);
  assert.ok(slnFiles['frmMain.frm'], 'VB6 Solution must emit frmMain.frm navigation hub');
  assert.ok(Object.keys(slnFiles).some((k) => k.endsWith('.vbp')), 'VB6 Solution must emit a .vbp project file');

  // Every one of all 50 presets compiles cleanly to VB6
  for (const [key, g] of Object.entries(PRESETS)) {
    const out = defaultCodegenRegistry.generateSingle('vb6', g);
    assert.ok(out.includes('VERSION 5.00') && out.includes('Option Explicit'), `VB6 failed on preset ${key}`);
  }
});
