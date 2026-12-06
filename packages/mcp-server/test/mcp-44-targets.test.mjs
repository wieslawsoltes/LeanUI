import assert from 'node:assert/strict';
import test from 'node:test';
import { LeanUIMcpServer } from '../dist/index.js';

async function callTool(server, name, args = {}) {
  const res = await server.handleRequest({
    jsonrpc: '2.0',
    id: Math.floor(Math.random() * 100000),
    method: 'tools/call',
    params: { name, arguments: args }
  });
  assert.ok(!res.error, `MCP RPC error for ${name}: ${JSON.stringify(res.error)}`);
  const text = res.result?.content?.[0]?.text;
  assert.ok(text, `Missing MCP text payload for ${name}`);
  return { isError: Boolean(res.result?.isError), data: JSON.parse(text) };
}

test('MCP generate_code, build_solution_targets, and leanui_vcs_diff support all 44 registered targets + options', async () => {
  const server = new LeanUIMcpServer('cart');

  // 1. target="list" returns all 44 targets
  const listed = await callTool(server, 'generate_code', { target: 'list' });
  assert.equal(listed.isError, false);
  assert.equal(listed.data.targetCount, 45);

  // 2. Newly wired targets (single + project + options)
  const samples = [
    { target: 'vue', needle: '<script setup' },
    { target: 'angular', needle: '@Component' },
    { target: 'svelte', needle: '<script' },
    { target: 'solid', needle: 'createSignal' },
    { target: 'nextjs', needle: "'use client'" },
    { target: 'flutter', needle: 'package:flutter' },
    { target: 'delphi', needle: 'unit ' },
    { target: 'tcltk', needle: 'package require' },
    { target: 'ratatui', needle: 'ratatui' },
    { target: 'osprey', options: { flavor: 'python' }, needle: '@dataclass' },
    { target: 'winui', options: { language: 'vbnet', artifact: 'viewmodel' }, needle: 'Option Strict On' },
    { target: 'uno_reactor', options: { language: 'vbnet', mode: 'mvvm_xaml', artifact: 'viewmodel' }, needle: 'Option Strict On' }
  ];

  for (const s of samples) {
    const out = await callTool(server, 'generate_code', {
      target: s.target,
      ...(s.options ? { options: s.options } : {})
    });
    assert.equal(out.isError, false, `generate_code failed for ${s.target}: ${JSON.stringify(out.data)}`);
    assert.ok(
      String(out.data.code || '').includes(s.needle),
      `generate_code(${s.target}) missing expected marker '${s.needle}'`
    );
  }

  // 3. project=true returns complete multi-file scaffold
  const vueProj = await callTool(server, 'generate_code', { target: 'vue', project: true });
  assert.equal(vueProj.isError, false);
  assert.ok(vueProj.data.fileCount >= 5 && vueProj.data.files['package.json']);

  // 4. build_solution_targets supports any of the 44 registry targets
  const slnBuild = await callTool(server, 'build_solution_targets', {
    targets: ['lean', 'vue', 'flutter', 'delphi'],
    includeCode: false
  });
  assert.equal(slnBuild.isError, false);
  assert.ok(slnBuild.data.files.some((f) => f.target === 'vue'));
  assert.ok(slnBuild.data.files.some((f) => f.target === 'flutter'));
  assert.ok(slnBuild.data.files.some((f) => f.target === 'delphi'));

  // 5. leanui_vcs_diff supports any of the 45 targets
  const diffRes = await callTool(server, 'leanui_vcs_diff', { target: 'vue' });
  assert.equal(diffRes.isError, false);
  assert.ok(String(diffRes.data.codeDiff?.fileName || '').endsWith('.vue'));

  // 6. inspect_llvm_ir compiles, verifies SSA/CFG & runs optimization passes
  const llvmRes = await callTool(server, 'inspect_llvm_ir', {
    targetTriple: 'wasm32-unknown-unknown',
    optLevel: 'O2',
    vectorizeSimd: 'simd_4xi32',
    passes: ['verify', 'mem2reg', 'constprop', 'dce', 'simplifycfg']
  });
  assert.equal(llvmRes.isError, false);
  assert.equal(llvmRes.data.metrics.isValid, true);
  assert.ok(String(llvmRes.data.llvmIr).includes('wasm32-unknown-unknown'));
  assert.ok(String(llvmRes.data.cfgAscii).includes('Function @'));
});
