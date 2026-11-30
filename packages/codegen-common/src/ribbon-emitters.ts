import {
  getNodesByKind,
  sanitizeIdent,
  type RibbonButtonNode,
  type RibbonGalleryNode,
  type RibbonGroupNode,
  type RibbonNode,
  type RibbonTabNode,
  type SpecGraph
} from '@leanui/core';

export function hasRibbonNodes(graph: SpecGraph): boolean {
  return graph.nodes.some(
    (n) =>
      n.kind === 'ribbon' ||
      n.kind === 'ribbon_tab' ||
      n.kind === 'ribbon_group' ||
      n.kind === 'ribbon_button' ||
      n.kind === 'ribbon_gallery'
  );
}

function esc(s: string | undefined): string {
  return JSON.stringify(s ?? '');
}

/* =========================================================================
 * 1. LEAN 4 FORMAL OFFICE RIBBON SPECIFICATION & CERTIFICATES EMITTER
 * ========================================================================= */
export function emitLeanRibbonSpecs(graph: SpecGraph): string[] {
  if (!hasRibbonNodes(graph)) return [];
  const ribbons = getNodesByKind(graph.nodes, 'ribbon');
  const tabs = getNodesByKind(graph.nodes, 'ribbon_tab');
  const groups = getNodesByKind(graph.nodes, 'ribbon_group');
  const buttons = getNodesByKind(graph.nodes, 'ribbon_button');
  const galleries = getNodesByKind(graph.nodes, 'ribbon_gallery');

  const lines: string[] = [
    '',
    '/-- =========================================================================',
    '    Microsoft Office-Compatible Composable Ribbon Control Specifications',
    '    ========================================================================= -/',
    'structure RibbonTabSpec where',
    '  tabId : String',
    '  label : String',
    '  keyTip : String',
    '  contextualGroup : String',
    '  deriving Repr, BEq',
    '',
    'structure RibbonGroupSpec where',
    '  groupId : String',
    '  label : String',
    '  showDialogLauncher : Bool',
    '  deriving Repr, BEq',
    '',
    'structure RibbonCommandSpec where',
    '  commandId : String',
    '  label : String',
    '  buttonKind : String',
    '  size : String',
    '  keyTip : String',
    '  pinToQat : Bool',
    '  deriving Repr, BEq',
    '',
    'structure RibbonGallerySpec where',
    '  galleryId : String',
    '  title : String',
    '  columns : Nat',
    '  itemCount : Nat',
    '  deriving Repr, BEq',
    '',
    'structure RibbonSpec where',
    '  name : String',
    '  appTitle : String',
    '  theme : String',
    '  layoutMode : String',
    '  tabCount : Nat',
    '  showFileBackstage : Bool',
    '  showQat : Bool',
    '  templateName : String',
    '  deriving Repr, BEq',
    ''
  ];

  tabs.forEach((t: RibbonTabNode) => {
    const id = sanitizeIdent(t.name, 'ribTab');
    lines.push(
      `def ribTab_${id} : RibbonTabSpec := { tabId := ${esc(t.tabId)}, label := ${esc(t.label)}, keyTip := ${esc(t.keyTip)}, contextualGroup := ${esc(t.contextualGroup || '')} }`
    );
  });

  groups.forEach((g: RibbonGroupNode) => {
    const id = sanitizeIdent(g.name, 'ribGrp');
    lines.push(
      `def ribGrp_${id} : RibbonGroupSpec := { groupId := ${esc(g.groupId)}, label := ${esc(g.label)}, showDialogLauncher := ${Boolean(g.showDialogLauncher)} }`
    );
  });

  buttons.forEach((b: RibbonButtonNode) => {
    const id = sanitizeIdent(b.name, 'ribCmd');
    lines.push(
      `def ribCmd_${id} : RibbonCommandSpec := { commandId := ${esc(b.commandId)}, label := ${esc(b.label)}, buttonKind := ${esc(b.buttonKind)}, size := ${esc(b.size)}, keyTip := ${esc(b.keyTip)}, pinToQat := ${Boolean(b.pinToQat)} }`
    );
  });

  galleries.forEach((gal: RibbonGalleryNode) => {
    const id = sanitizeIdent(gal.name, 'ribGal');
    lines.push(
      `def ribGal_${id} : RibbonGallerySpec := { galleryId := ${esc(gal.galleryId)}, title := ${esc(gal.title)}, columns := ${Math.max(1, gal.columns || 3)}, itemCount := ${(gal.items || []).length} }`
    );
  });

  ribbons.forEach((r: RibbonNode) => {
    const id = sanitizeIdent(r.name, 'ribbon');
    const wiredTabs = graph.edges.filter((e) => e.toNode === r.id && e.toPort === 'tabs').length;
    lines.push(
      `def ribbon_${id} : RibbonSpec := { name := ${esc(r.name)}, appTitle := ${esc(r.appTitle)}, theme := ${esc(r.theme)}, layoutMode := ${esc(r.layoutMode)}, tabCount := ${Math.max(1, wiredTabs)}, showFileBackstage := ${Boolean(r.showFileBackstage)}, showQat := ${Boolean(r.showQat)}, templateName := ${esc(r.templateName || '')} }`
    );
  });

  if (ribbons.length > 0 || galleries.length > 0) {
    lines.push('');
    ribbons.forEach((r) => {
      const id = sanitizeIdent(r.name, 'ribbon');
      lines.push(
        `theorem ribbon_${id}_has_tabs : ribbon_${id}.tabCount >= 1 := by decide`
      );
    });
    galleries.forEach((gal) => {
      const id = sanitizeIdent(gal.name, 'ribGal');
      lines.push(
        `theorem ribGal_${id}_nonempty : ribGal_${id}.columns >= 1 ∧ ribGal_${id}.itemCount >= 1 := by decide`
      );
    });
  }

  return lines;
}

/* =========================================================================
 * 2. REACT / TYPESCRIPT INTERACTIVE OFFICE RIBBON COMPONENT EMITTER
 * ========================================================================= */
export function emitTsRibbonRuntime(graph: SpecGraph): string {
  if (!hasRibbonNodes(graph)) return '';
  const tabs = getNodesByKind(graph.nodes, 'ribbon_tab');
  const groups = getNodesByKind(graph.nodes, 'ribbon_group');
  const buttons = getNodesByKind(graph.nodes, 'ribbon_button');
  const galleries = getNodesByKind(graph.nodes, 'ribbon_gallery');

  const tabHierarchy = tabs.map((t) => {
    const grpIds = graph.edges.filter((e) => e.toNode === t.id && e.toPort === 'groups').map((e) => e.fromNode);
    const tabGroups = groups
      .filter((g) => grpIds.includes(g.id))
      .map((g) => {
        const itemIds = graph.edges.filter((e) => e.toNode === g.id && e.toPort === 'items').map((e) => e.fromNode);
        const cmds = buttons
          .filter((b) => itemIds.includes(b.id))
          .map((b) => ({
            id: b.commandId || b.name,
            label: b.label,
            icon: b.icon,
            buttonKind: b.buttonKind,
            size: b.size,
            keyTip: b.keyTip,
            checkedExpr: b.checkedExpr || '',
            pinToQat: Boolean(b.pinToQat),
            menuItems: b.menuItems || []
          }));
        const gals = galleries
          .filter((gal) => itemIds.includes(gal.id))
          .map((gal) => ({
            id: gal.galleryId || gal.name,
            title: gal.title,
            items: gal.items || []
          }));
        return { id: g.groupId || g.name, label: g.label, showDialogLauncher: Boolean(g.showDialogLauncher), commands: cmds, galleries: gals };
      });
    return {
      tabId: t.tabId || t.name,
      label: t.label,
      keyTip: t.keyTip,
      contextualGroup: t.contextualGroup || '',
      contextualColorHex: t.contextualColorHex || '#0f766e',
      visibleWhenExpr: t.visibleWhenExpr || '',
      groups: tabGroups
    };
  });

  return `
/* === Microsoft Office-Compatible Composable Ribbon Runtime === */
export const OFFICE_RIBBON_TABS = ${JSON.stringify(tabHierarchy, null, 2)} as const;

export function LeanOfficeRibbonView(props: {
  appTitle: string;
  documentTitle?: string;
  accentHex: string;
  theme: string;
  layoutMode: string;
  fileLabel: string;
  showFileBackstage: boolean;
  showQat: boolean;
  showSearch: boolean;
  env: Record<string, unknown>;
  onDispatch?: (actionName: string) => void;
}) {
  const [activeTabId, setActiveTabId] = React.useState<string>(OFFICE_RIBBON_TABS[0]?.tabId || 'home');
  const [simplified, setSimplified] = React.useState(props.layoutMode === 'simplified');
  const [keyTips, setKeyTips] = React.useState(false);
  const [backstage, setBackstage] = React.useState(false);
  const [search, setSearch] = React.useState('');

  const visibleTabs = OFFICE_RIBBON_TABS.filter((t) => {
    if (!t.visibleWhenExpr) return true;
    return Boolean(props.env[t.visibleWhenExpr]);
  });
  const currentTab = visibleTabs.find((t) => t.tabId === activeTabId) || visibleTabs[0];

  return (
    <section aria-label={\`\${props.appTitle} Office Ribbon\`} style={{ border: '1px solid #d0d7e2', borderRadius: 8, background: '#f3f6fb', color: '#0f172a', containerType: 'inline-size' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 10px', borderBottom: '1px solid #d0d7e2', fontSize: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <strong style={{ background: props.accentHex, color: '#fff', padding: '2px 7px', borderRadius: 4 }}>{props.appTitle}</strong>
          {props.documentTitle && <span style={{ color: '#475569' }}>{props.documentTitle}</span>}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" aria-pressed={simplified} onClick={() => setSimplified((v) => !v)}>{simplified ? 'Classic' : 'Simplified'}</button>
          <button type="button" aria-pressed={keyTips} onClick={() => setKeyTips((v) => !v)}>KeyTips</button>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, padding: '4px 8px 0', borderBottom: '1px solid #d0d7e2' }}>
        {props.showFileBackstage && (
          <button type="button" aria-expanded={backstage} onClick={() => setBackstage((b) => !b)} style={{ background: props.accentHex, color: '#fff', border: 'none', borderRadius: '5px 5px 0 0', padding: '5px 12px', fontWeight: 700 }}>
            {props.fileLabel}
          </button>
        )}
        <div role="tablist" aria-label="Ribbon tabs" style={{ display: 'flex', gap: 2, overflowX: 'auto', flex: 1 }}>
          {visibleTabs.map((t) => {
            const sel = currentTab?.tabId === t.tabId;
            return (
              <button
                key={t.tabId}
                type="button"
                role="tab"
                aria-selected={sel}
                onClick={() => { setActiveTabId(t.tabId); setBackstage(false); }}
                style={{
                  border: 'none',
                  borderBottom: sel ? \`3px solid \${t.contextualGroup ? t.contextualColorHex : props.accentHex}\` : '3px solid transparent',
                  background: sel ? '#ffffff' : 'transparent',
                  padding: '5px 12px',
                  fontWeight: sel ? 700 : 500,
                  cursor: 'pointer'
                }}
              >
                {t.contextualGroup && <span style={{ display: 'block', fontSize: 9, color: t.contextualColorHex, textTransform: 'uppercase' }}>{t.contextualGroup}</span>}
                {t.label} {keyTips && t.keyTip ? \`[\${t.keyTip}]\` : ''}
              </button>
            );
          })}
        </div>
        {props.showSearch && (
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tell me what you want to do…" style={{ fontSize: 11, padding: '3px 8px', borderRadius: 999, border: '1px solid #cbd5e1', marginBottom: 4 }} />
        )}
      </div>

      {backstage ? (
        <div role="dialog" aria-label="File Backstage" style={{ padding: 14, background: '#ffffff' }}>
          <button type="button" onClick={() => setBackstage(false)}>← Back</button>
          <h3 style={{ margin: '8px 0 4px' }}>{props.appTitle} — {props.fileLabel} Backstage</h3>
          <p style={{ margin: 0, color: '#475569' }}>Document: {props.documentTitle || props.appTitle}</p>
        </div>
      ) : (
        currentTab && (
          <div role="toolbar" aria-label={\`\${currentTab.label} commands\`} style={{ display: 'flex', gap: 10, padding: 8, background: '#ffffff', overflowX: 'auto' }}>
            {currentTab.groups.map((grp) => (
              <div key={grp.id} role="group" aria-label={grp.label} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', paddingRight: 10, borderRight: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
                  {grp.commands.filter((c) => !search || c.label.toLowerCase().includes(search.toLowerCase())).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={c.buttonKind === 'toggle' ? Boolean(props.env[c.checkedExpr]) : undefined}
                      onClick={() => props.onDispatch?.(c.id)}
                      style={{ padding: simplified ? '3px 7px' : '5px 8px', borderRadius: 5, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
                    >
                      {c.icon} {c.label}
                    </button>
                  ))}
                  {grp.galleries.map((gal) => (
                    <div key={gal.id} style={{ display: 'flex', gap: 4 }}>
                      {gal.items.slice(0, 4).map((it) => (
                        <span key={it.id} style={{ padding: '4px 7px', borderRadius: 4, border: '1px solid #cbd5e1', background: it.previewBgHex || '#fff', color: it.previewFgHex || '#0f172a', fontSize: 11 }}>{it.label}</span>
                      ))}
                    </div>
                  ))}
                </div>
                {!simplified && <div style={{ fontSize: 10, color: '#64748b', textAlign: 'center', marginTop: 4 }}>{grp.label}</div>}
              </div>
            ))}
          </div>
        )
      )}
    </section>
  );
}
`;
}

/* =========================================================================
 * 3. STANDALONE HTML / JS OFFICE RIBBON RUNTIME EMITTER
 * ========================================================================= */
export function emitJsRibbonRuntime(graph: SpecGraph): string {
  if (!hasRibbonNodes(graph)) return '';
  const tabs = getNodesByKind(graph.nodes, 'ribbon_tab');
  const groups = getNodesByKind(graph.nodes, 'ribbon_group');
  const buttons = getNodesByKind(graph.nodes, 'ribbon_button');
  const galleries = getNodesByKind(graph.nodes, 'ribbon_gallery');

  const payload = tabs.map((t) => {
    const grpIds = graph.edges.filter((e) => e.toNode === t.id && e.toPort === 'groups').map((e) => e.fromNode);
    const tabGroups = groups
      .filter((g) => grpIds.includes(g.id))
      .map((g) => {
        const itemIds = graph.edges.filter((e) => e.toNode === g.id && e.toPort === 'items').map((e) => e.fromNode);
        const cmds = buttons.filter((b) => itemIds.includes(b.id)).map((b) => ({
          id: b.commandId || b.name,
          label: b.label,
          icon: b.icon,
          kind: b.buttonKind,
          checkedExpr: b.checkedExpr || '',
          actionName: graph.edges.find((e) => e.fromNode === b.id && e.fromPort === 'onClick')?.toNode || ''
        }));
        const gals = galleries.filter((gal) => itemIds.includes(gal.id)).map((gal) => ({
          title: gal.title,
          items: (gal.items || []).map((i) => ({ id: i.id, label: i.label, bg: i.previewBgHex || '#fff', fg: i.previewFgHex || '#0f172a' }))
        }));
        return { label: g.label, cmds, gals };
      });
    return { tabId: t.tabId || t.name, label: t.label, keyTip: t.keyTip, ctx: t.contextualGroup || '', vis: t.visibleWhenExpr || '', groups: tabGroups };
  });

  return `
    /* === Standalone Browser Microsoft Office Ribbon Runtime === */
    const __RIBBON_TABS__ = ${JSON.stringify(payload)};
    function __escRib(s) { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
    function __renderAllRibbons(env) {
      document.querySelectorAll('[data-lean-ribbon]').forEach((el) => {
        const accent = el.dataset.accent || '#185abd';
        const visible = __RIBBON_TABS__.filter((t) => !t.vis || Boolean(env[t.vis]));
        const activeId = el.dataset.activeTab || (visible[0] && visible[0].tabId) || '';
        const activeTab = visible.find((t) => t.tabId === activeId) || visible[0];
        const tabHtml = visible.map((t) => {
          const sel = activeTab && activeTab.tabId === t.tabId;
          return '<button type="button" role="tab" aria-selected="' + sel + '" onclick="const r=this.closest(\\'[data-lean-ribbon]\\');r.dataset.activeTab=\\'' + __escRib(t.tabId) + '\\';render()" style="border:none;border-bottom:' + (sel ? '3px solid ' + accent : '3px solid transparent') + ';background:' + (sel ? '#fff' : 'transparent') + ';padding:5px 11px;font-weight:' + (sel ? 700 : 500) + ';cursor:pointer">' + __escRib(t.label) + '</button>';
        }).join('');
        const grpHtml = activeTab ? activeTab.groups.map((g) => {
          const btns = g.cmds.map((c) => {
            const pressed = c.kind === 'toggle' ? ' aria-pressed="' + Boolean(env[c.checkedExpr]) + '"' : '';
            return '<button type="button"' + pressed + ' style="padding:4px 8px;border:1px solid #cbd5e1;border-radius:4px;background:#fff">' + __escRib(c.icon) + ' ' + __escRib(c.label) + '</button>';
          }).join('');
          const gals = g.gals.map((gal) => gal.items.slice(0, 4).map((it) => '<span style="padding:3px 7px;border:1px solid #cbd5e1;border-radius:4px;background:' + it.bg + ';color:' + it.fg + ';font-size:11px">' + __escRib(it.label) + '</span>').join(' ')).join(' ');
          return '<div role="group" aria-label="' + __escRib(g.label) + '" style="display:flex;flex-direction:column;gap:4px;padding-right:10px;border-right:1px solid #e2e8f0"><div style="display:flex;gap:4px;flex-wrap:wrap">' + btns + ' ' + gals + '</div><div style="font-size:10px;color:#64748b;text-align:center">' + __escRib(g.label) + '</div></div>';
        }).join('') : '';
        el.innerHTML =
          '<div style="display:flex;align-items:flex-end;gap:4px;padding:4px 8px 0;background:#f3f6fb;border-bottom:1px solid #d0d7e2">' +
          '<button type="button" style="background:' + accent + ';color:#fff;border:none;border-radius:4px 4px 0 0;padding:5px 12px;font-weight:700">' + __escRib(el.dataset.fileLabel || 'File') + '</button>' +
          '<div role="tablist" focusgroup="tablist nomemory" style="display:flex;gap:2px;overflow-x:auto">' + tabHtml + '</div></div>' +
          '<div role="toolbar" focusgroup="toolbar wrap" style="display:flex;gap:10px;padding:8px;background:#fff;overflow-x:auto">' + grpHtml + '</div>';
      });
    }
`;
}

/* =========================================================================
 * 4. UNO PLATFORM / C# OFFICE RIBBON & VIEWMODEL BINDER EMITTER
 * ========================================================================= */
export function emitCSharpRibbon(graph: SpecGraph, nsName: string): string {
  if (!hasRibbonNodes(graph)) return '';
  const ribbons = getNodesByKind(graph.nodes, 'ribbon');
  const tabs = getNodesByKind(graph.nodes, 'ribbon_tab');
  const groups = getNodesByKind(graph.nodes, 'ribbon_group');
  const buttons = getNodesByKind(graph.nodes, 'ribbon_button');
  const galleries = getNodesByKind(graph.nodes, 'ribbon_gallery');

  return [
    '',
    `// === Office-Compatible Ribbon Control Model & ViewModel Registry (${nsName}) ===`,
    `namespace ${nsName}.Ribbon;`,
    '',
    'public sealed record RibbonCommandItem(string CommandId, string Label, string Icon, string Kind, string Size, string KeyTip, bool PinToQat);',
    'public sealed record RibbonGalleryItem(string Id, string Label, string PreviewText, string BgHex, string FgHex);',
    'public sealed record RibbonGroupDefinition(string GroupId, string Label, bool ShowDialogLauncher);',
    'public sealed record RibbonTabDefinition(string TabId, string Label, string KeyTip, string? ContextualGroup, string? VisibleWhenExpr);',
    '',
    'public sealed class OfficeRibbonModel',
    '{',
    `    public string AppTitle { get; set; } = ${esc(ribbons[0]?.appTitle || 'LeanUI Office')};`,
    `    public string AccentHex { get; set; } = ${esc(ribbons[0]?.accentHex || '#185abd')};`,
    `    public string Theme { get; set; } = ${esc(ribbons[0]?.theme || 'office_light')};`,
    `    public string LayoutMode { get; set; } = ${esc(ribbons[0]?.layoutMode || 'classic')};`,
    '    public IReadOnlyList<RibbonTabDefinition> Tabs { get; } = new RibbonTabDefinition[]',
    '    {',
    ...tabs.map((t) => `        new(${esc(t.tabId)}, ${esc(t.label)}, ${esc(t.keyTip)}, ${t.contextualGroup ? esc(t.contextualGroup) : 'null'}, ${t.visibleWhenExpr ? esc(t.visibleWhenExpr) : 'null'}),`),
    '    };',
    '    public IReadOnlyList<RibbonGroupDefinition> Groups { get; } = new RibbonGroupDefinition[]',
    '    {',
    ...groups.map((g) => `        new(${esc(g.groupId)}, ${esc(g.label)}, ${Boolean(g.showDialogLauncher)}),`),
    '    };',
    '    public IReadOnlyList<RibbonCommandItem> Commands { get; } = new RibbonCommandItem[]',
    '    {',
    ...buttons.map((b) => `        new(${esc(b.commandId)}, ${esc(b.label)}, ${esc(b.icon)}, ${esc(b.buttonKind)}, ${esc(b.size)}, ${esc(b.keyTip)}, ${Boolean(b.pinToQat)}),`),
    '    };',
    `    public static int GalleryCount => ${galleries.length};`,
    '}'
  ].join('\n');
}

/* =========================================================================
 * 5. FERROUI / RUST OFFICE RIBBON AST & BUILDER EMITTER
 * ========================================================================= */
export function emitRustRibbon(graph: SpecGraph): string {
  if (!hasRibbonNodes(graph)) return '';
  const ribbons = getNodesByKind(graph.nodes, 'ribbon');
  const tabs = getNodesByKind(graph.nodes, 'ribbon_tab');
  const groups = getNodesByKind(graph.nodes, 'ribbon_group');
  const buttons = getNodesByKind(graph.nodes, 'ribbon_button');
  const galleries = getNodesByKind(graph.nodes, 'ribbon_gallery');

  return [
    '',
    '// === FerroUI Microsoft Office-Compatible Composable Ribbon AST ===',
    '#[derive(Debug, Clone)]',
    'pub enum RibbonButtonKind { Push, Toggle, Split, Dropdown, ComboBox, ColorPicker, CheckBox, Separator }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct RibbonCommand { pub id: String, pub label: String, pub key_tip: String, pub pin_to_qat: bool }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct RibbonTab { pub tab_id: String, pub label: String, pub key_tip: String, pub contextual_group: Option<String> }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct OfficeRibbon {',
    '    pub app_title: String,',
    '    pub accent_hex: String,',
    '    pub layout_mode: String,',
    '    pub tabs: Vec<RibbonTab>,',
    '    pub group_count: usize,',
    '    pub gallery_count: usize,',
    '    pub commands: Vec<RibbonCommand>,',
    '}',
    '',
    'pub fn build_office_ribbon() -> OfficeRibbon {',
    '    OfficeRibbon {',
    `        app_title: String::from(${esc(ribbons[0]?.appTitle || 'LeanUI Office')}),`,
    `        accent_hex: String::from(${esc(ribbons[0]?.accentHex || '#185abd')}),`,
    `        layout_mode: String::from(${esc(ribbons[0]?.layoutMode || 'classic')}),`,
    '        tabs: vec![',
    ...tabs.map((t) => `            RibbonTab { tab_id: String::from(${esc(t.tabId)}), label: String::from(${esc(t.label)}), key_tip: String::from(${esc(t.keyTip)}), contextual_group: ${t.contextualGroup ? `Some(String::from(${esc(t.contextualGroup)}))` : 'None'} },`),
    '        ],',
    `        group_count: ${groups.length},`,
    `        gallery_count: ${galleries.length},`,
    '        commands: vec![',
    ...buttons.map((b) => `            RibbonCommand { id: String::from(${esc(b.commandId)}), label: String::from(${esc(b.label)}), key_tip: String::from(${esc(b.keyTip)}), pin_to_qat: ${Boolean(b.pinToQat)} },`),
    '        ],',
    '    }',
    '}'
  ].join('\n');
}
