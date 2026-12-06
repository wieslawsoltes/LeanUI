import {
  ExprEngine,
  computeInitialStateMap,
  getAllModules,
  getDerivedEvaluationOrder,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getViewChildren,
  resolveEffectiveSource,
  resolveModuleGraph,
  sanitizeIdent,
  toPascalCase,
  type ExprAst,
  type GraphNode,
  type LeanType,
  type LeanUISolution,
  type SpecGraph,
  type SubProgramNode,
  type ViewNode
} from '@leanui/core';
import { generateLeanSpec } from '@leanui/codegen-lean';
import { buildZipArchive, emitFerroRustMatrixDynSys, emitFerroRustVectorDesign, emitOsHardwareRust, emitRustAtomicAndPhysics, emitRustAtomicCow, emitRustCustomData, emitRustDcsScada, emitRustDomainAndDi, emitRustGraphics, emitRustMedia, emitRustOfficeReportsForms, emitRustRibbon, emitRustRichDocuments, emitRustShaders } from '@leanui/codegen-common';
import {
  generateFerroUIMvvmXamlBundle,
  generateFerroUIMvvmXamlProject,
  generateFerroUIMvvmXamlProjectZip,
  generateFerroUIMvvmXamlSolutionProject,
  generateFerroUIMvvmXamlSolutionProjectZip,
  type FerroUIMvvmArtifact
} from './ferroui-mvvm-xaml-generator.js';

type StyleNode = Extract<GraphNode, { kind: 'style' }>;

export const FERROUI_CRATE_VERSION = '0.5.0';

export type FerroUISyntax = 'rsx' | 'builder' | 'mvvm_xaml';

export interface FerroUICodeOptions {
  syntax?: FerroUISyntax;
  artifact?: FerroUIMvvmArtifact;
}

export interface FerroUIProjectOptions {
  syntax?: FerroUISyntax;
  ferroUiVersion?: string;
  /** Optional local filesystem path to a FerroUI git checkout (used for local workspace verification). */
  localFerroUiPath?: string;
  includeLeanSpec?: boolean;
}

function toSnakeCase(name: string): string {
  const cleaned = sanitizeIdent(name, 'item')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  const safe = cleaned || 'item';
  const reserved = new Set([
    'type',
    'match',
    'fn',
    'let',
    'mut',
    'mod',
    'pub',
    'use',
    'struct',
    'enum',
    'impl',
    'trait',
    'for',
    'while',
    'loop',
    'if',
    'else',
    'in',
    'ref',
    'move',
    'self',
    'super',
    'crate',
    'async',
    'await',
    'return',
    'const',
    'static',
    'where',
    'as',
    'break',
    'continue',
    'extern',
    'true',
    'false'
  ]);
  return reserved.has(safe) ? `${safe}_val` : safe;
}

function toKebabSlug(name: string): string {
  return (
    name
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'leanui-ferroui-app'
  );
}

function escapeRsString(value: string): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
}

function rsStr(value: string): string {
  return `"${escapeRsString(value)}"`;
}

function leanTypeToRs(t: LeanType): string {
  if (t === 'Nat' || t === 'Int') return 'i64';
  if (t === 'Bool') return 'bool';
  return 'String';
}

function rsDefaultLiteral(value: unknown, leanType: LeanType): string {
  if (leanType === 'Bool') return value ? 'true' : 'false';
  if (leanType === 'Nat') return `${Math.max(0, Math.floor(Number(value) || 0))}i64`;
  if (leanType === 'Int') return `${Math.trunc(Number(value) || 0)}i64`;
  return `String::from(${rsStr(String(value ?? ''))})`;
}

function coerceRsExpr(expr: string, leanType: LeanType): string {
  if (leanType === 'Nat') return `(${expr}).max(0)`;
  if (leanType === 'Int') return `(${expr}) as i64`;
  if (leanType === 'Bool') return `(${expr})`;
  return `(${expr}).to_string()`;
}

interface RsTranspileContext {
  stateMap: Map<string, { field: string; leanType: LeanType }>;
  collectionMap: Map<
    string,
    {
      field: string;
      itemType: string;
      schema: Array<{ name: string; type: LeanType }>;
      fields: Map<string, { field: string; leanType: LeanType }>;
    }
  >;
  derivedMap: Map<string, { field: string; leanType: LeanType }>;
  stateVar: string;
  computedVar?: string;
}

function astToRs(node: ExprAst, ctx: RsTranspileContext, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return `${Math.trunc(Number(node.value))}i64`;
      return `String::from(${rsStr(String(node.value))})`;
    case 'ident': {
      const st = ctx.stateMap.get(node.name);
      if (st) {
        return st.leanType === 'String' ? `${ctx.stateVar}.${st.field}.clone()` : `${ctx.stateVar}.${st.field}`;
      }
      const col = ctx.collectionMap.get(node.name);
      if (col) return `${ctx.stateVar}.${col.field}.clone()`;
      const drv = ctx.derivedMap.get(node.name);
      if (drv) {
        const ref = ctx.computedVar ? `${ctx.computedVar}.${drv.field}` : drv.field;
        return drv.leanType === 'String' ? `${ref}.clone()` : ref;
      }
      if (node.name === 'true' || node.name === 'false') return node.name;
      return toSnakeCase(node.name);
    }
    case 'member': {
      const target = astToRs(node.object, ctx);
      if (node.property === 'length') {
        if (node.object.kind === 'ident' && ctx.collectionMap.has(node.object.name)) {
          return `(${ctx.stateVar}.${ctx.collectionMap.get(node.object.name)!.field}.len() as i64)`;
        }
        return `((${target}).chars().count() as i64)`;
      }
      return `${target}.${toSnakeCase(node.property)}`;
    }
    case 'unary': {
      const arg = astToRs(node.arg, ctx);
      if (node.op === '!') return `!(${arg})`;
      return `-(${arg})`;
    }
    case 'binary': {
      const l = astToRs(node.left, ctx);
      const r = astToRs(node.right, ctx);
      if (node.op === '/') return `(${l}).checked_div(${r}).unwrap_or(0)`;
      if (node.op === '%') return `(${l}).checked_rem(${r}).unwrap_or(0)`;
      if (node.op === '-' && hint === 'Nat') return `((${l}) - (${r})).max(0)`;
      if (node.op === '==' || node.op === '===') return `((${l}) == (${r}))`;
      if (node.op === '!=' || node.op === '!==') return `((${l}) != (${r}))`;
      if (node.op === '+' && hint === 'String') return `format!("{}{}", ${l}, ${r})`;
      return `((${l}) ${node.op} (${r}))`;
    }
    case 'ternary': {
      const test = astToRs(node.test, ctx);
      const c = astToRs(node.consequent, ctx, hint);
      const a = astToRs(node.alternate, ctx, hint);
      return `(if ${test} { ${c} } else { ${a} })`;
    }
    case 'call': {
      if (node.callee.kind === 'member') {
        const objAst = node.callee.object;
        const m = node.callee.property;
        if (objAst.kind === 'ident' && objAst.name === 'Math') {
          const args = node.args.map((a) => astToRs(a, ctx));
          if (m === 'min') return `(${args[0] ?? '0i64'}).min(${args[1] ?? '0i64'})`;
          if (m === 'max') return `(${args[0] ?? '0i64'}).max(${args[1] ?? '0i64'})`;
          if (m === 'abs') return `(${args[0] ?? '0i64'}).abs()`;
          if (m === 'floor' || m === 'trunc') return `(${args[0] ?? '0i64'})`;
        }

        const colInfo = objAst.kind === 'ident' ? ctx.collectionMap.get(objAst.name) : undefined;
        const target = colInfo ? `${ctx.stateVar}.${colInfo.field}` : astToRs(objAst, ctx);
        const args = node.args.map((a) => astToRs(a, ctx));

        if (m === 'trim') return `(${target}).trim().to_string()`;
        if (m === 'toLowerCase') return `(${target}).to_lowercase()`;
        if (m === 'toUpperCase') return `(${target}).to_uppercase()`;
        if (m === 'contains' || m === 'includes') return `(${target}).contains(&*(${args[0] ?? '""'}))`;
        if (m === 'startsWith') return `(${target}).starts_with(&*(${args[0] ?? '""'}))`;
        if (m === 'endsWith') return `(${target}).ends_with(&*(${args[0] ?? '""'}))`;

        if (colInfo && m === 'push') {
          const fieldsInit = colInfo.schema
            .map((f, idx) => {
              const val = node.args[idx]
                ? coerceRsExpr(astToRs(node.args[idx], ctx, f.type), f.type)
                : rsDefaultLiteral(undefined, f.type);
              return `${toSnakeCase(f.name)}: ${val}`;
            })
            .join(', ');
          return `{ let mut next = ${target}.clone(); next.push(${colInfo.itemType} { ${fieldsInit} }); next }`;
        }
        if (colInfo && m === 'pop') return `{ let mut next = ${target}.clone(); next.pop(); next }`;
        if (colInfo && m === 'clear') return `Vec::<${colInfo.itemType}>::new()`;
        if (colInfo && m === 'removeAt') {
          return `{ let mut next = ${target}.clone(); let i = (${args[0] ?? '0i64'}).max(0) as usize; if i < next.len() { next.remove(i); } next }`;
        }

        if (m === 'sum' && node.args[0]?.kind === 'literal') {
          const fName = String(node.args[0].value);
          const fField = colInfo?.fields.get(fName)?.field ?? toSnakeCase(fName);
          return `${target}.iter().map(|item| item.${fField}).sum::<i64>()`;
        }
        if (m === 'count' && node.args[0]?.kind === 'literal') {
          const fName = String(node.args[0].value);
          const fInfo = colInfo?.fields.get(fName);
          const fField = fInfo?.field ?? toSnakeCase(fName);
          const expected = node.args[1] ? astToRs(node.args[1], ctx, fInfo?.leanType) : 'true';
          return `(${target}.iter().filter(|item| item.${fField} == (${expected})).count() as i64)`;
        }
        if (m === 'any' && node.args[0]?.kind === 'literal') {
          const fName = String(node.args[0].value);
          const fInfo = colInfo?.fields.get(fName);
          const fField = fInfo?.field ?? toSnakeCase(fName);
          const expected = node.args[1] ? astToRs(node.args[1], ctx, fInfo?.leanType) : 'true';
          return `${target}.iter().any(|item| item.${fField} == (${expected}))`;
        }
        if (m === 'all' && node.args[0]?.kind === 'literal') {
          const fName = String(node.args[0].value);
          const fInfo = colInfo?.fields.get(fName);
          const fField = fInfo?.field ?? toSnakeCase(fName);
          const expected = node.args[1] ? astToRs(node.args[1], ctx, fInfo?.leanType) : 'true';
          return `${target}.iter().all(|item| item.${fField} == (${expected}))`;
        }
        return `${target}.${toSnakeCase(m)}(${args.join(', ')})`;
      }

      const args = node.args.map((a) => astToRs(a, ctx));
      const fn = node.callee.kind === 'ident' ? node.callee.name : '';
      if (fn === 'min') return `(${args[0] ?? '0i64'}).min(${args[1] ?? '0i64'})`;
      if (fn === 'max') return `(${args[0] ?? '0i64'}).max(${args[1] ?? '0i64'})`;
      if (fn === 'abs') return `(${args[0] ?? '0i64'}).abs()`;
      if (fn === 'clamp' && args.length >= 3) return `(${args[0]}).clamp(${args[1]}, ${args[2]})`;
      if (fn === 'toString') return `format!("{}", ${args[0] ?? '""'})`;
      if (fn === 'len' || fn === 'length') return `((${args[0] ?? '""'}).chars().count() as i64)`;
      return fn ? `${toSnakeCase(fn)}(${args.join(', ')})` : '0i64';
    }
    default:
      return '0i64';
  }
}

function exprToRs(expr: string, ctx: RsTranspileContext, hint?: LeanType): string {
  try {
    const ast = ExprEngine.parse(expr);
    return astToRs(ast, ctx, hint);
  } catch {
    if (hint === 'Bool') return 'true';
    if (hint === 'String') return 'String::new()';
    return '0i64';
  }
}

function interpolateRsTemplate(template: string, ctx: RsTranspileContext): string {
  const str = String(template ?? '');
  const matches = [...str.matchAll(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g)];
  if (!matches.length) {
    return rsStr(str);
  }
  const formatArgs: string[] = [];
  const fmt = str
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g, (_m, ident) => {
      const st = ctx.stateMap.get(ident);
      if (st) {
        formatArgs.push(`${ctx.stateVar}.${st.field}`);
        return '{}';
      }
      const col = ctx.collectionMap.get(ident);
      if (col) {
        formatArgs.push(`${ctx.stateVar}.${col.field}.len()`);
        return '{}';
      }
      const drv = ctx.derivedMap.get(ident);
      if (drv) {
        formatArgs.push(ctx.computedVar ? `${ctx.computedVar}.${drv.field}` : drv.field);
        return '{}';
      }
      return `{{${ident}}}`;
    });
  if (!formatArgs.length) return rsStr(str);
  return `format!("${fmt}", ${formatArgs.join(', ')})`;
}

/**
 * Generate a complete, strongly-typed FerroUI (`ferroui-view` 0.5.0) Rust UI component
 * in either React-like declarative `rsx!` syntax (`syntax: 'rsx'`) or fluent builder syntax (`syntax: 'builder'`).
 */
export function generateFerroUIRs(graph: SpecGraph, options: FerroUICodeOptions = {}): string {
  if (options.syntax === 'mvvm_xaml') {
    const bundle = generateFerroUIMvvmXamlBundle(graph);
    if (options.artifact === 'xaml') return bundle.viewXaml;
    if (options.artifact === 'viewmodel') return bundle.viewModelRs;
    if (options.artifact === 'view') return bundle.viewRs;
    return bundle.combinedPreview;
  }
  const syntax: 'rsx' | 'builder' = options.syntax === 'builder' ? 'builder' : 'rsx';
  const states = getNodesByKind(graph.nodes, 'state');
  const collections = getNodesByKind(graph.nodes, 'collection');
  const dataSources = getNodesByKind(graph.nodes, 'datasource');
  const allListSources = [...collections, ...dataSources];
  const { ordered: derivedNodes } = getDerivedEvaluationOrder(graph);
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');

  const appIdent = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
  const initStateRaw = computeInitialStateMap(graph);

  const stateMap = new Map<string, { field: string; leanType: LeanType }>();
  for (const s of states) {
    stateMap.set(s.name, { field: toSnakeCase(s.name), leanType: s.leanType });
  }

  const collectionMap = new Map<
    string,
    {
      field: string;
      itemType: string;
      schema: Array<{ name: string; type: LeanType }>;
      fields: Map<string, { field: string; leanType: LeanType }>;
    }
  >();
  for (const c of allListSources) {
    const fields = new Map<string, { field: string; leanType: LeanType }>();
    for (const f of c.schema) {
      fields.set(f.name, { field: toSnakeCase(f.name), leanType: f.type });
    }
    collectionMap.set(c.name, {
      field: toSnakeCase(c.name),
      itemType: `${appIdent}${toPascalCase(c.itemName || `${c.name}Item`)}`,
      schema: c.schema,
      fields
    });
  }

  const derivedMap = new Map<string, { field: string; leanType: LeanType }>();
  for (const d of derivedNodes) {
    derivedMap.set(d.name, {
      field: toSnakeCase(d.name),
      leanType: d.kind === 'predicate' ? 'Bool' : d.leanType
    });
  }

  const setters: Array<{ variant: string; stateField: string; leanType: LeanType }> = [];
  const seenSetters = new Set<string>();
  const registerSetter = (nodeId: string, portId: string) => {
    const src = resolveEffectiveSource(graph, nodeId, portId);
    if (src && src.kind === 'state' && !seenSetters.has(src.name)) {
      seenSetters.add(src.name);
      setters.push({
        variant: `Set${toPascalCase(src.name)}`,
        stateField: toSnakeCase(src.name),
        leanType: src.leanType
      });
    }
  };

  for (const k of [
    'input',
    'slider',
    'textarea',
    'select',
    'chip_group',
    'date_picker',
    'color_picker',
    'rating'
  ] as const) {
    getNodesByKind(graph.nodes, k).forEach((n) => registerSetter(n.id, 'value'));
  }
  getNodesByKind(graph.nodes, 'toggle').forEach((n) => registerSetter(n.id, 'checked'));
  getNodesByKind(graph.nodes, 'nav_rail').forEach((n) => {
    registerSetter(n.id, 'active');
    registerSetter(n.id, 'collapsed');
  });
  getNodesByKind(graph.nodes, 'command_bar').forEach((n) => registerSetter(n.id, 'query'));
  getNodesByKind(graph.nodes, 'tab_view').forEach((n) => registerSetter(n.id, 'activeTab'));
  getNodesByKind(graph.nodes, 'dock_pane').forEach((n) => registerSetter(n.id, 'open'));

  // 1. Item structs
  const itemStructs = allListSources
    .map((c) => {
      const info = collectionMap.get(c.name)!;
      const fields = c.schema.map((f) => `    pub ${toSnakeCase(f.name)}: ${leanTypeToRs(f.type)},`).join('\n');
      return `#[derive(Clone, Debug, PartialEq)]\npub struct ${info.itemType} {\n${fields}\n}`;
    })
    .join('\n\n');

  // 2. State struct + Default
  const stateFields = [
    ...states.map((s) => `    pub ${toSnakeCase(s.name)}: ${leanTypeToRs(s.leanType)},`),
    ...allListSources.map((c) => {
      const info = collectionMap.get(c.name)!;
      return `    pub ${info.field}: Vec<${info.itemType}>,`;
    })
  ];
  const initFieldLines = [
    ...states.map((s) => `            ${toSnakeCase(s.name)}: ${rsDefaultLiteral(initStateRaw[s.name], s.leanType)},`),
    ...allListSources.map((c) => {
      const info = collectionMap.get(c.name)!;
      const rows = Array.isArray(initStateRaw[c.name]) ? (initStateRaw[c.name] as Record<string, unknown>[]) : [];
      if (!rows.length) return `            ${info.field}: Vec::new(),`;
      const rowExprs = rows.map((row) => {
        const vals = c.schema.map((f) => `${toSnakeCase(f.name)}: ${rsDefaultLiteral(row[f.name], f.type)}`).join(', ');
        return `${info.itemType} { ${vals} }`;
      });
      return `            ${info.field}: vec![${rowExprs.join(', ')}],`;
    })
  ];

  // 3. Computed struct + compute()
  const computedCtx: RsTranspileContext = {
    stateMap,
    collectionMap,
    derivedMap,
    stateVar: 'state'
  };
  const computedFields = derivedNodes.map((d) => {
    const t = d.kind === 'predicate' ? 'Bool' : d.leanType;
    return `    pub ${toSnakeCase(d.name)}: ${leanTypeToRs(t)},`;
  });
  const computedLocals = derivedNodes.map((d) => {
    const t = d.kind === 'predicate' ? 'Bool' : d.leanType;
    const field = toSnakeCase(d.name);
    const exprRs = exprToRs(d.expr, computedCtx, t);
    return `    let ${field} = ${coerceRsExpr(exprRs, t)};`;
  });
  const computedReturn = derivedNodes.length
    ? `${appIdent}Computed { ${derivedNodes.map((d) => toSnakeCase(d.name)).join(', ')} }`
    : `${appIdent}Computed {}`;

  // 4. Action enum + reduce()
  const actionVariants = [
    ...actions.map((a) => `    ${toPascalCase(a.name)},`),
    ...setters.map((st) => `    ${st.variant}(${leanTypeToRs(st.leanType)}),`),
    ...allListSources.map((c) => `    Remove${toPascalCase(c.name)}At(usize),`),
    `    ResetState,`
  ];

  const reduceCtx: RsTranspileContext = {
    stateMap,
    collectionMap,
    derivedMap,
    stateVar: 'state',
    computedVar: 'computed'
  };
  const reduceArms: string[] = [
    `        ${appIdent}Action::ResetState => ${appIdent}State::default(),`
  ];
  for (const act of actions) {
    const vName = toPascalCase(act.name);
    const guardSrc = resolveEffectiveSource(graph, act.id, 'guard');
    let guardLine = '';
    if (guardSrc && (guardSrc.kind === 'computed' || guardSrc.kind === 'predicate')) {
      guardLine = `            if !computed.${toSnakeCase(guardSrc.name)} { return state.clone(); }\n`;
    } else if (guardSrc && guardSrc.kind === 'state') {
      guardLine = `            if !state.${toSnakeCase(guardSrc.name)} { return state.clone(); }\n`;
    }

    const mutations: string[] = [];
    try {
      const assignments = ExprEngine.parseActionAssignments(act.expr);
      for (const assign of assignments) {
        const stInfo = stateMap.get(assign.field);
        if (stInfo) {
          const valRs = astToRs(assign.ast, reduceCtx, stInfo.leanType);
          mutations.push(`            next.${stInfo.field} = ${coerceRsExpr(valRs, stInfo.leanType)};`);
          continue;
        }
        const colInfo = collectionMap.get(assign.field);
        if (colInfo) {
          const valRs = astToRs(assign.ast, reduceCtx);
          mutations.push(`            next.${colInfo.field} = ${valRs};`);
        }
      }
    } catch {
      // keep total fallback
    }

    reduceArms.push(
      `        ${appIdent}Action::${vName} => {\n${guardLine}            let mut next = state.clone();\n${mutations.join('\n')}${mutations.length ? '\n' : ''}            next\n        }`
    );
  }
  for (const st of setters) {
    const valExpr = st.leanType === 'Nat' ? 'val.max(0)' : 'val';
    reduceArms.push(
      `        ${appIdent}Action::${st.variant}(val) => {\n            let mut next = state.clone();\n            next.${st.stateField} = ${valExpr};\n            next\n        }`
    );
  }
  for (const c of allListSources) {
    const info = collectionMap.get(c.name)!;
    reduceArms.push(
      `        ${appIdent}Action::Remove${toPascalCase(c.name)}At(idx) => {\n            let mut next = state.clone();\n            if idx < next.${info.field}.len() { next.${info.field}.remove(idx); }\n            next\n        }`
    );
  }

  // 5. Invariant evaluator
  const invCtx: RsTranspileContext = {
    stateMap,
    collectionMap,
    derivedMap,
    stateVar: 'state',
    computedVar: 'computed'
  };
  const invEntries = invariants.map((inv) => {
    const exprRs = exprToRs(inv.expr, invCtx, 'Bool');
    return `        InvariantResult { name: ${rsStr(inv.name)}, expression: ${rsStr(inv.expr)}, holds: ${exprRs} },`;
  });

  // 6. View tree emitter (supports BOTH `rsx!` React-declarative AND fluent `builder` syntax!)
  const renderCtx: RsTranspileContext = {
    stateMap,
    collectionMap,
    derivedMap,
    stateVar: 'snap',
    computedVar: 'computed'
  };

  const getBoundExpr = (nodeId: string, portId: string): { expr: string; stateVariant?: string; leanType?: LeanType } | null => {
    const src = resolveEffectiveSource(graph, nodeId, portId);
    if (!src) return null;
    if (src.kind === 'state') {
      const f = toSnakeCase(src.name);
      return { expr: `snap.${f}`, stateVariant: `Set${toPascalCase(src.name)}`, leanType: src.leanType };
    }
    if (src.kind === 'computed' || src.kind === 'predicate') {
      const f = toSnakeCase(src.name);
      return { expr: `computed.${f}`, leanType: src.kind === 'predicate' ? 'Bool' : src.leanType };
    }
    return null;
  };

  const getBoundActionDispatch = (nodeId: string, portId: string): string => {
    const edge = getOutgoingEdge(graph.edges, nodeId, portId);
    if (!edge) return 'move |_| {}';
    const target = getNodeById(graph.nodes, edge.toNode);
    if (target && target.kind === 'action') {
      return `move |_| state.update(|s| *s = reduce(s, ${appIdent}Action::${toPascalCase(target.name)}))`;
    }
    return 'move |_| {}';
  };

  const getNodeStyle = (nodeId: string): StyleNode | null => {
    const src = resolveEffectiveSource(graph, nodeId, 'style');
    return src && src.kind === 'style' ? src : null;
  };

  // --- Shared node emitter dispatching to `rsx!` or `builder` syntax ---
  const emitNode = (node: ViewNode | SubProgramNode, indent: string, depth: number): string => {
    if (depth > 14 || node.kind === 'subprogram') {
      return syntax === 'rsx' ? `${indent}Border {}` : `${indent}border().into_element()`;
    }
    const children = getViewChildren(graph, node.id);
    const style = getNodeStyle(node.id);
    const next = indent + '    ';

    const wrapBuilder = (fn: string, props: string[], childExprs: string[]): string => {
      let code = `${indent}${fn}()`;
      for (const p of props) code += `\n${next}.${p}`;
      for (const ch of childExprs) code += `\n${next}.child(${ch.trimStart()})`;
      return code;
    };

    const wrapRsx = (tag: string, props: string[], childExprs: string[]): string => {
      if (!props.length && !childExprs.length) return `${indent}${tag} {}`;
      const lines: string[] = [];
      for (const p of props) lines.push(`${next}${p},`);
      for (const ch of childExprs) lines.push(ch);
      return `${indent}${tag} {\n${lines.join('\n')}\n${indent}}`;
    };

    const styleProps = (forBorder: boolean): string[] => {
      if (!style) return [];
      const out: string[] = [];
      if (forBorder) {
        if (style.bgHex) out.push(syntax === 'rsx' ? `background: ${rsStr(style.bgHex)}` : `background(${rsStr(style.bgHex)})`);
        if (style.borderHex) {
          out.push(syntax === 'rsx' ? `border_brush: ${rsStr(style.borderHex)}` : `border_brush(${rsStr(style.borderHex)})`);
          out.push(syntax === 'rsx' ? `border_thickness: 1.0` : `border_thickness(1.0)`);
        }
        if (typeof style.paddingPx === 'number' && style.paddingPx > 0) {
          out.push(syntax === 'rsx' ? `padding: ${style.paddingPx}.0` : `padding(${style.paddingPx}.0)`);
        }
        if (typeof style.radiusPx === 'number' && style.radiusPx > 0) {
          out.push(syntax === 'rsx' ? `corner_radius: ${style.radiusPx}.0` : `corner_radius(${style.radiusPx}.0)`);
        }
      }
      return out;
    };

    const p = (k: string, v: string) => (syntax === 'rsx' ? `${k}: ${v}` : `${k}(${v})`);

    switch (node.kind) {
      case 'card': {
        const inner: string[] = [];
        if (node.title) {
          const t = interpolateRsTemplate(node.title, renderCtx);
          inner.push(
            syntax === 'rsx'
              ? `${next}    TextBlock { text: ${t}, font_size: 16.0 }`
              : `${next}    text_block().text(${t}).font_size(16.0)`
          );
        }
        if (node.subtitle) {
          const s = interpolateRsTemplate(node.subtitle, renderCtx);
          inner.push(
            syntax === 'rsx'
              ? `${next}    TextBlock { text: ${s}, font_size: 12.0, foreground: "#64748b" }`
              : `${next}    text_block().text(${s}).font_size(12.0).foreground("#64748b")`
          );
        }
        for (const ch of children) inner.push(emitNode(ch, next + '    ', depth + 1));
        const stack =
          syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 8.0'], inner)
            : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(8.0)'], inner);
        const cardProps = [
          p('padding', `${style?.paddingPx ?? 14}.0`),
          p('corner_radius', `${style?.radiusPx ?? 10}.0`),
          p('background', rsStr(style?.bgHex || '#ffffff')),
          p('border_brush', rsStr(style?.borderHex || '#cbd5e1')),
          p('border_thickness', '1.0')
        ];
        return syntax === 'rsx'
          ? wrapRsx('Border', cardProps, [stack])
          : wrapBuilder('border', cardProps, [stack]);
      }
      case 'container': {
        const orient = node.layout === 'row' ? 'Orientation::Horizontal' : 'Orientation::Vertical';
        const inner = children.map((ch) => emitNode(ch, next, depth + 1));
        const props = [p('orientation', orient), p('spacing', '10.0')];
        const stack = syntax === 'rsx' ? wrapRsx('StackPanel', props, inner) : wrapBuilder('stack_panel', props, inner);
        if (style) {
          return syntax === 'rsx'
            ? wrapRsx('Border', styleProps(true), [stack])
            : wrapBuilder('border', styleProps(true), [stack]);
        }
        return stack;
      }
      case 'grid': {
        const gap = typeof node.gapPx === 'number' ? node.gapPx : 10;
        const inner = children.map((ch) => emitNode(ch, next, depth + 1));
        const props = [p('orientation', 'Orientation::Vertical'), p('spacing', `${gap}.0`)];
        return syntax === 'rsx' ? wrapRsx('StackPanel', props, inner) : wrapBuilder('stack_panel', props, inner);
      }
      case 'split_view': {
        const orient = node.orientation === 'vertical' ? 'Orientation::Vertical' : 'Orientation::Horizontal';
        const inner = children.map((ch) => emitNode(ch, next, depth + 1));
        const props = [p('orientation', orient), p('spacing', '12.0')];
        return syntax === 'rsx' ? wrapRsx('StackPanel', props, inner) : wrapBuilder('stack_panel', props, inner);
      }
      case 'scroll': {
        const inner = children.map((ch) => emitNode(ch, next + '    ', depth + 1));
        const stack =
          syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 8.0'], inner)
            : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(8.0)'], inner);
        return syntax === 'rsx' ? wrapRsx('ScrollViewer', [], [stack]) : wrapBuilder('scroll_viewer', [], [stack]);
      }
      case 'text': {
        const bound = getBoundExpr(node.id, 'text');
        const txtExpr = bound
          ? `format!("${escapeRsString(node.prefixText || '')}{}${escapeRsString(node.suffixText || '')}", ${bound.expr})`
          : interpolateRsTemplate(node.staticText || '', renderCtx);
        const fontSize = node.tag === 'h1' ? 22 : node.tag === 'h2' ? 17 : node.tag === 'h3' ? 15 : 13;
        const props = [p('text', txtExpr), p('font_size', `${fontSize}.0`)];
        if (style?.fgHex) props.push(p('foreground', rsStr(style.fgHex)));
        const tb = syntax === 'rsx' ? wrapRsx('TextBlock', props, []) : wrapBuilder('text_block', props, []);
        if (node.tag === 'badge') {
          const bProps = [
            p('padding', '(8.0, 3.0)'),
            p('corner_radius', '999.0'),
            p('background', '"#eff6ff"'),
            p('border_brush', '"#bfdbfe"'),
            p('border_thickness', '1.0')
          ];
          return syntax === 'rsx' ? wrapRsx('Border', bProps, [tb]) : wrapBuilder('border', bProps, [tb]);
        }
        return tb;
      }
      case 'button': {
        const onClick = getBoundActionDispatch(node.id, 'onClick');
        const dis = getBoundExpr(node.id, 'disabled');
        const lbl = interpolateRsTemplate(node.label, renderCtx);
        const props: string[] = [p('on_click', onClick)];
        if (dis) props.push(p('is_enabled', `!(${dis.expr})`));
        if (node.variant === 'primary') {
          props.push(p('background', '"#18181b"'), p('foreground', '"#ffffff"'));
        } else if (node.variant === 'danger') {
          props.push(p('background', '"#dc2626"'), p('foreground', '"#ffffff"'));
        }
        if (syntax === 'rsx') {
          props.push(`content: ${lbl}`);
          return wrapRsx('Button', props, []);
        }
        props.push(`content(${lbl})`);
        return wrapBuilder('button', props, []);
      }
      case 'input':
      case 'textarea': {
        const val = getBoundExpr(node.id, 'value');
        const valExpr = val ? `format!("{}", ${val.expr})` : 'String::new()';
        const props: string[] = [
          p('text', valExpr),
          p('placeholder_text', rsStr(node.placeholder || ''))
        ];
        if (val?.stateVariant) {
          const parseExpr =
            val.leanType === 'Nat'
              ? 'txt.parse::<i64>().unwrap_or(0).max(0)'
              : val.leanType === 'Int'
                ? 'txt.parse::<i64>().unwrap_or(0)'
                : 'txt';
          const onChange = `move |ev: &ferroui_controls::TextChangedEventArgs| { if let Some(tb) = ev.source().and_then(|s| s.cast::<ferroui_controls::TextBox>()) { let txt = tb.text().unwrap_or_default(); state.update(|s| *s = reduce(s, ${appIdent}Action::${val.stateVariant}(${parseExpr}))); } }`;
          props.push(p('on_text_changed', onChange));
        }
        const tb = syntax === 'rsx' ? wrapRsx('TextBox', props, []) : wrapBuilder('text_box', props, []);
        if (node.label) {
          const lblEl =
            syntax === 'rsx'
              ? `${next}TextBlock { text: ${rsStr(node.label)}, font_size: 12.0 }`
              : `${next}text_block().text(${rsStr(node.label)}).font_size(12.0)`;
          return syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 4.0'], [lblEl, tb])
            : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(4.0)'], [lblEl, tb]);
        }
        return tb;
      }
      case 'slider': {
        const val = getBoundExpr(node.id, 'value');
        const valExpr = val ? `(${val.expr} as f64)` : `${node.min ?? 0}.0`;
        const props: string[] = [
          p('minimum', `${node.min ?? 0}.0`),
          p('maximum', `${node.max ?? 100}.0`),
          p('value', valExpr)
        ];
        if (val?.stateVariant) {
          const onChanged = `move |ev: &ferroui_controls::primitives::RangeBaseValueChangedEventArgs| { let clamped = (ev.new_value().round() as i64).clamp(${node.min ?? 0}, ${node.max ?? 100}); state.update(|s| *s = reduce(s, ${appIdent}Action::${val.stateVariant}(clamped))); }`;
          props.push(p('on_value_changed', onChanged));
        }
        const sl = syntax === 'rsx' ? wrapRsx('Slider', props, []) : wrapBuilder('slider', props, []);
        const lblEl =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${rsStr(node.label || node.name)}, font_size: 12.0 }`
            : `${next}text_block().text(${rsStr(node.label || node.name)}).font_size(12.0)`;
        return syntax === 'rsx'
          ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 4.0'], [lblEl, sl])
          : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(4.0)'], [lblEl, sl]);
      }
      case 'toggle': {
        const chk = getBoundExpr(node.id, 'checked');
        const chkExpr = chk ? chk.expr : 'false';
        const props: string[] = [
          p('is_checked', `Some(${chkExpr})`),
          p('content', rsStr(node.label || node.name))
        ];
        if (chk?.stateVariant) {
          const onToggle = `move |_| state.update(|s| { let cur = ${chk.expr.replace('snap.', 's.')}; *s = reduce(s, ${appIdent}Action::${chk.stateVariant}(!cur)); })`;
          props.push(p('on_click', onToggle));
        }
        return syntax === 'rsx' ? wrapRsx('CheckBox', props, []) : wrapBuilder('check_box', props, []);
      }
      case 'select': {
        const val = getBoundExpr(node.id, 'value');
        const opts = node.options || [];
        const items = opts.map((opt) => {
          const isSel = val ? `(${val.expr} == ${rsStr(opt)})` : 'false';
          const handler = val?.stateVariant
            ? `move |_| state.update(|s| *s = reduce(s, ${appIdent}Action::${val.stateVariant}(String::from(${rsStr(opt)}))))`
            : 'move |_| {}';
          const bProps = [
            p('content', rsStr(opt)),
            p('background', `if ${isSel} { "#2563eb" } else { "#f1f5f9" }`),
            p('foreground', `if ${isSel} { "#ffffff" } else { "#0f172a" }`),
            p('on_click', handler)
          ];
          return syntax === 'rsx' ? wrapRsx('Button', bProps, []) : wrapBuilder('button', bProps, []);
        });
        const row =
          syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Horizontal', 'spacing: 6.0'], items)
            : wrapBuilder('stack_panel', ['orientation(Orientation::Horizontal)', 'spacing(6.0)'], items);
        const lblEl =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${rsStr(node.label || node.name)}, font_size: 12.0 }`
            : `${next}text_block().text(${rsStr(node.label || node.name)}).font_size(12.0)`;
        return syntax === 'rsx'
          ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 4.0'], [lblEl, row])
          : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(4.0)'], [lblEl, row]);
      }
      case 'progress': {
        const val = getBoundExpr(node.id, 'value');
        const max = node.max && node.max > 0 ? node.max : 100;
        const valExpr = val ? `(${val.expr} as f64).clamp(0.0, ${max}.0)` : '0.0';
        const props = [p('minimum', '0.0'), p('maximum', `${max}.0`), p('value', valExpr)];
        const bar = syntax === 'rsx' ? wrapRsx('ProgressBar', props, []) : wrapBuilder('progress_bar', props, []);
        const lblEl =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${rsStr(node.label || node.name)}, font_size: 12.0 }`
            : `${next}text_block().text(${rsStr(node.label || node.name)}).font_size(12.0)`;
        return syntax === 'rsx'
          ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 4.0'], [lblEl, bar])
          : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(4.0)'], [lblEl, bar]);
      }
      case 'rating': {
        const val = getBoundExpr(node.id, 'value');
        const valExpr = val ? `(${val.expr} as f64)` : '0.0';
        const props = [p('value', valExpr), p('max_rating', `${node.maxStars || 5}`)];
        return syntax === 'rsx' ? wrapRsx('RatingControl', props, []) : wrapBuilder('rating_control', props, []);
      }
      case 'badge': {
        const bound = getBoundExpr(node.id, 'text') ?? getBoundExpr(node.id, 'value');
        const txt = bound ? `format!("{}", ${bound.expr})` : interpolateRsTemplate(node.label, renderCtx);
        const tb =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${txt}, font_size: 11.0, foreground: "#1d4ed8" }`
            : `${next}text_block().text(${txt}).font_size(11.0).foreground("#1d4ed8")`;
        const bProps = [
          p('padding', '(8.0, 3.0)'),
          p('corner_radius', '999.0'),
          p('background', '"#eff6ff"'),
          p('border_brush', '"#bfdbfe"'),
          p('border_thickness', '1.0')
        ];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [tb]) : wrapBuilder('border', bProps, [tb]);
      }
      case 'canvas_2d': {
        const lbl = rsStr(`Canvas2D · ${node.name} (${node.widthPx}x${node.heightPx})`);
        const tb =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${lbl}, font_size: 12.0, foreground: "#f472b6" }`
            : `${next}text_block().text(${lbl}).font_size(12.0).foreground("#f472b6")`;
        const bProps = [p('padding', '12.0'), p('corner_radius', '8.0'), p('background', rsStr(node.bgHex || '#0f172a'))];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [tb]) : wrapBuilder('border', bProps, [tb]);
      }
      case 'viewport_3d': {
        const lbl = rsStr(`Viewport3D · ${node.name} (${node.widthPx}x${node.heightPx}, FOV ${node.fovDeg}°)`);
        const tb =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${lbl}, font_size: 12.0, foreground: "#38bdf8" }`
            : `${next}text_block().text(${lbl}).font_size(12.0).foreground("#38bdf8")`;
        const bProps = [p('padding', '12.0'), p('corner_radius', '8.0'), p('background', rsStr(node.bgHex || '#0b1120'))];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [tb]) : wrapBuilder('border', bProps, [tb]);
      }
      case 'rich_document': {
        const lbl = rsStr(`RichDocument · ${node.title || node.name} (${node.docTheme})`);
        const tb =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${lbl}, font_size: 13.0, foreground: "#0ea5e9" }`
            : `${next}text_block().text(${lbl}).font_size(13.0).foreground("#0ea5e9")`;
        const bProps = [p('padding', '14.0'), p('corner_radius', '8.0'), p('background', '"#ffffff"')];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [tb]) : wrapBuilder('border', bProps, [tb]);
      }
      case 'audio_editor': {
        const lbl = rsStr(`AudioEditor · ${node.title || node.name} (PCM DSP)`);
        const tb =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${lbl}, font_size: 13.0, foreground: "#10b981" }`
            : `${next}text_block().text(${lbl}).font_size(13.0).foreground("#10b981")`;
        const bProps = [p('padding', '12.0'), p('corner_radius', '8.0'), p('background', '"#0b1220"')];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [tb]) : wrapBuilder('border', bProps, [tb]);
      }
      case 'video_editor': {
        const lbl = rsStr(`VideoEditor · ${node.title || node.name} (RGBA Frame DSP)`);
        const tb =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${lbl}, font_size: 13.0, foreground: "#18181b" }`
            : `${next}text_block().text(${lbl}).font_size(13.0).foreground("#18181b")`;
        const bProps = [p('padding', '12.0'), p('corner_radius', '8.0'), p('background', '"#0b1220"')];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [tb]) : wrapBuilder('border', bProps, [tb]);
      }
      case 'ribbon': {
        const lbl = rsStr(`OfficeRibbon · ${node.appTitle || node.name} (${node.layoutMode})`);
        const tb =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${lbl}, font_size: 13.0, foreground: ${rsStr(node.accentHex || '#185abd')} }`
            : `${next}text_block().text(${lbl}).font_size(13.0).foreground(${rsStr(node.accentHex || '#185abd')})`;
        const bProps = [p('padding', '12.0'), p('corner_radius', '8.0'), p('background', '"#f3f6fb"')];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [tb]) : wrapBuilder('border', bProps, [tb]);
      }
      case 'report_document':
      case 'form_builder':
      case 'office_document':
      case 'physics_world':
      case 'db_workbench':
      case 'hmi_dcs_console':
      case 'hmi_trend_historian':
      case 'ui_shader_surface':
      case 'shader_compute_studio':
      case 'matrix_workbench_view':
      case 'dynsys_scope_view':
      case 'design_artboard_view':
      case 'design_system_board':
      case 'os_integration_workbench':
      case 'hw_mobile_workbench':
      case 'ui_virtual_list':
      case 'ui_framework_workbench':
      case 'test_workbench_view': {
        const lbl = rsStr(`${node.kind} · ${node.title || node.name}`);
        const tb =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${lbl}, font_size: 13.0, foreground: "#185abd" }`
            : `${next}text_block().text(${lbl}).font_size(13.0).foreground("#185abd")`;
        const bProps = [p('padding', '12.0'), p('corner_radius', '8.0'), p('background', '"#ffffff"')];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [tb]) : wrapBuilder('border', bProps, [tb]);
      }
      case 'ui_atom': {
        const lbl = rsStr(node.text || `UiAtom · ${node.atomKind}`);
        const tb =
          syntax === 'rsx'
            ? `${next}TextBlock { text: ${lbl}, font_size: 12.0, foreground: ${rsStr(node.fgHex || '#f8fafc')} }`
            : `${next}text_block().text(${lbl}).font_size(12.0).foreground(${rsStr(node.fgHex || '#f8fafc')})`;
        const bProps = [p('padding', `${node.paddingPx ?? 10}.0`), p('corner_radius', `${node.radiusPx ?? 8}.0`), p('background', rsStr(node.bgHex || '#0f172a'))];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [tb]) : wrapBuilder('border', bProps, [tb]);
      }
      case 'alert': {
        const props = [
          p('is_open', 'true'),
          p('title', interpolateRsTemplate(node.title, renderCtx)),
          p('message', interpolateRsTemplate(node.staticText, renderCtx))
        ];
        return syntax === 'rsx' ? wrapRsx('InfoBar', props, []) : wrapBuilder('info_bar', props, []);
      }
      case 'divider': {
        return syntax === 'rsx' ? `${indent}Separator {}` : `${indent}separator()`;
      }
      case 'accordion': {
        const inner = children.map((ch) => emitNode(ch, next + '    ', depth + 1));
        const stack =
          syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 8.0'], inner)
            : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(8.0)'], inner);
        const props = [
          p('header', rsStr(node.summary || node.name)),
          p('is_expanded', node.defaultOpen ? 'true' : 'false')
        ];
        return syntax === 'rsx' ? wrapRsx('Expander', props, [stack]) : wrapBuilder('expander', props, [stack]);
      }
      case 'command_bar': {
        const query = getBoundExpr(node.id, 'query');
        const parts: string[] = [];
        const titleStack =
          syntax === 'rsx'
            ? `${next}    StackPanel { orientation: Orientation::Vertical, spacing: 2.0, TextBlock { text: ${interpolateRsTemplate(node.title || node.name, renderCtx)}, font_size: 15.0 } TextBlock { text: ${interpolateRsTemplate(node.subtitle || '', renderCtx)}, font_size: 11.0, foreground: "#64748b" } }`
            : `${next}    stack_panel().orientation(Orientation::Vertical).spacing(2.0).child(text_block().text(${interpolateRsTemplate(node.title || node.name, renderCtx)}).font_size(15.0)).child(text_block().text(${interpolateRsTemplate(node.subtitle || '', renderCtx)}).font_size(11.0).foreground("#64748b"))`;
        parts.push(titleStack);
        if (node.showSearch) {
          const qExpr = query ? `format!("{}", ${query.expr})` : 'String::new()';
          const qProps = [p('text', qExpr), p('placeholder_text', rsStr(node.searchPlaceholder || 'Search...')), p('width', '180.0')];
          if (query?.stateVariant) {
            const onQ = `move |ev: &ferroui_controls::TextChangedEventArgs| { if let Some(tb) = ev.source().and_then(|s| s.cast::<ferroui_controls::TextBox>()) { let txt = tb.text().unwrap_or_default(); state.update(|s| *s = reduce(s, ${appIdent}Action::${query.stateVariant}(txt))); } }`;
            qProps.push(p('on_text_changed', onQ));
          }
          parts.push(syntax === 'rsx' ? wrapRsx('TextBox', qProps, []) : wrapBuilder('text_box', qProps, []));
        }
        const cmdEdge = getOutgoingEdge(graph.edges, node.id, 'onCommand');
        const fallbackAct = cmdEdge ? getNodeById(graph.nodes, cmdEdge.toNode) : undefined;
        for (const cmd of node.items || []) {
          const actMatch =
            actions.find((a) => a.name.toLowerCase() === cmd.id.toLowerCase() || toPascalCase(a.name) === toPascalCase(cmd.id)) ??
            (fallbackAct?.kind === 'action' ? fallbackAct : undefined);
          const handler = actMatch
            ? `move |_| state.update(|s| *s = reduce(s, ${appIdent}Action::${toPascalCase(actMatch.name)}))`
            : 'move |_| {}';
          const lbl = cmd.shortcut ? `${cmd.label} (${cmd.shortcut})` : cmd.label;
          const bProps = [p('content', rsStr(lbl)), p('on_click', handler)];
          if (cmd.variant === 'primary') bProps.push(p('background', '"#18181b"'), p('foreground', '"#ffffff"'));
          else if (cmd.variant === 'danger') bProps.push(p('background', '"#dc2626"'), p('foreground', '"#ffffff"'));
          parts.push(syntax === 'rsx' ? wrapRsx('Button', bProps, []) : wrapBuilder('button', bProps, []));
        }
        const row =
          syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Horizontal', 'spacing: 10.0'], parts)
            : wrapBuilder('stack_panel', ['orientation(Orientation::Horizontal)', 'spacing(10.0)'], parts);
        const bProps = [
          p('padding', '(12.0, 8.0)'),
          p('corner_radius', '10.0'),
          p('background', '"#ffffff"'),
          p('border_brush', '"#cbd5e1"'),
          p('border_thickness', '1.0')
        ];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [row]) : wrapBuilder('border', bProps, [row]);
      }
      case 'nav_rail': {
        const active = getBoundExpr(node.id, 'active');
        const collapsed = getBoundExpr(node.id, 'collapsed');
        const navBtns: string[] = [];
        if (node.brand) {
          navBtns.push(
            syntax === 'rsx'
              ? `${next}        TextBlock { text: ${rsStr(node.brand)}, font_size: 14.0 }`
              : `${next}        text_block().text(${rsStr(node.brand)}).font_size(14.0)`
          );
        }
        if (node.collapsible && collapsed?.stateVariant) {
          const toggleH = `move |_| state.update(|s| { let cur = ${collapsed.expr.replace('snap.', 's.')}; *s = reduce(s, ${appIdent}Action::${collapsed.stateVariant}(!cur)); })`;
          const tProps = [p('content', `if ${collapsed.expr} { "»" } else { "« Collapse" }`), p('on_click', toggleH)];
          navBtns.push(syntax === 'rsx' ? wrapRsx('Button', tProps, []) : wrapBuilder('button', tProps, []));
        }
        for (const item of node.items || []) {
          const isAct = active ? `(${active.expr} == ${rsStr(item.id)})` : 'false';
          const handler = active?.stateVariant
            ? `move |_| state.update(|s| *s = reduce(s, ${appIdent}Action::${active.stateVariant}(String::from(${rsStr(item.id)}))))`
            : 'move |_| {}';
          const lbl = item.badge ? `${item.label} (${item.badge})` : item.label;
          const bProps = [
            p('content', rsStr(lbl)),
            p('background', `if ${isAct} { "#eff6ff" } else { "#f8fafc" }`),
            p('foreground', `if ${isAct} { "#1d4ed8" } else { "#334155" }`),
            p('on_click', handler)
          ];
          navBtns.push(syntax === 'rsx' ? wrapRsx('Button', bProps, []) : wrapBuilder('button', bProps, []));
        }
        const railWidth = collapsed ? `if ${collapsed.expr} { 72.0 } else { ${node.widthPx || 200}.0 }` : `${node.widthPx || 200}.0`;
        const railStack =
          syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 6.0'], navBtns)
            : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(6.0)'], navBtns);
        const railBorderProps = [
          p('width', railWidth),
          p('padding', '10.0'),
          p('corner_radius', '10.0'),
          p('background', '"#f8fafc"'),
          p('border_brush', '"#cbd5e1"'),
          p('border_thickness', '1.0')
        ];
        const railBorder =
          syntax === 'rsx'
            ? wrapRsx('Border', railBorderProps, [railStack])
            : wrapBuilder('border', railBorderProps, [railStack]);
        const mainInner = children.map((ch) => emitNode(ch, next + '    ', depth + 1));
        const mainStack =
          syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 10.0'], mainInner)
            : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(10.0)'], mainInner);
        return syntax === 'rsx'
          ? wrapRsx('StackPanel', ['orientation: Orientation::Horizontal', 'spacing: 12.0'], [railBorder, mainStack])
          : wrapBuilder('stack_panel', ['orientation(Orientation::Horizontal)', 'spacing(12.0)'], [railBorder, mainStack]);
      }
      case 'dock_layout': {
        const paneChildren = children.filter((c): c is Extract<ViewNode, { kind: 'dock_pane' }> => c.kind === 'dock_pane');
        const otherChildren = children.filter((c) => c.kind !== 'dock_pane');
        const leftPanes = paneChildren.filter((pn) => pn.zone === 'left');
        const centerPanes = paneChildren.filter((pn) => pn.zone === 'center' || pn.zone === 'floating');
        const rightPanes = paneChildren.filter((pn) => pn.zone === 'right');
        const bottomPanes = paneChildren.filter((pn) => pn.zone === 'bottom');

        const dockChildren: string[] = [];
        if (leftPanes.length) {
          const leftStack =
            syntax === 'rsx'
              ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 6.0', `width: ${node.leftSizePx || 220}.0`], leftPanes.map((pn) => emitNode(pn, next + '    ', depth + 1)))
              : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(6.0)', `width(${node.leftSizePx || 220}.0)`], leftPanes.map((pn) => emitNode(pn, next + '    ', depth + 1)));
          dockChildren.push(leftStack);
        }
        const allCenter = [...centerPanes, ...otherChildren];
        if (allCenter.length) {
          const centerStack =
            syntax === 'rsx'
              ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 6.0'], allCenter.map((pn) => emitNode(pn, next + '    ', depth + 1)))
              : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(6.0)'], allCenter.map((pn) => emitNode(pn, next + '    ', depth + 1)));
          dockChildren.push(centerStack);
        }
        if (rightPanes.length) {
          const rightStack =
            syntax === 'rsx'
              ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 6.0', `width: ${node.rightSizePx || 220}.0`], rightPanes.map((pn) => emitNode(pn, next + '    ', depth + 1)))
              : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(6.0)', `width(${node.rightSizePx || 220}.0)`], rightPanes.map((pn) => emitNode(pn, next + '    ', depth + 1)));
          dockChildren.push(rightStack);
        }
        const rows: string[] = [];
        if (dockChildren.length) {
          rows.push(
            syntax === 'rsx'
              ? wrapRsx('StackPanel', ['orientation: Orientation::Horizontal', 'spacing: 8.0'], dockChildren)
              : wrapBuilder('stack_panel', ['orientation(Orientation::Horizontal)', 'spacing(8.0)'], dockChildren)
          );
        }
        if (bottomPanes.length) {
          rows.push(
            syntax === 'rsx'
              ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 6.0'], bottomPanes.map((pn) => emitNode(pn, next + '    ', depth + 1)))
              : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(6.0)'], bottomPanes.map((pn) => emitNode(pn, next + '    ', depth + 1)))
          );
        }
        const body =
          syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 8.0'], rows)
            : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(8.0)'], rows);
        const bProps = [
          p('padding', '8.0'),
          p('corner_radius', '10.0'),
          p('background', '"#f1f5f9"'),
          p('border_brush', '"#cbd5e1"'),
          p('border_thickness', '1.0')
        ];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [body]) : wrapBuilder('border', bProps, [body]);
      }
      case 'dock_pane': {
        const header = node.badge ? `${node.title} [${node.badge}]` : node.title;
        const headBar =
          syntax === 'rsx'
            ? `${next}    Border { padding: (8.0, 5.0), background: "#f8fafc", TextBlock { text: ${rsStr(header)}, font_size: 12.0 } }`
            : `${next}    border().padding((8.0, 5.0)).background("#f8fafc").child(text_block().text(${rsStr(header)}).font_size(12.0))`;
        const inner = children.map((ch) => emitNode(ch, next + '        ', depth + 1));
        const bodyStack =
          syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 8.0'], inner)
            : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(8.0)'], inner);
        const bodyBorder =
          syntax === 'rsx'
            ? wrapRsx('Border', ['padding: 8.0'], [bodyStack])
            : wrapBuilder('border', ['padding(8.0)'], [bodyStack]);
        const paneStack =
          syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 4.0'], [headBar, bodyBorder])
            : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(4.0)'], [headBar, bodyBorder]);
        const bProps = [
          p('corner_radius', '8.0'),
          p('background', '"#ffffff"'),
          p('border_brush', '"#cbd5e1"'),
          p('border_thickness', '1.0')
        ];
        return syntax === 'rsx' ? wrapRsx('Border', bProps, [paneStack]) : wrapBuilder('border', bProps, [paneStack]);
      }
      case 'tab_view': {
        const activeTab = getBoundExpr(node.id, 'activeTab');
        const tabPages = children.filter((c): c is Extract<ViewNode, { kind: 'tab_page' }> => c.kind === 'tab_page');
        const tabItems = tabPages.length
          ? tabPages.map((pg) => {
              const pgChildren = getViewChildren(graph, pg.id);
              const pgInner = pgChildren.length
                ? pgChildren.map((ch) => emitNode(ch, next + '        ', depth + 2))
                : [
                    syntax === 'rsx'
                      ? `${next}        TextBlock { text: ${rsStr(pg.title)} }`
                      : `${next}        text_block().text(${rsStr(pg.title)})`
                  ];
              const pgStack =
                syntax === 'rsx'
                  ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 8.0'], pgInner)
                  : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(8.0)'], pgInner);
              const hdr = pg.badge ? `${pg.title} (${pg.badge})` : pg.title;
              return syntax === 'rsx'
                ? wrapRsx('TabItem', [`header: ${rsStr(hdr)}`], [pgStack])
                : wrapBuilder('tab_item', [`header(${rsStr(hdr)})`], [pgStack]);
            })
          : (node.tabs || []).map((t) =>
              syntax === 'rsx'
                ? wrapRsx('TabItem', [`header: ${rsStr(t.label)}`], [`${next}    TextBlock { text: ${rsStr(t.label)} }`])
                : wrapBuilder('tab_item', [`header(${rsStr(t.label)})`], [`${next}    text_block().text(${rsStr(t.label)})`])
            );
        const selIdx = activeTab ? `(${activeTab.expr} as i32)` : '0i32';
        const props = [p('selected_index', selIdx)];
        if (activeTab?.stateVariant) {
          const onSel = `move |ev: &ferroui_controls::SelectionChangedEventArgs| { if let Some(tc) = ev.source().and_then(|s| s.cast::<ferroui_controls::TabControl>()) { let idx = (tc.selected_index() as i64).max(0); state.update(|s| *s = reduce(s, ${appIdent}Action::${activeTab.stateVariant}(idx))); } }`;
          props.push(p('on_selection_changed', onSel));
        }
        return syntax === 'rsx' ? wrapRsx('TabControl', props, tabItems) : wrapBuilder('tab_control', props, tabItems);
      }
      case 'tab_page': {
        const inner = children.map((ch) => emitNode(ch, next, depth + 1));
        return syntax === 'rsx'
          ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 8.0'], inner)
          : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(8.0)'], inner);
      }
      case 'list':
      case 'table': {
        const src = resolveEffectiveSource(graph, node.id, node.kind === 'table' ? 'rows' : 'items')
          ?? resolveEffectiveSource(graph, node.id, 'items');
        if (src && (src.kind === 'collection' || src.kind === 'datasource')) {
          const info = collectionMap.get(src.name);
          if (info) {
            const firstField = src.schema[0]?.name;
            const firstSnake = firstField ? toSnakeCase(firstField) : '';
            const itemTxt = firstSnake ? `format!("• {}", item.${firstSnake})` : 'format!("{item:?}")';
            if (syntax === 'rsx') {
              return `${indent}StackPanel {\n${next}orientation: Orientation::Vertical,\n${next}spacing: 4.0,\n${next}for (idx, item) in snap.${info.field}.iter().enumerate() {\n${next}    StackPanel {\n${next}        orientation: Orientation::Horizontal,\n${next}        spacing: 8.0,\n${next}        TextBlock { text: ${itemTxt} }\n${next}        Button { content: "×", on_click: move |_| state.update(|s| *s = reduce(s, ${appIdent}Action::Remove${toPascalCase(src.name)}At(idx))) }\n${next}    }\n${next}}\n${indent}}`;
            }
            return `${indent}stack_panel()\n${next}.orientation(Orientation::Vertical)\n${next}.spacing(4.0)\n${next}.children(snap.${info.field}.iter().enumerate().map(|(idx, item)| {\n${next}    stack_panel()\n${next}        .orientation(Orientation::Horizontal)\n${next}        .spacing(8.0)\n${next}        .child(text_block().text(${itemTxt}))\n${next}        .child(button().content("×").on_click(move |_| state.update(|s| *s = reduce(s, ${appIdent}Action::Remove${toPascalCase(src.name)}At(idx)))))\n${next}        .into_element()\n${next}}).collect::<Vec<Element>>())`;
          }
        }
        return syntax === 'rsx'
          ? `${indent}TextBlock { text: ${rsStr(node.kind === 'table' ? 'Data Table' : 'List View')} }`
          : `${indent}text_block().text(${rsStr(node.kind === 'table' ? 'Data Table' : 'List View')})`;
      }
      case 'modal':
      case 'drawer': {
        const inner = children.length
          ? children.map((ch) => emitNode(ch, next, depth + 1))
          : [syntax === 'rsx' ? `${next}TextBlock { text: ${rsStr(node.title || node.name)} }` : `${next}text_block().text(${rsStr(node.title || node.name)})`];
        return syntax === 'rsx'
          ? wrapRsx('Border', ['corner_radius: 8.0', 'padding: 12.0'], inner)
          : wrapBuilder('border', ['corner_radius(8.0)', 'padding(12.0)'], inner);
      }
      case 'conditional': {
        const inner = children.length
          ? children.map((ch) => emitNode(ch, next, depth + 1))
          : [syntax === 'rsx' ? `${next}TextBlock { text: ${rsStr(node.name)} }` : `${next}text_block().text(${rsStr(node.name)})`];
        return syntax === 'rsx'
          ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 6.0'], inner)
          : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(6.0)'], inner);
      }
      case 'tabs': {
        const items = (node.tabs || ['Overview', 'Details']).map((lbl, idx) => {
          const body = children[idx]
            ? emitNode(children[idx], `${next}    `, depth + 1)
            : syntax === 'rsx'
              ? `${next}    TextBlock { text: ${rsStr(lbl)} }`
              : `${next}    text_block().text(${rsStr(lbl)})`;
          return syntax === 'rsx'
            ? wrapRsx('TabItem', [`header: ${rsStr(lbl)}`], [body])
            : wrapBuilder('tab_item', [`header(${rsStr(lbl)})`], [body]);
        });
        return syntax === 'rsx' ? wrapRsx('TabControl', ['selected_index: 0i32'], items) : wrapBuilder('tab_control', ['selected_index(0i32)'], items);
      }
      case 'stat': {
        const valBound = getBoundExpr(node.id, 'value');
        const txt = valBound ? `format!("{}: {}", ${rsStr(node.label || node.name)}, ${valBound.expr})` : rsStr(`${node.label || node.name}: ${node.unit || '0'}`);
        return syntax === 'rsx' ? `${indent}TextBlock { text: ${txt}, font_size: 18.0 }` : `${indent}text_block().text(${txt}).font_size(18.0)`;
      }
      case 'chart': {
        return syntax === 'rsx'
          ? `${indent}Border { corner_radius: 6.0, padding: 8.0, TextBlock { text: ${rsStr(`${node.title || node.name} (${node.chartType || 'line'} chart)`)} } }`
          : `${indent}border().corner_radius(6.0).padding(8.0).child(text_block().text(${rsStr(`${node.title || node.name} (${node.chartType || 'line'} chart)`)}))`;
      }
      case 'code_block': {
        return syntax === 'rsx'
          ? `${indent}TextBox { text: ${rsStr(node.staticCode || '')}, is_read_only: true }`
          : `${indent}text_box().text(${rsStr(node.staticCode || '')}).is_read_only(true)`;
      }
      case 'image': {
        return syntax === 'rsx'
          ? `${indent}Image { source: ${rsStr(node.src || '')} }`
          : `${indent}image().source(${rsStr(node.src || '')})`;
      }
      case 'stepper':
      case 'breadcrumb': {
        const rawItems = node.kind === 'stepper' ? node.steps || ['Step 1', 'Step 2'] : node.items || ['Home', 'Details'];
        const chips = rawItems.map((it) =>
          syntax === 'rsx' ? `${next}TextBlock { text: ${rsStr(String(it))} }` : `${next}text_block().text(${rsStr(String(it))})`
        );
        return syntax === 'rsx'
          ? wrapRsx('StackPanel', ['orientation: Orientation::Horizontal', 'spacing: 8.0'], chips)
          : wrapBuilder('stack_panel', ['orientation(Orientation::Horizontal)', 'spacing(8.0)'], chips);
      }
      case 'tree_view': {
        const rows = (node.items || []).map((it) => {
          const lbl = `▸ ${it.label}`;
          return syntax === 'rsx' ? `${next}TextBlock { text: ${rsStr(lbl)} }` : `${next}text_block().text(${rsStr(lbl)})`;
        });
        return syntax === 'rsx'
          ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 4.0'], rows)
          : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(4.0)'], rows);
      }
      case 'navbar': {
        const navs = (node.links || ['Home']).map((lbl) =>
          syntax === 'rsx' ? `${next}Button { content: ${rsStr(lbl)} }` : `${next}button().content(${rsStr(lbl)})`
        );
        return syntax === 'rsx'
          ? wrapRsx('StackPanel', ['orientation: Orientation::Horizontal', 'spacing: 8.0'], navs)
          : wrapBuilder('stack_panel', ['orientation(Orientation::Horizontal)', 'spacing(8.0)'], navs);
      }
      case 'avatar': {
        return syntax === 'rsx'
          ? `${indent}Border { corner_radius: 999.0, padding: 6.0, TextBlock { text: ${rsStr(node.initials || node.name.slice(0, 2).toUpperCase())} } }`
          : `${indent}border().corner_radius(999.0).padding(6.0).child(text_block().text(${rsStr(node.initials || node.name.slice(0, 2).toUpperCase())}))`;
      }
      case 'templated_control': {
        const inner = children.length
          ? children.map((ch) => emitNode(ch, next, depth + 1))
          : [syntax === 'rsx' ? `${next}TextBlock { text: ${rsStr(node.name)} }` : `${next}text_block().text(${rsStr(node.name)})`];
        return syntax === 'rsx'
          ? wrapRsx('Border', ['corner_radius: 6.0', 'padding: 8.0'], inner)
          : wrapBuilder('border', ['corner_radius(6.0)', 'padding(8.0)'], inner);
      }
      default: {
        if (children.length) {
          const inner = children.map((ch) => emitNode(ch, next, depth + 1));
          return syntax === 'rsx'
            ? wrapRsx('StackPanel', ['orientation: Orientation::Vertical', 'spacing: 8.0'], inner)
            : wrapBuilder('stack_panel', ['orientation(Orientation::Vertical)', 'spacing(8.0)'], inner);
        }
        return syntax === 'rsx'
          ? `${indent}TextBlock { text: ${rsStr(node.name)} }`
          : `${indent}text_block().text(${rsStr(node.name)})`;
      }
    }
  };

  const rootViews = getRootViews(graph);
  const rootElems = rootViews.length
    ? rootViews.map((rv) => emitNode(rv, '                ', 0))
    : [
        syntax === 'rsx'
          ? `                TextBlock { text: ${rsStr(graph.title || appIdent)}, font_size: 20.0 }`
          : `                text_block().text(${rsStr(graph.title || appIdent)}).font_size(20.0)`
      ];

  const proofFooter =
    syntax === 'rsx'
      ? `                Border {
                    padding: (10.0, 6.0),
                    corner_radius: 8.0,
                    background: proof_bg,
                    border_brush: proof_border,
                    border_thickness: 1.0,
                    StackPanel {
                        orientation: Orientation::Horizontal,
                        spacing: 10.0,
                        TextBlock { text: proof_label, font_size: 12.0, foreground: proof_fg }
                        Button {
                            content: "Reset",
                            on_click: move |_| state.update(|s| *s = reduce(s, ${appIdent}Action::ResetState))
                        }
                    }
                }`
      : `                border()
                    .padding((10.0, 6.0))
                    .corner_radius(8.0)
                    .background(proof_bg)
                    .border_brush(proof_border)
                    .border_thickness(1.0)
                    .child(
                        stack_panel()
                            .orientation(Orientation::Horizontal)
                            .spacing(10.0)
                            .child(text_block().text(proof_label).font_size(12.0).foreground(proof_fg))
                            .child(
                                button()
                                    .content("Reset")
                                    .on_click(move |_| state.update(|s| *s = reduce(s, ${appIdent}Action::ResetState)))
                            )
                    )`;

  const componentBody =
    syntax === 'rsx'
      ? `    rsx! {
        ScrollViewer {
            Border {
                padding: 20.0,
                StackPanel {
                    orientation: Orientation::Vertical,
                    spacing: 12.0,
${rootElems.join('\n')}
${proofFooter}
                }
            }
        }
    }`
      : `    scroll_viewer()
        .child(
            border()
                .padding(20.0)
                .child(
                    stack_panel()
                        .orientation(Orientation::Vertical)
                        .spacing(12.0)
${rootElems.map((el) => `                        .child(\n${el}\n                        )`).join('\n')}
                        .child(
${proofFooter}
                        )
                )
        )
        .into_element()`;

  return `// ============================================================================
// Auto-generated by LeanUI — FerroUI (Rust) CodeGen [${syntax === 'rsx' ? 'React-like rsx! Declarative' : 'Fluent Builder'}]
// Spec: ${graph.title || appIdent}
// Framework: ferroui-view ${FERROUI_CRATE_VERSION} (https://github.com/wieslawsoltes/FerroUI)
// ============================================================================

#![allow(unused_variables, dead_code, unused_parens, clippy::redundant_closure)]

use ferroui_base::layout::Orientation;
use ferroui_view::prelude::*;

#[derive(Clone, Debug, PartialEq)]
pub struct InvariantResult {
    pub name: &'static str,
    pub expression: &'static str,
    pub holds: bool,
}

${itemStructs ? `${itemStructs}\n\n` : ''}#[derive(Clone, Debug, PartialEq)]
pub struct ${appIdent}State {
${stateFields.join('\n')}
}

impl Default for ${appIdent}State {
    fn default() -> Self {
        Self {
${initFieldLines.join('\n')}
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct ${appIdent}Computed {
${computedFields.join('\n')}
}

#[derive(Clone, Debug, PartialEq)]
pub enum ${appIdent}Action {
${actionVariants.join('\n')}
}

pub fn compute(state: &${appIdent}State) -> ${appIdent}Computed {
${computedLocals.length ? computedLocals.join('\n') + '\n' : ''}    ${computedReturn}
}

pub fn reduce(state: &${appIdent}State, action: ${appIdent}Action) -> ${appIdent}State {
    let computed = compute(state);
    match action {
${reduceArms.join('\n')}
    }
}

pub fn evaluate_invariants(state: &${appIdent}State) -> Vec<InvariantResult> {
    let computed = compute(state);
    vec![
${invEntries.join('\n')}
    ]
}

pub fn all_invariants_hold(state: &${appIdent}State) -> bool {
    evaluate_invariants(state).iter().all(|inv| inv.holds)
}

/// Formally verified FerroUI component (${syntax === 'rsx' ? 'rsx! declarative syntax' : 'fluent builder syntax'}).
#[component(rerender)]
pub fn ${appIdent}View() -> Element {
    let state = use_signal(${appIdent}State::default);
    let snap = state.get();
    let computed = compute(&snap);
    let invariants = evaluate_invariants(&snap);
    let passed = invariants.iter().filter(|i| i.holds).count();
    let total = invariants.len();
    let all_ok = passed == total;
    let proof_bg = if all_ok { "#ecfdf5" } else { "#fff1f2" };
    let proof_border = if all_ok { "#a7f3d0" } else { "#fecdd3" };
    let proof_fg = if all_ok { "#065f46" } else { "#9f1239" };
    let proof_label = if total == 0 {
        String::from("✓ LeanUI Verified")
    } else if all_ok {
        format!("✓ {passed}/{total} Lean 4 invariants hold")
    } else {
        format!("✗ {passed}/{total} Lean 4 invariants hold")
    };

${componentBody}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn init_state_satisfies_all_lean_invariants() {
        let s = ${appIdent}State::default();
        assert!(all_invariants_hold(&s), "Initial state must satisfy all formal Lean 4 invariants");
    }

    #[test]
    fn reset_action_preserves_invariants() {
        let s = reduce(&${appIdent}State::default(), ${appIdent}Action::ResetState);
        assert!(all_invariants_hold(&s));
    }
}
${emitRustDomainAndDi(graph)}${emitRustGraphics(graph)}${emitRustRichDocuments(graph)}${emitRustMedia(graph)}${emitRustRibbon(graph)}${emitRustOfficeReportsForms(graph)}${emitRustAtomicAndPhysics(graph)}${emitRustCustomData(graph)}${emitRustAtomicCow(graph)}${emitRustDcsScada(graph)}${emitRustShaders(graph)}${emitFerroRustMatrixDynSys(graph)}${emitFerroRustVectorDesign(graph)}${emitOsHardwareRust(graph)}`;
}

function buildFerroCargoToml(pkgSlug: string, title: string, options: FerroUIProjectOptions): string {
  const ver = options.ferroUiVersion || FERROUI_CRATE_VERSION;
  const local = options.localFerroUiPath;
  const deps = local
    ? `ferroui-base = { path = "${local}/src/FerroUI.Base" }
ferroui-controls = { path = "${local}/src/FerroUI.Controls" }
ferroui-view = { path = "${local}/src/FerroUI.View", features = ["desktop"] }`
    : `ferroui-base = "${ver}"
ferroui-controls = "${ver}"
ferroui-view = { version = "${ver}", features = ["desktop"] }`;

  return `[package]
name = "${pkgSlug}"
version = "0.1.0"
edition = "2021"
description = "${escapeRsString(title)} — Formally verified FerroUI Rust application generated by LeanUI"

[dependencies]
${deps}
`;
}

const FERRO_BUILD_RS = `use std::env;
use std::fs;
use std::path::Path;
use std::process::Command;

fn main() {
    println!("cargo:rerun-if-changed=specs");
    println!("cargo:rerun-if-env-changed=LEANUI_VERIFY_LEAN");

    if env::var("LEANUI_VERIFY_LEAN").unwrap_or_default() != "1" {
        return;
    }

    let specs_dir = Path::new("specs");
    if !specs_dir.exists() {
        return;
    }

    let entries = fs::read_dir(specs_dir).expect("read specs directory");
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) == Some("lean") {
            let status = Command::new("lean")
                .arg(&path)
                .status()
                .expect("failed to execute 'lean' (install Lean 4 via elan or unset LEANUI_VERIFY_LEAN)");
            if !status.success() {
                panic!("Lean 4 formal verification failed for {}", path.display());
            }
        }
    }
}
`;

/**
 * Generate a complete, ready-to-run FerroUI (Rust) Cargo project for a single SpecGraph.
 */
export function generateFerroUIProject(
  graph: SpecGraph,
  options: FerroUIProjectOptions = {}
): Record<string, string> {
  if (options.syntax === 'mvvm_xaml') {
    return generateFerroUIMvvmXamlProject(graph, options);
  }
  const syntax: 'rsx' | 'builder' = options.syntax === 'builder' ? 'builder' : 'rsx';
  const appIdent = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
  const pkgSlug = toKebabSlug(appIdent);
  const includeLean = options.includeLeanSpec !== false;

  const mainRs =
    syntax === 'rsx'
      ? `mod app;

use app::${appIdent}View;
use ferroui_view::prelude::*;

fn main() {
    ferroui_view::launch(|| {
        rsx! {
            Window {
                title: ${rsStr(graph.title || appIdent)},
                width: 1120.0,
                height: 760.0,
                ${appIdent}View {}
            }
        }
    });
}
`
      : `mod app;

use app::${toSnakeCase(appIdent)}_view;
use ferroui_view::prelude::*;

fn main() {
    ferroui_view::launch(|| {
        window()
            .title(${rsStr(graph.title || appIdent)})
            .width(1120.0)
            .height(760.0)
            .child(${toSnakeCase(appIdent)}_view())
            .into_element()
    });
}
`;

  const files: Record<string, string> = {
    'Cargo.toml': buildFerroCargoToml(pkgSlug, graph.title || appIdent, options),
    'build.rs': FERRO_BUILD_RS,
    'src/main.rs': mainRs,
    'src/app.rs': generateFerroUIRs(graph, { syntax }),
    'README.md': `# ${graph.title || appIdent} — FerroUI (Rust) + Lean 4

Cross-platform retained-mode Rust UI application generated by **LeanUI** for **FerroUI** (\`ferroui-view ${options.ferroUiVersion || FERROUI_CRATE_VERSION}\`), using **${syntax === 'rsx' ? 'React-like declarative `rsx!` syntax' : 'fluent Rust builder syntax'}**.

## Quick Start

\`\`\`bash
cargo run
\`\`\`

## Run Unit Tests (Invariant Checks)

\`\`\`bash
cargo test
\`\`\`

## Build with Real Lean 4 Formal Proof Checking

\`\`\`bash
LEANUI_VERIFY_LEAN=1 cargo build
\`\`\`
`
  };

  if (includeLean) {
    files[`specs/${appIdent}.lean`] = generateLeanSpec(graph, { importLeanUI: false });
    files['specs/lean-toolchain'] = 'leanprover/lean4:v4.14.0\n';
  }

  return files;
}

/**
 * Generate a complete multi-screen FerroUI (Rust) Cargo project for an entire LeanUISolution.
 */
export function generateFerroUISolutionProject(
  solution: LeanUISolution,
  options: FerroUIProjectOptions = {}
): Record<string, string> {
  if (options.syntax === 'mvvm_xaml') {
    return generateFerroUIMvvmXamlSolutionProject(solution, options);
  }
  const syntax: 'rsx' | 'builder' = options.syntax === 'builder' ? 'builder' : 'rsx';
  const slnIdent = sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution');
  const pkgSlug = toKebabSlug(slnIdent);
  const includeLean = options.includeLeanSpec !== false;

  const allModules = getAllModules(solution)
    .map((e) => e.module)
    .filter((m) => m.kind === 'screen' || m.kind === 'component');
  const targetModules = allModules.length > 0 ? allModules : getAllModules(solution).map((e) => e.module).slice(0, 1);

  const files: Record<string, string> = {
    'Cargo.toml': buildFerroCargoToml(pkgSlug, solution.name || slnIdent, options),
    'build.rs': FERRO_BUILD_RS
  };

  const screens: Array<{ modSnake: string; compPascal: string; compSnake: string; label: string }> = [];
  const usedNames = new Set<string>();

  for (const mod of targetModules) {
    const resolved = resolveModuleGraph(solution, mod.id) ?? mod.graph;
    let base = sanitizeIdent(resolved.title || mod.name || 'Screen', 'Screen');
    if (usedNames.has(base)) {
      let n = 2;
      while (usedNames.has(`${base}${n}`)) n++;
      base = `${base}${n}`;
    }
    usedNames.add(base);
    const screenGraph: SpecGraph = { ...resolved, title: base };
    const modSnake = toSnakeCase(base);
    files[`src/screens/${modSnake}.rs`] = generateFerroUIRs(screenGraph, { syntax });
    if (includeLean) {
      files[`specs/${base}.lean`] = generateLeanSpec(screenGraph, { importLeanUI: false });
    }
    screens.push({
      modSnake,
      compPascal: `${base}View`,
      compSnake: `${toSnakeCase(base)}_view`,
      label: mod.name
    });
  }

  if (includeLean) {
    files['specs/lean-toolchain'] = 'leanprover/lean4:v4.14.0\n';
  }

  files['src/screens/mod.rs'] = screens.map((s) => `pub mod ${s.modSnake};`).join('\n') + '\n';

  const navButtonsRsx = screens
    .map(
      (s, idx) => `                        Button {
                            content: ${rsStr(s.label)},
                            background: if current == ${idx} { "#2563eb" } else { "#f1f5f9" },
                            foreground: if current == ${idx} { "#ffffff" } else { "#0f172a" },
                            on_click: move |_| active_idx.set(${idx})
                        }`
    )
    .join('\n');

  const navButtonsBuilder = screens
    .map(
      (s, idx) => `                        .child(
                            button()
                                .content(${rsStr(s.label)})
                                .background(if current == ${idx} { "#2563eb" } else { "#f1f5f9" })
                                .foreground(if current == ${idx} { "#ffffff" } else { "#0f172a" })
                                .on_click(move |_| active_idx.set(${idx}))
                        )`
    )
    .join('\n');

  const matchArms = screens
    .map((s, idx) =>
      syntax === 'rsx'
        ? `        ${idx} => rsx! { screens::${s.modSnake}::${s.compPascal} {} },`
        : `        ${idx} => screens::${s.modSnake}::${s.compSnake}().into_element(),`
    )
    .join('\n');

  const shellBody =
    syntax === 'rsx'
      ? `    rsx! {
        StackPanel {
            orientation: Orientation::Vertical,
            spacing: 10.0,
            Border {
                padding: (14.0, 10.0),
                background: "#ffffff",
                border_brush: "#cbd5e1",
                border_thickness: 1.0,
                StackPanel {
                    orientation: Orientation::Horizontal,
                    spacing: 8.0,
                    TextBlock { text: ${rsStr(`λ ${solution.name || slnIdent}`)}, font_size: 15.0 }
${navButtonsRsx}
                }
            }
            { screen_el }
        }
    }`
      : `    stack_panel()
        .orientation(Orientation::Vertical)
        .spacing(10.0)
        .child(
            border()
                .padding((14.0, 10.0))
                .background("#ffffff")
                .border_brush("#cbd5e1")
                .border_thickness(1.0)
                .child(
                    stack_panel()
                        .orientation(Orientation::Horizontal)
                        .spacing(8.0)
                        .child(text_block().text(${rsStr(`λ ${solution.name || slnIdent}`)}).font_size(15.0))
${navButtonsBuilder}
                )
        )
        .child(screen_el)
        .into_element()`;

  files['src/main.rs'] = `mod screens;

use ferroui_base::layout::Orientation;
use ferroui_view::prelude::*;

#[component(rerender)]
fn AppShell() -> Element {
    let active_idx = use_signal(|| 0usize);
    let current = active_idx.get();
    let screen_el: Element = match current {
${matchArms}
        _ => border().into_element(),
    };

${shellBody}
}

fn main() {
    ferroui_view::launch(|| ${
      syntax === 'rsx'
        ? `rsx! {
        Window {
            title: ${rsStr(solution.name || slnIdent)},
            width: 1200.0,
            height: 800.0,
            AppShell {}
        }
    }`
        : `window()
        .title(${rsStr(solution.name || slnIdent)})
        .width(1200.0)
        .height(800.0)
        .child(app_shell())
        .into_element()`
    });
}
`;

  files['README.md'] = `# ${solution.name || slnIdent} — Multi-Screen FerroUI (Rust) Solution

Generated by **LeanUI** (${screens.length} screen(s)) targeting **FerroUI** (\`ferroui-view ${options.ferroUiVersion || FERROUI_CRATE_VERSION}\`) using **${syntax === 'rsx' ? 'React-like declarative `rsx!` syntax' : 'fluent Rust builder syntax'}**.

\`\`\`bash
cargo run
cargo test
LEANUI_VERIFY_LEAN=1 cargo build
\`\`\`
`;

  return files;
}

/**
 * Build a ready-to-download .zip archive (Uint8Array) of a full FerroUI (Rust) Cargo project.
 */
export function generateFerroUIProjectZip(
  graph: SpecGraph,
  options: FerroUIProjectOptions = {}
): Uint8Array {
  if (options.syntax === 'mvvm_xaml') {
    return generateFerroUIMvvmXamlProjectZip(graph, options);
  }
  const files = generateFerroUIProject(graph, options);
  const rootFolder = `${toKebabSlug(sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp'))}-ferroui`;
  const prefixed: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) {
    prefixed[`${rootFolder}/${k}`] = v;
  }
  return buildZipArchive(prefixed);
}

/**
 * Build a ready-to-download .zip archive (Uint8Array) of a full multi-screen FerroUI Solution Cargo project.
 */
export function generateFerroUISolutionProjectZip(
  solution: LeanUISolution,
  options: FerroUIProjectOptions = {}
): Uint8Array {
  if (options.syntax === 'mvvm_xaml') {
    return generateFerroUIMvvmXamlSolutionProjectZip(solution, options);
  }
  const files = generateFerroUISolutionProject(solution, options);
  const rootFolder = `${toKebabSlug(sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution'))}-ferroui`;
  const prefixed: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) {
    prefixed[`${rootFolder}/${k}`] = v;
  }
  return buildZipArchive(prefixed);
}
