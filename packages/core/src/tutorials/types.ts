/**
 * Rule 12: Core Types for LeanUI Interactive Guided Visual Tutorials,
 * Contextual Feature Help & Automated Interactive Showcases.
 */

export type TutorialCategory =
  | 'basics'
  | 'workspace'
  | 'design'
  | 'language_codegen'
  | 'verification'
  | 'debugging_testing'
  | 'architecture_ai';

export type TutorialDifficulty = 'beginner' | 'intermediate' | 'advanced';

export type TutorialStageModeId =
  | 'graph'
  | 'design_split'
  | 'design'
  | 'lui_split'
  | 'lui_code'
  | 'code'
  | 'spatial_canvas'
  | 'appflow'
  | 'explode'
  | 'orbit3d'
  | 'multi'
  | 'scratchpad'
  | 'testing'
  | 'prototype'
  | 'stages';

export type TutorialDockPanelId =
  | 'explorer'
  | 'palette'
  | 'inspector'
  | 'preview'
  | 'code'
  | 'monitor'
  | 'debug'
  | 'proofs'
  | 'console'
  | 'terminal'
  | 'mcp'
  | 'scm';

export const REQUIRED_TUTORIAL_STAGE_MODES: readonly TutorialStageModeId[] = [
  'graph',
  'design_split',
  'design',
  'lui_split',
  'lui_code',
  'code',
  'spatial_canvas',
  'appflow',
  'explode',
  'orbit3d',
  'multi',
  'scratchpad',
  'testing',
  'prototype',
  'stages'
] as const;

export const REQUIRED_TUTORIAL_DOCK_PANELS: readonly TutorialDockPanelId[] = [
  'explorer',
  'palette',
  'inspector',
  'preview',
  'code',
  'monitor',
  'debug',
  'proofs',
  'console',
  'terminal',
  'mcp',
  'scm'
] as const;

export interface TutorialCategoryMeta {
  id: TutorialCategory;
  label: string;
  shortLabel: string;
  description: string;
  order: number;
}

export const TUTORIAL_CATEGORIES: readonly TutorialCategoryMeta[] = [
  {
    id: 'basics',
    label: '1. Basics & First Steps',
    shortLabel: 'Basics',
    description: 'Core workspace layout, node graph editing, palette, wiring & property inspection',
    order: 1
  },
  {
    id: 'workspace',
    label: '2. Workspace, Layouts & States',
    shortLabel: 'Workspace',
    description: 'Solution Explorer, 66 samples, dock splits, IDE State snapshots & shortcuts',
    order: 2
  },
  {
    id: 'design',
    label: '3. Visual Design & Prototyping',
    shortLabel: 'Design',
    description: 'WYSIWYG Vector Designer, Graph|Design split, Multi-Preview, Prototypes & Figma/Sketch',
    order: 3
  },
  {
    id: 'language_codegen',
    label: '4. .lui Language & 45-Target CodeGen',
    shortLabel: '.lui & Code',
    description: 'Bidirectional .lui editor, LSP 3.17, Live Code panel, Code Document view & Export Wizard',
    order: 4
  },
  {
    id: 'verification',
    label: '5. Formal Proofs, Math & LLVM IR',
    shortLabel: 'Verification',
    description: 'Math notation, Proof Trees, Lean 4 WASM kernel, GraphIR, LLVM IrToLean & Rule 8 atomics',
    order: 5
  },
  {
    id: 'debugging_testing',
    label: '6. Simulation, Debugging & Testing',
    shortLabel: 'Debug & Test',
    description: 'Time-travel Timeline, Omnidirectional Debugger, Automated Testing Studio, Scratchpad & Terminal',
    order: 6
  },
  {
    id: 'architecture_ai',
    label: '7. Spatial 3D, VCS & Agentic AI',
    shortLabel: 'Spatial & AI',
    description: 'Infinite Spatial Canvas, App Flow, 3D Explode/Orbit, Multi-View, Stages, Git VCS & MCP Agents',
    order: 7
  }
] as const;

export type TutorialAction =
  | { kind: 'set_stage'; mode: TutorialStageModeId }
  | { kind: 'focus_dock'; panel: TutorialDockPanelId }
  | { kind: 'click'; selector: string; optional?: boolean }
  | { kind: 'select_node'; index?: number }
  | { kind: 'load_preset'; presetKey: string }
  | {
      kind: 'open_dialog';
      dialog: 'ide_states' | 'samples' | 'export_wizard' | 'design_interop' | 'shortcuts' | 'command_palette';
    }
  | { kind: 'close_dialogs' }
  | { kind: 'pulse'; selector: string }
  | { kind: 'wait'; ms: number };

export interface TutorialStep {
  id: string;
  title: string;
  body: string;
  /** CSS selector (or comma-separated fallback list) for the live spotlight cutout. */
  targetSelector: string;
  placement?: 'auto' | 'top' | 'bottom' | 'left' | 'right';
  tip?: string;
  shortcut?: string;
  /** Declarative actions run automatically when entering this step so the target is visible. */
  prepareActions?: TutorialAction[];
  /** Optional interactive button inside the coachmark so the user can test the action live. */
  tryItLabel?: string;
  tryItActions?: TutorialAction[];
}

export interface ShowcaseBeat {
  id: string;
  caption: string;
  subcaption?: string;
  targetSelector: string;
  durationMs: number;
  actions?: TutorialAction[];
  /** When true, animates the showcase pointer gliding to targetSelector with a click ripple. */
  cursorClick?: boolean;
}

export interface FeatureHelpConcept {
  term: string;
  detail: string;
}

export interface FeatureHelpShortcut {
  keys: string;
  action: string;
}

export interface FeatureHelpSpec {
  summary: string;
  whenToUse: string;
  keyConcepts: FeatureHelpConcept[];
  shortcuts: FeatureHelpShortcut[];
  proTips: string[];
  /** Relative path under `./docs/` (e.g., `02-graph-editor-and-nodes.html`). */
  docsPath: string;
  relatedFeatureIds?: string[];
}

export interface FeatureTutorialModule {
  id: string;
  title: string;
  shortTitle: string;
  tagline: string;
  category: TutorialCategory;
  difficulty: TutorialDifficulty;
  estimatedMinutes: number;
  order: number;
  /** Optional primary stage modes covered by this tutorial module. */
  stageModes?: TutorialStageModeId[];
  /** Optional primary dock panels covered by this tutorial module. */
  dockPanels?: TutorialDockPanelId[];
  tags: string[];
  steps: TutorialStep[];
  help: FeatureHelpSpec;
  showcase: ShowcaseBeat[];
}

export interface Rule12Violation {
  moduleId: string;
  code:
    | 'MISSING_STAGE_MODE'
    | 'MISSING_DOCK_PANEL'
    | 'TOO_FEW_STEPS'
    | 'INVALID_STEP'
    | 'INCOMPLETE_HELP'
    | 'TOO_FEW_SHOWCASE_BEATS'
    | 'INVALID_SHOWCASE_BEAT'
    | 'BROKEN_RELATED_ID';
  message: string;
}

export interface Rule12CoverageAuditResult {
  ok: boolean;
  totalModules: number;
  totalSteps: number;
  totalShowcaseBeats: number;
  coveredStageModes: TutorialStageModeId[];
  missingStageModes: TutorialStageModeId[];
  coveredDockPanels: TutorialDockPanelId[];
  missingDockPanels: TutorialDockPanelId[];
  violations: Rule12Violation[];
}

export interface TutorialProgressSnapshot {
  completedIds: string[];
  lastOpenedModuleId: string | null;
  showcaseSpeed: number;
}
