import type { TutorialModuleExtension } from './catalog-extensions-a.js';

/**
 * Deep multi-step lesson & automated showcase extensions for Tracks 5–7 (Features #21–38).
 * Brings every feature to 6–8 progressive hands-on guided steps and 5–7 automated showcase beats.
 */
export const TUTORIAL_EXTENSIONS_B: Record<string, TutorialModuleExtension> = {
  panel_proofs: {
    learningPresetKey: 'math_proof_workbench',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Audit every theorem and mathematical invariant proving safety in your current app.',
    extraSteps: [
      {
        id: 'ppv_4_sandbox',
        title: 'Test Formulas Live in the Mathematical Sandbox',
        body: 'Inside ∑ Math Sheet, scroll to the Live Formula Sandbox to pick presets (Induction, Gauss Sum, Hoare Triple, Quadratic Root) or insert symbols from the clickable math palette.',
        targetSelector: '#panel-proofs',
        placement: 'left',
        prepareActions: [{ kind: 'focus_dock', panel: 'proofs' }, { kind: 'click', selector: '[data-pv-mode="math_sheet"]', optional: true }]
      },
      {
        id: 'ppv_5_add_rule',
        title: 'Add Custom Proof Rules Directly onto Your Graph',
        body: 'Click "+ Proof Rule" in the Proofs header to insert a custom formal obligation node onto your canvas—it immediately appears in Matrix, Math Sheet, and generated Lean 4.',
        targetSelector: '#proofsAddRuleBtn, #panel-proofs',
        placement: 'left',
        liveAppHint: 'Add a domain-specific Proof Rule to formally guarantee a critical invariant in your active app.'
      },
      {
        id: 'ppv_6_export_tex',
        title: 'Export Publication-Ready `.tex` & Standalone `.html` Proof Papers',
        body: 'Download your app’s full mathematical specification as a LaTeX `.tex` paper or self-contained HTML proof sheet directly from ∑ Math Sheet—or click any `TeX` chip to copy a single formula.',
        targetSelector: '#msDownloadTexBtn, #panel-proofs',
        placement: 'left'
      }
    ],
    extraShowcase: [
      {
        id: 'ppv_sc_4',
        caption: 'Switch to λ Lean or TeX notation anytime to copy exact source formulas',
        targetSelector: '[data-pv-notation="latex"], #panel-proofs .pv-notation-bar',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '[data-pv-notation="latex"]', optional: true }, { kind: 'wait', ms: 600 }, { kind: 'click', selector: '[data-pv-notation="math"]', optional: true }]
      },
      {
        id: 'ppv_sc_5',
        caption: 'Return to Matrix view to monitor all built-in & custom theorem statuses at a glance',
        targetSelector: '[data-pv-mode="matrix"]',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '[data-pv-mode="matrix"]', optional: true }]
      }
    ]
  },

  proof_visualizers_and_lean_kernel: {
    learningPresetKey: 'math_proof_workbench',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Trace how each Action in your current app preserves invariants using Proof Trees & Infoview.',
    extraSteps: [
      {
        id: 'pvz_4_styles',
        title: 'Compare Stacked, Gentzen & Paperproof Deduction Styles',
        body: 'Switch between compact vertical Stacked cards (zero horizontal scrolling in narrow docks), classic Gentzen inference bars, and Paperproof nested hypothesis scopes.',
        targetSelector: '[data-pv-tree-style="stacked"], [data-pv-tree-style="paperproof"], #panel-proofs',
        placement: 'left',
        prepareActions: [{ kind: 'focus_dock', panel: 'proofs' }, { kind: 'click', selector: '[data-pv-mode="tree"]', optional: true }],
        tryItLabel: 'Try Paperproof Scope View',
        tryItActions: [{ kind: 'click', selector: '[data-pv-tree-style="paperproof"]', optional: true }]
      },
      {
        id: 'pvz_5_induction',
        title: 'Inspect the Multi-Step Induction Envelope',
        body: 'Click the Induction tab to see how Base Case (`init_preserves_inv`) + Inductive Step (`step_preserves_inv`) compose mathematically to prove safety across ALL arbitrary future action traces.',
        targetSelector: '[data-pv-mode="induction"], #panel-proofs',
        placement: 'left',
        tryItLabel: 'Open Induction Envelope',
        tryItActions: [{ kind: 'click', selector: '[data-pv-mode="induction"]', optional: true }]
      },
      {
        id: 'pvz_6_jump_lean',
        title: 'Jump Directly from Any Theorem to Exact Lean 4 Source Lines',
        body: 'Click the λ icon beside any theorem dropdown to open its exact generated Lean 4 proof in the Code panel and inspect the tactics (`intro`, `cases`, `simp`, `omega`).',
        targetSelector: '#panel-code, #panel-proofs',
        placement: 'left'
      }
    ],
    extraShowcase: [
      {
        id: 'pvz_sc_4',
        caption: 'Toggle between Stacked, Gentzen & Paperproof visual deduction styles',
        targetSelector: '[data-pv-tree-style="gentzen"], #panel-proofs',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '[data-pv-mode="tree"]', optional: true }, { kind: 'click', selector: '[data-pv-tree-style="gentzen"]', optional: true }]
      },
      {
        id: 'pvz_sc_5',
        caption: 'Inspect the Induction Envelope uniting base safety & multi-step reachability',
        targetSelector: '[data-pv-mode="induction"]',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'click', selector: '[data-pv-mode="induction"]', optional: true }]
      }
    ]
  },

  panel_console: {
    learningPresetKey: 'counter',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Resolve any static type, wiring, a11y, or Lean 4 kernel diagnostics in your current app.',
    extraSteps: [
      {
        id: 'pco_4_click_focus',
        title: 'Click Any Diagnostic to Pan & Highlight Its Node',
        body: 'When a warning or error appears in the Console, clicking the row automatically pans the canvas, selects the offending node, and opens its Inspector fields.',
        targetSelector: '#panel-console, #dockBottom',
        placement: 'top',
        liveAppHint: 'Work through Console diagnostics top-to-bottom until the topbar pill turns emerald `Verified (0 err)`.'
      },
      {
        id: 'pco_5_verify_btn',
        title: 'Run Real Kernel Verification Directly from Console',
        body: 'Click Verify right inside the Console toolbar (or λ Prove in the topbar) to stream live Lean 4 compiler progress, timing, and QED status.',
        targetSelector: '#panel-console .console-toolbar, #proveLeanBtn',
        placement: 'top'
      },
      {
        id: 'pco_6_toggle_j',
        title: 'Quickly Toggle the Bottom Console Dock (`⌘J`)',
        body: 'Press `⌘J` (or `Ctrl+J`) anytime to expand or collapse the bottom Verification Console so your canvas stays spacious while coding.',
        targetSelector: '#dockBottom, #verifyStatusPill',
        placement: 'top',
        shortcut: '⌘J / Ctrl+J'
      }
    ],
    extraShowcase: [
      {
        id: 'pco_sc_4',
        caption: 'Monitor solution-wide module verification counts right inside Console output',
        targetSelector: '#panel-console',
        durationMs: 2100
      },
      {
        id: 'pco_sc_5',
        caption: 'Use λ Prove anytime for full cryptographic Lean 4 kernel certification',
        targetSelector: '#proveLeanBtn',
        durationMs: 2000,
        cursorClick: true
      }
    ]
  },

  graph_ir_and_llvm_workbench: {
    learningPresetKey: 'llvm_ir_compiler_workbench',
    estimatedMinutes: 6,
    liveAppHintDefault: 'Audit your current app’s SSA GraphIR soundness and Proof-Carrying LLVM IR emission.',
    extraSteps: [
      {
        id: 'gl_4_llvm_code',
        title: 'Inspect Live Proof-Carrying LLVM IR (`llvm.assume`)',
        body: 'Open the Code panel and switch to `llvm_ir` to inspect SSA basic blocks, verified `llvm.assume` invariants, and ownership/memory-safety annotations emitted directly from your graph.',
        targetSelector: '#panel-code, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'code' }]
      },
      {
        id: 'gl_5_alive2_ct',
        title: 'Alive2 Translation Validation, Constant-Time & eBPF WCET',
        body: 'LeanUI verifies optimization passes (`mem2reg`, `constprop`, `dce`, `simplifycfg`) with Alive2-style refinement checks, detects secret-dependent branches (Constant-Time), and bounds eBPF stack & WCET cycles.',
        targetSelector: '#panel-proofs, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'focus_dock', panel: 'proofs' }]
      },
      {
        id: 'gl_6_download_ll',
        title: 'Export Proof-Carrying `.ll` & Standalone Lean 4 IrToLean Proofs',
        body: 'Download ready-to-compile `.ll` files from the `.lui` Pipeline drawer or Export Wizard, and verify external LLVM IR programs via `IrToLean` to catch UAF, double-free, leaks & div-by-zero.',
        targetSelector: '#exportMenuBtn, #stageLuiSplitBtn',
        placement: 'bottom'
      }
    ],
    extraShowcase: [
      {
        id: 'gl_sc_4',
        caption: 'Inspect generated Proof-Carrying LLVM IR (`llvm.assume`) & CFG blocks in Code Stage',
        targetSelector: '#stageCodeBtn',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'code' }]
      },
      {
        id: 'gl_sc_5',
        caption: 'Verify all GraphIR & LLVM soundness checks cleanly in the Verification Console',
        targetSelector: '#panel-console, #dockBottom',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'console' }]
      }
    ]
  },

  atomic_blocks_and_cow: {
    learningPresetKey: 'atomic_block_factory_studio',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Inspect, clone Copy-on-Write, or extract reusable Sub-Programs inside your current app.',
    extraSteps: [
      {
        id: 'ab_4_subpalette',
        title: 'Contextual Sub-Palettes Inside Drilled Sub-Programs',
        body: 'Whenever you drill inside a complex block (Ribbon, Shader, DCS PID, Rich Text, Data Schema, or ControlTemplate), the Palette automatically adapts to surface that domain’s exact Tier-0 atoms.',
        targetSelector: '#panel-palette, #dockLeft',
        placement: 'right',
        prepareActions: [{ kind: 'focus_dock', panel: 'palette' }]
      },
      {
        id: 'ab_5_diff_reset',
        title: 'Live CoW Structural Diff & 1-Click `↺ Reset Ref`',
        body: 'Cloned blocks track sparse overrides against their immutable frozen prototype—inspect exact node/edge deltas in the Inspector, save reusable variants (`★`), or revert cleanly anytime.',
        targetSelector: '#panel-inspector, #dockLeft',
        placement: 'right',
        prepareActions: [{ kind: 'focus_dock', panel: 'inspector' }]
      },
      {
        id: 'ab_6_proofs',
        title: 'Rule-8 Stratification Verified by `COW001–COW003` & Lean 4',
        body: 'Open Proofs or Console to confirm every atomic and CoW-cloned block passes `lui_all_nodes_atomic_backed` with O(1) prototype memory efficiency.',
        targetSelector: '#panel-proofs, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'focus_dock', panel: 'proofs' }]
      }
    ],
    extraShowcase: [
      {
        id: 'ab_sc_4',
        caption: 'Verify Rule-8 atomic backing & CoW prototype integrity in the Verification Console',
        targetSelector: '#panel-console, #dockBottom',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'console' }]
      },
      {
        id: 'ab_sc_5',
        caption: 'Check formal atomic stratification theorems inside Proofs',
        targetSelector: '#panel-proofs, #dockRight',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'proofs' }]
      }
    ]
  },

  panel_monitor: {
    learningPresetKey: 'tasks',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Record live clicks in your current app’s Preview and scrub through state diffs in Timeline.',
    extraSteps: [
      {
        id: 'pm_4_record',
        title: 'Generate Live Trace Steps via Preview',
        body: 'Interact with buttons or inputs in Preview, then switch back to Timeline—each action appears as a numbered transition with exact before/after field diffs.',
        targetSelector: '#panel-preview, #panel-monitor',
        placement: 'left',
        tryItLabel: 'Switch to Preview to Interact',
        tryItActions: [{ kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'pm_5_filters',
        title: 'Filter Trace by All, Changed Fields, or Invariant Violations',
        body: 'Use the filter chips in Timeline to isolate only state-mutating transitions or jump straight to the first step where an invariant failed.',
        targetSelector: '#panel-monitor, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'focus_dock', panel: 'monitor' }]
      },
      {
        id: 'pm_6_testing_bridge',
        title: 'Turn Recorded Traces into Permanent Regression Tests',
        body: 'Open Views ▾ → Testing Studio to replay recorded traces automatically alongside pixel Visual Diffs and Lean 4 test proofs.',
        targetSelector: '#moreStagesMenuBtn',
        placement: 'bottom',
        tryItLabel: 'Open Testing Studio',
        tryItActions: [{ kind: 'set_stage', mode: 'testing' }]
      }
    ],
    extraShowcase: [
      {
        id: 'pm_sc_4',
        caption: 'Interact in Preview to append deterministic transitions onto the Timeline',
        targetSelector: '#panel-preview, #dockRight',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'pm_sc_5',
        caption: 'Return to Timeline to scrub state diffs or launch Automated Testing Studio',
        targetSelector: '#panel-monitor, #dockRight',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'monitor' }]
      }
    ]
  },

  panel_debug: {
    learningPresetKey: 'counter',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Place breakpoints and expression watches on your current app’s nodes to trace bugs omnidirectionally.',
    extraSteps: [
      {
        id: 'pd_4_ui_inspect',
        title: 'Live UI Element Inspector Bridge',
        body: 'Activate UI Inspect mode to hover any rendered widget in Live Preview and highlight its driving View, Computed, and State nodes on the canvas simultaneously.',
        targetSelector: '#panel-preview, #panel-debug',
        placement: 'left',
        prepareActions: [{ kind: 'focus_dock', panel: 'preview' }, { kind: 'focus_dock', panel: 'debug' }]
      },
      {
        id: 'pd_5_code_sync',
        title: 'Synchronized Stepping into Generated Source Lines',
        body: 'When paused on a node breakpoint, open the Code panel—the Debugger highlights the exact corresponding line in Lean 4, TypeScript, or LLVM IR.',
        targetSelector: '#panel-code, #dockRight',
        placement: 'left',
        prepareActions: [{ kind: 'focus_dock', panel: 'code' }]
      },
      {
        id: 'pd_6_snapshot_bug',
        title: 'Capture Paused Debugger Sessions as Shareable Snapshots',
        body: 'Press `Alt+Shift+K` while paused at a breakpoint to freeze breakpoints, watches, and live runtime state into a portable `.leanui-state.json` reproducer.',
        targetSelector: '#ideStateBtn',
        placement: 'bottom',
        shortcut: 'Alt+Shift+K'
      }
    ],
    extraShowcase: [
      {
        id: 'pd_sc_4',
        caption: 'Inspect synchronized node-to-code highlights inside the Code panel while stepping',
        targetSelector: '#panel-code, #dockRight',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'code' }]
      },
      {
        id: 'pd_sc_5',
        caption: 'Capture paused debug sessions anytime via 💾 States (Alt+Shift+K)',
        targetSelector: '#ideStateBtn',
        durationMs: 1900,
        cursorClick: true
      }
    ]
  },

  stage_testing: {
    learningPresetKey: 'e2e_ecommerce_checkout_testing',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Run automated trace assertions, visual diffs & Universal E2E generation on your active app.',
    extraSteps: [
      {
        id: 'st_4_visual_diff',
        title: '4-Mode Pixel Visual Raster Diff (Side-by-Side / Heatmap / Swipe)',
        body: 'Switch to the Visual Diff tab inside Testing Studio to compare baseline vs current UI renders using Side-by-Side, Heatmap, interactive Swipe slider, or Overlay diffing.',
        targetSelector: '#testingStudioStage',
        placement: 'bottom'
      },
      {
        id: 'st_5_e2e_gen',
        title: 'Universal E2E Generator (Playwright · Selenium · Appium)',
        body: 'Open Universal E2E or Generator to emit runnable cross-platform E2E tests and CI pipelines aligned across Web, Mobile, Desktop, and TUI targets.',
        targetSelector: '#testingStudioStage',
        placement: 'bottom'
      },
      {
        id: 'st_6_lean_test_proofs',
        title: 'Lean 4 Test Proofs & JUnit/SARIF Export',
        body: 'Audit formal Lean 4 test obligations in the Lean Proofs tab and export machine-readable JUnit XML or SARIF reports directly for GitHub Actions.',
        targetSelector: '#testingStudioStage',
        placement: 'top'
      }
    ],
    extraShowcase: [
      {
        id: 'st_sc_4',
        caption: 'Inspect deterministic pixel Visual Diffs & UI/Logic Tree Diffs side-by-side',
        targetSelector: '#testingStudioStage',
        durationMs: 2200
      },
      {
        id: 'st_sc_5',
        caption: 'Export JUnit/SARIF reports or return to Graph Mode (Alt+1) to fix any regression',
        targetSelector: '#stageGraphBtn',
        durationMs: 1900,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  stage_scratchpad: {
    useMultiModuleSandbox: true,
    estimatedMinutes: 4,
    liveAppHintDefault: 'Pin components from your current Solution onto Scratchpad cards to test edge-case fixtures live.',
    extraSteps: [
      {
        id: 'sr_4_scenarios',
        title: 'Apply Boundary Fixtures & Stress Generators',
        body: 'Assign distinct initial state fixtures (empty list, max count, long localized strings, error alerts) to separate cards so you can inspect every edge case at once.',
        targetSelector: '#scratchpadStage',
        placement: 'bottom'
      },
      {
        id: 'sr_5_assertions',
        title: 'Run Live Card Assertions & Compare Snapshots',
        body: 'Attach quick assertions to Scratchpad scenarios and run them interactively to confirm UI labels and computed outputs match expectations.',
        targetSelector: '#scratchpadStage',
        placement: 'bottom'
      },
      {
        id: 'sr_6_multi_boards',
        title: 'Organize Multiple Named Scratchpad Boards per Solution',
        body: 'Create separate Scratchpad boards (e.g., "Design Kit States", "Checkout Edge Cases")—all boards and card runtime states save with your Solution & IDE State.',
        targetSelector: '#scratchpadStage, #ideStateBtn',
        placement: 'top'
      }
    ],
    extraShowcase: [
      {
        id: 'sr_sc_4',
        caption: 'Test boundary fixtures, transforms & preview-to-preview wiring interactively',
        targetSelector: '#scratchpadStage',
        durationMs: 2200
      },
      {
        id: 'sr_sc_5',
        caption: 'Return to Graph Mode anytime via Alt+1—Scratchpad boards stay saved in your Solution',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  panel_terminal: {
    learningPresetKey: 'lui_language_compiler_studio',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Run `leanui` CLI checks, `.lui` compiler commands, or inspect VFS files for your active Solution.',
    extraSteps: [
      {
        id: 'pt_4_profiles',
        title: 'Multi-Tab Terminal Profiles (Shell · Lean · CodeGen · Test)',
        body: 'Open multiple terminal tabs or split panes side-by-side so you can run `leanui verify` in one pane while inspecting `.lui` or generated output files in another.',
        targetSelector: '#panel-terminal, #dockBottom',
        placement: 'top'
      },
      {
        id: 'pt_5_lui_cli',
        title: 'Compile & Check `.lui` Files Directly from the Shell',
        body: 'Use `leanui lang check` or `leanui lang compile` inside the shell to run the exact same compiler and 8 soundness proofs used by external CI pipelines.',
        targetSelector: '#panel-terminal',
        placement: 'top'
      },
      {
        id: 'pt_6_persist',
        title: 'Terminal Tabs, Split Panes & History Auto-Save',
        body: 'Your open terminal sessions, split panes, VFS drawer visibility, and command history persist automatically inside your IDE State across reloads.',
        targetSelector: '#panel-terminal, #ideStateBtn',
        placement: 'top'
      }
    ],
    extraShowcase: [
      {
        id: 'pt_sc_4',
        caption: 'Open multiple shell profiles or split terminal panes inside the Bottom Dock',
        targetSelector: '#panel-terminal',
        durationMs: 2100
      },
      {
        id: 'pt_sc_5',
        caption: 'Switch seamlessly between Terminal, Console, and Debugger tabs',
        targetSelector: '#dockBottomTabs, #panel-console',
        durationMs: 2000,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'console' }]
      }
    ]
  },

  stage_spatial_canvas: {
    useMultiModuleSandbox: true,
    estimatedMinutes: 5,
    liveAppHintDefault: 'Arrange and review your current Solution’s modules spatially on an infinite board.',
    extraSteps: [
      {
        id: 'spc_4_wizard',
        title: 'Run the Solution-Aware Spatial Canvas Wizard',
        body: 'Launch the Canvas Wizard to analyze all projects in your Solution, select explicit modules or auto-sync newly created screens non-destructively.',
        targetSelector: '#spatialCanvasStage',
        placement: 'bottom'
      },
      {
        id: 'spc_5_drop_explorer',
        title: 'Drag Modules Directly from Solution Explorer',
        body: 'Open Solution Explorer in the Left Dock and drag any module straight onto the Spatial Canvas to drop a live card at your exact cursor position.',
        targetSelector: '#panel-explorer, #spatialCanvasStage',
        placement: 'right',
        prepareActions: [{ kind: 'focus_dock', panel: 'explorer' }]
      },
      {
        id: 'spc_6_camera_persist',
        title: 'Persistent Spatial Camera, Minimap & Snap Grid',
        body: 'Pan, zoom, and toggle filters or minimap—your exact Spatial Canvas camera and focused card are saved automatically across page reloads.',
        targetSelector: '#spatialCanvasStage',
        placement: 'top'
      }
    ],
    extraShowcase: [
      {
        id: 'spc_sc_4',
        caption: 'Open Solution Explorer alongside Spatial Canvas to drag-and-drop module cards',
        targetSelector: '#panel-explorer, #dockLeft',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'explorer' }]
      },
      {
        id: 'spc_sc_5',
        caption: 'Return cleanly to Graph Mode anytime via Alt+1—Spatial Canvas camera auto-saves',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  stage_appflow: {
    useMultiModuleSandbox: true,
    estimatedMinutes: 4,
    liveAppHintDefault: 'Audit cross-module links, reachability & macro ports across your active Solution.',
    extraSteps: [
      {
        id: 'af_4_heatmaps',
        title: 'Toggle Architecture Heatmaps & Dependency Density',
        body: 'Use App Flow display options to highlight high-fan-in shared services, verification health across projects, and navigation hub screens.',
        targetSelector: '#appFlowStage',
        placement: 'bottom'
      },
      {
        id: 'af_5_explode_bridge',
        title: 'Transition Directly from App Flow to Solution 3D Explode',
        body: 'Switching from App Flow to 3D Explode automatically opens the full Solution-wide 3D architectural stack so you can inspect cross-module layering.',
        targetSelector: '#moreStagesMenuBtn',
        placement: 'bottom',
        tryItLabel: 'Inspect in 3D Explode',
        tryItActions: [{ kind: 'set_stage', mode: 'explode' }]
      },
      {
        id: 'af_6_diagram',
        title: 'Export Crisp Architecture Diagrams (SVG / PNG / PDF)',
        body: 'Use Export ▾ → Export Diagram to save clean Light or Dark vector architecture maps directly from App Flow.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom',
        prepareActions: [{ kind: 'set_stage', mode: 'appflow' }]
      }
    ],
    extraShowcase: [
      {
        id: 'af_sc_4',
        caption: 'Transition straight from App Flow into Solution-wide 3D Exploded Layers',
        targetSelector: '#explodeStage, #moreStagesMenuBtn',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'explode' }]
      },
      {
        id: 'af_sc_5',
        caption: 'Return cleanly to Graph Mode anytime via Alt+1',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  stage_explode: {
    learningPresetKey: 'counter',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Audit architectural separation of State, Logic, Proofs & UI layers in your current app.',
    extraSteps: [
      {
        id: 'ex_4_layers_check',
        title: 'Verify Clean Separation of Concerns Visually',
        body: 'Confirm at a glance that UI View nodes sit strictly on the Presentation plane, Actions mediate every State mutation, and Invariants guard the ViewModel plane.',
        targetSelector: '#explodeStage',
        placement: 'bottom'
      },
      {
        id: 'ex_5_scope',
        title: 'Switch Between Active Module & Full Solution Scope',
        body: 'Toggle Module vs Solution scope to compare internal layering of a single screen against the macro architecture of your whole workspace.',
        targetSelector: '#explodeStage',
        placement: 'bottom'
      },
      {
        id: 'ex_6_orbit_link',
        title: 'Jump Seamlessly to 360° 3D Orbit View',
        body: 'Want full free-camera rotation and live animated execution traces? Switch to Views ▾ → 🧊 3D Orbit.',
        targetSelector: '#moreStagesMenuBtn',
        placement: 'bottom',
        tryItLabel: 'Switch to 3D Orbit',
        tryItActions: [{ kind: 'set_stage', mode: 'orbit3d' }]
      }
    ],
    extraShowcase: [
      {
        id: 'ex_sc_4',
        caption: 'Switch cleanly into 360° Interactive 3D Orbit View for free camera inspection',
        targetSelector: '#orbit3dStage, #moreStagesMenuBtn',
        durationMs: 2200,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'orbit3d' }]
      },
      {
        id: 'ex_sc_5',
        caption: 'Return to Graph Mode anytime via Alt+1',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  stage_orbit3d: {
    learningPresetKey: 'counter',
    estimatedMinutes: 4,
    liveAppHintDefault: 'Explore your current app’s live causal execution paths in 360° 3D space.',
    extraSteps: [
      {
        id: 'o3_4_viewcube',
        title: 'Snap Orthographic & Isometric Views with the ViewCube',
        body: 'Click any face, edge, or corner of the interactive 3D ViewCube to animate smoothly to Top, Front, Right, or Iso CAD projections.',
        targetSelector: '#orbit3dStage',
        placement: 'bottom'
      },
      {
        id: 'o3_5_live_preview',
        title: 'Drive 3D Trace Animations from Live Preview',
        body: 'Keep the Right Preview dock open while in 3D Orbit—clicking buttons in Preview fires live illuminated pulses through your 3D graph!',
        targetSelector: '#panel-preview, #orbit3dStage',
        placement: 'left',
        prepareActions: [{ kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'o3_6_reset_trace',
        title: 'Reset Trace & Theme Parity',
        body: 'Click ↺ Reset inside 3D Orbit to reset the runtime stack back to `initState`, and toggle Light/Dark theme to match your presentation style.',
        targetSelector: '#orbit3dStage, #themeToggleBtn',
        placement: 'bottom'
      }
    ],
    extraShowcase: [
      {
        id: 'o3_sc_4',
        caption: 'Keep Live Preview open alongside 3D Orbit to watch real actions illuminate 3D wires',
        targetSelector: '#panel-preview, #dockRight',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'preview' }]
      },
      {
        id: 'o3_sc_5',
        caption: 'Return cleanly to Graph Mode anytime via Alt+1',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  stage_multi: {
    useMultiModuleSandbox: true,
    estimatedMinutes: 4,
    liveAppHintDefault: 'Pin and compare up to 4 live screens from your active Solution side-by-side.',
    extraSteps: [
      {
        id: 'mv_4_interact',
        title: 'Interact with Every Pinned Module Independently',
        body: 'Every column in Multi-View runs its own live UI preview and ViewModel state—test buttons and compare reactive updates side-by-side without switching tabs.',
        targetSelector: '#multiViewStage',
        placement: 'bottom'
      },
      {
        id: 'mv_5_sets',
        title: 'Quick-Pin Connected Screens or Entire Folders',
        body: 'Use the Multi-View toolbar to pin all screens connected to the active module or every module inside a specific Solution folder in one click.',
        targetSelector: '#multiViewStage',
        placement: 'bottom'
      },
      {
        id: 'mv_6_persist',
        title: 'Persistent Multi-View Layout Across Reloads',
        body: 'Your pinned modules, 2/3/4 column count, and Split/UI/VM display mode automatically persist in IDE State across page reloads.',
        targetSelector: '#multiViewStage, #ideStateBtn',
        placement: 'top'
      }
    ],
    extraShowcase: [
      {
        id: 'mv_sc_4',
        caption: 'Interact with each live column independently to audit UI & ViewModel consistency',
        targetSelector: '#multiViewStage',
        durationMs: 2200
      },
      {
        id: 'mv_sc_5',
        caption: 'Return cleanly to Graph Mode anytime via Alt+1',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  stage_stages: {
    useMultiModuleSandbox: true,
    estimatedMinutes: 4,
    liveAppHintDefault: 'Track verification readiness & project dependencies across your entire active Solution.',
    extraSteps: [
      {
        id: 'ws_4_toggle',
        title: 'Switch Between Dependency DAG & Pipeline Columns',
        body: 'Toggle Graph vs Stages layout to view either project dependency arrows or structured verification pipeline columns.',
        targetSelector: '#workflowStage',
        placement: 'bottom'
      },
      {
        id: 'ws_5_verify_all',
        title: 'Batch-Verify Every Project in Your Solution',
        body: 'Run incremental solution-wide verification to ensure zero regressions across UI, Domain, Services, and Test projects before shipping.',
        targetSelector: '#workflowStage, #verifyStatusPill',
        placement: 'bottom'
      },
      {
        id: 'ws_6_open_mod',
        title: 'Click Any Module Card to Jump Directly Into Editing',
        body: 'Click any module inside Stages to open its tab in the Graph Canvas immediately and inspect its nodes, proofs, or generated code.',
        targetSelector: '#workflowStage, #docTabsBar',
        placement: 'top'
      }
    ],
    extraShowcase: [
      {
        id: 'ws_sc_4',
        caption: 'Switch between Dependency Graph and Stage Columns to monitor readiness',
        targetSelector: '#workflowStage',
        durationMs: 2200
      },
      {
        id: 'ws_sc_5',
        caption: 'Return cleanly to Graph Mode anytime via Alt+1',
        targetSelector: '#stageGraphBtn',
        durationMs: 1800,
        cursorClick: true,
        actions: [{ kind: 'set_stage', mode: 'graph' }]
      }
    ]
  },

  panel_scm: {
    learningPresetKey: 'counter',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Review live graph diffs, stage hunks, commit milestones & sync your current app with Git.',
    extraSteps: [
      {
        id: 'pscm_4_overlay',
        title: 'Live Added / Modified / Removed Canvas Diff Overlays',
        body: 'Toggle the Diff Overlay to paint semantic green/amber/red ghost highlights directly on your Graph Canvas and Vector Design Artboard—ignoring harmless coordinate shifts.',
        targetSelector: '#panel-scm, #canvasViewport',
        placement: 'right'
      },
      {
        id: 'pscm_5_patch',
        title: 'Export Unified `.patch` Diffs Across 5 Code Targets',
        body: 'Open the 4-Tab Visual Diff Workbench to compare HEAD vs Working Tree across Graph, Nodes/Props, 5-Target Generated Code (with `.patch` export), and Proof Regressions.',
        targetSelector: '#panel-scm, #exportMenuBtn',
        placement: 'right'
      },
      {
        id: 'pscm_6_folder_git',
        title: 'Bridge Directly to Your Local Git Repository',
        body: 'Use Export ▾ → Save / Sync Local Folder to write clean `.leanui.json` files to disk and pull external Git changes right back into Studio.',
        targetSelector: '#exportMenuBtn',
        placement: 'bottom'
      }
    ],
    extraShowcase: [
      {
        id: 'pscm_sc_4',
        caption: 'Click the topbar branch pill (`main`) anytime to jump straight to Source Control',
        targetSelector: '#vcsBranchBtn, #panel-scm',
        durationMs: 2100,
        cursorClick: true
      },
      {
        id: 'pscm_sc_5',
        caption: 'Sync bidirectionally with local Git folders or open Visual Graph Diff from Export ▾',
        targetSelector: '#exportMenuBtn',
        durationMs: 2000,
        cursorClick: true
      }
    ]
  },

  panel_mcp: {
    learningPresetKey: 'counter',
    estimatedMinutes: 5,
    liveAppHintDefault: 'Collaborate with the context-aware Studio Agent to build, fix, or verify tasks in your current app.',
    extraSteps: [
      {
        id: 'pmcp_4_slash',
        title: 'Deterministic Slash Commands (`/verify`, `/fix`, `/prove`, `/diff`)',
        body: 'Type `/` inside the Agent prompt to trigger deterministic tool-backed workflows that read your live `AgentContextEnvelope` and return verifiable ChangeSets.',
        targetSelector: '#panel-mcp, #dockRight',
        placement: 'left',
        liveAppHint: 'Try `/verify` or `/fix` on your current app to diagnose and patch failing invariants safely.'
      },
      {
        id: 'pmcp_5_review',
        title: 'Review Every AI Proposal Visually Before Accepting',
        body: 'Agent proposals highlight changed nodes directly on your canvas and open in Visual Diff—accept all hunks, accept selectively, commit a VCS checkpoint, or reject cleanly.',
        targetSelector: '#panel-mcp, #canvasViewport',
        placement: 'left'
      },
      {
        id: 'pmcp_6_external',
        title: 'Connect External Agents via `@leanui/mcp-server`',
        body: 'External AI assistants (Antigravity, Claude, Cursor) connect to the exact same typed MCP tools—verifying graphs, compiling `.lui`, running Lean 4 proofs, and inspecting diffs.',
        targetSelector: '#panel-mcp',
        placement: 'left'
      }
    ],
    extraShowcase: [
      {
        id: 'pmcp_sc_4',
        caption: 'Use `/` slash commands or ⌘I inline bar for quiet, context-aware Agent assistance',
        targetSelector: '#panel-mcp',
        durationMs: 2200
      },
      {
        id: 'pmcp_sc_5',
        caption: 'Inspect Agent ChangeSets alongside Source Control (Changes) for full reversibility',
        targetSelector: '#panel-scm, #dockLeft',
        durationMs: 2100,
        cursorClick: true,
        actions: [{ kind: 'focus_dock', panel: 'scm' }]
      }
    ]
  }
};
