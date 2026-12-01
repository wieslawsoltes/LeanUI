# Tutorial · `✎ Scratchpad` Mode Step-by-Step (Multi-View Previews, Test-Data Wiring & Automated Testing)

**`✎ Scratchpad`** is LeanUI Studio's freeform infinite testing canvas. Insert **any number of live interactive View previews** — including multiple independent instances of the exact same View across Mobile, Tablet, and Desktop viewports — wire live **Fixtures**, **Scenario Matrices**, **Boundary Sweep Generators**, and **Cross-View Preview Bindings**, assert Lean 4 invariants & custom expressions, and run automated test suites with 1-click regression export.

<!-- diagram: studio-scratchpad-testing | Live Studio Snapshot: Scratchpad Multi-View Testing Board with Fixtures, Scenario Matrix & Lean 4 Assertion Runner -->

---

## Part 1 · Explore the 5-Board Scratchpad Testing Lab

### Step 1: Open Scratchpad & Load the 5-Board Lab Sample
1. Click **`✎ Scratchpad`** in the Center Stage header bar.
2. Click **`🧪 5-Board Lab`** in the Scratchpad toolbar (or **Solution Explorer → `+ New` → `Scratchpad Multi-View & Test-Data Lab`**).
3. Use the top-left Board Selector dropdown to inspect all **5 turnkey pre-wired testing boards**:
   1. **`Responsive & Boundary Matrix`**: Compares `BoundedCounter` (Mobile 340px), `BoundedCounter` (Desktop with `Math.min(10, x * 2)` clamped transform), and `CartCalculator` (Desktop 640px) driven by Checkout Scenarios + Count Boundary Sweeper + a live Preview→Preview wire (`Counter.count → Cart.qty`).
   2. **`Cross-View Master-Detail Pipeline`**: Wires `Operator Fixture` → `SessionStore` alongside live `TaskManager` and `InventoryDashboard` cards.
   3. **`Form Validation & Stress Lab`**: Compares **two independent instances of `ValidatedForm` side-by-side** — Valid (`GraceHopper`, terms checked) vs Edge Cases (*Empty*, *Too Short*, *Terms Unchecked*, *Valid Override*) — next to `CustomLogicEngine`.
   4. **`Boundary Fuzz & Negative Invariant Lab`**: Runs a **positive test** (clamped `BoundedCounter` stays formally safe across the entire sweep) right next to a **negative breach probe** (`count = 25` confirming Lean 4 invariant breach detection!).
   5. **`Design System & Control Templates Matrix`**: Inspects `VerifiedDesignPortal`, `TemplatedDesignStudio`, and `VerifiedTemplatesStudio` side-by-side.

---

## Part 2 · Build a Multi-View Test Board from Scratch (or a Template)

### Step 2: Create a Board from Any of the 6 Built-In Testing Templates
Instead of wiring from zero every time, select any template from the **`Scratchpad Testing Template`** dropdown and click **`+ Template`**:

| Template | What It Auto-Builds for Your Active View |
| :--- | :--- |
| **`Responsive Viewport Trio`** | 3 synchronized previews (`Mobile 340px`, `Tablet 480px`, `Desktop 640px`) wired to a shared Scenario Matrix + invariant assertions |
| **`Boundary & Invariant Stress Test`** | Boundary Sweep Generator wired into a **Clamped Safe** card vs a **Raw Sweep** card side-by-side |
| **`A/B Side-by-Side Scenario Comparison`** | 2 independent copies of the same View wired to Fixture A (Nominal) vs Fixture B (Boundary) |
| **`Connected Multi-View Flow Harness`** | Pulls the active module + its 1-hop connected `⬡ Flow` neighbors onto one board wired with shared Test Data |
| **`Derived Transform Pipeline (ƒ(x))`** | Linear Generator → Card A → Card B using a pure `x * 2` transform wire |
| **`Form Validation & Edge-Case Matrix`** | Dual side-by-side Form previews wired to Valid vs Invalid/Empty/Unchecked scenarios |

### Step 3: Insert Any Number of Live View Previews (Works up to 10,000+ Views!)
1. Type any View, Component, or ViewModel name into **`+ Insert View (… avail)`** (backed by `SolutionGraphIndex` for `<2ms` search across 10k+ modules) and click a match.
2. Click **`M`** (340px), **`T`** (480px), or **`D`** (640px) in any card header — or drag the bottom-right corner handle to resize to any custom dimensions.
3. Click **`⧉`** on any card to duplicate it immediately for side-by-side state or breakpoint comparisons.

### Step 4: Add Test Data Nodes & Drag-to-Wire
1. Click **`+ Fixture`** (cyan `▤`): Edit any field inline (`Nat`, `Int`, `Bool`, `String`), or select the node and add new fields in the right Inspector.
2. Click **`+ Scenario`** (violet `◈`): Click scenario preset chips (`Zero`, `Nominal`, `Max`, `Overflow`) to flip every wired preview card simultaneously.
3. Click **`+ Generator`** (emerald `⟳`): Drag the range slider, click **`⏭ Step`**, switch between **`boundary`** / **`linear`** / **`random`** modes, or click **`▶ Sweep`** to auto-animate every wired view!
4. **Drag-to-Wire**:
   - Drag from any right colored output dot (**`* All Matching Fields`** or an individual field like `count`) on a Test Data Node **or** Preview Card → drop onto any left input dot on a Preview Card!
   - Click the wire's midpoint label pill to edit `fromField`, `toField`, or enter a **pure `ExprEngine` transform in `x`** (for example `Math.min(10, x * 2)` or `x + 5`).

---

## Part 3 · Live Assertions, Automated Test Runner, Diff Snapshots & Export

### Step 5: Pin Baseline Diff Snapshots (`📌`)
1. Click **`📌`** in any Preview Card's header to capture its current state as a baseline.
2. Switch a Scenario preset or step a Generator — an amber **Live Diff Strip** immediately appears on the card showing exact `before → after` field mutations (e.g. `count: 4 → 10`)! Click **`📌`** again to clear the baseline.

### Step 6: Add Declarative Assertions (Positive, Negative & Custom Expressions)
1. Click empty canvas (or **`Board`** in the Inspector) to open the **Live Assertions** panel.
2. Under **`+ Add Assertion`**, choose:
   - **`✓ Lean 4 Invariants Hold`**: Asserts all formal invariants on the target card (or `* All Preview Cards`) hold.
   - **`✗ Expect Invariant Breach (Negative)`**: Confirms a deliberate stress/overflow payload triggers a Lean 4 violation.
   - **`ƒ Custom Expr`**: Evaluates any LeanUI `ExprEngine` boolean expression against the card's live ViewModel environment (e.g. `canSubmit == true`, `total == 75`, `qty >= 0`).
3. Click **`+ Add Assertion`** — live green `✓` / red `✗` badges update immediately on every change.

### Step 7: Run the Automated Test Matrix & Export Regression Tests
1. Click **`▶ Run Tests`** in the Scratchpad toolbar.
2. Studio non-destructively sweeps:
   - The **Current Live Board** state
   - **Every Scenario preset** on every Scenario node
   - **Every Boundary / Linear / Seeded stop** on every Generator node
   and opens the **🧪 Automated Test Matrix** drawer at the bottom of the stage showing exact pass/fail counts and runtime in milliseconds!
3. **Click any row** in the Test Matrix (especially any `✗ FAIL` case) to **reproduce that exact scenario or generator value live on the canvas**!
4. Click **`⬇ Tests`** to download a standalone runnable **`node:test`** regression test file (`<BoardName>.scratchpad.test.mjs`) for CI pipelines.

---

## Part 4 · Automate Scratchpad Testing with AI Agents (MCP)

AI agents connected to `@leanui/mcp-server` can drive Scratchpad directly via the `manage_scratchpad` tool:
- `manage_scratchpad({ action: "list_templates" })` — list all 6 built-in testing templates
- `manage_scratchpad({ action: "create_from_template", templateId: "boundary_stress" })` — scaffold a stress test board
- `manage_scratchpad({ action: "add_assertion", cardId: "*", assertionKind: "expr", expr: "count <= 10" })` — add an assertion
- `manage_scratchpad({ action: "run_tests" })` — execute the full automated sweep and inspect failing counterexamples

---

## Next Steps
- Orchestrate cross-module View & ViewModel wiring in **[Tutorial · `⬡ Flow` Mode](./guide-flow-mode.md)**.
- Compare multiple live screens with shared ViewModels in **[Tutorial · `⊞ Multi` Mode](./guide-multi-view-mode.md)**.


---

## WYSIWYG Drag & Drop in Scratchpad

You don't need to use the dropdown toolbar to assemble a Scratchpad test harness — drag directly from any panel:
1. **Solution Explorer Module → Scratchpad Canvas**: Drops a live interactive Preview Card at exact cursor `(x, y)` and automatically wires any matching Test Data Node.
2. **Solution Explorer Module → Existing Preview Card / Data Node**: Places the new card beside it and wires card-to-card state sync (`* → *`) or injects test data immediately.
3. **Solution Explorer Folder or Project → Scratchpad Canvas**: Bulk-inserts up to 6 views neatly arranged with an auto-generated shared **Fixture** wired to every card.
4. **Runtime State / Computed Chip → Scratchpad**: Drops a pre-wired **Boundary Generator** (numbers) or **Fixture** (strings/booleans), or appends the field directly when dropped onto an existing Data Node.
5. **Invariant Chip → Scratchpad**: Attaches a live `ScratchpadAssertion` (`invariant_holds`) evaluated during **`▶ Run Tests`**.
6. **Card State Pill (`field=val`) → Another Preview Card**: Wires live card-to-card state sync directly between two preview cards.

See the complete **[Universal WYSIWYG Drag & Drop Guide](./guide-drag-and-drop-wysiwyg.md)** for every source × target gesture.
