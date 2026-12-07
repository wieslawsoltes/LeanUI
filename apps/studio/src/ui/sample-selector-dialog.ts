import {
  PRESET_LIST,
  clonePreset,
  createBlankSolution,
  createModuleFromGraph,
  escapeHtml,
  sanitizeIdent,
  uid,
  type PresetDefinition,
  type PresetKey
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { showToast } from './dom.js';
import { renderIcon, type UiIconName } from './icons.js';
import { clearActiveSolutionFileHandle, saveSolutionToBrowser } from './solution-store.js';

const SAMPLE_CAT_ICONS: Record<SampleCategory, UiIconName> = {
  'Core Apps & UI': 'layout',
  'Data & Databases': 'database',
  'DI & Architecture': 'cube3d',
  '2D/3D & CAD': 'cube3d',
  'Shaders & WebGPU': 'gpuChip',
  'Rich Text & Office': 'document',
  'Audio & Video DSP': 'waveform',
  'Physics & Atomic': 'atom',
  'DCS / SCADA / HMI': 'factory',
  'Matrix & Dynamic Systems': 'matrix',
  'Vector Design & Systems': 'penTool',
  'Testing & E2E Proofs': 'checkCircle'
};

export type SampleCategory =
  | 'Core Apps & UI'
  | 'Data & Databases'
  | 'DI & Architecture'
  | '2D/3D & CAD'
  | 'Shaders & WebGPU'
  | 'Rich Text & Office'
  | 'Audio & Video DSP'
  | 'Physics & Atomic'
  | 'DCS / SCADA / HMI'
  | 'Matrix & Dynamic Systems'
  | 'Vector Design & Systems'
  | 'Testing & E2E Proofs';

interface SampleMetaInfo {
  category: SampleCategory;
  icon: string;
  color: string;
  summary: string;
  tags: string[];
}

const SAMPLE_META: Record<PresetKey, SampleMetaInfo> = {
  counter: {
    category: 'Core Apps & UI',
    icon: '▣',
    color: '#3b82f6',
    summary: 'Classic formally verified bounded counter demonstrating State, Actions, Invariants (`0 <= count <= 10`), and Lean 4 theorem proving.',
    tags: ['starter', 'counter', 'invariant', 'lean4']
  },
  cart: {
    category: 'Core Apps & UI',
    icon: '🛒',
    color: '#06b6d4',
    summary: 'E-commerce shopping cart calculator with derived totals, tax/discount computations, and non-negative balance proofs.',
    tags: ['ecommerce', 'computed', 'cart']
  },
  form: {
    category: 'Core Apps & UI',
    icon: '☑',
    color: '#10b981',
    summary: 'Validated form workflow with boolean predicate guards, submit gating, and verified input constraints.',
    tags: ['forms', 'validation', 'predicate']
  },
  tasks: {
    category: 'Core Apps & UI',
    icon: '✓',
    color: '#8b5cf6',
    summary: 'Reactive Task Manager with typed Collections, filtering, add/toggle/delete actions, and live list rendering.',
    tags: ['collection', 'todo', 'list', 'crud']
  },
  inventory: {
    category: 'Core Apps & UI',
    icon: '📦',
    color: '#0ea5e9',
    summary: 'Inventory warehouse console featuring a nested reusable Sub-Program module and stock safety invariants.',
    tags: ['subprogram', 'inventory', 'table']
  },
  design_system: {
    category: 'Core Apps & UI',
    icon: '◈',
    color: '#e11d48',
    summary: 'WCAG AA/AAA verified Design System portal with contrast-checked Style Tokens and multi-locale Resource Dictionaries.',
    tags: ['design', 'wcag', 'tokens', 'i18n']
  },
  lean_workbench: {
    category: 'Core Apps & UI',
    icon: '⊢',
    color: '#10b981',
    summary: 'Full Lean 4 Proof & App Workbench showcasing custom inductive types, pure defs, tactic theorems, and Hoare rules.',
    tags: ['lean4', 'theorem', 'tactic', 'proof']
  },
  templated_kit: {
    category: 'Core Apps & UI',
    icon: '◫',
    color: '#d946ef',
    summary: 'Templated Controls & Resource Dictionary kit demonstrating reusable visual blueprints with state triggers.',
    tags: ['templates', 'controls', 'resources']
  },
  verified_templates: {
    category: 'Core Apps & UI',
    icon: '❖',
    color: '#c026d3',
    summary: 'Multi-root verified ControlTemplates with formal template proofs and live interactive preview states.',
    tags: ['templates', 'multi-root', 'proofs']
  },
  custom_logic: {
    category: 'Core Apps & UI',
    icon: '⇄',
    color: '#f59e0b',
    summary: 'Custom Logic Graph, Multi-Rule Validator, and Finite State Machine (FSM) engine with deterministic transition verification.',
    tags: ['fsm', 'logic', 'validator', 'rules']
  },
  workspace_ide: {
    category: 'Core Apps & UI',
    icon: '⊞',
    color: '#6366f1',
    summary: 'Docking IDE & Tabbed Workbench shell using DockLayout, DockPane, CommandBar, and TabView nodes.',
    tags: ['docking', 'ide', 'tabs', 'layout']
  },
  nav_dashboard: {
    category: 'Core Apps & UI',
    icon: '🧭',
    color: '#0ea5e9',
    summary: 'Executive analytics portal combining Navigation Rail, Tabbed Pages, responsive Grid KPI tiles, and SVG Charts.',
    tags: ['navigation', 'dashboard', 'charts']
  },
  hacker_news: {
    category: 'Data & Databases',
    icon: '⛁',
    color: '#f97316',
    summary: 'Live REST API reader fetching and filtering Hacker News stories with verified DataSource and DataQuery nodes.',
    tags: ['rest', 'api', 'live', 'datasource']
  },
  access_crm: {
    category: 'Data & Databases',
    icon: '🗄',
    color: '#f97316',
    summary: 'Relational MS Access / SQL Orders CRM demonstrating foreign keys, multi-table JOIN queries, and referential integrity.',
    tags: ['sql', 'access', 'fk', 'join', 'crm']
  },
  firebase_board: {
    category: 'Data & Databases',
    icon: '🔥',
    color: '#f59e0b',
    summary: 'Firebase Realtime & Local CSV sync board combining cloud subscriptions with offline-safe tabular views.',
    tags: ['firebase', 'csv', 'cloud', 'sync']
  },
  custom_relational_db_studio: {
    category: 'Data & Databases',
    icon: '🗄',
    color: '#0f766e',
    summary: 'Visual Custom Relational DB Schema & Init Studio generating PostgreSQL/SQLite/MySQL DDL, migrations, and virtual stores.',
    tags: ['relational', 'schema', 'sql', 'migration', 'custom-db']
  },
  custom_document_nosql_studio: {
    category: 'Data & Databases',
    icon: '🍃',
    color: '#10b981',
    summary: 'Visual Custom Document NoSQL & Local DB Studio targeting MongoDB, Firestore, IndexedDB, and in-memory virtual stores.',
    tags: ['nosql', 'document', 'mongodb', 'firestore', 'local-db']
  },
  di_simple: {
    category: 'DI & Architecture',
    icon: '⚙',
    color: '#8b5cf6',
    summary: 'Minimal Dependency Injection & Mock Service quickstart showing contract binding, live vs mock toggling, and spy assertions.',
    tags: ['di', 'ioc', 'mock', 'starter']
  },
  clean_arch_orm: {
    category: 'DI & Architecture',
    icon: '⬡',
    color: '#0ea5e9',
    summary: 'Full Clean Architecture stack uniting Domain Entities, SQL/EF/Diesel ORM Mappings, Service Contracts, IoC Containers & Mocks.',
    tags: ['clean-architecture', 'domain', 'orm', 'di']
  },
  di_node_graph_studio: {
    category: 'DI & Architecture',
    icon: '⚙',
    color: '#7c3aed',
    summary: 'Visual Node-Graph DI/IoC studio where every Service Method, Binding, and Mock Stub is authored as composable sub-program graphs.',
    tags: ['di', 'service-class', 'subprogram', 'node-graph']
  },
  di_modular_subprograms: {
    category: 'DI & Architecture',
    icon: '🧩',
    color: '#a855f7',
    summary: 'Multi-module DI Sub-Programs & Mock Composition demonstrating reusable DIModule assemblies across screens.',
    tags: ['di-module', 'subprogram', 'reusable', 'mocks']
  },
  canvas_2d_studio: {
    category: '2D/3D & CAD',
    icon: '🎨',
    color: '#06b6d4',
    summary: 'Interactive 2D Canvas & DrawingContext studio with vector shapes, transforms, gradients, and reactive state bindings.',
    tags: ['2d', 'canvas', 'vector', 'graphics']
  },
  draw_ctx_program_studio: {
    category: '2D/3D & CAD',
    icon: '✏',
    color: '#0284c7',
    summary: 'Composable 2D DrawingContext Node Program & Sub-Programs studio building procedural graphics from atomic draw commands.',
    tags: ['2d', 'drawing-context', 'subprogram', 'atomic']
  },
  webgl_3d_studio: {
    category: '2D/3D & CAD',
    icon: '🧊',
    color: '#6366f1',
    summary: '3D WebGL Model & Scene Renderer Studio with PBR materials, orbital camera controls, lighting, and mesh transforms.',
    tags: ['3d', 'webgl', 'viewport', 'camera']
  },
  procedural_3d_assembly: {
    category: '2D/3D & CAD',
    icon: '⚙',
    color: '#4f46e5',
    summary: 'Procedural 3D Scene Graph & Material Sub-Programs assembling parametric 3D geometry from composable node sub-graphs.',
    tags: ['3d', 'procedural', 'materials', 'subprogram']
  },
  hybrid_2d_3d_cad_hud: {
    category: '2D/3D & CAD',
    icon: '📐',
    color: '#0ea5e9',
    summary: 'Hybrid 2D Node-Graph HUD overlaid onto a live 3D WebGL CAD Assembly with synchronized telemetry & measurements.',
    tags: ['cad', '2d', '3d', 'hud', 'hybrid']
  },
  shader_webgpu_ui_pipeline_studio: {
    category: 'Shaders & WebGPU',
    icon: '🎨',
    color: '#a855f7',
    summary: 'WGSL-first Vertex + Pixel/Fragment Shader & UI Pipeline Studio with live WebGPU/WebGL2 preview and 6-format shader codegen.',
    tags: ['wgsl', 'webgpu', 'webgl2', 'vertex', 'fragment', 'ui-shader']
  },
  shader_compute_physics_lab: {
    category: 'Shaders & WebGPU',
    icon: '⚡',
    color: '#9333ea',
    summary: 'WebGPU @compute GPGPU Physics Particle Lab coupling storage buffers, workgroups, Verlet forces & verified shader invariants.',
    tags: ['compute', 'wgsl', 'webgpu', 'gpgpu', 'physics', 'particles']
  },
  rich_doc_editor: {
    category: 'Rich Text & Office',
    icon: '📝',
    color: '#2563eb',
    summary: 'Rich Text Document Studio & WYSIWYG Editor supporting formatted sections, tables, callouts, lists, and HTML/PDF export.',
    tags: ['richtext', 'wysiwyg', 'document', 'editor']
  },
  contract_report_builder: {
    category: 'Rich Text & Office',
    icon: '📄',
    color: '#0f766e',
    summary: 'Dynamic Proposal, Contract & Invoice Document Builder driven by reactive ViewModel data bindings and computed totals.',
    tags: ['invoice', 'contract', 'document', 'builder']
  },
  rich_doc_node_graph: {
    category: 'Rich Text & Office',
    icon: '✦',
    color: '#3b82f6',
    summary: 'Visual Node-Graph Rich Text Primitives where paragraphs, inline spans, tables, and styles are wired as pure graph nodes.',
    tags: ['richtext', 'node-graph', 'primitives']
  },
  rich_doc_subprograms: {
    category: 'Rich Text & Office',
    icon: '📚',
    color: '#1d4ed8',
    summary: 'Reusable Rich Text Sub-Programs & Document Fragments composed across multi-section publications.',
    tags: ['richtext', 'subprogram', 'fragments']
  },
  office_ribbon_word: {
    category: 'Rich Text & Office',
    icon: '📘',
    color: '#185abd',
    summary: 'Microsoft Word-style Office Ribbon shell with Quick Access Toolbar, Backstage File menu, Style Galleries & live document state.',
    tags: ['office', 'ribbon', 'word', 'toolbar']
  },
  office_ribbon_spreadsheet: {
    category: 'Rich Text & Office',
    icon: '📗',
    color: '#107c41',
    summary: 'Microsoft Excel-style Office Ribbon & Formula Analytics workbook with Contextual Chart Design tabs and AutoSum actions.',
    tags: ['office', 'ribbon', 'excel', 'spreadsheet']
  },
  enterprise_reporting_studio: {
    category: 'Rich Text & Office',
    icon: '📊',
    color: '#0f766e',
    summary: 'Data-Driven Banded Reporting Studio with ReportHeader, GroupHeader, Detail bands, SVG Charts, SubReports & PDF/Office export.',
    tags: ['reporting', 'banded', 'pdf', 'office', 'charts']
  },
  provable_forms_wizard: {
    category: 'Rich Text & Office',
    icon: '📋',
    color: '#059669',
    summary: 'Provable Multi-Step Forms & Sub-Forms Wizard with conditional field visibility, computed pricing, and Lean 4 validation bounds.',
    tags: ['forms', 'wizard', 'provable', 'subprogram']
  },
  office_suite_publisher: {
    category: 'Rich Text & Office',
    icon: '💼',
    color: '#0284c7',
    summary: 'Full Office Suite Publisher generating genuine .docx Word, .xlsx Excel, .pptx PowerPoint OpenXML packages & Vector PDFs.',
    tags: ['office', 'docx', 'xlsx', 'pptx', 'pdf', 'openxml']
  },
  audio_dsp_studio: {
    category: 'Audio & Video DSP',
    icon: '🎵',
    color: '#ec4899',
    summary: 'Audio Editor & Multi-Stage Low-Level DSP Studio with oscillators, biquad filters, gain envelopes, and waveform visualization.',
    tags: ['audio', 'dsp', 'synth', 'waveform']
  },
  video_frame_dsp_studio: {
    category: 'Audio & Video DSP',
    icon: '🎬',
    color: '#f43f5e',
    summary: 'Frame-by-Frame Video Editor & Pixel/Kernel DSP Studio with convolution kernels, color grading pipelines, and timeline scrubbing.',
    tags: ['video', 'dsp', 'kernel', 'pixel', 'timeline']
  },
  physics_engine_studio: {
    category: 'Physics & Atomic',
    icon: '⚛',
    color: '#f97316',
    summary: 'Atomic Math & 2D Verlet Physics Engine Studio built strictly bottom-up from atomic math operators with Lean 4 energy bounds.',
    tags: ['atomic', 'math', 'physics', 'verlet', 'simulation']
  },
  atomic_primitives_showcase: {
    category: 'Physics & Atomic',
    icon: '⚛',
    color: '#eab308',
    summary: 'Bottom-Up Atomic Primitives Lab showcasing Tier 0 atoms across 3D vertices, oscillators, spreadsheet cells, and formal rules.',
    tags: ['atomic', 'tier0', 'primitives', 'stratified']
  },
  atomic_block_factory_studio: {
    category: 'Physics & Atomic',
    icon: '🧬',
    color: '#14b8a6',
    summary: 'Universal Atomic Block Factory & Copy-on-Write Clone Studio — inspect, clone, and customize any complex block on the fly.',
    tags: ['atomic', 'cow', 'clone', 'factory', 'blocks']
  },
  dcs_process_plant_studio: {
    category: 'DCS / SCADA / HMI',
    icon: '🏭',
    color: '#0ea5e9',
    summary: 'Industrial DCS Process Plant Studio with Open/Closed Cascade PID loops, 4 ISA-101 Mimics, ISA-18.2 Alarms & SIS Interlocks.',
    tags: ['dcs', 'pid', 'hmi', 'isa-101', 'sis', 'plant']
  },
  scada_power_water_telemetry: {
    category: 'DCS / SCADA / HMI',
    icon: '⚡',
    color: '#06b6d4',
    summary: 'SCADA Power & Water Telemetry Studio featuring Multi-Pen Real-Time Trends and Swinging-Door Trending (SDT) Historian.',
    tags: ['scada', 'telemetry', 'historian', 'trends', 'sdt']
  },
  matrix_engine_gpu_studio: {
    category: 'Matrix & Dynamic Systems',
    icon: '🧮',
    color: '#0ea5e9',
    summary: 'Full Matrix Engine workbench with SIMD linear algebra (A\\b, eig, svd, det), Radix-2 FFT spectral analysis, tiled WebGPU @compute GEMM & live Command Window REPL.',
    tags: ['matrix', 'webgpu', 'simd', 'gemm', 'fft', 'linalg', 'repl']
  },
  dynsys_flight_control_studio: {
    category: 'Matrix & Dynamic Systems',
    icon: '📐',
    color: '#10b981',
    summary: 'Dynamic Systems closed-loop flight control model with Step/Gust signals, masked PID Subsystem, 2nd-order Transfer Function, ODE45 solver, 64-run WebGPU RK4 Monte-Carlo envelope & Scope.',
    tags: ['dynsys', 'ode45', 'rk4', 'pid', 'bode', 'scope', 'webgpu']
  },
  vector_design_saas_studio: {
    category: 'Vector Design & Systems',
    icon: '🎨',
    color: '#6366f1',
    summary: 'Bidirectionally synced WYSIWYG Vector Design SaaS product artboard with Auto-Layout, Light/Dark Variables, Component Instances, 10-Rule Heuristic Audit & 1-Click Figma Plugin / JSON Export.',
    tags: ['design', 'vector', 'autolayout', 'tokens', 'figma', 'wysiwyg', 'heuristics']
  },
  design_component_kit_studio: {
    category: 'Vector Design & Systems',
    icon: '🧩',
    color: '#8b5cf6',
    summary: 'Atomic Design System & Component Variant Kit featuring Button/Input Masters, O(1) CoW Instances, Multi-Mode Variables, Spec Board & Runnable Figma Plugin Export.',
    tags: ['design', 'components', 'variants', 'variables', 'figma', 'tokens']
  },
  os_hardware_mobile_studio: {
    category: 'Core Apps & UI',
    icon: '📱',
    color: '#2563eb',
    summary: 'Full OS Integration (Windowing, Tray, Rich Clipboard, File/Media Pickers, Notifications, Permission Guards), Hardware Peripherals (Camera, BLE, Serial UART, USB/HID, NFC, Biometrics) & Mobile Multi-Touch/Haptics/Sensors across all 26 targets.',
    tags: ['os', 'clipboard', 'pickers', 'windowing', 'hardware', 'bluetooth', 'serial', 'mobile', 'touch', 'haptics']
  },
  framework_ux_studio: {
    category: 'Core Apps & UI',
    icon: '✨',
    color: '#7c3aed',
    summary: 'Cross-Framework Modern UI Capabilities Studio: Declarative Springs & Shared-Element Motion, Multi-Screen Router & Deep Links, A11y (ARIA/UIA/VoiceOver) & i18n/RTL, Keyboard Shortcuts, Responsive Breakpoints, Toast Overlays, Async Suspense & 10k-Row Virtualized Lists across all 26 targets.',
    tags: ['animation', 'spring', 'router', 'deeplink', 'a11y', 'i18n', 'rtl', 'shortcuts', 'responsive', 'virtual-list', 'suspense']
  },
  e2e_ecommerce_checkout_testing: {
    category: 'Testing & E2E Proofs',
    icon: '🧪',
    color: '#10b981',
    summary: 'Universal E2E E-Commerce Checkout Testing Sandbox with stock conservation & wallet Lean 4 proofs, 120-run invariant fuzzer, Visual/Tree Diff baselines, and Selenium/Playwright/Cypress/Appium E2E generation.',
    tags: ['testing', 'e2e', 'selenium', 'playwright', 'cypress', 'checkout', 'lean4', 'fuzzing']
  },
  e2e_auth_rbac_security_testing: {
    category: 'Testing & E2E Proofs',
    icon: '🔐',
    color: '#ef4444',
    summary: 'Auth, MFA & RBAC Security Testing Gate proving brute-force lockout (`!isLocked || !isAuthenticated`) and admin MFA invariants with generated Selenium, Playwright & Cypress E2E specs.',
    tags: ['testing', 'security', 'auth', 'mfa', 'rbac', 'selenium', 'playwright', 'lean4']
  },
  appium_mobile_banking_testing: {
    category: 'Testing & E2E Proofs',
    icon: '📲',
    color: '#059669',
    summary: 'Appium 2 Mobile Banking E2E Testing (iOS XCUITest & Android UiAutomator2) with formal Lean 4 conservation-of-funds (`checking + savings == totalReserve`) and daily transfer limit proofs.',
    tags: ['testing', 'appium', 'mobile', 'ios', 'android', 'banking', 'e2e', 'lean4']
  },
  visual_diff_design_system_testing: {
    category: 'Testing & E2E Proofs',
    icon: '🖼',
    color: '#8b5cf6',
    summary: 'Visual Raster Diff, UI/Logic Tree Diff, TUI Grid Diff & WCAG AAA Contrast Testing Matrix across Desktop (1440px) and Mobile (390px) viewports.',
    tags: ['testing', 'visual-diff', 'tree-diff', 'wcag', 'responsive', 'design-system', 'lean4']
  },
  lean_proof_driven_testing_lab: {
    category: 'Testing & E2E Proofs',
    icon: 'λ',
    color: '#0d9488',
    summary: 'Flagship Lean 4 Proof-Driven Testing & 250-Run Counterexample-Shrinking Property Fuzzing Lab for safety interlocks (`pressureBar <= maxSafeBar`, `!alarmTripped || valveOpen`).',
    tags: ['testing', 'lean4', 'proofs', 'fuzzing', 'safety', 'e2e', 'appium', 'selenium']
  },
  llvm_ir_compiler_workbench: {
    category: 'Testing & E2E Proofs',
    icon: '⚙',
    color: '#0ea5e9',
    summary: 'Raw LLVM 18+/21 IR (.ll) SSA & Optimization Pass Pipeline Workbench — compiles cleanly with real Clang into native ARM64/x86_64/WASM32 binaries, featuring live CFG visualization and mem2reg/constprop/dce/simplifycfg passes.',
    tags: ['llvm', 'llvm-ir', 'ssa', 'cfg', 'clang', 'passes', 'systems', 'compiler']
  },
  llvm_ir_wasm_native_kernel: {
    category: 'Testing & E2E Proofs',
    icon: '⚡',
    color: '#0284c7',
    summary: 'Zero-allocation Multi-Arch LLVM IR Kernel (x86_64 Linux, ARM64 macOS, Windows MSVC, RISC-V 64 & WASM32) with formally proved ring-buffer bounds and SIMD 4x/8x vector lanes.',
    tags: ['llvm', 'llvm-ir', 'wasm32', 'simd', 'arm64', 'riscv64', 'embedded', 'kernel']
  },
  math_proof_workbench: {
    category: 'Testing & E2E Proofs',
    icon: '∑',
    color: '#10b981',
    summary: 'Mathematical Proof Workbench featuring typeset MathML fractions, piecewise clamp braces, Gentzen natural deduction trees, Fitch proofs, energy conservation laws, and Hoare triples.',
    tags: ['math', 'mathml', 'latex', 'gentzen', 'fitch', 'proofs', 'lean4', 'hoare']
  },
  osprey_verified_math_lab: {
    category: 'Testing & E2E Proofs',
    icon: '⊢',
    color: '#059669',
    summary: 'Osprey-inspired Verified Math & Escrow Proof Lab pairing Lean 4 conservation laws and piecewise safety margins with typeset math notation and zero-boilerplate Osprey verification.',
    tags: ['osprey', 'math', 'proofs', 'lean4', 'escrow', 'formal-verification', 'hoare']
  },
  ir_to_lean_ownership_verifier: {
    category: 'Testing & E2E Proofs',
    icon: 'λ',
    color: '#0284c7',
    summary: 'Osprey IrToLean-style LLVM IR → Lean 4 Memory Ownership Verifier proving zero Use-After-Free (LLVM008), zero Double-Free (LLVM009), and zero Heap Leaks (LLVM010) with an Allocation-Ledger model.',
    tags: ['llvm', 'ir-to-lean', 'osprey', 'ownership', 'memory-safety', 'lean4', 'proofs']
  },
  graph_ir_self_verifier: {
    category: 'Testing & E2E Proofs',
    icon: '⬡',
    color: '#10b981',
    summary: 'Self-Verifying SSA Node Graph IR compiler lowering SpecGraph → typed GraphIR → Lean 4 with Kahn topological DAG rank witnesses, port-type soundness, effect-barrier isolation, and SSA single-assignment proofs.',
    tags: ['graph-ir', 'ssa', 'dag', 'llvm', 'lean4', 'self-verification', 'compiler']
  },
  llvm_alive2_translation_validation_lab: {
    category: 'Testing & E2E Proofs',
    icon: '⊑',
    color: '#0ea5e9',
    summary: 'Alive2 & Lean-MLIR style BitVec 64 + Poison Translation Validation workbench certifying InstCombine peephole rewrites (src ⊑ tgt) and differential optimization equivalence in Lean 4.',
    tags: ['llvm', 'alive2', 'lean-mlir', 'bitvec', 'translation-validation', 'peephole', 'lean4']
  },
  llvm_constant_time_crypto_lab: {
    category: 'Testing & E2E Proofs',
    icon: '🛡',
    color: '#8b5cf6',
    summary: 'Production Constant-Time Cryptographic LLVM IR Verifier (Trail of Bits CT-LLVM / SymCrypt style) proving zero secret branches (LLVM013), zero secret cache indexing (LLVM014), and zero secret divisions (LLVM015).',
    tags: ['llvm', 'crypto', 'constant-time', 'side-channel', 'security', 'ct-llvm', 'lean4']
  },
  llvm_ebpf_wcet_embedded_verifier: {
    category: 'Testing & E2E Proofs',
    icon: '⏱',
    color: '#f59e0b',
    summary: 'Linux eBPF XDP Packet Filter & Hard Real-Time WCET / Stack-Budget Verifier proving <= 512B static stack ceiling (LLVM016), zero heap allocations (LLVM017), and acyclic DAG WCET bounds (LLVM018) in Lean 4.',
    tags: ['llvm', 'ebpf', 'wcet', 'embedded', 'real-time', 'avionics', 'stack-budget', 'lean4']
  },
  lui_language_compiler_studio: {
    category: 'Testing & E2E Proofs',
    icon: 'λ',
    color: '#0284c7',
    summary: 'Bidirectional LeanUI Graph Language (.lui) Compiler & LSP 3.17 Studio showcasing 100% lossless Graph ⇄ .lui bijection across all 246 NodeKinds with machine-checked Lean 4 compiler proofs.',
    tags: ['lui', 'language', 'dsl', 'compiler', 'lsp', 'bidirectional', 'lean4', 'atomic']
  },
  lui_verified_fullstack_pipeline: {
    category: 'Testing & E2E Proofs',
    icon: '⊢',
    color: '#10b981',
    summary: 'End-to-End 5-Stage Certified Pipeline: .lui Source → SpecGraph → SSA GraphIR → Proof-Carrying LLVM IR → Alive2 BitVec 64 TV → Real Lean 4 Kernel QED.',
    tags: ['lui', 'pipeline', 'graph-ir', 'llvm', 'bitvec', 'lean4', 'lsp', 'formal-verification']
  }
};

function getSampleMeta(preset: PresetDefinition): SampleMetaInfo {
  return (
    SAMPLE_META[preset.key] ?? {
      category: 'Core Apps & UI',
      icon: '◈',
      color: '#3b82f6',
      summary: `Formally verified LeanUI specification sample: ${preset.label}.`,
      tags: ['sample', preset.key]
    }
  );
}

function getPresetStats(preset: PresetDefinition): {
  nodeCount: number;
  edgeCount: number;
  proofCount: number;
  topKinds: string[];
} {
  const kindCounts = new Map<string, number>();
  let proofCount = 0;
  for (const n of preset.nodes) {
    kindCounts.set(n.kind, (kindCounts.get(n.kind) ?? 0) + 1);
    if (
      n.kind === 'invariant' ||
      n.kind === 'proof_rule' ||
      n.kind === 'lean_theorem' ||
      n.kind === 'lean_axiom_atom'
    ) {
      proofCount++;
    }
  }
  const topKinds = [...kindCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([k, c]) => (c > 1 ? `${k} ×${c}` : k));
  return {
    nodeCount: preset.nodes.length,
    edgeCount: preset.edges.length,
    proofCount,
    topKinds
  };
}

export function openSampleSelectorDialog(
  state: StudioState,
  callbacks: StudioCallbacks,
  onOpenSample: (key: PresetKey) => void
): void {
  let dlg = document.getElementById('sampleSelectorDialog') as HTMLDialogElement | null;
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'sampleSelectorDialog';
    dlg.className = 'studio-dialog sln-wizard-dialog';
    dlg.setAttribute('closedby', 'any');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg!.close();
    });
  }

  let searchQuery = '';
  let activeCategory: SampleCategory | 'All' = 'All';
  let selectedKey: PresetKey = state.presetKey || PRESET_LIST[0].key;
  let mobilePane: 'list' | 'detail' = 'list';

  const categories: Array<SampleCategory | 'All'> = [
    'All',
    'Core Apps & UI',
    'Data & Databases',
    'DI & Architecture',
    '2D/3D & CAD',
    'Shaders & WebGPU',
    'Rich Text & Office',
    'Audio & Video DSP',
    'Physics & Atomic',
    'DCS / SCADA / HMI',
    'Matrix & Dynamic Systems',
    'Vector Design & Systems',
    'Testing & E2E Proofs'
  ];

  const getFiltered = (): PresetDefinition[] => {
    const q = searchQuery.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    return PRESET_LIST.filter((preset) => {
      const meta = getSampleMeta(preset);
      if (activeCategory !== 'All' && meta.category !== activeCategory) return false;
      if (tokens.length === 0) return true;
      const kinds = Array.from(new Set(preset.nodes.map((n) => n.kind))).join(' ');
      const hay = `${preset.key} ${preset.label} ${preset.title} ${meta.category} ${meta.summary} ${meta.tags.join(' ')} ${kinds}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  };

  const openInCurrent = () => {
    dlg!.close();
    onOpenSample(selectedKey);
  };

  const openAsNewSolution = () => {
    const preset = clonePreset(selectedKey);
    const meta = getSampleMeta(preset);
    const slnName = sanitizeIdent(preset.title || preset.label, 'SampleSolution');
    const sln = createBlankSolution(slnName, meta.summary);
    const projId = uid('proj');
    sln.projects.push({
      id: projId,
      name: `${slnName}App`,
      namespace: slnName,
      description: `Isolated sample workspace for ${preset.label}`,
      color: meta.color,
      references: [],
      folders: ['Samples'],
      modules: []
    });
    const mod = createModuleFromGraph(sln, projId, slnName, 'screen', 'Samples', preset, {
      description: meta.summary,
      tags: meta.tags
    });
    sln.activeModuleId = mod?.id ?? '';
    sln.entryModuleId = mod?.id ?? '';
    clearActiveSolutionFileHandle();
    saveSolutionToBrowser(sln);
    callbacks.loadSolution(sln);
    state.presetKey = selectedKey;
    dlg!.close();
    showToast(`✓ Opened sample '${preset.label}' in new Solution '${sln.name}'`);
  };

  dlg.innerHTML = `
    <div class="dialog-header">
      <div>
        <div class="dialog-title">Sample Gallery &amp; Specification Browser (${PRESET_LIST.length} Verified Samples)</div>
        <div class="dialog-subtitle">Search &amp; filter all ${PRESET_LIST.length} live LeanUI samples by domain, capability, or node kind — inspect graph architecture on the right</div>
      </div>
      <button type="button" class="btn btn-sm" id="sampleSelCloseBtn" aria-label="Close">✕</button>
    </div>

    <div class="wizard-steps-bar">
      <span class="wizard-step-pill active"><span class="wizard-step-num">1</span> Filter &amp; Browse Samples</span>
      <span class="wizard-step-sep">→</span>
      <span class="wizard-step-pill active"><span class="wizard-step-num">2</span> Inspect Graph &amp; Proofs</span>
      <span class="wizard-step-sep">→</span>
      <span class="wizard-step-pill"><span class="wizard-step-num">3</span> Open in Workspace or New Solution</span>
    </div>

    <div class="wizard-mobile-tabs" role="tablist" aria-label="Sample Gallery view">
      <button type="button" class="wizard-mobile-tab active" role="tab" aria-selected="true" data-wiz-pane="list" id="sampleMobTabList">Browse (${PRESET_LIST.length})</button>
      <button type="button" class="wizard-mobile-tab" role="tab" aria-selected="false" data-wiz-pane="detail" id="sampleMobTabDetail">Details</button>
    </div>

    <div class="wizard-split-body" id="sampleSplitBody" data-mobile-pane="list">
      <div class="wizard-left">
        <div class="wizard-search-box">
          <div class="wizard-search-row">
            <input id="sampleSearchInp" class="input-ctrl" placeholder="Search ${PRESET_LIST.length} samples (shader, dcs, pid, physics, office, db, di, 3d…)" aria-label="Search samples" />
            <button type="button" class="wizard-search-clear" id="sampleSearchClear" title="Clear search" hidden>✕</button>
            <span class="wizard-match-count" id="sampleMatchCount">${PRESET_LIST.length}/${PRESET_LIST.length}</span>
          </div>
          <div class="wizard-cat-strip scroller" id="sampleCatStrip"></div>
        </div>
        <div class="wizard-option-list scroller" id="sampleList" role="listbox" aria-label="Sample Specifications"></div>
      </div>

      <div class="wizard-right scroller" id="sampleDetails"></div>
    </div>

    <div class="sln-dialog-footer">
      <span class="sln-footer-hint">Use <code>↑/↓</code> to explore · <code>Enter</code> or double-click to open immediately.</span>
      <div class="dialog-header-actions">
        <button type="button" class="btn" id="sampleCancelBtn">Cancel</button>
        <button type="button" class="btn" id="sampleShowcaseBtn" title="Watch an automated step-by-step showcase building this sample from scratch">🎬 Showcase</button>
        <button type="button" class="btn" id="sampleBuildTourBtn" title="Launch interactive From-Scratch Guided Tutorial explaining What, Why & How for this sample">🎓 Build Tour</button>
        <button type="button" class="btn" id="sampleOpenNewSlnBtn" title="Create a clean 1-project Solution containing only this sample">+ New Solution</button>
        <button type="button" class="btn btn-hero" id="sampleOpenNowBtn">▶ Open Sample</button>
      </div>
    </div>
  `;

  const launchSampleTutorial = (mode: 'guided' | 'showcase' | 'help') => {
    const key = selectedKey;
    dlg!.close();
    window.dispatchEvent(new CustomEvent('leanui:open-sample-tutorial', { detail: { presetKey: key, mode } }));
  };

  dlg.querySelector('#sampleSelCloseBtn')?.addEventListener('click', () => dlg!.close());
  dlg.querySelector('#sampleCancelBtn')?.addEventListener('click', () => dlg!.close());
  dlg.querySelector('#sampleBuildTourBtn')?.addEventListener('click', () => launchSampleTutorial('guided'));
  dlg.querySelector('#sampleShowcaseBtn')?.addEventListener('click', () => launchSampleTutorial('showcase'));
  dlg.querySelector('#sampleOpenNowBtn')?.addEventListener('click', openInCurrent);
  dlg.querySelector('#sampleOpenNewSlnBtn')?.addEventListener('click', openAsNewSolution);

  const searchInp = dlg.querySelector<HTMLInputElement>('#sampleSearchInp')!;
  const clearBtn = dlg.querySelector<HTMLButtonElement>('#sampleSearchClear')!;
  const splitBody = dlg.querySelector<HTMLElement>('#sampleSplitBody')!;
  const mobTabList = dlg.querySelector<HTMLButtonElement>('#sampleMobTabList')!;
  const mobTabDetail = dlg.querySelector<HTMLButtonElement>('#sampleMobTabDetail')!;

  const syncMobilePane = () => {
    splitBody.dataset.mobilePane = mobilePane;
    mobTabList.classList.toggle('active', mobilePane === 'list');
    mobTabList.setAttribute('aria-selected', String(mobilePane === 'list'));
    mobTabDetail.classList.toggle('active', mobilePane === 'detail');
    mobTabDetail.setAttribute('aria-selected', String(mobilePane === 'detail'));
  };

  mobTabList.addEventListener('click', () => {
    mobilePane = 'list';
    syncMobilePane();
  });
  mobTabDetail.addEventListener('click', () => {
    mobilePane = 'detail';
    syncMobilePane();
  });

  const updatePanes = (opts?: { scrollSelected?: boolean }) => {
    const filtered = getFiltered();
    if (filtered.length > 0 && !filtered.some((p) => p.key === selectedKey)) {
      selectedKey = filtered[0].key;
    }

    const matchEl = dlg!.querySelector('#sampleMatchCount');
    if (matchEl) matchEl.textContent = `${filtered.length}/${PRESET_LIST.length}`;
    mobTabList.textContent = `Browse (${filtered.length})`;
    const activePreset = PRESET_LIST.find((p) => p.key === selectedKey) ?? filtered[0] ?? PRESET_LIST[0];
    mobTabDetail.textContent = `Details · ${activePreset.label}`;
    syncMobilePane();

    const catStrip = dlg!.querySelector('#sampleCatStrip');
    if (catStrip) {
      catStrip.innerHTML = categories
        .map((cat) => {
          const cnt =
            cat === 'All'
              ? PRESET_LIST.length
              : PRESET_LIST.filter((p) => getSampleMeta(p).category === cat).length;
          return `<button type="button" class="filter-chip${cat === activeCategory ? ' active' : ''}" data-sample-cat="${escapeHtml(cat)}">${escapeHtml(cat)} (${cnt})</button>`;
        })
        .join('');
      catStrip.querySelectorAll<HTMLButtonElement>('[data-sample-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCategory = (btn.dataset.sampleCat as SampleCategory | 'All') || 'All';
          updatePanes();
        });
      });
    }

    const listEl = dlg!.querySelector('#sampleList');
    if (listEl) {
      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="sln-empty-box">No samples match "<strong>${escapeHtml(searchQuery)}</strong>". Try clearing the filter.</div>`;
      } else {
        listEl.innerHTML = filtered
          .map((preset) => {
            const meta = getSampleMeta(preset);
            const isSel = preset.key === selectedKey;
            const isCur = preset.key === state.presetKey && !state.solutionClosed;
            return `
              <button type="button" class="wizard-option-row${isSel ? ' selected' : ''}" role="option" aria-selected="${isSel}" data-sample-key="${escapeHtml(preset.key)}">
                <span class="wizard-opt-icon" style="color:var(--text-secondary)">${renderIcon(SAMPLE_CAT_ICONS[meta.category] || 'book', { size: 16 })}</span>
                <span class="wizard-opt-main">
                  <span class="wizard-opt-top">
                    <span class="wizard-opt-title">${escapeHtml(preset.label)}</span>
                    <span class="sln-tpl-badge">${preset.nodes.length} nodes</span>
                  </span>
                  <span class="wizard-opt-sub">${escapeHtml(meta.summary)}</span>
                  <span class="wizard-opt-meta">
                    <span class="sln-tpl-cat">${escapeHtml(meta.category)}</span>
                    ${isCur ? `<span class="sln-cur-pill">Current</span>` : ''}
                    ${isSel ? `<span class="wizard-mob-inspect-pill" data-inspect-sample="${escapeHtml(preset.key)}">Details ›</span>` : ''}
                  </span>
                </span>
              </button>
            `;
          })
          .join('');
        listEl.querySelectorAll<HTMLButtonElement>('[data-sample-key]').forEach((row) => {
          row.addEventListener('click', (e) => {
            const key = (row.dataset.sampleKey as PresetKey) || PRESET_LIST[0].key;
            const clickedInspect = Boolean((e.target as HTMLElement).closest('[data-inspect-sample]'));
            if (clickedInspect || (key === selectedKey && window.innerWidth <= 860)) {
              selectedKey = key;
              mobilePane = 'detail';
              updatePanes();
              return;
            }
            selectedKey = key;
            updatePanes();
          });
          row.addEventListener('dblclick', () => {
            selectedKey = (row.dataset.sampleKey as PresetKey) || PRESET_LIST[0].key;
            openInCurrent();
          });
        });
        if (opts?.scrollSelected) {
          listEl.querySelector('.wizard-option-row.selected')?.scrollIntoView({ block: 'nearest' });
        }
      }
    }

    const detailsEl = dlg!.querySelector('#sampleDetails');
    if (detailsEl) {
      const preset = PRESET_LIST.find((p) => p.key === selectedKey) ?? filtered[0] ?? PRESET_LIST[0];
      const meta = getSampleMeta(preset);
      const stats = getPresetStats(preset);

      detailsEl.innerHTML = `
        <div class="wizard-detail-hero">
          <div class="wizard-detail-icon" style="color:var(--signal-focus)">${renderIcon(SAMPLE_CAT_ICONS[meta.category] || 'book', { size: 22 })}</div>
          <div style="min-width:0;flex:1">
            <div class="wizard-detail-title">${escapeHtml(preset.label)}</div>
            <div class="wizard-detail-badges">
              <span class="sln-tpl-badge">${escapeHtml(meta.category)}</span>
              <span class="sln-mini-tag">key: ${escapeHtml(preset.key)}</span>
              <span class="sln-mini-tag">module: ${escapeHtml(preset.title)}</span>
            </div>
            <p class="wizard-detail-desc">${escapeHtml(meta.summary)}</p>
          </div>
        </div>

        <div class="wizard-section">
          <span class="sln-section-label">Specification Telemetry</span>
          <div class="wizard-stat-strip">
            <div class="wizard-stat-card">
              <span class="wizard-stat-val">${stats.nodeCount}</span>
              <span class="wizard-stat-lbl">Graph Nodes</span>
            </div>
            <div class="wizard-stat-card">
              <span class="wizard-stat-val">${stats.edgeCount}</span>
              <span class="wizard-stat-lbl">Typed Edges</span>
            </div>
            <div class="wizard-stat-card">
              <span class="wizard-stat-val">${stats.proofCount}</span>
              <span class="wizard-stat-lbl">Proofs &amp; Rules</span>
            </div>
          </div>
        </div>

        <div class="wizard-section">
          <span class="sln-section-label">Included Node Architecture</span>
          <div class="sln-tpl-tags">
            ${stats.topKinds.map((k) => `<span class="sln-mini-tag">${escapeHtml(k)}</span>`).join('')}
          </div>
          <div class="sln-tpl-tags" style="margin-top:4px">
            ${meta.tags.map((t) => `<span class="sln-mini-tag">#${escapeHtml(t)}</span>`).join('')}
          </div>
        </div>

        <div class="wizard-section">
          <span class="sln-section-label">Interactive From-Scratch Learning (What · Why · How)</span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">
            <button type="button" class="btn btn-sm" id="sampleDetailBuildTourBtn">🎓 Start Step-by-Step Build Tour</button>
            <button type="button" class="btn btn-sm" id="sampleDetailShowcaseBtn">🎬 Watch Auto Showcase</button>
            <button type="button" class="btn btn-sm" id="sampleDetailHelpBtn">📖 Architecture Help</button>
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary);line-height:1.5">
            <strong>🎓 Build Tour</strong> builds <em>${escapeHtml(preset.title)}</em> live from a blank canvas in your safe Learning Sandbox—explaining <strong>What</strong> each phase adds, <strong>Why</strong> it is structured that way, and <strong>How</strong> LeanUI verifies it.<br/>
            <strong>▶ Open Sample</strong> loads this sample directly into the active Studio canvas, or <strong>+ New Solution</strong> opens it in a standalone 1-project Solution.
          </div>
        </div>
      `;
      detailsEl.querySelector('#sampleDetailBuildTourBtn')?.addEventListener('click', () => launchSampleTutorial('guided'));
      detailsEl.querySelector('#sampleDetailShowcaseBtn')?.addEventListener('click', () => launchSampleTutorial('showcase'));
      detailsEl.querySelector('#sampleDetailHelpBtn')?.addEventListener('click', () => launchSampleTutorial('help'));
    }
  };

  searchInp.addEventListener('input', () => {
    searchQuery = searchInp.value;
    clearBtn.hidden = !searchQuery;
    updatePanes();
  });
  searchInp.addEventListener('keydown', (e) => {
    const list = getFiltered();
    if (list.length === 0) return;
    const idx = list.findIndex((p) => p.key === selectedKey);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedKey = list[(idx + 1 + list.length) % list.length].key;
      updatePanes({ scrollSelected: true });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedKey = list[(idx - 1 + list.length) % list.length].key;
      updatePanes({ scrollSelected: true });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      openInCurrent();
    }
  });
  clearBtn.addEventListener('click', () => {
    searchQuery = '';
    searchInp.value = '';
    clearBtn.hidden = true;
    updatePanes();
    searchInp.focus();
  });

  updatePanes({ scrollSelected: true });
  if (!dlg.open) dlg.showModal();
  if (window.innerWidth > 860 && !window.matchMedia('(pointer: coarse)').matches) {
    requestAnimationFrame(() => searchInp.focus());
  }
}
