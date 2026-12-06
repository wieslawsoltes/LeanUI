# Windows Forms (.NET) Export

The **Windows Forms (.NET)** exporter generates clean, High-DPI aware **`System.Windows.Forms`** C# desktop applications with separated **`Form.cs`**, **`Form.Designer.cs`**, **`ViewModel.cs`**, and `Program.cs`, supporting **FlowLayoutPanel** (`layoutStyle=table_flow`) or **Anchored Coordinates** (`layoutStyle=anchored`) and **PerMonitorV2** DPI scaling.

<!-- diagram: export-target-winforms | Windows Forms (.NET) Compilation Pipeline — SpecGraph → CodegenGraphIR → WinForms Native Artifacts & Companion Runtimes -->

---

## Target Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `winforms` |
| **CLI Aliases** | _None (use exact ID)_ |
| **Category** | .NET Ecosystem (`dotnet`) |
| **Primary Language** | `csharp` (`.cs`) |
| **Default File Name** | `CartCalculatorForm.cs` |
| **Platform Summary** | Windows Desktop · .NET 8/9 · System.Windows.Forms |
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
| `artifact` | Artifact | `form` (Form (.cs))<br>`designer` (Designer (.Designer.cs))<br>`viewmodel` (ViewModel (.cs))<br>`all` (All Combined) | `form` | `--target-opt winforms.artifact=designer` |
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

## Exported Project Layout & Companion Runtimes

### Standard Project Files (`CartCalculator`)

| File Path | Role |
| :--- | :--- |
| `CartCalculatorWinForms.csproj` | Native build manifest / project configuration |
| `Program.cs` | Application bootstrap entry point |
| `CartCalculatorForm.cs` | Generated source / configuration artifact |
| `CartCalculatorForm.Designer.cs` | Generated source / configuration artifact |
| `CartCalculatorViewModel.cs` | Verified reactive ViewModel / state controller |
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
2. **Export Wizard**: Click **`Export ▾ → Export Wizard (26 Targets)…`**, check **Windows Forms (.NET)**, adjust options if needed, and click **Download Project ZIP** (or include it in **Export All ZIP**).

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

- **[WPF (.NET Desktop XAML)](./target-wpf.md)** — Windows Desktop · .NET 8/9 · XAML + MVVM
- **[WinUI 3 (Windows App SDK)](./target-winui.md)** — Windows 10/11 · Windows App SDK 1.6 · XAML + MVVM
- **[Win32 API (Pure C / C++)](./target-win32.md)** — Windows Native · Pure Win32 API · Zero Dependencies
- **[Export & 26-Target Overview Hub](./00-export-overview.md)**
- **[Multi-Output Split Panels & Export Wizard](./01-export-wizard-and-multi-output.md)**
- **[CLI Export, CI/CD & MCP Tools](./02-cli-and-automation-export.md)**
- **[Companion Runtimes & Feature Parity](./04-companion-runtimes-and-feature-parity.md)**
