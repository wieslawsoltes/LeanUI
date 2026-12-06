# Cross-Framework Modern UI Capabilities Research & Full-Stack Implementation Guide

LeanUI surveyed all **26 supported generation targets** (SwiftUI, Jetpack Compose, WinUI 3, WPF, Uno Platform 7, .NET MAUI, React 19, HTML5/CSS, iOS UIKit, macOS AppKit, Android Java, React Native, Windows Phone, Windows Forms, FerroUI Rust, Win32, MFC, Qt 6, GTK 4 / Libadwaita, X11/Motif, FLTK, Flash/AIR, Lean 4, Win32 ASM, COBOL, Fortran) and distilled the **6 universal cross-framework UI capability pillars** into **14 strictly Rule-8 atomic-stratified node kinds** (`234` total `NodeKind`s = `76` Tier 0 atoms + `158` complex/UI kinds; `50` built-in presets).

<!-- diagram: export-companion-parity | Cross-Framework UX Runtime (FrameworkUx) & Companion Module Injection Across All 26 Targets -->

## 1. Cross-Framework Feature Matrix

| Pillar | Native Target Equivalents | LeanUI Tier 0 Atoms | LeanUI Tier 1 / Tier 2 Nodes |
|---|---|---|---|
| **Declarative Motion & Springs** | SwiftUI `.interpolatingSpring` / `matchedGeometryEffect`, Compose `spring()`, Web Animations / View Transitions, WinUI Composition Spring, Qt `QPropertyAnimation`, GTK `AdwSpringAnimation` | `ui_animation_atom` | `ui_motion_controller` |
| **Router, Deep Links & Guards** | SwiftUI `NavigationStack` / `.onOpenURL`, Compose `NavHost`, React Router, MAUI `Shell`, WinUI `Frame`, UIKit `UINavigationController`, GTK `AdwNavigationView` | `ui_route_atom` | `ui_router_controller` |
| **Shortcuts, Focus & DnD** | WPF/WinUI `KeyboardAccelerator`, SwiftUI `.keyboardShortcut` / `@FocusState`, Compose `FocusRequester`, Qt `QShortcut`, GTK `GtkShortcutController`, Win32 `ACCEL` | `ui_shortcut_atom` | `ui_a11y_i18n_controller` |
| **Accessibility & i18n/RTL** | Web ARIA / `dir="rtl"`, WinUI `AutomationProperties` / `FlowDirection`, SwiftUI `.accessibilityLabel` / `layoutDirection`, Compose `semantics` / `LocalLayoutDirection`, Qt `QAccessible` / `QTranslator` | `ui_a11y_atom`, `ui_locale_atom` | `ui_a11y_i18n_controller` |
| **Responsive Breakpoints & Overlays** | CSS `@container` / Popover API, WinUI `VisualStateManager` / `InfoBar`, Compose `WindowSizeClass` / `SnackbarHost`, GTK `AdwBreakpoint` / `AdwToastOverlay` | `ui_breakpoint_atom`, `ui_overlay_atom` | `ui_responsive_shell` |
| **Async Suspense & Virtualized Lists** | React 19 `<Suspense>` / ErrorBoundary, SwiftUI `LazyVStack` + `.refreshable` + `.swipeActions`, Compose `LazyColumn` + `PullToRefreshBox`, WinUI `ItemsRepeater`, Win32 `LVS_OWNERDATA` | `ui_overlay_atom`, `ui_a11y_atom` | `ui_async_boundary`, `ui_virtual_list`, `ui_framework_workbench` |

## 2. Static Verification (`UXF001`–`UXF004`)

- **`UXF001`**: Spring damping/stiffness/mass positivity and non-negative duration.
- **`UXF002`**: Route path leading `/` validation and duplicate route path rejection.
- **`UXF003`**: WCAG 2.2 accessibility label enforcement and minimum touch target size (`>= 24px` error, `< 44px` mobile warning).
- **`UXF004`**: Responsive breakpoint width ordering, virtualized list row-height/overscan bounds, and async boundary timeout/retry bounds.

## 3. Studio IDE, MCP & Agent Integration

- **Preset**: Open **`Cross-Framework UX Studio`** (`framework_ux_studio`) from the Sample Selector (`50` built-in presets).
- **Live Workbench**: Test live spring physics, auth-guarded navigation + back stack, RTL BiDi toggling, Compact/Medium/Expanded breakpoints, Async Skeleton/Error/Retry recovery, Toast queues, and 10,000-row virtualized windowing directly inside Studio Live Preview.
- **MCP Tools**: `inspect_framework_ux` and `simulate_framework_ux_event` (`76` total MCP tools).
- **Agent Slash Commands**: `/router`, `/animate`, `/a11y`, `/ux`.
