import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESETS,
  applyOsHardwareSimEvent,
  createDefaultNode,
  createInitialOsHardwareRuntime,
  executeBuiltInAgentCommand,
  extractOsHardwareGraphSummary,
  hwPeripheralHubToSubGraph,
  mobileSensorHubToSubGraph,
  osNotificationChannelToSubGraph,
  osShellControllerToSubGraph
} from '../dist/index.js';

test('All 12 OS Integration, Hardware, Mobile & Multi-Touch node kinds create valid defaults & Rule 8 decomposers', () => {
  const kinds = [
    'os_clipboard_atom',
    'os_picker_atom',
    'os_window_atom',
    'os_permission_atom',
    'hw_device_atom',
    'mobile_touch_atom',
    'os_shell_controller',
    'hw_peripheral_hub',
    'mobile_sensor_hub',
    'os_notification_channel',
    'os_integration_workbench',
    'hw_mobile_workbench'
  ];
  for (const k of kinds) {
    const node = createDefaultNode(k, 1, 100, 100);
    assert.equal(node.kind, k);
  }

  const shellSub = osShellControllerToSubGraph(createDefaultNode('os_shell_controller', 1, 0, 0));
  assert.ok(shellSub.nodes.length >= 4);
  const hwSub = hwPeripheralHubToSubGraph(createDefaultNode('hw_peripheral_hub', 1, 0, 0));
  assert.ok(hwSub.nodes.length >= 4);
  const mobSub = mobileSensorHubToSubGraph(createDefaultNode('mobile_sensor_hub', 1, 0, 0));
  assert.ok(mobSub.nodes.length >= 3);
  const notifSub = osNotificationChannelToSubGraph(createDefaultNode('os_notification_channel', 1, 0, 0));
  assert.ok(notifSub.nodes.length >= 1);
});

test('OS & Hardware deterministic runtime simulator handles Windowing, Clipboard, Pickers, Permissions, Hardware, Multi-Touch, Haptics & Sensors', () => {
  const graph = PRESETS.os_hardware_mobile_studio;
  const sum = extractOsHardwareGraphSummary(graph);
  assert.equal(sum.hasOsHardware, true);
  assert.ok(sum.windows.length >= 1);
  assert.ok(sum.clipboards.length >= 1);
  assert.ok(sum.pickers.length >= 1);
  assert.ok(sum.devices.length >= 4);
  assert.ok(sum.touches.length >= 3);

  let rt = createInitialOsHardwareRuntime(graph);
  rt = applyOsHardwareSimEvent(rt, { type: 'window_action', openNew: true, title: 'Secondary HUD' });
  assert.equal(rt.windows.length, 2);

  rt = applyOsHardwareSimEvent(rt, { type: 'clipboard_write', text: 'Verified Copy', mime: 'text/plain' });
  assert.equal(rt.clipboardText, 'Verified Copy');

  rt = applyOsHardwareSimEvent(rt, { type: 'picker_select', files: ['a.fig', 'b.sketch'], pickerKind: 'file_open' });
  assert.deepEqual(rt.lastPickedFiles, ['a.fig', 'b.sketch']);

  // Permission Guard blocks camera when DENIED
  rt = applyOsHardwareSimEvent(rt, { type: 'permission_set', capability: 'camera', status: 'denied' });
  rt = applyOsHardwareSimEvent(rt, { type: 'device_toggle', deviceId: 'hw_cam' });
  assert.equal(rt.devices.find((d) => d.id === 'hw_cam')?.connected, false);
  assert.ok(rt.eventLog[0].includes('Blocked'));

  // Granting camera allows connection
  rt = applyOsHardwareSimEvent(rt, { type: 'permission_set', capability: 'camera', status: 'granted' });
  rt = applyOsHardwareSimEvent(rt, { type: 'device_toggle', deviceId: 'hw_cam' });
  assert.equal(rt.devices.find((d) => d.id === 'hw_cam')?.connected, true);

  rt = applyOsHardwareSimEvent(rt, { type: 'touch_gesture', kind: 'pinch_zoom', pointers: 2, scale: 1.75, rotationDeg: 30 });
  assert.equal(rt.lastGesture?.kind, 'pinch_zoom');
  assert.equal(rt.lastGesture?.scale, 1.75);

  rt = applyOsHardwareSimEvent(rt, { type: 'haptic_trigger', style: 'heavy' });
  assert.equal(rt.lastHaptic?.durationMs, 45);
});

test('Agentic IDE /os and /hardware commands inspect OS/Hardware/Mobile readiness across 26 targets', () => {
  const graph = PRESETS.os_hardware_mobile_studio;
  const ctx = {
    moduleId: 'mod_os',
    moduleName: graph.title,
    stageMode: 'graph',
    activeCodeTarget: 'lean',
    selectedNodeIds: [],
    selectedNodeDetails: [],
    graphStats: { nodeCount: graph.nodes.length, edgeCount: graph.edges.length, kindCounts: {} },
    diagnosticSummary: { errorCount: 0, warningCount: 0, diagnostics: [] },
    vcsSummary: { branch: 'main', headCommitId: 'c1', stagedCount: 0, unstagedCount: 0, hasChanges: false },
    diffSurfaces: []
  };

  const res = executeBuiltInAgentCommand('/os', ctx, graph);
  assert.equal(res.ok, true);
  assert.ok(res.markdownReport?.includes('26 CodeGen targets'));
  assert.ok(res.markdownReport?.includes('Hardware Devices:'));
});
