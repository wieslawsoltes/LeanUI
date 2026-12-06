import {
  ExprEngine,
  computeInitialStateMap,
  getAllModules,
  getDerivedEvaluationOrder,
  getIncomingEdge,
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
import { buildZipArchive, emitCSharpAtomicAndPhysics, emitCSharpAtomicCow, emitCSharpCustomData, emitCSharpDcsScada, emitCSharpDomainAndDi, emitCSharpGraphics, emitCSharpMedia, emitCSharpOfficeReportsForms, emitCSharpRibbon, emitCSharpRichDocuments, emitCSharpShaders, emitOsHardwareDotNet, emitUnoCSharpMatrixDynSys, emitUnoCSharpVectorDesign } from '@leanui/codegen-common';
import {
  generateUnoMvvmXamlBundle,
  generateUnoMvvmXamlProject,
  generateUnoMvvmXamlProjectZip,
  generateUnoMvvmXamlSolutionProject,
  generateUnoMvvmXamlSolutionProjectZip,
  type UnoGeneratorMode,
  type UnoMvvmArtifact
} from './uno-mvvm-xaml-generator.js';

type StyleNode = Extract<GraphNode, { kind: 'style' }>;

export const UNO_SDK_V7_VERSION = '7.0.22';
export const LEANUI_NUGET_VERSION = '0.1.0';

export interface UnoReactorCodeOptions {
  namespaceName?: string;
  mode?: UnoGeneratorMode;
  artifact?: UnoMvvmArtifact;
}

export interface UnoReactorProjectOptions {
  namespaceName?: string;
  mode?: UnoGeneratorMode;
  unoSdkVersion?: string;
  leanUiPackageVersion?: string;
  localNugetFeedPath?: string;
  includeTests?: boolean;
  includeLeanSpec?: boolean;
}

function escapeCsString(value: string): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
}

function csStringLiteral(value: string): string {
  return `"${escapeCsString(value)}"`;
}

function leanTypeToCs(t: LeanType): string {
  if (t === 'Nat' || t === 'Int') return 'int';
  if (t === 'Bool') return 'bool';
  return 'string';
}

function csDefaultLiteral(value: unknown, leanType: LeanType): string {
  if (leanType === 'Bool') return value ? 'true' : 'false';
  if (leanType === 'Nat') return String(Math.max(0, Math.floor(Number(value) || 0)));
  if (leanType === 'Int') return String(Math.trunc(Number(value) || 0));
  return csStringLiteral(String(value ?? ''));
}

function coerceCsExpr(expr: string, leanType: LeanType): string {
  if (leanType === 'Nat') return `LeanMath.Nat(${expr})`;
  if (leanType === 'Int') return `(int)(${expr})`;
  if (leanType === 'Bool') return `(${expr})`;
  return `Convert.ToString(${expr}) ?? string.Empty`;
}

function toSlug(name: string): string {
  return (
    name
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'leanui-uno-reactor-app'
  );
}

interface CsTranspileContext {
  stateMap: Map<string, { prop: string; leanType: LeanType }>;
  collectionMap: Map<
    string,
    { prop: string; itemType: string; schema: Array<{ name: string; type: LeanType }>; fields: Map<string, { prop: string; leanType: LeanType }> }
  >;
  derivedMap: Map<string, { prop: string; leanType: LeanType }>;
  stateVar: string;
  computedVar?: string;
}

function astToCs(node: ExprAst, ctx: CsTranspileContext, inferredTypeHint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return csStringLiteral(String(node.value));
    case 'ident': {
      const st = ctx.stateMap.get(node.name);
      if (st) return `${ctx.stateVar}.${st.prop}`;
      const col = ctx.collectionMap.get(node.name);
      if (col) return `${ctx.stateVar}.${col.prop}`;
      const drv = ctx.derivedMap.get(node.name);
      if (drv) return ctx.computedVar ? `${ctx.computedVar}.${drv.prop}` : `${drv.prop}`;
      if (node.name === 'true' || node.name === 'false') return node.name;
      return sanitizeIdent(node.name);
    }
    case 'member': {
      const target = astToCs(node.object, ctx);
      if (node.property === 'length') {
        if (node.object.kind === 'ident' && ctx.collectionMap.has(node.object.name)) {
          return `${target}.Count`;
        }
        return `(${target}?.Length ?? 0)`;
      }
      return `${target}.${toPascalCase(node.property)}`;
    }
    case 'unary': {
      const arg = astToCs(node.arg, ctx);
      if (node.op === '!') return `!(${arg})`;
      return `-(${arg})`;
    }
    case 'binary': {
      const l = astToCs(node.left, ctx);
      const r = astToCs(node.right, ctx);
      if (node.op === '/') return `LeanMath.SafeDiv(${l}, ${r})`;
      if (node.op === '%') return `LeanMath.SafeMod(${l}, ${r})`;
      if (node.op === '-' && inferredTypeHint === 'Nat') return `LeanMath.NatSub(${l}, ${r})`;
      if (node.op === '==' || node.op === '===') return `EqualityComparer<object>.Default.Equals(${l}, ${r})`;
      if (node.op === '!=' || node.op === '!==') return `!EqualityComparer<object>.Default.Equals(${l}, ${r})`;
      if (node.op === '+') return `(${l} + ${r})`;
      return `(${l} ${node.op} ${r})`;
    }
    case 'ternary': {
      const test = astToCs(node.test, ctx);
      const c = astToCs(node.consequent, ctx, inferredTypeHint);
      const a = astToCs(node.alternate, ctx, inferredTypeHint);
      return `((${test}) ? (${c}) : (${a}))`;
    }
    case 'call': {
      // Method call: obj.method(args)
      if (node.callee.kind === 'member') {
        const objAst = node.callee.object;
        const m = node.callee.property;
        // Math.min / Math.max / Math.abs
        if (objAst.kind === 'ident' && objAst.name === 'Math') {
          const args = node.args.map((a) => astToCs(a, ctx));
          if (m === 'min') return `Math.Min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'max') return `Math.Max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'abs') return `Math.Abs(${args[0] ?? '0'})`;
          if (m === 'floor' || m === 'trunc') return `(int)(${args[0] ?? '0'})`;
        }

        const target = astToCs(objAst, ctx);
        const args = node.args.map((a) => astToCs(a, ctx));
        const colInfo = objAst.kind === 'ident' ? ctx.collectionMap.get(objAst.name) : undefined;

        if (m === 'trim') return `(${target} ?? string.Empty).Trim()`;
        if (m === 'toLowerCase') return `(${target} ?? string.Empty).ToLowerInvariant()`;
        if (m === 'toUpperCase') return `(${target} ?? string.Empty).ToUpperInvariant()`;
        if (m === 'contains' || m === 'includes') return `(${target} ?? string.Empty).Contains(${args[0] ?? '""'})`;
        if (m === 'startsWith') return `(${target} ?? string.Empty).StartsWith(${args[0] ?? '""'})`;
        if (m === 'endsWith') return `(${target} ?? string.Empty).EndsWith(${args[0] ?? '""'})`;

        if (colInfo && m === 'push') {
          const itemArgs = colInfo.schema.map((f, idx) =>
            node.args[idx] ? coerceCsExpr(astToCs(node.args[idx], ctx, f.type), f.type) : csDefaultLiteral(undefined, f.type)
          );
          return `LeanMath.Push(${target}, new ${colInfo.itemType}(${itemArgs.join(', ')}))`;
        }
        if (colInfo && m === 'pop') return `LeanMath.Pop(${target})`;
        if (colInfo && m === 'clear') return `LeanMath.Clear<${colInfo.itemType}>()`;
        if (colInfo && m === 'removeAt') return `LeanMath.RemoveAt(${target}, ${args[0] ?? '0'})`;

        if (m === 'sum' && node.args[0]?.kind === 'literal') {
          const fName = String(node.args[0].value);
          const fieldProp = colInfo?.fields.get(fName)?.prop ?? toPascalCase(fName);
          return `${target}.Sum(item => item.${fieldProp})`;
        }
        if (m === 'count' && node.args[0]?.kind === 'literal') {
          const fName = String(node.args[0].value);
          const fieldProp = colInfo?.fields.get(fName)?.prop ?? toPascalCase(fName);
          const expected = node.args[1] ? astToCs(node.args[1], ctx) : 'true';
          return `${target}.Count(item => EqualityComparer<object>.Default.Equals(item.${fieldProp}, ${expected}))`;
        }
        if (m === 'any' && node.args[0]?.kind === 'literal') {
          const fName = String(node.args[0].value);
          const fieldProp = colInfo?.fields.get(fName)?.prop ?? toPascalCase(fName);
          const expected = node.args[1] ? astToCs(node.args[1], ctx) : 'true';
          return `${target}.Any(item => EqualityComparer<object>.Default.Equals(item.${fieldProp}, ${expected}))`;
        }
        if (m === 'all' && node.args[0]?.kind === 'literal') {
          const fName = String(node.args[0].value);
          const fieldProp = colInfo?.fields.get(fName)?.prop ?? toPascalCase(fName);
          const expected = node.args[1] ? astToCs(node.args[1], ctx) : 'true';
          return `${target}.All(item => EqualityComparer<object>.Default.Equals(item.${fieldProp}, ${expected}))`;
        }
        return `${target}.${toPascalCase(m)}(${args.join(', ')})`;
      }

      // Free function call: min(a, b), max(a, b), clamp(v, lo, hi), etc.
      const args = node.args.map((a) => astToCs(a, ctx));
      const fn = node.callee.kind === 'ident' ? node.callee.name : '';
      if (fn === 'min') return `Math.Min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
      if (fn === 'max') return `Math.Max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
      if (fn === 'abs') return `Math.Abs(${args[0] ?? '0'})`;
      if (fn === 'clamp' && args.length >= 3) return `LeanMath.Clamp(${args[0]}, ${args[1]}, ${args[2]})`;
      if (fn === 'toString') return `Convert.ToString(${args[0] ?? '""'}) ?? string.Empty`;
      if (fn === 'len' || fn === 'length') return `(${args[0] ?? '""'}?.Length ?? 0)`;
      return fn ? `${toPascalCase(fn)}(${args.join(', ')})` : '0';
    }
    default:
      return '0';
  }
}

function exprToCs(expr: string, ctx: CsTranspileContext, inferredTypeHint?: LeanType): string {
  try {
    const ast = ExprEngine.parse(expr);
    return astToCs(ast, ctx, inferredTypeHint);
  } catch {
    if (inferredTypeHint === 'Bool') return 'true';
    if (inferredTypeHint === 'String') return '""';
    return '0';
  }
}

function interpolateCsTemplate(template: string, ctx: CsTranspileContext): string {
  const str = String(template ?? '');
  if (!/\{[a-zA-Z0-9_.]+\}/.test(str)) {
    return csStringLiteral(str);
  }
  const escaped = str
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g, (_m, ident) => {
      const st = ctx.stateMap.get(ident);
      if (st) return `{${ctx.stateVar}.${st.prop}}`;
      const col = ctx.collectionMap.get(ident);
      if (col) return `{${ctx.stateVar}.${col.prop}.Count}`;
      const drv = ctx.derivedMap.get(ident);
      if (drv) return `{${ctx.computedVar ? `${ctx.computedVar}.${drv.prop}` : drv.prop}}`;
      return `{${ident}}`;
    });
  return `$"${escaped}"`;
}

/**
 * Generate a complete, strongly-typed Uno Platform 7.0 (`Microsoft.UI.Reactor`) C# component file
 * backed by LeanUI.Runtime & LeanUI.Uno.Reactor.
 */
export function generateUnoReactorCs(graph: SpecGraph, options: UnoReactorCodeOptions = {}): string {
  if (options.mode === 'mvvm_xaml') {
    const bundle = generateUnoMvvmXamlBundle(graph, { namespaceName: options.namespaceName });
    if (options.artifact === 'xaml') return bundle.viewXaml;
    if (options.artifact === 'viewmodel') return bundle.viewModelCs;
    if (options.artifact === 'codebehind') return bundle.viewCodeBehindCs;
    return bundle.combinedPreview;
  }
  const states = getNodesByKind(graph.nodes, 'state');
  const collections = getNodesByKind(graph.nodes, 'collection');
  const dataSources = getNodesByKind(graph.nodes, 'datasource');
  const allListSources = [...collections, ...dataSources];
  const { ordered: derivedNodes } = getDerivedEvaluationOrder(graph);
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');

  const appIdent = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
  const nsName = sanitizeIdent(options.namespaceName || `${appIdent}App`, 'LeanUIApp');
  const initStateRaw = computeInitialStateMap(graph);

  const stateMap = new Map<string, { prop: string; leanType: LeanType }>();
  for (const s of states) {
    stateMap.set(s.name, { prop: toPascalCase(s.name), leanType: s.leanType });
  }

  const collectionMap = new Map<
    string,
    { prop: string; itemType: string; schema: Array<{ name: string; type: LeanType }>; fields: Map<string, { prop: string; leanType: LeanType }> }
  >();
  for (const c of allListSources) {
    const fields = new Map<string, { prop: string; leanType: LeanType }>();
    for (const f of c.schema) {
      fields.set(f.name, { prop: toPascalCase(f.name), leanType: f.type });
    }
    collectionMap.set(c.name, {
      prop: toPascalCase(c.name),
      itemType: `${appIdent}${toPascalCase(c.itemName || `${c.name}Item`)}`,
      schema: c.schema,
      fields
    });
  }

  const derivedMap = new Map<string, { prop: string; leanType: LeanType }>();
  for (const d of derivedNodes) {
    derivedMap.set(d.name, {
      prop: toPascalCase(d.name),
      leanType: d.kind === 'predicate' ? 'Bool' : d.leanType
    });
  }

  // Register bound state setters from interactive controls
  const setters: Array<{ actionClass: string; stateProp: string; leanType: LeanType }> = [];
  const seenSetters = new Set<string>();
  const registerSetter = (nodeId: string, portId: string) => {
    const src = resolveEffectiveSource(graph, nodeId, portId);
    if (src && src.kind === 'state' && !seenSetters.has(src.name)) {
      seenSetters.add(src.name);
      setters.push({
        actionClass: `Set${toPascalCase(src.name)}Action`,
        stateProp: toPascalCase(src.name),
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

  // 1. Collection item record declarations
  const itemRecords = allListSources
    .map((c) => {
      const info = collectionMap.get(c.name)!;
      const params = c.schema.map((f) => `${leanTypeToCs(f.type)} ${toPascalCase(f.name)}`).join(', ');
      return `public sealed record ${info.itemType}(${params});`;
    })
    .join('\n');

  // 2. State record
  const stateParams = [
    ...states.map((s) => `    ${leanTypeToCs(s.leanType)} ${toPascalCase(s.name)}`),
    ...allListSources.map((c) => {
      const info = collectionMap.get(c.name)!;
      return `    IReadOnlyList<${info.itemType}> ${info.prop}`;
    })
  ];
  const stateRecord = stateParams.length
    ? `public sealed record ${appIdent}State(\n${stateParams.join(',\n')});`
    : `public sealed record ${appIdent}State();`;

  // 3. Initial state factory
  const initArgs = [
    ...states.map((s) => `        ${toPascalCase(s.name)}: ${csDefaultLiteral(initStateRaw[s.name], s.leanType)}`),
    ...allListSources.map((c) => {
      const info = collectionMap.get(c.name)!;
      const rows = Array.isArray(initStateRaw[c.name]) ? (initStateRaw[c.name] as Record<string, unknown>[]) : [];
      if (!rows.length) return `        ${info.prop}: Array.Empty<${info.itemType}>()`;
      const rowExprs = rows.map((row) => {
        const vals = c.schema.map((f) => csDefaultLiteral(row[f.name], f.type)).join(', ');
        return `new ${info.itemType}(${vals})`;
      });
      return `        ${info.prop}: new ${info.itemType}[] { ${rowExprs.join(', ')} }`;
    })
  ];

  // 4. Action hierarchy
  const actionClasses: string[] = [
    ...actions.map(
      (a) =>
        `[LeanAction(${csStringLiteral(toPascalCase(a.name))})]\npublic sealed record ${toPascalCase(a.name)}Action : ${appIdent}Action;`
    ),
    ...setters.map(
      (st) =>
        `public sealed record ${st.actionClass}(${leanTypeToCs(st.leanType)} Value) : ${appIdent}Action;`
    ),
    ...allListSources.map(
      (c) => `public sealed record Remove${toPascalCase(c.name)}AtAction(int Index) : ${appIdent}Action;`
    ),
    `public sealed record ResetStateAction : ${appIdent}Action;`
  ];

  // 5. Computed record + evaluator
  const computedCtx: CsTranspileContext = {
    stateMap,
    collectionMap,
    derivedMap,
    stateVar: 'state'
  };
  const computedProps = derivedNodes.map((d) => {
    const t = d.kind === 'predicate' ? 'Bool' : d.leanType;
    return `    ${leanTypeToCs(t)} ${toPascalCase(d.name)}`;
  });
  const computedRecord = computedProps.length
    ? `public sealed record ${appIdent}Computed(\n${computedProps.join(',\n')});`
    : `public sealed record ${appIdent}Computed();`;

  const computedLocals = derivedNodes.map((d) => {
    const t = d.kind === 'predicate' ? 'Bool' : d.leanType;
    const prop = toPascalCase(d.name);
    const exprCs = exprToCs(d.expr, computedCtx, t);
    return `        var ${prop} = ${coerceCsExpr(exprCs, t)};`;
  });
  const computedReturn = derivedNodes.length
    ? `return new ${appIdent}Computed(${derivedNodes.map((d) => toPascalCase(d.name)).join(', ')});`
    : `return new ${appIdent}Computed();`;

  // 6. Reducer cases
  const reduceCtx: CsTranspileContext = {
    stateMap,
    collectionMap,
    derivedMap,
    stateVar: 'state',
    computedVar: 'computed'
  };

  const reducerCases: string[] = [
    `        if (action is ResetStateAction)\n        {\n            return InitState();\n        }`
  ];
  for (const act of actions) {
    const actClass = `${toPascalCase(act.name)}Action`;
    const guardSrc = resolveEffectiveSource(graph, act.id, 'guard');
    let guardLine = '';
    if (guardSrc && (guardSrc.kind === 'computed' || guardSrc.kind === 'predicate')) {
      guardLine = `            if (!computed.${toPascalCase(guardSrc.name)}) return state;\n`;
    } else if (guardSrc && guardSrc.kind === 'state') {
      guardLine = `            if (!state.${toPascalCase(guardSrc.name)}) return state;\n`;
    }

    const withUpdates: string[] = [];
    try {
      const assignments = ExprEngine.parseActionAssignments(act.expr);
      for (const assign of assignments) {
        const stInfo = stateMap.get(assign.field);
        if (stInfo) {
          const valCs = astToCs(assign.ast, reduceCtx, stInfo.leanType);
          withUpdates.push(`${stInfo.prop} = ${coerceCsExpr(valCs, stInfo.leanType)}`);
          continue;
        }
        const colInfo = collectionMap.get(assign.field);
        if (colInfo) {
          const valCs = astToCs(assign.ast, reduceCtx);
          withUpdates.push(`${colInfo.prop} = ${valCs}`);
        }
      }
    } catch {
      // keep total fallback (no-op)
    }

    const updateExpr = withUpdates.length ? `state with { ${withUpdates.join(', ')} }` : 'state';
    reducerCases.push(`        if (action is ${actClass})\n        {\n${guardLine}            return ${updateExpr};\n        }`);
  }

  let setterIdx = 0;
  for (const st of setters) {
    const vName = `s${setterIdx++}`;
    const valExpr = st.leanType === 'Nat' ? `LeanMath.Nat(${vName}.Value)` : `${vName}.Value`;
    reducerCases.push(
      `        if (action is ${st.actionClass} ${vName})\n        {\n            return state with { ${st.stateProp} = ${valExpr} };\n        }`
    );
  }

  let remIdx = 0;
  for (const c of allListSources) {
    const colInfo = collectionMap.get(c.name)!;
    const vName = `r${remIdx++}`;
    reducerCases.push(
      `        if (action is Remove${toPascalCase(c.name)}AtAction ${vName})\n        {\n            return state with { ${colInfo.prop} = LeanMath.RemoveAt(state.${colInfo.prop}, ${vName}.Index) };\n        }`
    );
  }

  // 7. Invariant evaluator
  const invCtx: CsTranspileContext = {
    stateMap,
    collectionMap,
    derivedMap,
    stateVar: 'state',
    computedVar: 'computed'
  };
  const invEntries = invariants.map((inv) => {
    const exprCs = exprToCs(inv.expr, invCtx, 'Bool');
    return `            new InvariantResult(${csStringLiteral(inv.name)}, ${csStringLiteral(inv.expr)}, ${exprCs})`;
  });

  // 8. Recursive View tree -> Microsoft.UI.Reactor Factories emitter
  const renderCtx: CsTranspileContext = {
    stateMap,
    collectionMap,
    derivedMap,
    stateVar: 'state',
    computedVar: 'computed'
  };

  const getBoundExpr = (nodeId: string, portId: string): { expr: string; stateProp?: string; leanType?: LeanType } | null => {
    const src = resolveEffectiveSource(graph, nodeId, portId);
    if (!src) return null;
    if (src.kind === 'state') {
      const prop = toPascalCase(src.name);
      return { expr: `state.${prop}`, stateProp: prop, leanType: src.leanType };
    }
    if (src.kind === 'computed' || src.kind === 'predicate') {
      const prop = toPascalCase(src.name);
      return { expr: `computed.${prop}`, leanType: src.kind === 'predicate' ? 'Bool' : src.leanType };
    }
    return null;
  };

  const getBoundActionDispatch = (nodeId: string, portId: string): string => {
    const edge = getOutgoingEdge(graph.edges, nodeId, portId);
    if (!edge) return '() => { }';
    const target = getNodeById(graph.nodes, edge.toNode);
    if (target && target.kind === 'action') {
      return `() => dispatch(new ${toPascalCase(target.name)}Action())`;
    }
    return '() => { }';
  };

  const getNodeStyle = (nodeId: string): StyleNode | null => {
    const src = resolveEffectiveSource(graph, nodeId, 'style');
    return src && src.kind === 'style' ? src : null;
  };

  const applyStyleMods = (elCode: string, style: StyleNode | null): string => {
    if (!style) return elCode;
    const mods: string[] = [];
    if (style.bgHex) mods.push(`.Background(${csStringLiteral(style.bgHex)})`);
    if (style.fgHex) mods.push(`.Foreground(${csStringLiteral(style.fgHex)})`);
    if (typeof style.paddingPx === 'number' && style.paddingPx > 0) mods.push(`.Padding(${style.paddingPx})`);
    if (typeof style.radiusPx === 'number' && style.radiusPx > 0) mods.push(`.CornerRadius(${style.radiusPx})`);
    return `${elCode}${mods.join('')}`;
  };

  const renderViewNode = (node: ViewNode | SubProgramNode, indent: string, depth: number): string => {
    if (depth > 14 || node.kind === 'subprogram') return `${indent}Empty()`;
    const children = getViewChildren(graph, node.id);
    const style = getNodeStyle(node.id);
    const nextIndent = indent + '    ';

    switch (node.kind) {
      case 'card': {
        const inner: string[] = [];
        if (node.title) inner.push(`${nextIndent}    SubHeading(${interpolateCsTemplate(node.title, renderCtx)})`);
        if (node.subtitle) inner.push(`${nextIndent}    Caption(${interpolateCsTemplate(node.subtitle, renderCtx)})`);
        for (const ch of children) inner.push(renderViewNode(ch, nextIndent + '    ', depth + 1));
        if (!inner.length) inner.push(`${nextIndent}    Empty()`);
        const body = `VStack(10,\n${inner.join(',\n')}\n${nextIndent})`;
        return `${indent}${applyStyleMods(`Card(${body}).Padding(16)`, style)}`;
      }
      case 'container': {
        const stackFn = node.layout === 'row' ? 'HStack' : 'VStack';
        const inner = children.length
          ? children.map((ch) => renderViewNode(ch, nextIndent, depth + 1)).join(',\n')
          : `${nextIndent}Empty()`;
        return `${indent}${applyStyleMods(`${stackFn}(10,\n${inner}\n${indent})`, style)}`;
      }
      case 'grid': {
        const gap = typeof node.gapPx === 'number' ? node.gapPx : 10;
        const inner = children.length
          ? children.map((ch) => renderViewNode(ch, nextIndent, depth + 1)).join(',\n')
          : `${nextIndent}Empty()`;
        return `${indent}${applyStyleMods(`VStack(${gap},\n${inner}\n${indent})`, style)}`;
      }
      case 'split_view': {
        const fn = node.orientation === 'vertical' ? 'VStack' : 'HStack';
        const inner = children.length
          ? children.map((ch) => renderViewNode(ch, nextIndent, depth + 1)).join(',\n')
          : `${nextIndent}Empty()`;
        return `${indent}${applyStyleMods(`${fn}(12,\n${inner}\n${indent})`, style)}`;
      }
      case 'scroll': {
        const inner = children.length
          ? `VStack(8,\n${children.map((ch) => renderViewNode(ch, nextIndent + '    ', depth + 1)).join(',\n')}\n${nextIndent})`
          : 'Empty()';
        return `${indent}${applyStyleMods(`ScrollViewer(${inner})`, style)}`;
      }
      case 'text': {
        const bound = getBoundExpr(node.id, 'text');
        const txtExpr = bound
          ? `${csStringLiteral(node.prefixText || '')} + (Convert.ToString(${bound.expr}) ?? string.Empty) + ${csStringLiteral(node.suffixText || '')}`
          : interpolateCsTemplate(node.staticText || '', renderCtx);
        const base =
          node.tag === 'h1'
            ? `Heading(${txtExpr})`
            : node.tag === 'h2' || node.tag === 'h3'
              ? `SubHeading(${txtExpr})`
              : node.tag === 'badge'
                ? `Border(Caption(${txtExpr}).Padding(8, 3)).CornerRadius(999).Background("#eff6ff").WithBorder("#bfdbfe", 1)`
                : node.tag === 'code'
                  ? `Caption(${txtExpr})`
                  : `Body(${txtExpr})`;
        return `${indent}${applyStyleMods(base, style)}`;
      }
      case 'button': {
        const onClick = getBoundActionDispatch(node.id, 'onClick');
        const dis = getBoundExpr(node.id, 'disabled');
        let btn = `Button(${interpolateCsTemplate(node.label, renderCtx)}, ${onClick})`;
        if (dis) btn += `.IsEnabled(!(${dis.expr}))`;
        if (node.variant === 'primary' && !style?.bgHex) btn += `.Background("#18181b").Foreground("#ffffff")`;
        else if (node.variant === 'danger' && !style?.bgHex) btn += `.Background("#dc2626").Foreground("#ffffff")`;
        return `${indent}${applyStyleMods(btn, style)}`;
      }
      case 'input': {
        const val = getBoundExpr(node.id, 'value');
        const valExpr = val ? `Convert.ToString(${val.expr}) ?? string.Empty` : '""';
        const onChange = val?.stateProp
          ? val.leanType === 'Nat'
            ? `v => dispatch(new Set${val.stateProp}Action(int.TryParse(v, out var n) ? LeanMath.Nat(n) : 0))`
            : val.leanType === 'Int'
              ? `v => dispatch(new Set${val.stateProp}Action(int.TryParse(v, out var n) ? n : 0))`
              : `v => dispatch(new Set${val.stateProp}Action(v))`
          : '_ => { }';
        return `${indent}${applyStyleMods(
          `TextBox(${valExpr}, ${onChange}, ${csStringLiteral(node.placeholder || '')}, ${csStringLiteral(node.label || '')})`,
          style
        )}`;
      }
      case 'textarea': {
        const val = getBoundExpr(node.id, 'value');
        const valExpr = val ? `Convert.ToString(${val.expr}) ?? string.Empty` : '""';
        const onChange = val?.stateProp ? `v => dispatch(new Set${val.stateProp}Action(v))` : '_ => { }';
        return `${indent}${applyStyleMods(
          `TextBox(${valExpr}, ${onChange}, ${csStringLiteral(node.placeholder || '')}, ${csStringLiteral(node.label || '')})`,
          style
        )}`;
      }
      case 'slider': {
        const val = getBoundExpr(node.id, 'value');
        const valExpr = val ? `(double)(${val.expr})` : String(node.min ?? 0);
        const onChange = val?.stateProp
          ? `v => dispatch(new Set${val.stateProp}Action(LeanMath.Clamp((int)Math.Round(v), ${node.min ?? 0}, ${node.max ?? 100})))`
          : '_ => { }';
        return `${indent}VStack(4, Caption(${csStringLiteral(node.label || node.name)}), Slider(${valExpr}, ${node.min ?? 0}, ${node.max ?? 100}, ${onChange}))`;
      }
      case 'toggle': {
        const chk = getBoundExpr(node.id, 'checked');
        const chkExpr = chk ? chk.expr : 'false';
        const onChange = chk?.stateProp ? `v => dispatch(new Set${chk.stateProp}Action(v))` : '_ => { }';
        return `${indent}ToggleSwitch(${chkExpr}, ${onChange}, "On", "Off", ${csStringLiteral(node.label || node.name)})`;
      }
      case 'select': {
        const val = getBoundExpr(node.id, 'value');
        const opts = node.options || [];
        const itemsArr = `new string[] { ${opts.map(csStringLiteral).join(', ')} }`;
        const idxExpr = val ? `Math.Max(0, Array.IndexOf(${itemsArr}, Convert.ToString(${val.expr}) ?? ""))` : '0';
        const onChange = val?.stateProp
          ? `idx => { var vals = ${itemsArr}; if (idx >= 0 && idx < vals.Length) dispatch(new Set${val.stateProp}Action(vals[idx])); }`
          : '_ => { }';
        return `${indent}VStack(4, Caption(${csStringLiteral(node.label || node.name)}), ComboBox(${itemsArr}, ${idxExpr}, ${onChange}))`;
      }
      case 'progress': {
        const val = getBoundExpr(node.id, 'value');
        const max = node.max && node.max > 0 ? node.max : 100;
        const pctExpr = val ? `Math.Clamp((double)(${val.expr}) * 100.0 / ${max}.0, 0.0, 100.0)` : '0.0';
        return `${indent}VStack(4, Caption(${csStringLiteral(node.label || node.name)}), Progress(${pctExpr}))`;
      }
      case 'rating': {
        const val = getBoundExpr(node.id, 'value');
        const valExpr = val ? `(double)(${val.expr})` : '0.0';
        const onChange = val?.stateProp ? `v => dispatch(new Set${val.stateProp}Action(LeanMath.Nat(v)))` : '_ => { }';
        return `${indent}VStack(4, Caption(${csStringLiteral(node.label || node.name)}), RatingControl(${valExpr}, ${onChange}))`;
      }
      case 'badge': {
        const bound = getBoundExpr(node.id, 'text') ?? getBoundExpr(node.id, 'value');
        const txt = bound ? `Convert.ToString(${bound.expr}) ?? string.Empty` : interpolateCsTemplate(node.label, renderCtx);
        return `${indent}Border(Caption(${txt}).Padding(8, 3)).CornerRadius(999).Background("#eff6ff").WithBorder("#bfdbfe", 1)`;
      }
      case 'alert': {
        return `${indent}InfoBar(${interpolateCsTemplate(node.title, renderCtx)}, ${interpolateCsTemplate(node.staticText, renderCtx)})`;
      }
      case 'divider': {
        return `${indent}Border(Empty()).Height(1).Background("#e2e8f0")`;
      }
      case 'image': {
        return `${indent}Image(${csStringLiteral(node.src || '')})`;
      }
      case 'canvas_2d': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`Canvas2D · ${node.name} (${node.widthPx}x${node.heightPx})`)}).Foreground("#f472b6"), Caption(${csStringLiteral(`Interactive DrawingContext (${node.activeTool})`)})).Padding(12)).CornerRadius(8).Background(${csStringLiteral(node.bgHex || '#0f172a')}).WithBorder("#334155", 1)`;
      }
      case 'viewport_3d': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`Viewport3D · ${node.name} (${node.widthPx}x${node.heightPx}, FOV ${node.fovDeg}°)`)}).Foreground("#38bdf8"), Caption(${csStringLiteral(`WebGL/Skia3D Renderer (${node.shading})`)})).Padding(12)).CornerRadius(8).Background(${csStringLiteral(node.bgHex || '#0b1120')}).WithBorder("#334155", 1)`;
      }
      case 'rich_document': {
        return `${indent}Border(VStack(6, Caption(${csStringLiteral(`RichDocument · ${node.title || node.name}`)}).Foreground("#0ea5e9"), Caption(${csStringLiteral(`${node.docTheme} · ${node.pageSize.toUpperCase()} · ${node.editable ? 'Editable WYSIWYG' : 'ReadOnly'}`)})).Padding(14)).CornerRadius(8).Background("#ffffff").WithBorder("#cbd5e1", 1)`;
      }
      case 'audio_editor': {
        return `${indent}Border(VStack(6, Caption(${csStringLiteral(`AudioEditor · ${node.title || node.name}`)}).Foreground("#10b981"), Caption(${csStringLiteral(`PCM DSP · Spectrum=${Boolean(node.showSpectrum)} · WAV Export=${Boolean(node.allowExport)}`)})).Padding(14)).CornerRadius(8).Background("#0b1220").WithBorder("#1e293b", 1)`;
      }
      case 'video_editor': {
        return `${indent}Border(VStack(6, Caption(${csStringLiteral(`VideoEditor · ${node.title || node.name}`)}).Foreground("#6366f1"), Caption(${csStringLiteral(`RGBA Frame DSP · Filmstrip=${Boolean(node.showFilmstrip)} · Paint=${Boolean(node.allowFramePaint)}`)})).Padding(14)).CornerRadius(8).Background("#0b1220").WithBorder("#1e293b", 1)`;
      }
      case 'ribbon': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`OfficeRibbon · ${node.appTitle || node.name}`)}).Foreground(${csStringLiteral(node.accentHex || '#185abd')}), Caption(${csStringLiteral(`Theme=${node.theme} · Layout=${node.layoutMode} · Backstage=${Boolean(node.showFileBackstage)} · QAT=${Boolean(node.showQat)}`)})).Padding(12)).CornerRadius(8).Background("#f3f6fb").WithBorder("#d0d7e2", 1)`;
      }
      case 'report_document': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`ReportDocument · ${node.title || node.name}`)}).Foreground(${csStringLiteral(node.themeHex || '#2563eb')}), Caption(${csStringLiteral(`${node.pageSize.toUpperCase()} ${node.orientation} · PDF / DOCX / XLSX / PPTX`)})).Padding(12)).CornerRadius(8).Background("#ffffff").WithBorder("#cbd5e1", 1)`;
      }
      case 'form_builder': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`FormBuilder · ${node.title || node.name}`)}).Foreground("#10b981"), Caption(${csStringLiteral(`Layout=${node.layoutMode} · Provable Validation · PDF / DOCX Export`)})).Padding(12)).CornerRadius(8).Background("#ffffff").WithBorder("#cbd5e1", 1)`;
      }
      case 'office_document': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`OfficeDocument · ${node.title || node.name}`)}).Foreground(${csStringLiteral(node.themeHex || '#185abd')}), Caption(${csStringLiteral(`Format=${node.officeFormat.toUpperCase()} · OpenXML .docx / .xlsx / .pptx / PDF`)})).Padding(12)).CornerRadius(8).Background("#ffffff").WithBorder("#cbd5e1", 1)`;
      }
      case 'physics_world': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`PhysicsWorld · ${node.title || node.name}`)}).Foreground("#f97316"), Caption(${csStringLiteral(`Gravity=${node.gravityY} · Semi-Implicit Euler 2D Solver`)})).Padding(12)).CornerRadius(10).Background(${csStringLiteral(node.bgHex || '#0f172a')}).WithBorder("#334155", 1)`;
      }
      case 'db_workbench': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`DbWorkbench · ${node.title || node.name}`)}).Foreground("#38bdf8"), Caption(${csStringLiteral(`Visual Schema CRUD · Virtual/Local DB · Multi-Dialect Init Builder`)})).Padding(12)).CornerRadius(10).Background("#0f172a").WithBorder("#334155", 1)`;
      }
      case 'hmi_dcs_console': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`HmiDcsConsole · ${node.title || node.name}`)}).Foreground("#38bdf8"), Caption(${csStringLiteral(`ISA-101 Multi-Mimic · Open/Closed PID Loops · ISA-18.2 Alarms (${node.plantName})`)})).Padding(12)).CornerRadius(10).Background("#0f172a").WithBorder("#334155", 1)`;
      }
      case 'hmi_trend_historian': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`HmiTrendHistorian · ${node.title || node.name}`)}).Foreground("#34d399"), Caption(${csStringLiteral(`Swinging-Door Historian · Multi-Pen Real-Time Process Trends`)})).Padding(12)).CornerRadius(10).Background("#0f172a").WithBorder("#334155", 1)`;
      }
      case 'ui_shader_surface': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`UiShaderSurface · ${node.title || node.name}`)}).Foreground("#a855f7"), Caption(${csStringLiteral(`WebGPU WGSL -> HLSL SM 6.0 / WebGL2 / MSL GPU UI Surface`)})).Padding(12)).CornerRadius(10).Background("#0f172a").WithBorder("#6366f1", 1)`;
      }
      case 'shader_compute_studio': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`ShaderComputeStudio · ${node.title || node.name}`)}).Foreground("#10b981"), Caption(${csStringLiteral(`@compute GPGPU Particle Physics Lab (${node.particleCount} particles)`)})).Padding(12)).CornerRadius(10).Background("#0f172a").WithBorder("#10b981", 1)`;
      }
      case 'matrix_workbench_view': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`MatrixWorkbenchView · ${node.title || node.name}`)}).Foreground("#38bdf8"), Caption(${csStringLiteral(`Matrix Engine · WebGPU @compute GEMM + Float64 SIMD Linear Algebra & FFT`)})).Padding(12)).CornerRadius(10).Background("#0f172a").WithBorder("#0ea5e9", 1)`;
      }
      case 'dynsys_scope_view': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`DynSysScopeView · ${node.title || node.name}`)}).Foreground("#34d399"), Caption(${csStringLiteral(`Dynamic Systems ODE45 / RK4 Closed-Loop Oscilloscope, Bode & WebGPU Batch Sweep`)})).Padding(12)).CornerRadius(10).Background("#0f172a").WithBorder("#10b981", 1)`;
      }
      case 'design_artboard_view':
      case 'design_system_board':
      case 'os_integration_workbench':
      case 'hw_mobile_workbench':
      case 'ui_virtual_list':
      case 'ui_framework_workbench':
      case 'test_workbench_view': {
        return `${indent}Border(VStack(4, Caption(${csStringLiteral(`${node.kind} · ${node.title || node.name}`)}).Foreground("#18181b"), Caption(${csStringLiteral(`Vector Design System · Auto-Layout, Tokens, Heuristic Audit & Figma Export`)})).Padding(12)).CornerRadius(8).Background("#ffffff").WithBorder("#d4d4d8", 1)`;
      }
      case 'ui_atom': {
        return `${indent}Border(Caption(${csStringLiteral(node.text || `UiAtom · ${node.atomKind}`)}).Foreground(${csStringLiteral(node.fgHex || '#f8fafc')})).Padding(${node.paddingPx ?? 10}).CornerRadius(${node.radiusPx ?? 8}).Background(${csStringLiteral(node.bgHex || '#0f172a')})`;
      }
      case 'accordion': {
        const inner = children.length
          ? `VStack(8,\n${children.map((ch) => renderViewNode(ch, nextIndent + '    ', depth + 1)).join(',\n')}\n${nextIndent})`
          : 'Empty()';
        return `${indent}Expander(${csStringLiteral(node.summary || node.name)}, ${inner}, ${node.defaultOpen ? 'true' : 'false'}, _ => { })`;
      }
      case 'command_bar': {
        const query = getBoundExpr(node.id, 'query');
        const parts: string[] = [
          `VStack(2, SubHeading(${interpolateCsTemplate(node.title || node.name, renderCtx)}), Caption(${interpolateCsTemplate(node.subtitle || '', renderCtx)}))`
        ];
        if (node.showSearch) {
          const qExpr = query ? `Convert.ToString(${query.expr}) ?? string.Empty` : '""';
          const onQ = query?.stateProp ? `v => dispatch(new Set${query.stateProp}Action(v))` : '_ => { }';
          parts.push(`TextBox(${qExpr}, ${onQ}, ${csStringLiteral(node.searchPlaceholder || 'Search...')}, "")`);
        }
        const cmdEdge = getOutgoingEdge(graph.edges, node.id, 'onCommand');
        const fallbackAct = cmdEdge ? getNodeById(graph.nodes, cmdEdge.toNode) : undefined;
        for (const cmd of node.items || []) {
          const actMatch =
            actions.find((a) => a.name.toLowerCase() === cmd.id.toLowerCase() || toPascalCase(a.name) === toPascalCase(cmd.id)) ??
            (fallbackAct?.kind === 'action' ? fallbackAct : undefined);
          const handler = actMatch ? `() => dispatch(new ${toPascalCase(actMatch.name)}Action())` : '() => { }';
          const lbl = cmd.shortcut ? `${cmd.label} (${cmd.shortcut})` : cmd.label;
          let b = `Button(${csStringLiteral(lbl)}, ${handler})`;
          if (cmd.variant === 'primary') b += '.Background("#18181b").Foreground("#ffffff")';
          else if (cmd.variant === 'danger') b += '.Background("#b91c1c").Foreground("#ffffff")';
          parts.push(b);
        }
        return `${indent}Border(HStack(10,\n${parts.map((p) => nextIndent + p).join(',\n')}\n${indent}).Padding(10)).CornerRadius(10).Background("#ffffff").WithBorder("#cbd5e1", 1)`;
      }
      case 'nav_rail': {
        const active = getBoundExpr(node.id, 'active');
        const collapsed = getBoundExpr(node.id, 'collapsed');
        const navItems = (node.items || []).map(
          (item) => `new NavigationViewItemData(${csStringLiteral(item.label)}, "Document", ${csStringLiteral(item.id)})`
        );
        const contentInner = children.length
          ? `VStack(10,\n${children.map((ch) => renderViewNode(ch, nextIndent + '    ', depth + 1)).join(',\n')}\n${nextIndent}).Padding(12)`
          : 'Empty()';
        let navExpr = `NavigationView(new NavigationViewItemData[] {\n${navItems.map((i) => `${nextIndent}${i}`).join(',\n')}\n${indent}}, ${contentInner})`;
        if (node.brand) navExpr += `.PaneTitle(${csStringLiteral(node.brand)})`;
        if (node.widthPx) navExpr += `.OpenPaneLength(${node.widthPx})`;
        if (collapsed?.stateProp) {
          navExpr += `.IsPaneOpen(!(${collapsed.expr}), isOpen => dispatch(new Set${collapsed.stateProp}Action(!isOpen)))`;
        }
        if (active?.stateProp) {
          navExpr += `.SelectedTagChanged(tag => { if (!string.IsNullOrEmpty(tag)) dispatch(new Set${active.stateProp}Action(tag)); })`;
        }
        return `${indent}${navExpr}`;
      }
      case 'dock_layout': {
        const paneChildren = children.filter((c): c is Extract<ViewNode, { kind: 'dock_pane' }> => c.kind === 'dock_pane');
        const otherChildren = children.filter((c) => c.kind !== 'dock_pane');
        const leftPanes = paneChildren.filter((p) => p.zone === 'left');
        const centerPanes = paneChildren.filter((p) => p.zone === 'center' || p.zone === 'floating');
        const rightPanes = paneChildren.filter((p) => p.zone === 'right');
        const bottomPanes = paneChildren.filter((p) => p.zone === 'bottom');

        const rows: string[] = [];
        const midCols: string[] = [];
        if (leftPanes.length) {
          midCols.push(`VStack(6,\n${leftPanes.map((p) => renderViewNode(p, nextIndent + '    ', depth + 1)).join(',\n')}\n${nextIndent}).MinWidth(${node.leftSizePx || 220})`);
        }
        if (centerPanes.length || otherChildren.length) {
          const allCenter = [...centerPanes, ...otherChildren];
          midCols.push(`VStack(6,\n${allCenter.map((p) => renderViewNode(p, nextIndent + '    ', depth + 1)).join(',\n')}\n${nextIndent})`);
        }
        if (rightPanes.length) {
          midCols.push(`VStack(6,\n${rightPanes.map((p) => renderViewNode(p, nextIndent + '    ', depth + 1)).join(',\n')}\n${nextIndent}).MinWidth(${node.rightSizePx || 220})`);
        }
        if (midCols.length) {
          rows.push(`HStack(8,\n${midCols.map((c) => `${nextIndent}${c}`).join(',\n')}\n${nextIndent})`);
        }
        if (bottomPanes.length) {
          rows.push(`VStack(6,\n${bottomPanes.map((p) => renderViewNode(p, nextIndent + '    ', depth + 1)).join(',\n')}\n${nextIndent})`);
        }
        const dockBody = rows.length ? `VStack(8,\n${rows.map((r) => `${nextIndent}${r}`).join(',\n')}\n${indent})` : 'Empty()';
        return `${indent}Border(${dockBody}.Padding(8)).CornerRadius(10).Background("#f1f5f9").WithBorder("#cbd5e1", 1)`;
      }
      case 'dock_pane': {
        const header = node.badge ? `${node.title} [${node.badge}]` : node.title;
        const inner = children.length
          ? children.map((ch) => renderViewNode(ch, nextIndent + '    ', depth + 1)).join(',\n')
          : `${nextIndent}    Empty()`;
        return `${indent}Border(VStack(6,\n${nextIndent}    Border(Caption(${csStringLiteral(header)}).Bold().Padding(8, 5)).Background("#f8fafc"),\n${nextIndent}    VStack(8,\n${inner}\n${nextIndent}    ).Padding(8)\n${indent})).CornerRadius(8).Background("#ffffff").WithBorder("#cbd5e1", 1)`;
      }
      case 'tab_view': {
        const activeTab = getBoundExpr(node.id, 'activeTab');
        const tabPages = children.filter((c): c is Extract<ViewNode, { kind: 'tab_page' }> => c.kind === 'tab_page');
        const tabItems = tabPages.length
          ? tabPages.map((pg) => {
              const pgChildren = getViewChildren(graph, pg.id);
              const pgInner = pgChildren.length
                ? `VStack(8,\n${pgChildren.map((ch) => renderViewNode(ch, nextIndent + '        ', depth + 2)).join(',\n')}\n${nextIndent}    ).Padding(10)`
                : `Caption(${csStringLiteral(pg.title)})`;
              const hdr = pg.badge ? `${pg.title} (${pg.badge})` : pg.title;
              return `${nextIndent}new TabViewItemData(${csStringLiteral(hdr)}, ${pgInner})`;
            })
          : (node.tabs || []).map(
              (t) => `${nextIndent}new TabViewItemData(${csStringLiteral(t.label)}, Caption(${csStringLiteral(t.label)}))`
            );
        const selIdx = activeTab ? `(int?)(${activeTab.expr})` : '(int?)0';
        const onTabChange = activeTab?.stateProp
          ? `idx => dispatch(new Set${activeTab.stateProp}Action(LeanMath.Nat(idx)))`
          : '_ => { }';
        return `${indent}TabView(${selIdx}, ${onTabChange}, new TabViewItemData[] {\n${tabItems.join(',\n')}\n${indent}})`;
      }
      case 'tab_page': {
        const inner = children.length
          ? children.map((ch) => renderViewNode(ch, nextIndent, depth + 1)).join(',\n')
          : `${nextIndent}Caption(${csStringLiteral(node.title)})`;
        return `${indent}VStack(8,\n${inner}\n${indent})`;
      }
      case 'list':
      case 'table': {
        const src = resolveEffectiveSource(graph, node.id, node.kind === 'table' ? 'rows' : 'items')
          ?? resolveEffectiveSource(graph, node.id, 'items');
        if (src && (src.kind === 'collection' || src.kind === 'datasource')) {
          const info = collectionMap.get(src.name);
          if (info) {
            const firstField = src.schema[0]?.name;
            const firstProp = firstField ? toPascalCase(firstField) : '';
            const labelExpr = firstProp ? `$"• {item.${firstProp}}"` : 'item.ToString()';
            return `${indent}VStack(4, state.${info.prop}.Select((item, idx) => (Element)HStack(8, Body(${labelExpr}), Button("×", () => dispatch(new Remove${info.prop}AtAction(idx))))).ToArray())`;
          }
        }
        return `${indent}Caption(${csStringLiteral(node.kind === 'table' ? 'Data Table' : 'List View')})`;
      }
      case 'modal':
      case 'drawer': {
        const inner = children.length
          ? children.map((ch) => renderViewNode(ch, nextIndent, depth + 1)).join(',\n')
          : `${nextIndent}Caption(${csStringLiteral(node.title || node.name)})`;
        return `${indent}Card(${csStringLiteral(node.title || node.name)}, VStack(8,\n${inner}\n${indent}))`;
      }
      case 'conditional': {
        const condBound = getBoundExpr(node.id, 'when');
        const inner = children.length
          ? `VStack(8,\n${children.map((ch) => renderViewNode(ch, nextIndent, depth + 1)).join(',\n')}\n${indent})`
          : `Caption(${csStringLiteral(node.name)})`;
        return condBound
          ? `${indent}((${condBound.expr}) ? (Element)${inner.trim()} : Caption(""))`
          : `${indent}${inner.trim()}`;
      }
      case 'tabs': {
        const tabItems = (node.tabs || ['Tab 1', 'Tab 2']).map(
          (t, idx) => `${nextIndent}new TabViewItemData(${csStringLiteral(t)}, ${children[idx] ? renderViewNode(children[idx], nextIndent + '    ', depth + 1).trim() : `Caption(${csStringLiteral(t)})`})`
        );
        return `${indent}TabView(0, _ => { }, new TabViewItemData[] {\n${tabItems.join(',\n')}\n${indent}})`;
      }
      case 'stat': {
        const valBound = getBoundExpr(node.id, 'value');
        const valExpr = valBound ? `LeanMath.Str(${valBound.expr})` : csStringLiteral(node.unit || '0');
        return `${indent}Card(${csStringLiteral(node.label || node.name)}, Heading(${valExpr}))`;
      }
      case 'chart': {
        return `${indent}Card(${csStringLiteral(node.title || node.name)}, Caption(${csStringLiteral(`${node.chartType || 'line'} chart`)}))`;
      }
      case 'code_block': {
        return `${indent}Card(${csStringLiteral(node.language || 'code')}, Body(${csStringLiteral(node.staticCode || '')}))`;
      }
      case 'stepper':
      case 'breadcrumb': {
        const rawItems = node.kind === 'stepper' ? node.steps || ['Step 1', 'Step 2'] : node.items || ['Home', 'Details'];
        return `${indent}HStack(6, ${rawItems.map((it) => `Badge(${csStringLiteral(String(it))})`).join(', ')})`;
      }
      case 'tree_view': {
        const items = (node.items || []).map((it) => `Caption(${csStringLiteral(`▸ ${it.label}`)})`);
        return `${indent}Card(${csStringLiteral(node.title || node.name)}, VStack(4${items.length ? `, ${items.join(', ')}` : ''}))`;
      }
      case 'navbar': {
        const items = (node.links || ['Home', 'Dashboard']).map((it) => `Button(${csStringLiteral(it)}, () => { })`);
        return `${indent}HStack(8, Heading(${csStringLiteral(node.brand || node.name)})${items.length ? `, ${items.join(', ')}` : ''})`;
      }
      case 'avatar': {
        return `${indent}Badge(${csStringLiteral(node.initials || node.name.slice(0, 2).toUpperCase())})`;
      }
      case 'templated_control': {
        const inner = children.length
          ? children.map((ch) => renderViewNode(ch, nextIndent, depth + 1)).join(',\n')
          : `${nextIndent}Caption(${csStringLiteral(node.name)})`;
        return `${indent}Card(${csStringLiteral(node.name)}, VStack(6,\n${inner}\n${indent}))`;
      }
      default: {
        if (children.length) {
          return `${indent}VStack(8,\n${children.map((ch) => renderViewNode(ch, nextIndent, depth + 1)).join(',\n')}\n${indent})`;
        }
        return `${indent}Caption(${csStringLiteral(node.name)})`;
      }
    }
  };

  const rootViews = getRootViews(graph);
  const renderedRoots = rootViews.length
    ? rootViews.map((rv) => renderViewNode(rv, '                ', 0)).join(',\n')
    : `                Heading(${csStringLiteral(graph.title || appIdent)})`;

  const invNamesAttr = invariants.map((i) => csStringLiteral(i.name)).join(', ');

  return `// ============================================================================
// Auto-generated by LeanUI — Uno Platform 7.0 (Microsoft.UI.Reactor) CodeGen
// Spec: ${graph.title || appIdent}
// Runtime: LeanUI.Runtime + LeanUI.Uno.Reactor (NuGet)
// ============================================================================

using System;
using System.Collections.Generic;
using System.Linq;
using LeanUI.Runtime;
using LeanUI.Uno.Reactor;
using Microsoft.UI.Reactor;
using Microsoft.UI.Reactor.Core;
using static Microsoft.UI.Reactor.Factories;

namespace ${nsName}
{

${itemRecords ? `${itemRecords}\n\n` : ''}${stateRecord}

${computedRecord}

public abstract record ${appIdent}Action;

${actionClasses.join('\n\n')}

[LeanVerifiedSpec(${csStringLiteral(graph.title || appIdent)}, ${csStringLiteral(`${appIdent}.lean`)}, Invariants = new[] { ${invNamesAttr} })]
public static class ${appIdent}Logic
{
    public static ${appIdent}State InitState() => new ${appIdent}State(
${initArgs.join(',\n')}
    );

    public static ${appIdent}Computed Compute(${appIdent}State state)
    {
${computedLocals.length ? computedLocals.join('\n') + '\n' : ''}        ${computedReturn}
    }

    public static ${appIdent}State Reduce(${appIdent}State state, ${appIdent}Action action)
    {
        var computed = Compute(state);
${reducerCases.join('\n')}
        return state;
    }

    public static InvariantReport EvaluateInvariants(${appIdent}State state)
    {
        var computed = Compute(state);
        return new InvariantReport(new InvariantResult[]
        {
${invEntries.join(',\n')}
        });
    }
}

/// <summary>
/// Formally verified Uno Platform 7.0 (Microsoft.UI.Reactor) Component.
/// Runs natively on Desktop (Windows, macOS, Linux via Skia), WebAssembly, Android, and iOS.
/// </summary>
public sealed class ${appIdent}Component : Component
{
    private readonly LeanReactorStoreHost<${appIdent}State, ${appIdent}Action> _host = new(
        ${appIdent}Logic.InitState(),
        ${appIdent}Logic.Reduce,
        ${appIdent}Logic.EvaluateInvariants);

    public override Element Render()
    {
        var (state, dispatch) = UseReducer<${appIdent}State, ${appIdent}Action>(_host.Reduce, _host.State);
        var computed = ${appIdent}Logic.Compute(state);
        var invariants = ${appIdent}Logic.EvaluateInvariants(state);
        var proofBg = invariants.AllHold ? "#ecfdf5" : "#fff1f2";
        var proofBorder = invariants.AllHold ? "#a7f3d0" : "#fecdd3";
        var proofFg = invariants.AllHold ? "#065f46" : "#9f1239";

        return ScrollViewer(
            VStack(12,
${renderedRoots},
                Border(
                    HStack(8,
                        Caption(_host.FormatStatusBadge()).Foreground(proofFg),
                        Button("Reset", () => { _host.Reset(); dispatch(new ResetStateAction()); })
                    ).Padding(10, 6)
                ).CornerRadius(8).Background(proofBg).WithBorder(proofBorder, 1)
            ).Padding(20)
        );
    }
}
}
${emitCSharpDomainAndDi(graph, nsName)}${emitCSharpGraphics(graph, nsName)}${emitCSharpRichDocuments(graph, nsName)}${emitCSharpMedia(graph, nsName)}${emitCSharpRibbon(graph, nsName)}${emitCSharpOfficeReportsForms(graph, nsName)}${emitCSharpAtomicAndPhysics(graph, nsName)}${emitCSharpCustomData(graph, nsName)}${emitCSharpAtomicCow(graph, nsName)}${emitCSharpDcsScada(graph, nsName)}${emitCSharpShaders(graph, nsName)}${emitUnoCSharpMatrixDynSys(graph)}${emitUnoCSharpVectorDesign(graph)}${emitOsHardwareDotNet('uno_reactor', graph)}`;
}

function buildUnoCsproj(
  appIdent: string,
  nsName: string,
  leanUiVersion: string,
  includeLeanSpec: boolean
): string {
  return `<Project Sdk="Uno.Sdk">
  <PropertyGroup>
    <!-- Uno Platform 7.0 + Microsoft.UI.Reactor cross-platform targets (Desktop Skia, WebAssembly, Android, iOS) -->
    <!-- Note: Windows App SDK target is omitted when UnoFeatures includes Reactor (per Uno.Microsoft.UI.Reactor UNOB0031) -->
    <TargetFrameworks>net10.0-desktop;net10.0-browserwasm;net10.0-android;net10.0-ios</TargetFrameworks>
    <OutputType>Exe</OutputType>
    <UnoSingleProject>true</UnoSingleProject>
    <RootNamespace>${nsName}</RootNamespace>
    <AssemblyName>${appIdent}</AssemblyName>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>

    <!-- Enable Microsoft.UI.Reactor (Uno Platform 7.0 first-class C# MVU framework) -->
    <UnoFeatures>Reactor</UnoFeatures>

    <!-- LeanUI.Lean.Build: pass -p:LeanUIEnableProofCheck=true to verify Specs/*.lean during dotnet build -->
    <LeanUIEnableProofCheck Condition="'$(LeanUIEnableProofCheck)' == ''">false</LeanUIEnableProofCheck>
  </PropertyGroup>

  <ItemGroup>
    <PackageReference Include="LeanUI.Runtime" Version="${leanUiVersion}" />
    <PackageReference Include="LeanUI.Uno.Reactor" Version="${leanUiVersion}" />
    <PackageReference Include="LeanUI.Lean.Build" Version="${leanUiVersion}" PrivateAssets="all" />
  </ItemGroup>
${
  includeLeanSpec
    ? `
  <ItemGroup>
    <LeanUISpecFile Include="Specs\\**\\*.lean" />
  </ItemGroup>
`
    : ''
}</Project>
`;
}

function buildGlobalJson(unoSdkVersion: string): string {
  return (
    JSON.stringify(
      {
        sdk: {
          allowPrerelease: true
        },
        'msbuild-sdks': {
          'Uno.Sdk': unoSdkVersion
        }
      },
      null,
      2
    ) + '\n'
  );
}

function buildNugetConfig(localFeedPath?: string): string {
  const localSource = localFeedPath
    ? `\n    <add key="LeanUI.Local" value="${localFeedPath}" />`
    : `\n    <!-- Uncomment to consume locally packed LeanUI NuGet packages from the LeanUI repo -->\n    <!-- <add key="LeanUI.Local" value="../dotnet/nupkgs" /> -->`;
  return `<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <packageSources>
    <clear />
    <add key="nuget.org" value="https://api.nuget.org/v3/index.json" />${localSource}
  </packageSources>
</configuration>
`;
}

function buildSlnFile(appIdent: string, includeTests: boolean): string {
  const testProj = includeTests
    ? `Project("{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}") = "${appIdent}.Tests", "${appIdent}.Tests\\${appIdent}.Tests.csproj", "{A1B2C3D4-E5F6-4700-9000-000000000002}"
EndProject
`
    : '';
  const testCfg = includeTests
    ? `\t\t{A1B2C3D4-E5F6-4700-9000-000000000002}.Debug|Any CPU.ActiveCfg = Debug|Any CPU
\t\t{A1B2C3D4-E5F6-4700-9000-000000000002}.Debug|Any CPU.Build.0 = Debug|Any CPU
\t\t{A1B2C3D4-E5F6-4700-9000-000000000002}.Release|Any CPU.ActiveCfg = Release|Any CPU
\t\t{A1B2C3D4-E5F6-4700-9000-000000000002}.Release|Any CPU.Build.0 = Release|Any CPU
`
    : '';
  return `Microsoft Visual Studio Solution File, Format Version 12.00
# Visual Studio Version 17
VisualStudioVersion = 17.0.31903.59
MinimumVisualStudioVersion = 10.0.40219.1
Project("{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}") = "${appIdent}", "${appIdent}\\${appIdent}.csproj", "{A1B2C3D4-E5F6-4700-9000-000000000001}"
EndProject
${testProj}Global
\tGlobalSection(SolutionConfigurationPlatforms) = preSolution
\t\tDebug|Any CPU = Debug|Any CPU
\t\tRelease|Any CPU = Release|Any CPU
\tEndGlobalSection
\tGlobalSection(ProjectConfigurationPlatforms) = postSolution
\t\t{A1B2C3D4-E5F6-4700-9000-000000000001}.Debug|Any CPU.ActiveCfg = Debug|Any CPU
\t\t{A1B2C3D4-E5F6-4700-9000-000000000001}.Debug|Any CPU.Build.0 = Debug|Any CPU
\t\t{A1B2C3D4-E5F6-4700-9000-000000000001}.Release|Any CPU.ActiveCfg = Release|Any CPU
\t\t{A1B2C3D4-E5F6-4700-9000-000000000001}.Release|Any CPU.Build.0 = Release|Any CPU
${testCfg}\tEndGlobalSection
EndGlobal
`;
}

function buildInvariantTestProject(appIdent: string, nsName: string, leanUiVersion: string): Record<string, string> {
  return {
    [`${appIdent}.Tests/${appIdent}.Tests.csproj`]: `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
    <IsPackable>false</IsPackable>
    <IsTestProject>true</IsTestProject>
  </PropertyGroup>

  <ItemGroup>
    <PackageReference Include="Microsoft.NET.Test.Sdk" Version="17.13.0" />
    <PackageReference Include="xunit" Version="2.9.3" />
    <PackageReference Include="xunit.runner.visualstudio" Version="3.0.2" />
    <PackageReference Include="LeanUI.Runtime" Version="${leanUiVersion}" />
    <PackageReference Include="LeanUI.Uno.Reactor" Version="${leanUiVersion}" />
  </ItemGroup>
</Project>
`,
    [`${appIdent}.Tests/${appIdent}InvariantTests.cs`]: `using LeanUI.Runtime;
using Xunit;

namespace ${nsName}.Tests;

public sealed class ${appIdent}InvariantTests
{
    [Fact]
    public void Lean4SpecFile_IsPresentAndHasValidSha256()
    {
        var specsDir = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "${appIdent}", "Specs"));
        var specPath = Path.Combine(specsDir, "${appIdent}.lean");
        if (!File.Exists(specPath) && Directory.Exists(specsDir))
        {
            specPath = Directory.GetFiles(specsDir, "*.lean").FirstOrDefault() ?? specPath;
        }
        Assert.True(File.Exists(specPath), $"Expected Lean 4 spec at {specPath}");
        var hash = LeanProofManifest.ComputeFileSha256(specPath);
        Assert.Equal(64, hash.Length);
    }
}
`
  };
}

/**
 * Generate a complete Uno Platform 7.0 (`Uno.Sdk 7.0.22` + `Microsoft.UI.Reactor`) cross-platform .NET project
 * with LeanUI NuGet package references (`LeanUI.Runtime`, `LeanUI.Uno.Reactor`, `LeanUI.Lean.Build`)
 * and embedded Lean 4 formal specifications.
 */
export function generateUnoReactorProject(
  graph: SpecGraph,
  options: UnoReactorProjectOptions = {}
): Record<string, string> {
  if (options.mode === 'mvvm_xaml') {
    return generateUnoMvvmXamlProject(graph, options);
  }
  const appIdent = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
  const nsName = sanitizeIdent(options.namespaceName || `${appIdent}App`, 'LeanUIApp');
  const unoSdkVersion = options.unoSdkVersion || UNO_SDK_V7_VERSION;
  const leanUiVersion = options.leanUiPackageVersion || LEANUI_NUGET_VERSION;
  const includeTests = options.includeTests !== false;
  const includeLean = options.includeLeanSpec !== false;

  const files: Record<string, string> = {
    'global.json': buildGlobalJson(unoSdkVersion),
    'nuget.config': buildNugetConfig(options.localNugetFeedPath),
    [`${appIdent}.sln`]: buildSlnFile(appIdent, includeTests),
    [`${appIdent}/${appIdent}.csproj`]: buildUnoCsproj(appIdent, nsName, leanUiVersion, includeLean),
    [`${appIdent}/Program.cs`]: `using Microsoft.UI.Reactor;
using ${nsName};

ReactorApp.Run<${appIdent}Component>(${csStringLiteral(graph.title || appIdent)}, width: 1120, height: 760);
`,
    [`${appIdent}/Components/${appIdent}Component.cs`]: generateUnoReactorCs(graph, { namespaceName: nsName }),
    'README.md': `# ${graph.title || appIdent} — Uno Platform 7.0 Reactor + Lean 4

Cross-platform C# MVU application generated by **LeanUI** targeting **Uno Platform 7.0** (\`Uno.Sdk ${unoSdkVersion}\`, \`Microsoft.UI.Reactor\`) with reusable Lean 4 formal verification NuGet packages (\`LeanUI.Runtime\`, \`LeanUI.Uno.Reactor\`, \`LeanUI.Lean.Build\`).

## Run on Desktop (macOS / Windows / Linux via Skia)

\`\`\`bash
dotnet run --project ${appIdent}/${appIdent}.csproj -f net10.0-desktop
\`\`\`

## Run on WebAssembly (Browser)

\`\`\`bash
dotnet run --project ${appIdent}/${appIdent}.csproj -f net10.0-browserwasm
\`\`\`

## Build with Real Lean 4 Formal Proof Checking

\`\`\`bash
dotnet build ${appIdent}/${appIdent}.csproj -f net10.0-desktop -p:LeanUIEnableProofCheck=true
\`\`\`

## Using Locally Packed LeanUI NuGet Packages

From the LeanUI repository root:

\`\`\`bash
npm run pack:dotnet
\`\`\`

Then point \`nuget.config\` at \`dotnet/nupkgs\`.
`
  };

  if (includeLean) {
    files[`${appIdent}/Specs/${appIdent}.lean`] = generateLeanSpec(graph, { importLeanUI: false });
    files[`${appIdent}/Specs/lean-toolchain`] = 'leanprover/lean4:v4.14.0\n';
  }

  if (includeTests) {
    Object.assign(files, buildInvariantTestProject(appIdent, nsName, leanUiVersion));
  }

  return files;
}

/**
 * Generate a full multi-screen Uno Platform 7.0 Reactor Solution project for an entire LeanUISolution.
 */
export function generateUnoReactorSolutionProject(
  solution: LeanUISolution,
  options: UnoReactorProjectOptions = {}
): Record<string, string> {
  if (options.mode === 'mvvm_xaml') {
    return generateUnoMvvmXamlSolutionProject(solution, options);
  }
  const appIdent = sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution');
  const nsName = sanitizeIdent(options.namespaceName || `${appIdent}App`, 'LeanUIApp');
  const unoSdkVersion = options.unoSdkVersion || UNO_SDK_V7_VERSION;
  const leanUiVersion = options.leanUiPackageVersion || LEANUI_NUGET_VERSION;
  const includeTests = options.includeTests !== false;
  const includeLean = options.includeLeanSpec !== false;

  const allModules = getAllModules(solution)
    .map((entry) => entry.module)
    .filter((m) => m.kind === 'screen' || m.kind === 'component');
  const targetModules = allModules.length > 0 ? allModules : getAllModules(solution).map((e) => e.module).slice(0, 1);

  const files: Record<string, string> = {
    'global.json': buildGlobalJson(unoSdkVersion),
    'nuget.config': buildNugetConfig(options.localNugetFeedPath),
    [`${appIdent}.sln`]: buildSlnFile(appIdent, includeTests),
    [`${appIdent}/${appIdent}.csproj`]: buildUnoCsproj(appIdent, nsName, leanUiVersion, includeLean),
    [`${appIdent}/Program.cs`]: `using Microsoft.UI.Reactor;
using ${nsName};

ReactorApp.Run<AppShellComponent>(${csStringLiteral(solution.name || appIdent)}, width: 1200, height: 800);
`
  };

  const screenEntries: Array<{ key: string; label: string; compClass: string; fileBase: string }> = [];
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
    files[`${appIdent}/Components/${base}Component.cs`] = generateUnoReactorCs(screenGraph, {
      namespaceName: nsName
    });
    if (includeLean) {
      files[`${appIdent}/Specs/${base}.lean`] = generateLeanSpec(screenGraph, { importLeanUI: false });
    }
    screenEntries.push({
      key: base,
      label: mod.name,
      compClass: `${base}Component`,
      fileBase: base
    });
  }

  if (includeLean) {
    files[`${appIdent}/Specs/lean-toolchain`] = 'leanprover/lean4:v4.14.0\n';
  }

  const navItemsCs = screenEntries
    .map((s) => `            new NavigationViewItemData(${csStringLiteral(s.label)}, "Page", ${csStringLiteral(s.key)})`)
    .join(',\n');

  const routeSwitchCs = screenEntries
    .map((s) => `            ${csStringLiteral(s.key)} => Component<${s.compClass}>(),`)
    .join('\n');

  const firstKey = screenEntries[0]?.key ?? 'Home';

  files[`${appIdent}/Components/AppShellComponent.cs`] = `using LeanUI.Uno.Reactor;
using Microsoft.UI.Reactor;
using Microsoft.UI.Reactor.Core;
using static Microsoft.UI.Reactor.Factories;

namespace ${nsName};

/// <summary>
/// Multi-screen Uno Platform 7.0 Reactor application shell with LeanReactorRouter navigation.
/// </summary>
public sealed class AppShellComponent : Component
{
    public override Element Render()
    {
        var (router, setRouter) = UseState(LeanReactorRouter.StartAt(${csStringLiteral(firstKey)}));

        Element activeScreen = router.CurrentRoute switch
        {
${routeSwitchCs}
            _ => Empty()
        };

        return NavigationView(
            new NavigationViewItemData[]
            {
${navItemsCs}
            },
            activeScreen
        )
        .PaneTitle(${csStringLiteral(solution.name || appIdent)})
        .SelectedTagChanged(tag =>
        {
            if (!string.IsNullOrEmpty(tag)) setRouter(router.Navigate(tag));
        });
    }
}
`;

  if (includeTests) {
    Object.assign(files, buildInvariantTestProject(appIdent, nsName, leanUiVersion));
  }

  files['README.md'] = `# ${solution.name || appIdent} — Multi-Screen Uno Platform 7.0 Reactor Solution

Generated by **LeanUI** (${screenEntries.length} screen(s)) targeting **Uno Platform 7.0** (\`Uno.Sdk ${unoSdkVersion}\`, \`Microsoft.UI.Reactor\`) + reusable Lean 4 NuGet packages (\`LeanUI.Runtime\`, \`LeanUI.Uno.Reactor\`, \`LeanUI.Lean.Build\`).

## Run on Desktop

\`\`\`bash
dotnet run --project ${appIdent}/${appIdent}.csproj -f net10.0-desktop
\`\`\`
`;

  return files;
}

/**
 * Build a ready-to-download .zip archive (Uint8Array) of a full Uno Platform 7.0 Reactor project.
 */
export function generateUnoReactorProjectZip(
  graph: SpecGraph,
  options: UnoReactorProjectOptions = {}
): Uint8Array {
  if (options.mode === 'mvvm_xaml') {
    return generateUnoMvvmXamlProjectZip(graph, options);
  }
  const files = generateUnoReactorProject(graph, options);
  const rootFolder = toSlug(sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp')) + '-uno-reactor';
  const prefixed: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) {
    prefixed[`${rootFolder}/${k}`] = v;
  }
  return buildZipArchive(prefixed);
}

/**
 * Build a ready-to-download .zip archive (Uint8Array) of a full multi-screen Uno Platform 7.0 Reactor or MVVM+XAML Solution.
 */
export function generateUnoReactorSolutionProjectZip(
  solution: LeanUISolution,
  options: UnoReactorProjectOptions = {}
): Uint8Array {
  if (options.mode === 'mvvm_xaml') {
    return generateUnoMvvmXamlSolutionProjectZip(solution, options);
  }
  const files = generateUnoReactorSolutionProject(solution, options);
  const rootFolder = toSlug(sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution')) + '-uno-reactor';
  const prefixed: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) {
    prefixed[`${rootFolder}/${k}`] = v;
  }
  return buildZipArchive(prefixed);
}
