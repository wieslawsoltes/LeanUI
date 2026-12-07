import type { FeatureTutorialModule } from './types.js';

/**
 * Track 8: Complex End-to-End "Build Full Solutions From Scratch" Mastery Workshops (#39–44).
 * Every workshop starts from an empty canvas (`phase: 'blank'`) and incrementally builds a complete,
 * formally verified solution step-by-step—answering WHAT, WHY, and HOW at every stage.
 */
export const BUILD_FROM_SCRATCH_TUTORIALS: readonly FeatureTutorialModule[] = [
  /* =========================================================================
   * 39. BUILD FROM SCRATCH: FORMALLY VERIFIED BOUNDED APPLICATION
   * ========================================================================= */
  {
    id: 'scratch_verified_counter_app',
    title: 'Build From Scratch: Formally Verified Bounded App',
    shortTitle: 'Scratch: Verified App',
    tagline: 'Construct a complete mathematically verified app from a blank canvas: State → Actions → Invariants → UI → Proofs → Export.',
    category: 'build_from_scratch',
    difficulty: 'beginner',
    estimatedMinutes: 7,
    order: 39,
    learningPresetKey: 'counter',
    startsFromBlankSandbox: true,
    tags: ['from-scratch', 'workshop', 'verified', 'state', 'actions', 'invariants', 'views'],
    steps: [
      {
        id: 'sc1_0_blank',
        title: 'Start From a Clean Blank Canvas',
        body: 'We begin with 0 nodes so you can watch every architectural layer assemble cleanly from first principles.',
        what: 'An empty SpecGraph ready to receive typed ViewModel state, transitions, invariants, and UI views.',
        why: 'Starting from an empty graph clarifies how LeanUI cleanly separates data, state transitions, proofs, and presentation.',
        how: 'Learning Sandbox snapshots your real workspace safely and loads a clean blank canvas without touching your project.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [
          { kind: 'close_dialogs' },
          { kind: 'set_stage', mode: 'graph' },
          { kind: 'build_preset_phase', presetKey: 'counter', phase: 'blank' }
        ]
      },
      {
        id: 'sc1_1_state',
        title: 'Step 1 · Model Typed ViewModel State (`count`, `maxLimit`)',
        body: 'First we declare the app’s immutable state schema (`count : Nat = 0`, `maxLimit : Nat = 10`). Every field carries an explicit Lean 4 type and initial value.',
        what: 'Typed `State` nodes representing the exact `ViewModel` structure and `initState` record.',
        why: 'Explicit `Nat` types rule out null/undefined/NaN bugs before a single UI control is rendered.',
        how: 'LeanUI compiles each State node into a Lean 4 `structure ViewModel` field plus reactive signals for UI targets.',
        targetSelector: '.graph-node, #canvasViewport',
        placement: 'right',
        prepareActions: [
          { kind: 'build_preset_phase', presetKey: 'counter', phase: 'state' },
          { kind: 'focus_dock', panel: 'inspector' }
        ],
        tryItLabel: 'Inspect State Node',
        tryItActions: [{ kind: 'select_node', index: 0 }, { kind: 'focus_dock', panel: 'inspector' }]
      },
      {
        id: 'sc1_2_logic',
        title: 'Step 2 · Add Computed Derivations & Pure Actions (`Increment`, `Reset`)',
        body: 'Next we add `atLimit : Bool` (derived state) and pure `Action` transitions (`Increment`, `Reset`) wired strictly to the state nodes they mutate.',
        what: 'Derived `Computed` expressions and deterministic `Action` reducers wired into state.',
        why: 'Mediating all mutations through explicit Actions makes state updates 100% deterministic, traceable, and provable.',
        how: 'LeanUI typechecks every expression via `ExprEngine` and lowers Actions into an exhaustive Lean 4 `update (s : ViewModel) (a : Action)` function.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'counter', phase: 'logic' }]
      },
      {
        id: 'sc1_3_invariants',
        title: 'Step 3 · Attach Formal Invariants (`count ≤ maxLimit`)',
        body: 'Now we wire the `withinBounds` Invariant directly to `count` and `maxLimit`, asserting that no sequence of user clicks can ever exceed `maxLimit`.',
        what: 'A mathematical `Invariant` node expressing `0 ≤ count ∧ count ≤ maxLimit`.',
        why: 'Instead of hoping unit tests catch overflow bugs, invariants mathematically guarantee safety across ALL possible future traces.',
        how: 'The verifier synthesizes `init_preserves_inv`, `step_preserves_inv`, and `reachable_preserves_inv` in Lean 4.',
        targetSelector: '#panel-proofs, #dockRight',
        placement: 'left',
        prepareActions: [
          { kind: 'build_preset_phase', presetKey: 'counter', phase: 'invariants' },
          { kind: 'focus_dock', panel: 'proofs' }
        ]
      },
      {
        id: 'sc1_4_views',
        title: 'Step 4 · Wire Declarative UI Views & Test Live Preview',
        body: 'Finally we attach the UI tree (`CounterCard`, `TitleHeading`, `CountText`, `IncButton`, `ResetButton`) wired to state outputs and action triggers—and interact with it live!',
        what: 'Declarative UI View nodes bound reactively to `count`, `atLimit`, `Increment`, and `Reset`.',
        why: 'Views are pure projections of verified state (`ViewModel → VNode`), so UI can never drift out of sync with logic.',
        how: 'Live Preview executes the exact SpecGraph runtime while recording every click in the Time-Travel Timeline.',
        targetSelector: '#panel-preview, #dockRight',
        placement: 'left',
        prepareActions: [
          { kind: 'build_preset_phase', presetKey: 'counter', phase: 'complete' },
          { kind: 'focus_dock', panel: 'preview' }
        ]
      },
      {
        id: 'sc1_5_design_split',
        title: 'Step 5 · Polish Visual Layout in Graph | Design Split',
        body: 'Open Side-by-Side Graph | Design Split (`Alt+2`) to refine spacing, alignment, and contrast visually while seeing every live dataflow wire remain intact.',
        what: 'Bidirectional visual design artboard synchronized 1:1 with your SpecGraph.',
        why: 'Visual tweaks never break dataflow or require separate Figma-to-code handoff files.',
        how: 'Design Mode projects view nodes into an Auto-Layout Flexbox scene and writes changes straight back to node metadata.',
        targetSelector: '#designStage, #stageDesignSplitBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'set_stage', mode: 'design_split' }]
      },
      {
        id: 'sc1_6_lui_and_proofs',
        title: 'Step 6 · Inspect Bidirectional `.lui` Code & Mathematical Proofs',
        body: 'Open λ `.lui` Split to read the clean textual DSL of the exact app we just built, along with all 8 compiler soundness proofs and GraphIR 7/7 checks.',
        what: '100% lossless `.lui` source code + formal MathML proof sheet.',
        why: 'Teams can review `.lui` diffs in Git pull requests while still editing visually in Studio.',
        how: 'The `.lui` compiler round-trips AST ⇄ SpecGraph ⇄ SSA GraphIR with verified bijection theorems.',
        targetSelector: '#luiEditorStage, #stageLuiSplitBtn',
        placement: 'left',
        prepareActions: [{ kind: 'set_stage', mode: 'lui_split' }, { kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'sc1_7_prove_export',
        title: 'Step 7 · Discharge Proofs in Lean 4 & Export to 45 Platforms',
        body: 'Click λ Prove to certify every theorem in the real Lean 4 kernel, then open Export ▾ to compile this single verified graph to React, HTML, Uno 7, FerroUI, Osprey, or LLVM IR!',
        what: 'A kernel-verified multi-platform application built from zero.',
        why: 'One verified SpecGraph replaces hand-maintaining separate web, desktop, mobile, and proof codebases.',
        how: '45 zero-bloat CodeGen backends compile directly from the verified SpecGraph & GraphIR.',
        targetSelector: '#proveLeanBtn, #exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'console' }]
      }
    ],
    help: {
      summary:
        'A complete hands-on from-scratch workshop taking you from an empty canvas (`0` nodes) to a formally verified, interactive, multi-platform application with full Why / How / What architectural rationale at every step.',
      whenToUse: 'Take this workshop first to deeply understand how State, Actions, Invariants, Views, Design Split, `.lui`, Lean 4 proofs, and 45-target CodeGen fit together.',
      keyConcepts: [
        { term: 'Bottom-Up Verified Architecture', detail: 'Build State → Logic/Actions → Invariants → Views so every layer is formally grounded in the layer below it.' },
        { term: 'Inductive Safety Proof', detail: 'Base Case (`init_preserves_inv`) + Inductive Step (`step_preserves_inv`) certify safety for all future user traces.' }
      ],
      shortcuts: [
        { keys: 'Alt+1 / Alt+2 / Alt+4', action: 'Switch rapidly between Graph, Design Split, and Multi-Target Code' },
        { keys: 'λ Prove', action: 'Run the real Lean 4 kernel on your completed app' }
      ],
      proTips: [
        'Run this workshop in 🧪 Learning Sandbox Mode to watch the app assemble from 0 nodes without touching your real project.',
        'After finishing, try modifying the `Increment` formula in Inspector to break `withinBounds` and watch the verifier catch it immediately!'
      ],
      docsPath: 'guide-build-first-app.html',
      relatedFeatureIds: ['getting_started_tour', 'scratch_fullstack_saas_solution', 'panel_proofs']
    },
    showcase: [
      {
        id: 'sc1_b1',
        caption: 'Start from a clean blank canvas (0 nodes)',
        targetSelector: '#canvasViewport',
        durationMs: 1600,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: 'counter', phase: 'blank' }]
      },
      {
        id: 'sc1_b2',
        caption: 'Phase 1 · Add typed State (`count`, `maxLimit`) — defining our Lean 4 ViewModel',
        targetSelector: '.graph-node, #canvasViewport',
        durationMs: 2100,
        actions: [{ kind: 'build_preset_phase', presetKey: 'counter', phase: 'state' }]
      },
      {
        id: 'sc1_b3',
        caption: 'Phase 2 · Wire Computed (`atLimit`) & Actions (`Increment`, `Reset`)',
        targetSelector: '#canvasViewport',
        durationMs: 2100,
        actions: [{ kind: 'build_preset_phase', presetKey: 'counter', phase: 'logic' }]
      },
      {
        id: 'sc1_b4',
        caption: 'Phase 3 · Attach formal Invariant (`count ≤ maxLimit`) & verify in Proofs',
        targetSelector: '#panel-proofs, #dockRight',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'build_preset_phase', presetKey: 'counter', phase: 'invariants' }, { kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'sc1_b5',
        caption: 'Phase 4 · Wire UI Views & run live in Preview',
        targetSelector: '#panel-preview, #dockRight',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'build_preset_phase', presetKey: 'counter', phase: 'complete' }, { kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'sc1_b6',
        caption: 'Phase 5 · Inspect bidirectional `.lui` source & 8 compiler proofs',
        targetSelector: '#luiEditorStage, #stageLuiSplitBtn',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'lui_split' }]
      },
      {
        id: 'sc1_b7',
        caption: 'Complete! Verified with 0 errors and ready for 45-platform export',
        targetSelector: '#verifyStatusPill, #proveLeanBtn',
        durationMs: 1900,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  /* =========================================================================
   * 40. BUILD FROM SCRATCH: MULTI-SCREEN SAAS SOLUTION & DATA ARCHITECTURE
   * ========================================================================= */
  {
    id: 'scratch_fullstack_saas_solution',
    title: 'Build From Scratch: Multi-Screen SaaS & Data Solution',
    shortTitle: 'Scratch: SaaS Solution',
    tagline: 'Assemble a relational DataSource + ViewModel + multi-screen App Flow, Prototype & E2E Test Suite from zero.',
    category: 'build_from_scratch',
    difficulty: 'intermediate',
    estimatedMinutes: 8,
    order: 40,
    learningPresetKey: 'access_crm',
    startsFromBlankSandbox: true,
    tags: ['from-scratch', 'saas', 'datasource', 'crm', 'appflow', 'testing', 'solution'],
    steps: [
      {
        id: 'sc2_0_blank',
        title: 'Initialize a Fresh Multi-Layer Architecture Canvas',
        body: 'We start from an empty module to assemble a relational CRM data layer, query pipeline, formal FK invariants, and interactive multi-control UI.',
        what: 'Clean workspace ready for DataSources, Queries, ViewModels, and Views.',
        why: 'Real SaaS apps fail most often at the boundary between database schemas, queries, and UI state.',
        how: 'LeanUI verifies Foreign Keys, Query columns, and UI bindings in one unified SpecGraph.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: 'access_crm', phase: 'blank' }]
      },
      {
        id: 'sc2_1_data',
        title: 'Step 1 · Define Relational Data Sources & Primary/Foreign Keys',
        body: 'First we declare typed DataSource schemas and State fields—establishing primary keys and foreign key relationships checked statically by `DATA001–DATA004`.',
        what: 'Typed DataSource schemas, State collections, and semantic Style tokens.',
        why: 'Schema-level Foreign Key checks catch broken joins and orphan records at design time.',
        how: 'The verifier checks `DataSourcesValid` and `ForeignKeysValid` automatically on every edit.',
        targetSelector: '.graph-node, #canvasViewport',
        placement: 'right',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'access_crm', phase: 'state' }]
      },
      {
        id: 'sc2_2_queries',
        title: 'Step 2 · Wire Declarative Queries & CRUD Actions',
        body: 'Now we layer Data Queries, Computed filters, and Action mutations on top of our schemas so every table sort, filter, and record creation is strongly typed.',
        what: 'Declarative `data_query`, `computed`, and `action` nodes wired to DataSources.',
        why: 'Declarative queries prevent SQL/column typos (`DATA005`) and keep CRUD transitions deterministic.',
        how: 'LeanUI evaluates queries live in the in-browser virtual store AND compiles them to real backend targets.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'access_crm', phase: 'logic' }]
      },
      {
        id: 'sc2_3_invariants',
        title: 'Step 3 · Enforce Referential & Business Logic Invariants',
        body: 'Attach Invariants & Validators so business rules (valid statuses, non-negative balances, intact FK references) are formally proven in Lean 4.',
        what: 'Formal `data_sources_valid`, `foreign_keys_valid`, and domain invariants.',
        why: 'Guarantees no UI form submission can ever corrupt relational integrity.',
        how: 'Every invariant compiles into a Lean 4 theorem inspected in the Proofs panel.',
        targetSelector: '#panel-proofs, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'access_crm', phase: 'invariants' }, { kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'sc2_4_ui',
        title: 'Step 4 · Bind Tables, Forms & Badges in Live Preview',
        body: 'Wire interactive Tables, Inputs, Filters, and Action Buttons to our verified queries—test adding/filtering records live in the Right Preview Dock!',
        what: 'Full interactive SaaS CRM UI bound directly to live data queries.',
        why: 'Zero hand-written glue code between data tables, sort state, and ViewModel actions.',
        how: 'Table sort state and live query projections stay reactive inside Studio’s runtime engine.',
        targetSelector: '#panel-preview, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'access_crm', phase: 'complete' }, { kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'sc2_5_testing',
        title: 'Step 5 · Verify End-to-End with Automated Testing Studio',
        body: 'Open Testing Studio to run deterministic trace assertions, visual raster diffs, and generate aligned Playwright/Selenium E2E suites.',
        what: 'Automated trace, visual diff, and Universal E2E test suite.',
        why: 'Pairs compile-time Lean proofs with automated pixel & E2E verification across target browsers.',
        how: 'Testing Studio auto-generates scenarios from your SpecGraph’s actions and views.',
        targetSelector: '#testingStudioStage, #moreStagesMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'set_stage', mode: 'testing' }]
      },
      {
        id: 'sc2_6_vcs',
        title: 'Step 6 · Track Revisions & Visual Diffs in Source Control',
        body: 'Focus Source Control (Changes) in the Left Dock to stage node/schema hunks, commit milestones, or sync `.leanui.json` files to your local Git repo.',
        what: 'Content-addressed VCS commits & semantic graph diffs.',
        why: 'Enables clean team reviews of schema, logic, and UI changes without JSON merge conflicts.',
        how: 'LeanUI’s 3-way semantic graph merger tracks logical edits independently of layout coordinates.',
        targetSelector: '#panel-scm, #dockLeft',
        placement: 'right',
        prepareActions: [{ kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'scm' }]
      }
    ],
    help: {
      summary:
        'An end-to-end full-stack SaaS workshop building relational DataSources, Foreign Keys, Queries, formal invariants, interactive Table/Form UI, Automated Testing, and VCS workflows from a blank canvas.',
      whenToUse: 'Use this workshop when building data-driven business apps, CRMs, admin dashboards, or relational CRUD workbenches.',
      keyConcepts: [
        { term: 'Verified Relational Schemas', detail: 'Primary keys, Foreign Keys (`DATA004`), and Query columns (`DATA005`) are checked statically and proven in Lean 4.' },
        { term: 'Full-Stack Lifecycle', detail: 'Covers Schema → Queries → Proofs → Interactive UI → Automated E2E Testing → Git VCS.' }
      ],
      shortcuts: [
        { keys: 'Views ▾ → Testing Studio', action: 'Run automated trace & visual diffs on your data app' },
        { keys: 'Left Dock → Changes', action: 'Inspect per-hunk schema and UI diffs' }
      ],
      proTips: [
        'Use `custom_relational_db_studio` or `custom_document_nosql_studio` to generate 12+ dialect SQL/NoSQL init scripts directly from your graph.',
        'Pin multiple SaaS screens in Multi-View or Infinite Spatial Canvas to review the complete product suite together.'
      ],
      docsPath: 'guide-data-and-queries.html',
      relatedFeatureIds: ['scratch_verified_counter_app', 'stage_testing', 'panel_scm']
    },
    showcase: [
      {
        id: 'sc2_b1',
        caption: 'Begin with a clean blank module for our SaaS CRM architecture',
        targetSelector: '#canvasViewport',
        durationMs: 1500,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: 'access_crm', phase: 'blank' }]
      },
      {
        id: 'sc2_b2',
        caption: 'Phase 1 · Add relational DataSources, Foreign Keys & State',
        targetSelector: '.graph-node, #canvasViewport',
        durationMs: 2100,
        actions: [{ kind: 'build_preset_phase', presetKey: 'access_crm', phase: 'state' }]
      },
      {
        id: 'sc2_b3',
        caption: 'Phase 2 · Wire declarative Queries & CRUD Actions',
        targetSelector: '#canvasViewport',
        durationMs: 2100,
        actions: [{ kind: 'build_preset_phase', presetKey: 'access_crm', phase: 'logic' }]
      },
      {
        id: 'sc2_b4',
        caption: 'Phase 3 · Verify Foreign Keys & Invariants in Formal Proofs',
        targetSelector: '#panel-proofs, #dockRight',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'build_preset_phase', presetKey: 'access_crm', phase: 'invariants' }, { kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'sc2_b5',
        caption: 'Phase 4 · Bind interactive CRM Tables & Forms in Live Preview',
        targetSelector: '#panel-preview, #dockRight',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'build_preset_phase', presetKey: 'access_crm', phase: 'complete' }, { kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'sc2_b6',
        caption: 'Phase 5 · Validate end-to-end inside Automated Testing Studio',
        targetSelector: '#testingStudioStage',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'testing' }]
      }
    ]
  },

  /* =========================================================================
   * 41. BUILD FROM SCRATCH: VERIFIED DESIGN SYSTEM & FIGMA KIT
   * ========================================================================= */
  {
    id: 'scratch_design_system_figma',
    title: 'Build From Scratch: Verified Design System & Figma Kit',
    shortTitle: 'Scratch: Design System',
    tagline: 'Build WCAG-verified design tokens, ControlTemplates, Auto-Layout artboards & export real `.fig`/DTCG kits.',
    category: 'build_from_scratch',
    difficulty: 'intermediate',
    estimatedMinutes: 7,
    order: 41,
    learningPresetKey: 'vector_design_saas_studio',
    startsFromBlankSandbox: true,
    tags: ['from-scratch', 'design-system', 'figma', 'wcag', 'tokens', 'auto-layout'],
    steps: [
      {
        id: 'sc3_0_blank',
        title: 'Start From a Blank Design System Canvas',
        body: 'We start from an empty canvas to build a mathematically WCAG-verified design system that compiles cleanly to both production code and native Figma `.fig` files.',
        what: 'Clean canvas ready for design variables, tokens, frames, and components.',
        why: 'Design systems usually drift between Figma mockups and production code—LeanUI unifies both into one verified graph.',
        how: 'Every Style, DesignVariable, and Frame node participates in WCAG contrast proofs and bidirectional scene projection.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: 'vector_design_saas_studio', phase: 'blank' }]
      },
      {
        id: 'sc3_1_tokens',
        title: 'Step 1 · Define Multi-Mode Design Tokens & Variables',
        body: 'Add semantic Light/Dark/Compact `DesignVariableAtom` and `StyleNode` definitions—automatically checked for WCAG AA/AAA contrast ratios.',
        what: 'Multi-mode semantic color, spacing, and typography token nodes.',
        why: 'Tokenizing colors & spacing up front prevents hard-coded visual drift and guarantees accessibility.',
        how: 'The verifier computes exact luminance contrast ratios (`computeWcagContrastX10`) and proves `styles_wcag_aa`.',
        targetSelector: '.graph-node, #canvasViewport',
        placement: 'right',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'vector_design_saas_studio', phase: 'state' }]
      },
      {
        id: 'sc3_2_components',
        title: 'Step 2 · Wire Interactive Component States & Actions',
        body: 'Attach reactive state and actions so design system components aren’t static rectangles—they actually respond to clicks, focus, and state transitions.',
        what: 'Interactive ViewModel bindings powering live design components.',
        why: 'Testing real interactive states early eliminates dead mockup specs.',
        how: 'Design Canvas binds live `state.runtimeState` straight into projected artboard layers.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'vector_design_saas_studio', phase: 'logic' }]
      },
      {
        id: 'sc3_3_artboards',
        title: 'Step 3 · Assemble Auto-Layout Artboards in Graph | Design Split',
        body: 'Bring in all design frames and view layers in Side-by-Side Graph | Design Split Mode—drag, resize, and inspect Auto-Layout alignment guides live.',
        what: 'Complete Auto-Layout Vector Design artboard synced 1:1 with the SpecGraph.',
        why: 'Seeing Graph and Design side-by-side makes layout constraints and data bindings crystal clear.',
        how: 'LeanUI’s Flexbox Auto-Layout solver computes exact frame geometry in real time.',
        targetSelector: '#designStage, #stageDesignSplitBtn',
        placement: 'bottom',
        prepareActions: [
          { kind: 'build_preset_phase', presetKey: 'vector_design_saas_studio', phase: 'complete' },
          { kind: 'set_stage', mode: 'design_split' }
        ]
      },
      {
        id: 'sc3_4_audit',
        title: 'Step 4 · Run the 10-Rule Heuristic Design Audit & 1-Click Auto-Fix',
        body: 'Switch to Full Design Mode (`Alt+3`) and inspect the 10-Rule Heuristic Grade (Auto-Layout %, WCAG %, 8pt Grid %, Token Coverage %). Use ⌥⇧A to auto-fix spacing & alignment.',
        what: 'Quantitative A+ design quality audit across 10 engineering heuristics.',
        why: 'Catches misaligned grids, low-contrast text, and raw un-tokenized fills automatically.',
        how: '`auditDesignHeuristics` evaluates every frame and `autoFixDesignHeuristics` repairs violations cleanly.',
        targetSelector: '#vdAuditBtn, #designStage .cmd-bar',
        placement: 'bottom',
        prepareActions: [{ kind: 'set_stage', mode: 'design' }]
      },
      {
        id: 'sc3_5_figma_export',
        title: 'Step 5 · Export Native `.fig`, `.sketch` & W3C DTCG Tokens',
        body: 'Open Export ▾ → Figma & Sketch Interop to export authentic Figma `.fig` binaries, Sketch archives, W3C DTCG `.tokens.json`, and 45-platform UI code from this exact same graph!',
        what: 'Production code + authentic Figma/Sketch design deliverables with 0% divergence.',
        why: 'Designers and engineers share one verified single source of truth.',
        how: 'Native Kiwi `.fig` & ZIP `.sketch` encoders serialize directly from the verified scene graph.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom',
        tryItLabel: 'Open Figma/Sketch Dialog',
        tryItActions: [{ kind: 'open_dialog', dialog: 'design_interop' }]
      }
    ],
    help: {
      summary:
        'A hands-on design engineering workshop building WCAG-verified tokens, interactive components, Auto-Layout artboards, 10-rule heuristic audits, and native Figma/Sketch exports from scratch.',
      whenToUse: 'Follow this workshop when creating a multi-theme design system, auditing accessibility, or syncing components with Figma/Sketch.',
      keyConcepts: [
        { term: 'WCAG Contrast Proofs', detail: '`styles_wcag_aa` proves foreground/background token pairs satisfy contrast thresholds.' },
        { term: 'Zero-Divergence Export', detail: 'Exports native `.fig`, `.sketch`, W3C DTCG tokens, and stock-default UI code from one SpecGraph.' }
      ],
      shortcuts: [
        { keys: 'Alt+2 / Alt+3', action: 'Toggle between Graph|Design Split and Full Vector Design' },
        { keys: '⌥⇧A', action: 'Run 1-Click Visual Design Heuristic Auto-Fix' }
      ],
      proTips: [
        'Use the 8pt Grid (`G`) and Per-Panel Helper Guides (`⇧G`) while dragging artboard controls.',
        'Switch between Light, Dark, and Compact variable modes inside the Design zoom menu.'
      ],
      docsPath: 'guide-vector-design-and-figma-export.html',
      relatedFeatureIds: ['stage_design', 'stage_design_split', 'figma_sketch_interop']
    },
    showcase: [
      {
        id: 'sc3_b1',
        caption: 'Start from an empty canvas for our verified Design System',
        targetSelector: '#canvasViewport',
        durationMs: 1500,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: 'vector_design_saas_studio', phase: 'blank' }]
      },
      {
        id: 'sc3_b2',
        caption: 'Phase 1 · Add semantic Light/Dark Design Tokens & State',
        targetSelector: '.graph-node, #canvasViewport',
        durationMs: 2100,
        actions: [{ kind: 'build_preset_phase', presetKey: 'vector_design_saas_studio', phase: 'state' }]
      },
      {
        id: 'sc3_b3',
        caption: 'Phase 2 · Assemble full Auto-Layout Artboards in Graph | Design Split',
        targetSelector: '#designStage, #stageDesignSplitBtn',
        durationMs: 2300,
        cursorClick: true,
        actions: [{ kind: 'build_preset_phase', presetKey: 'vector_design_saas_studio', phase: 'complete' }, { kind: 'set_stage', mode: 'design_split' }]
      },
      {
        id: 'sc3_b4',
        caption: 'Phase 3 · Expand Full Design Mode & inspect 10-Rule Heuristic Grade',
        targetSelector: '#vdAuditBtn, #designStage .cmd-bar',
        durationMs: 2300,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'design' }]
      },
      {
        id: 'sc3_b5',
        caption: 'Phase 4 · Export native Figma `.fig`, Sketch `.sketch` & DTCG Tokens',
        targetSelector: '#exportMenuBtn',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'open_dialog', dialog: 'design_interop' }]
      },
      {
        id: 'sc3_b6',
        caption: 'Complete! Design System verified for WCAG & ready for all 45 targets',
        targetSelector: '#verifyStatusPill',
        durationMs: 1800,
        actions: [{ kind: 'close_dialogs' }]
      }
    ]
  },

  /* =========================================================================
   * 42. BUILD FROM SCRATCH: OSPREY NATIVE VERIFICATION & MATH PROOF WORKBENCH
   * ========================================================================= */
  {
    id: 'scratch_osprey_math_proof_app',
    title: 'Build From Scratch: Osprey Formal Verification & Math Proofs',
    shortTitle: 'Scratch: Osprey & Math',
    tagline: 'Build a verified mathematical app from zero, inspect typeset MathML/Gentzen proofs & emit zero-boilerplate Osprey code.',
    category: 'build_from_scratch',
    difficulty: 'intermediate',
    estimatedMinutes: 7,
    order: 42,
    learningPresetKey: 'osprey_verified_math_lab',
    startsFromBlankSandbox: true,
    tags: ['from-scratch', 'osprey', 'math', 'proofs', 'lean4', 'gentzen', 'formal-verification'],
    steps: [
      {
        id: 'sc4_0_blank',
        title: 'Start From a Clean Mathematical Specification Canvas',
        body: 'We begin with 0 nodes to construct a formally verified app showcasing both LeanUI’s Osprey-style mathematical proof notation and native formal-verification codegen.',
        what: 'Empty canvas ready for bounded numeric state, transitions, and mathematical proof rules.',
        why: 'Formal verification is easiest to learn when you watch each mathematical obligation grow directly from the graph.',
        how: 'LeanUI turns typed state, actions, and invariants into MathML formulas, Lean 4 theorems, and native Osprey verification contracts.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: 'osprey_verified_math_lab', phase: 'blank' }]
      },
      {
        id: 'sc4_1_state',
        title: 'Step 1 · Declare Bounded Numeric State Variables',
        body: 'Add strongly-typed numeric state nodes representing the domain values we want to prove invariant bounds over.',
        what: 'Typed `Nat`/`Int` state nodes defining our formal mathematical state space.',
        why: 'Explicit domain types allow arithmetic tactics (`omega`, `simp`) to discharge safety obligations automatically.',
        how: 'State nodes become fields of `ViewModel` in Lean 4 and typed bindings in Osprey.',
        targetSelector: '.graph-node, #canvasViewport',
        placement: 'right',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'osprey_verified_math_lab', phase: 'state' }]
      },
      {
        id: 'sc4_2_actions',
        title: 'Step 2 · Add Pure Mathematical Transitions & Computed Functions',
        body: 'Wire pure computed formulas and guarded Actions so every transition preserves domain constraints deterministically.',
        what: 'Pure `computed` functions and guarded `action` transitions.',
        why: 'Guarded actions ensure boundary transitions clamp or reject out-of-range states mathematically.',
        how: 'Compiled into exhaustive pattern-matched `update` functions in Lean 4 & Osprey.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'osprey_verified_math_lab', phase: 'logic' }]
      },
      {
        id: 'sc4_3_proof_rules',
        title: 'Step 3 · Attach Invariants & Custom Proof Rules — Read in ∑ Math Sheet',
        body: 'Add formal Invariants & Proof Rules and open the Proofs panel in ∑ Math Sheet mode to read every theorem in clean typeset mathematical notation (MathML + LaTeX export).',
        what: 'Complete typeset mathematical proof sheet with Stacked, Gentzen & Fitch-box layouts.',
        why: 'Typeset math notation makes formal guarantees readable to engineers, reviewers, and domain experts alike.',
        how: 'LeanUI’s semantic MathML engine wraps formulas cleanly at logical connectives (`∀`, `∧`, `→`, `⊢`).',
        targetSelector: '#panel-proofs, #dockRight',
        placement: 'left',
        prepareActions: [
          { kind: 'build_preset_phase', presetKey: 'osprey_verified_math_lab', phase: 'invariants' },
          { kind: 'focus_dock', panel: 'proofs' },
          { kind: 'click', selector: '[data-pv-mode="math_sheet"]', optional: true }
        ]
      },
      {
        id: 'sc4_4_trees',
        title: 'Step 4 · Inspect Exhaustive Proof Trees & Tactic Infoview',
        body: 'Switch to Proof Tree to inspect every action branch discharging `Invariant (update s a)`, then step through live Lean 4 hypotheses and goals in Infoview.',
        what: 'Interactive Stacked/Gentzen/Paperproof deduction trees & step-by-step Infoview.',
        why: 'Shows *how* the proof succeeds (or pinpoints the exact action case that violates an invariant).',
        how: 'Maps each Action node directly to its corresponding `case .ActionName` branch in the Lean 4 induction proof.',
        targetSelector: '[data-pv-mode="tree"], #panel-proofs',
        placement: 'left',
        prepareActions: [
          { kind: 'build_preset_phase', presetKey: 'osprey_verified_math_lab', phase: 'complete' },
          { kind: 'click', selector: '[data-pv-mode="tree"]', optional: true }
        ]
      },
      {
        id: 'sc4_5_osprey_codegen',
        title: 'Step 5 · Inspect Zero-Boilerplate Osprey & Lean 4 CodeGen',
        body: 'Open the Code panel to see how LeanUI emits clean Osprey code leveraging Osprey’s native built-in Lean verification instead of duplicating boilerplate—plus full `.lean` specs!',
        what: 'Native verified Osprey code + standalone Lean 4 specification.',
        why: 'Extensible verification-aware codegen keeps output idiomatic for any language with built-in proofs (Osprey, Dafny, Verus, F*).',
        how: '`@leanui/codegen` queries target verification capabilities and emits native contracts automatically.',
        targetSelector: '#panel-code, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'focus_dock', panel: 'code' }]
      },
      {
        id: 'sc4_6_prove',
        title: 'Step 6 · Certify End-to-End with Real Lean 4 Kernel (`λ Prove`)',
        body: 'Click λ Prove in the topbar to typecheck and prove every generated theorem inside Lean 4 WASM or local Native Lean, confirming cryptographic QED.',
        what: 'Machine-checked Lean 4 QED verdict across all built-in & custom theorems.',
        why: 'Eliminates trust assumptions—every invariant is checked by Lean 4’s tiny trusted kernel.',
        how: 'Runs `verifyWithLeanKernel` directly in-browser via WASM or natively via `lake env lean`.',
        targetSelector: '#proveLeanBtn, #verifyStatusPill',
        placement: 'bottom'
      }
    ],
    help: {
      summary:
        'A guided formal-methods workshop building a verified mathematical app from zero, exploring typeset MathML/Gentzen/Infoview proof visualizers, and emitting native formal-verification Osprey & Lean 4 code.',
      whenToUse: 'Take this workshop to master LeanUI’s Osprey-style Math Proof Workbench, custom Proof Rules, and native formal verification codegen.',
      keyConcepts: [
        { term: 'Native Verification CodeGen', detail: 'Targets with built-in proof support (Osprey, Dafny, Verus, F*) emit concise native proofs instead of redundant runtime checks.' },
        { term: 'Multi-View Math Notation', detail: 'Toggle instantaneously between ∑ MathML, ∑+λ Split, λ Lean, and copy-ready LaTeX.' }
      ],
      shortcuts: [
        { keys: 'Right Dock → Proofs', action: 'Open Matrix, Math Sheet, Blueprint, Proof Tree, Infoview & Induction' },
        { keys: 'λ Prove', action: 'Run the real Lean 4 kernel' }
      ],
      proTips: [
        'Export the Math Sheet to `.tex` to include verified theorems directly inside academic papers or design RFCs.',
        'Use the Formula Sandbox in Math Sheet to prototype Lean/LaTeX invariants interactively.'
      ],
      docsPath: 'guide-math-notation-and-proof-workbench.html',
      relatedFeatureIds: ['panel_proofs', 'proof_visualizers_and_lean_kernel', 'export_wizard_and_verified_codegen']
    },
    showcase: [
      {
        id: 'sc4_b1',
        caption: 'Begin from a blank canvas for our Osprey Verified Math Lab',
        targetSelector: '#canvasViewport',
        durationMs: 1500,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: 'osprey_verified_math_lab', phase: 'blank' }]
      },
      {
        id: 'sc4_b2',
        caption: 'Phase 1 · Add typed numeric State & pure mathematical transitions',
        targetSelector: '#canvasViewport',
        durationMs: 2100,
        actions: [{ kind: 'build_preset_phase', presetKey: 'osprey_verified_math_lab', phase: 'logic' }]
      },
      {
        id: 'sc4_b3',
        caption: 'Phase 2 · Attach Proof Rules & inspect typeset ∑ Math Sheet',
        targetSelector: '#panel-proofs, #dockRight',
        durationMs: 2300,
        cursorClick: true,
        actions: [
          { kind: 'build_preset_phase', presetKey: 'osprey_verified_math_lab', phase: 'complete' },
          { kind: 'focus_dock', panel: 'proofs' },
          { kind: 'click', selector: '[data-pv-mode="math_sheet"]', optional: true }
        ]
      },
      {
        id: 'sc4_b4',
        caption: 'Phase 3 · Inspect exhaustive Proof Tree deduction branches',
        targetSelector: '[data-pv-mode="tree"], #panel-proofs',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '[data-pv-mode="tree"]', optional: true }]
      },
      {
        id: 'sc4_b5',
        caption: 'Phase 4 · Inspect zero-boilerplate Osprey & Lean 4 codegen live',
        targetSelector: '#panel-code, #dockRight',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'code' }]
      },
      {
        id: 'sc4_b6',
        caption: 'Complete! Click λ Prove anytime for real Lean 4 kernel verification',
        targetSelector: '#proveLeanBtn',
        durationMs: 1800,
        cursorClick: true
      }
    ]
  },

  /* =========================================================================
   * 43. BUILD FROM SCRATCH: PROOF-CARRYING LLVM IR & GRAPHIR PIPELINE
   * ========================================================================= */
  {
    id: 'scratch_llvm_ir_verified_pipeline',
    title: 'Build From Scratch: Proof-Carrying LLVM IR & GraphIR Pipeline',
    shortTitle: 'Scratch: LLVM & GraphIR',
    tagline: 'Build a verified LLVM IR / SSA GraphIR program from zero with IrToLean, Alive2 TV, Constant-Time & eBPF WCET.',
    category: 'build_from_scratch',
    difficulty: 'advanced',
    estimatedMinutes: 8,
    order: 43,
    learningPresetKey: 'llvm_ir_compiler_workbench',
    startsFromBlankSandbox: true,
    tags: ['from-scratch', 'llvm', 'irtolean', 'graphir', 'alive2', 'ebpf', 'wcet', 'lui'],
    steps: [
      {
        id: 'sc5_0_blank',
        title: 'Start From an Empty Verified Compiler Canvas',
        body: 'We begin at 0 nodes to assemble a self-verifying SSA GraphIR & Proof-Carrying LLVM IR module—showing how high-level graphs compile safely all the way down to verified machine IR.',
        what: 'Clean canvas ready for SSA state slots, LLVM basic blocks, and ownership proofs.',
        why: 'Low-level LLVM programs suffer from UAF, double-free, division-by-zero, and timing side channels unless formally verified.',
        how: 'LeanUI lowers graphs into SSA GraphIR and verifies LLVM IR via `IrToLean` in Lean 4.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: 'llvm_ir_compiler_workbench', phase: 'blank' }]
      },
      {
        id: 'sc5_1_slots',
        title: 'Step 1 · Declare Owned State Slots & SSA Inputs',
        body: 'Add typed state registers and ownership slots—every allocated slot receives a deterministic SSA identity verified by `SsaUnique` and `OwnershipSafe`.',
        what: 'Typed state slots establishing owned SSA memory regions.',
        why: 'Explicit ownership prevents dangling pointers, double-free, and memory leaks statically.',
        how: '`lowerSpecGraphToGraphIr` assigns topological DAG ranks and ownership slot IDs.',
        targetSelector: '.graph-node, #canvasViewport',
        placement: 'right',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'llvm_ir_compiler_workbench', phase: 'state' }]
      },
      {
        id: 'sc5_2_ssa_ops',
        title: 'Step 2 · Wire SSA Operations, CFG Branches & Optimization Passes',
        body: 'Add SSA arithmetic, control-flow blocks, and actions—LeanUI runs `mem2reg`, `constprop`, `dce`, and `simplifycfg` with Alive2-style translation validation.',
        what: 'SSA computational pipeline & verified optimization passes.',
        why: 'Alive2-style refinement checks guarantee compiler optimizations never introduce undefined behavior.',
        how: 'Each pass preserves observable equivalence proven against the unoptimized IR.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'llvm_ir_compiler_workbench', phase: 'logic' }]
      },
      {
        id: 'sc5_3_irtolean',
        title: 'Step 3 · Verify `graph_ir_well_formed` & `IrToLean` Theorems',
        body: 'Bring in formal safety invariants and inspect `graph_ir_well_formed` inside Proofs—certifying acyclic DAG rank, port soundness, SSA uniqueness, and memory safety.',
        what: '7/7 GraphIR structural soundness checks + IrToLean memory/UB proofs.',
        why: 'Certifies BOTH the visual node graph itself AND the lowered LLVM IR program.',
        how: '`convertGraphIrToLean` and `convertLlvmIrToLean` emit checkable Lean 4 theorems.',
        targetSelector: '#panel-proofs, #dockRight',
        placement: 'left',
        prepareActions: [
          { kind: 'build_preset_phase', presetKey: 'llvm_ir_compiler_workbench', phase: 'complete' },
          { kind: 'focus_dock', panel: 'proofs' }
        ]
      },
      {
        id: 'sc5_4_lui_pipeline',
        title: 'Step 4 · Inspect Bidirectional `.lui` & Live GraphIR/eBPF/WCET Pipeline',
        body: 'Open λ `.lui` Split and expand the ⚙ Pipeline drawer to audit GraphIR 7/7 checks, eBPF stack byte budget, WCET cycles, and 100% lossless bijection.',
        what: 'Full `.lui` source + live compiler & LLVM telemetry drawer.',
        why: 'Gives systems engineers instant feedback on stack bounds, constant-time safety, and WCET.',
        how: '`compileLuiFullPipeline` runs Lexer → Parser → AST → GraphIR → Compiler Proofs → Proof-Carrying LLVM IR.',
        targetSelector: '#luiEditorStage [data-lui-dtab="pipeline"], #luiEditorStage',
        placement: 'top',
        prepareActions: [
          { kind: 'set_stage', mode: 'lui_split' },
          { kind: 'click', selector: '#luiEditorStage [data-lui-dtab="pipeline"]', optional: true }
        ]
      },
      {
        id: 'sc5_5_llvm_emit',
        title: 'Step 5 · Inspect & Download Proof-Carrying LLVM IR (`llvm.assume`)',
        body: 'Switch to Code Mode (`Alt+4`) or click `⬇ .ll` to emit Proof-Carrying LLVM IR embedded with verified `llvm.assume` facts that let LLVM `-O3` elide redundant bounds checks safely!',
        what: 'Production Proof-Carrying LLVM IR (`.ll`) + Lean 4 certificate.',
        why: 'Turns formal proofs into zero-cost runtime performance optimizations in real native binaries.',
        how: 'Emits `@llvm.assume(i1 ...)` guarded strictly by theorems discharged in Lean 4.',
        targetSelector: '#codeDocumentStage, #stageCodeBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'set_stage', mode: 'code' }]
      }
    ],
    help: {
      summary:
        'An advanced systems-verification workshop constructing a verified SSA GraphIR and Proof-Carrying LLVM IR pipeline from scratch—covering `IrToLean`, Alive2 TV, Constant-Time security, and eBPF/WCET bounds.',
      whenToUse: 'Take this workshop when verifying low-level LLVM programs, auditing crypto constant-time properties, or shipping proof-carrying native binaries.',
      keyConcepts: [
        { term: 'Proof-Carrying LLVM IR', detail: 'Injects proven `llvm.assume` invariants directly into `.ll` output so LLVM eliminates redundant runtime checks safely.' },
        { term: 'Alive2 TV · CT · eBPF WCET', detail: 'Verifies optimization refinement, secret-independent control flow, and hard eBPF stack/cycle limits.' }
      ],
      shortcuts: [
        { keys: 'λ .lui → ⚙ Pipeline', action: 'Inspect live GraphIR 7/7, eBPF stack & WCET metrics' },
        { keys: 'Code → LLVM IR', action: 'View live generated `.ll` IR with `llvm.assume` annotations' }
      ],
      proTips: [
        'Explore the 3 specialized LLVM showcase presets (`llvm_alive2_translation_validation_lab`, `llvm_constant_time_crypto_lab`, `llvm_ebpf_wcet_embedded_verifier`) in the Sample Browser.',
        'Use `Preview ▾ → LLVM CFG` to visualize live Control-Flow Graph basic blocks.'
      ],
      docsPath: 'guide-sota-llvm-ir-proofs-and-codegen.html',
      relatedFeatureIds: ['graph_ir_and_llvm_workbench', 'stage_lui_split', 'panel_proofs']
    },
    showcase: [
      {
        id: 'sc5_b1',
        caption: 'Begin from a blank canvas for our Proof-Carrying LLVM IR pipeline',
        targetSelector: '#canvasViewport',
        durationMs: 1500,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: 'llvm_ir_compiler_workbench', phase: 'blank' }]
      },
      {
        id: 'sc5_b2',
        caption: 'Phase 1 · Declare owned SSA state slots & computational blocks',
        targetSelector: '#canvasViewport',
        durationMs: 2100,
        actions: [{ kind: 'build_preset_phase', presetKey: 'llvm_ir_compiler_workbench', phase: 'logic' }]
      },
      {
        id: 'sc5_b3',
        caption: 'Phase 2 · Verify 7/7 SSA GraphIR & IrToLean proofs in Proofs panel',
        targetSelector: '#panel-proofs, #dockRight',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'build_preset_phase', presetKey: 'llvm_ir_compiler_workbench', phase: 'complete' }, { kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'sc5_b4',
        caption: 'Phase 3 · Audit eBPF stack, WCET & 8/8 compiler proofs in λ .lui Pipeline',
        targetSelector: '#luiEditorStage [data-lui-dtab="pipeline"], #luiEditorStage',
        durationMs: 2400,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'lui_split' }, { kind: 'click', selector: '#luiEditorStage [data-lui-dtab="pipeline"]', optional: true }]
      },
      {
        id: 'sc5_b5',
        caption: 'Phase 4 · Inspect emitted Proof-Carrying LLVM IR in full Code Stage',
        targetSelector: '#codeDocumentStage',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'code' }]
      },
      {
        id: 'sc5_b6',
        caption: 'Complete! Verified end-to-end from visual SpecGraph → GraphIR → LLVM IR',
        targetSelector: '#verifyStatusPill',
        durationMs: 1800,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  /* =========================================================================
   * 44. BUILD FROM SCRATCH: ATOMIC PHYSICS, SHADERS & INDUSTRIAL HMI
   * ========================================================================= */
  {
    id: 'scratch_dcs_shader_realtime_studio',
    title: 'Build From Scratch: Atomic Physics, Shaders & Industrial HMI',
    shortTitle: 'Scratch: Atomics & HMI',
    tagline: 'Compose pure Tier-0 atomic primitives into a verified real-time system, inspect in 3D Explode & CoW-clone blocks.',
    category: 'build_from_scratch',
    difficulty: 'advanced',
    estimatedMinutes: 7,
    order: 44,
    learningPresetKey: 'dcs_process_plant_studio',
    startsFromBlankSandbox: true,
    tags: ['from-scratch', 'atomic', 'dcs', 'hmi', 'physics', 'shaders', '3d-explode', 'cow'],
    steps: [
      {
        id: 'sc6_0_blank',
        title: 'Start From a Blank Atomic Systems Canvas',
        body: 'We begin at 0 nodes to assemble an ISA-101 Industrial DCS/SCADA Process Plant strictly out of Rule-8 Tier-0 atomic primitives and CoW composite blocks.',
        what: 'Clean canvas ready for process tags, PID control loops, safety interlocks, and live HMI mimics.',
        why: 'Industrial, physics, and GPU systems demand both deterministic real-time execution and zero black-box opacity.',
        how: 'Every complex DCS/Physics/Shader block decomposes deterministically into pure Tier-0 atoms.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: 'dcs_process_plant_studio', phase: 'blank' }]
      },
      {
        id: 'sc6_1_tags',
        title: 'Step 1 · Define Process Tags, Setpoints & Telemetry State',
        body: 'Add typed telemetry tags and setpoint state nodes representing live plant measurements (pressure, flow, temperature, valve position).',
        what: 'Typed telemetry state & sensor tag nodes.',
        why: 'Typed ranges make alarm thresholds and SIL-3 interlock proofs exact.',
        how: 'Telemetry state drives both closed-loop PID math and live ISA-101 HMI mimics.',
        targetSelector: '.graph-node, #canvasViewport',
        placement: 'right',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'dcs_process_plant_studio', phase: 'state' }]
      },
      {
        id: 'sc6_2_pid',
        title: 'Step 2 · Wire Closed-Loop PID Controllers & Atomic Math',
        body: 'Wire Tier-0 atomic math & PID control loops that compute live actuator outputs deterministically without floating-point surprises.',
        what: 'Closed-loop PID & atomic signal-processing blocks.',
        why: 'Every PID block is CoW-cloneable—you can drill inside (`↗`) to customize its exact atomic sub-graph.',
        how: 'Shared frozen prototypes keep 10,000+ industrial blocks in O(1) memory.',
        targetSelector: '#canvasViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'dcs_process_plant_studio', phase: 'logic' }]
      },
      {
        id: 'sc6_3_interlocks',
        title: 'Step 3 · Enforce SIL-3 Safety Interlocks & Alarm Invariants',
        body: 'Wire formal safety invariants & alarm thresholds so unsafe actuator states are mathematically ruled out before deployment.',
        what: 'Formal safety interlock invariants verified in Proofs & Console.',
        why: 'Safety-critical HMI and control loops require formal proof—not ad-hoc runtime patches.',
        how: 'Compiled into Lean 4 safety theorems checked continuously by the verifier.',
        targetSelector: '#panel-proofs, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'dcs_process_plant_studio', phase: 'invariants' }, { kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'sc6_4_hmi_preview',
        title: 'Step 4 · Operate the Live ISA-101 HMI Console in Preview',
        body: 'Attach the live ISA-101 high-performance grayscale HMI mimic screen and trend historian—adjust setpoints and alarms live inside Preview!',
        what: 'Live interactive ISA-101 HMI console & trending historian.',
        why: 'Neutral industrial grayscale reserves color strictly for active alarms and interlocks (ISA-101 / Rule 10).',
        how: 'Preview renders real-time mimics driven directly by the verified control-loop graph.',
        targetSelector: '#panel-preview, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'build_preset_phase', presetKey: 'dcs_process_plant_studio', phase: 'complete' }, { kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'sc6_5_explode',
        title: 'Step 5 · Inspect Multi-Layer Control Separation in 3D Explode',
        body: 'Open CAD 3D Explode (`Views ▾ → ❖ Explode`) to verify clean separation between Telemetry, PID Logic, Safety Interlocks, and HMI Presentation planes.',
        what: 'Isometric 3D architectural stack of your real-time control system.',
        why: 'Makes safety audits and engineering reviews crystal clear.',
        how: 'Explode stratifies nodes automatically by semantic architectural layer.',
        targetSelector: '#explodeStage, #moreStagesMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'set_stage', mode: 'explode' }]
      }
    ],
    help: {
      summary:
        'An advanced Rule-8 atomic engineering workshop assembling an industrial DCS/SCADA PID + SIL-3 Interlock + ISA-101 HMI system from scratch, with 3D Explode architecture auditing.',
      whenToUse: 'Follow this workshop to master Tier-0 atomic composition, CoW cloning, industrial HMI/DCS, 2D Physics, and WebGPU Shader graphs.',
      keyConcepts: [
        { term: 'ISA-101 High-Performance HMI', detail: 'Matte neutral grayscale keeps normal operation calm so abnormal alarms pop immediately.' },
        { term: 'Rule 8 Zero Black Boxes', detail: 'Every complex PID, Physics Body, or Shader Pipeline drills down to pure Tier-0 atoms.' }
      ],
      shortcuts: [
        { keys: 'Double-Click Complex Block', action: 'Drill into its Tier-0 atomic sub-graph with contextual sub-palette' },
        { keys: 'Views ▾ → ❖ Explode', action: 'Audit multi-plane separation in isometric 3D' }
      ],
      proTips: [
        'Also explore `shader_webgpu_ui_pipeline_studio`, `physics_engine_studio`, and `dynsys_flight_control_studio` in Track 9 (All 66 Samples)!',
        'Use Copy-on-Write "★ Save Variant" to turn any tuned PID controller into a reusable library block.'
      ],
      docsPath: 'guide-dcs-scada-hmi-control-systems.html',
      relatedFeatureIds: ['atomic_blocks_and_cow', 'stage_explode', 'stage_orbit3d']
    },
    showcase: [
      {
        id: 'sc6_b1',
        caption: 'Begin from a blank canvas for our ISA-101 DCS Process Plant',
        targetSelector: '#canvasViewport',
        durationMs: 1500,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: 'dcs_process_plant_studio', phase: 'blank' }]
      },
      {
        id: 'sc6_b2',
        caption: 'Phase 1 · Add process tags, setpoints & closed-loop PID controllers',
        targetSelector: '#canvasViewport',
        durationMs: 2100,
        actions: [{ kind: 'build_preset_phase', presetKey: 'dcs_process_plant_studio', phase: 'logic' }]
      },
      {
        id: 'sc6_b3',
        caption: 'Phase 2 · Attach SIL-3 safety interlock invariants & verify in Proofs',
        targetSelector: '#panel-proofs, #dockRight',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'build_preset_phase', presetKey: 'dcs_process_plant_studio', phase: 'invariants' }, { kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'sc6_b4',
        caption: 'Phase 3 · Operate the live ISA-101 HMI mimic screen in Preview',
        targetSelector: '#panel-preview, #dockRight',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'build_preset_phase', presetKey: 'dcs_process_plant_studio', phase: 'complete' }, { kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'sc6_b5',
        caption: 'Phase 4 · Inspect architectural layering in CAD 3D Explode',
        targetSelector: '#explodeStage',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'explode' }]
      },
      {
        id: 'sc6_b6',
        caption: 'Complete! Return cleanly to Graph Mode with 0 verification errors',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  }
];
