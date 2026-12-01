# Tutorial · Microsoft Office-Compatible Ribbon Control

LeanUI ships a complete, node-based **Microsoft Office 365 / Fluent UI-compatible Ribbon Control** (including atomic `ribbon_command` items and drill-down `subGraph` support) wired directly to LeanUI's **ViewModel**, **ControlTemplates**, **Static Verifier (`RIB001`–`RIB003`)**, **Scratchpad**, **Solution Hub**, and **all 5 CodeGen targets** (`Lean 4`, `React TSX`, `Standalone HTML`, `Uno 7 / C#`, and `FerroUI / Rust`).

<!-- diagram: studio-office-ribbon-word | Live Studio Snapshot: Word-Compatible Office Ribbon with File Backstage, QAT, KeyTips & Styles Gallery -->

<!-- diagram: graph-office-ribbon-excel | Annotated Excel Ribbon Graph: AutoSum Split Menu, Contextual Chart Tab & Reactive Formula ViewModel -->

---

## 1. Office Ribbon Feature Set

Every feature expected from a desktop-class Office Ribbon is composable via typed nodes on the Graph canvas:

- **File Backstage View**: Accent `File` tab opens a full Office Backstage overlay (`Info`, `New`, `Save`, `Export`, `Print`, live workspace metadata, `← Back` and `Esc` dismissal).
- **Quick Access Toolbar (QAT)**: Customizable top icon strip (`Save`, `Bold`, `AutoSum`, etc.) with a `▾` customize popover to pin/unpin commands and toggle **Show Above / Below the Ribbon**.
- **Standard & Contextual Tab Groups**: Wire `ribbon_tab` nodes to `ribbon.tabs`; give any tab a `contextualGroup` (e.g., `Picture Tools`, `Chart Tools`), `contextualColorHex`, and reactive ViewModel `visibleWhenExpr` (e.g., `hasImageSelected`) so Contextual Tabs appear and hide dynamically!
- **All 8 Office Command Controls (`ribbon_button`)**: `push`, `toggle` (with `aria-pressed`), `split` (primary action + anchored dropdown popover), `dropdown`, `combobox` (two-way bound via `$value`), `color_picker` (anchored color swatch grid), `checkbox`, and `separator`, in `large`, `medium`, and `small` densities.
- **In-Ribbon Styles Gallery (`ribbon_gallery`)**: Inline live visual preview cards (Word Styles / Excel Cell Styles) with selection rings and an expandable `⏷` popover grid.
- **Classic ⇄ Simplified Ribbon, Collapse/Pin & Container-Query Adaptive Density**: Switch between Classic multi-row Office Ribbon and single-row Simplified Ribbon, collapse/pin with `⌃`/`⌄`, and resize freely — `@container` queries automatically compact large buttons when space narrows.
- **Office KeyTips (`Alt`) & "Tell Me" Command Search**: Press `Alt` or click **`KeyTips`** to display authentic Office `F`, `H`, `N`, `W`, `JP`, `V`, `1`, `2`, `3` badges; use the live **Tell Me** search box to find and execute any command across all tabs and Backstage.
- **ControlTemplate Chrome (`template` port)**: Wire any verified `ControlTemplate` (e.g., `OfficeRibbonChrome`) directly to `ribbon.template` to theme accent, surface, and radius tokens.

---

## 2. Step-by-Step: Explore the Word & Excel Ribbon Presets

1. Open the **Preset Selector** in the top toolbar and choose **`Office Word Ribbon & ViewModel Document Suite`** (`office_ribbon_word`).
2. Inspect the composable Node Graph hierarchy:
   - **ViewModel States & Invariant**: `activeTab`, `isBold`, `isItalic`, `isUnderline`, `textAlign`, `fontFamily`, `textColor`, `selectedStyle`, `hasImageSelected`, `zoomPct`, `saveCount` + `ZoomBoundsSafe` (`zoomPct >= 50 && zoomPct <= 400`).
   - **Ribbon Hierarchy**: `ribbon_button` / `ribbon_gallery` → `ribbon_group` (`Clipboard`, `Font`, `Paragraph`, `Styles`, `Tables & Media`, `Zoom & View`, `Picture Styles`) → `ribbon_tab` (`Home`, `Insert`, `View`, and Contextual `Picture Format`) → `WordOfficeRibbon` (`ribbon`), plus `OfficeRibbonChrome` (`control_template`) wired to `ribbon.template`.
3. Interact with the Ribbon in the **Live Preview** dock:
   - Click **`Bold`**, **`Italic`**, **`Underline`**, and **`Center`** in the **Font** / **Paragraph** groups and watch both their `aria-pressed="true"` states and the bound **Live Document Canvas** below update immediately!
   - Open the **`Paste ▾`** split menu and pick **`Keep Text Only`** or change **`Font`** (`Georgia`) and **`Color`** (`#047857`).
   - Click **`Title`** or **`Intense`** in the **Styles** `ribbon_gallery` (or expand `⏷` to see all 6 styles).
   - Click **`🖼 Toggle Picture Selection`** (or switch to **`Insert`** → **`Pictures`**): watch the teal **`PICTURE TOOLS · Picture Format`** Contextual Tab dynamically appear on the tab strip!
   - Click **`File`** to open the full Office Backstage overlay, toggle **`Simplified`** and **`KeyTips`**, and search `"Zoom"` in the **Tell Me** box to execute **`Zoom In`** in one click.
   - Click **`💾`** on the Ribbon titlebar to export your `.leanui-ribbon.json` customization profile.
4. Next, switch to **`Office Excel Ribbon & Formula Analytics`** (`office_ribbon_spreadsheet`) to see the Excel green `office_colorful` theme, **`AutoSum`** split menu (`Sum`, `Average`, `Max`), **`Number`** format combobox, **`Conditional Styles`** gallery, **`Gridlines`** / **`Freeze Top Row`** checkboxes, and the orange **`CHART TOOLS · Chart Design`** contextual tab!

---

## 3. Building Your Own Node-Based Ribbon

1. Open the **Palette** dock (`Node Palette (80 Kinds)`) and expand **`Office Ribbon Control Suite`**:
   - Drop **`Ribbon`** (`ribbon`) inside your root `container`.
   - Drop **`Rib Tab`** (`ribbon_tab`) and wire `out` → `ribbon.tabs`.
   - Drop **`Rib Group`** (`ribbon_group`) and wire `out` → `ribbon_tab.groups`.
   - Drop **`Rib Cmd`** (`ribbon_button`) or **`Rib Gallery`** (`ribbon_gallery`) and wire `out` → `ribbon_group.items` (or `ribbon.qat` for Quick Access Toolbar buttons).
   - Wire any command's `onClick` port to an `action` node, or set `checkedExpr` / `disabledExpr` / `valueExpr` / `actionExpr` in the **Inspector**.
2. Open **Solution Hub** (`+ New`) and try **`Office Ribbon Starter (Word + Excel)`** (`office_ribbon_starter`) or **`Enterprise Office 365 Ribbon & Document Suite`** (`enterprise_office_ribbon_suite`), then switch to **`✎ Scratchpad`** to inspect the Responsive Trio and side-by-side Word + Excel Ribbons!
3. Open the right-hand **CodeGen** tabs (`Lean 4`, `React`, `HTML`, `Uno 7`, `FerroUI`) to export production code for any target.

See the **[Office Ribbon Control Reference](./18-office-ribbon-control-reference.md)** for full port schemas, `RIB001`–`RIB003` verifier rules, and CodeGen APIs.
