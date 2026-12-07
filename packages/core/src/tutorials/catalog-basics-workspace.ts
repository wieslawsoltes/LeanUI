import type { FeatureTutorialModule } from './types.js';

/**
 * Track 1 (Basics & First Steps: #1–5) & Track 2 (Workspace, Layouts & States: #6–10)
 * Every module obeys Rule 12: Guided Visual Tutorial (>= 3 steps) + Contextual Help + Automated Showcase (>= 3 beats).
 */
export const BASICS_AND_WORKSPACE_TUTORIALS: readonly FeatureTutorialModule[] = [
  /* =========================================================================
   * 1. WELCOME & STUDIO WORKSPACE TOUR
   * ========================================================================= */
  {
    id: 'getting_started_tour',
    title: 'Welcome & Studio Workspace Tour',
    shortTitle: 'Welcome Tour',
    tagline: 'Learn LeanUI Studio in 2 minutes: canvas, palette, live preview, proofs & generated code.',
    category: 'basics',
    difficulty: 'beginner',
    estimatedMinutes: 2,
    order: 1,
    tags: ['onboarding', 'basics', 'workspace', 'quickstart', 'tour'],
    steps: [
      {
        id: 'gs_1_canvas',
        title: 'The Visual Node Graph Canvas',
        body: 'This central work area is your primary SpecGraph canvas. Every UI app in LeanUI is modeled here as typed State, Computed, Action, Invariant, and View nodes wired together.',
        targetSelector: '#canvasViewport, .center-stage-host',
        placement: 'bottom',
        tip: 'Pan by dragging empty space or middle-mouse; zoom smoothly with Ctrl/Cmd + wheel or pinch.',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }]
      },
      {
        id: 'gs_2_palette',
        title: 'Left Dock: Palette, Solution & Inspector',
        body: 'Drag any of 246 atomic and composite nodes from the Palette onto the canvas, browse multi-module Solutions, or inspect node properties in the Left Dock.',
        targetSelector: '#dockLeft, #panel-palette',
        placement: 'right',
        prepareActions: [{ kind: 'focus_dock', panel: 'palette' }]
      },
      {
        id: 'gs_3_stages',
        title: 'Switch Modes: Graph · Split · Design · λ .lui · Code',
        body: 'Switch instantaneously between the Node Graph, side-by-side Graph|Design Split, full Vector Designer, bidirectional `.lui` Language Editor, Multi-Target Code, or 10 additional Views.',
        targetSelector: '.stage-mode-primary, #docTabsBar',
        placement: 'bottom',
        shortcut: 'Alt+1 … Alt+4',
        tryItLabel: 'Try Split View',
        tryItActions: [{ kind: 'set_stage', mode: 'design_split' }]
      },
      {
        id: 'gs_4_preview_proofs',
        title: 'Right Dock: Live Preview, Code, Agent & Proofs',
        body: 'Test your running UI live in the Preview tab, inspect 45-platform code, collaborate with the Agent, or explore mathematical proofs in the Proofs workbench.',
        targetSelector: '#dockRight, #panel-preview',
        placement: 'left',
        prepareActions: [{ kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'gs_5_prove',
        title: 'One-Click Real Lean 4 Verification (λ Prove)',
        body: 'Click λ Prove at any time to typecheck and prove your app invariants inside the real Lean 4 WASM or Native kernel. The emerald pill shows live verification status.',
        targetSelector: '#proveLeanBtn, #verifyStatusPill',
        placement: 'bottom',
        tip: 'Every change is statically verified in real time in the bottom Verification Console.'
      }
    ],
    help: {
      summary:
        'LeanUI Studio is a formally verified visual IDE where a single typed SpecGraph drives live UI simulation, mathematical Lean 4 proofs, bidirectional .lui code, visual design, and 45 target platforms.',
      whenToUse: 'Start here whenever you open LeanUI for the first time or want a quick refresher on how all workspace zones connect.',
      keyConcepts: [
        { term: 'SpecGraph', detail: 'Typed directed graph of ViewModel states, actions, invariants, styles, data sources, and UI view nodes.' },
        { term: 'Single Source of Truth', detail: 'Editing in Graph, Vector Designer, Inspector, or .lui code keeps Preview, Proofs, and 45 CodeGen targets in sync.' },
        { term: 'Continuous Verification', detail: 'Static checks run on every edit; λ Prove certifies every theorem in the real Lean 4 kernel.' }
      ],
      shortcuts: [
        { keys: '⌘K / Ctrl+K', action: 'Open Command Palette (search any action, node, or tutorial)' },
        { keys: 'Alt+1 / Alt+2 / Alt+3', action: 'Switch between Graph, Split, and Design stages' },
        { keys: 'Alt+G', action: 'Open Guided Tutorials & Learning Hub' },
        { keys: '? / F1', action: 'Open Keyboard Shortcuts reference' }
      ],
      proTips: [
        'Use the topbar Sample Picker to explore 66 verified showcase apps across Web, Desktop, Mobile, TUI, Shaders, DCS & LLVM IR.',
        'Your entire IDE layout, split ratios, theme, and active panel automatically save on every change and restore on reload.'
      ],
      docsPath: '01-getting-started.html',
      relatedFeatureIds: ['stage_graph', 'panel_palette', 'panel_preview', 'panel_proofs']
    },
    showcase: [
      {
        id: 'gs_sc_1',
        caption: 'Welcome to LeanUI Studio — your SpecGraph canvas is the single source of truth',
        subcaption: 'All state, actions, invariants, and UI controls live here as typed nodes',
        targetSelector: '#canvasViewport',
        durationMs: 2200,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'palette' }]
      },
      {
        id: 'gs_sc_2',
        caption: 'Browse 246 Rule-8 atomic & composite nodes in the Left Palette',
        subcaption: 'Drag any node onto the canvas or double-click to insert',
        targetSelector: '#panel-palette, #dockLeft',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'palette' }]
      },
      {
        id: 'gs_sc_3',
        caption: 'Watch the live UI respond immediately in the Right Preview Dock',
        subcaption: 'Zero build step — runtime state updates in real time',
        targetSelector: '#panel-preview, #dockRight',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'gs_sc_4',
        caption: 'Switch seamlessly to Side-by-Side Graph | Design Split Mode',
        subcaption: 'Edit visually while seeing the underlying dataflow graph',
        targetSelector: '#stageDesignSplitBtn',
        durationMs: 2400,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'design_split' }]
      },
      {
        id: 'gs_sc_5',
        caption: 'Switch to Bidirectional Graph ⇄ .lui Code with LSP 3.17',
        subcaption: 'Full IntelliSense, inline proofs, and instant graph sync',
        targetSelector: '#stageLuiSplitBtn',
        durationMs: 2400,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'lui_split' }]
      },
      {
        id: 'gs_sc_6',
        caption: 'Certify every theorem with λ Prove and inspect the Verification Console',
        subcaption: 'Zero errors across static & Lean 4 formal verification',
        targetSelector: '#proveLeanBtn',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'proofs' }]
      }
    ]
  },

  /* =========================================================================
   * 2. VISUAL NODE GRAPH CANVAS (CenterStageMode: graph)
   * ========================================================================= */
  {
    id: 'stage_graph',
    title: 'Visual Node Graph Canvas',
    shortTitle: 'Node Graph',
    tagline: 'Navigate, select, arrange, align, group, and auto-layout infinite typed node graphs.',
    category: 'basics',
    difficulty: 'beginner',
    estimatedMinutes: 3,
    order: 2,
    stageModes: ['graph'],
    tags: ['graph', 'canvas', 'pan', 'zoom', 'layout', 'selection', 'minimap'],
    steps: [
      {
        id: 'sg_1_select',
        title: 'Select & Inspect Any Node',
        body: 'Click any node on the canvas to select it, or drag a marquee rectangle to multi-select. Selected nodes show a crisp focus ring and populate the Property Inspector.',
        targetSelector: '.graph-node, #canvasViewport',
        placement: 'right',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'select_node', index: 0 }],
        tryItLabel: 'Select First Node',
        tryItActions: [{ kind: 'select_node', index: 0 }, { kind: 'focus_dock', panel: 'inspector' }]
      },
      {
        id: 'sg_2_hud',
        title: 'Canvas Viewport Controls & Zoom HUD',
        body: 'Toggle between Select and Pan modes, turn on Snap-to-Grid, zoom in/out, or click Fit (`F`) to frame your entire graph cleanly in the viewport.',
        targetSelector: '.canvas-hud-bottom, #zoomResetBtn, #canvasViewport',
        placement: 'top',
        shortcut: 'F (Fit) · 0 (100%)'
      },
      {
        id: 'sg_3_selbar',
        title: 'Contextual Selection Action Bar',
        body: 'When one or more nodes are selected, use the floating action bar to Duplicate, Group into a collapsible frame, Extract into a reusable Sub-Program, Auto-Size, or Match Sizes.',
        targetSelector: '#selectionActionBar, .canvas-hud-top, #canvasViewport',
        placement: 'bottom',
        shortcut: '⌘D (Duplicate) · ⌘G (Group)'
      },
      {
        id: 'sg_4_autolayout',
        title: '5 Smart Auto-Layout Algorithms',
        body: 'Open Layout ▾ in the topbar to arrange large graphs automatically using DAG Layered, Swimlanes, Auto-Grouped, View Tree, or Compact Grid layouts.',
        targetSelector: '#layoutMenuBtn',
        placement: 'bottom',
        tip: 'Auto-layout respects node dimensions and keeps ViewModel, Logic, and View columns readable.'
      }
    ],
    help: {
      summary:
        'An infinite, hardware-accelerated 4-quadrant visual graph canvas with viewport culling, 3-tier Level-of-Detail (LOD) rendering, 8-handle smart node resizing, minimap navigation, and 5 auto-layout engines.',
      whenToUse: 'Use Graph Mode whenever designing application state, actions, data pipelines, invariants, or wiring UI controls to ViewModels.',
      keyConcepts: [
        { term: 'Infinite 4-Quadrant World', detail: 'Nodes can live at negative or arbitrarily large coordinates; viewport culling keeps 1,000+ node graphs at 60fps.' },
        { term: 'Smart Node Sizing & Grouping', detail: 'Resize any node with 8 handles, group related nodes, or extract selections into reusable Sub-Programs.' },
        { term: 'Semantic LOD', detail: 'Zooming out smoothly simplifies port badges so large architectures stay clean and legible.' }
      ],
      shortcuts: [
        { keys: 'F', action: 'Fit entire graph (or current selection) to viewport' },
        { keys: '0', action: 'Reset pan & zoom to 100% origin' },
        { keys: 'Space + Drag', action: 'Temporarily pan the canvas in Select mode' },
        { keys: 'Delete / Backspace', action: 'Delete selected nodes or wire (Alt+Delete bypass-heals a node)' }
      ],
      proTips: [
        'Right-click empty canvas space or any node for fast contextual actions including Ask Agent, Auto-Size, and Insert Reroute.',
        'Use Alt+Delete on a single wired node to heal/bypass it cleanly without breaking upstream-to-downstream connections.'
      ],
      docsPath: '02-graph-editor-and-nodes.html',
      relatedFeatureIds: ['panel_palette', 'wiring_and_routing', 'panel_inspector', 'atomic_blocks_and_cow']
    },
    showcase: [
      {
        id: 'sg_sc_1',
        caption: 'Enter Graph Mode — infinite 4-quadrant SpecGraph canvas',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }]
      },
      {
        id: 'sg_sc_2',
        caption: 'Select a node to reveal its typed ports and contextual Selection Bar',
        targetSelector: '.graph-node, #canvasViewport',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'select_node', index: 0 }]
      },
      {
        id: 'sg_sc_3',
        caption: 'Use the bottom HUD to switch tools, zoom, or Fit the entire graph',
        targetSelector: '.canvas-hud-bottom, #zoomResetBtn',
        durationMs: 2200,
        cursorClick: true
      },
      {
        id: 'sg_sc_4',
        caption: 'Open Layout ▾ to apply DAG Layered, Swimlanes, or Tree auto-layout',
        targetSelector: '#layoutMenuBtn',
        durationMs: 2000,
        cursorClick: true
      }
    ]
  },

  /* =========================================================================
   * 3. NODE PALETTE (DockPanelId: palette)
   * ========================================================================= */
  {
    id: 'panel_palette',
    title: 'Node Palette (246 Kinds) & Quick Insert',
    shortTitle: 'Node Palette',
    tagline: 'Search, filter, and drag-and-drop all 246 Tier-0 atomic and composite node kinds.',
    category: 'basics',
    difficulty: 'beginner',
    estimatedMinutes: 2,
    order: 3,
    dockPanels: ['palette'],
    tags: ['palette', 'nodes', 'drag-and-drop', 'atomic', 'ui-controls', 'search'],
    steps: [
      {
        id: 'pp_1_open',
        title: 'Focus the Node Palette Panel',
        body: 'The Node Palette houses all 246 registered LeanUI NodeKinds—from basic State, Actions, and Buttons to Shaders, DCS/SCADA, LLVM IR, Lean 4 proofs, and Rich Text.',
        targetSelector: '#panel-palette, #dockLeft',
        placement: 'right',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'palette' }]
      },
      {
        id: 'pp_2_search',
        title: 'Instant Fuzzy Search & Tier Filters',
        body: 'Filter nodes instantly by typing any keyword (like "button", "invariant", "llvm", or "table"), or click All / Atom / Comp / UI tabs to narrow by Rule-8 stratification tier.',
        targetSelector: '#paletteSearch, #panel-palette .palette-filter-row, #panel-palette',
        placement: 'right',
        tip: 'Atom shows all 82 Tier-0 atomic primitives; Comp shows atomic-backed reusable blocks.'
      },
      {
        id: 'pp_3_add',
        title: 'Drag to Canvas or Click to Insert',
        body: 'Drag any palette item directly onto the Graph Canvas (or onto a Design Artboard in Design Mode) for smart magnetic placement, or click + Node in the topbar.',
        targetSelector: '#panel-palette .palette-btn, #quickAddNodeBtn',
        placement: 'right',
        shortcut: 'N / + Node'
      }
    ],
    help: {
      summary:
        'A categorized, searchable toolbox of all 246 LeanUI NodeKinds obeying Rule 8 Universal Atomic Stratification (82 Tier-0 Atomics + 164 Atomic-Backed Complex Blocks).',
      whenToUse: 'Use the Palette whenever adding state, computed logic, actions, formal invariants, UI views, data sources, or domain blocks to a module.',
      keyConcepts: [
        { term: 'All / Atom / Comp / UI Tabs', detail: 'Quickly slice the 246 node catalog by pure Tier-0 atomic primitives, composite CoW blocks, or declarative UI views.' },
        { term: 'Design-Aware Drag & Drop', detail: 'In Design or Split mode, the palette automatically highlights valid UI controls that drop directly into artboard containers.' }
      ],
      shortcuts: [
        { keys: 'Drag & Drop', action: 'Drop any node directly at exact cursor coordinates on Graph or Design Canvas' },
        { keys: 'Double-Click Palette Item', action: 'Insert node into the center of the active viewport' }
      ],
      proTips: [
        'When drilled inside a Sub-Program or ControlTemplate, the Palette automatically adapts to show contextual sub-palette atoms.',
        'Use the topbar "+ Node" menu for fast keyboard-driven insertion without leaving the canvas.'
      ],
      docsPath: '02-graph-editor-and-nodes.html',
      relatedFeatureIds: ['stage_graph', 'wiring_and_routing', 'atomic_blocks_and_cow', 'stage_design']
    },
    showcase: [
      {
        id: 'pp_sc_1',
        caption: 'Focus the Node Palette in the Left Dock',
        targetSelector: '#panel-palette, #dockLeft',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'palette' }]
      },
      {
        id: 'pp_sc_2',
        caption: 'Filter between All 246 kinds, Tier-0 Atomics, Composite CoW blocks, and UI controls',
        targetSelector: '#panel-palette .palette-filter-row, #paletteSearch',
        durationMs: 2200,
        cursorClick: true
      },
      {
        id: 'pp_sc_3',
        caption: 'Or use + Node in the topbar for rapid keyboard-first insertion',
        targetSelector: '#quickAddNodeBtn',
        durationMs: 2000,
        cursorClick: true
      }
    ]
  },

  /* =========================================================================
   * 4. TYPED PORTS, WIRING & OBSTACLE-AVOIDING ROUTING
   * ========================================================================= */
  {
    id: 'wiring_and_routing',
    title: 'Typed Ports, Wiring & Smart Routing',
    shortTitle: 'Wiring & Routing',
    tagline: 'Connect strongly-typed ports with live typechecks, obstacle avoidance, reroutes & portals.',
    category: 'basics',
    difficulty: 'beginner',
    estimatedMinutes: 3,
    order: 4,
    tags: ['wiring', 'edges', 'ports', 'types', 'routing', 'reroute', 'portals'],
    steps: [
      {
        id: 'wr_1_ports',
        title: 'Strongly-Typed Input & Output Ports',
        body: 'Every node exposes color-coded typed ports (Nat, Bool, String, Action, Effect, View, Style, Proof). Drag from an output port to a compatible input port to create a verified wire.',
        targetSelector: '.graph-node .port-dot, .graph-node, #canvasViewport',
        placement: 'right',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }]
      },
      {
        id: 'wr_2_edges',
        title: 'Live Port Compatibility & Obstacle-Avoiding Wires',
        body: 'LeanUI prevents invalid type connections before you release the mouse and routes wires cleanly around obstacles with crossing hops and semantic labels.',
        targetSelector: '#edgesSvg, #canvasViewport',
        placement: 'bottom',
        tip: 'Click any wire to select it, inspect its port types, or press Delete to remove it.'
      },
      {
        id: 'wr_3_routing',
        title: 'Switch Wire Routing Modes & Causal Trace',
        body: 'Use Layout ▾ to toggle between Bezier, Orthogonal, and Straight wire routing—and turn on Causal Wiring Trace to highlight upstream/downstream dataflow paths.',
        targetSelector: '#layoutMenuBtn, #canvasViewport',
        placement: 'bottom',
        tip: 'Right-click any wire to splice a Reroute knot or split long wires into clean named Portals.'
      }
    ],
    help: {
      summary:
        'Strongly-typed visual dataflow wiring with real-time port compatibility validation, obstacle-avoiding orthogonal/bezier routing, crossing hops, inline splice reroutes, and wireless named portals.',
      whenToUse: 'Use typed wiring to connect State → Computed → View bindings, Button triggers → Actions → State mutations, and Invariants → Proof Rules.',
      keyConcepts: [
        { term: 'Port Type Safety', detail: 'Incompatible connections (e.g., String → Bool disabled port) are rejected immediately and flagged by the verifier.' },
        { term: 'Reroutes & Portals', detail: 'Keep dense graphs clean by splicing reroute knots or converting long cross-canvas wires into matching named Portal pairs.' },
        { term: 'Causal Wiring Trace', detail: 'Highlights the exact upstream causes and downstream effects of any selected node.' }
      ],
      shortcuts: [
        { keys: 'Drag Port → Port', action: 'Create a typed wire connection (magnetic snap highlights valid targets)' },
        { keys: 'Escape', action: 'Cancel an active wiring drag' },
        { keys: 'Right-Click Wire', action: 'Splice Reroute, Convert to Portal, or Delete wire' }
      ],
      proTips: [
        'Use Orthogonal routing when exporting architecture diagrams to SVG/PNG/PDF for crisp schematic readability.',
        'Enable Wiring Trace from the Layout menu to audit every node affected by an Action.'
      ],
      docsPath: '02-graph-editor-and-nodes.html',
      relatedFeatureIds: ['stage_graph', 'panel_palette', 'panel_console', 'graph_ir_and_llvm_workbench']
    },
    showcase: [
      {
        id: 'wr_sc_1',
        caption: 'Nodes communicate strictly through strongly-typed input & output ports',
        targetSelector: '.graph-node .port-dot, .graph-node',
        durationMs: 2200,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'select_node', index: 0 }]
      },
      {
        id: 'wr_sc_2',
        caption: 'Wires automatically route around nodes and display semantic binding labels',
        targetSelector: '#canvasViewport',
        durationMs: 2200
      },
      {
        id: 'wr_sc_3',
        caption: 'Switch between Bezier, Orthogonal & Straight routing from Layout ▾',
        targetSelector: '#layoutMenuBtn',
        durationMs: 2000,
        cursorClick: true
      }
    ]
  },

  /* =========================================================================
   * 5. PROPERTY INSPECTOR (DockPanelId: inspector)
   * ========================================================================= */
  {
    id: 'panel_inspector',
    title: 'Property Inspector & Live Editing',
    shortTitle: 'Inspector',
    tagline: 'Edit node names, expressions, types, styles, invariants, and CoW overrides with live feedback.',
    category: 'basics',
    difficulty: 'beginner',
    estimatedMinutes: 2,
    order: 5,
    dockPanels: ['inspector'],
    tags: ['inspector', 'properties', 'expressions', 'editing', 'reactive'],
    steps: [
      {
        id: 'pi_1_select',
        title: 'Select a Node to Inspect Its Schema',
        body: 'Select any node on the canvas or in Design Mode and open the Inspector tab in the Left Dock. Every field updates the graph, preview, proofs, and .lui code immediately.',
        targetSelector: '#panel-inspector, #dockLeft',
        placement: 'right',
        prepareActions: [
          { kind: 'close_dialogs' },
          { kind: 'set_stage', mode: 'graph' },
          { kind: 'select_node', index: 0 },
          { kind: 'focus_dock', panel: 'inspector' }
        ]
      },
      {
        id: 'pi_2_expr',
        title: 'Edit Expressions, Bounds & Visual Properties',
        body: 'Modify initial values, computed formulas, action update rules, invariant predicates, or UI labels directly. Invalid syntax is highlighted immediately with actionable verifier hints.',
        targetSelector: '#inspectorBody, #panel-inspector',
        placement: 'right',
        tip: 'For complex expressions or actions, click "Open Logic Graph" inside the Inspector to edit visually as a sub-graph.'
      },
      {
        id: 'pi_3_sync',
        title: 'Instant Sync to Live Preview & Lean 4 Spec',
        body: 'Every property change immediately re-renders the Live Preview and regenerates the Lean 4 theorem obligations—no manual compile step required.',
        targetSelector: '#panel-preview, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'focus_dock', panel: 'preview' }]
      }
    ],
    help: {
      summary:
        'A dynamic, node-kind-aware property editor supporting all 246 LeanUI NodeKinds, expression syntax validation, Logic Graph drill-down, ControlTemplate styling, and Copy-on-Write block diffs.',
      whenToUse: 'Use the Property Inspector whenever configuring state defaults, writing action/computed formulas, tuning styles, or customizing cloned atomic blocks.',
      keyConcepts: [
        { term: 'Live Reactive Updates', detail: 'Every keystroke propagates cleanly to Preview, Verification Console, Proofs, .lui editor, and all 45 CodeGen targets.' },
        { term: 'Logic Graph Bridge', detail: 'Convert textual expressions and action statements into interactive visual Logic Graphs and back losslessly.' }
      ],
      shortcuts: [
        { keys: 'Click Node', action: 'Load node properties into the Inspector' },
        { keys: '⌘Z / ⌘⇧Z', action: 'Undo or Redo any property edit across the entire graph' }
      ],
      proTips: [
        'Use the Inspector header actions to jump directly to a node’s generated Lean 4 lines or ask the Studio Agent to refine a formula.',
        'On composite blocks, the Inspector reveals Copy-on-Write (CoW) cloning and "Drill into Atoms ↗" controls.'
      ],
      docsPath: 'guide-studio-panels.html',
      relatedFeatureIds: ['stage_graph', 'panel_preview', 'atomic_blocks_and_cow', 'stage_lui_split']
    },
    showcase: [
      {
        id: 'pi_sc_1',
        caption: 'Select any node on the canvas to load its typed schema',
        targetSelector: '.graph-node, #canvasViewport',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'select_node', index: 0 }]
      },
      {
        id: 'pi_sc_2',
        caption: 'Open the Property Inspector to edit values, formulas, styles & invariants',
        targetSelector: '#panel-inspector, #dockLeft',
        durationMs: 2300,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'inspector' }]
      },
      {
        id: 'pi_sc_3',
        caption: 'Changes reflect instantaneously in Live Preview and formal Proofs',
        targetSelector: '#panel-preview, #dockRight',
        durationMs: 2100,
        actions: [{ kind: 'focus_dock', panel: 'preview' }]
      }
    ]
  },

  /* =========================================================================
   * 6. SOLUTION EXPLORER (DockPanelId: explorer)
   * ========================================================================= */
  {
    id: 'panel_explorer',
    title: 'Solution Explorer & Multi-Module Projects',
    shortTitle: 'Solution Explorer',
    tagline: 'Organize multi-project solutions, nested folders, screens, components, services & canvases.',
    category: 'workspace',
    difficulty: 'beginner',
    estimatedMinutes: 3,
    order: 6,
    dockPanels: ['explorer'],
    tags: ['solution', 'explorer', 'projects', 'modules', 'folders', 'tabs'],
    steps: [
      {
        id: 'pe_1_tree',
        title: 'Browse Projects, Folders & Verified Modules',
        body: 'The Solution Explorer displays your entire multi-project Solution hierarchy—complete with live per-module verification badges and fast virtualized scrolling for 1,000+ modules.',
        targetSelector: '#panel-explorer, #dockLeft',
        placement: 'right',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'explorer' }]
      },
      {
        id: 'pe_2_tabs',
        title: 'Open Multiple Module Tabs Simultaneously',
        body: 'Click any module in the tree to open it in the Document Tab Bar. Switch seamlessly between Screens, Shared Components, Services, and Spatial Canvases.',
        targetSelector: '#docTabsList, #docTabsBar',
        placement: 'bottom',
        tip: 'You can drag or split open document tabs side-by-side using the ◫ Split Document button.'
      },
      {
        id: 'pe_3_filter',
        title: 'Filter Modules & Create New Projects or Items',
        body: 'Use the Explorer search bar and toolbar buttons to filter by name/kind, add new Projects, create Modules from 49 Item Templates, or verify the entire Solution at once.',
        targetSelector: '#panel-explorer .explorer-toolbar, #panel-explorer input, #panel-explorer',
        placement: 'right'
      }
    ],
    help: {
      summary:
        'A Visual Studio-class hierarchical Solution Explorer supporting multi-project solutions, nested folders, 1,200+ module virtualized trees, per-module verification badges, and 49 Item Templates.',
      whenToUse: 'Use Solution Explorer when building multi-screen apps, organizing shared components/services, or switching between modules in large solutions.',
      keyConcepts: [
        { term: 'Solution → Project → Module', detail: 'Solutions group multiple Projects (UI, Services, Domain, Tests), each containing nested folders and SpecGraph Modules.' },
        { term: 'Incremental Solution Verifier', detail: 'Each module caches its verification result and displays a live green/red status indicator in the tree.' }
      ],
      shortcuts: [
        { keys: 'Click Module', action: 'Open or focus module in Document Tabs' },
        { keys: 'Right-Click Tree Item', action: 'Rename, Duplicate, Delete, Add Folder, or Open in Split Pane' }
      ],
      proTips: [
        'Drag modules directly from Solution Explorer onto an Infinite Spatial Canvas to compose interactive architecture boards.',
        'Click "Verify Solution" to run incremental type & proof checks across every project in milliseconds.'
      ],
      docsPath: 'guide-studio-panels.html',
      relatedFeatureIds: ['samples_and_solutions', 'stage_appflow', 'stage_spatial_canvas', 'docking_and_splits']
    },
    showcase: [
      {
        id: 'pe_sc_1',
        caption: 'Open the Solution Explorer in the Left Dock',
        targetSelector: '#panel-explorer, #dockLeft',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'explorer' }]
      },
      {
        id: 'pe_sc_2',
        caption: 'Inspect multi-project folders and live per-module verification badges',
        targetSelector: '#solutionTree, #panel-explorer',
        durationMs: 2200
      },
      {
        id: 'pe_sc_3',
        caption: 'Open modules appear as tabs in the multi-document tab bar',
        targetSelector: '#docTabsBar',
        durationMs: 2000,
        cursorClick: true
      }
    ]
  },

  /* =========================================================================
   * 7. 66 VERIFIED SAMPLES & SOLUTION MANAGER
   * ========================================================================= */
  {
    id: 'samples_and_solutions',
    title: '66 Verified Samples & Solution Manager',
    shortTitle: 'Samples & Solutions',
    tagline: 'Explore 66 formally verified apps—from Counters & Figma Kits to LLVM IR, Osprey & DCS SCADA.',
    category: 'workspace',
    difficulty: 'beginner',
    estimatedMinutes: 2,
    order: 7,
    tags: ['samples', 'presets', 'templates', 'solutions', 'starter'],
    steps: [
      {
        id: 'ss_1_picker',
        title: 'Open the Verified Sample Browser (66 Apps)',
        body: 'Click the Sample Picker pill in the topbar to browse all 66 built-in verified presets, searchable by domain—UI, Design Systems, Osprey/Lean Proofs, LLVM IR, Shaders, Physics, DCS & more.',
        targetSelector: '#samplePickerBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }],
        tryItLabel: 'Open Sample Browser',
        tryItActions: [{ kind: 'open_dialog', dialog: 'samples' }]
      },
      {
        id: 'ss_2_export_menu',
        title: 'Create Blank or Multi-Project Solutions',
        body: 'Open Export ▾ to start a New Solution Wizard (39 Solution Templates), create a clean Blank Solution, or save/load `.leanui-sln.json` workspace files.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }]
      },
      {
        id: 'ss_3_local_folder',
        title: 'Sync Solutions Directly with Local Git Folders',
        body: 'Use Save / Sync Local Folder inside Export ▾ to map your Solution bidirectionally to `.leanui.json` files on disk for standard Git workflows.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom',
        tip: 'Every sample passes 100% static verification and generates verified Lean 4 proofs out of the box.'
      }
    ],
    help: {
      summary:
        'A rich built-in library of 66 formally verified single-module presets, 39 multi-project Solution Templates, 19 Project Templates, and 55 Item Templates—plus local disk folder synchronization.',
      whenToUse: 'Use the Sample Browser to learn patterns by example, benchmark code generation across targets, or kick-start a new verified application.',
      keyConcepts: [
        { term: 'Verified Showcases', detail: 'Every preset ships with typed ViewModels, invariants, visual layouts, and passing Lean 4 proofs.' },
        { term: '.leanui-sln.json & Folder Sync', detail: 'Persist complete multi-project solutions as a single portable JSON file or synced directory tree.' }
      ],
      shortcuts: [
        { keys: 'Click Sample Pill', action: 'Open searchable Sample Selector Dialog' },
        { keys: '⌘K → "Sample"', action: 'Jump straight to Sample Selector from Command Palette' }
      ],
      proTips: [
        'Try the Osprey Formal Verification presets to see zero-boilerplate native verification codegen.',
        'Try the LLVM IR Showcase presets to test SSA CFG analysis, Alive2 translation validation, and IrToLean proofs.'
      ],
      docsPath: '01-getting-started.html',
      relatedFeatureIds: ['panel_explorer', 'ide_state_snapshots', 'export_wizard_and_verified_codegen']
    },
    showcase: [
      {
        id: 'ss_sc_1',
        caption: 'Click the Sample Picker in the topbar to explore all 66 verified apps',
        targetSelector: '#samplePickerBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'open_dialog', dialog: 'samples' }]
      },
      {
        id: 'ss_sc_2',
        caption: 'Search by category—Web, Mobile, TUI, Design Systems, Osprey, LLVM IR & Shaders',
        targetSelector: 'dialog[open], #samplePickerBtn',
        durationMs: 2400
      },
      {
        id: 'ss_sc_3',
        caption: 'Manage Solution Templates, Blank Solutions & Local Folder Sync in Export ▾',
        targetSelector: '#exportMenuBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }]
      }
    ]
  },

  /* =========================================================================
   * 8. DOCKING IDE ZONES & MULTI-PANE DOCUMENT SPLITS
   * ========================================================================= */
  {
    id: 'docking_and_splits',
    title: 'Docking Zones & Multi-Pane Document Splits',
    shortTitle: 'Docking & Splits',
    tagline: 'Drag dock tabs, split up to 4 panes per zone, float panels, and resize recursive document splits.',
    category: 'workspace',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 8,
    tags: ['docking', 'layout', 'split', 'floating', 'resizer', 'maximize'],
    steps: [
      {
        id: 'ds_1_dock',
        title: 'Drag-and-Drop 4-Zone Docking System',
        body: 'Drag any dock tab (Palette, Inspector, Preview, Code, Proofs, Console, Terminal) between Left, Right, Bottom, or CenterSplit zones—or drop it onto the docking compass to split a zone or float it.',
        targetSelector: '#dockLeftTabs, #dockRightTabs, #dockLeft',
        placement: 'right',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }]
      },
      {
        id: 'ds_2_docsplit',
        title: 'Recursive Multi-Pane Document Splits (◫)',
        body: 'Click ◫ in the document tab bar to split your center editor horizontally, vertically, or in a nested grid—comparing Graph, Design, Preview, and Code documents side-by-side.',
        targetSelector: '#docSplitMenuBtn',
        placement: 'bottom',
        tip: 'Every split ratio, dock zone width, and collapsed state is automatically saved across page refreshes.'
      },
      {
        id: 'ds_3_maximize',
        title: 'Maximize Work Area & Layout Presets',
        body: 'Click ⤢ to instantly maximize the center stage (collapsing all docks), or open Layout ▾ to switch between IDE Default, Graph Focus, Design & UI, and Proofs & Code presets.',
        targetSelector: '#maximizeCenterBtn, #layoutMenuBtn',
        placement: 'bottom',
        shortcut: 'Alt+L (Layout Menu)'
      }
    ],
    help: {
      summary:
        'A full desktop-grade docking manager with 4 dock zones, up to 4 simultaneous split panels per zone, tear-off floating windows, recursive multi-pane document splits, and automatic reload persistence.',
      whenToUse: 'Use Docking & Splits whenever comparing multiple views (such as Graph + .lui + Proofs + Preview) or tailoring workspace ergonomics to ultrawide or compact screens.',
      keyConcepts: [
        { term: 'Docking Compass & Floating Panels', detail: 'Drag any tab to dock Left/Right/Bottom, split an existing zone, or detach into a resizable floating window.' },
        { term: 'Recursive Document Splits', detail: 'Split the center document area arbitrarily into horizontal, vertical, or multi-pane grids with live draggable resizers.' },
        { term: 'Auto-Saved Layout', detail: 'All dock sizes, tabs, split CSS ratios, swapped sides, and floating positions persist automatically.' }
      ],
      shortcuts: [
        { keys: 'Alt+L', action: 'Open Layout & Docking Presets menu' },
        { keys: 'Double-Click Split Resizer', action: 'Reset Graph|Design or Graph|.lui split ratio back to default' },
        { keys: 'Right-Click Dock Tab', action: 'Split, Float, Close, Reset Layout, or Open Panel Tutorial & Help' }
      ],
      proTips: [
        'Use "Reset Default IDE Layout" in Layout ▾ or IDE State Manager anytime to return cleanly to the balanced default workspace.',
        'On screens <= 760px wide, Split modes automatically stack vertically for comfortable tablet/mobile editing.'
      ],
      docsPath: '06-docking-ide-and-themes.html',
      relatedFeatureIds: ['ide_state_snapshots', 'stage_design_split', 'stage_lui_split']
    },
    showcase: [
      {
        id: 'ds_sc_1',
        caption: 'Drag any dock tab across Left, Right, or Bottom zones—or right-click to float/split',
        targetSelector: '#dockRightTabs, #dockRight',
        durationMs: 2200,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }]
      },
      {
        id: 'ds_sc_2',
        caption: 'Open Split Mode and drag the center splitter to adjust pane ratios live',
        targetSelector: '#designSplitResizer, #stageDesignSplitBtn',
        durationMs: 2400,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'design_split' }]
      },
      {
        id: 'ds_sc_3',
        caption: 'Use ◫ Document Split or ⤢ Maximize Center Stage for distraction-free focus',
        targetSelector: '#docSplitMenuBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  /* =========================================================================
   * 9. IDE STATE MANAGER, AUTO-SAVE & SNAPSHOTS
   * ========================================================================= */
  {
    id: 'ide_state_snapshots',
    title: 'IDE State Manager, Auto-Save & Snapshots',
    shortTitle: 'IDE States',
    tagline: 'Auto-save every layout change, take instant snapshots, diff live state, export files & reset safely.',
    category: 'workspace',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 9,
    tags: ['states', 'snapshots', 'autosave', 'restore', 'reset', 'projects', 'checkpoints'],
    steps: [
      {
        id: 'is_1_open',
        title: 'Open the IDE State & Snapshot Manager',
        body: 'Click 💾 States in the topbar (or press Alt+Shift+S) to manage Work Projects, versioned IDE snapshots (all 18 feature slices), and portable `.leanui-state.json` files.',
        targetSelector: '#ideStateBtn',
        placement: 'bottom',
        shortcut: 'Alt+Shift+S',
        prepareActions: [{ kind: 'close_dialogs' }],
        tryItLabel: 'Open State Manager',
        tryItActions: [{ kind: 'open_dialog', dialog: 'ide_states' }]
      },
      {
        id: 'is_2_snapshot',
        title: 'Take Named Snapshots & Selective Restore',
        body: 'Capture your exact running IDE (solution, layout, split ratios, simulation step, debugger breakpoints, proofs & terminals) with one click. Restore everything—or selectively restore only specific slices.',
        targetSelector: '#ismTakeSnapshotBtn, #ideStateManagerDialog',
        placement: 'bottom',
        prepareActions: [{ kind: 'open_dialog', dialog: 'ide_states' }]
      },
      {
        id: 'is_3_autosave_reset',
        title: 'Automatic Reload Persistence & Safe Resets',
        body: 'Auto-Save & Restore Layout saves every change synchronously + to IndexedDB. Use ↺ Reset Layout (keeps your Solution) or ↺ Reset to Default State (with automatic Pre-Reset Checkpoint) in the footer.',
        targetSelector: '#ismResetLayoutBtn, #ismResetDefaultStateBtn, #ideStateManagerDialog',
        placement: 'top',
        prepareActions: [{ kind: 'open_dialog', dialog: 'ide_states' }]
      }
    ],
    help: {
      summary:
        'A versioned, backward- and forward-compatible IDE State & Snapshot Manager capturing all 18 feature slices in IndexedDB + synchronous localStorage mirror, with Work Projects, live diffs, selective restore, and safe resets.',
      whenToUse: 'Use IDE States before risky refactors, to switch between Debug vs Design workspace setups, to share reproducible bug states as `.leanui-state.json`, or to reset layouts cleanly.',
      keyConcepts: [
        { term: 'Dual Sync + IndexedDB Auto-Save', detail: 'Every UI/layout edit flushes cleanly and restores automatically on page refresh—even on instant reload.' },
        { term: 'Selective Slice Restore', detail: 'Restore only Dock Layout or Proof Workbench settings from a snapshot without touching your active graph.' },
        { term: 'Safety Checkpoints & Reset Controls', detail: 'Automatic checkpoints guard every restore or factory reset so work is never accidentally lost.' }
      ],
      shortcuts: [
        { keys: 'Alt+Shift+S', action: 'Open IDE State & Snapshot Manager' },
        { keys: 'Alt+Shift+K', action: 'Take an instant Quick Snapshot of the live IDE' }
      ],
      proTips: [
        'Export an entire Work Project archive (.leanui-projects.json) to back up or share multiple snapshots with teammates.',
        'Unknown slices from newer LeanUI versions are preserved losslessly when re-saving snapshots.'
      ],
      docsPath: 'guide-ide-state-manager.html',
      relatedFeatureIds: ['docking_and_splits', 'samples_and_solutions', 'panel_scm']
    },
    showcase: [
      {
        id: 'is_sc_1',
        caption: 'Open the IDE State & Snapshot Manager from 💾 States (Alt+Shift+S)',
        targetSelector: '#ideStateBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'open_dialog', dialog: 'ide_states' }]
      },
      {
        id: 'is_sc_2',
        caption: 'Auto-Save & Restore Layout keeps every split, dock, theme & panel synced on reload',
        targetSelector: '#ismAutoSaveChk, .ism-live-toggles',
        durationMs: 2400
      },
      {
        id: 'is_sc_3',
        caption: 'Take Snapshots, Diff Live, or use Reset Layout / Reset to Default State cleanly',
        targetSelector: '#ismResetLayoutBtn, .ism-foot-acts',
        durationMs: 2400,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }]
      }
    ]
  },

  /* =========================================================================
   * 10. COMMAND PALETTE, SHORTCUTS, LIGHT/DARK & AAA THEMES
   * ========================================================================= */
  {
    id: 'command_palette_and_themes',
    title: 'Command Palette, Shortcuts & Industrial Themes',
    shortTitle: 'Palette & Themes',
    tagline: 'Drive the entire IDE from ⌘K, browse shortcuts (?), toggle Light/Dark, Density & WCAG AAA contrast.',
    category: 'workspace',
    difficulty: 'beginner',
    estimatedMinutes: 2,
    order: 10,
    tags: ['command-palette', 'shortcuts', 'theme', 'dark-mode', 'accessibility', 'aaa', 'density'],
    steps: [
      {
        id: 'cp_1_cmdk',
        title: 'Universal Command Palette (⌘K / Ctrl+K)',
        body: 'Press ⌘K (or click the Command Palette icon) to search and execute any Studio action, switch stages, open panels, load samples, or launch any guided tutorial without touching the mouse.',
        targetSelector: '#commandPaletteBtn, #searchNodesBtn, .topbar',
        placement: 'bottom',
        shortcut: '⌘K / Ctrl+K',
        prepareActions: [{ kind: 'close_dialogs' }],
        tryItLabel: 'Open Shortcuts (?)',
        tryItActions: [{ kind: 'open_dialog', dialog: 'shortcuts' }]
      },
      {
        id: 'cp_2_theme',
        title: 'Industrial Grayscale Light & Dark Themes',
        body: 'Click the Moon/Sun icon in the topbar to toggle seamlessly between crisp Matte Light and Industrial Dark themes across every canvas, SVG diagram, .lui editor, and proof panel.',
        targetSelector: '#themeToggleBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }],
        tryItLabel: 'Toggle Light / Dark',
        tryItActions: [{ kind: 'click', selector: '#themeToggleBtn' }]
      },
      {
        id: 'cp_3_prefs',
        title: 'UI Density (Compact / Normal / Touch) & WCAG AAA',
        body: 'Click ⚙ View Preferences to switch UI density or enable High-Contrast WCAG AAA mode for maximum readability and forced-colors accessibility compliance.',
        targetSelector: '#viewPrefsMenuBtn, #shortcutsHelpBtn',
        placement: 'bottom',
        shortcut: '? / F1 (Shortcuts)'
      }
    ],
    help: {
      summary:
        'Keyboard-first productivity powered by the Command Palette (⌘K), complete Keyboard Shortcuts modal (?), and Rule-10 Industrial Grayscale Light/Dark/AAA themes with Compact, Normal, and Touch densities.',
      whenToUse: 'Use ⌘K for rapid keyboard navigation, ? whenever learning shortcuts, and ⚙ / Theme Toggle to adapt Studio contrast and density to your display.',
      keyConcepts: [
        { term: 'Industrial Grayscale (Rule 10)', detail: '92–95% neutral zinc-graphite chrome reserves color strictly for semantic focus, verified, warning, and error signals.' },
        { term: 'WCAG AAA & Touch Density', detail: 'High-contrast borders and >= 44px touch targets make Studio comfortable on both desktop monitors and tablets.' }
      ],
      shortcuts: [
        { keys: '⌘K / Ctrl+K', action: 'Open universal Command Palette' },
        { keys: '? or F1', action: 'Open Keyboard Shortcuts & Context Menus reference' },
        { keys: 'Alt+G', action: 'Open Guided Tutorials & Automated Showcases Hub' }
      ],
      proTips: [
        'Type "tutorial:" or "showcase:" inside ⌘K to launch any feature guide or animated showcase directly.',
        'Theme, contrast, and density preferences persist automatically with your IDE state.'
      ],
      docsPath: 'guide-keyboard-shortcuts-and-context-menus.html',
      relatedFeatureIds: ['getting_started_tour', 'docking_and_splits', 'ide_state_snapshots']
    },
    showcase: [
      {
        id: 'cp_sc_1',
        caption: 'Open Keyboard Shortcuts & Context Menus anytime via ? (F1)',
        targetSelector: '#shortcutsHelpBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'open_dialog', dialog: 'shortcuts' }]
      },
      {
        id: 'cp_sc_2',
        caption: 'Close dialogs and inspect ⚙ View Preferences for Density & WCAG AAA Contrast',
        targetSelector: '#viewPrefsMenuBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }]
      },
      {
        id: 'cp_sc_3',
        caption: 'Toggle Industrial Light & Dark themes cleanly across every canvas and proof panel',
        targetSelector: '#themeToggleBtn',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '#themeToggleBtn' }, { kind: 'wait', ms: 700 }, { kind: 'click', selector: '#themeToggleBtn' }]
      }
    ]
  }
];
