# Node Reference · Chapter 4: UI Atoms, Layout, Navigation & Controls

Complete visual UI control catalog starting from the lowest-level atomic **`ui_atom`** primitive up through responsive layout containers, docking workspaces, navigation chrome, form inputs, data visualizations, and feedback widgets.

<!-- diagram: tut2-step4b-studio-live | Live Annotated UI Hierarchy: Containers, Responsive Layout, Styled Inputs, Lists & Actions -->

---

## Tier 0 · Atomic UI, Event & Chart Mark Primitives (3 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `ui_atom` | `⚛ Atomic (▣)` | `parent : VNode`, `text : Display`, `style`, `res` | `children : VNode`, `onClick : Event` | Lowest-level DOM/Layout primitive (`box`, `span`, `flex_row`, `flex_col`, `svg_icon`, `spacer`, `portal_slot`) with direct `gapPx`, `paddingPx`, `bgHex`, `fgHex`, `radiusPx`, `svgPath`. Foundation for composing custom controls & widgets! |
| `ui_event_atom` | `⚛ Atomic (ƒ)` | `target : VNode \| AnyValue` | `evt : UiEvent`, `event : Event` | Atomic UI gesture, event listener & ARIA binding (`eventKind: click \| input \| change \| keydown \| pointer \| aria_attr \| state_bind`, `targetPort`, `handlerExpr`, `ariaRole`). Paired with `ui_atom` inside every Copy-on-Write UI control! |
| `chart_series_atom` | `⚛ Atomic` | `data : List \| MathSignal \| Nat \| Int` | `mark : ChartMark` | Atomic data visualization mark (`markKind: bar_mark \| line_mark \| point_mark \| arc_slice \| axis_tick \| legend_item`, `seriesKey`, `valueExpr`, `colorHex`). Foundation for `chart` & `report_chart`! |

## Layout & Surface Containers (10 Kinds)

| Kind | Tier | Key Properties | Primary Ports |
| :--- | :--- | :--- | :--- |
| `container` | `▣ View` | `tag` (`section`/`div`/`form`/`main`/`header`/`footer`/`article`), `layout` (`col`/`row`/`grid`), `styleVariant` | `parent`, `style` → `children` |
| `grid` | `▣ View` | `columns`, `smColumns`, `mdColumns`, `minColWidthPx`, `gapPx` | `parent`, `style` → `children` |
| `split_view` | `▣ View` | `direction` (`horizontal`/`vertical`), `ratioPct`, `collapsible` | `parent`, `style` → `children` |
| `scroll` | `▣ View` | `direction`, `maxHeightPx`, `scrollbarStyle` | `parent`, `style` → `children` |
| `card` | `▣ View` | `title`, `subtitle`, `footerText`, `elevated` | `parent`, `style`, `res` → `children` |
| `modal` | `▣ View` | `title`, `closeOnBackdrop`, `size` | `parent`, `open : Bool` → `children`, `onClose` |
| `drawer` | `▣ View` | `title`, `side` (`left`/`right`/`bottom`), `widthPx` | `parent`, `open : Bool` → `children`, `onClose` |
| `accordion` | `▣ View` | `summary`, `defaultOpen` | `parent`, `style` → `children` |
| `conditional` | `▣ View` | `invert` | `parent`, `when : Bool` → `children` |
| `tabs` | `▣ View` | `tabLabels[]`, `variant` | `parent`, `active : Nat` → `children`, `onChange` |

## Navigation, Docking & Tabbed IDE Chrome (7 Kinds)

| Kind | Tier | Key Properties | Primary Ports |
| :--- | :--- | :--- | :--- |
| `navbar` | `▣ View` | `brand`, `links[]`, `sticky` | `parent`, `style`, `res` |
| `nav_rail` | `▣ View` | `brand`, `items[]`, `collapsible`, `compact` | `parent`, `activeItem` → `onSelect` |
| `command_bar` | `▣ View` | `title`, `subtitle`, `showSearch`, `commands[]` | `parent`, `query` → `onSearch`, `onCommand` |
| `dock_layout` | `▣ View` | `preset`, `resizable` | `parent`, `style` → `children` |
| `dock_pane` | `▣ View` | `title`, `zone` (`left`/`center`/`right`/`bottom`), `icon`, `badge` | `parent`, `open : Bool` → `children` |
| `tab_view` | `▣ View` | `variant` (`underline`/`pills`/`vertical`), `tabPosition`, `tabs[]` | `parent`, `activeTab` → `children` |
| `tab_page` | `▣ View` | `title`, `icon`, `badge`, `layout` | `parent` → `children` |

## Inputs, Data Views, Display & Feedback (25 Kinds)

| Category | Node Kinds (All `▣ View`) |
| :--- | :--- |
| **Display & Media** | `text` (`h1`–`h3`/`p`/`span`/`badge`/`code`), `stat` (KPI + trend), `chart` (bar/line/pie), `code_block` (syntax-highlighted Lean/code), `image`, `badge`, `avatar`, `divider` |
| **Interactive Inputs** | `input` (`text`/`number`/`email`/`password`/`checkbox`/`range`/`date`), `textarea`, `select`, `toggle`, `slider`, `date_picker`, `color_picker`, `rating`, `chip_group`, `button` (`primary`/`secondary`/`danger`/`ghost` + `navigateToModuleId`) |
| **Data & Hierarchy** | `list` (templated repeating list), `table` (sortable data table), `tree_view` (collapsible nested tree) |
| **Progress & Feedback** | `progress`, `stepper`, `breadcrumb`, `alert` (`info`/`success`/`warning`/`error`) |
