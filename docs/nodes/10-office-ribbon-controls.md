# Node Reference · Chapter 10: Office-Compatible Ribbon Controls

Full Microsoft Word & Excel-compatible Office Ribbon hierarchy built bottom-up from atomic `ribbon_command` items through buttons, split menus, styles galleries, collapsible groups, contextual tabs, and the complete File Backstage & QAT Ribbon shell (`RIB001`–`RIB003`).

<!-- diagram: studio-office-ribbon-word | Live Studio Snapshot: Word-Compatible Office Ribbon with File Backstage, QAT, Contextual Tabs & Styles Gallery -->

---

## Tier 0 · Atomic Ribbon Primitive (1 Kind)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `ribbon_command` | `⚛ Atomic` | `enabled : Bool` | `out : RibbonItem`, `onClick : Event` | Lowest-level atomic menu, QAT, backstage, or gallery entry (`role: menu_item \| qat_action \| backstage_entry \| gallery_item \| separator`, `commandId`, `label`, `icon`, `shortcut`, `actionExpr`, `enabledExpr`). |

## Tier 1 · Composite Ribbon Commands, Galleries, Groups & Tabs (4 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `ribbon_button` | `◈ Composite` | `checked : Bool`, `disabled : Bool`, `value : AnyValue` | `out : RibbonItem`, `onClick : Event` | Rich Office command (`push`, `toggle`, `split`, `dropdown`, `combobox`, `color_picker`, `checkbox`, `separator`) with `large`/`medium`/`small` adaptive sizing, KeyTips, ScreenTips & ViewModel action bindings. |
| `ribbon_gallery` | `◈ Composite` | `selected : AnyValue` | `out : RibbonItem`, `onSelect : Event` | In-Ribbon live-preview gallery (`columns`, `itemWidthPx`, `items[]`, `selectedExpr`, `allowExpandPopover`) for Word Styles or Excel Cell Formatting. |
| `ribbon_group` | `◈ Composite (↗)` | `items : RibbonItem` | `out : RibbonGroup` | Labeled command cluster with optional Dialog Box Launcher (`showDialogLauncher`), `collapsePriority`, and drill-down `subGraph` (`↗`)! |
| `ribbon_tab` | `◈ Composite (↗)` | `groups : RibbonGroup`, `visible : Bool` | `out : RibbonTab` | Standard or Contextual Tab (`tabId`, `label`, `keyTip`, `contextualGroup`, `contextualColorHex`, `visibleWhenExpr`) with drill-down `subGraph` (`↗`)! |

## Tier 2 · Office Ribbon Shell (1 Kind)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `ribbon` | `▣ View (↗)` | `parent`, `tabs : RibbonTab`, `template : Template`, `style`, `res` | `onTabChange`, `onCommand` | Complete Microsoft Office Ribbon (`office_light`/`office_dark`/`office_colorful`/`fluent_mica`, `classic`/`simplified` layout, Quick Access Toolbar, Tell Me search, Alt KeyTips, File Backstage, ControlTemplate chrome, and `↗` drill-down). |

<!-- diagram: graph-office-ribbon-excel | Annotated Graph: Excel Ribbon Architecture with AutoSum Split Command, Contextual Chart Tab & Formula ViewModel -->
