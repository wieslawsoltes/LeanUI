import {
  DATA_PROVIDER_META,
  coerceInitValue,
  computeCausalTrace,
  computeWcagContrastX10,
  escapeHtml,
  findPortDef,
  formatContrastRatio,
  getEffectiveNodeSize,
  getIncomingEdge,
  getNodeById,
  getNodePorts,
  getNodesInsideGroup,
  isComplexNodeKind,
  isDesignArtboardNode,
  isPortCompatible,
  leanLiteral,
  renderUnicodeMath,
  routeGraphEdges,
  snapCoord,
  spliceNodeOnEdge,
  type GraphEdge,
  type GraphNode,
  type GroupNode,
  type RouteEdgeInput,
  type RouteObstacle,
  type RoutedEdge,
  type WireRoutingMode
} from '@leanui/core';
import {
  syncActiveModuleToSolution,
  syncActiveSubProgramBack,
  toSpecGraph,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { renderIcon, renderNodeKindIcon } from './icons.js';
import { attachUniversalPanGestures, classifyWheelAction } from './canvas-pan-zoom.js';
import {
  clearDropFeedback,
  computeEdgeAutoPanDelta,
  evaluateDropFeedback,
  initPaletteAndExplorerDragDrop,
  renderDropFeedback,
  type CanvasGeometryHelpers,
  type DragDropFeedback
} from './canvas-dnd.js';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';
import { getRequiredEl, showToast } from './dom.js';
import { notifyIdeStateDirty } from './ide-state-events.js';
import { attachNodeResizeHandles } from './node-resizer.js';
import { mountAppPreviewNodeBody, mountTemplatePreviewNodeBody } from './preview-nodes.js';

const CULL_MARGIN_PX = 340;
const MIN_ZOOM = 0.12;
const MAX_ZOOM = 2.0;
let pendingTransformRaf: number | null = null;
let minimapBoundsCache = { minX: 0, minY: 0, scale: 0.1, offsetX: 8, offsetY: 8 };
let isSpacePressed = false;
let lastEdgeSelectedAt = 0;
let lastRoutedEdges = new Map<string, RoutedEdge>();

export function getCachedRoutedEdge(edgeId: string): RoutedEdge | null {
  return lastRoutedEdges.get(edgeId) ?? null;
}

/** Collect exact world-space obstacle rectangles for all non-group, non-reroute nodes. */
function collectNodeObstacles(state: StudioState): RouteObstacle[] {
  const obstacles: RouteObstacle[] = [];
  for (const n of state.nodes) {
    if (n.kind === 'group' || n.kind === 'reroute') continue;
    const el = document.querySelector<HTMLElement>(`.graph-node[data-node-id="${n.id}"]`);
    const eff = getEffectiveNodeSize(n);
    let w = eff.width;
    let h = eff.height;
    if (el && el.offsetWidth > 20 && el.offsetHeight > 20) {
      w = el.offsetWidth;
      h = el.offsetHeight;
    }
    obstacles.push({ id: n.id, x: n.x, y: n.y, width: w, height: h });
  }
  return obstacles;
}

/** Convert viewport client coordinates to infinite world coordinates (supports negative & arbitrarily large values). */
export function clientToWorld(state: StudioState, clientX: number, clientY: number): { x: number; y: number } {
  const vp = getRequiredEl('canvasViewport').getBoundingClientRect();
  return {
    x: (clientX - vp.left - state.panX) / state.zoom,
    y: (clientY - vp.top - state.panY) / state.zoom
  };
}

const COMPACT_KIND_BADGES: Record<string, string> = {
  state: 'ST',
  collection: 'LIST',
  computed: 'COMP',
  predicate: 'PRED',
  action: 'ACT',
  effect: 'EFF',
  invariant: 'INV',
  proof_rule: 'PRF',
  validator: 'VAL',
  state_machine: 'FSM',
  subprogram: 'SUB',
  datasource: 'DATA',
  data_query: 'QRY',
  style: 'STY',
  resource: 'RES',
  container: 'BOX',
  text: 'TXT',
  button: 'BTN',
  input: 'INP',
  toggle: 'TGL',
  select: 'SEL',
  slider: 'SLD',
  progress: 'PRG',
  badge: 'BDG',
  alert: 'ALRT',
  table: 'TBL',
  card: 'CARD',
  nav_rail: 'NAV',
  command_bar: 'BAR',
  dock_layout: 'DOCK',
  dock_pane: 'PANE',
  tab_view: 'TABS',
  tab_page: 'TAB',
  control_template: 'TPL',
  templated_control: 'CTRL',
  design_frame: 'FRM',
  design_text: 'DTXT',
  design_vector_atom: 'VEC',
  design_component: 'CMP',
  design_instance: 'INST',
  design_variable: 'VAR',
  lean_type: 'TYPE',
  lean_def: 'DEF',
  lean_theorem: 'THM',
  lean_tactic: 'TAC'
};

function getCompactKindBadge(kind: string): string {
  const mapped = COMPACT_KIND_BADGES[kind];
  if (mapped) return mapped;
  const parts = kind.split('_').filter(Boolean);
  if (parts.length >= 2) {
    const tail = parts[parts.length - 1];
    return tail.length <= 5 ? tail.toUpperCase() : tail.slice(0, 4).toUpperCase();
  }
  return kind.length <= 5 ? kind.toUpperCase() : kind.slice(0, 4).toUpperCase();
}

function getNodeDisplayPreview(state: StudioState, node: GraphNode): string {
  switch (node.kind) {
    case 'lean_type':
      return `${node.declKind} ${node.name} ${(node.body || '').split('\n')[0] || ''}`.trim();
    case 'lean_def':
      return renderUnicodeMath(`${node.name}${node.params ? ` ${node.params}` : ''} : ${node.returnType || 'Nat'} := ${(node.body || '').split('\n')[0] || ''}`);
    case 'lean_theorem':
      return renderUnicodeMath(`⊢ ${node.params ? `∀ ${node.params}, ` : ''}${node.statement || 'True'}`);
    case 'lean_tactic':
      return `${node.declKind} ${node.pattern || ''}`;
    case 'domain_entity': {
      const subN = node.subGraph?.nodes.length ?? 0;
      return `${node.entityKind} ${node.name} (${subN > 0 ? `↗ ${subN} sub` : `${(node.fields || []).length} fields`})`;
    }
    case 'domain_field':
      return `${node.fieldName} : ${node.fieldType}${node.primaryKey ? ' [PK]' : ''}${node.foreignKey ? ` → ${node.foreignKey.targetSource}` : ''}`;
    case 'db_mapping': {
      const subN = node.subGraph?.nodes.length ?? 0;
      return `${node.dialect.toUpperCase()} ${node.tableName} (${subN > 0 ? `↗ ${subN} cols` : `${(node.columns || []).length} cols`})`;
    }
    case 'db_column':
      return `${node.column} ${node.sqlType}${node.primaryKey ? ' PK' : ''}${node.targetEntity ? ` → ${node.targetEntity}` : ''}`;
    case 'service_contract': {
      const subN = node.subGraph?.nodes.length ?? 0;
      return `interface ${node.interfaceName} (${subN > 0 ? `↗ ${subN} sub` : `${(node.methods || []).length} methods`})`;
    }
    case 'service_class': {
      const subN = node.subGraph?.nodes.length ?? 0;
      return `${node.lifetime} ${node.className}${subN > 0 ? ` • ↗ ${subN} sub` : node.implementsContract ? ` : ${node.implementsContract}` : ''}`;
    }
    case 'service_method':
      return `ƒ ${node.methodName}(${node.params || ''}) : ${node.returnType} = ${node.bodyExpr || '0'}`;
    case 'di_container': {
      const subN = node.subGraph?.nodes.length ?? 0;
      return `IoC [${node.environment}] • ${subN > 0 ? `↗ ${subN} sub` : `${(node.registrations || []).length} regs`}`;
    }
    case 'di_binding':
      return `${node.lifetime}: ${node.token} → ${node.implementation}${node.isMock ? ' [MOCK]' : ''}`;
    case 'di_module':
      return `↗ DI Module ${node.moduleName} (${node.subGraph?.nodes.length ?? 0} nodes)`;
    case 'mock_service': {
      const enabled = state.runtimeState[`${node.name}_enabled`] !== undefined ? Boolean(state.runtimeState[`${node.name}_enabled`]) : node.enabled;
      const calls = Number(state.runtimeState[`${node.name}_calls`] ?? 0);
      return `${enabled ? '● ACTIVE' : '○ standby'} ${node.mockMode} → ${node.targetContract} (${calls} calls)`;
    }
    case 'mock_stub':
      return `ƒ stub ${node.method}() ⇒ ${node.returnExpr}${node.assertMinCalls ? ` (≥${node.assertMinCalls})` : ''}`;
    case 'state_machine':
      return `FSM [${(node.states || []).join(' → ')}] (${(node.transitions || []).length} edges)`;
    case 'validator':
      return `Validate ${(node.rules || []).length} rule(s)`;
    case 'control_template':
      return `<Template ${node.templateName}> [${node.rootContainer || 'border'}] • ${(node.props || []).length} props • ${(node.parts || []).length} parts`;
    case 'tpl_prop':
      return `{tpl:${node.propName}} : ${node.propType} = ${node.defaultValue || '""'}`;
    case 'tpl_resource':
      return `{res:${node.resourceKey}}`;
    case 'tpl_part':
      return node.partKind === 'content_presenter'
        ? '⊞ ContentPresenter (Child Slot)'
        : node.partKind === 'progress'
          ? `progress (${node.valueExpr || '72'}%)`
          : `${node.partKind} • ${node.text || node.bg || node.fg || ''}`;
    case 'tpl_trigger':
      return `:${node.triggerState} → ${node.border || node.bg || (node.opacity !== undefined ? `opacity:${node.opacity}` : 'override')}`;
    case 'tpl_root': {
      const rc = node.rootContainer || 'border';
      const detail =
        rc === 'grid'
          ? `grid ${node.rootColumns || 2}×`
          : rc === 'scroll'
            ? `scroll ${node.rootMaxHeightPx || 240}px`
            : rc;
      return `<${node.templateName}> • root: ${detail} (${node.targetKind})`;
    }
    case 'state':
      return `init := ${leanLiteral(coerceInitValue(node.initValue, node.leanType), node.leanType)}`;
    case 'collection':
      return `List ${node.itemName} (${node.initialRows.length} rows • ${node.schema.map((f) => f.name).join(', ')})`;
    case 'computed':
      return node.expr || '—';
    case 'predicate':
      return `? ${node.expr || 'true'}`;
    case 'action':
      return node.expr || 'no-op';
    case 'invariant':
      return renderUnicodeMath(`⊢ ${node.expr || 'True'}`);
    case 'proof_rule':
      return renderUnicodeMath(
        node.ruleKind === 'transition'
          ? `{ ${node.preconditionExpr || 'True'} } .${node.targetActionName || 'Action'} { ${node.expr || 'True'} }`
          : `⊢ ${node.preconditionExpr || 'True'} ⇒ ${node.expr || 'True'}`
      );
    case 'style': {
      const ratio = computeWcagContrastX10(node.fgHex, node.bgHex);
      return `${node.bgHex}/${node.fgHex} • ${formatContrastRatio(ratio)} ${ratio >= (node.minContrastX10 || 45) ? '✓' : '✗'}`;
    }
    case 'resource': {
      const tokCount = (node.tokens || []).length;
      return `[${(node.locales || []).join(',')}] • ${(node.entries || []).length} i18n${tokCount ? ` • ${tokCount} tokens` : ''}`;
    }
    case 'datasource': {
      const meta = DATA_PROVIDER_META[node.provider];
      const fkCount = (node.schema || []).filter((f) => f.foreignKey?.targetSource).length;
      const fkTag = fkCount ? ` • ${fkCount} FK` : '';
      return `${meta?.shortLabel || node.provider} (${(node.schema || []).length} cols${fkTag})`;
    }
    case 'data_query': {
      const parts: string[] = [];
      if (node.joinType && node.joinType !== 'none') parts.push(`${node.joinType.toUpperCase()} JOIN`);
      if (node.whereExpr && node.whereExpr !== 'true') parts.push(`WHERE ${node.whereExpr}`);
      if (node.sortBy) parts.push(`ORDER ${node.sortBy} ${node.sortDir || 'desc'}`);
      return parts.join(' · ') || 'SELECT *';
    }
    case 'effect':
      return `${node.effectKind}(${node.payloadExpr || '""'})`;
    case 'subprogram':
      return `↗ ${node.subGraph.nodes.length} nodes • double-click to edit`;
    case 'module_ref':
      return `⇄ ${node.targetModuleName}.${node.importedSymbol || 'export'}`;
    case 'group':
      return `${node.width}×${node.height}`;
    case 'reroute':
      return 'waypoint';
    case 'portal_out':
      return `send → #${node.channel}`;
    case 'portal_in':
      return `recv ← #${node.channel}`;
    case 'app_preview':
      return `Live View • ${node.targetModuleName || state.appTitle || 'Active Module'} (${Math.round((node.previewScale || 0.78) * 100)}%)`;
    case 'template_preview':
      return `Template Preview • ${node.templateName || 'Auto'} [${node.simState || 'normal'}]`;
    case 'container':
      return `<${node.tag || 'div'}> • ${node.layout}`;
    case 'scroll':
      return `<scroll ${node.direction || 'vertical'}> • max ${node.maxHeightPx ?? 280}px`;
    case 'card':
      return `<card> "${node.title || node.name}"`;
    case 'modal':
      return `<dialog> "${node.title || node.name}"`;
    case 'accordion':
      return `<details> "${node.summary || node.name}"`;
    case 'conditional':
      return node.invert ? 'render when !cond' : 'render when cond';
    case 'tabs':
      return `tabs: ${(node.tabs || []).join(' | ')}`;
    case 'text': {
      const bound = getIncomingEdge(state.edges, node.id, 'text');
      if (bound) {
        const src = getNodeById(state.nodes, bound.fromNode);
        return `${node.prefixText || ''}{${src ? src.name : '?'}}${node.suffixText || ''}`;
      }
      return node.resourceKey ? `res:${node.resourceKey} ("${node.staticText || ''}")` : `"${node.staticText || ''}"`;
    }
    case 'stat':
      return `<stat> ${node.label} (${node.unit || 'val'})`;
    case 'image':
      return `<img> alt="${node.alt || '(missing!)'}"`;
    case 'input':
      return `<input type="${node.inputType || 'text'}"> "${node.label || ''}"`;
    case 'slider':
      return `<range ${node.min}..${node.max}> "${node.label || ''}"`;
    case 'textarea':
      return `<textarea rows=${node.rows}> "${node.label || ''}"`;
    case 'select':
      return `<select> [${(node.options || []).slice(0, 3).join(', ')}]`;
    case 'toggle':
      return `<toggle> "${node.label || ''}"`;
    case 'button':
      return `<button> "${node.label || node.name}"`;
    case 'progress':
      return `progress "${node.label || ''}" (max ${node.max})`;
    case 'alert':
      return `[${node.variant}] ${node.title || node.staticText}`;
    case 'list':
      return `${node.ordered ? '<ol>' : '<ul>'} "${node.itemTemplate}"`;
    case 'table':
      return `<table> ${(node.columns || []).map((c) => c.header).join(' | ')}`;
    case 'navbar':
      return `<nav> "${node.brand}" [${(node.links || []).slice(0, 3).join(', ')}]`;
    case 'badge':
      return `[${node.variant}] ${node.label}`;
    case 'avatar':
      return `<avatar ${node.sizePx}px> "${node.initials || node.alt}"`;
    case 'divider':
      return node.label ? `── ${node.label} ──` : `── ${node.orientation} ──`;
    case 'grid':
      return `<grid ${node.columns} cols • gap ${node.gapPx}px>`;
    case 'split_view':
      return `<split ${node.orientation} ${node.ratioPercent}%>`;
    case 'drawer':
      return `<drawer ${node.side}> "${node.title}"`;
    case 'nav_rail':
      return `<nav:${node.variant}> "${node.brand}" [${(node.items || []).map((i) => i.label).slice(0, 3).join(', ')}]`;
    case 'command_bar':
      return `<cmdbar> "${node.title}" (${(node.items || []).length} cmds)`;
    case 'dock_layout':
      return `<dock> "${node.title}" L:${node.leftSizePx} R:${node.rightSizePx} B:${node.bottomSizePx}`;
    case 'dock_pane':
      return `<pane:${node.zone}> "${node.title}"`;
    case 'tab_view':
      return `<tabs:${node.variant}> [${(node.tabs || []).map((t) => t.label).slice(0, 3).join(' | ')}]`;
    case 'tab_page':
      return `<tabpage> "${node.title}" (${node.layout})`;
    case 'chart':
      return `<chart ${node.chartType}> "${node.title}"`;
    case 'stepper':
      return `steps: ${(node.steps || []).slice(0, 3).join(' → ')}`;
    case 'breadcrumb':
      return (node.items || []).join(` ${node.separator || '/'} `);
    case 'chip_group':
      return `chips: [${(node.options || []).slice(0, 3).join(', ')}]`;
    case 'date_picker':
      return `<input type="${node.mode}"> "${node.label}"`;
    case 'color_picker':
      return `<color> "${node.label}" (${(node.presets || []).length} swatches)`;
    case 'rating':
      return `★ 0..${node.maxStars} "${node.label}"`;
    case 'code_block':
      return `<code ${node.language}> "${node.title}"`;
    case 'tree_view':
      return `<tree> "${node.title}" (${(node.items || []).length} nodes)`;
    case 'templated_control':
      return `<${node.templateName || 'Template'}> • ${Object.keys(node.propValues || {}).length} bindings`;
    case 'canvas_2d':
      return `<canvas2d> ${node.widthPx}×${node.heightPx} • ${node.interactiveDraw ? `Draw:${node.activeTool}` : 'Static'}`;
    case 'shape_2d':
      return `${node.shapeKind} (${node.xExpr}, ${node.yExpr}) ${node.fillHex}`;
    case 'drawing_context': {
      const subN = node.subGraph?.nodes.length ?? 0;
      return `DrawingContext • ${subN > 0 ? `↗ ${subN} nodes` : `${(node.commands || []).length} cmds`}${node.script?.trim() ? ' + script' : ''}`;
    }
    case 'draw_cmd_2d':
      return `${node.op} (${node.xExpr || '0'}, ${node.yExpr || '0'})${node.repeatCountExpr?.trim() ? ` ×${node.repeatCountExpr}` : ''}`;
    case 'draw_group_2d':
      return `↗ ${node.subGraph?.nodes.length ?? 0} nodes • T(${node.translateXExpr || '0'},${node.translateYExpr || '0'})${node.repeatCountExpr?.trim() ? ` ×${node.repeatCountExpr}` : ''}`;
    case 'viewport_3d':
      return `<webgl3d:${node.shading}> ${node.widthPx}×${node.heightPx} FOV:${node.fovDeg}°`;
    case 'model_3d':
      return `${node.primitive} • ${node.material?.colorHex || '#38bdf8'} (${node.segments} segs)`;
    case 'light_3d':
      return `${node.lightKind} light ${node.colorHex} ×${node.intensity}`;
    case 'transform_3d':
      return `↗ ${node.subGraph?.nodes.length ?? 0} nodes • P(${node.posXExpr},${node.posYExpr},${node.posZExpr})${node.repeatCountExpr?.trim() ? ` ×${node.repeatCountExpr}` : ''}`;
    case 'camera_3d':
      return `${node.cameraMode} FOV:${node.fovExpr}° (${node.eyeXExpr},${node.eyeYExpr},${node.eyeZExpr})`;
    case 'material_3d':
      return `${node.pattern} • ${node.colorHex} M:${node.metallic} R:${node.roughness}`;
    case 'rich_document':
      return `<richdoc:${node.docTheme}> "${node.title}" (${node.pageSize.toUpperCase()})${node.subGraph?.nodes?.length ? ` • ↗ ${node.subGraph.nodes.length}` : ''}`;
    case 'doc_section':
      return `H${node.headingLevel || 2} "${node.heading}"${(node.columns || 1) > 1 ? ` • ${node.columns} cols` : ''}${node.subGraph?.nodes?.length ? ` • ↗ ${node.subGraph.nodes.length}` : ''}`;
    case 'doc_paragraph':
      return `${node.blockKind || 'paragraph'} • "${(node.text || '').slice(0, 28)}"${node.subGraph?.nodes?.length ? ` • ↗ ${node.subGraph.nodes.length}` : ''}`;
    case 'doc_table':
      return `Table "${node.caption || node.name}" (${(node.headers || []).length} cols${node.subGraph?.nodes?.length ? ` • ↗ ${node.subGraph.nodes.length}` : ''})`;
    case 'doc_callout':
      return `${node.calloutKind} "${node.title}"${node.subGraph?.nodes?.length ? ` • ↗ ${node.subGraph.nodes.length}` : ''}`;
    case 'doc_inline':
      return `${node.inlineKind}: ${node.inlineKind === 'variable' ? `{${node.expr || '?'}}` : `"${(node.text || node.href || '').slice(0, 28)}"`}`;
    case 'doc_list_item':
      return `${node.checkedExpr ? `[ƒ:${node.checkedExpr}]` : node.checked ? '[x]' : '[ ]'} "${(node.text || '').slice(0, 28)}"`;
    case 'doc_table_row':
      return `${node.isHeader ? 'HDR' : 'ROW'} | ${(node.cells || []).join(' | ').slice(0, 32)}`;
    case 'doc_fragment':
      return `↗ ${node.subGraph?.nodes?.length ?? 0} nodes${(node.columns || 1) > 1 ? ` • ${node.columns} cols` : ''}${node.conditionExpr?.trim() ? ` • if (${node.conditionExpr})` : ''}`;
    case 'doc_style':
      return `${node.docTheme} • ${node.pageSize.toUpperCase()} • ${node.baseFontSizePx}px`;
    case 'audio_editor':
      return `<audio-daw> ${node.sampleRate}Hz • "${node.title}"`;
    case 'audio_clip':
      return `${node.sourceKind} • ${node.durationSec}s @ ${node.sampleRate}Hz`;
    case 'audio_dsp':
      return `DSP:${node.dspKind} (${node.param1Expr}, ${node.param2Expr})`;
    case 'video_editor':
      return `<video-frames> ${node.widthPx}×${node.heightPx} @ ${node.fps}fps`;
    case 'video_clip':
      return `${node.sourceKind} • ${node.frameCount}f @ ${node.fps}fps`;
    case 'video_dsp':
      return `VDSP:${node.dspKind} (${node.amountExpr})`;
    case 'ribbon':
      return `<ribbon> "${node.appTitle}" • ${node.theme} • ${node.layoutMode}`;
    case 'ribbon_tab':
      return `Tab "${node.label}" [${node.keyTip || '-'}]${node.contextualGroup ? ` • Ctx:${node.contextualGroup}` : ''}`;
    case 'ribbon_group':
      return `Group "${node.label}"${node.showDialogLauncher ? ' ↘' : ''}`;
    case 'ribbon_button':
      return `${node.icon || ''} ${node.label} (${node.buttonKind}/${node.size})`;
    case 'ribbon_gallery':
      return `Gallery "${node.title}" (${(node.items || []).length} styles)`;
    case 'report_document':
      return `<report:${node.pageSize}> "${node.title}"${node.groupByField ? ` • grp:${node.groupByField}` : ''}`;
    case 'report_band':
      return `${node.bandKind} "${node.title}"${node.subGraph?.nodes?.length ? ` • ↗ ${node.subGraph.nodes.length}` : ''}`;
    case 'report_field':
      return `${node.fieldKind}: ${node.label} (${node.format})${node.expr ? ` = ${node.expr}` : ''}`;
    case 'report_chart':
      return `${node.chartKind} chart "${node.title}" (${node.labelField}→${node.valueField})`;
    case 'form_builder':
      return `<form:${node.layoutMode}> "${node.title}"`;
    case 'form_section':
      return `Step ${node.stepOrder || 1} "${node.title}" (${node.columns || 2} cols)`;
    case 'form_field':
      return `${node.fieldType}: ${node.fieldKey}${node.required ? ' *' : ''}${node.computedExpr ? ` = ${node.computedExpr}` : ''}`;
    case 'office_document':
      return `<office:${node.officeFormat}> "${node.title}"`;
    case 'office_sheet':
      return `XLSX "${node.sheetName}" (${node.columns.length} cols${node.formulaRows?.length ? ' • Σ' : ''})`;
    case 'office_slide':
      return `PPTX [${node.slideLayout}] "${node.title}"`;
    case 'office_section':
      return `DOCX H${node.headingLevel || 1} "${node.heading}"`;
    case 'math_const':
      return `⚛ ${node.constKind} = ${node.valueX}${node.unit ? ` ${node.unit}` : ''}`;
    case 'math_op':
      return `⚛ ${node.op}(${node.aExpr || 'a'}, ${node.bExpr || 'b'})`;
    case 'physics_force':
      return `${node.forceKind} F=(${node.fxExpr}, ${node.fyExpr})`;
    case 'physics_body':
      return `${node.isStatic ? 'Static' : `m=${node.mass}`} ${node.bodyShape} e=${node.restitution}`;
    case 'physics_world':
      return `⚛ <physics> ${node.widthPx}×${node.heightPx} g=${node.gravityY}`;
    case 'mesh_vertex_3d':
      return `⚛ ${node.primKind} (${node.xExpr}, ${node.yExpr}, ${node.zExpr})`;
    case 'shader_op_3d':
      return `⚛ ${node.shaderOp} scale=${node.scaleExpr}`;
    case 'audio_osc':
      return `⚛ ${node.oscKind} ${node.freqExpr} Hz`;
    case 'video_pixel_op':
      return `⚛ ${node.pixelOp} str=${node.strengthExpr}`;
    case 'ribbon_command':
      return `⚛ [${node.role}] ${node.label}`;
    case 'office_cell':
      return `⚛ ${node.cellRef}: ${node.formulaExpr || node.valueExpr}`;
    case 'office_run':
      return `⚛ "${(node.text || '').slice(0, 28)}"`;
    case 'form_rule':
      return `⚛ ${node.ruleKind}: ${node.expr.slice(0, 28)}`;
    case 'ui_atom':
      return `⚛ <${node.atomKind}> "${(node.text || '').slice(0, 24)}"`;
    case 'schema_field':
      return `⚛ ${node.primaryKey ? '🔑 ' : ''}${node.fieldName} : ${node.fieldType}${node.docPath ? ` (${node.docPath})` : ''}`;
    case 'schema_relation':
      return `⚛ ${node.sourceField} → ${node.targetTable}.${node.targetField} [${node.onDelete}]`;
    case 'schema_index':
      return `⚛ ${node.indexKind} (${node.fieldsCsv || ''})${node.checkExpr ? ` ✓ ${node.checkExpr}` : ''}`;
    case 'data_seed':
      return `⚛ ${node.generatorPattern} (${node.rows.length || node.virtualCount || 0} rows)`;
    case 'data_schema':
      return `${node.schemaModel === 'document' ? '📄' : '📐'} ${node.tableName} (${node.schemaModel})`;
    case 'custom_datasource':
      return `🗄 ${node.databaseName} · ${node.driverKind === 'custom_adapter' ? node.adapterId : node.driverKind} [${node.executionMode}]`;
    case 'data_migration':
      return `⚙ v${node.version} → ${node.targetDialect}${node.includeSeedData ? ' +seeds' : ''}`;
    case 'db_workbench':
      return `🗄 <db-studio> ${node.title || node.name}`;
    case 'fsm_state_atom':
      return `⚛ [${node.stateKey}] --${node.eventName}--> ${node.targetState}`;
    case 'query_op_atom':
      return `⚛ ${node.opKind}(${node.fieldExpr || '*'})`;
    case 'style_prop_atom':
      return `⚛ ${node.propKey}: ${node.propValue}`;
    case 'ui_event_atom':
      return `⚛ on:${node.eventKind} → ${node.targetPort}`;
    case 'chart_series_atom':
      return `⚛ ${node.markKind} (${node.seriesKey})`;
    case 'lean_axiom_atom':
      return `⚛ λ ${node.atomKind} ${node.symbolName}`;
    case 'audio_sample_atom':
      return `⚛ ${node.atomKind} @ ${node.sampleRateHz}Hz`;
    case 'video_frame_atom':
      return `⚛ ${node.atomKind} #${node.frameIndex} (${node.blendMode || 'normal'})`;
    case 'dcs_tag_atom':
      return `⚛ ${node.tagId} [${node.ioKind}] ${node.engMin}..${node.engMax} ${node.unit}`;
    case 'dcs_signal_atom':
      return `⚛ DSP ${node.opKind} · K=${node.gain} τ=${node.tauSec}s`;
    case 'dcs_interlock_atom':
      return `⚛ ${node.interlockId} (${node.silLevel} ${node.logicKind}) ${node.expr}`;
    case 'dcs_alarm_atom':
      return `⚛ ${node.alarmId} [${node.priority}] ${node.tagRef} ${node.condition} ${node.limitValue}`;
    case 'dcs_mimic_atom':
      return `⚛ P&ID ${node.symbolKind} · ${node.tagRef} (${node.px},${node.py})`;
    case 'dcs_pid_controller':
      return `PID ${node.controllerTag} [${node.mode}] SP=${node.sp} Kp=${node.kp} Ti=${node.tiSec}s ↗`;
    case 'dcs_process_plant':
      return `Plant ${node.plantTag} (${node.modelKind}) K=${node.processGain} τ=${node.tauSec}s ↗`;
    case 'dcs_control_loop':
      return `Loop ${node.loopTag} (${node.topology}) @ ${node.scanRateMs}ms ↗`;
    case 'dcs_historian':
      return `Historian ${node.historianName} (SDT ±${node.compressionDev} · ${node.retentionPoints} pts) ↗`;
    case 'dcs_mimic_screen':
      return `Mimic ${node.mimicId} (${node.level}) · ${node.title} ↗`;
    case 'hmi_dcs_console':
      return `🏭 ${node.title} · ${node.plantName} (${node.defaultOpMode}) ↗`;
    case 'hmi_trend_historian':
      return `📈 ${node.title} · ${node.timeWindowSec}s SDT Trends ↗`;
    case 'shader_uniform_atom':
      return `⚛ @b(${node.bindingIndex}) ${node.uniformName} : ${node.wgslType}`;
    case 'shader_expr_atom':
      return `⚛ WGSL ${node.opKind} → ${node.outputVar}`;
    case 'shader_vertex_attr_atom':
      return `⚛ @loc(${node.location}) ${node.attrName} (${node.format})`;
    case 'shader_buffer_atom':
      return `⚛ Buf ${node.bufferName}[${node.elementCount}] (${node.accessMode})`;
    case 'shader_workgroup_atom':
      return `⚛ @wg(${node.sizeX},${node.sizeY},${node.sizeZ}) · ${node.sharedMemBytes}B`;
    case 'shader_vertex_stage':
      return `@vertex ${node.entryPoint} (${node.preset}) ↗`;
    case 'shader_fragment_stage':
      return `@fragment ${node.entryPoint} (${node.preset}) ↗`;
    case 'shader_compute_stage':
      return `@compute ${node.entryPoint} (${node.preset}) ↗`;
    case 'shader_pipeline':
      return `WebGPU ${node.pipelineName} (${node.pipelineKind}) → 6 Formats ↗`;
    case 'ui_shader_effect':
      return `UI Shader FX ${node.effectKind} (blur=${node.blurPx}px) ↗`;
    case 'ui_shader_surface':
      return `🎨 ${node.title} (${node.defaultTarget}) ↗`;
    case 'shader_compute_studio':
      return `⚡ ${node.title} (${node.particleCount} particles) ↗`;
    case 'matrix_array_atom':
      return `⚛ ${node.varName}[${node.rows}×${node.cols}] (${node.generator}${node.gpuArray ? ' · gpuArray' : ''})`;
    case 'matrix_op_atom':
      return `⚛ ${node.outputVar} = ${node.opKind}(${node.argA}${node.argB ? `, ${node.argB}` : ''})`;
    case 'compute_gpu_kernel_atom':
      return `⚛ @compute ${node.kernelKind} (${node.workgroupX}×${node.workgroupY} · v${node.vectorWidth})`;
    case 'dynsys_signal_atom':
      return `⚛ ${node.signalName} · ${node.sourceKind} (A=${node.amplitude})`;
    case 'dynsys_block_atom':
      return `⚛ ${node.blockLabel} (${node.blockKind})`;
    case 'matrix_script':
      return `🧮 ${node.scriptName} (${node.accelTarget}) ↗`;
    case 'numeric_workspace':
      return `📦 Workspace '${node.workspaceName}' (${node.enableWebGpu ? 'WebGPU+' : ''}SIMD) ↗`;
    case 'dynsys_subsystem':
      return `📐 Subsystem '${node.subsystemName}' (${node.executionMode}) ↗`;
    case 'ode_solver':
      return `⏱ ${node.solverKind} [0..${node.stopTime}s · ${node.batchTrajectories} GPU] ↗`;
    case 'dynsys_model':
      return `📐 Dynamic Systems '${node.modelName}' (${node.trackedChannels.length} ch) ↗`;
    case 'matrix_workbench_view':
      return `🧮 ${node.title} (${node.defaultPlotKind}) ↗`;
    case 'dynsys_scope_view':
      return `📈 ${node.title} (${node.defaultTab}) ↗`;
    case 'design_paint_atom':
      return `🎨 ${node.paintRole} · ${node.color}${node.boundVariable ? ` (${node.boundVariable})` : ''}`;
    case 'design_effect_atom':
      return `✨ ${node.effectType} · r${node.radius}px`;
    case 'design_vector_atom':
      return `⬡ ${node.shapeKind} · ${node.width}×${node.height} · ${node.fillColor}`;
    case 'design_layout_atom':
      return `⊞ ${node.layoutMode === 'HORIZONTAL' ? '→ Row' : node.layoutMode === 'VERTICAL' ? '↓ Col' : 'Free'} · gap ${node.itemSpacing}px`;
    case 'design_variable_atom':
      return `◈ ${node.tokenName} = ${node.lightValue}`;
    case 'design_frame':
      return `▢ ${node.width}×${node.height} · ${node.layoutMode === 'HORIZONTAL' ? '→ Row' : node.layoutMode === 'VERTICAL' ? '↓ Col' : 'Free'} · gap ${node.itemSpacing} ↗`;
    case 'design_text':
      return `T "${node.characters.slice(0, 20)}${node.characters.length > 20 ? '…' : ''}" · ${node.fontSize}px ↗`;
    case 'design_component':
      return `❖ ${node.componentName} · ${node.width}×${node.height} ↗`;
    case 'design_instance':
      return `◇ "${node.textOverride || node.instanceName}" (${node.width}×${node.height}) ↗`;
    case 'design_page':
      return `📄 ${node.pageName} · ${node.activeMode} · ${node.gridSize}pt ↗`;
    case 'design_artboard_view':
      return `🎨 Live Artboard (${node.activeMode}) ↗`;
    case 'design_system_board':
      return `🧩 Tokens, Audit & Figma Export ↗`;
    case 'os_clipboard_atom':
      return `📋 ${node.mimeFormat} (${node.accessMode})`;
    case 'os_picker_atom':
      return `📂 ${node.pickerKind} · ${node.acceptFilters || '*'}`;
    case 'os_window_atom':
      return `🖥 ${node.widthPx}×${node.heightPx} · ${node.windowMode}${node.trayEnabled ? ' · Tray' : ''}`;
    case 'os_permission_atom':
      return `🛡 ${node.capability} (${node.initialStatus})`;
    case 'hw_device_atom':
      return `🔌 ${node.deviceKind} · ${node.deviceLabel}`;
    case 'mobile_touch_atom':
      return `👆 ${node.inputKind} (${node.minPointers}..${node.maxPointers}pt · ${node.sampleRateHz}Hz)`;
    case 'os_shell_controller':
      return `⚙ ${node.appId} · Window/Tray/Keychain ↗`;
    case 'hw_peripheral_hub':
      return `📡 ${node.hubName} · Camera/BLE/Serial/Bio ↗`;
    case 'mobile_sensor_hub':
      return `📱 ${node.profileName} · Touch/Haptics/GPS ↗`;
    case 'os_notification_channel':
      return `🔔 ${node.channelTitle} (${node.priority}) ↗`;
    case 'os_integration_workbench':
      return `🖥 Live OS Shell, Clipboard & Pickers ↗`;
    case 'hw_mobile_workbench':
      return `📱 Live Hardware, Multi-Touch & Sensors ↗`;
    case 'ui_animation_atom':
      return `✨ ${node.animKind} · k=${node.stiffness} c=${node.damping}`;
    case 'ui_route_atom':
      return `🧭 ${node.path}${node.requiresAuth ? ' 🔒' : ''} · ${node.transitionKind}`;
    case 'ui_shortcut_atom':
      return `⌨ ${node.keys} → ${node.commandName}`;
    case 'ui_a11y_atom':
      return `♿ ${node.role} · ${node.minTargetPx}px · ${node.liveRegion}`;
    case 'ui_locale_atom':
      return `🌐 ${node.localeCode} (${node.direction.toUpperCase()}) · ${node.messageKey}`;
    case 'ui_breakpoint_atom':
      return `📐 ${node.breakpointName} (${node.minWidthPx}..${node.maxWidthPx}px)`;
    case 'ui_overlay_atom':
      return `💬 ${node.overlayKind} · ${node.placement}`;
    case 'ui_motion_controller':
      return `✨ Springs k=${node.defaultStiffness} c=${node.defaultDamping} ↗`;
    case 'ui_router_controller':
      return `🧭 ${node.urlScheme}:// · ${node.initialRoute} (${node.historyMode}) ↗`;
    case 'ui_a11y_i18n_controller':
      return `♿ ${node.defaultLocale} · ${node.supportedLocales.length} locales ↗`;
    case 'ui_async_boundary':
      return `⏳ ${node.status} · retry=${node.retryCount} (${node.timeoutMs}ms) ↗`;
    case 'ui_responsive_shell':
      return `📐 ${node.activeBreakpoint} (${node.viewportWidthPx}px · ${node.adaptiveNavMode}) ↗`;
    case 'ui_virtual_list':
      return `⚡ ${node.itemCount.toLocaleString()} rows · ${node.itemHeightPx}px ↗`;
    case 'ui_framework_workbench':
      return `✨ Live Motion, Router, A11y & Breakpoints ↗`;
    case 'test_locator_atom':
      return `⌖ ${node.strategy}="${node.selector}"`;
    case 'test_action_atom':
      return `▶ ${node.actionOp} ${node.targetSelector || node.actionName || ''}`;
    case 'test_assert_atom':
      return `✓ ${node.assertOp} (${node.expr || node.expected || ''})`;
    case 'test_snapshot_atom':
      return `📸 ${node.snapshotKind} · ≤${node.maxPixelDiffPct}% (${node.baselineKey})`;
    case 'test_fixture_atom':
      return `🧪 ${node.viewportPreset} · ${node.locale} · seed=${node.deterministicSeed}`;
    case 'test_driver_atom':
      return `⚙ ${node.mode} · timeout=${node.timeoutMs}ms`;
    case 'test_scenario':
      return `🧪 ${node.mode} · ${node.steps.length} steps (${node.viewportPreset}) ↗`;
    case 'test_suite':
      return `✓ Suite · cov≥${node.minCoveragePct}% · JUnit/SARIF/HTML ↗`;
    case 'test_e2e_flow':
      return `🧭 E2E · ${node.screenTransitions.length} transitions · ${node.viewportMatrix.join('/')} ↗`;
    case 'test_visual_oracle':
      return `🔍 Visual + UI/Logic Tree Diff ≤${node.maxPixelDiffPct}% ↗`;
    case 'test_fuzz_explorer':
      return `⚡ Fuzz ${node.iterations}×${node.maxStepsPerRun} (seed=${node.seed}) ↗`;
    case 'test_workbench_view':
      return `🧪 Live Automated Testing & Diff Workbench ↗`;
  }
}

function getNodeHeaderType(node: GraphNode): string {
  switch (node.kind) {
    case 'lean_type':
      return node.declKind;
    case 'lean_def':
      return node.returnType || 'def';
    case 'lean_theorem':
      return node.declKind;
    case 'lean_tactic':
      return node.declKind;
    case 'domain_entity':
      return node.entityKind === 'aggregate' ? 'Aggregate' : node.entityKind === 'value_object' ? 'VO' : node.entityKind === 'dto' ? 'DTO' : 'Entity';
    case 'domain_field':
      return node.fieldType;
    case 'db_mapping':
      return node.dialect.toUpperCase();
    case 'db_column':
      return 'DbCol';
    case 'service_contract':
      return 'Contract';
    case 'service_class':
      return node.lifetime;
    case 'service_method':
      return 'Method';
    case 'di_container':
      return `IoC:${node.environment}`;
    case 'di_binding':
      return 'Bind';
    case 'di_module':
      return 'DiMod';
    case 'mock_service':
      return node.mockMode.toUpperCase();
    case 'mock_stub':
      return 'Stub';
    case 'state_machine':
      return 'FSM';
    case 'validator':
      return 'Valid';
    case 'control_template':
      return 'Template';
    case 'tpl_prop':
      return node.propType || 'Prop';
    case 'tpl_resource':
      return 'Res';
    case 'tpl_part':
      return node.partKind || 'Part';
    case 'tpl_trigger':
      return `:${node.triggerState}`;
    case 'tpl_root':
      return `Root:${node.rootContainer || 'border'}`;
    case 'state':
    case 'computed':
    case 'portal_out':
    case 'portal_in':
    case 'module_ref':
      return node.leanType;
    case 'app_preview':
      return 'Live UI';
    case 'template_preview':
      return 'Tpl View';
    case 'collection':
      return 'List';
    case 'predicate':
      return 'Bool';
    case 'action':
      return 'Action';
    case 'invariant':
      return 'Prop';
    case 'proof_rule':
      return node.ruleKind === 'transition' ? 'Hoare' : node.ruleKind === 'reachability' ? 'Reach' : 'Rule';
    case 'style':
      return 'WCAG';
    case 'resource':
      return 'i18n';
    case 'datasource':
      return DATA_PROVIDER_META[node.provider]?.shortLabel || 'Data';
    case 'data_query':
      return node.joinType && node.joinType !== 'none' ? 'JOIN' : 'Query';
    case 'effect':
      return node.effectKind;
    case 'subprogram':
      return 'Sub ↗';
    case 'group':
      return 'Group';
    case 'reroute':
      return '•';
    case 'container':
      return `<${node.tag || 'div'}>`;
    case 'scroll':
      return 'Scroll';
    case 'card':
      return 'Card';
    case 'modal':
      return 'Modal';
    case 'accordion':
      return 'Acc';
    case 'conditional':
      return 'If';
    case 'tabs':
      return 'Tabs';
    case 'text':
      return `<${node.tag || 'p'}>`;
    case 'stat':
      return 'KPI';
    case 'image':
      return 'Img';
    case 'input':
      return node.inputType || 'text';
    case 'slider':
      return 'Range';
    case 'textarea':
      return 'Text';
    case 'select':
      return 'Select';
    case 'toggle':
      return 'Bool';
    case 'button':
      return '<btn>';
    case 'progress':
      return 'Bar';
    case 'alert':
      return node.variant;
    case 'list':
      return 'List';
    case 'table':
      return 'Table';
    case 'navbar':
      return 'Nav';
    case 'badge':
      return 'Pill';
    case 'avatar':
      return 'Avtr';
    case 'divider':
      return 'HR';
    case 'grid':
      return 'Grid';
    case 'split_view':
      return 'Split';
    case 'drawer':
      return 'Drawer';
    case 'nav_rail':
      return node.variant === 'bottom' ? 'NavBar' : 'NavRail';
    case 'command_bar':
      return 'CmdBar';
    case 'dock_layout':
      return 'Dock';
    case 'dock_pane':
      return node.zone;
    case 'tab_view':
      return 'TabView';
    case 'tab_page':
      return 'TabPage';
    case 'chart':
      return node.chartType;
    case 'stepper':
      return 'Steps';
    case 'breadcrumb':
      return 'Path';
    case 'chip_group':
      return 'Chips';
    case 'date_picker':
      return 'Date';
    case 'color_picker':
      return 'Color';
    case 'rating':
      return '★';
    case 'code_block':
      return node.language;
    case 'tree_view':
      return 'Tree';
    case 'templated_control':
      return 'Tpl';
    case 'canvas_2d':
      return 'Canvas2D';
    case 'shape_2d':
      return node.shapeKind;
    case 'drawing_context':
      return 'DrawCtx';
    case 'draw_cmd_2d':
      return node.op;
    case 'draw_group_2d':
      return 'DrawGrp';
    case 'viewport_3d':
      return 'WebGL3D';
    case 'model_3d':
      return node.primitive;
    case 'light_3d':
      return 'Light3D';
    case 'transform_3d':
      return 'Xform3D';
    case 'camera_3d':
      return 'Cam3D';
    case 'material_3d':
      return node.pattern || 'Mat3D';
    case 'rich_document':
      return 'RichDoc';
    case 'doc_section':
      return `H${node.headingLevel || 2}`;
    case 'doc_paragraph':
      return node.blockKind === 'code' ? 'Code' : node.blockKind === 'checklist' ? 'Check' : 'Para';
    case 'doc_table':
      return 'DocTbl';
    case 'doc_callout':
      return node.calloutKind || 'Note';
    case 'doc_inline':
      return node.inlineKind || 'Inline';
    case 'doc_list_item':
      return node.checked || node.checkedExpr ? 'Check' : 'Item';
    case 'doc_table_row':
      return node.isHeader ? 'TblHdr' : 'TblRow';
    case 'doc_fragment':
      return 'DocFrag';
    case 'doc_style':
      return 'DocSty';
    case 'audio_editor':
      return 'AudioEd';
    case 'audio_clip':
      return 'Audio';
    case 'audio_dsp':
      return node.dspKind;
    case 'video_editor':
      return 'VideoEd';
    case 'video_clip':
      return 'Video';
    case 'video_dsp':
      return node.dspKind;
    case 'ribbon':
      return 'Ribbon';
    case 'ribbon_tab':
      return node.contextualGroup ? 'CtxTab' : 'RibTab';
    case 'ribbon_group':
      return 'RibGrp';
    case 'ribbon_button':
      return node.buttonKind;
    case 'ribbon_gallery':
      return 'Gallery';
    case 'report_document':
      return 'Report';
    case 'report_band':
      return 'Band';
    case 'report_field':
      return node.fieldKind === 'aggregate' ? 'Agg' : node.fieldKind === 'kpi' ? 'KPI' : 'RptFld';
    case 'report_chart':
      return node.chartKind || 'Chart';
    case 'form_builder':
      return 'Form';
    case 'form_section':
      return `Step${node.stepOrder || 1}`;
    case 'form_field':
      return node.fieldType || 'Field';
    case 'office_document':
      return node.officeFormat.toUpperCase();
    case 'office_sheet':
      return 'XLSX';
    case 'office_slide':
      return 'PPTX';
    case 'office_section':
      return 'DOCX';
    case 'math_const':
      return 'Const';
    case 'math_op':
      return node.op || 'Math';
    case 'physics_force':
      return 'Force';
    case 'physics_body':
      return 'Body';
    case 'physics_world':
      return 'Physics';
    case 'mesh_vertex_3d':
      return 'Vtx3D';
    case 'shader_op_3d':
      return 'Shader';
    case 'audio_osc':
      return 'Osc';
    case 'video_pixel_op':
      return 'PixOp';
    case 'ribbon_command':
      return 'RibCmd';
    case 'office_cell':
      return node.cellRef || 'Cell';
    case 'office_run':
      return 'Run';
    case 'form_rule':
      return 'Rule';
    case 'ui_atom':
      return 'Atom';
    case 'schema_field':
      return node.primaryKey ? 'PK Col' : 'Field';
    case 'schema_relation':
      return node.relationKind || 'FK';
    case 'schema_index':
      return node.indexKind || 'Index';
    case 'data_seed':
      return 'Seed';
    case 'data_schema':
      return node.schemaModel === 'document' ? 'DocSch' : 'Schema';
    case 'custom_datasource':
      return node.driverKind === 'custom_adapter' ? 'Adapter' : 'CustomDB';
    case 'data_migration':
      return 'InitDB';
    case 'db_workbench':
      return 'DB Studio';
    case 'fsm_state_atom':
      return 'FsmAtom';
    case 'query_op_atom':
      return node.opKind || 'QueryOp';
    case 'style_prop_atom':
      return node.propKind || 'StyleAtom';
    case 'ui_event_atom':
      return node.eventKind || 'UiEvent';
    case 'chart_series_atom':
      return 'ChartMark';
    case 'lean_axiom_atom':
      return 'λ Atom';
    case 'audio_sample_atom':
      return 'PcmAtom';
    case 'video_frame_atom':
      return 'FrameAtom';
    case 'dcs_tag_atom':
      return node.ioKind || 'DcsTag';
    case 'dcs_signal_atom':
      return 'DspAtom';
    case 'dcs_interlock_atom':
      return node.silLevel || 'SIS';
    case 'dcs_alarm_atom':
      return node.condition || 'Alarm';
    case 'dcs_mimic_atom':
      return 'P&ID';
    case 'dcs_pid_controller':
      return `PID ${node.mode}`;
    case 'dcs_process_plant':
      return 'PlantSim';
    case 'dcs_control_loop':
      return 'DcsLoop';
    case 'dcs_historian':
      return 'Historian';
    case 'dcs_mimic_screen':
      return node.level.slice(0, 2);
    case 'hmi_dcs_console':
      return 'DCS HMI';
    case 'hmi_trend_historian':
      return 'Trends';
    case 'shader_uniform_atom':
      return 'Uniform';
    case 'shader_expr_atom':
      return 'WGSL Op';
    case 'shader_vertex_attr_atom':
      return 'VtxAttr';
    case 'shader_buffer_atom':
      return 'GpuBuf';
    case 'shader_workgroup_atom':
      return 'Workgrp';
    case 'shader_vertex_stage':
      return '@vertex';
    case 'shader_fragment_stage':
      return '@pixel';
    case 'shader_compute_stage':
      return '@compute';
    case 'shader_pipeline':
      return 'WebGPU';
    case 'ui_shader_effect':
      return 'UiFx';
    case 'ui_shader_surface':
      return 'ShaderUI';
    case 'shader_compute_studio':
      return 'Compute';
    case 'matrix_array_atom':
      return 'Matrix';
    case 'matrix_op_atom':
      return node.opKind;
    case 'compute_gpu_kernel_atom':
      return 'GpuKern';
    case 'dynsys_signal_atom':
      return node.sourceKind;
    case 'dynsys_block_atom':
      return node.blockKind;
    case 'matrix_script':
      return 'Script.m';
    case 'numeric_workspace':
      return 'NumericWS';
    case 'dynsys_subsystem':
      return 'Subsys';
    case 'ode_solver':
      return 'ODE45';
    case 'dynsys_model':
      return 'Dynamic Systems';
    case 'matrix_workbench_view':
      return 'Matrix Engine';
    case 'dynsys_scope_view':
      return 'SimScope';
    case 'design_paint_atom':
      return 'Paint';
    case 'design_effect_atom':
      return 'Effect';
    case 'design_vector_atom':
      return node.shapeKind;
    case 'design_layout_atom':
      return 'AutoLay';
    case 'design_variable_atom':
      return node.varType;
    case 'design_frame':
      return 'Frame';
    case 'design_text':
      return 'Text';
    case 'design_component':
      return 'Comp';
    case 'design_instance':
      return 'Inst';
    case 'design_page':
      return 'Page';
    case 'design_artboard_view':
      return 'Artboard';
    case 'design_system_board':
      return 'DesignSys';
    case 'os_clipboard_atom':
      return 'Clipboard';
    case 'os_picker_atom':
      return 'Picker';
    case 'os_window_atom':
      return 'OSWindow';
    case 'os_permission_atom':
      return 'PermGuard';
    case 'hw_device_atom':
      return 'HWDevice';
    case 'mobile_touch_atom':
      return 'TouchAtom';
    case 'os_shell_controller':
      return 'OSShell';
    case 'hw_peripheral_hub':
      return 'HWHub';
    case 'mobile_sensor_hub':
      return 'MobileHub';
    case 'os_notification_channel':
      return 'NotifyCh';
    case 'os_integration_workbench':
      return 'OSBench';
    case 'hw_mobile_workbench':
      return 'HWBench';
    case 'ui_animation_atom':
      return 'Spring';
    case 'ui_route_atom':
      return 'Route';
    case 'ui_shortcut_atom':
      return 'Shortcut';
    case 'ui_a11y_atom':
      return 'A11y';
    case 'ui_locale_atom':
      return 'i18n/RTL';
    case 'ui_breakpoint_atom':
      return 'Breakpt';
    case 'ui_overlay_atom':
      return 'Overlay';
    case 'ui_motion_controller':
      return 'Motion';
    case 'ui_router_controller':
      return 'Router';
    case 'ui_a11y_i18n_controller':
      return 'A11y/i18n';
    case 'ui_async_boundary':
      return 'Suspense';
    case 'ui_responsive_shell':
      return 'RespShell';
    case 'ui_virtual_list':
      return 'VirtList';
    case 'ui_framework_workbench':
      return 'UXBench';
    case 'test_locator_atom':
      return 'Locator';
    case 'test_action_atom':
      return 'TestStep';
    case 'test_assert_atom':
      return 'Assert';
    case 'test_snapshot_atom':
      return 'Snapshot';
    case 'test_fixture_atom':
      return 'Fixture';
    case 'test_driver_atom':
      return 'Driver';
    case 'test_scenario':
      return 'Scenario';
    case 'test_suite':
      return 'TestSuite';
    case 'test_e2e_flow':
      return 'E2EFlow';
    case 'test_visual_oracle':
      return 'VisDiff';
    case 'test_fuzz_explorer':
      return 'Fuzz';
    case 'test_workbench_view':
      return 'TestBench';
  }
}

function getNodeMinimapColor(node: GraphNode): string {
  // Industrial Grayscale Discipline (Rule 10): neutral graphite for structure; signal color for proofs & actions
  if (
    node.kind === 'invariant' ||
    node.kind === 'proof_rule' ||
    node.kind === 'lean_theorem' ||
    node.kind === 'validator' ||
    node.kind === 'tpl_root'
  ) {
    return '#15803d';
  }
  if (node.kind === 'action' || node.kind === 'state_machine' || node.kind === 'effect' || node.kind === 'tpl_trigger') {
    return '#b45309';
  }
  return '#71717a';
}

function isLogicEditable(node: GraphNode): boolean {
  return (
    node.kind === 'computed' ||
    node.kind === 'predicate' ||
    node.kind === 'invariant' ||
    node.kind === 'action' ||
    node.kind === 'proof_rule' ||
    node.kind === 'lean_theorem' ||
    node.kind === 'service_method' ||
    node.kind === 'mock_stub' ||
    node.kind === 'doc_inline' ||
    node.kind === 'doc_list_item' ||
    node.kind === 'doc_fragment' ||
    node.kind === 'report_band' ||
    node.kind === 'report_field' ||
    node.kind === 'report_chart' ||
    node.kind === 'form_section' ||
    node.kind === 'form_field' ||
    node.kind === 'office_section' ||
    node.kind === 'form_rule' ||
    node.kind === 'schema_field' ||
    node.kind === 'schema_index' ||
    node.kind === 'fsm_state_atom' ||
    node.kind === 'query_op_atom' ||
    node.kind === 'ui_event_atom' ||
    node.kind === 'dcs_interlock_atom'
  );
}

function isSubProgramDrillable(node: GraphNode): boolean {
  if (node.kind === 'group' || node.kind === 'app_preview' || node.kind === 'template_preview') return false;
  if (node.kind === 'doc_list_item') return true;
  return isComplexNodeKind(node.kind);
}

export function computeLodLevel(zoom: number): 0 | 1 | 2 {
  if (zoom < 0.28) return 0;
  if (zoom < 0.52) return 1;
  return 2;
}

function getViewportWorldRect(state: StudioState): { x1: number; y1: number; x2: number; y2: number } | null {
  const vp = document.getElementById('canvasViewport');
  if (!vp) return null;
  const rect = vp.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const marginWorld = CULL_MARGIN_PX / Math.max(0.2, state.zoom);
  return {
    x1: -state.panX / state.zoom - marginWorld,
    y1: -state.panY / state.zoom - marginWorld,
    x2: (rect.width - state.panX) / state.zoom + marginWorld,
    y2: (rect.height - state.panY) / state.zoom + marginWorld
  };
}

function approxPortWorldCoords(
  node: GraphNode,
  portId: string,
  dir: 'in' | 'out',
  _lod: 0 | 1 | 2 = 2
): { x: number; y: number } {
  if (node.kind === 'reroute') {
    return { x: node.x + (dir === 'out' ? 28 : 4), y: node.y + 16 };
  }
  const sz = getEffectiveNodeSize(node);
  const ports = getNodePorts(node);
  const list = dir === 'out' ? ports.outputs : ports.inputs;
  const idx = Math.max(0, list.findIndex((p) => p.id === portId));
  // Consistent port Y anchor across ALL LOD tiers (since LOD-0 preserves the exact effSize box)
  return {
    x: node.x + (dir === 'out' ? sz.width : 0),
    y: node.y + Math.min(sz.height - 12, 54 + idx * 17)
  };
}

export function getPortWorldCoords(
  state: StudioState,
  nodeId: string,
  portId: string,
  dir: 'in' | 'out'
): { x: number; y: number } | null {
  const node = getNodeById(state.nodes, nodeId);
  if (!node) return null;
  if (state.perfStats.lodLevel > 0) {
    const dot = document.querySelector<HTMLElement>(
      `.port-dot[data-port-node="${nodeId}"][data-port-id="${portId}"][data-port-dir="${dir}"]`
    );
    const card = dot?.closest<HTMLElement>('.graph-node');
    if (dot && card) {
      // Compute zoom-invariant local CSS pixel offset inside .graph-node so wires NEVER drift during zoom
      let ox = 0;
      let oy = 0;
      let el: HTMLElement | null = dot;
      while (el && el !== card) {
        ox += el.offsetLeft;
        oy += el.offsetTop;
        el = el.offsetParent as HTMLElement | null;
      }
      if (el === card) {
        return {
          x: node.x + ox + dot.offsetWidth / 2,
          y: node.y + oy + dot.offsetHeight / 2
        };
      }
    }
  }
  return approxPortWorldCoords(node, portId, dir, state.perfStats.lodLevel);
}

export function makeBezierPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  lod: 0 | 1 | 2 = 2,
  mode: WireRoutingMode = 'bezier'
): string {
  if (lod === 0 || mode === 'straight') return `M ${x1} ${y1} L ${x2} ${y2}`;
  if (mode === 'orthogonal') {
    const midX = x1 + (x2 - x1) * 0.5;
    if (x2 >= x1 + 24) {
      const r = Math.min(12, Math.abs(y2 - y1) / 2, Math.abs(x2 - x1) / 4);
      const sy = y2 >= y1 ? 1 : -1;
      if (r < 2) return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
      return `M ${x1} ${y1} L ${midX - r} ${y1} Q ${midX} ${y1} ${midX} ${y1 + sy * r} L ${midX} ${y2 - sy * r} Q ${midX} ${y2} ${midX + r} ${y2} L ${x2} ${y2}`;
    }
    const detourY = y1 + (y2 >= y1 ? 46 : -46);
    return `M ${x1} ${y1} L ${x1 + 24} ${y1} L ${x1 + 24} ${detourY} L ${x2 - 24} ${detourY} L ${x2 - 24} ${y2} L ${x2} ${y2}`;
  }
  const dx = Math.abs(x2 - x1);
  const offset = Math.max(54, Math.min(180, dx * 0.52));
  return `M ${x1} ${y1} C ${x1 + offset} ${y1}, ${x2 - offset} ${y2}, ${x2} ${y2}`;
}

function getEdgeColor(state: StudioState, edge: GraphEdge): string {
  // Industrial Grayscale Discipline (Rule 10): neutral wires at rest; color strictly on errors, proofs & actions
  if (state.invalidEdgeIds.has(edge.id)) return 'var(--signal-danger, #b91c1c)';
  const toNode = getNodeById(state.nodes, edge.toNode);
  if (toNode && (toNode.kind === 'invariant' || toNode.kind === 'proof_rule' || toNode.kind === 'lean_theorem')) {
    return 'var(--signal-success, #15803d)';
  }
  const fromNode = getNodeById(state.nodes, edge.fromNode);
  if (fromNode && (fromNode.kind === 'action' || fromNode.kind === 'effect')) {
    return 'var(--signal-warning, #b45309)';
  }
  return 'var(--border-strong, #8e8e98)';
}

export function updatePerfBadge(state: StudioState): void {
  const el = document.getElementById('canvasPerfChip');
  if (!el) return;
  const { visibleNodes, totalNodes, lodLevel } = state.perfStats;
  const lodName = lodLevel === 2 ? 'Full' : lodLevel === 1 ? 'Mid' : 'Macro';
  el.textContent = `${visibleNodes}/${totalNodes} nodes • LOD ${lodLevel} (${lodName})`;
}

export function renderMinimap(state: StudioState): void {
  const wrap = document.getElementById('minimapWrap');
  const canvas = document.getElementById('canvasMinimap') as HTMLCanvasElement | null;
  if (!wrap || !canvas) return;
  wrap.hidden = !state.showMinimap;
  wrap.classList.toggle('minimized', state.minimapMinimized);
  const minBtn = document.getElementById('minimapMinimizeBtn');
  if (minBtn) {
    minBtn.textContent = state.minimapMinimized ? '+' : '−';
    minBtn.title = state.minimapMinimized ? 'Expand Minimap' : 'Minimize Minimap';
    minBtn.setAttribute('aria-label', state.minimapMinimized ? 'Expand Minimap' : 'Minimize Minimap');
    minBtn.setAttribute('aria-expanded', String(!state.minimapMinimized));
  }
  if (!state.showMinimap || state.minimapMinimized) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  // Read resolved standard CSS properties (Canvas 2D does not parse raw `light-dark(...)` custom property strings)
  const bgFill = getComputedStyle(wrap).backgroundColor || '#060a14';
  const selFill = getComputedStyle(document.documentElement).color || '#f8fafc';
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = bgFill;
  ctx.fillRect(0, 0, w, h);

  if (!state.nodes.length) return;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  state.nodes.forEach((n) => {
    const sz = getEffectiveNodeSize(n);
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + sz.width);
    maxY = Math.max(maxY, n.y + sz.height);
  });

  // Include current viewport camera frustum gently so panning far into negative space stays visible on minimap
  const vpEl = document.getElementById('canvasViewport');
  const vpRect = vpEl ? vpEl.getBoundingClientRect() : null;
  if (vpRect && vpRect.width > 0 && vpRect.height > 0) {
    const camX = -state.panX / state.zoom;
    const camY = -state.panY / state.zoom;
    const camW = vpRect.width / state.zoom;
    const camH = vpRect.height / state.zoom;
    minX = Math.min(minX, camX);
    minY = Math.min(minY, camY);
    maxX = Math.max(maxX, camX + camW);
    maxY = Math.max(maxY, camY + camH);
  }

  const pad = 12;
  const gw = Math.max(400, maxX - minX + 120);
  const gh = Math.max(300, maxY - minY + 120);
  const scale = Math.min((w - pad * 2) / gw, (h - pad * 2) / gh);
  const offsetX = Math.round((w - gw * scale) / 2);
  const offsetY = Math.round((h - gh * scale) / 2);
  minimapBoundsCache = { minX, minY, scale, offsetX, offsetY };

  // Subtle world origin (0, 0) crosshair
  const ox = offsetX + (0 - minX) * scale;
  const oy = offsetY + (0 - minY) * scale;
  if (ox >= 0 && ox <= w && oy >= 0 && oy <= h) {
    ctx.strokeStyle = 'rgba(130, 134, 145, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ox - 5, oy);
    ctx.lineTo(ox + 5, oy);
    ctx.moveTo(ox, oy - 5);
    ctx.lineTo(ox, oy + 5);
    ctx.stroke();
  }

  // Draw group frames first
  state.nodes.forEach((n) => {
    if (n.kind !== 'group') return;
    const rx = offsetX + (n.x - minX) * scale;
    const ry = offsetY + (n.y - minY) * scale;
    const rw = Math.max(4, n.width * scale);
    const rh = Math.max(4, (n.collapsed ? 42 : n.height) * scale);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
    ctx.strokeStyle = n.color || '#3b82f6';
    ctx.lineWidth = 1;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);
  });

  // Draw non-group nodes
  state.nodes.forEach((n) => {
    if (n.kind === 'group') return;
    const sz = getEffectiveNodeSize(n);
    const rx = offsetX + (n.x - minX) * scale;
    const ry = offsetY + (n.y - minY) * scale;
    const rw = Math.max(3, sz.width * scale);
    const rh = Math.max(2.5, sz.height * scale);
    ctx.fillStyle = state.selectedNodeIds.has(n.id) ? selFill : getNodeMinimapColor(n);
    ctx.fillRect(rx, ry, rw, rh);
  });

  // Draw live viewport camera frustum box
  if (vpRect && vpRect.width > 0 && vpRect.height > 0) {
    const camX = -state.panX / state.zoom;
    const camY = -state.panY / state.zoom;
    const camW = vpRect.width / state.zoom;
    const camH = vpRect.height / state.zoom;
    const vx = offsetX + (camX - minX) * scale;
    const vy = offsetY + (camY - minY) * scale;
    const vw = camW * scale;
    const vh = camH * scale;
    ctx.fillStyle = 'rgba(130, 134, 145, 0.14)';
    ctx.strokeStyle = 'rgba(130, 134, 145, 0.65)';
    ctx.lineWidth = 1.25;
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeRect(vx, vy, vw, vh);
  }
}

export function applyCanvasTransform(state: StudioState, callbacks?: StudioCallbacks): void {
  const world = getRequiredEl('canvasWorld');
  const viewport = getRequiredEl('canvasViewport');
  world.style.transform = `translate3d(${state.panX}px, ${state.panY}px, 0) scale(${state.zoom})`;
  getRequiredEl('zoomResetBtn').textContent = `${Math.round(state.zoom * 100)}%`;

  // Infinite synchronized dot grid that pans & scales seamlessly in all four quadrants
  const baseStep = state.zoom < 0.32 ? 80 : state.zoom < 0.58 ? 40 : 20;
  const gridPx = Math.max(8, baseStep * state.zoom);
  viewport.style.backgroundSize = `${gridPx}px ${gridPx}px`;
  viewport.style.backgroundPosition = `${state.panX}px ${state.panY}px`;

  const nextLod = computeLodLevel(state.zoom);
  const lodChanged = nextLod !== state.perfStats.lodLevel;
  state.perfStats.lodLevel = nextLod;
  world.dataset.lod = String(nextLod);

  renderMinimap(state);

  // Re-cull viewport & update LOD smoothly via rAF when graph is large or LOD changed
  if (callbacks && (state.nodes.length > 35 || lodChanged)) {
    if (pendingTransformRaf === null) {
      pendingTransformRaf = requestAnimationFrame(() => {
        pendingTransformRaf = null;
        renderNodes(state, callbacks);
      });
    }
  } else {
    updatePerfBadge(state);
  }
  notifyIdeStateDirty('canvas_transform');
}

export function fitGraphToView(
  state: StudioState,
  renderEdgesFn: () => void,
  callbacks?: StudioCallbacks,
  opts?: { selectedOnly?: boolean }
): void {
  const pool =
    opts?.selectedOnly && state.selectedNodeIds.size > 0
      ? state.nodes.filter((n) => state.selectedNodeIds.has(n.id))
      : state.nodes;
  if (!pool.length) return;
  const vp = getRequiredEl('canvasViewport').getBoundingClientRect();
  if (!vp.width || !vp.height) return;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  pool.forEach((n) => {
    const sz = getEffectiveNodeSize(n);
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + sz.width + 10);
    maxY = Math.max(maxY, n.y + sz.height + 10);
  });

  const graphW = Math.max(200, maxX - minX);
  const graphH = Math.max(200, maxY - minY);
  const pad = 42;
  const zoom = Math.min(
    1.15,
    Math.max(MIN_ZOOM, Math.min((vp.width - pad * 2) / graphW, (vp.height - pad * 2) / graphH))
  );

  state.zoom = zoom;
  state.panX = Math.round((vp.width - graphW * zoom) / 2 - minX * zoom);
  state.panY = Math.round((vp.height - graphH * zoom) / 2 - minY * zoom);
  applyCanvasTransform(state, callbacks);
  requestAnimationFrame(renderEdgesFn);
}

export function cancelWiring(state: StudioState, callbacks: StudioCallbacks): void {
  state.wiring = null;
  getRequiredEl('canvasViewport').classList.remove('wiring');
  const preview = document.getElementById('wirePreview');
  if (preview) {
    preview.style.display = 'none';
    preview.setAttribute('d', '');
  }
  updateCanvasHint(state);
  callbacks.renderNodes();
}

export function updateCanvasHint(state: StudioState): void {
  const hint = document.getElementById('canvasHintText');
  if (!hint) return;
  if (state.wiring) return;
  hint.textContent =
    state.interactionMode === 'select'
      ? 'Select: drag box · Middle/Right-Drag or Space+Drag pan · Shift/Alt+Wheel pan · Wheel zoom'
      : 'Middle/Right-Drag or Space+Drag pan · Shift/Alt+Wheel pan · Wheel zoom · Double-click wire to split';
}

export function updateSelectionActionBar(state: StudioState): void {
  const bar = document.getElementById('selectionActionBar');
  if (!bar) return;
  const count = state.selectedNodeIds.size;
  if (count === 0) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  const countEl = document.getElementById('selBarCount');
  if (countEl) countEl.textContent = `${count} selected`;

  bar.querySelectorAll<HTMLElement>('[data-min-sel]').forEach((el) => {
    const min = Number(el.dataset.minSel || 1);
    el.style.display = count >= min ? '' : 'none';
  });
}

const geometryHelpers: CanvasGeometryHelpers = {
  clientToWorld,
  getPortWorldCoords,
  getRoutedEdge: getCachedRoutedEdge,
  makeBezierPath,
  applyCanvasTransform
};

function clearWireSnapHighlights(): void {
  document.querySelectorAll('.port-dot.drop-snap-target, .graph-node.wire-body-target').forEach((el) => {
    el.classList.remove('drop-snap-target', 'wire-body-target');
  });
}

function findSnappedPortTarget(
  state: StudioState,
  clientX: number,
  clientY: number
): { nodeId: string; portId: string; dir: 'in' | 'out'; worldX: number; worldY: number; dotEl?: HTMLElement; nodeEl?: HTMLElement } | null {
  const wire = state.wiring;
  if (!wire) return null;
  const wantDir: 'in' | 'out' = wire.dir === 'out' ? 'in' : 'out';
  const startNode = getNodeById(state.nodes, wire.nodeId);
  const startPortDef = findPortDef(startNode, wire.portId, wire.dir);
  if (!startNode || !startPortDef) return null;

  // 1. Magnetic snap to nearest compatible visible `.port-dot` within 28px screen radius
  const SNAP_RADIUS_PX = 28;
  let bestDot: { el: HTMLElement; nodeId: string; portId: string; dist: number; cx: number; cy: number } | null = null;
  document.querySelectorAll<HTMLElement>(`.port-dot[data-port-dir="${wantDir}"]`).forEach((dot) => {
    const nId = dot.dataset.portNode;
    const pId = dot.dataset.portId;
    if (!nId || !pId || nId === wire.nodeId) return;
    const r = dot.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dist = Math.hypot(clientX - cx, clientY - cy);
    if (dist > SNAP_RADIUS_PX) return;
    const targetNode = getNodeById(state.nodes, nId);
    const targetPortDef = findPortDef(targetNode, pId, wantDir);
    const compat =
      wire.dir === 'out'
        ? isPortCompatible(startPortDef, targetPortDef)
        : isPortCompatible(targetPortDef, startPortDef);
    if (!compat) return;
    if (!bestDot || dist < bestDot.dist) {
      bestDot = { el: dot, nodeId: nId, portId: pId, dist, cx, cy };
    }
  });
  if (bestDot) {
    const picked = bestDot as { el: HTMLElement; nodeId: string; portId: string; dist: number; cx: number; cy: number };
    const world = clientToWorld(state, picked.cx, picked.cy);
    return {
      nodeId: picked.nodeId,
      portId: picked.portId,
      dir: wantDir,
      worldX: world.x,
      worldY: world.y,
      dotEl: picked.el
    };
  }

  // 2. Fallback: hovering anywhere over a compatible node card body -> auto-pick its best compatible port!
  const elUnder = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
  const card = elUnder?.closest<HTMLElement>('.graph-node[data-node-id]');
  const cardNodeId = card?.dataset.nodeId;
  if (card && cardNodeId && cardNodeId !== wire.nodeId) {
    const targetNode = getNodeById(state.nodes, cardNodeId);
    if (targetNode) {
      const ports = getNodePorts(targetNode);
      const candidates = (wantDir === 'in' ? ports.inputs : ports.outputs).filter((p) =>
        wire.dir === 'out' ? isPortCompatible(startPortDef, p) : isPortCompatible(p, startPortDef)
      );
      if (candidates.length > 0) {
        const chosen = candidates[0];
        const coords = getPortWorldCoords(state, cardNodeId, chosen.id, wantDir);
        const dotEl =
          card.querySelector<HTMLElement>(
            `.port-dot[data-port-node="${cardNodeId}"][data-port-id="${chosen.id}"][data-port-dir="${wantDir}"]`
          ) ?? undefined;
        if (coords) {
          return {
            nodeId: cardNodeId,
            portId: chosen.id,
            dir: wantDir,
            worldX: coords.x,
            worldY: coords.y,
            dotEl,
            nodeEl: card
          };
        }
      }
    }
  }

  return null;
}

function handlePortPointerDown(
  e: PointerEvent,
  state: StudioState,
  callbacks: StudioCallbacks,
  nodeId: string,
  portId: string,
  dir: 'in' | 'out'
): void {
  if (e.button !== 0) return;
  const node = getNodeById(state.nodes, nodeId);
  const portDef = findPortDef(node, portId, dir);
  if (!node || !portDef) return;

  // If already in Click-to-Wire mode, complete the connection immediately
  if (state.wiring) {
    const start = state.wiring;
    cancelWiring(state, callbacks);

    if (start.nodeId === nodeId) {
      showToast('Cannot connect a node to itself');
      return;
    }
    if (start.dir === dir) {
      showToast('Connect an output port to an input port');
      return;
    }

    const fromNode = start.dir === 'out' ? start.nodeId : nodeId;
    const fromPort = start.dir === 'out' ? start.portId : portId;
    const toNode = start.dir === 'in' ? start.nodeId : nodeId;
    const toPort = start.dir === 'in' ? start.portId : portId;
    callbacks.connectPorts(fromNode, fromPort, toNode, toPort);
    return;
  }

  // Begin wiring session (supports BOTH Drag-to-Wire and Click-to-Wire seamlessly!)
  const coords = getPortWorldCoords(state, nodeId, portId, dir);
  state.wiring = {
    nodeId,
    portId,
    dir,
    portType: portDef.portType,
    startX: coords ? coords.x : node.x,
    startY: coords ? coords.y : node.y
  };
  const viewport = getRequiredEl('canvasViewport');
  const wirePreview = document.getElementById('wirePreview');
  viewport.classList.add('wiring');
  getRequiredEl('canvasHintText').textContent =
    `Wiring ${node.name}.${portId} (${portDef.portType}) — drag or click target port, drop in space for Smart Add, or Esc`;
  callbacks.renderNodes();

  const sx = e.clientX;
  const sy = e.clientY;
  let lastClientX = sx;
  let lastClientY = sy;
  let isDragging = false;
  let snappedTarget: ReturnType<typeof findSnappedPortTarget> = null;
  let autoPanRaf: number | null = null;

  const updateWireLine = () => {
    if (!state.wiring || !wirePreview) return;
    clearWireSnapHighlights();
    snappedTarget = findSnappedPortTarget(state, lastClientX, lastClientY);
    let endX: number;
    let endY: number;
    if (snappedTarget) {
      endX = snappedTarget.worldX;
      endY = snappedTarget.worldY;
      snappedTarget.dotEl?.classList.add('drop-snap-target');
      snappedTarget.nodeEl?.classList.add('wire-body-target');
    } else {
      const world = clientToWorld(state, lastClientX, lastClientY);
      endX = world.x;
      endY = world.y;
    }
    const { startX, startY, dir: wDir } = state.wiring;
    const d =
      wDir === 'out'
        ? makeBezierPath(startX, startY, endX, endY, 2, state.wireRoutingMode)
        : makeBezierPath(endX, endY, startX, startY, 2, state.wireRoutingMode);
    wirePreview.style.display = 'block';
    wirePreview.setAttribute('d', d);
  };

  const runAutoPan = () => {
    if (!state.wiring || !isDragging) {
      autoPanRaf = null;
      return;
    }
    const vpRect = viewport.getBoundingClientRect();
    const { vx, vy } = computeEdgeAutoPanDelta(vpRect, lastClientX, lastClientY);
    if (vx !== 0 || vy !== 0) {
      state.panX += vx;
      state.panY += vy;
      applyCanvasTransform(state, callbacks);
      updateWireLine();
    }
    autoPanRaf = requestAnimationFrame(runAutoPan);
  };

  const onMove = (ev: PointerEvent) => {
    lastClientX = ev.clientX;
    lastClientY = ev.clientY;
    if (!isDragging && Math.hypot(lastClientX - sx, lastClientY - sy) > 10) {
      isDragging = true;
      autoPanRaf = requestAnimationFrame(runAutoPan);
    }
    if (isDragging) {
      updateWireLine();
    }
  };

  const cleanupDragListeners = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    if (autoPanRaf !== null) {
      cancelAnimationFrame(autoPanRaf);
      autoPanRaf = null;
    }
    clearWireSnapHighlights();
  };

  const onUp = (ev: PointerEvent) => {
    lastClientX = ev.clientX;
    lastClientY = ev.clientY;
    const wasDragging = isDragging;
    if (wasDragging) {
      snappedTarget = findSnappedPortTarget(state, lastClientX, lastClientY);
    }
    cleanupDragListeners();

    if (!wasDragging) {
      // User clicked port without dragging -> stay in Click-to-Wire mode!
      return;
    }
    if (!state.wiring) return;

    const start = state.wiring;
    if (snappedTarget) {
      cancelWiring(state, callbacks);
      const fromNode = start.dir === 'out' ? start.nodeId : snappedTarget.nodeId;
      const fromPort = start.dir === 'out' ? start.portId : snappedTarget.portId;
      const toNode = start.dir === 'in' ? start.nodeId : snappedTarget.nodeId;
      const toPort = start.dir === 'in' ? start.portId : snappedTarget.portId;
      callbacks.connectPorts(fromNode, fromPort, toNode, toPort);
      return;
    }

    // Dropped in empty canvas space -> open Smart Add & Auto-Wire picker!
    const vpRect = viewport.getBoundingClientRect();
    const insideVp =
      lastClientX >= vpRect.left &&
      lastClientX <= vpRect.right &&
      lastClientY >= vpRect.top &&
      lastClientY <= vpRect.bottom;
    if (insideVp) {
      const world = clientToWorld(state, lastClientX, lastClientY);
      callbacks.openQuickWirePicker(lastClientX, lastClientY, {
        x: Math.round(world.x),
        y: Math.round(world.y)
      });
    } else {
      cancelWiring(state, callbacks);
    }
  };

  const onCancel = () => {
    cleanupDragListeners();
    cancelWiring(state, callbacks);
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
}

function startMultiNodeDrag(
  e: PointerEvent,
  state: StudioState,
  primaryNode: GraphNode,
  callbacks: StudioCallbacks
): void {
  const startClientX = e.clientX;
  const startClientY = e.clientY;
  const startPanX = state.panX;
  const startPanY = state.panY;
  let lastClientX = startClientX;
  let lastClientY = startClientY;
  let altKey = e.altKey;
  let moved = false;
  let autoPanRaf: number | null = null;
  let wireDropFeedback: DragDropFeedback | null = null;

  const viewport = getRequiredEl('canvasViewport');

  const dragIds = new Set<string>(state.selectedNodeIds.has(primaryNode.id) ? state.selectedNodeIds : [primaryNode.id]);
  for (const id of [...dragIds]) {
    const n = getNodeById(state.nodes, id);
    if (n && n.kind === 'group') {
      getNodesInsideGroup(state.nodes, n).forEach((child) => dragIds.add(child.id));
    }
  }

  const isSingleWireInsertable = dragIds.size === 1 && primaryNode.kind !== 'group';

  const origins = new Map<string, { node: GraphNode; x: number; y: number }>();
  dragIds.forEach((id) => {
    const n = getNodeById(state.nodes, id);
    if (n) origins.set(id, { node: n, x: n.x, y: n.y });
  });

  const applyPositions = () => {
    // Account for infinite canvas edge auto-pan delta so node stays glued to cursor!
    const dx = (lastClientX - startClientX - (state.panX - startPanX)) / state.zoom;
    const dy = (lastClientY - startClientY - (state.panY - startPanY)) / state.zoom;

    origins.forEach(({ node, x, y }) => {
      const nextX = state.snapToGrid ? snapCoord(x + dx) : Math.round(x + dx);
      const nextY = state.snapToGrid ? snapCoord(y + dy) : Math.round(y + dy);
      node.x = nextX;
      node.y = nextY;
      const el = document.querySelector<HTMLElement>(`[data-node-id="${node.id}"]`);
      if (el) {
        el.style.left = `${node.x}px`;
        el.style.top = `${node.y}px`;
      }
    });
    callbacks.renderEdges();
    renderMinimap(state);

    // Evaluate dropping an existing single node onto any wire (Split / Tap)!
    if (isSingleWireInsertable) {
      const worldPtr = clientToWorld(state, lastClientX, lastClientY);
      wireDropFeedback = evaluateDropFeedback(state, primaryNode, {
        pointerWorldX: worldPtr.x,
        pointerWorldY: worldPtr.y,
        allowAutoConnect: false,
        altSuppress: altKey,
        excludeNodeIds: dragIds,
        getPortCoords: getPortWorldCoords,
        getRoutedEdge: getCachedRoutedEdge
      });
      if (wireDropFeedback.wirePlan || wireDropFeedback.hoveredEdge || wireDropFeedback.targetGroup) {
        renderDropFeedback(state, wireDropFeedback, geometryHelpers);
        const hint = document.getElementById('canvasHintText');
        if (hint && (wireDropFeedback.wirePlan || wireDropFeedback.mode === 'incompatible')) {
          hint.textContent = wireDropFeedback.statusLabel;
        }
      } else {
        clearDropFeedback();
        updateCanvasHint(state);
      }
    }
  };

  const runAutoPan = () => {
    if (!moved) {
      autoPanRaf = requestAnimationFrame(runAutoPan);
      return;
    }
    const vpRect = viewport.getBoundingClientRect();
    const { vx, vy } = computeEdgeAutoPanDelta(vpRect, lastClientX, lastClientY);
    if (vx !== 0 || vy !== 0) {
      state.panX += vx;
      state.panY += vy;
      applyCanvasTransform(state, callbacks);
      applyPositions();
    }
    autoPanRaf = requestAnimationFrame(runAutoPan);
  };

  function onMove(ev: PointerEvent): void {
    lastClientX = ev.clientX;
    lastClientY = ev.clientY;
    altKey = ev.altKey;
    if (!moved && Math.hypot(lastClientX - startClientX, lastClientY - startClientY) > 3) {
      moved = true;
      callbacks.recordHistory();
      autoPanRaf = requestAnimationFrame(runAutoPan);
    }
    if (!moved) return;
    applyPositions();
  }

  function onUp(): void {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    if (autoPanRaf !== null) {
      cancelAnimationFrame(autoPanRaf);
      autoPanRaf = null;
    }
    const pendingPlan = wireDropFeedback?.wirePlan ?? null;
    clearDropFeedback();
    updateCanvasHint(state);

    if (moved) {
      if (pendingPlan && isSingleWireInsertable) {
        const spec = toSpecGraph(state);
        const applied = spliceNodeOnEdge(spec, pendingPlan.edgeId, primaryNode, pendingPlan);
        if (applied) {
          state.nodes = spec.nodes;
          state.edges = spec.edges;
          syncActiveSubProgramBack(state);
          syncActiveModuleToSolution(state);
          callbacks.refreshAll({ rebuildPreview: true });
          const msg =
            applied.mode === 'split'
              ? `✂ Split wire with '${primaryNode.name}'`
              : `⑂ Tapped wire into '${primaryNode.name}.${applied.inPortId}'`;
          showToast(msg);
          callbacks.announceCanvasStatus(msg);
          return;
        }
      }
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
    }
  }

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

export function renderEdges(state: StudioState, callbacks: StudioCallbacks): void {
  const svgLayer = document.getElementById('edgesLayer');
  if (!svgLayer) return;
  svgLayer.innerHTML = '';

  const cullRect = state.nodes.length > 35 ? getViewportWorldRect(state) : null;
  const lod = state.perfStats.lodLevel;
  const traceActive = state.wiringTraceEnabled && state.selectedNodeIds.size > 0;
  const trace = traceActive ? computeCausalTrace(state, state.selectedNodeIds) : null;
  const curTraceEntry = state.runtimeTrace[state.runtimeTraceIndex] ?? null;
  const execEdgeSet =
    curTraceEntry && (curTraceEntry.step > 0 || state.debug.activePathStep >= 0)
      ? new Set(curTraceEntry.executionEdgeIds || [])
      : null;

  // 1. Gather visible edges & exact node obstacle boxes
  const visibleItems: Array<{ edge: GraphEdge; input: RouteEdgeInput }> = [];
  for (const edge of state.edges) {
    const p1 = getPortWorldCoords(state, edge.fromNode, edge.fromPort, 'out');
    const p2 = getPortWorldCoords(state, edge.toNode, edge.toPort, 'in');
    if (!p1 || !p2) continue;

    if (cullRect) {
      const ex1 = Math.min(p1.x, p2.x);
      const ex2 = Math.max(p1.x, p2.x);
      const ey1 = Math.min(p1.y, p2.y);
      const ey2 = Math.max(p1.y, p2.y);
      if (ex2 < cullRect.x1 || ex1 > cullRect.x2 || ey2 < cullRect.y1 || ey1 > cullRect.y2) {
        continue;
      }
    }
    visibleItems.push({
      edge,
      input: {
        id: edge.id,
        fromNode: edge.fromNode,
        toNode: edge.toNode,
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y
      }
    });
  }

  // 2. Run obstacle-avoiding Libavoid/ELK-style batch router (with nudging & crossing bridge hops)
  const obstacles = lod > 0 ? collectNodeObstacles(state) : [];
  const routedMap =
    lod > 0
      ? routeGraphEdges(
          visibleItems.map((v) => v.input),
          obstacles,
          {
            mode: state.wireRoutingMode,
            margin: 14,
            stubLength: 20,
            enableNudging: true,
            enableCrossingHops: lod === 2,
            cornerRadius: 9
          }
        )
      : new Map<string, RoutedEdge>();
  lastRoutedEdges = routedMap;

  const placedLabels: Array<{ x: number; y: number; w: number }> = [];
  const visibleEdges = visibleItems.length;

  visibleItems.forEach(({ edge, input: p }) => {
    const routed = routedMap.get(edge.id);
    const d = routed ? routed.svgPath : makeBezierPath(p.x1, p.y1, p.x2, p.y2, lod, state.wireRoutingMode);
    const labelPt = routed ? routed.labelPoint : { x: (p.x1 + p.x2) / 2, y: (p.y1 + p.y2) / 2 };

    const color = getEdgeColor(state, edge);
    const isErr = state.invalidEdgeIds.has(edge.id);
    const isSel = state.selectedEdgeId === edge.id;
    const isExec = Boolean(execEdgeSet && execEdgeSet.has(edge.id));
    const isUp = Boolean(trace && trace.upstreamEdgeIds.has(edge.id));
    const isDown = Boolean(trace && trace.downstreamEdgeIds.has(edge.id));
    const isDim = Boolean(trace && !isUp && !isDown && !isSel && !isErr && !isExec);

    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('data-edge-id', edge.id);
    g.setAttribute(
      'class',
      `edge-group${isErr ? ' error' : ''}${isSel ? ' selected' : ''}${isExec ? ' exec-path' : ''}${isUp ? ' trace-up' : ''}${isDown ? ' trace-down' : ''}${isDim ? ' trace-dimmed' : ''}`
    );
    g.style.color = color;

    if (lod > 0) {
      const hit = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      hit.setAttribute('class', 'edge-hit-path');
      hit.setAttribute('d', d);
      hit.addEventListener('click', (e) => {
        e.stopPropagation();
        if (e.shiftKey) {
          const w = clientToWorld(state, e.clientX, e.clientY);
          callbacks.spliceReroute(edge.id, w.x, w.y);
          return;
        }
        if (e.detail >= 2) return; // Let dblclick splice a Reroute cleanly without toggling selection
        state.selectedEdgeId = state.selectedEdgeId === edge.id ? null : edge.id;
        lastEdgeSelectedAt = Date.now();
        state.selectedNodeIds.clear();
        callbacks.renderInspector();
        callbacks.renderNodes();
      });
      hit.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        const w = clientToWorld(state, e.clientX, e.clientY);
        callbacks.spliceReroute(edge.id, w.x, w.y);
      });
      hit.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        state.selectedEdgeId = edge.id;
        const w = clientToWorld(state, e.clientX, e.clientY);
        callbacks.openEdgeContextMenu(e.clientX, e.clientY, edge.id, w);
      });
      g.appendChild(hit);
    }

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('class', 'edge-path');
    path.setAttribute('d', d);
    path.setAttribute('stroke', color);
    g.appendChild(path);

    // Inline Port-Type Wire Label placed directly ON the routed wire (with anti-overlap nudging!)
    if ((isUp || isDown || isSel) && !isErr && lod === 2) {
      const labelTxt = `${edge.fromPort}→${edge.toPort}`;
      const w = Math.max(48, labelTxt.length * 6.2 + 10);
      let mx = labelPt.x;
      let my = labelPt.y - 10;
      for (let tries = 0; tries < 4; tries++) {
        const collides = placedLabels.some((pl) => Math.abs(pl.x - mx) < (pl.w + w) * 0.52 && Math.abs(pl.y - my) < 18);
        if (!collides) break;
        my += tries % 2 === 0 ? -18 : 22;
      }
      placedLabels.push({ x: mx, y: my, w });

      const lblG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      lblG.setAttribute('transform', `translate(${mx.toFixed(1)}, ${my.toFixed(1)})`);
      lblG.setAttribute('pointer-events', 'none');
      lblG.innerHTML = `
        <rect x="${-w / 2}" y="-9" width="${w}" height="16" rx="8" fill="var(--bg-header)" stroke="${isUp ? '#38bdf8' : isDown ? '#f59e0b' : '#60a5fa'}" stroke-width="1" opacity="0.96"></rect>
        <text x="0" y="2.5" text-anchor="middle" fill="var(--text-primary)" font-family="ui-monospace,monospace" font-size="9.5">${escapeHtml(labelTxt)}</text>
      `;
      g.appendChild(lblG);
    }

    if ((isSel || isErr) && lod > 0) {
      const mx = labelPt.x;
      const my = labelPt.y;
      const badge = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      badge.setAttribute('class', 'edge-delete-badge');
      badge.setAttribute('transform', `translate(${mx.toFixed(1)}, ${my.toFixed(1)})`);
      badge.innerHTML = `
        <circle r="10" fill="var(--bg-900)" stroke="${isErr ? '#f43f5e' : '#60a5fa'}" stroke-width="1.8"></circle>
        <path d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5" stroke="var(--text-primary)" stroke-width="1.8" stroke-linecap="round"></path>
      `;
      badge.addEventListener('click', (e) => {
        e.stopPropagation();
        // Prevent the second click of a midpoint double-click from accidentally deleting the wire
        if (e.detail >= 2 || Date.now() - lastEdgeSelectedAt < 320) {
          const w = clientToWorld(state, e.clientX, e.clientY);
          callbacks.spliceReroute(edge.id, w.x, w.y);
          return;
        }
        callbacks.deleteEdge(edge.id);
      });
      g.appendChild(badge);
    }

    svgLayer.appendChild(g);
  });

  state.perfStats.visibleEdges = visibleEdges;
  state.perfStats.totalEdges = state.edges.length;
  updatePerfBadge(state);
}

export function renderNodes(state: StudioState, callbacks: StudioCallbacks): void {
  const groupsLayer = getRequiredEl('groupsLayer');
  const layer = getRequiredEl('nodesLayer');
  groupsLayer.innerHTML = '';
  layer.innerHTML = '';

  const lod = computeLodLevel(state.zoom);
  state.perfStats.lodLevel = lod;
  getRequiredEl('canvasWorld').dataset.lod = String(lod);

  const shouldCull = state.nodes.length > 35;
  const cullRect = shouldCull ? getViewportWorldRect(state) : null;

  // Track hidden nodes inside collapsed groups
  const collapsedHiddenIds = new Set<string>();
  const groupNodes = state.nodes.filter((n): n is GroupNode => n.kind === 'group');
  groupNodes.forEach((grp) => {
    if (grp.collapsed) {
      getNodesInsideGroup(state.nodes, grp).forEach((ch) => collapsedHiddenIds.add(ch.id));
    }
  });

  // Render Group Frames (culled against frustum)
  groupNodes.forEach((grp) => {
    const gh = grp.collapsed ? 42 : grp.height;
    if (cullRect && !state.selectedNodeIds.has(grp.id)) {
      if (grp.x + grp.width < cullRect.x1 || grp.x > cullRect.x2 || grp.y + gh < cullRect.y1 || grp.y > cullRect.y2) {
        return;
      }
    }
    const insideCount = getNodesInsideGroup(state.nodes, grp).length;
    const isSelected = state.selectedNodeIds.has(grp.id);
    const frame = document.createElement('div');
    frame.className = `graph-group${isSelected ? ' selected' : ''}${grp.collapsed ? ' collapsed' : ''}${grp.sizeLocked ? ' size-locked' : ''}`;
    frame.dataset.nodeId = grp.id;
    frame.style.left = `${grp.x}px`;
    frame.style.top = `${grp.y}px`;
    frame.style.width = `${grp.width}px`;
    frame.style.height = `${gh}px`;
    frame.style.setProperty('--grp-color', grp.color || '#3b82f6');

    frame.innerHTML = `
      <div class="group-header">
        <div class="group-title-wrap">
          <span class="group-dot" style="background:${escapeHtml(grp.color || '#3b82f6')}"></span>
          <span class="group-name">${escapeHtml(grp.name)}</span>
          <span class="group-count">${insideCount}</span>
          ${grp.sizeLocked ? `<span class="node-size-lock-badge" title="Group size locked">🔒</span>` : ''}
        </div>
        <button type="button" class="group-collapse-btn" title="${grp.collapsed ? 'Expand group' : 'Collapse group'}">${grp.collapsed ? '+' : '−'}</button>
      </div>
    `;

    frame.querySelector<HTMLButtonElement>('.group-collapse-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.recordHistory();
      grp.collapsed = !grp.collapsed;
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
    });

    if (lod >= 1 && !grp.collapsed) {
      attachNodeResizeHandles(frame, state, grp, callbacks, renderMinimap);
    }

    frame.querySelector<HTMLElement>('.group-header')?.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      e.stopPropagation();
      const additive = e.shiftKey || e.metaKey || e.ctrlKey;
      if (!state.selectedNodeIds.has(grp.id) || additive) {
        callbacks.selectNode(grp.id, { toggle: additive });
      }
      startMultiNodeDrag(e, state, grp, callbacks);
    });

    frame.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!state.selectedNodeIds.has(grp.id)) callbacks.selectNode(grp.id);
      callbacks.openContextMenu(e.clientX, e.clientY, grp.id);
    });

    groupsLayer.appendChild(frame);
  });

  // Render Visible Node Cards (Frustum Culling + 3-Tier LOD + Causal Wiring Trace + Execution Path Overlay)
  const traceActive = state.wiringTraceEnabled && state.selectedNodeIds.size > 0;
  const trace = traceActive ? computeCausalTrace(state, state.selectedNodeIds) : null;
  const curTraceEntry = state.runtimeTrace[state.runtimeTraceIndex] ?? null;
  const activeStepNodeId =
    curTraceEntry && state.debug.activePathStep >= 0
      ? curTraceEntry.executionSteps[state.debug.activePathStep]?.nodeId ?? null
      : null;
  const showExecBadges = Boolean(curTraceEntry && (curTraceEntry.step > 0 || state.debug.activePathStep >= 0));
  const traceChip = document.getElementById('canvasTraceChip');
  if (traceChip) {
    if (trace) {
      traceChip.hidden = false;
      traceChip.textContent = `Trace: ${trace.upstreamNodeIds.size}↑ upstream • ${trace.downstreamNodeIds.size}↓ downstream`;
    } else {
      traceChip.hidden = true;
    }
  }
  let lastTapNodeId: string | null = null;
  let lastTapTime = 0;
  let visibleCount = 0;
  const totalNonGroup = state.nodes.filter((n) => n.kind !== 'group').length;

  state.nodes.forEach((node) => {
    if (node.kind === 'group' || collapsedHiddenIds.has(node.id)) return;

    const effSize = getEffectiveNodeSize(node);
    const nw = effSize.width;
    const nh = effSize.height;
    const isSelected = state.selectedNodeIds.has(node.id);
    const isWiringSrc = state.wiring?.nodeId === node.id;

    if (cullRect && !isSelected && !isWiringSrc) {
      if (node.x + nw < cullRect.x1 || node.x > cullRect.x2 || node.y + nh < cullRect.y1 || node.y > cullRect.y2) {
        return;
      }
    }
    visibleCount++;

    const card = document.createElement('div');
    const catClass = node.category === 'view' ? `node-view node-view-${node.kind}` : `node-${node.kind}`;
    const hasErr = state.invalidNodeIds.has(node.id);
    const hasBp = state.debug.breakpoints.has(node.id);
    const execOrder = showExecBadges ? curTraceEntry?.stepOrderByNode?.[node.id] ?? 0 : 0;
    const isDebugActive = activeStepNodeId === node.id;
    const isUp = Boolean(trace && trace.upstreamNodeIds.has(node.id));
    const isDown = Boolean(trace && trace.downstreamNodeIds.has(node.id));
    const isDim = Boolean(trace && !isSelected && !isUp && !isDown && !isDebugActive && !execOrder);
    const rawCardW = isDesignArtboardNode(node) ? node.cardWidth : node.width;
    const rawCardH = isDesignArtboardNode(node) ? node.cardHeight : node.height;
    const hasCustomW = node.kind !== 'reroute' && rawCardW !== undefined && rawCardW > 0;
    const hasCustomH = node.kind !== 'reroute' && rawCardH !== undefined && rawCardH > 0;
    const isCustomSized = hasCustomW || hasCustomH;
    const isTallNode = hasCustomH && effSize.height >= 150 && node.kind !== 'app_preview' && node.kind !== 'template_preview';
    card.className = `graph-node ${catClass} lod-${lod}${isSelected ? ' selected' : ''}${hasErr ? ' has-error' : ''}${hasBp ? ' has-bp' : ''}${execOrder ? ' exec-touched' : ''}${isDebugActive ? ' debug-current-step' : ''}${isUp ? ' trace-upstream' : ''}${isDown ? ' trace-downstream' : ''}${isDim ? ' trace-dimmed' : ''}${isCustomSized ? ' is-custom-sized' : ''}${isTallNode ? ' is-tall-node' : ''}${node.sizeLocked ? ' size-locked' : ''}`;
    card.dataset.nodeId = node.id;
    card.style.left = `${node.x}px`;
    card.style.top = `${node.y}px`;

    // Compact Reroute Waypoint Node
    const execBadge = execOrder
      ? `<span class="node-exec-badge${isDebugActive ? ' current' : ''}" title="Execution path step #${execOrder}">#${execOrder}</span>`
      : '';

    if (node.kind === 'reroute') {
      card.innerHTML = `
        ${execBadge}
        <span class="port-dot reroute-in" data-port-node="${node.id}" data-port-id="in" data-port-dir="in" title="Reroute input"></span>
        <span class="reroute-core" title="Reroute waypoint (drag to shape wire)"></span>
        <span class="port-dot reroute-out" data-port-node="${node.id}" data-port-id="out" data-port-dir="out" title="Reroute output"></span>
      `;
    } else if (lod === 0) {
      // Macro LOD 0: ultra-lightweight block for 60 FPS overview preserving exact effSize box (zero jump across zoom thresholds!)
      card.style.width = `${effSize.width}px`;
      card.style.minHeight = `${effSize.height}px`;
      const kindIco0 = renderNodeKindIcon(node.kind, {
        size: 13,
        partKind: node.kind === 'tpl_part' ? node.partKind : undefined
      });
      card.innerHTML = `
        ${execBadge}
        <div class="node-header">
          <div class="node-title-wrap">
            <span class="node-kind-icon-wrap" title="${escapeHtml(node.kind)}">${kindIco0}</span>
            <span class="node-name" title="${escapeHtml(node.name)}">${escapeHtml(node.name)}</span>
          </div>
        </div>
      `;
    } else {
      const ports = getNodePorts(node);
      const inputsHtml = ports.inputs
        .map((p) => {
          const isActive =
            state.wiring &&
            state.wiring.nodeId === node.id &&
            state.wiring.portId === p.id &&
            state.wiring.dir === 'in';
          const isCompat =
            state.wiring &&
            state.wiring.dir === 'out' &&
            state.wiring.nodeId !== node.id &&
            isPortCompatible({ portType: state.wiring.portType }, p);
          return `
            <div class="port-row in">
              <span class="port-dot${isActive ? ' active-wire' : ''}${isCompat ? ' compatible-target' : ''}"
                    style="background:${p.color}"
                    data-port-node="${node.id}"
                    data-port-id="${p.id}"
                    data-port-dir="in"
                    title="Input port '${p.id}' (accepts: ${(p.accepts ?? []).join(' | ')})"></span>
              ${lod === 2 ? `<span>${escapeHtml(p.label)}</span>` : ''}
            </div>`;
        })
        .join('');

      const outputsHtml = ports.outputs
        .map((p) => {
          const isActive =
            state.wiring &&
            state.wiring.nodeId === node.id &&
            state.wiring.portId === p.id &&
            state.wiring.dir === 'out';
          const isCompat =
            state.wiring &&
            state.wiring.dir === 'in' &&
            state.wiring.nodeId !== node.id &&
            isPortCompatible(
              p,
              findPortDef(getNodeById(state.nodes, state.wiring.nodeId), state.wiring.portId, 'in')
            );
          return `
            <div class="port-row out">
              ${lod === 2 ? `<span>${escapeHtml(p.label)}</span>` : ''}
              <span class="port-dot${isActive ? ' active-wire' : ''}${isCompat ? ' compatible-target' : ''}"
                    style="background:${p.color}"
                    data-port-node="${node.id}"
                    data-port-id="${p.id}"
                    data-port-dir="out"
                    title="Output port '${p.id}' (type: ${p.portType})"></span>
            </div>`;
        })
        .join('');

      const previewText = getNodeDisplayPreview(state, node);
      let actionChip = '';
      if (isLogicEditable(node) && isSubProgramDrillable(node)) {
        const subHint =
          node.kind === 'doc_fragment'
            ? 'Edit Reusable Rich Text Fragment Sub-Program (double-click)'
            : `Edit ${node.name} Visual Sub-Program Graph`;
        actionChip = `<button type="button" class="node-action-chip" data-open-logic="${node.id}" title="Edit Expression in Visual Logic Node Editor">${renderIcon('functionFx', { size: 11 })}</button><button type="button" class="node-action-chip sub" data-open-sub="${node.id}" title="${subHint}">${renderIcon('arrowUpRight', { size: 11 })}</button>`;
      } else if (isLogicEditable(node)) {
        actionChip = `<button type="button" class="node-action-chip" data-open-logic="${node.id}" title="Open Visual Logic Node Editor (double-click)">${renderIcon('functionFx', { size: 11 })}</button>`;
      } else if (node.kind === 'control_template') {
        actionChip = `<button type="button" class="node-action-chip" data-open-tpl="${node.id}" title="Open Visual Control Template Designer (double-click)">${renderIcon('template', { size: 11 })}</button>`;
      } else if (node.kind === 'templated_control') {
        actionChip = `<button type="button" class="node-action-chip" data-open-tpl="${node.id}" title="Edit Wired Control Template Visually">${renderIcon('template', { size: 11 })}</button>`;
      } else if (isSubProgramDrillable(node)) {
        const subHint =
          node.kind === 'drawing_context'
            ? 'Edit DrawingContext Sub-Program Graph (double-click)'
            : node.kind === 'draw_group_2d'
              ? 'Edit 2D DrawGroup Sub-Program Graph (double-click)'
              : node.kind === 'transform_3d'
                ? 'Edit 3D Transform Sub-Program Graph (double-click)'
                : node.kind === 'di_module'
                  ? 'Edit Reusable DI Module Sub-Program (double-click)'
                  : node.kind === 'doc_fragment'
                    ? 'Edit Reusable Rich Text Fragment Sub-Program (double-click)'
                    : node.category === 'domain' || node.kind.startsWith('doc_') || node.kind === 'rich_document'
                      ? `Edit ${node.name} Visual Sub-Program Graph (double-click)`
                      : 'Enter Sub-Program Editor (double-click)';
        actionChip = `<button type="button" class="node-action-chip sub" data-open-sub="${node.id}" title="${subHint}">${renderIcon('arrowUpRight', { size: 11 })}</button>`;
      } else if (node.kind === 'module_ref' && node.targetModuleId) {
        actionChip = `<button type="button" class="node-action-chip sub" data-open-ref="${node.targetModuleId}" title="Open Referenced Module '${escapeHtml(node.targetModuleName)}'">${renderIcon('arrowUpRight', { size: 11 })}</button>`;
      } else if (node.kind === 'portal_in' || node.kind === 'portal_out') {
        actionChip = `<button type="button" class="node-action-chip portal" data-jump-portal="${node.id}" title="Jump to matching portal channel">${renderIcon('swap', { size: 11 })}</button>`;
      }

      const bpBtn = `<button type="button" class="node-bp-btn${hasBp ? ' set' : ''}" data-toggle-bp="${node.id}" title="${hasBp ? 'Remove breakpoint (F9)' : 'Set debugger breakpoint (F9)'}" aria-label="Toggle breakpoint"></button>`;

      const isLivePreviewCard = node.kind === 'app_preview' || node.kind === 'template_preview';
      if (isLivePreviewCard) {
        card.style.width = `${effSize.width}px`;
      } else {
        if (hasCustomW) card.style.width = `${effSize.width}px`;
        if (hasCustomH) card.style.minHeight = `${effSize.height}px`;
      }
      const lockBadge = node.sizeLocked ? `<span class="node-size-lock-badge" title="Size locked">${renderIcon('lock', { size: 10 })}</span>` : '';

      const hasActions = actionChip.length > 0;
      const typeLabel = getNodeHeaderType(node);
      const kindIco = renderNodeKindIcon(node.kind, {
        size: 13,
        partKind: node.kind === 'tpl_part' ? node.partKind : undefined
      });
      card.innerHTML = `
        ${execBadge}
        <div class="node-header">
          <div class="node-title-wrap">
            ${bpBtn}
            <span class="node-kind-icon-wrap" title="${escapeHtml(node.kind)}">${kindIco}</span>
            <span class="node-name" title="${escapeHtml(node.name)}">${escapeHtml(node.name)}</span>
          </div>
          <div class="node-header-right${hasActions ? ' has-actions' : ''}">
            ${lockBadge}
            ${hasActions ? `<span class="node-header-actions">${actionChip}</span>` : ''}
            <span class="node-type-pill" title="${escapeHtml(typeLabel)}">${escapeHtml(typeLabel)}</span>
          </div>
        </div>
        <div class="node-body">
          ${!isLivePreviewCard ? `<div class="node-code-preview" title="${escapeHtml(previewText)}">${escapeHtml(previewText)}</div>` : ''}
          ${lod >= 1 && isLivePreviewCard ? `<div class="node-live-preview-host" data-live-preview-node="${node.id}"></div>` : ''}
          <div class="node-ports">
            <div class="ports-col inputs">${inputsHtml}</div>
            <div class="ports-col outputs">${outputsHtml}</div>
          </div>
        </div>
      `;

      if (lod >= 1 && isLivePreviewCard) {
        const pHost = card.querySelector<HTMLElement>('[data-live-preview-node]');
        if (pHost) {
          if (node.kind === 'app_preview') {
            mountAppPreviewNodeBody(pHost, state, node, callbacks);
          } else {
            mountTemplatePreviewNodeBody(pHost, state, node, callbacks);
          }
        }
      }

      // Attach universal 8-handle resizer to every resizable node card (LOD 1 & 2)
      attachNodeResizeHandles(card, state, node, callbacks, renderMinimap);
    }

    card.querySelector<HTMLButtonElement>('[data-toggle-bp]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.toggleBreakpoint(node.id);
    });
    card.querySelector<HTMLButtonElement>('[data-open-logic]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.openLogicEditor(node.id);
    });
    card.querySelector<HTMLButtonElement>('[data-open-tpl]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.openTemplateEditor(node.id);
    });
    card.querySelector<HTMLButtonElement>('[data-open-sub]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.enterSubProgram(node.id);
    });
    card.querySelector<HTMLButtonElement>('[data-open-ref]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetId = (e.currentTarget as HTMLButtonElement).dataset.openRef;
      if (targetId) callbacks.openModuleTab(targetId);
    });
    card.querySelector<HTMLButtonElement>('[data-jump-portal]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.jumpToPortalPeer(node.id);
    });

    card.addEventListener('dblclick', (e) => {
      const t = e.target as HTMLElement;
      if (t.classList.contains('port-dot') || t.classList.contains('resize-handle')) return;
      e.stopPropagation();
      if (isLogicEditable(node)) callbacks.openLogicEditor(node.id);
      else if (node.kind === 'control_template') callbacks.openTemplateEditor(node.id);
      else if (isSubProgramDrillable(node)) callbacks.enterSubProgram(node.id);
      else if (node.kind === 'module_ref' && node.targetModuleId) callbacks.openModuleTab(node.targetModuleId);
      else if (node.kind === 'portal_in' || node.kind === 'portal_out') callbacks.jumpToPortalPeer(node.id);
    });

    card.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!state.selectedNodeIds.has(node.id)) callbacks.selectNode(node.id);
      callbacks.openContextMenu(e.clientX, e.clientY, node.id);
    });

    card.addEventListener('pointerdown', (e) => {
      if (e.button === 1 || isSpacePressed) return; // Allow Space+Drag or Middle-Click pan right through nodes!
      if (e.button === 2) return;
      if (
        e.target instanceof HTMLElement &&
        (e.target.classList.contains('port-dot') || e.target.classList.contains('resize-handle') || e.target.closest('button'))
      ) {
        return;
      }
      e.stopPropagation();

      if (e.pointerType === 'touch') {
        const now = Date.now();
        if (lastTapNodeId === node.id && now - lastTapTime < 340) {
          lastTapNodeId = null;
          if (isLogicEditable(node)) callbacks.openLogicEditor(node.id);
          else if (node.kind === 'control_template') callbacks.openTemplateEditor(node.id);
          else if (isSubProgramDrillable(node)) callbacks.enterSubProgram(node.id);
          else if (node.kind === 'module_ref' && node.targetModuleId) callbacks.openModuleTab(node.targetModuleId);
          return;
        }
        lastTapNodeId = node.id;
        lastTapTime = now;
      }

      const additive = e.shiftKey || e.metaKey || e.ctrlKey;
      if (additive) {
        callbacks.selectNode(node.id, { toggle: true });
      } else if (!state.selectedNodeIds.has(node.id)) {
        callbacks.selectNode(node.id);
      }

      let longPressTimer: number | null = null;
      if (e.pointerType === 'touch') {
        const startX = e.clientX;
        const startY = e.clientY;
        longPressTimer = window.setTimeout(() => {
          callbacks.openContextMenu(startX, startY, node.id);
        }, 520);
        const cancelLongPress = (ev: PointerEvent) => {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 10 && longPressTimer) {
            window.clearTimeout(longPressTimer);
            longPressTimer = null;
          }
        };
        const endLongPress = () => {
          if (longPressTimer) window.clearTimeout(longPressTimer);
          window.removeEventListener('pointermove', cancelLongPress);
          window.removeEventListener('pointerup', endLongPress);
          window.removeEventListener('pointercancel', endLongPress);
        };
        window.addEventListener('pointermove', cancelLongPress);
        window.addEventListener('pointerup', endLongPress);
        window.addEventListener('pointercancel', endLongPress);
      }

      startMultiNodeDrag(e, state, node, callbacks);
    });

    card.querySelectorAll<HTMLElement>('.port-dot').forEach((dot) => {
      dot.addEventListener('pointerdown', (e) => {
        if (e.button === 1 || isSpacePressed) return;
        e.stopPropagation();
        const portNode = dot.dataset.portNode;
        const portId = dot.dataset.portId;
        const portDir = dot.dataset.portDir as 'in' | 'out' | undefined;
        if (portNode && portId && portDir) {
          handlePortPointerDown(e, state, callbacks, portNode, portId, portDir);
        }
      });
    });

    layer.appendChild(card);
  });

  state.perfStats.visibleNodes = visibleCount;
  state.perfStats.totalNodes = totalNonGroup;
  updateSelectionActionBar(state);
  renderMinimap(state);
  requestAnimationFrame(() => renderEdges(state, callbacks));
}

export function initCanvasEvents(state: StudioState, callbacks: StudioCallbacks): void {
  const viewport = getRequiredEl('canvasViewport');
  const wirePreview = document.getElementById('wirePreview');
  const marqueeBox = getRequiredEl('marqueeBox');
  const coordsChip = document.getElementById('canvasCoordsChip');

  // Initialize full Palette & Solution Explorer pointer drag-and-drop with live preview & wire splitting
  initPaletteAndExplorerDragDrop(state, callbacks, geometryHelpers);

  // Space-to-Pan global modifier + Keyboard Canvas Panning (Alt+Arrows always, or bare Arrows when nothing selected)
  window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    const isTyping =
      ['input', 'textarea', 'select', 'button'].includes(tag) ||
      Boolean((document.activeElement as HTMLElement | null)?.isContentEditable) ||
      Boolean(document.querySelector('dialog[open]'));
    if (isTyping) return;

    if (e.code === 'Space' && !e.repeat) {
      isSpacePressed = true;
      viewport.classList.add('space-panning');
      return;
    }

    // Keyboard camera pan when Graph Canvas is visible
    if (
      (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
      !e.ctrlKey &&
      !e.metaKey &&
      viewport.offsetParent !== null &&
      !viewport.closest('[hidden]') &&
      (e.altKey || state.selectedNodeIds.size === 0)
    ) {
      // Only handle when focus isn't inside Explorer/Design/Timeline panels
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl?.closest('#solutionPanel, #vdStageHost, #timelinePanel, .context-menu')) return;
      e.preventDefault();
      const step = e.shiftKey ? 140 : 64;
      if (e.key === 'ArrowLeft') state.panX += step;
      if (e.key === 'ArrowRight') state.panX -= step;
      if (e.key === 'ArrowUp') state.panY += step;
      if (e.key === 'ArrowDown') state.panY -= step;
      applyCanvasTransform(state, callbacks);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code !== 'Space') return;
    isSpacePressed = false;
    viewport.classList.remove('space-panning');
  });
  window.addEventListener('blur', () => {
    isSpacePressed = false;
    viewport.classList.remove('space-panning');
  });

  // Universal Capture-Phase Pan Gestures (Middle-Mouse Drag, Space+Drag, Alt+Drag, Right-Click Drag >= 5px)
  attachUniversalPanGestures(viewport, {
    isSpaceHeld: () => isSpacePressed,
    onPanBy: (dx, dy) => {
      if (pinchState) return;
      state.panX += dx;
      state.panY += dy;
      applyCanvasTransform(state, callbacks);
    }
  });

  // Interactive Minimap click & drag camera panning
  const minimapCanvas = document.getElementById('canvasMinimap') as HTMLCanvasElement | null;
  if (minimapCanvas) {
    const panToMinimapEvent = (ev: PointerEvent) => {
      const rect = minimapCanvas.getBoundingClientRect();
      const mx = ((ev.clientX - rect.left) / rect.width) * minimapCanvas.width;
      const my = ((ev.clientY - rect.top) / rect.height) * minimapCanvas.height;
      const { minX, minY, scale, offsetX, offsetY } = minimapBoundsCache;
      const worldX = (mx - offsetX) / scale + minX;
      const worldY = (my - offsetY) / scale + minY;
      const vpRect = viewport.getBoundingClientRect();
      state.panX = Math.round(vpRect.width / 2 - worldX * state.zoom);
      state.panY = Math.round(vpRect.height / 2 - worldY * state.zoom);
      applyCanvasTransform(state, callbacks);
    };
    minimapCanvas.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      panToMinimapEvent(e);
      const onMove = (ev: PointerEvent) => panToMinimapEvent(ev);
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }

  // Active touch pointers for pinch-to-zoom & two-finger pan
  const activeTouches = new Map<number, { x: number; y: number }>();
  let pinchState: {
    startDist: number;
    startZoom: number;
    startMidX: number;
    startMidY: number;
    startPanX: number;
    startPanY: number;
  } | null = null;

  const beginCanvasPan = (e: PointerEvent) => {
    viewport.classList.add('panning');
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = state.panX;
    const oy = state.panY;

    function onMove(ev: PointerEvent): void {
      if (pinchState) return;
      state.panX = ox + (ev.clientX - sx);
      state.panY = oy + (ev.clientY - sy);
      applyCanvasTransform(state, callbacks);
    }

    function onUp(): void {
      viewport.classList.remove('panning');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  viewport.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') {
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouches.size === 2) {
        const pts = [...activeTouches.values()];
        const rect = viewport.getBoundingClientRect();
        pinchState = {
          startDist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
          startZoom: state.zoom,
          startMidX: (pts[0].x + pts[1].x) / 2 - rect.left,
          startMidY: (pts[0].y + pts[1].y) / 2 - rect.top,
          startPanX: state.panX,
          startPanY: state.panY
        };
        return;
      }
    }

    // Middle-click or Space+Left-Click pans infinite canvas from ANYWHERE (even over nodes!)
    if (e.button === 1 || (e.button === 0 && isSpacePressed)) {
      e.preventDefault();
      beginCanvasPan(e);
      return;
    }

    if (e.button === 2) return;
    if (e.target !== viewport && (e.target as HTMLElement).id !== 'canvasWorld') return;
    if (state.wiring) {
      // Wire-to-empty-space Smart Node Picker (infinite negative/positive coords supported!)
      const world = clientToWorld(state, e.clientX, e.clientY);
      callbacks.openQuickWirePicker(e.clientX, e.clientY, {
        x: Math.round(world.x),
        y: Math.round(world.y)
      });
      return;
    }

    const useMarquee = state.interactionMode === 'select' || e.shiftKey;
    if (useMarquee) {
      const vpRect = viewport.getBoundingClientRect();
      const startX = e.clientX - vpRect.left;
      const startY = e.clientY - vpRect.top;
      if (!e.shiftKey) {
        state.selectedNodeIds.clear();
        state.selectedEdgeId = null;
      }

      marqueeBox.hidden = false;
      marqueeBox.style.left = `${startX}px`;
      marqueeBox.style.top = `${startY}px`;
      marqueeBox.style.width = '0px';
      marqueeBox.style.height = '0px';

      const onMove = (ev: PointerEvent) => {
        const curX = ev.clientX - vpRect.left;
        const curY = ev.clientY - vpRect.top;
        marqueeBox.style.left = `${Math.min(startX, curX)}px`;
        marqueeBox.style.top = `${Math.min(startY, curY)}px`;
        marqueeBox.style.width = `${Math.abs(curX - startX)}px`;
        marqueeBox.style.height = `${Math.abs(curY - startY)}px`;
      };

      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        marqueeBox.hidden = true;

        const curX = ev.clientX - vpRect.left;
        const curY = ev.clientY - vpRect.top;
        const rx1 = (Math.min(startX, curX) - state.panX) / state.zoom;
        const ry1 = (Math.min(startY, curY) - state.panY) / state.zoom;
        const rx2 = (Math.max(startX, curX) - state.panX) / state.zoom;
        const ry2 = (Math.max(startY, curY) - state.panY) / state.zoom;

        const nextSel = new Set<string>(e.shiftKey ? state.selectedNodeIds : []);
        state.nodes.forEach((n) => {
          const sz = getEffectiveNodeSize(n);
          const overlaps = n.x < rx2 && n.x + sz.width > rx1 && n.y < ry2 && n.y + sz.height > ry1;
          if (overlaps) nextSel.add(n.id);
        });
        callbacks.setSelection(nextSel);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    // Standard Canvas Pan
    state.selectedNodeIds.clear();
    state.selectedEdgeId = null;
    callbacks.renderInspector();
    callbacks.renderNodes();
    beginCanvasPan(e);
  });

  viewport.addEventListener('pointermove', (e) => {
    if (coordsChip) {
      const w = clientToWorld(state, e.clientX, e.clientY);
      coordsChip.textContent = `${Math.round(w.x)}, ${Math.round(w.y)}`;
    }

    if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouches.size === 2 && pinchState) {
        const pts = [...activeTouches.values()];
        const rect = viewport.getBoundingClientRect();
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
        const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
        const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, pinchState.startZoom * (dist / pinchState.startDist)));
        const scaleRatio = newZoom / pinchState.startZoom;
        state.zoom = newZoom;
        state.panX = midX - (pinchState.startMidX - pinchState.startPanX) * scaleRatio;
        state.panY = midY - (pinchState.startMidY - pinchState.startPanY) * scaleRatio;
        applyCanvasTransform(state, callbacks);
        return;
      }
    }

    if (!state.wiring || !wirePreview) return;
    clearWireSnapHighlights();
    const snapped = findSnappedPortTarget(state, e.clientX, e.clientY);
    let mx: number;
    let my: number;
    if (snapped) {
      mx = snapped.worldX;
      my = snapped.worldY;
      snapped.dotEl?.classList.add('drop-snap-target');
      snapped.nodeEl?.classList.add('wire-body-target');
    } else {
      const world = clientToWorld(state, e.clientX, e.clientY);
      mx = world.x;
      my = world.y;
    }
    const { startX, startY, dir } = state.wiring;
    const d =
      dir === 'out'
        ? makeBezierPath(startX, startY, mx, my, 2, state.wireRoutingMode)
        : makeBezierPath(mx, my, startX, startY, 2, state.wireRoutingMode);
    wirePreview.style.display = 'block';
    wirePreview.setAttribute('d', d);
  });

  const clearTouch = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      activeTouches.delete(e.pointerId);
      if (activeTouches.size < 2) pinchState = null;
    }
  };
  viewport.addEventListener('pointerup', clearTouch);
  viewport.addEventListener('pointercancel', clearTouch);

  viewport.addEventListener('contextmenu', (e) => {
    if (e.target !== viewport && (e.target as HTMLElement).id !== 'canvasWorld') return;
    e.preventDefault();
    callbacks.openContextMenu(e.clientX, e.clientY, null);
  });

  const zoomAtViewportPoint = (nextZoomRaw: number, cx: number, cy: number) => {
    const oldZoom = state.zoom;
    const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoomRaw));
    if (Math.abs(newZoom - oldZoom) < 1e-6) return;
    const worldX = (cx - state.panX) / oldZoom;
    const worldY = (cy - state.panY) / oldZoom;
    state.zoom = newZoom;
    state.panX = cx - worldX * newZoom;
    state.panY = cy - worldY * newZoom;
    applyCanvasTransform(state, callbacks);
  };

  const zoomAtViewportCenter = (nextZoomRaw: number) => {
    const rect = viewport.getBoundingClientRect();
    zoomAtViewportPoint(nextZoomRaw, rect.width / 2, rect.height / 2);
  };

  viewport.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const action = classifyWheelAction(e, 1.1);
      if (action.kind === 'pan') {
        state.panX += action.dx;
        state.panY += action.dy;
        applyCanvasTransform(state, callbacks);
        return;
      }
      const rect = viewport.getBoundingClientRect();
      zoomAtViewportPoint(state.zoom * action.factor, e.clientX - rect.left, e.clientY - rect.top);
    },
    { passive: false }
  );

  getRequiredEl('zoomInBtn').addEventListener('click', () => {
    zoomAtViewportCenter(state.zoom * 1.15);
  });
  getRequiredEl('zoomOutBtn').addEventListener('click', () => {
    zoomAtViewportCenter(state.zoom / 1.15);
  });
  getRequiredEl('zoomResetBtn').addEventListener('click', () => {
    zoomAtViewportCenter(1);
  });
  getRequiredEl('fitViewBtn').addEventListener('click', () => fitGraphToView(state, callbacks.renderEdges, callbacks));

  const modePanBtn = getRequiredEl('modePanBtn');
  const modeSelectBtn = getRequiredEl('modeSelectBtn');
  const snapGridBtn = getRequiredEl('snapGridBtn');
  const minimapBtn = getRequiredEl('minimapToggleBtn');
  const wireTraceBtn = document.getElementById('wireTraceBtn');
  const wireModeBtn = document.getElementById('wireModeBtn');

  const syncHudModes = () => {
    modePanBtn.classList.toggle('active', state.interactionMode === 'pan');
    modeSelectBtn.classList.toggle('active', state.interactionMode === 'select');
    viewport.classList.toggle('select-mode', state.interactionMode === 'select');
    snapGridBtn.classList.toggle('active', state.snapToGrid);
    minimapBtn.classList.toggle('active', state.showMinimap);
    if (wireTraceBtn) wireTraceBtn.classList.toggle('active', state.wiringTraceEnabled);
    if (wireModeBtn) {
      wireModeBtn.textContent =
        state.wireRoutingMode === 'bezier' ? 'Curve' : state.wireRoutingMode === 'orthogonal' ? 'Ortho' : 'Line';
    }
    renderMinimap(state);
    updateCanvasHint(state);
  };

  wireTraceBtn?.addEventListener('click', () => {
    state.wiringTraceEnabled = !state.wiringTraceEnabled;
    syncHudModes();
    callbacks.renderNodes();
    showToast(state.wiringTraceEnabled ? 'Causal Wiring Trace enabled' : 'Causal Wiring Trace muted');
  });

  wireModeBtn?.addEventListener('click', () => {
    const order: WireRoutingMode[] = ['bezier', 'orthogonal', 'straight'];
    state.wireRoutingMode = order[(order.indexOf(state.wireRoutingMode) + 1) % order.length];
    syncHudModes();
    callbacks.renderEdges();
    showToast(`Wire routing: ${state.wireRoutingMode}`);
  });

  modePanBtn.addEventListener('click', () => {
    state.interactionMode = 'pan';
    syncHudModes();
  });
  modeSelectBtn.addEventListener('click', () => {
    state.interactionMode = 'select';
    syncHudModes();
  });
  snapGridBtn.addEventListener('click', () => {
    state.snapToGrid = !state.snapToGrid;
    syncHudModes();
    showToast(state.snapToGrid ? 'Snap-to-Grid enabled (20px)' : 'Snap-to-Grid disabled');
  });
  minimapBtn.addEventListener('click', () => {
    state.showMinimap = !state.showMinimap;
    if (state.showMinimap && state.minimapMinimized) {
      state.minimapMinimized = false;
      try { localStorage.setItem('leanui-minimap-minimized', '0'); } catch { /* ignore */ }
    }
    syncHudModes();
  });

  const minimapHeader = document.getElementById('minimapHeader');
  const minimapMinimizeBtn = document.getElementById('minimapMinimizeBtn');
  const minimapCloseBtn = document.getElementById('minimapCloseBtn');
  const setMinimapMinimized = (minimized: boolean) => {
    state.minimapMinimized = minimized;
    try { localStorage.setItem('leanui-minimap-minimized', minimized ? '1' : '0'); } catch { /* ignore */ }
    syncHudModes();
  };
  minimapHeader?.addEventListener('pointerdown', (e) => e.stopPropagation());
  minimapHeader?.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (state.minimapMinimized) setMinimapMinimized(false);
  });
  minimapHeader?.addEventListener('dblclick', (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    setMinimapMinimized(!state.minimapMinimized);
  });
  minimapMinimizeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setMinimapMinimized(!state.minimapMinimized);
  });
  minimapCloseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.showMinimap = false;
    syncHudModes();
  });

  getRequiredEl('canvasMenuBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const btn = e.currentTarget as HTMLElement;
    const wireLabel =
      state.wireRoutingMode === 'bezier' ? 'Curve (Bezier)' : state.wireRoutingMode === 'orthogonal' ? 'Orthogonal' : 'Straight';
    openAnchoredToolbarMenu(
      btn,
      [
        { kind: 'heading', label: 'Graph Canvas Options' },
        {
          id: 'ch_trace',
          label: 'Causal Wiring Trace',
          checked: state.wiringTraceEnabled,
          onSelect: () => wireTraceBtn?.click()
        },
        {
          id: 'ch_map',
          label: 'Show Minimap',
          checked: state.showMinimap,
          onSelect: () => minimapBtn.click()
        },
        {
          id: 'ch_wire',
          icon: '〰',
          label: `Wire Routing: ${wireLabel}`,
          onSelect: () => wireModeBtn?.click()
        },
        { kind: 'separator' },
        {
          id: 'ch_autosize',
          icon: '⊡',
          label: 'Auto-Size All Nodes',
          onSelect: () => document.getElementById('autoSizeAllBtn')?.click()
        },
        {
          id: 'ch_export',
          icon: '🖼',
          label: 'Export Diagram (SVG / PNG / PDF)…',
          tone: 'accent',
          onSelect: () => document.getElementById('exportDiagramHudBtn')?.click()
        },
        { kind: 'separator' },
        {
          id: 'ch_fullctx',
          icon: '⋯',
          label: 'More Canvas Actions…',
          onSelect: () => {
            const rect = btn.getBoundingClientRect();
            callbacks.openContextMenu(rect.left, rect.top - 10, null);
          }
        }
      ],
      'graph-hud-options'
    );
  });

  syncHudModes();
}
