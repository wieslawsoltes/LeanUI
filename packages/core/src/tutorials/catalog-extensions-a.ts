import type { PresetKey } from '../types.js';
import type { ShowcaseBeat, TutorialStep } from './types.js';

export interface TutorialModuleExtension {
  learningPresetKey?: PresetKey;
  useMultiModuleSandbox?: boolean;
  estimatedMinutes?: number;
  liveAppHintDefault: string;
  extraSteps: TutorialStep[];
  extraShowcase: ShowcaseBeat[];
}

/**
 * Deep multi-step lesson & automated showcase extensions for Tracks 1–4 (Features #1–20).
 * Brings every feature to 6–8 progressive hands-on guided steps and 5–7 automated showcase beats.
 */
export const TUTORIAL_EXTENSIONS_A: Record<string, TutorialModuleExtension> = {
  getting_started_tour: {
    learningPresetKey: 'counter',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Follow each step directly on your open app to verify its graph, preview, proofs & generated code.',
    extraSteps: [
      {
        id: 'gs_6_inspector',
        title: 'Inspect & Modify Any Node Live',
        body: 'Select a node on the canvas and open the Property Inspector in the Left Dock. Changing a label, initial value, or expression updates Preview, Proofs, and all 45 CodeGen targets immediately.',
        targetSelector: '#panel-inspector, #dockLeft',
        placement: 'right',
        liveAppHint: 'Select any node in your current app to audit its expression, bounds, or UI text without leaving the canvas.',
        prepareActions: [{ kind: 'set_stage', mode: 'graph' }, { kind: 'select_node', index: 0 }, { kind: 'focus_dock', panel: 'inspector' }]
      },
      {
        id: 'gs_7_code_and_console',
        title: 'Audit Generated Code & Real-Time Verification Console',
        body: 'Check the bottom Verification Console for 0-error static diagnostics and open the Code tab in the Right Dock to see live Lean 4, React, HTML, Osprey, or LLVM IR streaming from your graph.',
        targetSelector: '#panel-console, #dockBottom',
        placement: 'top',
        liveAppHint: 'Click any warning or error row in your app’s Console to jump straight to the node that needs fixing.',
        prepareActions: [{ kind: 'focus_dock', panel: 'console' }, { kind: 'focus_dock', panel: 'code' }],
        tryItLabel: 'Inspect Live Code Tab',
        tryItActions: [{ kind: 'focus_dock', panel: 'code' }]
      },
      {
        id: 'gs_8_states_and_next',
        title: 'Auto-Saved Layouts, Snapshots & Next Lessons',
        body: 'Every dock size, split ratio, and theme saves automatically across reloads. Use 💾 States to snapshot milestones—and press Alt+G anytime to explore all 38 guided tutorials!',
        targetSelector: '#ideStateBtn, #tutorialsHubBtn',
        placement: 'bottom',
        shortcut: 'Alt+Shift+S (States) · Alt+G (Tutorials)',
        liveAppHint: 'Take a Quick Snapshot (Alt+Shift+K) of your current app before trying large refactors.'
      }
    ],
    extraShowcase: [
      {
        id: 'gs_sc_7',
        caption: 'Select any node to edit properties live in the Inspector',
        targetSelector: '#panel-inspector, #dockLeft',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'select_node', index: 0 }, { kind: 'focus_dock', panel: 'inspector' }]
      }
    ]
  },

  stage_graph: {
    learningPresetKey: 'counter',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Practice navigation, multi-select, grouping & auto-layout directly on your active SpecGraph.',
    extraSteps: [
      {
        id: 'sg_5_minimap',
        title: 'Navigate Large Graphs with the Live Minimap',
        body: 'The bottom-right Minimap mirrors your infinite 4-quadrant canvas at a glance. Drag the viewport rectangle inside the minimap to jump instantaneously across distant clusters.',
        targetSelector: '#minimapWrap, .canvas-hud-bottom, #canvasViewport',
        placement: 'top',
        liveAppHint: 'Use the Minimap to spot orphan or off-screen nodes in your current module.'
      },
      {
        id: 'sg_6_group_sub',
        title: 'Organize Complexity with Groups & Sub-Programs',
        body: 'Multi-select related nodes (Shift+Click or marquee drag) and click Group to wrap them in a labeled frame, or click Sub to extract them into a reusable Sub-Program with typed ports.',
        targetSelector: '#selBarGroup, #selBarExtract, #selectionActionBar, #canvasViewport',
        placement: 'bottom',
        shortcut: '⌘G (Group)',
        liveAppHint: 'Group related state + actions in your current app to keep ViewModel logic visually separated from UI views.',
        prepareActions: [{ kind: 'select_node', index: 0 }]
      },
      {
        id: 'sg_7_undo_verify',
        title: 'Undo/Redo History & Continuous Canvas Verification',
        body: 'Every node move, resize, wire, or group edit pushes onto the canvas Undo/Redo stack (`⌘Z` / `⌘⇧Z`) while the topbar Verified pill confirms your graph remains sound.',
        targetSelector: '#undoBtn, #verifyStatusPill',
        placement: 'bottom',
        shortcut: '⌘Z / ⌘⇧Z',
        liveAppHint: 'Use Undo/Redo freely while experimenting with auto-layout algorithms on your current graph.'
      }
    ],
    extraShowcase: [
      {
        id: 'sg_sc_5',
        caption: 'Multi-select nodes to Group, Auto-Size, Match Size, or extract a Sub-Program',
        targetSelector: '#selectionActionBar, #canvasViewport',
        durationMs: 2100,
        actions: [{ kind: 'select_node', index: 0 }]
      },
      {
        id: 'sg_sc_6',
        caption: 'Track live verification status and Undo/Redo history in the topbar',
        targetSelector: '#verifyStatusPill, #undoBtn',
        durationMs: 1900,
        cursorClick: true
      }
    ]
  },

  panel_palette: {
    learningPresetKey: 'counter',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Search and drop any of 246 verified nodes directly into your open module.',
    extraSteps: [
      {
        id: 'pp_4_tiers',
        title: 'Filter by Stratification Tier: Atom vs Comp vs UI',
        body: 'Click "Atom" to browse pure Tier-0 primitives (math ops, state, actions, shaders, DCS tags), "Comp" for CoW composite blocks, or "UI" for interactive visual controls.',
        targetSelector: '#panel-palette .palette-filter-row, #panel-palette',
        placement: 'right',
        liveAppHint: 'Switch to the UI tab when adding visible buttons, inputs, tables, or cards to your current screen.',
        tryItLabel: 'Filter UI Controls',
        tryItActions: [{ kind: 'click', selector: '#panel-palette [data-tier="ui"], #panel-palette .palette-tier-btn', optional: true }]
      },
      {
        id: 'pp_5_quickadd',
        title: 'Keyboard-First Insertion with Topbar "+ Node"',
        body: 'Prefer keeping the Left Dock closed? Click "+ Node" in the topbar to insert any State, Action, Invariant, or UI View directly without opening the Palette.',
        targetSelector: '#quickAddNodeBtn',
        placement: 'bottom',
        liveAppHint: 'Use "+ Node" when in Maximized Canvas or Split Mode for rapid node insertion.'
      },
      {
        id: 'pp_6_design_drop',
        title: 'Design-Aware Palette Highlighting in Split Mode',
        body: 'Switch to Split or Design Mode and notice how the Palette automatically highlights UI-valid nodes that can be dragged straight onto live artboard containers.',
        targetSelector: '#panel-palette, #stageDesignSplitBtn',
        placement: 'right',
        liveAppHint: 'Drag a Button or Text control directly onto a container inside your app’s Design Artboard.',
        tryItLabel: 'Preview Design-Aware Palette',
        tryItActions: [{ kind: 'set_stage', mode: 'design_split' }, { kind: 'focus_dock', panel: 'palette' }]
      }
    ],
    extraShowcase: [
      {
        id: 'pp_sc_4',
        caption: 'Switch to Split Mode—the Palette highlights UI controls valid for Artboard drop',
        targetSelector: '#panel-palette, #stageDesignSplitBtn',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'design_split' }, { kind: 'focus_dock', panel: 'palette' }]
      },
      {
        id: 'pp_sc_5',
        caption: 'Return cleanly to Graph Mode with your full 246-kind Palette ready',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  wiring_and_routing: {
    learningPresetKey: 'counter',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Audit every dataflow edge, port type, and causal path in your current module.',
    extraSteps: [
      {
        id: 'wr_4_select_edge',
        title: 'Inspect & Edit Individual Wires',
        body: 'Click any edge on the canvas to highlight its source and target ports. Press Delete to disconnect it cleanly without disturbing either node.',
        targetSelector: '#edgesSvg, #canvasViewport',
        placement: 'bottom',
        liveAppHint: 'Inspect highlighted edges in your current app to verify every button onClick reaches an Action.'
      },
      {
        id: 'wr_5_reroutes_portals',
        title: 'Clean Up Dense Graphs with Reroutes & Wireless Portals',
        body: 'Right-click any long crossing wire to splice a Reroute knot or split it into a matched pair of named Wireless Portals—preserving identical formal semantics with zero visual spaghetti.',
        targetSelector: '#canvasViewport',
        placement: 'top',
        liveAppHint: 'Convert long cross-module state wires in your current app into named Portals for schematic clarity.'
      },
      {
        id: 'wr_6_console_check',
        title: 'Verify Wire & Port Soundness in Real Time',
        body: 'Check the Verification Console below: every wire’s source output type and destination input type are proven compatible both statically and in `graph_ir_well_formed`.',
        targetSelector: '#panel-console, #dockBottom',
        placement: 'top',
        liveAppHint: 'Look for PORT or WIRE diagnostic codes in Console if any binding in your current app isn’t firing.',
        prepareActions: [{ kind: 'focus_dock', panel: 'console' }]
      }
    ],
    extraShowcase: [
      {
        id: 'wr_sc_4',
        caption: 'Every wire is checked in real time by the Verification Console',
        targetSelector: '#panel-console, #dockBottom',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'console' }]
      },
      {
        id: 'wr_sc_5',
        caption: 'Inspect `graph_ir_well_formed` in Proofs for mathematical port-type soundness',
        targetSelector: '#panel-proofs, #dockRight',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'proofs' }]
      }
    ]
  },

  panel_inspector: {
    learningPresetKey: 'counter',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Select any node in your current app to fine-tune expressions, styles, or bindings live.',
    extraSteps: [
      {
        id: 'pi_4_logic_graph',
        title: 'Switch Between Text Expressions & Visual Logic Graphs',
        body: 'For Action or Computed nodes, you can type concise expressions directly in the Inspector OR open the visual Logic Graph editor to compose expressions as typed DAG nodes.',
        targetSelector: '#panel-inspector, #dockLeft',
        placement: 'right',
        liveAppHint: 'Select an Action or Invariant node in your current app to inspect its formula and guard condition.',
        prepareActions: [{ kind: 'select_node', index: 2 }, { kind: 'focus_dock', panel: 'inspector' }]
      },
      {
        id: 'pi_5_code_jump',
        title: 'Trace Inspector Edits Directly to Generated Code',
        body: 'Open the Code tab in the Right Dock alongside the Inspector: editing any property immediately updates its highlighted Lean 4, TSX, HTML, or .lui output.',
        targetSelector: '#panel-code, #dockRight',
        placement: 'left',
        liveAppHint: 'Verify how your edited node properties compile into your target language in real time.',
        prepareActions: [{ kind: 'focus_dock', panel: 'code' }]
      },
      {
        id: 'pi_6_undo_safe',
        title: 'Safe Experimentation with Instant Verification & Undo',
        body: 'Watch the topbar Verified pill as you edit—if an expression introduces a type or invariant error, you see it immediately and can Undo (`⌘Z`) in one keystroke.',
        targetSelector: '#verifyStatusPill, #undoBtn',
        placement: 'bottom',
        shortcut: '⌘Z'
      }
    ],
    extraShowcase: [
      {
        id: 'pi_sc_4',
        caption: 'Switch to another node—Inspector dynamically adapts its schema to every NodeKind',
        targetSelector: '#panel-inspector, #dockLeft',
        durationMs: 2100,
        actions: [{ kind: 'select_node', index: 2 }, { kind: 'focus_dock', panel: 'inspector' }]
      },
      {
        id: 'pi_sc_5',
        caption: 'Verify generated code lines update immediately in the Code panel',
        targetSelector: '#panel-code, #dockRight',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'code' }]
      }
    ]
  },

  panel_explorer: {
    useMultiModuleSandbox: true,
    estimatedMinutes: 5,
    liveAppHintDefault: 'Organize, search, and verify all projects & modules inside your active Solution.',
    extraSteps: [
      {
        id: 'pe_4_badges',
        title: 'Per-Module Incremental Verification Badges',
        body: 'Every module in Solution Explorer caches its verification result independently—green badges mean 0 errors across types, wiring, and invariants.',
        targetSelector: '#solutionTree, #panel-explorer',
        placement: 'right',
        liveAppHint: 'Scan your Solution tree for any red/amber badges to locate modules needing attention.'
      },
      {
        id: 'pe_5_split_open',
        title: 'Compare Two Modules Side-by-Side',
        body: 'Open multiple modules as tabs, then use the ◫ Document Split menu to view a Screen module next to its Shared Service or Component module.',
        targetSelector: '#docSplitMenuBtn, #docTabsBar',
        placement: 'bottom',
        liveAppHint: 'Split your current app to inspect a ViewModel service alongside the Screen consuming it.'
      },
      {
        id: 'pe_6_appflow_link',
        title: 'Jump from Tree Hierarchy to Macro App Flow',
        body: 'Want to see how all modules in your Solution wire together? Switch to Views ▾ → ⬡ Flow to visualize every cross-module link.',
        targetSelector: '#moreStagesMenuBtn',
        placement: 'bottom',
        tryItLabel: 'View Solution App Flow',
        tryItActions: [{ kind: 'set_stage', mode: 'appflow' }]
      }
    ],
    extraShowcase: [
      {
        id: 'pe_sc_4',
        caption: 'Inspect the macro cross-module wiring of your Solution in App Flow',
        targetSelector: '#appFlowStage, #moreStagesMenuBtn',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'appflow' }]
      },
      {
        id: 'pe_sc_5',
        caption: 'Return to Graph Mode with your Solution Explorer ready in the Left Dock',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'explorer' }]
      }
    ]
  },

  samples_and_solutions: {
    useMultiModuleSandbox: true,
    estimatedMinutes: 4,
    liveAppHintDefault: 'Browse reference patterns or save/sync your current Solution to disk cleanly.',
    extraSteps: [
      {
        id: 'ss_4_categories',
        title: 'Filter Samples Across Every Engineering Domain',
        body: 'Inside the Sample Selector, filter by Web UI, Design Systems, Osprey Formal Verification, LLVM IR, Shaders/WebGPU, DCS/SCADA, Matrix/DynSys, or Testing Suites.',
        targetSelector: '#samplePickerBtn',
        placement: 'bottom',
        liveAppHint: 'Open a sample in Learning Sandbox Mode whenever you want to study a pattern without overwriting your current app.'
      },
      {
        id: 'ss_5_save_sln',
        title: 'Save Portable `.leanui-sln.json` Solution Files',
        body: 'Use Export ▾ → Save Solution (.leanui-sln.json) to save every project, module, Spatial Canvas, Scratchpad board, and test suite into a single versionable JSON file.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom',
        liveAppHint: 'Export a `.leanui-sln.json` backup of your active app before sharing with teammates.'
      },
      {
        id: 'ss_6_lakefile',
        title: 'Export a Full Multi-Module Lean 4 Lakefile Project',
        body: 'Every Solution can also export a complete `lakefile.lean` bundle so `lake build` verifies all modules together in native Lean 4 CI.',
        targetSelector: '#exportMenuBtn, #proveLeanBtn',
        placement: 'bottom',
        liveAppHint: 'Use Export Solution Lakefile (.lean) when setting up CI formal verification for your app.'
      }
    ],
    extraShowcase: [
      {
        id: 'ss_sc_4',
        caption: 'Browse all 66 presets cleanly—each includes live UI, proofs & multi-target code',
        targetSelector: '#samplePickerBtn',
        durationMs: 2000,
        cursorClick: true
      },
      {
        id: 'ss_sc_5',
        caption: 'Verify all modules across the loaded Solution in the Verification Console',
        targetSelector: '#panel-console, #dockBottom',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'console' }]
      }
    ]
  },

  docking_and_splits: {
    learningPresetKey: 'counter',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Customize your current workspace docks & split ratios—everything auto-saves across reloads.',
    extraSteps: [
      {
        id: 'ds_4_tab_ctx',
        title: 'Right-Click Any Dock Tab for Power Actions',
        body: 'Right-click any dock tab to Split inside its zone, Pop Out as a floating window, Move to another dock zone, Maximize that zone, or open its contextual Panel Tutorial & Showcase.',
        targetSelector: '#dockRightTabs, #dockLeftTabs',
        placement: 'left',
        liveAppHint: 'Right-click Proofs or Code in your current app to float it or dock it alongside your canvas.'
      },
      {
        id: 'ds_5_lui_split',
        title: 'Resizable Graph | Design AND Graph | .lui Splits',
        body: 'Both Design Split (`Alt+2`) and λ `.lui` Split share the same smooth draggable splitter (`#designSplitResizer`) and side-swap toggle—each remembering its own exact percentage.',
        targetSelector: '#stageLuiSplitBtn, #designSplitResizer',
        placement: 'bottom',
        tryItLabel: 'Try λ .lui Split',
        tryItActions: [{ kind: 'set_stage', mode: 'lui_split' }]
      },
      {
        id: 'ds_6_reset_layout',
        title: 'Reset Layout Anytime Without Touching Your Solution',
        body: 'If your workspace ever feels cluttered, click Layout ▾ → ↺ Reset Default IDE Layout (or ↺ Reset Layout inside 💾 States) to restore clean defaults while keeping all your graphs untouched.',
        targetSelector: '#layoutMenuBtn, #ideStateBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ],
    extraShowcase: [
      {
        id: 'ds_sc_4',
        caption: 'Switch to λ .lui Split—each split mode persists its own custom width & swap state',
        targetSelector: '#stageLuiSplitBtn',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'lui_split' }]
      },
      {
        id: 'ds_sc_5',
        caption: 'Open Layout ▾ anytime to switch dock presets or Reset Default IDE Layout',
        targetSelector: '#layoutMenuBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  ide_state_snapshots: {
    learningPresetKey: 'counter',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Snapshot your current app state, compare live diffs, or reset layout safely.',
    extraSteps: [
      {
        id: 'is_4_projects',
        title: 'Organize Snapshots into Color-Coded Work Projects',
        body: 'Use the left Work Projects rail inside IDE State Manager to group snapshots by task (e.g., "Auth Refactor", "LLVM Audit", "Demo Layouts") and export entire project archives (`.leanui-projects.json`).',
        targetSelector: '#ismNewProjectBtn, #ideStateManagerDialog',
        placement: 'right',
        prepareActions: [{ kind: 'open_dialog', dialog: 'ide_states' }]
      },
      {
        id: 'is_5_diff_live',
        title: 'Diff Any Saved Snapshot Against Your Live IDE',
        body: 'Click ⇄ Diff Live on any saved snapshot to inspect slice-by-slice differences across Solution modules, active stage, zoom, runtime step, proofs, and preferences before restoring.',
        targetSelector: '#ideStateManagerDialog',
        placement: 'bottom',
        liveAppHint: 'Take a snapshot of your current app first, make edits, then use Diff Live to review every changed slice.'
      },
      {
        id: 'is_6_quick_snap',
        title: 'Instant Keyboard Quick Snapshots (`Alt+Shift+K`)',
        body: 'You don’t even need to open the dialog—press `Alt+Shift+K` anytime during work to capture a timestamped snapshot in one keystroke.',
        targetSelector: '#ideStateBtn',
        placement: 'bottom',
        shortcut: 'Alt+Shift+K',
        prepareActions: [{ kind: 'close_dialogs' }]
      }
    ],
    extraShowcase: [
      {
        id: 'is_sc_4',
        caption: 'Organize snapshots into Work Projects and export portable `.leanui-projects.json` archives',
        targetSelector: '#ismNewProjectBtn, #ideStateManagerDialog',
        durationMs: 2200,
        actions: [{ kind: 'open_dialog', dialog: 'ide_states' }]
      },
      {
        id: 'is_sc_5',
        caption: 'Close cleanly—all 18 feature slices continue auto-saving on every change',
        targetSelector: '#ideStateBtn',
        durationMs: 1800,
        actions: [{ kind: 'close_dialogs' }]
      }
    ]
  },

  command_palette_and_themes: {
    learningPresetKey: 'counter',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Use ⌘K and theme/contrast controls to optimize Studio ergonomics for your current task.',
    extraSteps: [
      {
        id: 'cp_4_cmd_tutorials',
        title: 'Launch Any Tutorial or Showcase Straight from ⌘K',
        body: 'Press `⌘K` (or `Ctrl+K`) and type "tutorial:" or "showcase:" followed by any topic (e.g., "llvm", "figma", "proofs") to launch its interactive walkthrough immediately.',
        targetSelector: '#searchNodesBtn, #tutorialsHubBtn',
        placement: 'bottom',
        shortcut: '⌘K → "tutorial:"',
        tryItLabel: 'Open Command Palette',
        tryItActions: [{ kind: 'open_dialog', dialog: 'command_palette' }]
      },
      {
        id: 'cp_5_density',
        title: 'Tailor Density: Compact, Normal & Touch Modes',
        body: 'Open ⚙ View Preferences to pick Compact (maximum information density on dense screens), Normal, or Touch (`≥ 44px` hit targets for tablets & touch displays).',
        targetSelector: '#viewPrefsMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }]
      },
      {
        id: 'cp_6_docs',
        title: 'Built-In 210-Page Offline Documentation Portal',
        body: 'Click the Book icon next to 🎓 to open the full Light/Dark Docs Portal complete with 324 annotated SVG diagrams, live `.lui` syntax highlighting, and full-text search.',
        targetSelector: '#docsLinkBtn, #tutorialsHubBtn',
        placement: 'bottom'
      }
    ],
    extraShowcase: [
      {
        id: 'cp_sc_4',
        caption: 'Press ⌘K to search nodes, modules, IDE commands, tutorials & showcases',
        targetSelector: '#searchNodesBtn, .topbar',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'open_dialog', dialog: 'command_palette' }]
      },
      {
        id: 'cp_sc_5',
        caption: 'Open the 210-page Docs Portal or 🎓 Learning Hub anytime from the topbar',
        targetSelector: '#tutorialsHubBtn, #docsLinkBtn',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'close_dialogs' }]
      }
    ]
  },

  stage_design: {
    learningPresetKey: 'vector_design_saas_studio',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Visually polish your current app’s artboard, spacing, Auto-Layout & WCAG contrast in Design Mode.',
    extraSteps: [
      {
        id: 'sd_4_rails',
        title: 'Toggle Layers & Design Properties Rails On Demand',
        body: 'Press `⇧L` to inspect the hierarchical Layer Tree & Design Variables, or `⇧P` to edit padding, Auto-Layout direction, fills, typography, and shadows visually.',
        targetSelector: '#vdToggleLayersBtn, #vdTogglePropsBtn, #designStage .cmd-bar',
        placement: 'bottom',
        shortcut: '⇧L (Layers) · ⇧P (Props)',
        tryItLabel: 'Toggle Layers Rail',
        tryItActions: [{ kind: 'click', selector: '#vdToggleLayersBtn', optional: true }]
      },
      {
        id: 'sd_5_theme_modes',
        title: 'Switch Artboard Design Variable Modes (Light / Dark / Compact)',
        body: 'Open the Zoom/Mode menu in the Design bar to preview how your DesignVariableAtom tokens adapt across Light, Dark, and Compact variants without changing code.',
        targetSelector: '#vdZoomMenuBtn, #designStage .cmd-bar',
        placement: 'bottom'
      },
      {
        id: 'sd_6_export',
        title: 'Export Directly to Figma, Sketch, DTCG Tokens or SVG',
        body: 'Use the Export menu right in the Design bar to download Figma REST JSON, runnable Figma Plugins, DTCG Tokens, or clean vector SVG of your artboard.',
        targetSelector: '#vdExportMenuBtn, #designStage .cmd-bar',
        placement: 'bottom',
        liveAppHint: 'Run 1-Click Heuristic Auto-Fix (⌥⇧A) on your current app before exporting to Figma.'
      }
    ],
    extraShowcase: [
      {
        id: 'sd_sc_4',
        caption: 'Toggle Layers (⇧L) or Properties (⇧P) rails on demand without crowding the artboard',
        targetSelector: '#vdToggleLayersBtn, #designStage .cmd-bar',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '#vdToggleLayersBtn', optional: true }]
      },
      {
        id: 'sd_sc_5',
        caption: 'Inspect live WCAG contrast & 10-rule Heuristic Score directly in the Design bar',
        targetSelector: '#vdAuditBtn, #designStage .cmd-bar',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '#vdToggleLayersBtn', optional: true }]
      }
    ]
  },

  stage_design_split: {
    learningPresetKey: 'vector_design_saas_studio',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Wire UI controls in your current app while watching the Design artboard respond live.',
    extraSteps: [
      {
        id: 'sds_4_sync_select',
        title: 'Click Either Side for Instant Cross-Pane Selection',
        body: 'Click a node on the Graph side to highlight its exact rendered control on the Design artboard—or select a control on the artboard to focus its SpecGraph node.',
        targetSelector: '.graph-node, #vdViewport',
        placement: 'bottom',
        prepareActions: [{ kind: 'select_node', index: 0 }]
      },
      {
        id: 'sds_5_palette_drop',
        title: 'Drag UI Controls Straight onto Artboard Drop Slots',
        body: 'Open the Palette in the Left Dock while in Split Mode and drag a Button, Input, or Badge directly into any container on the Design side—LeanUI auto-creates and wires the graph node!',
        targetSelector: '#panel-palette, #dockLeft',
        placement: 'right',
        prepareActions: [{ kind: 'focus_dock', panel: 'palette' }]
      },
      {
        id: 'sds_6_expand',
        title: 'Expand Full-Width Design (`⇧S`) or Return to Graph (`Alt+1`)',
        body: 'Click ⤢ in the Design bar (or press `⇧S`) to toggle between Split and Full Design Mode—your custom split percentage is preserved whenever you return.',
        targetSelector: '#vdToggleSplitBtn, #stageGraphBtn',
        placement: 'bottom',
        shortcut: '⇧S · Alt+1'
      }
    ],
    extraShowcase: [
      {
        id: 'sds_sc_4',
        caption: 'Select a node on the Graph side to highlight its exact layer on the Design artboard',
        targetSelector: '.graph-node, #canvasViewport',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'select_node', index: 0 }]
      },
      {
        id: 'sds_sc_5',
        caption: 'Toggle full-width Design anytime via ⇧S while keeping your saved split ratio',
        targetSelector: '#vdToggleSplitBtn, #stageDesignBtn',
        durationMs: 1900,
        cursorClick: true
      }
    ]
  },

  panel_preview: {
    learningPresetKey: 'counter',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Test interactive state transitions, viewports, and multi-renderers on your active app.',
    extraSteps: [
      {
        id: 'pv_4_interact',
        title: 'Test Live Actions & Watch Invariants Hold',
        body: 'Click interactive buttons inside `#previewMount` (e.g., "+ Increment") to execute real ViewModel actions. Every click updates the runtime state and checks invariants immediately.',
        targetSelector: '#previewMount, #panel-preview',
        placement: 'left',
        liveAppHint: 'Click through your current app’s buttons & forms in Preview to test boundary conditions.'
      },
      {
        id: 'pv_5_multi_render',
        title: 'Launch Simultaneous Multi-Preview Panes (Web + TUI + LLVM)',
        body: 'Open the Preview Renderer menu (`▶ Web UI ▾`) to add simultaneous Terminal TUI (Ratatui/Textual/BubbleTea), Mobile Native, or LLVM CFG panes side-by-side.',
        targetSelector: '#previewRendererMenuBtn',
        placement: 'left'
      },
      {
        id: 'pv_6_timeline_link',
        title: 'Inspect Recorded Actions in the Time-Travel Timeline',
        body: 'Every click you make in Preview is recorded automatically—switch to the Timeline (`⏱`) tab right next to Preview to scrub backward through every step.',
        targetSelector: '#dockRightTabs, #panel-preview',
        placement: 'left',
        tryItLabel: 'Open Timeline Tab',
        tryItActions: [{ kind: 'focus_dock', panel: 'monitor' }]
      }
    ],
    extraShowcase: [
      {
        id: 'pv_sc_4',
        caption: 'Click live controls in Preview—every state transition is checked in real time',
        targetSelector: '#previewMount, #panel-preview',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'pv_sc_5',
        caption: 'Switch to Timeline (⏱) to inspect and scrub every recorded interaction step',
        targetSelector: '#panel-monitor, #dockRight',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'monitor' }]
      }
    ]
  },

  stage_prototype: {
    useMultiModuleSandbox: true,
    estimatedMinutes: 4,
    liveAppHintDefault: 'Click through all connected screens in your current Solution as a live prototype.',
    extraSteps: [
      {
        id: 'sp_4_flow_rail',
        title: 'Use the Interactive Flow Rail to Jump Between Screens',
        body: 'The Flow Rail lists every connected screen in your Solution and highlights the active route as you click through transitions—toggle Auto-Follow to track navigation automatically.',
        targetSelector: '#prototypeStage',
        placement: 'bottom'
      },
      {
        id: 'sp_5_devices',
        title: 'Test Desktop, Tablet & Mobile Device Frames',
        body: 'Switch device frame sizes directly inside Prototype Mode to verify responsive touch ergonomics across every screen in the user journey.',
        targetSelector: '#prototypeStage',
        placement: 'bottom'
      },
      {
        id: 'sp_6_edit_jump',
        title: 'Jump Back to Edit Any Screen’s SpecGraph Instantly',
        body: 'Spot a UX tweak while clicking through your prototype? Click Graph (`Alt+1`) or Design (`Alt+3`) to edit the active screen immediately, then return to Prototype.',
        targetSelector: '#stageGraphBtn, #stageDesignBtn',
        placement: 'bottom',
        shortcut: 'Alt+1 / Alt+3'
      }
    ],
    extraShowcase: [
      {
        id: 'sp_sc_4',
        caption: 'Use the Flow Rail & history bar to test multi-screen navigation paths',
        targetSelector: '#prototypeStage',
        durationMs: 2200
      },
      {
        id: 'sp_sc_5',
        caption: 'Return cleanly to Graph Mode anytime via Alt+1 to refine any screen',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  figma_sketch_interop: {
    learningPresetKey: 'vector_design_saas_studio',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Import Figma/Sketch designs into your current app or export production design assets.',
    extraSteps: [
      {
        id: 'fi_4_tokens',
        title: 'Export W3C DTCG Design Tokens (`.tokens.json`)',
        body: 'Every `StyleNode` and `DesignVariableAtom` in your graph compiles cleanly into standard W3C Design Tokens with Light, Dark, and Compact modes.',
        targetSelector: 'dialog[open], #exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'open_dialog', dialog: 'design_interop' }]
      },
      {
        id: 'fi_5_plugin',
        title: 'Generate Runnable Figma Plugins (`manifest.json` + `code.js`)',
        body: 'In addition to native `.fig` binaries, export a turnkey Figma Plugin bundle directly from Design Mode to reconstruct Auto-Layout components inside Figma Desktop.',
        targetSelector: '#stageDesignBtn, #exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'design' }]
      },
      {
        id: 'fi_6_diagram_clean',
        title: 'Clean High-DPI Architecture Diagrams for Docs & PRs',
        body: 'Use Export ▾ → Export Diagram (SVG/PNG/PDF) with Light or Dark theme to embed crisp, resolution-independent node graphs into pull requests or RFCs.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom'
      }
    ],
    extraShowcase: [
      {
        id: 'fi_sc_4',
        caption: 'Switch to Design Mode to inspect Auto-Layout & token readiness before export',
        targetSelector: '#stageDesignBtn',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'design' }]
      },
      {
        id: 'fi_sc_5',
        caption: 'Export native .fig, .sketch, DTCG tokens, or crisp SVG/PNG/PDF diagrams from Export ▾',
        targetSelector: '#exportMenuBtn',
        durationMs: 2000,
        cursorClick: true
      }
    ]
  },

  stage_lui_split: {
    learningPresetKey: 'lui_language_compiler_studio',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Edit your current module’s nodes & wires rapidly in `.lui` syntax alongside the live graph.',
    extraSteps: [
      {
        id: 'ls_4_intellisense',
        title: 'LSP 3.17 IntelliSense, Hover & Go-to-Definition',
        body: 'Inside the `.lui` code area, press `Ctrl+Space` for full 246-NodeKind & port completions, hover symbols for GraphIR rank & port tables, or press `F12` to jump to any declaration.',
        targetSelector: '#luiEditorStage .lui-code-shell, #luiEditorStage',
        placement: 'left',
        shortcut: 'Ctrl+Space · F12'
      },
      {
        id: 'ls_5_swap_resize',
        title: 'Drag the Split Divider & Swap Sides (`⇄`)',
        body: 'Drag `#designSplitResizer` to widen the `.lui` editor or Graph canvas, or click `⇄` to put code on the left and graph on the right. Every preference auto-saves on reload.',
        targetSelector: '#designSplitResizer, #luiEditorStage [data-lui-swap-split]',
        placement: 'bottom',
        tryItLabel: 'Swap Graph ⇄ .lui Sides',
        tryItActions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-swap-split]', optional: true }]
      },
      {
        id: 'ls_6_problems_qf',
        title: 'Real-Time Diagnostics & 1-Click LSP Quick Fixes',
        body: 'Open the Problems drawer tab to inspect `LUI001–LUI012` syntax, port-type, and Rule-8 diagnostics—and apply 1-click LSP Quick Fixes directly.',
        targetSelector: '#luiEditorStage [data-lui-dtab="problems"], #luiEditorStage .lui-drawer-bar',
        placement: 'top',
        tryItLabel: 'Inspect Problems Tab',
        tryItActions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-dtab="problems"]', optional: true }]
      },
      {
        id: 'ls_7_full_expand',
        title: 'Expand Full-Width or Download `.lui` & Compiler Proofs',
        body: 'Click "Split" in the top-left of the `.lui` bar to expand full-width (`.lui` Studio), or export `.lui`, `_compiler_proof.lean`, and `proof_carrying.ll` directly.',
        targetSelector: '#luiEditorStage [data-lui-toggle-split], #luiEditorStage [data-lui-dl-lui]',
        placement: 'bottom'
      }
    ],
    extraShowcase: [
      {
        id: 'ls_sc_5',
        caption: 'Swap Graph ⇄ .lui sides cleanly with 1 click—auto-saved across page reloads',
        targetSelector: '#luiEditorStage [data-lui-swap-split]',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-swap-split]', optional: true }, { kind: 'wait', ms: 600 }, { kind: 'click', selector: '#luiEditorStage [data-lui-swap-split]', optional: true }]
      },
      {
        id: 'ls_sc_6',
        caption: 'Zero diagnostics across syntax, port types & Rule-8 stratification in Problems',
        targetSelector: '#luiEditorStage [data-lui-dtab="problems"]',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-dtab="problems"]', optional: true }]
      }
    ]
  },

  stage_lui_code: {
    learningPresetKey: 'lui_verified_fullstack_pipeline',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Refactor identifiers across your current app’s wires safely using full-width `.lui` Studio.',
    extraSteps: [
      {
        id: 'lc_4_inlay',
        title: 'Rule-8 Atomic Tier & GraphIR DAG Rank Inlay Hints',
        body: 'Toggle Inlay Hints to see inline annotations like `/* Atomic · rank:0 */` and port compatibility checks right beside every declaration and wire.',
        targetSelector: '#luiEditorStage [data-lui-inlay], #luiEditorStage .lui-toolbar',
        placement: 'bottom',
        tryItLabel: 'Toggle Inlay Hints',
        tryItActions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-inlay]', optional: true }]
      },
      {
        id: 'lc_5_pipeline',
        title: 'Inspect the End-to-End Compiler & LLVM Pipeline Drawer',
        body: 'Open ⚙ Pipeline in the bottom drawer to verify 100% lossless Graph ⇄ `.lui` bijection, GraphIR 7/7 checks, and eBPF/WCET LLVM IR metrics.',
        targetSelector: '#luiEditorStage [data-lui-dtab="pipeline"], #luiEditorStage .lui-drawer-bar',
        placement: 'top',
        tryItLabel: 'Open Pipeline Drawer',
        tryItActions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-dtab="pipeline"]', optional: true }]
      },
      {
        id: 'lc_6_external_lsp',
        title: 'Use the Exact Same LSP in VS Code, Neovim, Zed & Helix',
        body: 'Run `leanui-lsp --stdio` locally to edit exported `.lui` files in your favorite desktop editor with identical completions, hover cards, rename, and Lean 4 proofs.',
        targetSelector: '#luiEditorStage [data-lui-dl-lui], #luiEditorStage',
        placement: 'bottom'
      }
    ],
    extraShowcase: [
      {
        id: 'lc_sc_4',
        caption: 'Open the Compiler Proofs (8/8) drawer to audit every verified compiler theorem',
        targetSelector: '#luiEditorStage [data-lui-dtab="proof"]',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-dtab="proof"]', optional: true }]
      },
      {
        id: 'lc_sc_5',
        caption: 'Inspect GraphIR 7/7 checks & Proof-Carrying LLVM telemetry in ⚙ Pipeline',
        targetSelector: '#luiEditorStage [data-lui-dtab="pipeline"]',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '#luiEditorStage [data-lui-dtab="pipeline"]', optional: true }]
      }
    ]
  },

  panel_code: {
    learningPresetKey: 'osprey_verified_math_lab',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Compare generated code for your current app across Lean 4, Osprey, React, Uno, FerroUI & LLVM IR.',
    extraSteps: [
      {
        id: 'pc_4_stacks',
        title: 'One-Click Multi-Platform Comparison Stacks',
        body: 'Click the Split Targets menu in the Code bar to compare curated stacks simultaneously (Web Stack, .NET Desktop, Mobile Native, Rust TUI, or Systems/LLVM IR).',
        targetSelector: '#codeDockSplitBtn, #codePanelTargetStrip, #panel-code',
        placement: 'left'
      },
      {
        id: 'pc_5_osprey',
        title: 'Native Formal Verification CodeGen (Osprey, Dafny, Verus)',
        body: 'Select Osprey or Lean 4 in the target picker to see how LeanUI leverages built-in formal verification constructs natively instead of generating verbose boilerplate.',
        targetSelector: '#codeDockTargetSelect, #panel-code',
        placement: 'left'
      },
      {
        id: 'pc_6_open_doc',
        title: 'Expand Any Target into Full-Space Code Mode (`Alt+4`)',
        body: 'Double-click any target tab or click Code (`Alt+4`) in the stage switcher to read and diff generated files across the full width of Studio.',
        targetSelector: '#stageCodeBtn',
        placement: 'bottom',
        shortcut: 'Alt+4',
        tryItLabel: 'Open Full Code Stage',
        tryItActions: [{ kind: 'set_stage', mode: 'code' }]
      }
    ],
    extraShowcase: [
      {
        id: 'pc_sc_4',
        caption: 'Compare multiple targets side-by-side or inspect Osprey/Lean native verification',
        targetSelector: '#codePanelTargetStrip, #panel-code',
        durationMs: 2100,
        cursorClick: true
      },
      {
        id: 'pc_sc_5',
        caption: 'Expand into Full-Space Code Stage (Alt+4) for wide side-by-side columns',
        targetSelector: '#stageCodeBtn',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'code' }]
      }
    ]
  },

  stage_code: {
    learningPresetKey: 'osprey_verified_math_lab',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Review multi-target code diffs and dialect options for your current module.',
    extraSteps: [
      {
        id: 'sc_4_categories',
        title: 'Filter Across 45 Targets by Platform Category',
        body: 'Use the category pills (All, Formal, Web, Desktop, Mobile, TUI, Systems/LLVM) to narrow down the exact platforms relevant to your deployment.',
        targetSelector: '#codeDocumentStage',
        placement: 'bottom'
      },
      {
        id: 'sc_5_diff_gutter',
        title: 'Live VCS Line Diff Gutters Across Every Generated Target',
        body: 'Toggle Diff Mode to inspect green/red line additions and removals against your last VCS commit across Lean 4, React, Uno, FerroUI, and LLVM IR simultaneously.',
        targetSelector: '#codeDocumentStage',
        placement: 'bottom'
      },
      {
        id: 'sc_6_wizard_link',
        title: 'Export Buildable `.zip` Archives via Export Wizard',
        body: 'When your multi-target review looks clean, open Export ▾ → Export Wizard to download build-ready project archives with manifests and CI tests.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom'
      }
    ],
    extraShowcase: [
      {
        id: 'sc_sc_4',
        caption: 'Pin Lean 4, Osprey, React TSX & LLVM IR in synchronized full-width columns',
        targetSelector: '#codeDocumentStage',
        durationMs: 2200
      },
      {
        id: 'sc_sc_5',
        caption: 'Return to Graph Mode anytime via Alt+1 or export directly via Export ▾',
        targetSelector: '#stageGraphBtn, #exportMenuBtn',
        durationMs: 1900,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  export_wizard_and_verified_codegen: {
    learningPresetKey: 'osprey_verified_math_lab',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Configure and export production-ready project bundles directly from your active app.',
    extraSteps: [
      {
        id: 'ew_4_formal_targets',
        title: 'Native Formal Verification Targets (Zero Boilerplate)',
        body: 'Targets with built-in proof kernels—like Osprey, Lean 4, Dafny, Rust Verus, and F*—emit native contracts and proofs automatically, while standard targets emit clean stock UI code.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'close_dialogs' }]
      },
      {
        id: 'ew_5_solution_zips',
        title: 'Multi-Screen Solution Archives (React, Uno 7 & FerroUI)',
        body: 'Export your entire multi-screen Solution into a single buildable React, Uno Platform 7 (.NET 10 Reactor or MVVM/XAML), or FerroUI (Rust) workspace `.zip`.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom'
      },
      {
        id: 'ew_6_cli_parity',
        title: 'Headless CI Parity with `@leanui/cli`',
        body: 'Every export available in the wizard can also run headlessly in GitHub Actions or the integrated Terminal via `leanui codegen` so builds stay 100% reproducible.',
        targetSelector: '#panel-terminal, #dockBottom',
        placement: 'top',
        prepareActions: [{ kind: 'focus_dock', panel: 'terminal' }]
      }
    ],
    extraShowcase: [
      {
        id: 'ew_sc_4',
        caption: 'Inspect Osprey / Lean 4 native formal verification output live in the Code panel',
        targetSelector: '#panel-code, #dockRight',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'code' }]
      },
      {
        id: 'ew_sc_5',
        caption: 'Run identical multi-target codegen headlessly from the integrated Terminal or CI',
        targetSelector: '#panel-terminal, #dockBottom',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'terminal' }]
      }
    ]
  }
};
