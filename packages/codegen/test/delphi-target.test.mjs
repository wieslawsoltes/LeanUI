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

test('Delphi / Object Pascal (delphi) target emits VCL, FMX, LCL units, .dfm/.fmx/.lfm, .dproj/.lpi, companions, Solutions & 50 presets', () => {
  const cart = clonePreset('cart');
  const osGraph = clonePreset('os_hardware_mobile_studio');
  const uxGraph = clonePreset('framework_ux_studio');
  const dbGraph = clonePreset('custom_document_nosql_studio');

  // Aliases
  for (const alias of ['delphi', 'pascal', 'object_pascal', 'vcl', 'fmx', 'firemonkey', 'lazarus', 'fpc']) {
    const p = defaultCodegenRegistry.get(alias);
    assert.ok(p && p.id === 'delphi', `Alias '${alias}' must resolve to delphi`);
  }

  // VCL default (Form unit, ViewModel, .dfm, .dpr)
  const vclUnit = defaultCodegenRegistry.generateSingle('delphi', cart);
  assert.ok(vclUnit.includes('unit uMainForm;'));
  assert.ok(vclUnit.includes('TMainForm = class(TForm)'));
  assert.ok(vclUnit.includes('{$R *.dfm}'));
  assert.ok(vclUnit.includes('Vcl.Forms'));

  const vclVm = defaultCodegenRegistry.generateSingle('delphi', cart, { artifact: 'viewmodel' });
  assert.ok(vclVm.includes('TChart') || vclVm.includes('TCartCalculatorViewModel = class(TObject)'));
  assert.ok(vclVm.includes('function CheckInvariants: Boolean;'));
  assert.ok(vclVm.includes('Max(0,'));

  const vclDfm = defaultCodegenRegistry.generateSingle('delphi', cart, { artifact: 'dfm' });
  assert.ok(vclDfm.includes('object MainForm: TMainForm'));
  assert.ok(vclDfm.includes('TButton'));
  assert.ok(vclDfm.includes('OnClick = btn'));

  const vclDpr = defaultCodegenRegistry.generateSingle('delphi', cart, { artifact: 'dpr' });
  assert.ok(vclDpr.includes('program CartCalculator;'));
  assert.ok(vclDpr.includes('Application.CreateForm(TMainForm, MainForm);'));

  // FMX FireMonkey
  const fmxUnit = defaultCodegenRegistry.generateSingle('delphi', cart, { framework: 'fmx' });
  assert.ok(fmxUnit.includes('FMX.Forms'));
  assert.ok(fmxUnit.includes('{$R *.fmx}'));
  const fmxForm = defaultCodegenRegistry.generateSingle('delphi', cart, { framework: 'fmx', artifact: 'dfm' });
  assert.ok(fmxForm.includes('Position.X ='));
  assert.ok(fmxForm.includes('Size.Width ='));

  // Lazarus / Free Pascal LCL
  const lclProj = defaultCodegenRegistry.generateProject('delphi', cart, { framework: 'lcl' });
  assert.ok(lclProj['CartCalculator.lpr']?.includes('Interfaces, Forms'));
  assert.ok(lclProj['CartCalculator.lpi']?.includes('<ProjectOptions>'));
  assert.ok(lclProj['src/uMainForm.lfm']?.includes('object MainForm: TMainForm'));

  // VCL Project + Companion wiring into .dpr and .dproj
  const osProj = defaultCodegenRegistry.generateProject('delphi', osGraph);
  assert.ok(osProj['src/uOsHardwareBridge.pas']?.includes('DelphiOsBridge'));
  assert.ok(osProj['src/uOsHardwareBridge.pas']?.includes('Vcl.Clipbrd'));
  assert.ok(osProj['OsHardwareMobileStudio.dpr']?.includes("uOsHardwareBridge in 'src\\uOsHardwareBridge.pas'"));
  assert.ok(osProj['OsHardwareMobileStudio.dproj']?.includes('<DCCReference Include="src\\uOsHardwareBridge.pas"/>'));

  const uxProj = defaultCodegenRegistry.generateProject('delphi', uxGraph);
  assert.ok(uxProj['src/uFrameworkUx.pas']?.includes('ClassifyBreakpoint'));
  const dbProj = defaultCodegenRegistry.generateProject('delphi', dbGraph);
  assert.ok(dbProj['src/uLeanUIFeatures.pas']?.includes('EvaluateAtomicMath'));

  // Real xmllint validation on generated .dproj and .lpi XML files when xmllint is installed
  if (hasCmd('xmllint')) {
    const tmp = mkdtempSync(join(tmpdir(), 'leanui-delphi-xml-'));
    try {
      const dprojPath = join(tmp, 'OsHardwareMobileStudio.dproj');
      writeFileSync(dprojPath, osProj['OsHardwareMobileStudio.dproj'], 'utf8');
      execFileSync('xmllint', ['--noout', dprojPath], { stdio: 'pipe' });

      const lpiPath = join(tmp, 'CartCalculator.lpi');
      writeFileSync(lpiPath, lclProj['CartCalculator.lpi'], 'utf8');
      execFileSync('xmllint', ['--noout', lpiPath], { stdio: 'pipe' });
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }

  // Syntax highlighter
  const plugin = defaultCodegenRegistry.get('delphi');
  const hl = plugin.highlightLine('  TMainForm = class(TForm)');
  assert.ok(hl.includes('tok-kw') && hl.includes('tok-type'));

  // Multi-screen Solution
  const sln = createDefaultSolution();
  const slnFiles = defaultCodegenRegistry.generateSolutionProject('delphi', sln);
  assert.ok(Object.keys(slnFiles).some((k) => k.endsWith('.dpr')));
  assert.ok(Object.keys(slnFiles).some((k) => k.endsWith('.dproj')));
  assert.ok(slnFiles['src/uMainForm.dfm']?.includes('TPageControl'));
  assert.ok(Object.keys(slnFiles).some((k) => k.startsWith('specs/') && k.endsWith('.lean')));

  // All 50 presets
  for (const [key, g] of Object.entries(PRESETS)) {
    const out = defaultCodegenRegistry.generateSingle('delphi', g);
    assert.ok(out.length > 200, `delphi failed on preset '${key}'`);
  }
});
