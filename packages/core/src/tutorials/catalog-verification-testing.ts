import type { FeatureTutorialModule } from './types.js';

/**
 * Track 5 (Formal Proofs, Math & LLVM IR: #21–25) & Track 6 (Simulation, Debugging & Testing: #26–30)
 */
export const VERIFICATION_AND_TESTING_TUTORIALS: readonly FeatureTutorialModule[] = [
  /* =========================================================================
   * 21. FORMAL PROOFS & MATH NOTATION WORKBENCH (DockPanelId: proofs)
   * ========================================================================= */
  {
    id: 'panel_proofs',
    title: 'Formal Proofs & Math Notation Workbench',
    shortTitle: 'Proofs & Math',
    tagline: 'Read theorems in true typeset MathML, Split Math+Lean, LaTeX, Math Sheet & Formula Sandbox.',
    category: 'verification',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 21,
    dockPanels: ['proofs'],
    tags: ['proofs', 'math', 'mathml', 'latex', 'osprey', 'theorems', 'sandbox'],
    steps: [
      {
        id: 'ppv_1_open',
        title: 'Focus the Formal Proofs Panel',
        body: 'The Proofs workbench displays every theorem generated for your SpecGraph—including GraphIR well-formedness, Init Safety, Action Induction, Multi-Step Reachability, View A11y & Determinism.',
        targetSelector: '#panel-proofs, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'ppv_2_notation',
        title: 'Switch Notation: ∑ Math · ∑+λ Split · λ Lean · TeX',
        body: 'Toggle seamlessly between pure Osprey-style typeset MathML, side-by-side Math + Lean 4, raw Lean syntax, or copy-ready LaTeX source across every proof view.',
        targetSelector: '#panel-proofs .pv-notation-bar, [data-pv-notation="split"], #panel-proofs',
        placement: 'left',
        tryItLabel: 'Try ∑+λ Split Notation',
        tryItActions: [{ kind: 'click', selector: '[data-pv-notation="split"]', optional: true }]
      },
      {
        id: 'ppv_3_sheet',
        title: 'Explore the Osprey-Style Math Sheet & Formula Sandbox',
        body: 'Click ∑ Math Sheet to read your app’s complete mathematical specification in Stacked, Gentzen, or Fitch-box style, test formulas live in the Sandbox, or export a `.tex` / `.html` proof paper.',
        targetSelector: '[data-pv-mode="math_sheet"], #panel-proofs',
        placement: 'left',
        tryItLabel: 'Open ∑ Math Sheet',
        tryItActions: [{ kind: 'click', selector: '[data-pv-mode="math_sheet"]', optional: true }]
      }
    ],
    help: {
      summary:
        'A full mathematical notation workbench rendering Lean 4 theorems, GraphIR invariants, and custom Proof Rules in semantic responsive MathML, Split Math+Lean, raw Lean, and exportable LaTeX/HTML proof papers.',
      whenToUse: 'Use the Proofs panel to inspect formal safety guarantees in human-readable mathematics, add custom Proof Rules, or export formal specification papers.',
      keyConcepts: [
        { term: 'Semantic Responsive MathML', detail: 'Long formulas wrap cleanly at top-level connectives (∧, →, ⊢) so narrow docks stay crisp with zero awkward horizontal scrolling.' },
        { term: 'Live Formula Sandbox', detail: 'Type Lean or LaTeX expressions with a clickable math symbol palette to preview MathML, LaTeX, Unicode, and spoken math live.' }
      ],
      shortcuts: [
        { keys: '← / → on Mode Tabs', action: 'Navigate between Matrix, Math Sheet, Blueprint, Proof Tree, Infoview & Induction' },
        { keys: 'Click TeX Button', action: 'Copy any theorem’s exact LaTeX formula to clipboard' }
      ],
      proTips: [
        'Use the "+ Proof Rule" button in the Proofs header to add custom mathematical invariants directly onto your graph.',
        'Your chosen notation mode, active proof tab, tree style, and sandbox formula persist automatically across page reloads.'
      ],
      docsPath: 'guide-math-notation-and-proof-workbench.html',
      relatedFeatureIds: ['proof_visualizers_and_lean_kernel', 'panel_console', 'graph_ir_and_llvm_workbench']
    },
    showcase: [
      {
        id: 'ppv_sc_1',
        caption: 'Open the Formal Proofs & Math Notation Workbench in the Right Dock',
        targetSelector: '#panel-proofs, #dockRight',
        durationMs: 1900,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'ppv_sc_2',
        caption: 'Switch between ∑ Math, ∑+λ Split, λ Lean, and raw TeX notation live',
        targetSelector: '[data-pv-notation="split"], #panel-proofs .pv-notation-bar',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '[data-pv-notation="split"]', optional: true }]
      },
      {
        id: 'ppv_sc_3',
        caption: 'Open ∑ Math Sheet for publication-grade Stacked/Gentzen/Fitch proofs & .tex export',
        targetSelector: '[data-pv-mode="math_sheet"]',
        durationMs: 2500,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '[data-pv-mode="math_sheet"]', optional: true }, { kind: 'click', selector: '[data-pv-notation="math"]', optional: true }]
      }
    ]
  },

  /* =========================================================================
   * 22. PROOF VISUALIZERS (TREE, BLUEPRINT, INFOVIEW) & REAL LEAN 4 KERNEL
   * ========================================================================= */
  {
    id: 'proof_visualizers_and_lean_kernel',
    title: 'Proof Trees, Blueprint, Infoview & Lean 4 Kernel',
    shortTitle: 'Proof Visualizers',
    tagline: 'Step through tactic goals, Stacked/Gentzen/Paperproof trees, Blueprint stages & real Lean 4 WASM.',
    category: 'verification',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 22,
    tags: ['proof-tree', 'gentzen', 'paperproof', 'blueprint', 'infoview', 'lean4', 'wasm'],
    steps: [
      {
        id: 'pvz_1_tree',
        title: 'Interactive Proof Trees: Stacked · Gentzen · Paperproof',
        body: 'Open Proof Tree inside Proofs to inspect exhaustive induction case-splits over every Action in clean vertical Stacked mode, classic Gentzen inference bars, or Paperproof hypothesis scopes.',
        targetSelector: '[data-pv-mode="tree"], #panel-proofs',
        placement: 'left',
        prepareActions: [
          { kind: 'close_dialogs' },
          { kind: 'set_stage', mode: 'graph' },
          { kind: 'focus_dock', panel: 'proofs' },
          { kind: 'click', selector: '[data-pv-mode="tree"]', optional: true }
        ],
        tryItLabel: 'Try Gentzen Style',
        tryItActions: [{ kind: 'click', selector: '[data-pv-tree-style="gentzen"]', optional: true }]
      },
      {
        id: 'pvz_2_bp',
        title: 'Theorem Dependency Blueprint & Tactic Infoview Stepper',
        body: 'Switch to Blueprint to trace theorem dependency stages (GraphIR → Init → Step → Reachability → View), or open Infoview to play/step line-by-line through Lean 4 tactic hypotheses and goals.',
        targetSelector: '[data-pv-mode="blueprint"], [data-pv-mode="infoview"], #panel-proofs',
        placement: 'left',
        tryItLabel: 'Open Infoview Stepper',
        tryItActions: [{ kind: 'click', selector: '[data-pv-mode="infoview"]', optional: true }]
      },
      {
        id: 'pvz_3_kernel',
        title: 'Verify with Real Lean 4 WASM or Native Kernel (λ Prove)',
        body: 'Click λ Prove in the topbar (or inside Proofs) to run the genuine Lean 4 kernel on your generated spec and obtain cryptographic-grade QED verification.',
        targetSelector: '#proveLeanBtn, #proofsRunLeanBtn',
        placement: 'bottom'
      }
    ],
    help: {
      summary:
        'Visual formal-methods explorers inspired by Lean Blueprint, Paperproof, and Lean 4 Infoview—connected directly to LeanUI’s real in-browser Lean 4 WASM and local Native Lean 4 kernel.',
      whenToUse: 'Use Proof Visualizers to understand WHY a proof holds (or which Action case broke an invariant), teach formal verification, or step through Lean 4 tactics visually.',
      keyConcepts: [
        { term: 'Vertical Stacked vs Gentzen & Paperproof', detail: 'Stacked deduction fits narrow docks cleanly without horizontal scrolling; Gentzen and Paperproof offer traditional formal presentations.' },
        { term: 'Interactive Infoview Stepper', detail: 'Play or step through each Lean tactic (`intro`, `cases`, `simp`, `omega`) watching hypotheses appear and goals close.' }
      ],
      shortcuts: [
        { keys: 'Click λ Prove', action: 'Execute real Lean 4 kernel verification on the active module' },
        { keys: 'Click Branch Node', action: 'Jump directly to the Action or Invariant node responsible for that proof case' }
      ],
      proTips: [
        'Use the Blueprint "Stages" vs "DAG" toggle to switch between vertical compact stages and full SVG dependency graphs.',
        'Click any theorem name’s λ button to jump directly to its exact line inside the Lean 4 Code view.'
      ],
      docsPath: '03-formal-verification-and-proofs.html',
      relatedFeatureIds: ['panel_proofs', 'panel_console', 'graph_ir_and_llvm_workbench']
    },
    showcase: [
      {
        id: 'pvz_sc_1',
        caption: 'Open Proof Tree to inspect exhaustive case-splits in Stacked, Gentzen & Paperproof styles',
        targetSelector: '[data-pv-mode="tree"], #panel-proofs',
        durationMs: 2400,
        cursorClick: true,
        actions: [
          { kind: 'close_dialogs' },
          { kind: 'set_stage', mode: 'graph' },
          { kind: 'focus_dock', panel: 'proofs' },
          { kind: 'click', selector: '[data-pv-mode="tree"]', optional: true }
        ]
      },
      {
        id: 'pvz_sc_2',
        caption: 'Switch to Blueprint to trace the end-to-end theorem dependency pipeline',
        targetSelector: '[data-pv-mode="blueprint"]',
        durationMs: 2300,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '[data-pv-mode="blueprint"]', optional: true }]
      },
      {
        id: 'pvz_sc_3',
        caption: 'Open Infoview to step interactively through live Lean 4 hypotheses and goals',
        targetSelector: '[data-pv-mode="infoview"]',
        durationMs: 2400,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '[data-pv-mode="infoview"]', optional: true }]
      }
    ]
  },

  /* =========================================================================
   * 23. VERIFICATION CONSOLE (DockPanelId: console)
   * ========================================================================= */
  {
    id: 'panel_console',
    title: 'Verification Console & Diagnostic Fixes',
    shortTitle: 'Console',
    tagline: 'Monitor real-time static checks, Lean 4 WASM/Native logs, and click any diagnostic to focus its node.',
    category: 'verification',
    difficulty: 'beginner',
    estimatedMinutes: 2,
    order: 23,
    dockPanels: ['console'],
    tags: ['console', 'diagnostics', 'verifier', 'errors', 'warnings', 'lean-backend'],
    steps: [
      {
        id: 'pco_1_open',
        title: 'Focus the Verification Console',
        body: 'The bottom Verification Console continuously audits your SpecGraph (types, ports, invariants, accessibility, GraphIR, LLVM IR & Rule-8 atomics) in under a millisecond on every change.',
        targetSelector: '#panel-console, #dockBottom',
        placement: 'top',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'console' }]
      },
      {
        id: 'pco_2_backend',
        title: 'Switch Lean 4 Kernel Backend (WASM vs Native)',
        body: 'Select Browser WASM (works everywhere zero-install) or Local Native (`lake env lean`) directly from the Console toolbar and click Verify.',
        targetSelector: '#leanBackendSelect, #panel-console .console-toolbar, #panel-console',
        placement: 'top'
      },
      {
        id: 'pco_3_pill',
        title: 'Topbar Verification Status Pill',
        body: 'The emerald/red Verified pill in the topbar reflects live error counts across your active module. Click it anytime to jump straight to the Console.',
        targetSelector: '#verifyStatusPill',
        placement: 'bottom'
      }
    ],
    help: {
      summary:
        'A real-time verification console uniting LeanUI’s static verifier (100+ rules across types, invariants, a11y, CoW, LLVM IR, and testing) with real Lean 4 WASM/Native compiler diagnostics.',
      whenToUse: 'Watch the Console whenever fixing a type mismatch, checking why an invariant failed, or inspecting raw Lean 4 compiler output.',
      keyConcepts: [
        { term: 'Click-to-Focus Diagnostics', detail: 'Every error/warning entry links straight to the offending node on the canvas and its exact line in code.' },
        { term: 'WASM + Native Dual Backends', detail: 'Verify directly in browser via WebAssembly or connect `@leanui/lean-server` for native local speed.' }
      ],
      shortcuts: [
        { keys: 'Click Status Pill', action: 'Open and focus the Verification Console immediately' },
        { keys: 'Click Diagnostic Row', action: 'Pan canvas and highlight the offending node' }
      ],
      proTips: [
        'Use the diagnostic "Fix with Agent" action to generate a reviewable one-click patch for failing invariants or types.',
        'Solution-wide verification counts appear right inside the Console summary line.'
      ],
      docsPath: '03-formal-verification-and-proofs.html',
      relatedFeatureIds: ['panel_proofs', 'proof_visualizers_and_lean_kernel', 'panel_mcp']
    },
    showcase: [
      {
        id: 'pco_sc_1',
        caption: 'Focus the Verification Console in the Bottom Dock',
        targetSelector: '#panel-console, #dockBottom',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'console' }]
      },
      {
        id: 'pco_sc_2',
        caption: 'Switch between in-browser Lean 4 WASM and local Native Lean backends',
        targetSelector: '#leanBackendSelect, #panel-console',
        durationMs: 2200,
        cursorClick: true
      },
      {
        id: 'pco_sc_3',
        caption: 'Click the topbar Verified status pill anytime to jump straight to diagnostics',
        targetSelector: '#verifyStatusPill',
        durationMs: 1900,
        cursorClick: true
      }
    ]
  },

  /* =========================================================================
   * 24. SELF-VERIFYING SSA GRAPHIR & PROOF-CARRYING LLVM IR (IrToLean)
   * ========================================================================= */
  {
    id: 'graph_ir_and_llvm_workbench',
    title: 'SSA GraphIR & Proof-Carrying LLVM IR (IrToLean)',
    shortTitle: 'GraphIR & LLVM IR',
    tagline: 'Lower graphs to SSA GraphIR, verify arbitrary LLVM IR in Lean 4, run Alive2 TV, CT & WCET/eBPF checks.',
    category: 'verification',
    difficulty: 'advanced',
    estimatedMinutes: 4,
    order: 24,
    tags: ['llvm', 'ir', 'irtolean', 'graphir', 'alive2', 'ebpf', 'wcet', 'constant-time'],
    steps: [
      {
        id: 'gl_1_graphir',
        title: 'Self-Verifying SSA GraphIR Foundation',
        body: 'Every LeanUI SpecGraph lowers automatically to typed SSA GraphIR verified by 7 structural soundness checks (unique IDs, closed endpoints, port types, topological DAG rank, SSA uniqueness, ownership safety & effect purity).',
        targetSelector: '#panel-proofs, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'gl_2_pipeline',
        title: 'Inspect Live GraphIR & Proof-Carrying LLVM IR Telemetry',
        body: 'Open the ⚙ Pipeline tab in the .lui editor drawer (or switch Code Panel to `llvm_ir`) to inspect proof-carrying LLVM IR (`llvm.assume`), eBPF stack bounds, WCET cycle estimates, and Alive2 translation validation.',
        targetSelector: '#luiEditorStage [data-lui-dtab="pipeline"], #luiEditorStage',
        placement: 'top',
        prepareActions: [
          { kind: 'set_stage', mode: 'lui_split' },
          { kind: 'click', selector: '#luiEditorStage [data-lui-dtab="pipeline"]', optional: true }
        ]
      },
      {
        id: 'gl_3_samples',
        title: 'Explore Flagship LLVM IR & IrToLean Showcase Samples',
        body: 'Open the Sample Browser and search "LLVM" to load verified raw LLVM IR programs with CFG visualization, mem2reg/constprop/DCE optimization passes, and UAF/double-free/div-by-zero proofs.',
        targetSelector: '#samplePickerBtn',
        placement: 'bottom',
        tryItLabel: 'Open Sample Browser',
        tryItActions: [{ kind: 'open_dialog', dialog: 'samples' }]
      }
    ],
    help: {
      summary:
        'State-of-the-art formal compiler infrastructure combining a self-verifying SSA GraphIR, Osprey-inspired `IrToLean` LLVM IR verification (UAF, Double-Free, Leaks, Div-by-Zero), Alive2-style translation validation, Constant-Time security checks, and WCET/eBPF certification.',
      whenToUse: 'Use GraphIR & LLVM IR tooling when verifying systems/low-level LLVM programs, emitting proof-carrying LLVM IR (`llvm.assume`), or auditing constant-time/eBPF safety.',
      keyConcepts: [
        { term: 'GraphIR 7/7 Structural Theorems', detail: 'Every node graph generates a Lean 4 theorem proving its own SSA DAG, port types, and slot ownership.' },
        { term: 'IrToLean & Proof-Carrying LLVM IR', detail: 'Lift external `.ll` IR into visual graphs, run optimization passes, verify refinement (Alive2 TV), and emit `llvm.assume`-annotated IR.' }
      ],
      shortcuts: [
        { keys: 'Code Panel → LLVM IR', action: 'Inspect live generated Proof-Carrying LLVM IR (.ll)' },
        { keys: 'Preview Menu → LLVM CFG', action: 'Visualize live Control-Flow Graph basic blocks and optimization passes' }
      ],
      proTips: [
        'Use the `.lui` editor Pipeline drawer to download `proof_carrying.ll` in one click.',
        'Run `leanui ir verify` from the integrated Terminal or CLI to verify LLVM IR headlessly in CI.'
      ],
      docsPath: 'guide-sota-llvm-ir-proofs-and-codegen.html',
      relatedFeatureIds: ['panel_proofs', 'stage_lui_split', 'panel_code', 'panel_terminal']
    },
    showcase: [
      {
        id: 'gl_sc_1',
        caption: 'Inspect the `graph_ir_well_formed` theorem inside the Proofs Workbench',
        targetSelector: '#panel-proofs, #dockRight',
        durationMs: 2200,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'gl_sc_2',
        caption: 'Open the GraphIR & Proof-Carrying LLVM Pipeline drawer in λ .lui mode',
        targetSelector: '#luiEditorStage [data-lui-dtab="pipeline"], #luiEditorStage',
        durationMs: 2500,
        cursorClick: true,
        actions: [
          { kind: 'set_stage', mode: 'lui_split' },
          { kind: 'click', selector: '#luiEditorStage [data-lui-dtab="pipeline"]', optional: true }
        ]
      },
      {
        id: 'gl_sc_3',
        caption: 'Switch the Code Panel to inspect generated Proof-Carrying LLVM IR & Lean 4',
        targetSelector: '#panel-code, #dockRight',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'code' }]
      }
    ]
  },

  /* =========================================================================
   * 25. RULE 8 ATOMIC PRIMITIVES, SUB-PROGRAMS & COPY-ON-WRITE CLONING
   * ========================================================================= */
  {
    id: 'atomic_blocks_and_cow',
    title: 'Rule 8 Atomic Blocks, Sub-Programs & CoW Cloning',
    shortTitle: 'Atomics & CoW',
    tagline: 'Drill into any complex block’s Tier-0 atomic graph, clone Copy-on-Write, fork variants & build ControlTemplates.',
    category: 'verification',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 25,
    tags: ['atomic', 'rule-8', 'cow', 'cloning', 'subprogram', 'templates', 'variants'],
    steps: [
      {
        id: 'ab_1_atomics',
        title: 'Zero Black Boxes: 82 Tier-0 Atomics + 164 Atomic-Backed Blocks',
        body: 'Under Mandatory Rule 8, every one of LeanUI’s 246 NodeKinds is either a pure Tier-0 Atomic primitive or decomposes cleanly into a frozen Tier-0 prototype you can inspect and customize.',
        targetSelector: '#panel-palette, #dockLeft',
        placement: 'right',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'palette' }]
      },
      {
        id: 'ab_2_extract',
        title: 'Extract Reusable Sub-Programs & Navigate Breadcrumbs',
        body: 'Select any group of nodes and click Sub in the Selection Bar to encapsulate them into a reusable Sub-Program. Drill in via ↗ and use the Breadcrumb bar to jump back up any nesting depth.',
        targetSelector: '#selBarExtract, #selectionActionBar, #canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'select_node', index: 0 }]
      },
      {
        id: 'ab_3_cow',
        title: 'Copy-on-Write (CoW) Cloning & Variant Forking',
        body: 'Complex blocks share frozen prototypes in O(1) memory. Editing a block’s internals detaches a CoW clone with live structural diff, ★ Save Variant, and ↺ Reset Ref—never mutating other instances.',
        targetSelector: '#panel-inspector, #dockLeft',
        placement: 'right',
        prepareActions: [{ kind: 'focus_dock', panel: 'inspector' }]
      }
    ],
    help: {
      summary:
        'LeanUI’s Rule 8 Universal Atomic Composition & Copy-on-Write (CoW) engine ensures zero black-box ceilings: 10,000+ complex blocks share frozen prototypes in O(1) memory while remaining 100% inspectable and clone-editable on the fly.',
      whenToUse: 'Use Sub-Programs, ControlTemplates, and CoW Cloning whenever customizing built-in complex controls (Ribbons, Shaders, DCS PIDs, Data Tables) or scaling reusable components across large solutions.',
      keyConcepts: [
        { term: 'Tier-0 Atomic Stratification', detail: 'Every high-level block decomposes deterministically into pure Tier-0 primitives verified by `COW001–COW003`.' },
        { term: 'O(1) Copy-on-Write Detach', detail: 'Blocks stay ~60 bytes until customized; detaching creates a tracked local clone with diff and 1-click Reset Ref.' }
      ],
      shortcuts: [
        { keys: 'Double-Click Sub-Program / ↗', action: 'Drill into internal atomic sub-graph with contextual sub-palette' },
        { keys: 'Breadcrumb Click', action: 'Return cleanly to any ancestor graph level' }
      ],
      proTips: [
        'Use the Palette "Atom" tab to compose completely custom components bottom-up from pure Tier-0 primitives.',
        'Save any CoW-customized block via "★ Save Variant" to reuse it across your entire Solution.'
      ],
      docsPath: 'guide-universal-atomic-blocks-and-cloning.html',
      relatedFeatureIds: ['panel_palette', 'stage_graph', 'panel_inspector']
    },
    showcase: [
      {
        id: 'ab_sc_1',
        caption: 'Filter the Palette by Atom vs Comp to explore all 82 Tier-0 Atomics & 164 CoW Blocks',
        targetSelector: '#panel-palette, #dockLeft',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'palette' }]
      },
      {
        id: 'ab_sc_2',
        caption: 'Select nodes and extract reusable Sub-Programs directly from the Selection Bar',
        targetSelector: '#selectionActionBar, .graph-node',
        durationMs: 2200,
        actions: [{ kind: 'select_node', index: 0 }]
      },
      {
        id: 'ab_sc_3',
        caption: 'Inspect CoW prototype metadata, diffs & drill-down controls in the Inspector',
        targetSelector: '#panel-inspector, #dockLeft',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'inspector' }]
      }
    ]
  },

  /* =========================================================================
   * 26. STATE & INVARIANT TIME-TRAVEL TIMELINE (DockPanelId: monitor)
   * ========================================================================= */
  {
    id: 'panel_monitor',
    title: 'State & Invariant Time-Travel Timeline',
    shortTitle: 'Timeline',
    tagline: 'Scrub backward and forward through live execution traces, state diffs & invariant checks.',
    category: 'debugging_testing',
    difficulty: 'beginner',
    estimatedMinutes: 2,
    order: 26,
    dockPanels: ['monitor'],
    tags: ['timeline', 'time-travel', 'runtime', 'trace', 'invariants', 'monitor'],
    steps: [
      {
        id: 'pm_1_open',
        title: 'Focus the Time-Travel Timeline Panel',
        body: 'Every action executed in Live Preview records an immutable snapshot in the Timeline—complete with exact state diffs and per-invariant pass/fail evaluations.',
        targetSelector: '#panel-monitor, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'monitor' }]
      },
      {
        id: 'pm_2_scrub',
        title: 'Scrub Any Historical Step & Replay',
        body: 'Click any recorded step (or press Play) to rewind the entire live UI preview and canvas telemetry to that exact moment in time.',
        targetSelector: '#panel-monitor',
        placement: 'left',
        tip: 'Filter the trace by All, Changed, or Violations to pinpoint invariant regressions instantaneously.'
      },
      {
        id: 'pm_3_reset',
        title: 'Reset Trace to initState Anytime',
        body: 'Reset the timeline back to `initState` (Step #0) cleanly without losing your graph edits.',
        targetSelector: '#panel-monitor, #resetRuntimeBtn',
        placement: 'left'
      }
    ],
    help: {
      summary:
        'A deterministic time-travel execution monitor recording every live Preview action, before/after state diff, and real-time invariant status with step scrubbing and replay.',
      whenToUse: 'Use Timeline whenever inspecting how a sequence of button clicks changed ViewModel state or diagnosing why an invariant violated at step N.',
      keyConcepts: [
        { term: 'Deterministic Trace Replay', detail: 'Every step stores the exact Action and immutable RuntimeStateMap, enabling instant jump to any point in history.' },
        { term: 'Live Invariant Matrix', detail: 'Displays every Invariant and Proof Rule evaluated at the currently scrubbed step.' }
      ],
      shortcuts: [
        { keys: 'Click Trace Row', action: 'Time-travel Live Preview and Inspector to that exact historical step' },
        { keys: 'Filter Chips', action: 'Show All steps, only Changed states, or only Invariant Violations' }
      ],
      proTips: [
        'Your recorded timeline trace is saved inside IDE Snapshots—capture a bug mid-trace and send the `.leanui-state.json` file to a teammate!',
        'Pair Timeline with Automated Testing Studio to turn live recorded traces into permanent regression tests.'
      ],
      docsPath: '05-debugger-timeline-and-ui-inspector.html',
      relatedFeatureIds: ['panel_preview', 'panel_debug', 'stage_testing']
    },
    showcase: [
      {
        id: 'pm_sc_1',
        caption: 'Focus the Time-Travel Timeline panel in the Right Dock',
        targetSelector: '#panel-monitor, #dockRight',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'monitor' }]
      },
      {
        id: 'pm_sc_2',
        caption: 'Every interaction in Preview records state diffs & live invariant evaluations',
        targetSelector: '#panel-monitor',
        durationMs: 2300
      },
      {
        id: 'pm_sc_3',
        caption: 'Scrub any step or replay transitions deterministically from initState',
        targetSelector: '#panel-monitor',
        durationMs: 2000
      }
    ]
  },

  /* =========================================================================
   * 27. OMNIDIRECTIONAL DEBUGGER & UI INSPECTOR (DockPanelId: debug)
   * ========================================================================= */
  {
    id: 'panel_debug',
    title: 'Omnidirectional Debugger & Breakpoints',
    shortTitle: 'Debugger',
    tagline: 'Set conditional node breakpoints, evaluate live watches, step causal paths & inspect UI widgets.',
    category: 'debugging_testing',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 27,
    dockPanels: ['debug'],
    tags: ['debugger', 'breakpoints', 'watches', 'stepping', 'ui-inspector'],
    steps: [
      {
        id: 'pd_1_open',
        title: 'Focus the Omnidirectional Debugger',
        body: 'The Debugger bridges Graph Canvas, Live Preview, Generated Code, and Formal Proofs in every direction—letting you pause on any node, inspect watches, and step through causal execution paths.',
        targetSelector: '#panel-debug, #dockBottom',
        placement: 'top',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'debug' }]
      },
      {
        id: 'pd_2_bp',
        title: 'Toggle Breakpoints, Conditional Expressions & Break-on-Violation',
        body: 'Enable debugging and set breakpoints on Action, Computed, or Invariant nodes—with optional boolean conditions (e.g., `count > 5`) or automatic Break-on-Invariant-Violation.',
        targetSelector: '#panel-debug',
        placement: 'top'
      },
      {
        id: 'pd_3_watches',
        title: 'Live Expression Watches & Causal Execution Stepping',
        body: 'Add custom expression watches that evaluate against live runtime state on every step, and highlight the exact firing node, wire, and generated code line simultaneously.',
        targetSelector: '#panel-debug',
        placement: 'top'
      }
    ],
    help: {
      summary:
        'An omnidirectional visual debugger connecting SpecGraph nodes, live UI widgets, execution traces, and generated source lines with conditional breakpoints, expression watches, and break-on-violation.',
      whenToUse: 'Use the Debugger when tracing complex multi-step actions, catching subtle edge-case invariant violations, or stepping through causal dataflow paths.',
      keyConcepts: [
        { term: 'Conditional Node Breakpoints', detail: 'Pause execution only when a custom ExprEngine condition evaluates to true on that node.' },
        { term: 'Omnidirectional Highlighting', detail: 'Stepping highlights the firing node on the Canvas, its widget in Preview, and its exact lines in Code.' }
      ],
      shortcuts: [
        { keys: 'Right-Click Node → Breakpoint', action: 'Toggle a breakpoint directly on any canvas node' },
        { keys: 'Break on Violation', action: 'Automatically halt execution the instant any Invariant fails' }
      ],
      proTips: [
        'Breakpoints, conditions, and watches are captured inside IDE Snapshots for reproducible debugging sessions.',
        'Combine Debugger with the UI Inspector button in Preview to jump straight from any rendered element to its causal path.'
      ],
      docsPath: '05-debugger-timeline-and-ui-inspector.html',
      relatedFeatureIds: ['panel_monitor', 'panel_preview', 'stage_testing', 'ide_state_snapshots']
    },
    showcase: [
      {
        id: 'pd_sc_1',
        caption: 'Focus the Omnidirectional Debugger in the Bottom Dock',
        targetSelector: '#panel-debug, #dockBottom',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'debug' }]
      },
      {
        id: 'pd_sc_2',
        caption: 'Configure Break-on-Violation, conditional node breakpoints & live watches',
        targetSelector: '#panel-debug',
        durationMs: 2400
      },
      {
        id: 'pd_sc_3',
        caption: 'Step forward/backward watching Canvas, Preview & Code highlight in lockstep',
        targetSelector: '#panel-debug',
        durationMs: 2100
      }
    ]
  },

  /* =========================================================================
   * 28. AUTOMATED TESTING STUDIO & UNIVERSAL E2E (CenterStageMode: testing)
   * ========================================================================= */
  {
    id: 'stage_testing',
    title: 'Automated Testing Studio & Universal E2E',
    shortTitle: 'Testing Studio',
    tagline: 'Run trace tests, pixel Visual Diffs, UI/Logic Tree Diffs, Lean 4 test proofs & Universal E2E suites.',
    category: 'debugging_testing',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 28,
    stageModes: ['testing'],
    tags: ['testing', 'visual-diff', 'tree-diff', 'e2e', 'playwright', 'selenium', 'junit', 'sarif'],
    steps: [
      {
        id: 'st_1_open',
        title: 'Enter the Automated Testing Studio',
        body: 'Open Views ▾ → Testing Studio to run deterministic trace assertions, pixel-level Visual Raster Diffs, UI & Logic Tree Diffs, and formally verified Lean 4 test obligations.',
        targetSelector: '#testingStudioStage, #moreStagesMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'testing' }]
      },
      {
        id: 'st_2_tabs',
        title: '8 Integrated Testing Workbenches',
        body: 'Switch between Trace Runner, Visual Diff (Side-by-Side / Heatmap / Swipe / Overlay), Tree Diff, Universal E2E (Playwright/Selenium/Appium), Lean Test Proofs, 94 Sample Suites, Generator & JUnit/SARIF Reports.',
        targetSelector: '#testingStudioStage .ts-tabs, #testingStudioStage',
        placement: 'bottom'
      },
      {
        id: 'st_3_roundtrip',
        title: 'Open Any Test Suite as an Atomic Node Graph',
        body: 'Testing suites obey Rule 8 too—convert any suite bidirectionally into a visual Atomic Test Node Graph (`testSuiteToSpecGraph`) or generate aligned test projects across all 45 targets.',
        targetSelector: '#testingStudioStage',
        placement: 'top'
      }
    ],
    help: {
      summary:
        'An 8-tab automated verification and testing workbench unifying trace replay, deterministic Visual Raster Diffs, UI/Logic Tree Diffs, Lean 4 Test Proofs, Universal E2E code generation, and JUnit/SARIF/HTML reports.',
      whenToUse: 'Use Testing Studio to catch visual/logic regressions, verify all 94 sample suites, prove test invariants in Lean 4, or generate Playwright/Selenium/Appium E2E suites.',
      keyConcepts: [
        { term: '4-Mode Visual Raster Diff', detail: 'Inspect pixel diffs with Side-by-Side, Heatmap, Interactive Swipe slider, and Overlay modes.' },
        { term: 'Universal 45-Target Test Generator', detail: 'Emits aligned Unit, Headless UI, Visual Diff, and E2E suites plus CI workflows for every target.' }
      ],
      shortcuts: [
        { keys: 'Views ▾ → Testing Studio', action: 'Launch the Automated Testing Studio stage' },
        { keys: 'Click Run Suite', action: 'Execute all scenarios and inspect pass/fail assertions live' }
      ],
      proTips: [
        'Use the "Sample Examples" tab to explore pre-built verified test suites covering 100% of LeanUI presets and solution templates.',
        'Export SARIF reports directly for GitHub Code Scanning integration.'
      ],
      docsPath: 'guide-automated-testing-studio.html',
      relatedFeatureIds: ['panel_monitor', 'stage_scratchpad', 'panel_proofs']
    },
    showcase: [
      {
        id: 'st_sc_1',
        caption: 'Open the Automated Testing Studio from Views ▾',
        targetSelector: '#moreStagesMenuBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'testing' }]
      },
      {
        id: 'st_sc_2',
        caption: 'Explore Trace Runner, Visual Raster Diff, Tree Diff, Universal E2E & Lean Test Proofs',
        targetSelector: '#testingStudioStage',
        durationMs: 2500
      },
      {
        id: 'st_sc_3',
        caption: 'Generate aligned test suites & JUnit/SARIF/HTML reports across all 45 targets',
        targetSelector: '#testingStudioStage',
        durationMs: 2200
      }
    ]
  },

  /* =========================================================================
   * 29. INTERACTIVE SCRATCHPAD & FIXTURE TESTING (CenterStageMode: scratchpad)
   * ========================================================================= */
  {
    id: 'stage_scratchpad',
    title: 'Interactive Scratchpad & Live Fixtures',
    shortTitle: 'Scratchpad',
    tagline: 'Stress-test multiple components side-by-side with live fixtures, transforms & preview-to-preview wiring.',
    category: 'debugging_testing',
    difficulty: 'intermediate',
    estimatedMinutes: 2,
    order: 29,
    stageModes: ['scratchpad'],
    tags: ['scratchpad', 'fixtures', 'storybook', 'scenarios', 'cards'],
    steps: [
      {
        id: 'sr_1_open',
        title: 'Launch the Interactive Scratchpad Stage',
        body: 'Open Views ▾ → Scratchpad to mount multiple live component cards simultaneously on a Storybook-style interactive workbench—each with its own independent runtime state.',
        targetSelector: '#scratchpadStage, #moreStagesMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'scratchpad' }]
      },
      {
        id: 'sr_2_fixtures',
        title: 'Apply Fixtures, Generators & Edge-Case Scenarios',
        body: 'Pin different modules or variations of the same component side-by-side (empty, boundary max, dark mode, error state) and interact with every card live.',
        targetSelector: '#scratchpadStage',
        placement: 'bottom'
      },
      {
        id: 'sr_3_wiring',
        title: 'Wire Previews Together & Persist Boards in Solutions',
        body: 'Connect output state from one live preview card into another card’s input transform to test reactive cross-component flows—all saved directly inside your Solution.',
        targetSelector: '#scratchpadStage',
        placement: 'top'
      }
    ],
    help: {
      summary:
        'A multi-card live component playground (Storybook meets live dataflow) for testing boundary fixtures, data generators, transforms, and preview-to-preview wiring.',
      whenToUse: 'Use Scratchpad when developing reusable UI components, comparing edge-case visual states side-by-side, or prototyping cross-widget dataflows.',
      keyConcepts: [
        { term: 'Isolated Per-Card Runtime', detail: 'Each Scratchpad card runs its own `RuntimeStateMap` so boundary fixtures never interfere with each other.' },
        { term: 'Preview-to-Preview Wiring', detail: 'Pipe live output state from one interactive card into another card via declarative transforms.' }
      ],
      shortcuts: [
        { keys: 'Views ▾ → Scratchpad', action: 'Open the Interactive Scratchpad workbench' },
        { keys: '+ Add Card', action: 'Pin any Solution module onto the active Scratchpad board' }
      ],
      proTips: [
        'Use Scratchpad boards to inspect Light, Dark, Compact, and AAA states of a component simultaneously.',
        'All Scratchpad card states persist cleanly inside IDE Snapshots.'
      ],
      docsPath: 'guide-scratchpad-testing.html',
      relatedFeatureIds: ['stage_testing', 'panel_preview', 'stage_multi']
    },
    showcase: [
      {
        id: 'sr_sc_1',
        caption: 'Open the Interactive Scratchpad workbench from Views ▾',
        targetSelector: '#moreStagesMenuBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'scratchpad' }]
      },
      {
        id: 'sr_sc_2',
        caption: 'Compare live isolated fixtures, boundary scenarios & variants side-by-side',
        targetSelector: '#scratchpadStage',
        durationMs: 2400
      },
      {
        id: 'sr_sc_3',
        caption: 'Interact with any card live—state persists cleanly with your Solution & IDE Snapshots',
        targetSelector: '#scratchpadStage',
        durationMs: 2000
      }
    ]
  },

  /* =========================================================================
   * 30. INTEGRATED MULTI-TERMINAL & VIRTUAL FILE SYSTEM (DockPanelId: terminal)
   * ========================================================================= */
  {
    id: 'panel_terminal',
    title: 'Integrated Multi-Terminal & Virtual FS',
    shortTitle: 'Terminal',
    tagline: 'Run leanui CLI, inspect the live POSIX Virtual File System & split multiple terminal panes.',
    category: 'debugging_testing',
    difficulty: 'intermediate',
    estimatedMinutes: 2,
    order: 30,
    dockPanels: ['terminal'],
    tags: ['terminal', 'shell', 'cli', 'vfs', 'split-terminal', 'posix'],
    steps: [
      {
        id: 'pt_1_open',
        title: 'Focus the Integrated Multi-Terminal',
        body: 'The Terminal panel runs an interactive in-browser POSIX shell mounted directly onto your live Solution’s Virtual File System (VFS)—including generated files, `.lui` sources, and Lean 4 specs.',
        targetSelector: '#panel-terminal, #dockBottom',
        placement: 'top',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'terminal' }]
      },
      {
        id: 'pt_2_cli',
        title: 'Execute Real `leanui` CLI Commands Inside Studio',
        body: 'Run `help`, `ls`, `cat`, `leanui verify`, `leanui lang check`, `leanui codegen`, or `leanui test` right in the prompt—edits to VFS files sync back to your live Solution!',
        targetSelector: '#panel-terminal',
        placement: 'top',
        tip: 'Click + Split inside the Terminal header to run multiple shell profiles side-by-side.'
      },
      {
        id: 'pt_3_vfs',
        title: 'Inspect Live Generated Files in the VFS Drawer',
        body: 'Toggle the VFS File Tree drawer inside Terminal to browse every virtual file generated across your Solution without leaving the browser.',
        targetSelector: '#panel-terminal',
        placement: 'top'
      }
    ],
    help: {
      summary:
        'A multi-tab, split-pane integrated terminal powered by LeanUI’s live POSIX Virtual File System (`VirtualFileSystem`) and built-in `leanui` CLI shell engine.',
      whenToUse: 'Use the Integrated Terminal to run CLI verification/codegen commands, inspect generated file trees, or test `.lui` compiler workflows rapidly.',
      keyConcepts: [
        { term: 'Bidirectional Solution VFS', detail: 'Every module, `.lui` source, and generated target artifact is mounted live inside `/workspace`.' },
        { term: 'Multi-Tab & Split Panes', detail: 'Open multiple terminal profiles (Shell, Lean, CodeGen, Test) and view them side-by-side.' }
      ],
      shortcuts: [
        { keys: '↑ / ↓ in Terminal', action: 'Navigate command history' },
        { keys: 'Tab in Terminal', action: 'Auto-complete file paths and `leanui` subcommands' }
      ],
      proTips: [
        'Terminal tabs, split panes, working directories, and command history are preserved inside IDE State Snapshots.',
        'Type `help` in the terminal to list all available POSIX and `leanui` CLI commands.'
      ],
      docsPath: '07-codegen-cli-and-mcp.html',
      relatedFeatureIds: ['panel_console', 'stage_lui_split', 'panel_scm']
    },
    showcase: [
      {
        id: 'pt_sc_1',
        caption: 'Focus the Integrated Multi-Terminal in the Bottom Dock',
        targetSelector: '#panel-terminal, #dockBottom',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'terminal' }]
      },
      {
        id: 'pt_sc_2',
        caption: 'Run `leanui` CLI commands against your live mounted Solution VFS',
        targetSelector: '#panel-terminal',
        durationMs: 2300
      },
      {
        id: 'pt_sc_3',
        caption: 'Split terminal panes or open the VFS drawer to inspect generated artifacts live',
        targetSelector: '#panel-terminal',
        durationMs: 2000
      }
    ]
  }
];
