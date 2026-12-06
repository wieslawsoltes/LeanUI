# Visual Basic 6.0 (VB6 Classic) Export

The **Visual Basic 6.0 (VB6 Classic)** exporter compiles formally verified LeanUI specs into 100% authentic classic **Visual Basic 6.0** Windows projects — complete with **`<App>.vbp`** project manifests, **`VERSION 5.00` Twips-positioned `.frm` Forms**, **`VERSION 1.0 CLASS` `WithEvents` ViewModel `.cls` modules**, **`mod<App>.bas`** standard modules, **`build.bat`** (`VB6.EXE /make`), and multi-form Solutions (`frmMain.frm`).

<!-- diagram: export-target-vb6 | Visual Basic 6.0 (VB6 Classic) Compilation Pipeline — SpecGraph → CodegenGraphIR → VB6 Native Artifacts & Companion Runtimes -->

---

## Target Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `vb6` |
| **CLI Aliases** | `visual_basic_6`, `vbclassic`, `classic_vb` |
| **Category** | Native OS & Desktop (`native`) |
| **Primary Language** | `vb6` (`.frm`) |
| **Default File Name** | `CartCalculatorForm.frm` |
| **Platform Summary** | Windows Classic Native · Visual Basic 6.0 (.vbp / .frm / .cls / .bas) |
| **Single-File Preview & Download** | Yes (`125` lines on `CartCalculator` preset) |
| **Runnable Project ZIP** | Yes (full buildable project scaffold) |
| **Multi-Screen Solution ZIP** | Yes (multi-module navigation + shared state) |

### When to Choose VB6
- Maintain, extend, or formally verify mission-critical enterprise Visual Basic 6.0 line-of-business applications using Lean 4 invariants.
- Switch between **Form + ViewModel Class (`.frm + .cls`)** with `WithEvents StateChanged` reactive updates and classic **Form + Standard Module (`.frm + .bas`)**, targeting either **Native x86 Code (`C2.EXE`)** or **P-Code**.
- Migrate VB6 apps forward cleanly — the exact same `SpecGraph` compiles directly to **VB.NET WinForms / WPF / WinUI 3 / MAUI / Uno 7** or **C#** in one click!

---

## Configurable Export Options (`optionsSchema`)

Configure these options live in **Studio’s Unified Code Panel**, inside the **Export Wizard**, or via repeatable `--target-opt` flags in `@leanui/cli`:

| Option Key | Label | Allowed Values | Default | CLI Override Example |
| :--- | :--- | :--- | :--- | :--- |
| `artifact` | Artifact | `form` (Form (.frm))<br>`class` (ViewModel Class (.cls))<br>`module` (Standard Module (.bas))<br>`all` (All Combined) | `form` | `--target-opt vb6.artifact=class` |
| `architecture` | VB6 Architecture | `form_class` (Form + ViewModel Class (.frm + .cls))<br>`form_module` (Classic Form + Standard Module (.frm + .bas)) | `form_class` | `--target-opt vb6.architecture=form_module` |
| `compileTarget` | Compiler Mode | `native_code` (Native x86 Code (C2.EXE))<br>`pcode` (P-Code Interpreted) | `native_code` | `--target-opt vb6.compileTarget=pcode` |

---

## LeanUI Graph → VB6 Mapping

| LeanUI Graph Construct | Generated VB6 Idiom |
| :--- | :--- |
| `StateNode` | `Private m_<Field> As Long / Boolean / String` inside `cls<App>ViewModel` with `Property Get` / `Property Let` enforcing `If newVal < 0 Then newVal = 0` for `Nat` |
| `ComputedNode` | `Public Property Get <Name>()` computed properties evaluated via `transpileExprToVb6` (`IIf`, `And`, `Or`, `Not`, `Mod`, integer `\`) |
| `ActionNode` + `guard` | `Public Sub <Action>()` guarded procedures (`If Not Can<Action>() Then Exit Sub`) mutating state and emitting `RaiseEvent StateChanged` |
| `CollectionNode` | `VBA.Collection` (`m_Items`) synchronized to native `VB.ListBox` controls inside `RefreshUI()` |
| UI Controls | Authentic Twips (`ScaleMode = 1`) `VB.Form`, `VB.Label`, `VB.CommandButton`, `VB.TextBox`, `VB.CheckBox`, `VB.HScrollBar`, and `VB.ListBox` controls |

---

## Live Generated Code Example (`CartCalculator` Preset)

Below is actual live output emitted by `defaultCodegenRegistry.generateSingle('vb6', clonePreset('cart'))` with default options:

```vbnet
VERSION 5.00
Begin VB.Form frmCartCalculator
   Caption         =   "CartCalculator"
   ClientHeight    =   4340
   ClientLeft      =   120
   ClientTop       =   450
   ClientWidth     =   6600
   LinkTopic       =   "Form1"
   ScaleHeight     =   4340
   ScaleMode       =   1  'Twip
   ScaleWidth      =   6600
   StartUpPosition =   2  'CenterScreen
   Begin VB.Label lblText0
      Caption         =   "CartHeading"
      Height          =   300
      Left            =   240
      Top             =   240
      Width           =   5600
   End
   Begin VB.Label lblInput1
      Caption         =   "Unit Price ($)"
      Height          =   260
      Left            =   240
      Top             =   600
      Width           =   4800
   End
   Begin VB.TextBox txtField1
      Height          =   360
      Left            =   240
      Text            =   "25"
      Top             =   890
      Width           =   3600
   End
   Begin VB.Label lblInput2
      Caption         =   "Quantity"
      Height          =   260
      Left            =   240
      Top             =   1350
      Width           =   4800
   End
   Begin VB.TextBox txtField2
      Height          =   360
      Left            =   240
      Text            =   "2"
      Top             =   1640
      Width           =   3600
   End
   Begin VB.Label lblText3
      Caption         =   "SubtotalText"
      Height          =   300
      Left            =   240
      Top             =   2100
      Width           =   5600
   End
   Begin VB.CommandButton cmdAction4
      Caption         =   "+ Add One"
      Height          =   420
      Left            =   240
      Top             =   2460
      Width           =   2600
   End
   Begin VB.CommandButton cmdAction5
      Caption         =   "− Remove One"
      Height          =   420
      Left            =   240
      Top             =   2980
      Width           =   2600
   End
... (57 more lines in full generated CartCalculatorForm.frm)
```

> [!TIP]
> You can inspect the complete live output for any of LeanUI’s **50 presets** (or your own custom graph) directly inside **LeanUI Studio → Code Panel → Native OS & Desktop → VB6**, or open it in a split document pane alongside the Graph Canvas.

---

## Exported Project Layout & Companion Runtimes

### Standard Project Files (`CartCalculator`)

| File Path | Role |
| :--- | :--- |
| `CartCalculator.vbp` | Native build manifest / project configuration |
| `CartCalculatorForm.frm` | Declarative UI component / layout / stylesheet template |
| `CartCalculatorViewModel.cls` | Verified reactive ViewModel / state store / Server Action controller |
| `modCartCalculator.bas` | Application bootstrap entry point / standard module |
| `build.bat` | Native build manifest / project configuration |
| `Spec/CartCalculator.lean` | Formal Lean 4 invariant specification bundled alongside native code |
| `README.md` | Generated target quickstart & build instructions |

### Automatic Companion Runtimes (`LeanUIFeatures`, `OsHardwareBridge`, `FrameworkUx`)

Generates authentic VB6 Standard Modules (`modLeanUIFeatures.bas`, `modOsHardware.bas` using VB6 `Clipboard.GetText`/`SetText` plus Win32 `Declare Function BeepApi` & `ShellExecuteA`, and `modFrameworkUx.bas`) and wires every module automatically as `Module=mod...; mod....bas` inside `<App>.vbp`.

| Companion Module | Emitted File(s) | Trigger Condition |
| :--- | :--- | :--- |
| **234-Node Feature Runtime** | `modLeanUIFeatures.bas` | Auto-emitted when graph uses specialized atomic/domain nodes |
| **OS / Hardware / Mobile Bridge** | `modOsHardware.bas` | Auto-emitted when graph uses OS/hardware/mobile integration nodes |
| **Cross-Framework UX Runtime** | `modFrameworkUx.bas` | Auto-emitted when graph uses responsive UX / command / undo / a11y nodes |

---

## Studio, CLI & Native Toolchain Commands

### Export in LeanUI Studio
1. **Live Preview**: Open the **Code** dock panel (or right-click any document tab → **Split Right** → **Code View**), filter by **Native OS & Desktop**, and select **VB6**.
2. **Export Wizard**: Click **`Export ▾ → Export Wizard (44 Targets)…`**, check **Visual Basic 6.0 (VB6 Classic)**, adjust options if needed, and click **Download Project ZIP** (or include it in **Export All ZIP**).

### Export & Build from Command Line

**Prerequisites**: Windows with Microsoft Visual Basic 6.0 IDE (`VB6.EXE`) or twinBASIC (VB6-compatible modern compiler).

```bash
# Export full Visual Basic 6.0 project (.vbp / .frm / .cls / .bas)
leanui --preset cart --target-project vb6:./out-vb6

# Export P-Code + Classic Form + Standard Module variant
leanui --preset cart --targets vb6 \
  --target-opt vb6.architecture=form_module \
  --target-opt vb6.compileTarget=pcode \
  --export-dir ./out-vb6-pcode

# Compile executable on Windows with VB6.EXE
cd ./out-vb6
build.bat
```

---

## Best Practices & Target Notes

- CLI aliases `visual_basic_6`, `vbclassic`, and `classic_vb` all resolve directly to `vb6`.
- Modernizing a legacy VB6 system to .NET? Keep the exact same LeanUI `SpecGraph` and export to **Windows Forms (VB.NET)** (`--targets winforms --target-opt winforms.language=vbnet`) or **WPF / WinUI 3 (VB.NET or C#)**.

---

## Related Export Guides

- **[Windows Forms (.NET · C# / VB.NET)](./target-winforms.md)** — Windows Desktop · .NET 8/9 · System.Windows.Forms (C# / VB.NET)
- **[Win32 API (Pure C / C++)](./target-win32.md)** — Windows Native · Pure Win32 API · Zero Dependencies
- **[Delphi / Object Pascal (VCL · FMX · Lazarus)](./target-delphi.md)** — Embarcadero Delphi (VCL Windows & FMX FireMonkey cross-platform) and Lazarus / Free Pascal (LCL) with .pas, .dfm/.fmx/.lfm, .dpr & .dproj
- **[Export & 44-Target Overview Hub](./00-export-overview.md)**
- **[Multi-Output Split Panels & Export Wizard](./01-export-wizard-and-multi-output.md)**
- **[CLI Export, CI/CD & MCP Tools](./02-cli-and-automation-export.md)**
- **[Companion Runtimes & Feature Parity](./04-companion-runtimes-and-feature-parity.md)**
