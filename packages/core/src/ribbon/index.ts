import { ExprEngine } from '../expr/index.js';
import type {
  ControlTemplateNode,
  GraphEdge,
  GraphNode,
  RibbonBackstageItemDef,
  RibbonButtonKind,
  RibbonButtonNode,
  RibbonButtonSize,
  RibbonGalleryItemDef,
  RibbonGalleryNode,
  RibbonGroupNode,
  RibbonLayoutMode,
  RibbonMenuItemDef,
  RibbonNode,
  RibbonTabNode,
  RibbonTheme,
  RuntimeStateMap,
  SpecGraph
} from '../types.js';

/* =========================================================================
 * OFFICE-COMPATIBLE COMPOSABLE RIBBON RUNTIME RESOLVER & VIEWMODEL BINDER
 * ========================================================================= */

export interface ResolvedRibbonCommand {
  id: string;
  nodeId: string;
  commandId: string;
  label: string;
  icon: string;
  buttonKind: RibbonButtonKind;
  size: RibbonButtonSize;
  keyTip: string;
  shortcut?: string;
  screenTipTitle: string;
  screenTipBody: string;
  checked: boolean;
  disabled: boolean;
  value: string;
  actionExpr?: string;
  wiredActionName?: string;
  menuItems: RibbonMenuItemDef[];
  options: string[];
  pinToQat: boolean;
  templateName?: string;
  templateNode?: ControlTemplateNode | null;
}

export interface ResolvedRibbonGallery {
  id: string;
  nodeId: string;
  galleryId: string;
  title: string;
  columns: number;
  itemWidthPx: number;
  selectedValue: string;
  allowExpandPopover: boolean;
  items: RibbonGalleryItemDef[];
  wiredActionName?: string;
  templateName?: string;
  templateNode?: ControlTemplateNode | null;
}

export type ResolvedRibbonGroupEntry =
  | { entryKind: 'button'; command: ResolvedRibbonCommand }
  | { entryKind: 'gallery'; gallery: ResolvedRibbonGallery };

export interface ResolvedRibbonGroup {
  id: string;
  nodeId: string;
  groupId: string;
  label: string;
  icon?: string;
  showDialogLauncher: boolean;
  dialogActionName?: string;
  collapsePriority: number;
  templateName?: string;
  entries: ResolvedRibbonGroupEntry[];
}

export interface ResolvedRibbonTab {
  id: string;
  nodeId: string;
  tabId: string;
  label: string;
  keyTip: string;
  contextualGroup?: string;
  contextualColorHex?: string;
  visible: boolean;
  order: number;
  groups: ResolvedRibbonGroup[];
}

export interface ResolvedRibbonModel {
  nodeId: string;
  name: string;
  appTitle: string;
  documentTitle: string;
  accentHex: string;
  theme: RibbonTheme;
  layoutMode: RibbonLayoutMode;
  collapsible: boolean;
  collapsed: boolean;
  showQat: boolean;
  qatPosition: 'above' | 'below';
  showSearch: boolean;
  searchPlaceholder: string;
  showFileBackstage: boolean;
  fileLabel: string;
  backstageItems: RibbonBackstageItemDef[];
  showKeyTips: boolean;
  activeTabId: string;
  templateName?: string;
  templateNode: ControlTemplateNode | null;
  qatCommands: ResolvedRibbonCommand[];
  tabs: ResolvedRibbonTab[];
  visibleTabs: ResolvedRibbonTab[];
}

export interface RibbonSearchHit {
  tabId: string;
  tabLabel: string;
  groupLabel: string;
  commandId: string;
  label: string;
  icon: string;
  shortcut?: string;
  keyTip?: string;
  actionExpr?: string;
  wiredActionName?: string;
  kind: 'command' | 'menu_item' | 'gallery_item' | 'backstage';
}

export interface RibbonCustomizationConfig {
  version: 1;
  ribbonName: string;
  layoutMode: RibbonLayoutMode;
  qatPosition: 'above' | 'below';
  collapsed: boolean;
  qatCommandIds: string[];
  activeTabId: string;
}

function evalRibbonExpr(expr: string | undefined, env: RuntimeStateMap): unknown {
  if (!expr || !expr.trim()) return undefined;
  const trimmed = expr.trim();
  if (trimmed in env) return env[trimmed];
  try {
    const ast = ExprEngine.parse(trimmed);
    return ExprEngine.evaluate(ast, env);
  } catch {
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    return trimmed;
  }
}

export function interpolateRibbonText(raw: string | undefined, env: RuntimeStateMap): string {
  if (!raw) return '';
  return raw.replace(/\{([^{}]+)\}/g, (m, k: string) => {
    const key = k.trim();
    if (key in env) return String(env[key]);
    try {
      const val = ExprEngine.evaluate(ExprEngine.parse(key), env);
      return val !== undefined ? String(val) : m;
    } catch {
      return m;
    }
  });
}

function findWiredActionName(nodeId: string, outPort: string, graph: SpecGraph): string | undefined {
  const edge = graph.edges.find((e) => e.fromNode === nodeId && e.fromPort === outPort);
  if (!edge) return undefined;
  const target = graph.nodes.find((n) => n.id === edge.toNode);
  if (target && target.kind === 'action') return target.name;
  return undefined;
}

function findWiredBool(nodeId: string, inPort: string, graph: SpecGraph, env: RuntimeStateMap): boolean | undefined {
  const edge = graph.edges.find((e) => e.toNode === nodeId && e.toPort === inPort);
  if (!edge) return undefined;
  const src = graph.nodes.find((n) => n.id === edge.fromNode);
  if (!src) return undefined;
  if (src.name in env) return Boolean(env[src.name]);
  return undefined;
}

function findWiredValue(nodeId: string, inPort: string, graph: SpecGraph, env: RuntimeStateMap): unknown {
  const edge = graph.edges.find((e) => e.toNode === nodeId && e.toPort === inPort);
  if (!edge) return undefined;
  const src = graph.nodes.find((n) => n.id === edge.fromNode);
  if (!src) return undefined;
  return src.name in env ? env[src.name] : undefined;
}

function findTemplateNode(nodeId: string, templateName: string | undefined, graph: SpecGraph): ControlTemplateNode | null {
  const edge = graph.edges.find((e) => e.toNode === nodeId && e.toPort === 'template');
  if (edge) {
    const src = graph.nodes.find((n) => n.id === edge.fromNode);
    if (src && src.kind === 'control_template') return src;
  }
  if (templateName) {
    const byName = graph.nodes.find(
      (n): n is ControlTemplateNode =>
        n.kind === 'control_template' && (n.templateName === templateName || n.name === templateName)
    );
    if (byName) return byName;
  }
  return null;
}

function incomingNodes<T extends GraphNode>(
  targetId: string,
  targetPort: string,
  graph: SpecGraph,
  predicate: (n: GraphNode) => n is T
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  const edges = graph.edges.filter((e: GraphEdge) => e.toNode === targetId && e.toPort === targetPort);
  for (const edge of edges) {
    if (seen.has(edge.fromNode)) continue;
    seen.add(edge.fromNode);
    const src = graph.nodes.find((n) => n.id === edge.fromNode);
    if (src && predicate(src)) out.push(src);
  }
  return out;
}

function resolveButton(btn: RibbonButtonNode, graph: SpecGraph, env: RuntimeStateMap): ResolvedRibbonCommand {
  const wiredChecked = findWiredBool(btn.id, 'checked', graph, env);
  const wiredDisabled = findWiredBool(btn.id, 'disabled', graph, env);
  const wiredVal = findWiredValue(btn.id, 'value', graph, env);

  const checked = wiredChecked !== undefined ? wiredChecked : Boolean(evalRibbonExpr(btn.checkedExpr, env));
  const disabled = wiredDisabled !== undefined ? wiredDisabled : Boolean(evalRibbonExpr(btn.disabledExpr, env));
  const rawVal = wiredVal !== undefined ? wiredVal : evalRibbonExpr(btn.valueExpr, env);
  const value = rawVal !== undefined && rawVal !== null ? String(rawVal) : (btn.options?.[0] ?? '');

  return {
    id: btn.id,
    nodeId: btn.id,
    commandId: btn.commandId || btn.name,
    label: interpolateRibbonText(btn.label || btn.name, env),
    icon: btn.icon || '◆',
    buttonKind: btn.buttonKind || 'push',
    size: btn.size || 'large',
    keyTip: (btn.keyTip || '').toUpperCase(),
    shortcut: btn.shortcut,
    screenTipTitle: interpolateRibbonText(btn.screenTipTitle || btn.label || btn.name, env),
    screenTipBody: interpolateRibbonText(btn.screenTipBody || '', env),
    checked,
    disabled,
    value,
    actionExpr: btn.actionExpr,
    wiredActionName: findWiredActionName(btn.id, 'onClick', graph),
    menuItems: (btn.menuItems || []).map((m) => ({
      ...m,
      label: interpolateRibbonText(m.label, env),
      description: m.description ? interpolateRibbonText(m.description, env) : undefined
    })),
    options: btn.options ? [...btn.options] : [],
    pinToQat: Boolean(btn.pinToQat),
    templateName: btn.templateName,
    templateNode: findTemplateNode(btn.id, btn.templateName, graph)
  };
}

function resolveGallery(gal: RibbonGalleryNode, graph: SpecGraph, env: RuntimeStateMap): ResolvedRibbonGallery {
  const wiredSel = findWiredValue(gal.id, 'selected', graph, env);
  const rawSel = wiredSel !== undefined ? wiredSel : evalRibbonExpr(gal.selectedExpr, env);
  const selectedValue = rawSel !== undefined && rawSel !== null ? String(rawSel) : (gal.items?.[0]?.id ?? '');

  return {
    id: gal.id,
    nodeId: gal.id,
    galleryId: gal.galleryId || gal.name,
    title: interpolateRibbonText(gal.title || gal.name, env),
    columns: Math.max(1, Math.min(8, Math.round(gal.columns || 3))),
    itemWidthPx: Math.max(56, Math.min(220, Math.round(gal.itemWidthPx || 82))),
    selectedValue,
    allowExpandPopover: gal.allowExpandPopover !== false,
    items: (gal.items || []).map((it) => ({
      ...it,
      label: interpolateRibbonText(it.label, env),
      previewText: interpolateRibbonText(it.previewText || it.label, env)
    })),
    wiredActionName: findWiredActionName(gal.id, 'onSelect', graph),
    templateName: gal.templateName,
    templateNode: findTemplateNode(gal.id, gal.templateName, graph)
  };
}

/**
 * Resolves a complete Microsoft Office-compatible Ribbon model from a `ribbon` node and its
 * wired `ribbon_tab` -> `ribbon_group` -> `ribbon_button` / `ribbon_gallery` hierarchy,
 * evaluating all live ViewModel expressions and `ControlTemplate` bindings.
 */
export function resolveRibbonModel(
  ribbon: RibbonNode,
  graph: SpecGraph,
  env: RuntimeStateMap
): ResolvedRibbonModel {
  const tabNodes = incomingNodes(ribbon.id, 'tabs', graph, (n): n is RibbonTabNode => n.kind === 'ribbon_tab').sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.x - b.x || a.y - b.y
  );

  const qatButtons = incomingNodes(ribbon.id, 'qat', graph, (n): n is RibbonButtonNode => n.kind === 'ribbon_button').sort(
    (a, b) => a.x - b.x || a.y - b.y
  );

  const tabs: ResolvedRibbonTab[] = tabNodes.map((tab) => {
    const wiredVis = findWiredBool(tab.id, 'visible', graph, env);
    let visible = true;
    if (wiredVis !== undefined) {
      visible = wiredVis;
    } else if (tab.visibleWhenExpr && tab.visibleWhenExpr.trim()) {
      visible = Boolean(evalRibbonExpr(tab.visibleWhenExpr, env));
    }

    const groupNodes = incomingNodes(
      tab.id,
      'groups',
      graph,
      (n): n is RibbonGroupNode => n.kind === 'ribbon_group'
    ).sort((a, b) => a.x - b.x || a.y - b.y);

    const groups: ResolvedRibbonGroup[] = groupNodes.map((grp) => {
      const itemNodes = incomingNodes(
        grp.id,
        'items',
        graph,
        (n): n is RibbonButtonNode | RibbonGalleryNode => n.kind === 'ribbon_button' || n.kind === 'ribbon_gallery'
      ).sort((a, b) => a.x - b.x || a.y - b.y);

      const entries: ResolvedRibbonGroupEntry[] = itemNodes.map((item) =>
        item.kind === 'ribbon_gallery'
          ? { entryKind: 'gallery', gallery: resolveGallery(item, graph, env) }
          : { entryKind: 'button', command: resolveButton(item, graph, env) }
      );

      return {
        id: grp.id,
        nodeId: grp.id,
        groupId: grp.groupId || grp.name,
        label: interpolateRibbonText(grp.label || grp.name, env),
        icon: grp.icon,
        showDialogLauncher: Boolean(grp.showDialogLauncher),
        dialogActionName: grp.dialogActionName || findWiredActionName(grp.id, 'onDialogLaunch', graph),
        collapsePriority: grp.collapsePriority ?? 1,
        templateName: grp.templateName,
        entries
      };
    });

    return {
      id: tab.id,
      nodeId: tab.id,
      tabId: tab.tabId || tab.name,
      label: interpolateRibbonText(tab.label || tab.name, env),
      keyTip: (tab.keyTip || '').toUpperCase(),
      contextualGroup: tab.contextualGroup ? interpolateRibbonText(tab.contextualGroup, env) : undefined,
      contextualColorHex: tab.contextualColorHex,
      visible,
      order: tab.order ?? 0,
      groups
    };
  });

  // Auto-collect QAT commands: explicit `qat` wire first, then any button marked `pinToQat: true`
  const qatMap = new Map<string, ResolvedRibbonCommand>();
  for (const qb of qatButtons) {
    const resolved = resolveButton(qb, graph, env);
    qatMap.set(resolved.commandId, resolved);
  }
  for (const tab of tabs) {
    for (const grp of tab.groups) {
      for (const entry of grp.entries) {
        if (entry.entryKind === 'button' && entry.command.pinToQat && !qatMap.has(entry.command.commandId)) {
          qatMap.set(entry.command.commandId, entry.command);
        }
      }
    }
  }

  const visibleTabs = tabs.filter((t) => t.visible);
  const wiredActiveTab = findWiredValue(ribbon.id, 'activeTab', graph, env);
  const desiredTabId =
    typeof wiredActiveTab === 'string' && wiredActiveTab.trim()
      ? wiredActiveTab.trim()
      : ribbon.activeTabId || visibleTabs[0]?.tabId || '';
  const activeTabId = visibleTabs.some((t) => t.tabId === desiredTabId)
    ? desiredTabId
    : (visibleTabs[0]?.tabId ?? '');

  return {
    nodeId: ribbon.id,
    name: ribbon.name,
    appTitle: interpolateRibbonText(ribbon.appTitle || ribbon.name, env),
    documentTitle: interpolateRibbonText(ribbon.documentTitle || '', env),
    accentHex: ribbon.accentHex || '#185abd',
    theme: ribbon.theme || 'office_light',
    layoutMode: ribbon.layoutMode || 'classic',
    collapsible: ribbon.collapsible !== false,
    collapsed: Boolean(ribbon.collapsed),
    showQat: ribbon.showQat !== false,
    qatPosition: ribbon.qatPosition || 'above',
    showSearch: ribbon.showSearch !== false,
    searchPlaceholder: ribbon.searchPlaceholder || 'Tell me what you want to do…',
    showFileBackstage: ribbon.showFileBackstage !== false,
    fileLabel: ribbon.fileLabel || 'File',
    backstageItems: (ribbon.backstageItems || []).map((b) => ({
      ...b,
      label: interpolateRibbonText(b.label, env),
      description: b.description ? interpolateRibbonText(b.description, env) : undefined
    })),
    showKeyTips: Boolean(ribbon.showKeyTips),
    activeTabId,
    templateName: ribbon.templateName,
    templateNode: findTemplateNode(ribbon.id, ribbon.templateName, graph),
    qatCommands: [...qatMap.values()],
    tabs,
    visibleTabs
  };
}

/**
 * Office "Tell Me" live command search across all visible Ribbon tabs, groups, split menus,
 * galleries, and File Backstage commands.
 */
export function searchRibbonCommands(model: ResolvedRibbonModel, query: string): RibbonSearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: RibbonSearchHit[] = [];

  for (const tab of model.visibleTabs) {
    for (const grp of tab.groups) {
      for (const entry of grp.entries) {
        if (entry.entryKind === 'button') {
          const cmd = entry.command;
          if (cmd.buttonKind === 'separator') continue;
          const hay = `${cmd.label} ${cmd.screenTipTitle} ${cmd.screenTipBody} ${cmd.shortcut ?? ''} ${grp.label} ${tab.label}`.toLowerCase();
          if (hay.includes(q)) {
            hits.push({
              tabId: tab.tabId,
              tabLabel: tab.label,
              groupLabel: grp.label,
              commandId: cmd.commandId,
              label: cmd.label,
              icon: cmd.icon,
              shortcut: cmd.shortcut,
              keyTip: cmd.keyTip,
              actionExpr: cmd.actionExpr,
              wiredActionName: cmd.wiredActionName,
              kind: 'command'
            });
          }
          for (const mi of cmd.menuItems) {
            if (`${mi.label} ${mi.description ?? ''} ${mi.shortcut ?? ''}`.toLowerCase().includes(q)) {
              hits.push({
                tabId: tab.tabId,
                tabLabel: tab.label,
                groupLabel: `${grp.label} › ${cmd.label}`,
                commandId: mi.id,
                label: mi.label,
                icon: mi.icon || cmd.icon,
                shortcut: mi.shortcut,
                actionExpr: mi.actionExpr,
                wiredActionName: mi.actionName,
                kind: 'menu_item'
              });
            }
          }
        } else {
          const gal = entry.gallery;
          for (const gi of gal.items) {
            if (`${gi.label} ${gi.category ?? ''} ${gal.title}`.toLowerCase().includes(q)) {
              hits.push({
                tabId: tab.tabId,
                tabLabel: tab.label,
                groupLabel: `${grp.label} › ${gal.title}`,
                commandId: gi.id,
                label: gi.label,
                icon: 'Aa',
                actionExpr: gi.actionExpr,
                wiredActionName: gal.wiredActionName,
                kind: 'gallery_item'
              });
            }
          }
        }
      }
    }
  }

  for (const bs of model.backstageItems) {
    if (`${bs.label} ${bs.description ?? ''} file`.toLowerCase().includes(q)) {
      hits.push({
        tabId: '__file__',
        tabLabel: model.fileLabel,
        groupLabel: 'Backstage',
        commandId: bs.id,
        label: bs.label,
        icon: bs.icon || '📄',
        actionExpr: bs.actionExpr,
        wiredActionName: bs.actionName,
        kind: 'backstage'
      });
    }
  }

  return hits.slice(0, 14);
}

export function serializeRibbonConfig(model: ResolvedRibbonModel): string {
  const cfg: RibbonCustomizationConfig = {
    version: 1,
    ribbonName: model.name,
    layoutMode: model.layoutMode,
    qatPosition: model.qatPosition,
    collapsed: model.collapsed,
    qatCommandIds: model.qatCommands.map((c) => c.commandId),
    activeTabId: model.activeTabId
  };
  return JSON.stringify(cfg, null, 2);
}

export function parseRibbonConfig(raw: string): RibbonCustomizationConfig | null {
  try {
    const parsed = JSON.parse(raw) as Partial<RibbonCustomizationConfig>;
    if (!parsed || parsed.version !== 1 || typeof parsed.ribbonName !== 'string') return null;
    return {
      version: 1,
      ribbonName: parsed.ribbonName,
      layoutMode: parsed.layoutMode === 'simplified' ? 'simplified' : 'classic',
      qatPosition: parsed.qatPosition === 'below' ? 'below' : 'above',
      collapsed: Boolean(parsed.collapsed),
      qatCommandIds: Array.isArray(parsed.qatCommandIds) ? parsed.qatCommandIds.map(String) : [],
      activeTabId: typeof parsed.activeTabId === 'string' ? parsed.activeTabId : ''
    };
  } catch {
    return null;
  }
}
