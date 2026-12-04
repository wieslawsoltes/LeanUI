export type GuidelineTopic =
  | 'all'
  | 'solution'
  | 'projects'
  | 'viewmodels'
  | 'views'
  | 'graphs'
  | 'proofs'
  | 'design_system'
  | 'templates'
  | 'genui'
  | 'agentic_vcs';

export interface GuidelineSection {
  id: Exclude<GuidelineTopic, 'all'>;
  title: string;
  summary: string;
  rules: string[];
  antiPatterns: string[];
  recommendedTools: string[];
}

export const LEANUI_ARCHITECTURE_GUIDELINES: GuidelineSection[] = [
  {
    id: 'solution',
    title: 'Multi-Project Solution Structure',
    summary:
      'Organize non-trivial apps as a layered multi-project LeanUI Solution with clean unidirectional dependencies and a single entry screen.',
    rules: [
      'Split large apps into 3–4 focused Projects: Domain/Proofs (no UI refs) -> Core/ViewModels (refs Domain) -> UIKit/Design & ControlTemplates (refs Core) -> App/Screens (refs Core + UIKit).',
      'Always set solution.entryModuleId to the primary landing screen so reachability analysis (WF001/WF002) and Prototype export start cleanly.',
      'Keep project.references strictly acyclic (DAG). Never reference Screens from Core or Proofs.',
      'Wire cross-module interactions with typed WorkflowLinks: use `state_sync` for ViewModel->View bindings, `navigate` for screen transitions, `event` for cross-module commands, and `dependency` for shared Design/Proof contracts.'
    ],
    antiPatterns: [
      'Putting all screens, viewmodels, styles, and proofs inside one monolithic 150-node graph.',
      'Leaving orphan screens with zero incoming navigation links from entryModuleId.',
      'Creating circular project references between UI and Core projects.'
    ],
    recommendedTools: [
      'scaffold_solution',
      'get_solution_overview',
      'organize_solution',
      'manage_project_references',
      'analyze_solution_architecture'
    ]
  },
  {
    id: 'projects',
    title: 'Project Folders & Naming Conventions',
    summary:
      'Use predictable folder hierarchies and naming conventions so humans and coding agents locate modules instantly at scale.',
    rules: [
      'Canonical folder layout per project: `Views/`, `Views/Dashboards/`, `Views/Forms/`, `ViewModels/`, `Stores/`, `Components/`, `Templates/Controls/`, `Design/`, `Proofs/`, `Data/`, `Workflows/`.',
      'Module names: PascalCase descriptive nouns (`OverviewDashboard`, `BillingStore`, `PrimaryCtaButton`, `QuotaProofs`).',
      'Project namespaces: concise PascalCase (`Core`, `UIKit`, `Screens`, `Proofs`, `Data`).',
      'Run `organize_solution` periodically to move misplaced modules into canonical folders, prune unused empty folders, and validate references.'
    ],
    antiPatterns: [
      'Mixing Views, ViewModels, and ControlTemplates flat in a single root folder.',
      'Generic names like `Module1`, `Screen2`, `NewGraph` that obscure architecture maps.'
    ],
    recommendedTools: ['organize_solution', 'manage_solution_items', 'search_solution']
  },
  {
    id: 'viewmodels',
    title: 'ViewModel, State & FSM Design',
    summary:
      'Model deterministic state transitions with pure expressions, explicit invariants, and finite state machines.',
    rules: [
      'Declare minimal canonical `state` (Nat/Int/Bool/String) and `collection` nodes; derive everything else via `computed`, `predicate`, and `validator` nodes.',
      'Keep every `action` transition total and bounded (e.g., `Math.min(maxVal, count + 1)`, `Math.max(0, count - 1)`) so Lean 4 invariant proofs close automatically.',
      'Use `state_machine` (FSM) for multi-stage workflows (Draft -> Submitted -> Approved -> Archived) with explicit guard expressions.',
      'Prefer `build_viewmodel` to scaffold states, computeds, actions, FSMs, and invariants atomically in 1 tool call.'
    ],
    antiPatterns: [
      'Duplicating derived values as separate mutable `state` nodes that can drift out of sync.',
      'Unbounded arithmetic in `action` updates when an upper/lower bound invariant exists.'
    ],
    recommendedTools: ['build_viewmodel', 'manage_state_machine', 'run_runtime_trace', 'step_state_machine']
  },
  {
    id: 'views',
    title: 'View Hierarchy, Bindings & Accessibility',
    summary:
      'Construct strictly tree-structured semantic Views with typed bindings, WCAG AA/AAA contrast, and accessible labels.',
    rules: [
      'Root every screen in a semantic layout node (`container`, `card`, `grid`, `split_view`, or `scroll`) and wire `parent.children -> child.parent` as a strict tree.',
      'Bind View inputs (`value`, `text`, `disabled`, `visible`) directly from ViewModel outputs (`val`, `out`), and wire interactive events (`onClick`, `onChange`, `onSubmit`) back to `action.trigger`.',
      'Always provide meaningful `label` / `ariaLabel` on buttons, inputs, sliders, toggles, and modals for WCAG & View A11y verification.',
      'Prefer `build_view_ui` for building entire multi-control screen hierarchies in a single atomic tool call.'
    ],
    antiPatterns: [
      'Leaving floating unparented View controls disconnected from a root layout container.',
      'Creating cycles in `children -> parent` layout edges.',
      'Hardcoding raw low-contrast hex colors directly on widgets instead of wiring verified `style` tokens.'
    ],
    recommendedTools: ['build_view_ui', 'describe_node_kinds', 'verify_graph', 'auto_fix_diagnostics']
  },
  {
    id: 'graphs',
    title: 'Large-Scale Graph Organization & Layout Hygiene',
    summary:
      'Keep every module graph readable left-to-right (Data/State -> Logic/Actions -> View Hierarchy) and modularize before complexity explodes.',
    rules: [
      'Keep individual module graphs under ~35 nodes; extract cohesive clusters into `subprogram` nodes or dedicated Solution modules linked via `module_ref` + `WorkflowLink`.',
      'Group related nodes into architectural `group` frames (State & Invariants, Actions & Logic, Design Tokens, View Layout).',
      'Eliminate long crossing wires using `reroute` waypoints or wireless `portal_out`/`portal_in` pairs.',
      'Always finish batch edits with `apply_layout(mode="grouped")` (or `"layered"` for data pipelines) and `verify_graph`.'
    ],
    antiPatterns: [
      'Placing all nodes at default `(60, 60)` coordinates without running `apply_layout`.',
      'Building a 100+ node single-screen graph instead of splitting Views, ViewModels, and Components.'
    ],
    recommendedTools: ['edit_graph_batch', 'apply_layout', 'manage_subprogram_or_group', 'trace_wiring']
  },
  {
    id: 'proofs',
    title: 'Formal Lean 4 Proofs & Verification Strategy',
    summary:
      'Pair every critical UI invariant and state transition with verifiable Lean 4 theorems and zero-error static checks.',
    rules: [
      'Always pair bounded numeric state with an `invariant` (e.g., `load <= maxLoad`) and verify initial state + every action preserves it.',
      'Add `proof_rule` nodes for domain-specific Hoare triples (`ruleKind: "transition"`), view constraints (`ruleKind: "view_constraint"`), and reachability witnesses (`ruleKind: "reachability"`).',
      'Use first-class Lean 4 canvas nodes (`lean_type`, `lean_def` with `appExpr`, `lean_theorem`, `lean_tactic`) for reusable domain math.',
      'Prefer `build_proof_suite` to author multiple types/defs/theorems/invariants/rules and invoke `prove_lean` in one round trip.'
    ],
    antiPatterns: [
      'Writing `sorry` in `lean_theorem` tactics instead of decidable tactics (`omega`, `simp`, `decide`, `trivial`).',
      'Skipping `verify_graph` / `prove_lean` after modifying `action` expressions.'
    ],
    recommendedTools: ['build_proof_suite', 'manage_lean_proof_nodes', 'add_proof_rule', 'prove_lean', 'verify_graph']
  },
  {
    id: 'design_system',
    title: 'WCAG AA/AAA Design Systems & Multi-Locale i18n',
    summary:
      'Centralize accessible colors, typography, and localized strings in verified StyleToken and ResourceBundle nodes.',
    rules: [
      'Define a base `style` token (`minContrastX10: 45` for AA 4.5:1 or `70` for AAA 7.0:1) and derive variants via `extendsToken`.',
      'Check contrast mathematically with `check_wcag_contrast` or repair failures automatically with `auto_fix_diagnostics`.',
      'Centralize UI copy inside a `resource` bundle with complete key coverage across all declared `locales` (e.g., `en`, `pl`, `de`).'
    ],
    antiPatterns: [
      'Missing locale translations for one or more keys in a `resource` node (triggers i18n diagnostics).',
      'Light gray text on white cards with contrast below 4.5:1.'
    ],
    recommendedTools: ['manage_design_system', 'check_wcag_contrast', 'auto_fix_diagnostics']
  },
  {
    id: 'templates',
    title: 'Reusable ControlTemplates & Data Connectors',
    summary:
      'Encapsulate repeated branded controls in verified ControlTemplates and isolate external data inside DataSource + DataQuery pipelines.',
    rules: [
      'Build reusable controls in `Templates/Controls/` using `control_template` with explicit `rootContainer`, typed `props` (oneWay/twoWay), `parts`, `stateTriggers`, and custom `events`.',
      'Consume templates on screens via `templated_control` nodes rather than copy-pasting button/card styling across screens.',
      'Model external APIs, SQL/MS Access tables, and Firebase streams with `datasource` -> `data_query` (filter/join/aggregate) -> `table`/`list`/`chart`.'
    ],
    antiPatterns: [
      'Copy-pasting complex multi-part button/card layouts across 5 screens instead of creating one `control_template`.',
      'Embedding raw mock arrays directly in View text instead of `collection` or `datasource` nodes.'
    ],
    recommendedTools: ['manage_control_template', 'inspect_control_template', 'set_template_root_container', 'manage_data_nodes']
  },
  {
    id: 'genui',
    title: 'Agentic GenUI Interactive Cards & Fast Workflow',
    summary:
      'Accelerate human-in-the-loop iteration by pairing concise prose with live interactive GenUI cards and macro tools.',
    rules: [
      'Prefer macro tools (`build_viewmodel`, `build_view_ui`, `build_proof_suite`, `organize_solution`, `edit_graph_batch`, `auto_fix_diagnostics`) over calling `add_node` 20 times sequentially.',
      'Call `describe_node_kinds` whenever unsure of exact port IDs before wiring.',
      'Call `render_genui_card` after major builds, audits, or design changes to surface live interactive previews (`live_preview`), clickable Solution maps (`solution_map`), proof matrices (`proof_matrix`), WCAG palettes (`wcag_palette`), or structured option forms (`interactive_form`) directly in Studio chat.'
    ],
    antiPatterns: [
      'Dumping 300 lines of raw JSON into chat prose instead of rendering a compact `render_genui_card` widget.',
      'Making 15 sequential single-node tool calls when one `build_view_ui` or `edit_graph_batch` call suffices.'
    ],
    recommendedTools: ['render_genui_card', 'describe_node_kinds', 'search_solution', 'auto_fix_diagnostics']
  },
  {
    id: 'agentic_vcs',
    title: 'Rule 11: Bidirectional Agentic Integration & Revision Control (VCS)',
    summary:
      'Every feature, panel, and mutation in LeanUI MUST participate in the bottom-to-top Context Envelope, reversible AgentChangeSet proposals, and semantic Revision Control (VCS) + Visual Diff pipeline.',
    rules: [
      'Always capture live workspace context via `leanui_agent_context_snapshot` before proposing non-trivial edits.',
      'Prefer `leanui_agent_propose_changeset` + `leanui_agent_apply_changeset(createCheckpoint=true)` so human engineers can visually inspect node, wire, proof, and 5-target code diffs before committing.',
      'Use `leanui_vcs_status`, `leanui_vcs_diff`, `leanui_vcs_branch`, and `leanui_vcs_commit` for clean branch isolation, per-hunk staging, and proof-annotated commit checkpoints.'
    ],
    antiPatterns: [
      'Mutating graphs silently without exposing a reviewable ChangeSet or VCS checkpoint.',
      'Building isolated UI panels that do not emit context into AgentContextEnvelope or accept top-down focus highlights.'
    ],
    recommendedTools: [
      'leanui_agent_context_snapshot',
      'leanui_agent_propose_changeset',
      'leanui_agent_apply_changeset',
      'leanui_vcs_status',
      'leanui_vcs_diff',
      'leanui_vcs_commit',
      'leanui_vcs_branch',
      'leanui_vcs_log'
    ]
  }
];

export function getGuidelinesForTopic(topic: GuidelineTopic = 'all'): GuidelineSection[] {
  if (topic === 'all') return LEANUI_ARCHITECTURE_GUIDELINES;
  const found = LEANUI_ARCHITECTURE_GUIDELINES.filter((s) => s.id === topic);
  return found.length > 0 ? found : LEANUI_ARCHITECTURE_GUIDELINES;
}

export function formatGuidelinesMarkdown(topic: GuidelineTopic = 'all'): string {
  const sections = getGuidelinesForTopic(topic);
  return sections
    .map(
      (s) =>
        `### ${s.title}\n${s.summary}\n\n**Best Practices**\n${s.rules.map((r) => `- ${r}`).join('\n')}\n\n**Avoid**\n${s.antiPatterns.map((a) => `- ${a}`).join('\n')}\n\n**Recommended MCP Tools:** ${s.recommendedTools.map((t) => `\`${t}\``).join(', ')}`
    )
    .join('\n\n');
}

export function buildCompactAgentGuidelinesPrompt(): string {
  return [
    'LEANUI ARCHITECTURE & FAST-AUTHORING GUIDELINES:',
    '1. Project Layering: Domain/Proofs -> Core/ViewModels -> UIKit/Design & ControlTemplates -> App/Screens (keep project.references acyclic; set entryModuleId).',
    '2. Canonical Folders: Views/, ViewModels/, Stores/, Components/, Templates/Controls/, Design/, Proofs/, Data/, Workflows/. Use `organize_solution` to clean up structure.',
    '3. High-Velocity Macro Tools (ALWAYS prefer these over 1-by-1 add_node loops):',
    '   - `build_viewmodel`: create states, collections, computeds, predicates, actions, FSMs & invariants wired in 1 call.',
    '   - `build_view_ui`: build full nested View trees with automatic parent/children & ViewModel bindings in 1 call.',
    '   - `build_proof_suite`: add lean_type, lean_def, lean_theorem, invariants & proof_rules + prove_lean in 1 call.',
    '   - `edit_graph_batch`: atomic multi-node/edge edits + auto-layout.',
    '   - `describe_node_kinds` / `search_solution`: inspect exact port IDs & search entire Solution without guessing.',
    '   - `auto_fix_diagnostics`: automatically repair WCAG contrast, missing labels, and broken workflow links.',
    '4. Graph Hygiene: Keep modules <35 nodes, group logical sections, run `apply_layout(mode="grouped")`, and verify errorCount = 0 with `verify_graph` / `verify_solution`.',
    '5. GenUI Cards (16 interactive widgets): Use `render_genui_card` (`live_preview`, `genui_spec_app`, `viewmodel_workbench`, `fsm_simulator`, `control_template_showcase`, `data_explorer`, `code_inspector`, `trace_debugger`, `solution_map`, `kpi_dashboard`, `proof_matrix`, `wcag_palette`, `action_checklist`, `diff_summary`, `interactive_form`, `guidelines_browser`) to render rich live interactive UI directly in Studio chat.',
    '6. Rule 11 Agentic & VCS Discipline: Inspect context (`leanui_agent_context_snapshot`), propose reviewable ChangeSets (`leanui_agent_propose_changeset`), inspect semantic/code diffs (`leanui_vcs_diff`), and record clean verified commits (`leanui_vcs_commit`).'
  ].join('\n');
}
