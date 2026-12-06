import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { clonePreset, createDefaultSolution } from '@leanui/core';
import {
  defaultCodegenRegistry,
  generatePrototypeHtml
} from '../dist/index.js';

function resolveCmd(candidates) {
  for (const bin of candidates) {
    const res = spawnSync(bin, ['--version'], { encoding: 'utf8' });
    if (!res.error && res.status === 0) return bin;
  }
  return null;
}

function buildTortureGraph() {
  const g = clonePreset('cart');
  g.title = 'Quote "Dollar $x" [exit 1] %s%n {brace} </script> \\ Line';
  for (const n of g.nodes) {
    if (n.kind === 'heading' || n.kind === 'text' || n.kind === 'button') {
      n.label = 'Lbl "Q" $env %s {k} [cmd] <tag>';
    }
  }
  return g;
}

function listZipFilenames(zipBytes) {
  const buf = Buffer.from(zipBytes);
  const names = [];
  let i = 0;
  while (i + 30 <= buf.length) {
    // PK\x03\x04 local file header signature
    if (buf[i] === 0x50 && buf[i + 1] === 0x4b && buf[i + 2] === 0x03 && buf[i + 3] === 0x04) {
      const nameLen = buf.readUInt16LE(i + 26);
      const extraLen = buf.readUInt16LE(i + 28);
      const compSize = buf.readUInt32LE(i + 18);
      const name = buf.subarray(i + 30, i + 30 + nameLen).toString('utf8');
      names.push(name);
      i += 30 + nameLen + extraLen + compSize;
    } else {
      i += 1;
    }
  }
  return names;
}

test('All 44 targets survive torture-graph special characters without crashing (single + project)', () => {
  const torture = buildTortureGraph();
  const ids = defaultCodegenRegistry.listIds();
  assert.equal(ids.length, 45);

  for (const id of ids) {
    const opts = defaultCodegenRegistry.getDefaultOptions(id);
    const single = defaultCodegenRegistry.generateSingle(id, torture, opts);
    assert.ok(typeof single === 'string' && single.length > 50, `${id} single output failed on torture graph`);
    const proj = defaultCodegenRegistry.generateProject(id, torture, opts);
    assert.ok(Object.keys(proj).length >= 1, `${id} project output failed on torture graph`);
  }
});

test('All 44 targets include wired companion modules inside generateProjectZip (no dropped companions)', () => {
  const osGraph = clonePreset('os_hardware_mobile_studio');
  const ids = defaultCodegenRegistry.listIds();

  for (const id of ids) {
    const plugin = defaultCodegenRegistry.require(id);
    if (!plugin.supportsProjectZip) continue;
    const opts = defaultCodegenRegistry.getDefaultOptions(id);
    const projFiles = defaultCodegenRegistry.generateProject(id, osGraph, opts);
    const zipBytes = defaultCodegenRegistry.generateProjectZip(id, osGraph, opts);
    const zipNames = listZipFilenames(zipBytes);
    assert.ok(zipNames.length >= Object.keys(projFiles).length, `${id} project ZIP must contain all ${Object.keys(projFiles).length} project files (got ${zipNames.length})`);
    for (const rel of Object.keys(projFiles)) {
      assert.ok(
        zipNames.some((zn) => zn === rel || zn.endsWith(`/${rel}`)),
        `${id} project ZIP is missing companion/project file '${rel}'`
      );
    }
  }
});

test('Every optionsSchema choice across all 44 targets produces distinct output (zero silent no-ops)', () => {
  const cart = clonePreset('cart');
  const ids = defaultCodegenRegistry.listIds();

  for (const id of ids) {
    const plugin = defaultCodegenRegistry.require(id);
    const defaults = defaultCodegenRegistry.getDefaultOptions(id);
    for (const opt of plugin.optionsSchema || []) {
      if (opt.choices.length < 2) continue;
      // Artifact selector on Uno/Ferro only varies when in mvvm_xaml mode
      const baseOpts = { ...defaults };
      if (id === 'uno_reactor' && opt.key === 'artifact') baseOpts.mode = 'mvvm_xaml';
      if (id === 'ferroui' && opt.key === 'artifact') baseOpts.syntax = 'mvvm_xaml';

      const signatures = new Set();
      for (const ch of opt.choices) {
        const testOpts = { ...baseOpts, [opt.key]: ch.value };
        const single = defaultCodegenRegistry.generateSingle(id, cart, testOpts);
        const proj = defaultCodegenRegistry.generateProject(id, cart, testOpts);
        const sig = `${single}\n---FILES---\n${Object.entries(proj).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}:${v}`).join('\n')}`;
        signatures.add(sig);
      }
      assert.ok(
        signatures.size >= 2,
        `Target '${id}' option '${opt.key}' (${opt.choices.map((c) => c.value).join(', ')}) appears to be a silent no-op`
      );
    }
  }
});

test('generatePrototypeHtml emits valid non-double-stringified PROTO object and syntax-valid JS', () => {
  const sln = createDefaultSolution();
  const html = generatePrototypeHtml(sln);
  assert.ok(html.includes('const PROTO = {'), 'PROTO must be an embedded JSON object literal, not a double-stringified string');
  assert.ok(!html.includes('const PROTO = "{'), 'PROTO must NOT be double-stringified');

  const scriptMatch = /<script>([\s\S]*?)<\/script>/.exec(html);
  assert.ok(scriptMatch, 'Prototype HTML must contain an inline <script>');
  const tmp = mkdtempSync(join(tmpdir(), 'leanui-proto-'));
  try {
    const jsPath = join(tmp, 'proto.js');
    writeFileSync(jsPath, scriptMatch[1], 'utf8');
    execFileSync(process.execPath, ['--check', jsPath], { encoding: 'utf8' });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('Real host toolchains verify fixed Osprey Python flavor, Tcl injection safety, Vanilla JS ESM package.json, and Uno VB.NET project build', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'leanui-review-real-'));
  try {
    // 1. Osprey flavor='python' real compilation + execution (native_formal zero-boilerplate + runtime_boilerplate fallback)
    const pyBin = resolveCmd(['python3']);
    if (pyBin) {
      const pyCode = defaultCodegenRegistry.generateSingle('osprey', clonePreset('cart'), { flavor: 'python' });
      assert.ok(pyCode.includes('@dataclass'), 'Osprey Python flavor must emit real @dataclass');
      assert.ok(!pyCode.includes('def check_invariants('), 'native_formal eliminates Python runtime boilerplate');
      const pyPath = join(tmp, 'osprey_cart.py');
      writeFileSync(
        pyPath,
        pyCode +
          `\nst = initial_state()\nst2 = update(st, "add_one")\nassert st2.qty == st.qty + 1\nprint("OSPREY_PY_OK")\n`,
        'utf8'
      );
      const out = execFileSync(pyBin, [pyPath], { encoding: 'utf8' });
      assert.ok(out.includes('OSPREY_PY_OK'), `Osprey Python execution failed: ${out}`);
    }

    // 2. Tcl/Tk torture title (injection attempt `[exit 1]` & `$env` & `{brace}`) runs safely in host tclsh
    const tclBin = resolveCmd(['tclsh']);
    if (tclBin) {
      const torture = buildTortureGraph();
      const proj = defaultCodegenRegistry.generateProject('tcltk', torture);
      const tclDir = join(tmp, 'tcltk_torture');
      for (const [rel, content] of Object.entries(proj)) {
        const dest = join(tclDir, rel);
        mkdirSync(dirname(dest), { recursive: true });
        writeFileSync(dest, content, 'utf8');
      }
      const out = execFileSync(tclBin, [join(tclDir, 'tests/store_test.tcl')], { encoding: 'utf8' });
      assert.ok(out.includes('PASS:'), `Tcl torture store_test failed: ${out}`);
    }

    // 3. Vanilla JS ESM project runs `node --test` directly thanks to emitted package.json
    const vjsProj = defaultCodegenRegistry.generateProject('vanilla_js', clonePreset('cart'), { moduleFormat: 'esm' });
    assert.ok(vjsProj['package.json'] && vjsProj['package.json'].includes('"type": "module"'), 'Vanilla JS ESM must emit package.json with type=module');
    const vjsDir = join(tmp, 'vjs_esm');
    for (const [rel, content] of Object.entries(vjsProj)) {
      const dest = join(vjsDir, rel);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, content, 'utf8');
    }
    const cleanEnv = { ...process.env };
    delete cleanEnv.NODE_TEST_CONTEXT;
    const vjsOut = execFileSync(process.execPath, ['--test', join(vjsDir, 'test/store.test.mjs')], { cwd: vjsDir, env: cleanEnv, encoding: 'utf8' });
    assert.ok(vjsOut.includes('pass'), `Vanilla JS ESM node --test failed: ${vjsOut}`);

    // 4. Uno Platform 7 VB.NET project builds cleanly with real dotnet SDK (no BC30175 duplicate ViewModel, companions inside .vbproj dir)
    const dotnetBin = resolveCmd(['dotnet', '/Users/wieslawsoltes/.dotnet/dotnet']);
    if (dotnetBin) {
      const verRes = spawnSync(dotnetBin, ['--list-sdks'], { encoding: 'utf8' });
      const majorMatch = /(\d+)\.\d+\.\d+/.exec(verRes.stdout || '');
      const tfm = `net${majorMatch ? majorMatch[1] : '8'}.0`;

      const unoVbProj = defaultCodegenRegistry.generateProject('uno_reactor', clonePreset('os_hardware_mobile_studio'), { language: 'vbnet', mode: 'mvvm_xaml' });
      const unoDir = join(tmp, 'uno_vb');
      let vbprojPath = '';
      for (const [rel, content] of Object.entries(unoVbProj)) {
        const dest = join(unoDir, rel);
        mkdirSync(dirname(dest), { recursive: true });
        const patched = rel.endsWith('.vbproj')
          ? content.replace(/<TargetFramework>[^<]+<\/TargetFramework>/, `<TargetFramework>${tfm}</TargetFramework>`)
          : content;
        writeFileSync(dest, patched, 'utf8');
        if (rel.endsWith('.vbproj')) vbprojPath = dest;
      }
      assert.ok(vbprojPath, 'Uno VB.NET project must emit a .vbproj file');
      const buildRes = spawnSync(dotnetBin, ['build', vbprojPath, '--nologo', '-v', 'q'], { encoding: 'utf8' });
      assert.equal(buildRes.status, 0, `Uno VB.NET dotnet build failed:\n${buildRes.stdout}\n${buildRes.stderr}`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
