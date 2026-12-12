/**
 * Rule 12: Core Types for LeanUI Interactive Guided Visual Tutorials,
 * Contextual Feature Help & Automated Interactive Showcases.
 */
import type { PresetKey } from '../types.js';

export type TutorialWorkspaceMode = 'sandbox' | 'live';

export const RULE_12_MIN_GUIDED_STEPS = 6;
export const RULE_12_MIN_SHOWCASE_BEATS = 5;

export type TutorialCategory =
  | 'basics'
  | 'workspace'
  | 'design'
  | 'language_codegen'
  | 'verification'
  | 'debugging_testing'
  | 'architecture_ai'
  | 'build_from_scratch'
  | 'sample_projects';

export type TutorialDifficulty = 'beginner' | 'intermediate' | 'advanced';

export type TutorialStageModeId =
  | 'graph'
  | 'design_split'
  | 'design'
  | 'lui_split'
  | 'lui_code'
  | 'vector'
  | 'vector_split'
  | 'raster'
  | 'raster_split'
  | 'cad'
  | 'cad_split'
  | 'pdf'
  | 'pdf_split'
  | 'markdown'
  | 'markdown_split'
  | 'excel'
  | 'excel_split'
  | 'html'
  | 'html_split'
  | 'visio'
  | 'visio_split'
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
  | 'scm'
  | 'navigate'
  | 'profiler';

export const REQUIRED_TUTORIAL_STAGE_MODES: readonly TutorialStageModeId[] = [
  'graph',
  'design_split',
  'design',
  'lui_split',
  'lui_code',
  'vector',
  'vector_split',
  'raster',
  'raster_split',
  'cad',
  'cad_split',
  'pdf',
  'pdf_split',
  'markdown',
  'markdown_split',
  'excel',
  'excel_split',
  'html',
  'html_split',
  'visio',
  'visio_split',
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
  'scm',
  'navigate',
  'profiler'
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
  },
  {
    id: 'build_from_scratch',
    label: '8. Build Full Solutions From Scratch',
    shortLabel: 'From Scratch',
    description: 'Complex end-to-end guided workshops building complete verified solutions step-by-step from blank canvas',
    order: 8
  },
  {
    id: 'sample_projects',
    label: '9. All 66 Sample Project Breakdowns',
    shortLabel: '66 Samples',
    description: 'Interactive from-scratch build walkthroughs & automated showcases for every verified LeanUI sample (Why, How & What)',
    order: 9
  }
] as const;

export type BuildPresetPhase = 'blank' | 'state' | 'logic' | 'invariants' | 'views' | 'complete';

export type TutorialAction =
  | { kind: 'set_stage'; mode: TutorialStageModeId }
  | { kind: 'focus_dock'; panel: TutorialDockPanelId }
  | { kind: 'click'; selector: string; optional?: boolean }
  | { kind: 'select_node'; index?: number }
  | { kind: 'load_preset'; presetKey: string }
  | { kind: 'create_blank_solution'; name: string }
  | { kind: 'build_preset_phase'; presetKey: PresetKey; phase: BuildPresetPhase }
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
  /** Structured pedagogical breakdown: What you build/observe, Why it matters, How LeanUI executes/proves it. */
  what?: string;
  why?: string;
  how?: string;
  /** CSS selector (or comma-separated fallback list) for the live spotlight cutout. */
  targetSelector: string;
  placement?: 'auto' | 'top' | 'bottom' | 'left' | 'right';
  tip?: string;
  /** Tailored task-solving advice displayed when running in Live Workspace Assist mode on the user's own app. */
  liveAppHint?: string;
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
  /** Curated verified sample loaded automatically when practicing in Learning Sandbox Mode. */
  learningPresetKey?: PresetKey;
  /** If true, Learning Sandbox loads a clean default multi-module Enterprise Suite solution instead of a single preset. */
  useMultiModuleSandbox?: boolean;
  /** If true, Learning Sandbox starts from a clean blank solution and builds step-by-step from scratch. */
  startsFromBlankSandbox?: boolean;
  /** If this module documents a specific built-in sample preset, records its exact PresetKey for CI verification. */
  samplePresetKey?: PresetKey;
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
    | 'MISSING_SAMPLE_PROJECT'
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
  coveredSampleKeys: PresetKey[];
  missingSampleKeys: PresetKey[];
  violations: Rule12Violation[];
}

export interface TutorialProgressSnapshot {
  completedIds: string[];
  lastOpenedModuleId: string | null;
  showcaseSpeed: number;
  workspaceMode: TutorialWorkspaceMode;
}
