# Reference · Microsoft Office-Compatible Ribbon Control

Complete technical reference for LeanUI's composable, ViewModel-connected, templated Office Ribbon architecture (including atomic `ribbon_command` items & drill-down `subGraph` support across `@leanui/core`, `@leanui/verifier`, `@leanui/codegen-*`, and `@leanui/studio`).

<!-- diagram: graph-office-ribbon-excel | Annotated Office Excel Ribbon Graph: Tabs, Groups, AutoSum Split Command, Contextual Chart Tab & ViewModel -->

---

## 1. Typed Ribbon Ports

Defined in `packages/core/src/graph/ports.ts`:

| Port Type | Wire Color | Producers | Consumers |
| :--- | :--- | :--- | :--- |
| `RibbonTab` | `#2563eb` | `ribbon_tab.out`, `reroute.out` | `ribbon.tabs`, `reroute.in` |
| `RibbonGroup` | `#7c3aed` | `ribbon_group.out`, `reroute.out` | `ribbon_tab.groups`, `reroute.in` |
| `RibbonItem` | `#0284c7` | `ribbon_button.out`, `ribbon_gallery.out`, `reroute.out` | `ribbon_group.items`, `ribbon.qat`, `reroute.in` |

---

## 2. Ribbon Node Catalog (5 Node Kinds — 80 Total Node Kinds)

### 2.1 `ribbon` (`category: 'view'`)
- **Inputs**: `parent: View`, `tabs: RibbonTab`, `qat: RibbonItem`, `activeTab: String`, `data: AnyValue`, `template: Template`, `style: Style`
- **Outputs**: `onTabChange: Event`, `onCommand: Event`, `onBackstageAction: Event`
- **Fields**: `appTitle`, `documentTitle?`, `accentHex`, `theme` (`office_light | office_dark | office_colorful | fluent_mica`), `layoutMode` (`classic | simplified`), `collapsible`, `collapsed`, `showQat`, `qatPosition` (`above | below`), `showSearch`, `searchPlaceholder?`, `showFileBackstage`, `fileLabel`, `backstageItems[]`, `showKeyTips`, `activeTabId`, `templateName?`, `ariaLabel?`.

### 2.2 `ribbon_tab` (`category: 'design'`)
- **Inputs**: `groups: RibbonGroup`, `visible: Bool`, `data: AnyValue`
- **Outputs**: `out: RibbonTab`
- **Fields**: `tabId`, `label`, `keyTip`, `contextualGroup?`, `contextualColorHex?`, `visibleWhenExpr?`, `order`.

### 2.3 `ribbon_group` (`category: 'design'`)
- **Inputs**: `items: RibbonItem`, `data: AnyValue`
- **Outputs**: `out: RibbonGroup`, `onDialogLaunch: Event`
- **Fields**: `groupId`, `label`, `icon?`, `showDialogLauncher`, `dialogActionName?`, `collapsePriority`, `templateName?`.

### 2.4 `ribbon_button` (`category: 'design'`)
- **Inputs**: `checked: Bool`, `disabled: Bool`, `value: AnyValue`, `template: Template`
- **Outputs**: `out: RibbonItem`, `onClick: Event`
- **Fields**: `commandId`, `label`, `icon`, `buttonKind` (`push | toggle | split | dropdown | combobox | color_picker | checkbox | separator`), `size` (`large | medium | small`), `keyTip`, `shortcut?`, `screenTipTitle?`, `screenTipBody?`, `checkedExpr?`, `disabledExpr?`, `valueExpr?`, `actionExpr?` (supports `$value`), `menuItems?`, `options?`, `pinToQat?`, `templateName?`.

### 2.5 `ribbon_gallery` (`category: 'design'`)
- **Inputs**: `selected: String`, `data: AnyValue`, `template: Template`
- **Outputs**: `out: RibbonItem`, `onSelect: Event`
- **Fields**: `galleryId`, `title`, `columns`, `itemWidthPx`, `selectedExpr?`, `allowExpandPopover`, `items: RibbonGalleryItemDef[]`, `templateName?`.

---

## 3. Core Ribbon Runtime API (`@leanui/core`)

Exported from `packages/core/src/ribbon/index.ts`:
- `resolveRibbonModel(ribbon, graph, env): ResolvedRibbonModel`
- `interpolateRibbonText(raw, env): string`
- `searchRibbonCommands(model, query): RibbonSearchHit[]`
- `serializeRibbonConfig(model): string` & `parseRibbonConfig(raw): RibbonCustomizationConfig | null`

---

## 4. Static Verifier Rules (`RIB001`–`RIB003`)

Implemented in `packages/verifier/src/verifier.ts`:

| Code | Severity | Checked Condition |
| :--- | :--- | :--- |
| `RIB001` | Error | `ribbon.accentHex` must be valid `#RRGGBB`, at least one `ribbon_tab` must be connected to `ribbon.tabs`, and all wired `tabId`s must be non-empty and unique. |
| `RIB002` | Error / Warning | Every `ribbon_tab` and non-separator `ribbon_button` requires a non-empty accessible label; contextual tabs require valid `contextualColorHex`; `ribbon_gallery` requires `columns >= 1` and >= 1 item; duplicate tab `keyTip` values emit a warning. |
| `RIB003` | Error | All ViewModel expressions (`visibleWhenExpr`, `checkedExpr`, `disabledExpr`, `valueExpr`, `selectedExpr`) must parse cleanly under `ExprEngine`. |

---

## 5. Presets, Templates & 5-Target CodeGen

- **Built-in Presets (25 total)**: `office_ribbon_word`, `office_ribbon_spreadsheet`.
- **Item Templates (30 total)**: `ribbon_office_shell`, `ribbon_contextual_tab`, `ribbon_style_gallery`.
- **Project Template (11 total)**: `ribbon_office_chrome`.
- **Solution Templates (19 total)**: `office_ribbon_starter`, `enterprise_office_ribbon_suite`.
- **CodeGen (`packages/codegen-common/src/ribbon-emitters.ts`)**:
  - **Lean 4**: `RibbonSpec`, `RibbonTabSpec`, `RibbonGroupSpec`, `RibbonCommandSpec`, `RibbonGallerySpec` + `by decide` theorems (`_has_tabs`, `_nonempty`).
  - **React TSX**: `OFFICE_RIBBON_TABS`, `<LeanOfficeRibbonView />` with File Backstage, Contextual Tabs, KeyTips, Tell Me search, and Simplified/Classic mode.
  - **Standalone HTML**: `__renderAllRibbons(env)` with accessible `role="tablist"`, `focusgroup`, and `role="toolbar"`.
  - **Uno 7 / C#**: `OfficeRibbonModel`, `RibbonTabDefinition`, `RibbonGroupDefinition`, `RibbonCommandItem`, `RibbonGalleryItem`.
  - **FerroUI / Rust**: `RibbonButtonKind`, `RibbonCommand`, `RibbonTab`, `OfficeRibbon`, `build_office_ribbon()`.
  - **SVG Diagrams**: Distinct badges (`Ribbon`, `RibTab`, `CtxTab`, `RibGrp`, `RibBtn`, `RibGal`).
