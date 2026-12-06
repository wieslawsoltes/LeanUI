# IDE State & Snapshot Manager

LeanUI Studio includes a full, versioned, extensible **IDE State & Snapshot Manager** that captures and restores the **exact running state** of the entire IDE — not just the graph JSON, but every dock zone, floating panel, split pane, active stage, open tab, simulation timeline step, debugger breakpoint, multi-preview window, integrated terminal session, testing workbench, Spatial Canvas camera, and theme preference.

---

## Quick Access

| Action | Shortcut / Location |
|---|---|
| Open **IDE State & Snapshot Manager** | Topbar **`💾 States`** button · `Alt+Shift+S` · **`⬇ Export ▾`** menu · **`⊞ Layout ▾`** menu · **`⌘K`** Command Palette · Mobile **`⋯`** menu |
| **Quick Snapshot** Current Running IDE | `Alt+Shift+K` · **`⬇ Export ▾ → 📸 Quick Snapshot`** · **`⊞ Layout ▾`** · Mobile **`⋯`** menu |
| **Save Full IDE State File** (`.leanui-state.json`) | **`⬇ Export ▾ → ⬇ Save Full IDE State File`** or inside the State Manager header |
| **Load State / Projects Archive / Solution File** | **`⬇ Export ▾ → ⬆ Open Full IDE State / Projects File…`** or **`⬆ Load File…`** in the State Manager |

---

## Work Projects & Multi-Snapshot Organization

Complex work often spans multiple investigations, layouts, and debugging checkpoints. The State Manager organizes snapshots inside **Work Projects**:

1. **Create unlimited Work Projects** (e.g., *Checkout Refactor*, *LLVM Optimization Pass*, *Mobile Responsive Audit*) with custom icons, color badges, and descriptions.
2. **Store multiple States, Snapshots & Safety Checkpoints per Project**:
   - **📸 Snapshot**: Point-in-time capture of the exact live IDE (e.g., *Breakpoint @ Step 14*).
   - **💾 Saved State**: Named working slot you can update (`⟳ Update`) in place.
   - **🛡 Safety Checkpoint**: Automatically captured before restoring any state or loading an external file (can be toggled off if desired).
3. **High-Capacity IndexedDB Storage**: Snapshots are stored in IndexedDB (`leanui_ide_state_store_v1`) with automatic `localStorage` fallback so multi-megabyte snapshots never hit browser quota walls.
4. **Live Session Auto-Save**: Enabled by default so your running session persists across reloads and can be recovered via **`↺ Restore Auto-Saved Session`**.

---

## All 14 Built-In Versioned Feature Slices

Every IDE subsystem registers an independent versioned slice in `IdeStateRegistry`:

| Order | Slice ID | What It Saves & Restores |
|---:|---|---|
| 10 | `solution` | Full `LeanUISolution` (projects, modules, graphs, workflows, Spatial Canvases, Scratchpads, Test Suites) |
| 20 | `workspace` | Open document tabs, active module, center stage mode, Spatial Canvas ID, Multi-View, Prototype & Explorer tree |
| 30 | `editor` | Active node graph buffer, pan/zoom camera, selection, SubProgram breadcrumb stack, wire routing & undo/redo history |
| 40 | `runtime` | Live simulation state values, sub-module/scratchpad states, table sorts, active tab indices & time-travel trace |
| 45 | `debugger` | Breakpoints, conditional expressions, watches, paused state & UI inspect flags |
| 50 | `dockLayout` | All 4 dock zones (`left`, `right`, `bottom`, `centerSplit`), split panes, sizes, collapsed flags & floating panels |
| 55 | `docSplit` | Recursive multi-pane document split tree, ratios, secondary tabs & diff modes |
| 60 | `codegen` | Active CodeGen target, multi-target stage columns, dock targets, 45-platform options & diff mode |
| 65 | `multiPreview` | Simultaneous Web, TUI, LLVM CFG, Mobile & Sandbox preview panes plus open floating preview windows & positions |
| 70 | `terminal` | Multi-terminal tabs, split panes, profiles, working directories, env vars, command history & output blocks |
| 75 | `testing` | Testing Studio active tab, selected scenario, visual diff mode/swipe, generator frameworks & Selenium/Appium E2E config |
| 80 | `vcs` | Built-in VCS revision DAG, branches, stashes, visual diff overlays & agent proposals |
| 85 | `spatialCanvas` | Infinite Spatial Canvas camera (`panX`, `panY`, `zoom`), filter bar, minimap, snap grid & focused card |
| 90 | `preferences` | Light/dark/system color scheme, WCAG AAA contrast, UI density, MCP settings & custom templates |

### Selective Partial Restore & Live Diffing

- Click **`⚙ Selective…`** on any snapshot to restore **only** specific feature slices (e.g., **Layout Only**, **Running State & Debug**, or **Solution & Tabs**) while leaving the rest of your live IDE untouched.
- Click **`⇄ Diff Live`** on any snapshot to inspect exact slice-by-slice differences against your current running IDE.

---

## Versioned File Formats & Backward / Forward Compatibility

LeanUI IDE supports two portable JSON file formats (and transparently accepts legacy `.leanui-sln.json` files too):

1. **`.leanui-state.json`** (`format: "leanui.ide.state"`, `schemaVersion: 2`): Single full IDE state or snapshot.
2. **`.leanui-projects.json`** (`format: "leanui.ide.projects"`, `schemaVersion: 2`): Portable archive of one or all Work Projects along with all their states & snapshots.

### Compatibility Guarantees

- **Backward Compatibility (Older Files → Newer IDE)**:
  - **v0 Raw Solution Files** (`.leanui-sln.json`) are automatically wrapped into a valid v2 envelope.
  - **v1 Flat IDE State Files** are automatically upgraded through the sequential envelope migration chain (`v1 → v2`).
  - **Per-Feature Slice Migrations**: Each feature slice carries its own independent `version` and optional `migrate(rawData, fromVersion)` upgrader plus defensive `sanitize(data)` clamping so removed panels, renamed stage modes, or obsolete enum values fall back cleanly instead of failing.
  - **Missing Slices**: New IDE features absent in an older file are initialized with safe defaults and logged in the Restore & Compatibility Report.
- **Forward Compatibility (Newer / Plugin Files → Current IDE)**:
  - Unregistered or future feature slices (e.g., from a newer IDE release or custom plugin) are **preserved losslessly** in memory and written back intact when you save again — zero data loss across round-trips.

---

## Extending with Custom Feature Slices (Plugin API)

Any new LeanUI module or runtime plugin can register its own versioned slice via `window.__leanuiStateRegistry` (or `studioStateRegistry` in `@leanui/studio`):

```ts
window.__leanuiStateRegistry.registerSlice({
  id: 'my_custom_profiler',
  label: 'Custom Profiler Panel',
  category: 'extensions',
  version: 1,
  restoreOrder: 95,
  defaultData: () => ({ samplingHz: 60, enabled: false }),
  capture: () => myProfiler.exportState(),
  migrate: (raw, fromVersion) => /* upgrade older versions */ raw,
  sanitize: (raw) => /* clamp and validate safely */ raw,
  restore: (data) => myProfiler.applyState(data),
  summarizeDiff: (before, after) =>
    before.samplingHz !== after.samplingHz
      ? [`Sampling rate: ${before.samplingHz}Hz → ${after.samplingHz}Hz`]
      : []
});
```

Registered slices automatically participate in **Snapshots**, **Selective Restore**, **Live Diff**, **Auto-Save**, **`.leanui-state.json`**, and **`.leanui-projects.json`** exports.
