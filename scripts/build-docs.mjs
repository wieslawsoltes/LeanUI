#!/usr/bin/env node
/**
 * Zero-dependency static Documentation Site generator for LeanUI.
 * Compiles `docs/` into a granular, 3-column, scrollspy-enabled, Cmd+K searchable,
 * Light/Dark-synced HTML documentation portal (for GitHub Pages & Vite dev).
 */
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyLayoutMode,
  applyPreviewViewportPreset,
  clonePreset,
  createDefaultNode,
  createDefaultSolution,
  highlightLuiLine,
  renderLatex,
  renderMathML
} from '../packages/core/dist/index.js';
import { renderDiagramSvg, simulateSampleTimeline } from '../packages/codegen/dist/index.js';
import { generateTutorialStepDiagrams } from './doc-tutorial-diagrams.mjs';
import { generateStudioGranularSnapshots } from './doc-studio-snapshots.mjs';
import { generateArchitectureDiagrams } from './doc-architecture-diagrams.mjs';
import { generateExportDiagrams } from './doc-export-diagrams.mjs';
import { generateLuiDiagrams } from './doc-lui-diagrams.mjs';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const repoRoot = resolve(__dirname, '..');
const docsSrcDir = join(repoRoot, 'docs');

/**
 * Granular Documentation Taxonomy (130 pages total)
 * Includes 15 category-split per-node reference chapters (`docs/nodes/*.md`),
 * 50 export & 44-target guides (`docs/export/*.md`), Mandatory Contributing Rules,
 * and live visual snapshots on EVERY page.
 */
const DOC_SECTIONS = [
  {
    id: 'start',
    domain: 'start',
    icon: '🚀',
    title: 'Getting Started',
    summary: 'Overview, Studio tour, hands-on tutorials & mandatory architecture rules.',
    pages: [
      { file: 'README.md', slug: 'index', label: 'Overview & Docs Hub', badge: 'Hub' },
      { file: '01-getting-started.md', slug: '01-getting-started', label: 'Quick Start & Studio Tour', badge: 'Start' },
      { file: 'guide-build-first-app.md', slug: 'guide-build-first-app', label: 'Tutorial 1 · First Verified App', badge: 'Tutorial' },
      { file: 'guide-build-task-app.md', slug: 'guide-build-task-app', label: 'Tutorial 2 · Styled Task Tracker', badge: 'Tutorial' },
      { file: 'guide-math-and-physics-engine.md', slug: 'guide-math-and-physics-engine', label: 'Tutorial 3 · Atomic Math & Physics', badge: 'Tutorial' },
      { file: 'guide-custom-datasources-and-schemas.md', slug: 'guide-custom-datasources-and-schemas', label: 'Tutorial 4 · Custom DBs & Schemas', badge: 'Tutorial' },
      { file: 'guide-universal-atomic-blocks-and-cloning.md', slug: 'guide-universal-atomic-blocks-and-cloning', label: 'Tutorial 5 · Atomic CoW Cloning', badge: 'Tutorial' },
      { file: 'guide-dcs-scada-hmi-control-systems.md', slug: 'guide-dcs-scada-hmi-control-systems', label: 'Tutorial 6 · DCS / SCADA / HMI', badge: 'Tutorial' },
      { file: 'guide-shaders-webgpu-webgl-ui-pipeline.md', slug: 'guide-shaders-webgpu-webgl-ui-pipeline', label: 'Tutorial 7 · WebGPU Shaders & UI', badge: 'New' },
      { file: 'guide-matrix-dynsys-gpu.md', slug: 'guide-matrix-dynsys-gpu', label: 'Tutorial 8 · Matrix & Dynamic Systems GPU', badge: 'Tutorial' },
      { file: 'guide-vector-design-and-figma-export.md', slug: 'guide-vector-design-and-figma-export', label: 'Tutorial 9 · Vector Design & Figma Export', badge: 'New' },
      { file: 'contributing-mandatory-rules.md', slug: 'contributing-mandatory-rules', label: 'Contributing & Mandatory Rules', badge: 'Rules' }
    ]
  },
  {
    id: 'tutorials',
    domain: 'start',
    icon: '🎓',
    title: 'Visual Tutorials & From-Scratch Labs (110)',
    summary: 'Real captured step-by-step Studio screens for all 38 features, 6 full-solution from-scratch workshops & all 66 built-in sample project builds.',
    pages: [
      { file: 'tutorials/00-visual-tutorials-hub.md', slug: 'tutorials-00-visual-tutorials-hub', label: 'Visual Tutorials Hub (All 110 Modules)', badge: 'Hub' },
      { file: 'tutorials/01-basics-and-onboarding.md', slug: 'tutorials-01-basics-and-onboarding', label: 'Track 1 · Basics & Onboarding', badge: 'Tutorial' },
      { file: 'tutorials/02-workspace-docking-and-states.md', slug: 'tutorials-02-workspace-docking-and-states', label: 'Track 2 · Workspace, Docking & IDE States', badge: 'Tutorial' },
      { file: 'tutorials/03-visual-design-and-templates.md', slug: 'tutorials-03-visual-design-and-templates', label: 'Track 3 · Visual Design & Figma Interop', badge: 'Tutorial' },
      { file: 'tutorials/04-lui-language-and-codegen.md', slug: 'tutorials-04-lui-language-and-codegen', label: 'Track 4 · .lui Language & 45-Target CodeGen', badge: 'Tutorial' },
      { file: 'tutorials/05-verification-proofs-and-llvm.md', slug: 'tutorials-05-verification-proofs-and-llvm', label: 'Track 5 · Formal Proofs, Osprey & LLVM IR', badge: 'Proof' },
      { file: 'tutorials/06-testing-debugging-and-vcs.md', slug: 'tutorials-06-testing-debugging-and-vcs', label: 'Track 6 · Testing Studio, Debugger & VCS', badge: 'Tutorial' },
      { file: 'tutorials/07-spatial-3d-ai-and-agents.md', slug: 'tutorials-07-spatial-3d-ai-and-agents', label: 'Track 7 · Spatial Canvas, 3D & AI Agents', badge: 'Tutorial' },
      { file: 'tutorials/08-build-from-scratch-workshops.md', slug: 'tutorials-08-build-from-scratch-workshops', label: 'Track 8 · 6 From-Scratch Full-Solution Workshops', badge: 'New' },
      { file: 'tutorials/09-all-66-sample-project-builds.md', slug: 'tutorials-09-all-66-sample-project-builds', label: 'Track 9 · All 66 Sample Project Build Guides', badge: 'Ref' }
    ]
  },
  {
    id: 'how-it-works',
    domain: 'how-it-works',
    icon: '🏛️',
    title: 'How LeanUI Works',
    summary: '7-part deep-dive series explaining LeanUI internals, monorepo architecture, formal proofs, compilation & capabilities.',
    pages: [
      { file: 'how-it-works/01-how-leanui-works.md', slug: 'how-it-works-01-how-leanui-works', label: '01 · How LeanUI Works End-to-End', badge: 'New' },
      { file: 'how-it-works/02-monorepo-and-package-architecture.md', slug: 'how-it-works-02-monorepo-and-package-architecture', label: '02 · Monorepo & 16-Package Architecture', badge: 'Arch' },
      { file: 'how-it-works/03-atomic-graph-engine-and-cow.md', slug: 'how-it-works-03-atomic-graph-engine-and-cow', label: '03 · 246-Node Atomic Engine & O(1) CoW', badge: 'Arch' },
      { file: 'how-it-works/04-formal-verification-and-lean4-pipeline.md', slug: 'how-it-works-04-formal-verification-and-lean4-pipeline', label: '04 · 128 Rules & Browser Lean 4 WASM', badge: 'Proof' },
      { file: 'how-it-works/05-multi-target-codegen-and-gpu-compute.md', slug: 'how-it-works-05-multi-target-codegen-and-gpu-compute', label: '05 · 45-Target CodeGen, WGSL & GPU/SIMD', badge: 'Arch' },
      { file: 'how-it-works/06-how-studio-ide-is-built.md', slug: 'how-it-works-06-how-studio-ide-is-built', label: '06 · Inside Studio IDE & 10k Scale', badge: 'Arch' },
      { file: 'how-it-works/07-capabilities-and-real-world-domains.md', slug: 'how-it-works-07-capabilities-and-real-world-domains', label: '07 · Capabilities Panorama (10 Domains)', badge: 'Map' }
    ]
  },
  {
    id: 'lui',
    domain: 'lui',
    icon: 'λ',
    title: 'LeanUI Language (.lui) Handbook (10 Chapters)',
    summary: 'Complete textual graph language specification: EBNF grammar, all 246 NodeKinds, typed wires, 8 Lean 4 compiler proofs, diagnostics, Studio editor, LSP 3.17, CLI/MCP & 8 cookbook recipes.',
    pages: [
      { file: 'lui/00-overview-and-quickstart.md', slug: 'lui-00-overview-and-quickstart', label: 'Ch 0 · Overview & 5-Min Quickstart', badge: 'Hub' },
      { file: 'lui/01-lexical-structure-and-grammar.md', slug: 'lui-01-lexical-structure-and-grammar', label: 'Ch 1 · Lexical Structure & EBNF Grammar', badge: 'Spec' },
      { file: 'lui/02-declarations-annotations-and-all-246-nodes.md', slug: 'lui-02-declarations-annotations-and-all-246-nodes', label: 'Ch 2 · Declarations, Annotations & 246 Kinds', badge: 'Ref' },
      { file: 'lui/03-typed-wires-ports-and-expressions.md', slug: 'lui-03-typed-wires-ports-and-expressions', label: 'Ch 3 · Typed Wires, Ports & Expressions', badge: 'Types' },
      { file: 'lui/04-embedded-lean4-proofs-and-compiler-verification.md', slug: 'lui-04-embedded-lean4-proofs-and-compiler-verification', label: 'Ch 4 · Lean 4 Proofs, Compiler Certs & GraphIR', badge: 'Proof' },
      { file: 'lui/05-diagnostics-and-troubleshooting.md', slug: 'lui-05-diagnostics-and-troubleshooting', label: 'Ch 5 · Diagnostics (LUI001–012) & Quick Fixes', badge: 'Ref' },
      { file: 'lui/06-studio-bidirectional-editor-and-workflows.md', slug: 'lui-06-studio-bidirectional-editor-and-workflows', label: 'Ch 6 · Studio Bidirectional λ .lui Editor', badge: 'IDE' },
      { file: 'lui/07-lsp-protocol-and-external-editors.md', slug: 'lui-07-lsp-protocol-and-external-editors', label: 'Ch 7 · LSP 3.17 Server & External Editors', badge: 'LSP' },
      { file: 'lui/08-cli-mcp-and-programmatic-api.md', slug: 'lui-08-cli-mcp-and-programmatic-api', label: 'Ch 8 · CLI (leanui lang), MCP & TS SDK', badge: 'CLI' },
      { file: 'lui/09-cookbook-real-world-examples.md', slug: 'lui-09-cookbook-real-world-examples', label: 'Ch 9 · Cookbook: 8 Verified .lui Recipes', badge: 'Cookbook' }
    ]
  },
  {
    id: 'studio',
    domain: 'studio',
    icon: '🖥️',
    title: 'Studio IDE & Debugging',
    summary: 'All 15 dockable panels, Source Control & Visual Diff, drag & drop, matte themes, and time-travel debugging.',
    pages: [
      { file: 'guide-studio-panels.md', slug: 'guide-studio-panels', label: 'All 15 Studio Panels & Actions', badge: 'Guide' },
      { file: 'guide-xcode-vs-ide-workbench.md', slug: 'guide-xcode-vs-ide-workbench', label: 'Xcode & Visual Studio Pro IDE Workbench', badge: 'New' },
      { file: 'guide-jetbrains-workbench.md', slug: 'guide-jetbrains-workbench', label: 'JetBrains Pro IDE Workbench (SSR, History, HTTP)', badge: 'New' },
      { file: 'guide-memory-performance-profiling.md', slug: 'guide-memory-performance-profiling', label: 'Memory & Performance Profiling (dotTrace / dotMemory)', badge: 'New' },
      { file: 'guide-ast-refactoring-and-undo-preview.md', slug: 'guide-ast-refactoring-and-undo-preview', label: 'AST Refactoring Engine & Undo/Redo Preview', badge: 'New' },
      { file: 'guide-in-browser-native-compiler.md', slug: 'guide-in-browser-native-compiler', label: 'In-Browser LLVM Native Compiler (Linux/Win/macOS/Android/iOS)', badge: 'New' },
      { file: 'guide-vector-graphics-studio.md', slug: 'guide-vector-graphics-studio', label: 'Dual-Mode Vector Graphics Studio (WYSIWYG ⇄ Graph + Lean 4)', badge: 'New' },
      { file: 'guide-raster-graphics-studio.md', slug: 'guide-raster-graphics-studio', label: 'Dual-Mode Raster Graphics Studio (Photoshop/Corel ⇄ Graph + Lean 4)', badge: 'New' },
      { file: 'guide-cad-2d-3d-studio.md', slug: 'guide-cad-2d-3d-studio', label: '2D & 3D AutoCAD Studio (DXF/DWG ⇄ Graph + Lean 4)', badge: 'New' },
      { file: 'guide-semantic-ontology-engine.md', slug: 'guide-semantic-ontology-engine', label: 'Reusable Semantic & Ontology Engine (OWL 2 / RDFS / SHACL)', badge: 'New' },
      { file: 'guide-pdf-studio.md', slug: 'guide-pdf-studio', label: 'Dual-Mode PDF 1.7 / PDF/A-2b Studio (AcroForm + OCG ⇄ Graph + Lean 4)', badge: 'New' },
      { file: 'guide-markdown-studio.md', slug: 'guide-markdown-studio', label: 'Dual-Mode Markdown Studio (GFM + Mermaid + PDF 1.7 ⇄ Graph + Lean 4)', badge: 'New' },
      { file: 'guide-excel-studio.md', slug: 'guide-excel-studio', label: 'Dual-Mode Microsoft Excel Studio (.xlsx OOXML + Formulas + Charts ⇄ Graph + Lean 4)', badge: 'New' },
      { file: 'guide-html-studio.md', slug: 'guide-html-studio', label: 'Dual-Mode HTML5 & Semantic Web Studio (WYSIWYG / Code + CSS3 + WCAG ⇄ Graph + Lean 4)', badge: 'New' },
      { file: 'guide-visio-studio.md', slug: 'guide-visio-studio', label: 'Dual-Mode Microsoft Visio Studio (.vsdx OPC + 14 Stencils + Swimlanes ⇄ Graph + Lean 4)', badge: 'New' },
      { file: 'guide-guided-tutorials-and-showcases.md', slug: 'guide-guided-tutorials-and-showcases', label: 'Guided Visual Tutorials & Showcases (Rule 12)', badge: 'Rule 12' },
      { file: 'guide-ide-state-manager.md', slug: 'guide-ide-state-manager', label: 'IDE State & Snapshot Manager', badge: 'New' },
      { file: 'guide-ui-ux-hierarchy-and-toolbar-system.md', slug: 'guide-ui-ux-hierarchy-and-toolbar-system', label: 'UI/UX Hierarchy & Command Bar (Rule 9)', badge: 'Rules' },
      { file: 'guide-industrial-grayscale-design-system.md', slug: 'guide-industrial-grayscale-design-system', label: 'Industrial Grayscale Design System (Rule 10)', badge: 'New' },
      { file: 'guide-keyboard-shortcuts-and-context-menus.md', slug: 'guide-keyboard-shortcuts-and-context-menus', label: 'Keyboard Shortcuts & Context Menus', badge: 'Guide' },
      { file: 'guide-drag-and-drop-wysiwyg.md', slug: 'guide-drag-and-drop-wysiwyg', label: 'Universal WYSIWYG Drag & Drop', badge: 'Guide' },
      { file: '06-docking-ide-and-themes.md', slug: '06-docking-ide-and-themes', label: 'Docking, Themes & Shortcuts', badge: 'Guide' },
      { file: '05-debugger-timeline-and-ui-inspector.md', slug: '05-debugger-timeline-and-ui-inspector', label: 'Time-Travel Debug & Inspector', badge: 'Guide' }
    ]
  },
  {
    id: 'modes',
    domain: 'studio',
    icon: '🧭',
    title: 'Stage Modes & Multi-View',
    summary: 'Graph, 10k Flow, Scratchpad, Multi-View, Prototypes, CAD Explode & 3D Orbit.',
    pages: [
      { file: 'guide-studio-modes.md', slug: 'guide-studio-modes', label: 'All 8 Stage Modes Overview', badge: 'Map' },
      { file: 'guide-flow-mode.md', slug: 'guide-flow-mode', label: 'Flow Mode (5–10k Views)', badge: 'Mode' },
      { file: 'guide-scratchpad-testing.md', slug: 'guide-scratchpad-testing', label: 'Scratchpad Live Testing', badge: 'Mode' },
      { file: 'guide-multi-view-mode.md', slug: 'guide-multi-view-mode', label: 'Multi-View Side-by-Side', badge: 'Mode' },
      { file: 'guide-prototype-and-stages.md', slug: 'guide-prototype-and-stages', label: 'Prototypes & 3-Stage MVVM', badge: 'Mode' },
      { file: 'guide-explode-and-3d-orbit.md', slug: 'guide-explode-and-3d-orbit', label: '3D CAD Explode & 3D Orbit', badge: 'Mode' }
    ]
  },
  {
    id: 'controls',
    domain: 'controls',
    icon: '🎨',
    title: 'Controls, Ribbon, Docs & Media',
    summary: 'Reporting, Provable Forms, Office OpenXML, Ribbon, Rich Docs, 2D/3D Canvas & Media DSP.',
    pages: [
      { file: 'guide-reporting-forms-and-office.md', slug: 'guide-reporting-forms-and-office', label: 'Reporting, Forms & Office Suite', badge: 'New' },
      { file: 'guide-office-ribbon-control.md', slug: 'guide-office-ribbon-control', label: 'Office Ribbon Control', badge: 'Guide' },
      { file: 'guide-media-audio-video-dsp.md', slug: 'guide-media-audio-video-dsp', label: 'Audio & Video Media DSP', badge: 'New' },
      { file: 'guide-rich-text-documents.md', slug: 'guide-rich-text-documents', label: 'Rich Text Documents & Export', badge: 'Guide' },
      { file: 'guide-canvas-drawing-and-3d.md', slug: 'guide-canvas-drawing-and-3d', label: '2D Canvas, DrawCtx & 3D WebGL', badge: 'Guide' },
      { file: '08-control-templates-and-visual-verification.md', slug: '08-control-templates-and-visual-verification', label: 'Control Templates & WCAG Design', badge: 'Guide' },
      { file: '10-live-preview-nodes-cad-explode-and-3d-orbit.md', slug: '10-live-preview-nodes-cad-explode-and-3d-orbit', label: 'Live Preview Nodes & ViewCube', badge: 'Guide' }
    ]
  },
  {
    id: 'data',
    domain: 'architecture',
    icon: '🗄️',
    title: 'Data, Domain, ORM & DI/IoC',
    summary: 'Clean Architecture, IoC containers, SQL/ORM, Firebase/REST & multi-screen flows.',
    pages: [
      { file: 'guide-di-ioc-domain-orm-mocking.md', slug: 'guide-di-ioc-domain-orm-mocking', label: 'DI, IoC, Domain, ORM & Mocks', badge: 'Guide' },
      { file: 'guide-data-and-queries.md', slug: 'guide-data-and-queries', label: 'Real Data, SQL, Firebase & APIs', badge: 'Guide' },
      { file: '04-multi-view-stages-and-prototype.md', slug: '04-multi-view-stages-and-prototype', label: 'Multi-Screen Apps & Workflows', badge: 'Guide' }
    ]
  },
  {
    id: 'advanced',
    domain: 'architecture',
    icon: 'λ',
    title: 'Proofs, AI Agents & Hyper-Scale',
    summary: 'Lean 4 verification, AI Agent GenUI/ACP v2, and 10,000+ module architecture.',
    pages: [
      { file: '03-formal-verification-and-proofs.md', slug: '03-formal-verification-and-proofs', label: 'Formal Verification & Lean 4', badge: 'Proof' },
      { file: 'guide-math-notation-and-proof-workbench.md', slug: 'guide-math-notation-and-proof-workbench', label: 'Math Notation & Proof Workbench', badge: 'New' },
      { file: 'guide-ir-to-lean-and-graph-verification.md', slug: 'guide-ir-to-lean-and-graph-verification', label: 'LLVM IrToLean & Self-Verifying GraphIR', badge: 'New' },
      { file: 'guide-sota-llvm-ir-proofs-and-codegen.md', slug: 'guide-sota-llvm-ir-proofs-and-codegen', label: 'SOTA LLVM IR: Alive2 TV, CT Crypto & eBPF WCET', badge: 'New' },
      { file: 'guide-leanui-language-and-compiler.md', slug: 'guide-leanui-language-and-compiler', label: 'LeanUI Language (.lui) & Verified Compiler', badge: 'New' },
      { file: 'guide-lui-lsp-and-editor-integration.md', slug: 'guide-lui-lsp-and-editor-integration', label: 'LSP 3.17 Server & Universal Editor Guide', badge: 'New' },
      { file: 'guide-agents-and-genui.md', slug: 'guide-agents-and-genui', label: 'AI Agents, GenUI & ACP v2', badge: 'AI' },
      { file: '13-large-scale-architecture-and-scratchpad.md', slug: '13-large-scale-architecture-and-scratchpad', label: '10,000+ Scale Architecture', badge: 'Scale' },
      { file: '09-architecture-and-agent-guidelines.md', slug: '09-architecture-and-agent-guidelines', label: 'Architecture & Team Guidelines', badge: 'Arch' }
    ]
  },
  {
    id: 'export',
    domain: 'export',
    icon: '📦',
    title: 'Export & Multi-Target Hub',
    summary: '44-target compilation (including Vue 3, Angular 19, Svelte 5, Solid, Next.js 15, Tcl/Tk, Delphi VCL/FMX/LCL, Plain JS / HTML, Flutter Dart 3 & 7 TUI frameworks), Split Multi-Output Panels, Export Wizard, Export All ZIP, CLI/CI, Figma .fig / Sketch .sketch & Companion Runtimes.',
    pages: [
      { file: 'export/00-export-overview.md', slug: 'export-00-export-overview', label: 'Export Overview · All 44 Targets', badge: 'Hub' },
      { file: 'export/01-export-wizard-and-multi-output.md', slug: 'export-01-export-wizard-and-multi-output', label: 'Split Panels, Export Wizard & Export All', badge: 'Guide' },
      { file: 'export/02-cli-and-automation-export.md', slug: 'export-02-cli-and-automation-export', label: 'CLI Export, CI/CD & MCP Tools', badge: 'CLI' },
      { file: 'export/03-design-and-diagram-export.md', slug: 'export-03-design-and-diagram-export', label: 'Figma (.fig), Sketch & Office Export', badge: 'Design' },
      { file: 'export/04-companion-runtimes-and-feature-parity.md', slug: 'export-04-companion-runtimes-and-feature-parity', label: 'Companion Runtimes & Feature Parity', badge: 'Arch' },
      { file: 'export/05-terminal-ui-tui-export.md', slug: 'export-05-terminal-ui-tui-export', label: 'Terminal UI (TUI) Export · 7 Frameworks', badge: 'New' },
      { file: 'export/06-native-formal-verification-codegen.md', slug: 'export-06-native-formal-verification-codegen', label: 'Native Formal Verification CodeGen (Osprey, Rust, .NET, C++)', badge: 'New' },
      { file: 'guide-full-node-and-26-target-codegen.md', slug: 'guide-full-node-and-26-target-codegen', label: '234-Node & Multi-Target CodeGen Guide', badge: 'Guide' },
      { file: 'guide-figma-and-sketch-file-formats.md', slug: 'guide-figma-and-sketch-file-formats', label: 'Figma (.fig) & Sketch (.sketch) Codec', badge: 'Guide' },
      { file: 'guide-os-integration-hardware-and-mobile.md', slug: 'guide-os-integration-hardware-and-mobile', label: 'OS Integration, Hardware & Mobile', badge: 'Guide' },
      { file: 'guide-cross-framework-ui-capabilities.md', slug: 'guide-cross-framework-ui-capabilities', label: 'Cross-Framework UI Capabilities', badge: 'Guide' }
    ]
  },
  {
    id: 'export-targets',
    domain: 'export',
    icon: '🎯',
    title: '44 Export Target Guides',
    summary: 'Dedicated per-target reference article for every single CodeGen target — Vue 3, Angular 19, Svelte 5, Solid, Next.js 15, Tcl/Tk, Delphi, Plain JS, Flutter, 7 TUI frameworks, Osprey, C#, VB.NET, VB6, optionsSchema, live code & native build steps.',
    pages: [
      { file: 'export/target-lean.md', slug: 'export-target-lean', label: 'Lean 4 Formal Spec (.lean)', badge: 'Formal' },
      { file: 'export/target-html.md', slug: 'export-target-html', label: 'Standalone HTML5 (.html)', badge: 'Web' },
      { file: 'export/target-vanilla-js.md', slug: 'export-target-vanilla-js', label: 'Plain JavaScript / HTML (ES2022 + CSS)', badge: 'Web' },
      { file: 'export/target-react.md', slug: 'export-target-react', label: 'React + TypeScript (Vite)', badge: 'Web' },
      { file: 'export/target-vue.md', slug: 'export-target-vue', label: 'Vue.js 3 (Composition / Options · Pinia)', badge: 'New' },
      { file: 'export/target-angular.md', slug: 'export-target-angular', label: 'Angular 19 (Standalone · Signals / RxJS)', badge: 'New' },
      { file: 'export/target-svelte.md', slug: 'export-target-svelte', label: 'Svelte 5 (Runes · SvelteKit)', badge: 'New' },
      { file: 'export/target-solid.md', slug: 'export-target-solid', label: 'Solid (SolidJS 1.9 Signals)', badge: 'New' },
      { file: 'export/target-nextjs.md', slug: 'export-target-nextjs', label: 'Next.js 15 (App Router · Server Actions)', badge: 'New' },
      { file: 'export/target-flash.md', slug: 'export-target-flash', label: 'Adobe Flash (AS3 / Flex MXML)', badge: 'Web' },
      { file: 'export/target-flutter.md', slug: 'export-target-flutter', label: 'Flutter (Dart 3 · Material 3 & Cupertino)', badge: 'New' },
      { file: 'export/target-react-native.md', slug: 'export-target-react-native', label: 'React Native (TypeScript / Expo)', badge: 'Mobile' },
      { file: 'export/target-android-java.md', slug: 'export-target-android-java', label: 'Android (Java · Views & XML)', badge: 'Mobile' },
      { file: 'export/target-android-kotlin.md', slug: 'export-target-android-kotlin', label: 'Android with Kotlin (Compose)', badge: 'Mobile' },
      { file: 'export/target-ios-uikit.md', slug: 'export-target-ios-uikit', label: 'iOS (UIKit · Swift / Obj-C)', badge: 'Mobile' },
      { file: 'export/target-swiftui.md', slug: 'export-target-swiftui', label: 'iOS & macOS with SwiftUI (Swift 6)', badge: 'Mobile' },
      { file: 'export/target-windows-phone.md', slug: 'export-target-windows-phone', label: 'Windows Phone (C# / VB.NET)', badge: 'Mobile' },
      { file: 'export/target-uno-reactor.md', slug: 'export-target-uno-reactor', label: 'Uno Platform 7 (C# / VB.NET)', badge: 'DotNet' },
      { file: 'export/target-winui.md', slug: 'export-target-winui', label: 'WinUI 3 (C# / VB.NET)', badge: 'DotNet' },
      { file: 'export/target-wpf.md', slug: 'export-target-wpf', label: 'WPF (.NET · C# / VB.NET)', badge: 'DotNet' },
      { file: 'export/target-winforms.md', slug: 'export-target-winforms', label: 'Windows Forms (C# / VB.NET)', badge: 'DotNet' },
      { file: 'export/target-maui.md', slug: 'export-target-maui', label: '.NET MAUI (C# / VB.NET)', badge: 'DotNet' },
      { file: 'export/target-ferroui.md', slug: 'export-target-ferroui', label: 'FerroUI (Rust · rsx! / XAML)', badge: 'Native' },
      { file: 'export/target-osprey.md', slug: 'export-target-osprey', label: 'Osprey (LLVM Effects & WASM)', badge: 'New' },
      { file: 'export/target-win32.md', slug: 'export-target-win32', label: 'Win32 API (Pure C / C++)', badge: 'Native' },
      { file: 'export/target-mfc.md', slug: 'export-target-mfc', label: 'MFC (Microsoft Foundation C++)', badge: 'Native' },
      { file: 'export/target-vb6.md', slug: 'export-target-vb6', label: 'Visual Basic 6.0 (VB6 Classic)', badge: 'Native' },
      { file: 'export/target-delphi.md', slug: 'export-target-delphi', label: 'Delphi / Object Pascal (VCL · FMX · Lazarus)', badge: 'New' },
      { file: 'export/target-appkit.md', slug: 'export-target-appkit', label: 'macOS AppKit (Native Cocoa)', badge: 'Native' },
      { file: 'export/target-qt.md', slug: 'export-target-qt', label: 'Qt 6 (C++20 / QML & Widgets)', badge: 'Native' },
      { file: 'export/target-gtk.md', slug: 'export-target-gtk', label: 'GTK 4 (Linux GNOME · gtkmm4 / C)', badge: 'Native' },
      { file: 'export/target-x11-motif.md', slug: 'export-target-x11-motif', label: 'Linux Native (X11/Motif & Wayland)', badge: 'Native' },
      { file: 'export/target-fltk.md', slug: 'export-target-fltk', label: 'FLTK 1.4 (Cross-Platform C++)', badge: 'Native' },
      { file: 'export/target-tcltk.md', slug: 'export-target-tcltk', label: 'Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic)', badge: 'New' },
      { file: 'export/target-ncurses.md', slug: 'export-target-ncurses', label: 'ncurses (C / C++ POSIX TUI)', badge: 'TUI' },
      { file: 'export/target-ratatui.md', slug: 'export-target-ratatui', label: 'Ratatui (Rust · Crossterm / Termion)', badge: 'TUI' },
      { file: 'export/target-bubbletea.md', slug: 'export-target-bubbletea', label: 'Bubble Tea (Go · Elm TUI + Lip Gloss)', badge: 'TUI' },
      { file: 'export/target-ftxui.md', slug: 'export-target-ftxui', label: 'FTXUI (Modern C++20 Functional TUI)', badge: 'TUI' },
      { file: 'export/target-textual.md', slug: 'export-target-textual', label: 'Textual (Python · Rich Reactive TUI)', badge: 'TUI' },
      { file: 'export/target-terminal-gui.md', slug: 'export-target-terminal-gui', label: 'Terminal.Gui (.NET · C# / VB.NET TUI)', badge: 'TUI' },
      { file: 'export/target-ink.md', slug: 'export-target-ink', label: 'Ink (React + TS · Node / Bun TUI)', badge: 'TUI' },
      { file: 'export/target-llvm-ir.md', slug: 'export-target-llvm-ir', label: 'Raw LLVM IR (.ll · SSA · Multi-Arch)', badge: 'New' },
      { file: 'guide-llvm-ir-workbench.md', slug: 'guide-llvm-ir-workbench', label: 'LLVM IR SSA, Passes & CFG Workbench', badge: 'Guide' },
      { file: 'export/target-win32-asm.md', slug: 'export-target-win32-asm', label: 'Win32 Assembly (x86-64 ASM)', badge: 'Systems' },
      { file: 'export/target-cobol.md', slug: 'export-target-cobol', label: 'COBOL (GnuCOBOL / Enterprise)', badge: 'Systems' },
      { file: 'export/target-fortran.md', slug: 'export-target-fortran', label: 'Fortran (Fortran 2018 / gtk-fortran)', badge: 'Systems' }
    ]
  },
  {
    id: 'testing',
    domain: 'testing',
    icon: '🧪',
    title: 'Automated Testing & Verification Hub',
    summary: 'Unit, Headless UI, Visual Raster Diff, UI/Logic Tree Diff, Property Fuzzing, Automated Testing Studio & CI Reporting.',
    pages: [
      { file: 'testing/00-testing-overview.md', slug: 'testing-00-testing-overview', label: 'Testing & E2E Matrix · All 44 Targets', badge: 'Hub' },
      { file: 'testing/01-universal-e2e-one-graph-all-drivers.md', slug: 'testing-01-universal-e2e-one-graph-all-drivers', label: 'Universal E2E · 8 Drivers from 1 Graph', badge: 'New' },
      { file: 'testing/e2e-appium.md', slug: 'testing-e2e-appium', label: 'Appium 2 E2E (iOS · Android · Win · Mac)', badge: 'E2E' },
      { file: 'testing/e2e-selenium.md', slug: 'testing-e2e-selenium', label: 'Selenium WebDriver 4 & Grid (TS/Py/Java/C#)', badge: 'E2E' },
      { file: 'testing/e2e-browser-runners.md', slug: 'testing-e2e-browser-runners', label: 'Playwright · Cypress · WDIO · Puppeteer · TestCafe · Nightwatch', badge: 'E2E' },
      { file: 'testing/02-all-sample-projects-testing-catalog.md', slug: 'testing-02-all-sample-projects-testing-catalog', label: 'All 94 Sample Project Testing Examples', badge: 'Catalog' },
      { file: 'guide-automated-testing-studio.md', slug: 'guide-automated-testing-studio', label: 'Automated Testing Studio IDE Guide', badge: 'Guide' },
      { file: '27-automated-testing-visual-diff-and-e2e-reference.md', slug: '27-automated-testing-visual-diff-and-e2e-reference', label: 'Visual Diff, Tree Diff & E2E Reference', badge: 'Ref' }
    ]
  },
  {
    id: 'testing-proofs',
    domain: 'testing',
    icon: 'λ',
    title: 'Lean 4 Proof Verification for Testing (6-Part Series)',
    summary: 'Deep-dive 6-part engineering series on combining Lean 4 machine-checked proofs with fuzzing, visual/tree diffs, Appium 2, Selenium Grid 4, and browser E2E.',
    pages: [
      { file: 'testing-proofs/01-why-formal-proofs-plus-e2e-testing.md', slug: 'testing-proofs-01-why-formal-proofs-plus-e2e-testing', label: 'Part 1 · Why Formal Proofs + E2E Beat Either Alone', badge: 'Part 1' },
      { file: 'testing-proofs/02-proving-state-invariants-and-guards.md', slug: 'testing-proofs-02-proving-state-invariants-and-guards', label: 'Part 2 · Proving State Invariants & Action Guards', badge: 'Part 2' },
      { file: 'testing-proofs/03-compiling-e2e-scenarios-to-lean-theorems.md', slug: 'testing-proofs-03-compiling-e2e-scenarios-to-lean-theorems', label: 'Part 3 · Compiling E2E Scenarios to Lean Theorems', badge: 'Part 3' },
      { file: 'testing-proofs/04-property-fuzzing-meets-formal-counterexamples.md', slug: 'testing-proofs-04-property-fuzzing-meets-formal-counterexamples', label: 'Part 4 · Property Fuzzing Meets Counterexamples', badge: 'Part 4' },
      { file: 'testing-proofs/05-visual-and-logic-tree-contract-proofs.md', slug: 'testing-proofs-05-visual-and-logic-tree-contract-proofs', label: 'Part 5 · Visual & Logic Tree Contract Proofs', badge: 'Part 5' },
      { file: 'testing-proofs/06-ci-cd-pipelines-lean-proofs-appium-selenium.md', slug: 'testing-proofs-06-ci-cd-pipelines-lean-proofs-appium-selenium', label: 'Part 6 · CI/CD: Lean Proofs + Appium + Selenium', badge: 'Part 6' }
    ]
  },
  {
    id: 'testing-targets',
    domain: 'testing',
    icon: '✅',
    title: '44 Target Testing & E2E Guides',
    summary: 'Dedicated Unit, Headless UI, Visual/Tree Diff & E2E testing guide for every single compilation target with multiple framework choices.',
    pages: [
      { file: 'testing/testing-lean.md', slug: 'testing-testing-lean', label: 'Lean 4 Testing (Theorems · Plausible)', badge: 'Formal' },
      { file: 'testing/testing-html.md', slug: 'testing-testing-html', label: 'HTML5 Testing (Vitest · Playwright)', badge: 'Web' },
      { file: 'testing/testing-vanilla-js.md', slug: 'testing-testing-vanilla-js', label: 'Plain JS Testing (Vitest · node:test · Playwright)', badge: 'Web' },
      { file: 'testing/testing-react.md', slug: 'testing-testing-react', label: 'React Testing (Vitest · RTL · Playwright · Cypress)', badge: 'Web' },
      { file: 'testing/testing-vue.md', slug: 'testing-testing-vue', label: 'Vue 3 Testing (Vitest · VTU · Playwright)', badge: 'Web' },
      { file: 'testing/testing-angular.md', slug: 'testing-testing-angular', label: 'Angular 19 Testing (Vitest · Jest · Playwright)', badge: 'Web' },
      { file: 'testing/testing-svelte.md', slug: 'testing-testing-svelte', label: 'Svelte 5 Testing (Vitest · Svelte TL · Playwright)', badge: 'Web' },
      { file: 'testing/testing-solid.md', slug: 'testing-testing-solid', label: 'SolidJS Testing (Vitest · Solid TL · Playwright)', badge: 'Web' },
      { file: 'testing/testing-nextjs.md', slug: 'testing-testing-nextjs', label: 'Next.js 15 Testing (Vitest · Jest · Playwright)', badge: 'Web' },
      { file: 'testing/testing-flash.md', slug: 'testing-testing-flash', label: 'Adobe Flash Testing (FlexUnit 4 · Ruffle E2E)', badge: 'Web' },
      { file: 'testing/testing-flutter.md', slug: 'testing-testing-flutter', label: 'Flutter Testing (flutter_test · Goldens · Patrol · Maestro)', badge: 'Mobile' },
      { file: 'testing/testing-react-native.md', slug: 'testing-testing-react-native', label: 'React Native Testing (RNTL · Detox · Maestro)', badge: 'Mobile' },
      { file: 'testing/testing-android-java.md', slug: 'testing-testing-android-java', label: 'Android Java Testing (Robolectric · Espresso)', badge: 'Mobile' },
      { file: 'testing/testing-android-kotlin.md', slug: 'testing-testing-android-kotlin', label: 'Android Kotlin Testing (Compose Test · Paparazzi · Maestro)', badge: 'Mobile' },
      { file: 'testing/testing-ios-uikit.md', slug: 'testing-testing-ios-uikit', label: 'iOS UIKit Testing (XCTest · XCUITest)', badge: 'Mobile' },
      { file: 'testing/testing-swiftui.md', slug: 'testing-testing-swiftui', label: 'SwiftUI Testing (Swift Testing · ViewInspector · XCUITest)', badge: 'Mobile' },
      { file: 'testing/testing-windows-phone.md', slug: 'testing-testing-windows-phone', label: 'Windows Phone Testing (MSTest · xUnit · WinAppDriver)', badge: 'Mobile' },
      { file: 'testing/testing-uno-reactor.md', slug: 'testing-testing-uno-reactor', label: 'Uno Platform 7 Testing (xUnit · NUnit · Uno.UITest)', badge: 'DotNet' },
      { file: 'testing/testing-winui.md', slug: 'testing-testing-winui', label: 'WinUI 3 Testing (MSTest · xUnit · FlaUI)', badge: 'DotNet' },
      { file: 'testing/testing-wpf.md', slug: 'testing-testing-wpf', label: 'WPF Testing (xUnit · Verify.Wpf · FlaUI)', badge: 'DotNet' },
      { file: 'testing/testing-winforms.md', slug: 'testing-testing-winforms', label: 'WinForms Testing (xUnit · Verify.WinForms · FlaUI)', badge: 'DotNet' },
      { file: 'testing/testing-maui.md', slug: 'testing-testing-maui', label: '.NET MAUI Testing (xUnit · Appium · Maestro)', badge: 'DotNet' },
      { file: 'testing/testing-ferroui.md', slug: 'testing-testing-ferroui', label: 'FerroUI Testing (cargo test · insta · AccessKit)', badge: 'Native' },
      { file: 'testing/testing-osprey.md', slug: 'testing-testing-osprey', label: 'Osprey Testing (Osprey Test · WASM Playwright)', badge: 'Native' },
      { file: 'testing/testing-win32.md', slug: 'testing-testing-win32', label: 'Win32 API Testing (GoogleTest · Catch2 · FlaUI)', badge: 'Native' },
      { file: 'testing/testing-mfc.md', slug: 'testing-testing-mfc', label: 'MFC Testing (GoogleTest · CppUnit · FlaUI)', badge: 'Native' },
      { file: 'testing/testing-vb6.md', slug: 'testing-testing-vb6', label: 'VB6 Testing (VBUnit · Rubberduck · UIA E2E)', badge: 'Native' },
      { file: 'testing/testing-delphi.md', slug: 'testing-testing-delphi', label: 'Delphi / Pascal Testing (DUnitX · FPCUnit · VCL E2E)', badge: 'Native' },
      { file: 'testing/testing-appkit.md', slug: 'testing-testing-appkit', label: 'macOS AppKit Testing (Swift Testing · XCUITest)', badge: 'Native' },
      { file: 'testing/testing-qt.md', slug: 'testing-testing-qt', label: 'Qt 6 Testing (QtTest Offscreen · Catch2 · Squish)', badge: 'Native' },
      { file: 'testing/testing-gtk.md', slug: 'testing-testing-gtk', label: 'GTK 4 Testing (GTest · Catch2 · Xvfb · Dogtail)', badge: 'Native' },
      { file: 'testing/testing-x11-motif.md', slug: 'testing-testing-x11-motif', label: 'X11/Motif Testing (CMocka · Xvfb · xdotool)', badge: 'Native' },
      { file: 'testing/testing-fltk.md', slug: 'testing-testing-fltk', label: 'FLTK 1.4 Testing (Catch2 · GoogleTest · Xvfb)', badge: 'Native' },
      { file: 'testing/testing-tcltk.md', slug: 'testing-testing-tcltk', label: 'Tcl/Tk Testing (tcltest · Headless Tk Event E2E)', badge: 'Native' },
      { file: 'testing/testing-ncurses.md', slug: 'testing-testing-ncurses', label: 'ncurses Testing (CMocka PAD · PTY pyte E2E)', badge: 'TUI' },
      { file: 'testing/testing-ratatui.md', slug: 'testing-testing-ratatui', label: 'Ratatui Testing (TestBackend · insta · rexpect)', badge: 'TUI' },
      { file: 'testing/testing-bubbletea.md', slug: 'testing-testing-bubbletea', label: 'Bubble Tea Testing (teatest · Golden · Charm VHS)', badge: 'TUI' },
      { file: 'testing/testing-ftxui.md', slug: 'testing-testing-ftxui', label: 'FTXUI Testing (GoogleTest · Screen::Fixed Buffer)', badge: 'TUI' },
      { file: 'testing/testing-textual.md', slug: 'testing-testing-textual', label: 'Textual Testing (pytest Pilot · SVG Snapshots)', badge: 'TUI' },
      { file: 'testing/testing-terminal-gui.md', slug: 'testing-testing-terminal-gui', label: 'Terminal.Gui Testing (xUnit · FakeDriver · Verify)', badge: 'TUI' },
      { file: 'testing/testing-ink.md', slug: 'testing-testing-ink', label: 'Ink Testing (Vitest · ink-testing-library · PTY)', badge: 'TUI' },
      { file: 'testing/testing-llvm-ir.md', slug: 'testing-testing-llvm-ir', label: 'LLVM IR Testing (lit · FileCheck · Clang FFI · lli)', badge: 'Systems' },
      { file: 'testing/testing-win32-asm.md', slug: 'testing-testing-win32-asm', label: 'Win32 ASM Testing (CMocka FFI · NASM Self-Test)', badge: 'Systems' },
      { file: 'testing/testing-cobol.md', slug: 'testing-testing-cobol', label: 'COBOL Testing (COBOL Check · GCUnit · PTY E2E)', badge: 'Systems' },
      { file: 'testing/testing-fortran.md', slug: 'testing-testing-fortran', label: 'Fortran Testing (test-drive · pFUnit · Fortuno)', badge: 'Systems' }
    ]
  },
  {
    id: 'nodes',
    domain: 'reference',
    icon: '⚛',
    title: 'Node Catalog (246 Kinds · 16 Chapters)',
    summary: 'Complete per-node documentation split into 16 category sub-chapters with Tier 0/1/2 stratification.',
    pages: [
      { file: 'nodes/01-viewmodel-state-logic.md', slug: 'nodes-01-viewmodel-state-logic', label: 'Ch 1 · ViewModel, State & Logic', badge: '19' },
      { file: 'nodes/02-lean4-formal-proofs.md', slug: 'nodes-02-lean4-formal-proofs', label: 'Ch 2 · Lean 4 Proof Language', badge: '5' },
      { file: 'nodes/03-data-domain-orm-di.md', slug: 'nodes-03-data-domain-orm-di', label: 'Ch 3 · Data, Custom DBs, ORM & DI', badge: '23' },
      { file: 'nodes/04-ui-layout-navigation-controls.md', slug: 'nodes-04-ui-layout-navigation-controls', label: 'Ch 4 · UI Atoms, Layout & Controls', badge: '45' },
      { file: 'nodes/05-design-templates-resources.md', slug: 'nodes-05-design-templates-resources', label: 'Ch 5 · Design, Styles & Templates', badge: '10' },
      { file: 'nodes/06-math-and-physics-engine.md', slug: 'nodes-06-math-and-physics-engine', label: 'Ch 6 · Atomic Math & Physics', badge: '5' },
      { file: 'nodes/07-graphics-2d-3d-primitives.md', slug: 'nodes-07-graphics-2d-3d-primitives', label: 'Ch 7 · 2D Canvas & 3D WebGL', badge: '13' },
      { file: 'nodes/08-rich-text-documents.md', slug: 'nodes-08-rich-text-documents', label: 'Ch 8 · Rich Text Documents', badge: '10' },
      { file: 'nodes/09-media-audio-video-dsp.md', slug: 'nodes-09-media-audio-video-dsp', label: 'Ch 9 · Audio & Video Media DSP', badge: '10' },
      { file: 'nodes/10-office-ribbon-controls.md', slug: 'nodes-10-office-ribbon-controls', label: 'Ch 10 · Office Ribbon Controls', badge: '6' },
      { file: 'nodes/11-reporting-forms-office-openxml.md', slug: 'nodes-11-reporting-forms-office-openxml', label: 'Ch 11 · Reporting, Forms & Office', badge: '14' },
      { file: 'nodes/12-dcs-scada-hmi-industrial.md', slug: 'nodes-12-dcs-scada-hmi-industrial', label: 'Ch 12 · Industrial DCS / SCADA / HMI', badge: '12' },
      { file: 'nodes/13-shaders-webgpu-webgl-gpu-pipeline.md', slug: 'nodes-13-shaders-webgpu-webgl-gpu-pipeline', label: 'Ch 13 · WGSL Shaders & GPU Pipeline', badge: '12' },
      { file: 'nodes/14-matrix-dynsys-webgpu.md', slug: 'nodes-14-matrix-dynsys-webgpu', label: 'Ch 14 · Matrix & Dynamic Systems GPU', badge: '12' },
      { file: 'nodes/15-vector-design-autolayout-tokens.md', slug: 'nodes-15-vector-design-autolayout-tokens', label: 'Ch 15 · Vector Design & Auto-Layout', badge: '12' },
      { file: 'nodes/16-automated-testing-and-verification.md', slug: 'nodes-16-automated-testing-and-verification', label: 'Ch 16 · Automated Testing & E2E', badge: '12' }
    ]
  },
  {
    id: 'reference',
    domain: 'reference',
    icon: '📚',
    title: 'Technical Reference',
    summary: 'Graph architecture, verifier codes, 44 CodeGen targets, CLI, Agentic IDE (Rule 11), VCS/Git & 76-tool MCP.',
    pages: [
      { file: '02-graph-editor-and-nodes.md', slug: '02-graph-editor-and-nodes', label: 'Node Catalog Hub (234 Kinds)', badge: 'Ref' },
      { file: '24-vector-design-heuristics-and-figma-export-reference.md', slug: '24-vector-design-heuristics-and-figma-export-reference', label: 'Vector Design & Figma Export Ref', badge: 'New' },
      { file: '25-agentic-ide-and-context-protocol-reference.md', slug: '25-agentic-ide-and-context-protocol-reference', label: 'Agentic IDE & Rule 11 Protocol', badge: 'New' },
      { file: '26-revision-control-visual-diff-and-git-reference.md', slug: '26-revision-control-visual-diff-and-git-reference', label: 'Revision Control, Visual Diff & Git', badge: 'New' },
      { file: '23-shaders-webgpu-webgl-reference.md', slug: '23-shaders-webgpu-webgl-reference', label: 'WebGPU / WebGL2 Shaders Ref', badge: 'New' },
      { file: '22-dcs-scada-hmi-reference.md', slug: '22-dcs-scada-hmi-reference', label: 'DCS / SCADA / HMI Reference', badge: 'Ref' },
      { file: '21-universal-atomic-blocks-cow-reference.md', slug: '21-universal-atomic-blocks-cow-reference', label: 'Universal Atomic & CoW Ref', badge: 'Ref' },
      { file: '20-custom-datasources-and-schemas-reference.md', slug: '20-custom-datasources-and-schemas-reference', label: 'Custom DBs & Visual Schemas Ref', badge: 'Ref' },
      { file: '19-reporting-forms-office-reference.md', slug: '19-reporting-forms-office-reference', label: 'Reporting, Forms & Office Ref', badge: 'Ref' },
      { file: '18-office-ribbon-control-reference.md', slug: '18-office-ribbon-control-reference', label: 'Office Ribbon Reference', badge: 'Ref' },
      { file: '17-media-audio-video-dsp-reference.md', slug: '17-media-audio-video-dsp-reference', label: 'Audio & Video Media DSP Ref', badge: 'Ref' },
      { file: '16-rich-text-documents-reference.md', slug: '16-rich-text-documents-reference', label: 'Rich Text Documents Ref', badge: 'Ref' },
      { file: '15-graphics-2d-3d-reference.md', slug: '15-graphics-2d-3d-reference', label: '2D Canvas & 3D WebGL Ref', badge: 'Ref' },
      { file: '14-di-domain-orm-reference.md', slug: '14-di-domain-orm-reference', label: 'DI, Domain, ORM & Mock Ref', badge: 'Ref' },
      { file: '07-codegen-cli-and-mcp.md', slug: '07-codegen-cli-and-mcp', label: 'CodeGen, CLI, MCP & ACP v2', badge: 'Ref' }
    ]
  }
];

const TOP_DOMAINS = [
  { id: 'start', label: 'Start', href: './index.html' },
  { id: 'how-it-works', label: 'How It Works', href: './how-it-works-01-how-leanui-works.html' },
  { id: 'lui', label: 'λ .lui', href: './lui-00-overview-and-quickstart.html' },
  { id: 'export', label: 'Export (45)', href: './export-00-export-overview.html' },
  { id: 'testing', label: 'Testing (44)', href: './testing-00-testing-overview.html' },
  { id: 'studio', label: 'Studio', href: './guide-studio-modes.html' },
  { id: 'controls', label: 'Controls', href: './guide-office-ribbon-control.html' },
  { id: 'architecture', label: 'Data & Proofs', href: './03-formal-verification-and-proofs.html' },
  { id: 'reference', label: 'Reference', href: './02-graph-editor-and-nodes.html' }
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(text) {
  return String(text)
    .replace(/`([^`]+)`/g, '$1')
    .replace(/<[^>]+>/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

let currentSourceSubdir = '';

function rewriteHref(rawHref) {
  const href = rawHref.trim();
  if (/^(https?:|mailto:|#)/i.test(href)) return href;
  const [pathPart, hashPart] = href.split('#');
  let target = pathPart;
  if (target === './README.md' || target === 'README.md' || target === '../README.md') {
    target = './index.html';
  } else if (target === '../CONTRIBUTING.md' || target === './CONTRIBUTING.md' || target === 'CONTRIBUTING.md') {
    target = './contributing-mandatory-rules.html';
  } else if (/^(\.\.\/|\.\/)?nodes\/(.+)\.md$/.test(target)) {
    target = target.replace(/^(\.\.\/|\.\/)?nodes\/(.+)\.md$/, './nodes-$2.html');
  } else if (/^(\.\.\/|\.\/)?how-it-works\/(.+)\.md$/.test(target)) {
    target = target.replace(/^(\.\.\/|\.\/)?how-it-works\/(.+)\.md$/, './how-it-works-$2.html');
  } else if (/^(\.\.\/|\.\/)?lui\/(.+)\.md$/.test(target)) {
    target = target.replace(/^(\.\.\/|\.\/)?lui\/(.+)\.md$/, './lui-$2.html');
  } else if (/^(\.\.\/|\.\/)?export\/(.+)\.md$/.test(target)) {
    target = target.replace(/^(\.\.\/|\.\/)?export\/(.+)\.md$/, './export-$2.html');
  } else if (/^(\.\.\/|\.\/)?testing\/(.+)\.md$/.test(target)) {
    target = target.replace(/^(\.\.\/|\.\/)?testing\/(.+)\.md$/, './testing-$2.html');
  } else if (/^(\.\.\/|\.\/)?testing-proofs\/(.+)\.md$/.test(target)) {
    target = target.replace(/^(\.\.\/|\.\/)?testing-proofs\/(.+)\.md$/, './testing-proofs-$2.html');
  } else if (target.startsWith('../') && target.endsWith('.md')) {
    target = './' + target.slice(3).replace(/\.md$/, '.html');
  } else if (currentSourceSubdir && /^\.\/[^/]+\.md$/.test(target)) {
    target = `./${currentSourceSubdir}-${target.slice(2).replace(/\.md$/, '.html')}`;
  } else if (target.endsWith('.md')) {
    target = target.replace(/\.md$/, '.html');
  }
  return hashPart ? `${target}#${hashPart}` : target;
}

function renderInline(md) {
  const codeTokens = [];
  let text = md.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  // Inline MathML for $...$ expressions (skipping currency amounts like $10 ... $20)
  text = text.replace(/(^|[^\\$])\$([^\s$](?:[^$\n]*?[^\s$])?)\$(?!\$)/g, (full, pre, expr) => {
    if (/^\d[\d,.\s]*(?:k|m|b)?$/i.test(expr.trim())) return full;
    const idx = codeTokens.length;
    codeTokens.push(`<span class="doc-math-inline">${renderMathML(expr, { display: 'inline' })}</span>`);
    return `${pre}\u0000CODE${idx}\u0000`;
  });

  text = escapeHtml(text);

  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const href = rewriteHref(url);
    const isExt = /^https?:\/\//i.test(href);
    const extra = isExt ? ' target="_blank" rel="noopener"' : '';
    return `<a href="${escapeHtml(href)}"${extra}>${label}</a>`;
  });

  text = text.replace(/(^|[\s(>])(https?:\/\/[^\s<)]+)/g, (_, pre, url) => {
    return `${pre}<a href="${url}" target="_blank" rel="noopener">${url}</a>`;
  });

  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');

  text = text.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)]);
  return text;
}

function splitTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  const cells = [];
  let cur = '';
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      cur += '|';
      i++;
    } else if (trimmed[i] === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += trimmed[i];
    }
  }
  cells.push(cur.trim());
  return cells;
}

function isTableSeparator(line) {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  const headings = [];
  const usedSlugs = new Map();
  let hasMermaid = false;

  const nextSlug = (rawText) => {
    const base = slugify(rawText) || 'section';
    const count = usedSlugs.get(base) || 0;
    usedSlugs.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    const diagMatch = line.trim().match(/^<!--\s*diagram:\s*([a-z0-9_-]+)(?:\s*\|\s*(.+?))?\s*-->$/i);
    if (diagMatch) {
      const id = diagMatch[1];
      const caption = (diagMatch[2] || id).trim();
      html.push(
        `<figure class="doc-diagram" data-diagram-id="${escapeHtml(id)}">
          <div class="doc-diagram-bar">
            <span class="doc-diagram-tag">LIVE GENERATED SVG · AUTO-UPDATED ON BUILD</span>
            <div class="doc-diagram-acts">
              <button type="button" class="copy-code-btn" data-zoom-diagram="${escapeHtml(id)}" data-zoom-caption="${escapeHtml(caption)}">⤢ Zoom</button>
              <a class="copy-code-btn doc-diagram-open" href="./assets/diagrams/${escapeHtml(id)}.svg" target="_blank" rel="noopener">Open SVG ↗</a>
            </div>
          </div>
          <div class="doc-diagram-stage" data-zoom-diagram="${escapeHtml(id)}" data-zoom-caption="${escapeHtml(caption)}" title="Click to enlarge diagram">
            <img class="doc-diagram-img diagram-light" src="./assets/diagrams/${escapeHtml(id)}.svg" alt="${escapeHtml(caption)}" loading="lazy" />
            <img class="doc-diagram-img diagram-dark" src="./assets/diagrams/${escapeHtml(id)}-dark.svg" alt="${escapeHtml(caption)}" loading="lazy" />
          </div>
          <figcaption class="doc-diagram-cap">${renderInline(caption)}</figcaption>
        </figure>`
      );
      i++;
      continue;
    }

    const screenMatch = line.trim().match(/^<!--\s*screen:\s*([a-z0-9_-]+)(?:\s*\|\s*(.+?))?\s*-->$/i);
    if (screenMatch) {
      const id = screenMatch[1];
      const caption = (screenMatch[2] || id).trim();
      const src = `./assets/tutorials/${escapeHtml(id)}.png`;
      html.push(
        `<figure class="doc-diagram doc-screen" data-screen-id="${escapeHtml(id)}">
          <div class="doc-diagram-bar">
            <span class="doc-diagram-tag">CAPTURED LIVE STUDIO SCREEN · REAL APP WALKTHROUGH</span>
            <div class="doc-diagram-acts">
              <button type="button" class="copy-code-btn" data-zoom-src="${src}" data-zoom-caption="${escapeHtml(caption)}">⤢ Zoom</button>
              <a class="copy-code-btn doc-diagram-open" href="${src}" target="_blank" rel="noopener">Open PNG ↗</a>
            </div>
          </div>
          <div class="doc-diagram-stage" data-zoom-src="${src}" data-zoom-caption="${escapeHtml(caption)}" title="Click to enlarge captured Studio screen">
            <img class="doc-diagram-img" style="display:block;width:100%;height:auto;border-radius:4px" src="${src}" alt="${escapeHtml(caption)}" loading="lazy" />
          </div>
          <figcaption class="doc-diagram-cap">${renderInline(caption)}</figcaption>
        </figure>`
      );
      i++;
      continue;
    }

    if (/^<!--[\s\S]*-->$/.test(line.trim())) {
      i++;
      continue;
    }

    // Display math block: $$ ... $$ (single-line or multi-line)
    if (line.trim().startsWith('$$')) {
      const trimmed = line.trim();
      let mathSrc = '';
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        mathSrc = trimmed.slice(2, -2).trim();
        i++;
      } else {
        const mLines = [];
        const restFirst = trimmed.slice(2).trim();
        if (restFirst) mLines.push(restFirst);
        i++;
        while (i < lines.length && !lines[i].trim().endsWith('$$')) {
          mLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          const tail = lines[i].trim().slice(0, -2).trim();
          if (tail) mLines.push(tail);
          i++;
        }
        mathSrc = mLines.join(' ').trim();
      }
      if (mathSrc) {
        const tex = renderLatex(mathSrc);
        html.push(
          `<div class="doc-math-wrap"><div class="doc-math-bar"><span class="doc-math-lang">MathML · Typeset Proof Formula</span><button type="button" class="copy-code-btn" data-copy-math-tex="${escapeHtml(tex)}">Copy LaTeX</button></div><div class="doc-math-display">${renderMathML(mathSrc, { display: 'block' })}</div></div>`
        );
      }
      continue;
    }

    const fenceMatch = line.match(/^```(\S*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || 'text';
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      const rawCode = codeLines.join('\n');
      if (lang.toLowerCase() === 'mermaid') {
        hasMermaid = true;
        html.push(
          `<div class="mermaid-wrap"><div class="mermaid-bar"><span class="mermaid-lang">Mermaid Diagram</span><button type="button" class="copy-code-btn" data-copy-mermaid>Copy Source</button></div><div class="mermaid-stage" data-mermaid-src="${escapeHtml(rawCode)}"><pre class="mermaid">${escapeHtml(rawCode)}</pre></div></div>`
        );
      } else if (lang.toLowerCase() === 'math') {
        const exprs = rawCode.split('\n').map((l) => l.trim()).filter(Boolean);
        const tex = exprs.map((e) => renderLatex(e)).join(' \\\\ ');
        const rendered = exprs.map((e) => renderMathML(e, { display: 'block' })).join('');
        html.push(
          `<div class="doc-math-wrap"><div class="doc-math-bar"><span class="doc-math-lang">Typeset MathML Block</span><button type="button" class="copy-code-btn" data-copy-math-tex="${escapeHtml(tex)}">Copy LaTeX</button></div><div class="doc-math-display">${rendered}</div></div>`
        );
      } else if (lang.toLowerCase() === 'lui') {
        const highlighted = rawCode.split('\n').map((ln) => highlightLuiLine(ln)).join('\n');
        html.push(
          `<div class="code-wrap"><div class="code-bar"><span class="code-lang">LeanUI (.lui)</span><button type="button" class="copy-code-btn">Copy</button></div><pre><code class="lang-lui">${highlighted}</code></pre></div>`
        );
      } else {
        html.push(
          `<div class="code-wrap"><div class="code-bar"><span class="code-lang">${escapeHtml(lang)}</span><button type="button" class="copy-code-btn">Copy</button></div><pre><code class="lang-${escapeHtml(lang)}">${escapeHtml(rawCode)}</code></pre></div>`
        );
      }
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      html.push('<hr />');
      i++;
      continue;
    }

    const hMatch = line.match(/^(#{1,4})\s+(.+?)\s*#*$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const rawTitle = hMatch[2].trim();
      const id = nextSlug(rawTitle);
      if (level === 2 || level === 3) {
        headings.push({
          level,
          id,
          text: rawTitle.replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1')
        });
      }
      // tabindex="-1" lets fragment anchor navigation move keyboard focus cleanly (per `scrollspy` guide)
      html.push(
        `<h${level} id="${id}" tabindex="-1">${renderInline(rawTitle)}<a class="h-anchor" href="#${id}" aria-label="Copy link to section ${escapeHtml(rawTitle)}">#</a></h${level}>`
      );
      i++;
      continue;
    }

    if (line.trimStart().startsWith('>')) {
      const qLines = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      const alertMatch = qLines[0]?.trim().match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
      if (alertMatch) {
        const kind = alertMatch[1].toLowerCase();
        const restFirst = alertMatch[2] ? [alertMatch[2]] : [];
        const innerRes = renderMarkdown([...restFirst, ...qLines.slice(1)].join('\n'));
        if (innerRes.hasMermaid) hasMermaid = true;
        const labels = { note: 'Note', tip: 'Tip', important: 'Important', warning: 'Warning', caution: 'Caution' };
        html.push(
          `<blockquote class="doc-callout callout-${kind}"><div class="callout-title">${labels[kind] || kind}</div>${innerRes.html}</blockquote>`
        );
      } else {
        const innerRes = renderMarkdown(qLines.join('\n'));
        if (innerRes.hasMermaid) hasMermaid = true;
        html.push(`<blockquote class="doc-callout">${innerRes.html}</blockquote>`);
      }
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      const sepCells = splitTableRow(lines[i + 1]);
      const aligns = sepCells.map((c) => {
        if (c.startsWith(':') && c.endsWith(':')) return 'center';
        if (c.endsWith(':')) return 'right';
        return 'left';
      });
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      const thHtml = headers
        .map((h, idx) => `<th style="text-align:${aligns[idx] || 'left'}">${renderInline(h)}</th>`)
        .join('');
      const trHtml = rows
        .map(
          (r) =>
            `<tr>${headers
              .map((_, idx) => `<td style="text-align:${aligns[idx] || 'left'}">${renderInline(r[idx] ?? '')}</td>`)
              .join('')}</tr>`
        )
        .join('');
      html.push(`<div class="table-wrap"><table><thead><tr>${thHtml}</tr></thead><tbody>${trHtml}</tbody></table></div>`);
      continue;
    }

    if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const tag = ordered ? 'ol' : 'ul';
      const items = [];
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
        const curLine = lines[i];
        const indent = curLine.match(/^(\s*)/)[1].length;
        const content = curLine.replace(/^\s*([-*+]|\d+\.)\s+/, '');
        i++;
        const subItems = [];
        let extraHtml = '';
        while (i < lines.length && lines[i].trim()) {
          const nextIndent = lines[i].match(/^(\s*)/)[1].length;
          if (nextIndent > indent && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
            subItems.push(lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, ''));
            i++;
          } else if (nextIndent >= indent + 2 && /^<!--[\s\S]*-->$/.test(lines[i].trim())) {
            i++;
          } else if (nextIndent >= indent + 2 && lines[i].trim().startsWith('```')) {
            const lang = lines[i].trim().slice(3) || 'text';
            const codeLines = [];
            i++;
            while (i < lines.length && !lines[i].trim().startsWith('```')) {
              codeLines.push(lines[i].replace(new RegExp(`^\\s{0,${nextIndent}}`), ''));
              i++;
            }
            i++;
            if (lang.toLowerCase() === 'lui') {
              const highlighted = codeLines.map((ln) => highlightLuiLine(ln)).join('\n');
              extraHtml += `<div class="code-wrap"><div class="code-bar"><span class="code-lang">LeanUI (.lui)</span><button type="button" class="copy-code-btn">Copy</button></div><pre><code class="lang-lui">${highlighted}</code></pre></div>`;
            } else {
              extraHtml += `<div class="code-wrap"><div class="code-bar"><span class="code-lang">${escapeHtml(lang)}</span><button type="button" class="copy-code-btn">Copy</button></div><pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre></div>`;
            }
          } else if (nextIndent >= indent + 2 && !/^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
            extraHtml += ` ${renderInline(lines[i].trim())}`;
            i++;
          } else {
            break;
          }
        }
        const subHtml = subItems.length
          ? `<ul>${subItems.map((s) => `<li>${renderInline(s)}</li>`).join('')}</ul>`
          : '';
        items.push(`<li>${renderInline(content)}${extraHtml}${subHtml}</li>`);
      }
      html.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    const pLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith('```') &&
      !lines[i].startsWith('#') &&
      !lines[i].trimStart().startsWith('>') &&
      !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i].trim()) &&
      !/^\s*([-*+]|\d+\.)\s+/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    html.push(`<p>${renderInline(pLines.join(' '))}</p>`);
  }

  return { html: html.join('\n'), headings, hasMermaid };
}

const HOME_QUICKSTART_CARDS = `
<div class="hero-cards">
  <a class="hero-card" href="./lui-00-overview-and-quickstart.html">
    <span class="hero-card-kicker">λ 10-Chapter Handbook</span>
    <strong>LeanUI Graph Language (.lui) &amp; LSP 3.17</strong>
    <span>Author verified 246-node graphs in text with 100% lossless Graph ⇄ .lui ⇄ UI sync, 8 Lean 4 compiler proofs, reusable LSP server, CLI, MCP &amp; 8 verified recipes.</span>
  </a>
  <a class="hero-card" href="./export-00-export-overview.html">
    <span class="hero-card-kicker">📦 44 CodeGen Targets</span>
    <strong>Export Hub &amp; All 44 Target Guides</strong>
    <span>Compile one verified graph to Vue 3, Angular 19, Svelte 5, Solid, Next.js 15, React, Plain JS, Tcl/Tk, Delphi, Flutter, 7 TUI frameworks, Osprey, SwiftUI, Compose, .NET C#/VB.NET, VB6, Qt 6, GTK 4, Rust &amp; Systems.</span>
  </a>
  <a class="hero-card" href="./export-05-terminal-ui-tui-export.html">
    <span class="hero-card-kicker">🖥️ 7 Native TUI Targets</span>
    <strong>Terminal UI (TUI) Export Chapter</strong>
    <span>Generate verified keyboard-first terminal apps for ncurses (C/C++), Ratatui (Rust), Bubble Tea (Go), FTXUI (C++20), Textual (Python), Terminal.Gui (.NET C#/VB.NET) &amp; Ink (React+TS).</span>
  </a>
  <a class="hero-card" href="./how-it-works-01-how-leanui-works.html">
    <span class="hero-card-kicker">🏛️ Architecture Deep-Dive</span>
    <strong>How LeanUI Works (7-Part Series)</strong>
    <span>Explore the monorepo architecture, 234-node CoW graph engine, Lean 4 WASM proofs, WebGPU &amp; capabilities.</span>
  </a>
  <a class="hero-card" href="./guide-build-first-app.html">
    <span class="hero-card-kicker">🚀 5-Min Tutorial</span>
    <strong>Build Your First Verified App</strong>
    <span>Create state, actions, Lean 4 invariants, live UI, and export verified multi-platform applications.</span>
  </a>
  <a class="hero-card" href="./guide-studio-modes.html">
    <span class="hero-card-kicker">🧭 8 Stage Modes</span>
    <strong>Graph, 10k Flow, Scratchpad &amp; 3D CAD</strong>
    <span>Master every Studio stage: 10,000-view Flow, Scratchpad test boards, Multi-View, Explode &amp; Orbit.</span>
  </a>
  <a class="hero-card" href="./02-graph-editor-and-nodes.html">
    <span class="hero-card-kicker">📚 Complete Lookup</span>
    <strong>Browse All 234 Typed Node Kinds</strong>
    <span>Port-by-port reference across 15 chapters: Lean 4, Domain, UI, OS/Hardware, Physics, Shaders, DCS &amp; Matrix/ODE.</span>
  </a>
</div>`;

function buildHomeTopicDirectory(flatPages) {
  const pills = [
    `<button type="button" class="hub-pill active" data-hub-cat="all" aria-pressed="true">All Topics (${flatPages.length})</button>`,
    ...DOC_SECTIONS.map((sec) => {
      const count = flatPages.filter((p) => p.sectionId === sec.id).length;
      return `<button type="button" class="hub-pill" data-hub-cat="${sec.id}" aria-pressed="false">${sec.icon} ${escapeHtml(sec.title)} (${count})</button>`;
    })
  ].join('');

  const cards = DOC_SECTIONS.map((sec) => {
    const secPages = flatPages.filter((p) => p.sectionId === sec.id && p.slug !== 'index');
    if (secPages.length === 0) return '';
    return `
      <section class="hub-section" data-hub-section="${sec.id}">
        <div class="hub-sec-head">
          <div class="hub-sec-title"><span aria-hidden="true">${sec.icon}</span> ${escapeHtml(sec.title)}</div>
          <p class="hub-sec-desc">${escapeHtml(sec.summary)}</p>
        </div>
        <div class="hub-grid">
          ${secPages
            .map(
              (p) => `<a class="hub-card" href="./${p.href}">
                <div class="hub-card-top">
                  <strong>${escapeHtml(p.label)}</strong>
                  <span class="nav-badge badge-${(p.badge || 'guide').toLowerCase()}">${escapeHtml(p.badge || 'Guide')}</span>
                </div>
                <span class="hub-card-meta">${p.readMins} min read · ${p.headings.length} sections</span>
              </a>`
            )
            .join('')}
        </div>
      </section>`;
  }).join('');

  return `
  <section class="hub-directory" aria-label="Granular Documentation Directory">
    <div class="hub-dir-head">
      <h2 id="topic-directory" tabindex="-1">Browse All Documentation by Topic<a class="h-anchor" href="#topic-directory" aria-label="Link to Topic Directory">#</a></h2>
      <div class="hub-pills" role="group" aria-label="Filter documentation categories">${pills}</div>
    </div>
    ${cards}
  </section>`;
}

const DOCS_CSS = `:root {
  color-scheme: light dark;
  --bg: #f8f9fb;
  --bg-subtle: #eceef1;
  --surface: #ffffff;
  --surface-alt: #e2e5ea;
  --border: #cfd4dc;
  --border-strong: #adb5c2;
  --text: #1a1e24;
  --text-2: #444c57;
  --muted: #646e7c;
  --accent: #25589c;
  --accent-fg: #ffffff;
  --accent-soft: rgba(37, 88, 156, 0.10);
  --accent-border: rgba(37, 88, 156, 0.28);
  --signal-focus: #25589c;
  --code-bg: #1c1f25;
  --code-fg: #e2e5ea;
  --inline-code-bg: #eef0f3;
  --inline-code-fg: #1a1e24;
  --topbar-h: 54px;
}
:root[data-theme="dark"] {
  --bg: #16181c;
  --bg-subtle: #1d2025;
  --surface: #22262c;
  --surface-alt: #292d35;
  --border: #343942;
  --border-strong: #474f5c;
  --text: #e2e5ea;
  --text-2: #aeb5c0;
  --muted: #7d8593;
  --accent: #5b90d8;
  --accent-fg: #16181c;
  --accent-soft: rgba(91, 144, 216, 0.14);
  --accent-border: rgba(91, 144, 216, 0.32);
  --signal-focus: #5b90d8;
  --code-bg: #111317;
  --code-fg: #d8dce3;
  --inline-code-bg: #262a31;
  --inline-code-fg: #e2e5ea;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
html, body {
  margin: 0; padding: 0;
  background: var(--bg); color: var(--text);
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 15px; line-height: 1.7;
  -webkit-font-smoothing: antialiased;
}
body {
  container-type: scroll-state;
}
a { color: var(--signal-focus); text-decoration: none; }
a:hover { text-decoration: underline; }
:focus-visible { outline: 2px solid var(--signal-focus); outline-offset: 2px; }

/* Reading Progress Hairline */
.read-progress {
  position: fixed; top: 0; left: 0; z-index: 60;
  height: 3px; width: 0%; background: var(--accent);
  pointer-events: none; transition: width 0.08s linear;
}

/* Sticky Top Navigation Bar */
.topbar {
  position: sticky; top: 0; z-index: 40; height: var(--topbar-h);
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 0 18px; background: color-mix(in srgb, var(--surface) 92%, transparent);
  backdrop-filter: blur(12px); border-bottom: 1px solid var(--border);
}
.topbar-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
.brand { display: inline-flex; align-items: center; gap: 8px; font-weight: 800; font-size: 15px; color: var(--text); letter-spacing: -0.015em; white-space: nowrap; }
.brand:hover { text-decoration: none; }
.brand-badge { font-size: 10.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); }

.top-domains { display: flex; align-items: center; gap: 2px; margin-left: 6px; overflow: hidden; }
.top-domain-link {
  padding: 5px 8px; border-radius: 7px; font-size: 12px; font-weight: 600;
  color: var(--muted); white-space: nowrap; transition: background-color 0.12s, color 0.12s;
}
.top-domain-link:hover { background: var(--surface-alt); color: var(--text); text-decoration: none; }
.top-domain-link[aria-current="true"] { background: var(--accent-soft); color: var(--accent); }

.topbar-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.search-trigger {
  display: inline-flex; align-items: center; justify-content: space-between; gap: 10px;
  min-width: 196px; padding: 6px 10px; border-radius: 8px;
  border: 1px solid var(--border-strong); background: var(--bg-subtle); color: var(--muted);
  font-size: 12.5px; cursor: pointer; transition: border-color 0.12s, color 0.12s;
}
.search-trigger:hover { border-color: var(--accent); color: var(--text); }
.search-kbd {
  font-family: ui-monospace, monospace; font-size: 10.5px; font-weight: 700;
  padding: 1px 6px; border-radius: 4px; border: 1px solid var(--border-strong);
  background: var(--surface); color: var(--muted);
}

.btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px; border-radius: 8px;
  border: 1px solid var(--border-strong); background: var(--surface); color: var(--text);
  font-size: 12.5px; font-weight: 600; cursor: pointer; text-decoration: none;
  white-space: nowrap; transition: background-color 0.12s ease, border-color 0.12s ease;
}
.btn:hover { background: var(--surface-alt); text-decoration: none; }
.btn-primary { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); }
.btn-primary:hover { opacity: 0.88; background: var(--accent); color: var(--accent-fg); }
.menu-btn { display: none; }

/* 3-Column Documentation Grid */
.layout {
  display: grid; grid-template-columns: 292px minmax(0, 1fr) 248px;
  max-width: 1520px; margin: 0 auto; min-height: calc(100vh - var(--topbar-h));
}

/* Left Collapsible Sidebar (Native <details> Accordion per modern-web-guidance) */
.sidebar {
  position: sticky; top: var(--topbar-h); height: calc(100vh - var(--topbar-h));
  overflow-y: auto; padding: 14px 12px 44px;
  border-right: 1px solid var(--border); background: var(--bg-subtle);
}
.sidebar-tools { display: flex; align-items: center; gap: 6px; margin-bottom: 12px; }
.sidebar-filter {
  flex: 1; min-width: 0; padding: 7px 10px; border-radius: 8px;
  border: 1px solid var(--border-strong); background: var(--surface); color: var(--text); font-size: 12.5px;
}
.toggle-all-btn {
  flex-shrink: 0; padding: 6px 8px; border-radius: 7px; border: 1px solid var(--border-strong);
  background: var(--surface); color: var(--muted); font-size: 11px; font-weight: 700; cursor: pointer;
}
.toggle-all-btn:hover { color: var(--text); border-color: var(--accent); }
[command="--toggle-all"][aria-expanded="true"] .lbl-expand,
[command="--toggle-all"][aria-expanded="false"] .lbl-collapse { display: none; }

.nav-accordion { display: flex; flex-direction: column; gap: 4px; }
.nav-details { border-radius: 8px; }
.nav-summary {
  list-style: none; display: flex; align-items: center; gap: 6px;
  padding: 7px 8px; border-radius: 7px; cursor: pointer; user-select: none;
  font-size: 12px; font-weight: 800; color: var(--text); letter-spacing: 0.01em;
}
.nav-summary::-webkit-details-marker { display: none; }
.nav-summary:hover { background: var(--surface-alt); }
.nav-summary::before {
  content: ""; inline-size: 12px; block-size: 12px; flex-shrink: 0;
  background-color: var(--muted);
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='black' d='M4.2 5.7a.75.75 0 0 1 1.06 0L8 8.44l2.74-2.74a.75.75 0 1 1 1.06 1.06l-3.27 3.27a.75.75 0 0 1-1.06 0L4.2 6.76a.75.75 0 0 1 0-1.06Z'/%3E%3C/svg%3E") no-repeat center / contain;
  rotate: -90deg;
}
.nav-details[open] > .nav-summary::before { rotate: 0deg; }
@media (prefers-reduced-motion: no-preference) {
  .nav-summary::before { transition: rotate 0.18s ease; }
  .nav-details::details-content {
    transition: block-size 0.22s ease, content-visibility 0.22s allow-discrete;
  }
}
.nav-details::details-content { interpolate-size: allow-keywords; overflow: clip; contain: layout; }
.nav-details:not([open])::details-content { block-size: 0; }
.nav-sec-count {
  margin-left: auto; font-size: 10.5px; font-weight: 700; color: var(--muted);
  padding: 1px 6px; border-radius: 999px; background: var(--surface-alt);
}

.nav-list { list-style: none; margin: 2px 0 8px 10px; padding: 0 0 0 8px; border-left: 1px solid var(--border); display: flex; flex-direction: column; gap: 2px; }
.nav-link {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  padding: 6px 9px; border-radius: 7px; color: var(--text-2);
  font-size: 13px; font-weight: 500; line-height: 1.35;
  transition: background-color 0.1s ease, color 0.1s ease;
}
.nav-link:hover { background: var(--surface-alt); color: var(--text); text-decoration: none; }
.nav-link.active {
  background: var(--accent-soft); color: var(--accent); font-weight: 700;
  box-shadow: inset 2.5px 0 0 var(--accent);
}
.nav-badge {
  flex-shrink: 0; font-size: 9.5px; font-weight: 800; text-transform: uppercase;
  letter-spacing: 0.04em; padding: 1px 5px; border-radius: 4px;
  background: var(--surface-alt); color: var(--muted);
}
.nav-badge.badge-new { background: rgba(31, 122, 76, 0.14); color: #1f7a4c; }
:root[data-theme="dark"] .nav-badge.badge-new { color: #55b884; }
.nav-badge.badge-tutorial { background: var(--accent-soft); color: var(--accent); }
:root[data-theme="dark"] .nav-badge.badge-tutorial { color: #74a6e8; }
.nav-badge.badge-ref { background: var(--accent-soft); color: var(--accent); }

.sidebar-live { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--border); }
.sidebar-live-lbl { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); padding: 0 8px 6px; }

/* Main Article Surface */
.content { padding: 30px 48px 110px; min-width: 0; }
.article { max-width: 820px; margin: 0 auto; }

.article-header { margin-bottom: 18px; }
.breadcrumb-bar {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px;
  font-size: 12px; font-weight: 600; color: var(--muted); margin-bottom: 10px;
}
.breadcrumb-bar a { color: var(--muted); }
.breadcrumb-bar a:hover { color: var(--accent); }
.breadcrumb-sep { opacity: 0.5; }
.breadcrumb-cur { color: var(--accent); font-weight: 700; }

.meta-strip {
  display: flex; align-items: center; flex-wrap: wrap; gap: 8px;
  margin-top: 10px; padding: 8px 12px; border-radius: 9px;
  border: 1px solid var(--border); background: var(--bg-subtle); font-size: 12px; color: var(--muted);
}
.meta-pill { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; }
.meta-copy-link {
  margin-left: auto; border: 1px solid var(--border-strong); background: var(--surface);
  color: var(--text-2); border-radius: 6px; padding: 3px 9px; font-size: 11.5px; font-weight: 600; cursor: pointer;
}
.meta-copy-link:hover { border-color: var(--accent); color: var(--accent); }

/* Mobile/Tablet Inline TOC (<details>) */
.mobile-toc {
  display: none; margin: 14px 0 22px; border: 1px solid var(--border);
  border-radius: 10px; background: var(--bg-subtle); padding: 4px 12px;
}
.mobile-toc > summary {
  list-style: none; padding: 7px 2px; font-size: 12.5px; font-weight: 700; cursor: pointer; color: var(--text);
}
.mobile-toc ul { list-style: none; margin: 4px 0 10px; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.mobile-toc a { font-size: 12.5px; color: var(--text-2); }

.article h1 { font-size: 32px; line-height: 1.2; margin: 0 0 14px; letter-spacing: -0.025em; text-wrap: balance; }
.article h2 { font-size: 21px; margin: 38px 0 12px; padding-bottom: 8px; border-bottom: 1px solid var(--border); scroll-margin-top: 76px; letter-spacing: -0.015em; text-wrap: balance; }
.article h3 { font-size: 16.5px; margin: 26px 0 8px; scroll-margin-top: 76px; text-wrap: balance; }
.article h4 { font-size: 14.5px; margin: 20px 0 6px; scroll-margin-top: 76px; }
.h-anchor { margin-left: 8px; font-weight: 400; opacity: 0; color: var(--muted); }
h1:hover .h-anchor, h2:hover .h-anchor, h3:hover .h-anchor, h4:hover .h-anchor,
h2:focus .h-anchor, h3:focus .h-anchor { opacity: 1; }
.article p { margin: 0 0 15px; color: var(--text-2); text-wrap: pretty; }
.article ul, .article ol { margin: 0 0 16px; padding-left: 22px; color: var(--text-2); }
.article li { margin-bottom: 6px; }
.article strong { color: var(--text); }
.article hr { border: none; border-top: 1px solid var(--border); margin: 30px 0; }
.article code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.86em;
  padding: 2px 6px; border-radius: 5px; background: var(--inline-code-bg); color: var(--inline-code-fg);
}

/* Home Hero Quickstart Cards & Granular Topic Directory */
.hero-cards {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 20px 0 28px;
}
.hero-card {
  display: flex; flex-direction: column; gap: 5px; padding: 15px 16px; border-radius: 11px;
  border: 1px solid var(--border); background: var(--bg-subtle); color: var(--text-2);
  transition: border-color 0.14s ease, transform 0.14s ease, box-shadow 0.14s ease;
}
.hero-card:hover { border-color: var(--accent); transform: translateY(-2px); box-shadow: 0 8px 22px rgba(15, 23, 42, 0.08); text-decoration: none; }
.hero-card-kicker { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: var(--accent); }
.hero-card strong { font-size: 14px; color: var(--text); line-height: 1.3; }
.hero-card span:last-child { font-size: 12px; line-height: 1.45; color: var(--muted); }

.hub-directory { margin: 26px 0 32px; }
.hub-pills { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 18px; }
.hub-pill {
  padding: 5px 11px; border-radius: 999px; border: 1px solid var(--border-strong);
  background: var(--surface); color: var(--text-2); font-size: 12px; font-weight: 600; cursor: pointer;
}
.hub-pill:hover { border-color: var(--accent); color: var(--accent); }
.hub-pill.active, .hub-pill[aria-pressed="true"] { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); }
.hub-section { margin-bottom: 22px; }
.hub-section[hidden] { display: none; }
.hub-sec-head { margin-bottom: 10px; }
.hub-sec-title { font-size: 15px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 6px; }
.hub-sec-desc { margin: 2px 0 0 !important; font-size: 12.5px; color: var(--muted) !important; }
.hub-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.hub-card {
  display: flex; flex-direction: column; gap: 4px; padding: 11px 13px; border-radius: 9px;
  border: 1px solid var(--border); background: var(--surface); color: var(--text);
  transition: border-color 0.12s, background-color 0.12s;
}
.hub-card:hover { border-color: var(--accent); background: var(--bg-subtle); text-decoration: none; }
.hub-card-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.hub-card-top strong { font-size: 13.5px; color: var(--text); }
.hub-card-meta { font-size: 11.5px; color: var(--muted); }

/* Code Blocks, Mermaid & SVG Figures */
.code-wrap { margin: 16px 0 20px; border-radius: 10px; overflow: hidden; border: 1px solid var(--border-strong); background: var(--code-bg); }
.code-bar { display: flex; align-items: center; justify-content: space-between; padding: 6px 13px; background: rgba(255,255,255,0.04); border-bottom: 1px solid rgba(255,255,255,0.08); }
.code-lang { font-family: ui-monospace, monospace; font-size: 11px; color: #94a3b8; text-transform: uppercase; }
.copy-code-btn { border: 1px solid rgba(255,255,255,0.16); background: transparent; color: #cbd5e1; border-radius: 5px; padding: 2px 9px; font-size: 11px; cursor: pointer; }
.copy-code-btn:hover { background: rgba(255,255,255,0.1); color: #fff; }
.code-wrap pre { margin: 0; padding: 14px 16px; overflow-x: auto; font-size: 13px; line-height: 1.55; color: var(--code-fg); }
.code-wrap pre code { background: transparent; color: inherit; padding: 0; font-size: inherit; }
.code-wrap pre code.lang-lui .lui-tok-kw { color: #c084fc; font-weight: 600; }
.code-wrap pre code.lang-lui .lui-tok-ty { color: #38bdf8; font-weight: 600; }
.code-wrap pre code.lang-lui .lui-tok-fn { color: #93c5fd; }
.code-wrap pre code.lang-lui .lui-tok-prop { color: #7dd3fc; }
.code-wrap pre code.lang-lui .lui-tok-str { color: #86efac; }
.code-wrap pre code.lang-lui .lui-tok-num { color: #fbbf24; }
.code-wrap pre code.lang-lui .lui-tok-dec { color: #34d399; font-weight: 600; }
.code-wrap pre code.lang-lui .lui-tok-op { color: #f59e0b; font-weight: 700; }
.code-wrap pre code.lang-lui .lui-tok-cm { color: #94a3b8; font-style: italic; }
.code-wrap pre code.lang-lui .lui-tok-id { color: #e2e8f0; }

.mermaid-wrap { margin: 18px 0 24px; border-radius: 12px; overflow: hidden; border: 1px solid var(--border-strong); background: var(--surface); box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06); }
.doc-math-wrap { margin: 16px 0 22px; border-radius: 10px; overflow: hidden; border: 1px solid var(--border-strong); background: var(--surface); }
.doc-math-bar { display: flex; align-items: center; justify-content: space-between; padding: 6px 12px; background: var(--surface-alt); border-bottom: 1px solid var(--border); font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-3); }
.doc-math-display { padding: 14px 18px; overflow-x: auto; text-align: center; }
.doc-math-inline { display: inline-flex; align-items: baseline; padding: 0 2px; }
math.leanui-math { font-family: 'STIX Two Math', 'Cambria Math', 'Latin Modern Math', 'XITS Math', 'Apple Symbols', Georgia, serif; font-size: 1.05em; color: var(--text); }
math.leanui-math-block { display: block; font-size: 1.15em; padding: 4px 0; }
math.leanui-math .math-bb { color: var(--accent, #2563eb); font-weight: 600; }
math.leanui-math .math-quant-sym { color: #7c3aed; font-weight: 700; }
math.leanui-math .math-turnstile { color: #059669; font-weight: 700; }
.mermaid-bar { display: flex; align-items: center; justify-content: space-between; padding: 7px 14px; background: var(--bg-subtle); border-bottom: 1px solid var(--border); }
.mermaid-lang { font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
.mermaid-wrap .copy-code-btn { border-color: var(--border-strong); color: var(--text-2); }
.mermaid-wrap .copy-code-btn:hover { background: var(--surface-alt); color: var(--text); }
.mermaid-stage { padding: 18px 14px; overflow-x: auto; display: flex; justify-content: center; align-items: center; min-height: 120px; }
.mermaid-stage svg { max-width: 100%; height: auto !important; display: block; }
.mermaid-stage pre.mermaid { margin: 0; font-size: 12px; color: var(--text-2); white-space: pre-wrap; }

.doc-diagram { margin: 20px 0 26px; border-radius: 12px; overflow: hidden; border: 1px solid var(--border-strong); background: var(--surface); box-shadow: 0 3px 14px rgba(15, 23, 42, 0.08); }
.doc-diagram-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 13px; background: var(--bg-subtle); border-bottom: 1px solid var(--border); flex-wrap: wrap; }
.doc-diagram-tag { font-family: ui-monospace, monospace; font-size: 10.5px; font-weight: 700; color: var(--accent); letter-spacing: 0.04em; }
.doc-diagram-acts { display: inline-flex; align-items: center; gap: 6px; }
.doc-diagram .copy-code-btn { border-color: var(--border-strong); color: var(--text-2); text-decoration: none; }
.doc-diagram .copy-code-btn:hover { background: var(--surface-alt); color: var(--text); text-decoration: none; }
.doc-diagram-stage { padding: 12px; background: var(--bg); cursor: zoom-in; display: flex; justify-content: center; }
.doc-diagram-img { display: block; width: 100%; height: auto; border-radius: 6px; }
:root[data-theme="dark"] .doc-diagram-img.diagram-light { display: none; }
:root:not([data-theme="dark"]) .doc-diagram-img.diagram-dark { display: none; }
.doc-diagram-cap { padding: 9px 14px; font-size: 12.5px; color: var(--text-2); border-top: 1px solid var(--border); background: var(--bg-subtle); }

/* Native Modal Dialogs (Scroll Containment per modern-web-guidance dialog guide) */
dialog:modal { overscroll-behavior: contain; }
dialog::backdrop { overflow: hidden; overscroll-behavior: contain; background: rgba(2, 6, 23, 0.68); backdrop-filter: blur(4px); }

.diagram-lightbox { margin: auto; padding: 0; border: 1px solid var(--border-strong); border-radius: 12px; background: var(--surface); color: var(--text); max-width: 96vw; max-height: 94vh; width: min(1280px, 96vw); box-shadow: 0 24px 64px rgba(0, 0, 0, 0.48); overflow: hidden; }
.diagram-lightbox[open] { display: flex; flex-direction: column; }
.diagram-lb-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; background: var(--bg-subtle); border-bottom: 1px solid var(--border); font-size: 13px; font-weight: 600; }
.diagram-lb-body { flex: 1; min-height: 0; overflow: auto; padding: 14px; background: var(--bg); text-align: center; }
.diagram-lb-body img { max-width: 100%; height: auto; display: inline-block; border-radius: 6px; }

/* Cmd+K Search Command Palette Modal */
.search-modal {
  margin: 8vh auto auto; padding: 0; border: 1px solid var(--border-strong); border-radius: 14px;
  background: var(--surface); color: var(--text); width: min(680px, 94vw); max-height: 78vh;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.42); overflow: hidden;
}
.search-modal[open] { display: flex; flex-direction: column; }
.sm-head {
  display: flex; align-items: center; gap: 10px; padding: 12px 14px;
  border-bottom: 1px solid var(--border); background: var(--bg-subtle);
}
.sm-input {
  flex: 1; border: none; background: transparent; color: var(--text); font-size: 15px; font-weight: 500; outline: none;
}
.sm-title-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.sm-cats { display: flex; flex-wrap: wrap; gap: 5px; padding: 8px 14px; border-bottom: 1px solid var(--border); background: var(--surface); }
.sm-cat-btn {
  padding: 3px 9px; border-radius: 999px; border: 1px solid var(--border); background: var(--bg-subtle);
  color: var(--muted); font-size: 11.5px; font-weight: 600; cursor: pointer;
}
.sm-cat-btn.active { background: var(--accent); color: #fff; border-color: var(--accent); }
.sm-results { flex: 1; overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 4px; }
.sm-item {
  display: flex; flex-direction: column; gap: 2px; padding: 9px 12px; border-radius: 8px;
  border: 1px solid transparent; color: var(--text); text-decoration: none;
}
.sm-item:hover, .sm-item.is-selected { background: var(--accent-soft); border-color: var(--accent-border); text-decoration: none; }
.sm-item-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.sm-item-top strong { font-size: 13.5px; }
.sm-item-cat { font-size: 11px; font-weight: 700; color: var(--accent); }
.sm-item-snip { font-size: 12px; color: var(--muted); line-height: 1.4; }
.sm-item mark { background: rgba(250, 204, 21, 0.35); color: inherit; padding: 0 2px; border-radius: 2px; }
.sm-foot {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 8px 14px; border-top: 1px solid var(--border); background: var(--bg-subtle);
  font-size: 11px; color: var(--muted);
}

/* Callouts & GitHub Alerts */
.doc-callout { margin: 18px 0; padding: 14px 18px; border-left: 3.5px solid var(--accent); border-radius: 0 10px 10px 0; background: var(--accent-soft); }
.doc-callout .callout-title { font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: var(--accent); margin-bottom: 4px; }
.doc-callout.callout-tip { border-left-color: #10b981; background: rgba(16, 185, 129, 0.09); }
.doc-callout.callout-tip .callout-title { color: #059669; }
.doc-callout.callout-warning { border-left-color: #f59e0b; background: rgba(245, 158, 11, 0.1); }
.doc-callout.callout-warning .callout-title { color: #d97706; }
.doc-callout.callout-caution { border-left-color: #ef4444; background: rgba(239, 68, 68, 0.1); }
.doc-callout.callout-caution .callout-title { color: #dc2626; }
.doc-callout p:last-child, .doc-callout ul:last-child { margin-bottom: 0; }

.table-wrap { width: 100%; overflow-x: auto; margin: 16px 0 22px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); }
table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
th, td { padding: 10px 13px; border-bottom: 1px solid var(--border); vertical-align: top; }
th { background: var(--bg-subtle); font-weight: 700; color: var(--text); white-space: nowrap; }
tr:last-child td { border-bottom: none; }

/* Related Guides & Prev/Next Pager */
.related-box { margin-top: 38px; padding: 16px 18px; border-radius: 11px; border: 1px solid var(--border); background: var(--bg-subtle); }
.related-title { font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); margin-bottom: 10px; }
.related-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.related-link {
  display: flex; flex-direction: column; gap: 2px; padding: 9px 11px; border-radius: 8px;
  border: 1px solid var(--border); background: var(--surface); font-size: 12.5px; font-weight: 600; color: var(--text);
}
.related-link:hover { border-color: var(--accent); color: var(--accent); text-decoration: none; }
.related-link span { font-size: 11px; font-weight: 500; color: var(--muted); }

.pager { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--border); }
.pager-card { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; border-radius: 10px; border: 1px solid var(--border); background: var(--bg-subtle); }
.pager-card:hover { border-color: var(--accent); text-decoration: none; }
.pager-card.next { text-align: right; }
.pager-lbl { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
.pager-title { font-size: 14px; font-weight: 700; color: var(--accent); }

/* Right-Hand Scrollspy Table of Contents (per modern-web-guidance scrollspy guide) */
.toc {
  position: sticky; top: var(--topbar-h); height: calc(100vh - var(--topbar-h));
  overflow-y: auto; padding: 24px 16px 32px;
}
.toc-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.toc-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
.toc-count { font-size: 10.5px; font-weight: 700; color: var(--muted); background: var(--surface-alt); padding: 1px 6px; border-radius: 999px; }
.toc-nav { scroll-target-group: auto; }
.toc-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; border-left: 2px solid var(--border); }
.toc-link {
  display: block; font-size: 12.5px; color: var(--muted); line-height: 1.4;
  padding: 4px 8px 4px 12px; margin-left: -2px; border-left: 2px solid transparent;
  border-radius: 0 6px 6px 0; transition: color 0.12s, border-color 0.12s, background-color 0.12s;
}
.toc-link.lvl-3 { padding-left: 22px; font-size: 12px; }
.toc-link:hover { color: var(--text); text-decoration: none; }
/* Combine native :target-current with .target-current fallback via :is() */
.toc-link:is(:target-current, .target-current) {
  color: var(--accent);
  border-left-color: var(--accent);
  background: var(--accent-soft);
  font-weight: 700;
}
.toc-top-btn {
  display: inline-flex; align-items: center; gap: 4px; margin-top: 14px;
  font-size: 11.5px; font-weight: 600; color: var(--muted);
}
.toc-top-btn:hover { color: var(--accent); }

/* Floating Scroll-Aware Back-to-Top Button (per scroll-position-aware-elements guide) */
.scroll-sentinel { height: 0; width: 0; visibility: hidden; }
.back-to-top {
  position: fixed; right: 22px; bottom: 22px; z-index: 35;
  padding: 8px 12px; border-radius: 999px; border: 1px solid var(--border-strong);
  background: var(--surface); color: var(--text); font-size: 12px; font-weight: 700;
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.18); cursor: pointer;
  visibility: visible; opacity: 1; transition: opacity 0.2s ease, translate 0.2s ease, visibility 0.2s;
}
.back-to-top:hover { border-color: var(--accent); color: var(--accent); }
body:not(.scrolled) .back-to-top { visibility: hidden; opacity: 0; translate: 0 12px; }
@supports (container-type: scroll-state) {
  body .back-to-top { visibility: hidden; opacity: 0; translate: 0 12px; }
  @container scroll-state(scrollable: top) {
    .back-to-top { visibility: visible; opacity: 1; translate: 0 0; }
  }
}

@media (max-width: 1180px) {
  .layout { grid-template-columns: 272px minmax(0, 1fr); }
  .toc { display: none; }
  .mobile-toc { display: block; }
  .top-domains { display: none; }
}
@media (max-width: 860px) {
  .menu-btn { display: inline-flex; min-width: 40px; min-height: 40px; align-items: center; justify-content: center; }
  .layout { grid-template-columns: minmax(0, 1fr); }
  .sidebar { display: none; position: fixed; left: 0; top: var(--topbar-h); bottom: 0; width: min(320px, 88dvw); z-index: 50; box-shadow: 0 12px 32px rgba(0,0,0,0.34); padding-bottom: max(20px, env(safe-area-inset-bottom, 0px)); }
  .sidebar.open { display: block; }
  .nav-link { min-height: 38px; padding: 7px 10px; }
  .content { padding: 18px 14px max(96px, calc(76px + env(safe-area-inset-bottom, 0px))); min-width: 0; }
  .article { max-width: 100%; overflow-wrap: break-word; }
  .content pre { max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
  .content table { display: block; overflow-x: auto; max-width: 100%; -webkit-overflow-scrolling: touch; }
  .hero-cards, .hub-grid, .related-grid { grid-template-columns: 1fr; }
  .hub-cats, .search-cats { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; padding-bottom: 2px; }
  .hub-cats::-webkit-scrollbar, .search-cats::-webkit-scrollbar { display: none; }
  .hub-cats > *, .search-cats > * { flex-shrink: 0; white-space: nowrap; }
  .pager { grid-template-columns: 1fr; }
  .search-trigger { min-width: 40px; min-height: 36px; padding: 6px 8px; }
  .search-trigger-lbl { display: none; }
  .back-to-top { right: 14px; bottom: max(16px, env(safe-area-inset-bottom, 0px)); }
}
@media (max-width: 640px) {
  dialog.search-modal {
    width: 100dvw !important;
    max-width: 100dvw !important;
    height: 100dvh !important;
    max-height: 100dvh !important;
    margin: 0 !important;
    border-radius: 0 !important;
    border: none !important;
  }
  .search-modal-head {
    padding-top: max(12px, env(safe-area-inset-top, 0px));
  }
  .search-modal-footer {
    padding-bottom: max(10px, env(safe-area-inset-bottom, 0px));
  }
}
@media (max-width: 520px) {
  .topbar { padding: 0 max(10px, env(safe-area-inset-right, 0px)) 0 max(10px, env(safe-area-inset-left, 0px)); gap: 6px; }
  .topbar-right { gap: 5px; }
  .brand-badge { display: none; }
  .topbar-right a[href*="github.com"] { display: none; }
  .btn { padding: 5px 8px; font-size: 12px; min-height: 34px; }
}
`;

function generateDocDiagrams(outDir) {
  const diagDir = join(outDir, 'assets', 'diagrams');
  mkdirSync(diagDir, { recursive: true });
  const sln = createDefaultSolution();

  const counter = clonePreset('counter');
  applyLayoutMode(counter.nodes, counter.edges, 'layered');

  const counterWithPreview = clonePreset('counter');
  applyLayoutMode(counterWithPreview.nodes, counterWithPreview.edges, 'layered');
  const maxRight = Math.max(...counterWithPreview.nodes.map((n) => n.x)) + 260;
  const apNode = createDefaultNode('app_preview', 1, maxRight, 40);
  if (apNode.kind === 'app_preview') {
    applyPreviewViewportPreset(apNode, 'mobile');
    apNode.previewWidth = 340;
    apNode.previewHeight = 250;
    apNode.width = 340;
    apNode.height = 360;
  }
  counterWithPreview.nodes.push(apNode);

  const crm = clonePreset('access_crm');
  applyLayoutMode(crm.nodes, crm.edges, 'layered');

  const tplKit = clonePreset('templated_kit');
  applyLayoutMode(tplKit.nodes, tplKit.edges, 'layered');

  const designPortal = clonePreset('design_system');

  const specs = [
    {
      id: 'overview-bounded-counter',
      graph: counter,
      opts: {
        mode: 'graph',
        stateCapture: 'current',
        runtimeState: { count: 4, maxLimit: 10 },
        showRuntimeValues: true,
        title: 'BoundedCounter — Live Verified Spec Graph',
        subtitle: 'Every node compiles simultaneously to Lean 4 proofs, standalone HTML & React TSX',
        verificationSummary: '✓ Lean 4 Proved · 0 Errors',
        annotations: [
          { badge: '1', nodeId: 'st_count', title: 'Typed State Field', description: 'count : Nat initialized to 0 (shown live at count = 4).', color: '#2563eb' },
          { badge: '2', nodeId: 'act_inc', title: 'Pure Action Reducer', description: 'Bounded transition Math.min(maxLimit, count + 1) → Lean 4 def update.', color: '#d97706' },
          { badge: '3', nodeId: 'cmp_limit', title: 'Derived Computed Guard', description: 'atLimit : Bool automatically disables the button when count >= maxLimit.', color: '#7c3aed' },
          { badge: '4', nodeId: 'inv_bounds', title: 'Formal Lean 4 Invariant', description: 'count <= maxLimit machine-checked on initState and every action.', color: '#059669' },
          { badge: '5', nodeId: 'vw_inc_btn', title: 'Bound Reactive View', description: 'Button wires disabled ← atLimit and onClick → Increment.', color: '#0d9488' }
        ]
      }
    },
    {
      id: 'guide-first-app-live-timeline',
      graph: counter,
      opts: {
        mode: 'timeline',
        stateCapture: 'timeline',
        timelineFrames: simulateSampleTimeline(counter, 4),
        title: 'BoundedCounter — State & Invariant Timeline Storyboard',
        subtitle: 'Live recorded state transitions with automatic before → after diffs & invariant proof checks',
        annotations: [
          { badge: '1', title: 'Deterministic Steps (#0..#3)', description: 'Each action produces a pure immutable state snapshot and live UI preview.', color: '#2563eb' },
          { badge: '2', title: 'Exact State Diffs', description: 'Highlights mutated fields (e.g. count: 0 → 1 → 2) between frames.', color: '#0284c7' },
          { badge: '3', title: 'Continuous Invariant Proof', description: 'Verifies withinBounds holds at every step — ready to export as Playwright/Node tests.', color: '#059669' }
        ]
      }
    },
    {
      id: 'guide-data-queries-crm',
      graph: crm,
      opts: {
        mode: 'graph',
        stateCapture: 'clean',
        title: 'AccessOrderDatabase — Relational Tables, Foreign Keys & JOIN Query',
        subtitle: 'Formally verified schema, referential integrity (DATA001–DATA005) & live table bindings',
        autoAnnotate: true
      }
    },
    {
      id: 'guide-control-templates',
      graph: tplKit,
      opts: {
        mode: 'graph',
        stateCapture: 'clean',
        title: 'TemplatedDesignStudio — Resource Dictionaries & ControlTemplates',
        subtitle: 'Reusable Avalonia/WPF-style templates with {res:...} theme tokens & ContentPresenter slots',
        autoAnnotate: true
      }
    },
    {
      id: 'guide-multi-screen-appflow',
      graph: counter,
      opts: {
        mode: 'appflow',
        stateCapture: 'clean',
        solution: sln,
        title: 'Enterprise SaaS Suite — Macro App Flow Architecture',
        subtitle: 'Multi-project Solution connecting Views, ViewModels, Data Sources & Workflows',
        annotations: [
          { badge: '1', title: 'Verified Modules', description: 'Each card represents a full module with independent Lean 4 proofs and live runtime.', color: '#2563eb' },
          { badge: '2', title: 'Cross-Module Workflows', description: 'Colored wires link navigation routes, shared state_sync, and cross-module events.', color: '#06b6d4' },
          { badge: '3', title: 'Connected Prototype Export', description: 'Compile the entire multi-screen Solution into one interactive HTML prototype.', color: '#059669' }
        ]
      }
    },
    {
      id: 'guide-cad-explode-3d',
      graph: designPortal,
      opts: {
        mode: 'explode',
        stateCapture: 'clean',
        title: 'VerifiedDesignPortal — CAD 4-Plane Exploded Assembly',
        subtitle: 'Front-based 3D inspection separating State/Proofs (L0), Logic (L1), Design (L2) & Live UI (L3)',
        annotations: [
          { badge: '1', title: 'L0 · State & Proofs', description: 'Core data models and Lean 4 invariants anchored on the base architectural plane.', color: '#3b82f6' },
          { badge: '2', title: 'L1 & L2 · Logic & Design', description: 'Pure actions, computeds, WCAG StyleTokens, and i18n Resource Dictionaries.', color: '#d946ef' },
          { badge: '3', title: 'L3 · Live UI Parts & ViewCube', description: 'Interactive UI controls with glowing cross-plane signal beams & 360° AutoCAD ViewCube.', color: '#06b6d4' }
        ]
      }
    },
    {
      id: 'guide-orbit-3d-timeline',
      graph: counter,
      opts: {
        mode: 'orbit3d',
        stateCapture: 'timeline',
        timelineFrames: simulateSampleTimeline(counter, 4),
        title: 'BoundedCounter — 3D Isometric Orbit Timeline Stack',
        subtitle: 'Stacked state frames in 3D space with animated Action & State-Diff flow arcs',
        annotations: [
          { badge: '1', title: 'Stacked 3D State Frames', description: 'Every dispatched action appends a live UI & state frame along the timeline axis.', color: '#2563eb' },
          { badge: '2', title: 'State-Mutation Flow Arcs', description: 'Curved amber/cyan arcs highlight the exact state changes between consecutive frames.', color: '#d97706' },
          { badge: '3', title: '360° Orbit & Ribbon/Stack', description: 'Inspect from any angle with 3DFORBIT ring, ViewCube, or click any slab to time-travel.', color: '#059669' }
        ]
      }
    },
    {
      id: 'guide-node-resizing-preview',
      graph: counterWithPreview,
      opts: {
        mode: 'graph',
        stateCapture: 'current',
        runtimeState: { count: 6, maxLimit: 10 },
        showRuntimeValues: true,
        showResizeHandles: true,
        selectedNodeIds: [apNode.id],
        title: 'Universal 8-Handle Node Resizing & Embedded Live App Preview',
        subtitle: 'Drag any edge/corner handle, double-click to fit content, or snap to Mob/Tab/Desk/Wide presets',
        annotations: [
          { badge: '1', nodeId: apNode.id, title: 'Resizable Live App Preview', description: 'Drag 8 handles (up to 1400×1000), switch Reflow vs Scale, or click Mob/Tab/Desk/Wide.', color: '#0ea5e9' },
          { badge: '2', nodeId: 'st_count', title: 'Live Value & Smart Guides', description: 'Magnetic cyan alignment lines & magenta =W/=H equal-size brackets snap nodes cleanly.', color: '#2563eb' },
          { badge: '3', nodeId: 'act_inc', title: 'Auto-Size All & Match Size', description: 'Click ⊡ Size in the HUD or ↔ W / ↕ H / ⤢ Size on multi-selections to tidy any graph.', color: '#d97706' }
        ]
      }
    }
  ];

  let generatedCount = 0;
  for (const spec of specs) {
    const lightSvg = renderDiagramSvg(spec.graph, { ...spec.opts, theme: 'light' });
    const darkSvg = renderDiagramSvg(spec.graph, { ...spec.opts, theme: 'dark' });
    writeFileSync(join(diagDir, `${spec.id}.svg`), lightSvg.svg, 'utf8');
    writeFileSync(join(diagDir, `${spec.id}-dark.svg`), darkSvg.svg, 'utf8');
    generatedCount += 2;
  }
  generatedCount += generateTutorialStepDiagrams(diagDir);
  generatedCount += generateStudioGranularSnapshots(diagDir);
  generatedCount += generateArchitectureDiagrams(diagDir);
  generatedCount += generateExportDiagrams(diagDir);
  generatedCount += generateLuiDiagrams(diagDir);
  return generatedCount;
}

export function buildDocsSite(outDirArg) {
  const outDir = resolve(outDirArg || join(repoRoot, 'apps/studio/dist/docs'));
  mkdirSync(outDir, { recursive: true });
  const generatedDiagrams = generateDocDiagrams(outDir);
  const tutAssetsSrc = join(docsSrcDir, 'assets', 'tutorials');
  if (existsSync(tutAssetsSrc)) {
    const tutAssetsDest = join(outDir, 'assets', 'tutorials');
    mkdirSync(tutAssetsDest, { recursive: true });
    cpSync(tutAssetsSrc, tutAssetsDest, { recursive: true });
  }

  const flatPages = [];
  for (const section of DOC_SECTIONS) {
    for (const def of section.pages) {
      const fullPath = join(docsSrcDir, def.file);
      if (!existsSync(fullPath)) continue;
      const raw = readFileSync(fullPath, 'utf8');
      const h1 = raw.match(/^#\s+(.+)$/m)?.[1]?.trim() || def.label;
      currentSourceSubdir = def.file.includes('/') ? def.file.split('/')[0] : '';
      const rendered = renderMarkdown(raw);
      currentSourceSubdir = '';
      const plainWords = raw.replace(/```[\s\S]*?```/g, ' ').replace(/[#*`|>\[\]()]/g, ' ').trim().split(/\s+/).filter(Boolean).length;
      const readMins = Math.max(1, Math.round(plainWords / 210));
      flatPages.push({
        ...def,
        sectionId: section.id,
        sectionDomain: section.domain,
        sectionIcon: section.icon,
        sectionTitle: section.title,
        href: `${def.slug}.html`,
        title: h1.replace(/^\d+\s*·\s*/, ''),
        readMins,
        html: rendered.html,
        headings: rendered.headings,
        hasMermaid: rendered.hasMermaid,
        searchText: raw.replace(/```[\s\S]*?```/g, ' ').replace(/[#*`|>]/g, ' ').replace(/\s+/g, ' ').slice(0, 6000)
      });
    }
  }

  const searchIndex = flatPages.map((p) => ({
    href: p.href,
    sectionId: p.sectionId,
    section: p.sectionTitle,
    icon: p.sectionIcon,
    badge: p.badge || 'Guide',
    title: p.label,
    headings: p.headings.map((h) => ({ id: h.id, text: h.text })),
    snippet: p.searchText
  }));

  writeFileSync(join(outDir, 'docs.css'), DOCS_CSS, 'utf8');
  writeFileSync(join(outDir, 'search-index.json'), JSON.stringify(searchIndex), 'utf8');

  const searchCatButtonsHtml = [
    `<button type="button" class="sm-cat-btn active" data-sm-cat="all">All</button>`,
    ...DOC_SECTIONS.map(
      (sec) => `<button type="button" class="sm-cat-btn" data-sm-cat="${sec.id}">${sec.icon} ${escapeHtml(sec.title)}</button>`
    )
  ].join('');

  const sidebarHtmlFor = (activeSlug, activeSectionId) =>
    DOC_SECTIONS.map((sec) => {
      const secPages = sec.pages.filter((def) => flatPages.some((p) => p.slug === def.slug));
      const isOpen = sec.id === activeSectionId || sec.id === 'start' || activeSlug === 'index';
      const items = secPages
        .map((def) => {
          const isCur = def.slug === activeSlug;
          return `<li data-nav-label="${escapeHtml(def.label.toLowerCase())}"><a class="nav-link${isCur ? ' active' : ''}"${isCur ? ' aria-current="page"' : ''} href="./${def.slug}.html"><span>${escapeHtml(def.label)}</span>${def.badge ? `<span class="nav-badge badge-${def.badge.toLowerCase()}">${escapeHtml(def.badge)}</span>` : ''}</a></li>`;
        })
        .join('');
      return `<details class="nav-details" data-sec-id="${sec.id}"${isOpen ? ' open' : ''}>
        <summary class="nav-summary"><span aria-hidden="true">${sec.icon}</span><span>${escapeHtml(sec.title)}</span><span class="nav-sec-count">${secPages.length}</span></summary>
        <ul class="nav-list">${items}</ul>
      </details>`;
    }).join('');

  const homeDirectoryHtml = buildHomeTopicDirectory(flatPages);

  for (let idx = 0; idx < flatPages.length; idx++) {
    const page = flatPages[idx];
    const prev = idx > 0 ? flatPages[idx - 1] : null;
    const next = idx + 1 < flatPages.length ? flatPages[idx + 1] : null;
    const siblings = flatPages.filter((p) => p.sectionId === page.sectionId && p.slug !== page.slug).slice(0, 3);

    const tocLinksHtml = page.headings
      .map((h) => `<li><a class="toc-link lvl-${h.level}" href="#${h.id}">${escapeHtml(h.text)}</a></li>`)
      .join('');

    const tocHtml = page.headings.length
      ? `<aside class="toc" aria-label="Table of Contents">
          <div class="toc-head">
            <span class="toc-title">On This Page</span>
            <span class="toc-count">${page.headings.length}</span>
          </div>
          <nav class="toc-nav" aria-label="On this page">
            <ul class="toc-list">${tocLinksHtml}</ul>
          </nav>
          <a class="toc-top-btn" href="#top">↑ Back to top</a>
        </aside>`
      : '<aside class="toc"></aside>';

    const mobileTocHtml = page.headings.length
      ? `<details class="mobile-toc">
          <summary>On This Page (${page.headings.length} sections)</summary>
          <ul>${page.headings.map((h) => `<li><a href="#${h.id}">${h.level === 3 ? '↳ ' : ''}${escapeHtml(h.text)}</a></li>`).join('')}</ul>
        </details>`
      : '';

    const relatedHtml = siblings.length
      ? `<section class="related-box" aria-label="Related guides in ${escapeHtml(page.sectionTitle)}">
          <div class="related-title">More in ${page.sectionIcon} ${escapeHtml(page.sectionTitle)}</div>
          <div class="related-grid">${siblings
            .map(
              (s) => `<a class="related-link" href="./${s.href}">${escapeHtml(s.label)}<span>${s.readMins} min read · ${s.headings.length} sections</span></a>`
            )
            .join('')}</div>
        </section>`
      : '';

    const pagerHtml = `<nav class="pager" aria-label="Guide Navigation">${
      prev
        ? `<a class="pager-card prev" href="./${prev.href}"><span class="pager-lbl">← ${escapeHtml(prev.sectionTitle)}</span><span class="pager-title">${escapeHtml(prev.label)}</span></a>`
        : '<div></div>'
    }${
      next
        ? `<a class="pager-card next" href="./${next.href}"><span class="pager-lbl">${escapeHtml(next.sectionTitle)} →</span><span class="pager-title">${escapeHtml(next.label)}</span></a>`
        : '<div></div>'
    }</nav>`;

    const topDomainsHtml = TOP_DOMAINS.map(
      (d) => `<a class="top-domain-link" href="${d.href}"${d.id === page.sectionDomain ? ' aria-current="true"' : ''}>${escapeHtml(d.label)}</a>`
    ).join('');

    let bodyHtml = page.html;
    if (page.slug === 'index') {
      const hrIdx = bodyHtml.indexOf('<hr />');
      if (hrIdx !== -1) {
        bodyHtml = `${bodyHtml.slice(0, hrIdx)}${HOME_QUICKSTART_CARDS}\n${homeDirectoryHtml}\n${bodyHtml.slice(hrIdx)}`;
      } else {
        bodyHtml = `${HOME_QUICKSTART_CARDS}\n${homeDirectoryHtml}\n${bodyHtml}`;
      }
    }

    const docHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(page.label)} — LeanUI Docs</title>
  <script>
    (function(){
      try {
        var s = localStorage.getItem('color-scheme');
        var dark = s === 'dark' || (!s && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      } catch(e) {}
    })();
  </script>
  <link rel="stylesheet" href="./docs.css" />
</head>
<body id="top">
  <div class="scroll-sentinel" aria-hidden="true"></div>
  <div class="read-progress" id="readProgress" aria-hidden="true"></div>

  <header class="topbar">
    <div class="topbar-left">
      <button type="button" class="btn menu-btn" id="menuBtn" aria-label="Toggle Navigation Menu">☰</button>
      <a class="brand" href="./index.html">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
        <span>LeanUI</span>
        <span class="brand-badge">Docs</span>
      </a>
      <nav class="top-domains" aria-label="Documentation Sections">${topDomainsHtml}</nav>
    </div>
    <div class="topbar-right">
      <button type="button" class="search-trigger" id="openSearchBtn" aria-label="Search documentation (Command K)">
        <span>🔍 <span class="search-trigger-lbl">Search docs…</span></span>
        <kbd class="search-kbd">⌘K</kbd>
      </button>
      <a class="btn btn-primary" href="../">← Studio</a>
      <a class="btn" href="https://github.com/wieslawsoltes/LeanUI" target="_blank" rel="noopener">GitHub</a>
      <button type="button" class="btn" id="themeBtn" title="Toggle Light / Dark theme" aria-label="Toggle theme">☀ / ☾</button>
    </div>
  </header>

  <div class="layout">
    <aside class="sidebar" id="sidebar" aria-label="Documentation Sidebar">
      <div class="sidebar-tools">
        <input type="search" class="sidebar-filter" id="sidebarFilter" placeholder="Filter ${flatPages.length} pages…" aria-label="Filter navigation sidebar" />
        <button type="button" class="toggle-all-btn" id="toggleAllNavBtn" commandfor="sidebarNav" command="--toggle-all" aria-expanded="${page.slug === 'index' ? 'true' : 'false'}" title="Expand or collapse all sections">
          <span class="lbl-expand">+ All</span>
          <span class="lbl-collapse">− All</span>
        </button>
      </div>
      <nav class="nav-accordion" id="sidebarNav" aria-label="Documentation Guides">
        ${sidebarHtmlFor(page.slug, page.sectionId)}
      </nav>
      <div class="sidebar-live">
        <div class="sidebar-live-lbl">Try Live Demos</div>
        <ul class="nav-list">
          <li><a class="nav-link" href="../"><span>▶ Launch LeanUI Studio</span></a></li>
          <li><a class="nav-link" href="../examples/BoundedCounter.html"><span>◇ BoundedCounter</span></a></li>
          <li><a class="nav-link" href="../examples/VerifiedDesignPortal.html"><span>◇ Design Portal</span></a></li>
          <li><a class="nav-link" href="../examples/AccessOrderDatabase.html"><span>◇ Relational DB</span></a></li>
        </ul>
      </div>
    </aside>

    <main class="content" id="mainContent" tabindex="-1">
      <article class="article">
        <div class="article-header">
          <nav class="breadcrumb-bar" aria-label="Breadcrumb">
            <a href="./index.html">Docs</a>
            <span class="breadcrumb-sep" aria-hidden="true">›</span>
            <span>${page.sectionIcon} ${escapeHtml(page.sectionTitle)}</span>
            <span class="breadcrumb-sep" aria-hidden="true">›</span>
            <span class="breadcrumb-cur">${escapeHtml(page.label)}</span>
          </nav>
          <div class="meta-strip">
            <span class="nav-badge badge-${(page.badge || 'guide').toLowerCase()}">${escapeHtml(page.badge || 'Guide')}</span>
            <span class="meta-pill">⏱ ~${page.readMins} min read</span>
            <span class="meta-pill">📑 ${page.headings.length} sections</span>
            <button type="button" class="meta-copy-link" id="copyPageLinkBtn">🔗 Copy Link</button>
          </div>
        </div>
        ${mobileTocHtml}
        ${bodyHtml}
        ${relatedHtml}
        ${pagerHtml}
      </article>
    </main>

    ${tocHtml}
  </div>

  <button type="button" class="back-to-top" id="backToTopBtn" aria-label="Back to top">↑ Top</button>

  <!-- Native Modal Search Command Palette (Cmd+K / /) -->
  <dialog class="search-modal" id="searchModal" closedby="any" aria-labelledby="searchModalTitle">
    <h1 class="sm-title-sr" id="searchModalTitle">Search LeanUI Documentation</h1>
    <div class="sm-head">
      <span aria-hidden="true">🔍</span>
      <input type="search" class="sm-input" id="searchModalInput" placeholder="Search all ${flatPages.length} guides, nodes, verifier rules &amp; tutorials…" aria-label="Search documentation" autofocus />
      <button type="button" class="btn" id="searchModalClose">Esc</button>
    </div>
    <div class="sm-cats" role="group" aria-label="Filter search by category">${searchCatButtonsHtml}</div>
    <div class="sm-results" id="searchModalResults" role="listbox" aria-label="Search results"></div>
    <div class="sm-foot">
      <span>↑↓ navigate · ↵ open · Esc close</span>
      <span id="searchModalCount">${flatPages.length} pages indexed</span>
    </div>
  </dialog>

  <dialog class="diagram-lightbox" id="diagramLightbox" closedby="any" aria-labelledby="diagramLbTitle">
    <div class="diagram-lb-bar">
      <h1 id="diagramLbTitle" style="margin:0;font-size:13px;font-weight:700">Diagram Preview</h1>
      <button type="button" class="btn" id="diagramLbClose">✕ Close</button>
    </div>
    <div class="diagram-lb-body"><img id="diagramLbImg" alt="Enlarged diagram" /></div>
  </dialog>

  <script>
    (function(){
      var root = document.documentElement;

      // 1. Light / Dark theme toggle
      document.getElementById('themeBtn')?.addEventListener('click', function(){
        var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try { localStorage.setItem('color-scheme', next); } catch(e) {}
        document.querySelectorAll('.doc-diagram[data-diagram-id] .doc-diagram-open').forEach(function(a){
          var id = a.closest('.doc-diagram').getAttribute('data-diagram-id');
          a.setAttribute('href', './assets/diagrams/' + id + (next === 'dark' ? '-dark.svg' : '.svg'));
        });
        window.dispatchEvent(new CustomEvent('leanui-docs-theme-change', { detail: next }));
      });

      // 2. Fallback click-outside dismiss ONLY when native closedby is unsupported (per dialog guide)
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        var outside = function(e, d){
          var r = d.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        document.querySelectorAll('dialog[closedby="any"]').forEach(function(d){
          var pressedOutside = false;
          d.addEventListener('pointerdown', function(e){ pressedOutside = outside(e, d); });
          d.addEventListener('pointerup', function(e){ if (pressedOutside && outside(e, d)) d.close(); });
        });
      }

      // 3. Diagram Lightbox
      var lb = document.getElementById('diagramLightbox');
      var lbImg = document.getElementById('diagramLbImg');
      var lbTitle = document.getElementById('diagramLbTitle');
      document.getElementById('diagramLbClose')?.addEventListener('click', function(){ lb && lb.close(); });
      document.querySelectorAll('[data-zoom-diagram]').forEach(function(el){
        el.addEventListener('click', function(){
          if (!lb || !lbImg) return;
          var id = el.getAttribute('data-zoom-diagram');
          var cap = el.getAttribute('data-zoom-caption') || id;
          var isDark = root.getAttribute('data-theme') === 'dark';
          lbImg.src = './assets/diagrams/' + id + (isDark ? '-dark.svg' : '.svg');
          if (lbTitle) lbTitle.textContent = cap;
          if (!lb.open) lb.showModal();
        });
      });
      document.querySelectorAll('[data-zoom-src]').forEach(function(el){
        el.addEventListener('click', function(){
          if (!lb || !lbImg) return;
          var src = el.getAttribute('data-zoom-src');
          var cap = el.getAttribute('data-zoom-caption') || 'Captured Studio Screen';
          if (src) lbImg.src = src;
          if (lbTitle) lbTitle.textContent = cap;
          if (!lb.open) lb.showModal();
        });
      });

      // 4. Mobile Sidebar Drawer + Sidebar Live Filter + Accordion Expand/Collapse All (per accordion guide)
      document.getElementById('menuBtn')?.addEventListener('click', function(){
        document.getElementById('sidebar')?.classList.toggle('open');
      });
      var navAcc = document.getElementById('sidebarNav');
      var toggleAllBtn = document.getElementById('toggleAllNavBtn');
      function syncToggleAllState(){
        if (!navAcc || !toggleAllBtn) return;
        var items = navAcc.querySelectorAll(':scope > details');
        var allOpen = items.length > 0 && Array.prototype.every.call(items, function(d){ return d.open; });
        toggleAllBtn.setAttribute('aria-expanded', String(allOpen));
      }
      function runToggleAll(){
        if (!navAcc || !toggleAllBtn) return;
        var expand = toggleAllBtn.getAttribute('aria-expanded') !== 'true';
        navAcc.querySelectorAll(':scope > details').forEach(function(d){ d.open = expand; });
        syncToggleAllState();
      }
      document.addEventListener('command', function(ev){
        if (ev.command === '--toggle-all') runToggleAll();
      }, { capture: true });
      if (!Object.hasOwn(HTMLButtonElement.prototype, 'commandForElement')) {
        toggleAllBtn?.addEventListener('click', runToggleAll);
      }
      document.addEventListener('toggle', function(ev){
        if (ev.target && ev.target.matches && ev.target.matches('#sidebarNav > details')) syncToggleAllState();
      }, { capture: true });
      syncToggleAllState();

      // Sidebar live text filter
      var filterEl = document.getElementById('sidebarFilter');
      filterEl?.addEventListener('input', function(){
        var q = filterEl.value.trim().toLowerCase();
        if (!navAcc) return;
        navAcc.querySelectorAll(':scope > details').forEach(function(det){
          var matchCount = 0;
          det.querySelectorAll('li[data-nav-label]').forEach(function(li){
            var ok = !q || (li.getAttribute('data-nav-label') || '').includes(q);
            li.hidden = !ok;
            if (ok) matchCount++;
          });
          det.hidden = Boolean(q) && matchCount === 0;
          if (q && matchCount > 0) det.open = true;
        });
      });

      // Scroll active sidebar link smoothly into view
      document.querySelector('.sidebar .nav-link.active')?.scrollIntoView({ block: 'nearest' });

      // 5. Copy Code & Copy Page Link
      document.getElementById('copyPageLinkBtn')?.addEventListener('click', function(){
        var btn = this;
        navigator.clipboard?.writeText(window.location.href).then(function(){
          btn.textContent = '✓ Link Copied';
          setTimeout(function(){ btn.textContent = '🔗 Copy Link'; }, 1400);
        });
      });
      document.querySelectorAll('.copy-code-btn:not([data-zoom-diagram]):not([data-zoom-src]):not(.doc-diagram-open)').forEach(function(btn){
        btn.addEventListener('click', function(){
          var isMathTex = btn.hasAttribute('data-copy-math-tex');
          var isMmd = btn.hasAttribute('data-copy-mermaid');
          var code = isMathTex
            ? (btn.getAttribute('data-copy-math-tex') || '')
            : isMmd
              ? (btn.closest('.mermaid-wrap')?.querySelector('.mermaid-stage')?.getAttribute('data-mermaid-src') || '')
              : (btn.closest('.code-wrap')?.querySelector('pre code')?.textContent || '');
          navigator.clipboard?.writeText(code).then(function(){
            var prevLabel = btn.textContent;
            btn.textContent = 'Copied!';
            setTimeout(function(){ btn.textContent = prevLabel; }, 1400);
          });
        });
      });

      // 6. Home Page Granular Topic Directory Filter Pills
      document.querySelectorAll('[data-hub-cat]').forEach(function(pill){
        pill.addEventListener('click', function(){
          var cat = pill.getAttribute('data-hub-cat');
          document.querySelectorAll('[data-hub-cat]').forEach(function(p){
            var act = p === pill;
            p.classList.toggle('active', act);
            p.setAttribute('aria-pressed', String(act));
          });
          document.querySelectorAll('[data-hub-section]').forEach(function(sec){
            sec.hidden = cat !== 'all' && sec.getAttribute('data-hub-section') !== cat;
          });
        });
      });

      // 7. Scrollspy Right-Hand TOC (native scroll-target-group + IntersectionObserver fallback per scrollspy guide)
      var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc-nav .toc-link'));
      if (tocLinks.length > 0) {
        if (CSS.supports('scroll-target-group: auto')) {
          var syncAriaCurrent = function(){
            var cur = document.querySelector('.toc-nav a:target-current');
            tocLinks.forEach(function(a){ a.setAttribute('aria-current', a === cur ? 'true' : 'false'); });
          };
          syncAriaCurrent();
          document.addEventListener('scrollend', syncAriaCurrent);
        } else {
          var headingTargets = tocLinks.map(function(a){ return document.getElementById((a.getAttribute('href') || '').slice(1)); }).filter(Boolean);
          var obs = new IntersectionObserver(function(entries){
            entries.forEach(function(entry){
              if (!entry.isIntersecting) return;
              var id = entry.target.getAttribute('id');
              tocLinks.forEach(function(a){
                var act = a.getAttribute('href') === '#' + id;
                a.classList.toggle('target-current', act);
                a.setAttribute('aria-current', String(act));
              });
            });
          }, { rootMargin: '-12% 0px -72% 0px', threshold: 0 });
          headingTargets.forEach(function(h){ obs.observe(h); });
        }
      }

      // 8. Reading Progress Bar + Scroll-Aware Back-to-Top Fallback & Focus Guard
      var progEl = document.getElementById('readProgress');
      var updateProgress = function(){
        if (!progEl) return;
        var docH = document.documentElement.scrollHeight - window.innerHeight;
        var pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
        progEl.style.width = pct.toFixed(1) + '%';
      };
      window.addEventListener('scroll', updateProgress, { passive: true });
      updateProgress();

      var btt = document.getElementById('backToTopBtn');
      btt?.addEventListener('click', function(){ window.scrollTo({ top: 0, behavior: 'smooth' }); document.getElementById('mainContent')?.focus({ preventScroll: true }); });
      btt?.addEventListener('focusout', function(e){
        if (!e.relatedTarget && getComputedStyle(btt).visibility === 'hidden') {
          document.getElementById('mainContent')?.focus({ preventScroll: true });
        }
      });
      if (!CSS.supports('container-type', 'scroll-state')) {
        var sentinel = document.querySelector('.scroll-sentinel');
        if (sentinel) {
          var sObs = new IntersectionObserver(function(entries){
            entries.forEach(function(entry){ document.body.classList.toggle('scrolled', !entry.isIntersecting); });
          });
          sObs.observe(sentinel);
        }
      }

      // 9. Native <dialog> Cmd+K / / Full-Text Documentation Search Palette
      var searchModal = document.getElementById('searchModal');
      var smInput = document.getElementById('searchModalInput');
      var smResults = document.getElementById('searchModalResults');
      var smCount = document.getElementById('searchModalCount');
      var activeSearchCat = 'all';
      var selectedResultIdx = 0;
      var indexData = null;

      function loadIndex(cb){
        if (indexData) return cb(indexData);
        fetch('./search-index.json').then(function(r){ return r.json(); }).then(function(d){ indexData = d; cb(d); }).catch(function(){});
      }
      function escRe(s){ return s.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&'); }
      function escH(s){ return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
      function highlight(txt, q){
        if (!q) return escH(txt);
        return escH(txt).replace(new RegExp('(' + escRe(q) + ')', 'ig'), '<mark>$1</mark>');
      }
      function renderSearchModal(){
        if (!smResults || !smInput) return;
        var q = smInput.value.trim().toLowerCase();
        loadIndex(function(idx){
          var filtered = idx.filter(function(p){ return activeSearchCat === 'all' || p.sectionId === activeSearchCat; });
          var hits = [];
          if (!q) {
            hits = filtered.slice(0, 12).map(function(p){
              return { href: './' + p.href, title: p.title, cat: p.icon + ' ' + p.section, snip: p.snippet.slice(0, 130) + '…' };
            });
          } else {
            filtered.forEach(function(p){
              if (p.title.toLowerCase().includes(q)) {
                hits.push({ href: './' + p.href, title: p.title, cat: p.icon + ' ' + p.section, snip: p.snippet.slice(0, 140) + '…' });
              }
              p.headings.forEach(function(h){
                if (h.text.toLowerCase().includes(q)) {
                  hits.push({ href: './' + p.href + '#' + h.id, title: h.text, cat: p.section + ' › ' + p.title, snip: 'Jump directly to section #' + h.id });
                }
              });
              var pos = p.snippet.toLowerCase().indexOf(q);
              if (pos !== -1 && !p.title.toLowerCase().includes(q)) {
                var start = Math.max(0, pos - 40);
                hits.push({ href: './' + p.href, title: p.title, cat: p.icon + ' ' + p.section, snip: '…' + p.snippet.slice(start, start + 140) + '…' });
              }
            });
          }
          selectedResultIdx = 0;
          var top = hits.slice(0, 16);
          if (smCount) smCount.textContent = top.length + (q ? ' matches' : ' quick links');
          smResults.innerHTML = top.map(function(h, i){
            return '<a class="sm-item' + (i === 0 ? ' is-selected' : '') + '" role="option" href="' + h.href + '">' +
              '<div class="sm-item-top"><strong>' + highlight(h.title, q) + '</strong><span class="sm-item-cat">' + escH(h.cat) + '</span></div>' +
              '<div class="sm-item-snip">' + highlight(h.snip, q) + '</div></a>';
          }).join('') || '<div class="sm-item"><span class="sm-item-snip">No documentation matches "' + escH(q) + '". Try another term or category.</span></div>';
        });
      }
      function openSearch(){
        if (!searchModal || searchModal.open) return;
        searchModal.showModal();
        renderSearchModal();
        smInput?.focus();
        smInput?.select();
      }
      document.getElementById('openSearchBtn')?.addEventListener('click', openSearch);
      document.getElementById('searchModalClose')?.addEventListener('click', function(){ searchModal && searchModal.close(); });
      smInput?.addEventListener('input', renderSearchModal);
      document.querySelectorAll('[data-sm-cat]').forEach(function(btn){
        btn.addEventListener('click', function(){
          activeSearchCat = btn.getAttribute('data-sm-cat') || 'all';
          document.querySelectorAll('[data-sm-cat]').forEach(function(b){ b.classList.toggle('active', b === btn); });
          renderSearchModal();
          smInput?.focus();
        });
      });
      smInput?.addEventListener('keydown', function(e){
        var links = smResults ? Array.prototype.slice.call(smResults.querySelectorAll('a.sm-item')) : [];
        if (!links.length) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          selectedResultIdx = (selectedResultIdx + 1) % links.length;
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          selectedResultIdx = (selectedResultIdx - 1 + links.length) % links.length;
        } else if (e.key === 'Enter' && links[selectedResultIdx]) {
          e.preventDefault();
          window.location.href = links[selectedResultIdx].getAttribute('href');
          return;
        } else {
          return;
        }
        links.forEach(function(l, i){ l.classList.toggle('is-selected', i === selectedResultIdx); });
        links[selectedResultIdx]?.scrollIntoView({ block: 'nearest' });
      });
      document.addEventListener('keydown', function(e){
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          openSearch();
        } else if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA' && !searchModal?.open) {
          e.preventDefault();
          openSearch();
        }
      });
    })();
  </script>${
    page.hasMermaid
      ? `
  <script type="module">
    import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
    let renderSeq = 0;
    async function renderMermaidDiagrams() {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'loose',
        theme: dark ? 'dark' : 'default',
        flowchart: { htmlLabels: true, curve: 'basis', useMaxWidth: true }
      });
      const stages = document.querySelectorAll('.mermaid-stage[data-mermaid-src]');
      for (const stage of stages) {
        const src = stage.getAttribute('data-mermaid-src') || '';
        if (!src.trim()) continue;
        try {
          const id = 'leanui_mmd_' + (++renderSeq);
          const { svg } = await mermaid.render(id, src);
          stage.innerHTML = svg;
        } catch (err) {
          console.warn('Mermaid render fallback:', err);
        }
      }
    }
    renderMermaidDiagrams();
    window.addEventListener('leanui-docs-theme-change', () => { renderMermaidDiagrams(); });
  </script>`
      : ''
  }
</body>
</html>`;

    writeFileSync(join(outDir, page.href), docHtml, 'utf8');
  }

  return { outDir, count: flatPages.length, generatedDiagrams };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = buildDocsSite(process.argv[2]);
  console.log(`Built ${result.count} LeanUI documentation pages + ${result.generatedDiagrams} live annotated SVG diagrams into ${result.outDir}`);
}
