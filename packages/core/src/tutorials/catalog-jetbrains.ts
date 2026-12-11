import type { FeatureTutorialModule } from './types.js';

/**
 * Rule 12 Guided Visual Tutorials, Contextual Help & Automated Showcases
 * for LeanUI's JetBrains Pro IDE Workbench (IntelliJ IDEA / Rider / WebStorm / RustRover):
 * - Structural Search & Replace (SSR), Double-Shift Search Everywhere & Batch Code Cleanup
 * - Refactor This (Ctrl+Alt+T), Safe Delete Usage Audit (Alt+Delete), Inline Computed & Introduce State
 * - Automatic Local History Time Machine & Parameterized Live Templates ($VAR$ / $MAX$)
 * - Built-in JetBrains .http Client, Response Assertions & 1-Click Typed DataSource Generation
 */
export const JETBRAINS_TUTORIALS: readonly FeatureTutorialModule[] = [
  /* =========================================================================
   * 1. STRUCTURAL SEARCH & REPLACE (SSR), DOUBLE-SHIFT & BATCH CODE CLEANUP
   * ========================================================================= */
  {
    id: 'jb_structural_search_and_cleanup',
    title: 'JetBrains Structural Search & Replace (SSR) & Code Cleanup',
    shortTitle: 'JetBrains SSR & Cleanup',
    tagline: 'Search Solution graphs by AST/structural anti-patterns, batch-replace safely, launch Double-Shift Search Everywhere, and run JetBrains Code Cleanup.',
    category: 'workspace',
    difficulty: 'intermediate',
    estimatedMinutes: 5,
    order: 34,
    dockPanels: ['navigate', 'profiler'],
    learningPresetKey: 'counter',
    tags: ['jetbrains', 'intellij', 'rider', 'ssr', 'structural-search', 'double-shift', 'code-cleanup', 'inspections'],
    steps: [
      {
        id: 'jb_ssr_1_open',
        title: 'Open the ⚡ JetBrains Workbench Tab',
        body: 'Switch to ⚡ JetBrains in the Symbols dock panel to access Structural Search & Replace (SSR), Refactor This, Parameterized Live Templates, and Local History.',
        what: 'Dedicated JetBrains engineering hub natively integrated with LeanUI’s verified SpecGraph.',
        why: 'Brings IntelliJ IDEA & Rider’s signature structural refactoring workflows without cluttering the top toolbar.',
        how: 'All SSR templates, refactors, templates, and Local History checkpoints run deterministically on SpecGraph.',
        targetSelector: '[data-nav-tab="jetbrains"], #panel-navigate',
        placement: 'right',
        liveAppHint: 'Open ⚡ JetBrains anytime in your own project to scan for structural anti-patterns across every module.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }]
      },
      {
        id: 'jb_ssr_2_templates',
        title: 'Choose a Structural Search Pattern (AST / Graph)',
        body: 'Pick from 5 built-in structural patterns (Unguarded States, Unguarded Actions, Unlabeled Buttons, Unsafe Division, Unused Computed) or build a Custom Structural Pattern.',
        what: 'Declarative graph-structure search matching topology, missing wires, and expression operators—not just text.',
        why: 'Plain text search cannot find "every State node with 0 guarding Invariants" or "every Button lacking an ariaLabel".',
        how: 'runStructuralSearch() inspects node kinds, incoming/outgoing ports, and ExprEngine expressions Solution-wide.',
        targetSelector: '#jbSsrTplSel, #panel-navigate',
        placement: 'right',
        liveAppHint: 'Select "Unguarded State Nodes" on your own Solution to find any state lacking a Lean 4 invariant.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="ssr"]' }]
      },
      {
        id: 'jb_ssr_3_replace',
        title: 'Execute Atomic Batch Structural Replace',
        body: 'Click ⚡ Batch Replace All to transform every matching node atomically (e.g. populate WCAG ariaLabels or wire Lean 4 safety invariants) with full undo & Local History.',
        what: 'One-click structural transformation across all matches in the active module.',
        why: 'Fixes entire classes of accessibility or formal safety issues in seconds instead of editing node by node.',
        how: 'applyStructuralReplace() clones the graph, applies typed edits, and records a Local History checkpoint automatically.',
        targetSelector: '#jbSsrReplaceBtn, #panel-navigate',
        placement: 'right',
        tryItLabel: 'Run Batch Structural Replace',
        tryItActions: [{ kind: 'click', selector: '#jbSsrReplaceBtn' }],
        liveAppHint: 'Run Batch Replace on Unlabeled Buttons to achieve instant WCAG 2.2 ariaLabel coverage.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="ssr"]' }]
      },
      {
        id: 'jb_ssr_4_double_shift',
        title: 'Iconic JetBrains Double-Shift ("Search Everywhere")',
        body: 'Tap Shift twice quickly anywhere outside an input field to launch the Unified Search Everywhere / Quick Open Omnibox across Symbols, Modules, Snippets, and Tutorials.',
        what: 'Classic IntelliJ/Rider Double-Shift muscle memory mapped directly to LeanUI’s fuzzy omnibox.',
        why: 'Zero re-learning curve for JetBrains engineers switching to formal visual architecture.',
        how: 'Window keyup listener detects clean double-Shift taps (40–340ms) without interfering with typing.',
        targetSelector: '#idewJumpQuickOpenBtn, #ideJumpBar',
        placement: 'bottom',
        shortcut: 'Shift, Shift',
        liveAppHint: 'Tap Shift twice rapidly right now on your workspace to jump to any symbol or module.',
        prepareActions: [{ kind: 'close_dialogs' }]
      },
      {
        id: 'jb_ssr_5_cleanup',
        title: 'Run JetBrains Code Cleanup (Batch Inspection Fix-All)',
        body: 'Open 🌐 HTTP & Cleanup in Instruments (Alt+Shift+H) and click 🧹 Run Code Cleanup to auto-fix all safe formal, A11y, and division inspections at once.',
        what: 'Single-pass automated Code Cleanup showing Before → After Static Quality Score.',
        why: 'Hardens an entire module to release quality before opening a PR or cutting a Release Archive.',
        how: 'runJetBrainsCodeCleanup() combines SSR safety invariants, WCAG labels, and total division guards.',
        targetSelector: '#jbRunCleanupBtn, #panel-profiler',
        placement: 'top',
        shortcut: 'Alt+Shift+H',
        tryItLabel: 'Run Code Cleanup',
        tryItActions: [{ kind: 'click', selector: '#jbRunCleanupBtn' }],
        liveAppHint: 'Run 🧹 Code Cleanup before archiving to maximize your Static Quality Score cleanly.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="http_cleanup"]' }]
      },
      {
        id: 'jb_ssr_6_mcp',
        title: 'Automate SSR & Code Cleanup via MCP (101 Tools)',
        body: 'External AI agents and the built-in Studio Agent can invoke `leanui_jb_structural_search_replace` and `leanui_jb_refactor_and_safe_delete` (`code_cleanup`) directly.',
        what: 'Full Rule 11 agentic parity for structural pattern queries and automated batch refactoring.',
        why: 'Lets autonomous agents enforce architectural invariants across every module deterministically.',
        how: 'Backed by the exact same `@leanui/core` SSR and Cleanup functions powering Studio UI.',
        targetSelector: '#panel-navigate, #dockLeft',
        placement: 'right',
        liveAppHint: 'Ask the Studio Agent to run SSR for unguarded states and batch-attach Lean 4 invariants.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }]
      }
    ],
    help: {
      summary: 'Brings JetBrains Structural Search & Replace (SSR), iconic Double-Shift Search Everywhere, and single-click Batch Code Cleanup natively to LeanUI Solutions.',
      whenToUse: 'Use whenever auditing a Solution for structural anti-patterns (unguarded states, missing ARIA labels, raw division) or performing one-click pre-release cleanup.',
      keyConcepts: [
        { term: 'Structural Search & Replace (SSR)', detail: 'Matches graph topology, wire presence, and expression AST patterns—then transforms all matches atomically.' },
        { term: 'Double-Shift Search Everywhere', detail: 'Tap Shift twice quickly anywhere on the canvas to open the unified fuzzy omnibox.' },
        { term: 'JetBrains Code Cleanup', detail: 'Applies all safe formal proof, WCAG A11y, and total arithmetic auto-fixes in one undoable pass.' }
      ],
      shortcuts: [
        { keys: 'Shift, Shift', action: 'JetBrains Search Everywhere (Quick Open Omnibox)' },
        { keys: 'Alt+Shift+H', action: 'Open JetBrains .http Client & Code Cleanup' }
      ],
      proTips: [
        'Use Custom Structural Pattern to filter by any `NodeKind` + substring name match across every project.',
        'Every SSR Replace and Code Cleanup automatically records a Local History checkpoint so you can revert anytime.'
      ],
      docsPath: 'guide-jetbrains-workbench.html',
      relatedFeatureIds: ['jb_refactor_this_and_safe_delete', 'ide_static_analyzer_and_coverage']
    },
    showcase: [
      { id: 'jb_ssr_b1', caption: 'Open ⚡ JetBrains → 🔎 SSR to search Solution graphs by structural pattern', targetSelector: '[data-nav-tab="jetbrains"], #panel-navigate', durationMs: 1900, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="ssr"]' }] },
      { id: 'jb_ssr_b2', caption: 'Inspect structural matches & click ⚡ Batch Replace All to fix atomically', targetSelector: '#jbSsrReplaceBtn, #panel-navigate', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#jbSsrReplaceBtn' }] },
      { id: 'jb_ssr_b3', caption: 'Open 🌐 HTTP & Cleanup (Alt+Shift+H) to run JetBrains Code Cleanup', targetSelector: '[data-prof-tab="http_cleanup"], #panel-profiler', durationMs: 2000, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="http_cleanup"]' }] },
      { id: 'jb_ssr_b4', caption: 'Execute 🧹 Run Code Cleanup to raise Static Quality Score automatically', targetSelector: '#jbRunCleanupBtn, #panel-profiler', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#jbRunCleanupBtn' }] },
      { id: 'jb_ssr_b5', caption: 'Review Before → After quality score delta and clean badge', targetSelector: '#idewProfBody, #panel-profiler', durationMs: 1800, cursorClick: false, actions: [{ kind: 'pulse', selector: '#idewProfBody' }] }
    ]
  },

  /* =========================================================================
   * 2. REFACTOR THIS (Ctrl+Alt+T), SAFE DELETE (Alt+Del), INLINE & INTRODUCE
   * ========================================================================= */
  {
    id: 'jb_refactor_this_and_safe_delete',
    title: 'JetBrains Refactor This, Safe Delete, Inline & Introduce Variable',
    shortTitle: 'Refactor This & Safe Delete',
    tagline: 'Audit all cross-solution usages with Safe Delete (Alt+Delete), Inline Computed/Predicate nodes (Ctrl+Alt+N), and Introduce typed State Variables (Ctrl+Alt+V).',
    category: 'workspace',
    difficulty: 'intermediate',
    estimatedMinutes: 5,
    order: 35,
    dockPanels: ['navigate'],
    learningPresetKey: 'counter',
    tags: ['jetbrains', 'refactor-this', 'safe-delete', 'inline', 'introduce-variable', 'extract', 'refactoring'],
    steps: [
      {
        id: 'jb_ref_1_open',
        title: 'Launch JetBrains Refactor This / Safe Delete',
        body: 'Press Ctrl+Alt+T (Refactor This) or Alt+Delete (Safe Delete) to open the 🛠 Refactor workbench tailored to your currently selected node.',
        what: 'Unified JetBrains refactoring center combining Safe Delete, Inline, Introduce Variable, Rename, and Extract.',
        why: 'Prevents accidental deletion of referenced state variables and automates tedious graph rewiring.',
        how: 'Inspects the entire Solution for wires, ExprEngine references, and {interpolations} before mutating.',
        targetSelector: '[data-jb-sub="refactor"], #panel-navigate',
        placement: 'right',
        shortcut: 'Ctrl+Alt+T / Alt+Delete',
        liveAppHint: 'Select any node in your app and press Alt+Delete to check if it is truly safe to delete.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'select_node', index: 0 }, { kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="refactor"]' }]
      },
      {
        id: 'jb_ref_2_safe_delete',
        title: 'Review the Cross-Solution Safe Delete Usages Audit',
        body: 'Before deleting a node, Safe Delete lists every incoming wire, outgoing wire, expression reference, and view binding across all modules—click any usage to jump straight to it.',
        what: 'Exact usage inventory with ✓ Safe to Delete (0 usages) vs ⚠ Usages Found warning.',
        why: 'Eliminates broken Lean 4 proofs and dangling expressions caused by blind deletion.',
        how: 'auditSafeDeleteNode() scans all edges and tokenizes every module’s expressions and text bindings.',
        targetSelector: '#jbExecSafeDelBtn, #panel-navigate',
        placement: 'right',
        liveAppHint: 'Click any row in the Safe Delete usage list to inspect every consumer before removing a node.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="refactor"]' }]
      },
      {
        id: 'jb_ref_3_inline',
        title: 'Inline Computed or Predicate Node (Ctrl+Alt+N)',
        body: 'Click ↳ Inline Computed to substitute a Computed or Predicate node’s formula directly into all downstream expressions and remove the redundant intermediate node.',
        what: 'JetBrains Inline Variable/Method refactoring adapted for reactive SpecGraphs.',
        why: 'Simplifies over-fragmented graphs while preserving exact mathematical semantics.',
        how: 'inlineComputedNode() parenthesizes `(${expr})` during substitution to preserve operator precedence.',
        targetSelector: '#jbInlineBtn, #panel-navigate',
        placement: 'right',
        shortcut: 'Ctrl+Alt+N',
        liveAppHint: 'Select an unnecessary intermediate Computed node and click ↳ Inline Computed to simplify your graph.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="refactor"]' }]
      },
      {
        id: 'jb_ref_4_introduce',
        title: 'Introduce Typed State Variable (Ctrl+Alt+V)',
        body: 'Enter a variable name and initial value (e.g. `threshold = 10`) and click + Introduce to extract a magic literal into a dedicated wired State node.',
        what: 'JetBrains Introduce Variable refactoring creating a typed Nat/String StateNode.',
        why: 'Turns hardcoded magic numbers in actions or invariants into live, inspectable, verifiable state.',
        how: 'introduceStateVariable() creates the State, replaces matching numeric literals, and wires `val -> in/check`.',
        targetSelector: '#jbIntroVarBtn, #panel-navigate',
        placement: 'right',
        shortcut: 'Ctrl+Alt+V',
        tryItLabel: 'Introduce State Variable',
        tryItActions: [{ kind: 'click', selector: '#jbIntroVarBtn' }],
        liveAppHint: 'Extract hardcoded bounds like `100` into a named State variable so both UI and Lean 4 share one source of truth.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="refactor"]' }]
      },
      {
        id: 'jb_ref_5_extract_rename',
        title: 'Safe Rename (F2) & Extract Sub-Program (Ctrl+Alt+M)',
        body: 'Use ✎ Safe Rename (F2) for atomic cross-solution renaming or ↗ Extract Sub-Program to encapsulate multi-node selections into reusable sub-programs.',
        what: 'Full JetBrains Refactor This menu covering every major structural refactoring.',
        why: 'Keeps large ViewModel and UI graphs modular, clean, and formally verified.',
        how: 'Every refactoring automatically records a Local History checkpoint and undo stack entry.',
        targetSelector: '#jbExtractSubBtn, #panel-navigate',
        placement: 'right',
        liveAppHint: 'Combine Introduce State + Extract Sub-Program to turn repeated logic into reusable verified components.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="refactor"]' }]
      },
      {
        id: 'jb_ref_6_mcp',
        title: 'AI Agent Parity via `leanui_jb_refactor_and_safe_delete`',
        body: 'AI agents can run Safe Delete audits, inline nodes, introduce variables, and run Code Cleanup through one typed MCP tool.',
        what: 'Complete Rule 11 agentic refactoring API.',
        why: 'Lets agents verify 0 usages before deleting nodes during automated code reviews.',
        how: 'Exposed in `@leanui/mcp-server` as `leanui_jb_refactor_and_safe_delete`.',
        targetSelector: '#panel-navigate, #dockLeft',
        placement: 'right',
        liveAppHint: 'Ask the Studio Agent to audit unused nodes with Safe Delete before deleting anything.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }]
      }
    ],
    help: {
      summary: 'Delivers JetBrains Refactor This (Ctrl+Alt+T), Safe Delete Usages Audit (Alt+Delete), Inline Computed/Predicate (Ctrl+Alt+N), Introduce Typed State Variable (Ctrl+Alt+V), and Extract Sub-Program.',
      whenToUse: 'Use whenever safely deleting nodes, simplifying redundant computed nodes, or extracting magic literals into typed State nodes.',
      keyConcepts: [
        { term: 'Safe Delete Usage Audit', detail: 'Scans wires, ExprEngine formulas, and string bindings across every module before allowing deletion.' },
        { term: 'Inline Computed (Ctrl+Alt+N)', detail: 'Substitutes a computed/predicate expression into consumers safely with parentheses and removes the intermediate node.' },
        { term: 'Introduce State Variable', detail: 'Extracts literals into a dedicated typed StateNode wired cleanly into its target.' }
      ],
      shortcuts: [
        { keys: 'Alt+Delete / Alt+Backspace', action: 'Run Safe Delete Usages Audit on selected node' },
        { keys: 'Ctrl+Alt+T', action: 'Open JetBrains Refactor This panel' }
      ],
      proTips: [
        'Always check the Safe Delete usage list before removing a State node so you never break a Lean 4 theorem.',
        'If a refactor doesn’t match your expectation, either press Cmd/Ctrl+Z or restore from JetBrains Local History.'
      ],
      docsPath: 'guide-jetbrains-workbench.html',
      relatedFeatureIds: ['jb_structural_search_and_cleanup', 'jb_local_history_and_live_templates']
    },
    showcase: [
      { id: 'jb_ref_b1', caption: 'Select a node and open 🛠 Refactor (Ctrl+Alt+T / Alt+Delete)', targetSelector: '[data-jb-sub="refactor"], #panel-navigate', durationMs: 1900, cursorClick: true, actions: [{ kind: 'select_node', index: 0 }, { kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="refactor"]' }] },
      { id: 'jb_ref_b2', caption: 'Inspect the live Safe Delete Cross-Solution Usages Audit', targetSelector: '#jbExecSafeDelBtn, #panel-navigate', durationMs: 2100, cursorClick: false, actions: [{ kind: 'pulse', selector: '#jbExecSafeDelBtn' }] },
      { id: 'jb_ref_b3', caption: 'Introduce a new typed State Variable (Ctrl+Alt+V) with 1 click', targetSelector: '#jbIntroVarBtn, #panel-navigate', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#jbIntroVarBtn' }] },
      { id: 'jb_ref_b4', caption: 'Review Inline Computed & Extract Sub-Program transforms', targetSelector: '#jbInlineBtn, #panel-navigate', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#jbInlineBtn' }] },
      { id: 'jb_ref_b5', caption: 'Verify automatic Local History revision recorded for the refactor', targetSelector: '[data-jb-sub="history"], #panel-navigate', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '[data-jb-sub="history"]' }] }
    ]
  },

  /* =========================================================================
   * 3. LOCAL HISTORY TIME MACHINE & PARAMETERIZED LIVE TEMPLATES ($VAR$)
   * ========================================================================= */
  {
    id: 'jb_local_history_and_live_templates',
    title: 'JetBrains Local History & Parameterized Live Templates',
    shortTitle: 'Local History & Templates',
    tagline: 'Expand interactive $VAR$/$MAX$ Live Templates (`state.inv`, `act.btn`, `thm.omega`) with live .lui previews and travel back via automatic Local History checkpoints.',
    category: 'language_codegen',
    difficulty: 'beginner',
    estimatedMinutes: 5,
    order: 36,
    dockPanels: ['navigate'],
    learningPresetKey: 'counter',
    tags: ['jetbrains', 'local-history', 'time-machine', 'live-templates', 'postfix', 'macros', 'templates'],
    steps: [
      {
        id: 'jb_lt_1_open',
        title: 'Open Parameterized JetBrains Live Templates',
        body: 'Inside ⚡ JetBrains → ⚡ Templates, pick from 5 parameterized templates (`state.inv`, `act.btn`, `state.slider`, `thm.omega`, `fsm.guard`) with interactive `$PARAM$` fields.',
        what: 'Live parameterized subgraph generators with instant `.lui` preview.',
        why: 'Unlike static snippets, Live Templates let you customize variable names, bounds, and labels BEFORE dropping nodes onto the canvas.',
        how: 'previewLiveTemplateLui() substitutes every `$param$` token live as you type.',
        targetSelector: '[data-jb-sub="templates"], #panel-navigate',
        placement: 'right',
        liveAppHint: 'Use `state.inv` whenever you need a brand-new bounded Nat state + clamped action + Lean 4 invariant.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="templates"]' }]
      },
      {
        id: 'jb_lt_2_params',
        title: 'Customize $VAR$ and $MAX$ Parameters Live',
        body: 'Edit `$varName$` (e.g. `shield`) and `$maxVal$` (e.g. `250`) and watch the `.lui` code preview update instantaneously with zero syntax errors.',
        what: 'Live parameter binding table synchronized with generated `.lui` code.',
        why: 'Eliminates post-insert renaming of every node, expression, and invariant.',
        how: 'Ensures unique sanitized Lean 4 identifiers automatically if a name already exists.',
        targetSelector: '#jbLiveTplPreview, #panel-navigate',
        placement: 'right',
        liveAppHint: 'Customize the parameter fields to match your domain vocabulary before expanding.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="templates"]' }]
      },
      {
        id: 'jb_lt_3_expand',
        title: 'Expand the Live Template onto the Canvas',
        body: 'Click ⚡ Expand onto Canvas to instantiate all customized nodes and formal wires (`effect -> mutate`, `val -> check`) with `Verified (0 err)` and zero overlap.',
        what: 'One-click customized subgraph expansion with automatic Local History recording.',
        why: 'Turns 3 minutes of manual wiring into a single 1-second verified expansion.',
        how: 'expandLiveTemplate() uses exact port definitions and places nodes neatly beside existing content.',
        targetSelector: '#jbExpandTplBtn, #panel-navigate',
        placement: 'right',
        tryItLabel: 'Expand Live Template',
        tryItActions: [{ kind: 'click', selector: '#jbExpandTplBtn' }],
        liveAppHint: 'Expand `thm.omega` to drop a ready-to-verify Lean 4 omega theorem node anywhere in your graph.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="templates"]' }]
      },
      {
        id: 'jb_lt_4_history',
        title: 'Open JetBrains Local History Time Machine',
        body: 'Switch to ⏱ History to see every automatic checkpoint recorded after refactors, template expansions, and code cleanups—even without Git commits.',
        what: 'Independent automatic time-machine timeline tracking timestamp, trigger, and structural delta (`+3n 2w`).',
        why: 'Rescues you instantly from bad experiments even across page refreshes.',
        how: 'Persisted inside `localHistory` in the `ideWorkbench` state slice (up to 30 revisions).',
        targetSelector: '[data-jb-sub="history"], #panel-navigate',
        placement: 'right',
        liveAppHint: 'Check ⏱ History whenever you want to compare or roll back an earlier state of your graph.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="history"]' }]
      },
      {
        id: 'jb_lt_5_label_restore',
        title: 'Put Named Labels & 1-Click Restore Any Revision',
        body: 'Type a milestone label (like "Pre-Release Verified") and click + Put Label, or click ↺ on any row to restore your exact graph back to that moment.',
        what: 'JetBrains VCS → Local History → Put Label & Revert workflow.',
        why: 'Creates crystal-clear recovery points before bold architectural changes.',
        how: 'Restoring pushes the current state onto Undo so even a restore is reversible.',
        targetSelector: '#jbAddHistBtn, #panel-navigate',
        placement: 'right',
        tryItLabel: 'Put Local History Label',
        tryItActions: [{ kind: 'click', selector: '#jbAddHistBtn' }],
        liveAppHint: 'Put a Local History Label right before starting a complex refactoring session.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="history"]' }]
      },
      {
        id: 'jb_lt_6_mcp',
        title: 'Agentic Template Expansion & Checkpointing via MCP',
        body: 'AI agents can preview/expand Live Templates and put Local History labels using `leanui_jb_local_history_and_live_templates`.',
        what: 'Full Rule 11 MCP parity for parameterized scaffolding and safe checkpointing.',
        why: 'Agents can record a Local History checkpoint before applying multi-step edits.',
        how: 'Registered among LeanUI’s 101 typed MCP tools.',
        targetSelector: '#panel-navigate, #dockLeft',
        placement: 'right',
        liveAppHint: 'Ask the Studio Agent to expand `state.slider` with custom bounds for your app.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }]
      }
    ],
    help: {
      summary: 'Combines JetBrains Parameterized Live Templates ($VAR$ / $MAX$ interactive expansion with live .lui preview) and JetBrains Local History Time Machine (automatic timestamped checkpoints, labels, and 1-click restore).',
      whenToUse: 'Use Live Templates to scaffold customized verified patterns fast, and Local History to put labels and recover prior graph revisions without needing Git.',
      keyConcepts: [
        { term: 'Parameterized Live Templates', detail: 'Interactive `$VAR$` / `$MAX$` templates (`state.inv`, `act.btn`, `state.slider`, `thm.omega`, `fsm.guard`) with live `.lui` preview.' },
        { term: 'Local History Time Machine', detail: 'Automatic, persisted revision timeline with structural delta summaries (`+3n 2w`), Put Label, and 1-click Restore.' }
      ],
      shortcuts: [
        { keys: '⌘K → Live Templates', action: 'Jump straight to Parameterized Live Templates' },
        { keys: '⌘K → Local History', action: 'Open JetBrains Local History Time Machine' }
      ],
      proTips: [
        'Use `thm.omega` to drop a formally closed Lean 4 theorem node parameterized with your exact upper bound.',
        'Put a Local History Label before testing destructive Safe Delete operations so you can revert in one click.'
      ],
      docsPath: 'guide-jetbrains-workbench.html',
      relatedFeatureIds: ['jb_refactor_this_and_safe_delete', 'ide_organizer_snippets_and_tests']
    },
    showcase: [
      { id: 'jb_lt_b1', caption: 'Open ⚡ JetBrains → ⚡ Templates to customize $VAR$ & $MAX$ Live Templates', targetSelector: '[data-jb-sub="templates"], #panel-navigate', durationMs: 1900, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="templates"]' }] },
      { id: 'jb_lt_b2', caption: 'Preview live .lui code & click ⚡ Expand onto Canvas', targetSelector: '#jbExpandTplBtn, #panel-navigate', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#jbExpandTplBtn' }] },
      { id: 'jb_lt_b3', caption: 'Switch to ⏱ History to inspect the automatic Local History revision', targetSelector: '[data-jb-sub="history"], #panel-navigate', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '[data-jb-sub="history"]' }] },
      { id: 'jb_lt_b4', caption: 'Click + Put Label to mark a named milestone in Local History', targetSelector: '#jbAddHistBtn, #panel-navigate', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '#jbAddHistBtn' }] },
      { id: 'jb_lt_b5', caption: 'Inspect structural deltas and 1-click ↺ Restore controls', targetSelector: '#idewNavBody .idew-list, #panel-navigate', durationMs: 1800, cursorClick: false, actions: [{ kind: 'pulse', selector: '#idewNavBody .idew-list' }] }
    ]
  },

  /* =========================================================================
   * 4. JETBRAINS .HTTP CLIENT, ASSERTIONS & 1-CLICK TYPED DATASOURCE GENERATOR
   * ========================================================================= */
  {
    id: 'jb_http_client_and_datasource_gen',
    title: 'JetBrains .http Client & Typed DataSource Generator',
    shortTitle: 'JetBrains .http Client',
    tagline: 'Author & run JetBrains .http scratch requests with {{env}} variables & response assertions, then generate a typed DataSourceNode directly onto your canvas.',
    category: 'language_codegen',
    difficulty: 'intermediate',
    estimatedMinutes: 5,
    order: 37,
    dockPanels: ['profiler'],
    learningPresetKey: 'counter',
    tags: ['jetbrains', 'http-client', 'rest', 'api', 'scratch', 'datasource', 'schema', 'assertions'],
    steps: [
      {
        id: 'jb_http_1_open',
        title: 'Open the Built-in JetBrains .http Client (Alt+⇧+H)',
        body: 'Press Alt+Shift+H or click 🌐 HTTP & Cleanup in Instruments to open the built-in JetBrains `.http` scratch editor and request runner.',
        what: 'Multi-request `.http` scratch editor supporting `###` separators, `{{baseUrl}}` variables, headers, and JSON bodies.',
        why: 'Test API contracts right inside the IDE alongside your UI graph without switching to external REST tools.',
        how: 'parseJetBrainsHttpFile() parses every `###` request block into clickable ▶ Run triggers.',
        targetSelector: '[data-prof-tab="http_cleanup"], #panel-profiler',
        placement: 'top',
        shortcut: 'Alt+Shift+H',
        liveAppHint: 'Press Alt+Shift+H anytime to draft or test REST endpoints for your current project.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="http_cleanup"]' }]
      },
      {
        id: 'jb_http_2_edit',
        title: 'Edit Standard JetBrains .http Request Syntax',
        body: 'Write `GET`, `POST`, `PUT`, `PATCH`, or `DELETE` requests separated by `### Request Name` with headers and JSON payloads—your scratch script persists automatically.',
        what: 'Persistent `.http` scratchpad stored inside `ideWorkbench.httpScratchScript`.',
        why: 'Matches exact IntelliJ IDEA / Rider / WebStorm `.http` file conventions.',
        how: 'Automatically expands `{{baseUrl}}` environment placeholders before execution.',
        targetSelector: '#jbHttpScriptArea, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Add a `### My Endpoint` block in the textarea to create a new runnable button immediately.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="http_cleanup"]' }]
      },
      {
        id: 'jb_http_3_run',
        title: 'Execute Any Request & Verify Response Assertions',
        body: 'Click any ▶ GET / POST button to execute the request in the deterministic offline-verified simulator and inspect HTTP status, latency, and automated assertion pills.',
        what: 'Live response viewer with 2xx Status, Valid JSON, and Typed Schema assertion checks.',
        why: 'Works 100% deterministically offline with zero CORS blockers while prototyping.',
        how: 'executeJetBrainsHttpRequest() infers exact Lean 4 field types (`Nat`, `Int`, `Bool`, `String`) from JSON values.',
        targetSelector: '[data-jb-run-http], #panel-profiler',
        placement: 'top',
        tryItLabel: 'Execute GET /v1/items',
        tryItActions: [{ kind: 'click', selector: '[data-jb-run-http="req_1"]' }],
        liveAppHint: 'Click ▶ GET Fetch Verified Inventory Items to inspect the live response and inferred columns.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="http_cleanup"]' }, { kind: 'click', selector: '[data-jb-run-http="req_1"]' }]
      },
      {
        id: 'jb_http_4_schema',
        title: 'Inspect Inferred Lean 4 Types & JSON Payload',
        body: 'Review the formatted JSON response and inferred column types (`id:Nat`, `sku:String`, `stock:Nat`, `verified:Bool`) inside the response card.',
        what: 'Automatic JSON-to-Lean4 schema inference engine.',
        why: 'Eliminates manual schema typing when wiring external REST payloads into LeanUI views and tables.',
        how: 'Classifies non-negative integers as `Nat`, signed numbers as `Int`, booleans as `Bool`, and strings as `String`.',
        targetSelector: '#jbHttpResponseCard, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Confirm the inferred schema badge matches every field your UI table or form expects.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="http_cleanup"]' }]
      },
      {
        id: 'jb_http_5_gen_ds',
        title: '1-Click Generate Typed DataSourceNode on Canvas',
        body: 'Click + Generate DataSource Node to turn the live HTTP response directly into a typed `datasource` node populated with its endpoint, inferred schema, and seed rows.',
        what: 'Zero-boilerplate bridge from JetBrains `.http` client straight to LeanUI’s reactive graph.',
        why: 'Connects API prototyping directly into verified data grids, queries, and formal invariants in one click.',
        how: 'generateDataSourceFromHttpResult() creates a clean non-overlapping `datasource` node and records Local History.',
        targetSelector: '#jbGenDsFromHttpBtn, #panel-profiler',
        placement: 'top',
        tryItLabel: 'Generate Typed DataSource',
        tryItActions: [{ kind: 'click', selector: '#jbGenDsFromHttpBtn' }],
        liveAppHint: 'Click + Generate DataSource Node and wire its `rows` port to a DataTable or DataQuery node.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="http_cleanup"]' }]
      },
      {
        id: 'jb_http_6_mcp',
        title: 'Agentic API Prototyping via `leanui_jb_http_client_and_schema`',
        body: 'AI agents can parse `.http` scripts, execute requests, verify assertions, and materialize typed `DataSourceNode`s via MCP.',
        what: 'Complete Rule 11 MCP parity across the entire JetBrains workbench (101 total tools).',
        why: 'Lets agents scaffold end-to-end API-backed verified screens from a single `.http` spec.',
        how: 'Exposed in `@leanui/mcp-server` as `leanui_jb_http_client_and_schema`.',
        targetSelector: '#panel-profiler, #dockBottom',
        placement: 'top',
        liveAppHint: 'Ask the Studio Agent to run a `.http` request and wire the generated DataSource into a live table.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }]
      }
    ],
    help: {
      summary: 'Brings JetBrains’ beloved built-in `.http` Client directly into LeanUI Studio with multi-request parsing, `{{env}}` expansion, automated response assertions, Lean 4 schema inference, and 1-click typed `DataSourceNode` generation.',
      whenToUse: 'Use whenever prototyping REST endpoints, verifying JSON payload contracts, or generating typed DataSource nodes directly onto your canvas.',
      keyConcepts: [
        { term: 'JetBrains .http Scratch Format', detail: 'Separate named requests with `### Name`, declare `METHOD URL`, headers, and JSON body.' },
        { term: 'JSON-to-Lean4 Schema Inference', detail: 'Automatically maps response fields to `Nat`, `Int`, `Bool`, and `String` columns with seed rows.' }
      ],
      shortcuts: [
        { keys: 'Alt+Shift+H', action: 'Open JetBrains .http Client & Code Cleanup' }
      ],
      proTips: [
        'After generating a DataSource node, open 📦 Organizer (Alt+Shift+O) to verify the `network_client` capability audit.',
        'Use `POST` requests with custom JSON bodies to quickly test creation payloads and infer schemas for new entities.'
      ],
      docsPath: 'guide-jetbrains-workbench.html',
      relatedFeatureIds: ['jb_structural_search_and_cleanup', 'ide_organizer_snippets_and_tests']
    },
    showcase: [
      { id: 'jb_http_b1', caption: 'Open 🌐 HTTP & Cleanup (Alt+Shift+H) to edit JetBrains .http scratch requests', targetSelector: '[data-prof-tab="http_cleanup"], #panel-profiler', durationMs: 1900, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="http_cleanup"]' }] },
      { id: 'jb_http_b2', caption: 'Execute ▶ GET Fetch Verified Inventory Items with offline assertions', targetSelector: '[data-jb-run-http="req_1"], #panel-profiler', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-jb-run-http="req_1"]' }] },
      { id: 'jb_http_b3', caption: 'Inspect HTTP 200 OK status, assertion pills & inferred Lean 4 schema', targetSelector: '#jbHttpResponseCard, #panel-profiler', durationMs: 2000, cursorClick: false, actions: [{ kind: 'pulse', selector: '#jbHttpResponseCard' }] },
      { id: 'jb_http_b4', caption: 'Click + Generate DataSource Node to drop a typed DataSource straight onto the canvas', targetSelector: '#jbGenDsFromHttpBtn, #panel-profiler', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#jbGenDsFromHttpBtn' }] },
      { id: 'jb_http_b5', caption: 'Verify the newly created typed DataSourceNode right on the live graph', targetSelector: '#canvasViewport', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#canvasViewport' }] }
    ]
  }
];
