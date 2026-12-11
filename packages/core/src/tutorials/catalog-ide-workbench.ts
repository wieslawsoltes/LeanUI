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
  },

  /* =========================================================================
   * 5. XCODE JUMP BAR, BACK/FORWARD HISTORY & VISUAL STUDIO PEEK DEFINITION
   * ========================================================================= */
  {
    id: 'ide_jumpbar_and_peek_definition',
    title: 'Xcode Jump Bar, Navigation History & Peek Definition',
    shortTitle: 'Jump Bar & Peek',
    tagline: 'Navigate Solution › Project › Module › Symbol breadcrumbs, step Back/Forward (Alt+←/→), and inspect inline Peek Definition (Alt+F12) without moving your canvas.',
    category: 'workspace',
    difficulty: 'beginner',
    estimatedMinutes: 4,
    order: 28,
    dockPanels: ['navigate'],
    learningPresetKey: 'counter',
    tags: ['jump-bar', 'breadcrumbs', 'navigation', 'history', 'peek-definition', 'alt-f12', 'xcode', 'visual-studio'],
    steps: [
      {
        id: 'jb_1_bar',
        title: 'Meet the Ultra-Slim Xcode Jump Bar',
        body: 'Right below the Document Tab bar sits the 26px Jump Bar displaying Solution › Project › Module › Symbol breadcrumbs without shrinking your canvas.',
        what: 'Hierarchical Solution › Project › Module › Symbol selector strip with Back/Forward history.',
        why: 'Lets you switch modules or jump directly to any State, Action, Invariant, or View in two clicks.',
        how: 'renderJumpBar() stays synchronized with your active module, primary selection, and navigation history stack.',
        targetSelector: '#ideJumpBar',
        placement: 'bottom',
        liveAppHint: 'Click any breadcrumb segment in your own project to switch modules or symbols instantly.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'select_node', index: 0 }]
      },
      {
        id: 'jb_2_symbol_picker',
        title: 'Jump Directly to Any Symbol in the Active Module',
        body: 'Click the rightmost Symbol dropdown to list every node in the active graph, select one to pan/focus, and automatically record a history entry.',
        what: 'Instant symbol dropdown right above the graph canvas.',
        why: 'Eliminates manual panning when working on large graphs with dozens of nodes.',
        how: 'Each jump pushes a `{ moduleId, nodeId }` entry onto the 40-step navigation stack.',
        targetSelector: '#idewJumpSymBtn, #ideJumpBar',
        placement: 'bottom',
        liveAppHint: 'Use the Symbol dropdown to jump between State, Action, and View nodes cleanly.',
        prepareActions: [{ kind: 'select_node', index: 0 }]
      },
      {
        id: 'jb_3_peek',
        title: 'Visual Studio Peek Definition (Alt+F12)',
        body: 'Press Alt+F12 or click 👁 Peek in the Jump Bar to open a floating Peek Definition card showing signature, .lui source excerpt, formal proof summary, and connected wires.',
        what: 'Non-disruptive floating Peek Definition dialog with live .lui source & wire chips.',
        why: 'Inspect any node’s definition, proof obligations, and connected dependencies without losing your current canvas pan/zoom.',
        how: 'buildPeekDefinition() extracts exact signature, .lui lines, incoming/outgoing wires, and guarding invariants.',
        targetSelector: '#idewJumpPeekBtn, #ideJumpBar',
        placement: 'bottom',
        shortcut: 'Alt+F12',
        tryItLabel: 'Open Peek Definition',
        tryItActions: [{ kind: 'click', selector: '#idewJumpPeekBtn' }],
        liveAppHint: 'Select any node in your app and press Alt+F12 to peek its .lui source and connected wires inline.',
        prepareActions: [{ kind: 'select_node', index: 0 }, { kind: 'click', selector: '#idewJumpPeekBtn' }]
      },
      {
        id: 'jb_4_inline_hop',
        title: 'Hop Across Connected Wires Inside Peek',
        body: 'Click any incoming (←) or outgoing (→) wire chip inside the Peek card to inspect the connected node in place, or click ↗ Go to Def / ⑂ Refs.',
        what: 'Recursive inline definition traversal + one-click Go to Definition and Find References.',
        why: 'Trace multi-hop reactive dataflow chains in seconds without cluttering your viewport.',
        how: 'Clicking a wire chip re-renders the viewport-clamped Peek card for the neighbor node.',
        targetSelector: '#idewPeekCard, #ideJumpBar',
        placement: 'left',
        liveAppHint: 'Follow incoming/outgoing wire chips to trace how a button click reaches a Lean 4 invariant.',
        prepareActions: [{ kind: 'select_node', index: 0 }]
      },
      {
        id: 'jb_5_history',
        title: 'Navigate Back & Forward (Alt+← / Alt+→)',
        body: 'Use the [←] and [→] Jump Bar buttons or press Alt+← / Alt+→ to retrace your exact module & symbol visit history.',
        what: 'IDE-grade Back/Forward navigation stack across modules and nodes.',
        why: 'After inspecting a distant definition or invariant, one keystroke returns you right to where you were working.',
        how: 'navigateBack() and navigateForward() replay visits without overwriting the forward stack.',
        targetSelector: '#idewNavBackBtn, #ideJumpBar',
        placement: 'bottom',
        shortcut: 'Alt+← / Alt+→',
        liveAppHint: 'Use Alt+← after jumping to a reference to snap back to your previous node immediately.',
        prepareActions: [{ kind: 'close_dialogs' }]
      },
      {
        id: 'jb_6_cov_toggle',
        title: 'One-Click Canvas Coverage Toggle in Jump Bar',
        body: 'Click 🎨 Cov on the right edge of the Jump Bar to highlight live-covered nodes green and uncovered nodes amber directly on the canvas.',
        what: 'Instant canvas coverage heat overlay accessible right from the Jump Bar.',
        why: 'Visually confirm which actions and invariants have been exercised during simulation.',
        how: 'Applies semantic `.cov-hit` and `.cov-miss` outlines directly from computeExecutionCoverage().',
        targetSelector: '#idewJumpCovBtn, #ideJumpBar',
        placement: 'bottom',
        liveAppHint: 'Toggle 🎨 Cov while clicking through your live Preview to watch uncovered nodes turn green.',
        prepareActions: [{ kind: 'close_dialogs' }]
      }
    ],
    help: {
      summary: 'Brings Xcode’s ultra-slim Jump Bar breadcrumbs, Back/Forward navigation history (Alt+←/Alt+→), and Visual Studio’s floating Peek Definition (Alt+F12) natively to LeanUI.',
      whenToUse: 'Use whenever exploring multi-module Solutions, tracing connected wires without panning away, or toggling live Canvas Coverage.',
      keyConcepts: [
        { term: 'Jump Bar Breadcrumbs', detail: '26px bar showing Solution › Project › Module › Symbol with instant dropdown pickers.' },
        { term: 'Peek Definition (Alt+F12)', detail: 'Viewport-clamped floating card displaying .lui source, signature, proof summary, and clickable wire chips.' },
        { term: 'Back/Forward Stack', detail: '40-entry cross-module and cross-node navigation stack controlled via Alt+← and Alt+→.' }
      ],
      shortcuts: [
        { keys: 'Alt+F12', action: 'Open Visual Studio Peek Definition card for selected node' },
        { keys: 'Alt+← / Alt+→', action: 'Navigate Back / Forward in Jump Bar history' },
        { keys: 'Esc', action: 'Dismiss open Peek Definition card' }
      ],
      proTips: [
        'Click any connected wire chip inside Peek Definition to walk the entire reactive chain in place.',
        'AI agents can also call `leanui_run_test_navigator_and_peek` with `action: "peek_definition"`.'
      ],
      docsPath: 'guide-xcode-vs-ide-workbench.html',
      relatedFeatureIds: ['panel_navigate', 'ide_static_analyzer_and_coverage']
    },
    showcase: [
      { id: 'jb_b1', caption: 'Inspect Solution › Project › Module › Symbol in the 26px Xcode Jump Bar', targetSelector: '#ideJumpBar', durationMs: 1800, cursorClick: false, actions: [{ kind: 'set_stage', mode: 'graph' }, { kind: 'select_node', index: 0 }] },
      { id: 'jb_b2', caption: 'Open Visual Studio Peek Definition (Alt+F12) directly from the Jump Bar', targetSelector: '#idewJumpPeekBtn, #ideJumpBar', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#idewJumpPeekBtn' }] },
      { id: 'jb_b3', caption: 'Review .lui source excerpt, formal proof summary & clickable connected wires', targetSelector: '#idewPeekCard', durationMs: 2200, cursorClick: false, actions: [{ kind: 'pulse', selector: '#idewPeekCard' }] },
      { id: 'jb_b4', caption: 'Close Peek and toggle Live Execution Coverage Overlay (🎨 Cov) on Canvas', targetSelector: '#idewJumpCovBtn, #ideJumpBar', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '#idewPeekCloseBtn' }, { kind: 'click', selector: '#idewJumpCovBtn' }] },
      { id: 'jb_b5', caption: 'Use Back/Forward history (Alt+← / Alt+→) to retrace module & symbol visits', targetSelector: '#idewNavBackBtn, #ideJumpBar', durationMs: 1800, cursorClick: false, actions: [{ kind: 'click', selector: '#idewJumpCovBtn' }] }
    ]
  },

  /* =========================================================================
   * 6. STATIC ANALYZER RULESET (ANA001–008), COVERAGE OVERLAY & MEMORY GRAPH
   * ========================================================================= */
  {
    id: 'ide_static_analyzer_and_coverage',
    title: 'Static Analyzer Ruleset, Live Coverage & Memory Ownership',
    shortTitle: 'Analyzer & Coverage',
    tagline: 'Configure Roslyn-style ANA001–ANA008 rules, apply 1-click Auto-Fixes, toggle Live Canvas Coverage overlays, and inspect Xcode Memory Ownership chains.',
    category: 'debugging_testing',
    difficulty: 'intermediate',
    estimatedMinutes: 6,
    order: 29,
    dockPanels: ['profiler'],
    learningPresetKey: 'counter',
    tags: ['static-analyzer', 'roslyn', 'rules', 'coverage', 'overlay', 'memory-graph', 'ownership', 'cycles', 'xcode', 'visual-studio'],
    steps: [
      {
        id: 'ana_1_open',
        title: 'Open the Static Analyzer & Coverage Workbench',
        body: 'Press Alt+Shift+A or click 🔬 Analyzer inside Instruments to inspect your Solution’s 0–100 Static Quality Score, Live Execution Coverage, and Memory Ownership.',
        what: 'Unified Static Analysis (ANA001–ANA008), Live Execution Coverage, and Reactive Memory Graph.',
        why: 'Catches dead nodes, unguarded state, unsafe division, A11y gaps, missing entitlements, and reactive cycles automatically.',
        how: 'runStaticAnalyzer(), computeExecutionCoverage(), and buildMemoryOwnershipGraph() evaluate every module deterministically.',
        targetSelector: '[data-prof-tab="analyzer"], #panel-profiler',
        placement: 'top',
        shortcut: 'Alt+Shift+A',
        liveAppHint: 'Press Alt+Shift+A on your current app to see its live Static Quality Score and coverage breakdown.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="analyzer"]' }]
      },
      {
        id: 'ana_2_coverage_bars',
        title: 'Inspect Live Node, Action & Invariant Coverage',
        body: 'Track exact percentages for executed Nodes, fired Actions, and verified Proof Invariants as you interact with your Live Preview.',
        what: 'Three-tier execution & proof coverage metrics backed by the live runtime trace.',
        why: 'Ensures every action and safety invariant has actually been exercised before shipping.',
        how: 'computeExecutionCoverage() maps runtime trace events directly onto every node in the active graph.',
        targetSelector: '#idewProfBody .idew-flame, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Trigger buttons in Live Preview and watch Action Coverage climb toward 100%.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="analyzer"]' }]
      },
      {
        id: 'ana_3_canvas_overlay',
        title: 'Toggle the Live Canvas Coverage Overlay',
        body: 'Click 🎨 Toggle Canvas Coverage Overlay to outline covered nodes in green and uncovered nodes in amber directly on the Graph Canvas.',
        what: 'Visual canvas-level coverage overlay synchronized with live runtime execution.',
        why: 'Immediately reveals dead branches or untested interactions spatially on your architecture diagram.',
        how: 'Applies `.cov-hit` and `.cov-miss` semantic rings across `.graph-node[data-node-id]` elements.',
        targetSelector: '#idewToggleCovBtn, #panel-profiler',
        placement: 'top',
        tryItLabel: 'Toggle Coverage Overlay',
        tryItActions: [{ kind: 'click', selector: '#idewToggleCovBtn' }],
        liveAppHint: 'Turn on Canvas Coverage Overlay while testing your app to spot any amber uncovered nodes.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="analyzer"]' }]
      },
      {
        id: 'ana_4_findings_autofix',
        title: 'Review Findings & Apply 1-Click Auto-Fixes',
        body: 'Click any ANA001–ANA008 finding to jump straight to the offending node, or click Fix / Grant to auto-add a Lean 4 safety invariant or required capability.',
        what: 'Actionable diagnostic list with jump-to-node and one-click graph/entitlement Auto-Fixes.',
        why: 'Eliminates manual boilerplate when resolving formal safety or capability findings.',
        how: 'ANA003 wires a new safety invariant via applyQuickRefactorToGraph(); ANA007 grants missing entitlements.',
        targetSelector: '#idewProfBody .idew-list, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Resolve any high-severity analyzer findings in your project using 1-click Fix before archiving.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="analyzer"]' }]
      },
      {
        id: 'ana_5_memory_graph',
        title: 'Xcode Memory Graph & Dependency Ownership Matrix',
        body: 'Inspect reactive cycle detection (0 Cycles) and the State Owner → Mutators → Views → Invariants ownership table.',
        what: 'Directed cycle detector, orphan node counter, and per-State ownership matrix.',
        why: 'Prevents infinite reactive loops and confirms every State has clear mutators and formal invariant guards.',
        how: 'buildMemoryOwnershipGraph() runs DFS cycle detection and classifies every incoming/outgoing edge.',
        targetSelector: '#idewProfBody .idew-table, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Check the Ownership Matrix to confirm no State row displays an amber "Unguarded" pill.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="analyzer"]' }]
      },
      {
        id: 'ana_6_ruleset_config',
        title: 'Customize Roslyn-Style Rule Severities (Persisted)',
        body: 'Tune any rule from ANA001 to ANA008 to error, warning, info, or off. Your custom ruleset persists automatically in the ideWorkbench state slice.',
        what: 'Per-rule severity overrides matching Visual Studio .editorconfig / Roslyn Analyzer workflows.',
        why: 'Lets teams enforce strict zero-warning formal proof policies or mute informational hints per project.',
        how: 'Saved in `analyzerRuleOverrides` inside `ideWorkbench` and respected by `leanui_run_static_analyzer`.',
        targetSelector: '#idewResetRulesBtn, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Promote ANA003 (Unguarded State) to error on mission-critical projects to enforce 100% invariant coverage.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="analyzer"]' }]
      }
    ],
    help: {
      summary: 'Combines Visual Studio Roslyn Static Analysis (ANA001–ANA008 configurable ruleset + Auto-Fixes), Live Execution Coverage with a Canvas Coverage Overlay, and Xcode’s Memory/Dependency Ownership Graph.',
      whenToUse: 'Use continuously while developing and before creating a Release Archive to verify formal quality, execution coverage, and cycle-free ownership.',
      keyConcepts: [
        { term: 'ANA001–ANA008 Ruleset', detail: 'Audits dead nodes, unguarded state, unsafe division, A11y labels, missing entitlements, high complexity, and unfinished sorry proofs.' },
        { term: 'Canvas Coverage Overlay', detail: 'Color-codes live graph nodes green (covered) vs amber (uncovered) directly on the spatial canvas.' },
        { term: 'Memory Ownership Matrix', detail: 'Maps every State node to its Mutators, Readers, Views, and Invariants while detecting directed cycles.' }
      ],
      shortcuts: [
        { keys: 'Alt+Shift+A', action: 'Open Static Analyzer, Coverage & Memory Ownership panel' },
        { keys: '🎨 Cov (Jump Bar)', action: 'Toggle Live Canvas Coverage Overlay' }
      ],
      proTips: [
        'Run `leanui_run_static_analyzer` via MCP so AI agents can audit and auto-fix ANA001–ANA008 findings before PR review.',
        'Keep Canvas Coverage Overlay on while clicking through every Preview button to confirm 100% action and invariant execution.'
      ],
      docsPath: 'guide-xcode-vs-ide-workbench.html',
      relatedFeatureIds: ['panel_profiler', 'ide_organizer_snippets_and_tests']
    },
    showcase: [
      { id: 'ana_b1', caption: 'Open 🔬 Analyzer inside Instruments (Alt+Shift+A) to inspect Static Quality Score', targetSelector: '[data-prof-tab="analyzer"], #panel-profiler', durationMs: 1900, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="analyzer"]' }] },
      { id: 'ana_b2', caption: 'Toggle Live Canvas Coverage Overlay (Green = Covered, Amber = Uncovered)', targetSelector: '#idewToggleCovBtn, #panel-profiler', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#idewToggleCovBtn' }] },
      { id: 'ana_b3', caption: 'Inspect ANA001–ANA008 Static Findings & 1-Click Auto-Fixes', targetSelector: '#idewProfBody .idew-list, #panel-profiler', durationMs: 2000, cursorClick: false, actions: [{ kind: 'pulse', selector: '#idewProfBody .idew-list' }] },
      { id: 'ana_b4', caption: 'Audit Xcode Memory & Dependency Ownership Chains for Reactive Cycles', targetSelector: '#idewProfBody .idew-table, #panel-profiler', durationMs: 2000, cursorClick: false, actions: [{ kind: 'pulse', selector: '#idewProfBody .idew-table' }] },
      { id: 'ana_b5', caption: 'Turn off Canvas Coverage Overlay cleanly after review', targetSelector: '#idewToggleCovBtn, #panel-profiler', durationMs: 1600, cursorClick: true, actions: [{ kind: 'click', selector: '#idewToggleCovBtn' }] }
    ]
  },

  /* =========================================================================
   * 7. ORGANIZER (ARCHIVES & CAPABILITIES), CODE SNIPPETS & TEST NAVIGATOR
   * ========================================================================= */
  {
    id: 'ide_organizer_snippets_and_tests',
    title: 'Organizer Archives, Capabilities, Snippets & Test Navigator',
    shortTitle: 'Organizer, Snippets & Tests',
    tagline: 'Audit Signing & Capabilities, archive signed releases across 6 Publish Profiles, insert verified Code Snippets (⇧⌘L), and run Solution Test Diamonds (Alt+⇧+T).',
    category: 'language_codegen',
    difficulty: 'intermediate',
    estimatedMinutes: 6,
    order: 30,
    dockPanels: ['profiler', 'navigate'],
    learningPresetKey: 'counter',
    tags: ['organizer', 'archives', 'capabilities', 'entitlements', 'publish', 'snippets', 'test-navigator', 'xcode', 'visual-studio'],
    steps: [
      {
        id: 'org_1_capabilities',
        title: 'Xcode Signing & Capabilities Least-Privilege Audit',
        body: 'Open 📦 Organizer (Alt+Shift+O) to audit all 8 platform entitlements against your graph’s real nodes—automatically flagging missing or excess capabilities.',
        what: '8 declarative App Capabilities audited against live DataSource, WebGPU, Media, and Lean 4 nodes.',
        why: 'Enforces strict least-privilege security before publishing to App Store, Microsoft Store, Play Store, or Web.',
        how: 'auditGraphCapabilities() detects required entitlements and offers 1-click "+ Enable Missing".',
        targetSelector: '[data-prof-tab="organizer"], #panel-profiler',
        placement: 'top',
        shortcut: 'Alt+Shift+O',
        liveAppHint: 'Check your project’s Signing & Capabilities list before shipping to confirm Least-Privilege OK.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="organizer"]' }]
      },
      {
        id: 'org_2_publish_profiles',
        title: 'Choose a Visual Studio Publish Profile',
        body: 'Select from 6 distribution channels: GitHub Pages, Apple App Store, Microsoft Store MSIX, Google Play, Native Rust/Cargo, or Docker Cloud WASM.',
        what: 'Multi-channel Publish Profiles paired with target artifact format and signing requirements.',
        why: 'One verified LeanUI Solution ships cleanly to web, desktop, mobile, native, and cloud targets.',
        how: 'DEFAULT_PUBLISH_PROFILES binds each channel to its destination, scheme, and artifact format.',
        targetSelector: '#idewPubProfileSel, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Pick the distribution channel matching your release target and set semantic version + build number.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="organizer"]' }]
      },
      {
        id: 'org_3_archive',
        title: 'Snapshot a SHA-Verified Release Archive & Notes',
        body: 'Click 📦 Archive Build to capture an immutable versioned archive with deterministic SHA-like hash, proof count, quality score, and downloadable .md / .json exports.',
        what: 'Versioned Release Archive history with auto-generated Markdown Release Notes and JSON manifest.',
        why: 'Provides an auditable release record linking exact graph hashes to formal proof verification.',
        how: 'createReleaseArchive() computes hash, quality score, and release notes, persisting them in ideWorkbench.',
        targetSelector: '#idewCreateArchiveBtn, #panel-profiler',
        placement: 'top',
        tryItLabel: 'Create Release Archive',
        tryItActions: [{ kind: 'click', selector: '#idewCreateArchiveBtn' }],
        liveAppHint: 'Create a Release Archive before deploying to download your Release Notes (.md) and Manifest (.json).',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="organizer"]' }]
      },
      {
        id: 'org_4_snippets',
        title: 'Xcode Library / Visual Studio Code Snippets (⇧⌘L)',
        body: 'Open 🧩 Snippets in the Symbols panel (⇧⌘L) to browse 6 verified multi-node Graph & .lui snippets—from Bounded Counters to Safe Division Theorems—and insert in 1 click.',
        what: 'Filterable snippet catalog with live .lui previews and undoable multi-node graph insertion.',
        why: 'Accelerates authoring verified ViewModel, UI, FSM, and Theorem patterns with zero wiring errors.',
        how: 'instantiateIdeSnippet() clones nodes with fresh IDs, relative offsets, and pre-wired edges.',
        targetSelector: '[data-nav-tab="snippets"], #panel-navigate',
        placement: 'right',
        shortcut: '⇧⌘L',
        liveAppHint: 'Press ⇧⌘L in your project and click + Insert on any snippet to drop a verified pattern onto your canvas.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="snippets"]' }]
      },
      {
        id: 'org_5_test_nav',
        title: 'Xcode Test Navigator / VS Test Explorer (Alt+⇧+T)',
        body: 'Switch to ✓ Tests to run every Invariant, Proof Rule, Lean 4 Theorem, and Validator across all modules with live Pass/Fail diamonds.',
        what: 'Solution-wide formal proof & invariant test runner with Pass Rate KPIs and Failed Only filtering.',
        why: 'Gives instant red/green test diamond feedback just like Xcode Test Navigator (⌘6) and VS Test Explorer.',
        how: 'runSolutionTestNavigator() evaluates invariants against live ViewModel state and checks theorems for `sorry`.',
        targetSelector: '[data-nav-tab="tests"], #panel-navigate',
        placement: 'right',
        shortcut: 'Alt+Shift+T',
        tryItLabel: 'Run All Tests',
        tryItActions: [{ kind: 'click', selector: '#idewRunAllTestsBtn' }],
        liveAppHint: 'Click ▶ Run All Proofs & Tests whenever you edit an action or invariant to verify 100% Pass Rate.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="tests"]' }]
      },
      {
        id: 'org_6_mcp_parity',
        title: 'Full Rule 11 Agent & MCP Tool Parity (93 Tools)',
        body: 'Organizer Archives, Capability Audits, Code Snippets, and the Test Navigator are all callable by AI agents via `@leanui/mcp-server`.',
        what: 'Typed MCP tools: `leanui_archive_and_capabilities`, `leanui_insert_code_snippet`, and `leanui_run_test_navigator_and_peek`.',
        why: 'Enables autonomous CI release verification, snippet scaffolding, and test execution from any MCP client.',
        how: 'Every tool invokes the exact same `@leanui/core` engine that powers Studio UI.',
        targetSelector: '#panel-navigate, #dockLeft',
        placement: 'right',
        liveAppHint: 'Ask the built-in Studio Agent to insert a verified snippet, run all tests, and cut a release archive.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="tests"]' }]
      }
    ],
    help: {
      summary: 'Delivers Xcode Organizer (Signing & Capabilities Least-Privilege Audit, Versioned Release Archives with Release Notes), Visual Studio Publish Profiles, Verified Code Snippets (⇧⌘L), and Xcode Test Navigator (Alt+Shift+T).',
      whenToUse: 'Use Snippets to scaffold verified patterns fast, Test Navigator to verify all invariants & theorems, and Organizer to audit entitlements & cut signed Release Archives.',
      keyConcepts: [
        { term: 'Signing & Capabilities Audit', detail: '8 platform entitlements audited against real graph nodes for least-privilege compliance.' },
        { term: 'Publish Profiles & Archives', detail: '6 target channels with SHA-verified Release Archives and downloadable .md/.json manifests.' },
        { term: 'Verified Code Snippets', detail: '6 curated multi-node Graph + .lui patterns inserted undoably in one click.' },
        { term: 'Test Navigator Diamonds', detail: 'Executes every invariant, proof rule, theorem, and validator across the Solution with click-to-jump.' }
      ],
      shortcuts: [
        { keys: 'Alt+Shift+O', action: 'Open Organizer (Archives, Capabilities & Publish Profiles)' },
        { keys: '⇧⌘L / Ctrl+Shift+L', action: 'Open Verified Code & Graph Snippets Library' },
        { keys: 'Alt+Shift+T', action: 'Run All Proofs & Invariants in Test Navigator' }
      ],
      proTips: [
        'Use the "Failed Only" toggle in Test Navigator to zero in on violated invariants or unfinished `sorry` proofs.',
        'Download the Release Archive `.archive.json` alongside your CI artifact for a full formal-verification audit trail.'
      ],
      docsPath: 'guide-xcode-vs-ide-workbench.html',
      relatedFeatureIds: ['ide_static_analyzer_and_coverage', 'panel_profiler', 'panel_navigate']
    },
    showcase: [
      { id: 'org_b1', caption: 'Open 📦 Organizer (Alt+Shift+O) to audit Signing & Capabilities', targetSelector: '[data-prof-tab="organizer"], #panel-profiler', durationMs: 2000, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="organizer"]' }] },
      { id: 'org_b2', caption: 'Create a SHA-Verified Release Archive with auto-generated Release Notes', targetSelector: '#idewCreateArchiveBtn, #panel-profiler', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#idewCreateArchiveBtn' }] },
      { id: 'org_b3', caption: 'Open Verified Code & Graph Snippets Library (⇧⌘L)', targetSelector: '[data-nav-tab="snippets"], #panel-navigate', durationMs: 2000, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="snippets"]' }] },
      { id: 'org_b4', caption: 'Switch to ✓ Test Navigator (Alt+Shift+T) and run all Solution proofs', targetSelector: '[data-nav-tab="tests"], #panel-navigate', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-nav-tab="tests"]' }, { kind: 'click', selector: '#idewRunAllTestsBtn' }] },
      { id: 'org_b5', caption: 'Inspect green Pass/Fail test diamonds across every module', targetSelector: '#idewNavBody .idew-list, #panel-navigate', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#idewNavBody .idew-list' }] }
    ]
  },

  /* =========================================================================
   * 8. XCODE OPEN QUICKLY (⇧⌘O) / VISUAL STUDIO GO TO ALL (Ctrl+T) OMNIBOX
   * ========================================================================= */
  {
    id: 'ide_quick_open_omnibox',
    title: 'Quick Open Omnibox (⇧⌘O / Go To All)',
    shortTitle: 'Quick Open (⇧⌘O)',
    tagline: 'Jump instantaneously across Symbols (@), Modules (m:), Snippets (n:), and Tutorials (?) with keyboard navigation and inline Alt+Enter Peek Definition.',
    category: 'workspace',
    difficulty: 'beginner',
    estimatedMinutes: 4,
    order: 31,
    dockPanels: ['navigate'],
    learningPresetKey: 'counter',
    tags: ['quick-open', 'open-quickly', 'go-to-all', 'omnibox', 'fuzzy', 'navigation', 'xcode', 'visual-studio'],
    steps: [
      {
        id: 'qo_1_open',
        title: 'Launch Xcode Open Quickly / VS Go To All',
        body: 'Press ⇧⌘O (macOS), Ctrl+T (Visual Studio), or click ⌘O Quick in the Jump Bar to open the unified fuzzy navigation omnibox.',
        what: 'Keyboard-first fuzzy search dialog spanning every symbol, module, snippet, and tutorial in LeanUI.',
        why: 'Navigates 100+ module Solutions in under a second without reaching for the mouse.',
        how: 'searchQuickOpen() ranks exact, prefix, substring, and subsequence matches deterministically.',
        targetSelector: '#idewJumpQuickOpenBtn, #ideJumpBar',
        placement: 'bottom',
        shortcut: '⇧⌘O / Ctrl+T',
        tryItLabel: 'Open Quick Open Omnibox',
        tryItActions: [{ kind: 'click', selector: '#idewJumpQuickOpenBtn' }],
        liveAppHint: 'Press ⇧⌘O or Ctrl+T anytime in your own Solution to jump straight to any symbol or module.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'click', selector: '#idewJumpQuickOpenBtn' }]
      },
      {
        id: 'qo_2_symbols',
        title: 'Filter Symbols Across All Modules with @ or s:',
        body: 'Prefix your query with @ or click the @ Symbols pill to filter every State, Action, Computed, Invariant, Theorem, and View across the entire Solution.',
        what: 'Solution-wide symbol filtering with λ formal-proof badges and active-module boosting.',
        why: 'Jump straight to any state or invariant definition without remembering which module owns it.',
        how: 'Uses indexSolutionSymbols() across all projects and ranks active-module matches first.',
        targetSelector: '#idewQuickOpenBackdrop, #ideJumpBar',
        placement: 'bottom',
        liveAppHint: 'Type @count or @inv in Quick Open to list matching symbols across every project.',
        prepareActions: [{ kind: 'click', selector: '#idewJumpQuickOpenBtn' }]
      },
      {
        id: 'qo_3_modules',
        title: 'Switch Modules & Projects with m:',
        body: 'Type m: followed by a module or project name (or click m: Modules) to switch editor tabs and record a Jump Bar history entry automatically.',
        what: 'Instant cross-project module switcher inside Quick Open.',
        why: 'Eliminates hunting through deep Solution Explorer trees.',
        how: 'Pressing Enter calls jumpToModuleAndNode() and pushes the visit onto Back/Forward history.',
        targetSelector: '#idewQuickOpenBackdrop, #ideJumpBar',
        placement: 'bottom',
        liveAppHint: 'Use m: to switch between Core, ViewModel, and Screen modules in one keystroke.',
        prepareActions: [{ kind: 'click', selector: '#idewJumpQuickOpenBtn' }]
      },
      {
        id: 'qo_4_snippets',
        title: 'Insert Verified Snippets Directly via n:',
        body: 'Type n: (e.g. n:sdiv or n:bnd) to search verified multi-node Graph & .lui snippets and insert them straight onto your active canvas with Enter.',
        what: 'Direct snippet instantiation without leaving the keyboard.',
        why: 'Drops formally verified State + Action + Invariant patterns onto your graph in two seconds.',
        how: 'Calls instantiateIdeSnippet() with clean non-overlapping coordinates and full undo support.',
        targetSelector: '#idewQuickOpenBackdrop, #ideJumpBar',
        placement: 'bottom',
        liveAppHint: 'Try typing n:bnd in Quick Open to drop a Bounded Counter pattern cleanly.',
        prepareActions: [{ kind: 'click', selector: '#idewJumpQuickOpenBtn' }]
      },
      {
        id: 'qo_5_tutorials',
        title: 'Search All 120 Rule-12 Tutorials with ?',
        body: 'Type ? followed by any topic (e.g. ?peek, ?llvm, ?analyzer) to launch any interactive Guided Visual Tutorial directly from Quick Open.',
        what: 'Instant access to LeanUI’s entire 120-module interactive learning library.',
        why: 'Keeps contextual learning one keystroke away while staying in flow.',
        how: 'Pressing Enter on a tutorial row launches tutorialController.startGuidedTutorial().',
        targetSelector: '#idewQuickOpenBackdrop, #ideJumpBar',
        placement: 'bottom',
        liveAppHint: 'Whenever you forget a workflow, press ⇧⌘O and type ? followed by the feature name.',
        prepareActions: [{ kind: 'click', selector: '#idewJumpQuickOpenBtn' }]
      },
      {
        id: 'qo_6_alt_peek',
        title: 'Peek Any Symbol Inline with Alt+Enter',
        body: 'Highlight any symbol result in Quick Open and press Alt+Enter (or Alt+Click) to open Visual Studio Peek Definition right on top of your current canvas.',
        what: 'Zero-navigation symbol preview directly from Quick Open.',
        why: 'Verify a formula or invariant signature without losing your current canvas pan/zoom.',
        how: 'Invokes openPeekDefinition(nodeId) instead of navigating away.',
        targetSelector: '#idewJumpQuickOpenBtn, #ideJumpBar',
        placement: 'bottom',
        shortcut: 'Alt+Enter',
        liveAppHint: 'Use Alt+Enter on any symbol in Quick Open to inspect its .lui source and wires inline.',
        prepareActions: [{ kind: 'close_dialogs' }]
      }
    ],
    help: {
      summary: 'Unifies Apple Xcode’s Open Quickly (⇧⌘O) and Microsoft Visual Studio’s Go To All (Ctrl+T) into a single keyboard-first fuzzy omnibox covering Symbols, Modules, Verified Snippets, and all 120 Guided Tutorials.',
      whenToUse: 'Use constantly as your primary navigation hub across large Solutions, snippet insertion, and inline symbol peeking.',
      keyConcepts: [
        { term: 'Prefix Filters (@, m:, n:, ?)', detail: 'Scope fuzzy search instantaneously to Symbols (@ or s:), Modules (m:), Snippets (n:), or Tutorials (?).' },
        { term: 'Alt+Enter Peek Integration', detail: 'Opens Visual Studio Peek Definition on the highlighted symbol without changing your canvas viewport.' }
      ],
      shortcuts: [
        { keys: '⇧⌘O / Ctrl+T', action: 'Open Quick Open / Go To All Omnibox' },
        { keys: '↑ / ↓ / Enter', action: 'Select and open highlighted result' },
        { keys: 'Alt+Enter', action: 'Peek Definition for highlighted symbol' }
      ],
      proTips: [
        'Fuzzy subsequence matching works with initials—typing `wb` matches `withinBounds` immediately.',
        'AI agents share identical search semantics via the `leanui_quick_open_search` MCP tool.'
      ],
      docsPath: 'guide-xcode-vs-ide-workbench.html',
      relatedFeatureIds: ['ide_jumpbar_and_peek_definition', 'panel_navigate']
    },
    showcase: [
      { id: 'qo_b1', caption: 'Open Xcode Open Quickly / VS Go To All (⇧⌘O / Ctrl+T) from the Jump Bar', targetSelector: '#idewJumpQuickOpenBtn, #ideJumpBar', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#idewJumpQuickOpenBtn' }] },
      { id: 'qo_b2', caption: 'Filter Solution-wide symbols using the @ Symbols category pill', targetSelector: '#idewQuickOpenFilters', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '[data-qo-cat="symbol"]' }] },
      { id: 'qo_b3', caption: 'Switch to m: Modules to browse every project module in the Solution', targetSelector: '#idewQuickOpenFilters', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '[data-qo-cat="module"]' }] },
      { id: 'qo_b4', caption: 'Filter n: Snippets to insert verified patterns straight from the keyboard', targetSelector: '#idewQuickOpenFilters', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '[data-qo-cat="snippet"]' }] },
      { id: 'qo_b5', caption: 'Close Quick Open cleanly with Esc', targetSelector: '#idewQuickOpenCloseBtn', durationMs: 1500, cursorClick: true, actions: [{ kind: 'click', selector: '#idewQuickOpenCloseBtn' }] }
    ]
  },

  /* =========================================================================
   * 9. WATCH EXPRESSIONS, DATA WATCHPOINTS (LLDB) & EXCEPTION SETTINGS
   * ========================================================================= */
  {
    id: 'ide_watch_watchpoints_and_exceptions',
    title: 'Data Watchpoints, Watch Expressions & Exception Settings',
    shortTitle: 'Watchpoints & Exceptions',
    tagline: 'Pin live ExprEngine Watch Expressions, attach LLDB/VS Data Breakpoints (Watchpoints) on State mutations, and configure Exception & Invariant Break Settings.',
    category: 'debugging_testing',
    difficulty: 'intermediate',
    estimatedMinutes: 5,
    order: 32,
    dockPanels: ['debug'],
    learningPresetKey: 'counter',
    tags: ['watch', 'watchpoints', 'data-breakpoints', 'lldb', 'exceptions', 'debugger', 'xcode', 'visual-studio'],
    steps: [
      {
        id: 'wp_1_open',
        title: 'Open the Debugger Watch & Watchpoints Workbench',
        body: 'Focus the Bottom Dock Debug tab to access Watch Expressions, Data Breakpoints (LLDB Watchpoints), and Visual Studio Exception Settings alongside the Immediate Window REPL.',
        what: 'Complete state-mutation debugging suite integrated directly into LeanUI’s deterministic runtime.',
        why: 'Pinpoints the exact step when a state variable changes unexpectedly or violates a formal invariant.',
        how: 'All watchpoints and exception settings persist cleanly in the `ideWorkbench` state slice.',
        targetSelector: '#panel-debug, #dockBottom',
        placement: 'top',
        liveAppHint: 'Open Debug in your own project to inspect live Watch Expressions and add Data Watchpoints.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'debug' }]
      },
      {
        id: 'wp_2_watch_expr',
        title: 'Pin Live Watch Expressions Across Timeline Frames',
        body: 'Add custom ExprEngine formulas like `maxLimit - count` or `count >= maxLimit` in Watch Expressions to monitor derived values at any step.',
        what: 'Live reactive Watch panel evaluated on every step and timeline scrub.',
        why: 'Eliminates adding temporary computed nodes just to inspect a derived invariant condition.',
        how: 'evaluateWatchExpressions() runs ExprEngine against the active frame and highlights changed values.',
        targetSelector: '#dbgWatchForm, #panel-debug',
        placement: 'top',
        liveAppHint: 'Add a Watch Expression for a key invariant boundary (e.g. `maxLimit - count`) in your app.',
        prepareActions: [{ kind: 'focus_dock', panel: 'debug' }]
      },
      {
        id: 'wp_3_add_watchpoint',
        title: 'Attach an LLDB / Visual Studio Data Watchpoint',
        body: 'Pick any State node in the Data Breakpoints dropdown, optionally enter a condition like `count > 5`, choose Break or Log, and click + Watch.',
        what: 'Hardware-style Data Breakpoint watching any write to a specific State field.',
        why: 'Catches unwanted state mutations regardless of which Action, Input, or REPL command triggered them.',
        how: 'evaluateDataWatchpoints() compares prevState vs nextState and fires whenever the condition holds.',
        targetSelector: '#dbgWatchpointForm, #panel-debug',
        placement: 'top',
        liveAppHint: 'Attach a Break watchpoint on your primary state variable to pause the instant it crosses a threshold.',
        prepareActions: [{ kind: 'focus_dock', panel: 'debug' }]
      },
      {
        id: 'wp_4_hit_counter',
        title: 'Trigger & Inspect Live Watchpoint Hit Counters',
        body: 'Mutate watched state via Live Preview or `:set count = 8` in the Immediate REPL to watch the hit counter increment and debugger pause automatically.',
        what: 'Live hit-count badge (`hits: N`) and captured value readout per watchpoint.',
        why: 'Confirms how many times and with what exact value a state transition occurred.',
        how: 'checkWatchpointsOnTransition() updates hitCount, pauses in Break mode, and logs toast alerts.',
        targetSelector: '#dbgWatchpointList, #panel-debug',
        placement: 'top',
        liveAppHint: 'Test your watchpoint using `:set <state> = <val>` in the Immediate REPL right above.',
        prepareActions: [{ kind: 'focus_dock', panel: 'debug' }]
      },
      {
        id: 'wp_5_exceptions',
        title: 'Configure Visual Studio Exception & Invariant Settings',
        body: 'Toggle Break on Invariant Violation, Expr Eval Error, Guard Blocked, or State Out-of-Bounds to control exactly which anomalies pause execution.',
        what: 'Four granular exception & formal-violation break policies.',
        why: 'Lets you break aggressively on every blocked guard during deep debugging or stay focused only on invariant violations.',
        how: 'Persisted in `exceptionSettings` inside `ideWorkbench` and synced with `state.debug.breakOnViolation`.',
        targetSelector: '#dbgExceptionSettingsBox, #panel-debug',
        placement: 'top',
        liveAppHint: 'Enable "Invariant Violation" and "Expr Eval Error" while building complex actions.',
        prepareActions: [{ kind: 'focus_dock', panel: 'debug' }]
      },
      {
        id: 'wp_6_mcp_parity',
        title: 'Automate Watch & Watchpoint Checks via MCP',
        body: 'AI agents can evaluate Watch Expressions and simulate Data Watchpoint transitions programmatically using `leanui_debug_watch_and_watchpoints`.',
        what: 'Full Rule 11 MCP parity for watch evaluation, watchpoint transition testing, and exception policies.',
        why: 'Allows automated debugging agents to test state transitions and report exact watchpoint triggers.',
        how: 'Exposed in `@leanui/mcp-server` alongside the 96 other LeanUI Studio tools.',
        targetSelector: '#panel-debug, #dockBottom',
        placement: 'top',
        liveAppHint: 'Ask the Studio Agent to evaluate a list of Watch Expressions against your current ViewModel state.',
        prepareActions: [{ kind: 'focus_dock', panel: 'debug' }]
      }
    ],
    help: {
      summary: 'Adds Visual Studio Watch Expressions, Data Breakpoints (Xcode LLDB Watchpoints on State writes with conditional expressions & hit counters), and persistent Exception & Invariant Break Settings to LeanUI’s Debugger.',
      whenToUse: 'Use whenever tracking down which action mutated a State variable, testing threshold conditions, or tuning which formal/runtime failures pause the debugger.',
      keyConcepts: [
        { term: 'Data Breakpoint / Watchpoint', detail: 'Monitors any mutation to a named State field and pauses (Break) or alerts (Log) when an optional condition holds.' },
        { term: 'Exception & Invariant Settings', detail: 'Independent checkboxes for Invariant Violation, Expr Eval Error, Guard Blocked, and State Out-of-Bounds.' }
      ],
      shortcuts: [
        { keys: 'F5 / F10', action: 'Continue / Step Next Node in Execution Path' },
        { keys: 'F9', action: 'Toggle Breakpoint on Selected Node' }
      ],
      proTips: [
        'Use Log mode on a Data Watchpoint to monitor noisy state writes without pausing the UI.',
        'Combine Watch Expressions with Timeline scrubbing to watch derived formulas evolve backward and forward in time.'
      ],
      docsPath: 'guide-xcode-vs-ide-workbench.html',
      relatedFeatureIds: ['ide_debugger_repl_and_view_hierarchy', 'panel_debug']
    },
    showcase: [
      { id: 'wp_b1', caption: 'Open the Debugger panel with Watch Expressions, Watchpoints & Exception Settings', targetSelector: '#panel-debug, #dockBottom', durationMs: 1800, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'debug' }] },
      { id: 'wp_b2', caption: 'Pin derived ExprEngine formulas in Watch Expressions', targetSelector: '#dbgWatchForm, #panel-debug', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#dbgWatchForm' }] },
      { id: 'wp_b3', caption: 'Attach a Data Watchpoint on a State field (Break or Log on mutation)', targetSelector: '#dbgWatchpointForm, #panel-debug', durationMs: 2000, cursorClick: true, actions: [{ kind: 'pulse', selector: '#dbgWatchpointForm' }] },
      { id: 'wp_b4', caption: 'Inspect live Watchpoint hit counts and captured values', targetSelector: '#dbgWatchpointList, #panel-debug', durationMs: 1800, cursorClick: false, actions: [{ kind: 'pulse', selector: '#dbgWatchpointList' }] },
      { id: 'wp_b5', caption: 'Configure persistent Visual Studio Exception & Invariant Settings', targetSelector: '#dbgExceptionSettingsBox, #panel-debug', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#dbgExceptionSettingsBox' }] }
    ]
  },

  /* =========================================================================
   * 10. SOLUTION ARCHITECTURE (.DGML), CRASH TRIAGE & STRUCTURAL GIT CHANGES
   * ========================================================================= */
  {
    id: 'ide_architecture_dgml_and_git_changes',
    title: 'Solution Architecture (.dgml), Diagnostics & Git Changes',
    shortTitle: 'Architecture & Git Changes',
    tagline: 'Visualize Solution module dependencies & Martin coupling (.dgml/Mermaid), triage Crash/Counterexample reports, and review structural Git Changes with per-node Revert & Stash.',
    category: 'workspace',
    difficulty: 'advanced',
    estimatedMinutes: 6,
    order: 33,
    dockPanels: ['profiler', 'navigate'],
    learningPresetKey: 'counter',
    tags: ['architecture', 'dgml', 'coupling', 'layer-validation', 'diagnostics', 'crash', 'git-changes', 'stash', 'diff', 'xcode', 'visual-studio'],
    steps: [
      {
        id: 'arch_1_open',
        title: 'Open Solution Architecture & Dependency Graph (Alt+⇧+D)',
        body: 'Press Alt+Shift+D or click 🏛 Architecture inside Instruments to view a live SVG dependency diagram of every module in your Solution.',
        what: 'Interactive Solution-wide module dependency graph with layer classification (Domain, ViewModel, UI, Infra, Shared).',
        why: 'Prevents architectural spaghetti and circular dependencies as Solutions scale to dozens of modules.',
        how: 'buildSolutionDependencyArchitecture() discovers references, imports, and shared symbols across all projects.',
        targetSelector: '[data-prof-tab="architecture"], #panel-profiler',
        placement: 'top',
        shortcut: 'Alt+Shift+D',
        liveAppHint: 'Click any module box in the SVG diagram to jump straight to that module in your Solution.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="architecture"]' }]
      },
      {
        id: 'arch_2_coupling_dgml',
        title: 'Audit Martin Coupling (Ca, Ce, I) & Export .dgml / Mermaid',
        body: 'Inspect Afferent (Ca), Efferent (Ce), and Instability (I) per module, check ARCH001/ARCH002 layer rules, and export standard Visual Studio .dgml XML or Mermaid.',
        what: 'Quantitative architecture health metrics + zero-friction .dgml and .mmd export.',
        why: 'Shares live verified architecture diagrams directly with Visual Studio teams and technical RFC docs.',
        how: 'Generates valid `http://schemas.microsoft.com/vs/2009/dgml` XML and Mermaid flowchart markup.',
        targetSelector: '#idewExportDgmlBtn, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Export .dgml to inspect your LeanUI Solution architecture directly inside Visual Studio.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="architecture"]' }]
      },
      {
        id: 'arch_3_diagnostics',
        title: 'Xcode Diagnostics & Proof Counterexample Triage',
        body: 'Review symbolicated crash reports, invariant violations, and unfinished `sorry` proofs with stack frames, state snapshots, Jump to Node, and Ask Agent to Fix.',
        what: 'Unified formal counterexample & runtime crash triage feed across the entire Solution.',
        why: 'Turns cryptic runtime failures into clickable node references and 1-click AI root-cause fixes.',
        how: 'collectDiagnosticReports() evaluates every invariant and Lean theorem against live state.',
        targetSelector: '#idewProfBody, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Test a failing state in Immediate REPL (`:set count = 99`) and watch the counterexample report appear here.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="architecture"]' }]
      },
      {
        id: 'arch_4_git_changes',
        title: 'Open Structural Git Changes & Code Review (Alt+⇧+C)',
        body: 'Press Alt+Shift+C or open 🔀 Changes in the Symbols panel to inspect structural graph diffs (+ Added, ~ Modified, - Removed, ⚡ Wire Deltas) against baseline.',
        what: 'Semantic SpecGraph diff viewer with AI-ready Conventional Commit message generation.',
        why: 'Reviewing raw JSON diffs is noisy; structural graph diffs show exact node and wire intent cleanly.',
        how: 'computeStructuralGraphDiff() compares live nodes & wires against your clean module baseline.',
        targetSelector: '[data-nav-tab="changes"], #panel-navigate',
        placement: 'right',
        shortcut: 'Alt+Shift+C',
        liveAppHint: 'Insert a snippet or edit a node in your app and open 🔀 Changes to review the live structural diff.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="changes"]' }]
      },
      {
        id: 'arch_5_revert_node',
        title: 'Revert Individual Nodes or Accept Clean Baseline',
        body: 'Click ↺ on any added, modified, or removed node entry to undo just that node’s change cleanly without rolling back the rest of your work.',
        what: 'Surgical single-node undo (Xcode Discard Change / VS Undo Pending Change).',
        why: 'Lets you keep good graph edits while discarding an experimental node or property tweak.',
        how: 'revertNodeChange() restores the node (and incident baseline wires) undoably.',
        targetSelector: '#idewResetBaseBtn, #panel-navigate',
        placement: 'right',
        liveAppHint: 'Click ✓ Accept Baseline after committing so your working tree returns to 0 changes.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="changes"]' }]
      },
      {
        id: 'arch_6_stash_shelf',
        title: 'Stash & Pop Work-In-Progress Graph Snapshots',
        body: 'Name your current work-in-progress graph and click 📦 Stash to shelve it persistently, then click Pop anytime to restore it cleanly.',
        what: 'Persistent named Git Stash / Visual Studio Shelveset manager for SpecGraphs.',
        why: 'Safely pause an experiment, switch context, and pop your exact graph back later—even across browser reloads.',
        how: 'Persisted inside `graphStashes` in the `ideWorkbench` slice and callable via `leanui_structural_diff_and_stash`.',
        targetSelector: '#idewCreateStashBtn, #panel-navigate',
        placement: 'right',
        tryItLabel: 'Create Graph Stash',
        tryItActions: [{ kind: 'click', selector: '#idewCreateStashBtn' }],
        liveAppHint: 'Stash your current graph before trying a bold refactor so you can Pop it back in one click.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="changes"]' }]
      }
    ],
    help: {
      summary: 'Combines Visual Studio’s Solution Architecture Dependency Graph (.dgml, Martin Coupling Metrics, Layer Boundary Validation), Xcode’s Crash & Proof Counterexample Triage, and Structural Git Changes with per-node Revert & Stash/Pop Shelf.',
      whenToUse: 'Use Architecture to keep multi-module dependencies clean and export .dgml diagrams; use Changes to review edits, generate commit messages, revert individual nodes, or stash WIP graphs.',
      keyConcepts: [
        { term: 'Martin Instability (I = Ce / (Ca + Ce))', detail: 'Measures module stability from 0 (maximally stable core) to 1 (volatile leaf UI) alongside ARCH001/ARCH002 layer rules.' },
        { term: 'Structural Graph Diff & Stash', detail: 'Semantic node/wire diff against baseline with surgical per-node Revert and persistent named Stashes.' }
      ],
      shortcuts: [
        { keys: 'Alt+Shift+D', action: 'Open Solution Architecture (.dgml) & Diagnostics Triage' },
        { keys: 'Alt+Shift+C', action: 'Open Structural Git Changes, Revert & Stash Shelf' }
      ],
      proTips: [
        'Use Copy next to the AI-ready Conventional Commit box to get an instant accurate commit message summarizing node and wire deltas.',
        'AI agents can audit architecture violations and generate `.dgml` or stashes via `leanui_analyze_solution_architecture` and `leanui_structural_diff_and_stash`.'
      ],
      docsPath: 'guide-xcode-vs-ide-workbench.html',
      relatedFeatureIds: ['ide_static_analyzer_and_coverage', 'ide_organizer_snippets_and_tests']
    },
    showcase: [
      { id: 'arch_b1', caption: 'Open 🏛 Architecture (Alt+Shift+D) to inspect the live SVG Solution Dependency Graph', targetSelector: '[data-prof-tab="architecture"], #panel-profiler', durationMs: 2000, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="architecture"]' }] },
      { id: 'arch_b2', caption: 'Inspect Martin Coupling metrics & Visual Studio .dgml / Mermaid export', targetSelector: '#idewExportDgmlBtn, #panel-profiler', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#idewExportDgmlBtn' }] },
      { id: 'arch_b3', caption: 'Review Xcode Diagnostics & Proof Counterexample Triage feed', targetSelector: '#idewProfBody .idew-list, #panel-profiler', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#idewProfBody' }] },
      { id: 'arch_b4', caption: 'Open 🔀 Changes (Alt+Shift+C) to inspect structural graph diffs & Conventional Commits', targetSelector: '[data-nav-tab="changes"], #panel-navigate', durationMs: 2000, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="changes"]' }] },
      { id: 'arch_b5', caption: 'Create a named Graph Stash snapshot in the persistent Stash Shelf', targetSelector: '#idewCreateStashBtn, #panel-navigate', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#idewCreateStashBtn' }] }
    ]
  }
];
