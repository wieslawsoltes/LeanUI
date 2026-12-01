# Node Reference · Chapter 5: Design System, WCAG Styles, Resources & Control Templates

Formally verified WCAG AA/AAA design tokens, Light/Dark & ICU i18n Resource Dictionaries, and reusable multi-root ControlTemplates authored from atomic template scope nodes.

<!-- diagram: guide-control-templates | Formally Verified WCAG Contrast Tokens, i18n Resource Dictionary & Multi-Root ControlTemplate -->

---

## Tier 0 · Atomic Style & ControlTemplate Scope Primitives (6 Kinds)

Available in the Main Palette (`⚛ Atomic`) and automatically inside Style, Resource & ControlTemplate Sub-Palettes:

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `style_prop_atom` | `⚛ Atomic` | `chain : StyleProp \| Style` | `prop : StyleProp`, `style : Style` | Lowest-level CSS & design token property atom (`propKind: bg \| fg \| padding \| radius \| font_size \| border \| shadow \| i18n_entry \| token_alias`, `propKey`, `propValue`, `locale`). Foundation for Copy-on-Write `style`, `resource` & UI controls! |
| `tpl_prop` | `⚛ Atomic` | — | `val : TemplateBinding` | Declares a strongly typed template property (`propName`, `propType`, `defaultValue`) referenced via `{tpl:propName}`. |
| `tpl_resource` | `⚛ Atomic` | — | `val : Resource` | References a localized or themed token (`resourceKey`, `tokenKind`) checked by verifier rule `TPL003`. |
| `tpl_part` | `⚛ Atomic` | `text`, `bg`, `fg`, `visible` | `part : TemplatePart` | Atomic visual part (`text`, `badge`, `button`, `progress`, `icon`, `content_presenter`, `divider`, `border`) with template bindings. |
| `tpl_trigger` | `⚛ Atomic` | `target : TemplatePart` | `trigger : TemplateTrigger` | Interactive visual state override (`hover`, `active`, `disabled`, `checked`) changing colors/borders cleanly without JS boilerplate. |
| `tpl_root` | `◈ Composite` | `parts : TemplatePart`, `triggers : TemplateTrigger`, `res` | — | Semantic root layout host (`col`, `row`, `grid`, `scroll`, `button`) assembling parts into a verified `ControlTemplate`. |

## Tier 1 & Tier 2 · Styles, Resources & Templated Controls (4 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `style` | `◈ Composite` | `base : Style` | `style : Style` | WCAG AA/AAA checked design token (`tokenName`, `fgHex`, `bgHex`, `borderHex`, `radiusPx`, `paddingPx`) with inheritance & contrast proof! |
| `resource` | `◈ Composite` | — | `res : Resource` | Light/Dark theme token dictionary & multi-locale ICU i18n string bundle (`locales`, `tokens`, `entries`). |
| `control_template` | `◈ Composite (↗)` | `res : Resource` | `template : Template` | Reusable multi-root control blueprint (`templateName`, `targetKind`, `props`, `parts`, `stateTriggers`). Double-click to open the Template Scope Sub-Palette! |
| `templated_control` | `▣ View` | `parent`, `template : Template`, `data`, `res`, `disabled` | `children`, `onClick`, custom template events | Instantiates any `control_template` with live property bindings and full 5-target CodeGen parity. |
