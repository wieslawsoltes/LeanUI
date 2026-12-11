import { ExprEngine, parseActionAssignments } from '../expr/index.js';
import { computeWcagContrastX10 } from '../design/index.js';
import { createDefaultNode } from '../graph/operations.js';
import { evaluateFullEnv } from '../graph/evaluation.js';
import { getCollectionSchemas } from '../graph/queries.js';
import type { GraphNode, ResourceBundleNode, RuntimeStateMap, SpecGraph } from '../types.js';
import { cloneGraph, uid } from '../utils.js';
import type {
  ColorAssetSet,
  ImmediateEvalResult,
  InstalledSolutionPackage,
  PackageCatalogItem,
  PreviewEnvironmentOverrides,
  StringCatalogEntry,
  ViewHierarchyNode
} from './types.js';

export const DEFAULT_PREVIEW_ENV_OVERRIDES: PreviewEnvironmentOverrides = {
  colorScheme: 'system',
  locale: 'en',
  rtl: false,
  dynamicTypeScale: 1,
  highContrast: false,
  reducedMotion: false,
  variantMatrix: 'off'
};

export const BUILTIN_PACKAGE_CATALOG: readonly PackageCatalogItem[] = [
  {
    id: 'pkg_mathlib_omega',
    name: 'LeanUI.Formal.OmegaTactics',
    version: '4.14.0',
    ecosystem: 'lean-lake',
    category: 'Formal Proofs',
    description: 'Linear arithmetic, induction, and decidable UI invariant proof tactics for Lean 4 WASM & Native.',
    license: 'Apache-2.0',
    sizeKb: 184,
    proofVerified: true,
    dependencies: ['Lean.Init']
  },
  {
    id: 'pkg_graphir_cert',
    name: 'LeanUI.GraphIR.Certificates',
    version: '1.2.0',
    ecosystem: 'lean-lake',
    category: 'Formal Proofs',
    description: 'Machine-checked SSA GraphIR well-formedness & Alive2 LLVM translation validation theorems.',
    license: 'MIT',
    sizeKb: 96,
    proofVerified: true,
    dependencies: ['LeanUI.Formal.OmegaTactics']
  },
  {
    id: 'pkg_osprey_effects',
    name: 'LeanUI.Osprey.EffectBridge',
    version: '0.9.4',
    ecosystem: 'lean-lake',
    category: 'Formal Proofs',
    description: 'Algebraic effect handlers and native LLVM lowering bridge for Osprey verified builds.',
    license: 'MIT',
    sizeKb: 72,
    proofVerified: true,
    dependencies: ['LeanUI.GraphIR.Certificates']
  },
  {
    id: 'pkg_design_tokens',
    name: '@leanui/design-tokens-dtcg',
    version: '2.1.0',
    ecosystem: 'npm',
    category: 'UI & Design',
    description: 'W3C DTCG Industrial Grayscale & WCAG 2.2 AA/AAA contrast-verified design token sets.',
    license: 'MIT',
    sizeKb: 28,
    proofVerified: true,
    dependencies: []
  },
  {
    id: 'pkg_swiftui_kit',
    name: 'LeanUISwiftKit',
    version: '1.5.0',
    ecosystem: 'spm',
    category: 'UI & Design',
    description: 'Swift 6 / SwiftUI reactive ViewModel bindings, Dynamic Type helpers & Xcode Canvas preview traits.',
    license: 'MIT',
    sizeKb: 112,
    proofVerified: true,
    dependencies: []
  },
  {
    id: 'pkg_uno_mvux',
    name: 'LeanUI.Uno.Mvux',
    version: '7.0.2',
    ecosystem: 'nuget',
    category: 'UI & Design',
    description: '.NET 9 / Uno Platform 7 & WinUI 3 MVUX feed adapters with verified invariant guards.',
    license: 'MIT',
    sizeKb: 145,
    proofVerified: true,
    dependencies: ['Uno.Extensions.Reactive']
  },
  {
    id: 'pkg_ferroui_rsx',
    name: 'ferroui-verified-rsx',
    version: '0.8.1',
    ecosystem: 'cargo',
    category: 'UI & Design',
    description: 'Zero-cost Rust rsx! UI macros with compile-time state-machine exhaustiveness checks.',
    license: 'MIT OR Apache-2.0',
    sizeKb: 88,
    proofVerified: true,
    dependencies: ['serde']
  },
  {
    id: 'pkg_webgpu_compute',
    name: '@leanui/webgpu-wgsl-runtime',
    version: '1.3.2',
    ecosystem: 'npm',
    category: 'Graphics & GPU',
    description: 'WGSL vertex/fragment/compute shader compiler, buffer guard proofs & WebGL2 fallback.',
    license: 'MIT',
    sizeKb: 164,
    proofVerified: true,
    dependencies: []
  },
  {
    id: 'pkg_sqlite_orm',
    name: 'LeanUI.Data.VerifiedOrm',
    version: '1.4.0',
    ecosystem: 'nuget',
    category: 'Data & Cloud',
    description: 'Foreign-key & CHECK constraint verified relational schema migrations (SQLite / PostgreSQL).',
    license: 'MIT',
    sizeKb: 132,
    proofVerified: true,
    dependencies: []
  },
  {
    id: 'pkg_e2e_universal',
    name: '@leanui/testing-universal-e2e',
    version: '1.1.0',
    ecosystem: 'npm',
    category: 'Testing & Security',
    description: 'Deterministic Playwright, Appium, FlaUI & Visual Raster Diff test runner with SARIF export.',
    license: 'MIT',
    sizeKb: 210,
    proofVerified: true,
    dependencies: ['@leanui/design-tokens-dtcg']
  },
  {
    id: 'pkg_crypto_ct',
    name: 'leanui-constant-time',
    version: '0.6.0',
    ecosystem: 'cargo',
    category: 'Testing & Security',
    description: 'Constant-time arithmetic & secret-taint LLVM verifier primitives for zero side-channel leaks.',
    license: 'Apache-2.0',
    sizeKb: 64,
    proofVerified: true,
    dependencies: []
  }
];

export const DEFAULT_INSTALLED_PACKAGES: readonly InstalledSolutionPackage[] = [
  {
    id: 'pkg_mathlib_omega',
    name: 'LeanUI.Formal.OmegaTactics',
    version: '4.14.0',
    ecosystem: 'lean-lake',
    installedAt: 1700000000000,
    proofVerified: true
  },
  {
    id: 'pkg_design_tokens',
    name: '@leanui/design-tokens-dtcg',
    version: '2.1.0',
    ecosystem: 'npm',
    installedAt: 1700000000000,
    proofVerified: true
  }
];

export function generatePackageManifestSnippet(packages: InstalledSolutionPackage[], ecosystem: PackageCatalogItem['ecosystem']): string {
  const filtered = packages.filter((p) => p.ecosystem === ecosystem);
  if (ecosystem === 'lean-lake') {
    const reqs = filtered.map((p) => `require «${p.name}» from git "https://github.com/leanui-pkgs/${p.id}" @ "v${p.version}"`).join('\n');
    return `-- Auto-generated lakefile.lean dependencies\n${reqs || '-- No Lake packages installed'}`;
  }
  if (ecosystem === 'spm') {
    const deps = filtered.map((p) => `    .package(url: "https://github.com/leanui-pkgs/${p.name}.git", from: "${p.version}")`).join(',\n');
    return `// Package.swift\ndependencies: [\n${deps}\n]`;
  }
  if (ecosystem === 'nuget') {
    const refs = filtered.map((p) => `  <PackageReference Include="${p.name}" Version="${p.version}" />`).join('\n');
    return `<!-- .csproj PackageReferences -->\n<ItemGroup>\n${refs}\n</ItemGroup>`;
  }
  if (ecosystem === 'cargo') {
    const deps = filtered.map((p) => `${p.name} = "${p.version}"`).join('\n');
    return `# Cargo.toml\n[dependencies]\n${deps}`;
  }
  const npmObj: Record<string, string> = {};
  for (const p of filtered) npmObj[p.name] = `^${p.version}`;
  return JSON.stringify({ dependencies: npmObj }, null, 2);
}

/* ============================================================================
 * XCODE ASSET CATALOG (.xcassets) & STRING CATALOG (.xcstrings) SYNC
 * ========================================================================== */

export const SUPPORTED_STRING_LOCALES = ['en', 'es', 'de', 'fr', 'ja', 'ar'] as const;

export function extractAssetAndStringCatalogs(graph: SpecGraph): {
  colors: ColorAssetSet[];
  strings: StringCatalogEntry[];
  locales: string[];
  overallTranslationPct: number;
} {
  const colors: ColorAssetSet[] = [];
  for (const node of graph.nodes) {
    if (node.kind === 'style') {
      const s = node as Extract<GraphNode, { kind: 'style' }>;
      const bg = s.bgHex || '#ffffff';
      const fg = s.fgHex || '#18181b';
      const ratio = Number((computeWcagContrastX10(fg, bg) / 10).toFixed(2));
      colors.push({
        id: s.id,
        name: s.name,
        lightHex: bg,
        darkHex: bg.toLowerCase() === '#ffffff' || bg.toLowerCase() === '#fafafa' ? '#18181b' : bg,
        highContrastHex: ratio >= 7 ? bg : '#09090b',
        foregroundHex: fg,
        wcagContrastLight: ratio,
        wcagPassAA: ratio >= 4.5,
        sourceNodeId: s.id
      });
    }
  }
  if (colors.length === 0) {
    colors.push(
      {
        id: 'asset_surface',
        name: 'SurfacePrimary',
        lightHex: '#ffffff',
        darkHex: '#18181b',
        highContrastHex: '#000000',
        foregroundHex: '#18181b',
        wcagContrastLight: 17.74,
        wcagPassAA: true
      },
      {
        id: 'asset_accent',
        name: 'SignalFocus',
        lightHex: '#2563eb',
        darkHex: '#3b82f6',
        highContrastHex: '#1d4ed8',
        foregroundHex: '#ffffff',
        wcagContrastLight: 5.17,
        wcagPassAA: true
      }
    );
  }

  // Extract from ResourceBundleNode strings + static text labels from Views
  const resNode = graph.nodes.find((n): n is ResourceBundleNode => n.kind === 'resource');
  const localeSet = new Set<string>(['en', 'es', 'de', 'ar']);
  const stringMap = new Map<string, { translations: Record<string, string>; sourceNodeId?: string }>();

  if (resNode?.locales) {
    for (const loc of resNode.locales) localeSet.add(loc);
  }
  if (resNode?.entries) {
    for (const entry of resNode.entries) {
      if (entry.kind !== 'string') continue;
      const existing = stringMap.get(entry.key) || { translations: {}, sourceNodeId: resNode.id };
      for (const [loc, val] of Object.entries(entry.values || {})) {
        localeSet.add(loc);
        existing.translations[loc] = String(val);
      }
      stringMap.set(entry.key, existing);
    }
  }

  // Also index view staticText & button labels so even apps without a ResourceNode get an instant String Catalog!
  for (const node of graph.nodes) {
    if (node.category !== 'view') continue;
    const textVal = String((node as { staticText?: string; label?: string }).staticText || (node as { label?: string }).label || '').trim();
    if (!textVal) continue;
    const key = `ui.${node.name}`;
    if (!stringMap.has(key)) {
      stringMap.set(key, { translations: { en: textVal }, sourceNodeId: node.id });
    }
  }

  const locales = [...localeSet];
  const strings: StringCatalogEntry[] = [...stringMap.entries()].map(([key, info]) => {
    const missingLocales = locales.filter((loc) => !info.translations[loc]?.trim());
    const completionPct = locales.length > 0 ? Math.round(((locales.length - missingLocales.length) / locales.length) * 100) : 100;
    return {
      key,
      translations: info.translations,
      missingLocales,
      completionPct,
      sourceNodeId: info.sourceNodeId
    };
  });

  const overallTranslationPct =
    strings.length > 0 ? Math.round(strings.reduce((s, e) => s + e.completionPct, 0) / strings.length) : 100;

  return { colors, strings, locales, overallTranslationPct };
}

/**
 * Syncs edited String Catalog entries directly back into a ResourceBundleNode on the SpecGraph!
 */
export function syncStringCatalogToGraph(graph: SpecGraph, key: string, locale: string, value: string): SpecGraph {
  const next = cloneGraph(graph);
  let resNode = next.nodes.find((n): n is ResourceBundleNode => n.kind === 'resource');
  if (!resNode) {
    resNode = createDefaultNode('resource', 60, 40, next.nodes.length) as ResourceBundleNode;
    resNode.name = 'AppStrings';
    resNode.locales = ['en', 'es', 'de', 'ar'];
    resNode.entries = [];
    next.nodes.push(resNode);
  }
  if (!resNode.locales.includes(locale)) resNode.locales.push(locale);
  let entry = resNode.entries.find((e) => e.key === key);
  if (!entry) {
    entry = { key, kind: 'string', values: {} };
    resNode.entries.push(entry);
  }
  entry.values[locale] = value;
  return next;
}

/* ============================================================================
 * XCODE DEBUG VIEW HIERARCHY & LAYOUT CONSTRAINT INSPECTOR
 * ========================================================================== */

export function buildLiveViewHierarchy(graph: SpecGraph): ViewHierarchyNode[] {
  const viewNodes = graph.nodes.filter((n) => n.category === 'view');
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const childrenByParent = new Map<string, GraphNode[]>();
  const hasParent = new Set<string>();

  for (const edge of graph.edges) {
    if (edge.fromPort === 'children' && edge.toPort === 'parent') {
      const parent = nodeById.get(edge.fromNode);
      const child = nodeById.get(edge.toNode);
      if (parent && child) {
        const list = childrenByParent.get(parent.id) || [];
        list.push(child);
        childrenByParent.set(parent.id, list);
        hasParent.add(child.id);
      }
    }
  }

  const bindingsFor = (nid: string): string[] => {
    const out: string[] = [];
    for (const edge of graph.edges) {
      if (edge.toNode === nid && edge.toPort !== 'parent') {
        const src = nodeById.get(edge.fromNode);
        if (src) out.push(`${edge.toPort} ← ${src.name}.${edge.fromPort}`);
      } else if (edge.fromNode === nid && edge.fromPort !== 'children') {
        const dst = nodeById.get(edge.toNode);
        if (dst) out.push(`${edge.fromPort} → ${dst.name}.${edge.toPort}`);
      }
    }
    return out;
  };

  const visited = new Set<string>();
  const buildNode = (n: GraphNode, depth: number): ViewHierarchyNode => {
    visited.add(n.id);
    const kids = (childrenByParent.get(n.id) || [])
      .filter((c) => !visited.has(c.id))
      .sort((a, b) => (a.y || 0) - (b.y || 0))
      .map((c) => buildNode(c, depth + 1));

    const label = String((n as { label?: string; staticText?: string }).label || (n as { staticText?: string }).staticText || '').trim();
    const needsLabel = n.kind === 'button' || n.kind === 'input' || n.kind === 'slider' || n.kind === 'toggle' || n.kind === 'image';
    const a11yPass = !needsLabel || label.length > 0 || bindingsFor(n.id).some((b) => b.startsWith('text') || b.startsWith('label'));

    return {
      nodeId: n.id,
      name: n.name,
      kind: n.kind,
      tag: String((n as { tag?: string }).tag || n.kind),
      depth,
      bounds: {
        x: Math.round(n.x || 0),
        y: Math.round(n.y || 0),
        width: Math.round((n as { width?: number }).width || 220),
        height: Math.round((n as { height?: number }).height || 44)
      },
      layoutMode: String((n as { layout?: string }).layout || (n.kind === 'container' ? 'col' : 'auto')),
      bindings: bindingsFor(n.id),
      a11yStatus: a11yPass ? 'pass' : 'warn',
      a11yNote: a11yPass ? 'WCAG label & binding OK' : `Missing accessible label on interactive ${n.kind}`,
      children: kids
    };
  };

  const roots = viewNodes.filter((n) => !hasParent.has(n.id)).sort((a, b) => (a.y || 0) - (b.y || 0));
  return roots.map((r) => buildNode(r, 0));
}

/* ============================================================================
 * VISUAL STUDIO IMMEDIATE WINDOW REPL EVALUATOR
 * ========================================================================== */

export function evaluateImmediateCommand(
  graph: SpecGraph,
  runtimeState: RuntimeStateMap,
  commandRaw: string
): ImmediateEvalResult {
  const command = commandRaw.trim();
  const base: Omit<ImmediateEvalResult, 'ok' | 'output'> = {
    id: uid('imm'),
    command,
    timestamp: Date.now()
  };

  if (!command) {
    return { ...base, ok: false, output: 'Type an expression (e.g., count + 1) or :help' };
  }

  const schemas = getCollectionSchemas(graph.nodes);
  const env = evaluateFullEnv(graph, runtimeState);

  if (command === ':help' || command === '?') {
    return {
      ...base,
      ok: true,
      output: 'Commands: <expr> (evaluate), :state (dump state), :invariants (check all), :set name = expr (mutate), :dispatch ActionName (trigger action)'
    };
  }

  if (command === ':state') {
    return { ...base, ok: true, output: JSON.stringify(env, null, 2) };
  }

  if (command === ':invariants') {
    const invs = graph.nodes.filter((n) => n.kind === 'invariant');
    if (invs.length === 0) return { ...base, ok: true, output: 'No invariant nodes in active module.' };
    const rows = invs.map((inv) => {
      const expr = String((inv as { expr?: string }).expr || 'true');
      try {
        const holds = Boolean(ExprEngine.evaluate(ExprEngine.parse(expr), env, schemas));
        return `${holds ? '✓' : '✗'} ${inv.name}: ${expr} => ${holds}`;
      } catch (e) {
        return `✗ ${inv.name}: error (${String(e)})`;
      }
    });
    return { ...base, ok: true, output: rows.join('\n') };
  }

  if (command.startsWith(':set ')) {
    const assignStr = command.slice(5).trim();
    const assignments = parseActionAssignments(assignStr);
    if (assignments.length === 0) {
      return { ...base, ok: false, output: 'Invalid :set syntax. Use ":set count = 5"' };
    }
    const mutatedState: Record<string, unknown> = {};
    try {
      for (const a of assignments) {
        const val = ExprEngine.evaluate(a.ast, env, schemas);
        mutatedState[a.field] = val;
      }
      return {
        ...base,
        ok: true,
        output: `Updated ${Object.entries(mutatedState).map(([k, v]) => `${k} = ${JSON.stringify(v)}`).join(', ')}`,
        mutatedState
      };
    } catch (e) {
      return { ...base, ok: false, output: `Evaluation failed: ${String(e)}` };
    }
  }

  if (command.startsWith(':dispatch ')) {
    const actName = command.slice(10).trim();
    const actNode = graph.nodes.find((n) => n.kind === 'action' && n.name.toLowerCase() === actName.toLowerCase());
    if (!actNode) {
      const avail = graph.nodes.filter((n) => n.kind === 'action').map((n) => n.name).join(', ') || 'none';
      return { ...base, ok: false, output: `Action "${actName}" not found. Available: ${avail}` };
    }
    return {
      ...base,
      ok: true,
      output: `Dispatched action '${actNode.name}'`,
      dispatchedAction: actNode.name
    };
  }

  try {
    const ast = ExprEngine.parse(command);
    const val = ExprEngine.evaluate(ast, env, schemas);
    return {
      ...base,
      ok: true,
      output: typeof val === 'object' ? JSON.stringify(val) : String(val)
    };
  } catch (e) {
    return {
      ...base,
      ok: false,
      output: `Error: ${e instanceof Error ? e.message : String(e)}`
    };
  }
}
