import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const CLI_BIN = resolve(import.meta.dirname, '../dist/index.js');

test('CLI --all --check --format json verifies all 49 built-in presets with 0 errors', () => {
  const out = execFileSync(process.execPath, [CLI_BIN, '--all', '--check', '--format', 'json'], {
    encoding: 'utf8'
  });
  const parsed = JSON.parse(out);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.mode, 'graphs');
  assert.equal(parsed.totalGraphs, 61);
  assert.equal(parsed.totalErrors, 0);
});

test('CLI --preset custom_logic --check --format json succeeds cleanly', () => {
  const out = execFileSync(process.execPath, [CLI_BIN, '--preset', 'custom_logic', '--check', '--format', 'json'], {
    encoding: 'utf8'
  });
  const parsed = JSON.parse(out);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.totalGraphs, 1);
  assert.equal(parsed.graphs[0].name, 'CustomLogicEngine');
});

test('CLI --default-solution --prototype writes connected multi-screen prototype HTML & returns JSON report', () => {
  const tmpDir = mkdtempSync(join(tmpdir(), 'leanui-cli-test-'));
  try {
    const protoPath = join(tmpDir, 'enterprise-prototype.html');
    const out = execFileSync(
      process.execPath,
      [CLI_BIN, '--default-solution', '--prototype', protoPath, '--format', 'json'],
      { encoding: 'utf8' }
    );
    const parsed = JSON.parse(out);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.mode, 'solution');
    assert.ok(parsed.totalModuleCount >= 14);
    assert.equal(parsed.errorCount, 0);
    assert.ok(existsSync(protoPath), 'Prototype HTML file should be created');
    const html = readFileSync(protoPath, 'utf8');
    assert.ok(html.includes('Connected LeanUI Prototype'));
    assert.ok(html.includes('data-vp="mobile"'));
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI --new-solution creates a structured .leanui-sln.json and --solution --check verifies it cleanly', () => {
  const tmpDir = mkdtempSync(join(tmpdir(), 'leanui-cli-sln-'));
  try {
    const slnPath = join(tmpDir, 'AcmeApp.leanui-sln.json');
    const createOut = execFileSync(
      process.execPath,
      [CLI_BIN, '--new-solution', 'mvvm_app', '--name', 'AcmeApp', '--out', slnPath, '--format', 'json'],
      { encoding: 'utf8' }
    );
    const created = JSON.parse(createOut);
    assert.equal(created.ok, true);
    assert.equal(created.solutionName, 'AcmeApp');
    assert.equal(created.projectCount, 3);
    assert.ok(existsSync(slnPath), 'Created solution JSON file should exist');

    const checkOut = execFileSync(
      process.execPath,
      [CLI_BIN, '--solution', slnPath, '--check', '--format', 'json'],
      { encoding: 'utf8' }
    );
    const checked = JSON.parse(checkOut);
    assert.equal(checked.ok, true);
    assert.equal(checked.solutionName, 'AcmeApp');
    assert.equal(checked.errorCount, 0);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI --uno-project, --ferro-project, and --react-project emit valid ZIP archives', () => {
  const tmpDir = mkdtempSync(join(tmpdir(), 'leanui-cli-zips-'));
  try {
    const unoZip = join(tmpDir, 'workspace-uno7.zip');
    const reactZip = join(tmpDir, 'workspace-react.zip');
    const ferroZip = join(tmpDir, 'workspace-ferro-builder.zip');
    const out = execFileSync(
      process.execPath,
      [
        CLI_BIN,
        '--preset',
        'workspace_ide',
        '--uno-project',
        unoZip,
        '--react-project',
        reactZip,
        '--ferro-project',
        ferroZip,
        '--ferro-syntax',
        'builder',
        '--format',
        'json'
      ],
      { encoding: 'utf8' }
    );
    const parsed = JSON.parse(out);
    assert.equal(parsed.ok, true);
    assert.ok(existsSync(unoZip), 'Uno 7 Reactor ZIP should exist');
    assert.ok(existsSync(reactZip), 'React project ZIP should exist');
    assert.ok(existsSync(ferroZip), 'FerroUI project ZIP should exist');
    for (const p of [unoZip, reactZip, ferroZip]) {
      const b = readFileSync(p);
      assert.equal(b[0], 0x50);
      assert.equal(b[1], 0x4b);
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI --uno-mode mvvm_xaml and --ferro-syntax mvvm_xaml emit Views, ViewModels, XAML & full project ZIPs', () => {
  const tmpDir = mkdtempSync(join(tmpdir(), 'leanui-cli-mvvm-'));
  try {
    const unoDir = join(tmpDir, 'uno-mvvm-files');
    const ferroDir = join(tmpDir, 'ferro-mvvm-files');
    const unoZip = join(tmpDir, 'workspace-uno-mvvm.zip');
    const ferroZip = join(tmpDir, 'workspace-ferro-mvvm.zip');

    const out = execFileSync(
      process.execPath,
      [
        CLI_BIN,
        '--preset',
        'workspace_ide',
        '--uno-mode',
        'mvvm_xaml',
        '--uno-dir',
        unoDir,
        '--uno-project',
        unoZip,
        '--ferro-syntax',
        'mvvm_xaml',
        '--ferro-dir',
        ferroDir,
        '--ferro-project',
        ferroZip,
        '--format',
        'json'
      ],
      { encoding: 'utf8' }
    );
    const parsed = JSON.parse(out);
    assert.equal(parsed.ok, true);
    assert.ok(existsSync(join(unoDir, 'WorkspaceIDEPage.xaml')));
    assert.ok(existsSync(join(unoDir, 'WorkspaceIDEViewModel.cs')));
    assert.ok(existsSync(join(unoDir, 'WorkspaceIDEPage.xaml.cs')));
    assert.ok(existsSync(join(ferroDir, 'WorkspaceIDEView.xaml')));
    assert.ok(existsSync(join(ferroDir, 'workspace_ide_view_model.rs')));
    assert.ok(existsSync(join(ferroDir, 'workspace_ide_view.rs')));
    for (const p of [unoZip, ferroZip]) {
      assert.ok(existsSync(p));
      const b = readFileSync(p);
      assert.equal(b[0], 0x50);
      assert.equal(b[1], 0x4b);
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CLI --list-targets, --targets all --export-all-zip, and --target-opt work across all 44 targets', () => {
  const listOut = execFileSync(process.execPath, [CLI_BIN, '--list-targets', '--format', 'json'], {
    encoding: 'utf8'
  });
  const listParsed = JSON.parse(listOut);
  assert.equal(listParsed.ok, true);
  assert.equal(listParsed.totalTargets, 45);

  const tmpDir = mkdtempSync(join(tmpdir(), 'leanui-cli-all26-'));
  try {
    const allZip = join(tmpDir, 'cart-all-26.zip');
    const winuiZip = join(tmpDir, 'cart-winui.zip');
    const out = execFileSync(
      process.execPath,
      [
        CLI_BIN,
        '--preset',
        'cart',
        '--targets',
        'all',
        '--target-opt',
        'qt.mode=widgets',
        '--target-opt',
        'win32_asm.assembler=nasm',
        '--winui-project',
        winuiZip,
        '--export-all-zip',
        allZip,
        '--format',
        'json'
      ],
      { encoding: 'utf8' }
    );
    const parsed = JSON.parse(out);
    assert.equal(parsed.ok, true);
    assert.ok(existsSync(allZip), 'Export-All ZIP should be created');
    assert.ok(existsSync(winuiZip), 'WinUI project ZIP should be created');
    for (const p of [allZip, winuiZip]) {
      const b = readFileSync(p);
      assert.equal(b[0], 0x50);
      assert.equal(b[1], 0x4b);
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});


test('CLI exports and imports native Figma (.fig) and Sketch (.sketch) binary files end-to-end', () => {
  const tmpDir = mkdtempSync(join(tmpdir(), 'leanui-cli-design-interop-'));
  try {
    const figOut = join(tmpDir, 'saas.fig');
    const sketchOut = join(tmpDir, 'saas.sketch');
    const reimportedSpec = join(tmpDir, 'reimported.leanui.json');
    const crossSketchOut = join(tmpDir, 'from-fig.sketch');

    const expOut = execFileSync(
      process.execPath,
      [
        CLI_BIN,
        '--preset',
        'vector_design_saas_studio',
        '--export-fig',
        figOut,
        '--export-sketch',
        sketchOut,
        '--format',
        'json'
      ],
      { encoding: 'utf8' }
    );
    const expParsed = JSON.parse(expOut);
    assert.equal(expParsed.ok, true);
    assert.ok(existsSync(figOut), 'Native .fig binary should be created');
    assert.ok(existsSync(sketchOut), 'Native .sketch archive should be created');
    assert.equal(readFileSync(figOut)[0], 0x50);
    assert.equal(readFileSync(sketchOut)[0], 0x50);

    const impFigOut = execFileSync(
      process.execPath,
      [
        CLI_BIN,
        '--import-figma',
        figOut,
        '--out',
        reimportedSpec,
        '--export-sketch',
        crossSketchOut,
        '--format',
        'json'
      ],
      { encoding: 'utf8' }
    );
    const impFigParsed = JSON.parse(impFigOut);
    assert.equal(impFigParsed.ok, true);
    assert.equal(impFigParsed.importDesign.detectedFormat, 'figma_fig');
    assert.ok(existsSync(reimportedSpec));
    assert.ok(existsSync(crossSketchOut));

    const impSketchOut = execFileSync(
      process.execPath,
      [CLI_BIN, '--import-sketch', sketchOut, '--check', '--format', 'json'],
      { encoding: 'utf8' }
    );
    const impSketchParsed = JSON.parse(impSketchOut);
    assert.equal(impSketchParsed.ok, true);
    assert.equal(impSketchParsed.importDesign.detectedFormat, 'sketch_archive');
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});
