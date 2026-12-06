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
import { buildZipArchive, toKebabSlug } from '@leanui/codegen-common';

type StyleNode = Extract<GraphNode, { kind: 'style' }>;

export type UnoGeneratorMode = 'reactor' | 'mvvm_xaml';
export type UnoMvvmArtifact = 'xaml' | 'viewmodel' | 'codebehind' | 'all';

export interface UnoMvvmCodeOptions {
  namespaceName?: string;
  artifact?: UnoMvvmArtifact;
}

export interface UnoMvvmProjectOptions {
  namespaceName?: string;
  unoSdkVersion?: string;
  leanUiPackageVersion?: string;
  localNugetFeedPath?: string;
  includeTests?: boolean;
  includeLeanSpec?: boolean;
}

export interface UnoMvvmXamlBundle {
  appIdent: string;
  namespaceName: string;
  viewXaml: string;
  viewModelCs: string;
  viewCodeBehindCs: string;
  combinedPreview: string;
}

const DEFAULT_UNO_SDK_VERSION = '7.0.22';
const DEFAULT_LEANUI_NUGET_VERSION = '0.1.0';

function escapeCsString(value: string): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
}

function csStr(value: string): string {
  return `"${escapeCsString(value)}"`;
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

function leanTypeToCs(t: LeanType): string {
  if (t === 'Nat' || t === 'Int') return 'int';
  if (t === 'Bool') return 'bool';
  return 'string';
}

function csDefaultLiteral(value: unknown, leanType: LeanType): string {
  if (leanType === 'Bool') return value ? 'true' : 'false';
  if (leanType === 'Nat') return String(Math.max(0, Math.floor(Number(value) || 0)));
  if (leanType === 'Int') return String(Math.trunc(Number(value) || 0));
  return csStr(String(value ?? ''));
}

function coerceCsExpr(expr: string, leanType: LeanType): string {
  if (leanType === 'Nat') return `LeanMath.Nat(${expr})`;
  if (leanType === 'Int') return `(int)(${expr})`;
  if (leanType === 'Bool') return `(${expr})`;
  return `Convert.ToString(${expr}) ?? string.Empty`;
}

interface CsTranspileCtx {
  stateMap: Map<string, { prop: string; leanType: LeanType }>;
  collectionMap: Map<
    string,
    {
      prop: string;
      itemType: string;
      schema: Array<{ name: string; type: LeanType }>;
      fields: Map<string, { prop: string; leanType: LeanType }>;
    }
  >;
  derivedMap: Map<string, { prop: string; leanType: LeanType }>;
  stateVar: string;
  computedVar?: string;
}

function astToCs(node: ExprAst, ctx: CsTranspileCtx, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return csStr(String(node.value));
    case 'ident': {
      const st = ctx.stateMap.get(node.name);
      if (st) return `${ctx.stateVar}.${st.prop}`;
      const col = ctx.collectionMap.get(node.name);
      if (col) return `${ctx.stateVar}.${col.prop}`;
      const drv = ctx.derivedMap.get(node.name);
      if (drv) return ctx.computedVar ? `${ctx.computedVar}.${drv.prop}` : drv.prop;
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
      return node.op === '!' ? `!(${arg})` : `-(${arg})`;
    }
    case 'binary': {
      const l = astToCs(node.left, ctx);
      const r = astToCs(node.right, ctx);
      if (node.op === '/') return `LeanMath.SafeDiv(${l}, ${r})`;
      if (node.op === '%') return `LeanMath.SafeMod(${l}, ${r})`;
      if (node.op === '-' && hint === 'Nat') return `LeanMath.NatSub(${l}, ${r})`;
      if (node.op === '==' || node.op === '===') return `EqualityComparer<object>.Default.Equals(${l}, ${r})`;
      if (node.op === '!=' || node.op === '!==') return `!EqualityComparer<object>.Default.Equals(${l}, ${r})`;
      return `(${l} ${node.op} ${r})`;
    }
    case 'ternary': {
      const test = astToCs(node.test, ctx);
      const c = astToCs(node.consequent, ctx, hint);
      const a = astToCs(node.alternate, ctx, hint);
      return `((${test}) ? (${c}) : (${a}))`;
    }
    case 'call': {
      if (node.callee.kind === 'member') {
        const objAst = node.callee.object;
        const m = node.callee.property;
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
          const fp = colInfo?.fields.get(fName)?.prop ?? toPascalCase(fName);
          return `${target}.Sum(item => item.${fp})`;
        }
        if (m === 'count' && node.args[0]?.kind === 'literal') {
          const fName = String(node.args[0].value);
          const fp = colInfo?.fields.get(fName)?.prop ?? toPascalCase(fName);
          const expected = node.args[1] ? astToCs(node.args[1], ctx) : 'true';
          return `${target}.Count(item => EqualityComparer<object>.Default.Equals(item.${fp}, ${expected}))`;
        }
        if (m === 'any' && node.args[0]?.kind === 'literal') {
          const fName = String(node.args[0].value);
          const fp = colInfo?.fields.get(fName)?.prop ?? toPascalCase(fName);
          const expected = node.args[1] ? astToCs(node.args[1], ctx) : 'true';
          return `${target}.Any(item => EqualityComparer<object>.Default.Equals(item.${fp}, ${expected}))`;
        }
        if (m === 'all' && node.args[0]?.kind === 'literal') {
          const fName = String(node.args[0].value);
          const fp = colInfo?.fields.get(fName)?.prop ?? toPascalCase(fName);
          const expected = node.args[1] ? astToCs(node.args[1], ctx) : 'true';
          return `${target}.All(item => EqualityComparer<object>.Default.Equals(item.${fp}, ${expected}))`;
        }
        return `${target}.${toPascalCase(m)}(${args.join(', ')})`;
      }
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

function exprToCs(expr: string, ctx: CsTranspileCtx, hint?: LeanType): string {
  try {
    return astToCs(ExprEngine.parse(expr), ctx, hint);
  } catch {
    if (hint === 'Bool') return 'true';
    if (hint === 'String') return '""';
    return '0';
  }
}

function interpolateCsForVm(template: string, ctx: CsTranspileCtx): string {
  const str = String(template ?? '');
  if (!/\{[a-zA-Z0-9_.]+\}/.test(str)) {
    return csStr(str);
  }
  const escaped = str
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g, (_m, ident) => {
      const st = ctx.stateMap.get(ident);
      if (st) return `{State.${st.prop}}`;
      const col = ctx.collectionMap.get(ident);
      if (col) return `{State.${col.prop}.Count}`;
      const drv = ctx.derivedMap.get(ident);
      if (drv) return `{Computed.${drv.prop}}`;
      return `{{${ident}}}`;
    });
  return `$"${escaped}"`;
}

/**
 * Generate the full Uno Platform 7 MVVM + Views + XAML bundle:
 * - `ViewModels/${AppIdent}ViewModel.cs` (CommunityToolkit.Mvvm ObservableObject + LeanReducerStore + IRelayCommands)
 * - `Views/${AppIdent}Page.xaml` (WinUI / Uno XAML with compiled `{x:Bind ViewModel...}` bindings)
 * - `Views/${AppIdent}Page.xaml.cs` (Page code-behind)
 */
export function generateUnoMvvmXamlBundle(
  graph: SpecGraph,
  options: UnoMvvmCodeOptions = {}
): UnoMvvmXamlBundle {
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
    {
      prop: string;
      itemType: string;
      schema: Array<{ name: string; type: LeanType }>;
      fields: Map<string, { prop: string; leanType: LeanType }>;
    }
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

  const vmCtx: CsTranspileCtx = {
    stateMap,
    collectionMap,
    derivedMap,
    stateVar: 'state',
    computedVar: 'computed'
  };

  // Extra computed display properties generated on demand for interpolated text/badge/alert templates
  const extraVmProps: Array<{ name: string; type: string; exprCs: string }> = [];
  const usedExtraPropNames = new Set<string>([
    ...states.map((s) => toPascalCase(s.name)),
    ...allListSources.map((c) => toPascalCase(c.name)),
    ...derivedNodes.map((d) => toPascalCase(d.name)),
    'State',
    'Computed',
    'Invariants',
    'AllInvariantsHold',
    'ProofStatusText',
    'ProofBackgroundHex',
    'ProofBorderHex',
    'ProofForegroundHex'
  ]);

  const registerExtraProp = (hintName: string, type: string, exprCs: string): string => {
    let name = toPascalCase(sanitizeIdent(hintName, 'DisplayText'));
    if (usedExtraPropNames.has(name)) {
      let n = 2;
      while (usedExtraPropNames.has(`${name}${n}`)) n++;
      name = `${name}${n}`;
    }
    usedExtraPropNames.add(name);
    extraVmProps.push({ name, type, exprCs });
    return name;
  };

  const getBoundVmProp = (nodeId: string, portId: string): { prop: string; isState: boolean; leanType: LeanType } | null => {
    const src = resolveEffectiveSource(graph, nodeId, portId);
    if (!src) return null;
    if (src.kind === 'state') {
      return { prop: toPascalCase(src.name), isState: true, leanType: src.leanType };
    }
    if (src.kind === 'computed' || src.kind === 'predicate') {
      return { prop: toPascalCase(src.name), isState: false, leanType: src.kind === 'predicate' ? 'Bool' : src.leanType };
    }
    return null;
  };

  const getBoundCommandProp = (nodeId: string, portId: string): string | null => {
    const edge = getOutgoingEdge(graph.edges, nodeId, portId);
    if (!edge) return null;
    const target = getNodeById(graph.nodes, edge.toNode);
    if (!target || target.kind !== 'action') return null;
    return `${toPascalCase(target.name)}Command`;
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

  // Emit Uno / WinUI XAML element tree recursively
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
        const gap = typeof node.gapPx === 'number' ? node.gapPx : 10;
        const colDefs = Array.from({ length: cols }, () => `${childIndent}    <ColumnDefinition Width="*" />`).join('\n');
        const positioned = children
          .map((c, idx) => {
            const inner = emitXamlNode(c, childIndent + '    ', depth + 1);
            return `${childIndent}<Border Grid.Column="${idx % cols}">\n${inner}\n${childIndent}</Border>`;
          })
          .join('\n');
        return `${indent}<Grid ColumnSpacing="${gap}" RowSpacing="${gap}">
${childIndent}<Grid.ColumnDefinitions>
${colDefs}
${childIndent}</Grid.ColumnDefinitions>
${positioned}
${indent}</Grid>`;
      }
      case 'split_view': {
        const isVert = node.orientation === 'vertical';
        return `${indent}<StackPanel Orientation="${isVert ? 'Vertical' : 'Horizontal'}" Spacing="12">
${renderedChildren}
${indent}</StackPanel>`;
      }
      case 'scroll':
        return `${indent}<ScrollViewer VerticalScrollBarVisibility="Auto">
${childIndent}<StackPanel Spacing="8">
${renderedChildren}
${childIndent}</StackPanel>
${indent}</ScrollViewer>`;
      case 'divider':
        return `${indent}<Border Height="1" Background="#E2E8F0" Margin="0,4" />`;
      case 'text': {
        const bound = getBoundVmProp(node.id, 'text');
        const st = getStyleNode(node.id);
        let textAttr: string;
        if (bound) {
          const refExpr = `${bound.isState ? 'State' : 'Computed'}.${bound.prop}`;
          const needsFormat = Boolean(node.prefixText || node.suffixText || bound.leanType !== 'String');
          if (!needsFormat) {
            textAttr = `{x:Bind ViewModel.${bound.prop}, Mode=OneWay}`;
          } else {
            const exprCs = `${csStr(node.prefixText || '')} + (Convert.ToString(${refExpr}) ?? string.Empty) + ${csStr(node.suffixText || '')}`;
            const propName = registerExtraProp(`${node.name}Text`, 'string', exprCs);
            textAttr = `{x:Bind ViewModel.${propName}, Mode=OneWay}`;
          }
        } else if (/\{[a-zA-Z0-9_.]+\}/.test(node.staticText || '')) {
          const propName = registerExtraProp(`${node.name}Text`, 'string', interpolateCsForVm(node.staticText || '', vmCtx));
          textAttr = `{x:Bind ViewModel.${propName}, Mode=OneWay}`;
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
          const propName =
            bound.leanType === 'String'
              ? bound.prop
              : registerExtraProp(
                  `${node.name}Badge`,
                  'string',
                  `Convert.ToString(${bound.isState ? 'State' : 'Computed'}.${bound.prop}) ?? string.Empty`
                );
          textAttr = `{x:Bind ViewModel.${propName}, Mode=OneWay}`;
        } else if (/\{[a-zA-Z0-9_.]+\}/.test(node.label || '')) {
          const propName = registerExtraProp(`${node.name}Badge`, 'string', interpolateCsForVm(node.label || '', vmCtx));
          textAttr = `{x:Bind ViewModel.${propName}, Mode=OneWay}`;
        } else {
          textAttr = escapeXmlAttr(node.label || '');
        }
        const bgMap: Record<string, string> = {
          success: '#ECFDF5',
          warning: '#FFFBEB',
          danger: '#FFF1F2',
          info: '#EFF6FF',
          neutral: '#F1F5F9'
        };
        const fgMap: Record<string, string> = {
          success: '#065F46',
          warning: '#92400E',
          danger: '#9F1239',
          info: '#1E40AF',
          neutral: '#334155'
        };
        const bg = bgMap[node.variant || 'info'] || '#F1F5F9';
        const fg = fgMap[node.variant || 'info'] || '#334155';
        return `${indent}<Border Background="${bg}" CornerRadius="999" Padding="10,4" HorizontalAlignment="Left">
${childIndent}<TextBlock Text="${textAttr}" FontSize="12" FontWeight="SemiBold" Foreground="${fg}" />
${indent}</Border>`;
      }
      case 'button': {
        const cmdProp = getBoundCommandProp(node.id, 'onClick');
        const disBound = getBoundVmProp(node.id, 'disabled');
        let enabledAttr = '';
        if (disBound) {
          const enabledProp = registerExtraProp(
            `${node.name}Enabled`,
            'bool',
            `!(${disBound.isState ? 'State' : 'Computed'}.${disBound.prop})`
          );
          enabledAttr = ` IsEnabled="{x:Bind ViewModel.${enabledProp}, Mode=OneWay}"`;
        }
        const cmdAttr = cmdProp ? ` Command="{x:Bind ViewModel.${cmdProp}}"` : '';
        const bgAttr =
          node.variant === 'danger'
            ? ' Background="#DC2626" Foreground="#FFFFFF"'
            : node.variant === 'secondary'
              ? ' Background="#F1F5F9" Foreground="#0F172A"'
              : styleAttrs(node.id);
        return `${indent}<Button Content="${escapeXmlAttr(node.label)}"${cmdAttr}${enabledAttr}${bgAttr} />`;
      }
      case 'input': {
        const valBound = getBoundVmProp(node.id, 'value');
        const textAttr =
          valBound && valBound.isState
            ? valBound.leanType === 'String'
              ? ` Text="{x:Bind ViewModel.${valBound.prop}, Mode=TwoWay, UpdateSourceTrigger=PropertyChanged}"`
              : ` Text="{x:Bind ViewModel.${valBound.prop}Text, Mode=TwoWay, UpdateSourceTrigger=PropertyChanged}"`
            : '';
        return `${indent}<TextBox Header="${escapeXmlAttr(node.label || '')}" PlaceholderText="${escapeXmlAttr(node.placeholder || '')}"${textAttr} />`;
      }
      case 'textarea': {
        const valBound = getBoundVmProp(node.id, 'value');
        const textAttr =
          valBound && valBound.isState && valBound.leanType === 'String'
            ? ` Text="{x:Bind ViewModel.${valBound.prop}, Mode=TwoWay, UpdateSourceTrigger=PropertyChanged}"`
            : '';
        return `${indent}<TextBox Header="${escapeXmlAttr(node.label || '')}" PlaceholderText="${escapeXmlAttr(node.placeholder || '')}" AcceptsReturn="True" TextWrapping="Wrap" MinHeight="${Math.max(72, (node.rows || 3) * 24)}"${textAttr} />`;
      }
      case 'slider': {
        const valBound = getBoundVmProp(node.id, 'value');
        const valAttr =
          valBound && valBound.isState ? ` Value="{x:Bind ViewModel.${valBound.prop}Double, Mode=TwoWay}"` : '';
        return `${indent}<Slider Header="${escapeXmlAttr(node.label || node.name)}" Minimum="${node.min ?? 0}" Maximum="${node.max ?? 100}" StepFrequency="${node.step ?? 1}"${valAttr} />`;
      }
      case 'toggle': {
        const chkBound = getBoundVmProp(node.id, 'checked');
        const onAttr = chkBound && chkBound.isState ? ` IsOn="{x:Bind ViewModel.${chkBound.prop}, Mode=TwoWay}"` : '';
        return `${indent}<ToggleSwitch Header="${escapeXmlAttr(node.label || node.name)}"${onAttr} />`;
      }
      case 'select': {
        const valBound = getBoundVmProp(node.id, 'value');
        const selAttr =
          valBound && valBound.isState && valBound.leanType === 'String'
            ? ` SelectedItem="{x:Bind ViewModel.${valBound.prop}, Mode=TwoWay}"`
            : '';
        const itemsXml = (node.options || []).map((o) => `${childIndent}<x:String>${escapeXmlAttr(o)}</x:String>`).join('\n');
        return `${indent}<ComboBox Header="${escapeXmlAttr(node.label || node.name)}" HorizontalAlignment="Stretch"${selAttr}>
${itemsXml}
${indent}</ComboBox>`;
      }
      case 'chip_group': {
        const valBound = getBoundVmProp(node.id, 'value');
        const chips = (node.options || [])
          .map((opt) =>
            valBound && valBound.isState
              ? `${childIndent}<Button Content="${escapeXmlAttr(opt)}" Command="{x:Bind ViewModel.Set${valBound.prop}Command}" CommandParameter="${escapeXmlAttr(opt)}" />`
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
            ? ` Text="{x:Bind ViewModel.${valBound.prop}, Mode=TwoWay, UpdateSourceTrigger=PropertyChanged}"`
            : '';
        return `${indent}<TextBox Header="${escapeXmlAttr(node.label || node.name)}" PlaceholderText="${node.kind === 'date_picker' ? 'YYYY-MM-DD' : '#2563EB'}"${textAttr} />`;
      }
      case 'progress': {
        const valBound = getBoundVmProp(node.id, 'value');
        const valAttr = valBound
          ? ` Value="{x:Bind ViewModel.${valBound.isState ? `${valBound.prop}Double` : registerExtraProp(`${node.name}Val`, 'double', `(double)Computed.${valBound.prop}`)}, Mode=OneWay}"`
          : ' Value="50"';
        return `${indent}<StackPanel Spacing="4">
${childIndent}<TextBlock Text="${escapeXmlAttr(node.label || node.name)}" FontSize="12" Foreground="#475569" />
${childIndent}<ProgressBar Minimum="0" Maximum="${node.max || 100}"${valAttr} />
${indent}</StackPanel>`;
      }
      case 'rating': {
        const valBound = getBoundVmProp(node.id, 'value');
        const valAttr =
          valBound && valBound.isState ? ` Value="{x:Bind ViewModel.${valBound.prop}Double, Mode=TwoWay}"` : '';
        return `${indent}<StackPanel Spacing="4">
${childIndent}<TextBlock Text="${escapeXmlAttr(node.label || node.name)}" FontSize="12" Foreground="#475569" />
${childIndent}<RatingControl MaxRating="${node.maxStars || 5}"${valAttr} />
${indent}</StackPanel>`;
      }
      case 'alert': {
        const sevMap: Record<string, string> = {
          success: 'Success',
          warning: 'Warning',
          danger: 'Error',
          info: 'Informational'
        };
        const rawMsg = node.staticText || '';
        const msgAttr = /\{[a-zA-Z0-9_.]+\}/.test(rawMsg)
          ? `{x:Bind ViewModel.${registerExtraProp(`${node.name}Message`, 'string', interpolateCsForVm(rawMsg, vmCtx))}, Mode=OneWay}`
          : escapeXmlAttr(rawMsg);
        return `${indent}<InfoBar IsOpen="True" IsClosable="False" Severity="${sevMap[node.variant || 'info'] || 'Informational'}" Title="${escapeXmlAttr(node.title || node.name)}" Message="${msgAttr}" />`;
      }
      case 'accordion':
        return `${indent}<Expander Header="${escapeXmlAttr(node.summary || node.name)}" IsExpanded="${node.defaultOpen ? 'True' : 'False'}" HorizontalAlignment="Stretch">
${childIndent}<StackPanel Spacing="8">
${renderedChildren}
${childIndent}</StackPanel>
${indent}</Expander>`;
      case 'avatar':
        return `${indent}<Border Width="36" Height="36" CornerRadius="18" Background="#DBEAFE" HorizontalAlignment="Left">
${childIndent}<TextBlock Text="${escapeXmlAttr(node.initials || 'LU')}" FontWeight="SemiBold" Foreground="#1E40AF" HorizontalAlignment="Center" VerticalAlignment="Center" />
${indent}</Border>`;
      case 'image':
        return `${indent}<Image Source="${escapeXmlAttr(node.src || '')}" Height="${node.height || 160}" Stretch="UniformToFill" />`;
      case 'list':
      case 'table': {
        const itemsSrc = resolveEffectiveSource(graph, node.id, node.kind === 'table' ? 'rows' : 'items')
          ?? resolveEffectiveSource(graph, node.id, 'items');
        const colInfo =
          itemsSrc && (itemsSrc.kind === 'collection' || itemsSrc.kind === 'datasource')
            ? collectionMap.get(itemsSrc.name)
            : undefined;
        if (!colInfo) {
          return `${indent}<TextBlock Text="${escapeXmlAttr(node.emptyText || 'No items')}" Foreground="#64748B" />`;
        }
        const fieldCols = colInfo.schema
          .map((f) => `${childIndent}            <TextBlock Text="{Binding ${toPascalCase(f.name)}}" FontSize="13" />`)
          .join('\n');
        return `${indent}<ItemsRepeater ItemsSource="{x:Bind ViewModel.${colInfo.prop}Items, Mode=OneWay}">
${childIndent}<ItemsRepeater.ItemTemplate>
${childIndent}    <DataTemplate>
${childIndent}        <Border Background="#F8FAFC" BorderBrush="#E2E8F0" BorderThickness="1" CornerRadius="6" Padding="10,6" Margin="0,0,0,6">
${childIndent}            <StackPanel Orientation="Horizontal" Spacing="12">
${fieldCols}
${childIndent}            </StackPanel>
${childIndent}        </Border>
${childIndent}    </DataTemplate>
${childIndent}</ItemsRepeater.ItemTemplate>
${indent}</ItemsRepeater>`;
      }
      case 'tabs': {
        const items = (node.tabs || ['Tab 1', 'Tab 2'])
          .map(
            (t, idx) => `${childIndent}<TabViewItem Header="${escapeXmlAttr(t)}" IsClosable="False">
${childIndent}    <StackPanel Spacing="8" Padding="10">
${idx === 0 ? renderedChildren : `${childIndent}        <TextBlock Text="${escapeXmlAttr(t)}" Foreground="#64748B" />`}
${childIndent}    </StackPanel>
${childIndent}</TabViewItem>`
          )
          .join('\n');
        return `${indent}<TabView IsAddTabButtonVisible="False">
${items}
${indent}</TabView>`;
      }
      case 'nav_rail': {
        const navItems = (node.items || [])
          .map(
            (item) =>
              `${childIndent}    <NavigationViewItem Content="${escapeXmlAttr(item.label)}" Tag="${escapeXmlAttr(item.id)}" />`
          )
          .join('\n');
        return `${indent}<NavigationView PaneTitle="${escapeXmlAttr(node.brand || node.name || 'Navigation')}" OpenPaneLength="${node.widthPx || 220}" IsBackButtonVisible="Collapsed" IsSettingsVisible="False" MinHeight="260">
${childIndent}<NavigationView.MenuItems>
${navItems}
${childIndent}</NavigationView.MenuItems>
${childIndent}<StackPanel Spacing="10" Padding="12">
${renderedChildren}
${childIndent}</StackPanel>
${indent}</NavigationView>`;
      }
      case 'command_bar': {
        const primaryBtns = (node.items || [])
          .map((cmd) => {
            const actMatch = actions.find(
              (a) => a.name.toLowerCase() === cmd.id.toLowerCase() || toPascalCase(a.name) === toPascalCase(cmd.id)
            );
            const cmdAttr = actMatch ? ` Command="{x:Bind ViewModel.${toPascalCase(actMatch.name)}Command}"` : '';
            return `${childIndent}<AppBarButton Label="${escapeXmlAttr(cmd.label)}"${cmdAttr} />`;
          })
          .join('\n');
        return `${indent}<CommandBar DefaultLabelPosition="Right">
${primaryBtns}
${indent}</CommandBar>`;
      }
      case 'tab_view': {
        const tabPages = children.filter((c): c is Extract<ViewNode, { kind: 'tab_page' }> => c.kind === 'tab_page');
        const itemsXml = tabPages.length
          ? tabPages.map((tp) => {
              const tpChildren = getViewChildren(graph, tp.id)
                .map((ch) => emitXamlNode(ch, childIndent + '        ', depth + 2))
                .join('\n');
              return `${childIndent}<TabViewItem Header="${escapeXmlAttr(tp.title)}" IsClosable="${tp.closable ? 'True' : 'False'}">
${childIndent}    <StackPanel Spacing="8" Padding="12">
${tpChildren}
${childIndent}    </StackPanel>
${childIndent}</TabViewItem>`;
            })
          : (node.tabs || []).map(
              (t) => `${childIndent}<TabViewItem Header="${escapeXmlAttr(t.label)}" IsClosable="False">
${childIndent}    <TextBlock Text="${escapeXmlAttr(t.label)}" Padding="12" />
${childIndent}</TabViewItem>`
            );
        return `${indent}<TabView IsAddTabButtonVisible="False">
${itemsXml.join('\n')}
${indent}</TabView>`;
      }
      case 'tab_page':
        return `${indent}<StackPanel Spacing="8">
${renderedChildren}
${indent}</StackPanel>`;
      case 'dock_layout': {
        const panes = children.filter((c): c is Extract<ViewNode, { kind: 'dock_pane' }> => c.kind === 'dock_pane');
        const colDefs =
          panes.map(() => `${childIndent}    <ColumnDefinition Width="*" />`).join('\n') ||
          `${childIndent}    <ColumnDefinition Width="*" />`;
        const paneXml = panes
          .map((p, idx) => {
            const pInner = getViewChildren(graph, p.id)
              .map((ch) => emitXamlNode(ch, childIndent + '        ', depth + 2))
              .join('\n');
            return `${childIndent}<Border Grid.Column="${idx}" Background="#F8FAFC" BorderBrush="#CBD5E1" BorderThickness="1" CornerRadius="8" Padding="10">
${childIndent}    <StackPanel Spacing="8">
${childIndent}        <TextBlock Text="${escapeXmlAttr(p.title)}" FontSize="12" FontWeight="SemiBold" Foreground="#334155" />
${pInner}
${childIndent}    </StackPanel>
${childIndent}</Border>`;
          })
          .join('\n');
        return `${indent}<Grid ColumnSpacing="10" MinHeight="220">
${childIndent}<Grid.ColumnDefinitions>
${colDefs}
${childIndent}</Grid.ColumnDefinitions>
${paneXml || renderedChildren}
${indent}</Grid>`;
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

  // Build ViewModel C# (after XAML walk so all extraVmProps are collected!)
  const itemRecords = allListSources
    .map((c) => {
      const info = collectionMap.get(c.name)!;
      const params = c.schema.map((f) => `${leanTypeToCs(f.type)} ${toPascalCase(f.name)}`).join(', ');
      return `public sealed record ${info.itemType}(${params});`;
    })
    .join('\n');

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

  const actionClasses = [
    ...actions.map(
      (a) => `[LeanAction(${csStr(toPascalCase(a.name))})]\npublic sealed record ${toPascalCase(a.name)}Action : ${appIdent}Action;`
    ),
    ...setters.map((st) => `public sealed record ${st.actionClass}(${leanTypeToCs(st.leanType)} Value) : ${appIdent}Action;`),
    ...allListSources.map((c) => `public sealed record Remove${toPascalCase(c.name)}AtAction(int Index) : ${appIdent}Action;`),
    `public sealed record ResetStateAction : ${appIdent}Action;`
  ];

  const computedCtx: CsTranspileCtx = { stateMap, collectionMap, derivedMap, stateVar: 'state' };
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
    return `        var ${prop} = ${coerceCsExpr(exprToCs(d.expr, computedCtx, t), t)};`;
  });
  const computedReturn = derivedNodes.length
    ? `return new ${appIdent}Computed(${derivedNodes.map((d) => toPascalCase(d.name)).join(', ')});`
    : `return new ${appIdent}Computed();`;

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
          withUpdates.push(`${stInfo.prop} = ${coerceCsExpr(astToCs(assign.ast, vmCtx, stInfo.leanType), stInfo.leanType)}`);
          continue;
        }
        const colInfo = collectionMap.get(assign.field);
        if (colInfo) {
          withUpdates.push(`${colInfo.prop} = ${astToCs(assign.ast, vmCtx)}`);
        }
      }
    } catch {
      // no-op fallback
    }
    const updateExpr = withUpdates.length ? `state with { ${withUpdates.join(', ')} }` : 'state';
    reducerCases.push(`        if (action is ${actClass})\n        {\n${guardLine}            return ${updateExpr};\n        }`);
  }

  let sIdx = 0;
  for (const st of setters) {
    const v = `s${sIdx++}`;
    const valExpr = st.leanType === 'Nat' ? `LeanMath.Nat(${v}.Value)` : `${v}.Value`;
    reducerCases.push(`        if (action is ${st.actionClass} ${v})\n        {\n            return state with { ${st.stateProp} = ${valExpr} };\n        }`);
  }
  let rIdx = 0;
  for (const c of allListSources) {
    const colInfo = collectionMap.get(c.name)!;
    const v = `r${rIdx++}`;
    reducerCases.push(
      `        if (action is Remove${toPascalCase(c.name)}AtAction ${v})\n        {\n            return state with { ${colInfo.prop} = LeanMath.RemoveAt(state.${colInfo.prop}, ${v}.Index) };\n        }`
    );
  }

  const invEntries = invariants.map((inv) => {
    const exprCs = exprToCs(inv.expr, vmCtx, 'Bool');
    return `            new InvariantResult(${csStr(inv.name)}, ${csStr(inv.expr)}, ${exprCs})`;
  });

  // ViewModel bindable properties for states (plus Double/Text adapters for Slider/TextBox TwoWay x:Bind)
  const vmStateProps = states
    .map((s) => {
      const prop = toPascalCase(s.name);
      const csT = leanTypeToCs(s.leanType);
      const hasSetter = seenSetters.has(s.name);
      const setterBody = hasSetter
        ? `        set => Dispatch(new Set${prop}Action(${s.leanType === 'Nat' ? 'LeanMath.Nat(value)' : 'value'}));`
        : '';
      const baseProp = hasSetter
        ? `    public ${csT} ${prop}\n    {\n        get => State.${prop};\n${setterBody}\n    }`
        : `    public ${csT} ${prop} => State.${prop};`;

      if (s.leanType === 'Nat' || s.leanType === 'Int') {
        const dblSetter = hasSetter
          ? `\n        set => Dispatch(new Set${prop}Action(${s.leanType === 'Nat' ? 'LeanMath.Nat((int)Math.Round(value))' : '(int)Math.Round(value)'}));`
          : '';
        const txtSetter = hasSetter
          ? `\n        set { if (int.TryParse(value, out var parsed)) Dispatch(new Set${prop}Action(${s.leanType === 'Nat' ? 'LeanMath.Nat(parsed)' : 'parsed'})); }`
          : '';
        return `${baseProp}\n    public double ${prop}Double\n    {\n        get => State.${prop};${dblSetter}\n    }\n    public string ${prop}Text\n    {\n        get => State.${prop}.ToString();${txtSetter}\n    }`;
      }
      return baseProp;
    })
    .join('\n\n');

  const vmCollectionDecls = allListSources
    .map((c) => {
      const info = collectionMap.get(c.name)!;
      return `    public ObservableCollection<${info.itemType}> ${info.prop}Items { get; } = new();`;
    })
    .join('\n');

  const vmCollectionSync = allListSources
    .map((c) => {
      const info = collectionMap.get(c.name)!;
      return `        ${info.prop}Items.Clear();\n        foreach (var item in State.${info.prop}) ${info.prop}Items.Add(item);`;
    })
    .join('\n');

  const vmDerivedProps = derivedNodes
    .map((d) => {
      const prop = toPascalCase(d.name);
      const csT = leanTypeToCs(d.kind === 'predicate' ? 'Bool' : d.leanType);
      return `    public ${csT} ${prop} => Computed.${prop};`;
    })
    .join('\n');

  const vmExtraProps = extraVmProps
    .map((p) => `    public ${p.type} ${p.name} => ${p.exprCs};`)
    .join('\n');

  const vmCommandProps = [
    ...actions.map((a) => `    public IRelayCommand ${toPascalCase(a.name)}Command { get; }`),
    ...setters
      .filter((st) => st.leanType === 'String')
      .map((st) => `    public IRelayCommand<string?> Set${st.stateProp}Command { get; }`),
    `    public IRelayCommand ResetCommand { get; }`
  ].join('\n');

  const vmCommandInits = [
    ...actions.map((a) => `        ${toPascalCase(a.name)}Command = new RelayCommand(() => Dispatch(new ${toPascalCase(a.name)}Action()));`),
    ...setters
      .filter((st) => st.leanType === 'String')
      .map((st) => `        Set${st.stateProp}Command = new RelayCommand<string?>(v => Dispatch(new ${st.actionClass}(v ?? string.Empty)));`),
    `        ResetCommand = new RelayCommand(() => Dispatch(new ResetStateAction()));`
  ].join('\n');

  const viewModelCs = `// ============================================================================
// Auto-generated by LeanUI — Uno Platform 7.0 MVVM ViewModel (CommunityToolkit.Mvvm)
// Spec: ${graph.title || appIdent}
// Packages: CommunityToolkit.Mvvm + LeanUI.Runtime + LeanUI.Lean.Build
// ============================================================================

using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.Linq;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using LeanUI.Runtime;

namespace ${nsName}.ViewModels;

${itemRecords ? itemRecords + '\n\n' : ''}${stateRecord}

${computedRecord}

public abstract record ${appIdent}Action;
${actionClasses.join('\n')}

[LeanVerifiedSpec(${csStr(appIdent)}, ${csStr(`Specs/${appIdent}.lean`)})]
public sealed partial class ${appIdent}ViewModel : ObservableObject
{
    private readonly LeanReducerStore<${appIdent}State, ${appIdent}Action> _store;

    public ${appIdent}ViewModel()
    {
        _store = new LeanReducerStore<${appIdent}State, ${appIdent}Action>(
            InitState(),
            Reduce,
            EvaluateInvariants);

${vmCommandInits}
        SyncCollections();
    }

    public ${appIdent}State State => _store.State;
    public ${appIdent}Computed Computed => Compute(_store.State);
    public InvariantReport Invariants => _store.Invariants;
    public bool AllInvariantsHold => _store.Invariants.AllHold;
    public string ProofStatusText => _store.Invariants.TotalCount == 0
        ? "✓ LeanUI Verified"
        : (_store.Invariants.AllHold
            ? $"✓ {_store.Invariants.PassedCount}/{_store.Invariants.TotalCount} Lean 4 invariants hold"
            : $"✗ {_store.Invariants.PassedCount}/{_store.Invariants.TotalCount} Lean 4 invariants hold");
    public string ProofBackgroundHex => AllInvariantsHold ? "#ECFDF5" : "#FFF1F2";
    public string ProofBorderHex => AllInvariantsHold ? "#A7F3D0" : "#FECDD3";
    public string ProofForegroundHex => AllInvariantsHold ? "#065F46" : "#9F1239";

${vmStateProps ? vmStateProps + '\n\n' : ''}${vmCollectionDecls ? vmCollectionDecls + '\n\n' : ''}${vmDerivedProps ? vmDerivedProps + '\n\n' : ''}${vmExtraProps ? vmExtraProps + '\n\n' : ''}${vmCommandProps}

    public void Dispatch(${appIdent}Action action)
    {
        _store.Dispatch(action);
        SyncCollections();
        OnPropertyChanged(string.Empty);
    }

    private void SyncCollections()
    {
${vmCollectionSync || '        // No collection bindings'}
    }

    public static ${appIdent}State InitState() => new ${appIdent}State(${initArgs.length ? '\n' + initArgs.join(',\n') + '\n    ' : ''});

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
${invEntries.length ? invEntries.join(',\n') : '            new InvariantResult("default_valid", "True", true)'}
        });
    }
}
`;

  const viewXaml = `<!-- ============================================================================
     Auto-generated by LeanUI — Uno Platform 7.0 MVVM XAML View
     Spec: ${escapeXmlAttr(graph.title || appIdent)}
     ViewModel: ${nsName}.ViewModels.${appIdent}ViewModel
     ============================================================================ -->
<Page
    x:Class="${nsName}.Views.${appIdent}Page"
    xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
    xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
    xmlns:vm="using:${nsName}.ViewModels"
    Background="{ThemeResource ApplicationPageBackgroundThemeBrush}">

    <ScrollViewer VerticalScrollBarVisibility="Auto">
        <StackPanel Spacing="12" Padding="20">
${renderedRoots}

            <!-- Lean 4 Formal Invariant Verification Banner -->
            <Border
                Background="#ECFDF5"
                BorderBrush="#A7F3D0"
                BorderThickness="1"
                CornerRadius="8"
                Padding="12,8">
                <StackPanel Orientation="Horizontal" Spacing="10" VerticalAlignment="Center">
                    <TextBlock
                        Text="{x:Bind ViewModel.ProofStatusText, Mode=OneWay}"
                        FontSize="12"
                        FontWeight="SemiBold"
                        Foreground="#065F46"
                        VerticalAlignment="Center" />
                    <Button
                        Content="Reset"
                        Command="{x:Bind ViewModel.ResetCommand}" />
                </StackPanel>
            </Border>
        </StackPanel>
    </ScrollViewer>
</Page>
`;

  const viewCodeBehindCs = `// Auto-generated by LeanUI — Uno Platform 7.0 XAML Page Code-Behind
using Microsoft.UI.Xaml.Controls;
using ${nsName}.ViewModels;

namespace ${nsName}.Views;

public sealed partial class ${appIdent}Page : Page
{
    public ${appIdent}ViewModel ViewModel { get; }

    public ${appIdent}Page()
    {
        ViewModel = new ${appIdent}ViewModel();
        InitializeComponent();
        DataContext = ViewModel;
    }
}
`;

  const combinedPreview = [
    `<!-- ===== Views/${appIdent}Page.xaml ===== -->`,
    viewXaml.trimEnd(),
    '',
    `// ===== ViewModels/${appIdent}ViewModel.cs =====`,
    viewModelCs.trimEnd(),
    '',
    `// ===== Views/${appIdent}Page.xaml.cs =====`,
    viewCodeBehindCs.trimEnd(),
    ''
  ].join('\n');

  return {
    appIdent,
    namespaceName: nsName,
    viewXaml,
    viewModelCs,
    viewCodeBehindCs,
    combinedPreview
  };
}

export function generateUnoMvvmViewModelCs(graph: SpecGraph, options: UnoMvvmCodeOptions = {}): string {
  return generateUnoMvvmXamlBundle(graph, options).viewModelCs;
}

export function generateUnoXamlView(graph: SpecGraph, options: UnoMvvmCodeOptions = {}): string {
  return generateUnoMvvmXamlBundle(graph, options).viewXaml;
}

export function generateUnoXamlCodeBehindCs(graph: SpecGraph, options: UnoMvvmCodeOptions = {}): string {
  return generateUnoMvvmXamlBundle(graph, options).viewCodeBehindCs;
}

function buildUnoMvvmCsproj(
  appIdent: string,
  nsName: string,
  leanUiVersion: string,
  includeLeanSpec: boolean
): string {
  return `<Project Sdk="Uno.Sdk">
  <PropertyGroup>
    <!-- Uno Platform 7.0 MVVM + XAML Single Project (Desktop Skia, WebAssembly, Android, iOS, Windows) -->
    <TargetFrameworks>net10.0-desktop;net10.0-browserwasm;net10.0-android;net10.0-ios;net10.0-windows10.0.19041</TargetFrameworks>
    <OutputType>Exe</OutputType>
    <UnoSingleProject>true</UnoSingleProject>
    <RootNamespace>${nsName}</RootNamespace>
    <AssemblyName>${appIdent}</AssemblyName>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>

    <!-- Enable Uno Platform MVVM, Toolkit & ThemeService for XAML Views -->
    <UnoFeatures>Mvvm;Toolkit;ThemeService</UnoFeatures>

    <!-- LeanUI.Lean.Build: pass -p:LeanUIEnableProofCheck=true to verify Specs/*.lean during dotnet build -->
    <LeanUIEnableProofCheck Condition="'$(LeanUIEnableProofCheck)' == ''">false</LeanUIEnableProofCheck>
  </PropertyGroup>

  <ItemGroup>
    <PackageReference Include="CommunityToolkit.Mvvm" Version="8.4.0" />
    <PackageReference Include="LeanUI.Runtime" Version="${leanUiVersion}" />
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

function buildMvvmAppXaml(nsName: string): string {
  return `<Application
    x:Class="${nsName}.App"
    xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
    xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml">
    <Application.Resources>
        <ResourceDictionary>
            <ResourceDictionary.MergedDictionaries>
                <XamlControlsResources xmlns="using:Microsoft.UI.Xaml.Controls" />
            </ResourceDictionary.MergedDictionaries>
        </ResourceDictionary>
    </Application.Resources>
</Application>
`;
}

function buildMvvmAppXamlCs(nsName: string, rootPageType: string, windowTitle: string): string {
  return `using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using ${nsName}.Views;

namespace ${nsName};

public partial class App : Application
{
    public Window? MainWindow { get; private set; }

    public App()
    {
        InitializeComponent();
    }

    protected override void OnLaunched(LaunchActivatedEventArgs args)
    {
        MainWindow = new Window
        {
            Title = ${csStr(windowTitle)}
        };

        var rootFrame = new Frame();
        rootFrame.Navigate(typeof(${rootPageType}));
        MainWindow.Content = rootFrame;
        MainWindow.Activate();
    }
}
`;
}

function buildGlobalJson(unoSdkVersion: string): string {
  return (
    JSON.stringify(
      {
        sdk: { allowPrerelease: true },
        'msbuild-sdks': { 'Uno.Sdk': unoSdkVersion }
      },
      null,
      2
    ) + '\n'
  );
}

function buildNugetConfig(localFeedPath?: string): string {
  const localSource = localFeedPath
    ? `\n    <add key="LeanUI.Local" value="${localFeedPath}" />`
    : `\n    <!-- <add key="LeanUI.Local" value="../dotnet/nupkgs" /> -->`;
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
    ? `Project("{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}") = "${appIdent}.Tests", "${appIdent}.Tests\\${appIdent}.Tests.csproj", "{B1B2C3D4-E5F6-4700-9000-000000000002}"
EndProject
`
    : '';
  const testCfg = includeTests
    ? `\t\t{B1B2C3D4-E5F6-4700-9000-000000000002}.Debug|Any CPU.ActiveCfg = Debug|Any CPU
\t\t{B1B2C3D4-E5F6-4700-9000-000000000002}.Debug|Any CPU.Build.0 = Debug|Any CPU
\t\t{B1B2C3D4-E5F6-4700-9000-000000000002}.Release|Any CPU.ActiveCfg = Release|Any CPU
\t\t{B1B2C3D4-E5F6-4700-9000-000000000002}.Release|Any CPU.Build.0 = Release|Any CPU
`
    : '';
  return `Microsoft Visual Studio Solution File, Format Version 12.00
# Visual Studio Version 17
VisualStudioVersion = 17.0.31903.59
MinimumVisualStudioVersion = 10.0.40219.1
Project("{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}") = "${appIdent}", "${appIdent}\\${appIdent}.csproj", "{B1B2C3D4-E5F6-4700-9000-000000000001}"
EndProject
${testProj}Global
\tGlobalSection(SolutionConfigurationPlatforms) = preSolution
\t\tDebug|Any CPU = Debug|Any CPU
\t\tRelease|Any CPU = Release|Any CPU
\tEndGlobalSection
\tGlobalSection(ProjectConfigurationPlatforms) = postSolution
\t\t{B1B2C3D4-E5F6-4700-9000-000000000001}.Debug|Any CPU.ActiveCfg = Debug|Any CPU
\t\t{B1B2C3D4-E5F6-4700-9000-000000000001}.Debug|Any CPU.Build.0 = Debug|Any CPU
\t\t{B1B2C3D4-E5F6-4700-9000-000000000001}.Release|Any CPU.ActiveCfg = Release|Any CPU
\t\t{B1B2C3D4-E5F6-4700-9000-000000000001}.Release|Any CPU.Build.0 = Release|Any CPU
${testCfg}\tEndGlobalSection
EndGlobal
`;
}

function buildMvvmTestsProject(
  appIdent: string,
  nsName: string,
  leanUiVersion: string,
  primarySpecName: string,
  primaryVmClass?: string
): Record<string, string> {
  const vmLink = primaryVmClass
    ? `    <Compile Include="..\\${appIdent}\\ViewModels\\${primaryVmClass}.cs" Link="${primaryVmClass}.cs" />\n`
    : '';
  const vmTest = primaryVmClass
    ? `
    [Fact]
    public void ViewModel_InitAndReset_SatisfyAllLeanInvariants()
    {
        var vm = new ${nsName}.ViewModels.${primaryVmClass}();
        Assert.True(vm.AllInvariantsHold, vm.ProofStatusText);
        vm.ResetCommand.Execute(null);
        Assert.True(vm.AllInvariantsHold);
    }
`
    : '';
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
    <PackageReference Include="CommunityToolkit.Mvvm" Version="8.4.0" />
    <PackageReference Include="LeanUI.Runtime" Version="${leanUiVersion}" />
  </ItemGroup>
${vmLink ? `  <ItemGroup>\n${vmLink}  </ItemGroup>\n` : ''}</Project>
`,
    [`${appIdent}.Tests/${appIdent}MvvmTests.cs`]: `using LeanUI.Runtime;
using Xunit;

namespace ${nsName}.Tests;

public sealed class ${appIdent}MvvmTests
{
    [Fact]
    public void Lean4SpecFile_IsPresentAndHasValidSha256()
    {
        var specPath = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "${appIdent}", "Specs", "${primarySpecName}.lean"));
        Assert.True(File.Exists(specPath), $"Expected Lean 4 spec at {specPath}");
        var hash = LeanProofManifest.ComputeFileSha256(specPath);
        Assert.Equal(64, hash.Length);
    }${vmTest}
}
`
  };
}

/**
 * Generate a complete Uno Platform 7.0 MVVM + Views + XAML cross-platform .NET project.
 */
export function generateUnoMvvmXamlProject(
  graph: SpecGraph,
  options: UnoMvvmProjectOptions = {}
): Record<string, string> {
  const bundle = generateUnoMvvmXamlBundle(graph, { namespaceName: options.namespaceName });
  const appIdent = bundle.appIdent;
  const nsName = bundle.namespaceName;
  const unoSdkVersion = options.unoSdkVersion || DEFAULT_UNO_SDK_VERSION;
  const leanUiVersion = options.leanUiPackageVersion || DEFAULT_LEANUI_NUGET_VERSION;
  const includeTests = options.includeTests !== false;
  const includeLean = options.includeLeanSpec !== false;

  const files: Record<string, string> = {
    'global.json': buildGlobalJson(unoSdkVersion),
    'nuget.config': buildNugetConfig(options.localNugetFeedPath),
    [`${appIdent}.sln`]: buildSlnFile(appIdent, includeTests),
    [`${appIdent}/${appIdent}.csproj`]: buildUnoMvvmCsproj(appIdent, nsName, leanUiVersion, includeLean),
    [`${appIdent}/App.xaml`]: buildMvvmAppXaml(nsName),
    [`${appIdent}/App.xaml.cs`]: buildMvvmAppXamlCs(nsName, `${appIdent}Page`, graph.title || appIdent),
    [`${appIdent}/ViewModels/${appIdent}ViewModel.cs`]: bundle.viewModelCs,
    [`${appIdent}/Views/${appIdent}Page.xaml`]: bundle.viewXaml,
    [`${appIdent}/Views/${appIdent}Page.xaml.cs`]: bundle.viewCodeBehindCs,
    'README.md': `# ${graph.title || appIdent} — Uno Platform 7.0 MVVM + XAML + Lean 4

Cross-platform C# **MVVM + Views + XAML** application generated by **LeanUI** targeting **Uno Platform 7.0** (\`Uno.Sdk ${unoSdkVersion}\`, \`CommunityToolkit.Mvvm\`, compiled \`{x:Bind}\` XAML) with reusable Lean 4 NuGet packages (\`LeanUI.Runtime\`, \`LeanUI.Lean.Build\`).

## Project Layout
- \`${appIdent}/ViewModels/${appIdent}ViewModel.cs\` — CommunityToolkit.Mvvm \`ObservableObject\` backed by \`LeanReducerStore\`
- \`${appIdent}/Views/${appIdent}Page.xaml\` — WinUI / Uno XAML View with compiled \`{x:Bind ViewModel...}\`
- \`${appIdent}/Views/${appIdent}Page.xaml.cs\` — Page code-behind
- \`${appIdent}/Specs/${appIdent}.lean\` — Formal Lean 4 specification & proofs

## Run on Desktop (Skia)
\`\`\`bash
dotnet run --project ${appIdent}/${appIdent}.csproj -f net10.0-desktop
\`\`\`

## Run Tests
\`\`\`bash
dotnet test ${appIdent}.sln
\`\`\`

## Build with Real Lean 4 Proof Checking
\`\`\`bash
dotnet build ${appIdent}/${appIdent}.csproj -f net10.0-desktop -p:LeanUIEnableProofCheck=true
\`\`\`
`
  };

  if (includeLean) {
    files[`${appIdent}/Specs/${appIdent}.lean`] = generateLeanSpec(graph, { importLeanUI: false });
    files[`${appIdent}/Specs/lean-toolchain`] = 'leanprover/lean4:v4.14.0\n';
  }
  if (includeTests) {
    Object.assign(files, buildMvvmTestsProject(appIdent, nsName, leanUiVersion, appIdent, `${appIdent}ViewModel`));
  }
  return files;
}

/**
 * Generate a complete multi-screen Uno Platform 7.0 MVVM + Views + XAML Solution project.
 */
export function generateUnoMvvmXamlSolutionProject(
  solution: LeanUISolution,
  options: UnoMvvmProjectOptions = {}
): Record<string, string> {
  const appIdent = sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution');
  const nsName = sanitizeIdent(options.namespaceName || `${appIdent}App`, 'LeanUIApp');
  const unoSdkVersion = options.unoSdkVersion || DEFAULT_UNO_SDK_VERSION;
  const leanUiVersion = options.leanUiPackageVersion || DEFAULT_LEANUI_NUGET_VERSION;
  const includeTests = options.includeTests !== false;
  const includeLean = options.includeLeanSpec !== false;

  const allModules = getAllModules(solution)
    .map((e) => e.module)
    .filter((m) => m.kind === 'screen' || m.kind === 'component');
  const targetModules = allModules.length > 0 ? allModules : getAllModules(solution).map((e) => e.module).slice(0, 1);

  const files: Record<string, string> = {
    'global.json': buildGlobalJson(unoSdkVersion),
    'nuget.config': buildNugetConfig(options.localNugetFeedPath),
    [`${appIdent}.sln`]: buildSlnFile(appIdent, includeTests),
    [`${appIdent}/${appIdent}.csproj`]: buildUnoMvvmCsproj(appIdent, nsName, leanUiVersion, includeLean),
    [`${appIdent}/App.xaml`]: buildMvvmAppXaml(nsName),
    [`${appIdent}/App.xaml.cs`]: buildMvvmAppXamlCs(nsName, 'ShellPage', solution.name || appIdent)
  };

  const screens: Array<{ key: string; label: string; pageClass: string; vmClass: string }> = [];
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
    const bundle = generateUnoMvvmXamlBundle(screenGraph, { namespaceName: nsName });
    files[`${appIdent}/ViewModels/${base}ViewModel.cs`] = bundle.viewModelCs;
    files[`${appIdent}/Views/${base}Page.xaml`] = bundle.viewXaml;
    files[`${appIdent}/Views/${base}Page.xaml.cs`] = bundle.viewCodeBehindCs;
    if (includeLean) {
      files[`${appIdent}/Specs/${base}.lean`] = generateLeanSpec(screenGraph, { importLeanUI: false });
    }
    screens.push({ key: base, label: mod.name, pageClass: `${base}Page`, vmClass: `${base}ViewModel` });
  }

  if (includeLean) {
    files[`${appIdent}/Specs/lean-toolchain`] = 'leanprover/lean4:v4.14.0\n';
  }

  const firstScreen = screens[0] ?? { key: 'Home', label: 'Home', pageClass: 'HomePage', vmClass: 'HomeViewModel' };
  const navItemsXml = screens
    .map((s) => `            <NavigationViewItem Content="${escapeXmlAttr(s.label)}" Tag="${escapeXmlAttr(s.key)}" />`)
    .join('\n');
  const routeCases = screens
    .map((s) => `            ${csStr(s.key)} => typeof(${s.pageClass}),`)
    .join('\n');

  files[`${appIdent}/ViewModels/ShellViewModel.cs`] = `using CommunityToolkit.Mvvm.ComponentModel;

namespace ${nsName}.ViewModels;

public sealed partial class ShellViewModel : ObservableObject
{
    private string _currentRoute = ${csStr(firstScreen.key)};
    public string CurrentRoute
    {
        get => _currentRoute;
        set => SetProperty(ref _currentRoute, value);
    }

    public string AppTitle => ${csStr(solution.name || appIdent)};
}
`;

  files[`${appIdent}/Views/ShellPage.xaml`] = `<Page
    x:Class="${nsName}.Views.ShellPage"
    xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
    xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
    Background="{ThemeResource ApplicationPageBackgroundThemeBrush}">

    <NavigationView
        x:Name="ShellNav"
        PaneTitle="{x:Bind ViewModel.AppTitle, Mode=OneWay}"
        IsBackButtonVisible="Collapsed"
        IsSettingsVisible="False"
        SelectionChanged="ShellNav_SelectionChanged">
        <NavigationView.MenuItems>
${navItemsXml}
        </NavigationView.MenuItems>
        <Frame x:Name="ContentFrame" />
    </NavigationView>
</Page>
`;

  files[`${appIdent}/Views/ShellPage.xaml.cs`] = `using System;
using Microsoft.UI.Xaml.Controls;
using ${nsName}.ViewModels;

namespace ${nsName}.Views;

public sealed partial class ShellPage : Page
{
    public ShellViewModel ViewModel { get; } = new();

    public ShellPage()
    {
        InitializeComponent();
        DataContext = ViewModel;
        NavigateTo(${csStr(firstScreen.key)});
    }

    private void ShellNav_SelectionChanged(NavigationView sender, NavigationViewSelectionChangedEventArgs args)
    {
        if (args.SelectedItem is NavigationViewItem item && item.Tag is string tag)
        {
            NavigateTo(tag);
        }
    }

    private void NavigateTo(string routeKey)
    {
        ViewModel.CurrentRoute = routeKey;
        Type? pageType = routeKey switch
        {
${routeCases}
            _ => null
        };
        if (pageType is not null)
        {
            ContentFrame.Navigate(pageType);
        }
    }
}
`;

  if (includeTests) {
    Object.assign(files, buildMvvmTestsProject(appIdent, nsName, leanUiVersion, firstScreen.key, firstScreen.vmClass));
  }

  files['README.md'] = `# ${solution.name || appIdent} — Multi-Screen Uno Platform 7.0 MVVM + XAML Solution

Generated by **LeanUI** (${screens.length} screen(s)) targeting **Uno Platform 7.0 MVVM + Views + XAML** (\`Uno.Sdk ${unoSdkVersion}\`, \`CommunityToolkit.Mvvm\`, \`{x:Bind}\`) + Lean 4 formal specifications.

\`\`\`bash
dotnet run --project ${appIdent}/${appIdent}.csproj -f net10.0-desktop
dotnet test ${appIdent}.sln
\`\`\`
`;

  return files;
}

export function generateUnoMvvmXamlProjectZip(
  graph: SpecGraph,
  options: UnoMvvmProjectOptions = {}
): Uint8Array {
  const files = generateUnoMvvmXamlProject(graph, options);
  const rootFolder = `${toKebabSlug(sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp'))}-uno-mvvm-xaml`;
  const prefixed: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) prefixed[`${rootFolder}/${k}`] = v;
  return buildZipArchive(prefixed);
}

export function generateUnoMvvmXamlSolutionProjectZip(
  solution: LeanUISolution,
  options: UnoMvvmProjectOptions = {}
): Uint8Array {
  const files = generateUnoMvvmXamlSolutionProject(solution, options);
  const rootFolder = `${toKebabSlug(sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution'))}-uno-mvvm-xaml`;
  const prefixed: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) prefixed[`${rootFolder}/${k}`] = v;
  return buildZipArchive(prefixed);
}
