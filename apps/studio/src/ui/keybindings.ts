import { escapeHtml } from '@leanui/core';

export interface ShortcutItem {
  keys: string;
  action: string;
  context?: string;
}

export interface ShortcutGroup {
  id: string;
  icon: string;
  title: string;
  description: string;
  items: ShortcutItem[];
}

export interface ContextMenuSurfaceDoc {
  surface: string;
  trigger: string;
  actions: string;
}

export const STUDIO_SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    id: 'designer',
    icon: '🎨',
    title: 'Vector Designer & Split Mode',
    description: 'Direct manipulation, deletion, layout-aware reordering, smart resizing, pan/zoom & Figma export.',
    items: [
      { keys: 'Delete / Backspace', action: 'Delete selected layer(s) or variable (promotes children safely)' },
      { keys: 'Shift + Delete / ⌫', action: 'Cascade-delete container and all nested children' },
      { keys: '⌘/Ctrl + C · X · V', action: 'Copy, Cut, or Paste selected design layers' },
      { keys: '⌘/Ctrl + D', action: 'Duplicate selected layer(s) inside current container' },
      { keys: '⌘/Ctrl + A', action: 'Select all layers in active Design Scene' },
      { keys: '⌘/Ctrl + G', action: 'Wrap selection in a new Auto-Layout Frame / Container' },
      { keys: '⌘/Ctrl + Shift + G', action: 'Unwrap container (promote children to parent)' },
      { keys: 'Shift + A', action: 'Cycle Auto-Layout mode (NONE → VERTICAL → HORIZONTAL)' },
      { keys: 'Alt + Shift + A', action: 'Run 1-Click 10-Rule Heuristic Auto-Fix' },
      { keys: '[  /  ]', action: 'Move layer Earlier / Later in container flow or stack' },
      { keys: '⌘/Ctrl + [  /  ]', action: 'Send to Back / Bring to Front' },
      { keys: 'Arrow Keys', action: 'Nudge 1px (Shift+Arrow: 8px; Alt+Arrow: reorder in Auto-Layout)' },
      { keys: 'F2', action: 'Rename selected layer or variable' },
      { keys: 'Enter / Shift + Enter', action: 'Select first child / Select parent container' },
      { keys: 'V  /  H', action: 'Switch to Select tool (V) or Hand Pan tool (H)' },
      { keys: 'Middle-Drag · Right-Drag · Space/Alt + Drag', action: 'Free pan Design Canvas from anywhere (short Right-Click still opens Context Menu)' },
      { keys: 'Shift + Wheel  /  Alt + Wheel  /  2-Finger Scroll', action: 'Horizontal pan (Shift+Wheel), vertical pan (Alt+Wheel), or 2D trackpad pan' },
      { keys: 'Wheel / Pinch / Ctrl+Wheel / + / −', action: 'Cursor-anchored zoom (10%–800%)' },
      { keys: '0  /  1', action: 'Fit Artboards to Viewport (0) / Reset Zoom 100% (1)' },
      { keys: 'G  /  Shift + G', action: 'Toggle 8pt Spatial Grid (G) / Per-Panel Helper Guides (⇧G)' },
      { keys: 'F · R · O · T', action: 'Quick-insert Frame (F), Rectangle (R), Ellipse (O), Text (T)' },
      { keys: 'Shift + L · Shift + P', action: 'Toggle Designer Layers rail (⇧L) or Properties rail (⇧P)' },
      { keys: 'Shift + S', action: 'Toggle Side-by-Side Graph | Design Split Mode' },
      { keys: 'Shift / Alt + Resize', action: 'Lock aspect ratio (Shift) / Resize from center (Alt)' },
      { keys: 'Escape', action: 'Clear selection / close audit drawer or context menu' }
    ]
  },
  {
    id: 'graph',
    icon: '◆',
    title: 'Node Graph Canvas & Wires',
    description: 'Node editing, wire routing, magnetic snapping, sizing & formal verification.',
    items: [
      { keys: 'Delete / Backspace', action: 'Delete selected node(s), group, or selected wire' },
      { keys: 'Alt + Delete / ⌫', action: 'Bypass & Heal Wires around a single selected node' },
      { keys: '⌘/Ctrl + C · X · V', action: 'Copy, Cut, or Paste selected graph nodes & internal wires' },
      { keys: '⌘/Ctrl + D', action: 'Duplicate selected node(s) in-place' },
      { keys: '⌘/Ctrl + A', action: 'Select all nodes in current graph' },
      { keys: '⌘/Ctrl + G', action: 'Group selected nodes into a titled Group Frame' },
      { keys: 'F2', action: 'Rename primary selected node' },
      { keys: 'Arrow / Shift + Arrow', action: 'Nudge selected nodes (8px / 32px)' },
      { keys: 'F', action: 'Fit entire graph (or current selection) to viewport' },
      { keys: '0', action: 'Reset Graph Canvas camera to (0, 0) at 100%' },
      { keys: 'Alt + L', action: 'Run active Auto-Layout algorithm on graph' },
      { keys: 'Middle-Drag · Right-Drag · Space/Alt + Drag', action: 'Pan infinite Graph, Flow, Scratchpad & Logic canvases from anywhere (short Right-Click opens menu)' },
      { keys: 'Shift + Wheel  /  Alt + Wheel  /  2-Finger Scroll', action: 'Horizontal pan (Shift+Wheel), vertical pan (Alt+Wheel), or 2D trackpad pan' },
      { keys: 'Wheel / Pinch / Ctrl+Wheel', action: 'Cursor-anchored zoom across Graph, Design, Flow, Scratchpad & 3D stages' },
      { keys: 'Alt + Arrow (or Arrow with no selection)', action: 'Smooth keyboard pan across Graph Canvas (Shift: fast pan)' },
      { keys: 'Double-click Wire', action: 'Splice a Reroute waypoint onto wire' },
      { keys: 'Escape', action: 'Cancel wire drag or clear selection' }
    ]
  },
  {
    id: 'global',
    icon: '⌘',
    title: 'Global IDE, Workspace & Stage Switching',
    description: 'Work across any panel, solution workspace, stage mode, or Lean 4 verification.',
    items: [
      { keys: '?  /  F1  /  ⌘/Ctrl + /', action: 'Open Keyboard Shortcuts & Context Menus Help' },
      { keys: '⌘/Ctrl + K  or  ⌘/Ctrl + P', action: 'Open Command Palette & Universal Search' },
      { keys: '⌘/Ctrl + I', action: 'Open Inline Contextual AI Agent Command Bar (with live selection, diagnostics & VCS context)' },
      { keys: '⌘/Ctrl + Shift + G', action: 'Focus Source Control, Revision History & Visual Diff Panel' },
      { keys: '⌘/Ctrl + S  (⇧S: Save As)', action: 'Save Solution workspace (.leanui-sln.json)' },
      { keys: '⌘/Ctrl + Z  /  ⌘⇧Z · ⌘Y', action: 'Undo / Redo across Graph & Designer' },
      { keys: '⌘/Ctrl + Shift + L', action: 'Run Real Lean 4 Kernel Verification (λ Prove)' },
      { keys: '⌘/Ctrl + B', action: 'Toggle Left IDE Sidebar (Solution / Palette / Inspector)' },
      { keys: '⌘/Ctrl + J', action: 'Toggle Bottom Verification Console & Debugger' },
      { keys: 'Alt + 1 .. Alt + 9', action: 'Switch Stage Mode (1:Graph, 2:Split, 3:Design, 4:Flow, 5:Explode, 6:3D Orbit, 7:Multi, 8:Scratchpad, 9:Proto)' }
    ]
  },
  {
    id: 'tabs_explorer',
    icon: '🗂',
    title: 'Solution Explorer, Palette & Document Tabs',
    description: 'Navigate 10,000+ modules, tabs, dock zones & the 208-kind node palette.',
    items: [
      { keys: 'Ctrl + Tab / Ctrl + Shift + Tab', action: 'Cycle next / previous open document tab' },
      { keys: 'Alt + W', action: 'Close active document tab' },
      { keys: 'Arrow Up / Down (Explorer)', action: 'Move focus across projects, folders & modules' },
      { keys: 'Enter (Explorer)', action: 'Open module or expand/collapse project/folder' },
      { keys: 'F2 (Explorer)', action: 'Rename focused module' },
      { keys: 'Delete (Explorer)', action: 'Delete focused module or project' },
      { keys: '⌘/Ctrl + Shift + F', action: 'Focus Node Palette search filter' },
      { keys: 'Enter (Palette Item)', action: 'Insert focused node onto active Graph or Designer' }
    ]
  },
  {
    id: 'debug_timeline',
    icon: '⏱',
    title: 'Debugger, Live Preview & Time-Travel Timeline',
    description: 'Step-through execution, breakpoints, UI inspect & state history scrubbing.',
    items: [
      { keys: 'F5', action: 'Continue live execution when paused at breakpoint' },
      { keys: 'F9', action: 'Toggle breakpoint on primary selected node' },
      { keys: 'F10', action: 'Step forward one execution path node' },
      { keys: 'Arrow Left / Right (Timeline)', action: 'Scrub previous / next state history frame' },
      { keys: 'Home / End (Timeline)', action: 'Jump to initState (#0) / latest live state' },
      { keys: 'Space (Timeline)', action: 'Play / Pause timeline replay' }
    ]
  }
];

export const STUDIO_CONTEXT_MENU_SURFACES: ContextMenuSurfaceDoc[] = [
  {
    surface: 'Designer Layer (Artboard & Layer Tree)',
    trigger: 'Right-click layer',
    actions: 'Rename, Edit Text, Cut/Copy/Paste/Duplicate, Move Up/Down/Front/Back, Wrap in Auto-Layout Frame, Unwrap, Cycle Auto-Layout, Detach to Canvas, Select Parent, Align (2+), Fill Parent W, Reset Overrides, Jump to Graph, Delete / Cascade Delete'
  },
  {
    surface: 'Designer Empty Canvas',
    trigger: 'Right-click viewport background',
    actions: 'Insert Frame/Rect/Ellipse/Vector/Text/Comp/Inst/Var, Insert UI Controls (Button, Card, Container, Input, Dock, Grid, Split), Paste at Cursor, Select All, Toggle Grid/Guides/Split, Fit/100%, Auto-Fix, Export Figma/SVG'
  },
  {
    surface: 'Designer Variables List',
    trigger: 'Right-click variable token',
    actions: 'Edit Token Value, Duplicate Variable, Jump to Node in Graph, Delete Variable'
  },
  {
    surface: 'Graph Node, Group, Wire & Canvas',
    trigger: 'Right-click node / wire / canvas',
    actions: 'Rename, Open in Design Mode, Open Logic/Template/Sub-Program, Inspect, Toggle Breakpoint, Cut/Copy/Paste/Duplicate, Group, Extract Sub-Program, Node Sizing & Match Size, Bypass & Heal Wires, Delete, Quick Add'
  },
  {
    surface: 'Node Palette',
    trigger: 'Right-click any of 208 node kinds',
    actions: 'Add to Graph Canvas, Insert onto Design Canvas (for UI-valid kinds), Copy Node Kind ID, Open Node Docs'
  },
  {
    surface: 'Live UI Preview',
    trigger: 'Right-click any rendered control',
    actions: 'Select in Graph, Open & Select in Design Mode, Inspect Properties, Duplicate Control, Delete Control, Toggle UI Inspect Overlay, Reset Runtime State'
  },
  {
    surface: 'Solution Explorer & Document Tabs',
    trigger: 'Right-click project, folder, module, empty tree, or tab',
    actions: 'Open in Graph/Design/Split, Add Item/Folder/Project, Rename, Duplicate, Delete, Close / Close Others / Close Right / Close All, Pin Tab, New Blank Solution, Samples'
  },
  {
    surface: 'Console, Timeline, Code & Spatial Stages',
    trigger: 'Right-click diagnostic, trace row, code editor, or Flow/Scratchpad/3D viewport',
    actions: 'Jump to Node/Module, Open in Design, Copy Message/Code/Trace JSON, Play/Pause/Reset Timeline, Re-Prove Lean 4, Fit View, Switch Stage Mode, Export Diagram'
  }
];

let dialogEl: HTMLDialogElement | null = null;

function ensureShortcutsDialog(): HTMLDialogElement {
  if (dialogEl && dialogEl.isConnected) return dialogEl;
  const dlg = document.createElement('dialog');
  dlg.id = 'shortcutsHelpDialog';
  dlg.className = 'studio-dialog shortcuts-help-dialog';
  dlg.innerHTML = `
    <div class="shortcuts-dlg-shell">
      <div class="shortcuts-dlg-head">
        <div>
          <h2 class="shortcuts-dlg-title">⌨ Keyboard Shortcuts &amp; Context Menus</h2>
          <p class="shortcuts-dlg-sub">Full keyboard &amp; right-click coverage across Designer, Graph, Split Mode, Preview, Explorer &amp; Debugger</p>
        </div>
        <div class="shortcuts-dlg-head-actions">
          <a class="btn btn-sm" href="./docs/guide-keyboard-shortcuts-and-context-menus.html" target="_blank" rel="noopener" style="text-decoration:none">📖 Full Docs Guide ↗</a>
          <button type="button" class="btn btn-sm btn-ghost" id="shortcutsDlgCloseBtn" aria-label="Close shortcuts help">✕</button>
        </div>
      </div>

      <div class="shortcuts-dlg-toolbar">
        <input type="search" id="shortcutsSearchInput" class="input-ctrl shortcuts-search-input" placeholder="Filter shortcuts or context menu actions (e.g. delete, auto-layout, duplicate, split, preview)…" autocomplete="off" />
        <div class="shortcuts-tab-chips" id="shortcutsTabChips">
          <button type="button" class="shortcuts-chip active" data-sc-cat="all">All</button>
          ${STUDIO_SHORTCUT_GROUPS.map((g) => `<button type="button" class="shortcuts-chip" data-sc-cat="${g.id}">${g.icon} ${escapeHtml(g.title.split('&')[0].trim())}</button>`).join('')}
          <button type="button" class="shortcuts-chip" data-sc-cat="context_menus">🖱 Context Menus</button>
        </div>
      </div>

      <div class="shortcuts-dlg-body scroller" id="shortcutsDlgBody"></div>
    </div>
  `;

  document.body.appendChild(dlg);
  dialogEl = dlg;

  let activeCat = 'all';
  const searchInp = dlg.querySelector<HTMLInputElement>('#shortcutsSearchInput')!;
  const bodyEl = dlg.querySelector<HTMLElement>('#shortcutsDlgBody')!;

  const renderBody = () => {
    const q = searchInp.value.trim().toLowerCase();
    const parts: string[] = [];

    if (activeCat !== 'context_menus') {
      for (const group of STUDIO_SHORTCUT_GROUPS) {
        if (activeCat !== 'all' && activeCat !== group.id) continue;
        const matched = group.items.filter(
          (it) =>
            !q ||
            it.keys.toLowerCase().includes(q) ||
            it.action.toLowerCase().includes(q) ||
            group.title.toLowerCase().includes(q)
        );
        if (matched.length === 0) continue;
        parts.push(`
          <section class="shortcuts-group">
            <div class="shortcuts-group-head">
              <h3>${group.icon} ${escapeHtml(group.title)}</h3>
              <span>${escapeHtml(group.description)}</span>
            </div>
            <div class="shortcuts-table">
              ${matched
                .map(
                  (it) => `
                <div class="shortcuts-row">
                  <span class="shortcuts-action">${escapeHtml(it.action)}</span>
                  <kbd class="shortcuts-kbd">${escapeHtml(it.keys)}</kbd>
                </div>`
                )
                .join('')}
            </div>
          </section>
        `);
      }
    }

    if (activeCat === 'all' || activeCat === 'context_menus') {
      const matchedMenus = STUDIO_CONTEXT_MENU_SURFACES.filter(
        (m) =>
          !q ||
          m.surface.toLowerCase().includes(q) ||
          m.trigger.toLowerCase().includes(q) ||
          m.actions.toLowerCase().includes(q)
      );
      if (matchedMenus.length > 0) {
        parts.push(`
          <section class="shortcuts-group">
            <div class="shortcuts-group-head">
              <h3>🖱 Right-Click Context Menus Across LeanUI Studio</h3>
              <span>Every surface supports Arrow Up/Down, Home/End, Enter &amp; Escape keyboard navigation inside open context menus.</span>
            </div>
            <div class="shortcuts-ctx-grid">
              ${matchedMenus
                .map(
                  (m) => `
                <div class="shortcuts-ctx-card">
                  <div class="shortcuts-ctx-card-head">
                    <strong>${escapeHtml(m.surface)}</strong>
                    <span class="shortcuts-ctx-trig">${escapeHtml(m.trigger)}</span>
                  </div>
                  <p>${escapeHtml(m.actions)}</p>
                </div>`
                )
                .join('')}
            </div>
          </section>
        `);
      }
    }

    bodyEl.innerHTML =
      parts.length > 0
        ? parts.join('')
        : `<div class="shortcuts-empty">No shortcuts or context menus match "${escapeHtml(searchInp.value)}".</div>`;
  };

  searchInp.addEventListener('input', renderBody);
  dlg.querySelectorAll<HTMLButtonElement>('[data-sc-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCat = btn.dataset.scCat || 'all';
      dlg.querySelectorAll('.shortcuts-chip').forEach((c) => c.classList.toggle('active', c === btn));
      renderBody();
    });
  });

  dlg.querySelector('#shortcutsDlgCloseBtn')?.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });

  renderBody();
  return dlg;
}

export function openKeyboardShortcutsModal(initialFilter?: string): void {
  const dlg = ensureShortcutsDialog();
  const searchInp = dlg.querySelector<HTMLInputElement>('#shortcutsSearchInput');
  if (searchInp && initialFilter !== undefined) {
    searchInp.value = initialFilter;
    searchInp.dispatchEvent(new Event('input'));
  }
  if (!dlg.open) dlg.showModal();
  searchInp?.focus();
}

export function initKeyboardShortcutsHelp(): void {
  document.getElementById('shortcutsHelpBtn')?.addEventListener('click', () => {
    openKeyboardShortcutsModal();
  });
}
