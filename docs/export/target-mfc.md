# MFC (Microsoft Foundation Classes C++) Export

The **MFC (Microsoft Foundation Classes C++)** exporter generates authentic Visual C++ MFC applications complete with **`resource.h`**, Windows Resource Script (**`.rc`**), **`CDialogEx` header/source** (or **SDI Doc/View** architecture), `BEGIN_MESSAGE_MAP` command routing, `DoDataExchange` (DDX), and `CMakeLists.txt`.

<!-- diagram: export-target-mfc | MFC (Microsoft Foundation Classes C++) Compilation Pipeline — SpecGraph → CodegenGraphIR → MFC C++ Native Artifacts & Companion Runtimes -->

---

## Target Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `mfc` |
| **CLI Aliases** | _None (use exact ID)_ |
| **Category** | Native OS & Desktop (`native`) |
| **Primary Language** | `cpp` (`.cpp`) |
| **Default File Name** | `CartCalculatorDlg.cpp` |
| **Platform Summary** | Windows Native · MFC C++17/20 · CDialogEx + .rc |
| **Single-File Preview & Download** | Yes (`58` lines on `CartCalculator` preset) |
| **Runnable Project ZIP** | Yes (full buildable project scaffold) |
| **Multi-Screen Solution ZIP** | Yes (multi-module navigation + shared state) |

### When to Choose MFC C++
- Integrate verified LeanUI dialogs and forms cleanly into existing industrial, CAD, medical, and engineering MFC C++ codebases.
- Generate synchronized `resource.h` control IDs, `.rc` dialog templates, and `ON_BN_CLICKED` message map handlers automatically.
- Choose between standalone `CDialogEx` (`uiStyle=dialog`) and `SDI Doc/View` (`uiStyle=sdi_docview`) on C++17 or C++20.

---

## Configurable Export Options (`optionsSchema`)

Configure these options live in **Studio’s Unified Code Panel**, inside the **Export Wizard**, or via repeatable `--target-opt` flags in `@leanui/cli`:

| Option Key | Label | Allowed Values | Default | CLI Override Example |
| :--- | :--- | :--- | :--- | :--- |
| `artifact` | Artifact | `source` (Dialog Source (.cpp))<br>`header` (Dialog Header (.h))<br>`resource_rc` (Resource Script (.rc))<br>`all` (All Combined) | `source` | `--target-opt mfc.artifact=header` |
| `uiStyle` | MFC Architecture | `dialog` (CDialogEx App)<br>`sdi_docview` (SDI Doc/View) | `dialog` | `--target-opt mfc.uiStyle=sdi_docview` |
| `cppStd` | C++ Standard | `c++17` (C++17)<br>`c++20` (C++20) | `c++17` | `--target-opt mfc.cppStd=c++20` |

---

## LeanUI Graph → MFC C++ Mapping

| LeanUI Graph Construct | Generated MFC C++ Idiom |
| :--- | :--- |
| `StateNode` | Typed member variables (`long long m_<field>`, `BOOL`, `CString`) on `C<App>Dlg` |
| `ComputedNode` | `const` C++ member methods recomputed inside `RefreshUI()` |
| `ActionNode` + `guard` | `afx_msg void OnBnClicked<Action>()` handlers registered in `BEGIN_MESSAGE_MAP` with guard checks & `Nat` floor clamping |
| `CollectionNode` | `std::vector<CString>` synced with `CListBox` controls |
| UI Controls | Win32 Dialog Resource `.rc` controls (`LTEXT`, `PUSHBUTTON`, `EDITTEXT`, `CONTROL`, `LISTBOX`) wired via `DDX_Control` |

---

## Live Generated Code Example (`CartCalculator` Preset)

Below is actual live output emitted by `defaultCodegenRegistry.generateSingle('mfc', clonePreset('cart'))` with default options:

```cpp
#include "CartCalculatorDlg.h"

CCartCalculatorDlg::CCartCalculatorDlg(CWnd* pParent)
    : CDialogEx(IDD_CART_CALCULATOR_DIALOG, pParent) {}

BEGIN_MESSAGE_MAP(CCartCalculatorDlg, CDialogEx)
    ON_EN_CHANGE(IDC_PRICE_INPUT_1, &CCartCalculatorDlg::OnEdit_UnitPrice_1)
    ON_EN_CHANGE(IDC_QTY_INPUT_2, &CCartCalculatorDlg::OnEdit_Qty_2)
    ON_BN_CLICKED(IDC_ADD_BTN_4, &CCartCalculatorDlg::OnBtn_AddOne_4)
    ON_BN_CLICKED(IDC_REMOVE_BTN_5, &CCartCalculatorDlg::OnBtn_RemoveOne_5)
END_MESSAGE_MAP()

BOOL CCartCalculatorDlg::OnInitDialog() {
    CDialogEx::OnInitDialog();
    SyncViewModelToControls();
    return TRUE;
}

void CCartCalculatorDlg::SyncViewModelToControls() {
    if (m_syncing) return;
    m_syncing = true;
    SetDlgItemInt(IDC_PRICE_INPUT_1, static_cast<UINT>(m_vm.unit_price), FALSE);
    SetDlgItemInt(IDC_QTY_INPUT_2, static_cast<UINT>(m_vm.qty), FALSE);
    { std::string s = std::string("SubtotalText ") + leanToStdString(m_vm.subtotal()); SetDlgItemText(IDC_SUBTOTAL_TEXT_3, CString(s.c_str())); }
    SetDlgItemText(IDC_INVARIANT_LBL, m_vm.allInvariantsHold() ? _T("All 1 Lean 4 invariants verified") : _T("Invariant violation"));
    m_syncing = false;
}

void CCartCalculatorDlg::OnEdit_UnitPrice_1() {
    if (m_syncing) return;
    BOOL ok = FALSE; int val = static_cast<int>(GetDlgItemInt(IDC_PRICE_INPUT_1, &ok, TRUE));
    if (ok) { m_vm.unit_price = std::max(0, val); SyncViewModelToControls(); }
}
void CCartCalculatorDlg::OnEdit_Qty_2() {
    if (m_syncing) return;
    BOOL ok = FALSE; int val = static_cast<int>(GetDlgItemInt(IDC_QTY_INPUT_2, &ok, TRUE));
    if (ok) { m_vm.qty = std::max(0, val); SyncViewModelToControls(); }
}
void CCartCalculatorDlg::OnBtn_AddOne_4() {
    m_vm.addOne();
    SyncViewModelToControls();
}
void CCartCalculatorDlg::OnBtn_RemoveOne_5() {
    m_vm.removeOne();
    SyncViewModelToControls();
}

class CCartCalculatorApp : public CWinApp {
public:
    BOOL InitInstance() override {
        CWinApp::InitInstance();
        CCartCalculatorDlg dlg;
        m_pMainWnd = &dlg;
        dlg.DoModal();
        return FALSE;
    }
};
CCartCalculatorApp theApp;
```

> [!TIP]
> You can inspect the complete live output for any of LeanUI’s **50 presets** (or your own custom graph) directly inside **LeanUI Studio → Code Panel → Native OS & Desktop → MFC C++**, or open it in a split document pane alongside the Graph Canvas.

---

## Exported Project Layout & Companion Runtimes

### Standard Project Files (`CartCalculator`)

| File Path | Role |
| :--- | :--- |
| `resource.h` | Generated source / configuration artifact |
| `CartCalculator.rc` | Declarative UI layout / form resource / stylesheet template |
| `CartCalculatorDlg.h` | Generated source / configuration artifact |
| `CartCalculatorDlg.cpp` | Generated source / configuration artifact |
| `CMakeLists.txt` | Native build manifest / project configuration |
| `Spec/CartCalculator.lean` | Formal Lean 4 invariant specification bundled alongside native code |
| `README.md` | Generated target quickstart & build instructions |

### Automatic Companion Runtimes (`LeanUIFeatures`, `OsHardwareBridge`, `FrameworkUx`)

Emits `src/leanui_features.hpp`, `src/os_hardware_bridge.hpp` (`OpenClipboard`, `CFileDialog`, `CColorDialog`, `CPrintDialog`, `Shell_NotifyIcon`), and `src/framework_ux.hpp`, wired into `CMakeLists.txt` (`CMAKE_MFC_FLAG`).

| Companion Module | Emitted File(s) | Trigger Condition |
| :--- | :--- | :--- |
| **234-Node Feature Runtime** | `src/leanui_features.hpp` | Auto-emitted when graph uses specialized atomic/domain nodes |
| **OS / Hardware / Mobile Bridge** | `src/os_hardware_bridge.hpp` | Auto-emitted when graph uses OS/hardware/mobile integration nodes |
| **Cross-Framework UX Runtime** | `src/framework_ux.hpp` | Auto-emitted when graph uses responsive UX / command / undo / a11y nodes |

---

## Studio, CLI & Native Toolchain Commands

### Export in LeanUI Studio
1. **Live Preview**: Open the **Code** dock panel (or right-click any document tab → **Split Right** → **Code View**), filter by **Native OS & Desktop**, and select **MFC C++**.
2. **Export Wizard**: Click **`Export ▾ → Export Wizard (39 Targets)…`**, check **MFC (Microsoft Foundation Classes C++)**, adjust options if needed, and click **Download Project ZIP** (or include it in **Export All ZIP**).

### Export & Build from Command Line

**Prerequisites**: Visual Studio 2022 on Windows with the "C++ MFC for latest build tools" component installed.

```bash
# Export MFC CDialogEx C++17 project
leanui --preset cart --target-project mfc:./out-mfc

# Export SDI Doc/View + C++20 variant
leanui --preset cart --targets mfc   --target-opt mfc.uiStyle=sdi_docview   --target-opt mfc.cppStd=c++20   --export-dir ./out-mfc-sdi

# Build on Windows with CMake + Visual Studio
cd ./out-mfc
cmake -B build -G "Visual Studio 17 2022"
cmake --build build --config Release
```

---

## Best Practices & Target Notes

- Use Studio’s `artifact` selector (`source`, `header`, `resource_rc`, `all`) to inspect the `.cpp`, `.h`, and `.rc` resource template independently or combined.
- Every exported MFC project defines `CMAKE_MFC_FLAG 2` (shared MFC DLL) cleanly in `CMakeLists.txt`.

---

## Related Export Guides

- **[Win32 API (Pure C / C++)](./target-win32.md)** — Windows Native · Pure Win32 API · Zero Dependencies
- **[Qt 6 (C++20 / QML & Widgets)](./target-qt.md)** — Linux · Windows · macOS · Qt 6.8 QML / Widgets
- **[Windows Forms (.NET · C# / VB.NET)](./target-winforms.md)** — Windows Desktop · .NET 8/9 · System.Windows.Forms (C# / VB.NET)
- **[Export & 39-Target Overview Hub](./00-export-overview.md)**
- **[Multi-Output Split Panels & Export Wizard](./01-export-wizard-and-multi-output.md)**
- **[CLI Export, CI/CD & MCP Tools](./02-cli-and-automation-export.md)**
- **[Companion Runtimes & Feature Parity](./04-companion-runtimes-and-feature-parity.md)**
