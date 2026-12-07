import type { FeatureTutorialModule } from './types.js';

/**
 * Track 3 (Visual Design & Prototyping: #11–15) & Track 4 (.lui Language & 45-Target CodeGen: #16–20)
 */
export const DESIGN_AND_CODEGEN_TUTORIALS: readonly FeatureTutorialModule[] = [
  /* =========================================================================
   * 11. WYSIWYG VECTOR DESIGN CANVAS (CenterStageMode: design)
   * ========================================================================= */
  {
    id: 'stage_design',
    title: 'WYSIWYG Vector Design Canvas',
    shortTitle: 'Vector Design',
    tagline: 'Design artboards visually with Auto-Layout, 8pt grid, guides, 10-rule heuristic audit & 1-click Auto-Fix.',
    category: 'design',
    difficulty: 'beginner',
    estimatedMinutes: 3,
    order: 11,
    stageModes: ['design'],
    tags: ['design', 'wysiwyg', 'artboard', 'auto-layout', 'heuristics', 'figma', 'layers'],
    steps: [
      {
        id: 'sd_1_enter',
        title: 'Enter Full WYSIWYG Vector Design Mode',
        body: 'Design Mode projects your active SpecGraph bidirectionally onto a live interactive artboard. Every move, resize, reorder, or style edit writes straight back to your verified graph.',
        targetSelector: '#designStage, #stageDesignBtn',
        placement: 'bottom',
        shortcut: 'Alt+3',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'design' }]
      },
      {
        id: 'sd_2_toolbar',
        title: 'Single-Row 36px Design Command Bar',
        body: 'Switch Select/Pan tools, toggle Layers & Properties rails, toggle the 8pt Spatial Grid and Per-Panel Helper Guides, or inspect live Visual Diff overlays—all from one crisp 36px bar.',
        targetSelector: '#designStage .cmd-bar, #vdGridBtn, #designStage',
        placement: 'bottom',
        shortcut: 'G (Grid) · ⇧G (Guides) · ⇧L (Layers) · ⇧P (Props)'
      },
      {
        id: 'sd_3_audit',
        title: '10-Rule Visual Design Heuristic Audit & 1-Click Auto-Fix',
        body: 'Click the Heuristic Score badge in the Design bar to inspect WCAG contrast, 8pt grid alignment, Auto-Layout coverage, and token usage—and apply 1-click Auto-Fix (⌥⇧A).',
        targetSelector: '#vdAuditBtn, #designStage .cmd-bar',
        placement: 'bottom',
        shortcut: '⌥⇧A (Auto-Fix)'
      }
    ],
    help: {
      summary:
        'A Figma-class bidirectional vector & UI design stage built directly on top of LeanUI SpecGraphs, featuring Auto-Layout Flexbox solving, per-panel helper guides, 10-rule heuristic auditing, and zero divergence from generated code.',
      whenToUse: 'Use Design Mode when refining layout hierarchy, spacing, typography, color tokens, and visual polish visually while keeping formal verification intact.',
      keyConcepts: [
        { term: 'Bidirectional Scene Projection', detail: 'Works on ALL 66 presets automatically—no separate design file required; edits write directly back to graph nodes.' },
        { term: '10-Rule Heuristic Auditor', detail: 'Scores Auto-Layout ratio, WCAG AA/AAA contrast, 8pt grid alignment, and design token coverage with 1-click Auto-Fix.' }
      ],
      shortcuts: [
        { keys: 'Alt+3', action: 'Open Full Vector Design Mode' },
        { keys: 'G / ⇧G', action: 'Toggle 8pt Spatial Grid / Per-Panel Helper Guides' },
        { keys: '⇧L / ⇧P', action: 'Toggle Layers Rail / Design Properties Rail' },
        { keys: '⌥⇧A', action: 'Run 1-Click Visual Design Heuristic Auto-Fix' }
      ],
      proTips: [
        'Drag UI controls directly from the Left Palette onto any container inside the artboard to auto-wire them cleanly.',
        'Right-click any layer on the artboard to Wrap in Frame, Cycle Auto-Layout, Reorder, or Export SVG.'
      ],
      docsPath: 'guide-vector-design-and-figma-export.html',
      relatedFeatureIds: ['stage_design_split', 'figma_sketch_interop', 'panel_preview', 'panel_palette']
    },
    showcase: [
      {
        id: 'sd_sc_1',
        caption: 'Switch to Full WYSIWYG Vector Design Mode (Alt+3)',
        targetSelector: '#stageDesignBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'design' }]
      },
      {
        id: 'sd_sc_2',
        caption: 'Inspect the live artboard projected directly from your verified SpecGraph',
        targetSelector: '#vdViewport, #designStage',
        durationMs: 2300
      },
      {
        id: 'sd_sc_3',
        caption: 'Toggle the 8pt Grid, Helper Guides, or inspect the 10-Rule Heuristic Score',
        targetSelector: '#vdGridBtn, #designStage .cmd-bar',
        durationMs: 2200,
        cursorClick: true
      }
    ]
  },

  /* =========================================================================
   * 12. LIVE SIDE-BY-SIDE GRAPH | DESIGN SPLIT (CenterStageMode: design_split)
   * ========================================================================= */
  {
    id: 'stage_design_split',
    title: 'Side-by-Side Graph | Design Split',
    shortTitle: 'Graph | Design Split',
    tagline: 'Edit your Node Graph and Vector Design Artboard side-by-side with resizable & swappable panes.',
    category: 'design',
    difficulty: 'beginner',
    estimatedMinutes: 2,
    order: 12,
    stageModes: ['design_split'],
    tags: ['split', 'design_split', 'bidirectional', 'resizer', 'swap'],
    steps: [
      {
        id: 'sds_1_open',
        title: 'Enter Live Graph | Design Split Mode',
        body: 'Click Split (Alt+2) to view the Node Graph on one side and the interactive WYSIWYG Design Artboard on the other—selecting or editing in either pane immediately highlights and updates the other.',
        targetSelector: '#stageDesignSplitBtn, .center-stage-host',
        placement: 'bottom',
        shortcut: 'Alt+2',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'design_split' }]
      },
      {
        id: 'sds_2_resizer',
        title: 'Drag the Resizable Split Divider',
        body: 'Drag the vertical divider between Graph and Design to give either pane more room. Double-click the divider to snap back to 50/50. Your exact split ratio persists automatically on reload!',
        targetSelector: '#designSplitResizer',
        placement: 'bottom',
        tip: 'On narrow screens (<= 760px), the split automatically stacks top/bottom with a horizontal divider.'
      },
      {
        id: 'sds_3_swap',
        title: 'Swap Split Sides & Collapse Rails Automatically',
        body: 'Click ⇄ inside the Design bar to swap Left/Right sides instantly. Side rails stay auto-collapsed in Split Mode so your artboard always gets maximum room.',
        targetSelector: '#vdSwapSplitBtn, #designStage .cmd-bar',
        placement: 'bottom',
        tryItLabel: 'Swap Split Sides',
        tryItActions: [{ kind: 'click', selector: '#vdSwapSplitBtn', optional: true }]
      }
    ],
    help: {
      summary:
        'Simultaneous side-by-side Node Graph and WYSIWYG Design editing with live selection synchronization, draggable percentage resizer, 1-click side swapping, and automatic reload persistence.',
      whenToUse: 'Use Graph | Design Split when wiring UI controls to ViewModel state while watching visual layout update instantaneously.',
      keyConcepts: [
        { term: 'Bidirectional Selection Sync', detail: 'Clicking a button on the artboard focuses its exact graph node, and vice versa.' },
        { term: 'Persistent Split Geometry', detail: 'Both `--vd-split-left` ratio and `is-swapped` side order auto-save into IDE State.' }
      ],
      shortcuts: [
        { keys: 'Alt+2', action: 'Switch to Graph | Design Split Mode' },
        { keys: '⇧S', action: 'Toggle between Split and Full Design Mode' },
        { keys: 'Double-Click Divider', action: 'Reset split ratio cleanly to 50/50' }
      ],
      proTips: [
        'Use the Swap Split button (⇄) if you prefer Design on the left and Dataflow Graph on the right.',
        'Open Layers (⇧L) or Properties (⇧P) on demand as slide-over drawers without cramping the canvas.'
      ],
      docsPath: 'guide-studio-modes.html',
      relatedFeatureIds: ['stage_design', 'stage_graph', 'docking_and_splits', 'stage_lui_split']
    },
    showcase: [
      {
        id: 'sds_sc_1',
        caption: 'Enter Live Graph | Design Split Mode (Alt+2)',
        targetSelector: '#stageDesignSplitBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'design_split' }]
      },
      {
        id: 'sds_sc_2',
        caption: 'Drag the split handle anytime—ratios auto-save across reloads',
        targetSelector: '#designSplitResizer',
        durationMs: 2100,
        cursorClick: true
      },
      {
        id: 'sds_sc_3',
        caption: 'Click ⇄ to swap Graph and Design sides on the fly',
        targetSelector: '#vdSwapSplitBtn, #designStage .cmd-bar',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '#vdSwapSplitBtn', optional: true }, { kind: 'wait', ms: 800 }, { kind: 'click', selector: '#vdSwapSplitBtn', optional: true }]
      }
    ]
  },

  /* =========================================================================
   * 13. LIVE INTERACTIVE PREVIEW & MULTI-PREVIEW (DockPanelId: preview)
   * ========================================================================= */
  {
    id: 'panel_preview',
    title: 'Live Interactive Preview & Multi-Preview',
    shortTitle: 'Live Preview',
    tagline: 'Run your verified app live with Desktop/Tablet/Mobile viewports, TUI/LLVM renderers & floating previews.',
    category: 'design',
    difficulty: 'beginner',
    estimatedMinutes: 3,
    order: 13,
    dockPanels: ['preview'],
    tags: ['preview', 'runtime', 'responsive', 'tui', 'mobile', 'floating', 'locale'],
    steps: [
      {
        id: 'pv_1_live',
        title: 'Interact with Your Live Running App',
        body: 'The Preview panel executes your active SpecGraph directly in-browser. Click buttons, type into inputs, or drag sliders to test transitions and see real-time invariant validation.',
        targetSelector: '#panel-preview, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'pv_2_viewports',
        title: 'Responsive Viewports, Renderer Switcher & Reset',
        body: 'Switch between Desktop, Tablet, and Mobile preview frames, pick alternative renderers (Web UI, Terminal TUI, Mobile Native, LLVM CFG, Multi-Pane Grid), or click ↺ to reset runtime state to initState.',
        targetSelector: '#previewRendererMenuBtn, [data-preview-vp="tablet"], #resetRuntimeBtn',
        placement: 'left',
        tryItLabel: 'Try Tablet Viewport',
        tryItActions: [{ kind: 'click', selector: '[data-preview-vp="tablet"]', optional: true }]
      },
      {
        id: 'pv_3_inspect',
        title: 'Live UI Inspect & i18n Locale Preview',
        body: 'Toggle UI Inspect mode inside Preview to hover any rendered widget and jump straight to its source node, or switch locales to verify i18n ResourceBundle coverage live.',
        targetSelector: '#previewInspectBtn, #previewLocaleSelect, #panel-preview',
        placement: 'left'
      }
    ],
    help: {
      summary:
        'A zero-compile, formally-checked live runtime preview supporting Desktop/Tablet/Mobile viewports, simultaneous Multi-Preview panes (Web, 7 TUI styles, Mobile, LLVM CFG), pop-out floating preview windows, and i18n locale switching.',
      whenToUse: 'Use Preview continuously while building to test interactions, verify responsive breakpoints, inspect widget-to-node bindings, or preview TUI/LLVM views side-by-side.',
      keyConcepts: [
        { term: 'Verified Runtime Execution', detail: 'Every user click records a step in the Time-Travel Timeline and checks all invariants live.' },
        { term: 'Multi-Preview & Pop-Out Windows', detail: 'Open Web UI + Ratatui/Textual TUI + LLVM CFG simultaneously or pop any renderer into a floating window.' }
      ],
      shortcuts: [
        { keys: 'Click ↺ Reset', action: 'Reset live preview runtime state back to initState' },
        { keys: 'Click UI Inspect', action: 'Hover/click any live widget to focus its SpecGraph node' }
      ],
      proTips: [
        'Multi-Preview panes, selected renderer themes, and responsive viewport mode all persist automatically on reload.',
        'Switch to Timeline (⏱) after clicking buttons in Preview to scrub backward through every state transition.'
      ],
      docsPath: 'guide-studio-panels.html',
      relatedFeatureIds: ['panel_monitor', 'panel_debug', 'stage_prototype', 'stage_design']
    },
    showcase: [
      {
        id: 'pv_sc_1',
        caption: 'Focus the Live Preview panel in the Right Dock',
        targetSelector: '#panel-preview, #dockRight',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'pv_sc_2',
        caption: 'Switch between Desktop, Tablet, and Mobile responsive viewports',
        targetSelector: '[data-preview-vp="tablet"], #panel-preview',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '[data-preview-vp="tablet"]', optional: true }, { kind: 'wait', ms: 700 }, { kind: 'click', selector: '[data-preview-vp="desktop"]', optional: true }]
      },
      {
        id: 'pv_sc_3',
        caption: 'Open the Multi-Preview menu to launch Web, TUI, Mobile & LLVM CFG renderers',
        targetSelector: '#previewRendererMenuBtn',
        durationMs: 2200,
        cursorClick: true
      }
    ]
  },

  /* =========================================================================
   * 14. CONNECTED MULTI-SCREEN PROTOTYPE PLAYER (CenterStageMode: prototype)
   * ========================================================================= */
  {
    id: 'stage_prototype',
    title: 'Connected Multi-Screen Prototype Player',
    shortTitle: 'Prototype Player',
    tagline: 'Click through connected multi-screen apps with live history, flow rail & standalone HTML export.',
    category: 'design',
    difficulty: 'intermediate',
    estimatedMinutes: 2,
    order: 14,
    stageModes: ['prototype'],
    tags: ['prototype', 'navigation', 'screens', 'interactive', 'flow-rail'],
    steps: [
      {
        id: 'sp_1_open',
        title: 'Launch Connected Prototype Stage',
        body: 'Open Views ▾ → Proto to run your entire multi-screen Solution as a clickable interactive prototype. Cross-module navigation edges become real clickable screen transitions.',
        targetSelector: '#prototypeStage, #moreStagesMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'prototype' }]
      },
      {
        id: 'sp_2_nav',
        title: 'Navigate Screens, Back/Forward & Device Frames',
        body: 'Click screen links inside the prototype or use the Flow Rail to jump between modules, inspect navigation history, and switch Desktop/Tablet/Mobile device frames.',
        targetSelector: '#prototypeStage .proto-toolbar, #prototypeStage',
        placement: 'bottom'
      },
      {
        id: 'sp_3_export',
        title: 'Export a Shareable Standalone HTML Prototype',
        body: 'Use Export ▾ → Export Connected Prototype (.html) to bundle all connected screens into a single self-contained HTML file stakeholders can click through offline.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom'
      }
    ],
    help: {
      summary:
        'An interactive multi-screen prototype player that executes real module ViewModels, tracks navigation history, displays a live Flow Rail, and exports standalone shareable HTML prototypes.',
      whenToUse: 'Use Prototype Mode when testing end-to-end user journeys across multiple screens or presenting an interactive demo to stakeholders.',
      keyConcepts: [
        { term: 'Cross-Module Navigation', detail: 'Navigation nodes and edges in your Solution wire directly into back/forward navigable screens.' },
        { term: 'Flow Rail & Auto-Follow', detail: 'Visualizes all connected screens and highlights the live path as users click through.' }
      ],
      shortcuts: [
        { keys: 'Views ▾ → Proto', action: 'Enter Connected Prototype Player' },
        { keys: 'Back / Forward Buttons', action: 'Step backward or forward through visited prototype screens' }
      ],
      proTips: [
        'Each module maintains its own live runtime state as you navigate back and forth during a prototype session.',
        'Export Connected Prototype (.html) creates a zero-dependency file that runs in any browser.'
      ],
      docsPath: 'guide-prototype-and-stages.html',
      relatedFeatureIds: ['panel_preview', 'stage_appflow', 'stage_design']
    },
    showcase: [
      {
        id: 'sp_sc_1',
        caption: 'Launch Connected Prototype Mode from Views ▾',
        targetSelector: '#moreStagesMenuBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'prototype' }]
      },
      {
        id: 'sp_sc_2',
        caption: 'Click through real multi-screen transitions with live ViewModel state',
        targetSelector: '#prototypeStage',
        durationMs: 2400
      },
      {
        id: 'sp_sc_3',
        caption: 'Export a single self-contained Connected Prototype (.html) from Export ▾',
        targetSelector: '#exportMenuBtn',
        durationMs: 2000,
        cursorClick: true
      }
    ]
  },

  /* =========================================================================
   * 15. FIGMA (.fig) & SKETCH (.sketch) DESIGN INTEROP + DIAGRAM EXPORT
   * ========================================================================= */
  {
    id: 'figma_sketch_interop',
    title: 'Figma (.fig), Sketch (.sketch) & Diagram Export',
    shortTitle: 'Figma & Diagrams',
    tagline: 'Import/export real Figma .fig binaries, Sketch archives, DTCG design tokens & SVG/PNG/PDF diagrams.',
    category: 'design',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 15,
    tags: ['figma', 'sketch', 'dtcg', 'tokens', 'svg', 'png', 'pdf', 'export'],
    steps: [
      {
        id: 'fi_1_dialog',
        title: 'Open the Figma & Sketch Interop Dialog',
        body: 'From Export ▾ (or the Design toolbar Export menu), open the Figma & Sketch Import/Export dialog to convert directly between LeanUI SpecGraphs and native `.fig` / `.sketch` files.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }],
        tryItLabel: 'Open Figma/Sketch Dialog',
        tryItActions: [{ kind: 'open_dialog', dialog: 'design_interop' }]
      },
      {
        id: 'fi_2_formats',
        title: 'Native Binary .fig, .sketch & W3C DTCG Tokens',
        body: 'Export valid Figma binary `.fig` archives, Figma REST JSON, Figma Plugin scripts, Sketch `.sketch` ZIP archives, and W3C Design Tokens (`.tokens.json`)—or drop existing files to import.',
        targetSelector: 'dialog[open], #exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'open_dialog', dialog: 'design_interop' }]
      },
      {
        id: 'fi_3_diagrams',
        title: 'High-DPI Diagram Export (SVG · PNG · PDF)',
        body: 'Use Export ▾ → Export Diagram to export publication-grade Light or Dark SVG, 2×/4× PNG, or print-ready PDF schematics of your Graph, AppFlow, or Design artboards.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }]
      }
    ],
    help: {
      summary:
        'Full bidirectional design tool interoperability with native Figma (.fig), Sketch (.sketch), Figma REST JSON, W3C DTCG Design Tokens, plus publication-quality SVG/PNG/PDF diagram exports.',
      whenToUse: 'Use Design Interop when collaborating with designers in Figma/Sketch, syncing design tokens, or embedding crisp vector diagrams into architecture docs.',
      keyConcepts: [
        { term: 'Native .fig & .sketch Codecs', detail: 'Reads and writes authentic Figma Kiwi binary archives and Sketch JSON-in-ZIP documents directly in-browser.' },
        { term: 'W3C DTCG Tokens', detail: 'Maps StyleNode and DesignVariableAtom nodes cleanly to standard Light/Dark/Compact token files.' }
      ],
      shortcuts: [
        { keys: 'Export ▾ → Figma & Sketch', action: 'Open bidirectional Design Interop dialog' },
        { keys: 'Export ▾ → Export Diagram', action: 'Export SVG / PNG / PDF schematic with theme & DPI options' }
      ],
      proTips: [
        'Run the 10-Rule Heuristic Auto-Fix in Design Mode before exporting to Figma for clean Auto-Layout frames.',
        'Choose "Clean" mode in Diagram Export to export crisp un-dimmed architecture diagrams.'
      ],
      docsPath: 'guide-figma-and-sketch-file-formats.html',
      relatedFeatureIds: ['stage_design', 'stage_design_split', 'export_wizard_and_verified_codegen']
    },
    showcase: [
      {
        id: 'fi_sc_1',
        caption: 'Open the Figma (.fig) & Sketch (.sketch) Bidirectional Interop Dialog',
        targetSelector: '#exportMenuBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'open_dialog', dialog: 'design_interop' }]
      },
      {
        id: 'fi_sc_2',
        caption: 'Import existing .fig/.sketch designs or export native binaries & DTCG Tokens',
        targetSelector: 'dialog[open], #exportMenuBtn',
        durationMs: 2500
      },
      {
        id: 'fi_sc_3',
        caption: 'Close dialog and access SVG/PNG/PDF Diagram Export from Export ▾ anytime',
        targetSelector: '#exportMenuBtn',
        durationMs: 1900,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }]
      }
    ]
  },

  /* =========================================================================
   * 16. BIDIRECTIONAL GRAPH ⇄ .lui SPLIT EDITOR (CenterStageMode: lui_split)
   * ========================================================================= */
  {
    id: 'stage_lui_split',
    title: 'Bidirectional Graph ⇄ .lui Split Editor & LSP',
    shortTitle: 'λ .lui Split',
    tagline: 'Author SpecGraphs in LeanUI Graph Language (.lui) side-by-side with live visual graph sync & LSP 3.17.',
    category: 'language_codegen',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 16,
    stageModes: ['lui_split'],
    tags: ['lui', 'language', 'lsp', 'intellisense', 'bidirectional', 'split'],
    steps: [
      {
        id: 'ls_1_open',
        title: 'Enter Bidirectional Graph ⇄ .lui Split Mode',
        body: 'Click λ .lui in the stage switcher to open the LeanUI Graph Language (.lui) editor side-by-side with the live Node Graph. Edit text or drag nodes—both sides stay 100% in sync.',
        targetSelector: '#stageLuiSplitBtn, #luiEditorStage',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'lui_split' }]
      },
      {
        id: 'ls_2_toolbar',
        title: 'Space-First Toolbar: Swap, Outline, Hints & Wrap',
        body: 'Toggle the Document Symbols Outline, Rule-8 & GraphIR Inlay Hints, Word Wrap, or click ⇄ to swap Graph and .lui sides. Drag the center splitter to allocate exact code width.',
        targetSelector: '#luiEditorStage .lui-toolbar, #luiEditorStage',
        placement: 'bottom',
        tryItLabel: 'Toggle Symbols Outline',
        tryItActions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-outline]', optional: true }]
      },
      {
        id: 'ls_3_drawer',
        title: 'Collapsible Proofs (8/8), Problems & GraphIR Pipeline Drawer',
        body: 'Click λ Proofs, Problems, or ⚙ Pipeline in the editor footer to inspect all 8 live compiler soundness theorems, LSP 3.17 diagnostics with 1-click Quick Fixes, and eBPF/WCET LLVM stats.',
        targetSelector: '#luiEditorStage .lui-drawer-bar, #luiEditorStage [data-lui-dtab="proof"]',
        placement: 'top',
        tryItLabel: 'Open Compiler Proofs Drawer',
        tryItActions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-dtab="proof"]', optional: true }]
      }
    ],
    help: {
      summary:
        'A bidirectional textual DSL (.lui) for defining any LeanUI SpecGraph (all 246 NodeKinds, typed wires, embedded Lean 4 theorems, and layout coordinates) powered by an isomorphic LSP 3.17 engine.',
      whenToUse: 'Use λ .lui Split when you want keyboard-speed text editing, refactoring, diffs, and AI/code-review workflows without giving up live visual graph feedback.',
      keyConcepts: [
        { term: '100% Lossless Bijection', detail: 'Every node, property, port wire, and @(x, y) coordinate round-trips losslessly between Graph and .lui source.' },
        { term: 'Isomorphic LSP 3.17 Engine', detail: 'Same TypeScript LSP powers Studio IntelliSense AND `@leanui/lsp-server` for VS Code, Neovim, Zed, and Helix.' }
      ],
      shortcuts: [
        { keys: 'Ctrl+Space', action: 'Trigger LSP IntelliSense completions for all 246 NodeKinds & ports' },
        { keys: 'F12 / F2', action: 'Go to Definition / Symbol-wide Rename across declarations & wires' },
        { keys: 'Shift+Alt+F', action: 'Format .lui document cleanly' }
      ],
      proTips: [
        'All .lui UI preferences (Outline, Inlay Hints, Word Wrap, Drawer height/tab, and split ratio) auto-save across reloads.',
        'Click any symbol in the Outline sidebar to jump both the code cursor and the Graph Canvas selection to that node.'
      ],
      docsPath: 'lui/00-overview-and-quickstart.html',
      relatedFeatureIds: ['stage_lui_code', 'stage_graph', 'graph_ir_and_llvm_workbench']
    },
    showcase: [
      {
        id: 'ls_sc_1',
        caption: 'Open Bidirectional Graph ⇄ .lui Split Mode',
        targetSelector: '#stageLuiSplitBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'lui_split' }]
      },
      {
        id: 'ls_sc_2',
        caption: 'Toggle the Document Symbols Outline to navigate every node & wire',
        targetSelector: '#luiEditorStage [data-lui-outline]',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-outline]', optional: true }]
      },
      {
        id: 'ls_sc_3',
        caption: 'Inspect all 8 Compiler Soundness Proofs inside the collapsible Bottom Drawer',
        targetSelector: '#luiEditorStage [data-lui-dtab="proof"]',
        durationMs: 2400,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-dtab="proof"]', optional: true }]
      },
      {
        id: 'ls_sc_4',
        caption: 'Check the GraphIR & Proof-Carrying LLVM Pipeline telemetry live',
        targetSelector: '#luiEditorStage [data-lui-dtab="pipeline"]',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-dtab="pipeline"]', optional: true }]
      }
    ]
  },

  /* =========================================================================
   * 17. FULL-SCREEN .lui LANGUAGE STUDIO (CenterStageMode: lui_code)
   * ========================================================================= */
  {
    id: 'stage_lui_code',
    title: 'Full-Screen .lui Studio & Compiler Proofs',
    shortTitle: 'Full .lui Studio',
    tagline: 'Expand .lui full-width with Outline, Inlay Hints, Format, Rename (F2) & Lean 4 compiler proofs.',
    category: 'language_codegen',
    difficulty: 'intermediate',
    estimatedMinutes: 2,
    order: 17,
    stageModes: ['lui_code'],
    tags: ['lui_code', 'compiler', 'proofs', 'rename', 'format', 'lsp'],
    steps: [
      {
        id: 'lc_1_full',
        title: 'Expand .lui Editor to Full Workspace Width',
        body: 'In Full .lui Mode, the code editor spans the entire center stage with Symbols Outline and Rule-8/GraphIR Inlay Hints enabled automatically for maximum code clarity.',
        targetSelector: '#luiEditorStage',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'lui_code' }]
      },
      {
        id: 'lc_2_lsp',
        title: 'IDE-Grade LSP Refactoring: Format, Rename & Refs',
        body: 'Use Format, Rename (F2) to refactor any node name or `@id` across all wires safely, and Find References to locate every incoming/outgoing connection.',
        targetSelector: '#luiEditorStage [data-lui-format], #luiEditorStage [data-lui-rename], #luiEditorStage .lui-toolbar',
        placement: 'bottom',
        shortcut: 'F2 (Rename) · ⇧⌥F (Format)'
      },
      {
        id: 'lc_3_prove',
        title: 'Certify All 8 Compiler Proofs in Real Lean 4',
        body: 'Click λ Prove inside the .lui toolbar to discharge all 8 compiler soundness theorems (parse soundness, 246-kind registry, Rule 8 atomics, wire types, GraphIR, bijection & LSP coverage) in Lean 4.',
        targetSelector: '#luiEditorStage [data-lui-prove-all]',
        placement: 'bottom',
        tip: 'Download `.lui`, `_compiler_proof.lean`, or proof-carrying `.ll` directly from the toolbar & drawer.'
      }
    ],
    help: {
      summary:
        'A full-width .lui code editing environment with auto-enabled Symbols Outline, GraphIR/Rule-8 Inlay Hints, LSP refactoring (Format, Rename, Go-to-Def, Quick Fixes), and 1-click Lean 4 compiler verification.',
      whenToUse: 'Use Full .lui Mode when authoring large graphs in text, refactoring identifiers across dozens of wires, or auditing compiler proofs.',
      keyConcepts: [
        { term: '8 Compiler Soundness Theorems', detail: 'Every .lui compilation emits formal Lean 4 theorems certifying syntax, types, Rule 8 atomics, GraphIR, and bijection.' },
        { term: 'External Editor LSP Parity', detail: 'Run `leanui-lsp --stdio` to get identical `.lui` editing inside VS Code, Neovim, Zed, or Helix.' }
      ],
      shortcuts: [
        { keys: 'F2', action: 'Rename symbol safely across declarations and wires' },
        { keys: 'F12', action: 'Go to symbol definition' },
        { keys: 'Ctrl+Space', action: 'Open LSP IntelliSense autocomplete popup' }
      ],
      proTips: [
        'Click "Split" in the top-left of the .lui toolbar anytime to return to side-by-side Graph ⇄ .lui editing.',
        'Read the 10-chapter .lui Handbook in the Docs Portal for complete EBNF grammar and CLI/MCP recipes.'
      ],
      docsPath: 'lui/06-studio-bidirectional-editor-and-workflows.html',
      relatedFeatureIds: ['stage_lui_split', 'graph_ir_and_llvm_workbench', 'panel_proofs']
    },
    showcase: [
      {
        id: 'lc_sc_1',
        caption: 'Expand .lui Language Studio full-width with Outline & Inlay Hints active',
        targetSelector: '#luiEditorStage',
        durationMs: 2200,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'lui_code' }]
      },
      {
        id: 'lc_sc_2',
        caption: 'Format, Rename (F2), and inspect References powered by LSP 3.17',
        targetSelector: '#luiEditorStage [data-lui-format], #luiEditorStage .lui-toolbar',
        durationMs: 2200,
        cursorClick: true
      },
      {
        id: 'lc_sc_3',
        caption: 'Click λ Prove to verify all 8 compiler soundness theorems in Lean 4',
        targetSelector: '#luiEditorStage [data-lui-prove-all]',
        durationMs: 2200,
        cursorClick: true
      }
    ]
  },

  /* =========================================================================
   * 18. LIVE MULTI-TARGET CODE PANEL (DockPanelId: code)
   * ========================================================================= */
  {
    id: 'panel_code',
    title: 'Live Multi-Target Code Panel (45 Platforms)',
    shortTitle: 'Code Panel',
    tagline: 'Inspect live generated Lean 4, React, HTML, Uno 7, FerroUI, Osprey, SwiftUI, Flutter, Rust TUI & LLVM IR.',
    category: 'language_codegen',
    difficulty: 'beginner',
    estimatedMinutes: 2,
    order: 18,
    dockPanels: ['code'],
    tags: ['code', 'codegen', 'lean', 'react', 'osprey', 'llvm', 'uno', 'ferroui'],
    steps: [
      {
        id: 'pc_1_open',
        title: 'Focus the Live Code Panel',
        body: 'The Code panel in the Right Dock streams live, zero-bloat generated source code for all 45 targets as you edit your graph.',
        targetSelector: '#panel-code, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'code' }]
      },
      {
        id: 'pc_2_targets',
        title: 'Switch Any of 45 Targets or Compare Multi-Target Splits',
        body: 'Use the target dropdown or quick chips to jump between Lean 4, HTML, React TSX, Uno 7, FerroUI, Osprey (native Lean verification), SwiftUI, Flutter, TUI, and LLVM IR. Shift-click a chip to view multiple targets side-by-side.',
        targetSelector: '#codePanelTargetStrip, #codeDockTargetSelect, #panel-code',
        placement: 'left',
        tip: 'Double-click any target tab to open it as a full-screen Code Document.'
      },
      {
        id: 'pc_3_sourcemap',
        title: 'Bidirectional Node ⇄ Code Source Maps',
        body: 'Selecting any node on the canvas highlights its exact generated lines across Lean 4, TypeScript, XAML, Rust, Osprey, or LLVM IR automatically.',
        targetSelector: '#panel-code .code-view, #panel-code',
        placement: 'left'
      }
    ],
    help: {
      summary:
        'A docked live code inspector covering all 45 LeanUI CodeGen targets—including Formal Proof Languages (Lean 4, Osprey, Dafny, Verus, F*), Web, Desktop, Mobile, TUI, Native Systems, and Proof-Carrying LLVM IR.',
      whenToUse: 'Keep the Code panel open while editing graphs to verify generated signatures, inspect Lean 4 theorems, or compare multiple frameworks live.',
      keyConcepts: [
        { term: '45 Zero-Bloat Targets', detail: 'Every target uses native stock controls by default and shares consistent semantics derived from one SpecGraph.' },
        { term: 'Native Formal Verification Targets', detail: 'Languages like Osprey emit native built-in verification constructs instead of redundant boilerplate.' }
      ],
      shortcuts: [
        { keys: 'Shift+Click Target', action: 'Split-compare multiple code targets inside the Code dock' },
        { keys: 'Double-Click Target', action: 'Open target as a full-space Code Document tab' }
      ],
      proTips: [
        'Use the Quick Multi-Platform Stacks menu in the Code bar to compare entire stacks (e.g., Web, Mobile, .NET, TUI, or Systems/LLVM) in one click.',
        'Enable Line Diff Gutter to see live green/red code deltas against your last VCS commit.'
      ],
      docsPath: '07-codegen-cli-and-mcp.html',
      relatedFeatureIds: ['stage_code', 'export_wizard_and_verified_codegen', 'panel_proofs']
    },
    showcase: [
      {
        id: 'pc_sc_1',
        caption: 'Focus the Live Code Panel in the Right Dock',
        targetSelector: '#panel-code, #dockRight',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'code' }]
      },
      {
        id: 'pc_sc_2',
        caption: 'Choose from 45 target platforms—or Shift-click to split-compare targets live',
        targetSelector: '#codePanelTargetStrip, #panel-code',
        durationMs: 2400,
        cursorClick: true
      },
      {
        id: 'pc_sc_3',
        caption: 'Select any node on the canvas to highlight its exact generated code lines',
        targetSelector: '.graph-node, #panel-code',
        durationMs: 2200,
        actions: [{ kind: 'select_node', index: 0 }]
      }
    ]
  },

  /* =========================================================================
   * 19. FULL-SPACE CODE DOCUMENT VIEW (CenterStageMode: code)
   * ========================================================================= */
  {
    id: 'stage_code',
    title: 'Full-Space Multi-Target Code Document View',
    shortTitle: 'Code Stage',
    tagline: 'Compare multiple generated targets in full-width columns with live line diffs & source maps.',
    category: 'language_codegen',
    difficulty: 'intermediate',
    estimatedMinutes: 2,
    order: 19,
    stageModes: ['code'],
    tags: ['code-stage', 'multi-target', 'columns', 'diff', 'codegen'],
    steps: [
      {
        id: 'sc_1_open',
        title: 'Switch to Full-Space Code Mode (Alt+4)',
        body: 'Click Code in the stage switcher to dedicate the entire center stage to generated code—ideal for reviewing full Lean 4 proofs alongside React, Osprey, Uno 7, FerroUI, or LLVM IR.',
        targetSelector: '#stageCodeBtn, #codeDocumentStage',
        placement: 'bottom',
        shortcut: 'Alt+4',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'code' }]
      },
      {
        id: 'sc_2_multi',
        title: 'Pin Multiple Targets in Columns or Grid',
        body: 'Toggle multiple targets in the Code Document toolbar to compare implementations side-by-side, filter by platform category, and configure target-specific options.',
        targetSelector: '#codeDocumentStage .code-doc-bar, #codeDocumentStage',
        placement: 'bottom'
      },
      {
        id: 'sc_3_copy',
        title: 'Download Single Files or Complete Project Bundles',
        body: 'Copy any generated artifact to clipboard or download complete buildable project archives directly from each column header.',
        targetSelector: '#codeDocumentStage',
        placement: 'top'
      }
    ],
    help: {
      summary:
        'A full-width multi-column code document stage for reading, comparing, diffing, and exporting generated code across all 45 LeanUI platforms simultaneously.',
      whenToUse: 'Use Code Stage when reviewing generated Lean 4 modules, comparing cross-platform output side-by-side, or inspecting per-target configuration options.',
      keyConcepts: [
        { term: 'Multi-Column Comparison', detail: 'Pin Lean 4, Osprey, React TSX, LLVM IR, or any combination in synchronized side-by-side columns.' },
        { term: 'Target Config Options', detail: 'Customize framework dialects (Uno Reactor vs MVVM, FerroUI rsx! vs Builder, LLVM proof-carrying profile) live.' }
      ],
      shortcuts: [
        { keys: 'Alt+4', action: 'Enter Full-Space Code Document Mode' },
        { keys: 'Alt+1', action: 'Return immediately to the Graph Canvas' }
      ],
      proTips: [
        'Combine Code Stage with Document Splits (◫) to keep your Visual Graph open on the left and multi-target Code on the right.',
        'Your pinned targets and column layout persist automatically across page reloads.'
      ],
      docsPath: 'guide-full-node-and-26-target-codegen.html',
      relatedFeatureIds: ['panel_code', 'export_wizard_and_verified_codegen', 'stage_lui_code']
    },
    showcase: [
      {
        id: 'sc_sc_1',
        caption: 'Enter Full-Space Code Document Mode (Alt+4)',
        targetSelector: '#stageCodeBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'code' }]
      },
      {
        id: 'sc_sc_2',
        caption: 'Compare multiple target platforms side-by-side in full-width columns',
        targetSelector: '#codeDocumentStage',
        durationMs: 2400
      },
      {
        id: 'sc_sc_3',
        caption: 'Filter categories, configure dialect options & export buildable code',
        targetSelector: '#codeDocumentStage',
        durationMs: 2000
      }
    ]
  },

  /* =========================================================================
   * 20. 45-PLATFORM EXPORT WIZARD & VERIFIED CODEGEN
   * ========================================================================= */
  {
    id: 'export_wizard_and_verified_codegen',
    title: '45-Platform Export Wizard & Verified CodeGen',
    shortTitle: 'Export Wizard',
    tagline: 'Configure and export complete .zip projects across 45 platforms including Osprey & formal targets.',
    category: 'language_codegen',
    difficulty: 'intermediate',
    estimatedMinutes: 3,
    order: 20,
    tags: ['export', 'wizard', 'zip', 'osprey', 'formal-verification', 'codegen'],
    steps: [
      {
        id: 'ew_1_open',
        title: 'Launch the Multi-Target Export Wizard (45 Platforms)',
        body: 'Open Export ▾ → Export Wizard to select any subset of 45 target platforms—Web, .NET, Rust, Mobile, Desktop, TUI, Formal Verification (Osprey, Lean 4, Dafny, Verus), and LLVM IR.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }],
        tryItLabel: 'Open Export Wizard',
        tryItActions: [{ kind: 'open_dialog', dialog: 'export_wizard' }]
      },
      {
        id: 'ew_2_configure',
        title: 'Configure Per-Target Options & Formal Verification Mode',
        body: 'Customize package names, UI framework dialects, and formal verification emission (using native built-in verification for Osprey/Dafny/Verus instead of redundant boilerplate).',
        targetSelector: 'dialog[open], #exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'open_dialog', dialog: 'export_wizard' }]
      },
      {
        id: 'ew_3_bundle',
        title: 'Export Single Target or All-45 Bundle (.zip)',
        body: 'Download a ready-to-build `.zip` project complete with build manifests, Lean 4 proof specs, and automated test suites—or export all 45 targets in one archive.',
        targetSelector: 'dialog[open], #exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }]
      }
    ],
    help: {
      summary:
        'A unified 45-platform Export Wizard generating complete, stock-default, zero-bloat projects (.zip) with extensible native formal verification support for Osprey, Lean 4, Dafny, Rust Verus, F*, and Proof-Carrying LLVM IR.',
      whenToUse: 'Use the Export Wizard when ready to build, deploy, or hand off verified production applications to any native, web, mobile, TUI, or systems toolchain.',
      keyConcepts: [
        { term: 'Extensible Formal Verification CodeGen', detail: 'Targets with built-in proof kernels (like Osprey) leverage native verification directly without duplicating boilerplate.' },
        { term: 'Multi-Screen Solution Exports', detail: 'Export entire multi-project Solutions into unified React, Uno Platform 7, or FerroUI workspace archives.' }
      ],
      shortcuts: [
        { keys: 'Export ▾ → Export Wizard', action: 'Open 45-Platform Export & Configuration Wizard' },
        { keys: 'Export ▾ → All 45 Targets (.zip)', action: 'Download a complete multi-platform archive in one click' }
      ],
      proTips: [
        'Use the search box inside Export ▾ to jump straight to any specific exporter (e.g., "osprey", "uno", "ferro", "lakefile").',
        'Every exported project can also be generated headlessly in CI via `@leanui/cli`.'
      ],
      docsPath: '07-codegen-cli-and-mcp.html',
      relatedFeatureIds: ['panel_code', 'stage_code', 'graph_ir_and_llvm_workbench']
    },
    showcase: [
      {
        id: 'ew_sc_1',
        caption: 'Open the 45-Platform Export Wizard from Export ▾',
        targetSelector: '#exportMenuBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }, { kind: 'open_dialog', dialog: 'export_wizard' }]
      },
      {
        id: 'ew_sc_2',
        caption: 'Configure platform dialects, formal verification targets & output structure',
        targetSelector: 'dialog[open], #exportMenuBtn',
        durationMs: 2500
      },
      {
        id: 'ew_sc_3',
        caption: 'Download clean, zero-bloat .zip projects ready to build',
        targetSelector: '#exportMenuBtn',
        durationMs: 1800,
        actions: [{ kind: 'close_dialogs' }]
      }
    ]
  }
];
