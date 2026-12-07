import { PRESET_LIST } from '../presets/index.js';
import type { PresetDefinition, PresetKey } from '../types.js';
import type { FeatureTutorialModule, TutorialDifficulty } from './types.js';

function summarizeNames(names: string[], fallback: string): string {
  if (names.length === 0) return fallback;
  const shown = names.slice(0, 4).map((n) => `\`${n}\``).join(', ');
  return names.length > 4 ? `${shown} (+${names.length - 4} more)` : shown;
}

function inferSampleDomain(preset: PresetDefinition): {
  domain: string;
  difficulty: TutorialDifficulty;
  docsPath: string;
  stageHighlight: 'design_split' | 'lui_split' | 'testing' | 'code';
  tags: string[];
} {
  const k = preset.key;
  if (k.includes('llvm') || k.includes('ir_to_lean') || k.includes('graph_ir')) {
    return {
      domain: 'LLVM IR & SSA GraphIR Verification',
      difficulty: 'advanced',
      docsPath: 'guide-sota-llvm-ir-proofs-and-codegen.html',
      stageHighlight: 'lui_split',
      tags: ['sample', 'llvm', 'graphir', 'irtolean', 'verification']
    };
  }
  if (k.includes('lui_')) {
    return {
      domain: 'LeanUI Graph Language (.lui) & LSP',
      difficulty: 'intermediate',
      docsPath: 'lui/00-overview-and-quickstart.html',
      stageHighlight: 'lui_split',
      tags: ['sample', 'lui', 'compiler', 'lsp', 'proofs']
    };
  }
  if (k.includes('osprey') || k.includes('math_proof') || k.includes('lean_workbench')) {
    return {
      domain: 'Formal Proofs, Math Notation & Osprey',
      difficulty: 'intermediate',
      docsPath: 'guide-math-notation-and-proof-workbench.html',
      stageHighlight: 'code',
      tags: ['sample', 'osprey', 'math', 'lean4', 'proofs']
    };
  }
  if (k.includes('testing') || k.includes('e2e_') || k.includes('appium') || k.includes('visual_diff')) {
    return {
      domain: 'Automated Testing, Visual Diff & Universal E2E',
      difficulty: 'intermediate',
      docsPath: 'guide-automated-testing-studio.html',
      stageHighlight: 'testing',
      tags: ['sample', 'testing', 'e2e', 'visual-diff', 'proofs']
    };
  }
  if (k.includes('design') || k.includes('templated') || k.includes('verified_templates')) {
    return {
      domain: 'Visual Design Systems, Templates & Figma Interop',
      difficulty: 'beginner',
      docsPath: 'guide-vector-design-and-figma-export.html',
      stageHighlight: 'design_split',
      tags: ['sample', 'design', 'figma', 'templates', 'wcag']
    };
  }
  if (k.includes('dcs') || k.includes('scada')) {
    return {
      domain: 'Industrial DCS / SCADA & ISA-101 HMI',
      difficulty: 'advanced',
      docsPath: 'guide-dcs-scada-hmi-control-systems.html',
      stageHighlight: 'design_split',
      tags: ['sample', 'dcs', 'scada', 'hmi', 'atomic']
    };
  }
  if (k.includes('shader') || k.includes('matrix') || k.includes('dynsys') || k.includes('physics')) {
    return {
      domain: 'GPU Shaders, Matrix Compute & Real-Time Physics',
      difficulty: 'advanced',
      docsPath: 'guide-shaders-webgpu-webgl-ui-pipeline.html',
      stageHighlight: 'design_split',
      tags: ['sample', 'gpu', 'shaders', 'physics', 'atomic']
    };
  }
  if (k.includes('canvas_2d') || k.includes('webgl_3d') || k.includes('draw_ctx') || k.includes('procedural_3d') || k.includes('hybrid_2d')) {
    return {
      domain: '2D Canvas & 3D WebGL Graphics Pipelines',
      difficulty: 'intermediate',
      docsPath: 'guide-canvas-drawing-and-3d.html',
      stageHighlight: 'design_split',
      tags: ['sample', 'graphics', '2d', '3d', 'webgl']
    };
  }
  if (k.includes('audio') || k.includes('video')) {
    return {
      domain: 'Real-Time Audio & Video Media DSP',
      difficulty: 'advanced',
      docsPath: 'guide-media-audio-video-dsp.html',
      stageHighlight: 'design_split',
      tags: ['sample', 'media', 'audio', 'video', 'dsp']
    };
  }
  if (k.includes('ribbon')) {
    return {
      domain: 'Office-Compatible Ribbon UI Control',
      difficulty: 'intermediate',
      docsPath: 'guide-office-ribbon-control.html',
      stageHighlight: 'design_split',
      tags: ['sample', 'ribbon', 'office', 'desktop']
    };
  }
  if (k.includes('rich_doc') || k.includes('contract_report')) {
    return {
      domain: 'Rich Text Documents & Reactive Sub-Programs',
      difficulty: 'intermediate',
      docsPath: 'guide-rich-text-documents.html',
      stageHighlight: 'design_split',
      tags: ['sample', 'richtext', 'documents', 'markdown']
    };
  }
  if (k.includes('reporting') || k.includes('provable_forms') || k.includes('office_suite')) {
    return {
      domain: 'Enterprise Reporting, Provable Forms & OpenXML',
      difficulty: 'intermediate',
      docsPath: 'guide-reporting-forms-and-office.html',
      stageHighlight: 'design_split',
      tags: ['sample', 'reporting', 'forms', 'office', 'pdf']
    };
  }
  if (k.includes('di_') || k.includes('clean_arch')) {
    return {
      domain: 'Clean Architecture: DI/IoC, Domain, ORM & Mocking',
      difficulty: 'intermediate',
      docsPath: 'guide-di-ioc-domain-orm-mocking.html',
      stageHighlight: 'lui_split',
      tags: ['sample', 'di', 'ioc', 'orm', 'domain']
    };
  }
  if (k.includes('relational_db') || k.includes('nosql') || k.includes('access_crm') || k.includes('firebase') || k.includes('hacker_news')) {
    return {
      domain: 'Data Sources, Relational FK & Live Queries',
      difficulty: 'intermediate',
      docsPath: 'guide-custom-datasources-and-schemas.html',
      stageHighlight: 'design_split',
      tags: ['sample', 'data', 'sql', 'nosql', 'queries']
    };
  }
  if (k.includes('atomic')) {
    return {
      domain: 'Rule 8 Universal Atomic Primitives & CoW Blocks',
      difficulty: 'intermediate',
      docsPath: 'guide-universal-atomic-blocks-and-cloning.html',
      stageHighlight: 'lui_split',
      tags: ['sample', 'atomic', 'cow', 'rule-8']
    };
  }
  if (k.includes('os_hardware') || k.includes('framework_ux')) {
    return {
      domain: 'OS Hardware Peripherals & Cross-Framework UX',
      difficulty: 'intermediate',
      docsPath: 'guide-os-integration-hardware-and-mobile.html',
      stageHighlight: 'design_split',
      tags: ['sample', 'os', 'hardware', 'mobile', 'cross-framework']
    };
  }
  return {
    domain: 'Verified UI Applications & Core Patterns',
    difficulty: 'beginner',
    docsPath: 'guide-build-first-app.html',
    stageHighlight: 'design_split',
    tags: ['sample', 'ui', 'verified', 'starter']
  };
}

/**
 * Generates a dedicated, graph-introspected From-Scratch Build Tutorial, Contextual Help &
 * Automated Interactive Showcase for 100% of LeanUI's 66 built-in Sample Projects (`PRESET_LIST`).
 * Every step explicitly answers WHAT is built, WHY it is designed that way, and HOW LeanUI executes/proves it.
 */
export function buildAllSampleProjectTutorials(): FeatureTutorialModule[] {
  return PRESET_LIST.map((preset, idx): FeatureTutorialModule => {
    const info = inferSampleDomain(preset);
    const key: PresetKey = preset.key;
    const cleanLabel = preset.label.replace(/^[^A-Za-z0-9]+/, '').trim() || preset.title;

    const stateNames = preset.nodes
      .filter((n) => n.kind === 'state' || n.kind === 'collection' || n.kind === 'datasource' || n.kind === 'style' || n.kind === 'resource')
      .map((n) => n.name);
    const logicNames = preset.nodes
      .filter((n) => n.kind === 'action' || n.kind === 'computed' || n.kind === 'predicate' || n.kind === 'data_query' || n.kind === 'state_machine')
      .map((n) => n.name);
    const proofNames = preset.nodes
      .filter((n) => n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'validator' || n.kind.startsWith('lean_'))
      .map((n) => n.name);
    const viewNames = preset.nodes
      .filter((n) => n.category === 'view' || n.kind.startsWith('design_'))
      .map((n) => n.name);
    const uniqueKinds = [...new Set(preset.nodes.map((n) => n.kind))];

    const stateSummary = summarizeNames(stateNames, 'typed ViewModel & domain foundation nodes');
    const logicSummary = summarizeNames(logicNames, 'deterministic actions, computed pipelines & sub-programs');
    const proofSummary = summarizeNames(proofNames, 'built-in GraphIR, init/step induction & view soundness invariants');
    const viewSummary = summarizeNames(viewNames, 'declarative reactive UI & visual artboard controls');

    return {
      id: `sample_${key}`,
      title: `Sample Build: ${cleanLabel}`,
      shortTitle: cleanLabel.length > 26 ? `${cleanLabel.slice(0, 24)}…` : cleanLabel,
      tagline: `Build "${preset.title}" (${preset.nodes.length} nodes · ${preset.edges.length} wires) from scratch with What, Why & How at every phase.`,
      category: 'sample_projects',
      difficulty: info.difficulty,
      estimatedMinutes: 5,
      order: 100 + idx,
      learningPresetKey: key,
      startsFromBlankSandbox: true,
      samplePresetKey: key,
      tags: [...info.tags, key, preset.title.toLowerCase()],
      steps: [
        {
          id: `smp_${key}_1_blank`,
          title: `Blueprint Overview: ${preset.title}`,
          body: `We will assemble "${cleanLabel}" (${preset.nodes.length} nodes, ${preset.edges.length} typed wires, ${uniqueKinds.length} distinct NodeKinds) step-by-step from a clean blank canvas.`,
          what: `Domain: ${info.domain} — complete verified SpecGraph with live UI, formal theorems & 45-target code.`,
          why: `Watching a real verified sample assemble layer-by-layer reveals architectural decisions you can reuse directly in your own apps.`,
          how: `Learning Sandbox backs up your real workspace and incrementally constructs each verified phase live on the canvas.`,
          liveAppHint: `Compare this sample’s node layout against your active module to borrow proven wiring & verification patterns.`,
          targetSelector: '#canvasViewport',
          placement: 'bottom',
          prepareActions: [
            { kind: 'close_dialogs' },
            { kind: 'set_stage', mode: 'graph' },
            { kind: 'build_preset_phase', presetKey: key, phase: 'blank' }
          ]
        },
        {
          id: `smp_${key}_2_state`,
          title: 'Phase 1 · State, Data Schemas & Design Tokens',
          body: `First we construct the foundation layer: ${stateSummary}. Every piece of state carries an explicit type, safe initial value, and clear ownership.`,
          what: `Foundation nodes (${stateSummary}) defining the initial state space.`,
          why: `Defining typed data & tokens first guarantees downstream computations, UI bindings, and Lean 4 proofs share one unambiguous schema.`,
          how: `LeanUI synthesizes \`ViewModel\` & \`initState\` directly from these nodes and validates every field in \`@leanui/verifier\`.`,
          liveAppHint: `Audit your own app’s State/DataSource nodes to confirm every field has a strict type and valid initial value.`,
          targetSelector: '.graph-node, #canvasViewport',
          placement: 'right',
          prepareActions: [
            { kind: 'build_preset_phase', presetKey: key, phase: 'state' },
            { kind: 'focus_dock', panel: 'inspector' }
          ],
          tryItLabel: 'Inspect First Node',
          tryItActions: [{ kind: 'select_node', index: 0 }, { kind: 'focus_dock', panel: 'inspector' }]
        },
        {
          id: `smp_${key}_3_logic`,
          title: 'Phase 2 · Computed Logic, Actions & Domain Pipelines',
          body: `Next we add the behavioral engine: ${logicSummary}, wired strictly through compatible typed ports.`,
          what: `Behavioral nodes (${logicSummary}) driving all state transitions and derivations.`,
          why: `Pure, action-mediated transitions keep behavior deterministic, time-travel debuggable, and inductively provable.`,
          how: `\`ExprEngine\` typechecks every formula and lowers Actions into an exhaustive reducer checked for determinism.`,
          liveAppHint: `Ensure mutations in your current app flow through explicit Actions rather than ad-hoc side effects.`,
          targetSelector: '#canvasViewport',
          placement: 'bottom',
          prepareActions: [{ kind: 'build_preset_phase', presetKey: key, phase: 'logic' }]
        },
        {
          id: `smp_${key}_4_invariants`,
          title: 'Phase 3 · Formal Invariants & Proof Obligations',
          body: `Now we attach formal verification guarantees: ${proofSummary}. Open the Proofs panel to read every theorem in clean typeset MathML.`,
          what: `Safety theorems (${proofSummary}) + \`graph_ir_well_formed\`.`,
          why: `Formal invariants catch edge-case regressions at edit time instead of letting bugs reach production.`,
          how: `LeanUI checks all static rules immediately and generates checkable Lean 4 theorems proved by \`λ Prove\`.`,
          liveAppHint: `Check the Proofs tab on your own app—add an Invariant or Proof Rule for any critical bound or business constraint.`,
          targetSelector: '#panel-proofs, #dockRight',
          placement: 'left',
          prepareActions: [
            { kind: 'build_preset_phase', presetKey: key, phase: 'invariants' },
            { kind: 'focus_dock', panel: 'proofs' }
          ]
        },
        {
          id: `smp_${key}_5_views`,
          title: 'Phase 4 · Declarative UI Views & Interactive Live Preview',
          body: `Next we complete the presentation layer: ${viewSummary}. Interact with the live rendered application right inside the Preview Dock!`,
          what: `Complete reactive UI (${viewSummary}) wired cleanly to state & actions.`,
          why: `Declarative UI nodes project directly from verified state, keeping layout, accessibility, and behavior synchronized.`,
          how: `Live Preview executes the exact SpecGraph runtime while recording every step into the Time-Travel Timeline.`,
          liveAppHint: `Click through Live Preview on your current app to verify responsive behavior and live bindings.`,
          targetSelector: '#panel-preview, #dockRight',
          placement: 'left',
          prepareActions: [
            { kind: 'build_preset_phase', presetKey: key, phase: 'complete' },
            { kind: 'focus_dock', panel: 'preview' }
          ]
        },
        {
          id: `smp_${key}_6_stage`,
          title: `Phase 5 · Inspect in ${info.stageHighlight === 'lui_split' ? 'Bidirectional λ .lui Split' : info.stageHighlight === 'testing' ? 'Automated Testing Studio' : info.stageHighlight === 'code' ? 'Multi-Target Code Stage' : 'Graph | Design Split'}`,
          body: `Explore how "${preset.title}" projects seamlessly into its flagship companion stage—proving one SpecGraph powers visual design, textual \`.lui\` code, testing, and 45 target platforms.`,
          what: `Synchronized multi-modal projection of "${preset.title}" with 0 divergence.`,
          why: `Every domain view (Design, .lui, Code, Testing) edits or inspects the exact same verified underlying model.`,
          how: `Switching stage modes preserves all nodes, wires, runtime state, and verification proofs automatically.`,
          liveAppHint: `Use this exact stage mode on your current app whenever refining layout, code, or tests.`,
          targetSelector:
            info.stageHighlight === 'lui_split'
              ? '#luiEditorStage, #stageLuiSplitBtn'
              : info.stageHighlight === 'testing'
                ? '#testingStudioStage, #moreStagesMenuBtn'
                : info.stageHighlight === 'code'
                  ? '#codeDocumentStage, #stageCodeBtn'
                  : '#designStage, #stageDesignSplitBtn',
          placement: 'bottom',
          prepareActions: [{ kind: 'set_stage', mode: info.stageHighlight }]
        },
        {
          id: `smp_${key}_7_verify_export`,
          title: 'Phase 6 · Verify in Lean 4 & Export Production Targets',
          body: `Check the Verification Console (0 errors), click λ Prove for real Lean 4 kernel certification, or open Export ▾ to compile "${preset.title}" to any of 45 target platforms!`,
          what: `100% verified "${preset.title}" ready for Lean 4 proof certification and multi-platform export.`,
          why: `Confirms every node, wire, invariant, and generated output satisfies LeanUI’s full formal pipeline.`,
          how: `Static verifier + Lean 4 WASM/Native kernel + 45 CodeGen backends operate on the identical SpecGraph.`,
          liveAppHint: `Run λ Prove and Export Wizard on your own app once Console reports 0 errors.`,
          targetSelector: '#verifyStatusPill, #proveLeanBtn, #exportMenuBtn',
          placement: 'bottom',
          prepareActions: [{ kind: 'set_stage', mode: 'graph' }, { kind: 'focus_dock', panel: 'console' }]
        }
      ],
      help: {
        summary: `"${cleanLabel}" is a verified LeanUI sample in ${info.domain} containing ${preset.nodes.length} nodes and ${preset.edges.length} typed wires across ${uniqueKinds.length} NodeKinds.`,
        whenToUse: `Study or clone "${preset.title}" whenever building ${info.domain.toLowerCase()} applications or learning how its node patterns wire together.`,
        keyConcepts: [
          { term: 'State & Data Foundation', detail: `Models ${stateSummary} with strict types and safe initial values.` },
          { term: 'Logic & Formal Guarantees', detail: `Combines ${logicSummary} guarded by ${proofSummary}.` },
          { term: 'Presentation & Multi-Target Output', detail: `Projects ${viewSummary} live into Preview, Design Canvas, .lui, and all 45 CodeGen targets.` }
        ],
        shortcuts: [
          { keys: 'Sample Picker → Search', action: `Load "${preset.title}" directly into your workspace` },
          { keys: 'λ Prove', action: `Verify all Lean 4 theorems for "${preset.title}"` }
        ],
        proTips: [
          `Launch this sample’s 🎬 Automated Showcase to watch all ${preset.nodes.length} nodes construct from scratch hands-free.`,
          `Switch to λ .lui Split after loading "${preset.title}" to read its concise textual representation and 8 compiler proofs.`
        ],
        docsPath: info.docsPath,
        relatedFeatureIds: ['samples_and_solutions', 'scratch_verified_counter_app', 'panel_proofs']
      },
      showcase: [
        {
          id: `smp_${key}_sc_1`,
          caption: `Start from scratch: blank canvas for "${preset.title}"`,
          targetSelector: '#canvasViewport',
          durationMs: 1400,
          actions: [{ kind: 'close_dialogs' }, { kind: 'set_stage', mode: 'graph' }, { kind: 'build_preset_phase', presetKey: key, phase: 'blank' }]
        },
        {
          id: `smp_${key}_sc_2`,
          caption: `Phase 1 · Build State, Data & Tokens (${preset.title})`,
          targetSelector: '.graph-node, #canvasViewport',
          durationMs: 1900,
          actions: [{ kind: 'build_preset_phase', presetKey: key, phase: 'state' }]
        },
        {
          id: `smp_${key}_sc_3`,
          caption: `Phase 2 · Wire Computed Logic, Actions & Pipelines`,
          targetSelector: '#canvasViewport',
          durationMs: 1900,
          actions: [{ kind: 'build_preset_phase', presetKey: key, phase: 'logic' }]
        },
        {
          id: `smp_${key}_sc_4`,
          caption: `Phase 3 · Attach Formal Invariants & inspect Proofs`,
          targetSelector: '#panel-proofs, #dockRight',
          durationMs: 2000,
          cursorClick: true,
          actions: [{ kind: 'build_preset_phase', presetKey: key, phase: 'invariants' }, { kind: 'focus_dock', panel: 'proofs' }]
        },
        {
          id: `smp_${key}_sc_5`,
          caption: `Phase 4 · Complete UI Views & interact in Live Preview`,
          targetSelector: '#panel-preview, #dockRight',
          durationMs: 2100,
          cursorClick: true,
          actions: [{ kind: 'build_preset_phase', presetKey: key, phase: 'complete' }, { kind: 'focus_dock', panel: 'preview' }]
        },
        {
          id: `smp_${key}_sc_6`,
          caption: `Phase 5 · Explore "${preset.title}" in ${info.stageHighlight} mode — 0 errors!`,
          targetSelector: '#verifyStatusPill, .center-stage-host',
          durationMs: 2100,
          cursorClick: true,
          actions: [{ kind: 'set_stage', mode: info.stageHighlight }]
        }
      ]
    };
  });
}
