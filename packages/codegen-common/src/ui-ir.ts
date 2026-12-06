import {
  ExprEngine,
  extractFullGraphSemantics,
  getDerivedEvaluationOrder,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getViewChildren,
  parseActionAssignments,
  resolveEffectiveSource,
  sanitizeIdent,
  toPascalCase,
  type ExprAst,
  type FullGraphSemantics,
  type GraphNode,
  type LeanType,
  type SpecGraph
} from '@leanui/core';
import { toKebabSlug } from './plugin.js';

export interface IrStateField {
  id: string;
  name: string;
  ident: string;
  pascal: string;
  camel: string;
  snake: string;
  leanType: LeanType;
  initValue: string | number | boolean;
  rawNode: GraphNode;
}

export interface IrComputedField {
  id: string;
  name: string;
  ident: string;
  pascal: string;
  camel: string;
  snake: string;
  leanType: LeanType;
  expr: string;
  rawNode: GraphNode;
}

export interface IrActionAssignment {
  targetName: string;
  targetField?: IrStateField;
  expr: string;
}

export interface IrAction {
  id: string;
  name: string;
  ident: string;
  pascal: string;
  camel: string;
  snake: string;
  guardExpr: string;
  assignments: IrActionAssignment[];
  rawNode: GraphNode;
}

export interface IrInvariant {
  id: string;
  name: string;
  ident: string;
  expr: string;
  rawNode: GraphNode;
}

export type IrViewKind =
  | 'container'
  | 'grid'
  | 'split_view'
  | 'scroll'
  | 'card'
  | 'modal'
  | 'drawer'
  | 'accordion'
  | 'conditional'
  | 'tabs'
  | 'tab_page'
  | 'dock_layout'
  | 'dock_pane'
  | 'navbar'
  | 'nav_rail'
  | 'command_bar'
  | 'heading'
  | 'text'
  | 'stat'
  | 'badge'
  | 'avatar'
  | 'code_block'
  | 'alert'
  | 'button'
  | 'input'
  | 'textarea'
  | 'slider'
  | 'toggle'
  | 'select'
  | 'date_picker'
  | 'color_picker'
  | 'rating'
  | 'chip_group'
  | 'progress'
  | 'stepper'
  | 'breadcrumb'
  | 'list'
  | 'table'
  | 'tree_view'
  | 'chart'
  | 'image'
  | 'divider'
  | 'spacer'
  | 'templated_control'
  | 'ui_atom'
  | 'canvas_2d'
  | 'viewport_3d'
  | 'physics_world'
  | 'rich_document'
  | 'audio_editor'
  | 'video_editor'
  | 'ribbon'
  | 'report_document'
  | 'form_builder'
  | 'office_document'
  | 'db_workbench'
  | 'hmi_dcs_console'
  | 'hmi_trend_historian'
  | 'ui_shader_surface'
  | 'shader_compute_studio'
  | 'matrix_workbench_view'
  | 'dynsys_scope_view'
  | 'design_artboard_view'
  | 'design_system_board'
  | 'os_integration_workbench'
  | 'hw_mobile_workbench'
  | 'ui_virtual_list'
  | 'ui_framework_workbench'
  | 'test_workbench_view'
  | 'generic';

export interface IrViewNode {
  id: string;
  name: string;
  ident: string;
  pascal: string;
  camel: string;
  snake: string;
  rawKind: string;
  viewKind: IrViewKind;
  label: string;
  placeholder: string;
  layoutDirection: 'vertical' | 'horizontal';
  gap: number;
  padding: number;
  min: number;
  max: number;
  step: number;
  options: string[];
  columns: string[];
  items: string[];
  tabs: string[];
  severity: string;
  code: string;
  language: string;
  unit: string;
  trend: string;
  maxRating: number;
  src: string;
  atomTag: string;
  chartValues: number[];
  gridColumns: number;
  boundState?: IrStateField;
  boundComputed?: IrComputedField;
  boundAction?: IrAction;
  disabledExpr?: string;
  children: IrViewNode[];
  rawNode: GraphNode;
}

export interface IrDomainSummary {
  totalNodes: number;
  totalEdges: number;
  stateCount: number;
  computedCount: number;
  actionCount: number;
  invariantCount: number;
  viewCount: number;
  atomicCount: number;
  activeDomains: string[];
  advancedKinds: string[];
}

export interface CodegenGraphIR {
  title: string;
  appIdent: string;
  appSlug: string;
  appSnake: string;
  states: IrStateField[];
  computeds: IrComputedField[];
  actions: IrAction[];
  invariants: IrInvariant[];
  rootViews: IrViewNode[];
  allViews: IrViewNode[];
  stateByName: Map<string, IrStateField>;
  computedByName: Map<string, IrComputedField>;
  actionById: Map<string, IrAction>;
  fullSemantics: FullGraphSemantics;
  summary: IrDomainSummary;
}

export function toCamelCase(raw: string, fallback = 'value'): string {
  const p = toPascalCase(raw || fallback);
  if (!p) return fallback;
  return p[0].toLowerCase() + p.slice(1);
}

export function toSnakeCase(raw: string, fallback = 'value'): string {
  const s = sanitizeIdent(raw || fallback, fallback)
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  return s || fallback;
}

export function escapeXmlAttr(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/\r?\n/g, '&#10;');
}

export function escapeCString(value: string): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
}

export function quotedCString(value: string): string {
  return `"${escapeCString(value)}"`;
}

export function escapeSwiftString(value: string): string {
  return escapeCString(value).replace(/\\\(/g, '\\\\(').replace(/\(/g, '(');
}

export function quotedSwiftString(value: string): string {
  return `"${String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')}"`;
}

export function escapeKotlinString(value: string): string {
  return escapeCString(value).replace(/\$/g, '\\$');
}

export function quotedKotlinString(value: string): string {
  return `"${escapeKotlinString(value)}"`;
}

export function quotedFortranString(value: string): string {
  return `"${String(value ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
}

export function quotedCobolString(value: string): string {
  return `"${String(value ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
}

export function quotedDfmString(value: string): string {
  return `'${String(value ?? '')
    .replace(/'/g, "''")
    .replace(/\r?\n/g, "'#13#10'")}'`;
}

export function quotedVbPropString(value: string): string {
  return `"${String(value ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
}

export function escapeJsxText(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\{/g, '&#123;')
    .replace(/\}/g, '&#125;');
}

export function escapeAngularTemplateText(value: string): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\$\{/g, '\\${')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/@/g, '&#64;')
    .replace(/\{/g, '&#123;')
    .replace(/\}/g, '&#125;');
}

export function escapePrintfFormat(value: string): string {
  return escapeCString(value).replace(/%/g, '%%');
}

export function escapeRustFormat(value: string): string {
  return escapeCString(value).replace(/\{/g, '{{').replace(/\}/g, '}}');
}

export function escapeCSharpInterp(value: string): string {
  return escapeCString(value).replace(/\{/g, '{{').replace(/\}/g, '}}');
}

export function escapeSingleLineComment(value: string): string {
  return String(value ?? '').replace(/\r?\n/g, ' ').replace(/--/g, '- -');
}

export function fmtFloatLiteral(value: number, suffix = ''): string {
  const n = Number.isFinite(value) ? value : 0;
  const s = String(n);
  return `${s.includes('.') || s.includes('e') || s.includes('E') ? s : `${s}.0`}${suffix}`;
}

const VB_RESERVED_KEYWORDS = new Set([
  'addhandler', 'addressof', 'alias', 'and', 'andalso', 'as', 'boolean', 'byref', 'byte', 'byval',
  'call', 'case', 'catch', 'cbool', 'cbyte', 'cchar', 'cdate', 'cdbl', 'cdec', 'char', 'cint',
  'class', 'clng', 'cobj', 'const', 'continue', 'csbyte', 'cshort', 'csng', 'cstr', 'ctype',
  'cuint', 'culng', 'cushort', 'date', 'decimal', 'declare', 'default', 'delegate', 'dim',
  'directcast', 'do', 'double', 'each', 'else', 'elseif', 'end', 'endif', 'enum', 'erase', 'error',
  'event', 'exit', 'false', 'finally', 'for', 'friend', 'function', 'get', 'gettype', 'getxmlnamespace',
  'global', 'gosub', 'goto', 'handles', 'if', 'implements', 'imports', 'in', 'inherits', 'integer',
  'interface', 'is', 'isnot', 'let', 'lib', 'like', 'long', 'loop', 'me', 'mod', 'module',
  'mustinherit', 'mustoverride', 'mybase', 'myclass', 'namespace', 'narrowing', 'new', 'next',
  'not', 'nothing', 'notinheritable', 'notoverridable', 'object', 'of', 'on', 'operator', 'option',
  'optional', 'or', 'orelse', 'out', 'overloads', 'overridable', 'overrides', 'paramarray', 'partial',
  'private', 'property', 'protected', 'public', 'raiseevent', 'readonly', 'redim', 'rem', 'removehandler',
  'resume', 'return', 'sbyte', 'select', 'set', 'shadows', 'shared', 'short', 'single', 'static',
  'step', 'stop', 'string', 'structure', 'sub', 'synclock', 'then', 'throw', 'to', 'true', 'try',
  'trycast', 'typeof', 'uinteger', 'ulong', 'ushort', 'using', 'variant', 'wend', 'when', 'while',
  'widening', 'with', 'withevents', 'writeonly', 'xor'
]);

export function escapeVbIdent(ident: string): string {
  return VB_RESERVED_KEYWORDS.has(ident.toLowerCase()) ? `[${ident}]` : ident;
}

function inferAstType(node: ExprAst, ir: CodegenGraphIR): LeanType | undefined {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'string') return 'String';
      if (node.valueType === 'boolean') return 'Bool';
      return 'Int';
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return st.leanType;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return cmp.leanType;
      if (node.name === 'true' || node.name === 'false') return 'Bool';
      return undefined;
    }
    case 'unary':
      return node.op === '!' ? 'Bool' : 'Int';
    case 'binary':
      if (['==', '===', '!=', '!==', '<', '<=', '>', '>=', '&&', '||', '=>'].includes(node.op)) return 'Bool';
      if (node.op === '+' && (inferAstType(node.left, ir) === 'String' || inferAstType(node.right, ir) === 'String')) {
        return 'String';
      }
      return 'Int';
    default:
      return undefined;
  }
}

function classifyViewKind(node: GraphNode): IrViewKind {
  const rec = node as unknown as Record<string, unknown>;
  const k = String(node.kind);
  switch (k) {
    case 'container':
    case 'row':
    case 'column':
    case 'design_page':
    case 'design_frame':
    case 'app_preview':
    case 'template_preview':
      return 'container';
    case 'grid':
      return 'grid';
    case 'split_view':
      return 'split_view';
    case 'scroll':
    case 'scroll_view':
      return 'scroll';
    case 'card':
      return 'card';
    case 'modal':
      return 'modal';
    case 'drawer':
      return 'drawer';
    case 'accordion':
    case 'expander':
      return 'accordion';
    case 'conditional':
      return 'conditional';
    case 'tabs':
    case 'tab_view':
      return 'tabs';
    case 'tab_page':
      return 'tab_page';
    case 'dock_layout':
      return 'dock_layout';
    case 'dock_pane':
      return 'dock_pane';
    case 'navbar':
      return 'navbar';
    case 'nav_rail':
      return 'nav_rail';
    case 'command_bar':
      return 'command_bar';
    case 'heading':
      return 'heading';
    case 'text':
      return rec.variant === 'heading' || rec.variant === 'h1' || rec.variant === 'h2' ? 'heading' : 'text';
    case 'label':
      return 'text';
    case 'stat':
      return 'stat';
    case 'badge':
    case 'status_pill':
    case 'chip':
      return 'badge';
    case 'avatar':
      return 'avatar';
    case 'code_block':
      return 'code_block';
    case 'alert':
      return 'alert';
    case 'button':
    case 'icon_button':
    case 'ribbon_button':
      return 'button';
    case 'input':
    case 'text_input':
    case 'number_input':
    case 'search_box':
      return 'input';
    case 'textarea':
      return 'textarea';
    case 'slider':
    case 'range':
      return 'slider';
    case 'toggle':
    case 'checkbox':
    case 'switch':
      return 'toggle';
    case 'select':
    case 'dropdown':
    case 'combo_box':
    case 'radio_group':
      return 'select';
    case 'date_picker':
      return 'date_picker';
    case 'color_picker':
      return 'color_picker';
    case 'rating':
      return 'rating';
    case 'chip_group':
      return 'chip_group';
    case 'progress':
    case 'progress_bar':
    case 'gauge':
      return 'progress';
    case 'stepper':
      return 'stepper';
    case 'breadcrumb':
      return 'breadcrumb';
    case 'list':
      return 'list';
    case 'table':
      return 'table';
    case 'tree_view':
      return 'tree_view';
    case 'chart':
      return 'chart';
    case 'image':
      return 'image';
    case 'divider':
    case 'separator':
      return 'divider';
    case 'spacer':
      return 'spacer';
    case 'templated_control':
      return 'templated_control';
    case 'ui_atom':
      return 'ui_atom';
    case 'canvas_2d':
      return 'canvas_2d';
    case 'viewport_3d':
      return 'viewport_3d';
    case 'physics_world':
      return 'physics_world';
    case 'rich_document':
      return 'rich_document';
    case 'audio_editor':
      return 'audio_editor';
    case 'video_editor':
      return 'video_editor';
    case 'ribbon':
      return 'ribbon';
    case 'report_document':
      return 'report_document';
    case 'form_builder':
      return 'form_builder';
    case 'office_document':
      return 'office_document';
    case 'db_workbench':
      return 'db_workbench';
    case 'hmi_dcs_console':
      return 'hmi_dcs_console';
    case 'hmi_trend_historian':
      return 'hmi_trend_historian';
    case 'ui_shader_surface':
      return 'ui_shader_surface';
    case 'shader_compute_studio':
      return 'shader_compute_studio';
    case 'matrix_workbench_view':
      return 'matrix_workbench_view';
    case 'dynsys_scope_view':
      return 'dynsys_scope_view';
    case 'design_artboard_view':
      return 'design_artboard_view';
    case 'design_system_board':
      return 'design_system_board';
    case 'os_integration_workbench':
      return 'os_integration_workbench';
    case 'hw_mobile_workbench':
      return 'hw_mobile_workbench';
    case 'ui_virtual_list':
      return 'ui_virtual_list';
    case 'ui_framework_workbench':
      return 'ui_framework_workbench';
    case 'test_workbench_view':
      return 'test_workbench_view';
    case 'view': {
      const vt = String(rec.viewType || rec.controlKind || 'text').toLowerCase();
      if (vt === 'container' || vt === 'stack' || vt === 'card' || vt === 'row' || vt === 'column') return 'container';
      if (vt === 'grid') return 'grid';
      if (vt === 'heading' || vt === 'title') return 'heading';
      if (vt === 'badge' || vt === 'pill') return 'badge';
      if (vt === 'button') return 'button';
      if (vt === 'input' || vt === 'textbox' || vt === 'number') return 'input';
      if (vt === 'textarea') return 'textarea';
      if (vt === 'slider') return 'slider';
      if (vt === 'toggle' || vt === 'checkbox' || vt === 'switch') return 'toggle';
      if (vt === 'select' || vt === 'combobox' || vt === 'dropdown') return 'select';
      if (vt === 'progress' || vt === 'progressbar') return 'progress';
      if (vt === 'image') return 'image';
      if (vt === 'divider' || vt === 'separator') return 'divider';
      return 'text';
    }
    default:
      return 'generic';
  }
}

export function isIrContainerLike(vk: IrViewKind): boolean {
  return (
    vk === 'container' ||
    vk === 'grid' ||
    vk === 'split_view' ||
    vk === 'scroll' ||
    vk === 'card' ||
    vk === 'modal' ||
    vk === 'drawer' ||
    vk === 'accordion' ||
    vk === 'conditional' ||
    vk === 'tabs' ||
    vk === 'tab_page' ||
    vk === 'dock_layout' ||
    vk === 'dock_pane' ||
    vk === 'nav_rail' ||
    vk === 'command_bar' ||
    vk === 'templated_control'
  );
}

/**
 * Extracts a single clean, normalized `CodegenGraphIR` from any LeanUI `SpecGraph`.
 * Shared by WinUI 3, WPF, Windows Forms, .NET MAUI, MFC, SwiftUI, Qt 6, and GTK 4 generators.
 */
export function buildCodegenGraphIR(graph: SpecGraph): CodegenGraphIR {
  const title = graph.title || 'GeneratedApp';
  const appIdent = sanitizeIdent(title, 'GeneratedApp');
  const appSlug = toKebabSlug(appIdent, 'leanui-app');
  const appSnake = toSnakeCase(appIdent, 'leanui_app');

  const stateNodes = getNodesByKind(graph.nodes, 'state');
  const states: IrStateField[] = stateNodes.map((n) => {
    const rec = n as unknown as Record<string, unknown>;
    const rawName = String(n.name || n.id);
    const ident = sanitizeIdent(rawName, 'stateVal');
    const leanType = (rec.leanType === 'Int' || rec.leanType === 'Bool' || rec.leanType === 'String' ? rec.leanType : 'Nat') as LeanType;
    let initValue: string | number | boolean = leanType === 'Bool' ? false : leanType === 'String' ? '' : 0;
    if (rec.initValue !== undefined && rec.initValue !== null) {
      if (leanType === 'Bool') initValue = Boolean(rec.initValue) && String(rec.initValue) !== 'false';
      else if (leanType === 'Nat') initValue = Math.max(0, Math.floor(Number(rec.initValue) || 0));
      else if (leanType === 'Int') initValue = Math.trunc(Number(rec.initValue) || 0);
      else initValue = String(rec.initValue);
    }
    return {
      id: n.id,
      name: rawName,
      ident,
      pascal: toPascalCase(ident),
      camel: toCamelCase(ident),
      snake: toSnakeCase(ident),
      leanType,
      initValue,
      rawNode: n
    };
  });

  const stateByName = new Map<string, IrStateField>();
  const stateById = new Map<string, IrStateField>();
  for (const s of states) {
    stateByName.set(s.name, s);
    stateByName.set(s.ident, s);
    stateById.set(s.id, s);
  }

  // Synthesize backing Nat count states for Collection nodes so `<col>.length`, `<col>.count(...)`,
  // `push(<col>, ...)`, `clear(<col>)`, and `remove(<col>, ...)` compile & run cleanly across all 26 targets.
  const collectionNodes = getNodesByKind(graph.nodes, 'collection');
  const collectionCountMap = new Map<string, { countField: IrStateField; doneField: IrStateField }>();
  for (const cn of collectionNodes) {
    const rec = cn as unknown as Record<string, unknown>;
    const rawCol = String(cn.name || cn.id);
    const colIdent = sanitizeIdent(rawCol, 'items');
    const rows = Array.isArray(rec.initialRows) ? (rec.initialRows as Array<Record<string, unknown>>) : [];
    const doneInit = rows.filter((r) => Object.values(r || {}).some((v) => v === true)).length;

    const mkSynthetic = (suffix: string, initVal: number): IrStateField => {
      const sName = `${colIdent}${suffix}`;
      const existing = stateByName.get(sName);
      if (existing) return existing;
      const field: IrStateField = {
        id: `${cn.id}_${suffix.toLowerCase()}`,
        name: sName,
        ident: sName,
        pascal: toPascalCase(sName),
        camel: toCamelCase(sName),
        snake: toSnakeCase(sName),
        leanType: 'Nat',
        initValue: initVal,
        rawNode: cn
      };
      states.push(field);
      stateByName.set(field.name, field);
      stateByName.set(field.ident, field);
      return field;
    };
    const countField = mkSynthetic('Count', rows.length);
    const doneField = mkSynthetic('DoneCount', doneInit);
    collectionCountMap.set(rawCol, { countField, doneField });
    collectionCountMap.set(colIdent, { countField, doneField });
  }

  const rewriteCollectionExpr = (rawExpr: string): string => {
    let out = rawExpr;
    for (const [colName, pair] of collectionCountMap.entries()) {
      const esc = colName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(`\\b${esc}\\.length\\b`, 'g'), pair.countField.ident);
      out = out.replace(new RegExp(`\\b${esc}\\.count\\([^)]*\\)`, 'g'), pair.doneField.ident);
      out = out.replace(new RegExp(`\\b${esc}\\.any\\([^)]*\\)`, 'g'), `(${pair.doneField.ident} > 0)`);
      out = out.replace(new RegExp(`\\b${esc}\\.all\\([^)]*\\)`, 'g'), `(${pair.doneField.ident} == ${pair.countField.ident})`);
      out = out.replace(new RegExp(`\\b${esc}\\.(?:sum|avg|minOf|maxOf)\\([^)]*\\)`, 'g'), pair.countField.ident);
    }
    return out;
  };

  const orderedDerived = getDerivedEvaluationOrder(graph).ordered;
  const computeds: IrComputedField[] = orderedDerived
    .filter((n) => n.kind === 'computed' || n.kind === 'predicate')
    .map((n) => {
      const rec = n as unknown as Record<string, unknown>;
      const rawName = String(n.name || n.id);
      const ident = sanitizeIdent(rawName, 'computedVal');
      const leanType = (
        n.kind === 'predicate'
          ? 'Bool'
          : rec.leanType === 'Int' || rec.leanType === 'Bool' || rec.leanType === 'String'
            ? rec.leanType
            : 'Nat'
      ) as LeanType;
      return {
        id: n.id,
        name: rawName,
        ident,
        pascal: toPascalCase(ident),
        camel: toCamelCase(ident),
        snake: toSnakeCase(ident),
        leanType,
        expr: rewriteCollectionExpr(String(rec.expr || (leanType === 'Bool' ? 'true' : leanType === 'String' ? '""' : '0'))),
        rawNode: n
      };
    });

  const computedByName = new Map<string, IrComputedField>();
  const computedById = new Map<string, IrComputedField>();
  for (const c of computeds) {
    computedByName.set(c.name, c);
    computedByName.set(c.ident, c);
    computedById.set(c.id, c);
  }

  const actionNodes = getNodesByKind(graph.nodes, 'action');
  const actions: IrAction[] = actionNodes.map((n) => {
    const rec = n as unknown as Record<string, unknown>;
    const rawName = String(n.name || n.id);
    const ident = sanitizeIdent(rawName, 'action');
    const rawAssign = String(rec.expr || rec.assignments || rec.effect || '');
    let parsed: ReturnType<typeof parseActionAssignments> = [];
    try {
      parsed = parseActionAssignments(rawAssign);
    } catch {
      parsed = [];
    }
    const assignments: IrActionAssignment[] = [];
    for (const a of parsed) {
      const colPair = collectionCountMap.get(a.field) || collectionCountMap.get(sanitizeIdent(a.field, a.field));
      if (colPair) {
        const rhsTrim = a.rhs.trim();
        if (/^push\s*\(/i.test(rhsTrim)) {
          assignments.push({
            targetName: colPair.countField.name,
            targetField: colPair.countField,
            expr: `${colPair.countField.ident} + 1`
          });
        } else if (/^clear\s*\(/i.test(rhsTrim)) {
          assignments.push(
            { targetName: colPair.countField.name, targetField: colPair.countField, expr: '0' },
            { targetName: colPair.doneField.name, targetField: colPair.doneField, expr: '0' }
          );
        } else if (/^(?:remove|pop|delete)\s*\(/i.test(rhsTrim)) {
          assignments.push({
            targetName: colPair.countField.name,
            targetField: colPair.countField,
            expr: `Math.max(0, ${colPair.countField.ident} - 1)`
          });
        }
        continue;
      }
      assignments.push({
        targetName: a.field,
        targetField: stateByName.get(a.field) || stateByName.get(sanitizeIdent(a.field, a.field)),
        expr: rewriteCollectionExpr(a.rhs)
      });
    }
    return {
      id: n.id,
      name: rawName,
      ident,
      pascal: toPascalCase(ident),
      camel: toCamelCase(ident),
      snake: toSnakeCase(ident),
      guardExpr: rewriteCollectionExpr(String(rec.guard || rec.guardExpr || '').trim()),
      assignments,
      rawNode: n
    };
  });

  const actionById = new Map<string, IrAction>();
  for (const a of actions) actionById.set(a.id, a);

  const invNodes = getNodesByKind(graph.nodes, 'invariant');
  const invariants: IrInvariant[] = invNodes.map((n) => {
    const rec = n as unknown as Record<string, unknown>;
    const rawName = String(n.name || n.id);
    return {
      id: n.id,
      name: rawName,
      ident: sanitizeIdent(rawName, 'invariant'),
      expr: rewriteCollectionExpr(String(rec.expr || 'true')),
      rawNode: n
    };
  });

  const allViews: IrViewNode[] = [];
  const visitedViews = new Set<string>();

  const buildView = (vn: GraphNode): IrViewNode => {
    visitedViews.add(vn.id);
    const rec = vn as unknown as Record<string, unknown>;
    const rawName = String(vn.name || vn.id);
    const ident = sanitizeIdent(rawName, 'control');
    const viewKind = classifyViewKind(vn);

    // Resolve incoming value / text / state binding
    let boundState: IrStateField | undefined;
    let boundComputed: IrComputedField | undefined;
    let boundAction: IrAction | undefined;

    for (const port of ['value', 'text', 'checked', 'items', 'source', 'in']) {
      const inEdge = getIncomingEdge(graph.edges, vn.id, port);
      if (inEdge) {
        const eff = resolveEffectiveSource(graph, inEdge.fromNode, inEdge.fromPort);
        const srcId = eff?.id || inEdge.fromNode;
        if (!boundState && stateById.has(srcId)) boundState = stateById.get(srcId);
        if (!boundComputed && computedById.has(srcId)) boundComputed = computedById.get(srcId);
      }
    }

    // Resolve outgoing event -> Action binding
    for (const port of ['onClick', 'onChange', 'onSubmit', 'onToggle', 'event', 'out']) {
      const outEdge = getOutgoingEdge(graph.edges, vn.id, port);
      if (outEdge) {
        const targetNode = getNodeById(graph.nodes, outEdge.toNode);
        if (targetNode && actionById.has(targetNode.id)) {
          boundAction = actionById.get(targetNode.id);
          break;
        }
      }
    }
    // Also check incoming action edge if wired into view
    if (!boundAction && viewKind === 'button') {
      const anyOut = graph.edges.find((e) => e.fromNode === vn.id && actionById.has(e.toNode));
      if (anyOut) boundAction = actionById.get(anyOut.toNode);
    }

    // Resolve disabled predicate expression if wired
    let disabledExpr: string | undefined;
    const disEdge = getIncomingEdge(graph.edges, vn.id, 'disabled');
    if (disEdge) {
      const eff = resolveEffectiveSource(graph, disEdge.fromNode, disEdge.fromPort);
      const srcId = eff?.id || disEdge.fromNode;
      const srcComp = computedById.get(srcId);
      const srcSt = stateById.get(srcId);
      if (srcComp) disabledExpr = srcComp.ident;
      else if (srcSt) disabledExpr = srcSt.ident;
    }

    const rawChildren = getViewChildren(graph, vn.id).filter((ch) => !visitedViews.has(ch.id));
    const children = rawChildren.map((ch) => buildView(ch));

    const label = String(rec.label ?? rec.text ?? rec.title ?? rawName);
    const placeholder = String(rec.placeholder ?? '');
    const layoutDirection =
      rec.layout === 'horizontal' || rec.direction === 'horizontal' || String(vn.kind) === 'row' || String(vn.kind) === 'navbar' || String(vn.kind) === 'command_bar' || String(vn.kind) === 'split_view'
        ? 'horizontal'
        : 'vertical';
    const gap = typeof rec.gap === 'number' ? rec.gap : 10;
    const padding = typeof rec.padding === 'number' ? rec.padding : 16;
    const min = typeof rec.min === 'number' ? rec.min : 0;
    const max = typeof rec.max === 'number' ? rec.max : 100;
    const step = typeof rec.step === 'number' ? rec.step : 1;
    const parseStrList = (raw: unknown, fallback: string[]): string[] =>
      Array.isArray(raw)
        ? raw.map((o) => (typeof o === 'object' && o !== null ? String((o as Record<string, unknown>).label ?? (o as Record<string, unknown>).title ?? (o as Record<string, unknown>).name ?? JSON.stringify(o)) : String(o)))
        : typeof raw === 'string' && raw.trim()
          ? raw.split(',').map((s) => s.trim()).filter(Boolean)
          : fallback;
    const options = parseStrList(rec.options ?? rec.chips, ['Option A', 'Option B']);
    const columns = parseStrList(rec.columns, ['Name', 'Value', 'Status']);
    const items = parseStrList(rec.items ?? rec.links ?? rec.steps ?? rec.crumbs ?? rec.nodes, ['Item 1', 'Item 2', 'Item 3']);
    const tabs = parseStrList(rec.tabs, ['Overview', 'Details']);
    const severity = String(rec.severity ?? rec.variant ?? 'info');
    const code = String(rec.staticCode ?? rec.code ?? rec.snippet ?? '-- verified specification');
    const language = String(rec.language ?? 'lean');
    const unit = String(rec.unit ?? '');
    const trend = String(rec.trend ?? rec.delta ?? '');
    const maxRating = typeof rec.maxRating === 'number' ? rec.maxRating : 5;
    const src = String(rec.src ?? rec.url ?? '');
    const atomTag = String(rec.elementTag ?? rec.tag ?? 'div');
    const chartValues = Array.isArray(rec.values)
      ? (rec.values as unknown[]).map((n) => Number(n) || 0)
      : [24, 48, 36, 62, 54, 78];
    const gridColumns = typeof rec.columns === 'number' ? Math.max(1, rec.columns) : 2;

    const irView: IrViewNode = {
      id: vn.id,
      name: rawName,
      ident,
      pascal: toPascalCase(ident),
      camel: toCamelCase(ident),
      snake: toSnakeCase(ident),
      rawKind: String(vn.kind),
      viewKind,
      label,
      placeholder,
      layoutDirection,
      gap,
      padding,
      min,
      max,
      step,
      options,
      columns,
      items,
      tabs,
      severity,
      code,
      language,
      unit,
      trend,
      maxRating,
      src,
      atomTag,
      chartValues,
      gridColumns,
      boundState,
      boundComputed,
      boundAction,
      disabledExpr,
      children,
      rawNode: vn
    };
    allViews.push(irView);
    return irView;
  };

  const fullSemantics = extractFullGraphSemantics(graph);
  const rootViewNodes = getRootViews(graph);
  const rootViews = rootViewNodes.map((vn) => buildView(vn));

  const mkSynthView = (
    patch: Pick<IrViewNode, 'id' | 'name' | 'ident' | 'pascal' | 'camel' | 'snake' | 'rawKind' | 'viewKind' | 'label' | 'rawNode'> &
      Partial<IrViewNode>
  ): IrViewNode => ({
    placeholder: '',
    layoutDirection: 'vertical',
    gap: 8,
    padding: 8,
    min: 0,
    max: 100,
    step: 1,
    options: [],
    columns: ['Name', 'Value'],
    items: [],
    tabs: [],
    severity: 'info',
    code: '',
    language: 'lean',
    unit: '',
    trend: '',
    maxRating: 5,
    src: '',
    atomTag: 'div',
    chartValues: [24, 48, 36, 62],
    gridColumns: 2,
    children: [],
    ...patch
  });

  // Synthesize clean fallback UI controls if a pure logic/state/domain graph has zero ViewNodes
  if (rootViews.length === 0 && (states.length > 0 || computeds.length > 0 || actions.length > 0 || graph.nodes.length > 0)) {
    const synthChildren: IrViewNode[] = [];
    for (const s of states) {
      const vk: IrViewKind = s.leanType === 'Bool' ? 'toggle' : 'input';
      const v = mkSynthView({
        id: `synth_${s.id}`,
        name: s.name,
        ident: s.ident,
        pascal: s.pascal,
        camel: s.camel,
        snake: s.snake,
        rawKind: vk,
        viewKind: vk,
        label: s.pascal,
        placeholder: s.pascal,
        boundState: s,
        rawNode: s.rawNode
      });
      synthChildren.push(v);
      allViews.push(v);
    }
    for (const c of computeds) {
      const v = mkSynthView({
        id: `synth_${c.id}`,
        name: c.name,
        ident: c.ident,
        pascal: c.pascal,
        camel: c.camel,
        snake: c.snake,
        rawKind: 'text',
        viewKind: 'text',
        label: `${c.pascal}:`,
        boundComputed: c,
        rawNode: c.rawNode
      });
      synthChildren.push(v);
      allViews.push(v);
    }
    for (const a of actions) {
      const v = mkSynthView({
        id: `synth_${a.id}`,
        name: a.name,
        ident: a.ident,
        pascal: a.pascal,
        camel: a.camel,
        snake: a.snake,
        rawKind: 'button',
        viewKind: 'button',
        label: a.pascal,
        boundAction: a,
        rawNode: a.rawNode
      });
      synthChildren.push(v);
      allViews.push(v);
    }
    const rootSynth = mkSynthView({
      id: 'synth_root',
      name: `${appIdent}Container`,
      ident: `${appIdent}Container`,
      pascal: `${appIdent}Container`,
      camel: `${toCamelCase(appIdent)}Container`,
      snake: `${appSnake}_container`,
      rawKind: 'container',
      viewKind: 'container',
      label: title,
      gap: 12,
      padding: 16,
      children: synthChildren,
      rawNode: graph.nodes[0] || ({ id: 'synth_root', kind: 'container', name: title, x: 0, y: 0 } as unknown as GraphNode)
    });
    rootViews.push(rootSynth);
    allViews.unshift(rootSynth);
  }

  const coreKinds = new Set(['state', 'computed', 'predicate', 'action', 'invariant', 'proof_rule', 'view', 'container', 'text', 'heading', 'button', 'input', 'slider', 'toggle', 'select', 'badge', 'progress', 'group', 'reroute']);
  const advancedKinds = Array.from(new Set(graph.nodes.map((n) => String(n.kind)).filter((k) => !coreKinds.has(k))));

  return {
    title,
    appIdent,
    appSlug,
    appSnake,
    states,
    computeds,
    actions,
    invariants,
    rootViews,
    allViews,
    stateByName,
    computedByName,
    actionById,
    fullSemantics,
    summary: {
      totalNodes: graph.nodes.length,
      totalEdges: graph.edges.length,
      stateCount: states.length,
      computedCount: computeds.length,
      actionCount: actions.length,
      invariantCount: invariants.length,
      viewCount: allViews.length,
      atomicCount: fullSemantics.atomicNodeCount,
      activeDomains: fullSemantics.activeDomains,
      advancedKinds
    }
  };
}

/* =========================================================================
 * SHARED EXPRESSION TRANSPILERS (C# · C++ · SWIFT)
 * ========================================================================= */

export function leanTypeToCSharp(t: LeanType): string {
  if (t === 'Bool') return 'bool';
  if (t === 'String') return 'string';
  return 'int';
}

export function leanTypeToCpp(t: LeanType): string {
  if (t === 'Bool') return 'bool';
  if (t === 'String') return 'std::string';
  return 'int';
}

export function leanTypeToSwift(t: LeanType): string {
  if (t === 'Bool') return 'Bool';
  if (t === 'String') return 'String';
  return 'Int';
}

export function formatCSharpLiteral(val: string | number | boolean, t: LeanType): string {
  if (t === 'Bool') return val ? 'true' : 'false';
  if (t === 'String') return quotedCString(String(val));
  if (t === 'Nat') return String(Math.max(0, Math.floor(Number(val) || 0)));
  return String(Math.trunc(Number(val) || 0));
}

export function formatCppLiteral(val: string | number | boolean, t: LeanType): string {
  if (t === 'Bool') return val ? 'true' : 'false';
  if (t === 'String') return `std::string(${quotedCString(String(val))})`;
  if (t === 'Nat') return String(Math.max(0, Math.floor(Number(val) || 0)));
  return String(Math.trunc(Number(val) || 0));
}

export function formatSwiftLiteral(val: string | number | boolean, t: LeanType): string {
  if (t === 'Bool') return val ? 'true' : 'false';
  if (t === 'String') return quotedSwiftString(String(val));
  if (t === 'Nat') return String(Math.max(0, Math.floor(Number(val) || 0)));
  return String(Math.trunc(Number(val) || 0));
}

function astToCSharp(node: ExprAst, ir: CodegenGraphIR, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return quotedCString(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return st.pascal;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return cmp.pascal;
      if (node.name === 'true' || node.name === 'false') return node.name;
      return toPascalCase(sanitizeIdent(node.name));
    }
    case 'member': {
      const obj = astToCSharp(node.object, ir);
      if (node.property === 'length') return `(${obj}?.Length ?? 0)`;
      return `${obj}.${toPascalCase(node.property)}`;
    }
    case 'unary': {
      const a = astToCSharp(node.arg, ir);
      return node.op === '!' ? `!(${a})` : `-(${a})`;
    }
    case 'binary': {
      const l = astToCSharp(node.left, ir);
      const r = astToCSharp(node.right, ir);
      if (node.op === '/') return `((${r}) == 0 ? 0 : (${l}) / (${r}))`;
      if (node.op === '%') return `((${r}) == 0 ? 0 : (${l}) % (${r}))`;
      if (node.op === '**') return `(int)Math.Pow(${l}, ${r})`;
      if (node.op === '=>') return `(!(${l}) || (${r}))`;
      if (node.op === '-' && hint === 'Nat') return `Math.Max(0, (${l}) - (${r}))`;
      if (node.op === '===') return `((${l}) == (${r}))`;
      if (node.op === '!==') return `((${l}) != (${r}))`;
      return `(${l} ${node.op} ${r})`;
    }
    case 'ternary':
      return `((${astToCSharp(node.test, ir)}) ? (${astToCSharp(node.consequent, ir, hint)}) : (${astToCSharp(node.alternate, ir, hint)}))`;
    case 'call': {
      const args = node.args.map((a) => astToCSharp(a, ir));
      if (node.callee.kind === 'ident') {
        const fn = node.callee.name;
        if (fn === 'min') return `Math.Min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'max') return `Math.Max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'abs') return `Math.Abs(${args[0] ?? '0'})`;
        if (fn === 'clamp') return `Math.Min(${args[2] ?? '100'}, Math.Max(${args[1] ?? '0'}, ${args[0] ?? '0'}))`;
        if (fn === 'pow') return `(int)Math.Pow(${args[0] ?? '0'}, ${args[1] ?? '1'})`;
        if (fn === 'implies') return `(!(${args[0] ?? 'true'}) || (${args[1] ?? 'true'}))`;
        if (fn === 'iff') return `((${args[0] ?? 'true'}) == (${args[1] ?? 'true'}))`;
        if (fn === 'xor') return `((${args[0] ?? 'false'}) != (${args[1] ?? 'false'}))`;
        if (fn === 'between') return `((${args[0] ?? '0'}) >= (${args[1] ?? '0'}) && (${args[0] ?? '0'}) <= (${args[2] ?? '0'}))`;
        if (fn === 'len') return `((${args[0] ?? '""'})?.Length ?? 0)`;
        if (fn === 'toString') return `(${args[0] ?? '0'}).ToString()`;
        if (fn === 'trim') return `(${args[0] ?? '""'} ?? "").Trim()`;
        if (fn === 'toLower') return `(${args[0] ?? '""'} ?? "").ToLowerInvariant()`;
        if (fn === 'toUpper') return `(${args[0] ?? '""'} ?? "").ToUpperInvariant()`;
        if (fn === 'contains') return `(${args[0] ?? '""'} ?? "").Contains(${args[1] ?? '""'})`;
        if (fn === 'startsWith') return `(${args[0] ?? '""'} ?? "").StartsWith(${args[1] ?? '""'})`;
        if (fn === 'endsWith') return `(${args[0] ?? '""'} ?? "").EndsWith(${args[1] ?? '""'})`;
      }
      if (node.callee.kind === 'member') {
        const m = node.callee.property;
        if (node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
          if (m === 'min') return `Math.Min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'max') return `Math.Max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'abs') return `Math.Abs(${args[0] ?? '0'})`;
          if (m === 'pow') return `(int)Math.Pow(${args[0] ?? '0'}, ${args[1] ?? '1'})`;
        }
        const target = astToCSharp(node.callee.object, ir);
        if (m === 'trim') return `(${target} ?? "").Trim()`;
        if (m === 'toLowerCase') return `(${target} ?? "").ToLowerInvariant()`;
        if (m === 'toUpperCase') return `(${target} ?? "").ToUpperInvariant()`;
        if (m === 'includes' || m === 'contains') return `(${target} ?? "").Contains(${args[0] ?? '""'})`;
        if (m === 'startsWith') return `(${target} ?? "").StartsWith(${args[0] ?? '""'})`;
        if (m === 'endsWith') return `(${target} ?? "").EndsWith(${args[0] ?? '""'})`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToCSharp(expr: string, ir: CodegenGraphIR, hint?: LeanType): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToCSharp(ast, ir, hint);
    if (hint === 'Nat') return `Math.Max(0, (int)(${out}))`;
    if (hint === 'Int') return `(int)(${out})`;
    return out;
  } catch {
    return hint === 'Bool' ? 'true' : hint === 'String' ? '""' : '0';
  }
}

function astToCpp(node: ExprAst, ir: CodegenGraphIR, opts?: { selfPrefix?: string; hint?: LeanType }): string {
  const pre = opts?.selfPrefix ?? '';
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return `std::string(${quotedCString(String(node.value))})`;
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return `${pre}${st.snake}`;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return `${pre}${cmp.camel}()`;
      if (node.name === 'true' || node.name === 'false') return node.name;
      return toSnakeCase(node.name);
    }
    case 'member': {
      const obj = astToCpp(node.object, ir, opts);
      if (node.property === 'length') return `static_cast<int>(${obj}.size())`;
      return `${obj}.${toSnakeCase(node.property)}`;
    }
    case 'unary': {
      const a = astToCpp(node.arg, ir, opts);
      return node.op === '!' ? `!(${a})` : `-(${a})`;
    }
    case 'binary': {
      const l = astToCpp(node.left, ir, opts);
      const r = astToCpp(node.right, ir, opts);
      if (node.op === '/') return `((${r}) == 0 ? 0 : (${l}) / (${r}))`;
      if (node.op === '%') return `((${r}) == 0 ? 0 : (${l}) % (${r}))`;
      if (node.op === '**') return `static_cast<int>(std::pow(${l}, ${r}))`;
      if (node.op === '=>') return `(!(${l}) || (${r}))`;
      if (node.op === '??') return `(${l})`;
      if (node.op === '-' && opts?.hint === 'Nat') return `std::max(0, (${l}) - (${r}))`;
      if (node.op === '===') return `((${l}) == (${r}))`;
      if (node.op === '!==') return `((${l}) != (${r}))`;
      return `(${l} ${node.op} ${r})`;
    }
    case 'ternary':
      return `((${astToCpp(node.test, ir, opts)}) ? (${astToCpp(node.consequent, ir, opts)}) : (${astToCpp(node.alternate, ir, opts)}))`;
    case 'call': {
      const args = node.args.map((a) => astToCpp(a, ir, opts));
      if (node.callee.kind === 'ident') {
        const fn = node.callee.name;
        if (fn === 'min') return `std::min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'max') return `std::max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'abs') return `std::abs(${args[0] ?? '0'})`;
        if (fn === 'clamp') return `std::min(${args[2] ?? '100'}, std::max(${args[1] ?? '0'}, ${args[0] ?? '0'}))`;
        if (fn === 'implies') return `(!(${args[0] ?? 'true'}) || (${args[1] ?? 'true'}))`;
        if (fn === 'iff') return `((${args[0] ?? 'true'}) == (${args[1] ?? 'true'}))`;
        if (fn === 'xor') return `((${args[0] ?? 'false'}) != (${args[1] ?? 'false'}))`;
        if (fn === 'between') return `((${args[0] ?? '0'}) >= (${args[1] ?? '0'}) && (${args[0] ?? '0'}) <= (${args[2] ?? '0'}))`;
        if (fn === 'len') return `static_cast<int>((${args[0] ?? 'std::string("")'}).size())`;
        if (fn === 'toString') return `std::to_string(${args[0] ?? '0'})`;
        if (fn === 'contains') return `((${args[0] ?? 'std::string("")'}).find(${args[1] ?? 'std::string("")'}) != std::string::npos)`;
      }
      if (node.callee.kind === 'member') {
        const m = node.callee.property;
        if (node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
          if (m === 'min') return `std::min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'max') return `std::max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'abs') return `std::abs(${args[0] ?? '0'})`;
        }
        const target = astToCpp(node.callee.object, ir, opts);
        if (m === 'includes' || m === 'contains') return `((${target}).find(${args[0] ?? 'std::string("")'}) != std::string::npos)`;
        if (m === 'startsWith') return `((${target}).rfind(${args[0] ?? 'std::string("")'}, 0) == 0)`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToCpp(
  expr: string,
  ir: CodegenGraphIR,
  opts?: { selfPrefix?: string; hint?: LeanType }
): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToCpp(ast, ir, opts);
    if (opts?.hint === 'Nat') return `std::max(0, static_cast<int>(${out}))`;
    if (opts?.hint === 'Int') return `static_cast<int>(${out})`;
    return out;
  } catch {
    return opts?.hint === 'Bool' ? 'true' : opts?.hint === 'String' ? 'std::string("")' : '0';
  }
}

function astToSwift(node: ExprAst, ir: CodegenGraphIR, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return quotedSwiftString(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return st.camel;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return cmp.camel;
      if (node.name === 'true' || node.name === 'false') return node.name;
      return toCamelCase(node.name);
    }
    case 'member': {
      const obj = astToSwift(node.object, ir);
      if (node.property === 'length') return `${obj}.count`;
      return `${obj}.${toCamelCase(node.property)}`;
    }
    case 'unary': {
      const a = astToSwift(node.arg, ir);
      return node.op === '!' ? `!(${a})` : `-(${a})`;
    }
    case 'binary': {
      const l = astToSwift(node.left, ir);
      const r = astToSwift(node.right, ir);
      if (node.op === '/') return `((${r}) == 0 ? 0 : (${l}) / (${r}))`;
      if (node.op === '%') return `((${r}) == 0 ? 0 : (${l}) % (${r}))`;
      if (node.op === '=>') return `(!(${l}) || (${r}))`;
      if (node.op === '**') return `Int(pow(Double(${l}), Double(${r})))`;
      if (node.op === '-' && hint === 'Nat') return `max(0, (${l}) - (${r}))`;
      if (node.op === '===') return `((${l}) == (${r}))`;
      if (node.op === '!==') return `((${l}) != (${r}))`;
      return `(${l} ${node.op} ${r})`;
    }
    case 'ternary':
      return `((${astToSwift(node.test, ir)}) ? (${astToSwift(node.consequent, ir, hint)}) : (${astToSwift(node.alternate, ir, hint)}))`;
    case 'call': {
      const args = node.args.map((a) => astToSwift(a, ir));
      if (node.callee.kind === 'ident') {
        const fn = node.callee.name;
        if (fn === 'min') return `min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'max') return `max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'abs') return `abs(${args[0] ?? '0'})`;
        if (fn === 'clamp') return `min(${args[2] ?? '100'}, max(${args[1] ?? '0'}, ${args[0] ?? '0'}))`;
        if (fn === 'implies') return `(!(${args[0] ?? 'true'}) || (${args[1] ?? 'true'}))`;
        if (fn === 'iff') return `((${args[0] ?? 'true'}) == (${args[1] ?? 'true'}))`;
        if (fn === 'xor') return `((${args[0] ?? 'false'}) != (${args[1] ?? 'false'}))`;
        if (fn === 'between') return `((${args[0] ?? '0'}) >= (${args[1] ?? '0'}) && (${args[0] ?? '0'}) <= (${args[2] ?? '0'}))`;
        if (fn === 'len') return `(${args[0] ?? '""'}).count`;
        if (fn === 'toString') return `String(${args[0] ?? '0'})`;
        if (fn === 'trim') return `(${args[0] ?? '""'}).trimmingCharacters(in: .whitespacesAndNewlines)`;
        if (fn === 'toLower') return `(${args[0] ?? '""'}).lowercased()`;
        if (fn === 'toUpper') return `(${args[0] ?? '""'}).uppercased()`;
        if (fn === 'contains') return `(${args[0] ?? '""'}).contains(${args[1] ?? '""'})`;
        if (fn === 'startsWith') return `(${args[0] ?? '""'}).hasPrefix(${args[1] ?? '""'})`;
        if (fn === 'endsWith') return `(${args[0] ?? '""'}).hasSuffix(${args[1] ?? '""'})`;
      }
      if (node.callee.kind === 'member') {
        const m = node.callee.property;
        if (node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
          if (m === 'min') return `min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'max') return `max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'abs') return `abs(${args[0] ?? '0'})`;
        }
        const target = astToSwift(node.callee.object, ir);
        if (m === 'trim') return `${target}.trimmingCharacters(in: .whitespacesAndNewlines)`;
        if (m === 'toLowerCase') return `${target}.lowercased()`;
        if (m === 'toUpperCase') return `${target}.uppercased()`;
        if (m === 'includes' || m === 'contains') return `${target}.contains(${args[0] ?? '""'})`;
        if (m === 'startsWith') return `${target}.hasPrefix(${args[0] ?? '""'})`;
        if (m === 'endsWith') return `${target}.hasSuffix(${args[0] ?? '""'})`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToSwift(expr: string, ir: CodegenGraphIR, hint?: LeanType): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToSwift(ast, ir, hint);
    if (hint === 'Nat') return `max(0, ${out})`;
    return out;
  } catch {
    return hint === 'Bool' ? 'true' : hint === 'String' ? '""' : '0';
  }
}

/* =========================================================================
 * EXTENDED MULTI-LANGUAGE EXPRESSION TRANSPILERS
 * (Kotlin · Java · TypeScript/AS3 · Rust · C · Fortran · COBOL)
 * ========================================================================= */

type TargetExprLang = 'kotlin' | 'java' | 'ts' | 'as3' | 'rust' | 'c' | 'fortran' | 'cobol';

function astToLang(node: ExprAst, ir: CodegenGraphIR, lang: TargetExprLang, selfPrefix: string, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') {
        if (lang === 'fortran') return node.value ? '.true.' : '.false.';
        if (lang === 'c' || lang === 'cobol') return node.value ? '1' : '0';
        return node.value ? 'true' : 'false';
      }
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      if (lang === 'rust') return `String::from(${quotedCString(String(node.value))})`;
      if (lang === 'kotlin') return quotedKotlinString(String(node.value));
      if (lang === 'fortran') return quotedFortranString(String(node.value));
      if (lang === 'cobol') return quotedCobolString(String(node.value));
      return quotedCString(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) {
        if (lang === 'rust') {
          const base = `${selfPrefix}${st.snake}`;
          return st.leanType === 'String' && hint === 'String' ? `${base}.clone()` : base;
        }
        if (lang === 'c' || lang === 'fortran') return `${selfPrefix}${st.snake}`;
        if (lang === 'cobol') return `WS-${st.snake.toUpperCase().replace(/_/g, '-')}`;
        return `${selfPrefix}${st.camel}`;
      }
      const cmp = ir.computedByName.get(node.name);
      if (cmp) {
        if (lang === 'c') return `${cmp.snake}(${selfPrefix.replace(/(->|\.)$/, '') || 'vm'})`;
        if (lang === 'fortran') return `compute_${cmp.snake}(${selfPrefix.replace(/%$/, '') || 'st'})`;
        if (lang === 'rust') return `${selfPrefix}${cmp.snake}()`;
        if (lang === 'cobol') return `WS-${cmp.snake.toUpperCase().replace(/_/g, '-')}`;
        if (lang === 'java') return `${selfPrefix}get${cmp.pascal}()`;
        if (lang === 'as3') return cmp.camel;
        if (lang === 'ts' && selfPrefix === 'state.') return `compute_${cmp.snake}(state)`;
        return `${selfPrefix}${cmp.camel}`;
      }
      if (node.name === 'true' || node.name === 'false') {
        if (lang === 'fortran') return node.name === 'true' ? '.true.' : '.false.';
        if (lang === 'c' || lang === 'cobol') return node.name === 'true' ? '1' : '0';
        return node.name;
      }
      if (lang === 'rust' || lang === 'c' || lang === 'fortran') return toSnakeCase(node.name);
      if (lang === 'cobol') return `WS-${toSnakeCase(node.name).toUpperCase().replace(/_/g, '-')}`;
      return toCamelCase(node.name);
    }
    case 'member': {
      const obj = astToLang(node.object, ir, lang, selfPrefix);
      if (node.property === 'length') {
        if (lang === 'rust') return `(${obj}.len() as i64)`;
        if (lang === 'java') return `${obj}.length()`;
        if (lang === 'fortran') return `len_trim(${obj})`;
        if (lang === 'c') return `(int)strlen(${obj})`;
        return `${obj}.length`;
      }
      return `${obj}.${toCamelCase(node.property)}`;
    }
    case 'unary': {
      const a = astToLang(node.arg, ir, lang, selfPrefix);
      if (node.op === '!') {
        if (lang === 'fortran') return `(.not. (${a}))`;
        if (lang === 'cobol') return `(NOT (${a}))`;
        return `!(${a})`;
      }
      return `-(${a})`;
    }
    case 'binary': {
      const l = astToLang(node.left, ir, lang, selfPrefix);
      const r = astToLang(node.right, ir, lang, selfPrefix);
      const lt = inferAstType(node.left, ir);
      const rt = inferAstType(node.right, ir);
      if (node.op === '=>') {
        if (lang === 'fortran') return `((.not. (${l})) .or. (${r}))`;
        if (lang === 'cobol') return `((NOT (${l})) OR (${r}))`;
        return `(!(${l}) || (${r}))`;
      }
      if (node.op === '**') {
        if (lang === 'fortran') return `((${l}) ** (${r}))`;
        if (lang === 'rust') return `(${l}).pow((${r}).max(0) as u32)`;
        if (lang === 'kotlin') return `Math.pow((${l}).toDouble(), (${r}).toDouble()).toInt()`;
        if (lang === 'java') return `(int)Math.pow(${l}, ${r})`;
        if (lang === 'ts') return `Math.trunc(Math.pow(${l}, ${r}))`;
        if (lang === 'as3') return `int(Math.pow(${l}, ${r}))`;
        if (lang === 'c') return `(${l})`;
      }
      if (node.op === '??') {
        if (lang === 'ts') return `((${l}) ?? (${r}))`;
        if (lang === 'kotlin') return `((${l}) ?: (${r}))`;
        return `(${l})`;
      }
      if (node.op === '/') {
        if (lang === 'fortran') return `merge(0, (${l}) / merge(1, (${r}), (${r}) == 0), (${r}) == 0)`;
        if (lang === 'cobol') return `(${l} / ${r})`;
        if (lang === 'ts') return `((${r}) === 0 ? 0 : Math.trunc((${l}) / (${r})))`;
        if (lang === 'as3') return `((${r}) == 0 ? 0 : int((${l}) / (${r})))`;
        return lang === 'rust'
          ? `(if (${r}) == 0 { 0 } else { (${l}) / (${r}) })`
          : lang === 'kotlin'
            ? `(if ((${r}) == 0) 0 else (${l}) / (${r}))`
            : `((${r}) == 0 ? 0 : (${l}) / (${r}))`;
      }
      if (node.op === '%' && lang !== 'fortran' && lang !== 'cobol') {
        return lang === 'rust'
          ? `(if (${r}) == 0 { 0 } else { (${l}) % (${r}) })`
          : lang === 'kotlin'
            ? `(if ((${r}) == 0) 0 else (${l}) % (${r}))`
            : `((${r}) == 0 ? 0 : (${l}) % (${r}))`;
      }
      if (lang === 'fortran') {
        if (node.op === '+' && (lt === 'String' || rt === 'String')) {
          return `(trim(${l}) // trim(${r}))`;
        }
        if ((node.op === '==' || node.op === '===') && (lt === 'Bool' || rt === 'Bool')) {
          return `((${l}) .eqv. (${r}))`;
        }
        if ((node.op === '!=' || node.op === '!==') && (lt === 'Bool' || rt === 'Bool')) {
          return `((${l}) .neqv. (${r}))`;
        }
        const fOp =
          node.op === '===' || node.op === '==' ? '==' :
          node.op === '!==' || node.op === '!=' ? '/=' :
          node.op === '&&' ? '.and.' :
          node.op === '||' ? '.or.' :
          node.op === '%' ? 'mod' : node.op;
        if (fOp === 'mod') return `mod(${l}, max(1, ${r}))`;
        return `(${l} ${fOp} ${r})`;
      }
      if (lang === 'cobol') {
        const cOp =
          node.op === '===' || node.op === '==' ? '=' :
          node.op === '!==' || node.op === '!=' ? 'NOT =' :
          node.op === '&&' ? 'AND' :
          node.op === '||' ? 'OR' : node.op;
        return `(${l} ${cOp} ${r})`;
      }
      if (lang === 'java' && (lt === 'String' || rt === 'String')) {
        if (node.op === '==' || node.op === '===') return `java.util.Objects.equals(${l}, ${r})`;
        if (node.op === '!=' || node.op === '!==') return `(!java.util.Objects.equals(${l}, ${r}))`;
      }
      if (lang === 'c' && (lt === 'String' || rt === 'String')) {
        if (node.op === '==' || node.op === '===') return `(strcmp(${l}, ${r}) == 0)`;
        if (node.op === '!=' || node.op === '!==') return `(strcmp(${l}, ${r}) != 0)`;
      }
      const op = node.op === '===' ? '==' : node.op === '!==' ? '!=' : node.op;
      if (op === '-' && hint === 'Nat') {
        if (lang === 'kotlin') return `maxOf(0, (${l}) - (${r}))`;
        if (lang === 'java' || lang === 'ts' || lang === 'as3') return `Math.max(0, (${l}) - (${r}))`;
        if (lang === 'rust') return `((${l}) - (${r})).max(0)`;
        if (lang === 'c') return `(((${l}) - (${r})) < 0 ? 0 : ((${l}) - (${r})))`;
      }
      return `(${l} ${op} ${r})`;
    }
    case 'ternary': {
      const t = astToLang(node.test, ir, lang, selfPrefix);
      const c = astToLang(node.consequent, ir, lang, selfPrefix, hint);
      const a = astToLang(node.alternate, ir, lang, selfPrefix, hint);
      if (lang === 'kotlin') return `(if (${t}) (${c}) else (${a}))`;
      if (lang === 'rust') return `(if ${t} { ${c} } else { ${a} })`;
      if (lang === 'fortran') return `merge(${c}, ${a}, ${t})`;
      if (lang === 'cobol') return c;
      return `((${t}) ? (${c}) : (${a}))`;
    }
    case 'call': {
      const args = node.args.map((a) => astToLang(a, ir, lang, selfPrefix));
      const emitMin = (x: string, y: string) =>
        lang === 'kotlin' ? `minOf(${x}, ${y})` :
        lang === 'rust' ? `(${x}).min(${y})` :
        lang === 'fortran' ? `min(${x}, ${y})` :
        lang === 'c' ? `((${x}) < (${y}) ? (${x}) : (${y}))` :
        `Math.min(${x}, ${y})`;
      const emitMax = (x: string, y: string) =>
        lang === 'kotlin' ? `maxOf(${x}, ${y})` :
        lang === 'rust' ? `(${x}).max(${y})` :
        lang === 'fortran' ? `max(${x}, ${y})` :
        lang === 'c' ? `((${x}) > (${y}) ? (${x}) : (${y}))` :
        `Math.max(${x}, ${y})`;
      const emitAbs = (x: string) =>
        lang === 'kotlin' ? `kotlin.math.abs(${x})` :
        lang === 'rust' ? `(${x}).abs()` :
        lang === 'fortran' || lang === 'c' ? `abs(${x})` :
        `Math.abs(${x})`;

      if (node.callee.kind === 'ident') {
        const fn = node.callee.name;
        if (fn === 'min') return emitMin(args[0] ?? '0', args[1] ?? '0');
        if (fn === 'max') return emitMax(args[0] ?? '0', args[1] ?? '0');
        if (fn === 'abs') return emitAbs(args[0] ?? '0');
        if (fn === 'clamp') return emitMin(args[2] ?? '100', emitMax(args[1] ?? '0', args[0] ?? '0'));
        if (fn === 'implies') {
          if (lang === 'fortran') return `((.not. (${args[0] ?? '.true.'})) .or. (${args[1] ?? '.true.'}))`;
          return `(!(${args[0] ?? 'true'}) || (${args[1] ?? 'true'}))`;
        }
        if (fn === 'iff') {
          if (lang === 'fortran') return `((${args[0] ?? '.true.'}) .eqv. (${args[1] ?? '.true.'}))`;
          return `((${args[0] ?? 'true'}) == (${args[1] ?? 'true'}))`;
        }
        if (fn === 'xor') {
          if (lang === 'fortran') return `((${args[0] ?? '.false.'}) .neqv. (${args[1] ?? '.false.'}))`;
          return `((${args[0] ?? 'false'}) != (${args[1] ?? 'false'}))`;
        }
        if (fn === 'between') {
          const andOp = lang === 'fortran' ? '.and.' : '&&';
          return `((${args[0] ?? '0'}) >= (${args[1] ?? '0'}) ${andOp} (${args[0] ?? '0'}) <= (${args[2] ?? '0'}))`;
        }
        if (fn === 'len') {
          if (lang === 'rust') return `((${args[0] ?? '""'}).len() as i64)`;
          if (lang === 'java') return `(${args[0] ?? '""'}).length()`;
          if (lang === 'c') return `(int)strlen(${args[0] ?? '""'})`;
          if (lang === 'fortran') return `len_trim(${args[0] ?? '""'})`;
          return `(${args[0] ?? '""'}).length`;
        }
        if (fn === 'toString') {
          if (lang === 'rust') return `(${args[0] ?? '0'}).to_string()`;
          if (lang === 'java') return `String.valueOf(${args[0] ?? '0'})`;
          if (lang === 'kotlin') return `(${args[0] ?? '0'}).toString()`;
          if (lang === 'ts' || lang === 'as3') return `String(${args[0] ?? '0'})`;
        }
        if (fn === 'trim') {
          if (lang === 'rust') return `(${args[0] ?? '""'}).trim().to_string()`;
          if (lang === 'fortran') return `trim(${args[0] ?? '""'})`;
          return `(${args[0] ?? '""'}).trim()`;
        }
        if (fn === 'toLower') {
          if (lang === 'kotlin') return `(${args[0] ?? '""'}).lowercase()`;
          if (lang === 'rust') return `(${args[0] ?? '""'}).to_lowercase()`;
          return `(${args[0] ?? '""'}).toLowerCase()`;
        }
        if (fn === 'toUpper') {
          if (lang === 'kotlin') return `(${args[0] ?? '""'}).uppercase()`;
          if (lang === 'rust') return `(${args[0] ?? '""'}).to_uppercase()`;
          return `(${args[0] ?? '""'}).toUpperCase()`;
        }
        if (fn === 'contains') {
          if (lang === 'ts') return `(${args[0] ?? '""'}).includes(${args[1] ?? '""'})`;
          if (lang === 'as3') return `((${args[0] ?? '""'}).indexOf(${args[1] ?? '""'}) >= 0)`;
          if (lang === 'c') return `(strstr(${args[0] ?? '""'}, ${args[1] ?? '""'}) != NULL)`;
          return `(${args[0] ?? '""'}).contains(${args[1] ?? '""'})`;
        }
        if (fn === 'startsWith') {
          if (lang === 'rust') return `(${args[0] ?? '""'}).starts_with(${args[1] ?? '""'})`;
          if (lang === 'as3') return `((${args[0] ?? '""'}).indexOf(${args[1] ?? '""'}) == 0)`;
          return `(${args[0] ?? '""'}).startsWith(${args[1] ?? '""'})`;
        }
        if (fn === 'endsWith') {
          if (lang === 'rust') return `(${args[0] ?? '""'}).ends_with(${args[1] ?? '""'})`;
          return `(${args[0] ?? '""'}).endsWith(${args[1] ?? '""'})`;
        }
      }
      if (node.callee.kind === 'member') {
        const m = node.callee.property;
        if (node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
          if (m === 'min') return emitMin(args[0] ?? '0', args[1] ?? '0');
          if (m === 'max') return emitMax(args[0] ?? '0', args[1] ?? '0');
          if (m === 'abs') return emitAbs(args[0] ?? '0');
        }
        const target = astToLang(node.callee.object, ir, lang, selfPrefix);
        if (m === 'trim') {
          if (lang === 'rust') return `(${target}).trim().to_string()`;
          if (lang === 'fortran') return `trim(${target})`;
          if (lang === 'as3') return `(${target}).replace(/^\\s+|\\s+$/g, "")`;
          return `(${target}).trim()`;
        }
        if (m === 'toLowerCase') {
          if (lang === 'kotlin') return `(${target}).lowercase()`;
          if (lang === 'rust') return `(${target}).to_lowercase()`;
          return `(${target}).toLowerCase()`;
        }
        if (m === 'toUpperCase') {
          if (lang === 'kotlin') return `(${target}).uppercase()`;
          if (lang === 'rust') return `(${target}).to_uppercase()`;
          return `(${target}).toUpperCase()`;
        }
        if (m === 'includes' || m === 'contains') {
          if (lang === 'ts') return `(${target}).includes(${args[0] ?? '""'})`;
          if (lang === 'as3') return `((${target}).indexOf(${args[0] ?? '""'}) >= 0)`;
          if (lang === 'c') return `(strstr(${target}, ${args[0] ?? '""'}) != NULL)`;
          return `(${target}).contains(${args[0] ?? '""'})`;
        }
        if (m === 'startsWith') {
          if (lang === 'rust') return `(${target}).starts_with(${args[0] ?? '""'})`;
          if (lang === 'as3') return `((${target}).indexOf(${args[0] ?? '""'}) == 0)`;
          return `(${target}).startsWith(${args[0] ?? '""'})`;
        }
        if (m === 'endsWith') {
          if (lang === 'rust') return `(${target}).ends_with(${args[0] ?? '""'})`;
          return `(${target}).endsWith(${args[0] ?? '""'})`;
        }
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

function transpileExprForLang(
  expr: string,
  ir: CodegenGraphIR,
  lang: TargetExprLang,
  selfPrefix = '',
  hint?: LeanType
): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToLang(ast, ir, lang, selfPrefix, hint);
    if (hint === 'Nat') {
      if (lang === 'kotlin') return `maxOf(0, ${out})`;
      if (lang === 'java' || lang === 'ts' || lang === 'as3') return `Math.max(0, ${out})`;
      if (lang === 'rust') return `(${out}).max(0)`;
      if (lang === 'c') return `((${out}) < 0 ? 0 : (${out}))`;
      if (lang === 'fortran') return `max(0, ${out})`;
    }
    return out;
  } catch {
    if (hint === 'Bool') return lang === 'fortran' ? '.true.' : lang === 'c' || lang === 'cobol' ? '1' : 'true';
    if (hint === 'String') return lang === 'rust' ? 'String::new()' : '""';
    return '0';
  }
}

export const transpileExprToKotlin = (expr: string, ir: CodegenGraphIR, hint?: LeanType, selfPrefix = '') =>
  transpileExprForLang(expr, ir, 'kotlin', selfPrefix, hint);
export const transpileExprToJava = (expr: string, ir: CodegenGraphIR, hint?: LeanType, selfPrefix = '') =>
  transpileExprForLang(expr, ir, 'java', selfPrefix, hint);
export const transpileExprToTs = (expr: string, ir: CodegenGraphIR, hint?: LeanType, selfPrefix = '') =>
  transpileExprForLang(expr, ir, 'ts', selfPrefix, hint);
export const transpileExprToActionScript = (expr: string, ir: CodegenGraphIR, hint?: LeanType, selfPrefix = '') =>
  transpileExprForLang(expr, ir, 'as3', selfPrefix, hint);
export const transpileExprToRust = (expr: string, ir: CodegenGraphIR, hint?: LeanType, selfPrefix = 'self.') =>
  transpileExprForLang(expr, ir, 'rust', selfPrefix, hint);
export const transpileExprToC = (expr: string, ir: CodegenGraphIR, hint?: LeanType, selfPrefix = 'vm->') =>
  transpileExprForLang(expr, ir, 'c', selfPrefix, hint);
export const transpileExprToFortran = (expr: string, ir: CodegenGraphIR, hint?: LeanType, selfPrefix = 'vm%') =>
  transpileExprForLang(expr, ir, 'fortran', selfPrefix, hint);
export const transpileExprToCobol = (expr: string, ir: CodegenGraphIR, hint?: LeanType) =>
  transpileExprForLang(expr, ir, 'cobol', '', hint);

/* =========================================================================
 * VISUAL BASIC (.NET & VB6 CLASSIC) TYPE, LITERAL & EXPRESSION TRANSPILERS
 * ========================================================================= */

export function quotedVbString(value: string): string {
  return `"${String(value ?? '').replace(/"/g, '""').replace(/\r?\n/g, '" & vbCrLf & "')}"`;
}

export function leanTypeToVbNet(t: LeanType): string {
  switch (t) {
    case 'Bool':
      return 'Boolean';
    case 'String':
      return 'String';
    case 'Nat':
    case 'Int':
    default:
      return 'Integer';
  }
}

export function leanTypeToVb6(t: LeanType): string {
  switch (t) {
    case 'Bool':
      return 'Boolean';
    case 'String':
      return 'String';
    case 'Nat':
    case 'Int':
    default:
      return 'Long';
  }
}

export function formatVbLiteral(val: unknown, t: LeanType): string {
  if (t === 'Bool') return val ? 'True' : 'False';
  if (t === 'String') return quotedVbString(String(val ?? ''));
  const n = Math.trunc(Number(val) || 0);
  return String(t === 'Nat' ? Math.max(0, n) : n);
}

function astToVb(
  node: ExprAst,
  ir: CodegenGraphIR,
  dialect: 'vbnet' | 'vb6',
  selfPrefix: string,
  hint?: LeanType
): string {
  const isVbNet = dialect === 'vbnet';
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'True' : 'False';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return quotedVbString(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return `${selfPrefix}${escapeVbIdent(st.pascal)}`;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return `${selfPrefix}${escapeVbIdent(cmp.pascal)}`;
      if (node.name === 'true') return 'True';
      if (node.name === 'false') return 'False';
      return escapeVbIdent(toPascalCase(node.name));
    }
    case 'member': {
      const obj = astToVb(node.object, ir, dialect, selfPrefix);
      if (node.property === 'length') return isVbNet ? `${obj}.Length` : `Len(${obj})`;
      return `${obj}.${escapeVbIdent(toPascalCase(node.property))}`;
    }
    case 'unary': {
      const a = astToVb(node.arg, ir, dialect, selfPrefix);
      return node.op === '!' ? `(Not (${a}))` : `(-(${a}))`;
    }
    case 'binary': {
      const l = astToVb(node.left, ir, dialect, selfPrefix);
      const r = astToVb(node.right, ir, dialect, selfPrefix);
      const lt = inferAstType(node.left, ir);
      const rt = inferAstType(node.right, ir);
      if (node.op === '=>') {
        return isVbNet ? `((Not (${l})) OrElse (${r}))` : `((Not (${l})) Or (${r}))`;
      }
      if (node.op === '**') {
        return isVbNet ? `CInt(Math.Pow(${l}, ${r}))` : `CLng((${l}) ^ (${r}))`;
      }
      if (node.op === '??') return `(${l})`;
      if (node.op === '+' && (hint === 'String' || lt === 'String' || rt === 'String')) {
        const ls = lt === 'String' ? l : `CStr(${l})`;
        const rs = rt === 'String' ? r : `CStr(${r})`;
        return `(${ls} & ${rs})`;
      }
      if (node.op === '/') {
        return isVbNet
          ? `If((${r}) = 0, 0, (${l}) \\ (${r}))`
          : `IIf((${r}) = 0, 0, (${l}) \\ IIf((${r}) = 0, 1, (${r})))`;
      }
      if (node.op === '%') {
        return isVbNet
          ? `If((${r}) = 0, 0, (${l}) Mod (${r}))`
          : `IIf((${r}) = 0, 0, (${l}) Mod IIf((${r}) = 0, 1, (${r})))`;
      }
      if (node.op === '-' && hint === 'Nat') {
        return isVbNet
          ? `Math.Max(0, (${l}) - (${r}))`
          : `IIf((${l}) - (${r}) < 0, 0, (${l}) - (${r}))`;
      }
      const vbOp =
        node.op === '===' || node.op === '==' ? '=' :
        node.op === '!==' || node.op === '!=' ? '<>' :
        node.op === '&&' ? (isVbNet ? 'AndAlso' : 'And') :
        node.op === '||' ? (isVbNet ? 'OrElse' : 'Or') :
        node.op;
      return `(${l} ${vbOp} ${r})`;
    }
    case 'ternary': {
      const t = astToVb(node.test, ir, dialect, selfPrefix);
      const c = astToVb(node.consequent, ir, dialect, selfPrefix, hint);
      const a = astToVb(node.alternate, ir, dialect, selfPrefix, hint);
      return isVbNet ? `If(${t}, ${c}, ${a})` : `IIf(${t}, ${c}, ${a})`;
    }
    case 'call': {
      const args = node.args.map((a) => astToVb(a, ir, dialect, selfPrefix));
      const emitMin = (x: string, y: string) =>
        isVbNet ? `Math.Min(${x}, ${y})` : `IIf((${x}) < (${y}), (${x}), (${y}))`;
      const emitMax = (x: string, y: string) =>
        isVbNet ? `Math.Max(${x}, ${y})` : `IIf((${x}) > (${y}), (${x}), (${y}))`;
      const emitAbs = (x: string) => (isVbNet ? `Math.Abs(${x})` : `Abs(${x})`);
      if (node.callee.kind === 'ident') {
        const fn = node.callee.name;
        if (fn === 'min') return emitMin(args[0] ?? '0', args[1] ?? '0');
        if (fn === 'max') return emitMax(args[0] ?? '0', args[1] ?? '0');
        if (fn === 'abs') return emitAbs(args[0] ?? '0');
        if (fn === 'clamp') return emitMin(args[2] ?? '100', emitMax(args[1] ?? '0', args[0] ?? '0'));
        if (fn === 'implies') return isVbNet ? `((Not (${args[0] ?? 'True'})) OrElse (${args[1] ?? 'True'}))` : `((Not (${args[0] ?? 'True'})) Or (${args[1] ?? 'True'}))`;
        if (fn === 'iff') return `((${args[0] ?? 'True'}) = (${args[1] ?? 'True'}))`;
        if (fn === 'xor') return `((${args[0] ?? 'False'}) Xor (${args[1] ?? 'False'}))`;
        if (fn === 'between') return isVbNet ? `((${args[0] ?? '0'}) >= (${args[1] ?? '0'}) AndAlso (${args[0] ?? '0'}) <= (${args[2] ?? '0'}))` : `((${args[0] ?? '0'}) >= (${args[1] ?? '0'}) And (${args[0] ?? '0'}) <= (${args[2] ?? '0'}))`;
        if (fn === 'len') return isVbNet ? `(${args[0] ?? '""'}).Length` : `Len(${args[0] ?? '""'})`;
        if (fn === 'toString') return `CStr(${args[0] ?? '0'})`;
        if (fn === 'trim') return isVbNet ? `(${args[0] ?? '""'}).Trim()` : `Trim$(${args[0] ?? '""'})`;
        if (fn === 'toLower') return isVbNet ? `(${args[0] ?? '""'}).ToLowerInvariant()` : `LCase$(${args[0] ?? '""'})`;
        if (fn === 'toUpper') return isVbNet ? `(${args[0] ?? '""'}).ToUpperInvariant()` : `UCase$(${args[0] ?? '""'})`;
        if (fn === 'contains') return isVbNet ? `(${args[0] ?? '""'}).Contains(${args[1] ?? '""'})` : `(InStr(1, ${args[0] ?? '""'}, ${args[1] ?? '""'}) > 0)`;
        if (fn === 'startsWith') return isVbNet ? `(${args[0] ?? '""'}).StartsWith(${args[1] ?? '""'})` : `(Left$(${args[0] ?? '""'}, Len(${args[1] ?? '""'})) = (${args[1] ?? '""'}))`;
        if (fn === 'endsWith') return isVbNet ? `(${args[0] ?? '""'}).EndsWith(${args[1] ?? '""'})` : `(Right$(${args[0] ?? '""'}, Len(${args[1] ?? '""'})) = (${args[1] ?? '""'}))`;
      }
      if (node.callee.kind === 'member') {
        const m = node.callee.property;
        if (node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
          if (m === 'min') return emitMin(args[0] ?? '0', args[1] ?? '0');
          if (m === 'max') return emitMax(args[0] ?? '0', args[1] ?? '0');
          if (m === 'abs') return emitAbs(args[0] ?? '0');
        }
        const target = astToVb(node.callee.object, ir, dialect, selfPrefix);
        if (m === 'trim') return isVbNet ? `${target}.Trim()` : `Trim$(${target})`;
        if (m === 'toLowerCase') return isVbNet ? `${target}.ToLowerInvariant()` : `LCase$(${target})`;
        if (m === 'toUpperCase') return isVbNet ? `${target}.ToUpperInvariant()` : `UCase$(${target})`;
        if (m === 'includes' || m === 'contains') {
          return isVbNet ? `${target}.Contains(${args[0] ?? '""'})` : `(InStr(1, ${target}, ${args[0] ?? '""'}) > 0)`;
        }
        if (m === 'startsWith') return isVbNet ? `${target}.StartsWith(${args[0] ?? '""'})` : `(Left$(${target}, Len(${args[0] ?? '""'})) = (${args[0] ?? '""'}))`;
        if (m === 'endsWith') return isVbNet ? `${target}.EndsWith(${args[0] ?? '""'})` : `(Right$(${target}, Len(${args[0] ?? '""'})) = (${args[0] ?? '""'}))`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToVbNet(
  expr: string,
  ir: CodegenGraphIR,
  hint?: LeanType,
  selfPrefix = ''
): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToVb(ast, ir, 'vbnet', selfPrefix, hint);
    if (hint === 'Nat') return `Math.Max(0, ${out})`;
    return out;
  } catch {
    return hint === 'Bool' ? 'True' : hint === 'String' ? '""' : '0';
  }
}

export function transpileExprToVb6(
  expr: string,
  ir: CodegenGraphIR,
  hint?: LeanType,
  selfPrefix = ''
): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToVb(ast, ir, 'vb6', selfPrefix, hint);
    if (hint === 'Nat') return `IIf((${out}) < 0, 0, (${out}))`;
    return out;
  } catch {
    return hint === 'Bool' ? 'True' : hint === 'String' ? '""' : '0';
  }
}

/* =========================================================================
 * OSPREY (LLVM FUNCTIONAL · ALGEBRAIC EFFECTS) TYPE & EXPRESSION TRANSPILER
 * ========================================================================= */

export function leanTypeToOsprey(t: LeanType): string {
  switch (t) {
    case 'Bool':
      return 'bool';
    case 'String':
      return 'string';
    case 'Nat':
    case 'Int':
    default:
      return 'int';
  }
}

export function formatOspreyLiteral(val: unknown, t: LeanType): string {
  if (t === 'Bool') return val ? 'true' : 'false';
  if (t === 'String') return quotedCString(String(val ?? ''));
  const n = Math.trunc(Number(val) || 0);
  return String(t === 'Nat' ? Math.max(0, n) : n);
}

function astToOsprey(node: ExprAst, ir: CodegenGraphIR, selfPrefix: string, hint?: LeanType): string {
  const stateArg = selfPrefix.replace(/\.$/, '') || 'state';
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return quotedCString(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return `${selfPrefix}${st.camel}`;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return `${cmp.camel}(${stateArg})`;
      if (node.name === 'true' || node.name === 'false') return node.name;
      return toCamelCase(node.name);
    }
    case 'member': {
      const obj = astToOsprey(node.object, ir, selfPrefix);
      if (node.property === 'length') return `length(${obj})`;
      return `${obj}.${toCamelCase(node.property)}`;
    }
    case 'unary': {
      const a = astToOsprey(node.arg, ir, selfPrefix);
      return node.op === '!' ? `(!(${a}))` : `(-(${a}))`;
    }
    case 'binary': {
      const l = astToOsprey(node.left, ir, selfPrefix);
      const r = astToOsprey(node.right, ir, selfPrefix);
      if (node.op === '=>') return `(!(${l}) || (${r}))`;
      if (node.op === '/') return `(if (${r}) == 0 then 0 else (${l}) / (${r}))`;
      if (node.op === '%') return `(if (${r}) == 0 then 0 else (${l}) % (${r}))`;
      if (node.op === '-' && hint === 'Nat') return `clampNat((${l}) - (${r}))`;
      const op = node.op === '===' ? '==' : node.op === '!==' ? '!=' : node.op;
      return `(${l} ${op} ${r})`;
    }
    case 'ternary': {
      const t = astToOsprey(node.test, ir, selfPrefix);
      const c = astToOsprey(node.consequent, ir, selfPrefix, hint);
      const a = astToOsprey(node.alternate, ir, selfPrefix, hint);
      return `(if ${t} then ${c} else ${a})`;
    }
    case 'call': {
      const args = node.args.map((a) => astToOsprey(a, ir, selfPrefix));
      if (node.callee.kind === 'ident') {
        const fn = node.callee.name;
        if (fn === 'min') return `minInt(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'max') return `maxInt(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'abs') return `absInt(${args[0] ?? '0'})`;
        if (fn === 'clamp') return `minInt(${args[2] ?? '100'}, maxInt(${args[1] ?? '0'}, ${args[0] ?? '0'}))`;
        if (fn === 'implies') return `(!(${args[0] ?? 'true'}) || (${args[1] ?? 'true'}))`;
        if (fn === 'iff') return `((${args[0] ?? 'true'}) == (${args[1] ?? 'true'}))`;
        if (fn === 'xor') return `((${args[0] ?? 'false'}) != (${args[1] ?? 'false'}))`;
        if (fn === 'between') return `((${args[0] ?? '0'}) >= (${args[1] ?? '0'}) && (${args[0] ?? '0'}) <= (${args[2] ?? '0'}))`;
        if (fn === 'len') return `length(${args[0] ?? '""'})`;
      }
      if (node.callee.kind === 'member' && node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
        const m = node.callee.property;
        if (m === 'min') return `minInt(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (m === 'max') return `maxInt(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (m === 'abs') return `absInt(${args[0] ?? '0'})`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToOsprey(
  expr: string,
  ir: CodegenGraphIR,
  hint?: LeanType,
  selfPrefix = 'state.'
): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToOsprey(ast, ir, selfPrefix, hint);
    if (hint === 'Nat') return `clampNat(${out})`;
    return out;
  } catch {
    return hint === 'Bool' ? 'true' : hint === 'String' ? '""' : '0';
  }
}

/* =========================================================================
 * GO (BUBBLE TEA TUI) & PYTHON (TEXTUAL TUI) TYPE & EXPRESSION TRANSPILERS
 * ========================================================================= */

export function leanTypeToGo(t: LeanType): string {
  switch (t) {
    case 'Bool':
      return 'bool';
    case 'String':
      return 'string';
    case 'Nat':
    case 'Int':
    default:
      return 'int';
  }
}

export function formatGoLiteral(val: unknown, t: LeanType): string {
  if (t === 'Bool') return val ? 'true' : 'false';
  if (t === 'String') return quotedCString(String(val ?? ''));
  const n = Math.trunc(Number(val) || 0);
  return String(t === 'Nat' ? Math.max(0, n) : n);
}

function astToGo(node: ExprAst, ir: CodegenGraphIR, selfPrefix: string, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return quotedCString(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return `${selfPrefix}${st.pascal}`;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return `${selfPrefix}${cmp.pascal}()`;
      if (node.name === 'true' || node.name === 'false') return node.name;
      return toPascalCase(node.name);
    }
    case 'member': {
      const obj = astToGo(node.object, ir, selfPrefix);
      if (node.property === 'length') return `len(${obj})`;
      return `${obj}.${toPascalCase(node.property)}`;
    }
    case 'unary': {
      const a = astToGo(node.arg, ir, selfPrefix);
      return node.op === '!' ? `!(${a})` : `-(${a})`;
    }
    case 'binary': {
      const l = astToGo(node.left, ir, selfPrefix);
      const r = astToGo(node.right, ir, selfPrefix);
      if (node.op === '=>') return `(!(${l}) || (${r}))`;
      if (node.op === '/') return `safeDiv(${l}, ${r})`;
      if (node.op === '%') return `safeMod(${l}, ${r})`;
      if (node.op === '-' && hint === 'Nat') return `clampNat((${l}) - (${r}))`;
      const op = node.op === '===' ? '==' : node.op === '!==' ? '!=' : node.op;
      return `(${l} ${op} ${r})`;
    }
    case 'ternary': {
      const t = astToGo(node.test, ir, selfPrefix);
      const c = astToGo(node.consequent, ir, selfPrefix, hint);
      const a = astToGo(node.alternate, ir, selfPrefix, hint);
      if (hint === 'String') return `ternaryStr(${t}, ${c}, ${a})`;
      if (hint === 'Bool') return `ternaryBool(${t}, ${c}, ${a})`;
      return `ternaryInt(${t}, ${c}, ${a})`;
    }
    case 'call': {
      const args = node.args.map((a) => astToGo(a, ir, selfPrefix));
      if (node.callee.kind === 'ident') {
        const fn = node.callee.name;
        if (fn === 'min') return `min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'max') return `max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'abs') return `absInt(${args[0] ?? '0'})`;
        if (fn === 'clamp') return `min(${args[2] ?? '100'}, max(${args[1] ?? '0'}, ${args[0] ?? '0'}))`;
        if (fn === 'implies') return `(!(${args[0] ?? 'true'}) || (${args[1] ?? 'true'}))`;
        if (fn === 'iff') return `((${args[0] ?? 'true'}) == (${args[1] ?? 'true'}))`;
        if (fn === 'xor') return `((${args[0] ?? 'false'}) != (${args[1] ?? 'false'}))`;
        if (fn === 'between') return `((${args[0] ?? '0'}) >= (${args[1] ?? '0'}) && (${args[0] ?? '0'}) <= (${args[2] ?? '0'}))`;
        if (fn === 'len') return `len(${args[0] ?? '""'})`;
      }
      if (node.callee.kind === 'member' && node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
        const m = node.callee.property;
        if (m === 'min') return `min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (m === 'max') return `max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (m === 'abs') return `absInt(${args[0] ?? '0'})`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToGo(
  expr: string,
  ir: CodegenGraphIR,
  hint?: LeanType,
  selfPrefix = 'm.'
): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToGo(ast, ir, selfPrefix, hint);
    if (hint === 'Nat') return `clampNat(${out})`;
    return out;
  } catch {
    return hint === 'Bool' ? 'true' : hint === 'String' ? '""' : '0';
  }
}

export function leanTypeToPython(t: LeanType): string {
  switch (t) {
    case 'Bool':
      return 'bool';
    case 'String':
      return 'str';
    case 'Nat':
    case 'Int':
    default:
      return 'int';
  }
}

export function formatPythonLiteral(val: unknown, t: LeanType): string {
  if (t === 'Bool') return val ? 'True' : 'False';
  if (t === 'String') return JSON.stringify(String(val ?? ''));
  const n = Math.trunc(Number(val) || 0);
  return String(t === 'Nat' ? Math.max(0, n) : n);
}

function astToPython(node: ExprAst, ir: CodegenGraphIR, selfPrefix: string, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'True' : 'False';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return JSON.stringify(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return `${selfPrefix}${st.snake}`;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return `${selfPrefix}${cmp.snake}`;
      if (node.name === 'true') return 'True';
      if (node.name === 'false') return 'False';
      return toSnakeCase(node.name);
    }
    case 'member': {
      const obj = astToPython(node.object, ir, selfPrefix);
      if (node.property === 'length') return `len(${obj})`;
      return `${obj}.${toSnakeCase(node.property)}`;
    }
    case 'unary': {
      const a = astToPython(node.arg, ir, selfPrefix);
      return node.op === '!' ? `(not (${a}))` : `(-(${a}))`;
    }
    case 'binary': {
      const l = astToPython(node.left, ir, selfPrefix);
      const r = astToPython(node.right, ir, selfPrefix);
      if (node.op === '=>') return `((not (${l})) or (${r}))`;
      if (node.op === '/') return `(0 if (${r}) == 0 else int((${l}) // (${r})))`;
      if (node.op === '%') return `(0 if (${r}) == 0 else (${l}) % (${r}))`;
      if (node.op === '-' && hint === 'Nat') return `max(0, (${l}) - (${r}))`;
      const op =
        node.op === '===' ? '==' :
        node.op === '!==' ? '!=' :
        node.op === '&&' ? 'and' :
        node.op === '||' ? 'or' :
        node.op;
      return `(${l} ${op} ${r})`;
    }
    case 'ternary': {
      const t = astToPython(node.test, ir, selfPrefix);
      const c = astToPython(node.consequent, ir, selfPrefix, hint);
      const a = astToPython(node.alternate, ir, selfPrefix, hint);
      return `((${c}) if (${t}) else (${a}))`;
    }
    case 'call': {
      const args = node.args.map((a) => astToPython(a, ir, selfPrefix));
      if (node.callee.kind === 'ident') {
        const fn = node.callee.name;
        if (fn === 'min') return `min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'max') return `max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'abs') return `abs(${args[0] ?? '0'})`;
        if (fn === 'clamp') return `min(${args[2] ?? '100'}, max(${args[1] ?? '0'}, ${args[0] ?? '0'}))`;
        if (fn === 'implies') return `((not (${args[0] ?? 'True'})) or (${args[1] ?? 'True'}))`;
        if (fn === 'iff') return `((${args[0] ?? 'True'}) == (${args[1] ?? 'True'}))`;
        if (fn === 'xor') return `(bool(${args[0] ?? 'False'}) != bool(${args[1] ?? 'False'}))`;
        if (fn === 'between') return `((${args[0] ?? '0'}) >= (${args[1] ?? '0'}) and (${args[0] ?? '0'}) <= (${args[2] ?? '0'}))`;
        if (fn === 'len') return `len(${args[0] ?? '""'})`;
        if (fn === 'toString') return `str(${args[0] ?? '0'})`;
        if (fn === 'trim') return `(${args[0] ?? '""'}).strip()`;
        if (fn === 'toLower') return `(${args[0] ?? '""'}).lower()`;
        if (fn === 'toUpper') return `(${args[0] ?? '""'}).upper()`;
        if (fn === 'contains') return `((${args[1] ?? '""'}) in (${args[0] ?? '""'}))`;
        if (fn === 'startsWith') return `(${args[0] ?? '""'}).startswith(${args[1] ?? '""'})`;
        if (fn === 'endsWith') return `(${args[0] ?? '""'}).endswith(${args[1] ?? '""'})`;
      }
      if (node.callee.kind === 'member') {
        const m = node.callee.property;
        if (node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
          if (m === 'min') return `min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'max') return `max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'abs') return `abs(${args[0] ?? '0'})`;
        }
        const target = astToPython(node.callee.object, ir, selfPrefix);
        if (m === 'trim') return `(${target}).strip()`;
        if (m === 'toLowerCase') return `(${target}).lower()`;
        if (m === 'toUpperCase') return `(${target}).upper()`;
        if (m === 'includes' || m === 'contains') return `((${args[0] ?? '""'}) in (${target}))`;
        if (m === 'startsWith') return `(${target}).startswith(${args[0] ?? '""'})`;
        if (m === 'endsWith') return `(${target}).endswith(${args[0] ?? '""'})`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToPython(
  expr: string,
  ir: CodegenGraphIR,
  hint?: LeanType,
  selfPrefix = 'self.'
): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToPython(ast, ir, selfPrefix, hint);
    if (hint === 'Nat') return `max(0, int(${out}))`;
    return out;
  } catch {
    return hint === 'Bool' ? 'True' : hint === 'String' ? '""' : '0';
  }
}

/* =========================================================================
 * DART 3 / FLUTTER TYPE, LITERAL & EXPRESSION TRANSPILERS
 * ========================================================================= */

export function quotedDartString(value: string): string {
  return `'${String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\$/g, '\\$')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')}'`;
}

export function leanTypeToDart(t: LeanType): string {
  switch (t) {
    case 'Bool':
      return 'bool';
    case 'String':
      return 'String';
    case 'Nat':
    case 'Int':
    default:
      return 'int';
  }
}

export function formatDartLiteral(val: unknown, t: LeanType): string {
  if (t === 'Bool') return val ? 'true' : 'false';
  if (t === 'String') return quotedDartString(String(val ?? ''));
  const n = Math.trunc(Number(val) || 0);
  return String(t === 'Nat' ? Math.max(0, n) : n);
}

function astToDart(node: ExprAst, ir: CodegenGraphIR, selfPrefix: string, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return quotedDartString(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return `${selfPrefix}${st.camel}`;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return `${selfPrefix}${cmp.camel}`;
      if (node.name === 'true' || node.name === 'false') return node.name;
      return toCamelCase(node.name);
    }
    case 'member': {
      const obj = astToDart(node.object, ir, selfPrefix);
      if (node.property === 'length') return `${obj}.length`;
      return `${obj}.${toCamelCase(node.property)}`;
    }
    case 'unary': {
      const a = astToDart(node.arg, ir, selfPrefix);
      return node.op === '!' ? `!(${a})` : `-(${a})`;
    }
    case 'binary': {
      const l = astToDart(node.left, ir, selfPrefix);
      const r = astToDart(node.right, ir, selfPrefix);
      if (node.op === '=>') return `(!(${l}) || (${r}))`;
      if (node.op === '**') return `math.pow(${l}, ${r}).toInt()`;
      if (node.op === '/') return `((${r}) == 0 ? 0 : ((${l}) ~/ (${r})))`;
      if (node.op === '%') return `((${r}) == 0 ? 0 : ((${l}) % (${r})))`;
      if (node.op === '-' && hint === 'Nat') return `math.max(0, (${l}) - (${r}))`;
      const op = node.op === '===' ? '==' : node.op === '!==' ? '!=' : node.op;
      return `(${l} ${op} ${r})`;
    }
    case 'ternary': {
      const t = astToDart(node.test, ir, selfPrefix);
      const c = astToDart(node.consequent, ir, selfPrefix, hint);
      const a = astToDart(node.alternate, ir, selfPrefix, hint);
      return `((${t}) ? (${c}) : (${a}))`;
    }
    case 'call': {
      const args = node.args.map((a) => astToDart(a, ir, selfPrefix));
      if (node.callee.kind === 'ident') {
        const fn = node.callee.name;
        if (fn === 'min') return `math.min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'max') return `math.max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'abs') return `(${args[0] ?? '0'}).abs()`;
        if (fn === 'clamp') return `math.min(${args[2] ?? '100'}, math.max(${args[1] ?? '0'}, ${args[0] ?? '0'}))`;
        if (fn === 'implies') return `(!(${args[0] ?? 'true'}) || (${args[1] ?? 'true'}))`;
        if (fn === 'iff') return `((${args[0] ?? 'true'}) == (${args[1] ?? 'true'}))`;
        if (fn === 'xor') return `((${args[0] ?? 'false'}) != (${args[1] ?? 'false'}))`;
        if (fn === 'between') return `((${args[0] ?? '0'}) >= (${args[1] ?? '0'}) && (${args[0] ?? '0'}) <= (${args[2] ?? '0'}))`;
        if (fn === 'len') return `(${args[0] ?? "''"}).length`;
        if (fn === 'toString') return `(${args[0] ?? '0'}).toString()`;
        if (fn === 'trim') return `(${args[0] ?? "''"}).trim()`;
        if (fn === 'toLower') return `(${args[0] ?? "''"}).toLowerCase()`;
        if (fn === 'toUpper') return `(${args[0] ?? "''"}).toUpperCase()`;
        if (fn === 'contains') return `(${args[0] ?? "''"}).contains(${args[1] ?? "''"})`;
        if (fn === 'startsWith') return `(${args[0] ?? "''"}).startsWith(${args[1] ?? "''"})`;
        if (fn === 'endsWith') return `(${args[0] ?? "''"}).endsWith(${args[1] ?? "''"})`;
      }
      if (node.callee.kind === 'member') {
        const m = node.callee.property;
        if (node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
          if (m === 'min') return `math.min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'max') return `math.max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'abs') return `(${args[0] ?? '0'}).abs()`;
        }
        const target = astToDart(node.callee.object, ir, selfPrefix);
        if (m === 'trim') return `(${target}).trim()`;
        if (m === 'toLowerCase') return `(${target}).toLowerCase()`;
        if (m === 'toUpperCase') return `(${target}).toUpperCase()`;
        if (m === 'includes' || m === 'contains') return `(${target}).contains(${args[0] ?? "''"})`;
        if (m === 'startsWith') return `(${target}).startsWith(${args[0] ?? "''"})`;
        if (m === 'endsWith') return `(${target}).endsWith(${args[0] ?? "''"})`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToDart(
  expr: string,
  ir: CodegenGraphIR,
  hint?: LeanType,
  selfPrefix = ''
): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToDart(ast, ir, selfPrefix, hint);
    if (hint === 'Nat') return `math.max(0, ${out})`;
    return out;
  } catch {
    return hint === 'Bool' ? 'true' : hint === 'String' ? "''" : '0';
  }
}

/* =========================================================================
 * OBJECT PASCAL / DELPHI (VCL · FMX · LCL) TYPE, LITERAL & EXPR TRANSPILERS
 * ========================================================================= */

export function quotedPascalString(value: string): string {
  return `'${String(value ?? '')
    .replace(/'/g, "''")
    .replace(/\r?\n/g, "' + sLineBreak + '")}'`;
}

export function leanTypeToPascal(t: LeanType): string {
  switch (t) {
    case 'Bool':
      return 'Boolean';
    case 'String':
      return 'string';
    case 'Nat':
    case 'Int':
    default:
      return 'Integer';
  }
}

export function formatPascalLiteral(val: unknown, t: LeanType): string {
  if (t === 'Bool') return val ? 'True' : 'False';
  if (t === 'String') return quotedPascalString(String(val ?? ''));
  const n = Math.trunc(Number(val) || 0);
  return String(t === 'Nat' ? Math.max(0, n) : n);
}

function astToPascal(node: ExprAst, ir: CodegenGraphIR, selfPrefix: string, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'True' : 'False';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return quotedPascalString(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return `${selfPrefix}${st.pascal}`;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return `${selfPrefix}${cmp.pascal}`;
      if (node.name === 'true') return 'True';
      if (node.name === 'false') return 'False';
      return toPascalCase(node.name);
    }
    case 'member': {
      const obj = astToPascal(node.object, ir, selfPrefix);
      if (node.property === 'length') return `Length(${obj})`;
      return `${obj}.${toPascalCase(node.property)}`;
    }
    case 'unary': {
      const a = astToPascal(node.arg, ir, selfPrefix);
      return node.op === '!' ? `(not (${a}))` : `(-(${a}))`;
    }
    case 'binary': {
      const l = astToPascal(node.left, ir, selfPrefix);
      const r = astToPascal(node.right, ir, selfPrefix);
      if (node.op === '=>') return `((not (${l})) or (${r}))`;
      if (node.op === '/') return `SafeDiv(${l}, ${r})`;
      if (node.op === '%') return `SafeMod(${l}, ${r})`;
      if (node.op === '-' && hint === 'Nat') return `Max(0, (${l}) - (${r}))`;
      const op =
        node.op === '===' || node.op === '=='
          ? '='
          : node.op === '!==' || node.op === '!='
            ? '<>'
            : node.op === '&&'
              ? 'and'
              : node.op === '||'
                ? 'or'
                : node.op;
      return `((${l}) ${op} (${r}))`;
    }
    case 'ternary': {
      const t = astToPascal(node.test, ir, selfPrefix);
      const c = astToPascal(node.consequent, ir, selfPrefix, hint);
      const a = astToPascal(node.alternate, ir, selfPrefix, hint);
      if (hint === 'Bool' || inferAstType(node.consequent, ir) === 'Bool') {
        return `(((${t}) and (${c})) or ((not (${t})) and (${a})))`;
      }
      return `IfThen(${t}, ${c}, ${a})`;
    }
    case 'call': {
      const args = node.args.map((a) => astToPascal(a, ir, selfPrefix));
      if (node.callee.kind === 'ident') {
        const fn = node.callee.name;
        if (fn === 'min') return `Min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'max') return `Max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'abs') return `Abs(${args[0] ?? '0'})`;
        if (fn === 'clamp') return `Min(${args[2] ?? '100'}, Max(${args[1] ?? '0'}, ${args[0] ?? '0'}))`;
        if (fn === 'implies') return `((not (${args[0] ?? 'True'})) or (${args[1] ?? 'True'}))`;
        if (fn === 'iff') return `((${args[0] ?? 'True'}) = (${args[1] ?? 'True'}))`;
        if (fn === 'xor') return `((${args[0] ?? 'False'}) xor (${args[1] ?? 'False'}))`;
        if (fn === 'between') return `(((${args[0] ?? '0'}) >= (${args[1] ?? '0'})) and ((${args[0] ?? '0'}) <= (${args[2] ?? '0'})))`;
        if (fn === 'len') return `Length(${args[0] ?? "''"})`;
        if (fn === 'toString') return `IntToStr(${args[0] ?? '0'})`;
        if (fn === 'trim') return `Trim(${args[0] ?? "''"})`;
        if (fn === 'toLower') return `LowerCase(${args[0] ?? "''"})`;
        if (fn === 'toUpper') return `UpperCase(${args[0] ?? "''"})`;
        if (fn === 'contains') return `(Pos(${args[1] ?? "''"}, ${args[0] ?? "''"}) > 0)`;
      }
      if (node.callee.kind === 'member') {
        const m = node.callee.property;
        if (node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
          if (m === 'min') return `Min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'max') return `Max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'abs') return `Abs(${args[0] ?? '0'})`;
        }
        const target = astToPascal(node.callee.object, ir, selfPrefix);
        if (m === 'trim') return `Trim(${target})`;
        if (m === 'toLowerCase') return `LowerCase(${target})`;
        if (m === 'toUpperCase') return `UpperCase(${target})`;
        if (m === 'includes' || m === 'contains') return `(Pos(${args[0] ?? "''"}, ${target}) > 0)`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToPascal(
  expr: string,
  ir: CodegenGraphIR,
  hint?: LeanType,
  selfPrefix = ''
): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToPascal(ast, ir, selfPrefix, hint);
    if (hint === 'Nat') return `Max(0, ${out})`;
    return out;
  } catch {
    return hint === 'Bool' ? 'True' : hint === 'String' ? "''" : '0';
  }
}

/* =========================================================================
 * TCL / TK (8.6 & 9.0) LITERAL & EXPR TRANSPILERS
 * ========================================================================= */

export function quotedTclString(value: string): string {
  return `"${String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\$/g, '\\$')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')}"`;
}

export function formatTclLiteral(val: unknown, t: LeanType): string {
  if (t === 'Bool') return val ? '1' : '0';
  if (t === 'String') return quotedTclString(String(val ?? ''));
  const n = Math.trunc(Number(val) || 0);
  return String(t === 'Nat' ? Math.max(0, n) : n);
}

function astToTcl(node: ExprAst, ir: CodegenGraphIR, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? '1' : '0';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return quotedTclString(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return `$state(${st.camel})`;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return `[compute_${cmp.snake}]`;
      if (node.name === 'true') return '1';
      if (node.name === 'false') return '0';
      return `$state(${toCamelCase(node.name)})`;
    }
    case 'member': {
      const obj = astToTcl(node.object, ir);
      if (node.property === 'length') return `[string length ${obj}]`;
      return obj;
    }
    case 'unary': {
      const a = astToTcl(node.arg, ir);
      return node.op === '!' ? `(!(${a}))` : `(-(${a}))`;
    }
    case 'binary': {
      const l = astToTcl(node.left, ir);
      const r = astToTcl(node.right, ir);
      const lt = inferAstType(node.left, ir);
      const rt = inferAstType(node.right, ir);
      const isStr = lt === 'String' || rt === 'String';
      if (node.op === '=>') return `(!(${l}) || (${r}))`;
      if (node.op === '+' && (hint === 'String' || isStr)) {
        return `[join [list ${l} ${r}] ""]`;
      }
      if (node.op === '/') return `((${r}) == 0 ? 0 : int((${l}) / (${r})))`;
      if (node.op === '%') return `((${r}) == 0 ? 0 : ((${l}) % (${r})))`;
      if (node.op === '-' && hint === 'Nat') return `max(0, (${l}) - (${r}))`;
      const op =
        node.op === '===' || node.op === '=='
          ? isStr
            ? 'eq'
            : '=='
          : node.op === '!==' || node.op === '!='
            ? isStr
              ? 'ne'
              : '!='
            : node.op;
      return `((${l}) ${op} (${r}))`;
    }
    case 'ternary': {
      const t = astToTcl(node.test, ir);
      const c = astToTcl(node.consequent, ir, hint);
      const a = astToTcl(node.alternate, ir, hint);
      return `((${t}) ? (${c}) : (${a}))`;
    }
    case 'call': {
      const args = node.args.map((a) => astToTcl(a, ir));
      if (node.callee.kind === 'ident') {
        const fn = node.callee.name;
        if (fn === 'min') return `min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'max') return `max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (fn === 'abs') return `abs(${args[0] ?? '0'})`;
        if (fn === 'clamp') return `min(${args[2] ?? '100'}, max(${args[1] ?? '0'}, ${args[0] ?? '0'}))`;
        if (fn === 'implies') return `(!(${args[0] ?? '1'}) || (${args[1] ?? '1'}))`;
        if (fn === 'iff') return `((${args[0] ?? '1'}) == (${args[1] ?? '1'}))`;
        if (fn === 'xor') return `((${args[0] ?? '0'}) != (${args[1] ?? '0'}))`;
        if (fn === 'between') return `((${args[0] ?? '0'}) >= (${args[1] ?? '0'}) && (${args[0] ?? '0'}) <= (${args[2] ?? '0'}))`;
        if (fn === 'len') return `[string length ${args[0] ?? '""'}]`;
        if (fn === 'trim') return `[string trim ${args[0] ?? '""'}]`;
        if (fn === 'toLower') return `[string tolower ${args[0] ?? '""'}]`;
        if (fn === 'toUpper') return `[string toupper ${args[0] ?? '""'}]`;
        if (fn === 'contains') return `([string first ${args[1] ?? '""'} ${args[0] ?? '""'}] >= 0)`;
      }
      if (node.callee.kind === 'member') {
        const m = node.callee.property;
        if (node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
          if (m === 'min') return `min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'max') return `max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'abs') return `abs(${args[0] ?? '0'})`;
        }
        const target = astToTcl(node.callee.object, ir);
        if (m === 'trim') return `[string trim ${target}]`;
        if (m === 'toLowerCase') return `[string tolower ${target}]`;
        if (m === 'toUpperCase') return `[string toupper ${target}]`;
        if (m === 'includes' || m === 'contains') return `([string first ${args[0] ?? '""'} ${target}] >= 0)`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToTcl(expr: string, ir: CodegenGraphIR, hint?: LeanType): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToTcl(ast, ir, hint);
    if (hint === 'Nat') return `max(0, int(${out}))`;
    return out;
  } catch {
    return hint === 'Bool' ? '1' : hint === 'String' ? '""' : '0';
  }
}
