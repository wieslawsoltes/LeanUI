# Keyboard Shortcuts, Keybindings & Context Menus Reference

LeanUI Studio provides **full keyboard-first ergonomics** and **unified right-click context menus** across every surface: the **Vector Design Canvas**, **Split Graph | Design Mode**, **Node Graph Canvas**, **Node Palette**, **Live UI Preview**, **Solution Explorer**, **Document Tabs**, **Verification Console**, **Time-Travel Timeline**, **Generated Code Panels**, and **Spatial / Multi-View Stages**.

> **In-App Quick Help:** Press **`?`**, **`F1`**, or **`⌘/`** (`Ctrl+/`) anywhere in LeanUI Studio—or click the **`⌨ ?`** button in the top toolbar—to open the live, searchable **Keyboard Shortcuts & Context Menus** overlay.

---

## 1. Modifier Key Conventions

| Platform | Primary Modifier | Secondary Modifier | Delete Keys |
|---|---|---|---|
| **macOS** | `⌘` (Command) | `⌥` (Option / Alt) | `⌫` (Backspace) or `⌦` (`Fn+Backspace`) |
| **Windows / Linux** | `Ctrl` | `Alt` | `Delete` or `Backspace` |

Every open Studio Context Menu also supports full **ARIA keyboard navigation**:
- `↑` / `↓` — Move focus through enabled menu actions (wraps smoothly)
- `Home` / `End` — Jump to first / last enabled menu item
- `Enter` / `Space` — Execute focused menu action
- `Escape` — Close menu cleanly

---

## 2. Vector Designer & Split Mode Shortcuts

Active in **🎨 Design** mode and whenever the Designer pane owns focus in **◫ Graph | Design Split** mode (automatically pauses while typing in any input field).

### Selection, Deletion & Editing

| Shortcut | Action |
|---|---|
| `Delete` / `Backspace` | Delete selected layer(s) or design variable. When deleting a container, surviving children are **safely promoted** to the parent container or root canvas (with full Undo). |
| `Shift + Delete` / `Shift + ⌫` | **Cascade Delete** — deletes the selected container AND all nested child layers in one atomic Undo step. |
| `⌘/Ctrl + C` | Copy selected layer(s) & internal connections |
| `⌘/Ctrl + X` | Cut selected layer(s) |
| `⌘/Ctrl + V` | Paste layer(s) onto active canvas |
| `⌘/Ctrl + D` | Duplicate selected layer(s) **in-place inside the same parent container** right after the original |
| `⌘/Ctrl + A` | Select all layers in the active Design Scene |
| `F2` | Rename the selected layer or design variable |
| `Double-Click` (Text / Button / Instance) | Edit layer text content inline (synced bidirectionally to SpecGraph) |
| `Escape` | Close Audit Drawer, close Context Menu, or clear selection |

### Layout, Hierarchy & Container Ordering

| Shortcut | Action |
|---|---|
| `⌘/Ctrl + G` | **Wrap Selection in Auto-Layout Frame / Container** (creates `design_frame` or `container` matching the wrapped nodes and preserves parent slot) |
| `⌘/Ctrl + Shift + G` | **Unwrap Container** (promotes all children to parent container or root canvas and removes the wrapper) |
| `Shift + A` | **Cycle Auto-Layout Mode** (`NONE → VERTICAL → HORIZONTAL → NONE`) on selected container |
| `Alt + Shift + A` | Run **1-Click 10-Rule Heuristic Auto-Fix** directly on the SpecGraph |
| `[` / `]` | Reorder layer **Earlier (Up)** / **Later (Down)** inside its parent container flow or root stack |
| `⌘/Ctrl + [` / `⌘/Ctrl + ]` | Move layer to **First (Front)** / **Last (Back)** slot |
| `Alt + Arrow Keys` | Reorder layer earlier (`Alt+↑` / `Alt+←`) or later (`Alt+↓` / `Alt+→`) inside Auto-Layout flow |
| `Arrow Keys` | Nudge selected layer(s) by **1px** (`Shift + Arrow`: nudge by **8px**) |
| `Enter` / `Shift + Enter` | Drill into **first child** of container (`Enter`) / Jump up to **parent container** (`Shift+Enter`) |

### Tools, Quick-Insert, Camera Pan/Zoom & Guides

| Shortcut | Action |
|---|---|
| `V` / `H` | Switch between **Select Tool (`V`)** and **Hand Pan Tool (`H`)** |
| `Middle-Drag` / `Right-Drag` / `Space + Drag` / `Alt + Drag` | Universal free pan from anywhere (even over layers or nodes; short Right-Click `< 5px` still opens Context Menu) |
| `Shift + Wheel` / `Alt + Wheel` / `2-Finger Trackpad` | **Horizontal pan (`Shift+Wheel`)**, **Vertical pan (`Alt+Wheel`)**, or **Smooth 2D trackpad pan** |
| `Wheel` / `Pinch` / `Ctrl/⌘ + Wheel` / `+` / `-` | Cursor-anchored zoom (`10%` – `800%`) |
| `0` / `1` | **Fit Artboards to Viewport (`0`)** / **Reset Zoom to 100% (`1`)** |
| `G` / `Shift + G` | Toggle **8pt Spatial Grid (`G`)** / Toggle **Per-Panel Helper Guides (`Shift+G`)** |
| `F` · `R` · `O` · `T` | Quick-insert **Auto-Layout Frame (`F`)**, **Rectangle (`R`)**, **Ellipse (`O`)**, or **Text (`T`)** |
| `Shift + L` / `Shift + P` | Toggle Designer **Layers Rail (`Shift+L`)** / **Properties Rail (`Shift+P`)** |
| `Shift + S` | Toggle **◫ Graph | Design Split Mode** |
| `Shift + Resize Handle` | Lock original aspect ratio while resizing |
| `Alt + Resize Handle` | Resize symmetrically outward from center |

---

## 3. Node Graph Canvas, Nodes & Wires Shortcuts

Active in **◆ Graph** mode and when the Graph pane owns focus in **◫ Graph | Design Split** mode.

| Shortcut | Action |
|---|---|
| `Delete` / `Backspace` | Delete selected node(s), group frame, or selected wire |
| `Alt + Delete` / `Alt + ⌫` | **Bypass & Heal Wires** — removes a single node and splices its inputs directly to its outputs |
| `⌘/Ctrl + C` · `X` · `V` | Copy, Cut, or Paste selected graph nodes and internal wires |
| `⌘/Ctrl + D` | Duplicate selected node(s) |
| `⌘/Ctrl + A` | Select all nodes in the current module graph |
| `⌘/Ctrl + G` | Group selected nodes into a titled Group Frame |
| `F2` | Rename primary selected node |
| `Arrow Keys` | Nudge selected nodes by **8px** (`Shift + Arrow`: nudge by **32px**) |
| `F` | Fit entire graph (or current selection) to viewport |
| `0` | Reset Graph Canvas camera to origin `(0, 0)` at `100%` |
| `Alt + L` | Run the active Auto-Layout algorithm on the Graph Canvas |
| `Middle-Drag` / `Right-Drag` / `Space + Drag` / `Alt + Drag` | Universal pan across **Graph, Design, App Flow, Scratchpad, Logic Editor & 3D stages** from anywhere (native middle-click autoscroll suppressed; short Right-Click opens Context Menu) |
| `Shift + Wheel` / `Alt + Wheel` / `2-Finger Trackpad` | Horizontal pan (`Shift+Wheel`), vertical pan (`Alt+Wheel`), or smooth 2D trackpad pan |
| `Wheel` / `Pinch` / `Ctrl/⌘ + Wheel` | Cursor-anchored zoom across all infinite canvases |
| `Alt + Arrow` (or `Arrow` with no selection) | Keyboard pan on the Graph Canvas (`Shift`: fast 140px step) |
| `Double-Click Wire` | Splice a Reroute waypoint onto the wire |
| `Escape` | Cancel active wire connection or clear selection |

---

## 4. Global IDE, Workspace & Stage Switching Shortcuts

Work from anywhere in LeanUI Studio:

| Shortcut | Action |
|---|---|
| `?` / `F1` / `⌘/Ctrl + /` | Open searchable **Keyboard Shortcuts & Context Menus** help dialog |
| `⌘/Ctrl + K` or `⌘/Ctrl + P` | Open **Command Palette & Universal Search** (modules, presets, nodes, actions) |
| `⌘/Ctrl + S` (`Shift+S`: Save As) | Save active Solution workspace (`.leanui-sln.json`) |
| `⌘/Ctrl + Z` | Undo last Graph or Designer change |
| `⌘/Ctrl + Shift + Z` or `⌘/Ctrl + Y` | Redo |
| `⌘/Ctrl + Shift + L` | Run real **Lean 4 Kernel Verification (`λ Prove`)** |
| `⌘/Ctrl + Shift + F` | Focus **Node Palette** search filter (`#paletteSearchInput`) |
| `⌘/Ctrl + B` | Toggle Left IDE Dock Sidebar (Solution / Palette / Inspector) |
| `⌘/Ctrl + J` | Toggle Bottom Verification Console & Debugger Dock |
| `Alt + 1` | Switch to **◆ Graph** stage |
| `Alt + 2` | Switch to **◫ Graph | Design Split** stage |
| `Alt + 3` | Switch to **🎨 Design** stage |
| `Alt + 4` | Switch to **◈ Flow** stage |
| `Alt + 5` | Switch to **❖ 3D Explode** stage |
| `Alt + 6` | Switch to **⬡ 3D Orbit** stage |
| `Alt + 7` | Switch to **⊞ Multi-View** stage |
| `Alt + 8` | Switch to **⚡ Scratchpad** stage |
| `Alt + 9` | Switch to **▶ Prototype** stage |

---

## 5. Solution Explorer, Document Tabs, Debugger & Timeline Shortcuts

| Area | Shortcut | Action |
|---|---|---|
| **Document Tabs** | `Ctrl + Tab` / `Ctrl + Shift + Tab` | Cycle next / previous open document tab |
| **Document Tabs** | `Alt + W` | Close active document tab |
| **Solution Explorer** | `↑` / `↓` | Switch to previous / next module in tree |
| **Solution Explorer** | `F2` | Rename active module |
| **Solution Explorer** | `Delete` / `Backspace` | Delete active module (with confirmation) |
| **Debugger** | `F5` | Continue live execution when paused at a breakpoint |
| **Debugger** | `F9` | Toggle breakpoint on primary selected node |
| **Debugger** | `F10` | Step forward one execution-path node |
| **Timeline** | `←` / `→` | Scrub previous / next recorded state transition |
| **Timeline** | `Home` / `End` | Jump to initial state (`#0`) / latest live state |
| **Timeline** | `Space` | Play / Pause timeline replay |

---

## 6. Complete Right-Click Context Menu Catalog

Every workspace surface in LeanUI Studio provides a context-sensitive menu right under the cursor:

| Surface | Right-Click Target | Available Actions |
|---|---|---|
| **Vector Designer — Layer** | Any layer on `#vdArtboard` or row in `#vdLayerList` | Rename (`F2`), Edit Text, Cut/Copy/Paste/Duplicate (`⌘X`/`⌘C`/`⌘V`/`⌘D`), Move Earlier/Later/First/Last (`[`/`]`/`⌘[`/`⌘]`), Wrap in Auto-Layout Frame (`⌘G`), Unwrap Container (`⌘⇧G`), Cycle Auto-Layout (`⇧A`), Select Parent (`⇧Enter`), Detach to Root Canvas, Fill Parent Width, Align 2+ Layers, Reset Visual Overrides, Jump to Node in Graph, Focus Inspector, Open Atomic Internals, **Delete Layer (`Del`)**, **Delete Container + Children (`⇧Del`)** |
| **Vector Designer — Empty Canvas** | Empty `#vdViewport` background | Insert Frame (`F`), Rect (`R`), Ellipse (`O`), Text (`T`), Component, Variable, or UI Controls (Button, Card, Container, Input, Dock, Grid, Split), Paste Here (`⌘V`), Select All (`⌘A`), Toggle 8pt Grid (`G`), Toggle Helper Guides (`⇧G`), Fit (`0`), Zoom 100% (`1`), Toggle Split Mode (`⇧S`), 1-Click Heuristic Auto-Fix (`⌥⇧A`), Keyboard Shortcuts (`?`) |
| **Vector Designer — Variables** | Any token in `#vdVarList` | Edit Light/Dark/Compact Value, Rename (`F2`), Duplicate (`⌘D`), Jump to Variable in Graph, **Delete Variable (`Del`)** |
| **Graph Canvas — Node / Group / Wire / Empty** | Any card, group frame, wire, or canvas background | Rename (`F2`), Edit in Vector Design Mode, Open Logic/Template/Sub-Program, Toggle Breakpoint (`F9`), Inspect, Cut/Copy/Paste/Duplicate, Group (`⌘G`), Extract Sub-Program, Auto-Size & Match Width/Height, Bypass & Heal Wires (`⌥⌫`), Quick Add Node Here, Fit View (`F`), Run Auto-Layout (`⌥L`), Export Diagram, Delete (`Del`), Keyboard Shortcuts (`?`) |
| **Node Palette** | Any of the 208 node kinds in `#panel-palette` | Add to Graph Canvas, Insert onto Design Canvas (with automatic UI-validity check), Copy Node Kind ID, Open Node Catalog Docs |
| **Live UI Preview** | Any rendered control or preview background | Select & Focus in Graph, Open & Select in Vector Design Mode, Inspect Properties, Duplicate Control (`⌘D`), Delete Control (`Del`), Toggle UI Inspect Overlay, Reset Runtime State (`initState`) |
| **Solution Explorer** | Project, Folder, Module, or empty tree background | Add Project / Item / Folder, Open Module, Rename (`F2`), Duplicate, Delete (`Del`), Verify Entire Solution, Close All Open Documents |
| **Document Tabs & Dock Panels** | Any open document tab or dock panel tab | Close, Close Others, Close to Right, Close All, Pin/Unpin Tab, Move Dock Left/Right/Bottom/Float, Maximize/Restore |
| **Verification Console** | Any diagnostic row or console background | Focus Node in Graph, Open Node in Design Mode, Copy Diagnostic Message / All Output, Verify Entire Solution, Run Real Lean 4 Prove (`⌘⇧L`) |
| **Time-Travel Timeline** | Any recorded state transition row | Jump to Step `#N`, Step Execution Path in Debugger (`F10`), Focus Triggering Node, Copy Step State JSON, Play/Pause Replay (`Space`), Export Trace JSON, Reset Timeline |
| **Generated Code Panels** | Lean 4, HTML, React TSX, Uno C#, or FerroUI code view | Copy Generated Code, Run Real Lean 4 Verification (`⌘⇧L`), Export Diagram (SVG/PNG/PDF) |
| **Spatial & Multi-Stage Viewports** | Flow, Scratchpad, Multi-View, Prototype, 3D Explode, 3D Orbit, MVVM Stages | Switch Stage Mode (`⌥1`–`⌥8`), Run Real Lean 4 Prove (`⌘⇧L`), Export Diagram, Keyboard Shortcuts (`?`) |

---

## See Also

- **[Tutorial 9 · Vector Design Canvas, Auto-Layout & Figma Export](./guide-vector-design-and-figma-export.md)**
- **[Universal WYSIWYG Drag & Drop Guide](./guide-drag-and-drop-wysiwyg.md)**
- **[Docking Workspace, Themes & Accessibility](./06-docking-ide-and-themes.md)**
- **[All 12 Studio Panels & Interactions](./guide-studio-panels.md)**
