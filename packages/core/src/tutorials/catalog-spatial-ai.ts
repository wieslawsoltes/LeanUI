import type { FeatureTutorialModule } from './types.js';

/**
 * Track 7 (Spatial 3D, Architecture, Multi-View, VCS & Agentic AI: #31–38)
 */
export const SPATIAL_AND_AI_TUTORIALS: readonly FeatureTutorialModule[] = [
  /* =========================================================================
   * 31. INFINITE SPATIAL CANVAS (CenterStageMode: spatial_canvas)
   * ========================================================================= */
  {
    id: 'stage_spatial_canvas',
    title: 'Infinite Spatial Canvas',
    shortTitle: 'Spatial Canvas',
    tagline: 'Organize up to 2,000 live module cards on an infinite spatial board with semantic zoom & 5 auto-layouts.',
    category: 'architecture_ai',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 31,
    stageModes: ['spatial_canvas'],
    tags: ['spatial-canvas', 'infinite', 'semantic-zoom', 'architecture', 'board', 'cards'],
    steps: [
      {
        id: 'spc_1_open',
        title: 'Enter the Infinite Spatial Canvas',
        body: 'Open Views ▾ → ∞ Canvas to arrange your entire Solution’s screens, components, services, and notes as live cards on an infinite zoomable canvas powered by O(1) spatial grid culling.',
        targetSelector: '#spatialCanvasStage, #moreStagesMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'spatial_canvas' }]
      },
      {
        id: 'spc_2_organize',
        title: '5 Auto-Organization Layouts, Semantic Links & Filters',
        body: 'Use the Spatial toolbar to run the Solution-Aware Canvas Wizard, organize cards by Project, Architecture Layer, Flow, Grid, or Cluster, and filter by status or tag.',
        targetSelector: '#spatialCanvasStage',
        placement: 'bottom'
      },
      {
        id: 'spc_3_zoom',
        title: 'Smooth Semantic Zoom & Double-Click to Edit Any Module',
        body: 'Zoom out to see high-level architectural clusters, zoom in to inspect live interactive previews inside cards, or double-click any card to jump directly into its Node Graph.',
        targetSelector: '#spatialCanvasStage',
        placement: 'top'
      }
    ],
    help: {
      summary:
        'A hyper-scale infinite spatial architecture canvas supporting up to 2,000 indexed module cards, smooth semantic zoom, 5 auto-organization layouts, semantic links, minimap navigation, and the Solution-Aware Canvas Wizard.',
      whenToUse: 'Use Spatial Canvas when mapping large multi-module applications, reviewing overall UX flows visually, or presenting system architecture interactively.',
      keyConcepts: [
        { term: 'Semantic Zoom Levels', detail: 'Cards smoothly transition from compact title badges when zoomed out to full live UI previews when zoomed in.' },
        { term: 'Solution-Aware Sync Wizard', detail: 'Automatically discovers new or unplaced modules in your Solution and places them non-destructively.' }
      ],
      shortcuts: [
        { keys: 'Views ▾ → ∞ Canvas', action: 'Open the Infinite Spatial Canvas' },
        { keys: 'Drag Module from Explorer', action: 'Drop any module directly onto the Spatial Canvas at cursor' }
      ],
      proTips: [
        'Spatial Canvas camera pan/zoom, snap grid, minimap, and active filters auto-save in your IDE state.',
        'Create multiple named `.canvas` boards inside your Solution for different teams or subsystems.'
      ],
      docsPath: 'guide-studio-modes.html',
      relatedFeatureIds: ['stage_appflow', 'panel_explorer', 'stage_multi']
    },
    showcase: [
      {
        id: 'spc_sc_1',
        caption: 'Launch the Infinite Spatial Canvas from Views ▾',
        targetSelector: '#moreStagesMenuBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'spatial_canvas' }]
      },
      {
        id: 'spc_sc_2',
        caption: 'View live module cards across your entire Solution with semantic zoom & spatial links',
        targetSelector: '#spatialCanvasStage',
        durationMs: 2500
      },
      {
        id: 'spc_sc_3',
        caption: 'Auto-organize by layer, project, or flow and double-click any card to edit',
        targetSelector: '#spatialCanvasStage',
        durationMs: 2100
      }
    ]
  },

  /* =========================================================================
   * 32. APP FLOW ARCHITECTURE GRAPH (CenterStageMode: appflow)
   * ========================================================================= */
  {
    id: 'stage_appflow',
    title: 'App Flow Architecture Graph',
    shortTitle: 'App Flow',
    tagline: 'Visualize cross-module navigation, macro ports, cluster reachability & live solution simulation.',
    category: 'architecture_ai',
    difficulty: 'intermediate',
    estimatedMinutes: 2,
    order: 32,
    stageModes: ['appflow'],
    tags: ['appflow', 'architecture', 'macro-ports', 'reachability', 'clusters'],
    steps: [
      {
        id: 'af_1_open',
        title: 'Open the App Flow Architecture Stage',
        body: 'Open Views ▾ → ⬡ Flow to visualize every module across your Solution as an interconnected macro-graph with typed cross-module data and navigation edges.',
        targetSelector: '#appFlowStage, #moreStagesMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'appflow' }]
      },
      {
        id: 'af_2_reach',
        title: 'Inspect Neighborhood Focus, Reachability & Clusters',
        body: 'Select any module to trace upstream/downstream dependencies, highlight reachable screens, or switch between layered, force, and clustered architecture layouts.',
        targetSelector: '#appFlowStage',
        placement: 'bottom'
      },
      {
        id: 'af_3_sim',
        title: 'Simulate Live Cross-Module Signals',
        body: 'Trigger actions directly in App Flow to watch live signals and navigation transitions animate across modules in real time.',
        targetSelector: '#appFlowStage',
        placement: 'top'
      }
    ],
    help: {
      summary:
        'A macro-architecture graph visualizing cross-module navigation, shared services, macro ports, reachability analysis, and live cross-module simulation for up to 1,200+ modules.',
      whenToUse: 'Use App Flow to audit cross-module dependencies, verify screen reachability, or explain multi-project system boundaries.',
      keyConcepts: [
        { term: 'Macro Ports & Cross-Module Edges', detail: 'Automatically extracts exported state/actions/navigation links between Solution modules.' },
        { term: 'Neighborhood & Reachability Analysis', detail: 'Instantly isolates upstream providers, downstream consumers, and unreachable orphan screens.' }
      ],
      shortcuts: [
        { keys: 'Views ▾ → ⬡ Flow', action: 'Open App Flow Architecture Graph' },
        { keys: 'Double-Click Module Card', action: 'Open that module directly in the Graph Canvas' }
      ],
      proTips: [
        'Switching directly from App Flow to 3D Explode automatically sets Explode scope to the entire Solution.',
        'Export App Flow cleanly as high-resolution SVG or PDF via Export ▾ → Export Diagram.'
      ],
      docsPath: 'guide-flow-mode.html',
      relatedFeatureIds: ['stage_spatial_canvas', 'stage_explode', 'stage_prototype']
    },
    showcase: [
      {
        id: 'af_sc_1',
        caption: 'Open App Flow Architecture Graph from Views ▾',
        targetSelector: '#moreStagesMenuBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'appflow' }]
      },
      {
        id: 'af_sc_2',
        caption: 'Trace macro ports, project clusters, and cross-module navigation paths',
        targetSelector: '#appFlowStage',
        durationMs: 2400
      },
      {
        id: 'af_sc_3',
        caption: 'Click any module to inspect reachability or double-click to edit its SpecGraph',
        targetSelector: '#appFlowStage',
        durationMs: 2100
      }
    ]
  },

  /* =========================================================================
   * 33. CAD 3D EXPLODED LAYER INSPECTOR (CenterStageMode: explode)
   * ========================================================================= */
  {
    id: 'stage_explode',
    title: 'CAD 3D Exploded Layer Inspector',
    shortTitle: '3D Explode',
    tagline: 'Inspect ViewModel, Logic, Actions, Styles, Proofs & UI stacked as interactive exploded 3D layers.',
    category: 'architecture_ai',
    difficulty: 'intermediate',
    estimatedMinutes: 2,
    order: 33,
    stageModes: ['explode'],
    tags: ['explode', '3d', 'layers', 'cad', 'architecture', 'visualization'],
    steps: [
      {
        id: 'ex_1_open',
        title: 'Launch the CAD 3D Exploded Layer View',
        body: 'Open Views ▾ → ❖ Explode to separate your application into clean isometric architectural planes: Data/State, Computed Logic, Actions/Effects, Formal Proofs, Styles & UI Views.',
        targetSelector: '#explodeStage, #moreStagesMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'explode' }]
      },
      {
        id: 'ex_2_spread',
        title: 'Adjust Layer Spread, Tilt & Module vs Solution Scope',
        body: 'Drag the spread and pitch controls to expand or collapse architectural strata, isolate a single layer, or toggle between active Module and full Solution scope.',
        targetSelector: '#explodeStage',
        placement: 'bottom'
      },
      {
        id: 'ex_3_focus',
        title: 'Click Any Node in 3D to Trace Cross-Layer Wires',
        body: 'Click any node inside an exploded plane to highlight all vertical inter-layer dataflow connections and jump straight to its Inspector properties.',
        targetSelector: '#explodeStage',
        placement: 'top'
      }
    ],
    help: {
      summary:
        'An isometric CAD-style exploded layer view separating ViewModel state, logic, actions, proofs, design tokens, and UI controls into inspectable stacked planes.',
      whenToUse: 'Use 3D Explode to audit architectural layering, verify separation of concerns, or present clean layered diagrams of your verified application.',
      keyConcepts: [
        { term: 'Architectural Strata', detail: 'Groups nodes automatically into Data, ViewModel, Logic, Proofs, Style, and Presentation planes.' },
        { term: 'Module & Solution Scopes', detail: 'Inspect either a single module’s internal planes or an entire multi-module Solution stack.' }
      ],
      shortcuts: [
        { keys: 'Views ▾ → ❖ Explode', action: 'Open CAD 3D Exploded Layer Inspector' },
        { keys: 'Click Any Plane Node', action: 'Select node and highlight its vertical cross-layer wires' }
      ],
      proTips: [
        'Use 3D Explode during architecture reviews to confirm UI views never bypass Actions to mutate State directly.',
        'Pair with 3D Orbit View to animate live runtime traces across layers.'
      ],
      docsPath: 'guide-explode-and-3d-orbit.html',
      relatedFeatureIds: ['stage_orbit3d', 'stage_appflow', 'stage_graph']
    },
    showcase: [
      {
        id: 'ex_sc_1',
        caption: 'Open CAD 3D Exploded Layer Inspector from Views ▾',
        targetSelector: '#moreStagesMenuBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'explode' }]
      },
      {
        id: 'ex_sc_2',
        caption: 'Inspect separated ViewModel, Logic, Proofs, Styles & UI planes in isometric 3D',
        targetSelector: '#explodeStage',
        durationMs: 2400
      },
      {
        id: 'ex_sc_3',
        caption: 'Adjust spread/angle or click any node to trace vertical cross-layer bindings',
        targetSelector: '#explodeStage',
        durationMs: 2000
      }
    ]
  },

  /* =========================================================================
   * 34. INTERACTIVE 3D ORBIT VIEW (CenterStageMode: orbit3d)
   * ========================================================================= */
  {
    id: 'stage_orbit3d',
    title: 'Interactive 3D Orbit & Execution Trace View',
    shortTitle: '3D Orbit',
    tagline: 'Orbit freely around your live SpecGraph in 3D space and animate runtime execution paths.',
    category: 'architecture_ai',
    difficulty: 'intermediate',
    estimatedMinutes: 2,
    order: 34,
    stageModes: ['orbit3d'],
    tags: ['orbit3d', '3d', 'camera', 'viewcube', 'trace', 'spatial'],
    steps: [
      {
        id: 'o3_1_open',
        title: 'Enter Interactive 3D Orbit View',
        body: 'Open Views ▾ → 🧊 3D Orbit to inspect your SpecGraph in full 360° interactive 3D with smooth inertial orbit camera, pan, zoom, and an interactive CAD ViewCube.',
        targetSelector: '#orbit3dStage, #moreStagesMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'orbit3d' }]
      },
      {
        id: 'o3_2_camera',
        title: 'Drag to Orbit & Snap Presets with the ViewCube',
        body: 'Drag anywhere to orbit in 3D space, scroll to zoom, or click faces/corners of the ViewCube to snap instantaneously to Top, Front, Iso, or Side projections.',
        targetSelector: '#orbit3dStage',
        placement: 'bottom'
      },
      {
        id: 'o3_3_trace',
        title: 'Watch Live Action Signals Travel Through 3D Wires',
        body: 'Trigger actions or replay Timeline steps while in 3D Orbit to watch state transitions illuminate along 3D dataflow edges in real time.',
        targetSelector: '#orbit3dStage',
        placement: 'top'
      }
    ],
    help: {
      summary:
        'A full 360° interactive 3D graph viewport with inertial orbit camera, CAD ViewCube face snapping, and live animated execution path playback.',
      whenToUse: 'Use 3D Orbit to explore dense multi-layer graphs from any angle or demonstrate live causal execution paths interactively.',
      keyConcepts: [
        { term: 'Interactive ViewCube', detail: 'One-click orthographic and isometric camera presets (Top, Front, Right, Iso).' },
        { term: '3D Trace Illumination', detail: 'Live runtime actions pulse along 3D edges showing exact causality from View → Action → State → Invariant.' }
      ],
      shortcuts: [
        { keys: 'Views ▾ → 🧊 3D Orbit', action: 'Open Interactive 3D Orbit View' },
        { keys: 'Drag / Wheel', action: 'Orbit 3D camera smoothly / zoom in and out' }
      ],
      proTips: [
        'Use the Reset button inside 3D Orbit to reset runtime traces cleanly back to initState.',
        'Switch between Light and Dark themes to see 3D Orbit surfaces adapt automatically.'
      ],
      docsPath: 'guide-explode-and-3d-orbit.html',
      relatedFeatureIds: ['stage_explode', 'stage_spatial_canvas', 'panel_monitor']
    },
    showcase: [
      {
        id: 'o3_sc_1',
        caption: 'Open Interactive 3D Orbit View from Views ▾',
        targetSelector: '#moreStagesMenuBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'orbit3d' }]
      },
      {
        id: 'o3_sc_2',
        caption: 'Orbit smoothly in 3D space and snap camera angles via the CAD ViewCube',
        targetSelector: '#orbit3dStage',
        durationMs: 2500
      },
      {
        id: 'o3_sc_3',
        caption: 'Play back runtime actions to see live causal execution flow across 3D layers',
        targetSelector: '#orbit3dStage',
        durationMs: 2000
      }
    ]
  },

  /* =========================================================================
   * 35. MULTI-VIEW COMPARISON GRID (CenterStageMode: multi)
   * ========================================================================= */
  {
    id: 'stage_multi',
    title: 'Multi-View Module Comparison Grid',
    shortTitle: 'Multi-View',
    tagline: 'Compare 2–4 Solution modules side-by-side in Split UI+VM, UI-only, or VM-only columns.',
    category: 'architecture_ai',
    difficulty: 'intermediate',
    estimatedMinutes: 2,
    order: 35,
    stageModes: ['multi'],
    tags: ['multi-view', 'grid', 'columns', 'compare', 'modules'],
    steps: [
      {
        id: 'mv_1_open',
        title: 'Enter Multi-View Grid Mode',
        body: 'Open Views ▾ → ⊞ Multi to inspect and interact with multiple modules from your Solution simultaneously in a responsive 2-, 3-, or 4-column grid.',
        targetSelector: '#multiViewStage, #moreStagesMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'multi' }]
      },
      {
        id: 'mv_2_modes',
        title: 'Switch Between Split (UI+VM), UI-Only & VM-Only Displays',
        body: 'Toggle column counts (2 / 3 / 4) and switch each card between Live UI + ViewModel telemetry, pure UI comparison, or pure ViewModel/Invariant status.',
        targetSelector: '#multiViewStage',
        placement: 'bottom'
      },
      {
        id: 'mv_3_pin',
        title: 'Pin Exact Modules & Jump to Edit Any Screen',
        body: 'Pin any subset of modules from your Solution to monitor side-by-side—your pinned list and column layout auto-save with your IDE state.',
        targetSelector: '#multiViewStage',
        placement: 'top'
      }
    ],
    help: {
      summary:
        'A configurable 2–4 column side-by-side workbench displaying live interactive UI and ViewModel state for multiple Solution modules simultaneously.',
      whenToUse: 'Use Multi-View when comparing visual consistency across screens, monitoring multi-screen dashboards, or reviewing several modules at once.',
      keyConcepts: [
        { term: 'Pinned Module Grid', detail: 'Choose any combination of screens/components in your Solution and arrange them in 2, 3, or 4 columns.' },
        { term: 'Split / UI / VM Display Modes', detail: 'Switch cleanly between visual comparison and live state/invariant inspection.' }
      ],
      shortcuts: [
        { keys: 'Views ▾ → ⊞ Multi', action: 'Open Multi-View Comparison Grid' },
        { keys: 'Click Card Header', action: 'Open that module directly in the primary Graph Editor' }
      ],
      proTips: [
        'Use 4-column UI mode to audit theme and typography consistency across an entire multi-screen app at a glance.',
        'Your pinned modules, column count, and display mode persist automatically across page reloads.'
      ],
      docsPath: 'guide-multi-view-mode.html',
      relatedFeatureIds: ['stage_scratchpad', 'stage_spatial_canvas', 'stage_stages']
    },
    showcase: [
      {
        id: 'mv_sc_1',
        caption: 'Open Multi-View Comparison Grid from Views ▾',
        targetSelector: '#moreStagesMenuBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'multi' }]
      },
      {
        id: 'mv_sc_2',
        caption: 'Monitor and interact with multiple Solution modules side-by-side',
        targetSelector: '#multiViewStage',
        durationMs: 2400
      },
      {
        id: 'mv_sc_3',
        caption: 'Switch between 2/3/4 columns and Split, UI-Only, or VM-Only inspection modes',
        targetSelector: '#multiViewStage',
        durationMs: 2000
      }
    ]
  },

  /* =========================================================================
   * 36. WORKFLOW PIPELINE & SOLUTION STAGES (CenterStageMode: stages)
   * ========================================================================= */
  {
    id: 'stage_stages',
    title: 'Workflow Pipeline & Solution Stages View',
    shortTitle: 'Workflow Stages',
    tagline: 'Track every project and module across end-to-end verification, design & delivery pipeline stages.',
    category: 'architecture_ai',
    difficulty: 'intermediate',
    estimatedMinutes: 2,
    order: 36,
    stageModes: ['stages'],
    tags: ['stages', 'workflow', 'pipeline', 'solution', 'verification'],
    steps: [
      {
        id: 'ws_1_open',
        title: 'Open the Solution Workflow & Stages View',
        body: 'Open Views ▾ → ⇄ Stages to view your entire Solution’s projects and modules organized by dependency workflow graph or verification pipeline stages.',
        targetSelector: '#workflowStage, #moreStagesMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'stages' }]
      },
      {
        id: 'ws_2_filter',
        title: 'Filter by Project & Switch Graph vs Pipeline View',
        body: 'Filter modules by individual Project and toggle between Workflow Dependency Graph and Stage Columns to spot bottlenecks or unverified modules immediately.',
        targetSelector: '#workflowStage',
        placement: 'bottom'
      },
      {
        id: 'ws_3_verify',
        title: 'Batch-Verify & Jump Directly Into Any Module',
        body: 'Trigger full Solution verification right from Stages view and click any module card to jump directly into its Graph, Design, or Proof workbench.',
        targetSelector: '#workflowStage',
        placement: 'top'
      }
    ],
    help: {
      summary:
        'A solution-level workflow and delivery pipeline view showing project dependencies, per-module verification status, and stage progression across large multi-project workspaces.',
      whenToUse: 'Use Workflow Stages to track readiness across multi-project solutions, verify every module in one pass, or visualize project-level dependencies.',
      keyConcepts: [
        { term: 'Graph vs Stages Toggle', detail: 'Switch between dependency DAG topology and columnar verification readiness stages.' },
        { term: 'Project-Scoped Filtering', detail: 'Focus on a single project inside large enterprise solutions without noise.' }
      ],
      shortcuts: [
        { keys: 'Views ▾ → ⇄ Stages', action: 'Open Workflow Pipeline & Solution Stages view' },
        { keys: 'Click Module Card', action: 'Open the module tab directly for editing' }
      ],
      proTips: [
        'Combine Stages view with IDE Snapshots to record verified milestone checkpoints across your delivery pipeline.',
        'Workflow view style and project filter persist automatically across reloads.'
      ],
      docsPath: 'guide-prototype-and-stages.html',
      relatedFeatureIds: ['panel_explorer', 'stage_appflow', 'stage_multi']
    },
    showcase: [
      {
        id: 'ws_sc_1',
        caption: 'Open Workflow Pipeline & Solution Stages from Views ▾',
        targetSelector: '#moreStagesMenuBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'stages' }]
      },
      {
        id: 'ws_sc_2',
        caption: 'Audit verification status and dependencies across every Project & Module',
        targetSelector: '#workflowStage',
        durationMs: 2400
      },
      {
        id: 'ws_sc_3',
        caption: 'Filter by project or click any module card to jump straight into its SpecGraph',
        targetSelector: '#workflowStage',
        durationMs: 2000
      }
    ]
  },

  /* =========================================================================
   * 37. SOURCE CONTROL (VCS), VISUAL DIFF & LOCAL GIT (DockPanelId: scm)
   * ========================================================================= */
  {
    id: 'panel_scm',
    title: 'Source Control (VCS), Visual Diff & Git Bridge',
    shortTitle: 'Source Control',
    tagline: 'Stage per-hunk graph diffs, branch & 3-way semantic merge, inspect 4-tab Visual Diffs & sync Git.',
    category: 'architecture_ai',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 37,
    dockPanels: ['scm'],
    tags: ['vcs', 'git', 'diff', 'branches', 'merge', 'staging', 'scm'],
    steps: [
      {
        id: 'pscm_1_open',
        title: 'Focus the Source Control (Changes) Panel',
        body: 'The Changes panel gives you a full content-addressed Revision Control DAG right inside Studio—tracking every added, modified, or removed node, edge, property, and proof obligation.',
        targetSelector: '#panel-scm, #dockLeft',
        placement: 'right',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'scm' }]
      },
      {
        id: 'pscm_2_stage',
        title: 'Per-Hunk Staging, Commits, Branches & 3-Way Semantic Merge',
        body: 'Stage or discard individual node/wire hunks, commit milestones, create branches, stash work-in-progress, or run semantic 3-way graph merges that ignore harmless coordinate shifts.',
        targetSelector: '#panel-scm',
        placement: 'right'
      },
      {
        id: 'pscm_3_diff',
        title: '4-Tab Visual Diff Workbench & Canvas Ghost Overlays',
        body: 'Open Visual Diff to inspect side-by-side Graph, Node/Prop, 5-Target Code Diff + `.patch`, and Proof Regression diffs—or toggle live Added/Modified/Removed ghost overlays directly on Canvas & Design!',
        targetSelector: '#panel-scm, #exportMenuBtn',
        placement: 'right'
      }
    ],
    help: {
      summary:
        'Built-in content-addressed Revision Control (VCS) with per-hunk staging/discarding, branches, stashes, semantic 3-way graph merge, a 4-tab Visual Diff Workbench, live canvas diff overlays, and Local Git Folder sync.',
      whenToUse: 'Use Source Control whenever tracking changes, reviewing AI Agent proposals, comparing proof regressions across commits, or syncing with a local Git repository.',
      keyConcepts: [
        { term: 'Semantic Graph Diffing', detail: 'Detects logical node, wire, property, and proof regressions while ignoring layout-only coordinate tweaks.' },
        { term: '4-Tab Visual Diff Workbench', detail: 'Inspect Graph, Nodes/Props, 5-Target Code + `.patch`, and Proof diffs in one unified dialog.' }
      ],
      shortcuts: [
        { keys: 'Click Branch Pill (main)', action: 'Focus Source Control panel & switch/create branches' },
        { keys: 'Toggle Diff Overlay', action: 'Show live green/amber/red ghost overlays directly on Graph & Design canvases' }
      ],
      proTips: [
        'Use Export ▾ → Save / Sync Local Folder to bridge Studio VCS directly with your local Git repository on disk.',
        'All VCS branches, commits, and stashes persist automatically inside IDE State & Snapshots.'
      ],
      docsPath: '26-revision-control-visual-diff-and-git-reference.html',
      relatedFeatureIds: ['panel_mcp', 'ide_state_snapshots', 'samples_and_solutions']
    },
    showcase: [
      {
        id: 'pscm_sc_1',
        caption: 'Open Source Control (Changes) in the Left Dock',
        targetSelector: '#panel-scm, #dockLeft',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'scm' }]
      },
      {
        id: 'pscm_sc_2',
        caption: 'Stage individual node/wire hunks, commit revisions, branch & run 3-way merges',
        targetSelector: '#panel-scm',
        durationMs: 2400
      },
      {
        id: 'pscm_sc_3',
        caption: 'Inspect live Added/Modified/Removed diff overlays directly on Graph & Design',
        targetSelector: '#panel-scm',
        durationMs: 2000
      }
    ]
  },

  /* =========================================================================
   * 38. AGENTIC AI WORKBENCH & MCP INTEGRATION (DockPanelId: mcp)
   * ========================================================================= */
  {
    id: 'panel_mcp',
    title: 'Agentic AI Workbench & MCP Protocol',
    shortTitle: 'Agent & MCP',
    tagline: 'Collaborate with context-aware AI agents via reversible ChangeSets, ⌘I inline bar & MCP tools.',
    category: 'architecture_ai',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 38,
    dockPanels: ['mcp'],
    tags: ['agent', 'mcp', 'ai', 'changeset', 'inline-bar', 'context-envelope', 'rule-11'],
    steps: [
      {
        id: 'pmcp_1_open',
        title: 'Focus the Agent & MCP Workbench',
        body: 'The Agent panel connects every workspace surface (selection, active stage, diagnostics, proofs & VCS) into a live `AgentContextEnvelope` so AI always understands your exact graph.',
        targetSelector: '#panel-mcp, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'mcp' }]
      },
      {
        id: 'pmcp_2_changesets',
        title: 'Non-Destructive Reversible AgentChangeSets',
        body: 'Under Mandatory Rule 11, Agent edits NEVER silently overwrite your graph. Every proposal previews visually as an interactive ChangeSet with per-hunk Accept, Reject, and optional VCS checkpoint.',
        targetSelector: '#panel-mcp',
        placement: 'left'
      },
      {
        id: 'pmcp_3_inline',
        title: 'Quiet Contextual Triggers (⌘I) & External MCP Server Parity',
        body: 'Invoke the inline Agent bar (`⌘I`), right-click any node to "Ask Agent…", or connect external AI clients (Claude, Cursor, Antigravity) to `@leanui/mcp-server` using the exact same typed tools.',
        targetSelector: '#panel-mcp',
        placement: 'left',
        shortcut: '⌘I (Inline Agent Bar)'
      }
    ],
    help: {
      summary:
        'Full-stack bidirectional Agentic IDE integration (Rule 11): bottom-to-top `AgentContextEnvelope`, top-to-bottom reversible `AgentChangeSet` visual previews, slash commands, `⌘I` inline triggers, and `@leanui/mcp-server` tool parity.',
      whenToUse: 'Use Agent & MCP when scaffolding new verified modules, fixing failing invariants, refactoring graphs, or connecting external LLM agents via MCP.',
      keyConcepts: [
        { term: 'Bottom-to-Top Context Envelope', detail: 'Automatically feeds active nodes, stage mode, diagnostics, proofs, and VCS status to the Agent.' },
        { term: 'Reversible ChangeSets', detail: 'Preview AI proposals visually on the Canvas and Visual Diff Workbench before accepting partial or full hunks.' }
      ],
      shortcuts: [
        { keys: '⌘I / Ctrl+I', action: 'Open the quiet inline Agent command bar over your active canvas' },
        { keys: 'Right-Click Node → Ask Agent…', action: 'Send focused node context directly to the Agent' }
      ],
      proTips: [
        'Use built-in slash commands (`/verify`, `/fix`, `/prove`, `/design`, `/diff`, `/export`) inside the Agent panel for deterministic workflows.',
        'Connect external editors to `@leanui/mcp-server` to inspect graphs, compile `.lui`, and run Lean 4 proofs programmatically.'
      ],
      docsPath: '25-agentic-ide-and-context-protocol-reference.html',
      relatedFeatureIds: ['panel_scm', 'panel_console', 'panel_proofs', 'getting_started_tour']
    },
    showcase: [
      {
        id: 'pmcp_sc_1',
        caption: 'Focus the Agent & MCP Workbench in the Right Dock',
        targetSelector: '#panel-mcp, #dockRight',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'mcp' }]
      },
      {
        id: 'pmcp_sc_2',
        caption: 'Live context signals stream your active nodes, stage, diagnostics & VCS into the Agent',
        targetSelector: '#panel-mcp',
        durationMs: 2400
      },
      {
        id: 'pmcp_sc_3',
        caption: 'Every AI proposal renders as a reversible ChangeSet with per-hunk Accept / Reject',
        targetSelector: '#panel-mcp',
        durationMs: 2100
      }
    ]
  }
];
