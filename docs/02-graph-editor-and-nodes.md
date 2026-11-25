# 02 · Graph Editor & All 42 Node Kinds

The **Graph Editor (`◈ Graph`)** is a high-performance visual specification canvas featuring typed port validation, frustum culling, 3-tier Zoom Level-of-Detail (LOD), a 2D minimap, multi-selection operations, visual logic editors, groups, and nested sub-programs.

---

## Complete Catalog of 42 Node Kinds

### 1. ViewModel & Formal Proof Layer (Lean 4) — 9 Kinds

| Kind | Category | Purpose | Key Ports |
| :--- | :--- | :--- | :--- |
| `state` | ViewModel | Typed reactive state field (`Nat`, `Int`, `String`, `Bool`) with `initState`. | In: `mutate` · Out: `val` |
| `collection` | ViewModel | Typed record list (`List Row`) with schema columns, initial rows, and `.length`/`.count`/`.sum`/`push`/`pop`/`clear` ops. | In: `mutate` · Out: `items` |
| `computed` | ViewModel | Pure derived property (`def ViewModel.<name>`) evaluated from state & other computeds. Double-click for Visual Logic Editor. | In: `in` · Out: `val` |
| `predicate` | ViewModel | Boolean guard / condition (`Bool`) used for button disabling, conditional gates, and filters. Double-click for Visual Logic Editor. | In: `in` · Out: `bool` |
| `action` | ViewModel | Pure state reducer branch (`inductive Action` + `def update`) with guarded assignments. Double-click for Visual Logic Editor. | In: `trigger`, `guard` · Out: `effect` |
| `invariant` | Formal Proof | Safety invariant (`def Invariant`) proved over `initState` and every reachable transition. Double-click for Visual Logic Editor. | In: `check` |
| `proof_rule` | Formal Proof | User-defined formal theorem (`HoareTriple`, `ViewConstraint`, or `ReachableGoal`) compiled directly to Lean 4 `theorem rule_*`. | In: `check`, `action` |
| `effect` | ViewModel | Declarative side-effect descriptor (`log`, `toast`, `http`, `storage`, `navigate`) separated cleanly from pure reducer logic. | In: `trigger` |
| `subprogram` | Modular | Encapsulated nested MVU sub-graph with its own state, actions, views, and drill-down breadcrumbs. Double-click to enter. | In: `parent` · Out: `val` |

### 2. Formally Verified Data Sources & Relational Queries — 2 Kinds

| Kind | Category | Purpose | Key Ports |
| :--- | :--- | :--- | :--- |
| `datasource` | Data | Typed external or local data connector across **9 providers**: **Online** (`hacker_news` live HN Firebase API, `rest`, `graphql`, `websocket`), **Firebase Realtime** (`firebase_rtdb`, `firestore` with live REST or local multi-tab `BroadcastChannel` sync + declarative security rules), **MS Access / Relational DB** (`ms_access`, `sql_db` with Autonumber PK, Foreign Keys, inline Auto-Form with FK lookup dropdowns), and **Local Files** (`local_file` CSV/TSV/JSON/NDJSON browser upload & export). Verified by `DATA001`–`DATA004` and Lean 4 `data_sources_valid` + `foreign_keys_valid`. | In: `refresh`, `param`, `mutate` · Out: `rows`, `count`, `loading`, `error` |
| `data_query` | Data | MS Access / SQL / Firestore declarative query pipeline supporting `INNER`/`LEFT JOIN` across sibling tables, reactive `WHERE` expressions, substring `searchField`, `ORDER BY`, `LIMIT`, and numeric `sum`/`count` aggregates. Verified by `DATA005` and Lean 4 `data_queries_valid`. | In: `source`, `joinWith`, `filterVal` · Out: `rows`, `count`, `sum` |

### 3. Verified Design System & Resources — 2 Kinds

| Kind | Category | Purpose | Key Ports |
| :--- | :--- | :--- | :--- |
| `style` | Design | Named visual style token (`tokenName`, `bgHex`, `fgHex`, `borderHex`, `fontSizePx`, `radiusPx`, `paddingPx`) formally checked for **WCAG AA contrast** (`≥ 4.5:1` or custom `minContrastX10`). | Out: `style` |
| `resource` | i18n | Multi-locale translation & asset bundle (`locales[]`, `entries[]`) formally verified for **100% locale coverage** across all keys. | Out: `res` |

### 3. Large-Scale Routing & Cross-Module Composition — 5 Kinds

| Kind | Category | Purpose | Key Ports |
| :--- | :--- | :--- | :--- |
| `module_ref` | Scale | Typed cross-module import referencing an exported State/Computed/Predicate from another module in the Solution. | Out: `val` |
| `group` | Organization | Resizable, collapsible visual frame grouping related nodes; dragging the header moves all enclosed nodes together. | — |
| `reroute` | Routing | Compact waypoint dot spliced onto any wire (`Shift+Click` on wire) to keep dense graphs cleanly routed. | In: `in` · Out: `out` |
| `portal_out` | Routing | Wireless sender broadcasting a signal on a named channel (`#channel`) to eliminate long crossing wires. | In: `in` |
| `portal_in` | Routing | Wireless receiver subscribing to `#channel` (click `⇄` chip on node to jump straight to its peer). | Out: `out` |

### 5. View Layout, Surfaces & Data Views — 9 Kinds

| Kind | Purpose | Key Ports |
| :--- | :--- | :--- |
| `container` | Semantic HTML container (`div`, `section`, `form`, `main`, `header`, `footer`, `article`) with `col`/`row`/`grid` layout & style variants. | In: `parent`, `style`, `res` · Out: `children` |
| `scroll` | Bounded Scroll View (`vertical`, `horizontal`, or `both`) with configurable `maxHeightPx` (formally verified `≥ 80px` in Lean 4 `VNode.wellFormed`), WCAG-compliant scrollbar styling, and scrollability shadow hints. | In: `parent`, `style` · Out: `children` |
| `card` | Structured card surface with optional header title, subtitle, and footer. | In: `parent`, `style`, `res` · Out: `children` |
| `modal` | Conditional modal dialog box gated by a boolean `open` binding. | In: `parent`, `open`, `style`, `res` · Out: `children` |
| `accordion` | Native HTML `<details>/<summary>` collapsible disclosure section with smooth animation. | In: `parent`, `style` · Out: `children` |
| `conditional` | Boolean visibility gate (`when` port, optional `invert` flag) controlling child rendering. | In: `parent`, `when` · Out: `children` |
| `tabs` | Multi-tab container switching between child view panels. | In: `parent`, `active` · Out: `children` |
| `list` | Ordered/unordered reactive list bound to a `collection` with `{field}` row templates and optional row remove button. | In: `parent`, `items` |
| `table` | Sortable, striped data table bound to a `collection` with typed column definitions and optional row deletion. | In: `parent`, `rows` |

### 5. Controls, Media & Feedback — 15 Kinds

| Kind | Purpose | Key Ports |
| :--- | :--- | :--- |
| `text` | Typographic element (`h1`, `h2`, `h3`, `p`, `span`, `code`, `badge`) with optional `prefixText`/`suffixText` and dynamic `text` or i18n `res` binding. | In: `parent`, `text`, `style`, `res` |
| `stat` | KPI / metric tile with label, dynamic `value`, `unit`, and trend indicator (`up`/`down`/`neutral`). | In: `parent`, `value`, `style` |
| `image` | Verified image element enforcing non-empty accessible `alt` text (`A11Y` verification). | In: `parent`, `res` |
| `input` | Text, number, email, password, or checkbox input bound directly to a `state` field (generates verified setter action). | In: `parent`, `value` |
| `slider` | Native bounded range slider (`min`, `max`, `step`, `unit`) formally verified in Lean 4 (`min < max`, bounds safety, `aria-valuetext`). | In: `parent`, `value` |
| `textarea` | Multi-line text input bound to a `String` state field. | In: `parent`, `value` |
| `select` | Native dropdown bound to a `String` state field with configurable options. | In: `parent`, `value` |
| `toggle` | Accessible switch bound to a `Bool` state field. | In: `parent`, `checked` |
| `button` | Interactive button firing an `Action` via `onClick`, optionally gated by a `Bool` `disabled` port and styled/localized via `style`/`res`. | In: `parent`, `disabled`, `style`, `res` · Out: `onClick` |
| `progress` | Progress bar bound to `value` and optional `max` ports with percentage readout. | In: `parent`, `value`, `max` |
| `alert` | Status banner (`info`, `success`, `warning`, `danger`) with optional `visible` and dynamic `text` bindings. | In: `parent`, `visible`, `text` |
| `navbar` | Top navigation bar with brand title and link list, supporting `style` and i18n `res` bindings. | In: `parent`, `style`, `res` |
| `badge` | Status pill (`success`, `info`, `warning`, `danger`, `neutral`) with `style`/`res` support. | In: `parent`, `style`, `res` |
| `avatar` | Circular user avatar (image `src` or monogram `initials` + `sizePx`). | In: `parent`, `res` |
| `divider` | Horizontal separator rule with optional centered label. | In: `parent` |

---

## Visual Logic & Predicate Node Editor (`ƒ`)

Every logic-bearing node (`computed`, `predicate`, `action`, `invariant`, `proof_rule`) has a built-in **Visual Logic Node Editor**:

- **Open it** by double-clicking the node on the Canvas, clicking the `ƒ` chip on the node header, clicking `ƒ` in the Proofs panel, or clicking **Open Visual Logic Editor** in the Inspector.
- **Bidirectional Sync**: Existing expressions are automatically parsed into a visual DAG of State/Literal/Operator/Condition/Collection/Assignment nodes; wiring changes regenerate both the live expression AND its **Lean 4** translation in real time in the dialog footer.
- **Click Apply** to write the verified expression back to the parent node.

---

## Multi-Selection, Groups, Sub-Programs & Templates

- **Multi-Selection**: Hold `Shift` or `Cmd/Ctrl` while clicking nodes, press `Cmd/Ctrl+A` to select all, or switch to **`Select`** mode in the bottom Canvas HUD to drag a marquee box.
- **Selection Action Bar**: Selecting 1+ nodes displays a floating bar with **Dup (`⌘D`)**, **Group (`⌘G`)**, **↗ Sub** (extract selection into a nested Sub-Program), **Align** (Left / Center / Right / Top / Middle / Bottom), **Distribute** (Horizontal / Vertical), and **Delete**.
- **Sub-Program Drill-Down**: Double-click any `subprogram` node (or click `↗`) to enter its inner graph; use the breadcrumb bar (`⌂ Parent › Sub-Program`) to navigate back up at any depth.
- **Reusable Templates**: Click **`Templates`** in the topbar or Palette to insert pre-wired multi-node patterns (e.g., Bounded Counter, Searchable List, Validated Input, Modal Confirmation) directly onto the canvas.

---

## Infinite Canvas, Drag & Drop, Wire Splitting & Auto-Connect

- **Truly Infinite Canvas (`-∞ .. +∞`)**:
  - Drag nodes freely into **negative left/top** and arbitrarily large positive coordinates with zero clipping of nodes or SVG wires.
  - Synchronized dot grid pans and scales cleanly with zoom (`12%`–`200%`), anchored around a subtle `(0, 0)` origin crosshair and live world cursor readout (`X, Y`) in the top Canvas HUD.
  - **Ergonomic Panning**: Pan from empty space, hold **`Space + Drag`** or **Middle-Click Drag** from anywhere (even over nodes or in Select mode), or drag any node/palette item/wire near a viewport border to trigger smooth **Edge Auto-Panning**.
  - Press **`F`** to fit selected nodes (or the whole graph) into view, or **`0`** to reset to `(0, 0)` at `100%`.
- **Palette & Solution Explorer Drag-and-Drop with Live Preview**:
  - Drag any of the **39 Node Palette** items onto the canvas to see a live zoom-scaled **Node Card Ghost** (complete with typed ports and action status pill). Clicking a palette item still adds it immediately for single-pointer accessibility.
  - Drag any **Module row from the Solution Explorer** onto the canvas to drop a pre-linked `module_ref` node referencing that module's primary export.
  - Hold **`Alt`** while dragging to suppress wire-splitting and magnetic auto-connect for pure free placement, or press **`Esc`** to cancel.
- **Dropping Into Wires (Split & Tap) + Existing-Node Insertion**:
  - Drop a pass-through node (`computed`, `predicate`, `card`, `container`, `conditional`, `accordion`, `reroute`, etc.) onto any compatible wire to **✂ Split** it (`A → New → B`), with live emerald split highlight and dashed preview wires before release.
  - Drop a sink node (`invariant`, `proof_rule`, `text`, `alert`, `effect`, etc.) onto a compatible wire to **⑂ Tap / Branch** the upstream signal while keeping the original wire intact.
  - **Drag any existing single node on the canvas** directly onto a wire to splice or tap it with the exact same live preview!
- **Magnetic Auto-Connect**:
  - When dropping a node near compatible existing nodes, LeanUI highlights target ports and draws live dashed **⚡ Auto-Connect** preview wires (`fromPort→toPort`), wiring automatically on release (respecting single-input ports and natural left-to-right flow).
- **Dual Drag-to-Wire / Click-to-Wire & Wire Context Menu**:
  - Either **click** source port → target port OR **press-and-drag** directly from a port! Dragging magnetically snaps to compatible ports (or drops onto any compatible node body to auto-pick its best port), and releasing in empty space opens the **Smart Add & Auto-Wire** picker.
  - **Double-click** (or `Shift+Click`) any wire to splice a `reroute` waypoint; **deleting a `reroute`** automatically heals the wire (`upstream → downstream`).
  - **Right-click any wire** for the Wire Context Menu: **Insert Reroute Waypoint**, **⇄ Split into Wireless Portals**, **Insert Compatible Node**, or **Delete Wire**.
  - Press **`Alt + Backspace`** (or right-click node → **Bypass & Heal Wires**) to remove a middle node while automatically reconnecting compatible upstream and downstream wires.

---

## Automatic Layout, Wire Routing & Causal Trace

- **5 Automatic Layout Algorithms** (topbar dropdown + **`Layout`** button):
  1. **DAG Layered** (`layered`) — Sugiyama-style topological columns left-to-right.
  2. **Swimlanes** (`hierarchical`) — Horizontal architectural lanes separating State, Logic, Actions, Proofs, and Views.
  3. **Auto-Grouped** (`grouped`) — Automatically clusters nodes by domain into visual group zones.
  4. **View Tree** (`tree`) — Hierarchical layout emphasizing parent → child UI tree structure.
  5. **Compact Grid** (`grid`) — Dense uniform grid for scanning large graphs quickly.
- **Obstacle-Avoiding Wire Routing Engine (3 Modes)**: Click **`Curve` / `Ortho` / `Line`** in the bottom Canvas HUD to cycle between:
  - **Orthogonal (`Ortho`)**: Libavoid/ELK-inspired sparse orthogonal visibility grid + direction-aware constrained A* (penalizing bends, reverse stubs, and corridor congestion), **Left-Edge parallel segment nudging** to fan overlapping tracks out cleanly inside corridors, rounded corner fillets, and **miniature semicircular crossing bridge hops** where horizontal wires jump over vertical wires.
  - **Bezier Curves (`Curve`)**: Classic smooth cubic S-curve when line-of-sight is unobstructed, automatically transitioning to a **corridor-constrained cubic fillet spline** when intermediate nodes or back-edges intervene so wires never pass underneath node cards.
  - **Straight / Polyline (`Line`)**: Direct line when completely clear, or a **pull-string line-of-sight visibility polyline** wrapping cleanly around obstacle corners with preserved port exit/entry stubs.
  - **On-Wire Labels & Exact Hit-Testing**: Inline `fromPort→toPort` trace pills and delete badges are anchored directly onto the routed wire's longest unobstructed segment (with label-to-label collision nudging), and drag-and-drop wire splitting/tapping hit-tests against the exact routed polyline.
- **Causal Wiring Cone (`Trace`)**: Toggle **`Trace`** in the bottom Canvas HUD to illuminate every upstream input (`↑`) and downstream consumer (`↓`) of the selected node(s) with inline `fromPort→toPort` labels.
- **Large-Graph Performance**: Graphs with >35 nodes automatically enable frustum culling, 3-tier Zoom LOD (`Full` / `Mid` / `Macro`), and a hardware-accelerated 2D **Minimap** (`Map` toggle; click or drag to pan).
