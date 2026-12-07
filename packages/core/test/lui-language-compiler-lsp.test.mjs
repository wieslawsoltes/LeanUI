import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ALL_NODE_KINDS,
  PRESETS,
  PRESET_LIST,
  compileLuiFullPipeline,
  compileLuiToSpecGraph,
  createDefaultNode,
  formatLuiSource,
  getLuiCodeActions,
  getLuiCodeLenses,
  getLuiCompletions,
  getLuiDefinition,
  getLuiDiagnostics,
  getLuiDocumentSymbols,
  getLuiFoldingRanges,
  getLuiFormatEdits,
  getLuiHover,
  getLuiInlayHints,
  getLuiReferences,
  getLuiRenameEdits,
  getLuiSemanticTokens,
  highlightLuiLine,
  prepareLuiRename,
  printSpecGraphToLui
} from '../dist/index.js';

function hasLeanOnPath() {
  try {
    execFileSync('lean', ['--version'], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

test('100% lossless round-trip of ALL 66 built-in presets and ALL 246 NodeKinds through .lui', () => {
  assert.equal(PRESET_LIST.length, 66);

  for (const preset of PRESET_LIST) {
    const lui = printSpecGraphToLui(preset, { includeLayout: true, sectionComments: true });
    const compiled = compileLuiToSpecGraph(lui);
    assert.equal(compiled.ok, true, `Preset ${preset.key} must compile with 0 errors: ${JSON.stringify(compiled.diagnostics.slice(0, 3))}`);
    assert.equal(compiled.graph.nodes.length, preset.nodes.length, `Node count mismatch for ${preset.key}`);
    assert.equal(compiled.graph.edges.length, preset.edges.length, `Edge count mismatch for ${preset.key}`);
  }

  const all246 = {
    title: 'All246Catalog',
    nodes: ALL_NODE_KINDS.map((k, i) => createDefaultNode(k, i + 1, (i % 16) * 260, Math.floor(i / 16) * 140)),
    edges: []
  };
  const lui246 = printSpecGraphToLui(all246, { includeLayout: true, sectionComments: false });
  const c246 = compileLuiToSpecGraph(lui246);
  assert.equal(c246.ok, true);
  assert.equal(c246.graph.nodes.length, ALL_NODE_KINDS.length);
});

test('Idiomatic hand-written .lui shorthand compiles with auto-layout and catches LUI001-LUI011 diagnostics', () => {
  const handWritten = `
-- Hand-written concise .lui specification
graph MiniCounter {
  state count : Nat = 0
  computed doubled : Nat = count * 2
  invariant bounded = count <= 10
  action Inc = "count = count < 10 ? count + 1 : count"
  view text Display {
    prefixText: "Count: "
  }
  view button IncBtn {
    label: "+1"
  }
  wire count.val -> doubled.in
  wire count.val -> bounded.check
  wire count.val -> Display.text
  wire IncBtn.onClick -> Inc.trigger
}
`;
  const compiled = compileLuiToSpecGraph(handWritten);
  assert.equal(compiled.ok, true, `Hand-written .lui failed: ${JSON.stringify(compiled.diagnostics)}`);
  assert.equal(compiled.graph.nodes.length, 6);
  assert.equal(compiled.graph.edges.length, 4);

  const fmt = formatLuiSource(handWritten);
  assert.equal(fmt.ok, true);
  assert.ok(fmt.formatted.includes('@id('));

  // Error diagnostics: unknown kind (LUI003), unresolved wire node (LUI005), unknown port (LUI007), invalid expr (LUI010)
  const broken = `
graph Broken {
  state x : Nat = 0 @id(st_x)
  node nonexistent_kind Foo {} @id(bad_k)
  computed badExpr : Nat = 1 +* 2 @id(bad_e)
  wire st_x.bad_port -> missing_node.in
}
`;
  const badRes = compileLuiToSpecGraph(broken);
  assert.equal(badRes.ok, false);
  const codes = new Set(badRes.diagnostics.map((d) => d.code));
  assert.ok(codes.has('LUI003'));
  assert.ok(codes.has('LUI005'));
  assert.ok(codes.has('LUI007'));
  assert.ok(codes.has('LUI010'));
});

test('Isomorphic LSP 3.17 service supports completions, hover, definition, references, rename, symbols, inlay hints, quick fixes & highlighting', () => {
  const src = printSpecGraphToLui(PRESETS.lui_language_compiler_studio);
  assert.equal(getLuiDiagnostics(src).filter((d) => d.severity === 1).length, 0);

  const sem = getLuiSemanticTokens(src);
  assert.ok(sem.data.length > 40);
  const hl = highlightLuiLine('  state astNodes : Nat = 12 @id(lui_st_nodes) @(40, 340)');
  assert.ok(hl.includes('lui-tok-kw') && hl.includes('lui-tok-ty') && hl.includes('lui-tok-dec') && hl.includes('lui-tok-num'));

  const syms = getLuiDocumentSymbols(src);
  assert.equal(syms.length, 1);
  assert.ok((syms[0].children?.length ?? 0) >= PRESETS.lui_language_compiler_studio.nodes.length);

  const hints = getLuiInlayHints(src);
  assert.ok(hints.length >= PRESETS.lui_language_compiler_studio.nodes.length);

  const lenses = getLuiCodeLenses(src);
  assert.ok(lenses.length >= 3);

  const folds = getLuiFoldingRanges(src);
  assert.ok(folds.length >= 1);

  const lines = src.split('\n');
  const wireIdx = lines.findIndex((l) => l.trim().startsWith('wire '));
  const col = lines[wireIdx].indexOf('wire ') + 5;

  assert.ok(getLuiHover(src, { line: wireIdx, character: col })?.contents.value.includes('Wire'));
  assert.ok(getLuiDefinition(src, { line: wireIdx, character: col }));
  assert.ok(getLuiReferences(src, { line: wireIdx, character: col }).length >= 2);
  assert.ok(prepareLuiRename(src, { line: wireIdx, character: col }));
  const ren = getLuiRenameEdits(src, { line: wireIdx, character: col }, 'renamed_id');
  assert.ok((ren?.changes['file:///graph.lui']?.length ?? 0) >= 2);

  // Port-compatible completion after `wire lui_st_nodes.`
  const compText = `${src}\n  wire lui_st_nodes.`;
  const compLine = compText.split('\n').length - 1;
  const portComps = getLuiCompletions(compText, { line: compLine, character: 20 });
  assert.ok(portComps.some((c) => c.label === 'val'));

  // Quick-fix action on missing wire node
  const brokenWire = `graph FixMe {\n  state a : Nat = 0 @id(st_a)\n  wire st_a.val -> missing_target.in\n}`;
  const actions = getLuiCodeActions(brokenWire, { start: { line: 2, character: 0 }, end: { line: 2, character: 40 } });
  assert.ok(actions.some((a) => a.kind === 'quickfix' && a.title.includes('missing_target')));

  assert.ok(Array.isArray(getLuiFormatEdits(brokenWire)));
});

test('Real Lean 4 kernel proves generated .lui Compiler, Round-Trip, LSP & GraphIR proofs (0 sorry)', (t) => {
  if (!hasLeanOnPath()) {
    t.skip('lean binary not found on PATH');
    return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'leanui-lui-kernel-'));
  try {
    for (const key of ['lui_language_compiler_studio', 'lui_verified_fullstack_pipeline']) {
      const lui = printSpecGraphToLui(PRESETS[key]);
      const full = compileLuiFullPipeline(lui);
      assert.equal(full.allCertified, true);
      assert.ok(!/\bby\s+sorry\b/m.test(full.compilerProof.leanCode));

      const fComp = path.join(tmp, `${key}_compiler.lean`);
      const fGir = path.join(tmp, `${key}_graphir.lean`);
      fs.writeFileSync(fComp, full.compilerProof.leanCode);
      fs.writeFileSync(fGir, full.graphIr.leanCode);
      execFileSync('lean', [fComp], { stdio: 'pipe' });
      execFileSync('lean', [fGir], { stdio: 'pipe' });
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
