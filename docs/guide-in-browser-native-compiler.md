# In-Browser LLVM-Like Native Binary Compiler (Linux, Windows, macOS, Android & iOS)

LeanUI includes a **100% client-side, pure-TypeScript LLVM-like native compiler, assembler, linker, code signer, mobile packager, and hardware CPU emulator** that builds real native binaries directly inside the browser — with **zero backend servers and zero native SDK installations required**.

```
SpecGraph → LLVM SSA IR → Opt Passes (-O0..-O3) → Linear-Scan RegAlloc
          → Hardware Assembler (x86-64 / AArch64)
          → OS Linker & Code Signer (ELF64 / PE32+ / Mach-O 64 / Universal Fat / APK / IPA)
          → In-Browser x86-64 / AArch64 CPU Emulator Verification
```

---

## 1. Supported Native Targets (All 5 Platforms · 9 Targets)

| Platform | Target ID | Target Triple | Container & ABI |
|---|---|---|---|
| **Linux x64** | `linux-x64` | `x86_64-unknown-linux-gnu` | **ELF64** (`ET_EXEC`, `EM_X86_64`, Linux `syscall` ABI, `.text`/`.rodata`/`.symtab`) |
| **Linux ARM64** | `linux-arm64` | `aarch64-unknown-linux-gnu` | **ELF64** (`ET_EXEC`, `EM_AARCH64`, Linux `svc #0` ABI) |
| **Windows x64** | `windows-x64` | `x86_64-pc-windows-msvc` | **PE32+** (`.exe`, `MZ` + `PE\0\0` + `0x020B`, `KERNEL32.dll` Import Directory & IAT) |
| **Windows ARM64** | `windows-arm64` | `aarch64-pc-windows-msvc` | **PE32+** (`.exe`, `IMAGE_FILE_MACHINE_ARM64 0xAA64`, `KERNEL32.dll` IAT) |
| **macOS ARM64** | `macos-arm64` | `arm64-apple-darwin` | **Mach-O 64** (`0xFEEDFACF`, 16 KB segments, `LC_MAIN`, `LC_BUILD_VERSION`, ad-hoc SHA-256 `LC_CODE_SIGNATURE`) |
| **macOS Intel** | `macos-x64` | `x86_64-apple-darwin` | **Mach-O 64** (`0xFEEDFACF`, `CPU_TYPE_X86_64`, ad-hoc SHA-256 `LC_CODE_SIGNATURE`) |
| **macOS Universal** | `macos-universal` | `universal-apple-darwin` | **Mach-O Universal Fat** (`0xCAFEBABE`, 16 KB aligned `x86_64` + `arm64` slices) |
| **Android Mobile** | `android-apk` | `aarch64-linux-android` | **Android `.apk`** (`lib/arm64-v8a/*.so` + `lib/x86_64/*.so` ELF64 `ET_DYN`, real Dalvik `classes.dex` 035 with SHA-1 & Adler-32, `AndroidManifest.xml`, `META-INF/MANIFEST.MF`) |
| **iOS Mobile** | `ios-ipa` | `arm64-apple-ios` | **iOS `.ipa`** (`Payload/<App>.app/<App>` signed `PLATFORM_IOS` ARM64 Mach-O 64 linked with `UIKit` + `Foundation` + `libSystem.B.dylib`, `Info.plist`, `PkgInfo`, `AppIcon.png`) |

---

## 2. Real Hardware Disassembly & Optimization Passes (`Alt+Shift+B`)

Open **⚡ Native** inside the bottom Instruments dock (or press **`Alt+Shift+B`** / Command Palette `⌘K → Native`) to compile the active LeanUI graph at `-O0`, `-O1`, `-O2`, or `-O3`:

- **SSA Lowering**: Lowers ViewModel `StateNode`s into `%struct.ViewModel` 64-bit slots, `ActionNode` `ExprAst` assignments into `@leanui_action_*`, and formal `InvariantNode`s into `@leanui_check_invariant`.
- **Middle-End Optimizer**: Runs Constant Folding, Algebraic Identity Simplification (`x + 0`, `x * 1`), and Dead Code Elimination with live SSA operation reduction telemetry.
- **Branchless Hardware ISel**: Compiles bounded arithmetic like `Math.min(maxLimit, count + 1)` into genuine branchless `cmovg` (x86-64) or `csel` (AArch64) instructions with full two-pass PC-relative label resolution.

<!-- screen: native-compiler-disasm -->

---

## 3. 1-Click 5-Platform Release Matrix & Spec-Verified Binary Headers

Click **`🚀 Build All 5 Platforms`** to compile Linux, Windows, macOS Universal Fat, Android `.apk`, and iOS `.ipa` simultaneously in milliseconds and inspect every ELF64, PE32+, Mach-O 64, Universal Fat, `.apk`, and `.ipa` header, segment, import table, code signature, and archive entry.

Every emitted binary is validated by real OS tools in CI (`file`, `otool -hvL`, `lipo -info`, and PKZIP readers):
- `file` → `ELF 64-bit LSB executable, x86-64` & `ARM aarch64`
- `file` → `PE32+ executable (console) x86-64, for MS Windows`
- `file` & `otool -hvL` → `Mach-O 64-bit executable arm64` linking `/usr/lib/libSystem.B.dylib`
- `lipo -info` → `Architectures in the fat file: x86_64 arm64`

<!-- screen: native-compiler-matrix-headers -->

---

## 4. In-Browser x86-64 & AArch64 CPU Emulator Verification

Before downloading a single byte, LeanUI’s built-in **x86-64 & AArch64 Machine-Code CPU Emulator** fetches and executes the **actual emitted `.text` bytes** inside a 64 KB virtual RAM sandbox:
1. Executes `@leanui_init(%state)` and reads initial 64-bit ViewModel memory slots.
2. Executes the first `@leanui_action_*` function and reads updated ViewModel memory slots.
3. Executes `@leanui_check_invariant(%state)` and verifies `Exit 0` + **`✓ BIT-EXACT SPEC MATCH`** against LeanUI’s high-level SpecGraph evaluator.

<!-- screen: native-compiler-emulator -->

---

## 5. CLI & MCP Server Parity (Rule 11 — 111 Total Tools)

### CLI (`@leanui/cli`)
```bash
# Build all 5 platforms + SHA256SUMS release bundle ZIP
leanui native-build counter --target all --opt O2 --out dist/native

# Compile a single target (linux-x64, linux-arm64, windows-x64, windows-arm64, macos-arm64, macos-x64, macos-universal, android-apk, ios-ipa)
leanui native-build counter --target android-apk --opt O3 --out dist/android
```

### MCP Server (`@leanui/mcp-server`)
- `leanui_native_list_targets` — List all 9 native targets & container formats.
- `leanui_native_compile` — Compile the active module to any target, verify via in-browser CPU emulator, and return headers, disassembly, SHA-256 & optional base64 payload.
- `leanui_native_build_matrix` — Execute the 5-platform release matrix build in a single tool call.
