# Windows Forms (.NET · C# / VB.NET) Export

The **Windows Forms (.NET)** exporter generates clean, High-DPI aware **`System.Windows.Forms`** C# desktop applications with separated **`Form.cs`**, **`Form.Designer.cs`**, **`ViewModel.cs`**, and `Program.cs`, supporting **FlowLayoutPanel** (`layoutStyle=table_flow`) or **Anchored Coordinates** (`layoutStyle=anchored`) and **PerMonitorV2** DPI scaling.

<!-- diagram: export-target-winforms | Windows Forms (.NET · C# / VB.NET) Compilation Pipeline — SpecGraph → CodegenGraphIR → WinForms Native Artifacts & Companion Runtimes -->

---

## Target Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `winforms` |
| **CLI Aliases** | `vbnet`, `vb_net` |
| **Category** | .NET Ecosystem (`dotnet`) |
| **Primary Language** | `csharp` (`.cs`) |
| **Default File Name** | `CartCalculatorForm.cs` |
| **Platform Summary** | Windows Desktop · .NET 8/9 · System.Windows.Forms (C# / VB.NET) |
| **Single-File Preview & Download** | Yes (`27` lines on `CartCalculator` preset) |
| **Runnable Project ZIP** | Yes (full buildable project scaffold) |
| **Multi-Screen Solution ZIP** | Yes (multi-module navigation + shared state) |

### When to Choose WinForms
- Maintain or accelerate rapid Windows enterprise tools, industrial HMIs, and internal utilities on .NET 8/9 WinForms.
- Open the generated `<App>Form.cs` + `<App>Form.Designer.cs` directly in the Visual Studio WinForms Designer.
- Keep business logic cleanly decoupled inside `<App>ViewModel.cs` instead of tangled inside button click handlers.

---

## Configurable Export Options (`optionsSchema`)

Configure these options live in **Studio’s Unified Code Panel**, inside the **Export Wizard**, or via repeatable `--target-opt` flags in `@leanui/cli`:

| Option Key | Label | Allowed Values | Default | CLI Override Example |
| :--- | :--- | :--- | :--- | :--- |
| `language` | Language | `csharp` (C# (.cs / .csproj))<br>`vbnet` (VB.NET (.vb / .vbproj)) | `csharp` | `--target-opt winforms.language=vbnet` |
| `artifact` | Artifact | `form` (Form (.cs / .vb))<br>`designer` (Designer (.Designer.cs / .vb))<br>`viewmodel` (ViewModel (.cs / .vb))<br>`all` (All Combined) | `form` | `--target-opt winforms.artifact=designer` |
| `layoutStyle` | Layout Engine | `table_flow` (FlowLayoutPanel)<br>`anchored` (Anchored Coordinates) | `table_flow` | `--target-opt winforms.layoutStyle=anchored` |
| `dpiMode` | High DPI Mode | `per_monitor_v2` (PerMonitorV2)<br>`system_aware` (SystemAware) | `per_monitor_v2` | `--target-opt winforms.dpiMode=system_aware` |
| `targetFramework` | Target Framework | `net8.0-windows` (.NET 8 Windows)<br>`net9.0-windows` (.NET 9 Windows) | `net8.0-windows` | `--target-opt winforms.targetFramework=net9.0-windows` |

---

## LeanUI Graph → WinForms Mapping

| LeanUI Graph Construct | Generated WinForms Idiom |
| :--- | :--- |
| `StateNode` | Strongly-typed properties on `<App>ViewModel` bound to Form controls via `RefreshBindings()` |
| `ComputedNode` | Computed C# properties displayed in read-only `Label` / status strip controls |
| `ActionNode` + `guard` | ViewModel methods invoked from `Button.Click` events enforcing guards & `Math.Max(0, ...)` `Nat` clamping |
| `CollectionNode` | `BindingList<string>` / `List<string>` bound to WinForms `ListBox` controls |
| UI Controls | `Form`, `FlowLayoutPanel`, `Label`, `Button`, `TextBox`, `CheckBox`, `TrackBar`, `ProgressBar`, `StatusStrip` |

---

## Live Generated Code Example (`CartCalculator` Preset)

Below is actual live output emitted by `defaultCodegenRegistry.generateSingle('winforms', clonePreset('cart'))` with default options:

```csharp
using System;
using System.Windows.Forms;

namespace CartCalculatorWinForms;

public partial class CartCalculatorForm : Form
{
    public CartCalculatorViewModel ViewModel { get; } = new();

    public CartCalculatorForm()
    {
        InitializeComponent();
        _ctlPriceInput1.TextChanged += (_, _) => { if (int.TryParse(_ctlPriceInput1.Text, out var n)) { ViewModel.UnitPrice = n; SyncUi(_ctlPriceInput1); } };
        _ctlQtyInput2.TextChanged += (_, _) => { if (int.TryParse(_ctlQtyInput2.Text, out var n)) { ViewModel.Qty = n; SyncUi(_ctlQtyInput2); } };
        _ctlAddBtn4.Click += (_, _) => { ViewModel.AddOne(); SyncUi(); };
        _ctlRemoveBtn5.Click += (_, _) => { ViewModel.RemoveOne(); SyncUi(); };
        SyncUi();
    }

    private void SyncUi(Control? skip = null)
    {
        if (!ReferenceEquals(skip, _ctlPriceInput1)) _ctlPriceInput1.Text = ViewModel.UnitPrice.ToString();
        if (!ReferenceEquals(skip, _ctlQtyInput2)) _ctlQtyInput2.Text = ViewModel.Qty.ToString();
        _ctlSubtotalText3.Text = $"{"SubtotalText"} {ViewModel.Subtotal}";
        _invariantStatusLabel.Text = ViewModel.InvariantSummary;
    }
}
```

> [!TIP]
> You can inspect the complete live output for any of LeanUI’s **50 presets** (or your own custom graph) directly inside **LeanUI Studio → Code Panel → .NET Ecosystem → WinForms**, or open it in a split document pane alongside the Graph Canvas.

---

## VB.NET Support (Alongside C#)

**WinForms** provides first-class **Visual Basic .NET (`Option Strict On`, `Option Explicit On`)** code generation alongside C#. Select **`Language → VB.NET (.vb / .vbproj)`** in Studio’s Code Panel / Export Wizard, or pass `--target-opt winforms.language=vbnet` in `@leanui/cli`.

- **Project Files Emitted in VB.NET Mode**: `CartCalculatorWinForms.vbproj`, `Program.vb`, `CartCalculatorForm.vb`, `CartCalculatorForm.Designer.vb`, `CartCalculatorViewModel.vb`, `Spec/CartCalculator.lean`, `README.md`
- **VB.NET Companion Runtimes**: Automatically emits `LeanUIFeatures.vb`, `OsHardwareBridge.vb`, and `FrameworkUx.vb` with `Imports` wired into the primary `.vb` file.
- **Compiler Verified**: LeanUI’s automated test suite real-compiles and executes the emitted `Option Strict On` VB.NET ViewModel and all 3 companion modules using the real `dotnet` SDK!

### Live Generated VB.NET ViewModel Example (`CartCalculator`)

```vbnet
' Auto-generated by LeanUI CodeGen — Verified VB.NET MVVM ViewModel (Windows Forms)
' Spec: CartCalculator (2 state, 1 computed, 2 actions, 1 invariants)
Option Strict On
Option Explicit On
Option Infer On

Imports System
Imports System.Collections.Generic
Imports System.Collections.ObjectModel
Imports System.ComponentModel
Imports System.Runtime.CompilerServices
Imports System.Windows.Input

Namespace CartCalculatorWinForms
    Public NotInheritable Class InvariantCheckResult
        Public ReadOnly Property Name As String
        Public ReadOnly Property Holds As Boolean
        Public Sub New(ByVal name As String, ByVal holds As Boolean)
            Me.Name = name
            Me.Holds = holds
        End Sub
    End Class

    Public NotInheritable Class SimpleRelayCommand
        Implements ICommand

        Private ReadOnly _execute As Action
        Private ReadOnly _canExecute As Func(Of Boolean)

        Public Sub New(ByVal execute As Action, Optional ByVal canExecute As Func(Of Boolean) = Nothing)
            _execute = execute
            _canExecute = canExecute
        End Sub

        Public Event CanExecuteChanged As EventHandler Implements ICommand.CanExecuteChanged

        Public Function CanExecute(ByVal parameter As Object) As Boolean Implements ICommand.CanExecute
            If _canExecute Is Nothing Then Return True
            Return _canExecute()
        End Function

        Public Sub Execute(ByVal parameter As Object) Implements ICommand.Execute
            _execute()
        End Sub

        Public Sub NotifyCanExecuteChanged()
            RaiseEvent CanExecuteChanged(Me, EventArgs.Empty)
        End Sub
    End Class

    Public Partial Class CartCalculatorViewModel
        Implements INotifyPropertyChanged
' ... (206 more lines in full generated CartCalculatorViewModel.vb)
```

```bash
# Export WinForms in VB.NET mode (.vbproj + .vb + companions)
leanui --preset cart --targets winforms --target-opt winforms.language=vbnet --export-dir ./out-winforms-vbnet
```

---

## Exported Project Layout & Companion Runtimes

### Standard Project Files (`CartCalculator`)

| File Path | Role |
| :--- | :--- |
| `CartCalculatorWinForms.csproj` | Native build manifest / project configuration |
| `Program.cs` | Application bootstrap entry point / standard module |
| `CartCalculatorForm.cs` | Generated source / configuration artifact |
| `CartCalculatorForm.Designer.cs` | Generated source / configuration artifact |
| `CartCalculatorViewModel.cs` | Verified reactive ViewModel / state store / Server Action controller |
| `Spec/CartCalculator.lean` | Formal Lean 4 invariant specification bundled alongside native code |
| `README.md` | Generated target quickstart & build instructions |

### Automatic Companion Runtimes (`LeanUIFeatures`, `OsHardwareBridge`, `FrameworkUx`)

Generates `LeanUIFeatures.cs`, `OsHardwareBridge.cs` (`System.Windows.Forms.Clipboard`, `OpenFileDialog`, `SaveFileDialog`, `ColorDialog`, `NotifyIcon` system tray, `PrintDialog`), and `FrameworkUx.cs` auto-included in `<App>WinForms.csproj`.

| Companion Module | Emitted File(s) | Trigger Condition |
| :--- | :--- | :--- |
| **234-Node Feature Runtime** | `LeanUIFeatures.cs` | Auto-emitted when graph uses specialized atomic/domain nodes |
| **OS / Hardware / Mobile Bridge** | `OsHardwareBridge.cs` | Auto-emitted when graph uses OS/hardware/mobile integration nodes |
| **Cross-Framework UX Runtime** | `FrameworkUx.cs` | Auto-emitted when graph uses responsive UX / command / undo / a11y nodes |

---

## Studio, CLI & Native Toolchain Commands

### Export in LeanUI Studio
1. **Live Preview**: Open the **Code** dock panel (or right-click any document tab → **Split Right** → **Code View**), filter by **.NET Ecosystem**, and select **WinForms**.
2. **Export Wizard**: Click **`Export ▾ → Export Wizard (44 Targets)…`**, check **Windows Forms (.NET · C# / VB.NET)**, adjust options if needed, and click **Download Project ZIP** (or include it in **Export All ZIP**).

### Export & Build from Command Line

**Prerequisites**: Windows with .NET 8 or .NET 9 Desktop SDK.

```bash
# Export Windows Forms (.NET 8) project
leanui --preset cart --target-project winforms:./out-winforms

# Configure Anchored coordinates + .NET 9 + SystemAware DPI
leanui --preset cart --targets winforms   --target-opt winforms.layoutStyle=anchored   --target-opt winforms.dpiMode=system_aware   --target-opt winforms.targetFramework=net9.0-windows   --export-dir ./out-winforms-net9

# Build & run on Windows
cd ./out-winforms
dotnet run
```

---

## Best Practices & Target Notes

- Keep `dpiMode=per_monitor_v2` (default) for crisp rendering on multi-monitor 4K/mixed-DPI Windows setups.
- Inspect `artifact=designer` in Studio to preview the exact `InitializeComponent()` WinForms Designer code.

---

## Related Export Guides

- **[WPF (.NET Desktop XAML · C# / VB.NET)](./target-wpf.md)** — Windows Desktop · .NET 8/9 · XAML + C# / VB.NET MVVM
- **[WinUI 3 (Windows App SDK · C# / VB.NET)](./target-winui.md)** — Windows 10/11 · Windows App SDK 1.6 · XAML + C# / VB.NET MVVM
- **[Win32 API (Pure C / C++)](./target-win32.md)** — Windows Native · Pure Win32 API · Zero Dependencies
- **[Export & 44-Target Overview Hub](./00-export-overview.md)**
- **[Multi-Output Split Panels & Export Wizard](./01-export-wizard-and-multi-output.md)**
- **[CLI Export, CI/CD & MCP Tools](./02-cli-and-automation-export.md)**
- **[Companion Runtimes & Feature Parity](./04-companion-runtimes-and-feature-parity.md)**
