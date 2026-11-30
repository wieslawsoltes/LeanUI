import {
  ExprEngine,
  parseActionAssignments,
  resolveRibbonModel,
  searchRibbonCommands,
  serializeRibbonConfig,
  type ResolvedRibbonCommand,
  type ResolvedRibbonGallery,
  type ResolvedRibbonGroup,
  type ResolvedRibbonModel,
  type ResolvedRibbonTab,
  type RibbonNode,
  type RuntimeStateMap,
  type SpecGraph
} from '@leanui/core';

export interface RibbonMountOptions {
  compact?: boolean;
  onExecuteActionName?: (actionName: string) => void;
  onExecuteActionExpr?: (actionExpr: string, value?: string) => void;
  onTabChange?: (tabId: string) => void;
}

interface RibbonLocalUiState {
  activeTabId: string;
  layoutMode: 'classic' | 'simplified';
  collapsed: boolean;
  qatPosition: 'above' | 'below';
  showKeyTips: boolean;
  backstageOpen: boolean;
  activeBackstageId: string;
  searchQuery: string;
  pinnedQatIds: Set<string>;
  statusMessage: string;
}

const localStateByKey = new Map<string, RibbonLocalUiState>();
let ribbonUidSeq = 1;

function getOrInitLocalState(key: string, model: ResolvedRibbonModel): RibbonLocalUiState {
  let st = localStateByKey.get(key);
  if (!st) {
    st = {
      activeTabId: model.activeTabId,
      layoutMode: model.layoutMode,
      collapsed: model.collapsed,
      qatPosition: model.qatPosition,
      showKeyTips: model.showKeyTips,
      backstageOpen: false,
      activeBackstageId: model.backstageItems[0]?.id || 'info',
      searchQuery: '',
      pinnedQatIds: new Set(model.qatCommands.map((c) => c.commandId)),
      statusMessage: ''
    };
    localStateByKey.set(key, st);
  } else {
    // Keep activeTabId valid if a contextual tab disappeared
    if (!model.visibleTabs.some((t) => t.tabId === st!.activeTabId)) {
      st.activeTabId = model.visibleTabs[0]?.tabId || '';
    }
  }
  return st;
}

/**
 * Evaluates a Ribbon inline action expression (supports `;`-separated `var = expr` assignments
 * and `$value` substitution for combobox/color-picker controls) directly on a runtime state object.
 */
export function evaluateRibbonActionExpr(
  actionExpr: string,
  env: RuntimeStateMap,
  value?: string
): RuntimeStateMap {
  const next: RuntimeStateMap = { ...env };
  const substituted = value !== undefined ? actionExpr.replace(/\$value\b/g, JSON.stringify(value)) : actionExpr;
  try {
    const assigns = parseActionAssignments(substituted);
    for (const a of assigns) {
      const val = ExprEngine.evaluate(ExprEngine.parse(a.rhs), next);
      if (val !== undefined) next[a.field] = val as RuntimeStateMap[string];
    }
  } catch {
    // Fallback simple key = "val" parser
    for (const part of substituted.split(';')) {
      const eq = part.indexOf('=');
      if (eq <= 0) continue;
      const lhs = part.slice(0, eq).trim();
      const rhs = part.slice(eq + 1).trim();
      if (!lhs) continue;
      if (rhs === 'true') next[lhs] = true;
      else if (rhs === 'false') next[lhs] = false;
      else if (/^-?\d+$/.test(rhs)) next[lhs] = Number(rhs);
      else next[lhs] = rhs.replace(/^["']|["']$/g, '');
    }
  }
  return next;
}

/**
 * Installs a roving-tabindex fallback ONLY when native `focusgroup` is unsupported
 * (per modern-web-guidance `toolbar` guide).
 */
function attachToolbarRovingFallback(bar: HTMLElement): void {
  if ('focusGroup' in HTMLElement.prototype) return;
  const items = Array.from(bar.querySelectorAll<HTMLElement>('button, select, input')).filter(
    (el) => !el.closest('[popover]')
  );
  if (items.length === 0) return;
  items.forEach((el, idx) => {
    el.tabIndex = idx === 0 ? 0 : -1;
  });
  bar.addEventListener('focusin', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && items.includes(target)) {
      items.forEach((el) => {
        el.tabIndex = el === target ? 0 : -1;
      });
    }
  });
  bar.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target || target.tagName === 'SELECT' || target.tagName === 'INPUT') return;
    const idx = items.indexOf(target);
    if (idx < 0) return;
    const rtl = getComputedStyle(bar).direction === 'rtl';
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + (rtl ? -1 : 1) + items.length) % items.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx + (rtl ? 1 : -1) + items.length) % items.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = items.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      items[nextIdx].focus();
    }
  });
}

/**
 * Anchor-positioning script fallback ONLY when CSS `position-area` is unsupported
 * (per modern-web-guidance `viewport-aware-dropdowns` & `toolbar` guides).
 */
function attachPopoverPositionFallback(trigger: HTMLElement, popoverEl: HTMLElement): void {
  popoverEl.addEventListener('toggle', (ev: Event) => {
    const te = ev as Event & { newState?: string };
    trigger.setAttribute('aria-expanded', te.newState === 'open' ? 'true' : 'false');
    if (te.newState !== 'open' || CSS.supports('position-area', 'block-end')) return;
    const t = trigger.getBoundingClientRect();
    const m = popoverEl.getBoundingClientRect();
    const below = t.bottom + m.height <= window.innerHeight;
    popoverEl.style.top = `${Math.max(4, below ? t.bottom + 2 : t.top - m.height - 2)}px`;
    popoverEl.style.left = `${Math.max(4, Math.min(t.left, window.innerWidth - m.width - 8))}px`;
  });
}

/**
 * Mounts a full Microsoft Office-compatible interactive Ribbon control inside `host`,
 * wired live to LeanUI's ViewModel, Actions, Contextual Tabs, ControlTemplates,
 * Quick Access Toolbar, File Backstage, Tell Me Search, and KeyTips.
 */
export function mountOfficeRibbonControl(
  host: HTMLElement,
  node: RibbonNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  opts: RibbonMountOptions = {}
): void {
  const model = resolveRibbonModel(node, graph, env);
  const stateKey = `${node.id}:${opts.compact ? 'c' : 'f'}`;
  const ui = getOrInitLocalState(stateKey, model);

  // Sync activeTab if the ViewModel explicitly changed it via activeTab wire
  if (model.activeTabId && model.visibleTabs.some((t) => t.tabId === model.activeTabId)) {
    const wiredTab = graph.edges.some((e) => e.toNode === node.id && e.toPort === 'activeTab');
    if (wiredTab && typeof env.activeTab === 'string' && env.activeTab && env.activeTab !== ui.activeTabId) {
      if (model.visibleTabs.some((t) => t.tabId === env.activeTab)) {
        ui.activeTabId = env.activeTab;
      }
    }
  }

  host.innerHTML = '';
  const uidPrefix = `rib-${ribbonUidSeq++}`;

  // Apply ControlTemplate accent/surface overrides if wired
  let accentHex = model.accentHex || '#185abd';
  let surfaceHex = '';
  let radiusPx = '';
  if (model.templateNode) {
    const accentProp = model.templateNode.props?.find((p) => p.name === 'accentHex');
    const surfaceProp = model.templateNode.props?.find((p) => p.name === 'surfaceHex');
    const radiusProp = model.templateNode.props?.find((p) => p.name === 'radiusPx');
    if (accentProp?.defaultValue) accentHex = accentProp.defaultValue;
    if (surfaceProp?.defaultValue) surfaceHex = surfaceProp.defaultValue;
    if (radiusProp?.defaultValue) radiusPx = `${radiusProp.defaultValue}px`;
  }

  const root = document.createElement('section');
  root.className = `lean-ribbon theme-${model.theme} layout-${ui.layoutMode}${ui.collapsed ? ' is-collapsed' : ''}${ui.showKeyTips ? ' show-keytips' : ''}${opts.compact ? ' is-compact' : ''}`;
  root.setAttribute('aria-label', node.ariaLabel || `${model.appTitle} Ribbon`);
  root.style.setProperty('--rib-accent', accentHex);
  if (surfaceHex) root.style.setProperty('--rib-surface', surfaceHex);
  if (radiusPx) root.style.setProperty('--rib-radius', radiusPx);

  // Status live region outside the toolbar (per `toolbar` guide)
  const liveStatus = document.createElement('p');
  liveStatus.className = 'lean-ribbon-sr-status';
  liveStatus.setAttribute('role', 'status');
  liveStatus.textContent = ui.statusMessage;

  const announce = (msg: string) => {
    ui.statusMessage = msg;
    liveStatus.textContent = msg;
  };

  const triggerCommand = (
    cmd: { label: string; wiredActionName?: string; actionExpr?: string; buttonKind?: string },
    val?: string
  ) => {
    if (cmd.wiredActionName && opts.onExecuteActionName) {
      opts.onExecuteActionName(cmd.wiredActionName);
    } else if (cmd.actionExpr && opts.onExecuteActionExpr) {
      opts.onExecuteActionExpr(cmd.actionExpr, val);
    }
    if (cmd.buttonKind !== 'toggle' && cmd.buttonKind !== 'checkbox') {
      announce(`${cmd.label}${val ? `: ${val}` : ''} executed`);
    }
  };

  const rerender = () => {
    mountOfficeRibbonControl(host, node, graph, env, opts);
  };

  // Collect all commands for QAT customization
  const allCommands: ResolvedRibbonCommand[] = [];
  for (const tab of model.tabs) {
    for (const grp of tab.groups) {
      for (const entry of grp.entries) {
        if (entry.entryKind === 'button' && entry.command.buttonKind !== 'separator') {
          allCommands.push(entry.command);
        }
      }
    }
  }
  for (const qc of model.qatCommands) {
    if (!allCommands.some((c) => c.commandId === qc.commandId)) allCommands.push(qc);
  }

  /* =========================================================================
   * 1. QUICK ACCESS TOOLBAR (QAT) & TITLE BAR
   * ========================================================================= */
  const buildQatStrip = (): HTMLElement => {
    const qat = document.createElement('div');
    qat.className = 'lean-ribbon-qat';
    qat.setAttribute('role', 'group');
    qat.setAttribute('aria-label', 'Quick Access Toolbar');

    const activeQat = allCommands.filter((c) => ui.pinnedQatIds.has(c.commandId));
    activeQat.forEach((cmd, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lean-ribbon-qat-btn';
      btn.title = `${cmd.screenTipTitle}${cmd.shortcut ? ` (${cmd.shortcut})` : ''}`;
      btn.setAttribute('aria-label', cmd.label);
      if (cmd.buttonKind === 'toggle') btn.setAttribute('aria-pressed', cmd.checked ? 'true' : 'false');
      if (cmd.disabled) btn.setAttribute('aria-disabled', 'true');
      btn.innerHTML = `<span aria-hidden="true">${cmd.icon}</span><span class="lean-ribbon-keytip" aria-hidden="true">${idx + 1}</span>`;
      btn.addEventListener('click', () => {
        if (cmd.disabled) return;
        triggerCommand(cmd);
      });
      qat.appendChild(btn);
    });

    // QAT Customize Popover Trigger
    const qatMenuId = `${uidPrefix}-qat-pop`;
    const custBtn = document.createElement('button');
    custBtn.type = 'button';
    custBtn.className = 'lean-ribbon-qat-btn lean-ribbon-qat-more';
    custBtn.title = 'Customize Quick Access Toolbar';
    custBtn.setAttribute('aria-label', 'Customize Quick Access Toolbar');
    custBtn.setAttribute('popovertarget', qatMenuId);
    custBtn.textContent = '▾';
    qat.appendChild(custBtn);

    const custPop = document.createElement('div');
    custPop.id = qatMenuId;
    custPop.className = 'lean-ribbon-popover';
    custPop.setAttribute('popover', 'auto');

    const hdr = document.createElement('div');
    hdr.className = 'lean-ribbon-pop-header';
    hdr.textContent = 'Customize Quick Access Toolbar';
    custPop.appendChild(hdr);

    allCommands.slice(0, 8).forEach((cmd) => {
      const itemBtn = document.createElement('button');
      itemBtn.type = 'button';
      itemBtn.className = 'lean-ribbon-pop-item';
      const pinned = ui.pinnedQatIds.has(cmd.commandId);
      itemBtn.innerHTML = `<span class="lean-ribbon-pop-check">${pinned ? '✓' : ''}</span><span>${cmd.icon} ${cmd.label}</span>`;
      itemBtn.addEventListener('click', () => {
        if (ui.pinnedQatIds.has(cmd.commandId)) ui.pinnedQatIds.delete(cmd.commandId);
        else ui.pinnedQatIds.add(cmd.commandId);
        rerender();
      });
      custPop.appendChild(itemBtn);
    });

    const posToggle = document.createElement('button');
    posToggle.type = 'button';
    posToggle.className = 'lean-ribbon-pop-item lean-ribbon-pop-sep';
    posToggle.textContent = ui.qatPosition === 'above' ? '⬇ Show Below the Ribbon' : '⬆ Show Above the Ribbon';
    posToggle.addEventListener('click', () => {
      ui.qatPosition = ui.qatPosition === 'above' ? 'below' : 'above';
      rerender();
    });
    custPop.appendChild(posToggle);
    qat.appendChild(custPop);
    attachPopoverPositionFallback(custBtn, custPop);

    return qat;
  };

  const titlebar = document.createElement('div');
  titlebar.className = 'lean-ribbon-titlebar';

  const titleLeft = document.createElement('div');
  titleLeft.className = 'lean-ribbon-title-left';
  if (model.showQat && ui.qatPosition === 'above') {
    titleLeft.appendChild(buildQatStrip());
  }
  const appBadge = document.createElement('span');
  appBadge.className = 'lean-ribbon-app-badge';
  appBadge.textContent = model.appTitle;
  titleLeft.appendChild(appBadge);

  if (model.documentTitle) {
    const docTitle = document.createElement('span');
    docTitle.className = 'lean-ribbon-doc-title';
    docTitle.textContent = model.documentTitle;
    titleLeft.appendChild(docTitle);
  }
  if (model.templateNode) {
    const tplChip = document.createElement('span');
    tplChip.className = 'lean-ribbon-tpl-badge';
    tplChip.textContent = `Tpl: ${model.templateNode.templateName}`;
    titleLeft.appendChild(tplChip);
  }
  titlebar.appendChild(titleLeft);

  // Right-side Office chrome utilities (Simplified/Classic toggle, KeyTips, Save Config, Collapse)
  const titleRight = document.createElement('div');
  titleRight.className = 'lean-ribbon-title-right';

  const modeBtn = document.createElement('button');
  modeBtn.type = 'button';
  modeBtn.className = 'lean-ribbon-chrome-btn';
  modeBtn.setAttribute('aria-pressed', ui.layoutMode === 'simplified' ? 'true' : 'false');
  modeBtn.title = 'Switch between Classic and Simplified Ribbon';
  modeBtn.textContent = ui.layoutMode === 'simplified' ? 'Classic' : 'Simplified';
  modeBtn.addEventListener('click', () => {
    ui.layoutMode = ui.layoutMode === 'simplified' ? 'classic' : 'simplified';
    rerender();
  });
  titleRight.appendChild(modeBtn);

  const ktBtn = document.createElement('button');
  ktBtn.type = 'button';
  ktBtn.className = 'lean-ribbon-chrome-btn';
  ktBtn.setAttribute('aria-pressed', ui.showKeyTips ? 'true' : 'false');
  ktBtn.title = 'Toggle Office KeyTips (Alt)';
  ktBtn.textContent = 'KeyTips';
  ktBtn.addEventListener('click', () => {
    ui.showKeyTips = !ui.showKeyTips;
    rerender();
  });
  titleRight.appendChild(ktBtn);

  const cfgBtn = document.createElement('button');
  cfgBtn.type = 'button';
  cfgBtn.className = 'lean-ribbon-chrome-btn';
  cfgBtn.title = 'Export Ribbon Customization (.leanui-ribbon.json)';
  cfgBtn.textContent = '💾';
  cfgBtn.setAttribute('aria-label', 'Export Ribbon Configuration');
  cfgBtn.addEventListener('click', () => {
    const json = serializeRibbonConfig({
      ...model,
      layoutMode: ui.layoutMode,
      qatPosition: ui.qatPosition,
      collapsed: ui.collapsed,
      activeTabId: ui.activeTabId
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${model.name.toLowerCase()}.leanui-ribbon.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce('Ribbon customization exported');
  });
  titleRight.appendChild(cfgBtn);

  if (model.collapsible) {
    const colBtn = document.createElement('button');
    colBtn.type = 'button';
    colBtn.className = 'lean-ribbon-chrome-btn';
    colBtn.setAttribute('aria-expanded', ui.collapsed ? 'false' : 'true');
    colBtn.title = ui.collapsed ? 'Pin the Ribbon' : 'Collapse the Ribbon';
    colBtn.textContent = ui.collapsed ? '⌄' : '⌃';
    colBtn.setAttribute('aria-label', ui.collapsed ? 'Expand Ribbon' : 'Collapse Ribbon');
    colBtn.addEventListener('click', () => {
      ui.collapsed = !ui.collapsed;
      rerender();
    });
    titleRight.appendChild(colBtn);
  }
  titlebar.appendChild(titleRight);
  root.appendChild(titlebar);

  /* =========================================================================
   * 2. TAB STRIP (FILE BACKSTAGE + ACCESSIBLE TABLIST + CONTEXTUAL TABS + TELL ME)
   * ========================================================================= */
  const tabRow = document.createElement('div');
  tabRow.className = 'lean-ribbon-tabrow';

  if (model.showFileBackstage) {
    const fileBtn = document.createElement('button');
    fileBtn.type = 'button';
    fileBtn.className = 'lean-ribbon-file-btn';
    fileBtn.setAttribute('aria-expanded', ui.backstageOpen ? 'true' : 'false');
    fileBtn.innerHTML = `${model.fileLabel}<span class="lean-ribbon-keytip" aria-hidden="true">F</span>`;
    fileBtn.addEventListener('click', () => {
      ui.backstageOpen = !ui.backstageOpen;
      rerender();
    });
    tabRow.appendChild(fileBtn);
  }

  // Accessible tablist (per `tabs` guide: focusgroup="tablist nomemory", single row scroll)
  const tablist = document.createElement('div');
  tablist.className = 'lean-ribbon-tablist';
  tablist.setAttribute('role', 'tablist');
  tablist.setAttribute('focusgroup', 'tablist nomemory');
  tablist.setAttribute('aria-label', `${model.appTitle} Ribbon Tabs`);

  const tabButtonEls: HTMLButtonElement[] = [];
  const panelEls: HTMLElement[] = [];

  const selectTab = (tabId: string, focusTab = false) => {
    ui.activeTabId = tabId;
    ui.collapsed = false;
    ui.backstageOpen = false;
    if (opts.onTabChange) opts.onTabChange(tabId);
    // Sync DOM state immediately & scroll into view
    tabButtonEls.forEach((tb, idx) => {
      const sel = tb.dataset.tabId === tabId;
      tb.setAttribute('aria-selected', sel ? 'true' : 'false');
      tb.toggleAttribute('focusgroupstart', sel);
      if (!('focusGroup' in HTMLElement.prototype)) tb.tabIndex = sel ? 0 : -1;
      if (sel) {
        tb.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        if (focusTab) tb.focus();
      }
      const p = panelEls[idx];
      if (p) {
        if (sel) {
          p.removeAttribute('hidden');
        } else {
          p.setAttribute('hidden', 'until-found');
        }
      }
    });
  };

  model.visibleTabs.forEach((tab: ResolvedRibbonTab) => {
    const isSel = tab.tabId === ui.activeTabId;
    const tb = document.createElement('button');
    tb.type = 'button';
    tb.id = `${uidPrefix}-tab-${tab.tabId}`;
    tb.className = `lean-ribbon-tab${tab.contextualGroup ? ' is-contextual' : ''}`;
    tb.dataset.tabId = tab.tabId;
    tb.setAttribute('role', 'tab');
    tb.setAttribute('aria-selected', isSel ? 'true' : 'false');
    if (isSel) tb.setAttribute('focusgroupstart', '');
    if (!('focusGroup' in HTMLElement.prototype)) tb.tabIndex = isSel ? 0 : -1;
    if (tab.contextualColorHex) {
      tb.style.setProperty('--rib-ctx-color', tab.contextualColorHex);
    }

    if (tab.contextualGroup) {
      const ctxTag = document.createElement('span');
      ctxTag.className = 'lean-ribbon-ctx-banner';
      ctxTag.textContent = tab.contextualGroup;
      tb.appendChild(ctxTag);
    }
    const lblSpan = document.createElement('span');
    lblSpan.className = 'lean-ribbon-tab-label';
    lblSpan.textContent = tab.label;
    tb.appendChild(lblSpan);

    if (tab.keyTip) {
      const kt = document.createElement('span');
      kt.className = 'lean-ribbon-keytip';
      kt.setAttribute('aria-hidden', 'true');
      kt.textContent = tab.keyTip;
      tb.appendChild(kt);
    }

    tb.addEventListener('click', () => selectTab(tab.tabId, false));
    tb.addEventListener('keydown', (e) => {
      if ('focusGroup' in HTMLElement.prototype) return;
      const idx = tabButtonEls.indexOf(tb);
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = tabButtonEls[(idx + 1) % tabButtonEls.length];
        if (next?.dataset.tabId) selectTab(next.dataset.tabId, true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = tabButtonEls[(idx - 1 + tabButtonEls.length) % tabButtonEls.length];
        if (prev?.dataset.tabId) selectTab(prev.dataset.tabId, true);
      } else if (e.key === 'Home' && tabButtonEls[0]?.dataset.tabId) {
        e.preventDefault();
        selectTab(tabButtonEls[0].dataset.tabId, true);
      } else if (e.key === 'End' && tabButtonEls[tabButtonEls.length - 1]?.dataset.tabId) {
        e.preventDefault();
        selectTab(tabButtonEls[tabButtonEls.length - 1].dataset.tabId!, true);
      }
    });

    tabButtonEls.push(tb);
    tablist.appendChild(tb);
  });
  tabRow.appendChild(tablist);

  // Office "Tell Me" live command search box
  if (model.showSearch && !opts.compact) {
    const searchWrap = document.createElement('div');
    searchWrap.className = 'lean-ribbon-search-wrap';

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'lean-ribbon-search';
    searchInput.placeholder = model.searchPlaceholder;
    searchInput.value = ui.searchQuery;
    searchInput.setAttribute('aria-label', 'Tell me what you want to do');

    const resultsBox = document.createElement('div');
    resultsBox.className = 'lean-ribbon-search-results';
    resultsBox.hidden = true;

    const renderSearchHits = () => {
      const q = searchInput.value.trim();
      ui.searchQuery = q;
      if (!q) {
        resultsBox.hidden = true;
        resultsBox.innerHTML = '';
        return;
      }
      const hits = searchRibbonCommands(model, q);
      resultsBox.innerHTML = '';
      if (hits.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'lean-ribbon-search-empty';
        empty.textContent = `No ribbon command matching "${q}"`;
        resultsBox.appendChild(empty);
      } else {
        hits.forEach((h) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'lean-ribbon-pop-item';
          btn.innerHTML = `<span><strong>${h.icon} ${h.label}</strong> <small class="lean-ribbon-muted">${h.tabLabel} › ${h.groupLabel}</small></span>${h.shortcut ? `<kbd>${h.shortcut}</kbd>` : ''}`;
          btn.addEventListener('click', () => {
            if (h.tabId !== '__file__') selectTab(h.tabId, false);
            else {
              ui.backstageOpen = true;
              rerender();
            }
            triggerCommand({ label: h.label, wiredActionName: h.wiredActionName, actionExpr: h.actionExpr });
            searchInput.value = '';
            ui.searchQuery = '';
            resultsBox.hidden = true;
          });
          resultsBox.appendChild(btn);
        });
      }
      resultsBox.hidden = false;
    };

    searchInput.addEventListener('input', renderSearchHits);
    searchInput.addEventListener('focus', renderSearchHits);
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        resultsBox.hidden = true;
        searchInput.blur();
      }
    });
    searchWrap.append(searchInput, resultsBox);
    tabRow.appendChild(searchWrap);
  }
  root.appendChild(tabRow);

  /* =========================================================================
   * 3. RIBBON COMMAND BANDS (ONE `role="tabpanel"` PER VISIBLE TAB)
   *    Note: `hidden="until-found"` with inner wrapper (no padding/border on tabpanel!)
   * ========================================================================= */
  const renderCommandControl = (cmd: ResolvedRibbonCommand): HTMLElement => {
    if (cmd.buttonKind === 'separator') {
      const sep = document.createElement('span');
      sep.className = 'lean-ribbon-vsep';
      sep.setAttribute('role', 'separator');
      sep.setAttribute('aria-orientation', 'vertical');
      return sep;
    }

    if (cmd.buttonKind === 'combobox') {
      const wrap = document.createElement('label');
      wrap.className = 'lean-ribbon-combo-wrap';
      wrap.title = `${cmd.screenTipTitle}${cmd.screenTipBody ? ` — ${cmd.screenTipBody}` : ''}`;
      const sel = document.createElement('select');
      sel.className = 'lean-ribbon-combo';
      sel.setAttribute('aria-label', cmd.label);
      if (cmd.disabled) sel.setAttribute('aria-disabled', 'true');
      const optsList = cmd.options.length ? cmd.options : [cmd.value || cmd.label];
      optsList.forEach((optVal) => {
        const o = document.createElement('option');
        o.value = optVal;
        o.textContent = optVal;
        if (optVal === cmd.value) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', () => {
        if (cmd.disabled) return;
        triggerCommand(cmd, sel.value);
      });
      wrap.appendChild(sel);
      if (cmd.keyTip) {
        const kt = document.createElement('span');
        kt.className = 'lean-ribbon-keytip';
        kt.setAttribute('aria-hidden', 'true');
        kt.textContent = cmd.keyTip;
        wrap.appendChild(kt);
      }
      return wrap;
    }

    if (cmd.buttonKind === 'color_picker') {
      const popId = `${uidPrefix}-clr-${cmd.id}`;
      const wrap = document.createElement('div');
      wrap.className = 'lean-ribbon-pop-anchor';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lean-ribbon-btn size-${cmd.size}`;
      btn.setAttribute('popovertarget', popId);
      btn.setAttribute('aria-label', `${cmd.label} (${cmd.value || '#185abd'})`);
      btn.title = `${cmd.screenTipTitle}${cmd.screenTipBody ? ` — ${cmd.screenTipBody}` : ''}`;
      if (cmd.disabled) btn.setAttribute('aria-disabled', 'true');
      btn.innerHTML = `<span class="lean-ribbon-ico" aria-hidden="true">${cmd.icon}</span><span class="lean-ribbon-swatch" style="background:${cmd.value || '#185abd'}"></span><span class="lean-ribbon-lbl">${cmd.label}</span><span class="lean-ribbon-caret" aria-hidden="true">▾</span>${cmd.keyTip ? `<span class="lean-ribbon-keytip" aria-hidden="true">${cmd.keyTip}</span>` : ''}`;

      const pop = document.createElement('div');
      pop.id = popId;
      pop.className = 'lean-ribbon-popover lean-ribbon-color-pop';
      pop.setAttribute('popover', 'auto');
      const swatches = cmd.options.length ? cmd.options : ['#185abd', '#0f172a', '#b91c1c', '#047857', '#6d28d9', '#b45309'];
      const grid = document.createElement('div');
      grid.className = 'lean-ribbon-color-grid';
      swatches.forEach((hex) => {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = `lean-ribbon-color-cell${cmd.value === hex ? ' is-active' : ''}`;
        sw.style.background = hex;
        sw.setAttribute('aria-label', `Color ${hex}`);
        sw.title = hex;
        sw.addEventListener('click', () => {
          triggerCommand(cmd, hex);
          try {
            (pop as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
          } catch {
            // ignore
          }
        });
        grid.appendChild(sw);
      });
      pop.appendChild(grid);
      wrap.append(btn, pop);
      attachPopoverPositionFallback(btn, pop);
      return wrap;
    }

    if (cmd.buttonKind === 'checkbox') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lean-ribbon-btn lean-ribbon-check-btn size-medium';
      btn.setAttribute('aria-pressed', cmd.checked ? 'true' : 'false');
      if (cmd.disabled) btn.setAttribute('aria-disabled', 'true');
      btn.title = cmd.screenTipTitle;
      btn.innerHTML = `<span class="lean-ribbon-check-box" aria-hidden="true">${cmd.checked ? '☑' : '☐'}</span><span class="lean-ribbon-lbl">${cmd.label}</span>${cmd.keyTip ? `<span class="lean-ribbon-keytip" aria-hidden="true">${cmd.keyTip}</span>` : ''}`;
      btn.addEventListener('click', () => {
        if (cmd.disabled) return;
        triggerCommand(cmd);
      });
      return btn;
    }

    if (cmd.buttonKind === 'split' || cmd.buttonKind === 'dropdown') {
      const popId = `${uidPrefix}-menu-${cmd.id}`;
      const wrap = document.createElement('div');
      wrap.className = `lean-ribbon-split-wrap size-${cmd.size}`;

      if (cmd.buttonKind === 'split') {
        const mainBtn = document.createElement('button');
        mainBtn.type = 'button';
        mainBtn.className = `lean-ribbon-btn lean-ribbon-split-main size-${cmd.size}`;
        mainBtn.title = `${cmd.screenTipTitle}${cmd.screenTipBody ? ` — ${cmd.screenTipBody}` : ''}`;
        if (cmd.disabled) mainBtn.setAttribute('aria-disabled', 'true');
        mainBtn.innerHTML = `<span class="lean-ribbon-ico" aria-hidden="true">${cmd.icon}</span><span class="lean-ribbon-lbl">${cmd.label}</span>${cmd.keyTip ? `<span class="lean-ribbon-keytip" aria-hidden="true">${cmd.keyTip}</span>` : ''}`;
        mainBtn.addEventListener('click', () => {
          if (cmd.disabled) return;
          triggerCommand(cmd);
        });
        wrap.appendChild(mainBtn);
      }

      const dropBtn = document.createElement('button');
      dropBtn.type = 'button';
      dropBtn.className =
        cmd.buttonKind === 'split'
          ? `lean-ribbon-btn lean-ribbon-split-caret size-${cmd.size}`
          : `lean-ribbon-btn size-${cmd.size}`;
      dropBtn.setAttribute('popovertarget', popId);
      dropBtn.setAttribute('aria-expanded', 'false');
      dropBtn.setAttribute('aria-label', cmd.buttonKind === 'split' ? `${cmd.label} options` : cmd.label);
      dropBtn.title = `${cmd.screenTipTitle}${cmd.screenTipBody ? ` — ${cmd.screenTipBody}` : ''}`;
      if (cmd.disabled) dropBtn.setAttribute('aria-disabled', 'true');
      dropBtn.innerHTML =
        cmd.buttonKind === 'split'
          ? '<span aria-hidden="true">▾</span>'
          : `<span class="lean-ribbon-ico" aria-hidden="true">${cmd.icon}</span><span class="lean-ribbon-lbl">${cmd.label} ▾</span>${cmd.keyTip ? `<span class="lean-ribbon-keytip" aria-hidden="true">${cmd.keyTip}</span>` : ''}`;

      const pop = document.createElement('div');
      pop.id = popId;
      pop.className = 'lean-ribbon-popover';
      pop.setAttribute('popover', 'auto');
      const popHdr = document.createElement('div');
      popHdr.className = 'lean-ribbon-pop-header';
      popHdr.textContent = cmd.label;
      pop.appendChild(popHdr);

      (cmd.menuItems || []).forEach((mi) => {
        const mBtn = document.createElement('button');
        mBtn.type = 'button';
        mBtn.className = `lean-ribbon-pop-item${mi.divider ? ' lean-ribbon-pop-sep' : ''}`;
        mBtn.innerHTML = `<span>${mi.icon ? `${mi.icon} ` : ''}${mi.label}</span>${mi.shortcut ? `<kbd>${mi.shortcut}</kbd>` : ''}`;
        mBtn.addEventListener('click', () => {
          triggerCommand({ label: mi.label, wiredActionName: mi.actionName, actionExpr: mi.actionExpr });
          try {
            (pop as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
          } catch {
            // ignore
          }
        });
        pop.appendChild(mBtn);
      });

      wrap.append(dropBtn, pop);
      attachPopoverPositionFallback(dropBtn, pop);
      return wrap;
    }

    // Standard `push` or `toggle` button
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `lean-ribbon-btn size-${cmd.size}`;
    btn.title = `${cmd.screenTipTitle}${cmd.screenTipBody ? ` — ${cmd.screenTipBody}` : ''}`;
    btn.setAttribute('aria-label', cmd.label);
    // Per `toolbar` guide: ONLY toggle buttons set `aria-pressed`; one-shot push buttons must NOT!
    if (cmd.buttonKind === 'toggle') {
      btn.setAttribute('aria-pressed', cmd.checked ? 'true' : 'false');
    }
    if (cmd.disabled) btn.setAttribute('aria-disabled', 'true');
    btn.innerHTML = `<span class="lean-ribbon-ico" aria-hidden="true">${cmd.icon}</span><span class="lean-ribbon-lbl">${cmd.label}</span>${cmd.keyTip ? `<span class="lean-ribbon-keytip" aria-hidden="true">${cmd.keyTip}</span>` : ''}`;
    btn.addEventListener('click', () => {
      if (cmd.disabled) return;
      triggerCommand(cmd);
    });
    return btn;
  };

  const renderGalleryControl = (gal: ResolvedRibbonGallery): HTMLElement => {
    const wrap = document.createElement('div');
    wrap.className = 'lean-ribbon-gallery';
    wrap.setAttribute('aria-label', gal.title);

    const inlineStrip = document.createElement('div');
    inlineStrip.className = 'lean-ribbon-gallery-strip';

    const makeCard = (it: ResolvedRibbonGallery['items'][number], inPopover = false): HTMLButtonElement => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `lean-ribbon-gal-card${inPopover ? ' in-pop' : ''}`;
      const selected = gal.selectedValue === it.id || gal.selectedValue === it.label;
      card.setAttribute('aria-pressed', selected ? 'true' : 'false');
      card.style.minWidth = `${Math.min(92, gal.itemWidthPx)}px`;
      card.innerHTML = `
        <span class="lean-ribbon-gal-preview" style="background:${it.previewBgHex || '#fff'};color:${it.previewFgHex || '#0f172a'};font-weight:${it.previewFontWeight || 'normal'};font-size:${it.previewFontSizePx || 12}px">${it.previewText || it.label}</span>
        <span class="lean-ribbon-gal-lbl">${it.label}</span>
      `;
      card.addEventListener('click', () => {
        triggerCommand({
          label: `${gal.title}: ${it.label}`,
          wiredActionName: gal.wiredActionName,
          actionExpr: it.actionExpr,
          buttonKind: 'toggle'
        });
      });
      return card;
    };

    gal.items.slice(0, Math.max(2, Math.min(4, gal.columns))).forEach((it) => {
      inlineStrip.appendChild(makeCard(it, false));
    });
    wrap.appendChild(inlineStrip);

    if (gal.allowExpandPopover && gal.items.length > 0) {
      const popId = `${uidPrefix}-gal-${gal.id}`;
      const expBtn = document.createElement('button');
      expBtn.type = 'button';
      expBtn.className = 'lean-ribbon-gal-expand';
      expBtn.setAttribute('popovertarget', popId);
      expBtn.setAttribute('aria-expanded', 'false');
      expBtn.setAttribute('aria-label', `Expand ${gal.title} Gallery`);
      expBtn.title = `More ${gal.title}`;
      expBtn.textContent = '⏷';

      const pop = document.createElement('div');
      pop.id = popId;
      pop.className = 'lean-ribbon-popover lean-ribbon-gal-pop';
      pop.setAttribute('popover', 'auto');

      const hdr = document.createElement('div');
      hdr.className = 'lean-ribbon-pop-header';
      hdr.textContent = `${gal.title} (${gal.items.length})`;
      pop.appendChild(hdr);

      const grid = document.createElement('div');
      grid.className = 'lean-ribbon-gal-pop-grid';
      gal.items.forEach((it) => {
        const c = makeCard(it, true);
        c.addEventListener('click', () => {
          try {
            (pop as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
          } catch {
            // ignore
          }
        });
        grid.appendChild(c);
      });
      pop.appendChild(grid);
      wrap.append(expBtn, pop);
      attachPopoverPositionFallback(expBtn, pop);
    }

    return wrap;
  };

  if (!ui.collapsed) {
    const panelsHost = document.createElement('div');
    panelsHost.className = 'lean-ribbon-panels';

    model.visibleTabs.forEach((tab: ResolvedRibbonTab) => {
      const isSel = tab.tabId === ui.activeTabId;
      const panel = document.createElement('div');
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', `${uidPrefix}-tab-${tab.tabId}`);
      if (!isSel) {
        panel.setAttribute('hidden', 'until-found');
      }
      // Sync selection if find-in-page reveals a hidden="until-found" tab panel (per `tabs` guide)
      panel.addEventListener('beforematch', () => selectTab(tab.tabId, false));

      // Inner band wrapper holds padding/borders/background (NOT the `tabpanel` element itself!)
      const band = document.createElement('div');
      band.className = 'lean-ribbon-band';
      band.setAttribute('role', 'toolbar');
      band.setAttribute('focusgroup', 'toolbar wrap');
      band.setAttribute('aria-label', `${tab.label} commands`);

      tab.groups.forEach((grp: ResolvedRibbonGroup, gIdx) => {
        const grpEl = document.createElement('div');
        grpEl.className = 'lean-ribbon-group';
        grpEl.setAttribute('role', 'group');
        grpEl.setAttribute('aria-label', grp.label);

        const body = document.createElement('div');
        body.className = 'lean-ribbon-group-body';

        // Group large items side-by-side and pack consecutive medium/small items into vertical stacks (classic Office feel!)
        let stackEl: HTMLDivElement | null = null;
        const flushStack = () => {
          if (stackEl) {
            body.appendChild(stackEl);
            stackEl = null;
          }
        };

        grp.entries.forEach((entry) => {
          if (entry.entryKind === 'gallery') {
            flushStack();
            body.appendChild(renderGalleryControl(entry.gallery));
          } else {
            const cmd = entry.command;
            const el = renderCommandControl(cmd);
            if (ui.layoutMode === 'classic' && (cmd.size === 'small' || cmd.size === 'medium')) {
              if (!stackEl || stackEl.children.length >= 3) {
                flushStack();
                stackEl = document.createElement('div');
                stackEl.className = 'lean-ribbon-stack-col';
              }
              stackEl.appendChild(el);
            } else {
              flushStack();
              body.appendChild(el);
            }
          }
        });
        flushStack();
        grpEl.appendChild(body);

        const footer = document.createElement('div');
        footer.className = 'lean-ribbon-group-footer';
        const footerLbl = document.createElement('span');
        footerLbl.textContent = grp.label;
        footer.appendChild(footerLbl);

        if (grp.showDialogLauncher) {
          const dlgBtn = document.createElement('button');
          dlgBtn.type = 'button';
          dlgBtn.className = 'lean-ribbon-dlg-launcher';
          dlgBtn.title = `${grp.label} settings dialog`;
          dlgBtn.setAttribute('aria-label', `Open ${grp.label} dialog`);
          dlgBtn.textContent = '↘';
          dlgBtn.addEventListener('click', () => {
            if (grp.dialogActionName && opts.onExecuteActionName) {
              opts.onExecuteActionName(grp.dialogActionName);
            }
            announce(`${grp.label} dialog launcher activated`);
          });
          footer.appendChild(dlgBtn);
        }
        grpEl.appendChild(footer);
        band.appendChild(grpEl);

        if (gIdx < tab.groups.length - 1) {
          const sep = document.createElement('span');
          sep.className = 'lean-ribbon-grp-sep';
          sep.setAttribute('role', 'separator');
          sep.setAttribute('aria-orientation', 'vertical');
          band.appendChild(sep);
        }
      });

      attachToolbarRovingFallback(band);
      panel.appendChild(band);
      panelEls.push(panel);
      panelsHost.appendChild(panel);
    });

    root.appendChild(panelsHost);
  }

  // Optional Below-the-Ribbon QAT placement
  if (model.showQat && ui.qatPosition === 'below') {
    const belowBar = document.createElement('div');
    belowBar.className = 'lean-ribbon-qat-below';
    belowBar.appendChild(buildQatStrip());
    root.appendChild(belowBar);
  }

  /* =========================================================================
   * 4. FILE BACKSTAGE OVERLAY (AUTHENTIC OFFICE BACKSTAGE VIEW)
   * ========================================================================= */
  if (ui.backstageOpen && model.showFileBackstage) {
    const bs = document.createElement('div');
    bs.className = 'lean-ribbon-backstage';
    bs.setAttribute('role', 'dialog');
    bs.setAttribute('aria-label', `${model.fileLabel} Backstage`);

    const nav = document.createElement('div');
    nav.className = 'lean-ribbon-bs-nav';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'lean-ribbon-bs-back';
    backBtn.textContent = '← Back';
    backBtn.addEventListener('click', () => {
      ui.backstageOpen = false;
      rerender();
    });
    nav.appendChild(backBtn);

    model.backstageItems.forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `lean-ribbon-bs-item${ui.activeBackstageId === item.id ? ' is-active' : ''}`;
      b.innerHTML = `<span aria-hidden="true">${item.icon || '📄'}</span><span>${item.label}</span>`;
      b.addEventListener('click', () => {
        ui.activeBackstageId = item.id;
        if (item.actionName || item.actionExpr) {
          triggerCommand({ label: item.label, wiredActionName: item.actionName, actionExpr: item.actionExpr });
        }
        rerender();
      });
      nav.appendChild(b);
    });

    const activeItem = model.backstageItems.find((i) => i.id === ui.activeBackstageId) || model.backstageItems[0];
    const body = document.createElement('div');
    body.className = 'lean-ribbon-bs-body';
    body.innerHTML = `
      <div class="lean-ribbon-bs-title">${activeItem?.icon || '📄'} ${activeItem?.label || model.fileLabel}</div>
      <p class="lean-ribbon-bs-desc">${activeItem?.description || 'Manage document properties, save state, and multi-target exports.'}</p>
      <div class="lean-ribbon-bs-meta">
        <div><strong>App:</strong> ${model.appTitle}</div>
        <div><strong>Document:</strong> ${model.documentTitle || model.name}</div>
        <div><strong>Tabs:</strong> ${model.visibleTabs.map((t) => t.label).join(' · ')}</div>
        <div><strong>Theme / Layout:</strong> ${model.theme} / ${ui.layoutMode}</div>
      </div>
    `;

    bs.append(nav, body);
    root.appendChild(bs);
  }

  // Keyboard KeyTip shortcut handler (`Alt` toggles KeyTips; pressing a tab KeyTip switches tab!)
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Alt') {
      ui.showKeyTips = !ui.showKeyTips;
      root.classList.toggle('show-keytips', ui.showKeyTips);
      return;
    }
    if (e.key === 'Escape' && ui.backstageOpen) {
      ui.backstageOpen = false;
      rerender();
      return;
    }
    if (ui.showKeyTips && e.key.length === 1) {
      const k = e.key.toUpperCase();
      if (k === 'F' && model.showFileBackstage) {
        e.preventDefault();
        ui.backstageOpen = true;
        ui.showKeyTips = false;
        rerender();
        return;
      }
      const matchTab = model.visibleTabs.find((t) => t.keyTip === k);
      if (matchTab) {
        e.preventDefault();
        ui.showKeyTips = false;
        root.classList.remove('show-keytips');
        selectTab(matchTab.tabId, true);
      }
    }
  });

  host.append(root, liveStatus);
}
