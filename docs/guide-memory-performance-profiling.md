# Memory & Performance Profiling (JetBrains dotTrace & dotMemory)

LeanUI integrates full **JetBrains dotTrace (CPU / Timeline / Flame Graph)** and **JetBrains dotMemory (Heap / Dominators / Retention Paths / Leak Inspections)** profiling across **Core Engines (`@leanui/core`)**, **Studio IDE (`@leanui/studio`)**, **Terminal CLI (`@leanui/cli`)**, and **MCP Agent Tools (`@leanui/mcp-server`, 104 total tools)**.

---

## 1. End-to-End Profiling Architecture

| Profiling Layer | JetBrains Reference | LeanUI Implementation | Entry Point |
| :--- | :--- | :--- | :--- |
| **Live Runtime Instrumentation** | dotTrace Tracing / Async Profiler | `globalProfilerCollector` measuring live `LeanVerify`, `CodeGen`, `CanvasRender`, `PreviewDOM`, `GraphEval`, and `GC_CoW` spans via `performance.now()` (zero overhead when idle) | **`● Record Live`** in **`📊 dotTrace`** |
| **Timeline Swimlanes & Flame Graph** | dotTrace Timeline & Flame Graph | Stacked multi-lane 60 FPS (`16.67ms`) frame timeline + clickable hierarchical **SVG Flame Graph** (`Root → Subsystem → Node`) + Top-Down Call Tree, Bottom-Up Hot Spots, Run Diff & **`.speedscope.json`** export | Bottom Dock **`📊 dotTrace`** (`Alt+Shift+I`) |
| **Managed Heap, Dominators & Retention** | dotMemory Snapshot Analysis | Object allocation graph across `Gen0`/`Gen1`/`Gen2`/`LOH`, **Rule 8 CoW Deduplication %**, **New / Survived / Dead** Snapshot Comparison, **Dominator Tree**, **BFS Shortest Retention Path to GC Root**, and **`.heapsnapshot.json`** export | Bottom Dock **`🧠 dotMemory`** (`Alt+Shift+M`) |
| **Automatic Memory Leak Inspections** | dotMemory Inspections | **`MEM001–MEM005`** (Unbounded Collections, Unshared Styles, Leaked Orphan Nodes, High Fan-Out Traffic, Large State Payloads) with **1-click Auto-Fix** (`MEM002` CoW StyleToken promotion, `MEM003` orphan pruning) | **`🧠 dotMemory`** → Inspections |
| **Inline Canvas Heat Overlays** | Rider / dotTrace Inline Hints | Spatial **🔥 Perf Heat** (`ms · KB`) and **🧠 Mem Heat** (`🧠 X.XKB`) node outlines & inline corner telemetry badges directly on the Graph Canvas | Jump Bar **`🔥 Heat`** (`Alt+Shift+P`) |
| **CLI & CI Automation** | `dottrace` / `dotmemory` CLI | `leanui profile [preset] [--mode cpu\|memory\|all] [--speedscope out.json] [--heapsnapshot out.json] [--json]` | Terminal / GitHub Actions |
| **Rule 11 MCP Agent Parity** | AI Performance Assistant | `leanui_profile_dottrace_cpu`, `leanui_profile_dotmemory_heap`, `leanui_profile_memory_inspections` | `@leanui/mcp-server` (104 tools) |

---

## 2. JetBrains dotTrace: Timeline Swimlanes, Flame Graph & Run Diff

Open **`📊 dotTrace`** (`Alt+Shift+I`) to switch between **Timeline**, **Tracing**, and **Sampling** modes, record live runtime spans while interacting with your app, run deterministic 36-frame benchmarks, jump straight to hot nodes from the interactive **SVG Flame Graph**, diff consecutive runs (`⇄ Run Diff`), and export **`.speedscope.json`**.

<!-- screen: prof-dottrace-flamegraph | JetBrains dotTrace — 60 FPS Timeline Swimlanes, Interactive SVG Flame Graph, Hot Spots & Speedscope Export -->

---

## 3. JetBrains dotMemory: Dominator Tree, Retention Paths & Leak Inspections

Open **`🧠 dotMemory`** (`Alt+Shift+M`) to capture and compare heap snapshots (**New / Survived / Dead**), audit **GC Generations** (`Gen0`–`LOH`) and **Rule 8 CoW savings**, drill into the **Dominator Tree**, trace **Shortest Retention Paths to GC Root** (`gc_root::solution → Module → Node`), and apply **1-click Auto-Fixes** for **`MEM001–MEM005`** leak inspections.

<!-- screen: prof-dotmemory-dominators | JetBrains dotMemory — GC Generations, Snapshot Diff, Dominator Tree, Retention Path to GC Root & MEM001–MEM005 Inspections -->

---

## 4. Spatial Canvas Performance & Memory Heat Overlays

Click **`🔥 Heat`** in the Jump Bar (or press **`Alt+Shift+P`**) to cycle live **Performance Heat (`ms · KB`)** and **Memory Pressure (`🧠 KB`)** outlines and inline per-node telemetry badges directly on the live Graph Canvas.

<!-- screen: prof-canvas-heat-overlay | Live Canvas Performance & Memory Heat Overlay — Inline Per-Node ms & KB Telemetry Badges on the Graph Canvas -->

---

## 5. CLI & MCP Automation

Run deterministic CPU and memory profiling directly from your terminal or CI pipeline:

```bash
leanui profile counter --mode all --speedscope ./out/counter.speedscope.json --heapsnapshot ./out/counter.heapsnapshot.json
leanui profile inventory --json
```

Or invoke the 3 dedicated MCP profiling tools from any MCP/ACP client:

- `leanui_profile_dottrace_cpu` — CPU profile, Timeline Swimlanes, Flame Graph, Hot Spots, Run Diff & Speedscope JSON.
- `leanui_profile_dotmemory_heap` — Heap Snapshot, GC Generations, Rule 8 CoW Dedup %, Dominator Tree, Shortest Retention Path & New/Survived/Dead Snapshot Diff.
- `leanui_profile_memory_inspections` — Run `MEM001–MEM005` leak/traffic inspections and auto-fix safe findings (`MEM002` / `MEM003`).
