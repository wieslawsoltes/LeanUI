import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  applyLayoutMode,
  applyPreviewViewportPreset,
  cloneGraph,
  clonePreset,
  createDefaultNode,
  createDefaultSolution
} from '../packages/core/dist/index.js';
import { renderDiagramSvg, simulateSampleTimeline } from '../packages/codegen/dist/index.js';

/**
 * Generates progressive, step-by-step live annotated Light + Dark SVG snapshots
 * for the hands-on tutorials (`guide-build-first-app.md` & `guide-build-task-app.md`).
 * Runs automatically on every `npm run build:docs` and GitHub Pages deploy so
 * every step screenshot is guaranteed to reflect the exact live LeanUI renderer.
 */
export function generateTutorialStepDiagrams(diagDir) {
  const specs = [];

  // =========================================================================
  // TUTORIAL 1: Build Your First Verified App — ServerMonitor (7 Visual Steps)
  // =========================================================================
  const sm = {
    title: 'ServerMonitor',
    nodes: [
      { id: 'st_cpu', category: 'viewmodel', kind: 'state', name: 'cpuLoad', leanType: 'Nat', initValue: '0', x: 40, y: 40 },
      { id: 'st_max', category: 'viewmodel', kind: 'state', name: 'maxLoad', leanType: 'Nat', initValue: '100', x: 40, y: 190 }
    ],
    edges: []
  };

  // Step 0 Snapshot: Entire Studio Workspace Opening State + Palette Drag Interaction
  specs.push({
    id: 'tut1-step0-workspace',
    graph: cloneGraph(sm),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      title: 'Step 0 · Open LeanUI Studio & Start ServerMonitor Workspace',
      subtitle: 'Rename the module in the Topbar, drag State nodes from Palette, and edit fields in the split Inspector',
      verificationSummary: '✓ Step 0/7 · Workspace Ready',
      interactions: [
        {
          badge: '1',
          kind: 'click',
          title: 'Rename Module Title to ServerMonitor',
          description: 'Click the title input next to LeanUI / in the Topbar and type ServerMonitor.',
          x: 0.12,
          y: 0.028,
          relative: true,
          color: '#2563eb'
        },
        {
          badge: '2',
          kind: 'drag',
          title: 'Drag State Field from Left Palette onto Canvas',
          description: 'Drop two State nodes (cpuLoad = 0, maxLoad = 100) cleanly onto the center canvas.',
          x: 0.09,
          y: 0.2,
          toX: 0.36,
          toY: 0.32,
          relative: true,
          color: '#7c3aed'
        },
        {
          badge: '3',
          kind: 'click',
          title: 'Set Lean 4 Type & Initial Value in Inspector',
          description: 'Select each node and set Type = Nat and Initial Value in the split bottom-left Inspector.',
          x: 0.1,
          y: 0.72,
          relative: true,
          color: '#059669'
        }
      ]
    }
  });

  // Step 1 Snapshot: Typed State
  specs.push({
    id: 'tut1-step1-state',
    graph: cloneGraph(sm),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 1 · Add Typed State Fields (cpuLoad & maxLoad)',
      subtitle: 'Drag State nodes from the left Palette and set Lean 4 Type & Initial Value in the Inspector',
      verificationSummary: '✓ Step 1/7 · 2 State Nodes',
      annotations: [
        { badge: '1', nodeId: 'st_cpu', title: 'Primary State (cpuLoad : Nat)', description: 'Drag State from Palette → rename to cpuLoad → Lean 4 Type = Nat, init = 0.', color: '#2563eb' },
        { badge: '2', nodeId: 'st_max', title: 'Upper Bound (maxLoad : Nat)', description: 'Add a second State node maxLoad = 100 so proofs can check cpuLoad <= maxLoad.', color: '#0284c7' }
      ]
    }
  });

  // Step 2: Add Computed Guard & Formal Lean 4 Invariant
  sm.nodes.push(
    { id: 'cmp_over', category: 'viewmodel', kind: 'computed', name: 'overloaded', leanType: 'Bool', expr: 'cpuLoad >= maxLoad', x: 330, y: 40 },
    { id: 'inv_safe', category: 'viewmodel', kind: 'invariant', name: 'loadSafe', expr: 'cpuLoad <= maxLoad', x: 330, y: 190 }
  );
  sm.edges.push(
    { id: 'sm_e1', fromNode: 'st_cpu', fromPort: 'val', toNode: 'cmp_over', toPort: 'in' },
    { id: 'sm_e2', fromNode: 'st_max', fromPort: 'val', toNode: 'cmp_over', toPort: 'in' },
    { id: 'sm_e3', fromNode: 'st_cpu', fromPort: 'val', toNode: 'inv_safe', toPort: 'check' },
    { id: 'sm_e4', fromNode: 'st_max', fromPort: 'val', toNode: 'inv_safe', toPort: 'check' }
  );

  specs.push({
    id: 'tut1-step2-logic-proof',
    graph: cloneGraph(sm),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 2 · Wire Computed Guard & Lean 4 Safety Invariant',
      subtitle: 'Drag from output port dots to input dots — double-click any logic node to open the ƒ Visual Logic Editor',
      verificationSummary: '✓ Step 2/7 · Invariant Ready',
      annotations: [
        { badge: '1', nodeId: 'cmp_over', title: 'Derived Boolean Guard', description: 'overloaded := cpuLoad >= maxLoad (will disable Spike button at 100%).', color: '#7c3aed' },
        { badge: '2', nodeId: 'inv_safe', title: 'Formal Lean 4 Invariant', description: 'loadSafe := cpuLoad <= maxLoad — proved mathematically across every action.', color: '#059669' }
      ]
    }
  });

  // Step 3: Add Pure Action Reducers
  sm.nodes.push(
    { id: 'act_spike', category: 'viewmodel', kind: 'action', name: 'SpikeLoad', expr: 'cpuLoad = Math.min(maxLoad, cpuLoad + 25)', x: 40, y: 340 },
    { id: 'act_cool', category: 'viewmodel', kind: 'action', name: 'CoolDown', expr: 'cpuLoad = Math.max(0, cpuLoad - 25)', x: 330, y: 340 }
  );
  sm.edges.push(
    { id: 'sm_e5', fromNode: 'act_spike', fromPort: 'effect', toNode: 'st_cpu', toPort: 'mutate' },
    { id: 'sm_e6', fromNode: 'act_cool', fromPort: 'effect', toNode: 'st_cpu', toPort: 'mutate' }
  );

  specs.push({
    id: 'tut1-step3-actions',
    graph: cloneGraph(sm),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 3 · Add Pure Bounded Action Reducers',
      subtitle: 'Wire action.effect → state.mutate so every mutation is checked against loadSafe in Lean 4',
      verificationSummary: '✓ Step 3/7 · Actions Verified',
      annotations: [
        { badge: '1', nodeId: 'act_spike', title: 'Bounded Spike (+25%)', description: 'Math.min(maxLoad, cpuLoad + 25) guarantees cpuLoad can never exceed 100.', color: '#d97706' },
        { badge: '2', nodeId: 'act_cool', title: 'Safe Cooldown (-25%)', description: 'Math.max(0, cpuLoad - 25) clamps safely at 0 for Lean 4 Nat arithmetic.', color: '#f59e0b' }
      ]
    }
  });

  // Step 4: Build & Wire the Live View Hierarchy
  sm.nodes.push(
    { id: 'vw_card', category: 'view', kind: 'card', name: 'MonitorCard', title: 'Server Load Monitor', subtitle: 'Formally Verified Capacity', footerText: 'Lean 4 Proved', elevated: true, x: 630, y: 120 },
    { id: 'vw_stat', category: 'view', kind: 'stat', name: 'LoadStat', label: 'CPU Load', staticValue: '0', unit: '%', trend: 'up', x: 920, y: 20 },
    { id: 'vw_bar', category: 'view', kind: 'progress', name: 'LoadBar', label: 'Utilization', max: 100, x: 920, y: 165 },
    { id: 'vw_spike', category: 'view', kind: 'button', name: 'SpikeBtn', label: '+25% Spike', variant: 'primary', x: 920, y: 310 },
    { id: 'vw_cool', category: 'view', kind: 'button', name: 'CoolBtn', label: '-25% Cool Down', variant: 'secondary', x: 920, y: 455 }
  );
  sm.edges.push(
    { id: 'sm_e7', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_stat', toPort: 'parent' },
    { id: 'sm_e8', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_bar', toPort: 'parent' },
    { id: 'sm_e9', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_spike', toPort: 'parent' },
    { id: 'sm_e10', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_cool', toPort: 'parent' },
    { id: 'sm_e11', fromNode: 'st_cpu', fromPort: 'val', toNode: 'vw_stat', toPort: 'value' },
    { id: 'sm_e12', fromNode: 'st_cpu', fromPort: 'val', toNode: 'vw_bar', toPort: 'value' },
    { id: 'sm_e13', fromNode: 'cmp_over', fromPort: 'out', toNode: 'vw_spike', toPort: 'disabled' },
    { id: 'sm_e14', fromNode: 'vw_spike', fromPort: 'onClick', toNode: 'act_spike', toPort: 'trigger' },
    { id: 'sm_e15', fromNode: 'vw_cool', fromPort: 'onClick', toNode: 'act_cool', toPort: 'trigger' }
  );

  const smLaidOut = cloneGraph(sm);
  applyLayoutMode(smLaidOut.nodes, smLaidOut.edges, 'layered');

  specs.push({
    id: 'tut1-step4-view-ui',
    graph: cloneGraph(smLaidOut),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 4 · Build & Wire the Reactive View Hierarchy',
      subtitle: 'Connect children → parent for layout, val → value for data binding, and onClick → trigger for actions',
      verificationSummary: '✓ Step 4/7 · Full MVU Wired',
      annotations: [
        { badge: '1', nodeId: 'vw_card', title: 'Root Card Container', description: 'Drag Card from Palette; wire children → parent to every child control.', color: '#0d9488' },
        { badge: '2', nodeId: 'vw_stat', title: 'Live KPI Stat & Progress', description: 'Bind st_cpu.val → LoadStat.value and LoadBar.value for reactive telemetry.', color: '#0284c7' },
        { badge: '3', nodeId: 'vw_spike', title: 'Guarded Action Button', description: 'Wire overloaded.out → disabled and SpikeBtn.onClick → SpikeLoad.trigger.', color: '#2563eb' }
      ]
    }
  });

  // Step 5: Embed Resizable Live Preview Node & Auto-Size + Prove in Lean 4
  const smStep5 = cloneGraph(smLaidOut);
  const maxRight5 = Math.max(...smStep5.nodes.map((n) => n.x)) + 260;
  const ap5 = createDefaultNode('app_preview', 1, maxRight5, 40);
  if (ap5.kind === 'app_preview') {
    applyPreviewViewportPreset(ap5, 'mobile');
    ap5.name = 'LiveMonitorPreview';
    ap5.previewWidth = 340;
    ap5.previewHeight = 250;
    ap5.width = 340;
    ap5.height = 360;
  }
  smStep5.nodes.push(ap5);

  specs.push({
    id: 'tut1-step5-live-preview',
    graph: smStep5,
    opts: {
      mode: 'graph',
      stateCapture: 'current',
      runtimeState: { cpuLoad: 50, maxLoad: 100 },
      showRuntimeValues: true,
      showResizeHandles: true,
      selectedNodeIds: [ap5.id],
      title: 'Step 5 · Embed a Resizable Live Preview & Prove with λ Prove',
      subtitle: 'Drop app_preview on canvas, drag 8 handles or click Mob/Tab/Desk, click ⊡ Size, then click λ Prove',
      verificationSummary: '✓ Lean 4 Proved (0 err)',
      annotations: [
        { badge: '1', nodeId: ap5.id, title: 'Live Embedded App Preview', description: 'Interact right on the canvas! Drag any of 8 handles or pick Mob/Tab/Desk/Wide.', color: '#0ea5e9' },
        { badge: '2', nodeId: 'inv_safe', title: 'Click λ Prove in Topbar', description: 'Runs the real Lean 4 WASM/Native kernel proving init_preserves_inv & step_preserves_inv.', color: '#059669' },
        { badge: '3', nodeId: 'st_cpu', title: 'Live Evaluated Value (= 50)', description: 'Clicking +25% Spike twice updates cpuLoad live across canvas, preview & timeline.', color: '#2563eb' }
      ]
    }
  });

  // Step 6a: Debug Step-Order Graph Snapshot (non-overlapping top-edge #1..#5 step pills!)
  specs.push({
    id: 'tut1-step6-debug-steps',
    graph: cloneGraph(smLaidOut),
    opts: {
      mode: 'graph',
      stateCapture: 'current',
      runtimeState: { cpuLoad: 50, maxLoad: 100 },
      showRuntimeValues: true,
      showResizeHandles: true,
      selectedNodeIds: ['act_spike'],
      executionNodeIds: ['vw_spike', 'act_spike', 'st_cpu', 'cmp_over', 'inv_safe'],
      executionEdgeIds: ['sm_e14', 'sm_e5', 'sm_e1', 'sm_e3'],
      executionStepOrder: { vw_spike: 1, act_spike: 2, st_cpu: 3, cmp_over: 4, inv_safe: 5 },
      title: 'Step 6 · Debug Execution Path Order (#1 → #5) & Time-Travel',
      subtitle: 'Every transition paints clean step-order badges along the top edge (clear of all 8 resize handles)',
      verificationSummary: '⏸ Debug Step #2/5 · All Hold',
      annotations: [
        { badge: '1', nodeId: 'vw_spike', title: 'Step #1: User Trigger', description: 'Click +25% Spike in Live Preview to start a traced execution step.', color: '#d97706' },
        { badge: '2', nodeId: 'act_spike', title: 'Step #2: Reducer Execution', description: 'Set a red breakpoint dot (F9) on SpikeLoad to step node-by-node with F10.', color: '#2563eb' },
        { badge: '3', nodeId: 'inv_safe', title: 'Step #5: Live Invariant Check', description: 'loadSafe evaluates to ✓ Holds after cpuLoad mutates from 25 → 50.', color: '#059669' }
      ]
    }
  });

  // Step 6b: Timeline Storyboard Snapshot
  specs.push({
    id: 'tut1-step6-timeline',
    graph: cloneGraph(smLaidOut),
    opts: {
      mode: 'timeline',
      stateCapture: 'timeline',
      timelineFrames: simulateSampleTimeline(smLaidOut, 4),
      title: 'Step 6 (cont.) · Recorded Timeline History Storyboard',
      subtitle: 'Scrub back in time in the ⏱ Timeline panel or export the entire history as a Multi-Page PDF Book'
    }
  });

  // Step 3b Snapshot: Verification Proofs & Console after clicking λ Prove
  specs.push({
    id: 'tut1-step3b-proofs-console',
    graph: cloneGraph(sm),
    opts: {
      mode: 'panel',
      panelId: 'proofs',
      title: 'Step 3b · Inspect Formal Proof Matrix After Clicking λ Prove',
      subtitle: 'Lean 4 proves init_preserves_inv, SpikeLoad_preserves_inv & CoolDown_preserves_inv with 0 sorry',
      verificationSummary: '✓ 4/4 Theorems QED',
      interactions: [
        {
          badge: '1',
          kind: 'click',
          title: 'Switch Proof Visualizer Modes (Matrix / Dep Graph / Tactics)',
          description: 'Inspect how cpuLoad <= maxLoad is proved by omega across initState and both Action reducers.',
          x: 0.42,
          y: 0.16,
          relative: true,
          color: '#2563eb'
        },
        {
          badge: '2',
          kind: 'click',
          title: 'Click Any Proved Theorem Row to Highlight Its Nodes',
          description: 'Highlights SpikeLoad, cpuLoad, maxLoad, and loadSafe directly on the center canvas.',
          x: 0.45,
          y: 0.52,
          relative: true,
          color: '#059669'
        }
      ]
    }
  });

  // Step 7: 3D CAD Exploded Assembly & Multi-Target Export
  specs.push({
    id: 'tut1-step7-explode-export',
    graph: cloneGraph(smLaidOut),
    opts: {
      mode: 'explode',
      stateCapture: 'clean',
      title: 'Step 7 · Inspect in 3D CAD Explode & Export Production Code / PDF',
      subtitle: 'Switch to ❖ Explode or 🧊 3D Orbit, then click Export ▾ for HTML, React TSX, Lean 4, SVG, PNG, or PDF',
      verificationSummary: '✓ Ready to Ship · 4 Targets',
      annotations: [
        { badge: '1', title: '❖ 3D CAD Explode & 🧊 3D Orbit', description: 'Orbit 360° with the AutoCAD ViewCube & 3DFORBIT ring to inspect every layer.', color: '#06b6d4' },
        { badge: '2', title: 'Export Code (HTML / React / Lean 4)', description: 'Open Export ▾ in the topbar to download standalone HTML, React TSX, or .lean proofs.', color: '#059669' },
        { badge: '3', title: 'Export Visuals (SVG / PNG / PDF)', description: 'Click ⤓ Export in the Canvas HUD for Clean, Live, Timeline, or 6-Page Deck PDFs.', color: '#2563eb' }
      ]
    }
  });

  // Step 7b Snapshot: Export Diagram Dialog for ServerMonitor (SVG / PNG / PDF)
  specs.push({
    id: 'tut1-step7b-export-dialog',
    graph: cloneGraph(smLaidOut),
    opts: {
      mode: 'panel',
      panelId: 'export_dialog',
      stateCapture: 'current',
      runtimeState: { cpuLoad: 50, maxLoad: 100 },
      title: 'Step 7b · Export ServerMonitor via Export Diagram Dialog (SVG / PNG / PDF)',
      subtitle: 'Export Clean Spec, Current Live State, Timeline Book, Entire Studio App, or Individual Panels',
      verificationSummary: '✓ Export Ready',
      interactions: [
        {
          badge: '1',
          kind: 'click',
          title: 'Choose Format (SVG / PNG / PDF) & Target Mode',
          description: 'Switch between Stage Modes, Entire Studio App, or any Selected Panel with instant preview.',
          x: 0.15,
          y: 0.29,
          relative: true,
          color: '#2563eb'
        },
        {
          badge: '2',
          kind: 'click',
          title: 'Copy SVG or Download High-DPI PNG / Multi-Page PDF',
          description: 'Save publication-ready vector architecture diagrams or multi-page architecture slide decks.',
          x: 0.84,
          y: 0.88,
          relative: true,
          color: '#059669'
        }
      ]
    }
  });

  // =========================================================================
  // TUTORIAL 2: Build a Styled Collection Task Tracker (5 Visual Steps)
  // =========================================================================
  const tt = {
    title: 'StyledTaskTracker',
    nodes: [
      {
        id: 'col_tasks',
        category: 'viewmodel',
        kind: 'collection',
        name: 'tasks',
        itemName: 'TaskItem',
        schema: [
          { name: 'title', type: 'String' },
          { name: 'priority', type: 'Nat' },
          { name: 'done', type: 'Bool' }
        ],
        initialRows: [
          { title: 'Verify Lean proofs', priority: 1, done: true },
          { title: 'Ship responsive UI', priority: 2, done: false }
        ],
        x: 40,
        y: 40
      },
      { id: 'st_draft', category: 'viewmodel', kind: 'state', name: 'draftTitle', leanType: 'String', initValue: 'Write docs', x: 40, y: 205 },
      { id: 'cmp_cnt', category: 'viewmodel', kind: 'computed', name: 'taskCount', leanType: 'Nat', expr: 'tasks.length', x: 340, y: 80 }
    ],
    edges: [{ id: 'tt_e1', fromNode: 'col_tasks', fromPort: 'items', toNode: 'cmp_cnt', toPort: 'in' }]
  };

  specs.push({
    id: 'tut2-step1-collection',
    graph: cloneGraph(tt),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 1 · Define Typed Collection (List TaskItem) & Draft State',
      subtitle: 'Add a Collection node with typed columns (title, priority, done) and derive taskCount',
      verificationSummary: '✓ Step 1/5 · Typed Schema',
      annotations: [
        { badge: '1', nodeId: 'col_tasks', title: 'Typed Record Collection', description: 'Define schema columns in the Inspector — compiles to structure TaskItem + List TaskItem.', color: '#0284c7' },
        { badge: '2', nodeId: 'st_draft', title: 'Form Draft Input State', description: 'String state bound two-way to a text input for adding new tasks.', color: '#2563eb' },
        { badge: '3', nodeId: 'cmp_cnt', title: 'List Derived Metric', description: 'tasks.length automatically recalculates whenever rows are added or cleared.', color: '#7c3aed' }
      ]
    }
  });

  // Step 2: Actions & List Invariant
  tt.nodes.push(
    { id: 'act_add', category: 'viewmodel', kind: 'action', name: 'AddTask', expr: 'tasks = tasks.length < 20 ? tasks.concat([{ title: draftTitle, priority: 1, done: false }]) : tasks', x: 40, y: 360 },
    { id: 'act_clear', category: 'viewmodel', kind: 'action', name: 'ClearAll', expr: 'tasks = []', x: 340, y: 360 },
    { id: 'inv_cap', category: 'viewmodel', kind: 'invariant', name: 'boundedList', expr: 'tasks.length <= 20', x: 340, y: 220 }
  );
  tt.edges.push(
    { id: 'tt_e2', fromNode: 'act_add', fromPort: 'effect', toNode: 'col_tasks', toPort: 'mutate' },
    { id: 'tt_e3', fromNode: 'act_clear', fromPort: 'effect', toNode: 'col_tasks', toPort: 'mutate' },
    { id: 'tt_e4', fromNode: 'col_tasks', fromPort: 'items', toNode: 'inv_cap', toPort: 'check' }
  );

  specs.push({
    id: 'tut2-step2-actions-proof',
    graph: cloneGraph(tt),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 2 · Add Collection Actions & List Capacity Invariant',
      subtitle: 'Guard list growth (tasks.length <= 20) and prove list safety automatically',
      verificationSummary: '✓ Step 2/5 · List Proved',
      annotations: [
        { badge: '1', nodeId: 'act_add', title: 'Guarded Append Action', description: 'Appends a typed TaskItem only when below the 20-item bound.', color: '#d97706' },
        { badge: '2', nodeId: 'inv_cap', title: 'Collection Safety Invariant', description: 'tasks.length <= 20 is verified on initState, AddTask, and ClearAll.', color: '#059669' }
      ]
    }
  });

  // Step 3: Add WCAG StyleToken & i18n Resource Dictionary
  tt.nodes.push(
    { id: 'sty_card', category: 'design', kind: 'style', name: 'TaskSurface', tokenName: 'TaskSurface', bgHex: '#0f172a', fgHex: '#f8fafc', accentHex: '#38bdf8', borderHex: '#334155', radiusPx: 10, paddingPx: 14, fontSizePx: 13, minContrastX10: 45, x: 40, y: 500 },
    {
      id: 'res_i18n',
      category: 'design',
      kind: 'resource',
      name: 'TaskStrings',
      locales: ['en', 'de'],
      entries: [
        { key: 'title', values: { en: 'Task Tracker', de: 'Aufgabenliste' } },
        { key: 'add', values: { en: '+ Add Task', de: '+ Hinzufügen' } }
      ],
      tokens: [{ key: 'surfaceBg', kind: 'color', value: '#ffffff', darkValue: '#0f172a' }],
      x: 340,
      y: 500
    }
  );

  specs.push({
    id: 'tut2-step3-design-system',
    graph: cloneGraph(tt),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 3 · Add WCAG AAA StyleToken & Multi-Locale Resource Bundle',
      subtitle: 'LeanUI checks contrast ratios (≥ 4.5:1) and 100% EN/DE locale key coverage in real time',
      verificationSummary: '✓ Step 3/5 · WCAG AAA 17.8:1',
      annotations: [
        { badge: '1', nodeId: 'sty_card', title: 'Verified WCAG StyleToken', description: '#0f172a / #f8fafc passes WCAG AAA (17.8:1) — verified by styles_wcag_aa.', color: '#e11d48' },
        { badge: '2', nodeId: 'res_i18n', title: 'i18n & Theme Resource Bundle', description: 'Provides EN/DE copy & Light/Dark tokens via {res:...} with 100% key coverage.', color: '#0f766e' }
      ]
    }
  });

  // Step 3b Snapshot: Inspector editing WCAG AAA StyleToken
  specs.push({
    id: 'tut2-step3b-inspector-wcag',
    graph: cloneGraph(tt),
    opts: {
      mode: 'panel',
      panelId: 'inspector',
      selectedNodeIds: ['sty_card'],
      title: 'Step 3b · Edit StyleToken Colors & Check Live WCAG AAA Contrast in Inspector',
      subtitle: 'Inspect #0f172a / #f8fafc (17.8:1 AAA), adjust W/H sizing, or wire style directly to TaskBoard',
      verificationSummary: '✓ WCAG AAA 17.8:1',
      interactions: [
        {
          badge: '1',
          kind: 'click',
          title: 'Edit StyleToken Name & Colors',
          description: 'Set Background #0f172a and Foreground #f8fafc — contrast updates live with WCAG AA/AAA badges.',
          x: 0.45,
          y: 0.47,
          relative: true,
          color: '#e11d48'
        },
        {
          badge: '2',
          kind: 'click',
          title: 'Apply Device Presets & Auto-Size',
          description: 'Click Mob / Tab / Desk or Auto-Size to calibrate preview & node dimensions cleanly.',
          x: 0.48,
          y: 0.63,
          relative: true,
          color: '#2563eb'
        }
      ]
    }
  });

  // Step 4: Wire Complete Interactive Table & Form UI
  tt.nodes.push(
    { id: 'vw_board', category: 'view', kind: 'card', name: 'TaskBoard', title: 'Task Tracker', subtitle: 'Verified Collection UI', elevated: true, x: 650, y: 120 },
    { id: 'vw_cnt', category: 'view', kind: 'stat', name: 'OpenTasksStat', label: 'Total Tasks', staticValue: '2', unit: 'items', trend: 'neutral', x: 940, y: 20 },
    { id: 'vw_inp', category: 'view', kind: 'input', name: 'DraftInput', label: 'New Task', inputType: 'text', placeholder: 'Describe task…', x: 940, y: 155 },
    { id: 'vw_add', category: 'view', kind: 'button', name: 'AddTaskBtn', label: '+ Add Task', variant: 'primary', x: 940, y: 295 },
    {
      id: 'vw_tbl',
      category: 'view',
      kind: 'table',
      name: 'TaskTable',
      columns: [
        { header: 'Title', field: 'title' },
        { header: 'Priority', field: 'priority' },
        { header: 'Done', field: 'done' }
      ],
      striped: true,
      allowRemove: true,
      x: 940,
      y: 435
    }
  );
  tt.edges.push(
    { id: 'tt_e5', fromNode: 'sty_card', fromPort: 'style', toNode: 'vw_board', toPort: 'style' },
    { id: 'tt_e6', fromNode: 'res_i18n', fromPort: 'res', toNode: 'vw_board', toPort: 'res' },
    { id: 'tt_e7', fromNode: 'vw_board', fromPort: 'children', toNode: 'vw_cnt', toPort: 'parent' },
    { id: 'tt_e8', fromNode: 'vw_board', fromPort: 'children', toNode: 'vw_inp', toPort: 'parent' },
    { id: 'tt_e9', fromNode: 'vw_board', fromPort: 'children', toNode: 'vw_add', toPort: 'parent' },
    { id: 'tt_e10', fromNode: 'vw_board', fromPort: 'children', toNode: 'vw_tbl', toPort: 'parent' },
    { id: 'tt_e11', fromNode: 'cmp_cnt', fromPort: 'out', toNode: 'vw_cnt', toPort: 'value' },
    { id: 'tt_e12', fromNode: 'st_draft', fromPort: 'val', toNode: 'vw_inp', toPort: 'value' },
    { id: 'tt_e13', fromNode: 'vw_add', fromPort: 'onClick', toNode: 'act_add', toPort: 'trigger' },
    { id: 'tt_e14', fromNode: 'col_tasks', fromPort: 'items', toNode: 'vw_tbl', toPort: 'rows' }
  );

  const ttLaidOut = cloneGraph(tt);
  applyLayoutMode(ttLaidOut.nodes, ttLaidOut.edges, 'layered');

  specs.push({
    id: 'tut2-step4-ui-table',
    graph: cloneGraph(ttLaidOut),
    opts: {
      mode: 'graph',
      stateCapture: 'current',
      showRuntimeValues: true,
      title: 'Step 4 · Wire Styled Card, Input, Button & Sortable Data Table',
      subtitle: 'Connect Style & Resource tokens to TaskBoard and bind tasks.items → TaskTable.rows',
      verificationSummary: '✓ Step 4/5 · Styled & Verified',
      annotations: [
        { badge: '1', nodeId: 'vw_board', title: 'Styled & Localized Root Card', description: 'Receives both WCAG StyleToken (style) and EN/DE ResourceBundle (res).', color: '#e11d48' },
        { badge: '2', nodeId: 'vw_inp', title: 'Two-Way Bound Input', description: 'Typing in Live Preview automatically dispatches Action.setDraftTitle.', color: '#2563eb' },
        { badge: '3', nodeId: 'vw_tbl', title: 'Sortable Typed Data Table', description: 'Bound directly to tasks.items with column sorting and row deletion.', color: '#0284c7' }
      ]
    }
  });

  // Step 4b Snapshot: Entire Studio App Testing StyledTaskTracker Live
  specs.push({
    id: 'tut2-step4b-studio-live',
    graph: cloneGraph(ttLaidOut),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'inspector',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      stateCapture: 'current',
      title: 'Step 4b · Entire Studio Workspace Running StyledTaskTracker Live',
      subtitle: 'Type a new task in Right Live Preview → Click + Add Task → Watch Timeline & Console Verify Invariants',
      verificationSummary: '✓ Step 4b/5 · Live App Verified',
      interactions: [
        {
          badge: '1',
          kind: 'click',
          title: 'Type & Click + Add Task in Live Preview',
          description: 'Dispatches Action.AddTask, appends to tasks Collection, and updates OpenTasksStat live.',
          x: 0.87,
          y: 0.27,
          relative: true,
          color: '#0ea5e9'
        },
        {
          badge: '2',
          kind: 'drag',
          title: 'Scrub Recorded Task History in Timeline',
          description: 'Rewind to before or after AddTask and verify boundedList (tasks.length <= 20) holds at every step.',
          x: 0.81,
          y: 0.66,
          toX: 0.94,
          toY: 0.66,
          relative: true,
          color: '#7c3aed'
        },
        {
          badge: '3',
          kind: 'click',
          title: 'Confirm Zero Verification & WCAG Errors in Console',
          description: 'Console verifies both Lean 4 formal invariants and WCAG AAA contrast compliance automatically.',
          x: 0.45,
          y: 0.89,
          relative: true,
          color: '#059669'
        }
      ]
    }
  });

  // Step 5: 3D Orbit Timeline Stack
  specs.push({
    id: 'tut2-step5-orbit-3d',
    graph: cloneGraph(ttLaidOut),
    opts: {
      mode: 'orbit3d',
      stateCapture: 'timeline',
      timelineFrames: simulateSampleTimeline(ttLaidOut, 4),
      title: 'Step 5 · Inspect State Evolution in 3D Orbit & Export Complete Deck',
      subtitle: 'Watch every AddTask step stack in 3D Orbit, then export HTML / React TSX / Multi-Page PDF',
      verificationSummary: '✓ Step 5/5 · Ready for Production'
    }
  });

  // =========================================================================
  // TUTORIAL 3: Atomic Math Primitives -> 2D Physics Engine (3 Visual Steps)
  // =========================================================================
  const physFull = clonePreset('physics_engine_studio');
  const step1Ids = new Set(['st_angle', 'st_speed', 'mc_grav', 'mc_neg', 'mo_cos', 'mo_sin', 'mo_vx', 'mo_vy_raw', 'mo_vy', 'mo_vel']);
  const physStep1 = {
    title: 'AtomicMathKinematics',
    nodes: physFull.nodes.filter((n) => step1Ids.has(n.id)),
    edges: physFull.edges.filter((e) => step1Ids.has(e.fromNode) && step1Ids.has(e.toNode))
  };
  specs.push({
    id: 'tut3-step1-math-atoms',
    graph: physStep1,
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 1 · Tier 0 Atomic Math DAG (MathConst + MathOp Trig & Vec2)',
      subtitle: 'Pure scalar constants and trig/vector ops chained visually before building any higher-level physics nodes',
      verificationSummary: '✓ Step 1/3 · 8 Atomic Math Nodes Verified',
      annotations: [
        { badge: '1', nodeId: 'mc_grav', title: 'Atomic Constant (620 px/s²)', description: 'MathConst emits a pure typed MathSignal.', color: '#06b6d4' },
        { badge: '2', nodeId: 'mo_cos', title: 'Trig Operators (cos / sin)', description: 'Convert launchAngleDeg into unit components.', color: '#0ea5e9' },
        { badge: '3', nodeId: 'mo_vel', title: 'LaunchVec2 (vx, vy)', description: 'Combines scaled X & Y components into a 2D vector signal.', color: '#2563eb' }
      ]
    }
  });

  const step2Ids = new Set([...step1Ids, 'pf_gravity', 'pf_spring', 'pb_orb', 'pb_pendulum', 'pb_bumper']);
  const physStep2 = {
    title: 'AtomicPhysicsForcesAndBodies',
    nodes: physFull.nodes.filter((n) => step2Ids.has(n.id)),
    edges: physFull.edges.filter((e) => step2Ids.has(e.fromNode) && step2Ids.has(e.toNode))
  };
  specs.push({
    id: 'tut3-step2-physics-forces',
    graph: physStep2,
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 2 · Tier 1 Composite PhysicsForce & PhysicsBody Layer',
      subtitle: 'Wire atomic MathSignals into GravityForce (with drill-down sub-program ↗), HookeSpringForce & 3 Rigid Bodies',
      verificationSummary: '✓ Step 2/3 · PHY001–PHY003 Passed',
      annotations: [
        { badge: '1', nodeId: 'pf_gravity', title: 'GravityForce (↗ Sub-Program)', description: 'Double-click to open the Force Field Math Sub-Palette.', color: '#ef4444' },
        { badge: '2', nodeId: 'pf_spring', title: 'HookeSpringForce', description: 'Spring stiffness k=22 tethered to anchor (390, 44).', color: '#10b981' },
        { badge: '3', nodeId: 'pb_orb', title: 'ProjectileOrb (m=2, e=0.86)', description: 'Receives LaunchVec2 directly from Tier 0 atomic math!', color: '#f97316' }
      ]
    }
  });

  const sln = createDefaultSolution();
  specs.push({
    id: 'tut3-step3-physics-world-studio',
    graph: physFull,
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 3 · Atomic Math -> 2D Physics Engine Studio (Full Workspace)',
      subtitle: 'Tier 0 Math Atoms -> Tier 1 Forces & Rigid Bodies -> Tier 2 Interactive PhysicsWorld + Lean 4 Physical Bounds Proof',
      verificationSummary: '✓ Lean 4 Proved · 8 MathAtoms · 1 PhysicsWorld (0 err)',
      interactions: [
        { badge: '1', kind: 'click', title: 'Filter Palette by ⚛ Atomic Tier', description: 'Use the ⚛ Atomic chip or drill into GravityForce ↗ for its Contextual Sub-Palette.', x: 0.09, y: 0.16, relative: true, color: '#06b6d4' },
        { badge: '2', kind: 'click', title: 'Simulate & Apply Live Impulses', description: 'Play/Pause, Step +1, Toggle Velocity Vectors, or click the PhysicsWorld arena!', x: 0.86, y: 0.34, relative: true, color: '#f97316' },
        { badge: '3', kind: 'click', title: 'Verify Decidable Lean 4 Physics Bounds', description: 'Automatic proofs verify mass > 0, restitution ≤ 100%, and launchSpeed ≤ 600.', x: 0.45, y: 0.9, relative: true, color: '#10b981' }
      ]
    }
  });

  // =========================================================================
  // FEATURE-WIDE LIVE ANNOTATED STUDIO & GRAPH SNAPSHOTS (Rule 5 Coverage!)
  // =========================================================================
  const atomicLab = clonePreset('atomic_primitives_showcase');
  specs.push({
    id: 'graph-atomic-graphics-pipeline',
    graph: atomicLab,
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Bottom-Up Atomic Primitives Lab (3D Mesh, Shader, Osc, Excel Cell & Lean 4 Rule)',
      subtitle: 'Tier 0 Atomic Primitives composing directly into 3D WebGL, Media DSP, Office OpenXML, Provable Forms & UI Atoms',
      verificationSummary: '✓ 9 Cross-Domain Atomic Primitives Verified (0 err)',
      annotations: [
        { badge: '1', nodeId: 'mv_1', title: 'MeshVertex3D + ShaderOp3D', description: 'Lowest-level 3D vertices & Fresnel shader feeding Model3D.', color: '#0ea5e9' },
        { badge: '2', nodeId: 'oc_1', title: 'OfficeCell (=SUM) + OfficeRun', description: 'Atomic Excel formula cell & styled Word/PPTX text run.', color: '#22c55e' },
        { badge: '3', nodeId: 'fr_1', title: 'FormRule (Lean 4 Theorem)', description: 'Reusable range predicate verified by decide.', color: '#f43f5e' }
      ]
    }
  });

  const hybridGfx = clonePreset('hybrid_2d_3d_cad_hud');
  specs.push({
    id: 'studio-graphics-2d-3d',
    graph: hybridGfx,
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: '2D Canvas, Node-Graph DrawingContext & 3D WebGL CAD Studio',
      subtitle: 'Unified ViewModel driving DrawCmd 2D sub-programs alongside hierarchical Transform3D & WebGL Viewport3D',
      verificationSummary: '✓ GFX001–GFX003 Passed (0 err)',
      interactions: [
        { badge: '1', kind: 'click', title: 'Double-Click DrawingContext / Transform3D (↗)', description: 'Opens the contextual 2D/3D Sub-Palette with DrawCmd2D, MeshVertex3D & ShaderOp3D.', x: 0.42, y: 0.36, relative: true, color: '#ec4899' },
        { badge: '2', kind: 'drag', title: 'Orbit 3D Viewport & Draw on 2D Canvas', description: 'Hardware-accelerated WebGL shading paired with reactive 2D HUD telemetry.', x: 0.84, y: 0.34, toX: 0.92, toY: 0.44, relative: true, color: '#06b6d4' }
      ]
    }
  });

  const cleanArch = clonePreset('clean_arch_orm');
  specs.push({
    id: 'studio-di-ioc-clean-arch',
    graph: cleanArch,
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Clean Architecture Studio — Domain Entities, SQL/ORM, IoC Container & Mocks',
      subtitle: 'Verified dependency lifetimes (DI001–DI004), live SQL DDL generation & 1-click Mock Service toggling',
      verificationSummary: '✓ DI001–DI004 & ORM Checks Passed (0 err)',
      interactions: [
        { badge: '1', kind: 'click', title: 'Drill Into DomainEntity / DiContainer (↗)', description: 'Author atomic DomainField, DbColumn, ServiceMethod & DiBinding nodes.', x: 0.44, y: 0.38, relative: true, color: '#0ea5e9' },
        { badge: '2', kind: 'click', title: 'Toggle Live Mock Overrides & Spy Counters', description: 'Switch between Production & Test IoC environments with instant preview feedback.', x: 0.86, y: 0.3, relative: true, color: '#f59e0b' }
      ]
    }
  });

  specs.push({
    id: 'graph-di-atomic-subprograms',
    graph: clonePreset('di_modular_subprograms'),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Atomic DI/Domain Nodes & Reusable DI Module Sub-Programs',
      subtitle: 'AuthDiModule, BillingDiModule & generic AnalyticsSubProgram wired cleanly into a verified IoC Composition Root',
      verificationSummary: '✓ 0 Circular / 0 Captive Lifetime Errors'
    }
  });

  specs.push({
    id: 'studio-rich-text-editor',
    graph: clonePreset('rich_doc_editor'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Rich Text Document Studio — WYSIWYG Editor, Outline TOC & 5-Format Export',
      subtitle: 'Composable DocSection, DocParagraph, DocTable & DocCallout primitives bound to live ViewModel state',
      verificationSummary: '✓ DOC001–DOC003 Passed (0 err)',
      interactions: [
        { badge: '1', kind: 'click', title: 'Convert Inline Text ⇄ Visual Nodes', description: 'Click ⇄ To Nodes in Inspector to materialize DocInline, DocListItem & DocTableRow atoms.', x: 0.12, y: 0.72, relative: true, color: '#a855f7' },
        { badge: '2', kind: 'click', title: 'Export HTML / Markdown / Word / PDF / JSON', description: '1-click live document publishing right from the WYSIWYG toolbar.', x: 0.86, y: 0.24, relative: true, color: '#0ea5e9' }
      ]
    }
  });

  specs.push({
    id: 'graph-rich-text-atomic-nodes',
    graph: clonePreset('rich_doc_node_graph'),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Atomic Rich Text Node Graph (DocInline, DocListItem, DocTableRow & DocStyle)',
      subtitle: 'Every editorial span, checklist item, table row & typography token defined as typed graph nodes',
      verificationSummary: '✓ DOC001–DOC003 Passed (0 err)'
    }
  });

  specs.push({
    id: 'studio-media-audio-dsp',
    graph: clonePreset('audio_dsp_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Audio DAW & Multi-Stage PCM DSP Studio (Biquad, Delay, Compressor, FFT & WAV)',
      subtitle: 'Sample-accurate PCM synthesis, atomic AudioOsc primitives, real-time FFT spectrum & RIFF/WAV export',
      verificationSummary: '✓ MED001–MED003 Passed (0 err)'
    }
  });

  specs.push({
    id: 'studio-media-video-dsp',
    graph: clonePreset('video_frame_dsp_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Frame-by-Frame RGBA Video Editor & Pixel Kernel DSP Studio',
      subtitle: 'SMPTE frame scrubbing, Sobel edge detection, Chroma Key, LUT color grading, pixel paint & PNG/WebM export',
      verificationSummary: '✓ MED001–MED003 Passed (0 err)'
    }
  });

  specs.push({
    id: 'studio-office-ribbon-word',
    graph: clonePreset('office_ribbon_word'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Office Word-Compatible Ribbon Studio (File Backstage, QAT, KeyTips & Styles Gallery)',
      subtitle: 'Composable RibbonTab, RibbonGroup, RibbonButton, RibbonGallery & atomic RibbonCommand nodes',
      verificationSummary: '✓ RIB001–RIB003 Passed (0 err)'
    }
  });

  specs.push({
    id: 'graph-office-ribbon-excel',
    graph: clonePreset('office_ribbon_spreadsheet'),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Office Excel Ribbon Graph — AutoSum Split Command, Contextual Chart Tab & ViewModel',
      subtitle: 'Reactive contextual tab visibility driven by ViewModel state & ControlTemplate chrome',
      verificationSummary: '✓ RIB001–RIB003 Passed (0 err)'
    }
  });

  specs.push({
    id: 'studio-enterprise-reporting',
    graph: clonePreset('enterprise_reporting_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Enterprise Banded Reporting Studio — Grouping, Aggregates, SVG Charts & PDF/Office Export',
      subtitle: 'Live Collection-driven ReportBands, SalesDetailBand Sub-Program (↗), inline vector charts & 6 export formats',
      verificationSummary: '✓ RPT001–RPT003 Passed (0 err)'
    }
  });

  specs.push({
    id: 'studio-provable-forms',
    graph: clonePreset('provable_forms_wizard'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Provable Multi-Step Forms Wizard — Conditional Visibility, Computed Pricing & Lean 4 Bounds',
      subtitle: '3-step wizard with reusable ComplianceSignoffSubForm, atomic FormRule theorems & PDF/Word archival export',
      verificationSummary: '✓ FRM001–FRM003 Passed (0 err)'
    }
  });

  specs.push({
    id: 'studio-office-suite-publisher',
    graph: clonePreset('office_suite_publisher'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Full Office OpenXML Suite Publisher — Genuine .docx, .xlsx (Live Formulas), .pptx & Vector PDF',
      subtitle: 'Zero-dependency ECMA-376 PKZIP binary writers with interactive OpenXML Package Tree Inspector',
      verificationSummary: '✓ OFF001–OFF003 Passed (0 err)'
    }
  });

  specs.push({
    id: 'studio-scratchpad-testing',
    graph: clonePreset('tasks'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'scratchpad',
      activeLeftPanel: 'explorer',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Scratchpad Live Testing Mode — Multi-View Cards, Fixtures, Scenarios & Assertion Matrix',
      subtitle: 'Wire Test Data Fixtures, Boundary Generators & Assertions directly into live View cards for automated sweeps',
      verificationSummary: '✓ All Scratchpad Assertions Passing'
    }
  });

  specs.push({
    id: 'studio-wysiwyg-dnd',
    graph: clonePreset('counter'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Universal WYSIWYG Drag & Drop — Palette, Wires, Inspector & Live Preview',
      subtitle: 'Drag nodes onto wires to split/auto-connect, drag State onto Preview widgets to bind, or drag Inspector props',
      verificationSummary: '✓ All DnD Targets Type-Checked',
      interactions: [
        { badge: '1', kind: 'drag', title: 'Drag Palette Node onto Existing Wire', description: 'Automatically splices and auto-connects compatible input & output ports.', x: 0.09, y: 0.25, toX: 0.42, toY: 0.36, relative: true, color: '#7c3aed' },
        { badge: '2', kind: 'drag', title: 'Drag State Node onto Live Preview Control', description: 'Binds State directly to Text, Input, Progress, or Stat widgets in one gesture.', x: 0.35, y: 0.28, toX: 0.85, toY: 0.28, relative: true, color: '#0ea5e9' }
      ]
    }
  });

  specs.push({
    id: 'studio-codegen-mcp',
    graph: clonePreset('counter'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'explorer',
      activeRightPanel: 'lean',
      activeBottomPanel: 'console',
      solution: sln,
      title: '5-Target CodeGen (Lean 4, React TSX, HTML, Uno 7 C#, FerroUI Rust) & 54-Tool MCP Server',
      subtitle: 'Single verified SpecGraph emitting clean multi-language production code, ZIP projects & MCP JSON-RPC tooling',
      verificationSummary: '✓ 5 CodeGen Targets + 54 MCP Tools Ready'
    }
  });

  specs.push({
    id: 'studio-10k-scale',
    graph: clonePreset('workspace_ide'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'appflow',
      activeLeftPanel: 'explorer',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: '10,000+ Module Hyper-Scale Flow Architecture — SpatialGridIndex & Folder Sub-Clusters',
      subtitle: '4-tier semantic zoom, O(1) SolutionGraphIndex lookup, virtualized Solution Explorer & live Heatmaps',
      verificationSummary: '✓ 10,000 Modules · 60 FPS Frustum Culling'
    }
  });

  // Tutorial 4: Visual Custom Data Sources, Relational & Document Schemas
  specs.push({
    id: 'tut4-step1-atomic-schema',
    graph: clonePreset('custom_relational_db_studio'),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 1 · Bottom-Up Atomic Schema Graph (SchemaField, SchemaRelation, SchemaIndex, DataSeed & SubProgram)',
      subtitle: 'Tier 0 atomic schema primitives + reusable AuditTimestampsSubProgram feeding CustomersSchema & OrdersSchema',
      verificationSummary: '✓ CDS001–CDS004 Passed (0 err)'
    }
  });

  specs.push({
    id: 'tut4-step2-relational-db-studio',
    graph: clonePreset('custom_relational_db_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 2 · Custom Relational DB Schema & Init Studio — Live FK CASCADE CRUD & SQL Init Builder',
      subtitle: 'Interactive DbWorkbench enforcing PK/UNIQUE/FK/CHECK live + PostgreSQL, SQLite, MySQL, SQL Server & MS Access DDL',
      verificationSummary: '✓ CDS001–CDS004 Verified · 12 Drivers Ready',
      interactions: [
        { badge: '1', kind: 'click', title: 'Drill into DataSchema (↗)', description: 'Opens the Visual Table / Document Schema Sub-Palette with atomic fields, FKs, indexes & seeds.', x: 0.36, y: 0.32, relative: true, color: '#0ea5e9' },
        { badge: '2', kind: 'click', title: 'Live DbWorkbench CRUD & Init DB', description: 'Insert/delete rows with real-time FK CASCADE or switch SQL dialect & download .sql init script.', x: 0.84, y: 0.36, relative: true, color: '#10b981' }
      ]
    }
  });

  specs.push({
    id: 'tut4-step3-document-nosql-studio',
    graph: clonePreset('custom_document_nosql_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 3 · Custom Document NoSQL & Local DB Studio — Nested JSON Paths, TTL & Local Persistence',
      subtitle: 'Dot-path nested JSON documents (profile.displayName, billing.seats), local_browser storage & MongoDB/Firestore/DynamoDB init',
      verificationSummary: '✓ CDS001–CDS004 Verified · Document Model',
      interactions: [
        { badge: '1', kind: 'click', title: 'Toggle JSON Document Tree', description: 'Projects flat rows with docPath metadata into live nested NoSQL JSON objects.', x: 0.82, y: 0.25, relative: true, color: '#8b5cf6' },
        { badge: '2', kind: 'click', title: 'MongoDB / Firestore / DynamoDB Init', description: 'Generates $jsonSchema validators, TTL/text indexes, Firestore rules, or DynamoDB CreateTable JSON.', x: 0.85, y: 0.56, relative: true, color: '#f59e0b' }
      ]
    }
  });

  specs.push({
    id: 'tut4-step4-extensible-drivers',
    graph: clonePreset('custom_document_nosql_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'lean',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 4 · Extensible Driver Registry, Lean 4 Schema Theorems & 5-Target CodeGen Parity',
      subtitle: 'Register any custom DB driver via DataSourceRegistry.register() + Lean 4 decidable PK/field proofs & React/HTML/Uno/FerroUI emitters',
      verificationSummary: '✓ Lean 4 + React + HTML + Uno C# + FerroUI Rust'
    }
  });

  // Tutorial 5: Universal Atomic Blocks & Copy-on-Write Cloning at 10k Scale
  specs.push({
    id: 'tut5-step1-all-atomic-primitives',
    graph: clonePreset('atomic_block_factory_studio'),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 1 · All 8 Remaining Tier 0 Atomic Primitives + Original Reference vs Cloned Complex Blocks',
      subtitle: '43 Tier 0 Atomic Primitives + 117 Atomic-Backed Complex Blocks = 160 Exact Node Kinds (0 Unbacked Complex Nodes)',
      verificationSummary: '✓ ATM004 + COW001–COW003 Passed (0 err)'
    }
  });

  specs.push({
    id: 'tut5-step2-cow-clone-on-the-fly',
    graph: clonePreset('atomic_block_factory_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 2 · Copy-on-Write Complex Block Editing & Cloning — Original Immutable Reference Preserved',
      subtitle: 'Click ⧉ Clone & Edit Atoms ↗ on ANY complex node to edit its Tier 0 atomic graph live while keeping proto:<kind> frozen',
      verificationSummary: '✓ Copy-on-Write Reference Preserved (0 err)',
      interactions: [
        { badge: '1', kind: 'click', title: 'Select Any Complex Block & Click ⧉ Clone & Edit Atoms ↗', description: 'Detaches an independent editable atomic graph on node.atomicBlockRef while keeping proto:<kind> untouched.', x: 0.14, y: 0.72, relative: true, color: '#06b6d4' },
        { badge: '2', kind: 'click', title: 'Compare Original Ref vs CoW Variant Live', description: 'Live preview runs both OriginalRefButton and ClonedCustomButton side by side with live diff & ↺ Reset Ref.', x: 0.84, y: 0.36, relative: true, color: '#10b981' }
      ]
    }
  });

  specs.push({
    id: 'tut5-step3-reusable-variant-10k',
    graph: clonePreset('atomic_block_factory_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'appflow',
      activeLeftPanel: 'explorer',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 3 · Reusable O(1) Prototype Variants & 10,000+ Instance Large-Scale Copy-on-Write Architecture',
      subtitle: 'Save modified atomic blocks as proto:custom:<variant> — 10,000+ instances share frozen prototypes in O(1) memory with WeakMap caching',
      verificationSummary: '✓ 10,000 Shared Blocks + 500 CoW Clones < 250ms'
    }
  });

  specs.push({
    id: 'tut5-step4-cow-lean4-codegen',
    graph: clonePreset('atomic_block_factory_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'lean',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 4 · Lean 4 Reference-Preservation Theorems (cowBlock_*_preserves_ref) & 5-Target CodeGen Parity',
      subtitle: 'Decidable Lean 4 proofs + React TSX, Standalone HTML, Uno 7 C# & FerroUI Rust Copy-on-Write prototype registries',
      verificationSummary: '✓ Lean 4 + React + HTML + Uno C# + FerroUI Rust'
    }
  });

  // =========================================================================
  // TUTORIAL 6: Industrial DCS / SCADA / HMI Control Systems (4 Visual Steps)
  // =========================================================================
  specs.push({
    id: 'tut6-step1-dcs-atomic-signals',
    graph: clonePreset('dcs_process_plant_studio'),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 1 · Tier 0 Atomic DCS Tags, 16-Op DSP Signals, ISA-18.2 Alarms & SIL-3 SIS Interlocks',
      subtitle: '5 Tier 0 Atomic DCS Primitives + 7 Atomic-Backed Composites & HMI Views = 172 Total Node Kinds (48 Atomic / 124 Complex)',
      verificationSummary: '✓ DCS001–DCS004 Verified (0 err)'
    }
  });

  specs.push({
    id: 'tut6-step2-open-closed-pid-loops',
    graph: clonePreset('dcs_process_plant_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 2 · Open-Loop (MAN) & Closed-Loop (AUTO / CAS) PID Controllers + Continuous Plant Dynamics',
      subtitle: 'Master TIC-101 → Cascade Slave FIC-102, Closed-Loop LIC-201 & Open-Loop Manual PIC-301 with Bumpless Transfer & Anti-Windup',
      verificationSummary: '✓ 4 Control Loops · 10k Scans < 150ms',
      interactions: [
        { badge: '1', kind: 'click', title: 'Switch Plant Mode (AUTO / OPEN LOOP / CASCADE)', description: 'Toggle plant-wide or per-loop MAN/AUTO/CAS bumpless transfer from the DCS console bar.', x: 0.72, y: 0.24, relative: true, color: '#0284c7' },
        { badge: '2', kind: 'click', title: 'Click P&ID Symbol to Open Live Faceplate', description: 'Adjust SP, Manual MV, Kp/Ti/Td tuning & inject load bumps with live IAE/ISE/Overshoot KPIs.', x: 0.84, y: 0.44, relative: true, color: '#10b981' }
      ]
    }
  });

  specs.push({
    id: 'tut6-step3-multi-mimic-hmi-console',
    graph: clonePreset('dcs_process_plant_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'explorer',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 3 · Multi-Mimic ISA-101 HMI Workstation (L1–L4), ISA-18.2 Alarm Banner & SIL-3 SIS',
      subtitle: '12 ISA-101 P&ID Vector Symbols across 4 Mimic Screens (L1 Overview → L4 SIS Diagnostics) with Ack, Silence & First-Out Latch',
      verificationSummary: '✓ 4 ISA-101 Mimics · ISA-18.2 · SIL-3 SIS'
    }
  });

  specs.push({
    id: 'tut6-step4-historian-trends-lean4',
    graph: clonePreset('scada_power_water_telemetry'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'lean',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 4 · Swinging-Door Trending (SDT) Historian, Lean 4 Safety Proofs & 5-Target CodeGen',
      subtitle: 'Multi-pen SVG process trends, Float64Array SDT compression stats, CSV export & decidable Lean 4 bounds proofs',
      verificationSummary: '✓ Lean 4 + React + HTML + Uno C# + FerroUI Rust'
    }
  });

  // =========================================================================
  // TUTORIAL 7: WGSL-First Shaders (Vertex, Pixel, Compute) & UI Pipeline (4 Steps)
  // =========================================================================
  specs.push({
    id: 'tut7-step1-shader-atoms-math-wgsl',
    graph: clonePreset('shader_webgpu_ui_pipeline_studio'),
    opts: {
      mode: 'graph',
      stateCapture: 'clean',
      title: 'Step 1 · Tier 0 Atomic WGSL Uniforms, Vertex Attrs, Shader Ops + Lifted Math Nodes',
      subtitle: '5 Tier 0 Atomic Shader Primitives + 7 GPU Composites & Views = 184 Exact Node Kinds (53 Atomic / 131 Complex)',
      verificationSummary: '✓ SHD001–SHD004 Verified (0 err)'
    }
  });

  specs.push({
    id: 'tut7-step2-vertex-pixel-ui-pipeline',
    graph: clonePreset('shader_webgpu_ui_pipeline_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 2 · @vertex + @fragment GPU Pipeline Integrated Directly into UI Controls & Live Surface',
      subtitle: 'Attach UiShaderEffect to ANY UI Control style port + render live WebGPU/WebGL 2 shaders with interactive UI overlay',
      verificationSummary: '✓ WebGPU WGSL + WebGL 2 Live UI Pipeline',
      interactions: [
        { badge: '1', kind: 'click', title: 'Interact with GPU-Shaded UI Card & Live Surface', description: 'Hover canvas or click Boost Shader Glow to update live GPU uniforms and UI shader borders.', x: 0.80, y: 0.42, relative: true, color: '#a855f7' },
        { badge: '2', kind: 'click', title: 'Inspect 6 Transpiled Shader Formats Live', description: 'Switch between WGSL (WebGPU), GLSL ES 3.00 (WebGL 2), Vulkan GLSL, HLSL SM 6.0, Metal MSL & SPIR-V.', x: 0.80, y: 0.72, relative: true, color: '#38bdf8' }
      ]
    }
  });

  specs.push({
    id: 'tut7-step3-compute-physics-gpgpu',
    graph: clonePreset('shader_compute_physics_lab'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'explorer',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 3 · @compute GPGPU Verlet Physics Particle Lab (Math + Physics + Storage Buffers)',
      subtitle: 'Couples math_const + physics_force + shader_buffer_atom + @workgroup_size(64,1,1) into live 256-particle GPU compute passes',
      verificationSummary: '✓ @compute + Verlet Physics + Float32Array Buffer'
    }
  });

  specs.push({
    id: 'tut7-step4-multi-format-codegen-lean4',
    graph: clonePreset('shader_compute_physics_lab'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'lean',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 4 · Lean 4 Decidable GPU Workgroup Proofs & 5-Target + 6-Format Shader CodeGen',
      subtitle: 'Decidable Lean 4 workgroup <= 256 & sharedMem <= 16384 theorems + React, HTML, Uno C# (HLSL) & FerroUI Rust (wgpu WGSL)',
      verificationSummary: '✓ Lean 4 + WGSL + WebGL2 + Vulkan + HLSL + MSL + SPIR-V'
    }
  });

  // Tutorial 8: Matrix Engine & Dynamic Systems (WebGPU Compute + SIMD)
  specs.push({
    id: 'tut8-step1-matrix-engine-webgpu',
    graph: clonePreset('matrix_engine_gpu_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 1 · Matrix Engine & WebGPU Linear Algebra / FFT DSP Studio',
      subtitle: 'SIMD Float64 Matrices + Linear Solve A\\b + eig(A) + 16×16 Tiled WebGPU @compute GEMM + Live Command Window REPL',
      verificationSummary: '✓ MAT001–MAT003 Verified · WebGPU @compute + Float64 SIMD'
    }
  });

  specs.push({
    id: 'tut8-step2-dynsys-ode45-scope',
    graph: clonePreset('dynsys_flight_control_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'explorer',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 2 · Dynamic Systems Closed-Loop ODE45 Flight Control & 64-Run GPU Batch Sweep',
      subtitle: 'Step/Gust Sources + Masked PID Subsystem + TransferFcn 1/(s²+0.6s+1) + ODE45 Solver + Multi-Channel Oscilloscope & Bode',
      verificationSummary: '✓ DYN001–DYN003 Verified · 0 Algebraic Loops'
    }
  });

  specs.push({
    id: 'tut8-step3-matrix-dynsys-lean4-codegen',
    graph: clonePreset('dynsys_flight_control_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'lean',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 3 · Lean 4 Decidable Matrix/Dynamic-Systems Proofs & 5-Target CodeGen',
      subtitle: 'Decidable Lean 4 matrix/workgroup/horizon proofs + React TSX, HTML, Uno 7 C#, FerroUI Rust & matrix-script .m export',
      verificationSummary: '✓ Lean 4 + WGSL + .m + React + HTML + Uno C# + FerroUI Rust'
    }
  });

  // Tutorial 9: Vector Design Canvas, Auto-Layout, Heuristic AI & Real Figma Export
  specs.push({
    id: 'tut9-step1-vector-design-artboard',
    graph: clonePreset('vector_design_saas_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 1 · Bidirectional Vector Design Studio (SaaS Artboard & Auto-Layout)',
      subtitle: 'Every Frame, Text, Vector, Variable, Paint & Effect is a LeanUI Node synced 1:1 with WYSIWYG 🎨 Design Mode',
      verificationSummary: '✓ DES001–DES004 Verified · Heuristic Score 98/100 (A+)'
    }
  });

  specs.push({
    id: 'tut9-step2-design-component-kit',
    graph: clonePreset('design_component_kit_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'explorer',
      activeRightPanel: 'preview',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 2 · Atomic Design System Kit — Variables, Master Variants & O(1) CoW Instances',
      subtitle: 'Light/Dark/Compact Variables + Button/Input Masters + 10-Rule Heuristic Audit & 1-Click Auto-Fix',
      verificationSummary: '✓ 10-Rule Heuristic Audit A+ · 0 WCAG / Ergonomic Issues'
    }
  });

  specs.push({
    id: 'tut9-step3-figma-export-lean4-codegen',
    graph: clonePreset('vector_design_saas_studio'),
    opts: {
      mode: 'studio_app',
      studioStageMode: 'graph',
      activeLeftPanel: 'palette',
      activeRightPanel: 'lean',
      activeBottomPanel: 'console',
      solution: sln,
      title: 'Step 3 · Real Figma Export (Plugin ZIP + REST JSON + DTCG) & 5-Target CodeGen',
      subtitle: 'Runnable Figma Plugin (manifest.json + code.js) + Figma REST JSON + Lean 4 Decidable Proofs + React/HTML/Uno/Rust',
      verificationSummary: '✓ Figma Plugin + REST JSON + DTCG + SVG + 5 CodeGen Targets'
    }
  });

  let count = 0;
  for (const spec of specs) {
    const light = renderDiagramSvg(spec.graph, { ...spec.opts, theme: 'light' });
    const dark = renderDiagramSvg(spec.graph, { ...spec.opts, theme: 'dark' });
    writeFileSync(join(diagDir, `${spec.id}.svg`), light.svg, 'utf8');
    writeFileSync(join(diagDir, `${spec.id}-dark.svg`), dark.svg, 'utf8');
    count += 2;
  }
  return count;
}
