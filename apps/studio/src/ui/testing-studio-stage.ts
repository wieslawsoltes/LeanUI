import {
  generateAllUniversalE2EBundleZip,
  generateTestProjectForTarget,
  generateTestProjectZipForTarget,
  generateUniversalE2EProject,
  generateUniversalE2EZip,
  listTargetTestingProfiles,
  listUniversalE2EDrivers,
  type GeneratedTestProject,
  type GeneratedUniversalE2EProject,
  type UniversalE2EDriverId,
  type UniversalE2ELanguage
} from '@leanui/codegen';
import {
  autoGenerateTestsForModule,
  autoGenerateTestsForSolution,
  buildTestingExampleForPreset,
  buildTestingExampleForSolutionTemplate,
  cloneGraph,
  escapeHtml,
  executeAndProveSampleTestingExample,
  exportTestReportToHtml,
  exportTestReportToJUnitXml,
  exportTestReportToMarkdown,
  exportTestReportToSarif,
  listAllSampleTestingExamples,
  runTestSuite,
  testSuiteToSpecGraph,
  uid,
  verifyTestSuiteWithLeanProofs,
  type LeanTestProofReport,
  type LeanUITestScenario,
  type LeanUITestSuite,
  type PresetKey,
  type SampleTestingExampleExecution,
  type TestExecutionMode,
  type TestRunReport,
  type TestScenarioResult,
  type UiTreeSnapshotNode
} from '@leanui/core';
import { toRuntimeGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { downloadFile, showToast } from './dom.js';
import { verifyWithLeanKernel } from './lean-bridge.js';

type TestingTab =
  | 'trace'
  | 'visual_diff'
  | 'tree_diff'
  | 'universal_e2e'
  | 'lean_proofs'
  | 'sample_examples'
  | 'generator'
  | 'reports';
type VisualDiffMode = 'side_by_side' | 'heatmap' | 'swipe' | 'overlay';

interface TestingStudioUiState {
  activeTab: TestingTab;
  filterMode: 'all' | TestExecutionMode;
  searchQuery: string;
  selectedScenarioId: string | null;
  selectedStepIndex: number;
  visualDiffMode: VisualDiffMode;
  swipePercent: number;
  lastReport: TestRunReport | null;
  genTargetId: string;
  genUnitFw: string;
  genE2eFw: string;
  genSelectedFile: string;
  genIncludeVisual: boolean;
  genIncludeE2E: boolean;
  genIncludeCi: boolean;
  cachedProject: GeneratedTestProject | null;
  cachedProjectKey: string;
  // Universal E2E tab state
  e2eDriver: UniversalE2EDriverId;
  e2eLang: UniversalE2ELanguage;
  e2eBaseUrl: string;
  e2eIncludeProofs: boolean;
  e2eIncludeBaselines: boolean;
  e2eIncludeCi: boolean;
  e2eSelectedFile: string;
  cachedE2E: GeneratedUniversalE2EProject | null;
  cachedE2EKey: string;
  // Lean 4 Proofs tab state
  lastProofReport: LeanTestProofReport | null;
  // Sample Examples tab state
  sampleFilter: string;
  sampleKindFilter: 'all' | 'preset' | 'solution_template';
  lastSampleExec: SampleTestingExampleExecution | null;
}

const ui: TestingStudioUiState = {
  activeTab: 'trace',
  filterMode: 'all',
  searchQuery: '',
  selectedScenarioId: null,
  selectedStepIndex: 0,
  visualDiffMode: 'side_by_side',
  swipePercent: 50,
  lastReport: null,
  genTargetId: 'react',
  genUnitFw: '',
  genE2eFw: '',
  genSelectedFile: '',
  genIncludeVisual: true,
  genIncludeE2E: true,
  genIncludeCi: true,
  cachedProject: null,
  cachedProjectKey: '',
  e2eDriver: 'selenium',
  e2eLang: 'ts',
  e2eBaseUrl: 'http://localhost:4173',
  e2eIncludeProofs: true,
  e2eIncludeBaselines: true,
  e2eIncludeCi: true,
  e2eSelectedFile: '',
  cachedE2E: null,
  cachedE2EKey: '',
  lastProofReport: null,
  sampleFilter: '',
  sampleKindFilter: 'all',
  lastSampleExec: null
};

let openTestGraphCallback: ((graphTitle: string, suite: LeanUITestSuite) => void) | null = null;
let writeFilesToVfsCallback: ((prefix: string, files: Record<string, string>) => void) | null = null;

export interface TestingStudioSnapshot {
  activeTab: TestingTab;
  filterMode: 'all' | TestExecutionMode;
  searchQuery: string;
  selectedScenarioId: string | null;
  selectedStepIndex: number;
  visualDiffMode: VisualDiffMode;
  swipePercent: number;
  genTargetId: string;
  genUnitFw: string;
  genE2eFw: string;
  genSelectedFile: string;
  genIncludeVisual: boolean;
  genIncludeE2E: boolean;
  genIncludeCi: boolean;
  e2eDriver: UniversalE2EDriverId;
  e2eLang: UniversalE2ELanguage;
  e2eBaseUrl: string;
  e2eIncludeProofs: boolean;
  e2eIncludeBaselines: boolean;
  e2eIncludeCi: boolean;
  e2eSelectedFile: string;
  sampleFilter: string;
  sampleKindFilter: 'all' | 'preset' | 'solution_template';
}

export function captureTestingStudioState(): TestingStudioSnapshot {
  return {
    activeTab: ui.activeTab,
    filterMode: ui.filterMode,
    searchQuery: ui.searchQuery,
    selectedScenarioId: ui.selectedScenarioId,
    selectedStepIndex: ui.selectedStepIndex,
    visualDiffMode: ui.visualDiffMode,
    swipePercent: ui.swipePercent,
    genTargetId: ui.genTargetId,
    genUnitFw: ui.genUnitFw,
    genE2eFw: ui.genE2eFw,
    genSelectedFile: ui.genSelectedFile,
    genIncludeVisual: ui.genIncludeVisual,
    genIncludeE2E: ui.genIncludeE2E,
    genIncludeCi: ui.genIncludeCi,
    e2eDriver: ui.e2eDriver,
    e2eLang: ui.e2eLang,
    e2eBaseUrl: ui.e2eBaseUrl,
    e2eIncludeProofs: ui.e2eIncludeProofs,
    e2eIncludeBaselines: ui.e2eIncludeBaselines,
    e2eIncludeCi: ui.e2eIncludeCi,
    e2eSelectedFile: ui.e2eSelectedFile,
    sampleFilter: ui.sampleFilter,
    sampleKindFilter: ui.sampleKindFilter
  };
}

export function restoreTestingStudioState(snapshot: Partial<TestingStudioSnapshot> | null | undefined): void {
  if (!snapshot) return;
  const validTabs: TestingTab[] = [
    'trace',
    'visual_diff',
    'tree_diff',
    'universal_e2e',
    'lean_proofs',
    'sample_examples',
    'generator',
    'reports'
  ];
  if (snapshot.activeTab && validTabs.includes(snapshot.activeTab)) ui.activeTab = snapshot.activeTab;
  if (snapshot.filterMode) ui.filterMode = snapshot.filterMode;
  if (typeof snapshot.searchQuery === 'string') ui.searchQuery = snapshot.searchQuery;
  if (snapshot.selectedScenarioId === null || typeof snapshot.selectedScenarioId === 'string') {
    ui.selectedScenarioId = snapshot.selectedScenarioId;
  }
  if (typeof snapshot.selectedStepIndex === 'number' && Number.isFinite(snapshot.selectedStepIndex)) {
    ui.selectedStepIndex = Math.max(0, Math.floor(snapshot.selectedStepIndex));
  }
  if (snapshot.visualDiffMode && ['side_by_side', 'heatmap', 'swipe', 'overlay'].includes(snapshot.visualDiffMode)) {
    ui.visualDiffMode = snapshot.visualDiffMode;
  }
  if (typeof snapshot.swipePercent === 'number' && Number.isFinite(snapshot.swipePercent)) {
    ui.swipePercent = Math.max(0, Math.min(100, snapshot.swipePercent));
  }
  if (typeof snapshot.genTargetId === 'string' && snapshot.genTargetId) ui.genTargetId = snapshot.genTargetId;
  if (typeof snapshot.genUnitFw === 'string') ui.genUnitFw = snapshot.genUnitFw;
  if (typeof snapshot.genE2eFw === 'string') ui.genE2eFw = snapshot.genE2eFw;
  if (typeof snapshot.genSelectedFile === 'string') ui.genSelectedFile = snapshot.genSelectedFile;
  if (typeof snapshot.genIncludeVisual === 'boolean') ui.genIncludeVisual = snapshot.genIncludeVisual;
  if (typeof snapshot.genIncludeE2E === 'boolean') ui.genIncludeE2E = snapshot.genIncludeE2E;
  if (typeof snapshot.genIncludeCi === 'boolean') ui.genIncludeCi = snapshot.genIncludeCi;
  if (snapshot.e2eDriver) ui.e2eDriver = snapshot.e2eDriver;
  if (snapshot.e2eLang) ui.e2eLang = snapshot.e2eLang;
  if (typeof snapshot.e2eBaseUrl === 'string') ui.e2eBaseUrl = snapshot.e2eBaseUrl;
  if (typeof snapshot.e2eIncludeProofs === 'boolean') ui.e2eIncludeProofs = snapshot.e2eIncludeProofs;
  if (typeof snapshot.e2eIncludeBaselines === 'boolean') ui.e2eIncludeBaselines = snapshot.e2eIncludeBaselines;
  if (typeof snapshot.e2eIncludeCi === 'boolean') ui.e2eIncludeCi = snapshot.e2eIncludeCi;
  if (typeof snapshot.e2eSelectedFile === 'string') ui.e2eSelectedFile = snapshot.e2eSelectedFile;
  if (typeof snapshot.sampleFilter === 'string') ui.sampleFilter = snapshot.sampleFilter;
  if (snapshot.sampleKindFilter && ['all', 'preset', 'solution_template'].includes(snapshot.sampleKindFilter)) {
    ui.sampleKindFilter = snapshot.sampleKindFilter;
  }
  ui.cachedProject = null;
  ui.cachedProjectKey = '';
  ui.cachedE2E = null;
  ui.cachedE2EKey = '';
}

export function configureTestingStudioBridge(opts: {
  onOpenAsTestGraph?: (title: string, suite: LeanUITestSuite) => void;
  onWriteFilesToVfs?: (prefix: string, files: Record<string, string>) => void;
}): void {
  if (opts.onOpenAsTestGraph) openTestGraphCallback = opts.onOpenAsTestGraph;
  if (opts.onWriteFilesToVfs) writeFilesToVfsCallback = opts.onWriteFilesToVfs;
}

export function ensureSolutionTestSuite(state: StudioState): LeanUITestSuite {
  if (!state.solution.testSuites || state.solution.testSuites.length === 0) {
    const activeGraph = toRuntimeGraph(state);
    const modName = activeGraph.title || 'ActiveModule';
    const scenarios = autoGenerateTestsForModule(activeGraph, {
      moduleId: state.activeModuleId || undefined,
      moduleName: modName
    });
    const now = new Date().toISOString();
    state.solution.testSuites = [
      {
        id: `suite_${uid('ts')}`,
        name: `${state.solution.name || 'LeanUI'} Test Suite`,
        description: `Automated Unit, Headless UI, Visual Diff, Tree Diff, TUI, A11y & Fuzz suite`,
        createdAt: now,
        updatedAt: now,
        scenarios
      }
    ];
  }
  return state.solution.testSuites[0];
}

function executeTests(
  state: StudioState,
  opts: { scenarioIds?: string[]; updateBaselines?: boolean } = {}
): TestRunReport {
  const suite = ensureSolutionTestSuite(state);
  const report = runTestSuite(suite, {
    solution: state.solution,
    activeGraph: toRuntimeGraph(state),
    scenarioIds: opts.scenarioIds,
    updateBaselines: opts.updateBaselines,
    theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
  });

  if (Object.keys(report.updatedBaselines).length > 0) {
    state.solution.testBaselines = {
      ...(state.solution.testBaselines || {}),
      ...report.updatedBaselines
    };
  }

  ui.lastReport = report;
  if (!ui.selectedScenarioId && report.results.length > 0) {
    ui.selectedScenarioId = report.results[0].scenarioId;
  }
  return report;
}

function renderUiTreeHtml(nodes: UiTreeSnapshotNode[], depth = 0): string {
  if (!nodes.length) return '<div class="tst-muted">No view nodes in UI visual tree.</div>';
  return nodes
    .map(
      (n) => `<div class="tst-tree-row" style="padding-left:${8 + depth * 16}px">
        <span class="tst-tree-kind">&lt;${escapeHtml(n.kind)}&gt;</span>
        <strong class="tst-tree-name">${escapeHtml(n.name)}</strong>
        <span class="tst-tree-role">[${escapeHtml(n.role)}]</span>
        <span class="tst-tree-txt">"${escapeHtml(n.text.slice(0, 48))}"</span>
        <span class="tst-tree-meta">${n.bounds.width}×${n.bounds.height}${n.disabled ? ' · disabled' : ''}${!n.visible ? ' · hidden' : ''}</span>
      </div>${n.children.length ? renderUiTreeHtml(n.children, depth + 1) : ''}`
    )
    .join('');
}

function getOrGenerateTargetProject(state: StudioState, suite: LeanUITestSuite): GeneratedTestProject {
  const key = `${ui.genTargetId}|${ui.genUnitFw}|${ui.genE2eFw}|${ui.genIncludeVisual}|${ui.genIncludeE2E}|${ui.genIncludeCi}|${state.activeModuleId}|${suite.scenarios.length}`;
  if (ui.cachedProject && ui.cachedProjectKey === key) return ui.cachedProject;

  const project = generateTestProjectForTarget(
    { kind: 'graph', graph: toRuntimeGraph(state) },
    ui.genTargetId,
    {
      unitFramework: ui.genUnitFw || undefined,
      e2eFramework: ui.genE2eFw || undefined,
      suite,
      includeVisualDiff: ui.genIncludeVisual,
      includeE2E: ui.genIncludeE2E,
      includeCiWorkflow: ui.genIncludeCi
    }
  );
  ui.cachedProject = project;
  ui.cachedProjectKey = key;
  const fileNames = Object.keys(project.files);
  if (!fileNames.includes(ui.genSelectedFile)) {
    ui.genSelectedFile = fileNames[0] || '';
  }
  return project;
}

function getOrGenerateUniversalE2E(state: StudioState, suite: LeanUITestSuite): GeneratedUniversalE2EProject {
  const g = toRuntimeGraph(state);
  const key = [
    ui.e2eDriver,
    ui.e2eLang,
    ui.e2eBaseUrl,
    ui.e2eIncludeProofs ? '1' : '0',
    ui.e2eIncludeBaselines ? '1' : '0',
    ui.e2eIncludeCi ? '1' : '0',
    g.title,
    g.nodes.length,
    suite.scenarios.length
  ].join('|');
  if (ui.cachedE2E && ui.cachedE2EKey === key) return ui.cachedE2E;

  const proj = generateUniversalE2EProject({ kind: 'graph', graph: g }, ui.e2eDriver, {
    language: ui.e2eLang,
    baseUrl: ui.e2eBaseUrl,
    suite,
    includeLeanProofs: ui.e2eIncludeProofs,
    includeBaselines: ui.e2eIncludeBaselines,
    includeCiWorkflow: ui.e2eIncludeCi
  });
  ui.cachedE2E = proj;
  ui.cachedE2EKey = key;
  const files = Object.keys(proj.files);
  if (!ui.e2eSelectedFile || !proj.files[ui.e2eSelectedFile]) {
    ui.e2eSelectedFile = files.find((f) => f.includes('tests/')) || files[0] || '';
  }
  return proj;
}

export function renderTestingStudioStage(state: StudioState, callbacks?: StudioCallbacks): void {
  const host = document.getElementById('testingStudioStage');
  if (!host) return;

  const suite = ensureSolutionTestSuite(state);
  if (!ui.lastReport) {
    executeTests(state);
  }

  const report = ui.lastReport;
  const filteredScenarios = suite.scenarios.filter((sc) => {
    if (ui.filterMode !== 'all' && sc.mode !== ui.filterMode) return false;
    if (ui.searchQuery.trim()) {
      const q = ui.searchQuery.toLowerCase();
      return (
        sc.title.toLowerCase().includes(q) ||
        sc.mode.toLowerCase().includes(q) ||
        sc.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  if (!ui.selectedScenarioId || !suite.scenarios.some((s) => s.id === ui.selectedScenarioId)) {
    ui.selectedScenarioId = filteredScenarios[0]?.id || suite.scenarios[0]?.id || null;
    ui.selectedStepIndex = 0;
  }

  const selectedScenario = suite.scenarios.find((s) => s.id === ui.selectedScenarioId) || null;
  const selectedResult: TestScenarioResult | null =
    report?.results.find((r) => r.scenarioId === ui.selectedScenarioId) || null;

  const passBadgeCls = report && report.failedScenarios > 0 ? 'err' : 'ok';
  const passBadgeTxt = report
    ? `${report.passedScenarios}/${report.totalScenarios} Passed (${report.passRatePct}%)`
    : 'Not run';

  // Main tab body HTML
  let mainTabHtml = '';

  if (ui.activeTab === 'trace') {
    const steps = selectedResult?.steps || [];
    const safeIdx = Math.min(ui.selectedStepIndex, Math.max(0, steps.length - 1));
    const activeStep = steps[safeIdx] || null;

    mainTabHtml = `
      <div class="tst-trace-grid">
        <div class="tst-steps-col scroller">
          <div class="tst-section-head">
            <span>Execution Trace (${steps.length} step${steps.length === 1 ? '' : 's'})</span>
            <div class="tst-inline-actions">
              <button type="button" class="tst-mini-btn" id="tstAddStepBtn">+ Add Step</button>
              <button type="button" class="tst-mini-btn accent" id="tstRunOneBtn">▶ Run Scenario</button>
            </div>
          </div>
          ${
            selectedScenario
              ? `<div class="tst-scn-meta-bar">
                  <span class="tst-tag mode">${escapeHtml(selectedScenario.mode)}</span>
                  <select id="tstScnViewportSel" class="tst-sel" aria-label="Scenario Viewport">
                    <option value="desktop"${selectedScenario.viewportPreset === 'desktop' ? ' selected' : ''}>🖥 Desktop (1440×900)</option>
                    <option value="tablet"${selectedScenario.viewportPreset === 'tablet' ? ' selected' : ''}>▭ Tablet (768×1024)</option>
                    <option value="mobile"${selectedScenario.viewportPreset === 'mobile' ? ' selected' : ''}>📱 Mobile (390×844)</option>
                  </select>
                  ${selectedScenario.tags.map((t) => `<span class="tst-tag">${escapeHtml(t)}</span>`).join('')}
                </div>`
              : ''
          }
          ${
            selectedResult?.fuzzSummary
              ? `<div class="tst-fuzz-banner">
                  <strong>⚡ Property Fuzzer:</strong> ${selectedResult.fuzzSummary.iterations} runs · ${selectedResult.fuzzSummary.totalTransitions} transitions · ${selectedResult.fuzzSummary.uniqueStatesVisited} unique reachable states explored
                </div>`
              : ''
          }
          <div class="tst-step-list">
            ${
              steps.length > 0
                ? steps
                    .map(
                      (s, idx) => `<button type="button" class="tst-step-row ${s.status}${idx === safeIdx ? ' active' : ''}" data-tst-step="${idx}">
                        <span class="tst-step-dot ${s.status}">${s.status === 'passed' ? '✓' : '✗'}</span>
                        <span class="tst-step-kind">${escapeHtml(s.kind)}</span>
                        <span class="tst-step-label">${escapeHtml(s.label)}</span>
                        <span class="tst-step-ms">${s.durationMs}ms</span>
                      </button>`
                    )
                    .join('')
                : '<div class="tst-empty">Click <strong>▶ Run All</strong> to execute this scenario and record step-by-step traces.</div>'
            }
          </div>
        </div>

        <div class="tst-inspector-col scroller">
          <div class="tst-section-head">
            <span>Live Visual Feedback &amp; Step Diagnostics</span>
            ${activeStep ? `<span class="tst-pill ${activeStep.status}">${activeStep.status.toUpperCase()} · ${activeStep.durationMs}ms</span>` : ''}
          </div>
          ${
            activeStep
              ? `
                ${
                  activeStep.errorMessage
                    ? `<div class="tst-err-card">
                        <div class="tst-err-title">✗ ${escapeHtml(activeStep.errorMessage)}</div>
                        ${activeStep.rootCauseHint ? `<div class="tst-err-hint">💡 <strong>Root-Cause Hint:</strong> ${escapeHtml(activeStep.rootCauseHint)}</div>` : ''}
                      </div>`
                    : `<div class="tst-ok-card">${escapeHtml(activeStep.detail || 'Step passed cleanly')}</div>`
                }
                <div class="tst-kv-box">
                  <div class="tst-kv-title">State Delta (Before → After)</div>
                  <code class="tst-code-inline">${escapeHtml(activeStep.stateDiffSummary)}</code>
                </div>
                <div class="tst-visual-frame">
                  ${activeStep.snapshotSvg || selectedResult?.finalSnapshotSvg || ''}
                </div>
              `
              : '<div class="tst-empty">Select a step on the left to inspect its captured visual frame, state delta, and diagnostics.</div>'
          }
        </div>
      </div>
    `;
  } else if (ui.activeTab === 'visual_diff') {
    const vdiff = selectedResult?.visualDiff || report?.results.find((r) => r.visualDiff)?.visualDiff || null;
    mainTabHtml = `
      <div class="tst-vdiff-panel scroller">
        <div class="tst-vdiff-bar">
          <div class="tst-seg-group" role="group" aria-label="Visual diff inspection mode">
            ${(
              [
                ['side_by_side', '◫ Side-by-Side'],
                ['heatmap', '🔥 Diff Heatmap'],
                ['swipe', '⇔ Swipe Slider'],
                ['overlay', '◈ Overlay Blend']
              ] as Array<[VisualDiffMode, string]>
            )
              .map(
                ([m, lbl]) =>
                  `<button type="button" class="tst-seg-btn${ui.visualDiffMode === m ? ' active' : ''}" data-tst-vdmode="${m}">${lbl}</button>`
              )
              .join('')}
          </div>
          ${
            vdiff
              ? `<div class="tst-vdiff-stats">
                  <span class="tst-pill ${vdiff.passed ? 'ok' : 'err'}">${vdiff.diffPercent}% diff (${vdiff.diffPixels}/${vdiff.totalPixels} px · max ${vdiff.maxAllowedDiffPct}%)</span>
                  <span class="tst-muted">Hash: <code>${escapeHtml(vdiff.baselineHash)}</code> → <code>${escapeHtml(vdiff.actualHash)}</code></span>
                  <button type="button" class="tst-mini-btn accent" id="tstApproveBaselineBtn">✓ Approve Baseline</button>
                </div>`
              : ''
          }
        </div>
        ${
          vdiff
            ? ui.visualDiffMode === 'side_by_side'
              ? `<div class="tst-vdiff-3col">
                  <div class="tst-vdiff-card"><header>Baseline (${escapeHtml(vdiff.baselineHash)})</header><div class="tst-vdiff-svg">${vdiff.baselineSvg}</div></div>
                  <div class="tst-vdiff-card"><header>Actual Render (${escapeHtml(vdiff.actualHash)})</header><div class="tst-vdiff-svg">${vdiff.actualSvg}</div></div>
                  <div class="tst-vdiff-card"><header>Pixel Diff Heatmap (${vdiff.diffPercent}%)</header><div class="tst-vdiff-svg">${vdiff.diffHeatmapSvg}</div></div>
                </div>`
              : ui.visualDiffMode === 'heatmap'
                ? `<div class="tst-vdiff-single">
                    <div class="tst-vdiff-card"><header>Pixel-Level Diff Heatmap — ${vdiff.diffPixels} changed pixels (${vdiff.diffPercent}%)</header><div class="tst-vdiff-svg">${vdiff.diffHeatmapSvg}</div></div>
                  </div>`
                : ui.visualDiffMode === 'swipe'
                  ? `<div class="tst-swipe-wrap">
                      <div class="tst-swipe-controls">
                        <span>Baseline</span>
                        <input type="range" id="tstSwipeRange" min="0" max="100" value="${ui.swipePercent}" aria-label="Baseline vs Actual swipe position" />
                        <span>Actual (${ui.swipePercent}%)</span>
                      </div>
                      <div class="tst-swipe-stage">
                        <div class="tst-swipe-layer">${vdiff.actualSvg}</div>
                        <div class="tst-swipe-layer tst-swipe-clip" style="clip-path:inset(0 ${100 - ui.swipePercent}% 0 0)">${vdiff.baselineSvg}</div>
                        <div class="tst-swipe-divider" style="left:${ui.swipePercent}%"></div>
                      </div>
                    </div>`
                  : `<div class="tst-overlay-stage">
                      <div class="tst-overlay-base">${vdiff.baselineSvg}</div>
                      <div class="tst-overlay-top">${vdiff.actualSvg}</div>
                    </div>`
            : `<div class="tst-empty">No visual snapshot captured for this scenario yet. Select a Visual Diff scenario or click <strong>▶ Run All</strong>.</div>`
        }
      </div>
    `;
  } else if (ui.activeTab === 'tree_diff') {
    const uiDiffs = selectedResult?.uiTreeDiffs || [];
    const logicDiffs = selectedResult?.logicTreeDiffs || [];
    mainTabHtml = `
      <div class="tst-tree-grid">
        <div class="tst-tree-col scroller">
          <div class="tst-section-head">
            <span>UI Visual Tree Diff (${uiDiffs.length} delta${uiDiffs.length === 1 ? '' : 's'})</span>
          </div>
          ${
            uiDiffs.length > 0
              ? uiDiffs
                  .map(
                    (d) => `<div class="tst-diff-row ${d.severity}">
                      <span class="tst-diff-kind">${escapeHtml(d.changeKind)}</span>
                      <strong>${escapeHtml(d.nodeName)}</strong> <code>${escapeHtml(d.field)}</code>
                      <div class="tst-diff-vals">${d.before !== undefined ? `<del>${escapeHtml(d.before)}</del>` : ''} ${d.after !== undefined ? `<ins>${escapeHtml(d.after)}</ins>` : ''}</div>
                    </div>`
                  )
                  .join('')
              : '<div class="tst-ok-card">✓ 0 UI Visual Tree differences vs baseline (structure, text, visibility, bounds & ARIA match).</div>'
          }
          <div class="tst-section-head" style="margin-top:12px"><span>Live Captured UI Visual Tree</span></div>
          <div class="tst-tree-box">${renderUiTreeHtml(selectedResult?.finalUiTree || [])}</div>
        </div>

        <div class="tst-tree-col scroller">
          <div class="tst-section-head">
            <span>Logic &amp; ViewModel Tree Diff (${logicDiffs.length} delta${logicDiffs.length === 1 ? '' : 's'})</span>
          </div>
          ${
            logicDiffs.length > 0
              ? logicDiffs
                  .map(
                    (d) => `<div class="tst-diff-row ${d.severity}">
                      <span class="tst-diff-kind">${escapeHtml(d.changeKind)}</span>
                      <strong>${escapeHtml(d.name)}</strong>
                      <div class="tst-diff-vals">${d.before !== undefined ? `<del>${escapeHtml(d.before)}</del>` : ''} ${d.after !== undefined ? `<ins>${escapeHtml(d.after)}</ins>` : ''}</div>
                    </div>`
                  )
                  .join('')
              : '<div class="tst-ok-card">✓ 0 Logic / ViewModel Tree regressions vs baseline.</div>'
          }
          <div class="tst-section-head" style="margin-top:12px"><span>Live ViewModel &amp; Formal Invariant Tree</span></div>
          <div class="tst-tree-box">
            ${
              selectedResult
                ? `<div class="tst-logic-section">
                    <div class="tst-logic-h">States</div>
                    ${Object.entries(selectedResult.finalLogicTree.states)
                      .map(([k, v]) => `<div class="tst-logic-row"><code>${escapeHtml(k)}</code> = <strong>${escapeHtml(JSON.stringify(v))}</strong></div>`)
                      .join('') || '<div class="tst-muted">(none)</div>'}
                    <div class="tst-logic-h">Computed &amp; Predicates</div>
                    ${Object.entries(selectedResult.finalLogicTree.computed)
                      .map(([k, v]) => `<div class="tst-logic-row"><code>Σ ${escapeHtml(k)}</code> = <strong>${escapeHtml(JSON.stringify(v))}</strong></div>`)
                      .join('') || '<div class="tst-muted">(none)</div>'}
                    <div class="tst-logic-h">Formal Invariants</div>
                    ${selectedResult.finalLogicTree.invariants
                      .map(
                        (inv) =>
                          `<div class="tst-logic-row ${inv.holds ? 'ok' : 'err'}"><span>${inv.holds ? '✓' : '✗'} ${escapeHtml(inv.name)}</span> <code>${escapeHtml(inv.expr)}</code></div>`
                      )
                      .join('') || '<div class="tst-muted">(none)</div>'}
                  </div>`
                : ''
            }
          </div>
        </div>
      </div>
    `;
  } else if (ui.activeTab === 'generator') {
    const profiles = listTargetTestingProfiles();
    const project = getOrGenerateTargetProject(state, suite);
    const activeProfile = project.profile;
    const files = Object.keys(project.files).sort();
    const activeFileContent = project.files[ui.genSelectedFile] || '';

    mainTabHtml = `
      <div class="tst-gen-wrap">
        <div class="tst-gen-controls">
          <label class="tst-field">
            <span>Target Platform (${profiles.length} Targets)</span>
            <select id="tstGenTargetSel" class="tst-sel">
              ${profiles
                .map(
                  (p) =>
                    `<option value="${escapeHtml(p.targetId)}"${p.targetId === ui.genTargetId ? ' selected' : ''}>[${escapeHtml(p.category.toUpperCase())}] ${escapeHtml(p.label)}</option>`
                )
                .join('')}
            </select>
          </label>
          <label class="tst-field">
            <span>Unit &amp; Headless UI Framework</span>
            <select id="tstGenUnitFwSel" class="tst-sel">
              ${activeProfile.unitFrameworks
                .map((f) => `<option value="${escapeHtml(f.id)}"${f.id === project.unitFramework.id ? ' selected' : ''}>${escapeHtml(f.label)}</option>`)
                .join('')}
            </select>
          </label>
          <label class="tst-field">
            <span>E2E Automation Framework</span>
            <select id="tstGenE2eFwSel" class="tst-sel">
              ${activeProfile.e2eFrameworks
                .map((f) => `<option value="${escapeHtml(f.id)}"${f.id === project.e2eFramework.id ? ' selected' : ''}>${escapeHtml(f.label)}</option>`)
                .join('')}
            </select>
          </label>
          <div class="tst-gen-toggles">
            <label><input type="checkbox" id="tstGenVisualChk"${ui.genIncludeVisual ? ' checked' : ''} /> Visual &amp; Tree Baselines</label>
            <label><input type="checkbox" id="tstGenE2eChk"${ui.genIncludeE2E ? ' checked' : ''} /> E2E Suite</label>
            <label><input type="checkbox" id="tstGenCiChk"${ui.genIncludeCi ? ' checked' : ''} /> CI Workflow</label>
          </div>
          <div class="tst-gen-actions">
            <button type="button" class="tst-mini-btn" id="tstWriteVfsBtn">📁 Write to VFS</button>
            <button type="button" class="tst-mini-btn accent" id="tstDownloadZipBtn">⬇ Download Test Project (.zip)</button>
          </div>
        </div>

        <div class="tst-gen-meta">
          <span><strong>Driver:</strong> ${escapeHtml(activeProfile.headlessDriver)}</span>
          <span><strong>Run Unit:</strong> <code>${escapeHtml(project.unitFramework.runnerCmd)}</code></span>
          <span><strong>Run E2E:</strong> <code>${escapeHtml(project.e2eFramework.runnerCmd)}</code></span>
          <span><strong>Visual Diff:</strong> ${escapeHtml(activeProfile.visualDiffTools.join(' · '))}</span>
        </div>

        <div class="tst-gen-split">
          <aside class="tst-gen-files scroller">
            <div class="tst-gen-files-head">Generated Test Files (${files.length})</div>
            ${files
              .map(
                (f) => `<button type="button" class="tst-file-btn${f === ui.genSelectedFile ? ' active' : ''}" data-tst-file="${escapeHtml(f)}">${escapeHtml(f)}</button>`
              )
              .join('')}
          </aside>
          <div class="tst-gen-code scroller">
            <div class="tst-gen-code-head">
              <span>${escapeHtml(ui.genSelectedFile)}</span>
              <span class="tst-muted">${activeFileContent.split('\n').length} lines · ${(activeFileContent.length / 1024).toFixed(1)} KB</span>
            </div>
            <pre class="tst-code-pre">${escapeHtml(activeFileContent)}</pre>
          </div>
        </div>
      </div>
    `;
  } else if (ui.activeTab === 'universal_e2e') {
    const drivers = listUniversalE2EDrivers();
    const activeDriver = drivers.find((d) => d.id === ui.e2eDriver) || drivers[0];
    if (!activeDriver.supportedLanguages.includes(ui.e2eLang)) {
      ui.e2eLang = activeDriver.supportedLanguages[0] || 'ts';
    }
    const e2eProj = getOrGenerateUniversalE2E(state, suite);
    const e2eFiles = Object.keys(e2eProj.files);
    const e2eContent = e2eProj.files[ui.e2eSelectedFile] || e2eProj.files[e2eFiles[0]] || '';

    mainTabHtml = `
      <div class="tst-gen-wrap">
        <div class="tst-gen-controls">
          <label class="tst-ctrl">
            <span>Universal E2E Driver (8 Frameworks · 1 Node Graph)</span>
            <select id="tstE2EDriverSel" class="tst-sel">
              ${drivers
                .map(
                  (d) =>
                    `<option value="${escapeHtml(d.id)}"${d.id === ui.e2eDriver ? ' selected' : ''}>${escapeHtml(d.label)} [${escapeHtml(d.scope)}]</option>`
                )
                .join('')}
            </select>
          </label>
          <label class="tst-ctrl">
            <span>Language Binding</span>
            <select id="tstE2ELangSel" class="tst-sel">
              ${activeDriver.supportedLanguages
                .map(
                  (l) =>
                    `<option value="${l}"${l === ui.e2eLang ? ' selected' : ''}>${l === 'ts' ? 'TypeScript' : l === 'python' ? 'Python' : l === 'java' ? 'Java (JUnit 5)' : 'C# (NUnit)'}</option>`
                )
                .join('')}
            </select>
          </label>
          <label class="tst-ctrl">
            <span>Target Base URL</span>
            <input type="text" id="tstE2EBaseUrlInput" class="tst-search" value="${escapeHtml(ui.e2eBaseUrl)}" />
          </label>
          <div class="tst-ctrl-checks">
            <label><input type="checkbox" id="tstE2EProofsChk"${ui.e2eIncludeProofs ? ' checked' : ''} /> Lean 4 Proofs</label>
            <label><input type="checkbox" id="tstE2EBaseChk"${ui.e2eIncludeBaselines ? ' checked' : ''} /> Tree/Visual Baselines</label>
            <label><input type="checkbox" id="tstE2ECiChk"${ui.e2eIncludeCi ? ' checked' : ''} /> CI Workflow</label>
          </div>
          <div class="tst-ctrl-btns">
            <button type="button" class="tst-mini-btn" id="tstE2EWriteVfsBtn">📁 Write to VFS</button>
            <button type="button" class="tst-mini-btn accent" id="tstE2EDownloadZipBtn">⬇ Download ${escapeHtml(activeDriver.id)} (.zip)</button>
            <button type="button" class="tst-mini-btn accent" id="tstE2EDownloadAllBtn">⬇ ALL 8 Drivers Bundle (.zip)</button>
          </div>
        </div>

        <div class="tst-gen-meta">
          <span><strong>Platforms:</strong> ${escapeHtml(activeDriver.platforms.join(', '))}</span>
          <span><strong>Install:</strong> <code>${escapeHtml(activeDriver.installCmd)}</code></span>
          <span><strong>Run:</strong> <code>${escapeHtml(activeDriver.runCmd)}</code></span>
          <span><strong>Summary:</strong> ${escapeHtml(e2eProj.summary)}</span>
        </div>

        <div class="tst-gen-split">
          <aside class="tst-gen-files scroller">
            <div class="tst-gen-files-head">${escapeHtml(activeDriver.label)} (${e2eFiles.length} files)</div>
            ${e2eFiles
              .map(
                (f) =>
                  `<button type="button" class="tst-file-btn${f === ui.e2eSelectedFile ? ' active' : ''}" data-tst-e2e-file="${escapeHtml(f)}">${escapeHtml(f)}</button>`
              )
              .join('')}
          </aside>
          <div class="tst-gen-code scroller">
            <div class="tst-gen-code-head">
              <span>${escapeHtml(ui.e2eSelectedFile)}</span>
              <span class="tst-muted">${e2eContent.split('\n').length} lines · ${(e2eContent.length / 1024).toFixed(1)} KB</span>
            </div>
            <pre class="tst-code-pre">${escapeHtml(e2eContent)}</pre>
          </div>
        </div>
      </div>
    `;
  } else if (ui.activeTab === 'lean_proofs') {
    const g = toRuntimeGraph(state);
    const proofReport = verifyTestSuiteWithLeanProofs(g, suite);
    ui.lastProofReport = proofReport;
    mainTabHtml = `
      <div class="tst-reports-wrap scroller">
        <div class="tst-kpi-grid">
          <div class="tst-kpi"><small>Lean 4 Proof Status</small><strong>${proofReport.allProved ? '✓ ALL PROVED' : '⚠ REFUTED'}</strong><span>${proofReport.provedCount}/${proofReport.totalCount} obligations verified</span></div>
          <div class="tst-kpi"><small>Initial State</small><strong>${proofReport.obligations.filter((o) => o.category === 'init' && o.status === 'proved').length}</strong><span>init_satisfies_invariants</span></div>
          <div class="tst-kpi"><small>Inductive Actions</small><strong>${proofReport.obligations.filter((o) => o.category === 'inductive_step' && o.status === 'proved').length}</strong><span>step_preserves_invariants</span></div>
          <div class="tst-kpi"><small>Scenario Traces</small><strong>${proofReport.obligations.filter((o) => o.category === 'trace_soundness' && o.status === 'proved').length}</strong><span>E2E trace soundness</span></div>
          <div class="tst-kpi"><small>Guard Safety</small><strong>${proofReport.obligations.filter((o) => o.category === 'guard_safety' && o.status === 'proved').length}</strong><span>No invalid transitions</span></div>
        </div>

        <div class="tst-export-bar" style="margin-bottom:12px;align-items:center">
          <button type="button" class="tst-mini-btn accent" id="tstProofKernelBtn">λ Verify in Real Lean 4 Kernel</button>
          <button type="button" class="tst-mini-btn" id="tstProofDownloadBtn">⬇ Download ${escapeHtml(proofReport.moduleName)}TestProofs.lean</button>
          <button type="button" class="tst-mini-btn" id="tstProofWriteVfsBtn">📁 Write Proofs to VFS</button>
          <span id="tstProofKernelStatus" class="tst-muted" role="status" aria-live="polite"></span>
        </div>

        <div class="tst-section-head"><span>Formal Lean 4 Proof Obligations (${proofReport.obligations.length})</span></div>
        <div class="tst-step-list" style="margin-bottom:14px">
          ${proofReport.obligations
            .map(
              (ob) => `<div class="tst-step-row ${ob.status === 'proved' ? 'passed' : 'failed'}">
                <span class="tst-step-dot ${ob.status === 'proved' ? 'passed' : 'failed'}">${ob.status === 'proved' ? '✓' : '✗'}</span>
                <span class="tst-step-kind">${escapeHtml(ob.category)}</span>
                <span class="tst-step-label"><strong>${escapeHtml(ob.theoremName)}</strong> — ${escapeHtml(ob.detail)}</span>
              </div>`
            )
            .join('')}
        </div>

        <div class="tst-section-head"><span>Generated Lean 4 Proof Module (${proofReport.leanCode.split('\n').length} lines)</span></div>
        <div class="tst-gen-code scroller" style="max-height:340px">
          <pre class="tst-code-pre">${escapeHtml(proofReport.leanCode)}</pre>
        </div>
      </div>
    `;
  } else if (ui.activeTab === 'sample_examples') {
    const allSamples = listAllSampleTestingExamples();
    const combined = [...allSamples.presets, ...allSamples.solutions].filter((ex) => {
      if (ui.sampleKindFilter !== 'all' && ex.kind !== ui.sampleKindFilter) return false;
      if (ui.sampleFilter.trim()) {
        const q = ui.sampleFilter.toLowerCase();
        return (
          ex.key.toLowerCase().includes(q) ||
          ex.title.toLowerCase().includes(q) ||
          ex.domain.toLowerCase().includes(q) ||
          ex.recommendedDrivers.some((d) => d.includes(q))
        );
      }
      return true;
    });
    const lastEx = ui.lastSampleExec;

    mainTabHtml = `
      <div class="tst-reports-wrap scroller">
        <div class="tst-gen-controls" style="margin-bottom:10px">
          <label class="tst-ctrl" style="flex:1">
            <span>Search ALL ${allSamples.totalCount} Sample Testing Examples (${allSamples.presets.length} Presets + ${allSamples.solutions.length} Solutions)</span>
            <input type="text" id="tstSampleSearchInput" class="tst-search" placeholder="Filter by sample name, domain, appium, selenium, lean4…" value="${escapeHtml(ui.sampleFilter)}" />
          </label>
          <label class="tst-ctrl">
            <span>Sample Kind</span>
            <select id="tstSampleKindSel" class="tst-sel">
              <option value="all"${ui.sampleKindFilter === 'all' ? ' selected' : ''}>All (${allSamples.totalCount})</option>
              <option value="preset"${ui.sampleKindFilter === 'preset' ? ' selected' : ''}>Presets (${allSamples.presets.length})</option>
              <option value="solution_template"${ui.sampleKindFilter === 'solution_template' ? ' selected' : ''}>Solutions (${allSamples.solutions.length})</option>
            </select>
          </label>
        </div>

        ${
          lastEx
            ? `<div class="tst-ok-card" style="margin-bottom:12px">
                <strong>🧪 Executed &amp; Proved: ${escapeHtml(lastEx.example.title)} (${escapeHtml(lastEx.example.key)})</strong><br/>
                Headless: <strong>${lastEx.headlessResult.passedScenarios}/${lastEx.headlessResult.totalScenarios} passed (${lastEx.headlessResult.passRatePct}%)</strong> · Coverage ${lastEx.headlessResult.coverage.overallPct}% ·
                Lean 4 Proofs: <strong>${lastEx.leanProofReport.provedCount}/${lastEx.leanProofReport.totalCount} proved</strong><br/>
                <span class="tst-muted">Recommended E2E Drivers: ${escapeHtml(lastEx.example.recommendedDrivers.join(', '))} · Focus: ${escapeHtml(lastEx.example.leanProofFocus)}</span>
              </div>`
            : ''
        }

        <div class="tst-step-list">
          ${combined
            .map(
              (ex) => `<div class="tst-step-row passed" style="justify-content:space-between;gap:8px;cursor:default">
                <div style="display:flex;flex-direction:column;gap:2px;text-align:left;min-width:0;flex:1">
                  <div><strong>${escapeHtml(ex.title)}</strong> <span class="tst-tag mode">${ex.kind === 'preset' ? 'Preset' : 'Solution'}</span> <span class="tst-tag">${escapeHtml(ex.domain)}</span></div>
                  <div class="tst-muted" style="font-size:11px">${escapeHtml(ex.summary)} · Drivers: ${escapeHtml(ex.recommendedDrivers.slice(0, 5).join(', '))}</div>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0">
                  <button type="button" class="tst-mini-btn accent" data-tst-run-sample="${escapeHtml(ex.kind)}:${escapeHtml(ex.key)}">▶ Run &amp; Prove</button>
                  <button type="button" class="tst-mini-btn" data-tst-load-sample="${escapeHtml(ex.kind)}:${escapeHtml(ex.key)}">📥 Load Suite</button>
                </div>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  } else {
    // Reports & Coverage tab
    const cov = report?.coverage;
    const failed = report?.results.filter((r) => r.status === 'failed') || [];
    mainTabHtml = `
      <div class="tst-reports-wrap scroller">
        <div class="tst-kpi-grid">
          <div class="tst-kpi"><small>Pass Rate</small><strong>${report?.passRatePct ?? 100}%</strong><span>${report?.passedScenarios ?? 0}/${report?.totalScenarios ?? 0} scenarios</span></div>
          <div class="tst-kpi"><small>Overall Coverage</small><strong>${cov?.overallPct ?? 100}%</strong><span>States · Actions · Invariants · UI</span></div>
          <div class="tst-kpi"><small>Action Coverage</small><strong>${cov?.actionsPct ?? 100}%</strong><span>${cov?.actionsCovered ?? 0}/${cov?.actionsTotal ?? 0} actions exercised</span></div>
          <div class="tst-kpi"><small>Invariant Proofs</small><strong>${cov?.invariantsPct ?? 100}%</strong><span>${cov?.invariantsCovered ?? 0}/${cov?.invariantsTotal ?? 0} verified</span></div>
          <div class="tst-kpi"><small>Execution Time</small><strong>${report?.durationMs ?? 0}ms</strong><span>Headless deterministic runner</span></div>
        </div>

        <div class="tst-cov-bars">
          ${(
            [
              ['States Coverage', cov?.statesPct ?? 100],
              ['Action Transitions Coverage', cov?.actionsPct ?? 100],
              ['Formal Invariants Coverage', cov?.invariantsPct ?? 100],
              ['UI Visual Widgets Coverage', cov?.widgetsPct ?? 100]
            ] as Array<[string, number]>
          )
            .map(
              ([lbl, p]) => `<div class="tst-cov-row">
                <div class="tst-cov-lbl"><span>${lbl}</span><strong>${p}%</strong></div>
                <div class="tst-cov-track"><div class="tst-cov-fill" style="width:${p}%"></div></div>
              </div>`
            )
            .join('')}
        </div>

        <div class="tst-export-bar">
          <button type="button" class="tst-mini-btn accent" id="tstExpHtmlBtn">⬇ Export Interactive HTML Report</button>
          <button type="button" class="tst-mini-btn" id="tstExpJunitBtn">⬇ Export JUnit XML</button>
          <button type="button" class="tst-mini-btn" id="tstExpSarifBtn">⬇ Export SARIF 2.1.0</button>
          <button type="button" class="tst-mini-btn" id="tstExpMdBtn">⬇ Export Markdown Summary</button>
          <button type="button" class="tst-mini-btn" id="tstExpJsonBtn">⬇ Export JSON Report</button>
        </div>

        <div class="tst-section-head" style="margin-top:14px"><span>Diagnostics &amp; Failure Report (${failed.length} failed)</span></div>
        ${
          failed.length > 0
            ? failed
                .map(
                  (f) => `<div class="tst-err-card">
                    <div class="tst-err-title">✗ ${escapeHtml(f.title)} (${escapeHtml(f.mode)})</div>
                    <div>${escapeHtml(f.errorSummary || 'Scenario failed')}</div>
                  </div>`
                )
                .join('')
            : '<div class="tst-ok-card">✓ Zero test failures! All Unit, Headless UI, Visual Diff, Tree Diff, TUI, A11y & Fuzz checks passed.</div>'
        }
      </div>
    `;
  }

  host.innerHTML = `
    <div class="tst-studio-shell">
      <header class="tst-topbar">
        <div class="tst-topbar-left">
          <strong class="tst-title">🧪 Automated Testing Studio</strong>
          <span class="tst-pill ${passBadgeCls}">${passBadgeTxt}</span>
          ${report ? `<span class="tst-pill cov">Coverage ${report.coverage.overallPct}%</span>` : ''}
        </div>
        <div class="tst-topbar-actions">
          <button type="button" class="tst-btn primary" id="tstRunAllBtn" title="Run all scenarios in the current test suite">▶ Run All</button>
          <button type="button" class="tst-btn" id="tstAutoModBtn" title="Auto-generate Unit, UI, Visual, TUI, A11y & Fuzz scenarios for active module">⚡ Auto-Gen Module</button>
          <button type="button" class="tst-btn" id="tstAutoSlnBtn" title="Auto-generate full cross-screen Solution + E2E test suite">⚡ Full Solution + E2E</button>
          <button type="button" class="tst-btn" id="tstUpdateBaselinesBtn" title="Re-run and approve all Visual & Tree baselines">📸 Update Baselines</button>
          <button type="button" class="tst-btn" id="tstOpenGraphBtn" title="Open this test suite as an editable Atomic Testing Node Graph">◈ Open Test Graph</button>
        </div>
      </header>

      <div class="tst-body">
        <aside class="tst-rail">
          <div class="tst-rail-head">
            <input type="text" class="tst-search" id="tstSearchInput" placeholder="Filter scenarios…" value="${escapeHtml(ui.searchQuery)}" aria-label="Filter test scenarios" />
            <button type="button" class="tst-mini-btn" id="tstNewScnBtn" title="Add custom UI test scenario">+ New</button>
          </div>
          <div class="tst-filter-chips">
            ${(
              [
                ['all', 'All'],
                ['unit', 'Unit'],
                ['headless_ui', 'UI'],
                ['visual_diff', 'Visual'],
                ['tui_headless', 'TUI'],
                ['a11y_audit', 'A11y'],
                ['property_fuzz', 'Fuzz'],
                ['e2e', 'E2E']
              ] as Array<['all' | TestExecutionMode, string]>
            )
              .map(
                ([m, lbl]) =>
                  `<button type="button" class="tst-chip${ui.filterMode === m ? ' active' : ''}" data-tst-filter="${m}">${lbl}</button>`
              )
              .join('')}
          </div>
          <div class="tst-scn-list scroller">
            ${filteredScenarios
              .map((sc) => {
                const res = report?.results.find((r) => r.scenarioId === sc.id);
                const st = res?.status || 'idle';
                return `<button type="button" class="tst-scn-item${sc.id === ui.selectedScenarioId ? ' active' : ''}" data-tst-scn="${escapeHtml(sc.id)}">
                  <span class="tst-step-dot ${st}">${st === 'passed' ? '✓' : st === 'failed' ? '✗' : '○'}</span>
                  <div class="tst-scn-info">
                    <div class="tst-scn-title">${escapeHtml(sc.title)}</div>
                    <div class="tst-scn-sub">${escapeHtml(sc.mode)} · ${sc.viewportPreset} · ${sc.steps.length} steps${res ? ` · ${res.durationMs}ms` : ''}</div>
                  </div>
                </button>`;
              })
              .join('')}
          </div>
        </aside>

        <section class="tst-main">
          <nav class="tst-tabs" role="tablist">
            ${(
              [
                ['trace', '▶ Trace & Scenarios'],
                ['visual_diff', '🔍 Visual Diff'],
                ['tree_diff', '🌳 UI & Logic Tree Diff'],
                ['universal_e2e', '🌐 Universal E2E (8 Drivers)'],
                ['lean_proofs', 'λ Lean 4 Proofs'],
                ['sample_examples', `📚 Sample Examples (${listAllSampleTestingExamples().totalCount})`],
                ['generator', '⚙ 45-Target Generator'],
                ['reports', '📊 Reports & Coverage']
              ] as Array<[TestingTab, string]>
            )
              .map(
                ([tab, lbl]) =>
                  `<button type="button" role="tab" aria-selected="${ui.activeTab === tab}" class="tst-tab${ui.activeTab === tab ? ' active' : ''}" data-tst-tab="${tab}">${lbl}</button>`
              )
              .join('')}
          </nav>
          <div class="tst-tab-body">${mainTabHtml}</div>
        </section>
      </div>
    </div>
  `;

  wireTestingStudioEvents(host, state, suite, callbacks);
}

function wireTestingStudioEvents(
  host: HTMLElement,
  state: StudioState,
  suite: LeanUITestSuite,
  callbacks?: StudioCallbacks
): void {
  const rerender = () => renderTestingStudioStage(state, callbacks);

  host.querySelector<HTMLButtonElement>('#tstRunAllBtn')?.addEventListener('click', () => {
    const r = executeTests(state);
    showToast(`Ran ${r.totalScenarios} scenario(s): ${r.passedScenarios} passed, ${r.failedScenarios} failed (${r.durationMs}ms)`);
    rerender();
  });

  host.querySelector<HTMLButtonElement>('#tstRunOneBtn')?.addEventListener('click', () => {
    if (!ui.selectedScenarioId) return;
    const r = executeTests(state, { scenarioIds: [ui.selectedScenarioId] });
    showToast(`Scenario result: ${r.passedScenarios}/${r.totalScenarios} passed (${r.durationMs}ms)`);
    rerender();
  });

  host.querySelector<HTMLButtonElement>('#tstAutoModBtn')?.addEventListener('click', () => {
    const g = toRuntimeGraph(state);
    const scns = autoGenerateTestsForModule(g, { moduleId: state.activeModuleId || undefined, moduleName: g.title || 'App' });
    suite.scenarios = scns;
    suite.updatedAt = new Date().toISOString();
    ui.selectedScenarioId = scns[0]?.id || null;
    executeTests(state);
    showToast(`Auto-generated ${scns.length} automated test scenarios for '${g.title || 'App'}'`);
    rerender();
  });

  host.querySelector<HTMLButtonElement>('#tstAutoSlnBtn')?.addEventListener('click', () => {
    const full = autoGenerateTestsForSolution(state.solution);
    state.solution.testSuites = [full];
    ui.selectedScenarioId = full.scenarios[0]?.id || null;
    executeTests(state);
    showToast(`Auto-generated ${full.scenarios.length} full-solution + E2E scenarios across all modules!`);
    rerender();
  });

  host.querySelector<HTMLButtonElement>('#tstUpdateBaselinesBtn')?.addEventListener('click', () => {
    const r = executeTests(state, { updateBaselines: true });
    showToast(`Updated ${Object.keys(r.updatedBaselines).length} Visual Raster, UI Tree & Logic Tree baseline(s)`);
    rerender();
  });

  host.querySelector<HTMLButtonElement>('#tstApproveBaselineBtn')?.addEventListener('click', () => {
    const r = executeTests(state, {
      scenarioIds: ui.selectedScenarioId ? [ui.selectedScenarioId] : undefined,
      updateBaselines: true
    });
    showToast(`Approved baseline snapshot (${Object.keys(r.updatedBaselines).length} updated)`);
    rerender();
  });

  host.querySelector<HTMLButtonElement>('#tstOpenGraphBtn')?.addEventListener('click', () => {
    if (openTestGraphCallback) {
      openTestGraphCallback(`${suite.name} (Atomic Graph)`, suite);
    } else {
      const g = testSuiteToSpecGraph(suite);
      showToast(`Built Atomic Test Graph (${g.nodes.length} nodes, ${g.edges.length} edges)`);
    }
  });

  host.querySelector<HTMLButtonElement>('#tstNewScnBtn')?.addEventListener('click', () => {
    const g = toRuntimeGraph(state);
    const scn: LeanUITestScenario = {
      id: `scn_custom_${uid('c')}`,
      title: `Custom Scenario #${suite.scenarios.length + 1}`,
      mode: 'headless_ui',
      moduleId: state.activeModuleId || undefined,
      moduleName: g.title || 'App',
      tags: ['@custom', '@ui'],
      priority: 'high',
      viewportPreset: 'desktop',
      steps: [
        {
          id: uid('st'),
          kind: 'assert',
          label: 'Verify initial invariants hold',
          assertOp: 'invariantHolds',
          expected: 'true'
        },
        {
          id: uid('st'),
          kind: 'snapshot',
          label: 'Capture Visual & Tree Snapshot',
          snapshotKind: 'visual_raster',
          baselineKey: `custom_${suite.scenarios.length + 1}`,
          maxPixelDiffPct: 0.5
        }
      ]
    };
    suite.scenarios.unshift(scn);
    ui.selectedScenarioId = scn.id;
    executeTests(state);
    rerender();
  });

  host.querySelector<HTMLButtonElement>('#tstAddStepBtn')?.addEventListener('click', () => {
    const scn = suite.scenarios.find((s) => s.id === ui.selectedScenarioId);
    if (!scn) return;
    scn.steps.push({
      id: uid('st'),
      kind: 'assert',
      label: `Verify invariants hold (step ${scn.steps.length + 1})`,
      assertOp: 'invariantHolds',
      expected: 'true'
    });
    executeTests(state, { scenarioIds: [scn.id] });
    rerender();
  });

  host.querySelector<HTMLSelectElement>('#tstScnViewportSel')?.addEventListener('change', (e) => {
    const scn = suite.scenarios.find((s) => s.id === ui.selectedScenarioId);
    if (!scn) return;
    scn.viewportPreset = (e.target as HTMLSelectElement).value as 'desktop' | 'tablet' | 'mobile';
    executeTests(state, { scenarioIds: [scn.id] });
    rerender();
  });

  host.querySelector<HTMLInputElement>('#tstSearchInput')?.addEventListener('input', (e) => {
    const inp = e.target as HTMLInputElement;
    const pos = inp.selectionStart ?? inp.value.length;
    ui.searchQuery = inp.value;
    rerender();
    const next = host.querySelector<HTMLInputElement>('#tstSearchInput');
    if (next) {
      next.focus();
      next.setSelectionRange(pos, pos);
    }
  });

  host.querySelectorAll<HTMLButtonElement>('[data-tst-filter]').forEach((b) => {
    b.addEventListener('click', () => {
      ui.filterMode = b.dataset.tstFilter as TestingStudioUiState['filterMode'];
      rerender();
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-tst-scn]').forEach((b) => {
    b.addEventListener('click', () => {
      ui.selectedScenarioId = b.dataset.tstScn!;
      ui.selectedStepIndex = 0;
      rerender();
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-tst-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      ui.activeTab = b.dataset.tstTab as TestingTab;
      rerender();
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-tst-step]').forEach((b) => {
    b.addEventListener('click', () => {
      ui.selectedStepIndex = Number(b.dataset.tstStep || '0');
      rerender();
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-tst-vdmode]').forEach((b) => {
    b.addEventListener('click', () => {
      ui.visualDiffMode = b.dataset.tstVdmode as VisualDiffMode;
      rerender();
    });
  });

  host.querySelector<HTMLInputElement>('#tstSwipeRange')?.addEventListener('input', (e) => {
    ui.swipePercent = Number((e.target as HTMLInputElement).value);
    const clip = host.querySelector<HTMLElement>('.tst-swipe-clip');
    const div = host.querySelector<HTMLElement>('.tst-swipe-divider');
    if (clip) clip.style.clipPath = `inset(0 ${100 - ui.swipePercent}% 0 0)`;
    if (div) div.style.left = `${ui.swipePercent}%`;
    const lbls = host.querySelectorAll<HTMLElement>('.tst-swipe-controls span');
    const actualLbl = lbls[lbls.length - 1];
    if (actualLbl) actualLbl.textContent = `Actual (${ui.swipePercent}%)`;
  });

  // 44-Target Test Generator events
  host.querySelector<HTMLSelectElement>('#tstGenTargetSel')?.addEventListener('change', (e) => {
    ui.genTargetId = (e.target as HTMLSelectElement).value;
    ui.genUnitFw = '';
    ui.genE2eFw = '';
    ui.genSelectedFile = '';
    rerender();
  });
  host.querySelector<HTMLSelectElement>('#tstGenUnitFwSel')?.addEventListener('change', (e) => {
    ui.genUnitFw = (e.target as HTMLSelectElement).value;
    rerender();
  });
  host.querySelector<HTMLSelectElement>('#tstGenE2eFwSel')?.addEventListener('change', (e) => {
    ui.genE2eFw = (e.target as HTMLSelectElement).value;
    rerender();
  });
  host.querySelector<HTMLInputElement>('#tstGenVisualChk')?.addEventListener('change', (e) => {
    ui.genIncludeVisual = (e.target as HTMLInputElement).checked;
    rerender();
  });
  host.querySelector<HTMLInputElement>('#tstGenE2eChk')?.addEventListener('change', (e) => {
    ui.genIncludeE2E = (e.target as HTMLInputElement).checked;
    rerender();
  });
  host.querySelector<HTMLInputElement>('#tstGenCiChk')?.addEventListener('change', (e) => {
    ui.genIncludeCi = (e.target as HTMLInputElement).checked;
    rerender();
  });
  host.querySelectorAll<HTMLButtonElement>('[data-tst-file]').forEach((b) => {
    b.addEventListener('click', () => {
      ui.genSelectedFile = b.dataset.tstFile!;
      rerender();
    });
  });
  host.querySelector<HTMLButtonElement>('#tstDownloadZipBtn')?.addEventListener('click', () => {
    const { zipBytes, filename, project } = generateTestProjectZipForTarget(
      { kind: 'graph', graph: toRuntimeGraph(state) },
      ui.genTargetId,
      {
        unitFramework: ui.genUnitFw || undefined,
        e2eFramework: ui.genE2eFw || undefined,
        suite,
        includeVisualDiff: ui.genIncludeVisual,
        includeE2E: ui.genIncludeE2E,
        includeCiWorkflow: ui.genIncludeCi
      }
    );
    downloadFile(filename, zipBytes, 'application/zip');
    showToast(`Downloaded aligned test project: ${filename} (${Object.keys(project.files).length} files)`);
  });
  host.querySelector<HTMLButtonElement>('#tstWriteVfsBtn')?.addEventListener('click', () => {
    const proj = getOrGenerateTargetProject(state, suite);
    const prefix = `/workspace/tests/${proj.targetId}`;
    writeFilesToVfsCallback?.(prefix, proj.files);
    showToast(`Wrote ${Object.keys(proj.files).length} aligned test files to ${prefix}/`);
  });

  // Universal E2E (Appium / Selenium / All Browser Runners) events
  host.querySelector<HTMLSelectElement>('#tstE2EDriverSel')?.addEventListener('change', (e) => {
    ui.e2eDriver = (e.target as HTMLSelectElement).value as UniversalE2EDriverId;
    ui.e2eSelectedFile = '';
    rerender();
  });
  host.querySelector<HTMLSelectElement>('#tstE2ELangSel')?.addEventListener('change', (e) => {
    ui.e2eLang = (e.target as HTMLSelectElement).value as UniversalE2ELanguage;
    ui.e2eSelectedFile = '';
    rerender();
  });
  host.querySelector<HTMLInputElement>('#tstE2EBaseUrlInput')?.addEventListener('change', (e) => {
    ui.e2eBaseUrl = (e.target as HTMLInputElement).value.trim() || 'http://localhost:4173';
    rerender();
  });
  host.querySelector<HTMLInputElement>('#tstE2EProofsChk')?.addEventListener('change', (e) => {
    ui.e2eIncludeProofs = (e.target as HTMLInputElement).checked;
    rerender();
  });
  host.querySelector<HTMLInputElement>('#tstE2EBaseChk')?.addEventListener('change', (e) => {
    ui.e2eIncludeBaselines = (e.target as HTMLInputElement).checked;
    rerender();
  });
  host.querySelector<HTMLInputElement>('#tstE2ECiChk')?.addEventListener('change', (e) => {
    ui.e2eIncludeCi = (e.target as HTMLInputElement).checked;
    rerender();
  });
  host.querySelectorAll<HTMLButtonElement>('[data-tst-e2e-file]').forEach((b) => {
    b.addEventListener('click', () => {
      ui.e2eSelectedFile = b.dataset.tstE2eFile!;
      rerender();
    });
  });
  host.querySelector<HTMLButtonElement>('#tstE2EWriteVfsBtn')?.addEventListener('click', () => {
    const proj = getOrGenerateUniversalE2E(state, suite);
    const prefix = `/workspace/tests/e2e-${proj.driverId}-${proj.language}`;
    writeFilesToVfsCallback?.(prefix, proj.files);
    showToast(`Wrote ${Object.keys(proj.files).length} ${proj.profile.label} files to ${prefix}/`);
  });
  host.querySelector<HTMLButtonElement>('#tstE2EDownloadZipBtn')?.addEventListener('click', () => {
    const { zipBytes, filename, project } = generateUniversalE2EZip({ kind: 'graph', graph: toRuntimeGraph(state) }, ui.e2eDriver, {
      language: ui.e2eLang,
      baseUrl: ui.e2eBaseUrl,
      suite,
      includeLeanProofs: ui.e2eIncludeProofs,
      includeBaselines: ui.e2eIncludeBaselines,
      includeCiWorkflow: ui.e2eIncludeCi
    });
    downloadFile(filename, zipBytes, 'application/zip');
    showToast(`Downloaded ${project.profile.label} E2E project: ${filename}`);
  });
  host.querySelector<HTMLButtonElement>('#tstE2EDownloadAllBtn')?.addEventListener('click', () => {
    const { zipBytes, filename, fileCount } = generateAllUniversalE2EBundleZip({ kind: 'graph', graph: toRuntimeGraph(state) }, {
      baseUrl: ui.e2eBaseUrl,
      suite,
      includeLeanProofs: ui.e2eIncludeProofs,
      includeBaselines: ui.e2eIncludeBaselines,
      includeCiWorkflow: ui.e2eIncludeCi
    });
    downloadFile(filename, zipBytes, 'application/zip');
    showToast(`Downloaded ALL 8 Universal E2E drivers bundle: ${filename} (${fileCount} files)`);
  });

  // Lean 4 Proofs tab events
  host.querySelector<HTMLButtonElement>('#tstProofKernelBtn')?.addEventListener('click', async () => {
    const pr = ui.lastProofReport || verifyTestSuiteWithLeanProofs(toRuntimeGraph(state), suite);
    const statusEl = host.querySelector<HTMLElement>('#tstProofKernelStatus');
    if (statusEl) statusEl.textContent = '⟳ Verifying test proof module in Lean 4 kernel…';
    try {
      const res = await verifyWithLeanKernel({
        backend: state.leanProof.backend,
        lakeCode: pr.leanCode,
        standaloneCode: pr.leanCode
      });
      if (statusEl) {
        statusEl.textContent = res.ok
          ? `✓ Lean 4 Kernel QED (${res.backend}, ${res.durationMs}ms)`
          : `✗ ${res.errorMessage || res.diagnostics[0]?.message || 'Kernel rejected'}`;
      }
      showToast(res.ok ? `Lean 4 Kernel proved ${pr.moduleName}TestProofs.lean (${res.durationMs}ms)` : `Lean 4 verification failed`);
    } catch (err) {
      if (statusEl) statusEl.textContent = `✗ ${err instanceof Error ? err.message : String(err)}`;
    }
  });
  host.querySelector<HTMLButtonElement>('#tstProofDownloadBtn')?.addEventListener('click', () => {
    const pr = ui.lastProofReport || verifyTestSuiteWithLeanProofs(toRuntimeGraph(state), suite);
    downloadFile(`${pr.moduleName}TestProofs.lean`, pr.leanCode, 'text/plain');
    showToast(`Downloaded Lean 4 proof module: ${pr.moduleName}TestProofs.lean`);
  });
  host.querySelector<HTMLButtonElement>('#tstProofWriteVfsBtn')?.addEventListener('click', () => {
    const pr = ui.lastProofReport || verifyTestSuiteWithLeanProofs(toRuntimeGraph(state), suite);
    const prefix = `/workspace/tests/proofs`;
    writeFilesToVfsCallback?.(prefix, { [`${pr.moduleName}TestProofs.lean`]: pr.leanCode });
    showToast(`Wrote Lean 4 proofs to ${prefix}/${pr.moduleName}TestProofs.lean`);
  });

  // Sample Examples tab events
  host.querySelector<HTMLInputElement>('#tstSampleSearchInput')?.addEventListener('input', (e) => {
    const inp = e.target as HTMLInputElement;
    const pos = inp.selectionStart ?? inp.value.length;
    ui.sampleFilter = inp.value;
    rerender();
    const next = host.querySelector<HTMLInputElement>('#tstSampleSearchInput');
    if (next) {
      next.focus();
      next.setSelectionRange(pos, pos);
    }
  });
  host.querySelector<HTMLSelectElement>('#tstSampleKindSel')?.addEventListener('change', (e) => {
    ui.sampleKindFilter = (e.target as HTMLSelectElement).value as TestingStudioUiState['sampleKindFilter'];
    rerender();
  });
  host.querySelectorAll<HTMLButtonElement>('[data-tst-run-sample]').forEach((b) => {
    b.addEventListener('click', () => {
      const [kind, key] = (b.dataset.tstRunSample || '').split(':');
      const ex =
        kind === 'preset'
          ? buildTestingExampleForPreset(key as PresetKey)
          : buildTestingExampleForSolutionTemplate(key);
      const res = executeAndProveSampleTestingExample(ex);
      ui.lastSampleExec = res;
      showToast(
        `${ex.title}: ${res.headlessResult.passedScenarios}/${res.headlessResult.totalScenarios} passed · Lean 4: ${res.leanProofReport.provedCount}/${res.leanProofReport.totalCount} proved`
      );
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-tst-load-sample]').forEach((b) => {
    b.addEventListener('click', () => {
      const [kind, key] = (b.dataset.tstLoadSample || '').split(':');
      const ex =
        kind === 'preset'
          ? buildTestingExampleForPreset(key as PresetKey)
          : buildTestingExampleForSolutionTemplate(key);
      // Load the sample's matching SpecGraph so the suite executes against its intended application!
      const cloned = cloneGraph(ex.graph);
      state.appTitle = cloned.title || ex.title;
      state.nodes = cloned.nodes;
      state.edges = cloned.edges;
      state.solution.testSuites = [ex.suite];
      ui.selectedScenarioId = ex.suite.scenarios[0]?.id || null;
      ui.activeTab = 'trace';
      callbacks?.renderNodes();
      callbacks?.renderEdges();
      callbacks?.refreshAll({ rebuildPreview: true });
      executeTests(state);
      showToast(`Loaded '${ex.title}' graph + ${ex.suite.scenarios.length} testing scenarios into Testing Studio`);
      rerender();
    });
  });

  // Report export buttons
  const r = ui.lastReport;
  if (r) {
    host.querySelector<HTMLButtonElement>('#tstExpHtmlBtn')?.addEventListener('click', () => {
      downloadFile(`leanui-test-report-${r.runId}.html`, exportTestReportToHtml(r), 'text/html');
    });
    host.querySelector<HTMLButtonElement>('#tstExpJunitBtn')?.addEventListener('click', () => {
      downloadFile(`leanui-junit-${r.runId}.xml`, exportTestReportToJUnitXml(r), 'application/xml');
    });
    host.querySelector<HTMLButtonElement>('#tstExpSarifBtn')?.addEventListener('click', () => {
      downloadFile(`leanui-results-${r.runId}.sarif.json`, exportTestReportToSarif(r), 'application/json');
    });
    host.querySelector<HTMLButtonElement>('#tstExpMdBtn')?.addEventListener('click', () => {
      downloadFile(`leanui-test-summary-${r.runId}.md`, exportTestReportToMarkdown(r), 'text/markdown');
    });
    host.querySelector<HTMLButtonElement>('#tstExpJsonBtn')?.addEventListener('click', () => {
      downloadFile(`leanui-test-report-${r.runId}.json`, JSON.stringify(r, null, 2), 'application/json');
    });
  }
}

export function runTestsFromExternalTrigger(state: StudioState, callbacks?: StudioCallbacks): TestRunReport {
  const report = executeTests(state);
  renderTestingStudioStage(state, callbacks);
  return report;
}
