# UI/UX Visual Hierarchy & Reusable Command Bar System (Rule 9)

LeanUI Studio enforces a disciplined, reusable IDE UI/UX architecture (**Mandatory Rule 9**) designed so the user's creative work area always dominates the screen, visual hierarchy guides the eye effortlessly, panel tabs stay fully readable with zero clipped text, and new features never clutter the interface with stacked rows of buttons.

<!-- diagram: studio-app-overview | LeanUI Studio Rule 9 Workspace — 4-Tier Surfaces, Clean Dock Tabs with Single ⋯ Menu, Primary Work Area & Compact Graph HUD -->

---

## 1. Core Design Principles

### 1.1 Work-Area Dominance (`≥ 70%` of the Screen)
- The active canvas (**Node Graph**, **Vector Design Artboard**, or **Split Graph | Design**) is the unmistakable focal point of the application.
- Default dock proportions are tuned so sidebars support the canvas rather than crowding it:
  - **Left Dock (Toolbox / Palette / Explorer)**: `236px` wide — dedicated to draggable elements with clear labels and generous hit targets.
  - **Right Dock (Live Preview / Inspector)**: `292px` wide (collapsed automatically in the `Design & UI` preset because Designer includes its own toggleable rails).
  - **Bottom Dock (Console / Debugger)**: `108px` compact drawer.
- **No permanent floating banners or always-visible AI prompt bars** eating vertical canvas space — on-demand tools (like the Designer's **✨ AI Architect** prompt bar or **10-Rule Audit Drawer**) appear cleanly only when invoked and dismiss immediately on `Escape`.

<!-- diagram: panel-topbar | Rule 9 Single-Row Topbar (Universal Icons, Layout ▾, Export ▾, 1 Primary λ Prove CTA) & 3-Mode Stage Switcher (Graph · Split · Design · Views ▾) -->

### 1.2 The 4-Tier Visual Surface Hierarchy
Defined in [`apps/studio/src/styles/ui-hierarchy.css`](../apps/studio/src/styles/ui-hierarchy.css) using `light-dark()` tokens so Light, Dark, and High-Contrast AAA modes maintain identical visual clarity:

| Tier | CSS Token | Role | Visual Character |
|---|---|---|---|
| **Tier 1 · Chrome** | `--ui-surface-chrome` | Topbar, Document Tab Bar, Single-Row `36px` Command Bars, Bottom Console | Quiet, recessed neutral bar with `1px` `--ui-hairline` borders |
| **Tier 2 · Toolbox** | `--ui-surface-toolbox` | Left Node Palette, Solution Explorer, Designer Layer Tree | Distinct matte background separating draggable elements from the work area; labeled items with comfortable spacing |
| **Tier 3 · Inspector** | `--ui-surface-inspector` | Right Property Inspector & Live Preview dock | Calm, structured property sheet with crisp section dividers |
| **Tier 4 · Work Area** | `--ui-surface-workarea` | Graph Canvas & Vector Design Artboard | Highest clarity primary surface where nodes, wires, and designs live |

### 1.3 The 3-Tier Action Hierarchy & Zero Text Cut-Off (Progressive Disclosure)
Avoid the classic "AI UI anti-pattern" where every feature request produces permanently visible buttons or crushes dock tabs:

| Anti-Pattern (Forbidden) | Rule 9 Standard (Mandatory) |
|---|---|
| 5–6 inline dock header buttons (`←`, `→`, `↓`, `⬒`, `❐`, `◀`) crushing open panel tabs (`S…`, `P…`) | **1 compact `⋯` Dock Zone Menu** per dock bar freeing ~90–120px so every open panel tab stays readable |
| 4 permanently visible export buttons (`Figma Plugin`, `Figma JSON`, `Tokens`, `SVG`) | **1 calm `⬇ Export ▾` menu** containing all export targets |
| 8 separate `+ Frame`, `+ Rect`, `+ Ellipse`, `+ Vector`, `+ Text`, `+ Comp`, `+ Inst`, `+ Var` toolbar buttons wrapping across 2–3 rows | **1 `+ Insert ▾` menu** on the toolbar + direct drag-and-drop from the left **Toolbox/Palette** |
| 12 inline buttons in Solution Explorer or 13 buttons in the Graph bottom HUD clipping in Split Mode | **3–7 universal controls + 1 `⋯` Actions/Options menu** (`Solution Actions`, `Timeline Actions`, `Graph Canvas Options`) |
| Wordy toolbar buttons (`Desk \| Tab \| Mob`, `✎ Design`, `⌖ Inspect`, `Reset`) + decorative URL bar clipping inside a `292px` dock | **Icon-only controls (`🖥 ▭ 📱 ✎ ⌖ ↺`)** + `@container (max-width: 420px)` hiding decorative URL/dots automatically |
| Always-visible 44px AI prompt bar permanently shrinking the canvas | **1 subtle `✨ AI` toggle** that floats the prompt bar on demand and closes with `Escape` |
| 10 inline stage buttons squeezing document tabs | **3 primary daily modes** (`◈ Graph · ◫ Split · 🎨 Design`) + **1 `Views ▾` menu** for the 7 specialized inspection/simulation views (`Alt+1..9`) |
| 16 topbar dropdowns & badges overlapping at `1280px` | Universal icon-only tools (`↶`, `↷`, `⌘K`, `?`, `⚙`, Theme) + calm grouped menus (`Layout ▾`, `Export ▾`) + **1 Primary CTA (`λ Prove`)** |

---

## 2. Reusable Single-Row Command Bar (`studio-toolbar.ts`)

Every stage or editor toolbar MUST use [`apps/studio/src/ui/studio-toolbar.ts`](../apps/studio/src/ui/studio-toolbar.ts):

```ts
import {
  renderCommandBarHtml,
  wireCommandBar,
  auditCommandBarErgonomics,
  type CommandBarSpec
} from './studio-toolbar.js';

const spec: CommandBarSpec = {
  id: 'myStageCommandBar',
  ariaLabel: 'Stage Toolbar',
  items: [
    // Tier 1: Common icon-only tools (segmented, priority 1 = always visible)
    { kind: 'button', id: 'toolSel', slot: 'left', icon: '↖', title: 'Select', shortcut: 'V', active: true, priority: 1, segmentGroup: 'tools', onClick: () => {} },
    { kind: 'button', id: 'toolPan', slot: 'left', icon: '✋', title: 'Pan', shortcut: 'H', active: false, priority: 1, segmentGroup: 'tools', onClick: () => {} },
    // Tier 3: Domain actions grouped in clean anchored menus
    { kind: 'menu', id: 'insertMenu', slot: 'left', icon: '+', label: 'Insert', title: 'Insert Element', priority: 1, getMenuItems: () => [/* ... */] },
    { kind: 'menu', id: 'exportMenu', slot: 'right', icon: '⬇', label: 'Export', title: 'Export Artifacts', priority: 1, getMenuItems: () => [/* ... */] }
  ]
};

host.innerHTML = renderCommandBarHtml(spec);
wireCommandBar(host, spec);
```

### Built-In Guarantees
1. **Strict Single-Row `36px` Geometry**: `.studio-cmdbar` uses `height: 36px; flex-wrap: nowrap; overflow: hidden;`. It can NEVER wrap into multiple rows.
2. **Automatic Responsive Overflow (`⋯`)**: A `ResizeObserver` measures `scrollWidth > clientWidth` and progressively collapses `priority: 3` then `priority: 2` items right-to-left into a clean anchored `⋯` menu (preserving checkmarks, shortcuts, and nested menu sections).
3. **Viewport-Clamped, Scrollable Menus**: All `kind: 'menu'` items open via `openAnchoredToolbarMenu(...)` → `showStudioContextMenu(...)` with dynamic `max-height`, `flex-shrink: 0` items, wheel containment, and full keyboard navigation.
4. **Automated Ergonomics Audit**: Call `auditCommandBarErgonomics(spec)` in tests to verify `primaryCtaCount <= 1` and `visibleActionCount <= 14`.

---

## 3. Mobile & Small-Screen Ergonomics (`320px–900px`)

Every Studio feature, stage mode, and panel MUST remain 100% usable on phones and compact tablets without clipped fields or squished canvases:

1. **Overlay Slide-Over Drawers for Side Rails (`<= 780px` container / `<= 900px` viewport)**:
   - In **Vector Design Mode**, **Layers (`◧`)** and **Design Inspector (`◨`)** auto-collapse by default on narrow screens so the Artboard gets 100% width.
   - Toggling either rail opens a mutually exclusive slide-over drawer (`width: min(312px, 88%)`) with a tap-to-dismiss backdrop and `✕` close button; all 2-column property grids use `minmax(0, 1fr)` so inputs and `<select>` controls never clip.
2. **Vertical Stacked Split Mode (`<= 760px`)**:
   - **Graph | Design Split Mode** automatically transitions from side-by-side columns to a vertical top/bottom stack with a full-width horizontal drag splitter (`row-resize`).
3. **Full 14-Panel Mobile Access & Minimal Chrome Budget**:
   - The touch-friendly bottom navigation bar (`min-block-size: 44px`, safe-area aware) exposes **Stage** (synced to `Graph`/`Split`/`Design`/etc.), **Add** (tap-to-add returns directly to canvas), **Edit**, **Live**, **Sln**, and **Panels (`⋯`)** — giving 1-tap full-screen access to Console, Debugger, Proofs, Timeline, AI Agent, Lean 4, HTML, React, Uno 7, and FerroUI.
   - Collapsed desktop bottom-dock strips and redundant single-tab doc strips auto-hide on phones to maximize vertical work-area height.
4. **Full-Bleed Dialog Sheets & Touch Gestures**:
   - All `<dialog>` modals switch to single-column full-viewport sheets (`100dvw × 100dvh`) on `<= 680px`; both Graph Canvas and Vector Design Canvas support 2-finger pinch-zoom & pan, and coarse-pointer resize handles expand hit targets via `::after { inset: -14px; }`.

---

## 4. Pre-Merge UI/UX Checklist (Mandatory for Humans & AI Agents)

Before merging any change that touches Studio UI:

- [ ] Does the primary Work Area occupy **≥ 70%** of the viewport on load (`1440×900` / `1280×800`)?
- [ ] Are Chrome, Toolbox, Inspector, and Work Area clearly separated by background surface and `1px` hairlines in both **Light** and **Dark** themes?
- [ ] Does every toolbar stay strictly **1 single non-wrapping row** (`36px` stage bar, `40px` topbar), even in **Split Mode** and at `1024px` width?
- [ ] Is there **at most 1 Primary CTA** per toolbar?
- [ ] Are infrequent / domain-specific operations (exports, templates, secondary views, preferences, AI prompt bars) tucked cleanly behind **menus or on-demand drawers**?
- [ ] Do all context menus, dropdowns, and toolbar popovers scroll smoothly inside constrained viewports without clipping or leaking wheel events to the canvas?
- [ ] Are all keyboard shortcuts and context menus documented in **[Keyboard Shortcuts & Context Menus Reference](./guide-keyboard-shortcuts-and-context-menus.md)**?
