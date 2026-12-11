import type { FeatureTutorialModule } from './types.js';

/**
 * Rule 12 Guided Visual Tutorials, Contextual Help & Automated Showcases
 * for LeanUI's Xcode & Visual Studio Pro IDE Workbench capabilities:
 * - Symbol Navigator, Solution-Wide Search/Replace, Call Hierarchy, Safe Rename & Bookmarks (`navigate` panel)
 * - Instruments Profiler, Heap Snapshot Diff, Build Schemes/Destinations & Code Metrics/DocC (`profiler` panel)
 * - Package Manager (Lake/SPM/NuGet/npm/Cargo) & Asset/String Catalogs (`.xcassets`/`.xcstrings`)
 * - Debugger Immediate Window REPL, Tracepoints, Live View Hierarchy & Preview Environment Overrides
 */
export const IDE_WORKBENCH_TUTORIALS: readonly FeatureTutorialModule[] = [
  /* =========================================================================
   * 1. SYMBOL NAVIGATOR, WORKSPACE SEARCH, CALL HIERARCHY & SAFE REFACTORING
   * ========================================================================= */
  {
    id: 'panel_navigate',
    title: 'Symbol Navigator, Workspace Search & Safe Refactoring',
    shortTitle: 'Symbols & Search',
    tagline: 'Search & replace across every module, trace Call Hierarchy & References (Shift+F12), Safe Rename (F2), Quick Refactorings (Ctrl+.) & Bookmarks.',
    category: 'workspace',
    difficulty: 'beginner',
    estimatedMinutes: 5,
    order: 24,
    dockPanels: ['navigate'],
    learningPresetKey: 'counter',
    tags: ['symbols', 'search', 'replace', 'references', 'call-hierarchy', 'rename', 'refactor', 'bookmarks', 'tasks', 'xcode', 'visual-studio'],
    steps: [
      {
        id: 'nav_1_panel',
        title: 'Open the Symbols & Search Navigator',
        body: 'Dock Panel "Symbols" unites Visual Studio Find in Files (Ctrl+Shift+F), Xcode Symbol Navigator, Call Hierarchy, and Bookmarks in one fast panel.',
        what: 'Solution-wide search, symbol index, reference lookup, refactoring, and TODO/PROVE task list.',
        why: 'Large multi-project Solutions need instant cross-module navigation without hunting through individual graphs.',
        how: 'Indexes every SpecGraph node, expression, wire, invariant, and view across all projects in memory.',
        targetSelector: '#panel-navigate, #dockLeft',
        placement: 'right',
        shortcut: 'Ctrl+Shift+F',
        liveAppHint: 'Press Ctrl+Shift+F anytime in your own Solution to jump straight to any symbol or expression.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'navigate' }]
      },
      {
        id: 'nav_2_search',
        title: 'Solution-Wide Find & Replace (Regex & Case)',
        body: 'Type any identifier, expression, or label to search every module at once, toggle Aa (Case) or .* (Regex), and Replace All safely with undo support.',
        what: 'Cross-module search across node names, expressions, static text, labels, and Lean 4 code.',
        why: 'Bulk edits across 10–1,000 modules stay atomic and reversible via undo history.',
        how: 'searchWorkspace() & replaceInWorkspace() scan every project/module and jump right to the exact node on click.',
        targetSelector: '#idewSearchInput, #panel-navigate',
        placement: 'right',
        liveAppHint: 'Search for an identifier or label in your current project to see every occurrence across all modules.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="search"]' }]
      },
      {
        id: 'nav_3_symbols',
        title: 'Symbol Navigator & CodeLens Reference Counts',
        body: 'Switch to the Symbols tab to browse every State, Action, Invariant, and View with live reference counts and λ proof badges.',
        what: 'Filterable symbol directory displaying CodeLens-style reference counts and formal proof indicators.',
        why: 'Spot unused nodes or unproven state fields at a glance before shipping.',
        how: 'Click any symbol row to focus it on the canvas and open its Call Hierarchy + Find All References view.',
        targetSelector: '[data-nav-tab="symbols"], #panel-navigate',
        placement: 'right',
        shortcut: 'Shift+F12',
        liveAppHint: 'Select any node in your app and press Shift+F12 to inspect all its references and Call Hierarchy.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="symbols"]' }, { kind: 'select_node', index: 0 }]
      },
      {
        id: 'nav_4_hierarchy',
        title: 'Call & Dataflow Hierarchy + Safe Rename (F2)',
        body: 'Click Shift+F12 to inspect Incoming Callers/Mutators and Outgoing Callees/Proofs, and use Safe Rename to update every expression & binding atomically.',
        what: 'Bidirectional Incoming/Outgoing Call Hierarchy and dry-run Safe Rename preview.',
        why: 'Manual renames break ExprEngine formulas and Lean 4 theorems; Safe Rename guarantees zero broken references.',
        how: 'previewSafeRenameSymbol() validates Lean 4 identifier rules and rewrites node names, exprs, and {interpolations}.',
        targetSelector: '#idewFindSelRefsBtn, #panel-navigate',
        placement: 'right',
        liveAppHint: 'Click Shift+F12 on your selected node to preview a zero-breakage cross-solution rename.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '#idewFindSelRefsBtn' }]
      },
      {
        id: 'nav_5_quick_refactor',
        title: 'Visual Studio Quick Actions & Refactorings (Ctrl+.)',
        body: 'Press Ctrl+. or click 💡 Ctrl+. to trigger contextual refactorings: Add Safety Invariant, Promote Style Token, Ensure A11y Label, or Extract Sub-Program.',
        what: 'Context-sensitive lightbulb refactorings tailored to the selected node kind.',
        why: 'Eliminates repetitive manual wiring when hardening state invariants or extracting design tokens.',
        how: 'computeQuickRefactorActions() & applyQuickRefactorToGraph() emit undoable SpecGraph edits in one click.',
        targetSelector: '#idewQuickActBtn, #panel-navigate',
        placement: 'right',
        shortcut: 'Ctrl+.',
        liveAppHint: 'Select a State or View node in your own app and press Ctrl+. to add a safety invariant or style token instantly.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }]
      },
      {
        id: 'nav_6_bookmarks_tasks',
        title: 'Bookmarks & Solution Task List (TODO / FIXME / PROVE)',
        body: 'Pin important nodes as persistent Bookmarks (Alt+Shift+B) and track every TODO, FIXME, or unproven State module in the Task List.',
        what: 'Persisted Bookmarks + automated TODO / FIXME / PROVE / sorry scanner across the Solution.',
        why: 'Keeps complex refactors and formal proof obligations organized across page reloads and IDE snapshots.',
        how: 'Bookmarks persist inside the ideWorkbench IDE State slice and jump straight to the exact module & node.',
        targetSelector: '[data-nav-tab="bookmarks"], #panel-navigate',
        placement: 'right',
        shortcut: 'Alt+Shift+B',
        liveAppHint: 'Bookmark key nodes in your app and clear any PROVE reminders in the Task List before release.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="bookmarks"]' }]
      }
    ],
    help: {
      summary: 'Brings Xcode Symbol Navigator, Visual Studio Find & Replace in Files, Find All References (Shift+F12), Call Hierarchy, Safe Rename (F2), Quick Actions (Ctrl+.), Bookmarks, and Task List directly to LeanUI Solutions.',
      whenToUse: 'Use whenever navigating multi-module Solutions, refactoring identifiers safely without breaking Lean 4 proofs, or tracking TODO/PROVE tasks.',
      keyConcepts: [
        { term: 'Safe Cross-Solution Rename', detail: 'Validates Lean 4 identifier rules and updates node names, expressions, actions, invariants, and {var} bindings atomically.' },
        { term: 'Call & Dataflow Hierarchy', detail: 'Traces incoming callers/mutators and outgoing readers/proofs/views for any selected node.' },
        { term: 'Quick Refactorings (Ctrl+.)', detail: 'One-click Add Safety Invariant, Promote Style Token, Ensure A11y Label, and Extract Sub-Program.' }
      ],
      shortcuts: [
        { keys: 'Ctrl+Shift+F / ⇧⌘F', action: 'Open Solution-Wide Find & Replace' },
        { keys: 'Shift+F12', action: 'Find All References & Call Hierarchy for selected node' },
        { keys: 'Ctrl+. / ⌘.', action: 'Open Quick Actions & Refactorings menu' },
        { keys: 'Alt+Shift+B', action: 'Toggle Bookmark on selected node' }
      ],
      proTips: [
        'Use the PROVE filter in the Marks/Tasks tab to immediately spot any module with State nodes but zero formal Invariants.',
        'All search, reference, and Safe Rename operations are also exposed to AI agents via leanui_search_workspace and leanui_refactor_rename_symbol MCP tools.'
      ],
      docsPath: 'guide-xcode-vs-ide-workbench.html',
      relatedFeatureIds: ['panel_profiler', 'panel_explorer', 'panel_debug']
    },
    showcase: [
      { id: 'nav_b1', caption: 'Open the Symbols & Search Navigator (Ctrl+Shift+F)', targetSelector: '#panel-navigate, #dockLeft', durationMs: 1800, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="search"]' }] },
      { id: 'nav_b2', caption: 'Switch to Symbol Navigator & CodeLens reference counts', targetSelector: '[data-nav-tab="symbols"], #panel-navigate', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '[data-nav-tab="symbols"]' }, { kind: 'select_node', index: 0 }] },
      { id: 'nav_b3', caption: 'Inspect Call Hierarchy & All References (Shift+F12)', targetSelector: '#idewFindSelRefsBtn, #panel-navigate', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#idewFindSelRefsBtn' }] },
      { id: 'nav_b4', caption: 'Trigger Quick Actions & Refactorings (Ctrl+.)', targetSelector: '#idewQuickActBtn, #panel-navigate', durationMs: 1800, cursorClick: true, actions: [{ kind: 'pulse', selector: '#idewQuickActBtn' }] },
      { id: 'nav_b5', caption: 'Track Bookmarks & TODO/PROVE Tasks across the Solution', targetSelector: '[data-nav-tab="bookmarks"], #panel-navigate', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '[data-nav-tab="bookmarks"]' }] }
    ]
  },

  /* =========================================================================
   * 2. INSTRUMENTS PROFILER, BUILD SCHEMES & CODE METRICS / DOCC
   * ========================================================================= */
  {
    id: 'panel_profiler',
    title: 'Instruments Profiler, Build Schemes & Code Metrics',
    shortTitle: 'Instruments & Build',
    tagline: 'Profile CPU/CoW memory & heap diffs like Xcode Instruments, run multi-target Build Schemes with Gantt timelines (⇧⌘B), and inspect Code Metrics & DocC.',
    category: 'debugging_testing',
    difficulty: 'intermediate',
    estimatedMinutes: 6,
    order: 25,
    dockPanels: ['profiler'],
    learningPresetKey: 'counter',
    tags: ['instruments', 'profiler', 'flamegraph', 'heap', 'build-schemes', 'destinations', 'timeline', 'metrics', 'docc', 'xcode', 'visual-studio'],
    steps: [
      {
        id: 'prof_1_open',
        title: 'Open the Instruments & Build Panel',
        body: 'The Instruments dock panel combines Xcode Instruments, Visual Studio Diagnostic Tools, Build Schemes & Destinations, Packages/Catalogs, and Code Metrics.',
        what: 'Live frame budget (FPS/ms), ViewModel eval flamegraph, Rule 8 CoW memory savings, and Heap Snapshot diffing.',
        why: 'Catch expensive expressions, heavy fan-out nodes, or memory regressions before deploying to mobile or web.',
        how: 'profileSolutionGraph() deterministically profiles node evaluation cost, wire routing budget, and CoW prototype sharing.',
        targetSelector: '#panel-profiler, #dockBottom',
        placement: 'top',
        shortcut: 'Alt+Shift+I',
        liveAppHint: 'Open Instruments on your live project to inspect hot nodes and Rule 8 CoW memory savings.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="instruments"]' }]
      },
      {
        id: 'prof_2_heap',
        title: 'Capture & Diff Heap Snapshots + Optimize with Agent',
        body: 'Click 📸 Capture Heap Snapshot before and after graph changes to inspect per-category byte deltas, or click ✨ Ask Agent to Optimize on hot nodes.',
        what: 'Before/After Heap Snapshot comparison table + one-click Agentic optimization prompt.',
        why: 'Verifies that adding complex components stays O(1) via Rule 8 Copy-on-Write sharing.',
        how: 'diffProfilerHeapSnapshots() compares allocation buckets across snapshots and flags regressions cleanly.',
        targetSelector: '#idewTakeHeapSnapBtn, #panel-profiler',
        placement: 'top',
        tryItLabel: 'Capture Heap Snapshot',
        tryItActions: [{ kind: 'click', selector: '#idewTakeHeapSnapBtn' }],
        liveAppHint: 'Take two Heap Snapshots while editing your app to confirm zero unintended allocation spikes.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="instruments"]' }]
      },
      {
        id: 'prof_3_topbar_scheme',
        title: 'Topbar Build Scheme & Run Destination Pill',
        body: 'Just like Xcode and Visual Studio, the topbar pill lets you switch Schemes (Debug, Release, FormalStrict, Profile) and Run Destinations (Web, iOS, macOS, Android, WinUI, Rust, WASM/LLVM).',
        what: 'Compact topbar switcher synchronizing Build Configuration, Target CodeGen, and Preview device viewport.',
        why: 'Switch between rapid Debug iteration and zero-warning FormalStrict verification in one click.',
        how: 'Persists activeSchemeId and activeDestinationId in the ideWorkbench state slice across reloads.',
        targetSelector: '#ideSchemeBtn, .topbar',
        placement: 'bottom',
        shortcut: '⇧⌘B',
        liveAppHint: 'Switch your Run Destination to iPhone or WinUI to sync viewport sizing and target CodeGen.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }]
      },
      {
        id: 'prof_4_build_timeline',
        title: 'Run Multi-Stage Build Pipeline & Gantt Timeline',
        body: 'Open Build & Schemes and click ▶ Build Solution (⇧⌘B) to run GraphIR Lowering → Static Verify → Lean 4 Proofs → Multi-Target CodeGen → Bundle with a visual Gantt timeline.',
        what: 'Structured per-module Build Timeline bars with proof obligation counts and build logs.',
        why: 'Pinpoints slow modules, proof bottlenecks, or strict warning failures immediately.',
        how: 'runSolutionBuildPipeline() executes every stage deterministically and reports timing spans.',
        targetSelector: '#idewRunBuildBtn, #panel-profiler',
        placement: 'top',
        tryItLabel: 'Run Build Pipeline Now',
        tryItActions: [{ kind: 'click', selector: '#idewRunBuildBtn' }],
        liveAppHint: 'Run FormalStrict scheme (⇧⌘B) on your app before committing to verify 0 errors & warnings.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="schemes"]' }, { kind: 'click', selector: '#idewRunBuildBtn' }]
      },
      {
        id: 'prof_5_metrics',
        title: 'Visual Studio Code Metrics & Maintainability Index',
        body: 'Switch to Metrics & DocC to inspect per-module Maintainability Index (0–100 with A–D grade), Cyclomatic Complexity, and Formal Proof Coverage %.',
        what: 'Sortable per-module quality dashboard combining VS Code Metrics with Lean 4 Proof Coverage.',
        why: 'Quantifies architectural complexity and highlights modules that need decomposition or invariants.',
        how: 'computeSolutionCodeMetrics() evaluates branching expressions, FSMs, atomic ratios, and proof density.',
        targetSelector: '[data-prof-tab="metrics"], #panel-profiler',
        placement: 'top',
        liveAppHint: 'Click any module row in Metrics to jump directly to modules with lower Maintainability or Proof %.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="metrics"]' }]
      },
      {
        id: 'prof_6_docc',
        title: 'Generate & Export Xcode DocC Architecture Spec',
        body: 'Click 📖 Generate Project DocC to compile a live Markdown specification of your Solution’s ViewModels, Actions, Formal Theorems, Views, and Metrics.',
        what: 'Auto-generated Markdown documentation ready for READMEs, architecture reviews, or CI artifacts.',
        why: 'Documentation never drifts out of sync because it compiles directly from your verified SpecGraph.',
        how: 'generateProjectDocC() synthesizes structured tables and symbol references from all Solution modules.',
        targetSelector: '#idewGenDocCBtn, #panel-profiler',
        placement: 'top',
        tryItLabel: 'Generate DocC Preview',
        tryItActions: [{ kind: 'click', selector: '#idewGenDocCBtn' }],
        liveAppHint: 'Generate & download DocC Markdown for your project to share verified architecture specs with your team.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="metrics"]' }]
      }
    ],
    help: {
      summary: 'Unifies Xcode Instruments performance/heap profiling, Xcode/VS Build Schemes & Run Destinations with Gantt Build Timeline, Visual Studio Code Metrics, and Xcode DocC auto-documentation.',
      whenToUse: 'Use to profile hot nodes & CoW memory, switch Debug/Release/FormalStrict build schemes across 8 target platforms, audit Maintainability Index, or export Project DocC.',
      keyConcepts: [
        { term: 'Build Schemes & Destinations', detail: '4 built-in schemes (Debug, Release, FormalStrict, Profile) paired with 8 platform destinations (Web, iOS, iPadOS, macOS, Android, WinUI, Rust, WASM/LLVM).' },
        { term: 'Instruments & Heap Diff', detail: 'Live frame budget, hot-node detection, Rule 8 CoW savings telemetry, and Before/After heap allocation diffs.' },
        { term: 'Maintainability Index & DocC', detail: '0–100 Visual Studio quality score + formal proof coverage % + 1-click Markdown architecture compiler.' }
      ],
      shortcuts: [
        { keys: '⇧⌘B / Ctrl+Shift+B', action: 'Build Active Scheme & open Build Timeline' },
        { keys: 'Alt+Shift+I', action: 'Open Instruments Performance Profiler' }
      ],
      proTips: [
        'Use the FormalStrict scheme before merging to treat warnings as errors and check all Lean 4 obligations.',
        'AI agents can invoke leanui_run_build_scheme and leanui_profile_performance via MCP for automated CI diagnostics.'
      ],
      docsPath: 'guide-xcode-vs-ide-workbench.html',
      relatedFeatureIds: ['panel_navigate', 'ide_packages_and_catalogs', 'panel_proofs']
    },
    showcase: [
      { id: 'prof_b1', caption: 'Open Instruments Profiler & inspect live Frame Budget + CoW savings', targetSelector: '#panel-profiler, #dockBottom', durationMs: 1900, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="instruments"]' }] },
      { id: 'prof_b2', caption: 'Capture a Heap Snapshot to track memory deltas', targetSelector: '#idewTakeHeapSnapBtn, #panel-profiler', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#idewTakeHeapSnapBtn' }] },
      { id: 'prof_b3', caption: 'Switch to Build & Schemes and run the multi-stage Build Pipeline', targetSelector: '#idewRunBuildBtn, #panel-profiler', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-prof-tab="schemes"]' }, { kind: 'click', selector: '#idewRunBuildBtn' }] },
      { id: 'prof_b4', caption: 'Audit Maintainability Index & Proof Coverage in Metrics & DocC', targetSelector: '[data-prof-tab="metrics"], #panel-profiler', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '[data-prof-tab="metrics"]' }] },
      { id: 'prof_b5', caption: 'Compile live Project DocC Markdown specification', targetSelector: '#idewGenDocCBtn, #panel-profiler', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '#idewGenDocCBtn' }] }
    ]
  },

  /* =========================================================================
   * 3. PACKAGE MANAGER & ASSET / STRING CATALOGS (.xcassets / .xcstrings)
   * ========================================================================= */
  {
    id: 'ide_packages_and_catalogs',
    title: 'Package Manager, Asset Color Sets & String Catalogs',
    shortTitle: 'Packages & Catalogs',
    tagline: 'Manage Lake/SPM/NuGet/npm/Cargo packages, inspect Light/Dark/High-Contrast Color Sets with WCAG checks, and edit multi-locale String Catalogs synced to your graph.',
    category: 'workspace',
    difficulty: 'intermediate',
    estimatedMinutes: 5,
    order: 26,
    learningPresetKey: 'design_system',
    tags: ['packages', 'nuget', 'spm', 'lake', 'cargo', 'npm', 'assets', 'xcassets', 'xcstrings', 'localization', 'i18n'],
    steps: [
      {
        id: 'pkg_1_open',
        title: 'Open Packages & Catalogs Workbench',
        body: 'The Packages & Catalogs tab unites Visual Studio NuGet / Xcode SwiftPM / Lean Lake package management with Xcode Asset & String Catalogs.',
        what: 'Unified dependency catalog, auto-generated platform manifests, Color Asset Sets, and String Catalogs.',
        why: 'Keeps cross-platform dependencies, Light/Dark color tokens, and translations synchronized with your SpecGraph.',
        how: 'Reads and writes directly into ideWorkbench state and your graph’s ResourceBundleNode & StyleNodes.',
        targetSelector: '[data-prof-tab="packages"], #panel-profiler',
        placement: 'top',
        liveAppHint: 'Open Packages & Catalogs in your project to audit dependencies, WCAG colors, and localization completeness.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="packages"]' }]
      },
      {
        id: 'pkg_2_filter',
        title: 'Filter Across 5 Ecosystems (Lake, npm, NuGet, SPM, Cargo)',
        body: 'Filter packages by ecosystem to inspect proof-verified libraries (`λ OK`), versions, licenses, and install/remove them in one click.',
        what: 'Curated formally verified package catalog spanning Lean 4 Lake, TypeScript npm, .NET NuGet, SwiftPM, and Rust Cargo.',
        why: 'LeanUI compiles to 45 targets; managing dependencies per ecosystem keeps exported projects build-ready.',
        how: 'Installed packages persist across reloads and auto-update generated manifests.',
        targetSelector: '[data-pkg-eco="lean-lake"], #panel-profiler',
        placement: 'top',
        liveAppHint: 'Install only the verified packages your target platforms require.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="packages"]' }]
      },
      {
        id: 'pkg_3_manifest',
        title: 'Live Generated Manifests (lakefile.lean, Package.swift, .csproj)',
        body: 'Switch the manifest dropdown to inspect real-time dependency snippets for lakefile.lean, Package.swift, .csproj, package.json, or Cargo.toml.',
        what: 'Zero-drift package manifest snippets matching your installed packages.',
        why: 'Eliminates manual dependency copy-paste errors across multi-target exports.',
        how: 'generatePackageManifestSnippet() formats exact ecosystem syntax on every install/remove.',
        targetSelector: '#idewManifestEcoSel, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Switch between lean-lake, spm, nuget, and cargo to preview exported dependency manifests.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="packages"]' }]
      },
      {
        id: 'pkg_4_assets',
        title: 'Xcode-Style Asset Color Sets (Light / Dark / High-Contrast)',
        body: 'Inspect every StyleNode projected as a multi-appearance Color Set (Light, Dark, High-Contrast swatches) paired with live WCAG 2.2 AA contrast ratios.',
        what: 'Visual 3-appearance swatch matrix with automated contrast verification.',
        why: 'Guarantees readable contrast across Light, Dark, and Forced-Colors accessibility modes.',
        how: 'extractAssetAndStringCatalogs() computes exact WCAG contrast ratios via computeWcagContrastX10().',
        targetSelector: '#panel-profiler .idew-swatch-pair, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Check for any Low-contrast badges on your app’s StyleNodes and tighten contrast before shipping.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="packages"]' }]
      },
      {
        id: 'pkg_5_strings',
        title: 'String Localization Catalog (.xcstrings) with Live Graph Sync',
        body: 'View every UI label & resource key with translation completion %, and edit translations inline to sync directly back into a verified ResourceBundleNode.',
        what: 'Multi-locale translation matrix (`en`, `es`, `de`, `ar`) with inline editing and % translated badge.',
        why: 'Makes internationalization visual and catches missing translations before release.',
        how: 'Editing any cell calls syncStringCatalogToGraph(), updating or creating a ResourceBundleNode cleanly.',
        targetSelector: '[data-str-key], #panel-profiler',
        placement: 'top',
        liveAppHint: 'Add an ES or AR translation in the String Catalog, then switch Preview Locale to verify it live!',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="packages"]' }]
      },
      {
        id: 'pkg_6_mcp',
        title: 'Agentic MCP Parity (leanui_manage_packages_and_catalogs)',
        body: 'External and built-in AI agents can audit your packages, generate manifests, and fill missing String Catalog translations through the unified MCP tool.',
        what: 'Rule 11 full-stack parity between Studio UI and MCP/ACP automation.',
        why: 'Lets agents localize entire apps or audit dependency licenses automatically.',
        how: 'Exposed via leanui_manage_packages_and_catalogs in @leanui/mcp-server.',
        targetSelector: '#panel-profiler, #dockBottom',
        placement: 'top',
        liveAppHint: 'Ask the Agent panel to translate missing String Catalog keys into Spanish or German.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }]
      }
    ],
    help: {
      summary: 'Brings Visual Studio NuGet, Xcode SwiftPM, Lean Lake package management, Xcode Asset Color Sets (.xcassets), and String Catalogs (.xcstrings) natively into LeanUI Studio.',
      whenToUse: 'Use to manage cross-platform dependencies, inspect Light/Dark/High-Contrast WCAG color sets, and edit multi-locale strings synced directly to your SpecGraph.',
      keyConcepts: [
        { term: 'Multi-Ecosystem Packages', detail: 'Unified catalog across Lean Lake, npm, NuGet, SwiftPM, and Cargo with λ Proof-Verified badges.' },
        { term: 'Color Asset Sets', detail: 'Light, Dark, and High-Contrast swatches paired with live WCAG 2.2 contrast ratios.' },
        { term: 'String Catalog Sync', detail: 'Inline translation matrix that writes directly to ResourceBundleNode in your graph.' }
      ],
      shortcuts: [
        { keys: '⌘K → Packages', action: 'Jump directly to Packages & Asset/String Catalogs' }
      ],
      proTips: [
        'Combine String Catalog edits with Preview Environment Overrides (🎛) to verify RTL Arabic layouts immediately.',
        'Use the generated manifest snippets when exporting to Uno (.csproj), SwiftUI (Package.swift), or FerroUI (Cargo.toml).'
      ],
      docsPath: 'guide-xcode-vs-ide-workbench.html',
      relatedFeatureIds: ['panel_profiler', 'ide_debugger_repl_and_view_hierarchy', 'stage_design_split']
    },
    showcase: [
      { id: 'pkg_b1', caption: 'Open Packages & Catalogs workbench inside Instruments panel', targetSelector: '[data-prof-tab="packages"], #panel-profiler', durationMs: 1800, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="packages"]' }] },
      { id: 'pkg_b2', caption: 'Filter Lean 4 Lake formally verified packages', targetSelector: '[data-pkg-eco="lean-lake"], #panel-profiler', durationMs: 1700, cursorClick: true, actions: [{ kind: 'click', selector: '[data-pkg-eco="lean-lake"]' }] },
      { id: 'pkg_b3', caption: 'Inspect SwiftPM & NuGet packages across ecosystems', targetSelector: '[data-pkg-eco="all"], #panel-profiler', durationMs: 1700, cursorClick: true, actions: [{ kind: 'click', selector: '[data-pkg-eco="all"]' }] },
      { id: 'pkg_b4', caption: 'Review Light / Dark / High-Contrast Color Sets & WCAG contrast', targetSelector: '#panel-profiler .idew-swatch-pair, #panel-profiler', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#panel-profiler' }] },
      { id: 'pkg_b5', caption: 'Edit String Catalog translations synced directly to ResourceBundleNode', targetSelector: '[data-str-key], #panel-profiler', durationMs: 2000, cursorClick: true, actions: [{ kind: 'pulse', selector: '[data-str-key], #panel-profiler' }] }
    ]
  },

  /* =========================================================================
   * 4. IMMEDIATE REPL, TRACEPOINTS, VIEW HIERARCHY & PREVIEW ENV OVERRIDES
   * ========================================================================= */
  {
    id: 'ide_debugger_repl_and_view_hierarchy',
    title: 'Immediate REPL, Tracepoints, View Hierarchy & Preview Env',
    shortTitle: 'REPL, Hierarchy & Env',
    tagline: 'Evaluate & mutate live state in the Immediate Window REPL, set non-blocking Tracepoints, inspect Xcode Debug View Hierarchy, and preview Light/Dark/RTL/Dynamic Type matrices.',
    category: 'debugging_testing',
    difficulty: 'intermediate',
    estimatedMinutes: 5,
    order: 27,
    learningPresetKey: 'counter',
    tags: ['immediate-window', 'repl', 'lldb', 'tracepoints', 'logpoints', 'view-hierarchy', 'preview-variants', 'rtl', 'dynamic-type', 'xcode', 'visual-studio'],
    steps: [
      {
        id: 'dbg2_1_repl',
        title: 'Visual Studio / LLDB Immediate Window REPL',
        body: 'Inside the Debug panel, type any expression (`count + 1`), `:state`, `:invariants`, `:set count = 5`, or `:dispatch Increment` in the Immediate Window REPL with ↑/↓ history.',
        what: 'Live interactive REPL executing against your active SpecGraph runtime state.',
        why: 'Test edge cases, check invariants on custom state values, and trigger actions without modifying the graph.',
        how: 'evaluateImmediateCommand() uses ExprEngine to safely parse, evaluate, and apply state mutations live.',
        targetSelector: '#dbgImmediateInput, #panel-debug',
        placement: 'top',
        liveAppHint: 'Type `:invariants` in the Immediate Window to verify all invariants on your current live app state.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'debug' }]
      },
      {
        id: 'dbg2_2_tracepoints',
        title: 'Non-Blocking Tracepoints & Mute All Breakpoints',
        body: 'Prefix any breakpoint condition with `log: count={count}` to log formatted telemetry to the Immediate log without pausing execution, or click Mute All to silence all breakpoints.',
        what: 'Xcode Logpoints / Visual Studio Tracepoints plus a global Mute All toggle.',
        why: 'Inspect rapid UI interactions and state transitions without interrupting live app flow.',
        how: 'evaluateDebugBreakpoint() interpolates `{var}` tokens from the live environment into the Immediate log.',
        targetSelector: '#dbgMuteBpsBtn, #panel-debug',
        placement: 'top',
        liveAppHint: 'Use `log: {stateVar}` tracepoints to trace live values during user interaction in your own app.',
        prepareActions: [{ kind: 'focus_dock', panel: 'debug' }]
      },
      {
        id: 'dbg2_3_hierarchy',
        title: 'Xcode Debug View Hierarchy & A11y Constraint Tree',
        body: 'Inspect the nested Live View Hierarchy tree showing HTML tags, computed bounds (W×H), reactive bindings (`text ← count.val`), and WCAG A11y status badges.',
        what: 'Structured live VNode tree with binding lineage and accessibility checks.',
        why: 'Instantly trace which State or Action drives any UI control and catch missing accessible labels.',
        how: 'buildLiveViewHierarchy() walks container/parent edges and highlights any clicked view directly on the canvas.',
        targetSelector: '#panel-debug .idew-list, #panel-debug',
        placement: 'top',
        liveAppHint: 'Click any row in the Live View Hierarchy to highlight and pan to its owning View node.',
        prepareActions: [{ kind: 'focus_dock', panel: 'debug' }]
      },
      {
        id: 'dbg2_4_env_btn',
        title: 'Xcode Canvas Preview Environment Overrides (🎛)',
        body: 'Click the 🎛 button in the Live Preview toolbar to reveal live Environment Overrides: Light/Dark Theme, Dynamic Type Scale (85%–150%), Locale/RTL, High Contrast & Reduced Motion.',
        what: 'Non-destructive runtime environment testing bar right inside Live Preview.',
        why: 'Test accessibility, dark mode, large fonts, and Arabic RTL layouts without changing global IDE settings.',
        how: 'Applies scoped CSS variables, dir="rtl", font-size scale, and contrast filters to #previewMount.',
        targetSelector: '#previewEnvBtn, #panel-preview',
        placement: 'left',
        tryItLabel: 'Toggle Env Overrides Bar',
        tryItActions: [{ kind: 'click', selector: '#previewEnvBtn' }],
        liveAppHint: 'Open 🎛 in Preview to test your own app at 130% Dynamic Type and RTL direction.',
        prepareActions: [{ kind: 'focus_dock', panel: 'preview' }, { kind: 'click', selector: '#previewEnvBtn' }]
      },
      {
        id: 'dbg2_5_matrix',
        title: 'Side-by-Side Preview Variant Matrix (Light | Dark & LTR | RTL)',
        body: 'Choose "Split: Light | Dark" or "Split: LTR | RTL" in the Env Overrides strip to compare two live visual variants simultaneously—just like Xcode SwiftUI Preview Variants.',
        what: 'Dual side-by-side live rendering panes comparing theme or text-direction variants in real time.',
        why: 'Spotting contrast, alignment, or RTL mirroring regressions side-by-side takes 1 second instead of toggling back and forth.',
        how: 'Projects synchronized Light/Dark or LTR/RTL preview panes inside #previewVariantHost on every edit.',
        targetSelector: '#envMatrixSel, #previewEnvStrip, #panel-preview',
        placement: 'left',
        liveAppHint: 'Enable Split: Light | Dark while designing components to guarantee dual-theme visual parity.',
        prepareActions: [{ kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'dbg2_6_persist',
        title: 'Persisted Automatically in IDE State & Snapshots',
        body: 'Your active Preview Environment Overrides, Build Scheme, Run Destination, Bookmarks, and Packages are saved automatically in the ideWorkbench slice across reloads.',
        what: 'Zero-loss session persistence integrated with IDE State & Snapshot Manager.',
        why: 'Reloading the browser or switching snapshots restores your exact debugging and preview setup.',
        how: 'Registered as slice #16 (`ideWorkbench`) in studioStateRegistry.',
        targetSelector: '#panel-preview, #dockRight',
        placement: 'left',
        liveAppHint: 'Take a named IDE Snapshot whenever you set up a specific debugging/preview configuration.',
        prepareActions: [{ kind: 'focus_dock', panel: 'preview' }]
      }
    ],
    help: {
      summary: 'Supercharges LeanUI debugging and live previewing with a Visual Studio Immediate Window REPL, non-blocking Tracepoints/Logpoints, Mute All Breakpoints, Xcode Debug View Hierarchy, and Xcode Preview Environment Overrides & Side-by-Side Variant Matrices.',
      whenToUse: 'Use when debugging live state transitions interactively, auditing accessibility & bindings across your UI tree, or verifying Light/Dark, Dynamic Type, and RTL layouts simultaneously.',
      keyConcepts: [
        { term: 'Immediate Window REPL', detail: 'Supports expressions, :state, :invariants, :set field = expr, :dispatch Action, and ↑/↓ command history.' },
        { term: 'Tracepoints / Logpoints', detail: 'Prefix breakpoint condition with log: to emit interpolated values without pausing execution.' },
        { term: 'Preview Environment Matrix', detail: 'Override Light/Dark, Dynamic Type (85%–150%), Locale/RTL, High Contrast, and render Light|Dark or LTR|RTL side-by-side.' }
      ],
      shortcuts: [
        { keys: '↑ / ↓ (in Immediate)', action: 'Cycle Immediate Window REPL command history' },
        { keys: '🎛 (Preview Toolbar)', action: 'Toggle Xcode Environment Overrides & Variant Matrix' }
      ],
      proTips: [
        'Use `:set count = 99` followed by `:invariants` in the Immediate REPL to verify how your invariant guards catch out-of-bounds state.',
        'Pair Split: Light | Dark with Dynamic Type 130% to verify layout resilience in one glance.'
      ],
      docsPath: 'guide-xcode-vs-ide-workbench.html',
      relatedFeatureIds: ['panel_debug', 'panel_preview', 'panel_profiler']
    },
    showcase: [
      { id: 'dbg2_b1', caption: 'Open the Debugger panel with Immediate Window REPL & View Hierarchy', targetSelector: '#panel-debug, #dockBottom', durationMs: 1900, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'debug' }] },
      { id: 'dbg2_b2', caption: 'Toggle Mute All Breakpoints or configure non-blocking log: Tracepoints', targetSelector: '#dbgMuteBpsBtn, #panel-debug', durationMs: 1800, cursorClick: true, actions: [{ kind: 'pulse', selector: '#dbgMuteBpsBtn, #panel-debug' }] },
      { id: 'dbg2_b3', caption: 'Inspect Live View Hierarchy bounds, reactive bindings & WCAG A11y status', targetSelector: '#panel-debug .idew-list, #panel-debug', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#panel-debug' }] },
      { id: 'dbg2_b4', caption: 'Open Xcode Preview Environment Overrides (🎛) in Live Preview', targetSelector: '#previewEnvBtn, #panel-preview', durationMs: 2000, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'preview' }, { kind: 'click', selector: '#previewEnvBtn' }] },
      { id: 'dbg2_b5', caption: 'Test Light/Dark, Dynamic Type, RTL & Side-by-Side Variant Matrices live', targetSelector: '#previewEnvStrip, #panel-preview', durationMs: 2100, cursorClick: false, actions: [{ kind: 'pulse', selector: '#previewEnvStrip, #panel-preview' }] }
    ]
  }
];
