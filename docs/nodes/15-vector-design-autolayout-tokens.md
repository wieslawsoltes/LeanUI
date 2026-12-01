# Chapter 15 · Vector Design, Auto-Layout & Design Variables Nodes (12 Kinds)

All 12 Vector Design node kinds obey LeanUI's **Atomic-First Bottom-Up Stratification** (**5** Tier 0 Atomic Primitives + **5** Tier 1 Atomic-Backed CoW Composite Sub-Programs + **2** Tier 2 Live Interactive Views), synchronize **bidirectionally 1:1** with the **🎨 Design** WYSIWYG Canvas and **ControlTemplate Editor**, enforce Verifier rules **`DES001`–`DES004`**, and compile across **all 5 CodeGen targets + Real Figma Export**.

<!-- diagram: tut9-step1-vector-design-artboard | Vector Design & Auto-Layout Node Architecture -->

---

## Tier 0 · Atomic Vector Design Primitives (5 Kinds)

### 1. `design_paint_atom` (`⚛ Paint`)
- **Tier**: `⚛ Atomic` (`category: 'design'`)
- **Inputs**: `varIn : DesignVariable | Resource | Style`
- **Outputs**: `paint : DesignPaint`, `style : Style`
- **Key Properties**: `paintRole` (`fill | stroke`), `paintType` (`SOLID | GRADIENT_LINEAR | GRADIENT_RADIAL | GRADIENT_ANGULAR | IMAGE`), `color`, `opacity`, `gradientEndColor`, `gradientAngle`, `blendMode`, `strokeWeight`, `strokeAlign` (`INSIDE | CENTER | OUTSIDE`), `dashPattern`, `boundVariable`
- **Verifier**: `DES004` validates `0 <= opacity <= 1`.

### 2. `design_effect_atom` (`⚛ Effect`)
- **Tier**: `⚛ Atomic` (`category: 'design'`)
- **Inputs**: `varIn : DesignVariable | MathSignal`
- **Outputs**: `effect : DesignEffect`
- **Key Properties**: `effectType` (`DROP_SHADOW | INNER_SHADOW | LAYER_BLUR | BACKGROUND_BLUR`), `color`, `opacity`, `offsetX`, `offsetY`, `radius`, `spread`, `visible`

### 3. `design_vector_atom` (`⚛ Vector`)
- **Tier**: `⚛ Atomic` (`category: 'design'`)
- **Inputs**: `paint : DesignPaint | DesignVariable | Style`, `effect : DesignEffect`
- **Outputs**: `layer : DesignLayer`, `draw : DrawShape`
- **Key Properties**: `shapeKind` (`rectangle | ellipse | polygon | star | line | path | boolean`), `designX`, `designY`, `width`, `height`, `cornerRadius`, `pathData`, `booleanOp`, `fillColor`, `strokeColor`, `strokeWeight`, `opacity`, `rotation`, `boundFillVar`
- **Verifier**: `DES001` validates `width > 0`, `height > 0`, `cornerRadius >= 0`.

### 4. `design_layout_atom` (`⚛ AutoLay`)
- **Tier**: `⚛ Atomic` (`category: 'design'`)
- **Inputs**: `varIn : DesignVariable | Nat | MathSignal`
- **Outputs**: `layout : DesignLayout`
- **Key Properties**: `layoutMode` (`NONE | HORIZONTAL | VERTICAL`), `primaryAxisSizingMode` (`FIXED | AUTO`), `counterAxisSizingMode` (`FIXED | AUTO`), `primaryAxisAlignItems`, `counterAxisAlignItems`, `itemSpacing`, `paddingTop/Right/Bottom/Left`, `layoutWrap`, `constraintH`, `constraintV`

### 5. `design_variable_atom` (`⚛ Var Tok`)
- **Tier**: `⚛ Atomic` (`category: 'design'`)
- **Inputs**: *(none — source token)*
- **Outputs**: `variable : DesignVariable`, `res : Resource`
- **Key Properties**: `collectionName`, `tokenName`, `varType` (`COLOR | FLOAT | STRING | BOOLEAN`), `lightValue`, `darkValue`, `compactValue`, `description`
- **Verifier**: `DES003` validates non-empty `tokenName` and valid `#hex` syntax for `COLOR` tokens.

---

## Tier 1 · Atomic-Backed Composite Sub-Programs (5 Kinds)

<!-- diagram: tut9-step2-design-component-kit | Master Components, O(1) CoW Instances & Multi-Mode Variable Collections -->

### 6. `design_frame` (`Frame ↗`)
- **Tier**: `◈ Composite` (`subGraph` drill-down + CoW cloneable + `designFrameToSubGraph`)
- **Inputs**: `children : DesignLayer | VNode | TemplatePart`, `layout : DesignLayout`, `paint : DesignPaint`, `effect : DesignEffect`
- **Outputs**: `layer : DesignLayer`, `vnode : VNode`
- **Key Properties**: `frameName`, `presetSize`, `designX`, `designY`, `width`, `height`, `clipContent`, `fillColor`, `strokeColor`, `strokeWeight`, `cornerRadius`, `opacity`, `layoutMode`, `itemSpacing`, `paddingTop/Right/Bottom/Left`, `shadowElevation` (`none | sm | md | lg | glass`)
- **Verifier**: `DES001` proves positive dimensions and non-negative spacing/padding.

### 7. `design_text` (`Design Txt ↗`)
- **Tier**: `◈ Composite` (`subGraph` drill-down + `designTextToSubGraph`)
- **Inputs**: `data : AnyValue | DesignVariable`, `paint : DesignPaint | DesignVariable | Style`
- **Outputs**: `layer : DesignLayer`
- **Key Properties**: `characters`, `fontFamily`, `fontSize`, `fontWeight`, `lineHeight`, `letterSpacing`, `textAlignHorizontal`, `textAutoResize`, `fillColor`, `opacity`, `designX`, `designY`, `width`, `height`, `boundVariable`
- **Verifier**: `DES002` validates non-empty characters and `8 <= fontSize <= 256`.

### 8. `design_component` (`Component ↗`)
- **Tier**: `◈ Composite` (Reusable Master Component & Variant Set + `designComponentToSubGraph`)
- **Inputs**: `children : DesignLayer | VNode | TemplatePart`, `layout : DesignLayout`, `paint : DesignPaint`, `effect : DesignEffect`
- **Outputs**: `layer : DesignLayer`, `tpl : Template`
- **Key Properties**: `componentName`, `variantGroup`, `variantProps`, `description`, `designX`, `designY`, `width`, `height`, `fillColor`, `strokeColor`, `cornerRadius`, `layoutMode`, `itemSpacing`, `padding`, `exposedProps`

### 9. `design_instance` (`Instance ↗`)
- **Tier**: `◈ Composite` (O(1) sparse overrides referencing a Master `design_component` + `designInstanceToSubGraph`)
- **Inputs**: `master : DesignLayer | Template`, `paint : DesignPaint | DesignVariable`
- **Outputs**: `layer : DesignLayer`
- **Key Properties**: `componentRef`, `instanceName`, `variantSelection`, `textOverride`, `fillOverride`, `designX`, `designY`, `width`, `height`
- **Verifier**: `DES004` warns if `componentRef` points to an unknown master component.

### 10. `design_page` (`Design Pg ↗`)
- **Tier**: `◈ Composite` (Top-level Multi-Artboard Design Page + `designPageToSubGraph`)
- **Inputs**: `layers : DesignLayer | VNode | Template`, `variables : DesignVariable | Resource | Style`
- **Outputs**: `layer : DesignLayer`
- **Key Properties**: `pageName`, `backgroundColor`, `activeMode` (`Light | Dark | Compact`), `gridSize`, `enableHeuristics`, `exportFileName`

---

## Tier 2 · Interactive Live Views (2 Kinds)

### 11. `design_artboard_view` (`Artboard ↗`)
- **Tier**: `▣ View` (`category: 'view'`)
- **Inputs**: `parent : VNode`, `page : DesignLayer | Template`, `style : Style`
- **Outputs**: `onSelect : Event`
- **Capabilities**: Live SVG artboard preview, Light/Dark/Compact variable mode switcher, `🎨 Edit WYSIWYG` launcher, Heuristic score badge, and 1-click Figma Plugin ZIP / REST JSON export.

### 12. `design_system_board` (`Design Sys ↗`)
- **Tier**: `▣ View` (`category: 'view'`)
- **Inputs**: `parent : VNode`, `page : DesignLayer | DesignVariable | Template`, `style : Style`
- **Outputs**: `onExport : Event`
- **Capabilities**: Live Design System specification board displaying multi-mode Color/Spacing Variables, Master Component Variant inventory, 10-rule Heuristic Audit metrics, and 1-click Figma Plugin ZIP & W3C DTCG `.tokens.json` export.
