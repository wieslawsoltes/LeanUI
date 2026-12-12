#!/usr/bin/env node
/**
 * Generates the LeanUI Documentation "Visual Tutorials & From-Scratch Labs (110)" section
 * (`docs/tutorials/*.md`) directly from `@leanui/core`'s Rule 12 Tutorial Registry,
 * embedding real captured live Studio screenshots (`<!-- screen: ... -->`) step-by-step!
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BUILTIN_FEATURE_TUTORIALS,
  PRESET_LIST,
  TUTORIAL_CATEGORIES,
  featureTutorialRegistry
} from '../packages/core/dist/index.js';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const repoRoot = resolve(__dirname, '..');
const outDir = join(repoRoot, 'docs', 'tutorials');
mkdirSync(outDir, { recursive: true });

function escCell(s) {
  return String(s || '').replace(/\|/g, '\\|').replace(/\n+/g, ' ').trim();
}

/**
 * Maps specific tutorial steps & modules to real captured 1440x900 live Studio screenshots
 * in `docs/assets/tutorials/<id>.png`.
 */
const STEP_SCREENS = {
  // From-Scratch Workshop 1: Verified Bounded App (step-by-step progression from 0 nodes!)
  sc1_0_blank: { id: 'scratch-counter-step1-blank', cap: 'Step 1 · Clean Blank Canvas (0 Nodes) inside Learning Sandbox with What/Why/How Coachmark' },
  sc1_1_state: { id: 'scratch-counter-step2-state', cap: 'Step 2 · Phase 1: Typed ViewModel State Nodes (count, maxLimit) Added Live' },
  sc1_2_logic: { id: 'scratch-counter-step3-logic', cap: 'Step 3 · Phase 2: Deterministic Actions & Computed Logic Wired on Canvas' },
  sc1_3_invariants: { id: 'scratch-counter-step4-invariants', cap: 'Step 4 · Phase 3: Formal Invariants Attached & Verified in Proofs Workbench' },
  sc1_4_views: { id: 'scratch-counter-step5-complete', cap: 'Step 5 · Phase 4: Declarative UI Views & Live Interactive Preview Running' },
  sc1_6_lui_and_proofs: { id: 'scratch-counter-step6-lui-split', cap: 'Step 6 · Phase 5: Bidirectional Graph ⇄ .lui Textual Editor & 8/8 Compiler Certs' },

  // From-Scratch Workshops 2–6 key captured screens
  sc2_4_ui: { id: 'scratch-saas-data', cap: 'Workshop 2 · Full Multi-Screen Relational CRM & Data Solution Built From Scratch' },
  sc3_3_artboards: { id: 'scratch-design-figma', cap: 'Workshop 3 · Verified Design System & Figma Component Kit in Design Split View' },
  sc4_4_trees: { id: 'scratch-osprey-math', cap: 'Workshop 4 · Osprey Formal Verification & Typeset Math Proof Workbench' },
  sc5_4_lui_pipeline: { id: 'scratch-llvm-graphir', cap: 'Workshop 5 · Proof-Carrying LLVM IR, SSA GraphIR & Alive2 Translation Validation' },
  sc6_4_hmi_preview: { id: 'scratch-physics-hmi', cap: 'Workshop 6 · WebGPU Shaders, Atomic Physics & Industrial DCS/SCADA HMI' },

  // Feature Track representative live captured Studio screens
  gs_1_hub: { id: 'hub-overview', cap: 'LeanUI Studio Learning Hub — 110/110 Modules, 9 Tracks, Learning Sandbox vs Live App Assist Mode' },
  gs_3_canvas: { id: 'track-basics-graph', cap: 'Track 1 · Live Node Graph Canvas with Typed Ports, Guided Spotlight & Compact Coachmark' },
  dock_1_zones: { id: 'track-workspace-layout', cap: 'Track 2 · 4-Zone Docking IDE, Auto-Saved Split Layouts & IDE State Snapshot Manager' },
  des_1_stage: { id: 'track-design-canvas', cap: 'Track 3 · Vector Design Canvas, Design Split & WCAG-Verified Token System' },
  lui_1_stage: { id: 'track-codegen-lui', cap: 'Track 4 · Bidirectional .lui Graph Language Editor, LSP 3.17 & 45-Target Export' },
  prf_1_dock: { id: 'track-proofs-math', cap: 'Track 5 · Mathematical Proof Workbench, Gentzen Deduction Trees & Lean 4 WASM' },
  tst_1_stage: { id: 'track-testing-e2e', cap: 'Track 6 · Automated Testing Studio, Visual Regression Diff & Universal E2E Runner' },
  sp_1_stage: { id: 'track-spatial-ai', cap: 'Track 7 · Infinite Spatial Canvas, 3D WebGL Orbit & Agentic IDE Workbench' },
  nav_1_panel: { id: 'ide-symbols-search', cap: 'Symbols & Search Navigator — Solution-Wide Find & Replace, Call Hierarchy & Safe Rename' },
  prof_1_open: { id: 'ide-instruments-profiler', cap: 'Instruments Performance Profiler — Flamegraph, Hot Nodes, CoW Savings & Heap Diff' },
  prof_4_build_timeline: { id: 'ide-build-schemes', cap: 'Build Schemes & Run Destinations — Multi-Stage Gantt Build Timeline' },
  pkg_1_open: { id: 'ide-packages-catalogs', cap: 'Packages & Catalogs — Multi-Ecosystem Dependencies, Asset Color Sets & String Catalogs' },
  dbg2_1_repl: { id: 'ide-debug-repl-hierarchy', cap: 'Debugger — Immediate Window REPL, Tracepoints & Live View Hierarchy' },
  dbg2_5_matrix: { id: 'ide-preview-variants', cap: 'Preview Environment Overrides — Side-by-Side Light | Dark Variant Matrix & Dynamic Type' },
  jb_3_peek: { id: 'ide-jumpbar-peek', cap: 'Xcode Jump Bar Breadcrumbs & Visual Studio Peek Definition (Alt+F12) with .lui Source & Wires' },
  ana_1_open: { id: 'ide-analyzer-coverage', cap: 'Static Analyzer Ruleset (ANA001–ANA008), Live Canvas Coverage Overlay & Memory Ownership Matrix' },
  org_1_capabilities: { id: 'ide-organizer-capabilities', cap: 'Xcode Organizer — Signing & Capabilities Least-Privilege Audit, Publish Profiles & Release Archives' },
  org_4_snippets: { id: 'ide-snippets-tests', cap: 'Code Snippets Library (⇧⌘L) & Xcode Test Navigator / VS Test Explorer Pass/Fail Diamonds' },
  qo_1_open: { id: 'ide-quick-open', cap: 'Xcode Open Quickly (⇧⌘O) / Visual Studio Go To All (Ctrl+T) — Unified Fuzzy Omnibox' },
  wp_1_open: { id: 'ide-debug-watches', cap: 'Debugger — Watch Expressions, Data Breakpoints (LLDB Watchpoints) & Exception Settings' },
  arch_1_open: { id: 'ide-architecture-dgml', cap: 'Solution Architecture Dependency Graph (.dgml), Martin Coupling & Crash/Proof Counterexample Triage' },
  arch_4_git_changes: { id: 'ide-git-changes-stash', cap: 'Structural Git Changes, AI-Ready Commit Summary, Per-Node Revert & Persistent Stash Shelf' },
  jb_ssr_1_open: { id: 'jb-structural-search', cap: 'JetBrains Structural Search & Replace (SSR) — AST/Graph Pattern Matching & Atomic Batch Replace' },
  jb_ref_1_open: { id: 'jb-refactor-safe-delete', cap: 'JetBrains Refactor This & Safe Delete Audit — Cross-Solution Usages, Inline Computed & Introduce State' },
  jb_lt_1_open: { id: 'jb-local-history-templates', cap: 'JetBrains Parameterized Live Templates ($VAR$/$MAX$) & Local History Time Machine' },
  jb_http_1_open: { id: 'jb-http-client', cap: 'JetBrains .http Scratch Client, Response Assertions, 1-Click Typed DataSource Generator & Code Cleanup' },
  prof_dt_1_open: { id: 'prof-dottrace-flamegraph', cap: 'JetBrains dotTrace — 60 FPS Timeline Swimlanes, Interactive SVG Flame Graph, Hot Spots & Speedscope Export' },
  prof_dt_5_heat_overlay: { id: 'prof-canvas-heat-overlay', cap: 'Live Canvas Performance & Memory Heat Overlay — Inline Per-Node ms & KB Telemetry Badges' },
  prof_dm_1_open: { id: 'prof-dotmemory-dominators', cap: 'JetBrains dotMemory — GC Generations, Snapshot Diff, Dominator Tree, Retention Path to GC Root & Leak Inspections' },
  ref_ast_1_open: { id: 'refactor-preview-diff', cap: 'Unified AST Refactoring Workbench — Capture-Avoiding Rename with Live Graph, .lui & Lean 4 Unified Diff Preview' },
  ref_ast_4_lean4: { id: 'refactor-lean4-lui-workbench', cap: 'Lean 4 & .lui AST Refactorings — Promote Invariant to Lean 4 Theorem, Extract Lemma & Live Lean 4 AST Diff' },
  ur_prev_1_open: { id: 'refactor-undo-redo-preview', cap: 'Transactional Undo / Redo Timeline Preview — Multi-Step History with Live Graph, .lui & Lean 4 Diffs' },
  nc_desk_1_open: { id: 'native-compiler-disasm', cap: 'In-Browser LLVM Native Compiler — Real x86-64 & AArch64 Hardware Disassembly, SSA IR & Machine Bytes' },
  nc_desk_4_headers: { id: 'native-compiler-matrix-headers', cap: '5-Platform Native Release Matrix (Linux ELF64, Windows PE32+, macOS Universal, Android .apk, iOS .ipa) & Binary Headers' },
  nc_desk_5_emulator: { id: 'native-compiler-emulator', cap: 'In-Browser x86-64 & AArch64 CPU Emulator — Live Virtual RAM State Slots, Hardware Registers & Bit-Exact Spec Verification' },
  nc_mob_1_select_apk: { id: 'native-compiler-matrix-headers', cap: 'Android .apk (Dual-ABI arm64-v8a + x86_64 ELF64 .so + DEX 035) & iOS .ipa Mobile Native Packaging in Browser' },
  vec_wg_1_open: { id: 'vector-studio-wysiwyg-bezier', cap: 'Dual-Mode Vector Graphics Studio — WYSIWYG Artboard, 12 Illustrator/CorelDRAW Tools, Direct-Select G¹ Cubic Bézier Handles & Inspector' },
  vec_wg_5_split_sync: { id: 'vector-studio-graph-split', cap: 'Side-by-Side Procedural Node Graph ⇄ WYSIWYG Vector Split — Lossless Bidirectional DAG Sync with Layers, Booleans & Modifiers' },
  vec_ml_5_lean4_theorems: { id: 'vector-studio-lean4-modifiers', cap: 'Formal Lean 4 Vector Verification — All 10 Geometric Theorems QED, Sorry-Free .lean Spec, Auto-Repair & Non-Destructive Modifiers' },
  rst_wg_1_open: { id: 'raster-studio-wysiwyg-brush', cap: 'Dual-Mode Raster Graphics Studio — WYSIWYG Pixel Canvas, 14 Photoshop/Corel Tools, Live 256-Bin RGB Histogram & 16 Blend Modes' },
  rst_wg_5_split_sync: { id: 'raster-studio-graph-split', cap: 'Side-by-Side Procedural Node Graph ⇄ WYSIWYG Raster Split — Lossless Bidirectional Compositing DAG Sync (0 Errors)' },
  rst_fl_5_lean4: { id: 'raster-studio-lean4-filters', cap: 'Formal Lean 4 Raster Verification — All 10 Pixel & Compositing Theorems QED, Sorry-Free .lean Spec & Live Smart Filters' },
  cad_wg_1_open: { id: 'cad-studio-3d-wysiwyg', cap: '2D & 3D AutoCAD Studio — Shaded 3D B-Rep CNC Bearing Bracket, 16 AutoCAD Tools, OSNAP, Command Line & Layer Table' },
  cad_wg_5_split: { id: 'cad-studio-graph-split', cap: 'Side-by-Side Procedural Node Graph ⇄ 2D/3D CAD Split — Lossless Bidirectional CAD DAG Sync (Verified 0 err)' },
  onto_1_open: { id: 'cad-studio-ontology-lean4', cap: 'Reusable OWL 2 RL / RDFS / SHACL Semantic Ontology Engine & Lean 4 CAD Verification (10/10 QED)' },
  pdf_wg_1_open: { id: 'pdf-studio-wysiwyg', cap: 'Dual-Mode PDF 1.7 / PDF/A-2b Studio — Multi-Page Print WYSIWYG, 16 Tools, OCG Layers & 10/10 Lean 4 QED' },
  pdf_wg_5_split: { id: 'pdf-studio-graph-split', cap: 'Side-by-Side Procedural Node Graph ⇄ Multi-Page PDF Split — Lossless Bidirectional Document DAG Sync' },
  pdf_fx_5_lean4: { id: 'pdf-studio-ontology-lean4', cap: 'Reusable OWL 2 / SHACL PDF/UA Document Ontology & 10 Formal Lean 4 PDF Proofs (0 Sorry)' },
  md_wg_1_open: { id: 'markdown-studio-wysiwyg', cap: 'Dual-Mode Markdown Studio — WYSIWYG RFC-042 Document, 14 GFM Block Tools, Outline & 10/10 Lean 4 QED' },
  md_wg_5_split: { id: 'markdown-studio-graph-split', cap: 'Side-by-Side Procedural Node Graph ⇄ Markdown Split — Lossless Bidirectional AST DAG Sync' },
  md_pr_5_lean4: { id: 'markdown-studio-ontology-lean4', cap: 'Live Source | Preview Split, Reusable OWL 2 / SHACL Markdown Ontology & 10 Formal Lean 4 Proofs' },
  xl_wg_1_open: { id: 'excel-studio-wysiwyg', cap: 'Dual-Mode Microsoft Excel Studio — Live Financial P&L Model, Formula Bar, Embedded SVG Charts & 10/10 Lean 4 QED' },
  xl_wg_5_split: { id: 'excel-studio-graph-split', cap: 'Side-by-Side Procedural Node Graph ⇄ Microsoft Excel Split — Lossless Bidirectional Formula DAG Sync' },
  xl_pr_5_lean4: { id: 'excel-studio-ontology-lean4', cap: 'Reusable OWL 2 / SHACL Excel Formula Knowledge Graph & 10 Formal Lean 4 Excel Proofs (0 Sorry)' },
  html_wg_1_open: { id: 'html-studio-wysiwyg', cap: 'Dual-Mode HTML5 & Semantic Web Studio — Sandboxed WYSIWYG Preview, 14 Semantic Element Tools, DOM Tree & 10/10 Lean 4 QED' },
  html_wg_5_split: { id: 'html-studio-graph-split', cap: 'Side-by-Side Procedural Node Graph ⇄ HTML5 Split — Lossless Bidirectional DOM DAG Sync' },
  html_pr_5_lean4: { id: 'html-studio-ontology-lean4', cap: 'Live Code | Preview Split, Reusable OWL 2 / SHACL HTML5 DOM Ontology & 10 Formal Lean 4 WCAG/XSS Proofs' },
  vs_wg_1_open: { id: 'visio-studio-wysiwyg', cap: 'Dual-Mode Microsoft Visio (.vsdx) Studio — Multi-Page BPMN Swimlanes, 14 Stencils, Orthogonal Routing & 10/10 Lean 4 QED' },
  vs_wg_5_split: { id: 'visio-studio-graph-split', cap: 'Side-by-Side Procedural Node Graph ⇄ Microsoft Visio Split — Lossless Bidirectional Process DAG Sync' },
  vs_pr_5_lean4: { id: 'visio-studio-ontology-lean4', cap: 'Reusable OWL 2 / SHACL Visio Process Knowledge Graph (Transitive Reachability) & 10 Formal Lean 4 Proofs' }
};

const SAMPLE_FEATURED_SCREENS = {
  counter: { id: 'scratch-counter-step5-complete', cap: 'Live Studio Capture · Formally Verified Bounded Counter (Complete Build + Preview)' },
  access_crm: { id: 'scratch-saas-data', cap: 'Live Studio Capture · Relational MS Access / SQL Orders CRM Sample Build' },
  design_system: { id: 'scratch-design-figma', cap: 'Live Studio Capture · WCAG-Verified Design System & Token Artboard Build' },
  lean_workbench: { id: 'scratch-osprey-math', cap: 'Live Studio Capture · Lean 4 Proof & Math Notation Workbench Sample Build' },
  llvm_ir_compiler_workbench: { id: 'scratch-llvm-graphir', cap: 'Live Studio Capture · SOTA LLVM IR, Alive2 TV & GraphIR Verification Studio Build' },
  shader_webgpu_ui_pipeline_studio: { id: 'scratch-physics-hmi', cap: 'Live Studio Capture · WGSL WebGPU Shader & UI Pipeline Studio Build' },
  e2e_ecommerce_checkout_testing: { id: 'track-testing-e2e', cap: 'Live Studio Capture · Automated Testing Studio & Universal E2E Proof Build' }
};

function renderModuleMarkdown(mod, idxLabel) {
  const lines = [];
  lines.push(`## ${idxLabel} ${mod.title}`);
  lines.push('');
  lines.push(`> **${mod.tagline}**`);
  lines.push(`> **Difficulty:** \`${mod.difficulty}\` · **Estimated Time:** \`${mod.estimatedMinutes} min\` · **Guided Steps:** \`${mod.steps.length}\` · **Automated Showcase:** \`${mod.showcase.length} beats\`${mod.startsFromBlankSandbox ? ' · **Mode:** `Builds From Blank Canvas (0 Nodes)`' : ''}`);
  lines.push('');
  lines.push(`**Summary:** ${mod.help.summary}`);
  lines.push('');
  lines.push(`**When to use:** ${mod.help.whenToUse}`);
  lines.push('');

  // Key concepts
  lines.push('### Key Concepts');
  lines.push('');
  for (const c of mod.help.keyConcepts) {
    lines.push(`- **${c.term}:** ${c.detail}`);
  }
  lines.push('');

  // Step-by-step walkthrough with real captured screens & What/Why/How
  lines.push(`### Step-by-Step Visual Walkthrough (${mod.steps.length} Steps)`);
  lines.push('');
  mod.steps.forEach((step, sIdx) => {
    lines.push(`#### Step ${sIdx + 1}: ${step.title}`);
    lines.push('');
    lines.push(step.body);
    lines.push('');
    if (step.what || step.why || step.how) {
      if (step.what) lines.push(`- **What:** ${step.what}`);
      if (step.why) lines.push(`- **Why:** ${step.why}`);
      if (step.how) lines.push(`- **How:** ${step.how}`);
      lines.push('');
    }
    if (step.liveAppHint) {
      lines.push(`> **⚡ In Live Workspace Assist Mode (Your Open App):** ${step.liveAppHint}`);
      lines.push('');
    }
    if (step.shortcut || step.tip) {
      const parts = [];
      if (step.shortcut) parts.push(`**Shortcut:** \`${step.shortcut}\``);
      if (step.tip) parts.push(`**Tip:** ${step.tip}`);
      lines.push(parts.join(' · '));
      lines.push('');
    }
    const scr = STEP_SCREENS[step.id];
    if (scr) {
      lines.push(`<!-- screen: ${scr.id} | ${scr.cap} -->`);
      lines.push('');
    }
  });

  // Automated Showcase Beats summary table
  lines.push(`### Automated Interactive Showcase (${mod.showcase.length} Beats)`);
  lines.push('');
  lines.push('| Beat | Animated Action & Caption | Target UI | Duration |');
  lines.push('| --- | --- | --- | --- |');
  mod.showcase.forEach((b, bi) => {
    lines.push(`| ${bi + 1} | ${escCell(b.caption)}${b.subcaption ? ` — *${escCell(b.subcaption)}*` : ''} | \`${escCell(b.targetSelector)}\` | ${b.durationMs}ms |`);
  });
  lines.push('');

  // Shortcuts & Pro Tips
  if (mod.help.shortcuts.length > 0) {
    lines.push('### Shortcuts & Pro Tips');
    lines.push('');
    lines.push('| Trigger / Shortcut | Action |');
    lines.push('| --- | --- |');
    for (const sc of mod.help.shortcuts) {
      lines.push(`| \`${escCell(sc.keys)}\` | ${escCell(sc.action)} |`);
    }
    lines.push('');
  }
  for (const tip of mod.help.proTips) {
    lines.push(`- **Pro Tip:** ${tip}`);
  }
  lines.push('');
  return lines.join('\n');
}

const audit = featureTutorialRegistry.auditRule12Coverage();

// 1. Page 00: Visual Tutorials Hub
{
  const catRows = TUTORIAL_CATEGORIES.map((c, idx) => {
    const mods = featureTutorialRegistry.listByCategory(c.id);
    const totalSteps = mods.reduce((sum, m) => sum + m.steps.length, 0);
    const totalBeats = mods.reduce((sum, m) => sum + m.showcase.length, 0);
    const slugMap = {
      basics: './tutorials-01-basics-and-onboarding.html',
      workspace: './tutorials-02-workspace-docking-and-states.html',
      design: './tutorials-03-visual-design-and-templates.html',
      language_codegen: './tutorials-04-lui-language-and-codegen.html',
      verification: './tutorials-05-verification-proofs-and-llvm.html',
      debugging_testing: './tutorials-06-testing-debugging-and-vcs.html',
      architecture_ai: './tutorials-07-spatial-3d-ai-and-agents.html',
      build_from_scratch: './tutorials-08-build-from-scratch-workshops.html',
      sample_projects: './tutorials-09-all-66-sample-project-builds.html'
    };
    return `| Track ${idx + 1} | [${c.label}](${slugMap[c.id]}) | ${mods.length} modules | ${totalSteps} steps | ${totalBeats} beats |`;
  }).join('\n');

  const md = `# Interactive Visual Tutorials & From-Scratch Labs (110 Modules)

Welcome to the **LeanUI Visual Tutorials Documentation Section** — the complete online companion to LeanUI Studio's built-in **Rule 12 Interactive Guided Tutorial, Contextual Help & Automated Showcase System**.

Every single feature in LeanUI Studio (**${audit.totalModules} modules**, **${audit.totalSteps} guided steps**, **${audit.totalShowcaseBeats} animated showcase beats**, **${audit.coveredStageModes.length}/${audit.coveredStageModes.length} Stage Modes**, **${audit.coveredDockPanels.length}/${audit.coveredDockPanels.length} Dock Panels**, and **${audit.coveredSampleKeys.length}/${audit.coveredSampleKeys.length} Sample Projects**) is documented here with **real captured live Studio screenshots**, step-by-step **What / Why / How** architectural breakdowns, keyboard shortcuts, and pro tips.

<!-- screen: hub-overview | LeanUI Studio Learning Hub (Alt+G) — 110/110 Rule 12 Verified Modules, 9 Tracks, and Sandbox vs Live App Mode Switcher -->

## Two Dedicated Learning Workspace Modes

LeanUI lets you choose how every tutorial interacts with your workspace directly from the top bar of the Learning Hub (\`Alt+G\`):

| Mode | Badge | What It Does | Best For |
| --- | --- | --- | --- |
| **🧪 Learning Sandbox** | \`🧪 Sandbox\` | Non-destructively snapshots your real live workspace, suspends live auto-save, loads a clean blank canvas or curated lesson preset, builds step-by-step, and **auto-restores your exact live app** on finish or exit (preserving tutorial progress). | Pure hands-on learning, from-scratch workshops, and exploring all 66 sample project builds safely. |
| **⚡ Live App Assist** | \`⚡ Live App\` | Stays inside your currently open project without ever replacing your nodes or solution, surfacing tailored **⚡ In Your App** hints on every step. | Solving real tasks, debugging proofs, or exporting code directly inside your own production project. |

<!-- screen: mode-live-assist | Live Workspace Assist Mode — Compact Collapsible What/Why/How Coachmark with "In Your App" Guidance Overlayed Safely on Your Open Solution -->

## Ultra-Compact Draggable & Minimizable Showcase Mini-Player

Hands-free Automated Showcases use an unobtrusive bottom-right **448px Mini-Player** with a hairline progress bar, drag handle (\`⋮⋮\`), speed control (\`0.75×\`–\`2×\`), 1-click **Minimize (\`−\`)** to a corner chip, and an animated pointer cursor that glides and clicks real Studio UI controls.

<!-- screen: showcase-mini-player | Ultra-Compact Bottom-Right Showcase Mini-Player with Animated Pointer Cursor, Spotlight Ring & Minimize Toggle -->

## 1-Click From-Scratch Build Tours Inside the Sample Gallery

Every single one of LeanUI's **${PRESET_LIST.length} verified sample projects** includes a dedicated 7-step From-Scratch Build Tour and 6-beat Automated Showcase launchable directly from the **Sample Gallery** (\`🎓 Build Tour\` / \`🎬 Showcase\`).

<!-- screen: sample-gallery-tour | Sample Gallery Browser — Launch a 7-Step From-Scratch Build Tour or Automated Showcase for Any of the 66 Samples -->

## Complete 9-Track Curriculum Directory

| Track | Documentation Chapter | Modules | Guided Steps | Showcase Beats |
| --- | --- | --- | --- | --- |
${catRows}

## Quick Launch Inside LeanUI Studio

- Press **\`Alt+G\`** anywhere in Studio to open the Learning Hub.
- Click **\`🎓 Tutorials\`** in the top bar for instant access to all 110 modules.
- Right-click any **Dock Panel tab** to launch that panel's contextual **Guided Tour**, **Automated Showcase**, or **Feature Help**.
- Open **\`Samples ▾\`** and click **\`🎓 Build Tour\`** to watch any sample project construct itself phase-by-phase from 0 nodes.
`;
  writeFileSync(join(outDir, '00-visual-tutorials-hub.md'), md, 'utf8');
}

// 2. Pages 01–07: Feature Tracks 1–7
const TRACK_PAGES = [
  {
    file: '01-basics-and-onboarding.md',
    cat: 'basics',
    title: 'Track 1 · Basics & Onboarding Visual Tutorials',
    intro: 'Master LeanUI Studio from your first 2 minutes: top bar layout, infinite node graph canvas, typed ports & wires, inspector properties, live preview, and time-travel state simulation.',
    heroScreen: { id: 'track-basics-graph', cap: 'Track 1 Live Studio Screen · Node Graph Canvas, Inspector & Live Interactive Preview' }
  },
  {
    file: '02-workspace-docking-and-states.md',
    cat: 'workspace',
    title: 'Track 2 · Workspace, Docking, Split Layouts & IDE States',
    intro: 'Master multi-zone panel docking, automatic layout persistence, Reset to Default State, versioned IDE Snapshots, Solution Explorer, and ⌘K Command Palette workflows.',
    heroScreen: { id: 'track-workspace-layout', cap: 'Track 2 Live Studio Screen · Multi-Zone Docking IDE, Auto-Saved Split Layout & IDE State Manager' }
  },
  {
    file: '03-visual-design-and-templates.md',
    cat: 'design',
    title: 'Track 3 · Visual Design Canvas, Templates & Figma Interop',
    intro: 'Author WCAG-verified design tokens, multi-root ControlTemplates, Artboard/Figma split views, and pixel-accurate visual design systems backed by formal proofs.',
    heroScreen: { id: 'track-design-canvas', cap: 'Track 3 Live Studio Screen · Vector Design Split, Artboards, Tokens & Figma Export' }
  },
  {
    file: '04-lui-language-and-codegen.md',
    cat: 'language_codegen',
    title: 'Track 4 · .lui Graph Language, LSP 3.17 & 45-Target CodeGen',
    intro: 'Round-trip effortlessly between visual graphs and textual `.lui` source code with LSP 3.17 diagnostics, 8 Lean 4 compiler certificates, and deterministic multi-framework code generation.',
    heroScreen: { id: 'track-codegen-lui', cap: 'Track 4 Live Studio Screen · Bidirectional Graph ⇄ .lui Split Editor & Lean 4 Compiler Proofs' }
  },
  {
    file: '05-verification-proofs-and-llvm.md',
    cat: 'verification',
    title: 'Track 5 · Formal Verification, Math Proofs, Osprey & LLVM IR',
    intro: 'Prove init/step induction invariants in-browser with Lean 4 WASM, explore Gentzen natural deduction trees, generate Osprey verified code, and verify proof-carrying SSA GraphIR & LLVM IR.',
    heroScreen: { id: 'track-proofs-math', cap: 'Track 5 Live Studio Screen · Typeset Math Proof Workbench, Gentzen Trees & Lean 4 WASM' }
  },
  {
    file: '06-testing-debugging-and-vcs.md',
    cat: 'debugging_testing',
    title: 'Track 6 · Automated Testing Studio, Debugger, SCM/Git & Terminal',
    intro: 'Run deterministic time-travel debugging, visual regression diffs, Playwright/Appium/Universal E2E test suites, visual graph Git diffs, and integrated WebContainer/TUI terminals.',
    heroScreen: { id: 'track-testing-e2e', cap: 'Track 6 Live Studio Screen · Automated Testing Studio, Visual Regression & E2E Proof Runner' }
  },
  {
    file: '07-spatial-3d-ai-and-agents.md',
    cat: 'architecture_ai',
    title: 'Track 7 · Infinite Spatial Canvas, 3D Orbit, CAD Explode & AI Agents',
    intro: 'Navigate 10,000-node semantic zoom workspaces, inspect exploded 3D WebGL UI/CAD assemblies, and collaborate with proof-constrained AI Agents & MCP servers.',
    heroScreen: { id: 'track-spatial-ai', cap: 'Track 7 Live Studio Screen · Infinite Spatial Canvas, 3D Orbit & Agentic IDE Workbench' }
  }
];

for (const tp of TRACK_PAGES) {
  const mods = featureTutorialRegistry.listByCategory(tp.cat);
  const toc = mods.map((m, i) => `${i + 1}. **${m.title}** (${m.steps.length} steps · ${m.showcase.length} showcase beats · \`${m.difficulty}\`)`).join('\n');
  const body = mods.map((m, i) => renderModuleMarkdown(m, `${i + 1}.`)).join('\n---\n\n');
  const md = `# ${tp.title}

${tp.intro}

<!-- screen: ${tp.heroScreen.id} | ${tp.heroScreen.cap} -->

## Included Feature Tutorials (${mods.length} Modules)

${toc}

---

${body}
`;
  writeFileSync(join(outDir, tp.file), md, 'utf8');
}

// 3. Page 08: All 6 Complex From-Scratch Full-Solution Workshops
{
  const mods = featureTutorialRegistry.listByCategory('build_from_scratch');
  const toc = mods.map((m, i) => `${i + 1}. **${m.title}** (${m.steps.length} steps · ${m.showcase.length} showcase beats · starts from \`0 nodes\`)`).join('\n');
  const body = mods.map((m, i) => renderModuleMarkdown(m, `Workshop ${i + 1}:`)).join('\n---\n\n');
  const md = `# Track 8 · Build Full Solutions From Scratch (6 End-to-End Workshops)

Every workshop in this track begins from an **empty 0-node canvas** inside your safe **🧪 Learning Sandbox** and constructs a complete, formally verified solution layer by layer:

\`0 Nodes (Blank)\` → \`Phase 1: State & Schema\` → \`Phase 2: Actions & Logic\` → \`Phase 3: Invariants & Proofs\` → \`Phase 4: UI Views & Live Preview\` → \`Phase 5: .lui / LLVM / Export\`

Every single step answers **What** is being added, **Why** that architectural choice matters, and **How** LeanUI compiles and mathematically proves it — backed by real captured step-by-step Studio screens below!

## Included Mastery Workshops (${mods.length} Full Solutions)

${toc}

---

${body}
`;
  writeFileSync(join(outDir, '08-build-from-scratch-workshops.md'), md, 'utf8');
}

// 4. Page 09: All 66 Built-In Sample Projects — Complete From-Scratch Build Encyclopedia
{
  const sampleMods = featureTutorialRegistry.listByCategory('sample_projects');
  const presetMap = new Map(PRESET_LIST.map((p) => [p.key, p]));

  const summaryTable = sampleMods
    .map((m, i) => {
      const p = m.samplePresetKey ? presetMap.get(m.samplePresetKey) : null;
      return `| ${i + 1} | \`${m.samplePresetKey}\` | **${escCell(m.shortTitle)}** | ${p ? `${p.nodes.length}n / ${p.edges.length}w` : '—'} | ${m.steps.length} steps | ${m.showcase.length} beats | \`${m.difficulty}\` |`;
    })
    .join('\n');

  const sections = sampleMods
    .map((mod, idx) => {
      const key = mod.samplePresetKey || '';
      const p = presetMap.get(key);
      const featScreen = SAMPLE_FEATURED_SCREENS[key];
      const lines = [];
      lines.push(`## ${idx + 1}. ${mod.title} (\`${key}\`)`);
      lines.push('');
      lines.push(`> **${mod.tagline}**`);
      lines.push(`> **Preset Key:** \`${key}\` · **Graph Size:** \`${p?.nodes.length ?? 0} nodes / ${p?.edges.length ?? 0} wires\` · **Difficulty:** \`${mod.difficulty}\` · **Guided Tour:** \`${mod.steps.length} steps\` · **Showcase:** \`${mod.showcase.length} beats\``);
      lines.push('');
      if (featScreen) {
        lines.push(`<!-- screen: ${featScreen.id} | ${featScreen.cap} -->`);
        lines.push('');
      }
      lines.push(`**Architecture Overview:** ${mod.help.summary}`);
      lines.push('');
      lines.push(`**When to study this sample:** ${mod.help.whenToUse}`);
      lines.push('');
      lines.push('### Progressive From-Scratch Build Phases (What · Why · How)');
      lines.push('');
      mod.steps.forEach((st, si) => {
        lines.push(`- **Step ${si + 1} — ${st.title}:** ${st.body}`);
        if (st.what) lines.push(`  - **What:** ${st.what}`);
        if (st.why) lines.push(`  - **Why:** ${st.why}`);
        if (st.how) lines.push(`  - **How:** ${st.how}`);
      });
      lines.push('');
      return lines.join('\n');
    })
    .join('\n---\n\n');

  const md = `# Track 9 · All ${sampleMods.length} Built-In Sample Projects — From-Scratch Build Guides

Every single one of LeanUI's **${sampleMods.length} verified built-in sample projects** has an interactive, graph-introspected **7-step From-Scratch Build Tutorial** and **6-beat Automated Showcase** built right into LeanUI Studio (launchable from \`Alt+G\` → *Track 9: All Sample Projects* or from the **Sample Gallery** → \`🎓 Build Tour\`).

<!-- screen: sample-gallery-tour | Sample Gallery — Browse & Launch From-Scratch Build Tours for All 66 Verified Sample Projects -->

## Complete Index of All ${sampleMods.length} Sample Project Build Tutorials

| # | Preset Key | Sample Project | Graph Size | Guided Steps | Showcase Beats | Level |
| --- | --- | --- | --- | --- | --- | --- |
${summaryTable}

---

${sections}
`;
  writeFileSync(join(outDir, '09-all-66-sample-project-builds.md'), md, 'utf8');
}

console.log(`Generated 10 Visual Tutorial Documentation pages in ${outDir} covering all ${BUILTIN_FEATURE_TUTORIALS.length} Rule 12 modules.`);
