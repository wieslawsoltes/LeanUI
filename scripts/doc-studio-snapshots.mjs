/**
 * Granular Studio IDE Snapshots Generator (Entire App, All 15 Individual Panels,
 * Agentic Inline ⌘I Bar, 4-Tab Visual Diff Workbench, and All 7 Stage Modes —
 * every snapshot annotated with explicit Click / Drag / Shortcut interaction overlays,
 * generated in both Light and Dark themes automatically on every build & deploy).
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { clonePreset, createDefaultSolution } from '../packages/core/dist/index.js';
import { renderDiagramSvg, simulateSampleTimeline } from '../packages/codegen/dist/index.js';

export function generateStudioGranularSnapshots(diagramsDir) {
  let count = 0;
  const writePair = (id, graph, opts) => {
    for (const theme of ['light', 'dark']) {
      const res = renderDiagramSvg(graph, {
        ...opts,
        theme,
        background: opts.background ?? (opts.mode === 'studio_app' || opts.mode === 'panel' ? 'solid' : 'grid')
      });
      const filename = theme === 'dark' ? `${id}-dark.svg` : `${id}.svg`;
      writeFileSync(join(diagramsDir, filename), res.svg, 'utf8');
      count++;
    }
  };

  const sln = createDefaultSolution();
  const counter = clonePreset('counter');
  const form = clonePreset('form');
  const tasks = clonePreset('tasks');
  const design = clonePreset('design_system');
  const counterFrames = simulateSampleTimeline(counter, 4);

  const counterLiveExec = {
    stateCapture: 'current',
    runtimeState: { count: 3, maxLimit: 10 },
    selectedNodeIds: ['st_count'],
    executionNodeIds: ['v_btn_inc', 'act_inc', 'st_count', 'inv_bounds', 'v_text_count'],
    executionStepOrder: { v_btn_inc: 1, act_inc: 2, st_count: 3, inv_bounds: 4, v_text_count: 5 }
  };

  // =========================================================================
  // A. ENTIRE STUDIO APP SNAPSHOTS (4 full-workspace workflows)
  // =========================================================================
  writePair('studio-app-overview', counter, {
    mode: 'studio_app',
    studioStageMode: 'graph',
    activeLeftPanel: 'palette',
    activeRightPanel: 'preview',
    activeBottomPanel: 'console',
    solution: sln,
    ...counterLiveExec,
    title: 'LeanUI Studio — Entire IDE Workspace & Core Interactions',
    subtitle: 'Top Toolbar · Left Palette & Split Inspector · Center Live Stage · Right Preview & Timeline · Bottom Console',
    verificationSummary: '✓ Lean 4 Proved (0 err)',
    interactions: [
      {
        badge: '1',
        kind: 'drag',
        title: 'Drag Node from Palette onto Canvas',
        description: 'Drag any of 208 node kinds (with unified 16×16 stroke icons) onto open canvas or onto a wire to split.',
        x: 0.09,
        y: 0.25,
        toX: 0.36,
        toY: 0.36,
        relative: true,
        color: '#475569'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Edit Properties & Sizing in Inspector',
        description: 'Select any node to edit Lean 4 types, formulas (ƒ), breakpoints (BP), and W/H or Auto-Size.',
        x: 0.1,
        y: 0.72,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Run Real Lean 4 Compiler (λ Prove)',
        description: 'Click λ Prove (or press Cmd/Ctrl+Shift+P) to formally prove every invariant & action theorem.',
        x: 0.75,
        y: 0.028,
        relative: true,
        shortcut: 'λ Prove',
        color: '#059669'
      },
      {
        badge: '4',
        kind: 'click',
        title: 'Interact with Live Preview App',
        description: 'Click buttons, type inputs, or pick elements (⌖ Inspect) — every dispatch traces live on the graph.',
        x: 0.87,
        y: 0.28,
        relative: true,
        color: '#0ea5e9'
      },
      {
        badge: '5',
        kind: 'drag',
        title: 'Scrub State & Invariant Timeline',
        description: 'Drag the scrubber or click any step row to time-travel both the Live Preview and Canvas badges.',
        x: 0.81,
        y: 0.695,
        toX: 0.94,
        toY: 0.695,
        relative: true,
        color: '#d97706'
      },
      {
        badge: '6',
        kind: 'click',
        title: 'Jump to Diagnostics in Console',
        description: 'Switch WASM / Native Lake or click any Console row to pan & highlight the exact offending node.',
        x: 0.44,
        y: 0.9,
        relative: true,
        color: '#e11d48'
      }
    ]
  });

  writePair('studio-app-debug-session', counter, {
    mode: 'studio_app',
    studioStageMode: 'graph',
    activeLeftPanel: 'inspector',
    activeRightPanel: 'preview',
    activeBottomPanel: 'debug',
    highlightZone: 'bottom',
    solution: sln,
    ...counterLiveExec,
    timelineFrames: counterFrames,
    title: 'Entire Studio App — Live Debugging, Step Order (#1–#5) & Time-Travel',
    subtitle: 'Dispatch an Action in Live Preview → Pause on Breakpoint → Inspect #1–#5 Causal Chain & Scrub Timeline',
    verificationSummary: '⏸ Paused · Step #2',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Trigger Action in Live Preview',
        description: 'Clicking + Increment dispatches Action.Increment and lights up touched nodes with #1..#5 pills.',
        x: 0.88,
        y: 0.26,
        relative: true,
        color: '#0ea5e9'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Step / Resume in Omnidirectional Debugger',
        description: 'Use Resume (F8), Step (F10), or Break on Violation in the Bottom Dock Debugger.',
        x: 0.3,
        y: 0.86,
        relative: true,
        shortcut: 'F8 / F10',
        color: '#d97706'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Toggle Node Breakpoint (BP)',
        description: 'Toggle ● BP in the Inspector (or node header) to pause execution before any reducer mutates state.',
        x: 0.05,
        y: 0.17,
        relative: true,
        color: '#e11d48'
      }
    ]
  });

  writePair('studio-app-3d-orbit', counter, {
    mode: 'studio_app',
    studioStageMode: 'orbit3d',
    activeLeftPanel: 'explorer',
    activeRightPanel: 'proofs',
    activeBottomPanel: 'console',
    highlightZone: 'center',
    solution: sln,
    timelineFrames: counterFrames,
    title: 'Entire Studio App — 3D Orbit Timeline & Formal Proof Visualizer',
    subtitle: 'Left: Solution Explorer · Center: 3D Isometric State Stack · Right: Proof Matrix + Timeline',
    verificationSummary: '✓ 4/4 Frames Proved',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Switch Stage Mode to 🧊 3D Orbit',
        description: 'Click 🧊 Orbit in the Center Stage bar to stack every historical state frame along 3D Z-depth.',
        x: 0.56,
        y: 0.075,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'drag',
        title: 'Orbit 360° & Inspect Z-Depth Layers',
        description: 'Drag the canvas or 3DFORBIT ring to rotate freely, or click any frame layer to inspect its state.',
        x: 0.42,
        y: 0.42,
        toX: 0.58,
        toY: 0.34,
        relative: true,
        color: '#7c3aed'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Inspect Formal Proof Obligations',
        description: 'Right Dock Proofs tab shows all inductive theorems (QED) alongside live Timeline diffs.',
        x: 0.88,
        y: 0.24,
        relative: true,
        color: '#059669'
      }
    ]
  });

  writePair('studio-app-docking-split', design, {
    mode: 'studio_app',
    studioStageMode: 'graph',
    activeLeftPanel: 'palette',
    activeRightPanel: 'mcp',
    activeBottomPanel: 'console',
    highlightZone: 'right',
    solution: sln,
    title: 'Entire Studio App — Docking IDE Zones, Split Panes & AI Agent Panel',
    subtitle: 'Drag any panel tab to re-dock, split vertically/horizontally, or pop out as a floating window',
    verificationSummary: '✓ 15 Dockable Panels',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Switch Workspace Layout Presets',
        description: 'Choose IDE Default, Graph Focus, Design & UI, or Proofs & Code from the Topbar layout picker.',
        x: 0.56,
        y: 0.028,
        relative: true,
        color: '#25589c'
      },
      {
        badge: '2',
        kind: 'drag',
        title: 'Drag Any Tab to Split or Float',
        description: 'Grab a panel tab and drop on a dock edge to split, or drop on open canvas to float it freely.',
        x: 0.82,
        y: 0.075,
        toX: 0.68,
        toY: 0.22,
        relative: true,
        color: '#475569'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Focus Any of 15 Panels via Layout / Panels Menu',
        description: 'Open Palette, Solution, Inspector, Changes (SCM), Preview, Agent (67 MCP), Timeline, Proofs, or Debugger.',
        x: 0.61,
        y: 0.028,
        relative: true,
        color: '#1f7a4c'
      }
    ]
  });

  // =========================================================================
  // A2. BIDIRECTIONAL AGENTIC IDE (⌘I), SOURCE CONTROL (#panel-scm) & VISUAL DIFF WORKBENCH
  // =========================================================================
  writePair('studio-agentic-inline-bar', counter, {
    mode: 'studio_app',
    studioStageMode: 'graph',
    activeLeftPanel: 'palette',
    activeRightPanel: 'mcp',
    activeBottomPanel: 'console',
    showInlineAgentBar: true,
    solution: sln,
    ...counterLiveExec,
    title: 'Bidirectional Agentic IDE (Rule 11) — Floating ⌘I Bar, Live Context Envelope & Reviewable ChangeSets',
    subtitle: 'Bottom-to-Top Context Chips + Local Slash Commands (/fix /prove /design /review) + Reversible Proposal Preview',
    verificationSummary: '✓ 67 MCP · ACP v2',
    interactions: [
      {
        badge: '1',
        kind: 'shortcut',
        title: 'Summon Floating Inline Agent Bar Anywhere',
        description: 'Press Cmd/Ctrl+I (or click ⌘I in the Topbar) without permanently consuming canvas or dock space.',
        x: 0.34,
        y: 0.028,
        relative: true,
        shortcut: '⌘I',
        color: '#25589c'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Toggleable Live Context Chips',
        description: 'Control exact selection, error diagnostics, and Git branch telemetry sent in AgentContextEnvelope.',
        x: 0.44,
        y: 0.135,
        relative: true,
        color: '#0f766e'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Non-Destructive Accept / Visual Diff / Reject',
        description: 'Every agent edit previews as a reversible AgentChangeSet — accept all, cherry-pick hunks, or reject.',
        x: 0.61,
        y: 0.255,
        relative: true,
        color: '#1f7a4c'
      },
      {
        badge: '4',
        kind: 'callout',
        title: 'Permanent Slim Context Strip in Agent Workbench',
        description: 'Right Dock Agent panel stays synced live with module, selection, diagnostics, branch & 67 MCP tools.',
        x: 0.88,
        y: 0.14,
        relative: true,
        color: '#a16207'
      }
    ]
  });

  writePair('panel-scm', counter, {
    mode: 'panel',
    panelId: 'scm',
    solution: sln,
    title: 'Panel #15 · Source Control, Revision DAG & Local Git Bridge (Ctrl+Shift+G)',
    subtitle: 'Branching · 3-Way Semantic Merge · Agent Commit Drafting · Per-Hunk Node/Wire Staging · Local Git Bridge',
    verificationSummary: '✓ Git Connected',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Branch Switcher, Canvas Overlay & Visual Diff',
        description: 'Switch/create branches, paint Added/Modified/Ghost diffs live on canvas, or open the 4-Tab Diff Workbench.',
        x: 0.87,
        y: 0.14,
        relative: true,
        color: '#25589c'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Agent Conventional Commit Drafting & Verify Guard',
        description: 'Synthesize proof:/feat:/fix: messages from semantic hunks and block commits if static verification fails.',
        x: 0.12,
        y: 0.36,
        relative: true,
        color: '#1f7a4c'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Per-Node & Per-Wire Hunk Staging (+ / Diff)',
        description: 'Stage, unstage, discard, or inspect individual node and wire hunks between HEAD, Staged, and Working Tree.',
        x: 0.86,
        y: 0.56,
        relative: true,
        color: '#a16207'
      }
    ]
  });

  writePair('studio-visual-diff-workbench', counter, {
    mode: 'studio_app',
    studioStageMode: 'graph',
    activeLeftPanel: 'scm',
    activeRightPanel: 'preview',
    activeBottomPanel: 'console',
    showVisualDiffWorkbench: true,
    solution: sln,
    ...counterLiveExec,
    title: '4-Tab Visual Diff Workbench — Spatial Graph Diff, Property Hunks & 5-Target Generated Code .patch',
    subtitle: 'Compare HEAD, Staged, Branches, Commits, Agent Proposals or Presets across Graph, Nodes, Code (5 Targets) & Proofs',
    verificationSummary: '✓ +1 ~2 −1 Hunks',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Compare Any Two Revisions or Agent Proposals',
        description: 'Pick Base and Target from HEAD, Staged, Working Tree, Branches, Commits, Agent Proposals, or 48 Presets.',
        x: 0.37,
        y: 0.105,
        relative: true,
        color: '#25589c'
      },
      {
        badge: '2',
        kind: 'callout',
        title: 'Spatial Graph Diff (Emerald / Amber / Red Ghost)',
        description: 'Inspect Added nodes, Modified expressions, and Removed Ghost nodes at exact coordinates; click to focus.',
        x: 0.31,
        y: 0.36,
        relative: true,
        color: '#1f7a4c'
      },
      {
        badge: '3',
        kind: 'click',
        title: '5-Target Generated Code LCS Diff & Unified .patch',
        description: 'Diff Lean 4, HTML, React TSX, Uno C#, and FerroUI Rust side-by-side or unified, and Copy/Download .patch.',
        x: 0.72,
        y: 0.32,
        relative: true,
        color: '#a16207'
      }
    ]
  });

  // =========================================================================
  // B. ALL 14 SELECTED PANEL SNAPSHOTS (Granular Panel + Interaction Guides)
  // =========================================================================
  writePair('panel-topbar', counter, {
    mode: 'panel',
    panelId: 'topbar',
    solution: sln,
    title: 'Top IDE Toolbar & Stage Mode Switcher — Interactive Controls',
    subtitle: 'Title · Presets · + Node · Templates · ⌘K · Auto-Layout · Panels · Export · λ Prove · Docs · AAA · Density · Theme',
    verificationSummary: '✓ Global Controls',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Preset Picker & + Node Quick Menu',
        description: 'Switch between 13 verified presets or click + Node / Templates to insert building blocks.',
        x: 0.34,
        y: 0.33,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'shortcut',
        title: 'Universal Command & 1,000+ Module Search',
        description: 'Press Cmd/Ctrl+K to jump to any node, module, layout, or verification command instantly.',
        x: 0.46,
        y: 0.33,
        relative: true,
        shortcut: '⌘K',
        color: '#d97706'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Export Diagrams, Code & Solutions',
        description: 'Open Export to save SVG/PNG/PDF diagrams, Lean 4, HTML, React TSX, or sync a local Git folder.',
        x: 0.8,
        y: 0.33,
        relative: true,
        color: '#7c3aed'
      },
      {
        badge: '4',
        kind: 'click',
        title: 'λ Prove, AAA Contrast, Density & Theme',
        description: 'Run the real Lean 4 compiler, toggle WCAG AAA high-contrast, Compact/Touch density, or Light/Dark.',
        x: 0.9,
        y: 0.33,
        relative: true,
        color: '#059669'
      },
      {
        badge: '5',
        kind: 'click',
        title: 'Switch Across All 7 Stage Modes + Split',
        description: 'Toggle Graph, Flow, Explode, 3D Orbit, Multi, Proto, Stages, or Split without losing state.',
        x: 0.65,
        y: 0.72,
        relative: true,
        color: '#0ea5e9'
      }
    ]
  });

  writePair('panel-explorer', counter, {
    mode: 'panel',
    panelId: 'explorer',
    solution: sln,
    title: '⊞ Solution Explorer Panel — Multi-Project Navigation & CRUD',
    subtitle: 'Organize Projects, Folders, Screens, ViewModels & Control Templates with Live Verification Status',
    verificationSummary: '✓ Solution Tree',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Filter Modules Across Large Solutions',
        description: 'Type in the filter box to narrow solutions scaling to 1,000+ modules by name, project, or kind.',
        x: 0.35,
        y: 0.16,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Add New Module (+ Module)',
        description: 'Create a new Screen, ViewModel, Shared Logic, or Control Template inside any project folder.',
        x: 0.88,
        y: 0.16,
        relative: true,
        color: '#059669'
      },
      {
        badge: '3',
        kind: 'double_click',
        title: 'Click or Double-Click Module to Open Tab',
        description: 'Opens the module in the Center Stage tab bar while preserving unsaved edits across all tabs.',
        x: 0.45,
        y: 0.34,
        relative: true,
        color: '#7c3aed'
      },
      {
        badge: '4',
        kind: 'callout',
        title: 'Solution-Wide Proof & Folder Sync Status',
        description: 'Footer tracks verified module counts across all projects and local Git folder synchronization.',
        x: 0.5,
        y: 0.89,
        relative: true,
        color: '#0ea5e9'
      }
    ]
  });

  writePair('panel-palette', counter, {
    mode: 'panel',
    panelId: 'palette',
    title: '◈ Node Palette Panel — 69 Node Kinds, Wire Splitting & Templates',
    subtitle: 'Search, Click to Insert, Drag onto Canvas, or Drop Directly onto Any Wire to Split & Auto-Connect',
    verificationSummary: '✓ 69 Node Kinds',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Instant Fuzzy Filter Across All 69 Kinds',
        description: 'Filter by name or category (State, Action, Invariant, Data Source, ListView, Style, Preview).',
        x: 0.35,
        y: 0.16,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Insert Multi-Node Blueprints (Templates)',
        description: 'Open Templates dialog to drop pre-wired patterns (CRUD Form, Auth Guard, KPI Dashboard, FSM).',
        x: 0.89,
        y: 0.16,
        relative: true,
        color: '#d97706'
      },
      {
        badge: '3',
        kind: 'drag',
        title: 'Drag Node onto Canvas or onto an Existing Wire',
        description: 'Dragging onto open canvas places the node; dropping onto a wire splits and auto-wires its ports!',
        x: 0.32,
        y: 0.38,
        toX: 0.82,
        toY: 0.42,
        relative: true,
        color: '#7c3aed'
      },
      {
        badge: '4',
        kind: 'click',
        title: 'Add Live App Preview or WCAG Style Nodes',
        description: 'Click any item once to insert it cleanly at the center of the current canvas viewport.',
        x: 0.38,
        y: 0.66,
        relative: true,
        color: '#059669'
      }
    ]
  });

  writePair('panel-inspector', counter, {
    mode: 'panel',
    panelId: 'inspector',
    selectedNodeIds: ['inv_bounds'],
    title: '⚙ Property Inspector Panel — Formulas, Sizing, Breakpoints & Wires',
    subtitle: 'Full Context Editor for Any Selected Node (Types, Expressions, ƒ Logic UI, W/H Sizing, Device Presets)',
    verificationSummary: '✓ Live Context Edit',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Toggle Breakpoint (● BP) & Node Sizing',
        description: 'Set a debugger breakpoint, inspect live W×H dimensions, click Auto-Size, or lock aspect ratio.',
        x: 0.25,
        y: 0.27,
        relative: true,
        color: '#e11d48'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Open Visual Logic & Formula Builder (ƒ Logic UI)',
        description: 'Build Lean 4 guards, arithmetic, and state transitions visually without memorizing syntax.',
        x: 0.86,
        y: 0.45,
        relative: true,
        color: '#7c3aed'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Apply Device Viewport Presets & Fit All',
        description: 'Resize Live Preview nodes to Mobile (375px), Tablet (768px), Desktop (1024px), or Auto-Size All.',
        x: 0.42,
        y: 0.63,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '4',
        kind: 'click',
        title: 'Inspect or Disconnect Connected Wires',
        description: 'View every incoming and outgoing port connection; click × to cleanly remove a single wire.',
        x: 0.88,
        y: 0.78,
        relative: true,
        color: '#d97706'
      }
    ]
  });

  writePair('panel-preview', form, {
    mode: 'panel',
    panelId: 'preview',
    stateCapture: 'current',
    runtimeState: { username: 'lean_dev', accepted: true, submitted: false },
    title: '▶ Live Preview Panel — Interactive Runtime, Device Frames & UI Picker',
    subtitle: 'Test Real Inputs & Buttons Live · Switch Desk/Tab/Mob · Pick Any Rendered Element Back to Its Graph Node',
    verificationSummary: '✓ Live Reactive UI',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Switch Viewport Width (Desk · Tab · Mob)',
        description: 'Preview responsive layout behavior across Desktop, Tablet, and Mobile breakpoints instantaneously.',
        x: 0.67,
        y: 0.16,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Activate Bidirectional UI Element Picker (⌖ Inspect)',
        description: 'Click ⌖ Inspect, then click any rendered button, input, or badge to jump straight to its graph node.',
        x: 0.82,
        y: 0.16,
        relative: true,
        color: '#7c3aed'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Interact Directly with Rendered Controls',
        description: 'Typing or clicking dispatches real MVU actions, updates Timeline history, and checks every invariant.',
        x: 0.45,
        y: 0.56,
        relative: true,
        color: '#059669'
      },
      {
        badge: '4',
        kind: 'click',
        title: 'Jump Across Connected Solution Screens',
        description: 'Click any connected screen chip in the footer to test multi-screen navigation live.',
        x: 0.35,
        y: 0.9,
        relative: true,
        color: '#0ea5e9'
      }
    ]
  });

  writePair('panel-monitor', counter, {
    mode: 'panel',
    panelId: 'monitor',
    timelineFrames: counterFrames,
    title: '⏱ State & Invariant Timeline Panel — Time-Travel, Fork & Test Export',
    subtitle: 'Deterministic MVU Execution Recorder · Scrub Any Step · Fork Alternate Branches · Generate Playwright Tests',
    verificationSummary: '✓ 4/4 Steps Verified',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Transport Controls (⏮ ◀ ▶ ⏭), Reset & Fork',
        description: 'Play/step through history, Reset to initState, or Fork a new branch from any historical step.',
        x: 0.28,
        y: 0.22,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Export Runnable Regression Tests (✓ Export Test)',
        description: 'Generate ready-to-run Node.js or Playwright E2E regression tests directly from recorded steps.',
        x: 0.84,
        y: 0.22,
        relative: true,
        color: '#059669'
      },
      {
        badge: '3',
        kind: 'drag',
        title: 'Drag Timeline Scrubber to Time-Travel',
        description: 'Scrubbing rewinds both Live Preview state and Canvas #1..#N execution badges in real time.',
        x: 0.32,
        y: 0.3,
        toX: 0.78,
        toY: 0.3,
        relative: true,
        color: '#7c3aed'
      },
      {
        badge: '4',
        kind: 'click',
        title: 'Click Any Trace Row to Inspect State Diff',
        description: 'Filter All / Changed / Violations and inspect exact before→after field mutations + invariant truth.',
        x: 0.45,
        y: 0.64,
        relative: true,
        color: '#d97706'
      }
    ]
  });

  writePair('panel-debug', counter, {
    mode: 'panel',
    panelId: 'debug',
    ...counterLiveExec,
    title: '⌖ Omnidirectional Debugger Panel — Breakpoints, Stepping & Watches',
    subtitle: 'Pause Before Any State Mutation · Step Through #1→#N Causal Nodes · Break Automatically on Invariant Violation',
    verificationSummary: '⏸ Debugger Active',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Resume (F8), Step (F10), or Reset Session',
        description: 'Step node-by-node through the reactive execution pipeline from UI click to state & invariant check.',
        x: 0.22,
        y: 0.16,
        relative: true,
        shortcut: 'F8 / F10',
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Enable Break on Invariant Violation',
        description: 'Automatically freezes the runtime the exact moment any formal invariant evaluates to false.',
        x: 0.75,
        y: 0.16,
        relative: true,
        color: '#e11d48'
      },
      {
        badge: '3',
        kind: 'callout',
        title: 'Inspect Paused Execution Chain (#1 → #4)',
        description: 'Shows the exact node execution order currently highlighted on the canvas with non-overlapping pills.',
        x: 0.45,
        y: 0.32,
        relative: true,
        color: '#d97706'
      },
      {
        badge: '4',
        kind: 'click',
        title: 'Manage Conditional Breakpoints & Live Watches',
        description: 'Click any breakpoint to jump to its node, or monitor real-time evaluated state expressions.',
        x: 0.48,
        y: 0.68,
        relative: true,
        color: '#059669'
      }
    ]
  });

  writePair('panel-proofs', counter, {
    mode: 'panel',
    panelId: 'proofs',
    title: '✓ Formal Proofs & 5-Mode Proof Visualizer Panel',
    subtitle: 'Switch Between Obligation Matrix, Dependency Graph, Tactic Tree, Counterexample Trace & Lean AST',
    verificationSummary: '✓ 0 sorry · QED',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Switch Across All 5 Proof Visualization Modes',
        description: 'Inspect Matrix, Dep Graph, Tactic Tree, Counterexample Trace, or Lean 4 AST in one click.',
        x: 0.42,
        y: 0.16,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'callout',
        title: 'Live Zero-Sorry Verification Summary',
        description: 'Confirms every initial-state, inductive action preservation, and custom theorem is proved.',
        x: 0.5,
        y: 0.28,
        relative: true,
        color: '#059669'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Click Any Theorem Row to Highlight Its Graph Nodes',
        description: 'Highlights the exact State, Action, and Invariant nodes participating in that theorem proof.',
        x: 0.45,
        y: 0.52,
        relative: true,
        color: '#7c3aed'
      }
    ]
  });

  writePair('panel-lean', counter, {
    mode: 'panel',
    panelId: 'lean',
    title: 'λ Lean 4 Specification Panel — Live Generated Formal Code',
    subtitle: 'Every Visual Edit Updates Real Lean 4 Types, Reducers & Theorems Live with Bidirectional Source Maps',
    verificationSummary: '✓ Valid Lean 4',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Copy or Download Standalone .lean Spec',
        description: 'Export the exact verified Lean 4 source file for local Lake builds or CI theorem pipelines.',
        x: 0.85,
        y: 0.17,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Bidirectional Line-to-Node Source Mapping',
        description: 'Click any structure field, action branch, or theorem line to highlight the owning canvas node.',
        x: 0.42,
        y: 0.52,
        relative: true,
        color: '#059669'
      }
    ]
  });

  writePair('panel-html', counter, {
    mode: 'panel',
    panelId: 'html',
    title: '◇ Standalone HTML CodeGen Panel — Zero-Dependency Web Output',
    subtitle: 'Compiles Your Verified Graph into a Single Self-Contained HTML5 + CSS + JS File Ready to Ship',
    verificationSummary: '✓ Zero-Dep HTML5',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Copy or Download Self-Contained .html App',
        description: 'Runs offline in any browser with zero build step, preserving exact verified transitions & styles.',
        x: 0.85,
        y: 0.17,
        relative: true,
        color: '#0ea5e9'
      },
      {
        badge: '2',
        kind: 'callout',
        title: 'Inspect Generated DOM, CSS Tokens & MVU Reducer',
        description: 'Every node and WCAG style token compiles deterministically with HTML/script escaping built in.',
        x: 0.44,
        y: 0.55,
        relative: true,
        color: '#2563eb'
      }
    ]
  });

  writePair('panel-tsx', counter, {
    mode: 'panel',
    panelId: 'tsx',
    title: '⚛ React TSX CodeGen Panel — Typed Hooks & Reducer Component',
    subtitle: 'Produces Clean TypeScript Interfaces, Pure deriveEnv(), checkInvariants(), reducer() & React JSX',
    verificationSummary: '✓ Strict TypeScript',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Copy or Download Production .tsx Component',
        description: 'Drop straight into Vite, Next.js, or Remix projects with 100% strict TypeScript state types.',
        x: 0.85,
        y: 0.17,
        relative: true,
        color: '#d97706'
      },
      {
        badge: '2',
        kind: 'callout',
        title: 'Verified Reducer & Invariant Check Functions',
        description: 'Exports pure reducer(state, action) matching the proved Lean 4 transition semantics 1:1.',
        x: 0.44,
        y: 0.54,
        relative: true,
        color: '#7c3aed'
      }
    ]
  });

  writePair('panel-console', counter, {
    mode: 'panel',
    panelId: 'console',
    title: '▤ Verification Console Panel — WASM / Native Lake & Clickable Diagnostics',
    subtitle: 'Switch Proof Engine · Verify Entire Multi-Project Solution · Click Any Error to Focus the Exact Node',
    verificationSummary: '✓ 0 err · 0 warn',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Choose Verification Engine (WASM Browser vs Native Lake)',
        description: 'Run zero-install Lean 4 right in the browser or connect to local lean-server for native Lake builds.',
        x: 0.12,
        y: 0.29,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Verify Entire Multi-Project Solution',
        description: 'Checks all modules, cross-module refs, WCAG contrast ratios, and Lean 4 invariants at once.',
        x: 0.31,
        y: 0.29,
        relative: true,
        color: '#059669'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Click Any Diagnostic Row to Pan & Select Node',
        description: 'Instantly centers the offending node, selects it in Inspector, and shows actionable Auto-Fix hints.',
        x: 0.48,
        y: 0.62,
        relative: true,
        color: '#e11d48'
      }
    ]
  });

  writePair('panel-mcp', counter, {
    mode: 'panel',
    panelId: 'mcp',
    title: '🤖 AI Agent, 16-Widget GenUI & MCP/ACP v2 Panel',
    subtitle: 'Built-In Architect, Gemini, Codex, Claude & ACP v2 · Slash Commands · Approval Policies · 54 MCP Tools',
    verificationSummary: '✓ 54 MCP Tools',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Select AI Provider, Approval Mode & 54-Tool MCP Inspector',
        description: 'Choose Built-In, Gemini, Codex, Claude, Local CLI, or ACP v2 with Read-Only / Ask / Auto policies.',
        x: 0.32,
        y: 0.16,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Interact with Rich GenUI Cards Inline',
        description: 'Click Apply to Graph, Inspect Diff, or test Live Preview / Proof Matrix cards directly in chat.',
        x: 0.34,
        y: 0.56,
        relative: true,
        color: '#059669'
      },
      {
        badge: '3',
        kind: 'shortcut',
        title: 'Compose with /commands and @module Mentions',
        description: 'Type /build, /verify, /fix, or @BoundedCounter to give the agent exact graph context.',
        x: 0.42,
        y: 0.87,
        relative: true,
        shortcut: '/ · @',
        color: '#7c3aed'
      }
    ]
  });

  writePair('panel-export-dialog', counter, {
    mode: 'panel',
    panelId: 'export_dialog',
    ...counterLiveExec,
    title: '🖼 Export Visual Diagram Dialog — SVG · PNG · PDF (Stage, Full App & Panels)',
    subtitle: 'Export Clean Spec, Current Live State, Timeline Storybooks, Entire Studio IDE, or Any Selected Panel',
    verificationSummary: '✓ SVG · PNG · PDF',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Choose Output Format (SVG / PNG / PDF)',
        description: 'Export crisp vector SVG, 1×–3× HiDPI Retina PNG, or multi-page PDF decks & timeline books.',
        x: 0.14,
        y: 0.22,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Pick Stage Mode, Entire Studio App, or Any Panel',
        description: 'Capture 2D Graph, Explode, 3D Orbit, Entire IDE Workspace, or any of the 14 individual Studio panels.',
        x: 0.16,
        y: 0.35,
        relative: true,
        color: '#7c3aed'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Toggle Clean / Current / Timeline & Help Annotations',
        description: 'Include live runtime pills, #1..#N debug step badges, and auto-generated numbered help callouts.',
        x: 0.16,
        y: 0.55,
        relative: true,
        color: '#d97706'
      },
      {
        badge: '4',
        kind: 'click',
        title: 'Copy SVG/PNG to Clipboard or Download File',
        description: 'Live vector preview updates immediately on every option change before saving or copying.',
        x: 0.84,
        y: 0.88,
        relative: true,
        color: '#059669'
      }
    ]
  });

  // =========================================================================
  // C. ALL 7 GRANULAR STAGE MODE INTERACTION SNAPSHOTS
  // =========================================================================
  writePair('mode-graph-interactions', counter, {
    mode: 'graph',
    ...counterLiveExec,
    showResizeHandles: true,
    title: 'Stage Mode 1 · ◈ 2D Graph — Wiring, Wire-Split, Resizing & Tracing',
    subtitle: 'Every Canvas Gesture: Port Drag, Drag-onto-Wire Split, 8-Handle Resize, Non-Overlapping #Step Badges & Pan/Zoom',
    verificationSummary: '✓ ◈ Graph Mode',
    interactions: [
      {
        badge: '1',
        kind: 'drag',
        title: 'Drag Output Port → Input Port to Wire',
        description: 'Type-checked ports glow green on valid drop targets and reject mismatched Lean 4 types.',
        x: 0.25,
        y: 0.32,
        toX: 0.44,
        toY: 0.36,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'double_click',
        title: 'Double-Click Any Wire to Insert Waypoint',
        description: 'Creates a clean Reroute node (or drop a Palette node onto a wire to auto-splice it in-place).',
        x: 0.58,
        y: 0.44,
        relative: true,
        color: '#7c3aed'
      },
      {
        badge: '3',
        kind: 'drag',
        title: 'Drag Any of 8 Resize Handles (Zero Badge Overlap)',
        description: 'Corner & edge handles resize nodes with magnetic smart guides while #1..#5 step badges stay clear.',
        x: 0.23,
        y: 0.22,
        toX: 0.16,
        toY: 0.22,
        relative: true,
        color: '#059669'
      },
      {
        badge: '4',
        kind: 'shortcut',
        title: 'Space+Drag to Pan · Wheel to Zoom · Shift+Click Multi-Select',
        description: 'Zooming smoothly switches LOD 0 / 1 / 2 detail levels while keeping labels and badges readable.',
        x: 0.72,
        y: 0.82,
        relative: true,
        shortcut: 'Space+Drag',
        color: '#d97706'
      }
    ]
  });

  writePair('mode-appflow-interactions', counter, {
    mode: 'appflow',
    solution: sln,
    title: 'Stage Mode 2 · ⬡ Macro App Flow — Cross-Module Architecture Wiring',
    subtitle: 'View All Projects & Modules as Cards · Drag Navigate / State Sync / Event Links · Double-Click to Open',
    verificationSummary: '✓ ⬡ Flow Mode',
    interactions: [
      {
        badge: '1',
        kind: 'drag',
        title: 'Drag Cross-Module Workflow Links',
        description: 'Connect modules via navigate (cyan), state_sync (blue), event (amber), or data_query (green) edges.',
        x: 0.28,
        y: 0.35,
        toX: 0.52,
        toY: 0.35,
        relative: true,
        color: '#0ea5e9'
      },
      {
        badge: '2',
        kind: 'double_click',
        title: 'Double-Click Any Module Card to Edit Its Graph',
        description: 'Jumps straight into ◈ Graph Mode for that module while keeping the App Flow layout intact.',
        x: 0.18,
        y: 0.56,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '3',
        kind: 'callout',
        title: 'Live Per-Module Verification Badges',
        description: 'Every card displays live node/state/proof counts and green ✓ Verified status across the solution.',
        x: 0.68,
        y: 0.62,
        relative: true,
        color: '#059669'
      }
    ]
  });

  writePair('mode-explode-interactions', counter, {
    mode: 'explode',
    title: 'Stage Mode 3 · ❖ CAD Explode — Front-Based 4-Plane Layer Inspection',
    subtitle: 'Separate L0 State/Proofs · L1 Logic · L2 Design · L3 Live UI in 3D · Drag Orbit · Click Any Layer to Focus',
    verificationSummary: '✓ ❖ Explode Mode',
    interactions: [
      {
        badge: '1',
        kind: 'drag',
        title: 'Drag Canvas to Orbit 3D Exploded Planes',
        description: 'Front-based camera keeps L0–L3 planes naturally aligned; drag freely or adjust Z-explosion spacing.',
        x: 0.28,
        y: 0.45,
        toX: 0.45,
        toY: 0.36,
        relative: true,
        color: '#7c3aed'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Click Any Exploded Plane to Inspect Its Nodes',
        description: 'Clicking L0 State, L1 Logic, L2 Design, or L3 UI selects its nodes and highlights vertical wiring beams.',
        x: 0.56,
        y: 0.52,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '3',
        kind: 'click',
        title: 'Click ViewCube Faces (FRONT · TOP · RIGHT · ISO)',
        description: 'Snap instantaneously to orthographic Front/Top/Right views or Isometric 3D alignment.',
        x: 0.91,
        y: 0.22,
        relative: true,
        color: '#059669'
      }
    ]
  });

  writePair('mode-orbit3d-interactions', counter, {
    mode: 'orbit3d',
    timelineFrames: counterFrames,
    title: 'Stage Mode 4 · 🧊 3D Orbit — Time-Travel State Stack & 3DFORBIT Arcball',
    subtitle: 'Every Recorded Action Becomes a 3D Layer · Drag 3DFORBIT Ring · Click Any Frame Slice to Rewind State',
    verificationSummary: '✓ 🧊 3D Orbit Mode',
    interactions: [
      {
        badge: '1',
        kind: 'drag',
        title: 'Drag 3DFORBIT Arcball for Unlimited 360° Rotation',
        description: 'Smoothly rotate pitch & yaw around the stacked state planes without gimbal lock.',
        x: 0.34,
        y: 0.46,
        toX: 0.54,
        toY: 0.34,
        relative: true,
        color: '#7c3aed'
      },
      {
        badge: '2',
        kind: 'click',
        title: 'Click Any Z-Depth Frame to Jump Timeline State',
        description: 'Selects that historical step across Timeline, Live Preview, and Invariant Proof badges simultaneously.',
        x: 0.62,
        y: 0.5,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '3',
        kind: 'callout',
        title: 'Trace Action & State-Diff Arcs Between Frames',
        description: 'Color-coded arcs connect each action dispatch to the exact fields mutated in the next frame.',
        x: 0.44,
        y: 0.7,
        relative: true,
        color: '#059669'
      }
    ]
  });

  writePair('mode-multi-interactions', counter, {
    mode: 'multi',
    solution: sln,
    title: 'Stage Mode 5 · ⊞ Multi-View — Simultaneous Live Views & ViewModels',
    subtitle: 'Pin Multiple Screens Side-by-Side · Click Controls in One View to Watch Synchronized State Updates',
    verificationSummary: '✓ ⊞ Multi Mode',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Interact with Screen 1 Live Controls',
        description: 'Every button click or form edit runs live inside each pinned multi-view card.',
        x: 0.25,
        y: 0.44,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'callout',
        title: 'Observe Real-Time Cross-Screen State Sync',
        description: 'Shared ViewModels and state_sync links propagate updates instantaneously to sibling screens.',
        x: 0.72,
        y: 0.44,
        relative: true,
        color: '#059669'
      }
    ]
  });

  writePair('mode-prototype-interactions', counter, {
    mode: 'prototype',
    solution: sln,
    title: 'Stage Mode 6 · ▶ Interactive Prototype — Click-Through Multi-Screen Flow',
    subtitle: 'Test End-to-End Navigation Hotspots · Verify Screen Transitions · Export Standalone Prototype HTML',
    verificationSummary: '✓ ▶ Proto Mode',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Click Navigation Hotspot to Advance Screen Flow',
        description: 'Follows wired navigate links from Screen 1 → Screen 2 → Screen 3 with full live state preservation.',
        x: 0.22,
        y: 0.56,
        relative: true,
        color: '#0ea5e9'
      },
      {
        badge: '2',
        kind: 'callout',
        title: 'Export Connected Prototype HTML for Stakeholders',
        description: 'Use Export → Export Connected Prototype (.html) to share a zero-dependency clickable prototype.',
        x: 0.76,
        y: 0.56,
        relative: true,
        color: '#059669'
      }
    ]
  });

  writePair('mode-stages-split-interactions', tasks, {
    mode: 'stages',
    solution: sln,
    title: 'Stage Mode 7 · ◫ Solution Stages & ⊞ Split Dual-Pane Editing',
    subtitle: 'Audit All Modules Grouped by Architecture Stage · Click ⊞ Split to Edit Graph & View Side-by-Side',
    verificationSummary: '✓ ◫ Stages & Split',
    interactions: [
      {
        badge: '1',
        kind: 'click',
        title: 'Filter & Inspect Modules by Stage & Project',
        description: 'Quickly spot unverified modules, missing proofs, or disconnected workflow links across projects.',
        x: 0.3,
        y: 0.36,
        relative: true,
        color: '#2563eb'
      },
      {
        badge: '2',
        kind: 'double_click',
        title: 'Double-Click Any Card or Toggle ⊞ Split',
        description: 'Open the module directly or pair Graph + Live Preview / Dual Modules in synchronized Split mode.',
        x: 0.68,
        y: 0.62,
        relative: true,
        color: '#7c3aed'
      }
    ]
  });

  // =========================================================================
  // D. NEW NAVIGATION, DOCKING & TABBED VIEWS SHOWCASE PRESETS
  // =========================================================================
  const workspaceIde = clonePreset('workspace_ide');
  writePair('sample-workspace-ide', workspaceIde, {
    mode: 'graph',
    stateCapture: 'clean',
    title: 'Showcase Preset · Docking IDE & Tabbed Workbench (WorkspaceIDE)',
    subtitle: 'command_bar + dock_layout + 4 dock_pane zones + closable/addable tab_view (cards) + 3 tab_pages · Lean 4 Proved',
    verificationSummary: '✓ Lean 4 Proved (0 err)',
    annotations: [
      { badge: '1', nodeId: 'vw_cmdbar', title: 'Command Bar (command_bar)', description: 'Top workspace toolbar with live search query binding & Run Build / Prove commands.', color: '#2563eb' },
      { badge: '2', nodeId: 'vw_dock', title: 'Docking Workspace (dock_layout)', description: 'Multi-zone IDE shell slotting left, center, right, and bottom dock_pane nodes.', color: '#6366f1' },
      { badge: '3', nodeId: 'vw_tabs', title: 'Tabbed Document View (tab_view)', description: 'Cards-variant tabbed container with closable/addable tabs bound to activeTab <= 2.', color: '#14b8a6' }
    ]
  });

  const navDash = clonePreset('nav_dashboard');
  writePair('sample-nav-dashboard', navDash, {
    mode: 'graph',
    stateCapture: 'clean',
    title: 'Showcase Preset · Navigation Rail & Tabbed Analytics Portal',
    subtitle: 'Collapsible nav_rail sidebar + command_bar + pills tab_view + 3 tab_pages + WCAG AAA StyleToken · Lean 4 Proved',
    verificationSummary: '✓ Lean 4 Proved (0 err)',
    annotations: [
      { badge: '1', nodeId: 'vw_rail', title: 'Collapsible Navigation Rail (nav_rail)', description: 'Icon+badge sidebar bound to activeSection & railCollapsed with collapsible toggle.', color: '#0ea5e9' },
      { badge: '2', nodeId: 'vw_tabs', title: 'Pill Tabbed View (tab_view + tab_page)', description: 'Switches Overview, Telemetry (Slider), and Alerts pages with reactive state.', color: '#14b8a6' },
      { badge: '3', nodeId: 'inv_thresh', title: 'Formal Safety Invariants', description: 'Lean 4 proves alertThreshold <= 100 and activeUsers <= 500 across every action.', color: '#059669' }
    ]
  });

  return count;
}
