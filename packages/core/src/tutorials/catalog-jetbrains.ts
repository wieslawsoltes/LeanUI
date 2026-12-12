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
  },

  /* =========================================================================
   * 5. JETBRAINS dotTrace CPU, TIMELINE SWIMLANES, FLAME GRAPH & HEAT OVERLAY
   * ========================================================================= */
  {
    id: 'jb_dottrace_performance_profiler',
    title: 'JetBrains dotTrace CPU, Timeline Swimlanes & Flame Graph',
    shortTitle: 'dotTrace Performance',
    tagline: 'Record live runtime spans, inspect 60 FPS Timeline Swimlanes, zoom Interactive SVG Flame Graphs, compare runs, toggle Canvas Perf Heat, and export Speedscope.',
    category: 'debugging_testing',
    difficulty: 'intermediate',
    estimatedMinutes: 6,
    order: 38,
    dockPanels: ['profiler'],
    learningPresetKey: 'counter',
    tags: ['jetbrains', 'dottrace', 'performance', 'flamegraph', 'timeline', 'cpu', 'speedscope', 'heat-overlay', 'profiling'],
    steps: [
      {
        id: 'prof_dt_1_open',
        title: 'Open the JetBrains dotTrace Performance Profiler',
        body: 'Press Alt+Shift+I or click 📊 dotTrace inside Instruments to inspect real-time CPU frame budgets, Timeline Swimlanes, Flame Graphs, and Hot Spots.',
        what: 'Full JetBrains dotTrace & Async Profiler workbench integrated directly with LeanUI’s runtime.',
        why: 'Pinpoints frame-time bottlenecks across GraphEval, ActionDispatch, PreviewDOM, CanvasRender, LeanVerify, and CodeGen.',
        how: 'globalProfilerCollector instruments live refreshAll passes with zero overhead when idle.',
        targetSelector: '[data-prof-tab="instruments"], #panel-profiler',
        placement: 'top',
        shortcut: 'Alt+Shift+I',
        liveAppHint: 'Open 📊 dotTrace on your own app to confirm avg & P95 frame times stay comfortably under 16.67ms (60 FPS).',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="instruments"]' }]
      },
      {
        id: 'prof_dt_2_record_bench',
        title: 'Choose Mode (Timeline / Tracing / Sampling) & Record Live',
        body: 'Select Timeline, Tracing, or Sampling mode, click ● Record Live while clicking your Live Preview, or click ▶ Benchmark to run a deterministic 36-frame stress trace.',
        what: 'Live high-resolution `performance.now()` recording + repeatable multi-frame benchmark runner.',
        why: 'Separates real user interaction latency from deterministic baseline benchmarks.',
        how: 'Records live spans across verifyGraph, renderCodePanels, renderNodes, and PreviewDOM updates.',
        targetSelector: '#dtRecordBtn, #panel-profiler',
        placement: 'top',
        tryItLabel: 'Run 36-Frame Benchmark',
        tryItActions: [{ kind: 'click', selector: '#dtBenchmarkBtn' }],
        liveAppHint: 'Run ▶ Benchmark before and after optimizing a view or computed node to measure exact FPS gains.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="instruments"]' }]
      },
      {
        id: 'prof_dt_3_flamegraph',
        title: 'Inspect Timeline Swimlanes & Interactive SVG Flame Graph',
        body: 'Check the stacked 60 FPS Timeline Swimlanes for janky frames (> 16.67ms) and click any node bar inside the hierarchical SVG Flame Graph to jump straight to that node.',
        what: 'Visual multi-lane CPU timeline + clickable Root → Subsystem → Node Flame Graph.',
        why: 'Reveals immediately which subsystem or individual node dominates total frame execution time.',
        how: 'Hover any flame bar for exact Total ms, Self ms, %, and sample counts; click to focus on canvas.',
        targetSelector: '#dtFlameGraphHost, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Click the widest bar in the Flame Graph to jump straight to your hottest node.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="instruments"]' }]
      },
      {
        id: 'prof_dt_4_calltree_diff',
        title: 'Compare Hot Spots, Top-Down Call Tree & Run Diff',
        body: 'Switch between 🔥 Hot Spots, 🌲 Call Tree, and ⇄ Run Diff to inspect exact Own Time, Total Time, Call Counts, and `+ms / -ms` regressions across benchmarks.',
        what: 'Bottom-up Hot Spots, Top-Down Call Tree, and before/after Run Comparison table.',
        why: 'Catches performance regressions immediately before committing or cutting a Release Archive.',
        how: 'compareDotTraceRuns() diffs every frame and symbol between consecutive recorded runs.',
        targetSelector: '[data-dt-view="calltree"], #panel-profiler',
        placement: 'top',
        liveAppHint: 'Run two benchmarks around a refactor and switch to ⇄ Run Diff to confirm zero CPU regressions.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="instruments"]' }]
      },
      {
        id: 'prof_dt_5_heat_overlay',
        title: 'Toggle Live Canvas Performance Heat Overlay (Alt+⇧+P)',
        body: 'Click 🔥 Perf Heat (or 🔥 Heat in the Jump Bar / Alt+Shift+P) to outline hot & warm nodes directly on the canvas with inline `ms · KB` Rider/dotTrace badges.',
        what: 'Spatial performance heat overlay + inline per-node telemetry pills on the Graph Canvas.',
        why: 'Lets you see hot paths right in the context of your visual architecture.',
        how: 'Applies `.perf-hot` / `.perf-warm` rings and mounts `.idew-node-prof-badge` pills dynamically.',
        targetSelector: '#dtPerfHeatBtn, #panel-profiler',
        placement: 'top',
        shortcut: 'Alt+Shift+P',
        tryItLabel: 'Toggle Perf Heat Overlay',
        tryItActions: [{ kind: 'click', selector: '#dtPerfHeatBtn' }],
        liveAppHint: 'Turn on 🔥 Perf Heat while reviewing a complex graph to spot expensive nodes instantly.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="instruments"]' }]
      },
      {
        id: 'prof_dt_6_speedscope_cli',
        title: 'Export Speedscope JSON, Run CLI `leanui profile` & MCP',
        body: 'Click ⬇ .speedscope to export standard Speedscope JSON, run `leanui profile counter --speedscope out.json` in CI, or call `leanui_profile_dottrace_cpu` via MCP.',
        what: 'Full cross-tool profiling ecosystem across Studio UI, Terminal CLI, Speedscope, and MCP Agents.',
        why: 'Enables automated performance budgets in GitHub Actions and AI-assisted optimization.',
        how: 'Emits standard `$schema: speedscope.app/file-format-schema.json` evented profiles.',
        targetSelector: '#dtExportSpeedscopeBtn, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Export `.speedscope.json` to share interactive flame graphs in PR reviews or open in Speedscope.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="instruments"]' }]
      }
    ],
    help: {
      summary: 'Full JetBrains dotTrace & Async Profiler engine integrated into LeanUI Studio, CLI, and MCP: live recording, 60 FPS Timeline Swimlanes, Interactive SVG Flame Graph, Call Tree, Hot Spots, Run Diff, Canvas Perf Heat Overlay, and Speedscope JSON export.',
      whenToUse: 'Use whenever measuring frame budgets, diagnosing slow views/expressions, comparing performance before/after refactors, or exporting CI flamegraphs.',
      keyConcepts: [
        { term: 'Timeline Swimlanes & 16.67ms Budget', detail: 'Multi-lane frame breakdown across GraphEval, PreviewDOM/CanvasRender, LeanVerify, and GC/CoW.' },
        { term: 'Interactive SVG Flame Graph', detail: 'Hierarchical Root → Subsystem → Node flame graph where clicking any bar focuses that exact node.' },
        { term: 'Canvas Perf Heat Overlay', detail: 'Outlines hot/warm nodes spatially and displays inline `ms · KB` telemetry badges directly on the canvas.' }
      ],
      shortcuts: [
        { keys: 'Alt+Shift+I', action: 'Open JetBrains dotTrace Performance Profiler' },
        { keys: 'Alt+Shift+P', action: 'Cycle Canvas Heat Overlay (Off → Perf → Memory)' }
      ],
      proTips: [
        'Use `leanui profile <preset> --mode cpu --speedscope trace.json` in CI pipelines to fail builds on frame budget regressions.',
        'Click ✨ Optimize to send the #1 dotTrace hotspot directly to the Studio Agent with exact timing and allocation telemetry.'
      ],
      docsPath: 'guide-memory-performance-profiling.html',
      relatedFeatureIds: ['jb_dotmemory_heap_and_leaks', 'panel_profiler']
    },
    showcase: [
      { id: 'prof_dt_b1', caption: 'Open 📊 dotTrace (Alt+Shift+I) to inspect 60 FPS Timeline Swimlanes & KPIs', targetSelector: '[data-prof-tab="instruments"], #panel-profiler', durationMs: 1900, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="instruments"]' }] },
      { id: 'prof_dt_b2', caption: 'Run ▶ Benchmark to capture a fresh 36-frame performance trace', targetSelector: '#dtBenchmarkBtn, #panel-profiler', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '#dtBenchmarkBtn' }] },
      { id: 'prof_dt_b3', caption: 'Inspect the interactive SVG Flame Graph (click any node bar to jump)', targetSelector: '#dtFlameGraphHost, #panel-profiler', durationMs: 2100, cursorClick: false, actions: [{ kind: 'pulse', selector: '#dtFlameGraphHost' }] },
      { id: 'prof_dt_b4', caption: 'Toggle 🔥 Perf Heat to display live inline `ms · KB` badges on canvas nodes', targetSelector: '#dtPerfHeatBtn, #panel-profiler', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#dtPerfHeatBtn' }] },
      { id: 'prof_dt_b5', caption: 'Turn off Perf Heat cleanly after inspecting hot paths', targetSelector: '#dtPerfHeatBtn, #panel-profiler', durationMs: 1600, cursorClick: true, actions: [{ kind: 'click', selector: '#dtPerfHeatBtn' }] }
    ]
  },

  /* =========================================================================
   * 6. JETBRAINS dotMemory HEAP, DOMINATORS, RETENTION PATHS & LEAK INSPECTIONS
   * ========================================================================= */
  {
    id: 'jb_dotmemory_heap_and_leaks',
    title: 'JetBrains dotMemory Heap, Dominators & Leak Inspections',
    shortTitle: 'dotMemory Heap & Leaks',
    tagline: 'Capture heap snapshots, compare New/Survived/Dead objects, inspect Dominator Trees & Shortest Retention Paths to GC Root, and auto-fix MEM001–MEM005 leaks.',
    category: 'debugging_testing',
    difficulty: 'intermediate',
    estimatedMinutes: 6,
    order: 39,
    dockPanels: ['profiler'],
    learningPresetKey: 'counter',
    tags: ['jetbrains', 'dotmemory', 'memory', 'heap', 'dominators', 'retention-path', 'gc', 'cow', 'leaks', 'profiling'],
    steps: [
      {
        id: 'prof_dm_1_open',
        title: 'Open the JetBrains dotMemory Heap Profiler (Alt+⇧+M)',
        body: 'Press Alt+Shift+M or click 🧠 dotMemory inside Instruments to inspect Total Managed Heap, Rule 8 CoW Deduplication %, and GC Generation breakdown (Gen0/Gen1/Gen2/LOH).',
        what: 'Complete JetBrains dotMemory heap analysis workbench for SpecGraphs and live RuntimeState.',
        why: 'Verifies Rule 8 Copy-on-Write memory efficiency and catches unbounded collections or leaked orphan subgraphs early.',
        how: 'captureDotMemorySnapshot() builds a real object retention graph across every module in your Solution.',
        targetSelector: '[data-prof-tab="memory"], #panel-profiler',
        placement: 'top',
        shortcut: 'Alt+Shift+M',
        liveAppHint: 'Press Alt+Shift+M on your own app to audit managed heap size and Rule 8 CoW savings.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="memory"]' }]
      },
      {
        id: 'prof_dm_2_snapshots',
        title: 'Capture & Compare Snapshots (New / Survived / Dead)',
        body: 'Click 📸 Get Snapshot before and after edits (or 🧹 Force GC) to open dotMemory’s Snapshot Comparison showing exact New (+), Survived, and Dead (-) objects and byte deltas.',
        what: 'Object-level heap diffing across every heap category (`StateSlot`, `ViewVNode`, `StyleToken`, `ProofAST`, `DataSourceCache`).',
        why: 'Immediately proves whether an operation leaked retained objects or cleaned them up cleanly.',
        how: 'compareDotMemorySnapshots() tracks object IDs across snapshots and ranks top growing allocations.',
        targetSelector: '#dmGetSnapBtn, #panel-profiler',
        placement: 'top',
        tryItLabel: 'Capture dotMemory Snapshot',
        tryItActions: [{ kind: 'click', selector: '#dmGetSnapBtn' }],
        liveAppHint: 'Capture Snap #1, interact or edit your graph, capture Snap #2, and check New/Survived/Dead deltas.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="memory"]' }]
      },
      {
        id: 'prof_dm_3_dominators',
        title: 'Inspect Dominator Tree (Biggest Retained Objects)',
        body: 'Review the Dominator Tree ranked by Retained Bytes and % of total heap to see which modules, collections, views, or caches dominate memory usage.',
        what: 'Hierarchical Module → Object dominator breakdown with Shallow vs Retained KB.',
        why: 'Shows where optimizing a single dominator frees the largest subtree of retained bytes.',
        how: 'Computes both Shallow Size and dominated Retained Size for every object in the Solution.',
        targetSelector: '#idewProfBody .idew-table, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Click any child row in the Dominator Tree to jump to that node AND trace its GC Root path.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="memory"]' }]
      },
      {
        id: 'prof_dm_4_retention',
        title: 'Trace Shortest Retention Path to GC Root',
        body: 'Click any object in the Dominator Tree to display its exact BFS Shortest Retention Path (`GC Root → Module → Node → Target`) showing why it stays alive in memory.',
        what: 'Exact dotMemory "Shortest Paths to Roots" retention chain.',
        why: 'Answers the #1 memory debugging question: "Why wasn’t this object garbage-collected?"',
        how: 'findShortestRetentionPath() runs upward BFS along `retainedByIds` to `gc_root::solution`.',
        targetSelector: '#dmRetentionPathBox, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Click any suspected leaked node to verify which module or parent wire is keeping it alive.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="memory"]' }]
      },
      {
        id: 'prof_dm_5_inspections_fix',
        title: 'Auto-Fix Leak & Traffic Inspections (MEM001–MEM005)',
        body: 'Review automatic dotMemory inspections (Unbounded Collections, Unshared Styles, Leaked Orphan Nodes, High Fan-Out, Large Payloads) and click Fix to reclaim bytes cleanly.',
        what: '5 automated memory inspections with 1-click undoable Auto-Fixes (`MEM002` CoW StyleToken, `MEM003` Orphan Prune).',
        why: 'Turns memory profiling insights into instant verified heap optimizations.',
        how: 'applyDotMemoryAutoFix() applies the fix and captures a fresh Post-Fix snapshot automatically.',
        targetSelector: '#idewProfBody .idew-list, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Use the MEM002 Fix button to promote duplicate view styles into a shared Rule 8 CoW StyleToken.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="memory"]' }]
      },
      {
        id: 'prof_dm_6_mem_heat_export',
        title: 'Toggle Canvas Memory Heat Overlay & Export `.heapsnapshot`',
        body: 'Click 🧠 Mem Heat to show retained KB badges directly on canvas nodes, click ⬇ .heapsnapshot to export JSON, or call `leanui_profile_dotmemory_heap` via MCP.',
        what: 'Spatial Canvas Memory Pressure overlay + `.heapsnapshot.json` export + full CLI/MCP parity.',
        why: 'Makes heavy memory consumers visually unmistakable right on your architecture diagram.',
        how: 'Applies `.mem-heavy` / `.mem-mod` outlines and `🧠 X.XKB` inline pills across all canvas nodes.',
        targetSelector: '#dmMemHeatBtn, #panel-profiler',
        placement: 'top',
        tryItLabel: 'Toggle Memory Heat Overlay',
        tryItActions: [{ kind: 'click', selector: '#dmMemHeatBtn' }],
        liveAppHint: 'Use `leanui profile <preset> --mode memory --heapsnapshot heap.json` to archive heap snapshots in CI.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="memory"]' }]
      }
    ],
    help: {
      summary: 'Complete JetBrains dotMemory Heap Profiler for LeanUI: GC Generation breakdown, Rule 8 CoW Deduplication %, New/Survived/Dead Snapshot Comparison, Dominator Tree, Shortest Retention Path to GC Root, MEM001–MEM005 Leak Inspections with Auto-Fix, Canvas Memory Heat Overlay, and `.heapsnapshot.json` export.',
      whenToUse: 'Use whenever auditing heap footprint, hunting leaked orphan nodes, verifying Rule 8 CoW prototype sharing, or tracing why an object stays retained.',
      keyConcepts: [
        { term: 'Dominator Tree & Retained Size', detail: 'Shows both Shallow Size and total Retained Size owned by each module and node.' },
        { term: 'Shortest Retention Path to GC Root', detail: 'BFS chain from `gc_root::solution` explaining exactly why a target object remains alive.' },
        { term: 'MEM001–MEM005 Leak Inspections', detail: 'Automatically flags unbounded collections, unshared view styles (auto-fixable), orphan leaks (auto-fixable), high fan-out, and large payloads.' }
      ],
      shortcuts: [
        { keys: 'Alt+Shift+M', action: 'Open JetBrains dotMemory Heap & Leak Profiler' },
        { keys: 'Alt+Shift+P', action: 'Cycle Canvas Heat Overlay (Off → Perf → Memory)' }
      ],
      proTips: [
        'Run `leanui_profile_memory_inspections` with `autoFixRuleId: "MEM002"` via MCP to let AI agents optimize view style sharing automatically.',
        'Take a dotMemory snapshot before and after inserting a new feature to verify zero unexpected LOH allocations.'
      ],
      docsPath: 'guide-memory-performance-profiling.html',
      relatedFeatureIds: ['jb_dottrace_performance_profiler', 'ide_static_analyzer_and_coverage']
    },
    showcase: [
      { id: 'prof_dm_b1', caption: 'Open 🧠 dotMemory (Alt+Shift+M) to inspect Total Managed Heap & Rule 8 CoW savings', targetSelector: '[data-prof-tab="memory"], #panel-profiler', durationMs: 1900, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="memory"]' }] },
      { id: 'prof_dm_b2', caption: 'Capture 📸 Get Snapshot to populate New / Survived / Dead Snapshot Comparison', targetSelector: '#dmGetSnapBtn, #panel-profiler', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '#dmGetSnapBtn' }] },
      { id: 'prof_dm_b3', caption: 'Inspect Dominator Tree & Shortest Retention Path to GC Root', targetSelector: '#dmRetentionPathBox, #panel-profiler', durationMs: 2100, cursorClick: false, actions: [{ kind: 'pulse', selector: '#dmRetentionPathBox' }] },
      { id: 'prof_dm_b4', caption: 'Toggle 🧠 Mem Heat to show retained KB telemetry pills directly on canvas nodes', targetSelector: '#dmMemHeatBtn, #panel-profiler', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#dmMemHeatBtn' }] },
      { id: 'prof_dm_b5', caption: 'Turn off Mem Heat cleanly after inspection', targetSelector: '#dmMemHeatBtn, #panel-profiler', durationMs: 1600, cursorClick: true, actions: [{ kind: 'click', selector: '#dmMemHeatBtn' }] }
    ]
  },

  /* =========================================================================
   * 7. UNIFIED AST REFACTORING WORKBENCH (VISUAL GRAPH <-> .LUI <-> LEAN 4)
   * ========================================================================= */
  {
    id: 'ast_refactoring_workbench',
    title: 'AST Refactoring Engine (Visual Graph, .lui & Lean 4)',
    shortTitle: 'AST Refactoring',
    tagline: 'Execute 22 capture-avoiding AST refactorings across Visual Graph, .lui AST, and Lean 4 Proofs with live Graph / .lui / Lean 4 unified diffs and Canvas Ghost Preview.',
    category: 'language_codegen',
    difficulty: 'intermediate',
    estimatedMinutes: 7,
    order: 40,
    dockPanels: ['navigate', 'proofs'],
    learningPresetKey: 'counter',
    tags: ['refactoring', 'ast', 'lean4', 'lui', 'rename', 'extract-lemma', 'de-morgan', 'preview', 'diff'],
    steps: [
      {
        id: 'ref_ast_1_open',
        title: 'Launch the Unified AST Refactoring Workbench (Ctrl+Alt+T)',
        body: 'Press Ctrl+Alt+T (or click 🛠 AST Refactor in Navigator, the .lui Editor toolbar, or the Proofs panel) to open all 22 AST refactorings grouped across Cross-AST, Visual Graph, .lui AST, and Lean 4 AST.',
        what: 'Unified 22-transform AST refactoring catalog covering Visual Graph, .lui, and Lean 4 simultaneously.',
        why: 'Regex find-and-replace breaks string literals, member properties, comments, and proofs; AST rewriting guarantees capture-avoiding soundness across all 3 representations.',
        how: 'Powered by ExprAst Rewriter, LuiProgramAst, and LeanUI’s recursive-descent Lean 4 AST Parser.',
        targetSelector: '#jbOpenAstRefactorBtn, #panel-navigate',
        placement: 'right',
        tryItLabel: 'Open AST Refactoring Workbench',
        tryItActions: [{ kind: 'click', selector: '#jbOpenAstRefactorBtn' }],
        liveAppHint: 'You can launch AST Refactoring from any stage—Graph, .lui Split, or Proofs—and filter by domain.',
        prepareActions: [
          { kind: 'close_dialogs' },
          { kind: 'focus_dock', panel: 'navigate' },
          { kind: 'click', selector: '[data-nav-tab="jetbrains"]' },
          { kind: 'click', selector: '[data-jb-sub="refactor"]' }
        ]
      },
      {
        id: 'ref_ast_2_preview',
        title: 'Inspect Live Multi-Representation Diffs (Graph + .lui + Lean 4)',
        body: 'Type a new symbol name or parameter and watch Safety Checks, Formal Proof Impact, Atomic Checkable Edits, `.lui` unified `+`/`−` hunks, and Lean 4 AST hunks recompute live before touching a single node.',
        what: 'Transactional dry-run planner (`planRefactoring`) with Myers line-by-line unified diffs.',
        why: 'Lets you verify that every ViewModel field, Action assignment, `{binding}`, `.lui` wire, and Lean 4 theorem updates cleanly BEFORE committing.',
        how: 'Toggle individual edit checkboxes to apply only the exact subset of AST edits you want.',
        targetSelector: '#astRefactorModalBackdrop, #panel-navigate',
        placement: 'top',
        liveAppHint: 'Switch between ⬡ Graph & Edits, λ .lui AST Diff, and ∀ Lean 4 AST Diff inside the modal.',
        prepareActions: [
          { kind: 'focus_dock', panel: 'navigate' },
          { kind: 'click', selector: '[data-nav-tab="jetbrains"]' },
          { kind: 'click', selector: '[data-jb-sub="refactor"]' }
        ]
      },
      {
        id: 'ref_ast_3_ghost',
        title: 'Toggle Canvas Ghost Preview Before Committing',
        body: 'Click 👁 Ghost Preview on Canvas to highlight added (emerald), modified (amber), and removed (crimson) nodes directly on the live Visual Graph before applying.',
        what: 'Live spatial diff overlay on canvas nodes (`+ ADD`, `~ MOD`, `− DEL`).',
        why: 'Gives instant spatial intuition of how a structural refactoring impacts your canvas architecture.',
        how: 'applyRefactorGhostOverlayToDom() maps `SpecGraphDiff.statusByNodeId` directly to live node cards.',
        targetSelector: '#canvasViewport, #panel-navigate',
        placement: 'top',
        liveAppHint: 'Use Ghost Preview before running Extract Sub-Program, Wrap in Container, or Safe Delete.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }]
      },
      {
        id: 'ref_ast_4_lean4',
        title: 'Run Dedicated Lean 4 AST Refactorings',
        body: 'Filter by Lean 4 AST to Promote Invariants to explicit `lean_theorem` nodes, Extract Helper Lemmas from tactic blocks, Generalize constants to typed `(bound : Nat)` binders, Toggle `theorem ↔ lemma`, Convert `tactic ↔ term`, or Harden `sorry`/bare `simp`.',
        what: 'Real Lean 4 lexer, AST parser, and proof-preserving rewriter.',
        why: 'Eliminates repetitive theorem boilerplate and keeps formal proofs modular and sorry-free.',
        how: 'Also available via CLI (`leanui refactor`) and MCP (`leanui_refactor_preview`, `leanui_refactor_apply`, `leanui_refactor_lean4_ast`).',
        targetSelector: '#jbOpenLeanRefactorBtn, #panel-navigate',
        placement: 'right',
        tryItLabel: 'Open Lean 4 AST Refactorings',
        tryItActions: [{ kind: 'click', selector: '#jbOpenLeanRefactorBtn' }],
        liveAppHint: 'Click 🛠 Refactor directly inside the Proofs panel header for 1-click Lean 4 theorem refactorings.',
        prepareActions: [
          { kind: 'focus_dock', panel: 'navigate' },
          { kind: 'click', selector: '[data-nav-tab="jetbrains"]' },
          { kind: 'click', selector: '[data-jb-sub="refactor"]' }
        ]
      },
      {
        id: 'ref_ast_5_lui_lsp',
        title: 'AST Refactorings Inside the .lui Editor & LSP 3.17',
        body: 'Open the `.lui` Code Editor and click 🛠 Refactor to run Canonical Declaration Sorting, Explicit LeanType Inference, Block ↔ Shorthand Conversion, and AST-Safe Rename via LSP 3.17.',
        what: 'Native `.lui` AST transforms exposed both in Studio and `@leanui/lsp-server` (`refactor.rewrite`).',
        why: 'Keeps text-first `.lui` files 100% bidirectionally synchronized with the Visual Graph and Lean 4.',
        how: 'Every applied refactoring records a semantic Undo/Redo transaction automatically.',
        targetSelector: '#jbOpenLuiRefactorBtn, #panel-navigate',
        placement: 'right',
        liveAppHint: 'Use `leanui refactor counter --kind lui_normalize_and_sort_ast` in CI or scripts.',
        prepareActions: [
          { kind: 'focus_dock', panel: 'navigate' },
          { kind: 'click', selector: '[data-nav-tab="jetbrains"]' },
          { kind: 'click', selector: '[data-jb-sub="refactor"]' }
        ]
      },
      {
        id: 'ref_ast_6_mcp_cli',
        title: 'Automate Refactorings via CLI & Rule 11 MCP Tools',
        body: 'Run `leanui refactor <preset> --list` in CI or invoke `leanui_refactor_discover`, `leanui_refactor_preview`, `leanui_refactor_apply`, and `leanui_refactor_lean4_ast` from any MCP agent.',
        what: 'Full CLI + 4 typed MCP tools (108 total) mirroring every Studio AST refactoring.',
        why: 'AI coding agents can inspect formal proof impact and `.lui` / Lean 4 diffs before mutating any workspace graph.',
        how: 'Every MCP apply call returns a structured `UndoRedoTransaction` metadata record.',
        targetSelector: '#panel-navigate, #dockLeft',
        placement: 'right',
        liveAppHint: 'Ask the Studio Agent to run `leanui_refactor_preview` before applying large renames.',
        prepareActions: [{ kind: 'focus_dock', panel: 'navigate' }]
      }
    ],
    help: {
      summary: 'Complete AST Refactoring Engine spanning Visual Graph, `.lui` AST, and Lean 4 AST with 22 verified transforms, capture-avoiding rename, De Morgan negation, algebraic simplification, Lean 4 lemma extraction, live multi-representation unified diffs, checkable atomic edits, and Canvas Ghost Preview.',
      whenToUse: 'Use whenever renaming symbols, extracting computed metrics or helper Lean 4 lemmas, simplifying expressions, normalizing `.lui` AST, or restructuring graph subprograms safely.',
      keyConcepts: [
        { term: 'Capture-Avoiding Cross-AST Rename', detail: 'Updates Graph nodes, ExprAst variables, Action assignments, `{bindings}`, `.lui` AST, and Lean 4 AST while never corrupting strings, comments, or `.property` members.' },
        { term: 'Lean 4 AST Parser & Rewriter', detail: 'Parses Lean 4 imports, declarations, binders, and tactic scripts to extract helper lemmas, generalize parameters, toggle theorem/lemma, convert proof modes, and harden tactics.' },
        { term: 'Transactional Dry-Run Preview', detail: 'Computes Graph diff, `.lui` Myers diff, Lean 4 Myers diff, safety audit, and formal proof impact before mutating workspace state.' }
      ],
      shortcuts: [
        { keys: 'Ctrl+Alt+T', action: 'Open AST Refactoring Workbench & Live Diff Preview' },
        { keys: 'Ctrl+Alt+Z', action: 'Open Transactional Undo / Redo Timeline Preview' }
      ],
      proTips: [
        'Use `leanui_refactor_preview` and `leanui_refactor_apply` via MCP so AI agents always audit formal proof impact before applying structural edits.',
        'Check individual edit checkboxes in the preview dialog to cherry-pick exact AST changes.'
      ],
      docsPath: 'guide-ast-refactoring-and-undo-preview.html',
      relatedFeatureIds: ['undo_redo_preview_timeline', 'jb_local_history_and_live_templates']
    },
    showcase: [
      { id: 'ref_ast_b1', caption: 'Open Unified AST Refactoring Workbench (Ctrl+Alt+T)', targetSelector: '#jbOpenAstRefactorBtn, #panel-navigate', durationMs: 2000, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'navigate' }, { kind: 'click', selector: '[data-nav-tab="jetbrains"]' }, { kind: 'click', selector: '[data-jb-sub="refactor"]' }, { kind: 'click', selector: '#jbOpenAstRefactorBtn' }] },
      { id: 'ref_ast_b2', caption: 'Inspect live .lui AST unified diff (+ / − hunks)', targetSelector: '[data-ref-tab="lui"], #astRefactorModalBackdrop', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-ref-tab="lui"]' }] },
      { id: 'ref_ast_b3', caption: 'Inspect live Lean 4 AST unified diff (ViewModel & Invariants)', targetSelector: '[data-ref-tab="lean4"], #astRefactorModalBackdrop', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-ref-tab="lean4"]' }] },
      { id: 'ref_ast_b4', caption: 'Toggle Canvas Ghost Preview to highlight affected nodes live', targetSelector: '#refGhostToggleBtn, #astRefactorModalBackdrop', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#refGhostToggleBtn' }] },
      { id: 'ref_ast_b5', caption: 'Apply refactoring atomically as a labeled Undoable transaction', targetSelector: '#refApplyBtn, #astRefactorModalBackdrop', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#refApplyBtn' }] }
    ]
  },

  /* =========================================================================
   * 8. TRANSACTIONAL UNDO / REDO TIMELINE & MULTI-REPRESENTATION PREVIEW
   * ========================================================================= */
  {
    id: 'undo_redo_preview_timeline',
    title: 'Transactional Undo / Redo Timeline & Diff Preview',
    shortTitle: 'Undo/Redo Preview',
    tagline: 'Preview exact Graph, .lui, and Lean 4 diffs plus live Canvas Ghost highlights for every past Undo and future Redo state before jumping N steps.',
    category: 'debugging_testing',
    difficulty: 'beginner',
    estimatedMinutes: 5,
    order: 41,
    dockPanels: ['navigate'],
    learningPresetKey: 'counter',
    tags: ['undo', 'redo', 'preview', 'timeline', 'diff', 'history', 'transactions', 'rollback'],
    steps: [
      {
        id: 'ur_prev_1_open',
        title: 'Open Undo / Redo Timeline Preview (▾ or Ctrl+Alt+Z)',
        body: 'Click the compact ▾ button right next to ↶ ↷ in the top bar (or press Ctrl+Alt+Z) to inspect your full Undo Stack (Past), HEAD, and Redo Stack (Future) with semantic transaction labels.',
        what: 'Visual multi-step Undo/Redo transaction explorer with zero toolbar clutter.',
        why: 'Blindly mashing Ctrl+Z loses track of what each step changed; the Timeline Preview lets you see every labeled edit and jump N steps safely.',
        how: 'Every AST refactoring and graph edit pushes a labeled `GraphSnapshotMeta` record onto `state.history`.',
        targetSelector: '#historyPreviewBtn, #undoBtn',
        placement: 'bottom',
        tryItLabel: 'Open Undo/Redo Timeline Preview',
        tryItActions: [{ kind: 'click', selector: '#historyPreviewBtn' }],
        liveAppHint: 'Press Ctrl+Alt+Z at any moment to compare HEAD against any prior or undone state.',
        prepareActions: [{ kind: 'close_dialogs' }]
      },
      {
        id: 'ur_prev_2_diff',
        title: 'Inspect Graph, .lui & Lean 4 Diffs Before Jumping',
        body: 'Select any Undo or Redo row to preview the exact node/wire delta, `.lui` line diff, and Lean 4 proof diff between HEAD and that checkpoint—with live Canvas Ghost highlights.',
        what: 'Live `previewUndoRedoStep()` diff across all three LeanUI representations.',
        why: 'Guarantees you never accidentally revert an important Lean 4 invariant or UI edit.',
        how: 'Switch freely between ⬡ Graph, λ .lui, and ∀ Lean 4 diff tabs inside the preview popover.',
        targetSelector: '#undoRedoPreviewPopover, #historyPreviewBtn',
        placement: 'bottom',
        liveAppHint: 'Look at the `+ / −` line counters on the `.lui` and `Lean 4` tabs to spot proof-affecting steps instantly.',
        prepareActions: [{ kind: 'click', selector: '#historyPreviewBtn' }]
      },
      {
        id: 'ur_prev_3_ghost',
        title: 'Inspect Live Canvas Ghost Highlights on Target Checkpoint',
        body: 'While previewing any Undo or Redo checkpoint, LeanUI overlays amber (`~ MOD`), emerald (`+ ADD`), and crimson (`− DEL`) badges directly on the visual canvas nodes.',
        what: 'Real-time spatial preview of node additions, modifications, and removals.',
        why: 'Lets you verify visual layout and dataflow consequences before restoring a historical snapshot.',
        how: 'Automatically clears all ghost badges when you close the popover or commit the jump.',
        targetSelector: '#canvasViewport, #undoRedoPreviewPopover',
        placement: 'bottom',
        liveAppHint: 'Click different checkpoints in the left timeline to animate the spatial diff live on the canvas.',
        prepareActions: [{ kind: 'click', selector: '#historyPreviewBtn' }]
      },
      {
        id: 'ur_prev_4_jump',
        title: 'Jump N Steps Backward or Forward in One Atomic Click',
        body: 'Click ↶ Undo N Step(s) or ↷ Redo N Step(s) to jump straight to your chosen checkpoint while preserving the entire opposite stack so you can jump right back if needed.',
        what: 'Atomic multi-step transactional time-travel (`jumpHistory`).',
        why: 'Moves effortlessly across multiple edits without losing intermediate history.',
        how: 'Every intermediate snapshot is preserved cleanly on the Redo/Undo stack with its original label.',
        targetSelector: '#undoJumpApplyBtn, #undoRedoPreviewPopover',
        placement: 'bottom',
        liveAppHint: 'Combine with JetBrains Local History Labels for long-term named milestones across sessions.',
        prepareActions: [{ kind: 'click', selector: '#historyPreviewBtn' }]
      },
      {
        id: 'ur_prev_5_labels',
        title: 'Track Semantic Labels & Domain Badges Across Edits',
        body: 'Every AST refactoring stamps its exact summary, category, and domain (`cross`, `graph`, `lui`, `lean4`) onto the snapshot so standard `Cmd/Ctrl+Z` toasts also tell you precisely what changed.',
        what: 'Human-readable labeled transaction history integrated with standard Undo/Redo shortcuts.',
        why: 'Eliminates guesswork when rapidly iterating across visual canvas, `.lui` code, and Lean 4 proofs.',
        how: 'Stored in `GraphSnapshot.meta` with full backward compatibility.',
        targetSelector: '#undoBtn, #redoBtn',
        placement: 'bottom',
        liveAppHint: 'Watch the semantic toast notification whenever you press `Cmd/Ctrl+Z` or `Cmd/Ctrl+Shift+Z`.',
        prepareActions: [{ kind: 'close_dialogs' }]
      },
      {
        id: 'ur_prev_6_refactor_bridge',
        title: 'Jump Directly Between Undo/Redo Preview and AST Refactoring',
        body: 'Click 🛠 AST Refactor… inside the Timeline Preview header to start a new refactoring immediately after rolling back to any clean baseline.',
        what: 'Tight iterative loop between Transactional Undo/Redo Preview and the 22-transform AST Refactoring Workbench.',
        why: 'Encourages fearless architectural exploration with mathematically verified safety nets.',
        how: 'Backed by `previewUndoRedoStep` in `@leanui/core`.',
        targetSelector: '#urOpenRefactorBtn, #undoRedoPreviewPopover',
        placement: 'bottom',
        liveAppHint: 'Try rolling back, trying an alternative Lean 4 lemma extraction, and comparing both diffs.',
        prepareActions: [{ kind: 'click', selector: '#historyPreviewBtn' }]
      }
    ],
    help: {
      summary: 'Interactive Transactional Undo/Redo Preview System displaying semantic transaction labels, Graph structural deltas, `.lui` unified diffs, Lean 4 proof diffs, and live Canvas Ghost overlays before jumping N steps backward or forward.',
      whenToUse: 'Use whenever reviewing a sequence of refactorings, checking what an Undo/Redo will change in `.lui` or Lean 4, or jumping multiple steps in one click.',
      keyConcepts: [
        { term: 'Semantic Transaction Labels', detail: 'Every AST refactoring records its human-readable summary, category, and domain (`graph`, `lui`, `lean4`, `cross`).' },
        { term: 'Multi-Representation Preview', detail: 'Preview Graph, `.lui`, and Lean 4 unified diffs side-by-side before reverting or redoing.' },
        { term: 'Atomic N-Step Jump', detail: 'Jump directly to any past or future state while preserving every intermediate checkpoint on the opposite stack.' }
      ],
      shortcuts: [
        { keys: 'Ctrl+Alt+Z', action: 'Toggle Undo / Redo Timeline & Live Diff Preview' },
        { keys: 'Cmd/Ctrl+Z', action: 'Undo 1 Step with Semantic Toast' },
        { keys: 'Cmd/Ctrl+Shift+Z', action: 'Redo 1 Step with Semantic Toast' }
      ],
      proTips: [
        'Use Canvas Ghost Preview inside the Undo/Redo Popover to see visually which nodes will revert before clicking Undo.',
        'Switch to the ∀ Lean 4 diff tab inside Undo/Redo Preview to verify whether rolling back restores or removes a formal theorem.'
      ],
      docsPath: 'guide-ast-refactoring-and-undo-preview.html',
      relatedFeatureIds: ['ast_refactoring_workbench', 'jb_local_history_and_live_templates']
    },
    showcase: [
      { id: 'ur_prev_b1', caption: 'Open Undo / Redo Timeline Preview (Ctrl+Alt+Z / topbar ▾)', targetSelector: '#historyPreviewBtn', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '#historyPreviewBtn' }] },
      { id: 'ur_prev_b2', caption: 'Inspect live .lui unified diff for any historical checkpoint', targetSelector: '[data-ur-tab="lui"], #undoRedoPreviewPopover', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '[data-ur-tab="lui"]' }] },
      { id: 'ur_prev_b3', caption: 'Switch to ∀ Lean 4 diff tab to inspect proof deltas', targetSelector: '[data-ur-tab="lean4"], #undoRedoPreviewPopover', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '[data-ur-tab="lean4"]' }] },
      { id: 'ur_prev_b4', caption: 'Inspect Graph delta cards and Canvas Ghost highlights', targetSelector: '[data-ur-tab="graph"], #undoRedoPreviewPopover', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '[data-ur-tab="graph"]' }] },
      { id: 'ur_prev_b5', caption: 'Close popover cleanly', targetSelector: '#urCloseBtn', durationMs: 1400, cursorClick: true, actions: [{ kind: 'click', selector: '#urCloseBtn' }] }
    ]
  },

  /* =========================================================================
   * 9. IN-BROWSER LLVM-LIKE NATIVE BINARY COMPILER (LINUX, WINDOWS, MACOS)
   * ========================================================================= */
  {
    id: 'native_browser_llvm_compiler',
    title: 'In-Browser LLVM Native Binary Compiler (Linux, Windows & macOS)',
    shortTitle: 'Native LLVM Compiler',
    tagline: 'Compile LeanUI graphs 100% client-side in the browser into real x86-64 & AArch64 machine code linked into ELF64, PE32+ (.exe), Mach-O 64 & Universal Fat binaries with live CPU emulator verification.',
    category: 'language_codegen',
    difficulty: 'advanced',
    estimatedMinutes: 8,
    order: 42,
    dockPanels: ['profiler'],
    learningPresetKey: 'counter',
    tags: ['llvm', 'native', 'compiler', 'elf64', 'pe32', 'mach-o', 'x86_64', 'aarch64', 'arm64', 'emulator'],
    steps: [
      {
        id: 'nc_desk_1_open',
        title: 'Open the In-Browser LLVM Native Compiler (Alt+Shift+B)',
        body: 'Press Alt+Shift+B (or click ⚡ Native inside the bottom Instruments/Build dock) to open LeanUI’s zero-server native cross-compiler targeting Linux, Windows, macOS, Android, and iOS.',
        what: 'End-to-end LLVM-like compiler pipeline (SSA IR → Optimizer → Linear-Scan RegAlloc → Hardware Assembler → Linker → CPU Emulator) running 100% in your browser.',
        why: 'Zero cloud builders, zero local toolchains required — generate verifiable native machine code and download real executables instantly.',
        how: 'Powered by `@leanui/core` pure-TypeScript x86-64 & AArch64 encoders and spec-compliant binary linkers.',
        targetSelector: '[data-prof-tab="native"], #panel-profiler',
        placement: 'top',
        tryItLabel: 'Open Native Compiler',
        tryItActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }],
        liveAppHint: 'Switch between any of the 9 native target triples (`linux-x64`, `windows-x64`, `macos-universal`, etc.) in milliseconds.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }]
      },
      {
        id: 'nc_desk_2_target_opt',
        title: 'Choose Target Triple & LLVM Optimization Level (-O0 .. -O3)',
        body: 'Select a target triple (e.g. `universal-apple-darwin`, `x86_64-unknown-linux-gnu`, or `x86_64-pc-windows-msvc`) and optimization level `-O0`..`-O3` to trigger Constant Folding, Algebraic Simplification, and Dead Code Elimination.',
        what: 'Real middle-end SSA optimization pipeline with before/after instruction count metrics.',
        why: 'Lets you inspect how `-O2`/`-O3` folds constants and eliminates redundant SSA operations before hardware assembly.',
        how: 'lowerSpecGraphToSsaModule() lowers ViewModel state, actions, and invariants into typed `@leanui_init`, `@leanui_action_*`, and `@leanui_check_invariant` functions.',
        targetSelector: '#ncTargetSelect, #ncOptSelect',
        placement: 'top',
        liveAppHint: 'Compare `-O0` vs `-O3` in the λ LLVM SSA IR tab to see exact constant folding savings.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }]
      },
      {
        id: 'nc_desk_3_disasm',
        title: 'Inspect Real x86-64 & AArch64 Disassembly & Machine Bytes',
        body: 'In the ⚙ Disassembly tab, inspect every emitted virtual address, raw machine-code byte sequence, hardware opcode (`movz`, `csel`, `ldr`, `str`, `cmovg`, `syscall`), and function symbol.',
        what: 'Two-pass hardware assemblers with exact PC-relative `call`/`bl` branch resolution.',
        why: 'Guarantees transparency from high-level LeanUI nodes all the way down to individual CPU opcodes.',
        how: 'assembleSsaModuleToX86_64() and assembleSsaModuleToAArch64() emit genuine Intel/ARMv8-A instruction encodings.',
        targetSelector: '[data-nc-tab="disasm"], #panel-profiler',
        placement: 'top',
        liveAppHint: 'Notice how `Math.min` compiles into branchless hardware `cmovg` (x86-64) or `csel` (AArch64)!',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }, { kind: 'click', selector: '[data-nc-tab="disasm"]' }]
      },
      {
        id: 'nc_desk_4_headers',
        title: 'Audit Binary Headers, Sections, Imports & Code Signatures',
        body: 'Switch to 📦 Headers & Sections to verify ELF64 program/section headers, Windows PE32+ `KERNEL32.dll` IAT imports, or macOS Mach-O 64 `LC_MAIN` + ad-hoc SHA-256 `LC_CODE_SIGNATURE` SuperBlobs.',
        what: 'OS-verified executable containers recognized directly by `file`, `otool -hvL`, and `lipo -info`.',
        why: 'Ensures generated binaries conform to real ABI and loader specifications on every desktop & server OS.',
        how: 'Every macOS/iOS Mach-O binary is ad-hoc signed in-browser with 4 KB page SHA-256 CodeDirectory slots.',
        targetSelector: '[data-nc-tab="headers"], #panel-profiler',
        placement: 'top',
        tryItLabel: 'Inspect Binary Headers',
        tryItActions: [{ kind: 'click', selector: '[data-nc-tab="headers"]' }],
        liveAppHint: 'Check the SHA-256 digest and Hex Dump tab (`🔢 Hex Dump`) to verify magic bytes (`7f 45 4c 46`, `4d 5a`, `cf fa ed fe`, `ca fe ba be`).',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }, { kind: 'click', selector: '[data-nc-tab="headers"]' }]
      },
      {
        id: 'nc_desk_5_emulator',
        title: 'Verify Bit-Exact Execution in the In-Browser CPU Emulator',
        body: 'Open ▶ CPU Emulator to watch LeanUI fetch and execute the ACTUAL emitted x86-64 or AArch64 machine-code bytes in sandboxed 64-bit virtual RAM, inspecting ViewModel memory slots before/after `step` and final hardware registers.',
        what: 'Live x86-64 & AArch64 machine-code decoder verifying `matchesSpecEvaluator: true` and `invariantHeld: true`.',
        why: 'Proves that the compiled binary bytes behave bit-for-bit identically to your formally verified LeanUI SpecGraph.',
        how: 'emulateNativeBinary() runs `leanui_init` → first action → `leanui_check_invariant` directly from `.text` bytes.',
        targetSelector: '[data-nc-tab="emulator"], #panel-profiler',
        placement: 'top',
        tryItLabel: 'View CPU Emulator Verification',
        tryItActions: [{ kind: 'click', selector: '[data-nc-tab="emulator"]' }],
        liveAppHint: 'Check the green `✓ BIT-EXACT SPEC MATCH` pill confirming native RAM matches the SpecGraph evaluator.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }, { kind: 'click', selector: '[data-nc-tab="emulator"]' }]
      },
      {
        id: 'nc_desk_6_matrix',
        title: 'Run 1-Click All-5-Platform Matrix Build & Download Release ZIP',
        body: 'Click 🚀 Build All 5 Platforms to compile Linux x64/ARM64, Windows x64, macOS Universal Fat, Android `.apk`, and iOS `.ipa` simultaneously and download either individual binaries or a single SHA256-manifested release `.zip`.',
        what: 'Multi-platform release matrix builder + CLI (`leanui native-build`) & MCP (`leanui_native_build_matrix`).',
        why: 'Produces a complete cross-platform binary release straight from the browser in under 150ms.',
        how: 'compileGraphToAllPlatforms() packages every binary alongside `SHA256SUMS.txt` using pure-TS PKZIP.',
        targetSelector: '#ncBuildAllBtn, #panel-profiler',
        placement: 'top',
        tryItLabel: 'Build All 5 Platforms',
        tryItActions: [{ kind: 'click', selector: '#ncBuildAllBtn' }],
        liveAppHint: 'Use `leanui native-build counter --target all --out dist/native` to generate the exact same matrix from CI.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }]
      }
    ],
    help: {
      summary: 'Complete pure-TypeScript in-browser LLVM-like native binary compiler lowering LeanUI SpecGraphs to LLVM SSA IR, optimized x86-64 & AArch64 machine code, ELF64 (Linux), PE32+ (Windows), Mach-O 64 & Universal Fat (macOS), Android `.apk`, and iOS `.ipa` with live in-browser CPU emulator verification.',
      whenToUse: 'Use whenever compiling a verified LeanUI application to standalone native executables or auditing hardware disassembly, binary headers, and CPU execution equivalence directly in the browser.',
      keyConcepts: [
        { term: 'SSA IR → Linear-Scan RegAlloc → Hardware ISA', detail: 'Lowers State, Actions, and Invariants into optimized SSA IR, allocates physical registers, and encodes genuine x86-64 & AArch64 opcodes.' },
        { term: 'Spec-Compliant Linkers & Ad-Hoc Signing', detail: 'Emits ELF64, PE32+ with KERNEL32 IAT, Mach-O 64 with SHA-256 CodeDirectory, and Universal Fat (`0xCAFEBABE`) binaries verified by real OS tools.' },
        { term: 'In-Browser CPU Emulator', detail: 'Decodes and executes the actual emitted `.text` bytes in virtual 64-bit RAM to prove bit-exact equivalence with SpecGraph.' }
      ],
      shortcuts: [
        { keys: 'Alt+Shift+B', action: 'Open In-Browser LLVM Native Binary Compiler' }
      ],
      proTips: [
        'Use `leanui_native_compile` and `leanui_native_build_matrix` via MCP (111 total tools) to compile and CPU-verify binaries from AI workflows.',
        'Run `otool -hvL` or `lipo -info` on downloaded macOS Universal binaries to inspect both signed ARM64 and x86_64 slices.'
      ],
      docsPath: 'guide-in-browser-native-compiler.html',
      relatedFeatureIds: ['native_mobile_apk_ipa_packaging', 'ast_refactoring_workbench']
    },
    showcase: [
      { id: 'nc_desk_b1', caption: 'Open ⚡ Native LLVM Binary Compiler (Alt+Shift+B)', targetSelector: '[data-prof-tab="native"], #panel-profiler', durationMs: 1900, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }] },
      { id: 'nc_desk_b2', caption: 'Inspect real x86-64 / AArch64 hardware disassembly & machine bytes', targetSelector: '[data-nc-tab="disasm"], #panel-profiler', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-nc-tab="disasm"]' }] },
      { id: 'nc_desk_b3', caption: 'Inspect Binary Headers, Segments & Ad-Hoc SHA-256 Code Signature', targetSelector: '[data-nc-tab="headers"], #panel-profiler', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '[data-nc-tab="headers"]' }] },
      { id: 'nc_desk_b4', caption: 'Verify bit-exact execution in the In-Browser CPU Emulator', targetSelector: '[data-nc-tab="emulator"], #panel-profiler', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '[data-nc-tab="emulator"]' }] },
      { id: 'nc_desk_b5', caption: 'Run 🚀 Build All 5 Platforms for Linux, Windows, macOS, Android & iOS', targetSelector: '#ncBuildAllBtn, #panel-profiler', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '#ncBuildAllBtn' }] }
    ]
  },

  /* =========================================================================
   * 10. MOBILE NATIVE PACKAGING IN THE BROWSER (ANDROID .APK & IOS .IPA)
   * ========================================================================= */
  {
    id: 'native_mobile_apk_ipa_packaging',
    title: 'In-Browser Mobile Native Packaging (Android .apk & iOS .ipa)',
    shortTitle: 'Android .apk & iOS .ipa',
    tagline: 'Compile multi-ABI Android .apk bundles (arm64-v8a + x86_64 ELF64 .so + DEX 035) and signed iOS .ipa app bundles (ARM64 Mach-O + Info.plist) 100% client-side.',
    category: 'language_codegen',
    difficulty: 'intermediate',
    estimatedMinutes: 6,
    order: 43,
    dockPanels: ['profiler'],
    learningPresetKey: 'counter',
    tags: ['android', 'apk', 'ios', 'ipa', 'mobile', 'arm64', 'dex', 'mach-o', 'native'],
    steps: [
      {
        id: 'nc_mob_1_select_apk',
        title: 'Target Android Mobile (`aarch64-linux-android` .apk)',
        body: 'Inside ⚡ Native, select `🤖 Android .apk — aarch64-linux-android` to compile BOTH `lib/arm64-v8a/lib<app>.so` (AArch64 ELF64 `ET_DYN`) AND `lib/x86_64/lib<app>.so` (x86-64 ELF64 `ET_DYN`) right in the browser.',
        what: 'Multi-ABI Android NDK native library compilation + APK packaging with zero Android Studio or Gradle required.',
        why: 'Gives instant downloadable `.apk` archives containing genuine dual-ABI shared libraries and verified JNI entrypoints.',
        how: 'packageAndroidApk() links both ABIs and packs them with RFC 1951 DEFLATE PKZIP.',
        targetSelector: '#ncTargetSelect, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Inspect `📦 Headers & Sections` after selecting Android `.apk` to view every entry inside the archive.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }]
      },
      {
        id: 'nc_mob_2_dex_manifest',
        title: 'Verify Real Dalvik `classes.dex` (DEX 035) & SHA-256 Manifest',
        body: 'Every generated `.apk` includes a spec-valid `classes.dex` (`dex\\n035\\0` magic with real SHA-1 signature and Adler-32 checksum), `AndroidManifest.xml` (`NativeActivity`), app icon PNG, and `META-INF/MANIFEST.MF` SHA-256 digests.',
        what: 'Spec-valid Dalvik DEX header + Android Manifest + SHA-256 per-file integrity manifest.',
        why: 'Ensures standard APK analyzers, unzip tools, and Android inspection pipelines parse every entry cleanly.',
        how: 'Uses LeanUI’s pure-TS synchronous SHA-1, SHA-256, and Adler-32 implementations.',
        targetSelector: '[data-nc-tab="headers"], #panel-profiler',
        placement: 'top',
        liveAppHint: 'Run `unzip -l` on any downloaded `.apk` to verify every packed native `.so` and `classes.dex`.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }, { kind: 'click', selector: '[data-nc-tab="headers"]' }]
      },
      {
        id: 'nc_mob_3_select_ipa',
        title: 'Target iOS Mobile (`arm64-apple-ios` .ipa)',
        body: 'Select `📱 iOS .ipa — arm64-apple-ios` to emit an Apple Silicon ARM64 iOS Mach-O 64 binary linked with `UIKit`, `Foundation`, and `libSystem.B.dylib`, packed into `Payload/<App>.app/`.',
        what: 'Complete iOS `.ipa` bundle containing Mach-O 64 executable, `Info.plist`, `PkgInfo`, and `AppIcon.png`.',
        why: 'Enables end-to-end iOS binary inspection, header verification, and packaging straight from any browser OS.',
        how: 'Sets `LC_BUILD_VERSION` to `PLATFORM_IOS (2)` with iOS 17.0 SDK metadata and 16 KB segment alignment.',
        targetSelector: '#ncTargetSelect, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Inspect `LC_LOAD_DYLIB` in Headers & Sections to verify `UIKit` and `Foundation` linkage.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }]
      },
      {
        id: 'nc_mob_4_ios_codesig',
        title: 'Inspect Embedded iOS Ad-Hoc SHA-256 `LC_CODE_SIGNATURE`',
        body: 'Every iOS and macOS Mach-O 64 binary automatically includes a genuine `CSMAGIC_EMBEDDED_SIGNATURE` (`0xFADE0CC0`) SuperBlob with 4 KB page SHA-256 `CSMAGIC_CODEDIRECTORY` hashes.',
        what: 'Zero-dependency Apple CodeDirectory hashing implemented synchronously in pure TypeScript.',
        why: 'Satisfies Apple binary format invariants across both macOS Apple Silicon and iOS ARM64 targets.',
        how: 'buildMachOAdHocCodeSignature() hashes every 4096-byte page of `__TEXT` before finalizing `__LINKEDIT`.',
        targetSelector: '[data-nc-tab="headers"], #panel-profiler',
        placement: 'top',
        liveAppHint: 'Check the `__LINKEDIT` segment size and `LC_CODE_SIGNATURE` header row.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }, { kind: 'click', selector: '[data-nc-tab="headers"]' }]
      },
      {
        id: 'nc_mob_5_emu_verify',
        title: 'CPU-Verify Mobile ARM64 Machine Code Before Downloading',
        body: 'Switch to ▶ CPU Emulator to verify that the exact AArch64 machine code packed inside your `.apk` and `.ipa` executes `leanui_init`, dispatches your first Action, and satisfies every Lean 4 Invariant.',
        what: 'Hardware-level AArch64 verification before mobile packaging.',
        why: 'Catches any lowering or arithmetic regression before artifacts ever leave the browser.',
        how: 'emulateNativeBinary() runs the exact `.text` bytes packed into `lib/arm64-v8a/*.so` and `Payload/<App>.app/<App>`.',
        targetSelector: '[data-nc-tab="emulator"], #panel-profiler',
        placement: 'top',
        tryItLabel: 'Verify ARM64 Execution',
        tryItActions: [{ kind: 'click', selector: '[data-nc-tab="emulator"]' }],
        liveAppHint: 'Inspect `x0..x30` and `sp` registers in the live ARM64 register dump.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }, { kind: 'click', selector: '[data-nc-tab="emulator"]' }]
      },
      {
        id: 'nc_mob_6_download_ci',
        title: 'Download `.apk` / `.ipa` or Automate via CLI & MCP',
        body: 'Click ⬇ Download to save the `.apk` or `.ipa` directly from your browser, or run `leanui native-build counter --target android-apk --out dist/` in automated CI pipelines.',
        what: 'Consistent browser, CLI, and MCP artifact generation with identical SHA-256 digests.',
        why: 'Guarantees reproducible native mobile builds everywhere.',
        how: 'Uses deterministic timestamps and pure-TS packaging so outputs are reproducible.',
        targetSelector: '#ncDownloadBtn, #panel-profiler',
        placement: 'top',
        liveAppHint: 'Use `leanui_native_compile(target="ios-ipa", includeBase64=true)` via MCP for agentic delivery.',
        prepareActions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }]
      }
    ],
    help: {
      summary: 'Pure-TypeScript in-browser mobile packager emitting multi-ABI Android `.apk` archives (`arm64-v8a` + `x86_64` ELF64 `.so`, valid `classes.dex` 035, `AndroidManifest.xml`, `META-INF/MANIFEST.MF`) and signed iOS `.ipa` bundles (`Payload/<App>.app/<App>` ARM64 Mach-O 64, `Info.plist`, `PkgInfo`, `AppIcon.png`).',
      whenToUse: 'Use whenever packaging verified LeanUI apps for Android or iOS mobile targets directly in the browser or verifying ARM64 mobile native binaries.',
      keyConcepts: [
        { term: 'Multi-ABI Android APK', detail: 'Bundles both `arm64-v8a` and `x86_64` ELF64 `ET_DYN` shared libraries with a valid SHA-1 + Adler-32 Dalvik `classes.dex`.' },
        { term: 'iOS ARM64 Mach-O & IPA', detail: 'Links `PLATFORM_IOS` Mach-O 64 with `UIKit`/`Foundation` and embedded SHA-256 `LC_CODE_SIGNATURE` inside `Payload/<App>.app/`.' }
      ],
      shortcuts: [
        { keys: 'Alt+Shift+B', action: 'Open Native Compiler & Mobile Packager' }
      ],
      proTips: [
        'Use 🚀 Build All 5 Platforms to generate Linux, Windows, macOS Universal, Android `.apk`, and iOS `.ipa` together in one SHA256-verified `.zip`.',
        'Switch to 🔢 Hex Dump to inspect the `PK\\x03\\x04` ZIP archive header or embedded ELF/Mach-O slices.'
      ],
      docsPath: 'guide-in-browser-native-compiler.html',
      relatedFeatureIds: ['native_browser_llvm_compiler', 'jb_dottrace_performance_profiler']
    },
    showcase: [
      { id: 'nc_mob_b1', caption: 'Open ⚡ Native Compiler & Mobile Packager (Alt+Shift+B)', targetSelector: '[data-prof-tab="native"], #panel-profiler', durationMs: 1800, cursorClick: true, actions: [{ kind: 'focus_dock', panel: 'profiler' }, { kind: 'click', selector: '[data-prof-tab="native"]' }] },
      { id: 'nc_mob_b2', caption: 'Run 🚀 Build All 5 Platforms including Android .apk & iOS .ipa', targetSelector: '#ncBuildAllBtn, #panel-profiler', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '#ncBuildAllBtn' }] },
      { id: 'nc_mob_b3', caption: 'Inspect 📦 Headers & Sections and mobile archive entries', targetSelector: '[data-nc-tab="headers"], #panel-profiler', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '[data-nc-tab="headers"]' }] },
      { id: 'nc_mob_b4', caption: 'Verify ARM64 execution in the In-Browser CPU Emulator', targetSelector: '[data-nc-tab="emulator"], #panel-profiler', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '[data-nc-tab="emulator"]' }] },
      { id: 'nc_mob_b5', caption: 'Inspect generated λ LLVM SSA IR & Register Allocation', targetSelector: '[data-nc-tab="llvm"], #panel-profiler', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '[data-nc-tab="llvm"]' }] }
    ]
  },

  /* =========================================================================
   * 11. DUAL-MODE VECTOR GRAPHICS STUDIO (WYSIWYG <-> PROCEDURAL GRAPH)
   * ========================================================================= */
  {
    id: 'vector_studio_wysiwyg_and_graph',
    title: 'Dual-Mode Vector Graphics Studio (WYSIWYG ⇄ Procedural Graph)',
    shortTitle: 'Vector Studio WYSIWYG ⇄ Graph',
    tagline: 'Draw with 12 Illustrator/CorelDRAW tools, edit cubic Bézier handles with G¹ tangent coupling, run live Boolean Pathfinders, and sync losslessly with LeanUI’s Visual Node Graph.',
    category: 'design',
    difficulty: 'beginner',
    estimatedMinutes: 7,
    order: 44,
    stageModes: ['vector', 'vector_split'],
    learningPresetKey: 'counter',
    tags: ['vector', 'illustrator', 'coreldraw', 'bezier', 'boolean', 'svg', 'graph', 'wysiwyg'],
    steps: [
      {
        id: 'vec_wg_1_open',
        title: 'Open the ✒ Vector Graphics Studio Stage',
        body: 'Click ✒ Vector in the primary Stage Switcher to launch LeanUI’s full-screen Adobe Illustrator & CorelDRAW-class non-destructive vector artboard.',
        what: 'Dedicated Dual-Mode Vector Graphics Studio backed by a zero-DOM reusable `@leanui/core` computational geometry engine.',
        why: 'Combines direct tactile Bézier illustration with procedural node-graph composability and Lean 4 formal geometry proofs.',
        how: 'Renders pure SVG 1.1 from an immutable VectorDocument DAG with interactive selection, resize, rotate, and Bézier handle overlays.',
        targetSelector: '#stageVectorBtn, #vectorStage',
        placement: 'bottom',
        shortcut: 'Alt+5',
        tryItLabel: 'Open ✒ Vector Studio',
        tryItActions: [{ kind: 'click', selector: '#stageVectorBtn' }],
        liveAppHint: 'Switch between Emblem Badge, UI Icon Pack, Technical CAD, or Blank Artboard from the preset selector.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageVectorBtn' }]
      },
      {
        id: 'vec_wg_2_tools',
        title: 'Draw Parametric Shapes & Paths with the 12-Tool Rail',
        body: 'Use the left vertical rail (Select `V`, Direct Select `A`, Pen `P`, Rect `M`, Ellipse `L`, Polygon `Y`, Star `S`, Line `\\`, Text `T`, Knife `K`, Eyedropper `I`, Hand `H`) to sketch shapes directly on the artboard.',
        what: 'Complete 12-tool Illustrator & CorelDRAW vertical tool rail with single-key shortcuts and grid snapping.',
        why: 'Keeps the canvas dominant (Rule 9) while making every drawing, cutting, and sampling tool 1 keystroke away.',
        how: 'Drag on the artboard with M/L/Y/S/\\ to draw parametric primitives, or click with P (Pen) to place cubic Bézier curves.',
        targetSelector: '.vs-tool-rail, #vectorStage',
        placement: 'right',
        shortcut: 'V / A / P / M',
        liveAppHint: 'Press `M` for Rectangle, `S` for Star, or `P` for Pen Tool, and toggle Grid/Snap in the bottom bar.',
        prepareActions: [{ kind: 'click', selector: '#stageVectorBtn' }]
      },
      {
        id: 'vec_wg_3_bezier',
        title: 'Edit Cubic Bézier Anchors & G¹ Smooth Tangents (`A` & `Ctrl+Q`)',
        body: 'Select any parametric shape and click Ctrl+Q Curves (Convert to Curves), then press `A` (Direct Selection) to drag square corner anchors, round smooth anchors, and cyan cubic tangent handles.',
        what: 'Full CorelDRAW `Ctrl+Q` Convert-to-Curves + Illustrator Direct Selection Bézier node & tangent editing.',
        why: 'Moving one handle on a Smooth or Symmetric anchor automatically maintains G¹ collinearity so curves stay silky-smooth and pass Lean 4 verification.',
        how: 'moveBezierHandle() enforces collinear opposite handles in real time for `smooth` and `symmetric` point types.',
        targetSelector: '[data-vec-tool="direct_select"], #vectorStage',
        placement: 'right',
        shortcut: 'A / Ctrl+Q',
        tryItLabel: 'Activate Direct Selection (A)',
        tryItActions: [{ kind: 'click', selector: '[data-vec-tool="direct_select"]' }],
        liveAppHint: 'Click an anchor node in Direct Selection mode to switch between Corner, Smooth, and Symmetric, or insert/delete anchors.',
        prepareActions: [{ kind: 'click', selector: '#stageVectorBtn' }, { kind: 'click', selector: '[data-vec-tool="direct_select"]' }]
      },
      {
        id: 'vec_wg_4_booleans',
        title: 'Combine Shapes Non-Destructively with Live Boolean Pathfinder',
        body: 'Shift+Click two or more shapes (in canvas or Layers) and click ∪ Union, − Subtract, ∩ Intersect, or ⊕ Exclude. Source operands stay 100% live and editable underneath!',
        what: 'Non-destructive Boolean Pathfinder DAG (`boolean_op` nodes) rather than destructive flattened geometry.',
        why: 'You can tweak operand radii, positions, or swap Subtract → Intersect at any time without losing original shapes.',
        how: 'evaluateBooleanOp() evaluates live 2D contour orientation and polygon clipping on every frame.',
        targetSelector: '[data-bool-op="subtract"], #vectorStage',
        placement: 'bottom',
        liveAppHint: 'Inspect the Emblem Badge’s Live Boolean Ring node to switch between Union, Subtract, Intersect, and Exclude live.',
        prepareActions: [{ kind: 'click', selector: '#stageVectorBtn' }]
      },
      {
        id: 'vec_wg_5_split_sync',
        title: 'Edit Side-by-Side in Live Procedural Graph ⇄ Vector Split Mode',
        body: 'Click ◫ Graph ⇄ Vector to open LeanUI’s Visual Node Graph beside the WYSIWYG artboard! Every Layer, Shape, Live Boolean, Modifier, and Lean 4 Invariant appears as live connected nodes and wires.',
        what: '100% bidirectional lossless synchronization between `VectorDocument` and `SpecGraph`.',
        why: 'Unlocks procedural architecture inspection, visual graph wiring, and seamless round-tripping with LeanUI’s full IDE.',
        how: 'vectorDocumentToSpecGraph() and specGraphToVectorDocument() project and restore every node, layer, and modifier cleanly.',
        targetSelector: '#vsToggleSplitBtn, #vectorStage',
        placement: 'bottom',
        tryItLabel: 'Toggle Graph ⇄ Vector Split',
        tryItActions: [{ kind: 'click', selector: '#vsToggleSplitBtn' }],
        liveAppHint: 'Drag the vertical splitter between the Node Graph and Vector Artboard, or click ↺ Sync to Graph at any time.',
        prepareActions: [{ kind: 'click', selector: '#stageVectorBtn' }]
      },
      {
        id: 'vec_wg_6_export',
        title: 'Export Publication-Grade SVG 1.1, Lean 4 Spec, CLI & MCP',
        body: 'Click ⬇ .svg for clean standalone SVG 1.1 with gradients, filters & clip-paths, click ⬇ .lean for your sorry-free Lean 4 geometry spec, or run `leanui vector emblem_badge --svg out.svg --lean out.lean` in CLI.',
        what: 'Reusable zero-DOM engine running identically in Browser, CLI, Node.js, and 4 MCP tools.',
        why: 'Lets designers, CI pipelines, and AI agents generate and formally verify vector graphics with identical deterministic output.',
        how: 'renderVectorDocumentToSvg() compiles evaluated geometry, gradients, clip masks, and SVG filters directly.',
        targetSelector: '#vsExportSvgBtn, #vectorStage',
        placement: 'bottom',
        liveAppHint: 'Automate via MCP with `leanui_vector_create_or_load`, `leanui_vector_edit_and_modify`, `leanui_vector_verify_lean4`, and `leanui_vector_export_svg`.',
        prepareActions: [{ kind: 'click', selector: '#stageVectorBtn' }]
      }
    ],
    help: {
      summary: 'Full Adobe Illustrator & CorelDRAW-class Dual-Mode Vector Graphics Studio inside LeanUI: 12 drawing tools, cubic Bézier anchor/handle editing, Convert to Curves (Ctrl+Q), live non-destructive Boolean Pathfinder, bidirectional Graph ⇄ Vector split mode, standalone SVG 1.1 export, CLI, and 4 MCP tools.',
      whenToUse: 'Use whenever designing icons, emblems, diagrams, illustrations, or procedural vector artwork that requires non-destructive editing and mathematical Lean 4 verification.',
      keyConcepts: [
        { term: 'Dual-Mode Graph ⇄ WYSIWYG', detail: 'Every artboard, layer, vector shape, live Boolean, and modifier is simultaneously a WYSIWYG object and a connected SpecGraph DAG node.' },
        { term: 'G¹ Smooth & Symmetric Bézier Handles', detail: 'Cubic Bézier control handles stay strictly collinear during interactive editing, satisfying mathematical continuity theorems.' }
      ],
      shortcuts: [
        { keys: 'V / A / P / M / L / Y / S / T / K / I / H', action: 'Switch between all 12 Vector Studio drawing & editing tools' },
        { keys: 'Ctrl+Q / Cmd+Q', action: 'Convert selected parametric shape into editable cubic Bézier curves' }
      ],
      proTips: [
        'Shift+Click multiple shapes in the Layers tree or on canvas to activate the Live Boolean Pathfinder (∪, −, ∩, ⊕).',
        'Use the Eyedropper tool (`I`) to copy Fill gradients, Stroke styling, Opacity, and Blend Modes onto your current selection in 1 click.'
      ],
      docsPath: 'guide-vector-graphics-studio.html',
      relatedFeatureIds: ['vector_studio_modifiers_layers_lean4', 'native_browser_llvm_compiler']
    },
    showcase: [
      { id: 'vec_wg_b1', caption: 'Open ✒ Vector Graphics Studio to view the Emblem Badge artboard', targetSelector: '#stageVectorBtn, #vectorStage', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#stageVectorBtn' }] },
      { id: 'vec_wg_b2', caption: 'Activate Direct Selection (A) to reveal cubic Bézier anchors & G¹ cyan tangent handles', targetSelector: '[data-vec-tool="direct_select"], #vectorStage', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-vec-tool="direct_select"]' }] },
      { id: 'vec_wg_b3', caption: 'Toggle ◫ Graph ⇄ Vector Split to inspect the live procedural Vector DAG beside the artboard', targetSelector: '#vsToggleSplitBtn, #vectorStage', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '#vsToggleSplitBtn' }] },
      { id: 'vec_wg_b4', caption: 'Open λ Proofs (10/10) to inspect all 10 formal Lean 4 geometric theorems', targetSelector: '[data-vs-tab="proofs"], #vectorStage', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '[data-vs-tab="proofs"]' }] },
      { id: 'vec_wg_b5', caption: 'Return to full WYSIWYG Vector view cleanly', targetSelector: '#vsToggleSplitBtn, #vectorStage', durationMs: 1600, cursorClick: true, actions: [{ kind: 'click', selector: '#vsToggleSplitBtn' }] }
    ]
  },

  /* =========================================================================
   * 12. NON-DESTRUCTIVE MODIFIERS, LAYERS, CLIP MASKS & LEAN 4 GEOMETRY PROOFS
   * ========================================================================= */
  {
    id: 'vector_studio_modifiers_layers_lean4',
    title: 'Non-Destructive Modifiers, Layers, Clip Masks & Lean 4 Proofs',
    shortTitle: 'Vector Modifiers, Layers & Lean 4',
    tagline: 'Stack 9 live procedural modifiers (Offset Path, Round Corners, Zig Zag, Pucker/Bloat, Symmetry, Linear/Radial Arrays, Drop Shadow, Blur), manage layers & clip masks, and prove 10 Lean 4 geometry theorems.',
    category: 'verification',
    difficulty: 'intermediate',
    estimatedMinutes: 7,
    order: 45,
    stageModes: ['vector', 'vector_split'],
    learningPresetKey: 'counter',
    tags: ['vector', 'modifiers', 'layers', 'clip-mask', 'lean4', 'proofs', 'auto-repair', 'wcag'],
    steps: [
      {
        id: 'vec_ml_1_layers',
        title: 'Organize Artwork with Color-Tagged Layers, Locks & Z-Order',
        body: 'Open the ☰ Layers tab in the right inspector rail to create layers (+ Layer), toggle eye visibility, lock background plates, and reorder shapes with ▲/▼ Z-Order buttons.',
        what: 'Full multi-layer document hierarchy with per-layer opacity, blend mode, color tag, lock, and Z-order management.',
        why: 'Keeps complex emblems, UI icon packs, and technical blueprints clean and safe from accidental edits.',
        how: 'Every VectorNode references a closed `layerId` proven valid by Lean 4 theorem `layer_references_closed`.',
        targetSelector: '[data-vs-tab="layers"], #vectorStage',
        placement: 'left',
        tryItLabel: 'Open ☰ Layers Tab',
        tryItActions: [{ kind: 'click', selector: '[data-vs-tab="layers"]' }],
        liveAppHint: 'Click any layer header to make it the active drawing target for newly created shapes.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageVectorBtn' }, { kind: 'click', selector: '[data-vs-tab="layers"]' }]
      },
      {
        id: 'vec_ml_2_clipmask',
        title: 'Apply Non-Destructive Layer Clip Masks',
        body: 'Select any closed shape and click ◐ Clip Mask in the Layers header to mask every other object in the active layer cleanly without trimming or destroying geometry.',
        what: 'Live SVG `<clipPath>` non-destructive layer masking.',
        why: 'Lets you reposition masked artwork or swap mask shapes freely while preserving crisp vector edges.',
        how: 'setLayerClipMask() attaches `clipMaskNodeId` to the layer and compiles a deterministic `<clipPath>` on export.',
        targetSelector: '#vsToggleClipMaskBtn, [data-vs-tab="layers"], #vectorStage',
        placement: 'left',
        liveAppHint: 'Click Clear Mask at any time to restore full unclipped visibility instantly.',
        prepareActions: [{ kind: 'click', selector: '#stageVectorBtn' }, { kind: 'click', selector: '[data-vs-tab="layers"]' }]
      },
      {
        id: 'vec_ml_3_modifiers',
        title: 'Stack 9 Live Non-Destructive Procedural Modifiers',
        body: 'Switch to ◈ Inspector, choose a modifier (Round Corners, Offset Path, Zig Zag, Pucker & Bloat, Mirror Symmetry, Linear Array, Radial Array, Drop Shadow, Gaussian Blur), and click + Add.',
        what: 'Illustrator/CorelDRAW-class non-destructive live effect stack evaluated purely over cubic Bézier geometry.',
        why: 'Generate bolt-hole radial arrays, icon tile grids, rounded polygons, or symmetrical ornaments from a single master shape.',
        how: 'applyNonDestructiveModifiers() runs each enabled modifier in order without mutating the underlying source geometry.',
        targetSelector: '#vsAddModifierBtn, [data-vs-tab="inspector"], #vectorStage',
        placement: 'left',
        tryItLabel: 'Open ◈ Inspector & Modifiers',
        tryItActions: [{ kind: 'click', selector: '[data-vs-tab="inspector"]' }],
        liveAppHint: 'Toggle any modifier’s checkbox off/on to preview before/after instantaneously.',
        prepareActions: [{ kind: 'click', selector: '#stageVectorBtn' }, { kind: 'click', selector: '[data-vs-tab="inspector"]' }]
      },
      {
        id: 'vec_ml_4_appearance',
        title: 'Style with Linear/Radial Gradients, Strokes & Blend Modes',
        body: 'In ◈ Inspector, switch Fill Type between None, Solid, Linear Gradient, and Radial Gradient, adjust Stroke width & color, and apply CSS/SVG Blend Modes (`multiply`, `screen`, `overlay`, `difference`).',
        what: 'Rich SVG 1.1 paint server & compositing inspector with live color pickers.',
        why: 'Delivers publication-grade visual polish while exporting clean `<linearGradient>` / `<radialGradient>` definitions.',
        how: 'paintToSvgAttr() compiles every paint server into deterministic `<defs>` entries with zero external dependencies.',
        targetSelector: '#vsFillKindSelect, [data-vs-tab="inspector"], #vectorStage',
        placement: 'left',
        liveAppHint: 'Combine a Linear Gradient fill with a Drop Shadow modifier for crisp glass or badge surfaces.',
        prepareActions: [{ kind: 'click', selector: '#stageVectorBtn' }, { kind: 'click', selector: '[data-vs-tab="inspector"]' }]
      },
      {
        id: 'vec_ml_5_lean4_theorems',
        title: 'Verify All 10 Formal Lean 4 Geometric Theorems',
        body: 'Click λ Proofs (10/10) (or the green proof pill in the top bar) to inspect all 10 live theorems: DAG acyclicity, Bézier finiteness, G¹ tangent collinearity, non-zero contour area, invertible affine transforms (`det ≠ 0`), artboard bounds, Boolean arity, bounded modifiers, WCAG text contrast, and layer closure.',
        what: 'Continuous formal mathematical verification of vector geometry and typography accessibility.',
        why: 'Prevents degenerate zero-area contours, singular matrices, broken smooth tangents, infinite modifier blowup, and unreadable contrast before shipping.',
        how: 'verifyVectorDocument() evaluates all 10 predicates and emits a sorry-free Lean 4 specification with integer matrix determinant proofs.',
        targetSelector: '[data-vs-tab="proofs"], #vectorStage',
        placement: 'left',
        tryItLabel: 'Open λ Lean 4 Proofs Tab',
        tryItActions: [{ kind: 'click', selector: '[data-vs-tab="proofs"]' }],
        liveAppHint: 'Scroll down in the λ Proofs tab to read the live generated `.lean` formal geometry specification.',
        prepareActions: [{ kind: 'click', selector: '#stageVectorBtn' }, { kind: 'click', selector: '[data-vs-tab="proofs"]' }]
      },
      {
        id: 'vec_ml_6_autorepair',
        title: 'Use 1-Click ✨ Auto-Repair & Undo/Redo Safety',
        body: 'If any manual edit introduces a singular scale, off-artboard placement, broken G¹ tangent, or low WCAG text contrast, click ✨ Auto-Repair to restore 10/10 QED deterministically—and use ↶ Undo / ↷ Redo (`Ctrl+Z` / `Ctrl+Y`) at any time.',
        what: 'Deterministic geometric auto-repair paired with full immutable document history.',
        why: 'Guarantees designers can iterate fearlessly and return to 100% formally verified state in one click.',
        how: 'autoRepairVectorDocument() repairs transforms, tangents, bounds, contrast, and orphan references without data loss.',
        targetSelector: '#vsAutoRepairBtn, #vectorStage',
        placement: 'left',
        liveAppHint: 'Run `leanui vector technical_diagram --repair --lean flange.lean` from the terminal for CI verification.',
        prepareActions: [{ kind: 'click', selector: '#stageVectorBtn' }, { kind: 'click', selector: '[data-vs-tab="proofs"]' }]
      }
    ],
    help: {
      summary: 'Master non-destructive vector workflows in LeanUI: 9 procedural modifiers, multi-layer organization with Clip Masks, Gradient & Blend Mode styling, all 10 Lean 4 geometric theorems, sorry-free `.lean` export, and 1-click Auto-Repair.',
      whenToUse: 'Use whenever building reusable procedural assets, multi-layer diagrams, or formally verified graphics that must uphold mathematical and WCAG invariants.',
      keyConcepts: [
        { term: 'Non-Destructive Modifier Stack', detail: '9 pure geometry/filter modifiers evaluated on the fly without overwriting source parametric or Bézier geometry.' },
        { term: '10 Formal Lean 4 Geometry Theorems', detail: 'Proves DAG acyclicity, Bézier finiteness, G¹ tangent collinearity, non-zero area, `det(M) ≠ 0`, bounds, Boolean closure, modifier bounds, WCAG contrast, and layer closure.' }
      ],
      shortcuts: [
        { keys: 'Ctrl+Z / Ctrl+Y', action: 'Undo / Redo immutable VectorDocument snapshots' }
      ],
      proTips: [
        'Use Radial Array on a single bolt hole (as in the Technical CAD preset) to maintain symmetric mechanical layouts with 1 source shape.',
        'Check `leanui_vector_verify_lean4(autoRepair=true)` via MCP to verify and repair agent-authored vector graphics automatically.'
      ],
      docsPath: 'guide-vector-graphics-studio.html',
      relatedFeatureIds: ['vector_studio_wysiwyg_and_graph', 'jb_dottrace_performance_profiler']
    },
    showcase: [
      { id: 'vec_ml_b1', caption: 'Open ✒ Vector Studio and switch to ☰ Layers to inspect multi-layer organization', targetSelector: '[data-vs-tab="layers"], #vectorStage', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#stageVectorBtn' }, { kind: 'click', selector: '[data-vs-tab="layers"]' }] },
      { id: 'vec_ml_b2', caption: 'Switch to ◈ Inspector to configure Gradients, Blend Modes & Non-Destructive Modifiers', targetSelector: '[data-vs-tab="inspector"], #vectorStage', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '[data-vs-tab="inspector"]' }] },
      { id: 'vec_ml_b3', caption: 'Inspect the live Round Corners / Drop Shadow non-destructive modifier stack', targetSelector: '#vsAddModifierBtn, #vectorStage', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#vsAddModifierBtn' }] },
      { id: 'vec_ml_b4', caption: 'Switch to λ Proofs (10/10) to inspect all 10 formal Lean 4 geometric theorems & .lean spec', targetSelector: '[data-vs-tab="proofs"], #vectorStage', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '[data-vs-tab="proofs"]' }] },
      { id: 'vec_ml_b5', caption: 'Verify 1-click ✨ Auto-Repair keeps every theorem 10/10 QED', targetSelector: '#vsAutoRepairBtn, #vectorStage', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#vsAutoRepairBtn' }] }
    ]
  },

  /* =========================================================================
   * 13. DUAL-MODE RASTER GRAPHICS STUDIO (PHOTOSHOP / COREL WYSIWYG <-> GRAPH)
   * ========================================================================= */
  {
    id: 'raster_studio_wysiwyg_and_graph',
    title: 'Dual-Mode Raster Graphics Studio (WYSIWYG ⇄ Procedural Graph)',
    shortTitle: 'Raster Studio WYSIWYG ⇄ Graph',
    tagline: 'Paint non-destructively with 14 Photoshop/Corel tools, 10 pressure-sensitive brush tips, marching-ants selections, live RGB histograms, and 100% lossless Graph ⇄ Raster split sync.',
    category: 'design',
    difficulty: 'beginner',
    estimatedMinutes: 7,
    order: 46,
    stageModes: ['raster', 'raster_split'],
    learningPresetKey: 'counter',
    tags: ['raster', 'photoshop', 'corel', 'brush', 'layers', 'blend-modes', 'png', 'graph', 'wysiwyg'],
    steps: [
      {
        id: 'rst_wg_1_open',
        title: 'Open the 🎨 Raster Graphics Studio Stage',
        body: 'Click 🎨 Raster in the primary Stage Switcher to launch LeanUI’s full-screen Adobe Photoshop & Corel PHOTO-PAINT-class non-destructive raster workstation.',
        what: 'Dual-Mode Raster Graphics Studio backed by a zero-DOM pure-TypeScript RGBA software compositor (`@leanui/core/raster-studio`).',
        why: 'Unifies tactile pixel painting, selections, and compositing with procedural node-graph composability and Lean 4 formal verification.',
        how: 'Composites multi-layer RGBA buffers live with 16 blend modes, soft alpha masks, and real-time 256-bin RGB histograms.',
        targetSelector: '#stageRasterBtn, #rasterStage',
        placement: 'bottom',
        tryItLabel: 'Open 🎨 Raster Studio',
        tryItActions: [{ kind: 'click', selector: '#stageRasterBtn' }],
        liveAppHint: 'Explore Studio Lighting Comp, Alpine Sunset Grade, Synthwave Prism FX, or Blank Canvas from the template switcher.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageRasterBtn' }]
      },
      {
        id: 'rst_wg_2_tools',
        title: 'Paint, Retouch & Select with the 14-Tool Photoshop / Corel Rail',
        body: 'Use the left vertical rail (Move `V`, Rect/Ellipse Marquee `M`/`E`, Lasso `L`, Magic Wand `W`, Crop `C`, Brush `B`, Eraser `X`, Bucket Fill `G`, Gradient `D`, Clone Stamp `S`, Dodge/Burn `O`, Eyedropper `I`, Hand `H`) plus Foreground/Background color swatches.',
        what: 'Complete 14-tool painting, retouching, selection, and cropping vertical rail with single-key shortcuts.',
        why: 'Keeps the canvas dominant (Rule 9) while putting every Photoshop and Corel PHOTO-PAINT tool one keystroke away.',
        how: 'Records every stroke and fill non-destructively onto the active layer so edits remain 100% reversible and inspectable.',
        targetSelector: '.rs-tool-rail, #rasterStage',
        placement: 'right',
        shortcut: 'B / X / M / W / C',
        liveAppHint: 'Press `Shift+X` to swap Foreground and Background colors, or click the Eyedropper (`I`) to sample any composited pixel.',
        prepareActions: [{ kind: 'click', selector: '#stageRasterBtn' }]
      },
      {
        id: 'rst_wg_3_brushes',
        title: 'Customize Pressure-Sensitive Brush Engine Presets',
        body: 'Switch to ◈ FX & Brush to choose among 8 brush tips (Soft Round, Hard Round, Airbrush, Calligraphy, Textured Chalk, Smudge, Dodge, Burn) and tune Size, Hardness, Opacity, and Flow.',
        what: 'Full non-destructive pressure-sensitive dab rasterizer with angle-aware calligraphy, procedural chalk grain, clone stamp, and dodge/burn.',
        why: 'Produces expressive painterly brushwork while preserving full immutable history and stroke finiteness proofs.',
        how: 'rasterizeBrushStroke() interpolates pressure and spacing smoothly across every pointer point.',
        targetSelector: '[data-rs-tab="adjustments"], #rasterStage',
        placement: 'left',
        tryItLabel: 'Open ◈ FX & Brush Tab',
        tryItActions: [{ kind: 'click', selector: '[data-rs-tab="adjustments"]' }],
        liveAppHint: 'Adjust Size directly in the top bar slider while painting with `B` (Brush) or `X` (Eraser).',
        prepareActions: [{ kind: 'click', selector: '#stageRasterBtn' }, { kind: 'click', selector: '[data-rs-tab="adjustments"]' }]
      },
      {
        id: 'rst_wg_4_selections',
        title: 'Select Regions with Marquee, Lasso, Magic Wand & Non-Destructive Crop',
        body: 'Drag with Rect (`M`), Ellipse (`E`), Lasso (`L`), or click with Magic Wand (`W`) to create marching-ants selections; invert (`⇄ Invert`), deselect (`Ctrl+D`), or drag with Crop (`C`) to reframe non-destructively.',
        what: 'Feathered selections, flood-fill tolerance Magic Wand, and transform-based non-destructive cropping.',
        why: 'Lets you constrain Bucket Fills and Gradients to exact regions without ever discarding off-canvas pixels.',
        how: 'computeMagicWandSelection() runs tolerance-bounded flood fill directly on the live composited RGBA buffer.',
        targetSelector: '[data-rst-tool="magic_wand"], #rasterStage',
        placement: 'right',
        shortcut: 'M / W / Ctrl+D',
        liveAppHint: 'Crop (`C`) offsets layer transforms non-destructively — press `Ctrl+Z` at any time to restore the full canvas.',
        prepareActions: [{ kind: 'click', selector: '#stageRasterBtn' }]
      },
      {
        id: 'rst_wg_5_split_sync',
        title: 'Inspect & Edit Side-by-Side in Live Graph ⇄ Raster Split Mode',
        body: 'Click ◫ Graph ⇄ Raster to open LeanUI’s Visual Node Graph beside the live pixel canvas! Every Canvas State, Compositing Layer, Smart Filter, and Lean 4 Raster Invariant appears as live connected nodes & wires with 0 verification errors.',
        what: '100% bidirectional lossless sync between `RasterDocument` and `SpecGraph`.',
        why: 'Exposes the entire non-destructive Photoshop/Corel layer & filter pipeline as a visual compositing DAG.',
        how: 'rasterDocumentToSpecGraph() and specGraphToRasterDocument() serialize and restore every layer, stroke, mask, and filter losslessly.',
        targetSelector: '#rsToggleSplitBtn, #rasterStage',
        placement: 'bottom',
        tryItLabel: 'Toggle Graph ⇄ Raster Split',
        tryItActions: [{ kind: 'click', selector: '#rsToggleSplitBtn' }],
        liveAppHint: 'Drag the vertical splitter to balance the Node Graph and WYSIWYG Pixel Canvas.',
        prepareActions: [{ kind: 'click', selector: '#stageRasterBtn' }]
      },
      {
        id: 'rst_wg_6_png_export',
        title: 'Export Lossless Binary PNG, Lean 4 Spec, CLI & MCP',
        body: 'Click ⬇ .png to export a spec-compliant lossless RGBA PNG encoded in pure TypeScript (real CRC-32 + Adler-32), click ⬇ .lean for your sorry-free Lean 4 spec, or run `leanui raster studio_portrait_comp --png out.png --lean out.lean` in CLI.',
        what: 'Zero-dependency binary PNG encoder running identically across Browser, CLI, Node.js, and 4 MCP tools.',
        why: 'Guarantees deterministic, bit-exact raster artifacts in local workflows, CI pipelines, and AI agents.',
        how: 'encodeRgbaToPng() emits RFC 1950 zlib scanlines wrapped in standard `IHDR`, `IDAT`, and `IEND` chunks.',
        targetSelector: '#rsExportPngBtn, #rasterStage',
        placement: 'bottom',
        liveAppHint: 'Automate via MCP with `leanui_raster_create_or_load`, `leanui_raster_paint_and_filter`, `leanui_raster_verify_lean4`, and `leanui_raster_export_png`.',
        prepareActions: [{ kind: 'click', selector: '#stageRasterBtn' }]
      }
    ],
    help: {
      summary: 'Adobe Photoshop & Corel PHOTO-PAINT-class Dual-Mode Raster Graphics Studio inside LeanUI: 14 tools, 10 pressure-sensitive brush tips, 16 blend modes, marching-ants selections, non-destructive crop, live RGB histogram, bidirectional Graph ⇄ Raster split, pure-TS lossless PNG export, CLI, and 4 MCP tools.',
      whenToUse: 'Use whenever painting, retouching, color-grading, compositing multi-layer raster artwork, or building procedural pixel pipelines with formal Lean 4 safety guarantees.',
      keyConcepts: [
        { term: 'Dual-Mode Graph ⇄ Raster Compositor', detail: 'Every pixel layer, adjustment layer, brush stroke stack, mask, and smart filter syncs losslessly with LeanUI’s Visual Node Graph.' },
        { term: 'Zero-DOM RGBA Engine & PNG Encoder', detail: 'Software pixel compositing, 16 blend modes, 12 smart filters, and spec-compliant PNG encoding work identically in Browser, CLI, and MCP.' }
      ],
      shortcuts: [
        { keys: 'V / M / E / L / W / C / B / X / G / D / S / O / I / H', action: 'Switch across all 14 Raster Studio tools' },
        { keys: 'Ctrl+Z / Ctrl+Y / Ctrl+D / Shift+X', action: 'Undo, Redo, Deselect marquee, or Swap FG/BG colors' }
      ],
      proTips: [
        'Use `◫ Graph ⇄ Raster` to audit complex multi-layer adjustment & smart-filter chains visually as a clean DAG.',
        'Watch the live 256-bin RGB + Luminance histogram in the Layers tab while tweaking Curves, Levels, or Brightness/Contrast.'
      ],
      docsPath: 'guide-raster-graphics-studio.html',
      relatedFeatureIds: ['raster_studio_filters_layers_lean4', 'vector_studio_wysiwyg_and_graph']
    },
    showcase: [
      { id: 'rst_wg_b1', caption: 'Open 🎨 Raster Graphics Studio to view the Studio Lighting Composite & live RGB Histogram', targetSelector: '#stageRasterBtn, #rasterStage', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#stageRasterBtn' }] },
      { id: 'rst_wg_b2', caption: 'Switch to ◈ FX & Brush to inspect brush tips & live non-destructive Smart Filters', targetSelector: '[data-rs-tab="adjustments"], #rasterStage', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '[data-rs-tab="adjustments"]' }] },
      { id: 'rst_wg_b3', caption: 'Toggle ◫ Graph ⇄ Raster Split to inspect the live compositing DAG beside the pixel canvas', targetSelector: '#rsToggleSplitBtn, #rasterStage', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '#rsToggleSplitBtn' }] },
      { id: 'rst_wg_b4', caption: 'Open λ Proofs (10/10) to inspect all 10 formal Lean 4 raster compositing theorems', targetSelector: '[data-rs-tab="proofs"], #rasterStage', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-rs-tab="proofs"]' }] },
      { id: 'rst_wg_b5', caption: 'Return to full WYSIWYG Raster view cleanly', targetSelector: '#rsToggleSplitBtn, #rasterStage', durationMs: 1600, cursorClick: true, actions: [{ kind: 'click', selector: '#rsToggleSplitBtn' }] }
    ]
  },

  /* =========================================================================
   * 14. RASTER SMART FILTERS, 16 BLEND MODES, MASKS & LEAN 4 PROOFS
   * ========================================================================= */
  {
    id: 'raster_studio_filters_layers_lean4',
    title: 'Raster Smart Filters, 16 Blend Modes, Masks & Lean 4 Proofs',
    shortTitle: 'Raster FX, Blend Modes & Lean 4',
    tagline: 'Master all 16 Photoshop/Corel blend modes, 12 live Smart Filters & Adjustment Layers, soft feathered Layer Masks & Clipping Masks, and 10 Lean 4 raster verification theorems.',
    category: 'verification',
    difficulty: 'intermediate',
    estimatedMinutes: 7,
    order: 47,
    stageModes: ['raster', 'raster_split'],
    learningPresetKey: 'counter',
    tags: ['raster', 'filters', 'adjustments', 'blend-modes', 'masks', 'histogram', 'lean4', 'proofs'],
    steps: [
      {
        id: 'rst_fl_1_blend',
        title: 'Composite Layers with All 16 Photoshop / Corel Blend Modes',
        body: 'In ☰ Layers, select any layer and choose from all 16 blend modes: Normal, Multiply, Screen, Overlay, Darken, Lighten, Color Dodge, Color Burn, Hard Light, Soft Light, Difference, Exclusion, plus non-separable HSL Hue, Saturation, Color, and Luminosity.',
        what: 'True mathematical Porter-Duff & HSL pixel compositing across every layer in the stack.',
        why: 'Enables studio lighting glows (`screen`), rich shadow grading (`multiply`), contrast punch (`overlay`/`soft_light`), and color-only toning (`color`/`luminosity`).',
        how: 'blendRgb() evaluates exact separable and RGB↔HSL formulas per pixel while clamping strictly in [0, 1].',
        targetSelector: '#rsLayerBlendSelect, [data-rs-tab="layers"], #rasterStage',
        placement: 'left',
        tryItLabel: 'Open ☰ Layers & Blend Modes',
        tryItActions: [{ kind: 'click', selector: '[data-rs-tab="layers"]' }],
        liveAppHint: 'Try switching the Tri-Color Rim Lights layer between Screen, Overlay, and Color Dodge to compare lighting moods.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageRasterBtn' }, { kind: 'click', selector: '[data-rs-tab="layers"]' }]
      },
      {
        id: 'rst_fl_2_masks',
        title: 'Apply Soft Feathered Layer Masks & Clipping Masks',
        body: 'Toggle ◐ Mask to isolate any layer with a soft feathered radial/elliptical alpha mask, or toggle ↳ Clip Mask to bind a layer’s visibility strictly to the underlying pixel base layer.',
        what: 'Non-destructive alpha masking and Photoshop-style clipping-mask hierarchy.',
        why: 'Lets you reveal or hide brushwork, highlights, and color grades smoothly without ever erasing pixels.',
        how: 'Lean 4 theorem `clipping_mask_base_valid` formally ensures every clipping mask sits over a valid base pixel layer.',
        targetSelector: '#rsToggleMaskBtn, [data-rs-tab="layers"], #rasterStage',
        placement: 'left',
        liveAppHint: 'Add an Adjustment Layer (`+ Adj`) and toggle its ◐ Mask to apply selective local color grading!',
        prepareActions: [{ kind: 'click', selector: '#stageRasterBtn' }, { kind: 'click', selector: '[data-rs-tab="layers"]' }]
      },
      {
        id: 'rst_fl_3_filters',
        title: 'Stack All 12 Non-Destructive Smart Filters & Adjustments',
        body: 'Switch to ◈ FX & Brush and stack any of 12 live kernels: Brightness/Contrast, Hue/Saturation/Lightness, Levels, S-Curve Tone, Color Balance, Gaussian Blur, Unsharp Mask, Vignette, Chromatic Aberration, Posterize, Black & White, and Sepia.',
        what: 'Live non-destructive filter pipeline runnable per-layer OR globally on Adjustment Layers.',
        why: 'Every parameter stays editable and toggleable without degrading pixel fidelity across repeated edits.',
        how: 'applyRasterFilters() runs fast O(W·H) separable convolution and 256-entry LUT passes in pure TypeScript.',
        targetSelector: '#rsAddFilterBtn, [data-rs-tab="adjustments"], #rasterStage',
        placement: 'left',
        tryItLabel: 'Open ◈ Smart Filters',
        tryItActions: [{ kind: 'click', selector: '[data-rs-tab="adjustments"]' }],
        liveAppHint: 'Stack Unsharp Mask + S-Curve + Vignette on an Adjustment Layer for an instant cinema finishing pass.',
        prepareActions: [{ kind: 'click', selector: '#stageRasterBtn' }, { kind: 'click', selector: '[data-rs-tab="adjustments"]' }]
      },
      {
        id: 'rst_fl_4_histogram',
        title: 'Monitor Exposure & Dynamic Range with the Live RGB Histogram',
        body: 'Check the live 256-bin R/G/B/Luminance histogram at the top of ☰ Layers to inspect Mean Luminance, Dynamic Range %, and Shadow/Highlight Clipping % on every brush stroke or filter tweak.',
        what: 'Real-time photographic exposure & dynamic-range telemetry computed directly from the composited RGBA buffer.',
        why: 'Prevents accidental highlight blowout or crushed blacks during aggressive color grading.',
        how: 'computeRasterHistogram() feeds both the live SVG histogram and Lean 4 theorem `histogram_exposure_balanced`.',
        targetSelector: '.rs-histogram-box, [data-rs-tab="layers"], #rasterStage',
        placement: 'left',
        liveAppHint: 'Switch to the Alpine Sunset Grade preset to see rich wide-gamut Display-P3 16-bit tonal distribution.',
        prepareActions: [{ kind: 'click', selector: '#stageRasterBtn' }, { kind: 'click', selector: '[data-rs-tab="layers"]' }]
      },
      {
        id: 'rst_fl_5_lean4',
        title: 'Verify All 10 Formal Lean 4 Raster Theorems',
        body: 'Open λ Proofs (10/10) to inspect all 10 live theorems: Layer DAG acyclicity, Canvas/DPI bounds, RGBA channel clamping `[0,255]`, Porter-Duff alpha `[0,1]`, Smart Filter termination, Selection bounds, Clipping-mask closure, Histogram exposure balance, Color profile/bit-depth, and Finite brush strokes.',
        what: 'Continuous formal verification over raster pixel buffers, compositing stacks, and filter kernels.',
        why: 'Eliminates NaN pixel corruption, infinite blur kernels, orphan clipping masks, and invalid DPI/bit-depth exports.',
        how: 'verifyRasterDocument() proves all 10 properties and synthesizes a sorry-free `.lean` specification.',
        targetSelector: '[data-rs-tab="proofs"], #rasterStage',
        placement: 'left',
        tryItLabel: 'Open λ Lean 4 Raster Proofs',
        tryItActions: [{ kind: 'click', selector: '[data-rs-tab="proofs"]' }],
        liveAppHint: 'Click ⬇ .lean to download the machine-checkable Lean 4 specification for your artwork.',
        prepareActions: [{ kind: 'click', selector: '#stageRasterBtn' }, { kind: 'click', selector: '[data-rs-tab="proofs"]' }]
      },
      {
        id: 'rst_fl_6_autorepair',
        title: 'Restore 10/10 QED Instantly with ✨ Auto-Repair & CLI Verification',
        body: 'Click ✨ Auto-Repair in λ Proofs to deterministically fix orphan clipping masks, out-of-range opacities, unbounded blur radii, or invalid DPI back to 10/10 QED — or run `leanui raster sunset_landscape_grade --repair --png out.png --lean out.lean` in CI.',
        what: '1-click formal auto-repair paired with 40-step immutable Undo/Redo and CLI/MCP parity.',
        why: 'Guarantees safe, reproducible, mathematically verified raster outputs everywhere.',
        how: 'autoRepairRasterDocument() normalizes every invariant deterministically without losing artwork.',
        targetSelector: '#rsAutoRepairBtn, #rasterStage',
        placement: 'left',
        liveAppHint: 'Call `leanui_raster_verify_lean4(autoRepair=true)` via MCP to verify and repair agent-generated raster compositions.',
        prepareActions: [{ kind: 'click', selector: '#stageRasterBtn' }, { kind: 'click', selector: '[data-rs-tab="proofs"]' }]
      }
    ],
    help: {
      summary: 'Master non-destructive Photoshop/Corel compositing in LeanUI: 16 blend modes, 12 live Smart Filters & Adjustment Layers, soft feathered Layer Masks & Clipping Masks, live 256-bin RGB Histogram, all 10 Lean 4 raster theorems, sorry-free `.lean` export, and 1-click Auto-Repair.',
      whenToUse: 'Use whenever color-grading, applying smart filters, managing masked multi-layer composites, or formally auditing raster pipelines.',
      keyConcepts: [
        { term: '16 Blend Modes & 12 Live Smart Filters', detail: 'Full separable + HSL blend modes and O(W·H) non-destructive pixel filter kernels evaluated purely on demand.' },
        { term: '10 Formal Lean 4 Raster Theorems', detail: 'Machine-checked bounds on canvas geometry, RGBA `[0,255]` channels, Porter-Duff alphas, filter radii, clipping masks, histogram exposure, and finite strokes.' }
      ],
      shortcuts: [
        { keys: 'Ctrl+Z / Ctrl+Y', action: 'Undo / Redo immutable RasterDocument snapshots' }
      ],
      proTips: [
        'Use Adjustment Layers (`+ Adj`) to grade all layers beneath non-destructively while toggling before/after with the eye button.',
        'Export binary PNGs straight from CLI via `leanui raster cyber_poster_fx --png poster.png --lean poster.lean`.'
      ],
      docsPath: 'guide-raster-graphics-studio.html',
      relatedFeatureIds: ['raster_studio_wysiwyg_and_graph', 'vector_studio_modifiers_layers_lean4']
    },
    showcase: [
      { id: 'rst_fl_b1', caption: 'Open 🎨 Raster Studio and inspect the live 256-bin RGB Histogram & Layer Blend Modes', targetSelector: '[data-rs-tab="layers"], #rasterStage', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#stageRasterBtn' }, { kind: 'click', selector: '[data-rs-tab="layers"]' }] },
      { id: 'rst_fl_b2', caption: 'Switch to ◈ FX & Brush to inspect the 12 live Smart Filters & Brush Presets', targetSelector: '[data-rs-tab="adjustments"], #rasterStage', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '[data-rs-tab="adjustments"]' }] },
      { id: 'rst_fl_b3', caption: 'Inspect the live non-destructive Smart Filter stack', targetSelector: '#rsAddFilterBtn, #rasterStage', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#rsAddFilterBtn' }] },
      { id: 'rst_fl_b4', caption: 'Open λ Proofs (10/10) to inspect all 10 formal Lean 4 raster theorems & .lean spec', targetSelector: '[data-rs-tab="proofs"], #rasterStage', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-rs-tab="proofs"]' }] },
      { id: 'rst_fl_b5', caption: 'Run ✨ Auto-Repair to confirm 10/10 QED formal raster verification', targetSelector: '#rsAutoRepairBtn, #rasterStage', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#rsAutoRepairBtn' }] }
    ]
  },

  /* =========================================================================
   * 15. DUAL-MODE 2D & 3D AUTOCAD STUDIO (WYSIWYG 2D/3D <-> GRAPH)
   * ========================================================================= */
  {
    id: 'cad_studio_2d_3d_wysiwyg_and_graph',
    title: 'Dual-Mode 2D & 3D AutoCAD Studio (WYSIWYG ⇄ Procedural Graph)',
    shortTitle: '2D/3D CAD Studio WYSIWYG ⇄ Graph',
    tagline: 'Draft 2D sketches & 3D B-Rep solids with 16 AutoCAD tools, live 3D Orbit, OSNAP, authentic AutoCAD Command Line, and 100% lossless Graph ⇄ CAD split sync.',
    category: 'design',
    difficulty: 'beginner',
    estimatedMinutes: 7,
    order: 48,
    stageModes: ['cad', 'cad_split'],
    learningPresetKey: 'counter',
    tags: ['cad', 'autocad', '2d', '3d', 'dxf', 'dwg', 'osnap', 'brep', 'graph'],
    steps: [
      {
        id: 'cad_wg_1_open',
        title: 'Open the 📐 2D/3D CAD Studio Stage',
        body: 'Click 📐 CAD in the Stage Switcher to launch LeanUI’s AutoCAD-class 2D/3D engineering workstation backed by `@leanui/core/cad-studio`.',
        what: 'Zero-DOM 2D & 3D B-Rep CAD engine supporting Wireframe, Hidden Line, Shaded, Shaded+Edges, and X-Ray rendering.',
        why: 'Combines tactile 2D/3D AutoCAD drafting with procedural SpecGraph DAG composability and formal Lean 4 + OWL 2 verification.',
        how: 'Projects 2D entities and triangulated 3D solids through live Orthographic (Top/Front/Right), Isometric, and Perspective 3D cameras.',
        targetSelector: '#stageCadBtn, #cadStage',
        placement: 'bottom',
        tryItLabel: 'Open 📐 CAD Studio',
        tryItActions: [{ kind: 'click', selector: '#stageCadBtn' }],
        liveAppHint: 'Explore CNC Bracket 3D.dwg, Floorplan 2D.dwg, Planetary Drive Hub 3D.dwg, or Blank Drawing.dwg.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageCadBtn' }]
      },
      {
        id: 'cad_wg_2_tools',
        title: 'Draft 2D Sketches & 3D Solids with 16 AutoCAD Tools',
        body: 'Use the left vertical rail (Select, 3D Orbit, LINE, POLYLINE, CIRCLE, ARC, RECT, DIM, BOX, CYLINDER, EXTRUDE, TRIM, FILLET, OFFSET, EXPLODE, ERASE) alongside OSNAP toggles (`END`, `MID`, `CEN`, `GRID`, `ORTHO`).',
        what: 'Full 16-tool AutoCAD 2D/3D drafting & destructive modification rail with precision object snapping.',
        why: 'Keeps the 2D/3D model space dominant while putting every engineering command one click or command away.',
        how: 'snapWorldPoint() snaps cursor coordinates onto entity endpoints, midpoints, centers, or grid spacing.',
        targetSelector: '.cs-tool-rail, #cadStage',
        placement: 'right',
        shortcut: 'L / C / R / BOX / EXT',
        liveAppHint: 'Select 3D Orbit (`⟳`) and drag anywhere in the viewport to inspect 3D solids from every angle.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }]
      },
      {
        id: 'cad_wg_3_cmdline',
        title: 'Execute Precision Commands in the AutoCAD Command Line',
        body: 'Click the bottom `Command:` bar and type real AutoCAD commands like `BOX 0,0,0 50 40 25`, `CIRCLE 40,20 18`, `LINE 0,0 100,0`, `EXTRUDE 24`, `FILLET 8`, `OFFSET 10`, or `EXPLODE`.',
        what: 'Authentic AutoCAD text command-line interpreter with full 40-step Undo/Redo history.',
        why: 'Enables millimeter-exact coordinate entry and high-speed keyboard drafting.',
        how: 'executeCadCommand() parses commands, coordinates, and parameters directly onto immutable CadDocument snapshots.',
        targetSelector: '#csCmdInput, #cadStage',
        placement: 'top',
        liveAppHint: 'Try typing `CYL 60,0,18 14 32` and pressing Enter to place a precision cylindrical boss.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }]
      },
      {
        id: 'cad_wg_4_views',
        title: 'Switch 2D/3D Projections & Render Styles Live',
        body: 'Use the top dropdowns to switch between `3D Iso`, `3D Persp`, `Top 2D`, `Front`, and `Right`, and toggle `Shaded+Edges`, `Shaded`, `Wireframe`, `Hidden Line`, and `X-Ray`.',
        what: 'Real-time 3D painter-sorted directional shading + crisp engineering wireframe & hidden-line views.',
        why: 'Lets engineers inspect internal geometry in X-Ray/Wireframe and verify surface shading in 3D.',
        how: 'projectPoint3D() and shadeFaceColor() evaluate exact face normals and depth sorting per frame.',
        targetSelector: '#csProjSelect, #cadStage',
        placement: 'bottom',
        liveAppHint: 'Switch to `Top 2D` when drafting 2D floorplans or sketches, then switch to `3D Iso` after running `EXTRUDE`.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }]
      },
      {
        id: 'cad_wg_5_split',
        title: 'Inspect Side-by-Side in Live Procedural Graph ⇄ CAD Split Mode',
        body: 'Click ◫ Graph ⇄ CAD to open LeanUI’s Visual Node Graph beside the 2D/3D CAD viewport! Every entity, `partOf`/CSG dependency, and Lean 4 + OWL invariant appears as connected nodes with `Verified (0 err)`.',
        what: '100% lossless bidirectional sync between `CadDocument` and LeanUI `SpecGraph`.',
        why: 'Turns engineering assemblies into inspectable, verifiable procedural DAGs.',
        how: 'cadDocumentToSpecGraph() and specGraphToCadDocument() preserve all layers, blocks, entities, and camera states.',
        targetSelector: '#csToggleSplitBtn, #cadStage',
        placement: 'bottom',
        tryItLabel: 'Toggle Graph ⇄ CAD Split',
        tryItActions: [{ kind: 'click', selector: '#csToggleSplitBtn' }],
        liveAppHint: 'Drag the splitter between the Node Graph and 3D CAD Viewport to balance your workspace.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }]
      },
      {
        id: 'cad_wg_6_layers',
        title: 'Manage AutoCAD Layers (ACI Colors, Freeze, Lock & Linetypes)',
        body: 'In ☰ Layers, toggle layer visibility (`💡`), Freeze/Thaw (`❄`), Lock (`🔒`), create new layers (`+ Layer`), and inspect AutoCAD Color Index (`ACI 1–255`) assignments and Block counts.',
        what: 'Full AutoCAD Layer Table with ACI colors, linetypes (`Continuous`, `DASHED`, `CENTER`), and lineweights.',
        why: 'Keeps 3D solids, fasteners, 2D construction sketches, and engineering dimensions cleanly separated for DXF/DWG export.',
        how: 'Lean 4 theorem `layer_table_closed` and SHACL shape `sh_cad_entity_on_layer` verify every entity layer link.',
        targetSelector: '[data-cs-tab="layers"], #cadStage',
        placement: 'left',
        liveAppHint: 'Click any entity in the Model Entities list to highlight it in cyan in the 3D viewport.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="layers"]' }]
      }
    ],
    help: {
      summary: 'Full AutoCAD-class Dual-Mode 2D & 3D CAD Studio inside LeanUI: 16 drafting & destructive tools, 3D B-Rep solids, live Orbit & 5 projections, 5 render styles, OSNAP, authentic Command Line, AutoCAD Layer Table, bidirectional Graph ⇄ CAD split, DXF/DWG codecs, and Lean 4 + OWL verification.',
      whenToUse: 'Use whenever drafting 2D floorplans, designing 3D mechanical assemblies, executing destructive CAD commands, or syncing CAD models with LeanUI’s Visual Graph.',
      keyConcepts: [
        { term: 'Dual-Mode Graph ⇄ 2D/3D CAD', detail: 'Every CAD entity, layer table, block table, and semantic relationship syncs losslessly with LeanUI SpecGraph.' },
        { term: 'AutoCAD Destructive Commands & Command Line', detail: 'Supports real destructive TRIM, FILLET, OFFSET, EXPLODE, EXTRUDE, and ERASE via toolbar or `Command:` bar.' }
      ],
      shortcuts: [
        { keys: 'Ctrl+Z / Ctrl+Y / Delete', action: 'Undo, Redo, or Erase selected CAD entities' }
      ],
      proTips: [
        'Draft a 2D rectangle (`REC 0,0 80 50`), run `FILLET 8`, then run `EXTRUDE 24` to create a filleted 3D solid in 3 commands.',
        'Hold `Shift` and drag in the viewport to pan the 2D/3D camera smoothly.'
      ],
      docsPath: 'guide-cad-2d-3d-studio.html',
      relatedFeatureIds: ['cad_studio_dxf_dwg_destructive_lean4', 'semantic_ontology_graph_analysis']
    },
    showcase: [
      { id: 'cad_wg_b1', caption: 'Open 📐 2D/3D CAD Studio to inspect the shaded 3D CNC Bearing Bracket', targetSelector: '#stageCadBtn, #cadStage', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#stageCadBtn' }] },
      { id: 'cad_wg_b2', caption: 'Toggle ◫ Graph ⇄ CAD Split to inspect the live procedural CAD DAG beside the 3D viewport', targetSelector: '#csToggleSplitBtn, #cadStage', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '#csToggleSplitBtn' }] },
      { id: 'cad_wg_b3', caption: 'Open 🕸 OWL to inspect inferred semantic triples & OWL 2 class hierarchy', targetSelector: '[data-cs-tab="ontology"], #cadStage', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-cs-tab="ontology"]' }] },
      { id: 'cad_wg_b4', caption: 'Open λ 10/10 to inspect all 10 formal Lean 4 CAD + OWL proofs & 3D volume', targetSelector: '[data-cs-tab="proofs"], #cadStage', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-cs-tab="proofs"]' }] },
      { id: 'cad_wg_b5', caption: 'Return to full 2D/3D CAD workspace cleanly', targetSelector: '#csToggleSplitBtn, #cadStage', durationMs: 1600, cursorClick: true, actions: [{ kind: 'click', selector: '#csToggleSplitBtn' }] }
    ]
  },

  /* =========================================================================
   * 16. DXF / BINARY DWG INTEROP, DESTRUCTIVE MODIFY & LEAN 4 CAD PROOFS
   * ========================================================================= */
  {
    id: 'cad_studio_dxf_dwg_destructive_lean4',
    title: 'DXF & Binary DWG Interop, Destructive Modify & Lean 4 CAD Proofs',
    shortTitle: 'DXF/DWG, Destructive Ops & Lean 4',
    tagline: 'Export & import ASCII DXF (R12–R2018 / 3DFACE) and Binary AutoCAD DWG (AC1032 + CRC-32), run destructive TRIM/FILLET/OFFSET/EXPLODE/EXTRUDE, and verify 10 Lean 4 CAD theorems.',
    category: 'verification',
    difficulty: 'intermediate',
    estimatedMinutes: 7,
    order: 49,
    stageModes: ['cad', 'cad_split'],
    learningPresetKey: 'counter',
    tags: ['dxf', 'dwg', 'ac1032', 'cad', 'trim', 'fillet', 'explode', 'extrude', 'lean4', 'proofs'],
    steps: [
      {
        id: 'cad_dl_1_props',
        title: 'Inspect Entity Properties, OWL Class & Destructive Actions',
        body: 'Select any 2D/3D entity and open ◈ Props to edit its name, layer, and semantic OWL class (`cad:StructuralMember`, `cad:Fastener`, `cad:Enclosure`) or trigger 1-click destructive tools.',
        what: 'Direct AutoCAD entity inspector paired with destructive modification actions.',
        why: 'Combines fast parametric property edits with true destructive geometry surgery.',
        how: 'Updates immutable snapshots so every destructive command remains 100% undoable (`Ctrl+Z`).',
        targetSelector: '[data-cs-tab="props"], #cadStage',
        placement: 'left',
        tryItLabel: 'Open ◈ Properties Tab',
        tryItActions: [{ kind: 'click', selector: '[data-cs-tab="props"]' }],
        liveAppHint: 'Click `⬆ Extrude 3D` on any 2D circle, rectangle, or polyline to convert it directly into a volumetric 3D solid.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="props"]' }]
      },
      {
        id: 'cad_dl_2_destructive',
        title: 'Run Destructive TRIM, FILLET, OFFSET, EXPLODE & EXTRUDE',
        body: 'Use `💥 Explode` to break rectangles/polylines/blocks into atomic `LINE` segments, `╭ Fillet R8` to bevel sharp corners, `⧉ Offset +10` to create concentric shells, and `✂ Trim` to clip intersecting lines.',
        what: 'True destructive AutoCAD geometry transformations over 2D & 3D entities.',
        why: 'Matches real AutoCAD workflows where draftsmen explode blocks, trim construction lines, and extrude finished sketches.',
        how: 'intersectSegments2D() and explodeCadEntity() mutate entity geometry deterministically.',
        targetSelector: '#csActExplodeBtn, [data-cs-tab="props"], #cadStage',
        placement: 'left',
        liveAppHint: 'Use `leanui_cad_command_and_edit` via MCP to automate destructive AutoCAD scripts programmatically.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="props"]' }]
      },
      {
        id: 'cad_dl_3_dxf',
        title: 'Export & Import Full ASCII DXF (R12–R2018 / AC1032 + 3DFACE)',
        body: 'Click ⬇ .dxf to export standard ASCII DXF containing `HEADER` (`$ACADVER`, `$INSUNITS`, `$EXTMIN`/`$EXTMAX`), `TABLES` (`LTYPE`, `LAYER` with ACI color/lineweight), `BLOCKS` (`BLOCK`/`ENDBLK`), and `ENTITIES` (including triangulated `3DFACE` meshes for every 3D solid!).',
        what: 'Zero-dependency full ASCII DXF encoder & parser compatible with AutoCAD, LibreCAD, FreeCAD, QCAD, and Blender.',
        why: 'Guarantees open engineering interoperability for both 2D blueprints and 3D solid meshes.',
        how: 'exportCadToDxf() and importDxfToCad() emit and parse standard DXF group-code pairs.',
        targetSelector: '#csExportDxfBtn, #cadStage',
        placement: 'bottom',
        liveAppHint: 'Click `⬆ Import` to load any `.dxf` file directly into LeanUI CAD Studio.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }]
      },
      {
        id: 'cad_dl_4_dwg',
        title: 'Export, Inspect & Import Binary AutoCAD DWG (AC1032 + CRC-32)',
        body: 'Click ⬇ .dwg to emit a real binary AutoCAD `AC1032` DWG file complete with 6-byte version header, 6 standard section locators (`AcDb:Header`..`AcDb:Preview`), binary object stream, and IEEE CRC-32 checksum — or click ⬆ Import to open `.dwg` files!',
        what: 'Pure-TypeScript Binary DWG encoder, decoder, and header/CRC-32 inspector.',
        why: 'Supports native `.dwg` workflows directly in the browser, CLI (`leanui cad --dwg out.dwg`), and MCP.',
        how: 'exportCadToDwg(), inspectDwgHeader(), and importDwgToCad() validate magic bytes (`AC10xx`) and CRC-32 integrity.',
        targetSelector: '#csExportDwgBtn, #cadStage',
        placement: 'bottom',
        liveAppHint: 'Call `leanui_cad_dxf_dwg_interop(action="inspect_dwg")` via MCP to inspect external DWG headers.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }]
      },
      {
        id: 'cad_dl_5_lean4',
        title: 'Verify All 10 Formal Lean 4 CAD + OWL Theorems',
        body: 'Open λ 10/10 to inspect all 10 live theorems: DAG acyclicity, finite 3D coordinates, strictly positive 3D B-Rep volume, closed layer table, resolved BLOCK/INSERT refs, consistent dimensions, DXF/DWG AC1032 compliance, non-degenerate sketches, OWL 2 consistency, and SHACL constraints.',
        what: 'Machine-checked mathematical verification of 2D/3D engineering geometry & semantics.',
        why: 'Catches zero-volume solids, dangling layers, broken INSERT references, and ontology contradictions before manufacturing.',
        how: 'verifyCadDocument() proves every invariant and generates a sorry-free `.lean` specification.',
        targetSelector: '[data-cs-tab="proofs"], #cadStage',
        placement: 'left',
        tryItLabel: 'Open λ Lean 4 CAD Proofs',
        tryItActions: [{ kind: 'click', selector: '[data-cs-tab="proofs"]' }],
        liveAppHint: 'Check the live `3D Vol (mm³)` and `Surface Area (mm²)` readout right above the theorem cards.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="proofs"]' }]
      },
      {
        id: 'cad_dl_6_repair_cli',
        title: 'Auto-Repair Drawings & Automate via CLI `leanui cad`',
        body: 'Click ✨ Auto-Repair to deterministically repair zero-volume solids, orphan layers, or dangling INSERTs back to 10/10 QED, or run `leanui cad mechanical_bracket_3d --dxf out.dxf --dwg out.dwg --lean out.lean` in CI.',
        what: '1-click formal CAD auto-repair + full CLI/MCP automation.',
        why: 'Guarantees verified DXF, DWG, RDF Turtle, and Lean 4 outputs across local and CI pipelines.',
        how: 'autoRepairCadDocument() restores every broken invariant deterministically.',
        targetSelector: '#csAutoRepairBtn, #cadStage',
        placement: 'left',
        liveAppHint: 'Run `leanui cad architectural_floorplan_2d --dxf plan.dxf --dwg plan.dwg --json` to verify 2D blueprints in CI.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="proofs"]' }]
      }
    ],
    help: {
      summary: 'Complete ASCII DXF (R12–R2018) & Binary DWG (AC1032) interop, AutoCAD destructive modification commands (TRIM, FILLET, OFFSET, EXPLODE, EXTRUDE), 10 formal Lean 4 CAD+OWL theorems, sorry-free `.lean` export, and 1-click Auto-Repair.',
      whenToUse: 'Use whenever exchanging DXF/DWG files with AutoCAD/FreeCAD/LibreCAD, running destructive edits, or formally verifying 3D solid volumes and engineering constraints.',
      keyConcepts: [
        { term: 'DXF (3DFACE) & Binary DWG (AC1032)', detail: 'Pure-TS codecs supporting HEADER, LAYER tables, BLOCKS/INSERT, 2D entities, 3DFACE meshes, and CRC-32 verified DWG headers.' },
        { term: '10 Lean 4 CAD + OWL Theorems', detail: 'Proves positive B-Rep volume, finite 3D coordinates, closed layers/blocks, DXF/DWG compliance, OWL consistency & SHACL rules.' }
      ],
      shortcuts: [
        { keys: 'Enter (in Command Line)', action: 'Execute AutoCAD destructive or drawing command' }
      ],
      proTips: [
        'Use `⬇ .dxf` to open 3D solid meshes directly in AutoCAD, LibreCAD, FreeCAD, or Blender via standard `3DFACE` entities.',
        'Export `.lean` and verify with `lean <file>.lean` to obtain independent kernel-checked positive-volume proofs.'
      ],
      docsPath: 'guide-cad-2d-3d-studio.html',
      relatedFeatureIds: ['cad_studio_2d_3d_wysiwyg_and_graph', 'semantic_ontology_graph_analysis']
    },
    showcase: [
      { id: 'cad_dl_b1', caption: 'Open 📐 CAD Studio and switch to ◈ Props for destructive AutoCAD actions', targetSelector: '[data-cs-tab="props"], #cadStage', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="props"]' }] },
      { id: 'cad_dl_b2', caption: 'Inspect DXF (AC1032) & Binary DWG export buttons in the top ribbon', targetSelector: '#csExportDwgBtn, #cadStage', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '#csExportDwgBtn' }] },
      { id: 'cad_dl_b3', caption: 'Switch to λ 10/10 to inspect 3D Solid Volume & all 10 Lean 4 + OWL theorems', targetSelector: '[data-cs-tab="proofs"], #cadStage', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '[data-cs-tab="proofs"]' }] },
      { id: 'cad_dl_b4', caption: 'Inspect the generated sorry-free Lean 4 CAD + Ontology specification', targetSelector: '.cs-lean-preview, #cadStage', durationMs: 2000, cursorClick: false, actions: [{ kind: 'pulse', selector: '.cs-lean-preview' }] },
      { id: 'cad_dl_b5', caption: 'Verify 1-click ✨ Auto-Repair keeps all 10/10 CAD + OWL theorems QED', targetSelector: '#csAutoRepairBtn, #cadStage', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#csAutoRepairBtn' }] }
    ]
  },

  /* =========================================================================
   * 17. REUSABLE SEMANTIC & ONTOLOGY ANALYSIS ENGINE (OWL 2 / RDFS / SHACL)
   * ========================================================================= */
  {
    id: 'semantic_ontology_graph_analysis',
    title: 'Reusable Semantic & Ontology Analysis (OWL 2 / RDFS / SHACL)',
    shortTitle: 'Semantic & Ontology Engine (OWL)',
    tagline: 'Run forward-chaining OWL 2 RL / RDFS inference, SHACL validation, SPARQL-style triple queries, and RDF Turtle / JSON-LD / Lean 4 export on BOTH 2D/3D CAD models AND any LeanUI Core SpecGraph.',
    category: 'verification',
    difficulty: 'intermediate',
    estimatedMinutes: 7,
    order: 50,
    stageModes: ['cad', 'cad_split'],
    learningPresetKey: 'counter',
    tags: ['ontology', 'semantic', 'owl', 'rdfs', 'shacl', 'rdf', 'turtle', 'json-ld', 'sparql', 'knowledge-graph'],
    steps: [
      {
        id: 'onto_1_open',
        title: 'Open the 🕸 OWL Semantic & Ontology Inspector',
        body: 'Inside 📐 CAD Studio, click the 🕸 OWL tab in the right rail to launch LeanUI’s reusable graph-based OWL 2 RL / RDFS / SHACL semantic analysis engine.',
        what: 'Reusable semantic knowledge-graph reasoner (`@leanui/core/ontology`) applicable to CAD assemblies AND the entire LeanUI core `SpecGraph`.',
        why: 'Elevates syntactic node-and-wire graphs into formally reasoned semantic knowledge graphs with subclass, transitive, inverse, and disjointness inference.',
        how: 'runOntologyReasoning() computes RDFS `subClassOf`, OWL `TransitiveProperty`, `SymmetricProperty`, `inverseOf`, disjointness checks, and SHACL shapes.',
        targetSelector: '[data-cs-tab="ontology"], #cadStage',
        placement: 'left',
        tryItLabel: 'Open 🕸 OWL Ontology Tab',
        tryItActions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="ontology"]' }],
        liveAppHint: 'Notice the explicit + inferred triple count summary right at the top of the panel.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="ontology"]' }]
      },
      {
        id: 'onto_2_scope',
        title: 'Switch Scope Between `CAD KG` and `Entire Core SpecGraph`',
        body: 'Click `Core Graph` right beside `CAD KG` to run the EXACT SAME OWL 2 RL / SHACL reasoner directly over your active LeanUI application `SpecGraph` (`leanui:State`, `leanui:Action`, `leanui:Invariant`, `leanui:ViewEntity`, `leanui:flowsTo`, `leanui:dependsOn`)!',
        what: '100% reusable core graph ontology adapter (`analyzeSpecGraphOntology`).',
        why: 'Verifies architectural disjointness (`ViewModelEntity ⊥ ViewEntity`), transitive dependency chains, and invariant coverage across every LeanUI project.',
        how: 'Maps every GraphNode & GraphEdge into typed semantic individuals and RDF triples automatically.',
        targetSelector: '[data-onto-scope="core_graph"], #cadStage',
        placement: 'left',
        tryItLabel: 'Analyze Core SpecGraph',
        tryItActions: [{ kind: 'click', selector: '[data-onto-scope="core_graph"]' }],
        liveAppHint: 'Switch freely between `CAD KG` and `Core Graph` to inspect either domain’s inferred ontology.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="ontology"]' }]
      },
      {
        id: 'onto_3_classes',
        title: 'Inspect Inferred OWL 2 Class Hierarchy & Direct vs Total Counts',
        body: 'Review the Inferred OWL Class Hierarchy cards to see how direct types (e.g. `cad:StructuralMember` or `leanui:State`) automatically roll up into ancestor classes (`cad:Solid3D` → `cad:GeometricEntity` → `owl:Thing`).',
        what: 'Full RDFS `subClassOf` transitive classification rollup.',
        why: 'Allows high-level SHACL constraints and queries over abstract superclasses to validate every concrete subtype automatically.',
        how: 'computeSuperClassClosure() builds the complete DAG ancestor closure for every class IRI.',
        targetSelector: '.cs-right-body, #cadStage',
        placement: 'left',
        liveAppHint: 'Assign semantic classes (`cad:Fastener`, `cad:VoidCutout`, `cad:Enclosure`) in ◈ Props to watch class metrics update live.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="ontology"]' }]
      },
      {
        id: 'onto_4_query',
        title: 'Run Live SPARQL-Style Triple Pattern Queries',
        body: 'Type any predicate into the query box (e.g., `matesWith`, `partOf`, `hasPart`, `dependsOn`, `flowsTo`, `onLayer`) to filter explicit and OWL-inferred triples live with inference-rule badges (`inferred:owl:SymmetricProperty`, `inferred:owl:inverseOf`).',
        what: 'Interactive triple pattern query engine (`queryKnowledgeGraph`) over explicit + inferred triples.',
        why: 'Lets engineers trace transitive impact (`dependsOn` / `partOf`) and mating contacts (`matesWith`) in milliseconds.',
        how: 'Matches subject, predicate, object, and class filters with optional `includeInferred` toggle.',
        targetSelector: '#csOntoPredFilter, #cadStage',
        placement: 'left',
        liveAppHint: 'Filter by `hasPart` on the CNC Bracket to see OWL `inverseOf` triples inferred automatically from `partOf`!',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="ontology"]' }]
      },
      {
        id: 'onto_5_export',
        title: 'Export W3C RDF Turtle (`.ttl`) & JSON-LD (`.jsonld`)',
        body: 'Click `⬇ .ttl (RDF)` or `⬇ .jsonld` to export standards-compliant semantic web knowledge graphs ready for Protégé, GraphDB, Neo4j, Apache Jena, or SPARQL endpoints.',
        what: 'Standards-compliant W3C RDF Turtle & JSON-LD serializers built into `@leanui/core/ontology`.',
        why: 'Connects LeanUI apps and CAD assemblies directly into enterprise PLM, BIM, and semantic web ecosystems.',
        how: 'exportKnowledgeGraphToTurtle() and exportKnowledgeGraphToJsonLd() serialize classes, individuals, attributes, and triples.',
        targetSelector: '#csExportTtlBtn, #cadStage',
        placement: 'left',
        liveAppHint: 'Open exported `.ttl` files in Stanford Protégé to visualize the full OWL 2 ontology graph.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="ontology"]' }]
      },
      {
        id: 'onto_6_cli_mcp',
        title: 'Automate Semantic Reasoning via CLI `leanui ontology` & MCP',
        body: 'Run `leanui ontology counter --ttl out.ttl --jsonld out.jsonld --lean out.lean` in CI, or invoke `leanui_ontology_analyze_graph` & `leanui_ontology_query_and_export` via MCP across any Core SpecGraph or CAD model!',
        what: 'Full CLI, Node.js, and Rule 11 MCP parity for reusable semantic & ontology analysis.',
        why: 'Enables CI gates on architectural semantics and AI-agent semantic querying across the entire monorepo.',
        how: 'Produces machine-checked Lean 4 consistency theorems (`owl_disjoint_consistent`, `shacl_constraints_satisfied`).',
        targetSelector: '#csExportJsonLdBtn, #cadStage',
        placement: 'left',
        liveAppHint: 'Call `leanui_ontology_analyze_graph(scope="core_graph")` from any MCP agent to audit graph architecture semantics.',
        prepareActions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="ontology"]' }]
      }
    ],
    help: {
      summary: 'Reusable Graph-Based Semantic & Ontology Engine (`@leanui/core/ontology`) powering BOTH 2D/3D CAD engineering models AND LeanUI’s entire Core SpecGraph: OWL 2 RL / RDFS forward-chaining inference, disjointness contradiction checking, SHACL shape validation, SPARQL-style triple querying, W3C RDF Turtle & JSON-LD export, sorry-free Lean 4 ontology specs, CLI, and 2 MCP tools.',
      whenToUse: 'Use whenever auditing architectural semantics of any LeanUI SpecGraph, verifying CAD assembly mating/containment relationships, exporting RDF/JSON-LD knowledge graphs, or enforcing SHACL domain rules.',
      keyConcepts: [
        { term: 'OWL 2 RL & RDFS Forward-Chaining Reasoner', detail: 'Computes `rdfs:subClassOf` closure, `owl:TransitiveProperty`, `owl:SymmetricProperty`, `owl:inverseOf`, and `owl:disjointWith` contradictions.' },
        { term: 'SHACL Validation & Reusable Core Adapter', detail: 'Validates cardinality and numeric constraints across both `CadDocument` and any `SpecGraph` (`analyzeSpecGraphOntology`).' }
      ],
      shortcuts: [
        { keys: '🕸 OWL Tab → Core Graph / CAD KG', action: 'Switch live ontology reasoning between CAD models and LeanUI Core SpecGraphs' }
      ],
      proTips: [
        'Run `leanui ontology <preset> --json` in CI to assert zero OWL contradictions and inspect inferred dependency counts.',
        'Export `.ttl` and inspect inferred `cad:hasPart` / `leanui:dependsOn` chains in any standard RDF tool.'
      ],
      docsPath: 'guide-semantic-ontology-engine.html',
      relatedFeatureIds: ['cad_studio_2d_3d_wysiwyg_and_graph', 'cad_studio_dxf_dwg_destructive_lean4']
    },
    showcase: [
      { id: 'onto_b1', caption: 'Open 📐 CAD Studio and switch to the 🕸 OWL Semantic Ontology tab', targetSelector: '[data-cs-tab="ontology"], #cadStage', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#stageCadBtn' }, { kind: 'click', selector: '[data-cs-tab="ontology"]' }] },
      { id: 'onto_b2', caption: 'Inspect the inferred CAD OWL 2 class hierarchy & SHACL status', targetSelector: '.cs-right-body, #cadStage', durationMs: 2000, cursorClick: false, actions: [{ kind: 'pulse', selector: '.cs-right-body' }] },
      { id: 'onto_b3', caption: 'Switch scope to Core Graph to reason over the entire LeanUI Core SpecGraph!', targetSelector: '[data-onto-scope="core_graph"], #cadStage', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '[data-onto-scope="core_graph"]' }] },
      { id: 'onto_b4', caption: 'Switch back to CAD KG to query semantic mating & containment triples', targetSelector: '[data-onto-scope="cad"], #cadStage', durationMs: 2000, cursorClick: true, actions: [{ kind: 'click', selector: '[data-onto-scope="cad"]' }] },
      { id: 'onto_b5', caption: 'Export standards-compliant RDF Turtle (.ttl) or JSON-LD (.jsonld)', targetSelector: '#csExportTtlBtn, #cadStage', durationMs: 1700, cursorClick: false, actions: [{ kind: 'pulse', selector: '#csExportTtlBtn' }] }
    ]
  },
  {
    id: 'pdf_studio_wysiwyg_and_graph_split',
    title: 'Dual-Mode PDF 1.7 / PDF/A-2b Studio (WYSIWYG ⇄ Procedural Graph)',
    shortTitle: 'PDF 1.7 Studio',
    tagline: 'Author multi-page PDF 1.7 / PDF/A-2b documents with OCG layers, non-destructive print FX & lossless Procedural Graph split.',
    category: 'design',
    difficulty: 'intermediate',
    estimatedMinutes: 7,
    order: 50,
    stageModes: ['pdf', 'pdf_split'],
    learningPresetKey: 'counter',
    tags: ['pdf', 'pdf-1.7', 'pdfa', 'pdfua', 'acroform', 'ocg', 'layers', 'print', 'wysiwyg', 'graph', 'lean4'],
    steps: [
      {
        id: 'pdf_wg_1_open',
        title: 'Launch 📄 PDF Studio (ISO 32000-1 Print WYSIWYG)',
        body: 'Click `📄 PDF` in the top stage bar to open LeanUI’s Adobe Acrobat / InDesign–class multi-page PDF Studio loaded with the verified 2-page Engineering Specification.',
        what: 'Zero-DOM reusable PDF 1.7 / PDF/A-2b / PDF/UA-1 engine with crisp print paper rendering, crop/bleed marks, and 16 authoring tools.',
        why: 'Unifies publication-grade PDF layout with formal mathematical verification and bidirectional procedural graphs.',
        how: 'Powered by `@leanui/core/pdf-studio` (`renderPdfPageToSvg` + `encodePdfDocumentToBytes`).',
        targetSelector: '#stagePdfBtn, #pdfStage',
        placement: 'bottom',
        tryItLabel: 'Open 📄 PDF Studio',
        tryItActions: [{ kind: 'click', selector: '#stagePdfBtn' }],
        liveAppHint: 'Switch between Engineering Spec (2p), Commercial Invoice, Compliance AcroForm, and Blank A4 from the top template selector.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stagePdfBtn' }]
      },
      {
        id: 'pdf_wg_2_tools',
        title: 'Author Typography, Vector Graphics, Tables, Charts & QR Codes',
        body: 'Pick any of the 16 tools on the left vertical rail (Text, Rect, Ellipse, Line, Bézier Path, Table, Bar Chart, Tagged Figure, QR Code, AcroForm widgets, or Review Annotations) and click directly on the paper page to place it.',
        what: '15 structured PDF content & interactive element kinds rendered at exact ISO point coordinates (1 pt = 1/72 in).',
        why: 'Every placed object automatically inherits an active PDF 1.5 Optional Content Group (OCG) layer and PDF/UA semantic tag.',
        how: 'All edits commit to a 40-step immutable Undo/Redo stack (`Ctrl+Z` / `Ctrl+Y`) that restores both page index and selection.',
        targetSelector: '.ps-tool-rail, #pdfStage',
        placement: 'right',
        liveAppHint: 'Click ✒ +Vec inside the Pages tab to import a live LeanUI Vector Studio artboard straight onto your PDF page.',
        prepareActions: [{ kind: 'click', selector: '#stagePdfBtn' }]
      },
      {
        id: 'pdf_wg_3_pages_ocg',
        title: 'Manage Multi-Page Layouts & PDF 1.5 Optional Content Group Layers',
        body: 'Use the `☰ Pages` tab to switch pages, add/duplicate/delete/rotate Portrait↔Landscape pages, and toggle OCG layer visibility (`👁`) or printability (`🖨`).',
        what: 'Full multi-page document organizer and ISO 32000-1 `/OCProperties` layer management.',
        why: 'Separates layout chrome, content, interactive AcroForm fields, and reviewer annotations cleanly for both screen and press output.',
        how: 'Layer visibility and printability flags compile directly into real `/OCG` PDF catalog dictionaries.',
        targetSelector: '.ps-right-rail, #pdfStage',
        placement: 'left',
        liveAppHint: 'Use the topbar `◀ P1/2 ▶` and `↻` controls to step across pages and rotate page orientation.',
        prepareActions: [{ kind: 'click', selector: '#stagePdfBtn' }, { kind: 'click', selector: '[data-ps-tab="pages"]' }]
      },
      {
        id: 'pdf_wg_4_props_fx',
        title: 'Inspect Element Properties & Non-Destructive Print Production FX',
        body: 'Open `◈ Props` to edit coordinates, typography sizes, PDF/UA alt-text, AcroForm field names, Z-order, and toggle non-destructive Watermarks, Running Headers/Footers, Crop/Bleed Marks, or Bates Stamps.',
        what: 'Non-destructive page-wide print production modifiers applied live during SVG preview and binary PDF encoding.',
        why: 'Lets you toggle draft watermarks, Bates numbering, or press trim marks in one click without altering underlying page content.',
        how: 'Toggle any effect ON/OFF or click `+ Bates` / `+ WM` in the Print FX section.',
        targetSelector: '[data-ps-tab="props"], #pdfStage',
        placement: 'left',
        tryItLabel: 'Open Props & Print FX Tab',
        tryItActions: [{ kind: 'click', selector: '[data-ps-tab="props"]' }],
        liveAppHint: 'Dynamic variables `{{page}}`, `{{totalPages}}`, and `{{title}}` update automatically across all pages.',
        prepareActions: [{ kind: 'click', selector: '#stagePdfBtn' }, { kind: 'click', selector: '[data-ps-tab="props"]' }]
      },
      {
        id: 'pdf_wg_5_split',
        title: 'Toggle ◫ Graph ⇄ PDF Live Bidirectional Split Mode',
        body: 'Click `◫ Graph ⇄ PDF` in the topbar to open the live Procedural PDF Node Graph side-by-side with the print paper canvas.',
        what: '100% lossless bidirectional synchronization (`pdfDocumentToSpecGraph` ↔ `specGraphToPdfDocument`).',
        why: 'Exposes every PDF page, content element, non-destructive effect, and Lean 4 invariant as typed LeanUI graph nodes.',
        how: 'Adding pages, importing vectors, or placing elements syncs the procedural DAG automatically with 0 verifier errors.',
        targetSelector: '#psToggleSplitBtn, #pdfStage',
        placement: 'bottom',
        tryItLabel: 'Toggle Graph ⇄ PDF Split',
        tryItActions: [{ kind: 'click', selector: '#psToggleSplitBtn' }],
        liveAppHint: 'Drag the center resizer divider to give more room to either the Procedural Graph or the Print Paper Viewport.',
        prepareActions: [{ kind: 'click', selector: '#stagePdfBtn' }]
      },
      {
        id: 'pdf_wg_6_export_import',
        title: 'Export Real Binary `%PDF-1.7` & Lossless Re-Import',
        body: 'Click `⬇ .pdf` to download a real ISO 32000-1 binary `.pdf` openable in Adobe Acrobat, Preview, and Chrome, or click `⬆ Import` to load any LeanUI or external `.pdf` file back into the studio.',
        what: 'Pure-TypeScript binary PDF 1.7 encoder & parser with exact byte-offset `xref` table, `startxref`, and `%%EOF`.',
        why: 'Zero external runtime dependencies — produces real archival-ready PDFs directly inside the browser, CLI, or MCP server.',
        how: 'LeanUI PDFs embed a lossless state stream while external PDFs automatically extract `/MediaBox` geometry and text runs.',
        targetSelector: '#psExportPdfBtn, #pdfStage',
        placement: 'bottom',
        liveAppHint: 'Inspect the live binary byte size directly in the top-left viewport HUD badge.',
        prepareActions: [{ kind: 'click', selector: '#stagePdfBtn' }]
      }
    ],
    help: {
      summary: 'Adobe Acrobat / InDesign–class Dual-Mode PDF 1.7 / PDF/A-2b / PDF/UA-1 Studio combining multi-page print WYSIWYG editing, 16 tools, PDF 1.5 OCG layers, non-destructive print FX, real binary .pdf encoding/import, and 100% lossless Procedural Graph sync.',
      whenToUse: 'Use whenever designing verified technical specifications, invoices, interactive AcroForms, or multi-page print-ready PDFs directly inside LeanUI.',
      keyConcepts: [
        { term: 'Dual-Mode Graph ⇄ PDF Split', detail: 'Every PDF page, element, effect, and invariant projects losslessly into LeanUI SpecGraph nodes and round-trips back.' },
        { term: 'Real Binary PDF 1.7 Codec', detail: 'Emits authentic `%PDF-1.7` binaries with real drawing streams, `/OCProperties`, `/AcroForm`, `/Outlines`, `xref`, and `%%EOF`.' }
      ],
      shortcuts: [
        { keys: 'Ctrl/Cmd+Z / Ctrl/Cmd+Y', action: '40-Step PDF Undo / Redo (restores page index & selection)' },
        { keys: 'Delete / Backspace', action: 'Delete Selected PDF Element(s)' }
      ],
      proTips: [
        'Enable BLEED and MARGINS toggles in the PDF statusbar to verify print-press safe zones visually.',
        'Use ✒ +Vec to pull any verified Vector Studio illustration onto your current PDF page as native PDF vectors.'
      ],
      docsPath: 'guide-pdf-studio.html',
      relatedFeatureIds: ['pdf_studio_acroform_print_fx_and_lean4', 'cad_studio_2d_3d_wysiwyg_and_graph']
    },
    showcase: [
      { id: 'pdf_wg_b1', caption: 'Open 📄 PDF Studio with the 2-page Verified Engineering Spec', targetSelector: '#stagePdfBtn', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#stagePdfBtn' }] },
      { id: 'pdf_wg_b2', caption: 'Inspect Pages, OCG Layers & Page Elements on the right rail', targetSelector: '.ps-right-rail', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.ps-right-rail' }] },
      { id: 'pdf_wg_b3', caption: 'Toggle ◫ Graph ⇄ PDF live bidirectional split mode', targetSelector: '#psToggleSplitBtn', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '#psToggleSplitBtn' }] },
      { id: 'pdf_wg_b4', caption: 'Return to full WYSIWYG paper view and open Props & Print FX', targetSelector: '[data-ps-tab="props"]', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#psToggleSplitBtn' }, { kind: 'click', selector: '[data-ps-tab="props"]' }] },
      { id: 'pdf_wg_b5', caption: 'Export real binary ISO 32000-1 .pdf directly from the topbar', targetSelector: '#psExportPdfBtn', durationMs: 1700, cursorClick: false, actions: [{ kind: 'pulse', selector: '#psExportPdfBtn' }] }
    ]
  },
  {
    id: 'pdf_studio_acroform_print_fx_and_lean4',
    title: 'PDF AcroForms, OWL 2 / PDF/UA Ontology & 10 Lean 4 Proofs',
    shortTitle: 'PDF Proofs & OWL',
    tagline: 'Certify interactive AcroForms, PDF/UA accessibility & binary xref soundness with 10 zero-sorry Lean 4 + OWL 2 theorems.',
    category: 'verification',
    difficulty: 'advanced',
    estimatedMinutes: 7,
    order: 51,
    stageModes: ['pdf'],
    learningPresetKey: 'counter',
    tags: ['pdf', 'lean4', 'owl', 'shacl', 'pdfua', 'acroform', 'auto-repair', 'cli', 'mcp'],
    steps: [
      {
        id: 'pdf_fx_1_acroform',
        title: 'Author Interactive AcroForm Inputs, Checkboxes & Digital Signatures',
        body: 'Switch to the Compliance AcroForm template or use the `⌨`, `☑`, and `✍` tools to add real `/FT /Tx`, `/FT /Btn`, and `/FT /Sig` AcroForm widgets.',
        what: 'Standards-compliant interactive PDF AcroForm widgets with guaranteed unique field names.',
        why: 'Duplicate or empty AcroForm field names break form submission in Adobe Acrobat and enterprise PDF workflows.',
        how: 'Theorem `pdf_acroform_unique_fields` continuously verifies every AcroForm widget across all pages.',
        targetSelector: '#psTemplateSelect, #pdfStage',
        placement: 'bottom',
        liveAppHint: 'All AcroForm widgets compile into real `/AcroForm /Fields [...]` dictionaries inside the exported `.pdf`.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stagePdfBtn' }]
      },
      {
        id: 'pdf_fx_2_pdfua',
        title: 'Enforce PDF/UA-1 Accessibility (Alt-Text & ≥ 6 pt Legibility)',
        body: 'Every figure, bar chart, and text block is continuously audited against ISO 14289-1 (PDF/UA-1) accessibility rules for non-empty `altText` and ≥ 6 pt typography.',
        what: 'Automated mathematical accessibility checking built directly into the PDF verifier.',
        why: 'Catches missing figure descriptions and unreadable micro-type before documents ever reach publication.',
        how: 'Proved by `pdf_ua_alt_text_coverage` and `pdf_typography_legibility`.',
        targetSelector: '[data-ps-tab="proofs"], #pdfStage',
        placement: 'left',
        liveAppHint: 'Edit `PDF/UA Alt-Text` on any selected figure or bar chart inside the `◈ Props` tab.',
        prepareActions: [{ kind: 'click', selector: '#stagePdfBtn' }, { kind: 'click', selector: '[data-ps-tab="proofs"]' }]
      },
      {
        id: 'pdf_fx_3_owl',
        title: 'Analyze PDF/UA Document Structure with the Reusable OWL 2 / SHACL Engine',
        body: 'Open the `🕸 OWL` tab to explore inferred `pdf:Page`, `pdf:OcgLayer`, `pdf:TypographyBlock`, `pdf:AcroFormField`, and `pdf:Bookmark` classes, filter SPARQL-style triples, or switch live to `LeanUI Core Graph`.',
        what: 'Full integration with `@leanui/core/ontology` for semantic document structure analysis.',
        why: 'Verifies page membership, OCG layer assignment, and bookmark targets as formal SHACL shape constraints.',
        how: 'Export `.ttl` (RDF Turtle) or `.jsonld` directly from the OWL tab.',
        targetSelector: '[data-ps-tab="ontology"], #pdfStage',
        placement: 'left',
        tryItLabel: 'Open 🕸 OWL Document Ontology Tab',
        tryItActions: [{ kind: 'click', selector: '[data-ps-tab="ontology"]' }],
        liveAppHint: 'Filter predicates like `pdf:onPage` or `pdf:onLayer` in the SPARQL-style search box.',
        prepareActions: [{ kind: 'click', selector: '#stagePdfBtn' }, { kind: 'click', selector: '[data-ps-tab="ontology"]' }]
      },
      {
        id: 'pdf_fx_4_autorepair',
        title: 'Run 1-Click Formal Auto-Repair to Restore 10/10 QED',
        body: 'If a document has off-page clipping, missing alt-text, duplicate AcroForm names, orphan layers, or broken bookmarks, click `✨ Auto-Repair` inside `λ 10/10` to fix every violation deterministically.',
        what: 'Deterministic `autoRepairPdfDocument()` solver restoring full 10/10 QED compliance.',
        why: 'Eliminates manual preflight hunting across multi-page documents.',
        how: 'Clamps out-of-bounds elements into MediaBox, deduplicates IDs/fields, raises sub-6pt fonts, and fixes bookmark ranges.',
        targetSelector: '#psAutoRepairBtn, #pdfStage',
        placement: 'left',
        liveAppHint: 'Auto-Repair logs every exact fix applied so you can audit every change.',
        prepareActions: [{ kind: 'click', selector: '#stagePdfBtn' }, { kind: 'click', selector: '[data-ps-tab="proofs"]' }]
      },
      {
        id: 'pdf_fx_5_lean4',
        title: 'Inspect & Export Sorry-Free Lean 4.14.0 PDF Proofs',
        body: 'Review all 10 QED theorem cards and the generated zero-sorry Lean 4 specification (`pdf_xref_binary_soundness`, `pdf_ontology_semantic_consistent`, etc.), then click `⬇ .lean` to check it with the real `lean` kernel.',
        what: 'Machine-checked Lean 4.14.0 proof artifact certifying both visual geometry and binary PDF structure.',
        why: 'Guarantees that exported PDFs satisfy strict formal publication invariants with zero `sorry`.',
        how: 'Compiled via `generatePdfLean4Spec()` and verified directly by `lean <spec>.lean`.',
        targetSelector: '.ps-lean-preview, #psExportLeanBtn',
        placement: 'left',
        liveAppHint: 'Look for the green `✓ 10/10 QED` pill in the topbar as you edit any element.',
        prepareActions: [{ kind: 'click', selector: '#stagePdfBtn' }, { kind: 'click', selector: '[data-ps-tab="proofs"]' }]
      },
      {
        id: 'pdf_fx_6_cli_mcp',
        title: 'Automate Verified PDF Pipelines via CLI `leanui pdf` & 5 MCP Tools',
        body: 'Run `leanui pdf technical_spec_report --pdf out.pdf --svg page1.svg --ttl out.ttl --lean out.lean` in CI, or call the 5 `leanui_pdf_*` MCP tools (130 total tools) from AI agents.',
        what: 'Full headless CLI and Rule 11 MCP Server parity across every PDF authoring, inspection, repair, and sync workflow.',
        why: 'Lets CI pipelines and autonomous agents generate, audit, merge, and formally certify PDFs without a browser.',
        how: 'Backed by the exact same zero-DOM `@leanui/core/pdf-studio` library.',
        targetSelector: '#psProofPillBtn, #pdfStage',
        placement: 'bottom',
        liveAppHint: 'Pass `--repair --json` to `leanui pdf` for machine-readable CI preflight gating.',
        prepareActions: [{ kind: 'click', selector: '#stagePdfBtn' }]
      }
    ],
    help: {
      summary: 'Formal Lean 4 verification (10/10 QED, zero sorry), reusable OWL 2 / SHACL PDF/UA ontology analysis, AcroForm uniqueness enforcement, 1-click Auto-Repair, CLI (`leanui pdf`), and 5 Rule 11 MCP tools.',
      whenToUse: 'Use whenever certifying PDF/A-2b archival compliance, PDF/UA-1 accessibility, AcroForm integrity, or integrating verified PDF generation into CI/MCP workflows.',
      keyConcepts: [
        { term: '10 Formal PDF + OWL Theorems', detail: 'Covers ISO MediaBox, OCG layers, ID uniqueness, zero clipping, ≥6pt legibility, alt-text, AcroForm names, bookmarks, binary xref/%%EOF, and OWL consistency.' },
        { term: 'Zero-Sorry Lean 4 Kernel Certification', detail: 'Emits a standalone `.lean` certificate verified directly by Lean 4.14.0.' }
      ],
      shortcuts: [
        { keys: '✓ 10/10 QED Pill', action: 'Jump straight to the 10-theorem Lean 4 Proofs & Auto-Repair inspector' }
      ],
      proTips: [
        'Run `leanui pdf technical_spec_report --pdf out.pdf --lean out.lean && lean out.lean` to verify both the binary PDF and its Lean 4 proof in CI.',
        'Switch the OWL tab between PDF/UA Knowledge Graph and LeanUI Core Graph to inspect cross-domain semantic consistency.'
      ],
      docsPath: 'guide-pdf-studio.html',
      relatedFeatureIds: ['pdf_studio_wysiwyg_and_graph_split', 'semantic_ontology_graph_analysis']
    },
    showcase: [
      { id: 'pdf_fx_b1', caption: 'Open 📄 PDF Studio and switch to the 🕸 OWL Document Ontology tab', targetSelector: '[data-ps-tab="ontology"]', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#stagePdfBtn' }, { kind: 'click', selector: '[data-ps-tab="ontology"]' }] },
      { id: 'pdf_fx_b2', caption: 'Inspect inferred PDF/UA classes and SHACL consistency summary', targetSelector: '.ps-right-body', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.ps-right-body' }] },
      { id: 'pdf_fx_b3', caption: 'Open the λ 10/10 Proofs tab to view all 10 formal Lean 4 theorems', targetSelector: '[data-ps-tab="proofs"]', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-ps-tab="proofs"]' }] },
      { id: 'pdf_fx_b4', caption: 'Inspect the sorry-free Lean 4 specification preview', targetSelector: '.ps-lean-preview', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.ps-lean-preview' }] },
      { id: 'pdf_fx_b5', caption: 'Export the Lean 4 certificate directly with ⬇ .lean', targetSelector: '#psExportLeanBtn', durationMs: 1600, cursorClick: false, actions: [{ kind: 'pulse', selector: '#psExportLeanBtn' }] }
    ]
  },
  {
    id: 'markdown_studio_wysiwyg_and_graph_split',
    title: 'Dual-Mode Markdown Studio (GFM WYSIWYG / Source ⇄ Graph)',
    shortTitle: 'Markdown Studio',
    tagline: 'Author CommonMark + GFM documents with Frontmatter, Mermaid, Math, Non-Destructive Publishing FX & live Procedural Graph split.',
    category: 'design',
    difficulty: 'intermediate',
    estimatedMinutes: 7,
    order: 52,
    stageModes: ['markdown', 'markdown_split'],
    learningPresetKey: 'counter',
    tags: ['markdown', 'gfm', 'commonmark', 'frontmatter', 'mermaid', 'math', 'toc', 'pdf', 'wysiwyg', 'graph', 'lean4'],
    steps: [
      {
        id: 'md_wg_1_open',
        title: 'Open 📝 MD Studio (CommonMark + GFM WYSIWYG)',
        body: 'Click `📝 MD` in the top stage bar to open LeanUI’s Obsidian / Typora–class Markdown Studio loaded with RFC-042.',
        what: 'Zero-DOM reusable Markdown AST engine with YAML frontmatter, GitHub alert callouts, tables, checklists, Mermaid diagrams, and display math.',
        why: 'Keeps technical specifications, RFCs, and API documentation formally verified and synchronized with live LeanUI graphs.',
        how: 'Powered by `@leanui/core/markdown-studio` (`parseMarkdownToDocument` + `renderMarkdownToHtml`).',
        targetSelector: '#stageMarkdownBtn, #markdownStage',
        placement: 'bottom',
        tryItLabel: 'Open 📝 MD Studio',
        tryItActions: [{ kind: 'click', selector: '#stageMarkdownBtn' }],
        liveAppHint: 'Switch between RFC-042 Spec, SDK & MCP API, Release Notes, and Blank .md from the top template selector.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageMarkdownBtn' }]
      },
      {
        id: 'md_wg_2_blocks',
        title: 'Insert Structured GFM Blocks from the 14-Tool Left Rail',
        body: 'Click any tool on the left rail (`H1`, `H2`, `H3`, `¶`, `</>`, `❝`, `☑`, `⊞`, `⬡`, `∑`, `🖼`, `—`, `¹`) to insert headings, callouts, interactive task checklists, GFM tables, Mermaid diagrams, or LaTeX math.',
        what: '11 typed Markdown AST block kinds with interactive task checkbox toggling right inside WYSIWYG preview.',
        why: 'Eliminates syntax guesswork while maintaining 100% lossless CommonMark + GFM serialization.',
        how: 'Every edit records a snapshot on the 40-step Undo/Redo stack (`Ctrl+Z` / `Ctrl+Y`).',
        targetSelector: '.ms-tool-rail, #markdownStage',
        placement: 'right',
        liveAppHint: 'Click any task checkbox directly in the article to toggle `- [x]` ↔ `- [ ]` live.',
        prepareActions: [{ kind: 'click', selector: '#stageMarkdownBtn' }]
      },
      {
        id: 'md_wg_3_modes',
        title: 'Switch Between WYSIWYG, Source | Preview Split & Raw `.md`',
        body: 'Use the view mode selector in the topbar to switch effortlessly between clean `WYSIWYG`, side-by-side `Source | Preview`, and full `Raw .md` editing.',
        what: 'Three synchronized authoring perspectives over a single canonical Markdown AST.',
        why: 'Lets you write fast in raw Markdown syntax while instantly inspecting rendered tables, alerts, and Auto-TOC.',
        how: 'Edits in the raw `.md` textarea re-parse cleanly via `syncFromRawMarkdown()`.',
        targetSelector: '#msViewModeSelect, #markdownStage',
        placement: 'bottom',
        liveAppHint: 'Try `Source | Preview` to see YAML frontmatter and rendered HTML side-by-side.',
        prepareActions: [{ kind: 'click', selector: '#stageMarkdownBtn' }]
      },
      {
        id: 'md_wg_4_fx',
        title: 'Edit Frontmatter, Outline & Non-Destructive Publishing FX',
        body: 'Use `☰ Outline` for live heading navigation & YAML frontmatter editing, and `◈ Props` to toggle non-destructive Auto-TOC, Auto Section Numbering, Reading Time Banner, and Reference Links Appendix.',
        what: 'Non-destructive publishing filters that enhance rendered HTML and exports without mutating your Markdown source blocks.',
        why: 'Lets you publish numbered RFCs or clean draft-stripped releases in one click.',
        how: 'Toggle any transform ON/OFF inside the `◈ Props` tab.',
        targetSelector: '[data-ms-tab="props"], #markdownStage',
        placement: 'left',
        tryItLabel: 'Open Props & Publishing FX Tab',
        tryItActions: [{ kind: 'click', selector: '[data-ms-tab="props"]' }],
        liveAppHint: 'Toggle `Auto Section Numbering` ON to prepend `1.`, `2.`, `2.1` dynamically across every section heading.',
        prepareActions: [{ kind: 'click', selector: '#stageMarkdownBtn' }, { kind: 'click', selector: '[data-ms-tab="props"]' }]
      },
      {
        id: 'md_wg_5_split',
        title: 'Toggle ◫ Graph ⇄ MD Live Bidirectional Procedural Split',
        body: 'Click `◫ Graph ⇄ MD` in the topbar to open the live Procedural Markdown Node Graph side-by-side with your document.',
        what: '100% lossless bidirectional synchronization (`markdownDocumentToSpecGraph` ↔ `specGraphToMarkdownDocument`).',
        why: 'Visualizes document headings, sections, blocks, transforms, and formal invariants as a verified LeanUI DAG.',
        how: 'Inserting blocks or switching templates updates the Studio Graph with 0 verifier errors.',
        targetSelector: '#msToggleSplitBtn, #markdownStage',
        placement: 'bottom',
        tryItLabel: 'Toggle Graph ⇄ MD Split',
        tryItActions: [{ kind: 'click', selector: '#msToggleSplitBtn' }],
        liveAppHint: 'Drag the split divider handle to balance canvas and article widths.',
        prepareActions: [{ kind: 'click', selector: '#stageMarkdownBtn' }]
      },
      {
        id: 'md_wg_6_export',
        title: 'Export `.md`, Standalone HTML5 & Direct Binary PDF 1.7',
        body: 'Export lossless `.md`, XSS-safe standalone `.html`, or click `⬇ .pdf` to compile your Markdown straight through LeanUI’s ISO 32000-1 Binary PDF 1.7 engine with bookmarks and running headers!',
        what: 'Unified multi-format publishing directly from the Markdown AST with zero external dependencies.',
        why: 'Turns a single verified RFC into web docs, GitHub READMEs, and archival print PDFs in one click.',
        how: 'Backed by `serializeMarkdownDocument`, `renderMarkdownToHtml`, and `markdownDocumentToPdfDocument`.',
        targetSelector: '#msExportPdfBtn, #markdownStage',
        placement: 'bottom',
        liveAppHint: 'Click `⬆ Import` to bring any external `.md` file into LeanUI for instant 10-theorem auditing.',
        prepareActions: [{ kind: 'click', selector: '#stageMarkdownBtn' }]
      }
    ],
    help: {
      summary: 'Obsidian / Typora / GFM–class Dual-Mode Markdown Studio featuring WYSIWYG, Source | Preview, and Raw `.md` modes, 14 GFM block tools, YAML frontmatter, non-destructive publishing transforms, direct Markdown → PDF 1.7 compilation, and 100% lossless Procedural Graph sync.',
      whenToUse: 'Use whenever writing verified RFCs, technical guides, API docs, or release changelogs with guaranteed heading hierarchy, anchor integrity, and multi-format export.',
      keyConcepts: [
        { term: 'Dual-Mode Graph ⇄ Markdown Sync', detail: 'Projects YAML frontmatter, section hierarchy, blocks, transforms, and Lean 4 invariants into LeanUI SpecGraph nodes and round-trips losslessly.' },
        { term: 'Direct Markdown → PDF 1.7 Bridge', detail: 'Compiles Markdown documents directly into real ISO 32000-1 binary PDFs with bookmarks and 10/10 QED.' }
      ],
      shortcuts: [
        { keys: 'Ctrl/Cmd+Z / Ctrl/Cmd+Y', action: '40-Step Markdown Undo / Redo (restores selection)' },
        { keys: 'Delete / Backspace', action: 'Delete Selected Markdown Block' }
      ],
      proTips: [
        'Use `Source | Preview` mode when editing complex tables or Mermaid flowcharts so you see live rendered output beside raw GFM.',
        'Click `⬇ .pdf` to generate an archival PDF/A-2b document straight from your Markdown outline.'
      ],
      docsPath: 'guide-markdown-studio.html',
      relatedFeatureIds: ['markdown_studio_owl_pdf_and_lean4', 'pdf_studio_wysiwyg_and_graph_split']
    },
    showcase: [
      { id: 'md_wg_b1', caption: 'Open 📝 MD Studio with the verified RFC-042 Markdown document', targetSelector: '#stageMarkdownBtn', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#stageMarkdownBtn' }] },
      { id: 'md_wg_b2', caption: 'Inspect the YAML Frontmatter, Heading Outline & AST Blocks', targetSelector: '.ms-right-rail', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.ms-right-rail' }] },
      { id: 'md_wg_b3', caption: 'Toggle ◫ Graph ⇄ MD live bidirectional procedural split mode', targetSelector: '#msToggleSplitBtn', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '#msToggleSplitBtn' }] },
      { id: 'md_wg_b4', caption: 'Return to full Markdown Studio and open Non-Destructive Publishing FX', targetSelector: '[data-ms-tab="props"]', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#msToggleSplitBtn' }, { kind: 'click', selector: '[data-ms-tab="props"]' }] },
      { id: 'md_wg_b5', caption: 'Compile directly to Binary PDF 1.7 or standalone HTML5 from the topbar', targetSelector: '#msExportPdfBtn', durationMs: 1700, cursorClick: false, actions: [{ kind: 'pulse', selector: '#msExportPdfBtn' }] }
    ]
  },
  {
    id: 'markdown_studio_owl_pdf_and_lean4',
    title: 'Markdown OWL 2 Ontology, XSS Safety & 10 Lean 4 Proofs',
    shortTitle: 'Markdown Proofs',
    tagline: 'Prove WCAG monotonic headings, unique slugs, XSS-safe URLs, rectangular GFM tables & OWL 2 consistency with 1-click Auto-Repair.',
    category: 'verification',
    difficulty: 'advanced',
    estimatedMinutes: 7,
    order: 53,
    stageModes: ['markdown'],
    learningPresetKey: 'counter',
    tags: ['markdown', 'lean4', 'owl', 'shacl', 'xss', 'wcag', 'auto-repair', 'cli', 'mcp'],
    steps: [
      {
        id: 'md_pr_1_wcag',
        title: 'Prove Single H1, Monotonic Headings & Unique Anchor Slugs',
        body: 'LeanUI continuously verifies `md_single_h1_root`, `md_heading_hierarchy_monotonic` (zero H1→H3 jumps), and `md_unique_heading_slugs` across every Markdown document.',
        what: 'Automated WCAG outline soundness checked mathematically on every edit.',
        why: 'Prevents broken screen-reader outlines and colliding GitHub `#anchor` fragment links.',
        how: 'Open `λ 10/10` to inspect live theorem statuses and formulas.',
        targetSelector: '[data-ms-tab="proofs"], #markdownStage',
        placement: 'left',
        liveAppHint: 'Edit any heading level in `◈ Props` to watch the theorem pill react in real time.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageMarkdownBtn' }, { kind: 'click', selector: '[data-ms-tab="proofs"]' }]
      },
      {
        id: 'md_pr_2_security',
        title: 'Enforce XSS-Safe URLs, Alt-Text, Tagged Code & Rectangular Tables',
        body: 'Theorems `md_safe_url_schemes`, `md_images_have_alt_text`, `md_internal_links_valid`, `md_code_fences_tagged`, and `md_tables_rectangular` guarantee clean, secure Markdown before publishing.',
        what: 'Five structural, security, and accessibility theorems verified continuously.',
        why: 'Blocks `javascript:` XSS links, missing alt-text, broken `[^footnote]` citations, untagged code blocks, and ragged GFM tables.',
        how: 'Every theorem maps directly to a decidable Lean 4 certificate field.',
        targetSelector: '.ms-right-body, #markdownStage',
        placement: 'left',
        liveAppHint: 'All links rendered in HTML preview automatically neutralize unsafe schemes.',
        prepareActions: [{ kind: 'click', selector: '#stageMarkdownBtn' }, { kind: 'click', selector: '[data-ms-tab="proofs"]' }]
      },
      {
        id: 'md_pr_3_owl',
        title: 'Explore Reusable OWL 2 / SHACL Markdown Knowledge Graph',
        body: 'Open `🕸 OWL` to inspect inferred `md:SectionHeading`, `md:CodeBlock`, `md:TableBlock`, `md:FigureBlock`, and `md:FootnoteDef` hierarchies, filter `md:inSection` / `md:linksToHeading` triples, or toggle to `LeanUI Core Graph`.',
        what: 'Full semantic analysis powered by `@leanui/core/ontology` with RDF Turtle (`.ttl`) and JSON-LD export.',
        why: 'Turns engineering docs into queryable, SHACL-validated knowledge graphs.',
        how: 'Switch live between `Markdown KG` and `LeanUI Core Graph` inside the OWL tab.',
        targetSelector: '[data-ms-tab="ontology"], #markdownStage',
        placement: 'left',
        tryItLabel: 'Open 🕸 OWL Tab',
        tryItActions: [{ kind: 'click', selector: '[data-ms-tab="ontology"]' }],
        liveAppHint: 'Filter `md:citesFootnote` to inspect citation links across your document.',
        prepareActions: [{ kind: 'click', selector: '#stageMarkdownBtn' }, { kind: 'click', selector: '[data-ms-tab="ontology"]' }]
      },
      {
        id: 'md_pr_4_autorepair',
        title: 'Run 1-Click Formal Auto-Repair to Restore 10/10 QED',
        body: 'Click `✨ Auto-Repair` inside `λ 10/10` to fix missing frontmatter, duplicate H1s, skipped heading levels, duplicate slugs, missing alt-text, broken anchors, unsafe URLs, untagged fences, and ragged table rows automatically.',
        what: 'Deterministic `autoRepairMarkdownDocument()` solver restoring 10/10 QED compliance.',
        why: 'Makes importing messy external Markdown files effortless and safe.',
        how: 'Repairs all structural, security, and accessibility defects in a single atomic pass.',
        targetSelector: '#msAutoRepairBtn, #markdownStage',
        placement: 'left',
        liveAppHint: 'Import any external README via `⬆ Import` and hit `✨ Auto-Repair` to upgrade it to 10/10 QED.',
        prepareActions: [{ kind: 'click', selector: '#stageMarkdownBtn' }, { kind: 'click', selector: '[data-ms-tab="proofs"]' }]
      },
      {
        id: 'md_pr_5_lean4',
        title: 'Inspect & Export Machine-Checked Lean 4.14.0 Proofs',
        body: 'Inspect the generated Lean 4 specification preview inside `λ 10/10` and click `⬇ .lean` to download a standalone certificate verifiable directly by `lean`.',
        what: 'Complete Lean 4.14.0 certificate with zero unproven axioms proving all 10 Markdown invariants.',
        why: 'Brings formal verification rigor to every engineering specification and doc portal.',
        how: 'Generated by `generateMarkdownLean4Spec()` and checked by `lean <doc>.lean`.',
        targetSelector: '.ms-lean-preview, #msExportLeanBtn',
        placement: 'left',
        liveAppHint: 'Watch the green `✓ 10/10 QED` badge stay verified as you edit in WYSIWYG or Source mode.',
        prepareActions: [{ kind: 'click', selector: '#stageMarkdownBtn' }, { kind: 'click', selector: '[data-ms-tab="proofs"]' }]
      },
      {
        id: 'md_pr_6_cli_mcp',
        title: 'Automate Verified Markdown Pipelines via CLI & 5 MCP Tools',
        body: 'Run `leanui markdown architecture_rfc --md out.md --html out.html --pdf out.pdf --ttl out.ttl --lean out.lean` in CI, or call the 5 `leanui_markdown_*` MCP tools (135 total tools) from AI agents.',
        what: 'Full headless CLI and Rule 11 MCP Server parity across parsing, editing, auditing, multi-format export, and Graph sync.',
        why: 'Enables CI doc-quality gates and automated RFC/PDF publishing pipelines.',
        how: 'Powered by the exact same zero-DOM `@leanui/core/markdown-studio` package.',
        targetSelector: '#msProofPillBtn, #markdownStage',
        placement: 'bottom',
        liveAppHint: 'Pass `--repair --json` to `leanui md` for automated CI self-healing checks.',
        prepareActions: [{ kind: 'click', selector: '#stageMarkdownBtn' }]
      }
    ],
    help: {
      summary: 'Formal Lean 4 Markdown verification (10/10 QED), reusable OWL 2 / SHACL semantic ontology analysis, XSS URL safety enforcement, 1-click Auto-Repair, CLI (`leanui markdown` / `leanui md`), and 5 Rule 11 MCP tools.',
      whenToUse: 'Use whenever auditing engineering RFCs, documentation portals, or imported Markdown files for WCAG outlines, anchor integrity, XSS safety, and Lean 4 certification.',
      keyConcepts: [
        { term: '10 Formal Markdown + OWL Theorems', detail: 'Verifies frontmatter, single H1, monotonic heading levels, unique slugs, image alt-text, valid anchors/footnotes, XSS-safe URLs, tagged code fences, rectangular tables, and OWL consistency.' },
        { term: '1-Click Auto-Repair & Lean 4 Kernel Cert', detail: 'Deterministically fixes broken Markdown files and emits a standalone `.lean` certificate verified by Lean 4.14.0.' }
      ],
      shortcuts: [
        { keys: '✓ 10/10 QED Pill', action: 'Open the 10-theorem Lean 4 Proofs & Auto-Repair inspector' }
      ],
      proTips: [
        'Run `leanui md architecture_rfc --pdf out.pdf --lean out.lean && lean out.lean` in CI to produce a formally certified PDF straight from Markdown.',
        'Switch the OWL tab between `Markdown KG` and `LeanUI Core Graph` to query cross-domain semantic relationships.'
      ],
      docsPath: 'guide-markdown-studio.html',
      relatedFeatureIds: ['markdown_studio_wysiwyg_and_graph_split', 'pdf_studio_acroform_print_fx_and_lean4']
    },
    showcase: [
      { id: 'md_pr_b1', caption: 'Open 📝 MD Studio and switch to the 🕸 OWL Semantic Ontology tab', targetSelector: '[data-ms-tab="ontology"]', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#stageMarkdownBtn' }, { kind: 'click', selector: '[data-ms-tab="ontology"]' }] },
      { id: 'md_pr_b2', caption: 'Inspect inferred Markdown OWL classes and SHACL consistency', targetSelector: '.ms-right-body', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.ms-right-body' }] },
      { id: 'md_pr_b3', caption: 'Open λ 10/10 Proofs to verify all 10 formal Markdown theorems', targetSelector: '[data-ms-tab="proofs"]', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-ms-tab="proofs"]' }] },
      { id: 'md_pr_b4', caption: 'Inspect the generated Lean 4.14.0 specification preview', targetSelector: '.ms-lean-preview', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.ms-lean-preview' }] },
      { id: 'md_pr_b5', caption: 'Export the Lean 4 certificate directly with ⬇ .lean', targetSelector: '#msExportLeanBtn', durationMs: 1600, cursorClick: false, actions: [{ kind: 'pulse', selector: '#msExportLeanBtn' }] }
    ]
  },
  {
    id: 'excel_studio_wysiwyg_and_graph_split',
    title: 'Dual-Mode Microsoft Excel Studio: Live Formula Engine, Charts & Graph ⇄ Workbook Split',
    shortTitle: 'Excel Studio',
    tagline: 'Author multi-sheet ECMA-376 OpenXML (.xlsx) financial models with 30+ live Excel functions, embedded SVG charts, conditional formatting, and 100% lossless Graph ⇄ Workbook sync',
    category: 'design',
    difficulty: 'intermediate',
    estimatedMinutes: 8,
    order: 54,
    stageModes: ['excel', 'excel_split'],
    learningPresetKey: 'counter',
    tags: ['excel', 'xlsx', 'ooxml', 'spreadsheet', 'formulas', 'charts', 'csv', 'pdf', 'wysiwyg', 'graph', 'lean4'],
    steps: [
      {
        id: 'xl_wg_1_open',
        title: 'Open Dual-Mode Microsoft Excel Studio',
        body: 'Click `📊 Excel` in the top stage bar to open the verified Financial P&L Model workbook with two worksheets (`P&L Summary` and `Assumptions`), live formula evaluation, conditional formatting, and embedded SVG charts.',
        what: 'Zero-DOM ECMA-376 OpenXML (.xlsx) spreadsheet editor with live formula recalculation and embedded charts.',
        why: 'Traditional spreadsheets break silently with circular references, `#DIV/0!`, or stale copies; LeanUI models every workbook as a typed, verifiable DAG.',
        how: 'Powered by `@leanui/core/excel-studio` (`createExcelWorkbookFromTemplate` + `evaluateExcelWorkbook`).',
        targetSelector: '#stageExcelBtn, #excelStage',
        placement: 'bottom',
        tryItLabel: 'Open 📊 Excel Studio',
        tryItActions: [{ kind: 'click', selector: '#stageExcelBtn' }],
        liveAppHint: 'Switch between Financial P&L Model, Inventory & BOM Tracker, Project KPI Scorecard, and Blank Workbook from the top selector.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageExcelBtn' }]
      },
      {
        id: 'xl_wg_2_formula_bar',
        title: 'Edit Formulas with Live Dependency Recalculation',
        body: 'Click any cell (such as `B4` or `F4`) and edit its value or Excel formula in the `fx` Formula Bar (`=SUM(B4:E4)`, `=IF(...)`, `=VLOOKUP(...)`, cross-sheet `Assumptions!B3`, or Named Ranges like `TaxRate`).',
        what: '30+ built-in Excel functions with real-time topological DAG evaluation and cycle detection.',
        why: 'Every downstream total, margin percentage, tax expense, and chart bar updates deterministically in milliseconds.',
        how: 'Press Enter in `#xsFormulaInput` or click `∑ SUM` / `μ AVG` to commit an undoable workbook snapshot.',
        targetSelector: '#xsFormulaInput, #excelStage',
        placement: 'bottom',
        liveAppHint: 'Click `fx` in the toolbar to toggle raw formula inspection across every cell.',
        prepareActions: [{ kind: 'click', selector: '#stageExcelBtn' }]
      },
      {
        id: 'xl_wg_3_sheets_and_charts',
        title: 'Manage Worksheets, Named Ranges & Conditional Rules',
        body: 'Use the bottom sheet tabs or the `☰ Sheets` inspector to switch between `P&L Summary` and `Assumptions`, inspect Named Ranges (`TaxRate`, `QuarterlyRevenue`), and toggle conditional formatting highlights.',
        what: 'Multi-sheet workbook navigation with live conditional formatting (`gt`, `lt`, `gte`, `lte`, `eq`, `contains`).',
        why: 'Separating driver assumptions from financial outputs makes models auditable and reusable.',
        how: 'Switch tabs via `[data-xl-tab-idx]` or click `+` to add a new worksheet.',
        targetSelector: '.xs-sheet-tabs, #excelStage',
        placement: 'top',
        liveAppHint: 'Toggle a conditional formatting rule in `☰ Sheets` to watch highlight cells update live.',
        prepareActions: [{ kind: 'click', selector: '#stageExcelBtn' }]
      },
      {
        id: 'xl_wg_4_cell_inspector',
        title: 'Format Cells, Number Styles & Trace Precedents',
        body: 'Open the `◈ Cell` right inspector tab to adjust number format (`currency`, `percent`, `integer`, `number`, `date`), bold weight, alignment, and inspect live formula precedents & dependents.',
        what: 'Non-destructive cell formatting plus exact precedent/dependent cell-reference tracing.',
        why: 'Tracing precedents immediately explains how any KPI cell is derived across sheets.',
        how: 'Backed by `evaluateExcelWorkbook` dependency graphs (`deps` and `dependents`).',
        targetSelector: '[data-xs-tab="cell"], #excelStage',
        placement: 'left',
        liveAppHint: 'Select a formula cell like `F10` (Net Profit) and view its exact precedent cells in `◈ Cell`.',
        prepareActions: [{ kind: 'click', selector: '#stageExcelBtn' }, { kind: 'click', selector: '[data-xs-tab="cell"]' }]
      },
      {
        id: 'xl_wg_5_split',
        title: 'Open Live Side-by-Side Graph ⇄ Excel Split',
        body: 'Click `◫ Graph ⇄ Excel` to project every worksheet, formula dependency edge, Named Range, chart, and Lean 4 invariant into the Studio Node Graph side-by-side with the live spreadsheet.',
        what: '100% lossless bidirectional synchronization (`excelWorkbookToSpecGraph` ↔ `specGraphToExcelWorkbook`).',
        why: 'Visualizing spreadsheet formula dependencies as a procedural node graph exposes architecture bottlenecks and lets LeanUI verify workbook invariants natively.',
        how: 'Click `#xsToggleSplitBtn` to open `excel_split` mode and drag the center resizer handle.',
        targetSelector: '#xsToggleSplitBtn, #excelStage',
        placement: 'bottom',
        tryItLabel: 'Toggle ◫ Graph ⇄ Excel Split',
        tryItActions: [{ kind: 'click', selector: '#xsToggleSplitBtn' }],
        liveAppHint: 'Inspect the synced workbook DAG nodes on the left alongside the live spreadsheet on the right.',
        prepareActions: [{ kind: 'click', selector: '#stageExcelBtn' }]
      },
      {
        id: 'xl_wg_6_export',
        title: 'Export Real Binary .xlsx, CSV & PDF 1.7 Reports',
        body: 'Click `⬇ .xlsx` to download a genuine ECMA-376 PKZIP OpenXML workbook that opens directly in Microsoft Excel, `⬇ .csv` for active-sheet CSV, `⬇ .pdf` for an ISO 32000-1 PDF 1.7 executive report, or `⬆ Import` to load external `.xlsx`/`.csv` files.',
        what: 'Zero-dependency pure-TS PKZIP + OpenXML SpreadsheetML binary encoder/decoder and Excel → PDF 1.7 compiler.',
        why: 'Real binary `.xlsx` interoperability ensures zero vendor lock-in while preserving formal verification.',
        how: 'Powered by `encodeExcelWorkbookToXlsxBytes`, `decodeXlsxBytesToWorkbook`, and `excelWorkbookToPdfDocument`.',
        targetSelector: '#xsExportXlsxBtn, #excelStage',
        placement: 'bottom',
        liveAppHint: 'Export `.xlsx` or `.pdf` directly from the Excel Studio toolbar.',
        prepareActions: [{ kind: 'click', selector: '#stageExcelBtn' }]
      }
    ],
    help: {
      summary: 'Dual-Mode Microsoft Excel Studio for authoring, evaluating, and exporting verified ECMA-376 OpenXML (`.xlsx`) workbooks with 30+ live Excel functions, embedded SVG charts, CSV/PDF 1.7 export, and 100% lossless bidirectional Graph ⇄ Excel sync.',
      whenToUse: 'Use whenever building financial models, BOM inventories, KPI scorecards, or auditing imported `.xlsx`/`.csv` spreadsheets with formal DAG verification.',
      keyConcepts: [
        { term: 'Pure-TS OOXML `.xlsx` Codec', detail: 'Encodes and decodes real PKZIP ECMA-376 SpreadsheetML archives (`[Content_Types].xml`, `xl/workbook.xml`, `xl/worksheets/sheet*.xml`, `xl/sharedStrings.xml`, `xl/styles.xml`) with zero external dependencies.' },
        { term: 'Lossless Graph ⇄ Excel Sync', detail: '`excelWorkbookToSpecGraph` projects sheets, cells, formula dependency wires, charts, and invariants into the Studio Node Graph; `specGraphToExcelWorkbook` reconstructs the exact workbook losslessly.' }
      ],
      shortcuts: [
        { keys: 'Ctrl/Cmd + Z / Y', action: 'Undo / Redo workbook edits (40-step snapshot stack)' },
        { keys: 'Arrow Keys / Enter / Tab', action: 'Navigate spreadsheet grid and commit Formula Bar edits' },
        { keys: 'Ctrl + ~', action: 'Toggle formula display mode (`fx`) across the grid' }
      ],
      proTips: [
        'Use Named Ranges (e.g. `TaxRate`, `QuarterlyRevenue`) inside formulas so both Excel and the Lean 4 verifier keep semantic intent explicit.',
        'Switch between the 4 built-in templates (`Financial P&L Model`, `Inventory & BOM Tracker`, `Project KPI Scorecard`, `Blank Workbook`) from the top-left selector.'
      ],
      docsPath: 'guide-excel-studio.html',
      relatedFeatureIds: ['excel_studio_ooxml_owl_and_lean4', 'markdown_studio_wysiwyg_and_graph_split']
    },
    showcase: [
      { id: 'xl_wg_b1', caption: 'Open 📊 Microsoft Excel Studio with the verified Financial P&L Model', targetSelector: '#stageExcelBtn', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#stageExcelBtn' }] },
      { id: 'xl_wg_b2', caption: 'Inspect the live fx Formula Bar and 30+ Excel function evaluator', targetSelector: '#xsFormulaInput', durationMs: 1800, cursorClick: false, actions: [{ kind: 'pulse', selector: '#xsFormulaInput' }] },
      { id: 'xl_wg_b3', caption: 'Inspect embedded SVG charts and bottom multi-sheet tabs', targetSelector: '.xs-sheet-tabs', durationMs: 1800, cursorClick: false, actions: [{ kind: 'pulse', selector: '.xs-sheet-tabs' }] },
      { id: 'xl_wg_b4', caption: 'Switch to ◫ Graph ⇄ Excel Split for live Formula DAG synchronization', targetSelector: '#xsToggleSplitBtn', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '#xsToggleSplitBtn' }] },
      { id: 'xl_wg_b5', caption: 'Export real binary ECMA-376 .xlsx or ISO 32000-1 PDF 1.7 reports', targetSelector: '#xsExportXlsxBtn', durationMs: 1700, cursorClick: false, actions: [{ kind: 'pulse', selector: '#xsExportXlsxBtn' }] }
    ]
  },
  {
    id: 'excel_studio_ooxml_owl_and_lean4',
    title: 'Formal Lean 4 Excel Proofs, OWL 2 Formula Knowledge Graph & 1-Click Auto-Repair',
    shortTitle: 'Excel Proofs',
    tagline: 'Prove 10 spreadsheet correctness theorems (DAG acyclicity, zero #DIV/0!, OOXML compliance, OWL consistency) with 0-sorry Lean 4.14.0 specs, CLI & 5 MCP tools',
    category: 'verification',
    difficulty: 'advanced',
    estimatedMinutes: 7,
    order: 55,
    stageModes: ['excel'],
    learningPresetKey: 'counter',
    tags: ['excel', 'xlsx', 'lean4', 'owl', 'shacl', 'dag', 'auto-repair', 'cli', 'mcp'],
    steps: [
      {
        id: 'xl_pr_1_open_proofs',
        title: 'Inspect the 10 Formal Excel + OWL Theorems',
        body: 'Click the `✓ 10/10 QED` status pill or the `λ 10/10` inspector tab to inspect all 10 formal spreadsheet verification theorems evaluated live on every cell change.',
        what: 'Continuous formal verification covering OOXML conformance, non-empty sheets, valid A1 refs, DAG acyclicity, zero `#DIV/0!`, zero `#REF!/#NAME?`, valid Named Ranges, Data Validation compliance, formula DAG coverage, and OWL consistency.',
        why: 'Eliminates silent spreadsheet errors in financial, engineering, and scientific models before export.',
        how: 'Powered by `verifyExcelWorkbook` in `@leanui/core/excel-studio`.',
        targetSelector: '[data-xs-tab="proofs"], #excelStage',
        placement: 'left',
        tryItLabel: 'Open λ 10/10 Proofs',
        tryItActions: [{ kind: 'click', selector: '#stageExcelBtn' }, { kind: 'click', selector: '[data-xs-tab="proofs"]' }],
        liveAppHint: 'Click the `λ 10/10` tab to review every QED theorem card.',
        prepareActions: [{ kind: 'click', selector: '#stageExcelBtn' }, { kind: 'click', selector: '[data-xs-tab="proofs"]' }]
      },
      {
        id: 'xl_pr_2_lean4_spec',
        title: 'Inspect the Machine-Checked Lean 4.14.0 Specification',
        body: 'Scroll the Lean 4 preview inside the `λ 10/10` tab to read the complete, standalone `LeanUI.ExcelStudio` module verified directly by Lean 4.14.0 with zero `sorry`.',
        what: 'Executable Lean 4 theorems including `xl_ooxml_conformant`, `xl_formula_dag_acyclic`, `xl_zero_div_by_zero`, and `xl_master_certification`.',
        why: 'Allows CI pipelines to run `lean workbook.lean` and attach a cryptographic proof certificate to financial or engineering deliverables.',
        how: 'Click `⬇ .lean` to export the standalone specification file.',
        targetSelector: '.xs-lean-preview, #excelStage',
        placement: 'left',
        liveAppHint: 'Click `⬇ .lean` to save the generated Lean 4.14.0 file.',
        prepareActions: [{ kind: 'click', selector: '#stageExcelBtn' }, { kind: 'click', selector: '[data-xs-tab="proofs"]' }]
      },
      {
        id: 'xl_pr_3_ontology',
        title: 'Query the Reusable OWL 2 / SHACL Excel Formula Knowledge Graph',
        body: 'Switch to the `🕸 OWL` tab to explore every workbook, worksheet, cell, formula dependency (`xl:dependsOn`), Named Range, and chart as an OWL 2 RL + SHACL semantic graph.',
        what: 'Shared `@leanui/core/ontology` reasoner with live RDF Turtle (`.ttl`) and JSON-LD (`.jsonld`) export plus predicate filtering.',
        why: 'Enables semantic impact queries across spreadsheets and the LeanUI Core Graph.',
        how: 'Toggle between `Excel Formula KG` and `LeanUI Core Graph`, or filter triples by `xl:dependsOn`.',
        targetSelector: '[data-xs-tab="ontology"], #excelStage',
        placement: 'left',
        liveAppHint: 'Filter triples by `xl:dependsOn` and export W3C RDF Turtle (`.ttl`).',
        prepareActions: [{ kind: 'click', selector: '#stageExcelBtn' }, { kind: 'click', selector: '[data-xs-tab="ontology"]' }]
      },
      {
        id: 'xl_pr_4_auto_repair',
        title: 'Run 1-Click Deterministic Auto-Repair',
        body: 'If an imported or edited workbook contains circular formulas (`#CYCLE!`), division-by-zero (`#DIV/0!`), broken references (`#REF!`), or out-of-range Data Validation values, click `✨ Auto-Repair` to deterministically heal the workbook back to 10/10 QED.',
        what: 'Deterministic repair pass that wraps risky divisions in `IFERROR(..., 0)`, breaks cycles safely, clamps validated numeric cells, and restores valid Named Ranges.',
        why: 'Turns broken real-world `.xlsx` files into formally verified workbooks in one click.',
        how: 'Backed by `autoRepairExcelWorkbook` in `@leanui/core/excel-studio`.',
        targetSelector: '#xsAutoRepairBtn, #excelStage',
        placement: 'left',
        liveAppHint: 'Try typing `=10/0` in a cell, observe `xl_zero_div_by_zero` fail, then click `✨ Auto-Repair` to watch it heal to `10/10 QED`.',
        prepareActions: [{ kind: 'click', selector: '#stageExcelBtn' }, { kind: 'click', selector: '[data-xs-tab="proofs"]' }]
      },
      {
        id: 'xl_pr_5_lean4',
        title: 'Verify & Export via CLI and 5 Rule 11 MCP Tools',
        body: 'Run `leanui excel financial_pnl_model --xlsx out.xlsx --csv out.csv --pdf out.pdf --ttl out.ttl --lean out.lean && lean out.lean` in CI, or invoke the 5 `leanui_excel_*` MCP tools (140 total MCP tools) from AI agents.',
        what: '100% parity across Browser Studio IDE, headless Node CLI (`leanui excel` / `leanui xlsx`), and JSON-RPC MCP Server.',
        why: 'Teams and autonomous agents can generate, audit, repair, and prove `.xlsx` spreadsheets identically in CI or local automation.',
        how: 'All surfaces import the exact same zero-DOM `@leanui/core/excel-studio` engine.',
        targetSelector: '#xsProofPillBtn, #excelStage',
        placement: 'bottom',
        liveAppHint: 'Try `leanui excel inventory_bom_tracker --xlsx bom.xlsx --lean bom.lean` in your terminal.',
        prepareActions: [{ kind: 'click', selector: '#stageExcelBtn' }]
      },
      {
        id: 'xl_pr_6_summary',
        title: 'Master Certification Complete',
        body: 'You now have end-to-end mastery of LeanUI Microsoft Excel Studio: ECMA-376 `.xlsx` binary I/O, 30+ live Excel formulas, embedded SVG charts, Graph ⇄ Excel split, OWL 2 Formula KG, and 10/10 Lean 4 verification.',
        what: 'Unified spreadsheet engineering workflow with mathematical guarantees.',
        why: 'Every exported `.xlsx`, `.csv`, `.pdf`, `.ttl`, and `.lean` artifact stays provably consistent.',
        how: 'Combine Excel Studio with PDF Studio and Markdown Studio to publish verified executive packages.',
        targetSelector: '#excelStage',
        placement: 'auto',
        liveAppHint: 'Click Finish to return to your verified workbook.',
        prepareActions: [{ kind: 'click', selector: '#stageExcelBtn' }]
      }
    ],
    help: {
      summary: 'Formal Lean 4 Microsoft Excel verification (10/10 QED), reusable OWL 2 / SHACL Formula Knowledge Graph analysis, 1-click Auto-Repair, CLI (`leanui excel` / `leanui xlsx`), and 5 Rule 11 MCP tools (140 total).',
      whenToUse: 'Use whenever auditing financial models, BOM tables, or imported `.xlsx` files for formula cycles, `#DIV/0!`, broken references, Data Validation bounds, and Lean 4 certification.',
      keyConcepts: [
        { term: '10 Formal Excel + OWL Theorems', detail: 'Verifies OOXML structure, non-empty sheets, valid A1 refs, DAG acyclicity, zero `#DIV/0!`, zero `#REF!/#NAME?`, valid Named Ranges, Data Validation compliance, formula DAG coverage, and OWL consistency.' },
        { term: '1-Click Auto-Repair & Lean 4 Kernel Cert', detail: 'Deterministically repairs broken formulas and emits a standalone `.lean` certificate verified directly by Lean 4.14.0.' }
      ],
      shortcuts: [
        { keys: '✓ 10/10 QED Pill', action: 'Open the 10-theorem Lean 4 Proofs & Auto-Repair inspector' }
      ],
      proTips: [
        'Run `leanui xlsx financial_pnl_model --xlsx model.xlsx --lean model.lean && lean model.lean` in CI to certify every spreadsheet release.',
        'Switch the OWL tab between `Excel Formula KG` and `LeanUI Core Graph` to query cross-domain semantic relationships.'
      ],
      docsPath: 'guide-excel-studio.html',
      relatedFeatureIds: ['excel_studio_wysiwyg_and_graph_split', 'markdown_studio_owl_pdf_and_lean4']
    },
    showcase: [
      { id: 'xl_pr_b1', caption: 'Open 📊 Excel Studio and switch to the 🕸 OWL Semantic Ontology tab', targetSelector: '[data-xs-tab="ontology"]', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#stageExcelBtn' }, { kind: 'click', selector: '[data-xs-tab="ontology"]' }] },
      { id: 'xl_pr_b2', caption: 'Inspect inferred Excel Formula KG classes and xl:dependsOn triples', targetSelector: '.xs-right-body', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.xs-right-body' }] },
      { id: 'xl_pr_b3', caption: 'Open λ 10/10 Proofs to verify all 10 formal Excel theorems', targetSelector: '[data-xs-tab="proofs"]', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-xs-tab="proofs"]' }] },
      { id: 'xl_pr_b4', caption: 'Inspect the generated Lean 4.14.0 specification preview', targetSelector: '.xs-lean-preview', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.xs-lean-preview' }] },
      { id: 'xl_pr_b5', caption: 'Export the Lean 4 certificate directly with ⬇ .lean', targetSelector: '#xsExportLeanBtn', durationMs: 1600, cursorClick: false, actions: [{ kind: 'pulse', selector: '#xsExportLeanBtn' }] }
    ]
  },
  {
    id: 'html_studio_wysiwyg_and_graph_split',
    title: 'Dual-Mode HTML5 & Semantic Web Studio: Sandboxed WYSIWYG / Code & Graph ⇄ HTML Split',
    shortTitle: 'HTML5 Studio',
    tagline: 'Author modern WCAG 2.2 AA semantic HTML5 + CSS3 pages visually or in raw code with 14 element tools, Desktop/Tablet/Mobile viewports, PDF 1.7 export & lossless Graph ⇄ HTML sync',
    category: 'design',
    difficulty: 'intermediate',
    estimatedMinutes: 8,
    order: 56,
    stageModes: ['html', 'html_split'],
    learningPresetKey: 'counter',
    tags: ['html', 'html5', 'css', 'css3', 'dom', 'wcag', 'a11y', 'xss', 'csp', 'wysiwyg', 'graph', 'pdf', 'lean4'],
    steps: [
      {
        id: 'html_wg_1_open',
        title: 'Open Dual-Mode HTML5 & Semantic Web Studio',
        body: 'Click `🌐 HTML` in the top stage bar to launch LeanUI’s HTML5 Studio loaded with a modern, WCAG 2.2 AA verified SaaS Landing Page inside a live sandboxed browser viewport.',
        what: 'Zero-DOM pure-TS HTML5 tokenizer, tree builder, CSS3 cascade serializer, and sandboxed live WYSIWYG preview.',
        why: 'Builds semantic landmarks (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`) with mathematical accessibility and security guarantees.',
        how: 'Powered by `@leanui/core/html-studio` (`createHtmlDocumentFromTemplate` + `serializeHtmlDocument`).',
        targetSelector: '#stageHtmlBtn, #htmlStage',
        placement: 'bottom',
        tryItLabel: 'Open 🌐 HTML Studio',
        tryItActions: [{ kind: 'click', selector: '#stageHtmlBtn' }],
        liveAppHint: 'Switch between SaaS Landing, Semantic Docs Portal, Reliability Dashboard, and Blank HTML5 from the top selector.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageHtmlBtn' }]
      },
      {
        id: 'html_wg_2_tools',
        title: 'Insert Semantic Elements from the 14-Tool Left Rail',
        body: 'Click any tool on the left rail (`hdr`, `nav`, `sec`, `h2`, `p`, `btn`, `a`, `img`, `frm`, `dtl`, `tbl`, `art`, `ftr`) to insert accessible HTML5 landmarks, forms with `<label for>`, `<details>` disclosures, or `<table>` blocks with `<caption>` and `<th scope="col">`.',
        what: '14 semantic HTML5 element presets following Modern Web Guidance best practices.',
        why: 'Native HTML5 elements provide keyboard navigation, ARIA roles, and screen-reader semantics out of the box.',
        how: 'Every insertion commits an immutable snapshot onto the 40-step Undo/Redo stack (`Ctrl+Z` / `Ctrl+Y`).',
        targetSelector: '.hs-tool-rail, #htmlStage',
        placement: 'right',
        liveAppHint: 'Click any element directly inside the live preview frame to select it in the DOM inspector.',
        prepareActions: [{ kind: 'click', selector: '#stageHtmlBtn' }]
      },
      {
        id: 'html_wg_3_modes_and_viewport',
        title: 'Switch Between WYSIWYG, Code | Preview & Responsive Viewports',
        body: 'Use `#hsViewModeSelect` to toggle between `WYSIWYG`, side-by-side `Code | Preview`, and `Raw HTML`, and switch `#hsViewportSelect` across `Desktop`, `Tablet 768px`, and `Mobile 390px`.',
        what: 'Live bidirectional HTML5 code and responsive viewport preview over a single canonical DOM AST.',
        why: 'Lets you verify mobile reflow and inspect clean serialized markup side-by-side in real time.',
        how: 'Clicking `Apply HTML` re-parses edited markup through `parseHtmlToDocument()`.',
        targetSelector: '#hsViewModeSelect, #htmlStage',
        placement: 'bottom',
        liveAppHint: 'Try `Code | Preview` with `Mobile 390px` to verify responsive layout and semantic markup together.',
        prepareActions: [{ kind: 'click', selector: '#stageHtmlBtn' }]
      },
      {
        id: 'html_wg_4_style_fx',
        title: 'Inspect Attributes, CSS3 Rules & Non-Destructive Publishing FX',
        body: 'Open the `◈ Style` inspector tab to edit element text, `id`, and `class`, inspect parsed CSS3 rules, and toggle non-destructive publishing transforms (`Inject WCAG Skip-to-Main Link`, `Inject Strict CSP Meta Policy`, `Enforce Lazy Image Loading`, `Minify HTML5 & CSS Output`).',
        what: 'Non-destructive security, performance, and accessibility publishing filters.',
        why: 'Hardens production HTML5 output with CSP headers and lazy image loading without mutating your authoring DOM.',
        how: 'Toggle any transform ON/OFF inside the `◈ Style` tab.',
        targetSelector: '[data-hs-tab="style"], #htmlStage',
        placement: 'left',
        tryItLabel: 'Open Style & Publishing FX Tab',
        tryItActions: [{ kind: 'click', selector: '[data-hs-tab="style"]' }],
        liveAppHint: 'Enable `Inject Strict CSP Meta Policy` and switch to `Code | Preview` to see the generated CSP `<meta>` header.',
        prepareActions: [{ kind: 'click', selector: '#stageHtmlBtn' }, { kind: 'click', selector: '[data-hs-tab="style"]' }]
      },
      {
        id: 'html_wg_5_split',
        title: 'Open Live Side-by-Side Graph ⇄ HTML5 Split',
        body: 'Click `◫ Graph ⇄ HTML` to project every semantic landmark, heading, interactive control, CSS rule count, and Lean 4 invariant into the Studio Node Graph alongside the live web page.',
        what: '100% lossless bidirectional synchronization (`htmlDocumentToSpecGraph` ↔ `specGraphToHtmlDocument`).',
        why: 'Turns web page DOM architecture into a formally verified procedural graph.',
        how: 'Click `#hsToggleSplitBtn` to open `html_split` mode and drag the center resizer handle.',
        targetSelector: '#hsToggleSplitBtn, #htmlStage',
        placement: 'bottom',
        tryItLabel: 'Toggle ◫ Graph ⇄ HTML Split',
        tryItActions: [{ kind: 'click', selector: '#hsToggleSplitBtn' }],
        liveAppHint: 'Inspect the live DOM landmark DAG on the left while editing the HTML5 page on the right.',
        prepareActions: [{ kind: 'click', selector: '#stageHtmlBtn' }]
      },
      {
        id: 'html_wg_6_export',
        title: 'Export Standalone `.html`, `.css` & Binary PDF 1.7',
        body: 'Click `⬇ .html` for standards-compliant standalone HTML5, `⬇ .css` for the extracted CSS3 stylesheet, `⬇ .pdf` for an ISO 32000-1 PDF 1.7 print document, or `⬆ Import` to load any external `.html` file for instant auditing.',
        what: 'Zero-dependency multi-format export and external HTML5 import.',
        why: 'Delivers clean production HTML5/CSS3 plus archival PDF deliverables from one verified source.',
        how: 'Backed by `serializeHtmlDocument`, `serializeCssRules`, and `htmlDocumentToPdfDocument`.',
        targetSelector: '#hsExportHtmlBtn, #htmlStage',
        placement: 'bottom',
        liveAppHint: 'Import any existing `.html` page via `⬆ Import` to run all 10 WCAG/XSS proofs immediately.',
        prepareActions: [{ kind: 'click', selector: '#stageHtmlBtn' }]
      }
    ],
    help: {
      summary: 'Dual-Mode HTML5 & Semantic Web Studio with 14 semantic element tools, sandboxed Desktop/Tablet/Mobile WYSIWYG + Code | Preview split, CSS3 rule inspector, non-destructive CSP/skip-link/lazy-image transforms, binary PDF 1.7 export, and 100% lossless Graph ⇄ HTML sync.',
      whenToUse: 'Use whenever designing landing pages, documentation portals, dashboards, or auditing external `.html` files for WCAG 2.2 AA and XSS safety.',
      keyConcepts: [
        { term: 'Sandboxed Live WYSIWYG Preview', detail: 'Renders inside `iframe[sandbox="allow-same-origin"]` with inline event handlers and scripts stripped while preserving live click-to-select DOM inspection.' },
        { term: 'Lossless Graph ⇄ HTML5 Sync', detail: '`htmlDocumentToSpecGraph` projects landmarks, headings, controls, and Lean 4 invariants into the Studio Graph and round-trips losslessly.' }
      ],
      shortcuts: [
        { keys: 'Ctrl/Cmd + Z / Y', action: '40-Step HTML5 DOM Undo / Redo' },
        { keys: 'Delete / Backspace', action: 'Delete selected DOM element' }
      ],
      proTips: [
        'Use `Code | Preview` mode with `Mobile 390px` to verify responsive CSS rules and markup simultaneously.',
        'Enable `Inject Strict CSP Meta Policy` before exporting standalone `.html` for hardened deployments.'
      ],
      docsPath: 'guide-html-studio.html',
      relatedFeatureIds: ['html_studio_a11y_owl_and_lean4', 'excel_studio_wysiwyg_and_graph_split']
    },
    showcase: [
      { id: 'html_wg_b1', caption: 'Open 🌐 HTML5 Studio with the verified SaaS Landing Page', targetSelector: '#stageHtmlBtn', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#stageHtmlBtn' }] },
      { id: 'html_wg_b2', caption: 'Inspect the 14-tool semantic HTML5 element rail', targetSelector: '.hs-tool-rail', durationMs: 1800, cursorClick: false, actions: [{ kind: 'pulse', selector: '.hs-tool-rail' }] },
      { id: 'html_wg_b3', caption: 'Open ◈ Style to inspect attributes, CSS3 rules & Publishing FX', targetSelector: '[data-hs-tab="style"]', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '[data-hs-tab="style"]' }] },
      { id: 'html_wg_b4', caption: 'Switch to ◫ Graph ⇄ HTML Split for live DOM DAG synchronization', targetSelector: '#hsToggleSplitBtn', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '#hsToggleSplitBtn' }] },
      { id: 'html_wg_b5', caption: 'Export standalone .html, .css, or Binary PDF 1.7 directly from the toolbar', targetSelector: '#hsExportHtmlBtn', durationMs: 1700, cursorClick: false, actions: [{ kind: 'pulse', selector: '#hsExportHtmlBtn' }] }
    ]
  },
  {
    id: 'html_studio_a11y_owl_and_lean4',
    title: 'Formal Lean 4 HTML5 WCAG & XSS Proofs, OWL 2 DOM Ontology & 1-Click Auto-Repair',
    shortTitle: 'HTML5 Proofs',
    tagline: 'Prove 10 HTML5 correctness theorems (landmarks, monotonic headings, img alt, interactive labels, zero XSS, OWL 2 consistency) with 0-sorry Lean 4.14.0 specs, CLI & 5 MCP tools',
    category: 'verification',
    difficulty: 'advanced',
    estimatedMinutes: 7,
    order: 57,
    stageModes: ['html'],
    learningPresetKey: 'counter',
    tags: ['html', 'html5', 'wcag', 'a11y', 'xss', 'csp', 'lean4', 'owl', 'shacl', 'auto-repair', 'cli', 'mcp'],
    steps: [
      {
        id: 'html_pr_1_open_proofs',
        title: 'Inspect All 10 Formal HTML5 + WCAG + XSS Theorems',
        body: 'Click the `✓ 10/10 QED` status pill or the `λ 10/10` inspector tab to inspect every live Lean 4 verification obligation covering doctype/lang, unique IDs, single `<main>`, monotonic headings, `img[alt]`, accessible interactive names, zero XSS, internal anchors, CSS3 rules, and OWL consistency.',
        what: 'Continuous formal verification of HTML Living Standard, WCAG 2.2 AA, and CSP/XSS invariants.',
        why: 'Catches accessibility regressions, broken `#id` links, and XSS vectors before code ever ships.',
        how: 'Powered by `verifyHtmlDocument` in `@leanui/core/html-studio`.',
        targetSelector: '[data-hs-tab="proofs"], #htmlStage',
        placement: 'left',
        tryItLabel: 'Open λ 10/10 Proofs',
        tryItActions: [{ kind: 'click', selector: '#stageHtmlBtn' }, { kind: 'click', selector: '[data-hs-tab="proofs"]' }],
        liveAppHint: 'Click `λ 10/10` to inspect each theorem card and live metrics.',
        prepareActions: [{ kind: 'click', selector: '#stageHtmlBtn' }, { kind: 'click', selector: '[data-hs-tab="proofs"]' }]
      },
      {
        id: 'html_pr_2_lean4_spec',
        title: 'Inspect the Machine-Checked Lean 4.14.0 Specification',
        body: 'Review the generated `LeanUI.HtmlStudio` Lean 4.14.0 proof module containing `html_valid_doctype_and_lang`, `html_wcag_heading_hierarchy`, `html_xss_security_clean`, and `html_master_certification` with zero `sorry`.',
        what: 'Standalone Lean 4 file verified directly by the Lean 4.14.0 kernel.',
        why: 'Provides a cryptographically verifiable accessibility and security certificate for web releases.',
        how: 'Click `⬇ .lean` to export the specification.',
        targetSelector: '.hs-lean-preview, #htmlStage',
        placement: 'left',
        liveAppHint: 'Export `.lean` and run `lean page.lean` in CI.',
        prepareActions: [{ kind: 'click', selector: '#stageHtmlBtn' }, { kind: 'click', selector: '[data-hs-tab="proofs"]' }]
      },
      {
        id: 'html_pr_3_ontology',
        title: 'Query the Reusable OWL 2 / SHACL HTML5 DOM Knowledge Graph',
        body: 'Switch to the `🕸 OWL` tab to explore every HTML5 document, semantic landmark, heading, interactive control, and CSS rule as an inferred OWL 2 RL + SHACL knowledge graph with `html:contains`, `html:referencesId`, and `html:labelsControl` triples.',
        what: 'Shared `@leanui/core/ontology` semantic reasoner with RDF Turtle (`.ttl`) and JSON-LD (`.jsonld`) export.',
        why: 'Enables structural semantic queries across HTML5 pages and the LeanUI Core Graph.',
        how: 'Toggle between `HTML5 DOM KG` and `LeanUI Core Graph` or filter by predicate.',
        targetSelector: '[data-hs-tab="ontology"], #htmlStage',
        placement: 'left',
        liveAppHint: 'Filter triples by `html:referencesId` or `html:labelsControl` to trace anchor and form bindings.',
        prepareActions: [{ kind: 'click', selector: '#stageHtmlBtn' }, { kind: 'click', selector: '[data-hs-tab="ontology"]' }]
      },
      {
        id: 'html_pr_4_auto_repair',
        title: 'Run 1-Click Deterministic Auto-Repair on Broken HTML',
        body: 'Import any legacy `.html` file containing `<script>` XSS tags, inline `onclick` handlers, missing `<main>`, duplicate `<h1>`, missing `alt` text, or broken `#anchors`, and click `✨ Auto-Repair` to deterministically heal it back to `10/10 QED`.',
        what: 'Deterministic repair pass for doctype, XSS sanitization, landmark wrapping, heading normalization, alt/aria labels, and anchor healing.',
        why: 'Modernizes and secures legacy HTML pages in a single click.',
        how: 'Backed by `autoRepairHtmlDocument` in `@leanui/core/html-studio`.',
        targetSelector: '#hsAutoRepairBtn, #htmlStage',
        placement: 'left',
        liveAppHint: 'Click `✨ Auto-Repair` anytime a theorem shows FAILED to heal the document automatically.',
        prepareActions: [{ kind: 'click', selector: '#stageHtmlBtn' }, { kind: 'click', selector: '[data-hs-tab="proofs"]' }]
      },
      {
        id: 'html_pr_5_lean4',
        title: 'Verify & Export via CLI (`leanui html`) and 5 Rule 11 MCP Tools',
        body: 'Run `leanui html saas_landing_page --html out.html --css out.css --pdf out.pdf --ttl out.ttl --lean out.lean && lean out.lean` in CI, or call the 5 `leanui_html_*` MCP tools (145 total MCP tools) from AI agents.',
        what: '100% parity across Browser Studio IDE, Node CLI, and JSON-RPC MCP Server.',
        why: 'Guarantees identical HTML5 verification and export results everywhere.',
        how: 'All surfaces run the exact same zero-DOM `@leanui/core/html-studio` engine.',
        targetSelector: '#hsProofPillBtn, #htmlStage',
        placement: 'bottom',
        liveAppHint: 'Try `leanui html semantic_docs_portal --html docs.html --lean docs.lean` in your terminal.',
        prepareActions: [{ kind: 'click', selector: '#stageHtmlBtn' }]
      },
      {
        id: 'html_pr_6_summary',
        title: 'HTML5 Certification Workflow Complete',
        body: 'You now master LeanUI Dual-Mode HTML5 Studio: semantic WYSIWYG & Code Split, responsive viewports, CSS3 rules, non-destructive CSP/a11y transforms, OWL 2 DOM KG, and 10/10 Lean 4 proofs.',
        what: 'End-to-end formally verified web authoring workflow.',
        why: 'Every exported `.html`, `.css`, `.pdf`, `.ttl`, and `.lean` artifact stays provably accessible and XSS-free.',
        how: 'Combine HTML5 Studio with Vector, Markdown, PDF, and Excel Studios for unified multi-format publishing.',
        targetSelector: '#htmlStage',
        placement: 'auto',
        liveAppHint: 'Click Finish to return to your verified HTML5 page.',
        prepareActions: [{ kind: 'click', selector: '#stageHtmlBtn' }]
      }
    ],
    help: {
      summary: 'Formal Lean 4 HTML5 verification (10/10 QED), WCAG 2.2 AA & zero-XSS static guarantees, reusable OWL 2 / SHACL DOM ontology, 1-click Auto-Repair, CLI (`leanui html`), and 5 Rule 11 MCP tools (145 total).',
      whenToUse: 'Use whenever auditing web pages, landing pages, or imported `.html` files for accessibility, CSP/XSS safety, semantic structure, and Lean 4 certification.',
      keyConcepts: [
        { term: '10 Formal HTML5 + WCAG + XSS Theorems', detail: 'Verifies doctype/lang/viewport, unique IDs, single `<main>` + landmarks, monotonic heading outline, `img[alt]`, accessible interactive names & tab order, zero XSS, internal anchors, CSS3 rules, and OWL consistency.' },
        { term: '1-Click Auto-Repair & Lean 4 Kernel Cert', detail: 'Deterministically heals broken legacy HTML and emits a standalone `.lean` certificate verified directly by Lean 4.14.0.' }
      ],
      shortcuts: [
        { keys: '✓ 10/10 QED Pill', action: 'Open the 10-theorem Lean 4 Proofs & Auto-Repair inspector' }
      ],
      proTips: [
        'Run `leanui html saas_landing_page --html index.html --lean index.lean && lean index.lean` in CI to formally certify every static web deploy.',
        'Switch the OWL tab between `HTML5 DOM KG` and `LeanUI Core Graph` to query cross-domain semantic relationships.'
      ],
      docsPath: 'guide-html-studio.html',
      relatedFeatureIds: ['html_studio_wysiwyg_and_graph_split', 'excel_studio_ooxml_owl_and_lean4']
    },
    showcase: [
      { id: 'html_pr_b1', caption: 'Open 🌐 HTML5 Studio and switch to the 🕸 OWL Semantic Ontology tab', targetSelector: '[data-hs-tab="ontology"]', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#stageHtmlBtn' }, { kind: 'click', selector: '[data-hs-tab="ontology"]' }] },
      { id: 'html_pr_b2', caption: 'Inspect inferred HTML5 DOM OWL classes and html:contains triples', targetSelector: '.hs-right-body', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.hs-right-body' }] },
      { id: 'html_pr_b3', caption: 'Open λ 10/10 Proofs to verify all 10 formal HTML5 & WCAG theorems', targetSelector: '[data-hs-tab="proofs"]', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-hs-tab="proofs"]' }] },
      { id: 'html_pr_b4', caption: 'Inspect the generated Lean 4.14.0 specification preview', targetSelector: '.hs-lean-preview', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.hs-lean-preview' }] },
      { id: 'html_pr_b5', caption: 'Export the Lean 4 certificate directly with ⬇ .lean', targetSelector: '#hsExportLeanBtn', durationMs: 1600, cursorClick: false, actions: [{ kind: 'pulse', selector: '#hsExportLeanBtn' }] }
    ]
  },
  {
    id: 'visio_studio_wysiwyg_and_graph_split',
    title: 'Dual-Mode Microsoft Visio (.vsdx) Studio: 14 Stencils, Swimlanes & Graph ⇄ Visio Split',
    shortTitle: 'Visio Studio',
    tagline: 'Author multi-page OPC .vsdx BPMN swimlane flowcharts, cloud architectures & org charts with orthogonal routing, drag-and-drop shapes, PDF 1.7 export & lossless Graph ⇄ Visio sync',
    category: 'design',
    difficulty: 'intermediate',
    estimatedMinutes: 8,
    order: 58,
    stageModes: ['visio', 'visio_split'],
    learningPresetKey: 'counter',
    tags: ['visio', 'vsdx', 'opc', 'bpmn', 'flowchart', 'swimlanes', 'architecture', 'svg', 'pdf', 'wysiwyg', 'graph', 'lean4'],
    steps: [
      {
        id: 'vs_wg_1_open',
        title: 'Open Dual-Mode Microsoft Visio (.vsdx) Studio',
        body: 'Click `❖ Visio` in the top stage bar to open LeanUI’s Microsoft Visio Studio loaded with the verified 2-page Cross-Functional BPMN Order Fulfillment diagram (`Order Fulfillment` and `Refund Escalation`).',
        what: 'Zero-DOM OPC OpenXML `.vsdx` diagramming engine with 14 Visio master stencils, cross-functional swimlanes, orthogonal connector routing, and multi-page tabs.',
        why: 'Traditional diagram tools lose semantic consistency when flows evolve; LeanUI proves connectivity, decision branching, and OPC `.vsdx` soundness continuously.',
        how: 'Powered by `@leanui/core/visio-studio` (`createVisioDocumentFromTemplate` + `renderVisioPageToSvg`).',
        targetSelector: '#stageVisioBtn, #visioStage',
        placement: 'bottom',
        tryItLabel: 'Open ❖ Visio Studio',
        tryItActions: [{ kind: 'click', selector: '#stageVisioBtn' }],
        liveAppHint: 'Switch between Order BPMN Swimlanes, Cloud Microservices, Engineering Org Chart, and Blank Diagram from the top selector.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'click', selector: '#stageVisioBtn' }]
      },
      {
        id: 'vs_wg_2_stencils',
        title: 'Insert & Drag 14 Master Visio Stencils on the Live Canvas',
        body: 'Click any stencil in the left rail (`End`, `Prc`, `◇`, `Sub`, `I/O`, `DB`, `Doc`, `Cld`, `Srv`, `Svc`, `Usr`, `Lan`, `Not`) to insert shapes automatically wired from your active selection, and drag any shape directly on the SVG canvas.',
        what: '14 authentic Visio master shapes with automatic connector wiring and pointer-drag geometry editing.',
        why: 'Lets architects draft complex BPMN workflows and cloud topologies rapidly while preserving clean orthogonal elbows.',
        how: 'Every edit records an immutable snapshot on the 40-step Undo/Redo stack (`Ctrl+Z` / `Ctrl+Y`).',
        targetSelector: '.vs-stencil-rail, #visioStage',
        placement: 'right',
        liveAppHint: 'Switch connector routing between `Orthogonal`, `Curved`, and `Straight` in the topbar.',
        prepareActions: [{ kind: 'click', selector: '#stageVisioBtn' }]
      },
      {
        id: 'vs_wg_3_pages_layers',
        title: 'Navigate Multi-Page Tabs & Toggle Diagram Layers',
        body: 'Use the bottom Visio page tabs (`Order Fulfillment`, `Refund Escalation`, `+`) or the `☰ Pages` inspector to switch drawing pages and toggle named Visio layers (`Swimlanes`, `Process Flow`, `Data & Docs`).',
        what: 'True multi-page `.vsdx` drawing workbook with per-layer visibility controls.',
        why: 'Separates cross-functional swimlane bands, process steps, and ERP data stores for clean executive reviews.',
        how: 'Click `[data-vs-tab-idx]` or toggle any layer button inside `☰ Pages`.',
        targetSelector: '.vs-page-tabs, #visioStage',
        placement: 'top',
        liveAppHint: 'Click `Refund Escalation` at the bottom to inspect Page 2 of the `.vsdx` workbook.',
        prepareActions: [{ kind: 'click', selector: '#stageVisioBtn' }]
      },
      {
        id: 'vs_wg_4_shape_inspector',
        title: 'Edit Shape Geometry, Wire Labeled Connectors & Inspect Shape Data',
        body: 'Open the `◈ Shape` right inspector tab to update labels, sublabels, exact X/Y/Width/Height coordinates, wire labeled connectors (`Yes` / `No` / `gRPC`), and inspect custom Visio Shape Data properties.',
        what: 'Full shape geometry & metadata inspector backed by Visio `<Section N="Property">` XML rows.',
        why: 'Captures operational metadata (SLA, owner, replicas, carrier) directly inside the `.vsdx` file.',
        how: 'Click any shape on the canvas and switch to `[data-vs-tab="shape"]`.',
        targetSelector: '[data-vs-tab="shape"], #visioStage',
        placement: 'left',
        tryItLabel: 'Open Shape Inspector Tab',
        tryItActions: [{ kind: 'click', selector: '[data-vs-tab="shape"]' }],
        liveAppHint: 'Select the `In Stock?` diamond to inspect its outgoing `Yes` and `No` branches.',
        prepareActions: [{ kind: 'click', selector: '#stageVisioBtn' }, { kind: 'click', selector: '[data-vs-tab="shape"]' }]
      },
      {
        id: 'vs_wg_5_split',
        title: 'Open Live Side-by-Side Graph ⇄ Visio Split',
        body: 'Click `◫ Graph ⇄ Visio` to project every Visio page, process shape, decision gateway, connector count, and Lean 4 invariant into the Studio Node Graph side-by-side with the interactive Visio canvas.',
        what: '100% lossless bidirectional synchronization (`visioDocumentToSpecGraph` ↔ `specGraphToVisioDocument`).',
        why: 'Connects enterprise Visio process diagrams directly into LeanUI’s formally verified node graph architecture.',
        how: 'Click `#vsToggleSplitBtn` to open `visio_split` mode and drag the center resizer handle.',
        targetSelector: '#vsToggleSplitBtn, #visioStage',
        placement: 'bottom',
        tryItLabel: 'Toggle ◫ Graph ⇄ Visio Split',
        tryItActions: [{ kind: 'click', selector: '#vsToggleSplitBtn' }],
        liveAppHint: 'Inspect the synced Visio flow DAG on the left alongside the live swimlane diagram on the right.',
        prepareActions: [{ kind: 'click', selector: '#stageVisioBtn' }]
      },
      {
        id: 'vs_wg_6_export',
        title: 'Export Real Binary `.vsdx`, Vector `.svg` & Binary PDF 1.7',
        body: 'Click `⬇ .vsdx` to download a genuine Microsoft Visio OpenXML PKZIP archive, `⬇ .svg` for crisp vector graphics, `⬇ .pdf` for a multi-page ISO 32000-1 PDF 1.7 print deck, or `⬆ Import` to load external `.vsdx` files.',
        what: 'Zero-dependency pure-TS OPC `.vsdx` binary codec, SVG renderer, and Visio → PDF 1.7 compiler.',
        why: 'Guarantees seamless interoperability with Microsoft Visio desktop & web while preserving formal verification.',
        how: 'Powered by `encodeVisioDocumentToVsdxBytes`, `decodeVsdxBytesToDocument`, and `visioDocumentToPdfDocument`.',
        targetSelector: '#vsExportVsdxBtn, #visioStage',
        placement: 'bottom',
        liveAppHint: 'Import any external `.vsdx` diagram via `⬆ Import` to run all 10 formal proofs immediately.',
        prepareActions: [{ kind: 'click', selector: '#stageVisioBtn' }]
      }
    ],
    help: {
      summary: 'Dual-Mode Microsoft Visio (`.vsdx`) Studio featuring 14 master stencils, cross-functional swimlanes, orthogonal/curved/straight routing, multi-page tabs, layer visibility, real binary OPC `.vsdx` & PDF 1.7 export, and 100% lossless Graph ⇄ Visio sync.',
      whenToUse: 'Use whenever designing BPMN workflows, cloud/network topologies, org charts, or auditing external `.vsdx` diagrams for flow connectivity and exhaustive decision branching.',
      keyConcepts: [
        { term: 'Pure-TS OPC `.vsdx` Binary Codec', detail: 'Encodes and decodes genuine PKZIP Visio archives (`[Content_Types].xml`, `visio/document.xml`, `visio/pages/pages.xml`, `visio/pages/page*.xml`) with zero external dependencies.' },
        { term: 'Lossless Graph ⇄ Visio Sync', detail: '`visioDocumentToSpecGraph` projects pages, shapes, connectors, and invariants into the Studio Graph and round-trips losslessly.' }
      ],
      shortcuts: [
        { keys: 'Ctrl/Cmd + Z / Y', action: '40-Step Visio Diagram Undo / Redo' },
        { keys: 'Delete / Backspace', action: 'Delete selected Visio shape & attached connectors' }
      ],
      proTips: [
        'Click `⊞ Layout` after inserting multiple stencils to neatly align all foreground flow shapes.',
        'Switch templates to `Cloud Microservices.vsdx` to explore a multi-layer cloud architecture with WAF, API Gateway, microservices, and PostgreSQL HA.'
      ],
      docsPath: 'guide-visio-studio.html',
      relatedFeatureIds: ['visio_studio_vsdx_owl_and_lean4', 'html_studio_wysiwyg_and_graph_split']
    },
    showcase: [
      { id: 'vs_wg_b1', caption: 'Open ❖ Microsoft Visio Studio with the 2-page BPMN Swimlane diagram', targetSelector: '#stageVisioBtn', durationMs: 1800, cursorClick: true, actions: [{ kind: 'click', selector: '#stageVisioBtn' }] },
      { id: 'vs_wg_b2', caption: 'Inspect the 14-stencil Visio Master Shapes rail on the left', targetSelector: '.vs-stencil-rail', durationMs: 1800, cursorClick: false, actions: [{ kind: 'pulse', selector: '.vs-stencil-rail' }] },
      { id: 'vs_wg_b3', caption: 'Open ◈ Shape to inspect geometry, connector wiring & Shape Data', targetSelector: '[data-vs-tab="shape"]', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '[data-vs-tab="shape"]' }] },
      { id: 'vs_wg_b4', caption: 'Switch to ◫ Graph ⇄ Visio Split for live Process DAG synchronization', targetSelector: '#vsToggleSplitBtn', durationMs: 2200, cursorClick: true, actions: [{ kind: 'click', selector: '#vsToggleSplitBtn' }] },
      { id: 'vs_wg_b5', caption: 'Export real binary OPC .vsdx, SVG, or PDF 1.7 directly from the toolbar', targetSelector: '#vsExportVsdxBtn', durationMs: 1700, cursorClick: false, actions: [{ kind: 'pulse', selector: '#vsExportVsdxBtn' }] }
    ]
  },
  {
    id: 'visio_studio_vsdx_owl_and_lean4',
    title: 'Formal Lean 4 Visio Proofs, OWL 2 Process Knowledge Graph & 1-Click Auto-Repair',
    shortTitle: 'Visio Proofs',
    tagline: 'Prove 10 diagram correctness theorems (OPC .vsdx soundness, zero dangling connectors, decision branching >= 2, flow connectivity, OWL consistency) with 0-sorry Lean 4.14.0 specs, CLI & 5 MCP tools',
    category: 'verification',
    difficulty: 'advanced',
    estimatedMinutes: 7,
    order: 59,
    stageModes: ['visio'],
    learningPresetKey: 'counter',
    tags: ['visio', 'vsdx', 'lean4', 'owl', 'shacl', 'bpmn', 'auto-repair', 'cli', 'mcp'],
    steps: [
      {
        id: 'vs_pr_1_open_proofs',
        title: 'Inspect All 10 Formal Visio + OPC + OWL Theorems',
        body: 'Click the `✓ 10/10 QED` status pill or the `λ 10/10` inspector tab to verify OPC `.vsdx` archive soundness, unique pages, bounds safety, zero dangling connectors, zero self-loops, flow connectivity, exhaustive decision branching, layer bindings, shape labels, and OWL consistency.',
        what: 'Continuous formal diagram verification executed on every stencil or connector edit.',
        why: 'Prevents dead-end BPMN decision gateways, orphan nodes, and broken connectors before stakeholder sign-off.',
        how: 'Powered by `verifyVisioDocument` in `@leanui/core/visio-studio`.',
        targetSelector: '[data-vs-tab="proofs"], #visioStage',
        placement: 'left',
        tryItLabel: 'Open λ 10/10 Proofs',
        tryItActions: [{ kind: 'click', selector: '#stageVisioBtn' }, { kind: 'click', selector: '[data-vs-tab="proofs"]' }],
        liveAppHint: 'Click `λ 10/10` to inspect all 10 QED theorem cards.',
        prepareActions: [{ kind: 'click', selector: '#stageVisioBtn' }, { kind: 'click', selector: '[data-vs-tab="proofs"]' }]
      },
      {
        id: 'vs_pr_2_lean4_spec',
        title: 'Inspect the Machine-Checked Lean 4.14.0 Specification',
        body: 'Review the generated `LeanUI.VisioStudio` Lean 4.14.0 module proving `visio_ooxml_vsdx_sound`, `visio_no_dangling_connectors`, `visio_decision_branching_valid`, and `visio_master_certification` with zero `sorry`.',
        what: 'Standalone Lean 4 file verified directly by the Lean 4.14.0 kernel.',
        why: 'Certifies mission-critical architecture and compliance process diagrams in CI.',
        how: 'Click `⬇ .lean` to export the specification.',
        targetSelector: '.vs-lean-preview, #visioStage',
        placement: 'left',
        liveAppHint: 'Export `.lean` and run `lean diagram.lean` in CI.',
        prepareActions: [{ kind: 'click', selector: '#stageVisioBtn' }, { kind: 'click', selector: '[data-vs-tab="proofs"]' }]
      },
      {
        id: 'vs_pr_3_ontology',
        title: 'Query the Reusable OWL 2 / SHACL Visio Process Knowledge Graph',
        body: 'Switch to the `🕸 OWL` tab to explore every Visio page, flow node, decision gateway, data store, swimlane, and transitive `visio:connectsTo` reachability triple inferred by LeanUI’s shared OWL 2 RL reasoner.',
        what: 'Shared `@leanui/core/ontology` semantic reasoner with RDF Turtle (`.ttl`) and JSON-LD (`.jsonld`) export.',
        why: 'Answers transitive reachability queries ("which downstream systems can be affected by `Validate Payload`?") automatically via OWL 2 transitivity.',
        how: 'Toggle between `Visio Process KG` and `LeanUI Core Graph` or filter by `visio:connectsTo`.',
        targetSelector: '[data-vs-tab="ontology"], #visioStage',
        placement: 'left',
        liveAppHint: 'Filter triples by `visio:connectsTo` to inspect inferred transitive flow paths.',
        prepareActions: [{ kind: 'click', selector: '#stageVisioBtn' }, { kind: 'click', selector: '[data-vs-tab="ontology"]' }]
      },
      {
        id: 'vs_pr_4_auto_repair',
        title: 'Run 1-Click Deterministic Auto-Repair',
        body: 'If an imported `.vsdx` diagram has dangling connectors, self-loops, missing labels, orphan flow nodes, or under-branched decision diamonds, click `✨ Auto-Repair` to deterministically restore `10/10 QED`.',
        what: 'Deterministic repair pass for bounds clamping, dangling/self-loop cleanup, decision branch completion, and orphan reconnection.',
        why: 'Turns broken legacy `.vsdx` diagrams into formally verified architectures in one click.',
        how: 'Backed by `autoRepairVisioDocument` in `@leanui/core/visio-studio`.',
        targetSelector: '#vsAutoRepairBtn, #visioStage',
        placement: 'left',
        liveAppHint: 'Click `✨ Auto-Repair` anytime a theorem shows FAILED.',
        prepareActions: [{ kind: 'click', selector: '#stageVisioBtn' }, { kind: 'click', selector: '[data-vs-tab="proofs"]' }]
      },
      {
        id: 'vs_pr_5_lean4',
        title: 'Verify & Export via CLI (`leanui visio` / `leanui vsdx`) and 5 MCP Tools',
        body: 'Run `leanui visio order_fulfillment_bpmn --vsdx out.vsdx --svg out.svg --pdf out.pdf --ttl out.ttl --lean out.lean && lean out.lean` in CI, or call the 5 `leanui_visio_*` MCP tools (150 total MCP tools) from AI agents.',
        what: '100% parity across Browser Studio IDE, Node CLI, and JSON-RPC MCP Server.',
        why: 'Enables automated generation, verification, and binary `.vsdx` export in headless CI and AI workflows.',
        how: 'All surfaces run the exact same zero-DOM `@leanui/core/visio-studio` engine.',
        targetSelector: '#vsProofPillBtn, #visioStage',
        placement: 'bottom',
        liveAppHint: 'Try `leanui vsdx cloud_microservices_arch --vsdx arch.vsdx --lean arch.lean` in your terminal.',
        prepareActions: [{ kind: 'click', selector: '#stageVisioBtn' }]
      },
      {
        id: 'vs_pr_6_summary',
        title: 'Microsoft Visio Certification Complete',
        body: 'You now master LeanUI Dual-Mode Microsoft Visio Studio: OPC `.vsdx` binary I/O, 14 stencils, swimlanes, orthogonal routing, Graph ⇄ Visio split, OWL 2 Process KG, and 10/10 Lean 4 proofs.',
        what: 'Unified enterprise diagramming workflow with mathematical guarantees.',
        why: 'Every exported `.vsdx`, `.svg`, `.pdf`, `.ttl`, and `.lean` deliverable stays provably connected and valid.',
        how: 'Pair Visio Studio with Excel, HTML5, PDF, and CAD Studios across LeanUI.',
        targetSelector: '#visioStage',
        placement: 'auto',
        liveAppHint: 'Click Finish to return to your verified Visio diagram.',
        prepareActions: [{ kind: 'click', selector: '#stageVisioBtn' }]
      }
    ],
    help: {
      summary: 'Formal Lean 4 Microsoft Visio verification (10/10 QED), transitive OWL 2 / SHACL Process Knowledge Graph, 1-click Auto-Repair, CLI (`leanui visio` / `leanui vsdx`), and 5 Rule 11 MCP tools (150 total).',
      whenToUse: 'Use whenever auditing BPMN workflows, cloud architectures, or imported `.vsdx` files for connectivity, decision completeness, and Lean 4 certification.',
      keyConcepts: [
        { term: '10 Formal Visio + OPC + OWL Theorems', detail: 'Verifies OPC `.vsdx` ZIP/XML soundness, unique pages, shape bounds, zero dangling connectors, zero self-loops, flow connectivity, decision branching ≥ 2, layer integrity, labels, and OWL consistency.' },
        { term: '1-Click Auto-Repair & Lean 4 Kernel Cert', detail: 'Deterministically repairs broken diagrams and emits a standalone `.lean` certificate verified directly by Lean 4.14.0.' }
      ],
      shortcuts: [
        { keys: '✓ 10/10 QED Pill', action: 'Open the 10-theorem Lean 4 Proofs & Auto-Repair inspector' }
      ],
      proTips: [
        'Run `leanui vsdx order_fulfillment_bpmn --vsdx flow.vsdx --lean flow.lean && lean flow.lean` in CI to certify every architecture release.',
        'Switch the OWL tab between `Visio Process KG` and `LeanUI Core Graph` to query transitive reachability triples.'
      ],
      docsPath: 'guide-visio-studio.html',
      relatedFeatureIds: ['visio_studio_wysiwyg_and_graph_split', 'html_studio_a11y_owl_and_lean4']
    },
    showcase: [
      { id: 'vs_pr_b1', caption: 'Open ❖ Visio Studio and switch to the 🕸 OWL Semantic Ontology tab', targetSelector: '[data-vs-tab="ontology"]', durationMs: 1900, cursorClick: true, actions: [{ kind: 'click', selector: '#stageVisioBtn' }, { kind: 'click', selector: '[data-vs-tab="ontology"]' }] },
      { id: 'vs_pr_b2', caption: 'Inspect inferred Visio Process KG classes and transitive visio:connectsTo triples', targetSelector: '.vs-right-body', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.vs-right-body' }] },
      { id: 'vs_pr_b3', caption: 'Open λ 10/10 Proofs to verify all 10 formal Visio & OPC theorems', targetSelector: '[data-vs-tab="proofs"]', durationMs: 2100, cursorClick: true, actions: [{ kind: 'click', selector: '[data-vs-tab="proofs"]' }] },
      { id: 'vs_pr_b4', caption: 'Inspect the generated Lean 4.14.0 specification preview', targetSelector: '.vs-lean-preview', durationMs: 1900, cursorClick: false, actions: [{ kind: 'pulse', selector: '.vs-lean-preview' }] },
      { id: 'vs_pr_b5', caption: 'Export the Lean 4 certificate directly with ⬇ .lean', targetSelector: '#vsExportLeanBtn', durationMs: 1600, cursorClick: false, actions: [{ kind: 'pulse', selector: '#vsExportLeanBtn' }] }
    ]
  }
];
