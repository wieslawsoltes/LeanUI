import { PRESETS, PRESET_LIST, clonePreset } from '../presets/index.js';
import { createBlankSolution } from '../solution/index.js';
import { SOLUTION_TEMPLATES } from '../solution/templates.js';
import type { LeanUITestSuite, PresetKey, SpecGraph } from '../types.js';
import { autoGenerateTestsForModule, runTestSuite, type TestRunReport } from './index.js';
import { verifyTestSuiteWithLeanProofs, type LeanTestProofReport } from './lean-proof-testing.js';

export type RecommendedE2EDriver =
  | 'appium'
  | 'selenium'
  | 'playwright'
  | 'cypress'
  | 'webdriverio'
  | 'puppeteer'
  | 'testcafe'
  | 'nightwatch';

export interface SampleTestingExample {
  id: string;
  kind: 'preset' | 'solution_template';
  key: string;
  title: string;
  domain: string;
  summary: string;
  recommendedDrivers: RecommendedE2EDriver[];
  leanProofFocus: string;
  graph: SpecGraph;
  suite: LeanUITestSuite;
}

export interface SampleTestingExampleExecution {
  example: SampleTestingExample;
  headlessResult: TestRunReport;
  leanProofReport: LeanTestProofReport;
}

function classifyPresetDomain(key: PresetKey): {
  domain: string;
  recommendedDrivers: RecommendedE2EDriver[];
  leanProofFocus: string;
} {
  if (key.includes('appium') || key.includes('mobile') || key === 'os_hardware_mobile_studio') {
    return {
      domain: 'Mobile & Hardware E2E',
      recommendedDrivers: ['appium', 'webdriverio', 'playwright', 'selenium'],
      leanProofFocus: 'Conservation of funds, permission guards, and touch/sensor state-machine safety'
    };
  }
  if (key.includes('lui_')) {
    return {
      domain: 'LeanUI Graph Language (.lui), Compiler & LSP 3.17',
      recommendedDrivers: ['playwright', 'selenium', 'webdriverio', 'puppeteer'],
      leanProofFocus: 'Lossless SpecGraph ⇄ .lui bijection, Rule 8 atomic backing, port-type soundness, and 8-theorem Lean 4 compiler certification'
    };
  }
  if (key.includes('llvm') || key.includes('ir_to_lean') || key.includes('graph_ir')) {
    return {
      domain: 'Systems, Compilers, GraphIR & Raw LLVM IR',
      recommendedDrivers: ['playwright', 'selenium', 'puppeteer', 'webdriverio'],
      leanProofFocus: 'Alive2 BitVec translation validation, Constant-Time crypto & eBPF WCET budgets, SSA GraphIR 7/7 checks, and IrToLean equivalence'
    };
  }
  if (key.includes('math_proof') || key.includes('osprey')) {
    return {
      domain: 'Formal Mathematics, Proof Workbench & Osprey',
      recommendedDrivers: ['playwright', 'selenium', 'cypress', 'webdriverio'],
      leanProofFocus: 'Native MathML/Gentzen/Fitch proof rendering, Osprey built-in Lean 4 verification, and machine-checked algebraic invariants'
    };
  }
  if (key.includes('e2e_') || key.includes('visual_diff') || key.includes('lean_proof')) {
    return {
      domain: 'Automated Testing, E2E & Formal Proofs',
      recommendedDrivers: ['playwright', 'selenium', 'cypress', 'appium', 'webdriverio', 'puppeteer', 'testcafe', 'nightwatch'],
      leanProofFocus: 'End-to-end trace soundness, inductive step invariant preservation, and counterexample-free guards'
    };
  }
  if (key.includes('dcs') || key.includes('scada') || key.includes('physics') || key.includes('dynsys') || key.includes('matrix')) {
    return {
      domain: 'Industrial Control, Physics & Numerical Systems',
      recommendedDrivers: ['playwright', 'selenium', 'puppeteer', 'webdriverio'],
      leanProofFocus: 'Bounded safety interlocks, non-negative energy/pressure limits, and monotonic numerical invariants'
    };
  }
  if (key.includes('shader') || key.includes('canvas') || key.includes('webgl') || key.includes('3d') || key.includes('vector') || key.includes('design')) {
    return {
      domain: 'Graphics, Shaders, CAD & Visual Design',
      recommendedDrivers: ['playwright', 'puppeteer', 'cypress', 'selenium'],
      leanProofFocus: 'Deterministic visual raster & UI/Logic tree baseline equivalence + WCAG contrast invariants'
    };
  }
  if (key.includes('db') || key.includes('crm') || key.includes('firebase') || key.includes('clean_arch') || key.includes('di_')) {
    return {
      domain: 'Data, Databases & Clean Architecture',
      recommendedDrivers: ['selenium', 'playwright', 'cypress', 'nightwatch'],
      leanProofFocus: 'Transactional state integrity, repository mock isolation, and query filter invariants'
    };
  }
  if (key.includes('office') || key.includes('rich_doc') || key.includes('report') || key.includes('form')) {
    return {
      domain: 'Office Suites, Rich Documents & Verified Forms',
      recommendedDrivers: ['playwright', 'selenium', 'testcafe', 'cypress'],
      leanProofFocus: 'Multi-step wizard validation predicates, schema conformance, and document tree diff contracts'
    };
  }
  return {
    domain: 'Core Interactive Applications & UI',
    recommendedDrivers: ['playwright', 'selenium', 'cypress', 'webdriverio', 'testcafe', 'nightwatch'],
    leanProofFocus: 'Initial state satisfaction, inductive action step safety, and UI interaction determinism'
  };
}

function enrichSuiteWithUniversalExamples(graph: SpecGraph, suite: LeanUITestSuite, key: string, domain: string): LeanUITestSuite {
  const hasE2E = suite.scenarios.some((s) => s.mode === 'e2e');
  const hasVisual = suite.scenarios.some((s) => s.mode === 'visual_diff');
  const hasFuzz = suite.scenarios.some((s) => s.mode === 'property_fuzz');
  const actions = graph.nodes.filter((n) => n.kind === 'action');
  const firstAction = actions[0]?.name;

  const extraScenarios = [...suite.scenarios];
  if (!hasE2E) {
    extraScenarios.push({
      id: `scen_e2e_${key}`,
      title: `${graph.title}: Universal E2E (Selenium / Appium / Playwright) Flow`,
      description: `Cross-driver E2E trace synthesized from ${graph.title} (${domain}) with Lean 4 invariant checks.`,
      mode: 'e2e',
      tags: ['e2e', 'selenium', 'appium', 'playwright', 'cypress'],
      priority: 'critical',
      viewportPreset: 'desktop',
      steps: [
        { id: `e2e_${key}_1`, kind: 'assert', label: 'Initial state satisfies Lean 4 invariants', assertOp: 'invariantHolds' },
        ...(firstAction
          ? [{ id: `e2e_${key}_2`, kind: 'action' as const, label: `Dispatch ${firstAction}`, actionOp: 'dispatch' as const, actionName: firstAction }]
          : []),
        { id: `e2e_${key}_3`, kind: 'assert', label: 'Post-action invariants hold across UI & Logic tree', assertOp: 'invariantHolds' },
        {
          id: `e2e_${key}_4`,
          kind: 'snapshot',
          label: 'Capture Visual + UI Tree + Logic Tree Baseline',
          snapshotKind: 'visual_raster',
          baselineKey: `${key}_e2e_baseline`,
          maxPixelDiffPct: 0.5
        }
      ]
    });
  }
  if (!hasVisual) {
    extraScenarios.push({
      id: `scen_vis_${key}`,
      title: `${graph.title}: Visual Raster + UI/Logic Tree Regression`,
      description: `Deterministic visual & structural diff check for ${graph.title}.`,
      mode: 'visual_diff',
      tags: ['visual-diff', 'tree-diff', 'snapshot'],
      priority: 'high',
      viewportPreset: 'desktop',
      steps: [
        {
          id: `vis_${key}_1`,
          kind: 'snapshot',
          label: 'Compare Visual + UI Tree + Logic Tree',
          snapshotKind: 'visual_raster',
          baselineKey: `${key}_visual_baseline`,
          maxPixelDiffPct: 0.5
        },
        { id: `vis_${key}_2`, kind: 'assert', label: 'Verify invariants after snapshot', assertOp: 'invariantHolds' }
      ]
    });
  }
  if (!hasFuzz && actions.length > 0) {
    extraScenarios.push({
      id: `scen_fuzz_${key}`,
      title: `${graph.title}: Lean 4 Invariant Property Fuzzer`,
      description: `Randomized action sequence explorer checking all Lean 4 invariants at every step.`,
      mode: 'property_fuzz',
      tags: ['fuzz', 'property-based', 'lean4-proof'],
      priority: 'high',
      viewportPreset: 'desktop',
      steps: [
        { id: `fuzz_${key}_1`, kind: 'action', label: `Fuzz ${firstAction}`, actionOp: 'dispatch', actionName: firstAction },
        { id: `fuzz_${key}_2`, kind: 'assert', label: 'Every fuzzed step preserves invariants', assertOp: 'invariantHolds' }
      ]
    });
  }

  return {
    ...suite,
    scenarios: extraScenarios
  };
}

function makeSuiteFromGraph(graph: SpecGraph, suiteId: string, name: string, description: string): LeanUITestSuite {
  const now = new Date().toISOString();
  return {
    id: suiteId,
    name,
    description,
    createdAt: now,
    updatedAt: now,
    scenarios: autoGenerateTestsForModule(graph, { moduleName: graph.title })
  };
}

/**
 * Builds a complete, ready-to-run Testing Example (Unit + Headless UI + Visual/Tree Diff +
 * Universal E2E + Property Fuzzing + Lean 4 Proof Verification) for ANY of the 55 LeanUI presets.
 */
export function buildTestingExampleForPreset(presetKey: PresetKey): SampleTestingExample {
  const preset = PRESETS[presetKey] ?? PRESETS.counter;
  const graph = clonePreset(preset.key);
  const meta = classifyPresetDomain(preset.key);
  const baseSuite = makeSuiteFromGraph(
    graph,
    `suite_preset_${preset.key}`,
    `${preset.label} Test & Proof Suite`,
    `Auto-synthesized Unit, Headless UI, Visual/Tree Diff, Universal E2E & Lean 4 Proof suite for ${preset.label}`
  );
  const suite = enrichSuiteWithUniversalExamples(graph, baseSuite, preset.key, meta.domain);
  return {
    id: `sample_test_preset_${preset.key}`,
    kind: 'preset',
    key: preset.key,
    title: preset.label,
    domain: meta.domain,
    summary: `${suite.scenarios.length} scenarios (Unit, Headless UI, Visual/Tree Diff, Universal E2E & Fuzz) + Lean 4 invariant proofs for ${preset.label}.`,
    recommendedDrivers: meta.recommendedDrivers,
    leanProofFocus: meta.leanProofFocus,
    graph,
    suite
  };
}

/**
 * Builds a complete, ready-to-run Testing Example for ANY of the 39 LeanUI Solution Templates.
 */
export function buildTestingExampleForSolutionTemplate(templateId: string): SampleTestingExample {
  const tpl = SOLUTION_TEMPLATES.find((t) => t.id === templateId) ?? SOLUTION_TEMPLATES[0];
  const sln = tpl.create(`${tpl.name} Test Harness`, tpl.description);
  const firstMod = sln.projects.flatMap((p) => p.modules)[0];
  const graph: SpecGraph = firstMod?.graph ?? clonePreset('counter');
  const existingSuite = sln.testSuites?.[0];
  const baseSuite =
    existingSuite ??
    makeSuiteFromGraph(
      graph,
      `suite_sln_${tpl.id}`,
      `${tpl.name} Test Suite`,
      `Multi-module solution test suite for ${tpl.name}`
    );
  const suite = enrichSuiteWithUniversalExamples(graph, baseSuite, tpl.id, tpl.category);
  const recommendedDrivers: RecommendedE2EDriver[] =
    tpl.category === 'Testing & E2E'
      ? ['playwright', 'selenium', 'appium', 'cypress', 'webdriverio', 'puppeteer', 'testcafe', 'nightwatch']
      : tpl.category === 'Formal Proofs'
        ? ['playwright', 'selenium', 'webdriverio']
        : ['playwright', 'selenium', 'cypress', 'appium'];

  return {
    id: `sample_test_solution_${tpl.id}`,
    kind: 'solution_template',
    key: tpl.id,
    title: tpl.name,
    domain: `Solution · ${tpl.category}`,
    summary: `Multi-module solution (${sln.projects.length} projects, ${sln.projects.reduce((s, p) => s + p.modules.length, 0)} modules) · ${suite.scenarios.length} test scenarios + Lean 4 proofs.`,
    recommendedDrivers,
    leanProofFocus: `Cross-module contract invariants, workflow navigation safety, and Lean 4 trace soundness for ${tpl.name}`,
    graph,
    suite
  };
}

/**
 * Returns testing examples for ALL 55 Presets AND ALL 39 Solution Templates (100% coverage of every sample project).
 */
export function listAllSampleTestingExamples(): {
  presets: SampleTestingExample[];
  solutions: SampleTestingExample[];
  totalCount: number;
} {
  const presets = PRESET_LIST.map((p) => buildTestingExampleForPreset(p.key));
  const solutions = SOLUTION_TEMPLATES.map((t) => buildTestingExampleForSolutionTemplate(t.id));
  return {
    presets,
    solutions,
    totalCount: presets.length + solutions.length
  };
}

/**
 * Executes a sample project's testing example headlessly AND verifies all its Lean 4 proof obligations.
 */
export function executeAndProveSampleTestingExample(example: SampleTestingExample): SampleTestingExampleExecution {
  const sln = createBlankSolution(example.title, example.summary);
  const headlessResult = runTestSuite(example.suite, {
    solution: sln,
    activeGraph: example.graph,
    updateBaselines: true,
    theme: 'dark'
  });
  const leanProofReport = verifyTestSuiteWithLeanProofs(example.graph, example.suite);
  return {
    example,
    headlessResult,
    leanProofReport
  };
}
