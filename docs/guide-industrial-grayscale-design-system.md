# Industrial Grayscale Design System & Mandatory Rules (Rule 10)

LeanUI Studio, its flagship samples, its documentation portal, and its cross-platform code generators follow a unified **Industrial-Grade Neutral Grayscale Design System (Mandatory Rule 10)** grounded in **ISA-101 High-Performance HMI (HPHMI)** standards, **Linear / Geist / CAD-CAM cognitive ergonomics**, and **WCAG 2.2 AA/AAA + Modern Web Standards**.

<!-- diagram: studio-app-overview | LeanUI Studio Industrial Grayscale Workspace — 92%+ Achromatic Neutral Surfaces with Rationed Semantic Signals -->

---

## 1. Core Philosophy: Calm by Default · One Color, One Meaning

Traditional developer tools and legacy HMIs often suffer from **"Christmas Tree Syndrome"** — rainbow category stripes, neon gradients, blue-tinted chrome, and competing colored buttons that cause eye fatigue and drown out genuine errors or formal verification results.

LeanUI enforces **three non-negotiable visual ergonomics laws**:

1. **92–95% Achromatic Neutral Grayscale**: All chrome, docks, toolbars, drafting canvases, structural nodes, group frames, wires, and default controls use **pure zinc-graphite neutral grays** (zero cool-blue or violet wash).
2. **Color Is Reserved Strictly for Important Signals**: Chromatic color appears **only** when it carries actionable cognitive meaning — focus/selection, Lean 4 proof status, guarded mutation/caution, or critical error/destructive action.
3. **Never Color Alone (WCAG 1.4.1)**: Every semantic signal is paired with an icon, monospace badge, or shape (`✓`, `⚠`, `✕`, `STATE`, `INV`, `ACT`) so operators with color-vision deficiencies or Windows Forced Colors Mode retain 100% comprehension.

---

## 2. The 12-Step Achromatic Neutral Ramp (Light & Dark Modes)

Defined in [`apps/studio/src/styles/tokens.css`](../apps/studio/src/styles/tokens.css) using `color-scheme: light dark`, `light-dark()`, and automatic `@media (prefers-color-scheme: dark)` fallbacks so native browser chrome, scrollbars, and inputs adapt cleanly with zero flash of un-themed content (FOUC).

### 2.1 Light Mode — Architectural Drafting Paper & Graphite
Optimized for well-lit engineering offices, laptops, and high-glare tablets:

| Role | Token | Hex | Contrast vs `#ffffff` | Usage |
|---|---|---|---|---|
| **Elevated Surface** | `--bg-surface-light`, `--bg-node-light` | `#ffffff` | — | Node cards, artboards, active tabs, dialogs |
| **Work Area Canvas** | `--bg-canvas-light`, `--ui-surface-workarea` | `#fafafa` | — | Graph drafting stage & Vector Design canvas |
| **Tier 1 Chrome** | `--bg-topbar-start-light`, `--ui-surface-chrome` | `#f0f0f2` | — | Topbar, Doc Tabs, `36px` Command Bars, Bottom Console |
| **Tier 2 Toolbox** | `--ui-surface-toolbox` | `#ededef` | — | Left Palette & Solution Explorer (matte separation) |
| **Tier 3 Inspector** | `--ui-surface-inspector`, `--bg-900-light` | `#f4f4f5` | — | Right Inspector, Live Preview chrome, Timeline |
| **Structural Hairline** | `--border-light`, `--ui-hairline` | `#d4d4d8` | — | 1px panel dividers, card borders, input boundaries |
| **Strong Boundary** | `--border-strong-light`, `--ui-hairline-strong` | `#a1a1aa` | 2.6:1 / 3:1+ | Active borders, scrollbar thumbs, resting wires |
| **Muted Ink** | `--text-muted-light` | `#595962` | **7.0:1 (AAA)** | Secondary hints, metadata, timestamps |
| **Secondary Ink** | `--text-secondary-light` | `#3f3f46` | **10.3:1 (AAA)** | Menu labels, panel controls, body copy |
| **Primary Ink / Hero CTA** | `--text-primary-light` | `#09090b` | **19.6:1 (AAA)** | Headings, live data values, monochrome primary CTA (`λ Prove`) |

### 2.2 Dark Mode — 24/7 Control Room Precision Graphite
Optimized for low-light engineering studios and 24/7 monitoring rooms (pure charcoal graphite — zero distracting blue cast):

| Role | Token | Hex | Contrast vs `#111113` | Usage |
|---|---|---|---|---|
| **Deep Frame** | `--bg-950-dark` | `#09090b` | — | Outer shell recess & code well frame |
| **Work Area Canvas** | `--bg-canvas-dark`, `--ui-surface-workarea` | `#0d0d0f` | — | Low-glare drafting canvas + subtle `rgba(255,255,255,0.11)` dot grid |
| **Tier 1 Chrome** | `--bg-topbar-start-dark`, `--ui-surface-chrome` | `#111113` | — | Topbar, Doc Tabs, `36px` Command Bars, Code panels |
| **Tier 2 Toolbox** | `--ui-surface-toolbox` | `#141416` | — | Left Palette & Solution Explorer matte surface |
| **Tier 3 Inspector** | `--ui-surface-inspector` | `#121214` | — | Right Inspector & Live Preview dock |
| **Elevated Surface** | `--bg-surface-dark`, `--bg-node-dark` | `#18181b` | — | Node cards, active tabs, floating popovers |
| **Hover / Active Fill** | `--bg-800-dark` | `#202024` | — | Hovered items, active toggle pills |
| **Structural Hairline** | `--border-dark`, `--ui-hairline` | `#27272a` | — | Crisp 1px panel & card borders |
| **Strong Boundary** | `--border-strong-dark`, `--ui-hairline-strong` | `#3f3f46` | — | Focused boundaries, resting wires, input edges |
| **Muted Ink** | `--text-muted-dark` | `#8e8e98` | **5.9:1 (AA+)** | Captions, metadata, inactive icons |
| **Secondary Ink** | `--text-secondary-dark` | `#c4c4cc` | **10.9:1 (AAA)** | Labels, secondary controls, descriptions |
| **Primary Ink / Hero CTA** | `--text-primary-dark` | `#f4f4f5` | **17.4:1 (AAA)** | Primary text, active values, monochrome primary CTA (`λ Prove`) |

---

## 3. Strictly Rationed 4-Signal Semantic Palette

Outside of explicit user-authored design tokens (`DesignVariableAtom` / `StyleNode`), **ONLY these four chromatic signals** are permitted anywhere in Studio UI, Graph Canvas, or SVG Diagrams:

| Signal | Token | Light Hex | Dark Hex | Exclusive Permitted Uses |
|---|---|---|---|---|
| **Focus / Selection** | `--signal-focus` | `#1d4ed8` | `#60a5fa` | Keyboard `:focus-visible`, selected node/layer outline & resize handles, active DnD drop slot, prose links |
| **Verified / Pass** | `--signal-success` | `#15803d` | `#34d399` | Lean 4 `Verified (0 err)` pill, Formal Proof / Invariant nodes & wires, `QED` theorems, `90+` audit score |
| **Caution / Guarded Mutation** | `--signal-warning` | `#b45309` | `#fbbf24` | Action / Effect / StateMachine mutation nodes, Debugger paused breakpoint, warning diagnostics |
| **Critical Error / Destructive** | `--signal-danger` | `#b91c1c` | `#f87171` | Lean 4 type/proof errors, invariant violations, invalid edges, destructive Delete actions |

### Graph Canvas, Palette, Iconography & Minimap Discipline
- **Unified `16×16` Industrial SVG Icon System (`apps/studio/src/ui/icons.ts`)**: Every single one of the `208` NodeKinds, all `8` template part sub-kinds, all `14` dock panels, all `10` module kinds, Design Canvas layer rows, Solution Explorer folders/files, Topbar/HUD/CommandBar buttons, Context Menus, Code Panel headers, and Mobile Bottom Navigation MUST use uniform `16×16` `stroke="currentColor"` (`stroke-width="1.35"`, subtle `fill-opacity="0.10–0.16"`) SVG icons — **never** raw color emojis (`🎨`, `🦀`, `🤖`, `📁`, `📚`) or rainbow `.badge-dot` circles.
- **Structural, Data, View, Layout, Component, Template & Domain Nodes**: Neutral graphite accent (`#52525b` Light / `#8e8e98` Dark) — distinguished by crisp matching 1:1 `renderNodeKindIcon` vector glyphs across Palette, Quick-Add, Graph Nodes, Drag Ghosts, `⌘K` Search, and Inspector headers rather than 25 competing rainbow hues.
- **Resting Wires & Group Frames**: Quiet neutral graphite (`var(--border-strong)`); chromatic signaling activates only on Proof check wires (Emerald), Action mutation wires (Amber), Error wires (Red), and active Selection / Causal Trace (Engineering Steel-Blue).
- **Left Node Palette**: Crisp monochrome `14×14` node-kind SVG icons at rest (`var(--text-secondary)`), illuminating in `--signal-focus` on hover, with restrained Emerald/Amber/Red signals only on Proofs, Actions, and Safety/Alarm nodes.
- **Zero Decorative Gradients**: Solid matte surfaces + 1px borders (`--border`) replace consumer-style purple/blue gradients and heavy blurred shadows.
- **Safe CSS Color Mixing**: Always use `color-mix(in oklab, ...)` or `color-mix(in srgb, ...)` — **NEVER** `in oklch` with low-chroma neutrals (avoids Chromium powerless-hue magenta shift bug).

<!-- diagram: panel-topbar | Rule 9 & Rule 10 Topbar — Monochrome High-Contrast Primary CTA, Neutral Chrome & Verified Emerald Status -->

---

## 4. Universal Cross-Target Styling Contract (Non-Diverging Exports)

LeanUI compiles a single formal graph into **Live Preview**, **Standalone HTML**, **React TSX**, **Uno Platform 7 (C# / XAML)**, and **FerroUI (Rust / XAML)**.

To prevent target divergence and avoid polluting exported source code with unwanted theme frameworks, all code generators MUST obey the **Stock-Default + Applied Styling Rule**:

1. **Zero Unnecessary Theme Boilerplate in Exports**: Never generate custom theme providers, color-scheme switches, or large theme registries in exported HTML/React/C#/Rust output unless the user's graph explicitly defines `StyleNode`, `ResourceNode`, `ControlTemplate`, or `DesignVariableAtom` nodes.
2. **Respect Native Platform Stock Defaults**:
   - **HTML / React**: Emit minimal semantic CSS with `color-scheme: light dark` and clean neutral defaults so native browser controls behave natively.
   - **Uno Platform 7 (C# / XAML)**: Use stock WinUI/Fluent controls (`Button`, `TextBox`, `ToggleSwitch`, `Expander`) without unnecessary theme overrides; emit `.Background(...)` / `.Foreground(...)` only when the graph specifies a `StyleNode` or explicit `variant`.
   - **FerroUI (Rust / XAML)**: Use stock FerroUI controls with minimal neutral defaults; emit explicit colors only when modeled in the graph.
3. **Coherent Cross-Target Fallback Tokens**: Whenever a target must emit a minimal fallback for `variant="primary"`, `variant="danger"`, or card borders, **every target MUST use the exact same industrial neutral defaults**:
   - Primary Fill: `#18181b` (foreground `#ffffff`)
   - Surface Fill: `#ffffff` (canvas `#fafafa`)
   - Structural Border: `#d4d4d8`
   - Primary Ink: `#09090b`, Secondary Ink: `#3f3f46`, Muted Ink: `#52525b`
   - Semantic Danger: `#b91c1c`, Semantic Verified: `#15803d`
4. **Coherent Flagship Samples**: Default presets (`VectorDesignSaaSStudio`, `DesignComponentKitStudio`, and `generateDesignGraphFromPrompt`) use the Industrial Grayscale palette by default (`#18181b` / `#f4f4f5` primary CTA, `#ffffff` / `#18181b` surfaces, `#15803d` / `#34d399` verified metric signal, neutral `#71717a` group frames), honoring explicit user color requests (`emerald`, `blue`, `amber`, `rose`, `violet`) only when prompted.

---

## 5. Accessibility, Forced Colors & High-Contrast AAA

- **WCAG 2.2 AA/AAA**: Every text/background token pair exceeds 4.5:1 (primary text exceeds 17:1; secondary exceeds 10:1; muted exceeds 5.9:1).
- **Windows Forced Colors Mode (`@media (forced-colors: active)`)**: `tokens.css` maps surface, text, border, and focus tokens directly to CSS System Colors (`Canvas`, `CanvasText`, `ButtonBorder`, `GrayText`, `Highlight`) so every control, border, and focus ring stays crisp when system High Contrast is enabled.
- **Explicit AAA Mode (`data-contrast="aaa"`)**: Available under `⚙ View & Preferences` for pure `#000000` / `#ffffff` maximum-contrast operation.

---

## 6. Mandatory Pre-Merge Checklist (Rule 10)

Before merging any PR that modifies Studio CSS, UI components, samples, SVG diagrams, or CodeGen targets:

- [ ] **Pure Neutral Grayscale**: Are all new chrome, panel, dock, and canvas backgrounds pure neutral zinc-graphite (`--bg-*`, `--ui-surface-*`) with **zero** blue/purple slate cast or decorative gradients?
- [ ] **Rationed Signals Only**: Is every chromatic color strictly one of the 4 semantic signals (`--signal-focus`, `--signal-success`, `--signal-warning`, `--signal-danger`) or an explicit user-authored design token?
- [ ] **No Rainbow Clutter**: Do resting graph nodes, group frames, wires, and palette items remain calm grayscale (color reserved for Proofs, Actions, Errors, and Selection)?
- [ ] **Both Light & Dark Modes Verified**: Have both Light and Dark themes (plus Forced Colors / AAA) been visually inspected with ≥ 4.5:1 text contrast and ≥ 3:1 UI boundary contrast?
- [ ] **Universal Non-Diverging Exports**: Do HTML, React, Uno Platform, and FerroUI outputs stay on stock platform defaults (no unrequested theme bloat) and share the exact same neutral fallback palette?
- [ ] **Docs & SVG Parity**: Have `@leanui/codegen-diagrams` SVGs and the Docs Portal been rebuilt so documentation visuals match the live Industrial Grayscale theme?
