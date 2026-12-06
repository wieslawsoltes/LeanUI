import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { clonePreset, createDefaultSolution, PRESETS } from '@leanui/core';
import { defaultCodegenRegistry } from '../dist/index.js';

test('Plain JavaScript / HTML (vanilla_js) target emits zero-dep ES2022/IIFE JS, HTML5, CSS, Web Components, Solutions & 50 presets', () => {
  const cart = clonePreset('cart');
  const osGraph = clonePreset('os_hardware_mobile_studio');
  const uxGraph = clonePreset('framework_ux_studio');
  const dbGraph = clonePreset('custom_document_nosql_studio');

  // Aliases
  for (const alias of ['vanilla_js', 'js', 'javascript', 'vanilla', 'plain_js', 'html_js', 'web_components']) {
    const p = defaultCodegenRegistry.get(alias);
    assert.ok(p && p.id === 'vanilla_js', `Alias '${alias}' must resolve to vanilla_js`);
  }

  // Default: ES2022 Module + Vanilla DOM
  const esmJs = defaultCodegenRegistry.generateSingle('vanilla_js', cart);
  assert.ok(esmJs.includes('export function createCartCalculatorStore'));
  assert.ok(esmJs.includes('checkInvariants'));
  assert.ok(esmJs.includes('Math.max(0,'));
  assert.ok(esmJs.includes("document.createElement('button')"));

  // Web Component (Shadow DOM + template + adoptedStyleSheets)
  const wcJs = defaultCodegenRegistry.generateSingle('vanilla_js', cart, { rendering: 'web_component' });
  assert.ok(wcJs.includes("attachShadow({ mode: 'open', delegatesFocus: true })"));
  assert.ok(wcJs.includes('adoptedStyleSheets'));
  assert.ok(wcJs.includes('customElements.define('));

  // Classic IIFE mode (file:// ready)
  const iifeJs = defaultCodegenRegistry.generateSingle('vanilla_js', cart, { moduleFormat: 'iife' });
  assert.ok(iifeJs.includes("'use strict';"));
  assert.ok(!/^\s*export\s+/m.test(iifeJs), 'IIFE JS must not contain top-level export keywords');

  // HTML & CSS artifacts (Modern Web Guidance dark-mode & color-scheme)
  const html = defaultCodegenRegistry.generateSingle('vanilla_js', cart, { artifact: 'html' });
  assert.ok(html.includes('<!DOCTYPE html>'));
  assert.ok(html.includes('<meta name="color-scheme" content="light dark">'));
  assert.ok(html.includes('<script type="module" src="./js/app.js"></script>'));

  const css = defaultCodegenRegistry.generateSingle('vanilla_js', cart, { artifact: 'css' });
  assert.ok(css.includes('color-scheme: light dark;'));
  assert.ok(css.includes('@media (prefers-color-scheme: dark)'));
  assert.ok(css.includes('light-dark('));

  // Project scaffold + companion wiring (ESM & IIFE)
  const osProjEsm = defaultCodegenRegistry.generateProject('vanilla_js', osGraph);
  assert.ok(osProjEsm['js/os-hardware-bridge.js']?.includes('WebOsHardwareBridge'));
  assert.ok(osProjEsm['js/app.js']?.includes("export * from './os-hardware-bridge.js';"));

  const osProjIife = defaultCodegenRegistry.generateProject('vanilla_js', osGraph, { moduleFormat: 'iife' });
  assert.ok(!/^\s*export\s+/m.test(osProjIife['js/os-hardware-bridge.js']));
  assert.ok(osProjIife['index.html']?.includes('<script defer src="./js/os-hardware-bridge.js"></script>'));

  const uxProj = defaultCodegenRegistry.generateProject('vanilla_js', uxGraph);
  assert.ok(uxProj['js/framework-ux.js']?.includes('classifyBreakpoint'));
  const dbProj = defaultCodegenRegistry.generateProject('vanilla_js', dbGraph);
  assert.ok(dbProj['js/leanui-features.js']?.includes('evaluateAtomicMath'));

  // Syntax highlighting
  const plugin = defaultCodegenRegistry.get('vanilla_js');
  const hl = plugin.highlightLine('export function createCartCalculatorStore(overrides = {}) {');
  assert.ok(hl.includes('tok-kw'));

  // Multi-screen Solution
  const sln = createDefaultSolution();
  const slnFiles = defaultCodegenRegistry.generateSolutionProject('vanilla_js', sln);
  assert.ok(slnFiles['index.html']?.includes('<meta name="color-scheme" content="light dark">'));
  assert.ok(slnFiles['js/app.js']?.includes('hashchange'));
  assert.ok(Object.keys(slnFiles).some((k) => k.startsWith('js/stores/') && k.endsWith('-store.js')));
  assert.ok(Object.keys(slnFiles).some((k) => k.startsWith('specs/') && k.endsWith('.lean')));

  // All 50 presets
  for (const [key, g] of Object.entries(PRESETS)) {
    const out = defaultCodegenRegistry.generateSingle('vanilla_js', g);
    assert.ok(out.length > 200, `vanilla_js failed on preset '${key}'`);
  }
});

test('Real Node.js syntax-checks (--check) and executes generated Plain JS store + test/store.test.mjs', async () => {
  const cart = clonePreset('cart');
  const osGraph = clonePreset('os_hardware_mobile_studio');
  const tmp = mkdtempSync(join(tmpdir(), 'leanui-vanilla-js-'));

  try {
    // 1. Write ESM project + package.json { type: "module" } and check every .js file + run generated node:test suite!
    const esmDir = join(tmp, 'esm-cart');
    const esmFiles = defaultCodegenRegistry.generateProject('vanilla_js', cart, { moduleFormat: 'esm', rendering: 'web_component' });
    writeFileSync(join(tmp, 'package.json'), JSON.stringify({ type: 'module' }));
    mkdirSync(esmDir, { recursive: true });
    for (const [rel, content] of Object.entries(esmFiles)) {
      const full = join(esmDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, 'utf8');
    }
    for (const rel of Object.keys(esmFiles)) {
      if (rel.endsWith('.js') || rel.endsWith('.mjs')) {
        execFileSync(process.execPath, ['--check', join(esmDir, rel)], { stdio: 'pipe' });
      }
    }
    // Real-execute the generated test/store.test.mjs!
    execFileSync(process.execPath, ['--test', join(esmDir, 'test/store.test.mjs')], { stdio: 'pipe' });

    // Real-import the generated ESM store and verify live state + computed + Nat clamping + invariants!
    const mod = await import(pathToFileURL(join(esmDir, 'js/store.js')).href);
    const store = mod.createCartCalculatorStore();
    assert.equal(store.checkInvariants(), true);
    const s0 = store.getState();
    assert.equal(s0.subtotal, s0.unitPrice * s0.qty);
    store.dispatch('addOne');
    const s1 = store.getState();
    assert.equal(s1.qty, s0.qty + 1);
    assert.equal(s1.subtotal, s1.unitPrice * s1.qty);
    store.setField('qty', -42); // Nat clamping must clamp to 0!
    assert.equal(store.getState().qty, 0);
    assert.equal(store.checkInvariants(), true);

    // 2. Write OS/Hardware ESM & IIFE projects and verify EVERY companion .js file passes node --check!
    const osEsmDir = join(tmp, 'esm-os');
    const osEsmFiles = defaultCodegenRegistry.generateProject('vanilla_js', osGraph, { moduleFormat: 'esm' });
    for (const [rel, content] of Object.entries(osEsmFiles)) {
      const full = join(osEsmDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, 'utf8');
      if (rel.endsWith('.js') || rel.endsWith('.mjs')) {
        execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
      }
    }

    const osIifeDir = join(tmp, 'iife-os');
    mkdirSync(osIifeDir, { recursive: true });
    writeFileSync(join(osIifeDir, 'package.json'), JSON.stringify({ type: 'commonjs' }));
    const osIifeFiles = defaultCodegenRegistry.generateProject('vanilla_js', osGraph, { moduleFormat: 'iife' });
    for (const [rel, content] of Object.entries(osIifeFiles)) {
      const full = join(osIifeDir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, 'utf8');
      if (rel.endsWith('.js')) {
        execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
      }
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
