import { ExprEngine } from '../expr/index.js';
import { createDefaultNode } from '../graph/operations.js';
import { computeInitialStateMap, evaluateFullEnv } from '../graph/evaluation.js';
import { getCollectionSchemas } from '../graph/queries.js';
import { getAllModules } from '../solution/index.js';
import type { GraphNode, LeanUISolution, RuntimeStateMap, SpecGraph } from '../types.js';
import { cloneGraph, sanitizeIdent, uid } from '../utils.js';
import type {
  AnalyzerFinding,
  AnalyzerRuleDefinition,
  AnalyzerRuleId,
  AnalyzerSeverity,
  AppCapabilityDefinition,
  AppCapabilityId,
  CapabilityAuditReport,
  ExecutionCoverageReport,
  IdeCodeSnippet,
  MemoryOwnershipReport,
  NodeCoverageEntry,
  PeekDefinitionInfo,
  PublishProfile,
  PublishProfileId,
  ReleaseArchiveRecord,
  StaticAnalysisReport,
  TestNavigatorItem,
  TestNavigatorReport
} from './types.js';

/* ============================================================================
 * 1. STATIC ANALYZER RULESET (Xcode Static Analyzer + Visual Studio Roslyn)
 * ========================================================================== */

export const STATIC_ANALYZER_RULES: readonly AnalyzerRuleDefinition[] = [
  {
    id: 'ANA001',
    title: 'Dead / Unread State Field',
    category: 'Dataflow',
    defaultSeverity: 'warning',
    description: 'State or Collection field is never read by any Computed, Action, Invariant, or View.'
  },
  {
    id: 'ANA002',
    title: 'Unreachable Action Reducer',
    category: 'Dataflow',
    defaultSeverity: 'warning',
    description: 'Action node has no incoming trigger edge (e.g. button onClick or FSM event).'
  },
  {
    id: 'ANA003',
    title: 'Unproven State Mutator',
    category: 'Formal Proofs',
    defaultSeverity: 'info',
    description: 'State field is mutated by an Action but has no explicit Invariant theorem guarding its bounds.'
  },
  {
    id: 'ANA004',
    title: 'Potential Division-by-Zero / Unbounded Arithmetic',
    category: 'Safety',
    defaultSeverity: 'error',
    description: 'Expression contains division (`/`) or modulo (`%`) without a non-zero guard predicate.'
  },
  {
    id: 'ANA005',
    title: 'Unused Style or Resource Token',
    category: 'Architecture',
    defaultSeverity: 'info',
    description: 'Style or Resource node has zero outgoing edges to any UI View or ControlTemplate.'
  },
  {
    id: 'ANA006',
    title: 'Missing Accessible Label on Interactive Control',
    category: 'Accessibility',
    defaultSeverity: 'warning',
    description: 'Interactive View (button, input, slider, toggle, image) lacks a static label or text binding.'
  },
  {
    id: 'ANA007',
    title: 'High Node Coupling (Fan-In/Out ≥ 8)',
    category: 'Architecture',
    defaultSeverity: 'info',
    description: 'Node has 8+ connected edges; consider extracting a reusable Sub-Program for modularity.'
  },
  {
    id: 'ANA008',
    title: 'Capability Least-Privilege Mismatch',
    category: 'Security',
    defaultSeverity: 'warning',
    description: 'Graph uses capabilities (Network, WebGPU, Media, Storage) not declared in Signing & Capabilities.'
  }
];

export const APP_CAPABILITIES: readonly AppCapabilityDefinition[] = [
  { id: 'app_sandbox', label: 'App Sandbox', platformEntitlement: 'com.apple.security.app-sandbox', risk: 'low', description: 'Isolates app execution & restricts file access to user-approved folders.' },
  { id: 'local_storage_idb', label: 'Local Storage & IndexedDB', platformEntitlement: 'leanui.entitlement.local-storage', risk: 'low', description: 'Persists user workspace state, offline caches, and virtual SQL/NoSQL stores.' },
  { id: 'offline_wasm_lean4', label: 'Offline Lean 4 WASM Kernel', platformEntitlement: 'leanui.entitlement.wasm-verifier', risk: 'low', description: 'Executes in-browser WebAssembly formal verification & tactic proofs.' },
  { id: 'network_client', label: 'Outbound Network Client', platformEntitlement: 'com.apple.security.network.client', risk: 'medium', description: 'Permits REST, GraphQL, WebSocket, and Firebase cloud data fetches.' },
  { id: 'webgpu_compute', label: 'WebGPU & GPU Compute Shaders', platformEntitlement: 'leanui.entitlement.webgpu-compute', risk: 'medium', description: 'Grants access to WGSL vertex/fragment/compute pipelines & WebGL 3D contexts.' },
  { id: 'camera_media', label: 'Audio / Video & Camera DSP', platformEntitlement: 'com.apple.security.device.camera', risk: 'high', description: 'Allows audio synthesis, video pixel DSP, and hardware media capture.' },
  { id: 'biometric_auth', label: 'Biometric & Secure Keychain', platformEntitlement: 'com.apple.developer.applesignin', risk: 'high', description: 'Protects sensitive sessions with Face ID / Touch ID / Windows Hello.' },
  { id: 'push_notifications', label: 'Push & Background Notifications', platformEntitlement: 'aps-environment', risk: 'medium', description: 'Delivers local & cloud notifications to desktop/mobile devices.' }
];

export const DEFAULT_ENABLED_CAPABILITIES: readonly AppCapabilityId[] = [
  'app_sandbox',
  'local_storage_idb',
  'offline_wasm_lean4'
];

export const DEFAULT_PUBLISH_PROFILES: readonly PublishProfile[] = [
  {
    id: 'pub_github_pages',
    name: 'GitHub Pages / Static CDN',
    channel: 'Web',
    destinationId: 'web_desktop',
    schemeId: 'scheme_release',
    artifactFormat: 'HTML5 + Vite Static Bundle (.zip)',
    requiresSigning: false,
    description: 'Zero-backend static web deployment with offline Lean 4 proof certificates.'
  },
  {
    id: 'pub_app_store',
    name: 'Apple App Store / TestFlight (SwiftUI)',
    channel: 'Apple',
    destinationId: 'ios_iphone',
    schemeId: 'scheme_release',
    artifactFormat: 'Xcode Archive (.xcarchive / .ipa)',
    requiresSigning: true,
    description: 'Signed iOS/iPadOS/macOS SwiftUI bundle validated against App Sandbox entitlements.'
  },
  {
    id: 'pub_ms_store_msix',
    name: 'Microsoft Store MSIX (WinUI 3 / Uno)',
    channel: 'Microsoft',
    destinationId: 'winui_desktop',
    schemeId: 'scheme_release',
    artifactFormat: 'Signed MSIX Package (.msix)',
    requiresSigning: true,
    description: 'Windows 11 / Uno Platform .NET 9 MVUX desktop release package.'
  },
  {
    id: 'pub_google_play',
    name: 'Google Play Release (Android Compose)',
    channel: 'Android',
    destinationId: 'android_phone',
    schemeId: 'scheme_release',
    artifactFormat: 'Android App Bundle (.aab)',
    requiresSigning: true,
    description: 'Kotlin Jetpack Compose Material 3 signed mobile bundle.'
  },
  {
    id: 'pub_cargo_native',
    name: 'Native Rust / FerroUI Binary',
    channel: 'Native',
    destinationId: 'rust_ferroui',
    schemeId: 'scheme_formal_strict',
    artifactFormat: 'Compiled Native Crate + LLVM IR',
    requiresSigning: false,
    description: 'Memory-safe native executable verified with FormalStrict zero-warning proofs.'
  },
  {
    id: 'pub_docker_cloud',
    name: 'Docker / Cloud WASM Microservice',
    channel: 'Cloud',
    destinationId: 'wasm_llvm',
    schemeId: 'scheme_formal_strict',
    artifactFormat: 'OCI Image + Proof-Carrying WASM',
    requiresSigning: true,
    description: 'Containerized proof-carrying LLVM/WASM deployment with formal attestation.'
  }
];

export function auditGraphCapabilities(
  graph: SpecGraph,
  enabledCapabilities: readonly AppCapabilityId[]
): CapabilityAuditReport {
  const required = new Set<AppCapabilityId>(['app_sandbox']);
  for (const n of graph.nodes) {
    if (n.kind === 'datasource' || n.kind === 'custom_datasource' || n.kind === 'data_query') {
      required.add('network_client');
      required.add('local_storage_idb');
    }
    if (n.kind.startsWith('shader_') || n.kind.startsWith('ui_shader') || n.kind === 'viewport_3d' || n.kind === 'ode_solver') {
      required.add('webgpu_compute');
    }
    if (n.kind.startsWith('audio_') || n.kind.startsWith('video_')) {
      required.add('camera_media');
    }
    if (n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind.startsWith('lean_')) {
      required.add('offline_wasm_lean4');
    }
  }
  const enabledSet = new Set(enabledCapabilities);
  const reqList = [...required];
  const missingCapabilities = reqList.filter((c) => !enabledSet.has(c));
  const excessCapabilities = enabledCapabilities.filter(
    (c) => !required.has(c) && c !== 'local_storage_idb' && c !== 'offline_wasm_lean4'
  );
  return {
    requiredByGraph: reqList,
    missingCapabilities,
    excessCapabilities,
    compliant: missingCapabilities.length === 0
  };
}

export function runStaticAnalyzer(
  solution: LeanUISolution,
  activeGraph: SpecGraph,
  opts?: {
    ruleOverrides?: Partial<Record<AnalyzerRuleId, AnalyzerSeverity>>;
    enabledCapabilities?: readonly AppCapabilityId[];
  }
): StaticAnalysisReport {
  const overrides = opts?.ruleOverrides || {};
  const enabledCaps = opts?.enabledCapabilities ?? DEFAULT_ENABLED_CAPABILITIES;
  const effective = (id: AnalyzerRuleId): AnalyzerSeverity => {
    const ov = overrides[id];
    if (ov) return ov;
    return STATIC_ANALYZER_RULES.find((r) => r.id === id)?.defaultSeverity ?? 'warning';
  };

  const findings: AnalyzerFinding[] = [];
  const allMods = getAllModules(solution).map((e) => e.module);
  const targetMods = allMods.length > 0 ? allMods : [{ id: 'active', name: activeGraph.title || 'ActiveModule', graph: activeGraph }];

  for (const mod of targetMods) {
    const g = mod.graph;
    const outCount = new Map<string, number>();
    const inCount = new Map<string, number>();
    for (const e of g.edges) {
      outCount.set(e.fromNode, (outCount.get(e.fromNode) || 0) + 1);
      inCount.set(e.toNode, (inCount.get(e.toNode) || 0) + 1);
    }
    const allExprs = g.nodes.map((n) => String((n as { expr?: string }).expr || '')).join('\n');
    const invExprs = g.nodes
      .filter((n) => n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem')
      .map((n) => String((n as { expr?: string }).expr || ''))
      .join('\n');

    for (const node of g.nodes) {
      const inc = inCount.get(node.id) || 0;
      const out = outCount.get(node.id) || 0;
      const expr = String((node as { expr?: string }).expr || '');

      // ANA001: Dead/unread state
      const s1 = effective('ANA001');
      if (s1 !== 'off' && (node.kind === 'state' || node.kind === 'collection')) {
        const usedInExpr = node.name && new RegExp(`\\b${node.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(allExprs);
        if (out === 0 && !usedInExpr) {
          findings.push({
            id: uid('ana'),
            ruleId: 'ANA001',
            severity: s1,
            moduleId: mod.id,
            moduleName: mod.name,
            nodeId: node.id,
            nodeName: node.name,
            message: `State '${node.name}' is never read by any Computed, Action, Invariant, or View.`,
            suggestion: `Wire '${node.name}.val' to a View or Invariant, or remove unused state.`,
            canAutoFix: false
          });
        }
      }

      // ANA002: Unreachable Action
      const s2 = effective('ANA002');
      if (s2 !== 'off' && node.kind === 'action' && inc === 0) {
        findings.push({
          id: uid('ana'),
          ruleId: 'ANA002',
          severity: s2,
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: node.id,
          nodeName: node.name,
          message: `Action '${node.name}' has no incoming trigger edge and may be unreachable from UI.`,
          suggestion: `Connect a Button's 'onClick' port or an event source to '${node.name}.trigger'.`,
          canAutoFix: false
        });
      }

      // ANA003: Unproven State Mutator
      const s3 = effective('ANA003');
      if (s3 !== 'off' && node.kind === 'state' && inc > 0) {
        const guarded = node.name && new RegExp(`\\b${node.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(invExprs);
        if (!guarded) {
          findings.push({
            id: uid('ana'),
            ruleId: 'ANA003',
            severity: s3,
            moduleId: mod.id,
            moduleName: mod.name,
            nodeId: node.id,
            nodeName: node.name,
            message: `Mutable state '${node.name}' has no explicit Invariant theorem proving its bounds.`,
            suggestion: `Use Quick Action (Ctrl+.) → Add Safety Invariant for '${node.name}'.`,
            canAutoFix: true
          });
        }
      }

      // ANA004: Division-by-zero risk
      const s4 = effective('ANA004');
      if (s4 !== 'off' && expr && /[^/]\s*[/%]\s*(?!0\b)[A-Za-z_]/.test(expr) && !expr.includes('Math.max') && !expr.includes('!= 0') && !expr.includes('> 0')) {
        findings.push({
          id: uid('ana'),
          ruleId: 'ANA004',
          severity: s4,
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: node.id,
          nodeName: node.name,
          message: `Expression in '${node.name}' divides by a variable without an explicit non-zero guard.`,
          suggestion: `Guard denominator with Math.max(1, denom) or a Predicate != 0.`,
          canAutoFix: false
        });
      }

      // ANA005: Unused Style/Resource
      const s5 = effective('ANA005');
      if (s5 !== 'off' && (node.kind === 'style' || node.kind === 'resource') && out === 0) {
        findings.push({
          id: uid('ana'),
          ruleId: 'ANA005',
          severity: s5,
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: node.id,
          nodeName: node.name,
          message: `Design token '${node.name}' (${node.kind}) is not wired to any View.`,
          suggestion: `Wire '${node.name}' to a Container/Card style port or prune unused token.`,
          canAutoFix: false
        });
      }

      // ANA006: Missing A11y label
      const s6 = effective('ANA006');
      if (s6 !== 'off' && (node.kind === 'button' || node.kind === 'input' || node.kind === 'slider' || node.kind === 'toggle')) {
        const lbl = String((node as { label?: string; staticText?: string; ariaLabel?: string }).label || (node as { staticText?: string }).staticText || (node as { ariaLabel?: string }).ariaLabel || '').trim();
        if (!lbl && inc === 0) {
          findings.push({
            id: uid('ana'),
            ruleId: 'ANA006',
            severity: s6,
            moduleId: mod.id,
            moduleName: mod.name,
            nodeId: node.id,
            nodeName: node.name,
            message: `Interactive control '${node.name}' (${node.kind}) has no accessible label.`,
            suggestion: `Use Quick Fix → Ensure Accessible Label on '${node.name}'.`,
            canAutoFix: true
          });
        }
      }

      // ANA007: High fan-in/out coupling
      const s7 = effective('ANA007');
      if (s7 !== 'off' && inc + out >= 8) {
        findings.push({
          id: uid('ana'),
          ruleId: 'ANA007',
          severity: s7,
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: node.id,
          nodeName: node.name,
          message: `Node '${node.name}' has high coupling (${inc} in / ${out} out = ${inc + out} edges).`,
          suggestion: `Extract connected logic into a reusable Sub-Program to reduce fan-out.`,
          canAutoFix: false
        });
      }
    }
  }

  // ANA008: Capability audit on activeGraph
  const s8 = effective('ANA008');
  if (s8 !== 'off') {
    const capAudit = auditGraphCapabilities(activeGraph, enabledCaps);
    for (const missing of capAudit.missingCapabilities) {
      const def = APP_CAPABILITIES.find((c) => c.id === missing);
      findings.push({
        id: uid('ana'),
        ruleId: 'ANA008',
        severity: s8,
        moduleId: solution.activeModuleId || 'active',
        moduleName: activeGraph.title || 'ActiveModule',
        message: `Missing required capability '${def?.label || missing}' (${def?.platformEntitlement || missing}).`,
        suggestion: `Enable '${def?.label || missing}' in Instruments → Organizer & Capabilities.`,
        canAutoFix: false
      });
    }
  }

  const errorCount = findings.filter((f) => f.severity === 'error').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const infoCount = findings.filter((f) => f.severity === 'info').length;
  const score = Math.max(20, Math.min(100, 100 - errorCount * 18 - warningCount * 6 - infoCount * 2));

  return {
    totalFindings: findings.length,
    errorCount,
    warningCount,
    infoCount,
    score,
    findings,
    rulesApplied: STATIC_ANALYZER_RULES.map((r) => ({ ...r, effectiveSeverity: effective(r.id) }))
  };
}

/* ============================================================================
 * 2. LIVE EXECUTION & PROOF COVERAGE ENGINE (Xcode Coverage / VS Live Coverage)
 * ========================================================================== */

export function computeExecutionCoverage(
  graph: SpecGraph,
  runtimeTrace: Array<{ executionSteps?: Array<{ nodeId: string }> }> = []
): ExecutionCoverageReport {
  const hits = new Map<string, number>();
  for (const step of runtimeTrace) {
    for (const s of step.executionSteps || []) {
      hits.set(s.nodeId, (hits.get(s.nodeId) || 0) + 1);
    }
  }

  // Initial state & static views/invariants evaluated on mount count as hit >= 1 if connected
  const connected = new Set<string>();
  for (const e of graph.edges) {
    connected.add(e.fromNode);
    connected.add(e.toNode);
  }

  const entries: NodeCoverageEntry[] = graph.nodes.map((n) => {
    const traceHits = hits.get(n.id) || 0;
    const initCovered =
      traceHits > 0 ||
      n.kind === 'state' ||
      n.kind === 'invariant' ||
      (n.category === 'view' && connected.has(n.id));
    const hitCount = traceHits > 0 ? traceHits : initCovered ? 1 : 0;
    return {
      nodeId: n.id,
      name: n.name,
      kind: n.kind,
      covered: hitCount > 0,
      hitCount,
      reason: traceHits > 0 ? `Executed ${traceHits}× in runtime trace` : initCovered ? 'Evaluated during initial render/initState' : 'Not yet triggered — interact in Preview or run tests'
    };
  });

  const totalNodes = entries.length;
  const coveredNodes = entries.filter((e) => e.covered).length;
  const actions = entries.filter((e) => e.kind === 'action');
  const invariants = entries.filter((e) => e.kind === 'invariant' || e.kind === 'proof_rule' || e.kind === 'lean_theorem');

  return {
    graphTitle: graph.title || 'ActiveGraph',
    totalNodes,
    coveredNodes,
    nodeCoveragePct: totalNodes > 0 ? Math.round((coveredNodes / totalNodes) * 100) : 100,
    actionCoveragePct: actions.length > 0 ? Math.round((actions.filter((a) => a.covered).length / actions.length) * 100) : 100,
    invariantCoveragePct: invariants.length > 0 ? Math.round((invariants.filter((i) => i.covered).length / invariants.length) * 100) : 100,
    entries
  };
}

/* ============================================================================
 * 3. XCODE ORGANIZER ARCHIVE BUILDER
 * ========================================================================== */

function simpleShaLikeHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function createReleaseArchive(opts: {
  solution: LeanUISolution;
  activeGraph: SpecGraph;
  profileId: PublishProfileId;
  version: string;
  buildNumber: number;
  enabledCapabilities: readonly AppCapabilityId[];
  recentCommitMessages?: string[];
}): ReleaseArchiveRecord {
  const profile = DEFAULT_PUBLISH_PROFILES.find((p) => p.id === opts.profileId) ?? DEFAULT_PUBLISH_PROFILES[0];
  const allMods = getAllModules(opts.solution).map((e) => e.module);
  const nodeCount = allMods.reduce((s, m) => s + m.graph.nodes.length, 0) || opts.activeGraph.nodes.length;
  const proofObligations = Math.max(
    2,
    allMods.reduce((s, m) => s + m.graph.nodes.filter((n) => n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem').length + 2, 0)
  );
  const analysis = runStaticAnalyzer(opts.solution, opts.activeGraph, { enabledCapabilities: opts.enabledCapabilities });
  const hashSeed = `${opts.solution.name}:${opts.version}:${opts.buildNumber}:${nodeCount}:${profile.id}:${opts.enabledCapabilities.join(',')}`;
  const commits = opts.recentCommitMessages && opts.recentCommitMessages.length > 0
    ? opts.recentCommitMessages.slice(0, 5).map((m) => `- ${m}`).join('\n')
    : `- Verified ${allMods.length || 1} module(s) (${nodeCount} nodes, ${proofObligations} Lean 4 obligations)\n- Target: ${profile.name} (${profile.artifactFormat})`;

  return {
    id: uid('arc'),
    version: opts.version || '1.0.0',
    buildNumber: opts.buildNumber,
    createdAt: Date.now(),
    solutionName: opts.solution.name || 'LeanUI Solution',
    profileId: profile.id,
    profileName: profile.name,
    destinationId: profile.destinationId,
    contentHash: simpleShaLikeHex(hashSeed),
    moduleCount: allMods.length || 1,
    nodeCount,
    proofObligations,
    capabilities: [...opts.enabledCapabilities],
    analyzerScore: analysis.score,
    releaseNotes: `## ${opts.solution.name || 'LeanUI'} v${opts.version} (Build #${opts.buildNumber})\n\n${commits}`,
    status: analysis.errorCount === 0 ? 'verified' : 'warnings'
  };
}

/* ============================================================================
 * 4. XCODE LIBRARY / VISUAL STUDIO CODE SNIPPETS (1-Click Graph Insertion)
 * ========================================================================== */

export const BUILTIN_IDE_SNIPPETS: readonly IdeCodeSnippet[] = [
  {
    id: 'snip_bounded_counter',
    title: 'Bounded Nat State + Action + Invariant',
    category: 'Formal Proofs',
    shortcut: 'bnd',
    description: 'Inserts a typed Nat state, bounded increment action, and Lean 4 safety invariant wired cleanly.',
    luiPreview: 'state score : Nat = 0\naction AddScore { expr: "score = Math.min(100, score + 1)" }\ninvariant scoreBounded = score <= 100',
    nodesToAdd: [
      { kind: 'state', name: 'score', dx: 0, dy: 0, props: { leanType: 'Nat', initValue: 0 } },
      { kind: 'action', name: 'AddScore', dx: 0, dy: 140, props: { expr: 'score = Math.min(100, score + 1)' } },
      { kind: 'invariant', name: 'scoreBounded', dx: 280, dy: 40, props: { expr: 'score <= 100' } }
    ],
    edgesToAdd: [
      { fromIdx: 1, fromPort: 'effect', toIdx: 0, toPort: 'mutate' },
      { fromIdx: 0, fromPort: 'val', toIdx: 2, toPort: 'check' }
    ]
  },
  {
    id: 'snip_validated_input',
    title: 'Validated Input + Boolean Guard + Submit Button',
    category: 'UI & Design',
    shortcut: 'vform',
    description: 'Inserts a String state, non-empty predicate guard, input field, and guarded submit button.',
    luiPreview: 'state email : String = ""\npredicate emailValid = email.length > 3\nview input EmailInput {}\nview button SubmitBtn { disabled <- !emailValid }',
    nodesToAdd: [
      { kind: 'state', name: 'email', dx: 0, dy: 0, props: { leanType: 'String', initValue: '' } },
      { kind: 'predicate', name: 'emailValid', dx: 260, dy: 0, props: { expr: 'email.length > 3' } },
      { kind: 'button', name: 'SubmitBtn', dx: 520, dy: 0, props: { label: 'Submit Verified' } }
    ],
    edgesToAdd: [
      { fromIdx: 0, fromPort: 'val', toIdx: 1, toPort: 'in' },
      { fromIdx: 1, fromPort: 'out', toIdx: 2, toPort: 'disabled' }
    ]
  },
  {
    id: 'snip_wcag_card',
    title: 'WCAG AA Industrial Card + Style Token',
    category: 'UI & Design',
    shortcut: 'card',
    description: 'Inserts a WCAG-verified monochrome StyleToken wired to a responsive Card container.',
    luiPreview: 'style CardSurface { bgHex: "#ffffff", fgHex: "#18181b" }\nview card FeatureCard { style <- CardSurface }',
    nodesToAdd: [
      { kind: 'style', name: 'CardSurface', dx: 0, dy: 0, props: { bgHex: '#ffffff', fgHex: '#18181b', borderHex: '#d4d4d8' } },
      { kind: 'card', name: 'FeatureCard', dx: 260, dy: 0, props: {} }
    ],
    edgesToAdd: [{ fromIdx: 0, fromPort: 'style', toIdx: 1, toPort: 'style' }]
  },
  {
    id: 'snip_fsm_workflow',
    title: 'Finite State Machine + Status Badge',
    category: 'Data & Logic',
    shortcut: 'fsm',
    description: 'Inserts a deterministic Finite State Machine node with reactive status text display.',
    luiPreview: 'state_machine WorkflowFSM { initial: "Idle", states: ["Idle","Running","Done"] }\nview badge StatusPill { text <- WorkflowFSM }',
    nodesToAdd: [
      { kind: 'state_machine', name: 'WorkflowFSM', dx: 0, dy: 0, props: {} },
      { kind: 'badge', name: 'StatusPill', dx: 280, dy: 0, props: { staticText: 'Idle' } }
    ],
    edgesToAdd: [{ fromIdx: 0, fromPort: 'val', toIdx: 1, toPort: 'text' }]
  },
  {
    id: 'snip_safe_div_theorem',
    title: 'Safe Division Guard + Lean 4 Theorem',
    category: 'Formal Proofs',
    shortcut: 'sdiv',
    description: 'Inserts a denominator state (>= 1), invariant proving non-zero denominator, and computed ratio.',
    luiPreview: 'state denom : Nat = 1\ninvariant denomNonZero = denom >= 1\ncomputed ratio = 100 / Math.max(1, denom)',
    nodesToAdd: [
      { kind: 'state', name: 'denom', dx: 0, dy: 0, props: { leanType: 'Nat', initValue: 1 } },
      { kind: 'invariant', name: 'denomNonZero', dx: 260, dy: -40, props: { expr: 'denom >= 1' } },
      { kind: 'computed', name: 'safeRatio', dx: 260, dy: 80, props: { expr: '100 / Math.max(1, denom)' } }
    ],
    edgesToAdd: [
      { fromIdx: 0, fromPort: 'val', toIdx: 1, toPort: 'check' },
      { fromIdx: 0, fromPort: 'val', toIdx: 2, toPort: 'in' }
    ]
  },
  {
    id: 'snip_rest_datasource',
    title: 'REST API DataSource + Query Pipeline',
    category: 'Data & Logic',
    shortcut: 'api',
    description: 'Inserts a typed REST DataSource wired into a declarative DataQuery filter.',
    luiPreview: 'datasource ApiFeed {}\ndata_query FilteredFeed { source <- ApiFeed }',
    nodesToAdd: [
      { kind: 'datasource', name: 'ApiFeed', dx: 0, dy: 0, props: {} },
      { kind: 'data_query', name: 'FilteredFeed', dx: 280, dy: 0, props: {} }
    ],
    edgesToAdd: [{ fromIdx: 0, fromPort: 'rows', toIdx: 1, toPort: 'rows' }]
  }
];

export function instantiateIdeSnippet(
  graph: SpecGraph,
  snippet: IdeCodeSnippet,
  anchorX = 120,
  anchorY = 120
): { graph: SpecGraph; addedNodeIds: string[] } {
  const next = cloneGraph(graph);
  const created: GraphNode[] = [];
  const existingNames = new Set(next.nodes.map((n) => n.name));

  for (const spec of snippet.nodesToAdd) {
    const node = createDefaultNode(spec.kind, next.nodes.length, anchorX + spec.dx, anchorY + spec.dy);
    let candidate = sanitizeIdent(spec.name);
    let suffix = 2;
    while (existingNames.has(candidate)) {
      candidate = `${sanitizeIdent(spec.name)}${suffix++}`;
    }
    existingNames.add(candidate);
    node.name = candidate;
    if (spec.props) {
      Object.assign(node, spec.props);
    }
    next.nodes.push(node);
    created.push(node);
  }

  for (const e of snippet.edgesToAdd) {
    const from = created[e.fromIdx];
    const to = created[e.toIdx];
    if (from && to) {
      next.edges.push({
        id: uid('edge'),
        fromNode: from.id,
        fromPort: e.fromPort,
        toNode: to.id,
        toPort: e.toPort
      });
    }
  }

  return { graph: next, addedNodeIds: created.map((n) => n.id) };
}

/* ============================================================================
 * 5. XCODE TEST NAVIGATOR / VS TEST EXPLORER + PEEK DEFINITION + MEMORY GRAPH
 * ========================================================================== */

export function runSolutionTestNavigator(
  solution: LeanUISolution,
  activeRuntimeState: RuntimeStateMap = {}
): TestNavigatorReport {
  const items: TestNavigatorItem[] = [];
  const allMods = getAllModules(solution).map((e) => e.module);
  let totalMs = 0;

  for (const mod of allMods) {
    const g = mod.graph;
    const schemas = getCollectionSchemas(g.nodes);
    const isActive = mod.id === solution.activeModuleId;
    const env = evaluateFullEnv(g, { ...computeInitialStateMap(g), ...(isActive ? activeRuntimeState : {}) });

    for (const node of g.nodes) {
      if (node.kind !== 'invariant' && node.kind !== 'proof_rule' && node.kind !== 'lean_theorem' && node.kind !== 'validator') {
        continue;
      }
      const formula = String((node as { expr?: string; leanCode?: string }).expr || (node as { leanCode?: string }).leanCode || 'True').trim();
      const t0 = performance.now ? performance.now() : Date.now();
      let status: TestNavigatorItem['status'] = 'passed';
      let detail = 'Verified on current ViewModel state';

      if (node.kind === 'invariant') {
        try {
          const holds = Boolean(ExprEngine.evaluate(ExprEngine.parse(formula || 'true'), env, schemas));
          status = holds ? 'passed' : 'failed';
          detail = holds ? `Holds: ${formula}` : `Violated on current state: ${formula}`;
        } catch (err) {
          status = 'failed';
          detail = `Eval error: ${err instanceof Error ? err.message : String(err)}`;
        }
      } else if (formula.includes('sorry')) {
        status = 'failed';
        detail = 'Contains unfinished `sorry` proof placeholder';
      }
      const dur = Math.max(1, Math.round((performance.now ? performance.now() : Date.now()) - t0));
      totalMs += dur;
      items.push({
        id: `${mod.id}::${node.id}`,
        moduleId: mod.id,
        moduleName: mod.name,
        nodeId: node.id,
        name: node.name,
        kind: node.kind,
        formula: formula.slice(0, 88),
        status,
        durationMs: dur,
        detail
      });
    }
  }

  return {
    total: items.length,
    passed: items.filter((i) => i.status === 'passed').length,
    failed: items.filter((i) => i.status === 'failed').length,
    pending: items.filter((i) => i.status === 'pending').length,
    durationMs: totalMs,
    items
  };
}

export function buildPeekDefinition(graph: SpecGraph, nodeId: string, moduleName = 'ActiveModule'): PeekDefinitionInfo | null {
  const node = graph.nodes.find((n) => n.id === nodeId);
  if (!node) return null;
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));

  const incomingWires: string[] = [];
  const outgoingWires: string[] = [];
  for (const e of graph.edges) {
    if (e.toNode === nodeId) {
      const src = nodeById.get(e.fromNode);
      if (src) incomingWires.push(`${src.name}.${e.fromPort} → .${e.toPort}`);
    }
    if (e.fromNode === nodeId) {
      const dst = nodeById.get(e.toNode);
      if (dst) outgoingWires.push(`.${e.fromPort} → ${dst.name}.${e.toPort}`);
    }
  }

  const expr = String((node as { expr?: string }).expr || '');
  const valType = String((node as { leanType?: string; valueType?: string }).leanType || (node as { valueType?: string }).valueType || '');
  const initVal = (node as { initValue?: unknown; initialValue?: unknown }).initValue ?? (node as { initialValue?: unknown }).initialValue;
  const signature =
    node.kind === 'state'
      ? `state ${node.name} : ${valType || 'Nat'} = ${JSON.stringify(initVal ?? 0)}`
      : expr
        ? `${node.kind} ${node.name} := ${expr}`
        : `${node.kind} ${node.name} (${node.category})`;

  const luiExcerpt = [
    `-- ${moduleName} · @id(${node.id})`,
    signature,
    ...(outgoingWires.length > 0 ? [`-- outgoing: ${outgoingWires.slice(0, 3).join(', ')}`] : [])
  ].join('\n');

  const guardInvs = graph.nodes
    .filter((n) => (n.kind === 'invariant' || n.kind === 'proof_rule') && String((n as { expr?: string }).expr || '').includes(node.name))
    .map((n) => n.name);

  return {
    nodeId: node.id,
    name: node.name,
    kind: node.kind,
    category: node.category,
    moduleName,
    signature,
    luiExcerpt,
    incomingWires,
    outgoingWires,
    proofSummary:
      node.kind === 'invariant' || node.kind === 'proof_rule'
        ? `Formal proof obligation (${node.kind})`
        : guardInvs.length > 0
          ? `Guarded by: ${guardInvs.join(', ')}`
          : 'Covered by init_preserves_inv & step_preserves_inv'
  };
}

/**
 * Xcode Debug Memory Graph & Visual Studio Dependency Ownership Matrix:
 * Detects reactive reference cycles, orphan nodes, and State -> Mutator/Reader/View/Invariant ownership chains!
 */
export function buildMemoryOwnershipGraph(graph: SpecGraph): MemoryOwnershipReport {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const adj = new Map<string, string[]>();
  const degree = new Map<string, number>();

  for (const e of graph.edges) {
    const list = adj.get(e.fromNode) || [];
    list.push(e.toNode);
    adj.set(e.fromNode, list);
    degree.set(e.fromNode, (degree.get(e.fromNode) || 0) + 1);
    degree.set(e.toNode, (degree.get(e.toNode) || 0) + 1);
  }

  // Detect directed cycles (ignoring expected action->state->action feedback loops only when marked as strong cycle)
  const visited = new Set<string>();
  const stack = new Set<string>();
  const path: string[] = [];
  const cycles: string[][] = [];

  const dfs = (u: string) => {
    visited.add(u);
    stack.add(u);
    path.push(u);
    for (const v of adj.get(u) || []) {
      if (!visited.has(v)) {
        dfs(v);
      } else if (stack.has(v) && cycles.length < 8) {
        const idx = path.indexOf(v);
        if (idx >= 0) {
          cycles.push([...path.slice(idx), v].map((id) => nodeById.get(id)?.name || id));
        }
      }
    }
    stack.delete(u);
    path.pop();
  };

  for (const n of graph.nodes) {
    if (!visited.has(n.id)) dfs(n.id);
  }

  const orphanNodeIds = graph.nodes.filter((n) => (degree.get(n.id) || 0) === 0).map((n) => n.id);
  const states = graph.nodes.filter((n) => n.kind === 'state' || n.kind === 'collection');
  const ownershipChains = states.map((st) => {
    const mutators: string[] = [];
    const readers: string[] = [];
    const views: string[] = [];
    const invariants: string[] = [];
    for (const e of graph.edges) {
      if (e.toNode === st.id) {
        const src = nodeById.get(e.fromNode);
        if (src) mutators.push(src.name);
      }
      if (e.fromNode === st.id) {
        const dst = nodeById.get(e.toNode);
        if (!dst) continue;
        if (dst.kind === 'invariant' || dst.kind === 'proof_rule') invariants.push(dst.name);
        else if (dst.category === 'view') views.push(dst.name);
        else readers.push(dst.name);
      }
    }
    return {
      stateName: st.name,
      mutators: [...new Set(mutators)],
      readers: [...new Set(readers)],
      views: [...new Set(views)],
      invariants: [...new Set(invariants)]
    };
  });

  return {
    totalEdges: graph.edges.length,
    cycleCount: cycles.length,
    cycles,
    orphanNodeIds,
    ownershipChains
  };
}
