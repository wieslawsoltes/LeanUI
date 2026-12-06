import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '@leanui/core';
import { verifyGraph } from '@leanui/verifier';
import { defaultCodegenRegistry } from '../dist/index.js';

const EXPECTED_MARKER_BY_TARGET = {
  lean: 'PermissionStatus',
  html: 'leanui-os-hw-bridge',
  vanilla_js: 'WebOsHardwareBridge',
  react: 'OsBridgeApi',
  vue: 'OsBridgeApi',
  angular: 'OsBridgeApi',
  svelte: 'OsBridgeApi',
  solid: 'OsBridgeApi',
  nextjs: 'OsBridgeApi',
  flash: 'FlashOsBridge',
  react_native: 'OsBridgeConfig',
  flutter: 'FlutterOsHardwareBridge',
  android_java: 'ClipboardManager',
  android_kotlin: 'AndroidOsHardwareBridge',
  ios_uikit: 'UIPasteboard',
  swiftui: 'AppleOsHardwareBridge',
  appkit: 'NSPasteboard',
  windows_phone: 'OsHardwareBridge',
  uno_reactor: 'OsHardwareBridge',
  winui: 'OsHardwareBridge',
  wpf: 'WpfOsHardwareBridge',
  winforms: 'WinFormsOsBridge',
  maui: 'MauiOsHardwareService',
  ferroui: 'OsHardwareConfig',
  win32: 'OpenClipboard',
  mfc: 'OpenClipboard',
  qt: 'QGuiApplication::clipboard',
  gtk: 'GdkClipboard',
  x11_motif: 'XSetSelectionOwner',
  fltk: 'Fl::copy',
  tcltk: 'TclOsBridge',
  win32_asm: 'RegisterTouchWindow',
  cobol: 'CBL_OS_CLIPBOARD',
  fortran: 'os_hardware_bridge',
  vb6: 'modOsHardware',
  delphi: 'DelphiOsBridge',
  osprey: 'effect OsHardware',
  ncurses: 'emit_osc52_clipboard',
  ratatui: 'OsHardwareConfig',
  bubbletea: 'OsHardwareBridge',
  ftxui: 'emitOsc52Clipboard',
  textual: 'OsHardwareBridge',
  terminal_gui: 'CopyOsc52',
  ink: 'copyOsc52',
  llvm_ir: '_os_hardware_total_caps'
};

test('ALL 44 CodeGen targets emit platform-native OS Integration, Hardware, Mobile & Multi-Touch code (single + project)', () => {
  const graph = PRESETS.os_hardware_mobile_studio;
  const ver = verifyGraph(graph);
  assert.equal(ver.errorCount, 0, `os_hardware_mobile_studio must verify with 0 errors: ${JSON.stringify(ver.diagnostics)}`);

  const allIds = defaultCodegenRegistry.listIds();
  assert.equal(allIds.length, 45);

  for (const id of allIds) {
    const marker = EXPECTED_MARKER_BY_TARGET[id];
    assert.ok(marker, `Missing expected OS/HW marker assertion for target '${id}'`);

    const opts = defaultCodegenRegistry.getDefaultOptions(id);
    const single = defaultCodegenRegistry.generateSingle(id, graph, opts);
    assert.ok(single.length > 200, `Target '${id}' single output too short`);

    const project = defaultCodegenRegistry.generateProject(id, graph, opts);
    const combinedProject = Object.values(project).join('\n');
    assert.ok(
      combinedProject.includes(marker),
      `Target '${id}' project must include native OS/Hardware/Touch API marker '${marker}'`
    );
  }
});

test('Verifier OSH001-OSH004 catches invalid window bounds, serial baud rates, touch bounds & ungated sensitive hardware', () => {
  const badGraph = {
    title: 'BadOsHw',
    nodes: [
      {
        id: 'w1',
        category: 'design',
        kind: 'os_window_atom',
        name: 'BadWin',
        windowTitle: 'Bad',
        widthPx: 200,
        heightPx: 200,
        minWidthPx: 400,
        minHeightPx: 100,
        windowMode: 'normal',
        frameStyle: 'standard',
        alwaysOnTop: false,
        resizable: true,
        displayId: 'primary',
        trayEnabled: false,
        trayTooltip: '',
        deepLinkScheme: '',
        globalShortcut: '',
        x: 0,
        y: 0
      },
      {
        id: 'd1',
        category: 'data',
        kind: 'hw_device_atom',
        name: 'BadSerial',
        deviceKind: 'serial_uart',
        deviceLabel: 'UART',
        endpointOrUuid: 'COM1',
        baudRate: 50,
        resolutionOrRate: '8N1',
        autoReconnect: false,
        requirePermission: false,
        x: 0,
        y: 120
      },
      {
        id: 't1',
        category: 'viewmodel',
        kind: 'mobile_touch_atom',
        name: 'BadTouch',
        inputKind: 'pinch_zoom',
        minPointers: 4,
        maxPointers: 2,
        thresholdPx: -5,
        sampleRateHz: 0,
        hapticStyle: 'light',
        orientation: 'auto',
        respectSafeArea: true,
        x: 0,
        y: 240
      }
    ],
    edges: []
  };
  const res = verifyGraph(badGraph);
  const codes = new Set(res.diagnostics.map((d) => d.code));
  assert.ok(codes.has('OSH001'), 'Should report OSH001 for invalid window bounds');
  assert.ok(codes.has('OSH002'), 'Should report OSH002 for invalid serial baudRate');
  assert.ok(codes.has('OSH003'), 'Should report OSH003 for invalid touch pointer/rate bounds');
  assert.ok(codes.has('OSH004'), 'Should report OSH004 warning for ungated sensitive hardware');
});
