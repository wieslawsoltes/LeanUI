import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MATH_SYMBOL_CATALOG,
  MATH_PROOF_WORKBENCH_PRESET,
  OSPREY_VERIFIED_MATH_LAB_PRESET,
  PRESETS,
  buildMathProofSheet,
  clonePreset,
  exportProofSheetHtml,
  exportProofSheetLatex,
  parseMathNotation,
  renderFitchProofHtml,
  renderGentzenTreeHtml,
  renderLatex,
  renderMathML,
  renderResponsiveMathHtml,
  renderSpokenMath,
  renderStackedDeductionHtml,
  renderUnicodeMath
} from '../dist/index.js';

test('parseMathNotation & renderMathML handle Lean 4 quantified induction theorems', () => {
  const input = '∀ (s : ViewModel) (a : Action), Invariant s → Invariant (update s a)';
  const ast = parseMathNotation(input);
  assert.equal(ast.kind, 'quantifier');

  const mml = renderMathML(ast, { display: 'block' });
  assert.ok(mml.includes('<math xmlns="http://www.w3.org/1998/Math/MathML" display="block"'));
  assert.ok(mml.includes('∀'));
  assert.ok(mml.includes('→'));
  assert.ok(mml.includes('application/x-tex'));
  assert.ok(mml.includes('aria-label="for all'));

  const tex = renderLatex(ast);
  assert.ok(tex.includes('\\forall'));
  assert.ok(tex.includes('\\to'));

  const uni = renderUnicodeMath(ast);
  assert.ok(uni.includes('∀') && uni.includes('→'));

  const spoken = renderSpokenMath(ast);
  assert.ok(spoken.toLowerCase().includes('for all'));
  assert.ok(spoken.toLowerCase().includes('implies'));
});

test('renderMathML typesets fractions, roots, big operators, and blackboard sets', () => {
  const fracMml = renderMathML('(n * (n + 1)) / 2');
  assert.ok(fracMml.includes('<mfrac>'));

  const quadMml = renderMathML('\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}', { display: 'block' });
  assert.ok(quadMml.includes('<mfrac>'));
  assert.ok(quadMml.includes('<msqrt>'));
  assert.ok(quadMml.includes('<msup>'));
  assert.ok(quadMml.includes('±'));
  assert.ok(!quadMml.includes('<mi>}</mi>'));

  const latexHoare = renderMathML('\\{P\\}\\;\\mathsf{.Action}\\;\\{Q\\}');
  assert.ok(latexHoare.includes('math-hoare'));
  assert.ok(!latexHoare.includes('<mi>}</mi>'));

  const sumMml = renderMathML('\\sum_{i=1}^{n} i = \\frac{n \\cdot (n + 1)}{2}');
  assert.ok(sumMml.includes('<munderover>'));
  assert.ok(sumMml.includes('∑'));
  assert.ok(sumMml.includes('<mfrac>'));

  const bbMml = renderMathML('∀ n : Nat, ∃ k : Int, n ≤ k');
  assert.ok(bbMml.includes('<mi>n</mi>'));
  assert.ok(bbMml.includes('<mi>k</mi>'));
  assert.ok(bbMml.includes('ℕ'));
  assert.ok(bbMml.includes('ℤ'));
  assert.ok(bbMml.includes('mathvariant="double-struck"'));

  const forallIn = renderMathML('\\forall x \\in \\mathbb{N}, P(x)');
  assert.ok(forallIn.includes('<mi>x</mi>'));
  assert.ok(forallIn.includes('∈'));
  assert.ok(forallIn.includes('ℕ'));
});

test('renderMathML supports piecewise cases, Hoare triples, set-builder, and matrices', () => {
  const pwMml = renderMathML('if x < lo then lo else if x > hi then hi else x');
  assert.ok(pwMml.includes('math-piecewise'));
  assert.ok(pwMml.includes('<mtable'));
  assert.ok(pwMml.includes('otherwise'));
  assert.ok(renderLatex('if x < lo then lo else x').includes('\\begin{cases}'));

  const hoareMml = renderMathML('{ potential >= 10 } .TransferEnergy { kinetic + potential == 100 }');
  assert.ok(hoareMml.includes('math-hoare'));
  assert.ok(hoareMml.includes('math-hoare-pre'));
  assert.ok(hoareMml.includes('math-hoare-cmd'));
  assert.ok(hoareMml.includes('math-hoare-post'));

  const sbMml = renderMathML('{ s : ViewModel | 0 ≤ s.count ∧ s.count ≤ 10 }');
  assert.ok(sbMml.includes('math-set-builder'));

  const matMml = renderMathML('\\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\end{pmatrix}');
  assert.ok(matMml.includes('<mtable'));
  assert.ok(matMml.includes('<mtr>'));
});

test('Gentzen deduction tree and Fitch proof renderers emit valid structured MathML HTML', () => {
  const gentzenHtml = renderGentzenTreeHtml({
    ruleName: '∧-Intro',
    conclusion: '⊢ P ∧ Q',
    status: 'proved',
    premises: [
      { label: 'Left', ruleName: 'ω', conclusion: '⊢ P', premises: [], status: 'proved' },
      { label: 'Right', ruleName: 'decide', conclusion: '⊢ Q', premises: [], status: 'proved' }
    ]
  });
  assert.ok(gentzenHtml.includes('gentzen-premises'));
  assert.ok(gentzenHtml.includes('gentzen-bar'));
  assert.ok(gentzenHtml.includes('∧-Intro'));
  assert.ok(gentzenHtml.includes('<math '));

  const fitchHtml = renderFitchProofHtml({
    theoremName: 'step_preserves_inv',
    statement: '∀ s a, Invariant s → Invariant (update s a)',
    status: 'proved',
    lines: [
      { lineNo: 1, depth: 1, isAssumption: true, formula: 'Invariant s', justification: '→-Intro' },
      { lineNo: 2, depth: 1, formula: 'Invariant (update s a)', justification: 'simp; ω', refs: [1] }
    ]
  });
  assert.ok(fitchHtml.includes('fitch-proof'));
  assert.ok(fitchHtml.includes('fitch-assume-underline'));
  assert.ok(fitchHtml.includes('∎ Q.E.D.'));
  assert.ok(fitchHtml.includes('<math '));
});

test('buildMathProofSheet, exportProofSheetLatex, and exportProofSheetHtml work on new math presets', () => {
  assert.ok(PRESETS.math_proof_workbench);
  assert.ok(PRESETS.osprey_verified_math_lab);
  assert.ok(MATH_SYMBOL_CATALOG.length >= 30);

  for (const preset of [MATH_PROOF_WORKBENCH_PRESET, OSPREY_VERIFIED_MATH_LAB_PRESET]) {
    const graph = clonePreset(preset.key);
    const sheet = buildMathProofSheet(graph, { kernelVerified: true });
    assert.ok(sheet.stateFields.length >= 2);
    assert.ok(sheet.invariants.length >= 1);
    assert.ok(sheet.leanDefs.length >= 1);
    assert.ok(sheet.theorems.length >= 5);

    const tex = exportProofSheetLatex(sheet);
    assert.ok(tex.includes('\\documentclass'));
    assert.ok(tex.includes('\\begin{theorem}'));
    assert.ok(tex.includes('\\begin{proof}'));
    assert.ok(tex.includes('\\end{document}'));

    const html = exportProofSheetHtml(sheet);
    assert.ok(html.includes('<!DOCTYPE html>'));
    assert.ok(html.includes('<math xmlns="http://www.w3.org/1998/Math/MathML"'));
    assert.ok(html.includes('gentzen-bar'));
  }
});

test('renderResponsiveMathHtml splits long formulas into wrappable semantic MathML segments', () => {
  const longConj = 'UniqueIds G ∧ EndpointsClosed G ∧ PortTypesSound G ∧ AcyclicByRank G';
  const flow = renderResponsiveMathHtml(longConj, { display: 'inline' });
  assert.ok(flow.includes('leanui-math-flow'));
  assert.ok(flow.includes('is-wrappable'));
  assert.ok(flow.includes('class="math-seg"'));
  assert.ok(flow.includes('role="math"'));
  assert.ok(flow.includes('∧'));

  const quant = renderResponsiveMathHtml('∀ (s : ViewModel) (a : Action), Invariant s → Invariant (update s a)', {
    display: 'block'
  });
  assert.ok(quant.includes('is-wrappable'));
  assert.ok(quant.includes('∀'));
  assert.ok(quant.includes('→'));

  const longCall = renderResponsiveMathHtml('∀ trace, VNode.wellFormed (runActions initState trace) rootView');
  assert.ok(longCall.includes('is-wrappable'));
  assert.ok((longCall.match(/class="math-seg"/g) || []).length >= 3);

  const shortEq = renderResponsiveMathHtml('count ≤ 10');
  assert.ok(shortEq.includes('leanui-math-flow'));
  assert.ok(!shortEq.includes('is-wrappable'));
});

test('renderStackedDeductionHtml renders vertical-first Gentzen proof branches with context & conclusion', () => {
  const html = renderStackedDeductionHtml({
    ruleName: 'intro s a hInv; cases a',
    conclusion: '⊢ ∀ (s : ViewModel) (a : Action), Invariant s → Invariant (update s a)',
    status: 'proved',
    premises: [
      {
        label: 'case .Increment',
        ruleName: 'simp [update, Invariant]; omega',
        context: ['hInv : count ≤ maxLimit'],
        conclusion: '⊢ Invariant (update s .Increment)',
        premises: [],
        status: 'proved'
      },
      {
        label: 'case .Reset',
        ruleName: 'simp [update, Invariant]; omega',
        context: ['hInv : count ≤ maxLimit'],
        conclusion: '⊢ Invariant (update s .Reset)',
        premises: [],
        status: 'proved'
      }
    ]
  });
  assert.ok(html.includes('stacked-deduction'));
  assert.ok(html.includes('case .Increment'));
  assert.ok(html.includes('case .Reset'));
  assert.ok(html.includes('sd-infer-bar'));
  assert.ok(html.includes('sd-ctx-tag'));
  assert.ok(html.includes('leanui-math-flow'));
});

test('parseMathNotation never throws on malformed or partial input', () => {
  for (const bad of ['', '   ', '∀ (s : ', '\\frac{1}{', '{ incomplete', '(((a + ', 'if x then']) {
    const mml = renderMathML(bad);
    assert.ok(mml.includes('<math '));
  }
});
