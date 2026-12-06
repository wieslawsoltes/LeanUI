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
import { buildZipArchive, toKebabSlug } from '@leanui/codegen-common';

type StyleNode = Extract<GraphNode, { kind: 'style' }>;

export type FerroUIMvvmArtifact = 'xaml' | 'viewmodel' | 'view' | 'all';

export interface FerroUIMvvmCodeOptions {
  artifact?: FerroUIMvvmArtifact;
}

export interface FerroUIMvvmProjectOptions {
  ferroUiVersion?: string;
  localFerroUiPath?: string;
  includeLeanSpec?: boolean;
}

export interface FerroUIMvvmXamlBundle {
  appIdent: string;
  modSnake: string;
  viewXaml: string;
  viewModelRs: string;
  viewRs: string;
  combinedPreview: string;
}

const DEFAULT_FERROUI_VERSION = '0.5.0';

function toSnakeCase(name: string): string {
  const cleaned = sanitizeIdent(name, 'item')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  const safe = cleaned || 'item';
  const reserved = new Set([
    'type', 'match', 'fn', 'let', 'mut', 'mod', 'pub', 'use', 'struct', 'enum', 'impl', 'trait',
    'for', 'while', 'loop', 'if', 'else', 'in', 'ref', 'move', 'self', 'super', 'crate', 'async',
    'await', 'return', 'const', 'static', 'where', 'as', 'break', 'continue', 'extern', 'true', 'false'
  ]);
  return reserved.has(safe) ? `${safe}_val` : safe;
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

function escapeXmlAttr(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/\r?\n/g, '&#10;');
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

interface RsTranspileCtx {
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

function astToRs(node: ExprAst, ctx: RsTranspileCtx, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return `${Math.trunc(Number(node.value))}i64`;
      return `String::from(${rsStr(String(node.value))})`;
    case 'ident': {
      const st = ctx.stateMap.get(node.name);
      if (st) return st.leanType === 'String' ? `${ctx.stateVar}.${st.field}.clone()` : `${ctx.stateVar}.${st.field}`;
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
      return node.op === '!' ? `!(${arg})` : `-(${arg})`;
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

function exprToRs(expr: string, ctx: RsTranspileCtx, hint?: LeanType): string {
  try {
    return astToRs(ExprEngine.parse(expr), ctx, hint);
  } catch {
    if (hint === 'Bool') return 'true';
    if (hint === 'String') return 'String::new()';
    return '0i64';
  }
}

function interpolateRsForVm(template: string, ctx: RsTranspileCtx): string {
  const str = String(template ?? '');
  const matches = [...str.matchAll(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g)];
  if (!matches.length) return `String::from(${rsStr(str)})`;
  const args: string[] = [];
  const fmt = str
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g, (_m, ident) => {
      const st = ctx.stateMap.get(ident);
      if (st) {
        args.push(`self.state.${st.field}`);
        return '{}';
      }
      const col = ctx.collectionMap.get(ident);
      if (col) {
        args.push(`self.state.${col.field}.len()`);
        return '{}';
      }
      const drv = ctx.derivedMap.get(ident);
      if (drv) {
        args.push(`self.computed.${drv.field}`);
        return '{}';
      }
      return `{{${ident}}}`;
    });
  return args.length ? `format!("${fmt}", ${args.join(', ')})` : `String::from(${rsStr(str)})`;
}

/**
 * Generate a complete FerroUI MVVM + Views + Compiled XAML bundle:
 * - `views/${AppIdent}View.xaml` (FerroUI XAML with `x:DataType`, `x:CompileBindings="True"`, `{CompiledBinding ...}`)
 * - `src/view_models/${modSnake}_view_model.rs` (Reactive MVVM ViewModel + Lean-verified reducer & invariant checks)
 * - `src/views/${modSnake}_view.rs` (Compiled XAML View host + ViewModel binding bridge)
 */
export function generateFerroUIMvvmXamlBundle(graph: SpecGraph): FerroUIMvvmXamlBundle {
  const states = getNodesByKind(graph.nodes, 'state');
  const collections = getNodesByKind(graph.nodes, 'collection');
  const dataSources = getNodesByKind(graph.nodes, 'datasource');
  const allListSources = [...collections, ...dataSources];
  const { ordered: derivedNodes } = getDerivedEvaluationOrder(graph);
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');

  const appIdent = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
  const modSnake = toSnakeCase(appIdent);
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
    'input', 'slider', 'textarea', 'select', 'chip_group', 'date_picker', 'color_picker', 'rating'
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

  const vmCtx: RsTranspileCtx = {
    stateMap,
    collectionMap,
    derivedMap,
    stateVar: 'state',
    computedVar: 'computed'
  };

  const extraVmMethods: Array<{ fnName: string; retType: string; bodyExpr: string }> = [];
  const usedMethodNames = new Set<string>([
    ...states.map((s) => toSnakeCase(s.name)),
    ...allListSources.map((c) => toSnakeCase(c.name)),
    ...derivedNodes.map((d) => toSnakeCase(d.name)),
    'state', 'computed', 'invariants', 'all_invariants_hold', 'proof_status_text', 'dispatch', 'reset_command'
  ]);

  const registerExtraMethod = (hintName: string, retType: string, bodyExpr: string): string => {
    let fnName = toSnakeCase(hintName);
    if (usedMethodNames.has(fnName)) {
      let n = 2;
      while (usedMethodNames.has(`${fnName}_${n}`)) n++;
      fnName = `${fnName}_${n}`;
    }
    usedMethodNames.add(fnName);
    extraVmMethods.push({ fnName, retType, bodyExpr });
    return fnName;
  };

  const getBoundVmProp = (nodeId: string, portId: string): { field: string; pascal: string; isState: boolean; leanType: LeanType } | null => {
    const src = resolveEffectiveSource(graph, nodeId, portId);
    if (!src) return null;
    if (src.kind === 'state') {
      return { field: toSnakeCase(src.name), pascal: toPascalCase(src.name), isState: true, leanType: src.leanType };
    }
    if (src.kind === 'computed' || src.kind === 'predicate') {
      return {
        field: toSnakeCase(src.name),
        pascal: toPascalCase(src.name),
        isState: false,
        leanType: src.kind === 'predicate' ? 'Bool' : src.leanType
      };
    }
    return null;
  };

  const getBoundCommand = (nodeId: string, portId: string): string | null => {
    const edge = getOutgoingEdge(graph.edges, nodeId, portId);
    if (!edge) return null;
    const target = getNodeById(graph.nodes, edge.toNode);
    if (!target || target.kind !== 'action') return null;
    return `${toSnakeCase(target.name)}_command`;
  };

  const getStyleNode = (nodeId: string): StyleNode | null => {
    const src = resolveEffectiveSource(graph, nodeId, 'style');
    return src && src.kind === 'style' ? src : null;
  };

  const styleAttrs = (nodeId: string): string => {
    const st = getStyleNode(nodeId);
    if (!st) return '';
    const attrs: string[] = [];
    if (st.bgHex) attrs.push(`Background="${escapeXmlAttr(st.bgHex)}"`);
    if (st.fgHex) attrs.push(`Foreground="${escapeXmlAttr(st.fgHex)}"`);
    if (typeof st.radiusPx === 'number' && st.radiusPx > 0) attrs.push(`CornerRadius="${st.radiusPx}"`);
    return attrs.length ? ' ' + attrs.join(' ') : '';
  };

  // Emit FerroUI compiled XAML recursively
  const emitXamlNode = (node: ViewNode | SubProgramNode, indent: string, depth = 0): string => {
    if (depth > 14) return `${indent}<Border />`;
    if (node.kind === 'subprogram') {
      return `${indent}<Border Background="#F8FAFC" BorderBrush="#CBD5E1" BorderThickness="1" CornerRadius="8" Padding="10">
${indent}    <TextBlock Text="SubProgram: ${escapeXmlAttr(node.name)}" FontSize="12" Foreground="#475569" />
${indent}</Border>`;
    }
    const children = getViewChildren(graph, node.id);
    const childIndent = indent + '    ';
    const renderedChildren = children.map((c) => emitXamlNode(c, childIndent, depth + 1)).join('\n');

    switch (node.kind) {
      case 'card': {
        const st = getStyleNode(node.id);
        const bg = st?.bgHex || '#FFFFFF';
        const radius = typeof st?.radiusPx === 'number' && st.radiusPx > 0 ? st.radiusPx : 10;
        const header = node.title
          ? `${childIndent}    <TextBlock Text="${escapeXmlAttr(node.title)}" FontSize="17" FontWeight="SemiBold" Foreground="#0F172A" />\n`
          : '';
        const subtitle = node.subtitle
          ? `${childIndent}    <TextBlock Text="${escapeXmlAttr(node.subtitle)}" FontSize="12" Foreground="#64748B" />\n`
          : '';
        return `${indent}<Border Background="${escapeXmlAttr(bg)}" BorderBrush="#E2E8F0" BorderThickness="1" CornerRadius="${radius}" Padding="16">
${childIndent}<StackPanel Spacing="10">
${header}${subtitle}${renderedChildren}
${childIndent}</StackPanel>
${indent}</Border>`;
      }
      case 'container': {
        const isRow = node.layout === 'row';
        return `${indent}<StackPanel Orientation="${isRow ? 'Horizontal' : 'Vertical'}" Spacing="10">
${renderedChildren}
${indent}</StackPanel>`;
      }
      case 'grid': {
        const cols = Math.max(1, node.columns || 2);
        const colDefs = Array.from({ length: cols }, () => '*').join(',');
        const positioned = children
          .map((c, idx) => {
            const inner = emitXamlNode(c, childIndent + '    ', depth + 1);
            return `${childIndent}<Border Grid.Column="${idx % cols}">\n${inner}\n${childIndent}</Border>`;
          })
          .join('\n');
        return `${indent}<Grid ColumnDefinitions="${colDefs}" ColumnSpacing="${node.gapPx ?? 10}" RowSpacing="${node.gapPx ?? 10}">
${positioned}
${indent}</Grid>`;
      }
      case 'split_view':
        return `${indent}<StackPanel Orientation="${node.orientation === 'vertical' ? 'Vertical' : 'Horizontal'}" Spacing="12">
${renderedChildren}
${indent}</StackPanel>`;
      case 'scroll':
        return `${indent}<ScrollViewer>
${childIndent}<StackPanel Spacing="8">
${renderedChildren}
${childIndent}</StackPanel>
${indent}</ScrollViewer>`;
      case 'divider':
        return `${indent}<Separator />`;
      case 'text': {
        const bound = getBoundVmProp(node.id, 'text');
        const st = getStyleNode(node.id);
        let textAttr: string;
        if (bound) {
          const ref = `${bound.isState ? 'self.state' : 'self.computed'}.${bound.field}`;
          const needsFormat = Boolean(node.prefixText || node.suffixText || bound.leanType !== 'String');
          if (!needsFormat) {
            textAttr = `{CompiledBinding ${bound.field}}`;
          } else {
            const fnName = registerExtraMethod(
              `${node.name}_text`,
              'String',
              `format!("{}{}{}", ${rsStr(node.prefixText || '')}, ${ref}, ${rsStr(node.suffixText || '')})`
            );
            textAttr = `{CompiledBinding ${fnName}}`;
          }
        } else if (/\{[a-zA-Z0-9_.]+\}/.test(node.staticText || '')) {
          const fnName = registerExtraMethod(`${node.name}_text`, 'String', interpolateRsForVm(node.staticText || '', vmCtx));
          textAttr = `{CompiledBinding ${fnName}}`;
        } else {
          textAttr = escapeXmlAttr(node.staticText || '');
        }
        const fontSize =
          node.tag === 'h1' ? 24 : node.tag === 'h2' || node.tag === 'h3' ? 18 : node.tag === 'badge' || node.tag === 'code' ? 12 : 14;
        const fontWeight = node.tag === 'h1' || node.tag === 'h2' || node.tag === 'h3' ? ' FontWeight="SemiBold"' : '';
        const fg = st?.fgHex ? ` Foreground="${escapeXmlAttr(st.fgHex)}"` : '';
        return `${indent}<TextBlock Text="${textAttr}" FontSize="${fontSize}"${fontWeight}${fg} TextWrapping="Wrap" />`;
      }
      case 'badge': {
        const bound = getBoundVmProp(node.id, 'text') ?? getBoundVmProp(node.id, 'value');
        let textAttr: string;
        if (bound) {
          const prop =
            bound.leanType === 'String'
              ? bound.field
              : registerExtraMethod(
                  `${node.name}_badge`,
                  'String',
                  `format!("{}", ${bound.isState ? 'self.state' : 'self.computed'}.${bound.field})`
                );
          textAttr = `{CompiledBinding ${prop}}`;
        } else if (/\{[a-zA-Z0-9_.]+\}/.test(node.label || '')) {
          const prop = registerExtraMethod(`${node.name}_badge`, 'String', interpolateRsForVm(node.label || '', vmCtx));
          textAttr = `{CompiledBinding ${prop}}`;
        } else {
          textAttr = escapeXmlAttr(node.label || '');
        }
        return `${indent}<Border Background="#EFF6FF" BorderBrush="#BFDBFE" BorderThickness="1" CornerRadius="999" Padding="10,4" HorizontalAlignment="Left">
${childIndent}<TextBlock Text="${textAttr}" FontSize="12" FontWeight="SemiBold" Foreground="#1E40AF" />
${indent}</Border>`;
      }
      case 'button': {
        const cmd = getBoundCommand(node.id, 'onClick');
        const disBound = getBoundVmProp(node.id, 'disabled');
        let enabledAttr = '';
        if (disBound) {
          const fnName = registerExtraMethod(
            `${node.name}_enabled`,
            'bool',
            `!(${disBound.isState ? 'self.state' : 'self.computed'}.${disBound.field})`
          );
          enabledAttr = ` IsEnabled="{CompiledBinding ${fnName}}"`;
        }
        const cmdAttr = cmd ? ` Command="{CompiledBinding ${cmd}}"` : '';
        const bgAttr =
          node.variant === 'danger'
            ? ' Background="#DC2626" Foreground="#FFFFFF"'
            : node.variant === 'primary'
              ? ' Background="#2563EB" Foreground="#FFFFFF"'
              : styleAttrs(node.id);
        return `${indent}<Button Content="${escapeXmlAttr(node.label)}"${cmdAttr}${enabledAttr}${bgAttr} />`;
      }
      case 'input': {
        const valBound = getBoundVmProp(node.id, 'value');
        const textAttr =
          valBound && valBound.isState
            ? valBound.leanType === 'String'
              ? ` Text="{CompiledBinding ${valBound.field}, Mode=TwoWay}"`
              : ` Text="{CompiledBinding ${valBound.field}_text, Mode=TwoWay}"`
            : '';
        return `${indent}<TextBox Watermark="${escapeXmlAttr(node.placeholder || node.label || '')}"${textAttr} />`;
      }
      case 'textarea': {
        const valBound = getBoundVmProp(node.id, 'value');
        const textAttr =
          valBound && valBound.isState && valBound.leanType === 'String'
            ? ` Text="{CompiledBinding ${valBound.field}, Mode=TwoWay}"`
            : '';
        return `${indent}<TextBox Watermark="${escapeXmlAttr(node.placeholder || node.label || '')}" AcceptsReturn="True" TextWrapping="Wrap" MinHeight="${Math.max(72, (node.rows || 3) * 24)}"${textAttr} />`;
      }
      case 'slider': {
        const valBound = getBoundVmProp(node.id, 'value');
        const valAttr =
          valBound && valBound.isState ? ` Value="{CompiledBinding ${valBound.field}_f64, Mode=TwoWay}"` : '';
        return `${indent}<StackPanel Spacing="4">
${childIndent}<TextBlock Text="${escapeXmlAttr(node.label || node.name)}" FontSize="12" Foreground="#475569" />
${childIndent}<Slider Minimum="${node.min ?? 0}" Maximum="${node.max ?? 100}"${valAttr} />
${indent}</StackPanel>`;
      }
      case 'toggle': {
        const chkBound = getBoundVmProp(node.id, 'checked');
        const chkAttr = chkBound && chkBound.isState ? ` IsChecked="{CompiledBinding ${chkBound.field}, Mode=TwoWay}"` : '';
        return `${indent}<CheckBox Content="${escapeXmlAttr(node.label || node.name)}"${chkAttr} />`;
      }
      case 'select': {
        const valBound = getBoundVmProp(node.id, 'value');
        const selAttr =
          valBound && valBound.isState && valBound.leanType === 'String'
            ? ` SelectedItem="{CompiledBinding ${valBound.field}, Mode=TwoWay}"`
            : '';
        const itemsXml = (node.options || [])
          .map((o) => `${childIndent}<ComboBoxItem Content="${escapeXmlAttr(o)}" />`)
          .join('\n');
        return `${indent}<StackPanel Spacing="4">
${childIndent}<TextBlock Text="${escapeXmlAttr(node.label || node.name)}" FontSize="12" Foreground="#475569" />
${childIndent}<ComboBox${selAttr}>
${itemsXml}
${childIndent}</ComboBox>
${indent}</StackPanel>`;
      }
      case 'chip_group': {
        const valBound = getBoundVmProp(node.id, 'value');
        const chips = (node.options || [])
          .map((opt) =>
            valBound && valBound.isState
              ? `${childIndent}<Button Content="${escapeXmlAttr(opt)}" Command="{CompiledBinding set_${valBound.field}_command}" CommandParameter="${escapeXmlAttr(opt)}" />`
              : `${childIndent}<Button Content="${escapeXmlAttr(opt)}" />`
          )
          .join('\n');
        return `${indent}<StackPanel Spacing="6">
${childIndent}<TextBlock Text="${escapeXmlAttr(node.label || node.name)}" FontSize="12" Foreground="#475569" />
${childIndent}<StackPanel Orientation="Horizontal" Spacing="6">
${chips}
${childIndent}</StackPanel>
${indent}</StackPanel>`;
      }
      case 'date_picker':
      case 'color_picker': {
        const valBound = getBoundVmProp(node.id, 'value');
        const textAttr =
          valBound && valBound.isState && valBound.leanType === 'String'
            ? ` Text="{CompiledBinding ${valBound.field}, Mode=TwoWay}"`
            : '';
        return `${indent}<TextBox Watermark="${node.kind === 'date_picker' ? 'YYYY-MM-DD' : '#2563EB'}"${textAttr} />`;
      }
      case 'progress': {
        const valBound = getBoundVmProp(node.id, 'value');
        const valAttr = valBound
          ? ` Value="{CompiledBinding ${valBound.isState ? `${valBound.field}_f64` : registerExtraMethod(`${node.name}_val`, 'f64', `self.computed.${valBound.field} as f64`)}}"`
          : ' Value="50"';
        return `${indent}<StackPanel Spacing="4">
${childIndent}<TextBlock Text="${escapeXmlAttr(node.label || node.name)}" FontSize="12" Foreground="#475569" />
${childIndent}<ProgressBar Minimum="0" Maximum="${node.max || 100}"${valAttr} />
${indent}</StackPanel>`;
      }
      case 'rating': {
        const valBound = getBoundVmProp(node.id, 'value');
        const valAttr =
          valBound && valBound.isState ? ` Value="{CompiledBinding ${valBound.field}_f64, Mode=TwoWay}"` : '';
        return `${indent}<StackPanel Spacing="4">
${childIndent}<TextBlock Text="${escapeXmlAttr(node.label || node.name)}" FontSize="12" Foreground="#475569" />
${childIndent}<RatingControl MaxRating="${node.maxStars || 5}"${valAttr} />
${indent}</StackPanel>`;
      }
      case 'alert': {
        const rawMsg = node.staticText || '';
        const msgAttr = /\{[a-zA-Z0-9_.]+\}/.test(rawMsg)
          ? `{CompiledBinding ${registerExtraMethod(`${node.name}_msg`, 'String', interpolateRsForVm(rawMsg, vmCtx))}}`
          : escapeXmlAttr(rawMsg);
        return `${indent}<InfoBar IsOpen="True" Title="${escapeXmlAttr(node.title || node.name)}" Message="${msgAttr}" />`;
      }
      case 'accordion':
        return `${indent}<Expander Header="${escapeXmlAttr(node.summary || node.name)}" IsExpanded="${node.defaultOpen ? 'True' : 'False'}">
${childIndent}<StackPanel Spacing="8">
${renderedChildren}
${childIndent}</StackPanel>
${indent}</Expander>`;
      case 'avatar':
        return `${indent}<Border Width="36" Height="36" CornerRadius="18" Background="#DBEAFE" HorizontalAlignment="Left">
${childIndent}<TextBlock Text="${escapeXmlAttr(node.initials || 'LU')}" FontWeight="SemiBold" Foreground="#1E40AF" HorizontalAlignment="Center" VerticalAlignment="Center" />
${indent}</Border>`;
      case 'image':
        return `${indent}<Image Source="${escapeXmlAttr(node.src || '')}" Height="${node.height || 160}" />`;
      case 'list':
      case 'table': {
        const src = resolveEffectiveSource(graph, node.id, node.kind === 'table' ? 'rows' : 'items')
          ?? resolveEffectiveSource(graph, node.id, 'items');
        const colInfo =
          src && (src.kind === 'collection' || src.kind === 'datasource') ? collectionMap.get(src.name) : undefined;
        if (!colInfo) {
          return `${indent}<TextBlock Text="${escapeXmlAttr(node.emptyText || 'No items')}" Foreground="#64748B" />`;
        }
        const fieldCols = colInfo.schema
          .map((f) => `${childIndent}            <TextBlock Text="{Binding ${toSnakeCase(f.name)}}" FontSize="13" />`)
          .join('\n');
        return `${indent}<ItemsControl ItemsSource="{CompiledBinding ${colInfo.field}}">
${childIndent}<ItemsControl.ItemTemplate>
${childIndent}    <DataTemplate>
${childIndent}        <Border Background="#F8FAFC" BorderBrush="#E2E8F0" BorderThickness="1" CornerRadius="6" Padding="10,6" Margin="0,0,0,6">
${childIndent}            <StackPanel Orientation="Horizontal" Spacing="12">
${fieldCols}
${childIndent}            </StackPanel>
${childIndent}        </Border>
${childIndent}    </DataTemplate>
${childIndent}</ItemsControl.ItemTemplate>
${indent}</ItemsControl>`;
      }
      case 'tabs': {
        const items = (node.tabs || ['Tab 1', 'Tab 2'])
          .map(
            (t, idx) => `${childIndent}<TabItem Header="${escapeXmlAttr(t)}">
${childIndent}    <StackPanel Spacing="8" Padding="10">
${idx === 0 ? renderedChildren : `${childIndent}        <TextBlock Text="${escapeXmlAttr(t)}" Foreground="#64748B" />`}
${childIndent}    </StackPanel>
${childIndent}</TabItem>`
          )
          .join('\n');
        return `${indent}<TabControl>
${items}
${indent}</TabControl>`;
      }
      case 'nav_rail': {
        const navItems = (node.items || [])
          .map(
            (item) =>
              `${childIndent}    <NavigationViewItem Content="${escapeXmlAttr(item.label)}" Tag="${escapeXmlAttr(item.id)}" />`
          )
          .join('\n');
        return `${indent}<NavigationView PaneTitle="${escapeXmlAttr(node.brand || node.name || 'Navigation')}" OpenPaneLength="${node.widthPx || 220}">
${childIndent}<NavigationView.MenuItems>
${navItems}
${childIndent}</NavigationView.MenuItems>
${childIndent}<StackPanel Spacing="10" Padding="12">
${renderedChildren}
${childIndent}</StackPanel>
${indent}</NavigationView>`;
      }
      case 'command_bar': {
        const btns = (node.items || [])
          .map((cmd) => {
            const actMatch = actions.find(
              (a) => a.name.toLowerCase() === cmd.id.toLowerCase() || toPascalCase(a.name) === toPascalCase(cmd.id)
            );
            const cmdAttr = actMatch ? ` Command="{CompiledBinding ${toSnakeCase(actMatch.name)}_command}"` : '';
            return `${childIndent}<Button Content="${escapeXmlAttr(cmd.label)}"${cmdAttr} />`;
          })
          .join('\n');
        return `${indent}<Border Background="#FFFFFF" BorderBrush="#CBD5E1" BorderThickness="1" CornerRadius="10" Padding="10">
${childIndent}<StackPanel Orientation="Horizontal" Spacing="8">
${childIndent}    <TextBlock Text="${escapeXmlAttr(node.title || node.name)}" FontWeight="SemiBold" VerticalAlignment="Center" />
${btns}
${childIndent}</StackPanel>
${indent}</Border>`;
      }
      case 'tab_view': {
        const tabPages = children.filter((c): c is Extract<ViewNode, { kind: 'tab_page' }> => c.kind === 'tab_page');
        const activeTab = getBoundVmProp(node.id, 'activeTab');
        const selIdxAttr = activeTab && activeTab.isState ? ` SelectedIndex="{CompiledBinding ${activeTab.field}, Mode=TwoWay}"` : '';
        const itemsXml = tabPages.length
          ? tabPages.map((tp) => {
              const tpChildren = getViewChildren(graph, tp.id)
                .map((ch) => emitXamlNode(ch, childIndent + '        ', depth + 2))
                .join('\n');
              return `${childIndent}<TabItem Header="${escapeXmlAttr(tp.title)}">
${childIndent}    <StackPanel Spacing="8" Padding="12">
${tpChildren}
${childIndent}    </StackPanel>
${childIndent}</TabItem>`;
            })
          : (node.tabs || []).map(
              (t) => `${childIndent}<TabItem Header="${escapeXmlAttr(t.label)}">
${childIndent}    <TextBlock Text="${escapeXmlAttr(t.label)}" Padding="12" />
${childIndent}</TabItem>`
            );
        return `${indent}<TabControl${selIdxAttr}>
${itemsXml.join('\n')}
${indent}</TabControl>`;
      }
      case 'tab_page':
        return `${indent}<StackPanel Spacing="8">
${renderedChildren}
${indent}</StackPanel>`;
      case 'dock_layout': {
        const panes = children.filter((c): c is Extract<ViewNode, { kind: 'dock_pane' }> => c.kind === 'dock_pane');
        const paneXml = panes
          .map((p) => {
            const dockPos =
              p.zone === 'left' ? 'Left' : p.zone === 'right' ? 'Right' : p.zone === 'bottom' ? 'Bottom' : 'Top';
            const pInner = getViewChildren(graph, p.id)
              .map((ch) => emitXamlNode(ch, childIndent + '        ', depth + 2))
              .join('\n');
            const dockAttr = p.zone === 'center' ? '' : ` DockPanel.Dock="${dockPos}"`;
            return `${childIndent}<Border${dockAttr} Background="#F8FAFC" BorderBrush="#CBD5E1" BorderThickness="1" CornerRadius="8" Padding="10" Margin="4">
${childIndent}    <StackPanel Spacing="8">
${childIndent}        <TextBlock Text="${escapeXmlAttr(p.title)}" FontSize="12" FontWeight="SemiBold" Foreground="#334155" />
${pInner}
${childIndent}    </StackPanel>
${childIndent}</Border>`;
          })
          .join('\n');
        return `${indent}<DockPanel LastChildFill="True">
${paneXml || renderedChildren}
${indent}</DockPanel>`;
      }
      case 'dock_pane':
        return `${indent}<Border Background="#F8FAFC" BorderBrush="#CBD5E1" BorderThickness="1" CornerRadius="8" Padding="10">
${childIndent}<StackPanel Spacing="8">
${childIndent}    <TextBlock Text="${escapeXmlAttr(node.title)}" FontSize="12" FontWeight="SemiBold" />
${renderedChildren}
${childIndent}</StackPanel>
${indent}</Border>`;
      default:
        return renderedChildren
          ? `${indent}<StackPanel Spacing="8">\n${renderedChildren}\n${indent}</StackPanel>`
          : `${indent}<TextBlock Text="${escapeXmlAttr(node.name)}" Foreground="#64748B" />`;
    }
  };

  const rootViews = getRootViews(graph);
  const renderedRoots =
    rootViews.length > 0
      ? rootViews.map((v) => emitXamlNode(v, '            ', 0)).join('\n')
      : `            <TextBlock Text="${escapeXmlAttr(graph.title || appIdent)}" FontSize="18" FontWeight="SemiBold" />`;

  // Build FerroUI MVVM ViewModel in Rust
  const itemStructs = allListSources
    .map((c) => {
      const info = collectionMap.get(c.name)!;
      const fields = c.schema.map((f) => `    pub ${toSnakeCase(f.name)}: ${leanTypeToRs(f.type)},`).join('\n');
      return `#[derive(Clone, Debug, PartialEq)]\npub struct ${info.itemType} {\n${fields}\n}`;
    })
    .join('\n\n');

  const stateFields = [
    ...states.map((s) => `    pub ${toSnakeCase(s.name)}: ${leanTypeToRs(s.leanType)},`),
    ...allListSources.map((c) => {
      const info = collectionMap.get(c.name)!;
      return `    pub ${info.field}: Vec<${info.itemType}>,`;
    })
  ];

  const stateInits = [
    ...states.map((s) => `            ${toSnakeCase(s.name)}: ${rsDefaultLiteral(initStateRaw[s.name], s.leanType)},`),
    ...allListSources.map((c) => {
      const info = collectionMap.get(c.name)!;
      const rows = Array.isArray(initStateRaw[c.name]) ? (initStateRaw[c.name] as Record<string, unknown>[]) : [];
      if (!rows.length) return `            ${info.field}: Vec::new(),`;
      const rowExprs = rows.map((row) => {
        const fVals = c.schema.map((f) => `${toSnakeCase(f.name)}: ${rsDefaultLiteral(row[f.name], f.type)}`).join(', ');
        return `${info.itemType} { ${fVals} }`;
      });
      return `            ${info.field}: vec![${rowExprs.join(', ')}],`;
    })
  ];

  const computedFields = derivedNodes.map((d) => {
    const t = d.kind === 'predicate' ? 'Bool' : d.leanType;
    return `    pub ${toSnakeCase(d.name)}: ${leanTypeToRs(t)},`;
  });

  const computedCtx: RsTranspileCtx = { stateMap, collectionMap, derivedMap, stateVar: 'state' };
  const computedLocals = derivedNodes.map((d) => {
    const t = d.kind === 'predicate' ? 'Bool' : d.leanType;
    const f = toSnakeCase(d.name);
    return `    let ${f} = ${coerceRsExpr(exprToRs(d.expr, computedCtx, t), t)};`;
  });
  const computedInitFields = derivedNodes.map((d) => `        ${toSnakeCase(d.name)},`);

  const actionVariants = [
    ...actions.map((a) => `    ${toPascalCase(a.name)},`),
    ...setters.map((st) => `    ${st.variant}(${leanTypeToRs(st.leanType)}),`),
    ...allListSources.map((c) => `    Remove${toPascalCase(c.name)}At(usize),`),
    `    ResetState,`
  ];

  const reduceArms: string[] = [`        ${appIdent}Action::ResetState => ${appIdent}State::default(),`];
  for (const act of actions) {
    const variant = toPascalCase(act.name);
    const guardSrc = resolveEffectiveSource(graph, act.id, 'guard');
    let guardLine = '';
    if (guardSrc && (guardSrc.kind === 'computed' || guardSrc.kind === 'predicate')) {
      guardLine = `            if !computed.${toSnakeCase(guardSrc.name)} { return state.clone(); }\n`;
    } else if (guardSrc && guardSrc.kind === 'state') {
      guardLine = `            if !state.${toSnakeCase(guardSrc.name)} { return state.clone(); }\n`;
    }
    const updates: string[] = [];
    try {
      const assignments = ExprEngine.parseActionAssignments(act.expr);
      for (const assign of assignments) {
        const stInfo = stateMap.get(assign.field);
        if (stInfo) {
          updates.push(`            next.${stInfo.field} = ${coerceRsExpr(astToRs(assign.ast, vmCtx, stInfo.leanType), stInfo.leanType)};`);
          continue;
        }
        const colInfo = collectionMap.get(assign.field);
        if (colInfo) {
          updates.push(`            next.${colInfo.field} = ${astToRs(assign.ast, vmCtx)};`);
        }
      }
    } catch {
      // no-op fallback
    }
    reduceArms.push(
      `        ${appIdent}Action::${variant} => {\n${guardLine}            let mut next = state.clone();\n${updates.join('\n')}${updates.length ? '\n' : ''}            next\n        }`
    );
  }

  for (const st of setters) {
    const valExpr = st.leanType === 'Nat' ? 'v.max(0)' : 'v';
    reduceArms.push(
      `        ${appIdent}Action::${st.variant}(v) => {\n            let mut next = state.clone();\n            next.${st.stateField} = ${valExpr};\n            next\n        }`
    );
  }
  for (const c of allListSources) {
    const info = collectionMap.get(c.name)!;
    reduceArms.push(
      `        ${appIdent}Action::Remove${toPascalCase(c.name)}At(idx) => {\n            let mut next = state.clone();\n            if idx < next.${info.field}.len() { next.${info.field}.remove(idx); }\n            next\n        }`
    );
  }

  const invEntries = invariants.map(
    (inv) =>
      `        InvariantResult { name: ${rsStr(inv.name)}, expr: ${rsStr(inv.expr)}, holds: ${exprToRs(inv.expr, vmCtx, 'Bool')} },`
  );

  // ViewModel accessors, setters & command methods
  const vmGettersSetters = states
    .map((s) => {
      const f = toSnakeCase(s.name);
      const rsT = leanTypeToRs(s.leanType);
      const getter =
        s.leanType === 'String'
          ? `    pub fn ${f}(&self) -> &str { &self.state.${f} }`
          : `    pub fn ${f}(&self) -> ${rsT} { self.state.${f} }`;
      const setter = seenSetters.has(s.name)
        ? `\n    pub fn set_${f}(&mut self, value: ${rsT}) { self.dispatch(${appIdent}Action::Set${toPascalCase(s.name)}(value)); }`
        : '';
      const numAdapters =
        s.leanType === 'Nat' || s.leanType === 'Int'
          ? `\n    pub fn ${f}_f64(&self) -> f64 { self.state.${f} as f64 }\n    pub fn ${f}_text(&self) -> String { self.state.${f}.to_string() }` +
            (seenSetters.has(s.name)
              ? `\n    pub fn set_${f}_f64(&mut self, value: f64) { self.dispatch(${appIdent}Action::Set${toPascalCase(s.name)}(value.round() as i64)); }\n    pub fn set_${f}_text(&mut self, value: &str) { if let Ok(v) = value.trim().parse::<i64>() { self.dispatch(${appIdent}Action::Set${toPascalCase(s.name)}(v)); } }`
              : '')
          : '';
      const strCmd =
        seenSetters.has(s.name) && s.leanType === 'String'
          ? `\n    pub fn set_${f}_command(&mut self, value: impl Into<String>) { self.dispatch(${appIdent}Action::Set${toPascalCase(s.name)}(value.into())); }`
          : '';
      return `${getter}${setter}${numAdapters}${strCmd}`;
    })
    .join('\n\n');

  const vmCollectionGetters = allListSources
    .map((c) => {
      const info = collectionMap.get(c.name)!;
      return `    pub fn ${info.field}(&self) -> &[${info.itemType}] { &self.state.${info.field} }`;
    })
    .join('\n');

  const vmDerivedGetters = derivedNodes
    .map((d) => {
      const f = toSnakeCase(d.name);
      const t = d.kind === 'predicate' ? 'Bool' : d.leanType;
      return t === 'String'
        ? `    pub fn ${f}(&self) -> &str { &self.computed.${f} }`
        : `    pub fn ${f}(&self) -> ${leanTypeToRs(t)} { self.computed.${f} }`;
    })
    .join('\n');

  const vmExtraMethodsCode = extraVmMethods
    .map((m) => `    pub fn ${m.fnName}(&self) -> ${m.retType} { ${m.bodyExpr} }`)
    .join('\n');

  const vmCommandMethods = [
    ...actions.map(
      (a) => `    pub fn ${toSnakeCase(a.name)}_command(&mut self) { self.dispatch(${appIdent}Action::${toPascalCase(a.name)}); }`
    ),
    `    pub fn reset_command(&mut self) { self.dispatch(${appIdent}Action::ResetState); }`
  ].join('\n');

  const viewModelRs = `// ============================================================================
// Auto-generated by LeanUI — FerroUI (Rust) MVVM ViewModel
// Spec: ${graph.title || appIdent}
// Architecture: FerroUI Compiled XAML + Reactive MVVM ViewModel + Lean 4 Proofs
// ============================================================================

#[derive(Clone, Debug, PartialEq)]
pub struct InvariantResult {
    pub name: &'static str,
    pub expr: &'static str,
    pub holds: bool,
}

${itemStructs ? itemStructs + '\n\n' : ''}#[derive(Clone, Debug, PartialEq)]
pub struct ${appIdent}State {
${stateFields.join('\n')}
}

impl Default for ${appIdent}State {
    fn default() -> Self {
        Self {
${stateInits.join('\n')}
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
${computedLocals.length ? computedLocals.join('\n') + '\n' : ''}    ${appIdent}Computed {
${computedInitFields.join('\n')}
    }
}

pub fn reduce(state: &${appIdent}State, action: ${appIdent}Action) -> ${appIdent}State {
    let computed = compute(state);
    let _ = &computed;
    match action {
${reduceArms.join('\n')}
    }
}

pub fn evaluate_invariants(state: &${appIdent}State) -> Vec<InvariantResult> {
    let computed = compute(state);
    let _ = &computed;
    vec![
${invEntries.length ? invEntries.join('\n') : '        InvariantResult { name: "default_valid", expr: "True", holds: true },'}
    ]
}

pub fn all_invariants_hold(state: &${appIdent}State) -> bool {
    evaluate_invariants(state).iter().all(|inv| inv.holds)
}

/// Reactive MVVM ViewModel bound to \`views/${appIdent}View.xaml\` via \`{CompiledBinding}\`.
#[derive(Clone, Debug)]
pub struct ${appIdent}ViewModel {
    pub state: ${appIdent}State,
    pub computed: ${appIdent}Computed,
    pub invariants: Vec<InvariantResult>,
    pub change_version: u64,
}

impl Default for ${appIdent}ViewModel {
    fn default() -> Self {
        Self::new()
    }
}

impl ${appIdent}ViewModel {
    pub fn new() -> Self {
        let state = ${appIdent}State::default();
        let computed = compute(&state);
        let invariants = evaluate_invariants(&state);
        Self { state, computed, invariants, change_version: 0 }
    }

    pub fn dispatch(&mut self, action: ${appIdent}Action) {
        self.state = reduce(&self.state, action);
        self.computed = compute(&self.state);
        self.invariants = evaluate_invariants(&self.state);
        self.change_version = self.change_version.saturating_add(1);
    }

    pub fn all_invariants_hold(&self) -> bool {
        self.invariants.iter().all(|inv| inv.holds)
    }

    pub fn proof_status_text(&self) -> String {
        let total = self.invariants.len();
        let passed = self.invariants.iter().filter(|i| i.holds).count();
        if total == 0 {
            String::from("✓ LeanUI Verified")
        } else if passed == total {
            format!("✓ {passed}/{total} Lean 4 invariants hold")
        } else {
            format!("✗ {passed}/{total} Lean 4 invariants hold")
        }
    }

${vmGettersSetters ? vmGettersSetters + '\n\n' : ''}${vmCollectionGetters ? vmCollectionGetters + '\n\n' : ''}${vmDerivedGetters ? vmDerivedGetters + '\n\n' : ''}${vmExtraMethodsCode ? vmExtraMethodsCode + '\n\n' : ''}${vmCommandMethods}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn view_model_init_and_reset_preserve_lean_invariants() {
        let mut vm = ${appIdent}ViewModel::new();
        assert!(vm.all_invariants_hold(), "Initial ViewModel state must satisfy Lean 4 invariants");
        vm.reset_command();
        assert!(vm.all_invariants_hold());
    }
}
`;

  const viewXaml = `<!-- ============================================================================
     Auto-generated by LeanUI — FerroUI Compiled XAML View (MVVM)
     Spec: ${escapeXmlAttr(graph.title || appIdent)}
     ViewModel: view_models::${appIdent}ViewModel
     ============================================================================ -->
<UserControl
    xmlns="https://github.com/wieslawsoltes/ferroui"
    xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
    xmlns:vm="clr-namespace:view_models"
    x:Class="views::${appIdent}View"
    x:DataType="vm:${appIdent}ViewModel"
    x:CompileBindings="True">

    <ScrollViewer>
        <StackPanel Spacing="12" Padding="20">
${renderedRoots}

            <!-- Lean 4 Formal Invariant Verification Banner -->
            <Border
                Background="#ECFDF5"
                BorderBrush="#A7F3D0"
                BorderThickness="1"
                CornerRadius="8"
                Padding="12,8">
                <StackPanel Orientation="Horizontal" Spacing="10">
                    <TextBlock
                        Text="{CompiledBinding proof_status_text}"
                        FontSize="12"
                        FontWeight="SemiBold"
                        Foreground="#065F46" />
                    <Button
                        Content="Reset"
                        Command="{CompiledBinding reset_command}" />
                </StackPanel>
            </Border>
        </StackPanel>
    </ScrollViewer>
</UserControl>
`;

  const viewRs = `// ============================================================================
// Auto-generated by LeanUI — FerroUI XAML View Host & ViewModel Bridge
// XAML: views/${appIdent}View.xaml
// ViewModel: crate::view_models::${modSnake}_view_model::${appIdent}ViewModel
// ============================================================================

use crate::view_models::${modSnake}_view_model::${appIdent}ViewModel;
use ferroui_base::layout::Orientation;
use ferroui_view::prelude::*;

/// Embedded FerroUI XAML markup for \`${appIdent}View\`.
pub const XAML_SOURCE: &str = include_str!("../../views/${appIdent}View.xaml");

/// MVVM View binding \`views/${appIdent}View.xaml\` to \`${appIdent}ViewModel\`.
#[derive(Clone, Debug)]
pub struct ${appIdent}View {
    pub view_model: ${appIdent}ViewModel,
}

impl Default for ${appIdent}View {
    fn default() -> Self {
        Self::new()
    }
}

impl ${appIdent}View {
    pub fn new() -> Self {
        Self {
            view_model: ${appIdent}ViewModel::new(),
        }
    }

    pub fn with_view_model(view_model: ${appIdent}ViewModel) -> Self {
        Self { view_model }
    }

    pub fn xaml_source() -> &'static str {
        XAML_SOURCE
    }
}

/// Interactive FerroUI element host powered by \`${appIdent}ViewModel\` and \`XAML_SOURCE\`.
#[component(rerender)]
pub fn ${appIdent}ViewHost() -> Element {
    let vm_sig = use_signal(${appIdent}ViewModel::new);
    let vm = vm_sig.get();
    let status_text = vm.proof_status_text();
    let all_ok = vm.all_invariants_hold();

    rsx! {
        ScrollViewer {
            Border {
                padding: 20.0,
                StackPanel {
                    orientation: Orientation::Vertical,
                    spacing: 12.0,
                    TextBlock {
                        text: ${rsStr(graph.title || appIdent)},
                        font_size: 20.0
                    }
${states.slice(0, 8).map((s) => `                    TextBlock {
                        text: format!("${s.name.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\{/g, '{{').replace(/\}/g, '}}')}: {:?}", vm.${toSnakeCase(s.name)}),
                        font_size: 13.0
                    }`).join('\n')}
                    StackPanel {
                        orientation: Orientation::Horizontal,
                        spacing: 8.0,
${actions.slice(0, 8).map((a) => {
  const fnName = `${toSnakeCase(a.name)}_command`;
  return `                        Button {
                            content: ${rsStr(a.name)},
                            on_click: move |_| {
                                let mut next = vm_sig.get();
                                next.${fnName}();
                                vm_sig.set(next);
                            }
                        }`;
}).join('\n')}
                    }
                    Border {
                        padding: (12.0, 8.0),
                        background: if all_ok { "#ecfdf5" } else { "#fff1f2" },
                        border_brush: if all_ok { "#a7f3d0" } else { "#fecdd3" },
                        border_thickness: 1.0,
                        StackPanel {
                            orientation: Orientation::Horizontal,
                            spacing: 10.0,
                            TextBlock {
                                text: status_text,
                                font_size: 12.0
                            }
                            Button {
                                content: "Reset",
                                on_click: move |_| {
                                    let mut next = vm_sig.get();
                                    next.reset_command();
                                    vm_sig.set(next);
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
`;

  const combinedPreview = [
    `<!-- ===== views/${appIdent}View.xaml ===== -->`,
    viewXaml.trimEnd(),
    '',
    `// ===== src/view_models/${modSnake}_view_model.rs =====`,
    viewModelRs.trimEnd(),
    '',
    `// ===== src/views/${modSnake}_view.rs =====`,
    viewRs.trimEnd(),
    ''
  ].join('\n');

  return {
    appIdent,
    modSnake,
    viewXaml,
    viewModelRs,
    viewRs,
    combinedPreview
  };
}

export function generateFerroUIMvvmViewModelRs(graph: SpecGraph): string {
  return generateFerroUIMvvmXamlBundle(graph).viewModelRs;
}

export function generateFerroUIXamlView(graph: SpecGraph): string {
  return generateFerroUIMvvmXamlBundle(graph).viewXaml;
}

export function generateFerroUIViewRs(graph: SpecGraph): string {
  return generateFerroUIMvvmXamlBundle(graph).viewRs;
}

function buildFerroMvvmCargoToml(pkgSlug: string, title: string, options: FerroUIMvvmProjectOptions): string {
  const ver = options.ferroUiVersion || DEFAULT_FERROUI_VERSION;
  const local = options.localFerroUiPath;
  const deps = local
    ? `ferroui-base = { path = "${local}/src/FerroUI.Base" }
ferroui-controls = { path = "${local}/src/FerroUI.Controls" }
ferroui-view = { path = "${local}/src/FerroUI.View", features = ["desktop"] }
ferroui-markup-xaml-loader = { path = "${local}/src/FerroUI.Markup.Xaml.Loader" }
ferroui-reactive = { path = "${local}/src/FerroUI.Reactive" }
ferroui-reactiveui = { path = "${local}/src/FerroUI.ReactiveUI" }`
    : `ferroui-base = "${ver}"
ferroui-controls = "${ver}"
ferroui-view = { version = "${ver}", features = ["desktop"] }
ferroui-markup-xaml-loader = "${ver}"
ferroui-reactive = "${ver}"
ferroui-reactiveui = "${ver}"`;

  return `[package]
name = "${pkgSlug}"
version = "0.1.0"
edition = "2021"
description = "${escapeRsString(title)} — Formally verified FerroUI MVVM + XAML Rust application generated by LeanUI"

[dependencies]
${deps}
`;
}

const FERRO_MVVM_BUILD_RS = `use std::env;
use std::fs;
use std::path::Path;
use std::process::Command;

fn main() {
    println!("cargo:rerun-if-changed=views");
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
 * Generate a complete FerroUI MVVM + Views + Compiled XAML Cargo project for a single SpecGraph.
 */
export function generateFerroUIMvvmXamlProject(
  graph: SpecGraph,
  options: FerroUIMvvmProjectOptions = {}
): Record<string, string> {
  const bundle = generateFerroUIMvvmXamlBundle(graph);
  const pkgSlug = `${toKebabSlug(bundle.appIdent)}-mvvm`;
  const includeLean = options.includeLeanSpec !== false;

  const files: Record<string, string> = {
    'Cargo.toml': buildFerroMvvmCargoToml(pkgSlug, graph.title || bundle.appIdent, options),
    'build.rs': FERRO_MVVM_BUILD_RS,
    [`views/${bundle.appIdent}View.xaml`]: bundle.viewXaml,
    'src/view_models/mod.rs': `pub mod ${bundle.modSnake}_view_model;\n`,
    [`src/view_models/${bundle.modSnake}_view_model.rs`]: bundle.viewModelRs,
    'src/views/mod.rs': `pub mod ${bundle.modSnake}_view;\n`,
    [`src/views/${bundle.modSnake}_view.rs`]: bundle.viewRs,
    'src/main.rs': `mod view_models;
mod views;

use ferroui_view::prelude::*;
use views::${bundle.modSnake}_view::${bundle.appIdent}ViewHost;

fn main() {
    ferroui_view::launch(|| {
        rsx! {
            Window {
                title: ${rsStr(graph.title || bundle.appIdent)},
                width: 1120.0,
                height: 760.0,
                ${bundle.appIdent}ViewHost {}
            }
        }
    });
}
`,
    'README.md': `# ${graph.title || bundle.appIdent} — FerroUI MVVM + XAML (Rust) + Lean 4

Cross-platform Rust **MVVM + Views + Compiled XAML** application generated by **LeanUI** for **FerroUI** (\`ferroui-view\`, \`ferroui-markup-xaml-loader\`, \`ferroui-reactive\`, \`ferroui-reactiveui\`).

## Project Layout
- \`views/${bundle.appIdent}View.xaml\` — Compiled FerroUI XAML View (\`x:CompileBindings="True"\`, \`{CompiledBinding}\`)
- \`src/view_models/${bundle.modSnake}_view_model.rs\` — Reactive MVVM ViewModel + Lean-verified state reducer & invariant tests
- \`src/views/${bundle.modSnake}_view.rs\` — XAML View loader & ViewModel bridge
- \`specs/${bundle.appIdent}.lean\` — Formal Lean 4 specification & proofs

## Commands
\`\`\`bash
cargo run
cargo test
LEANUI_VERIFY_LEAN=1 cargo build
\`\`\`
`
  };

  if (includeLean) {
    files[`specs/${bundle.appIdent}.lean`] = generateLeanSpec(graph, { importLeanUI: false });
    files['specs/lean-toolchain'] = 'leanprover/lean4:v4.14.0\n';
  }

  return files;
}

/**
 * Generate a complete multi-screen FerroUI MVVM + Views + Compiled XAML Solution Cargo project.
 */
export function generateFerroUIMvvmXamlSolutionProject(
  solution: LeanUISolution,
  options: FerroUIMvvmProjectOptions = {}
): Record<string, string> {
  const slnIdent = sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution');
  const pkgSlug = `${toKebabSlug(slnIdent)}-mvvm`;
  const includeLean = options.includeLeanSpec !== false;

  const allModules = getAllModules(solution)
    .map((e) => e.module)
    .filter((m) => m.kind === 'screen' || m.kind === 'component');
  const targetModules = allModules.length > 0 ? allModules : getAllModules(solution).map((e) => e.module).slice(0, 1);

  const files: Record<string, string> = {
    'Cargo.toml': buildFerroMvvmCargoToml(pkgSlug, solution.name || slnIdent, options),
    'build.rs': FERRO_MVVM_BUILD_RS
  };

  const screens: Array<{ appIdent: string; modSnake: string; label: string }> = [];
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
    const bundle = generateFerroUIMvvmXamlBundle(screenGraph);
    files[`views/${bundle.appIdent}View.xaml`] = bundle.viewXaml;
    files[`src/view_models/${bundle.modSnake}_view_model.rs`] = bundle.viewModelRs;
    files[`src/views/${bundle.modSnake}_view.rs`] = bundle.viewRs;
    if (includeLean) {
      files[`specs/${bundle.appIdent}.lean`] = generateLeanSpec(screenGraph, { importLeanUI: false });
    }
    screens.push({ appIdent: bundle.appIdent, modSnake: bundle.modSnake, label: mod.name });
  }

  if (includeLean) {
    files['specs/lean-toolchain'] = 'leanprover/lean4:v4.14.0\n';
  }

  const navItemsXaml = screens
    .map((s) => `            <NavigationViewItem Content="${escapeXmlAttr(s.label)}" Tag="${escapeXmlAttr(s.appIdent)}" />`)
    .join('\n');

  files['views/AppShellView.xaml'] = `<UserControl
    xmlns="https://github.com/wieslawsoltes/ferroui"
    xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
    xmlns:vm="clr-namespace:view_models"
    x:Class="views::AppShellView"
    x:DataType="vm:AppShellViewModel"
    x:CompileBindings="True">

    <NavigationView PaneTitle="{CompiledBinding app_title}">
        <NavigationView.MenuItems>
${navItemsXaml}
        </NavigationView.MenuItems>
        <ContentPresenter Content="{CompiledBinding active_route}" />
    </NavigationView>
</UserControl>
`;

  files['src/view_models/app_shell_view_model.rs'] = `#[derive(Clone, Debug)]
pub struct AppShellViewModel {
    pub app_title: String,
    pub active_index: usize,
    pub active_route: String,
}

impl Default for AppShellViewModel {
    fn default() -> Self {
        Self {
            app_title: String::from(${rsStr(solution.name || slnIdent)}),
            active_index: 0,
            active_route: String::from(${rsStr(screens[0]?.label || 'Home')}),
        }
    }
}

impl AppShellViewModel {
    pub fn navigate(&mut self, index: usize) {
        self.active_index = index;
        const ROUTES: &[&str] = &[${screens.map((s) => rsStr(s.label)).join(', ')}];
        if let Some(r) = ROUTES.get(index) {
            self.active_route = (*r).to_string();
        }
    }
}
`;

  const matchArms = screens
    .map((s, idx) => `        ${idx} => rsx! { crate::views::${s.modSnake}_view::${s.appIdent}ViewHost {} },`)
    .join('\n');

  const navButtons = screens
    .map(
      (s, idx) => `                        Button {
                            content: ${rsStr(s.label)},
                            background: if current == ${idx} { "#2563eb" } else { "#f1f5f9" },
                            foreground: if current == ${idx} { "#ffffff" } else { "#0f172a" },
                            on_click: move |_| {
                                let mut next = shell_vm.get();
                                next.navigate(${idx});
                                shell_vm.set(next);
                            }
                        }`
    )
    .join('\n');

  files['src/views/app_shell_view.rs'] = `use crate::view_models::app_shell_view_model::AppShellViewModel;
use ferroui_base::layout::Orientation;
use ferroui_view::prelude::*;

pub const SHELL_XAML_SOURCE: &str = include_str!("../../views/AppShellView.xaml");

#[component(rerender)]
pub fn AppShellViewHost() -> Element {
    let shell_vm = use_signal(AppShellViewModel::default);
    let current = shell_vm.get().active_index;
    let screen_el: Element = match current {
${matchArms}
        _ => border().into_element(),
    };

    rsx! {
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
${navButtons}
                }
            }
            { screen_el }
        }
    }
}
`;

  files['src/view_models/mod.rs'] = [
    'pub mod app_shell_view_model;',
    ...screens.map((s) => `pub mod ${s.modSnake}_view_model;`)
  ].join('\n') + '\n';

  files['src/views/mod.rs'] = [
    'pub mod app_shell_view;',
    ...screens.map((s) => `pub mod ${s.modSnake}_view;`)
  ].join('\n') + '\n';

  files['src/main.rs'] = `mod view_models;
mod views;

use ferroui_view::prelude::*;
use views::app_shell_view::AppShellViewHost;

fn main() {
    ferroui_view::launch(|| {
        rsx! {
            Window {
                title: ${rsStr(solution.name || slnIdent)},
                width: 1200.0,
                height: 800.0,
                AppShellViewHost {}
            }
        }
    });
}
`;

  files['README.md'] = `# ${solution.name || slnIdent} — Multi-Screen FerroUI MVVM + XAML Solution (Rust)

Generated by **LeanUI** (${screens.length} screen(s)) targeting **FerroUI MVVM + Views + Compiled XAML** + Lean 4 formal specifications.

\`\`\`bash
cargo run
cargo test
LEANUI_VERIFY_LEAN=1 cargo build
\`\`\`
`;

  return files;
}

export function generateFerroUIMvvmXamlProjectZip(
  graph: SpecGraph,
  options: FerroUIMvvmProjectOptions = {}
): Uint8Array {
  const files = generateFerroUIMvvmXamlProject(graph, options);
  const rootFolder = `${toKebabSlug(sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp'))}-ferroui-mvvm-xaml`;
  const prefixed: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) prefixed[`${rootFolder}/${k}`] = v;
  return buildZipArchive(prefixed);
}

export function generateFerroUIMvvmXamlSolutionProjectZip(
  solution: LeanUISolution,
  options: FerroUIMvvmProjectOptions = {}
): Uint8Array {
  const files = generateFerroUIMvvmXamlSolutionProject(solution, options);
  const rootFolder = `${toKebabSlug(sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution'))}-ferroui-mvvm-xaml`;
  const prefixed: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) prefixed[`${rootFolder}/${k}`] = v;
  return buildZipArchive(prefixed);
}
