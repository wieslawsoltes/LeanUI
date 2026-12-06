# OS Integration, Hardware Peripherals, Mobile & Multi-Touch Reference

LeanUI provides a complete, **Rule 8 atomic-backed**, **formally verified** OS Integration, Hardware Peripheral, Mobile & Multi-Touch system spanning **all 26 CodeGen targets**, LeanUI Studio Live Preview, CLI, and MCP Agent tooling.

<!-- diagram: export-companion-parity | OsHardwareBridge Companion Runtime Compilation Across All 44 Targets -->

---

## 12-Node Stratification

### Tier 0 Atomic Primitives (6)
- `os_window_atom` — Multi-window bounds, `normal`/`maximized`/`fullscreen`/`pip`/`popover`/`sheet`, frameless/HUD chrome, always-on-top, system tray/menu bar, deep link schemes, and global shortcuts.
- `os_clipboard_atom` — Rich MIME clipboard (`text/plain`, `text/html`, `image/png`, `application/json`, `files`), watch/read/write access modes, payload cap, HTML sanitization, and history depth.
- `os_picker_atom` — Native OS system pickers (`file_open`, `file_save`, `folder`, `media_photo`, `contact`, `color`, `font`) with extension filters, multi-select, and suggested filenames.
- `os_permission_atom` — Runtime OS permission & capability guard (`clipboard`, `filesystem`, `camera`, `microphone`, `location`, `bluetooth`, `usb_hid`, `serial`, `nfc`, `biometrics`, `notifications`, `sensors`, `background_sync`).
- `hw_device_atom` — Hardware peripherals (`camera`, `microphone`, `bluetooth_le`, `usb_hid`, `serial_uart`, `nfc_reader`, `printer`, `biometrics`, `gamepad`, `audio_output`, `battery_power`) with UUID/endpoint, baud rate, resolution/FPS, and permission gating.
- `mobile_touch_atom` — Multi-touch gestures (`tap`, `double_tap`, `long_press`, `pan`, `pinch_zoom`, `rotate`, `swipe`, `stylus_pressure`), haptics (`light`/`medium`/`heavy`/`selection`/`success`/`warning`/`error`), GPS, IMU sensors (`accelerometer`, `gyroscope`, `magnetometer`, `ambient_light`, `proximity`, `barometer`), safe-area insets, and orientation lock.

### Tier 1 Composite Controllers (4 — decompose into pure Tier 0 atoms)
- `os_shell_controller` — Unified Desktop & Mobile OS Shell (multi-window, tray, native menus, keychain vault, share sheet, theme sync, deep links).
- `hw_peripheral_hub` — Unified Hardware Bus & Biometrics Hub enforcing permission guards across Camera, BLE, USB/HID, Serial UART, NFC, Printer & Gamepad.
- `mobile_sensor_hub` — Multi-Touch, Haptics, GPS, IMU Sensor Fusion, Safe-Area Insets & Foldable Posture controller.
- `os_notification_channel` — Local & Push Notification channel with priority, sound, badge, and interactive action buttons.

### Tier 2 Live Interactive Workbenches (2)
- `os_integration_workbench` — Live Studio Preview Workbench bridging browser Web APIs (`navigator.clipboard`, `showOpenFilePicker`, `Notification`, `navigator.share`) with multi-window management and the live Permission Guard Matrix.
- `hw_mobile_workbench` — Live Studio Preview Workbench with a `PointerEvent` multi-touch gesture pad, `navigator.vibrate` haptics engine, GPS/IMU telemetry, and permission-gated hardware switchboard.

---

## Static Verifier Rules (`OSH001`–`OSH004`)
- **OSH001**: Validates positive OS Window bounds (`minWidthPx <= widthPx`, `minHeightPx <= heightPx`) and Clipboard payload/history limits.
- **OSH002**: Validates Hardware Device labels and Serial UART baud rates (`300..4000000`).
- **OSH003**: Validates Mobile/Touch pointer bounds (`minPointers <= maxPointers`), non-negative thresholds, and positive sample rates.
- **OSH004**: Warns when sensitive hardware (Camera, Microphone, Biometrics, BLE, USB/HID, Serial, NFC) disables OS permission gating.

---

## Code Generation Across All 44 Targets
Every registered target in `defaultCodegenRegistry` emits genuine, platform-native OS Integration, Hardware, Mobile & Multi-Touch bindings in both single-file output and multi-file projects:
- **Formal**: Lean 4 (`PermissionStatus`, `WindowBounds`, `TouchGesture` + `decide`-checked safety theorems).
- **Web & Rich Media**: HTML5 (`navigator.clipboard`, `showOpenFilePicker`, `Notification`, `navigator.share`, `navigator.vibrate`, `PointerEvent`, WebBluetooth/WebSerial/WebUSB), React TSX (`create*OsBridge` hook), Adobe Flash / AIR (`Clipboard`, `FileReference`, `Multitouch`, `Accelerometer`, `Geolocation`).
- **Mobile**: SwiftUI & iOS UIKit (`UIPasteboard`, `UIDocumentPickerViewController`, `LAContext` Face ID/Touch ID, `CoreLocation`, `CoreMotion`, `CoreBluetooth`, `CoreNFC`, `UIImpactFeedbackGenerator`, `MagnifyGesture`), Android Kotlin/Java (`ClipboardManager`, `OpenDocument`, `BiometricPrompt`, `CameraX`, `SensorManager`, `BluetoothManager`, `NfcAdapter`, `VibrationEffect`, `detectTransformGestures`), React Native / Expo, Windows Phone.
- **Microsoft / .NET**: WinUI 3, Uno Platform 7, WPF, Windows Forms (`NotifyIcon`, `SerialPort`), .NET MAUI (`Clipboard.Default`, `FilePicker.Default`, `HapticFeedback`, `Geolocation`, `SecureStorage`).
- **Native OS Desktop & Rust**: FerroUI Rust (`arboard`, `rfd`, `winit`, `tray-icon`, `btleplug`, `serialport`, `rusb`), Pure Win32 & MFC (`OpenClipboard`, `GetOpenFileNameW`, `Shell_NotifyIconW`, `RegisterTouchWindow` / `WM_TOUCH`), macOS AppKit (`NSPasteboard`, `NSOpenPanel`, `NSStatusBar`, Touch ID `LAContext`), Qt 6 (`QGuiApplication::clipboard`, `QFileDialog`, `QSystemTrayIcon`, `QSerialPort`, `QTouchEvent`), GTK 4 (`GdkClipboard`, `GtkFileDialog`, `xdg-desktop-portal`, `GtkGestureZoom`), Linux X11/Motif & Wayland (`XSetSelectionOwner` / `wl_data_device`, `XI2` / `wl_touch`, `termios`), FLTK 1.4.
- **Systems & Mainframe**: Win32 x86-64 Assembly (`OpenClipboard`, `RegisterTouchWindow`, `Shell_NotifyIconA`), COBOL (`CBL_OS_CLIPBOARD`, `CBL_FILE_PICKER`, `CBL_HW_DEVICE_IO`), Modern Fortran (`iso_c_binding` OS/Hardware bridge module).

---

## Agentic IDE & MCP Tools (Rule 11)
- Inline Agent commands: `/os`, `/hardware`, `/touch`.
- MCP Tools: `inspect_os_hardware`, `simulate_os_hardware_event`.
- Showcase Preset: `os_hardware_mobile_studio` (**OS Integration, Hardware, Mobile & Multi-Touch Studio**).
