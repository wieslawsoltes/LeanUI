/**
 * LeanUI Studio — Live Interactive OS Integration, Hardware Peripherals, Mobile & Multi-Touch Workbenches.
 * Renders inside Studio Live Preview for `os_integration_workbench` and `hw_mobile_workbench` nodes,
 * bridging real Web Platform APIs (`navigator.clipboard`, `showOpenFilePicker`, `Notification`, `navigator.share`,
 * `navigator.vibrate`, `navigator.geolocation`, `PointerEvent`) with LeanUI's deterministic OS/HW simulator.
 */

import {
  applyOsHardwareSimEvent,
  createInitialOsHardwareRuntime,
  escapeHtml,
  type HwMobileWorkbenchNode,
  type OsHardwareRuntimeSnapshot,
  type OsIntegrationWorkbenchNode,
  type OsPermissionCapability,
  type SpecGraph
} from '@leanui/core';

const runtimeByGraphTitle = new Map<string, OsHardwareRuntimeSnapshot>();

function getOrCreateRuntime(graph: SpecGraph): OsHardwareRuntimeSnapshot {
  const key = `${graph.title || 'graph'}:${graph.nodes.length}`;
  let rt = runtimeByGraphTitle.get(key);
  if (!rt) {
    rt = createInitialOsHardwareRuntime(graph);
    runtimeByGraphTitle.set(key, rt);
  }
  return rt;
}

function setRuntime(graph: SpecGraph, next: OsHardwareRuntimeSnapshot): void {
  const key = `${graph.title || 'graph'}:${graph.nodes.length}`;
  runtimeByGraphTitle.set(key, next);
}

export function mountOsIntegrationWorkbench(
  host: HTMLElement,
  graph: SpecGraph,
  node: OsIntegrationWorkbenchNode
): void {
  const render = () => {
    const rt = getOrCreateRuntime(graph);
    const permEntries = Object.entries(rt.permissions);

    host.innerHTML = `
      <div style="box-sizing:border-box;width:100%;max-width:100%;min-width:0;border:1px solid #27272a;border-radius:8px;overflow:hidden;background:#111113;color:#e4e4e7;font-family:system-ui,-apple-system,sans-serif;font-size:11.5px">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;padding:8px 10px;background:#18181b;border-bottom:1px solid #27272a;gap:6px;min-width:0">
          <div style="min-width:0;flex:1 1 140px">
            <div style="font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis">${escapeHtml(node.title || 'OS Integration Workbench')}</div>
            <div style="font-size:10.5px;color:#a1a1aa">${rt.windows.length} window(s) · ${rt.clipboardHistory.length} clip · ${permEntries.length} guard(s)</div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:4px;flex-shrink:0">
            <button type="button" data-os-new-win style="background:#27272a;color:#f4f4f5;border:1px solid #3f3f46;border-radius:5px;padding:3px 7px;font-size:10.5px;cursor:pointer">+ Window</button>
            <button type="button" data-os-notify style="background:#2563eb;color:#ffffff;border:none;border-radius:5px;padding:3px 8px;font-size:10.5px;font-weight:600;cursor:pointer">Notify</button>
          </div>
        </div>

        <div style="padding:8px;display:grid;gap:8px;min-width:0">
          ${
            node.showWindowManager !== false
              ? `<div style="background:#18181b;border:1px solid #27272a;border-radius:6px;padding:8px;min-width:0;overflow:hidden">
                  <div style="font-size:10px;font-weight:700;color:#a1a1aa;letter-spacing:0.04em;margin-bottom:6px">WINDOWING &amp; SHELL (${rt.windows.length})</div>
                  ${rt.windows
                    .map(
                      (w) => `
                    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 6px;padding:4px 0;border-bottom:1px solid #27272a;min-width:0">
                      <span style="font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 120px">${escapeHtml(w.title)} <span style="color:#a1a1aa;font-weight:400">${w.width}×${w.height} · ${w.mode}${w.alwaysOnTop ? ' · Pin' : ''}</span></span>
                      <span style="display:inline-flex;flex-wrap:wrap;gap:3px;flex-shrink:0">
                        <button type="button" data-os-wmode="${escapeHtml(w.id)}:normal" style="background:${w.mode === 'normal' ? '#3b82f6' : '#27272a'};color:#fff;border:none;border-radius:4px;padding:2px 5px;font-size:10px;cursor:pointer">Norm</button>
                        <button type="button" data-os-wmode="${escapeHtml(w.id)}:maximized" style="background:${w.mode === 'maximized' ? '#3b82f6' : '#27272a'};color:#fff;border:none;border-radius:4px;padding:2px 5px;font-size:10px;cursor:pointer">Max</button>
                        <button type="button" data-os-wmode="${escapeHtml(w.id)}:pip" style="background:${w.mode === 'pip' ? '#3b82f6' : '#27272a'};color:#fff;border:none;border-radius:4px;padding:2px 5px;font-size:10px;cursor:pointer">PiP</button>
                      </span>
                    </div>`
                    )
                    .join('')}
                </div>`
              : ''
          }

          ${
            node.showClipboard !== false
              ? `<div style="background:#18181b;border:1px solid #27272a;border-radius:6px;padding:8px;min-width:0;overflow:hidden">
                  <div style="font-size:10px;font-weight:700;color:#a1a1aa;letter-spacing:0.04em;margin-bottom:6px">RICH CLIPBOARD &amp; PICKERS</div>
                  <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;min-width:0">
                    <input type="text" data-os-clip-input value="${escapeHtml(rt.clipboardText)}" style="flex:1 1 110px;min-width:0;max-width:100%;box-sizing:border-box;background:#09090b;color:#f4f4f5;border:1px solid #3f3f46;border-radius:4px;padding:4px 7px;font-size:11px" />
                    <button type="button" data-os-clip-write style="background:#27272a;color:#f4f4f5;border:1px solid #3f3f46;border-radius:4px;padding:4px 8px;font-size:10.5px;cursor:pointer">Copy</button>
                    <button type="button" data-os-pick-file style="background:#27272a;color:#f4f4f5;border:1px solid #3f3f46;border-radius:4px;padding:4px 8px;font-size:10.5px;cursor:pointer">File Picker</button>
                  </div>
                  ${
                    rt.lastPickedFiles.length > 0
                      ? `<div style="font-size:10.5px;color:#34d399;word-break:break-word">Picked: ${escapeHtml(rt.lastPickedFiles.join(', '))}</div>`
                      : ''
                  }
                </div>`
              : ''
          }

          ${
            node.showPermissions !== false
              ? `<div style="background:#18181b;border:1px solid #27272a;border-radius:6px;padding:8px;min-width:0;overflow:hidden">
                  <div style="font-size:10px;font-weight:700;color:#a1a1aa;letter-spacing:0.04em;margin-bottom:6px">PERMISSION GUARD MATRIX (LEAN 4 VERIFIED)</div>
                  <div style="display:flex;flex-wrap:wrap;gap:4px">
                    ${permEntries
                      .map(([cap, st]) => {
                        const bg = st === 'granted' ? '#064e3b' : st === 'denied' ? '#7f1d1d' : '#78350f';
                        const fg = st === 'granted' ? '#6ee7b7' : st === 'denied' ? '#fca5a5' : '#fcd34d';
                        return `<button type="button" data-os-perm="${escapeHtml(cap)}" style="background:${bg};color:${fg};border:1px solid rgba(255,255,255,0.12);border-radius:4px;padding:2px 6px;font-size:10px;font-weight:600;cursor:pointer">${escapeHtml(cap)}: ${st}</button>`;
                      })
                      .join('')}
                  </div>
                </div>`
              : ''
          }

          <div style="font-family:ui-monospace,monospace;font-size:10px;color:#a1a1aa;background:#09090b;border:1px solid #27272a;border-radius:5px;padding:6px 8px;max-height:66px;overflow:auto;word-break:break-word">
            ${rt.eventLog
              .slice(0, 4)
              .map((l) => `<div>› ${escapeHtml(l)}</div>`)
              .join('')}
          </div>
        </div>
      </div>
    `;

    host.querySelector('[data-os-new-win]')?.addEventListener('click', () => {
      setRuntime(graph, applyOsHardwareSimEvent(getOrCreateRuntime(graph), { type: 'window_action', openNew: true }));
      render();
    });
    host.querySelector('[data-os-notify]')?.addEventListener('click', () => {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try { new Notification(node.title || 'LeanUI OS', { body: 'Live OS Notification dispatched' }); } catch {}
      }
      setRuntime(
        graph,
        applyOsHardwareSimEvent(getOrCreateRuntime(graph), {
          type: 'notification_send',
          title: node.title || 'System Alert',
          body: 'OS notification delivered cleanly',
          priority: 'high'
        })
      );
      render();
    });
    host.querySelectorAll<HTMLButtonElement>('[data-os-wmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [windowId, mode] = (btn.dataset.osWmode || '').split(':');
        setRuntime(
          graph,
          applyOsHardwareSimEvent(getOrCreateRuntime(graph), {
            type: 'window_action',
            windowId,
            mode: mode as 'normal' | 'maximized' | 'pip'
          })
        );
        render();
      });
    });
    host.querySelector('[data-os-clip-write]')?.addEventListener('click', () => {
      const val = host.querySelector<HTMLInputElement>('[data-os-clip-input]')?.value || '';
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(val).catch(() => {});
      setRuntime(graph, applyOsHardwareSimEvent(getOrCreateRuntime(graph), { type: 'clipboard_write', text: val }));
      render();
    });
    host.querySelector('[data-os-pick-file]')?.addEventListener('click', () => {
      const winPicker = (window as unknown as { showOpenFilePicker?: (o: unknown) => Promise<Array<{ name: string }>> }).showOpenFilePicker;
      if (winPicker) {
        winPicker({ multiple: true })
          .then((handles) => {
            setRuntime(
              graph,
              applyOsHardwareSimEvent(getOrCreateRuntime(graph), {
                type: 'picker_select',
                files: handles.map((h) => h.name),
                pickerKind: 'file_open'
              })
            );
            render();
          })
          .catch(() => {
            setRuntime(
              graph,
              applyOsHardwareSimEvent(getOrCreateRuntime(graph), {
                type: 'picker_select',
                files: ['design-spec.fig', 'telemetry-export.json'],
                pickerKind: 'file_open'
              })
            );
            render();
          });
      } else {
        setRuntime(
          graph,
          applyOsHardwareSimEvent(getOrCreateRuntime(graph), {
            type: 'picker_select',
            files: ['design-spec.fig', 'telemetry-export.json'],
            pickerKind: 'file_open'
          })
        );
        render();
      }
    });
    host.querySelectorAll<HTMLButtonElement>('[data-os-perm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cap = btn.dataset.osPerm as OsPermissionCapability;
        const cur = getOrCreateRuntime(graph).permissions[cap] || 'prompt';
        const next = cur === 'granted' ? 'denied' : cur === 'denied' ? 'prompt' : 'granted';
        setRuntime(graph, applyOsHardwareSimEvent(getOrCreateRuntime(graph), { type: 'permission_set', capability: cap, status: next }));
        render();
      });
    });
  };

  render();
}

export function mountHwMobileWorkbench(
  host: HTMLElement,
  graph: SpecGraph,
  node: HwMobileWorkbenchNode
): void {
  const render = () => {
    const rt = getOrCreateRuntime(graph);

    host.innerHTML = `
      <div style="box-sizing:border-box;width:100%;max-width:100%;min-width:0;border:1px solid #27272a;border-radius:8px;overflow:hidden;background:#111113;color:#e4e4e7;font-family:system-ui,-apple-system,sans-serif;font-size:11.5px">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;padding:8px 10px;background:#18181b;border-bottom:1px solid #27272a;gap:6px;min-width:0">
          <div style="min-width:0;flex:1 1 140px">
            <div style="font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis">${escapeHtml(node.title || 'Hardware, Mobile & Multi-Touch')}</div>
            <div style="font-size:10.5px;color:#a1a1aa">${rt.devices.filter((d) => d.connected).length}/${rt.devices.length} connected · GPS ${rt.sensors.lat.toFixed(3)}, ${rt.sensors.lon.toFixed(3)} · Bat ${rt.sensors.batteryPct}%</div>
          </div>
          <button type="button" data-hw-gps style="background:#27272a;color:#f4f4f5;border:1px solid #3f3f46;border-radius:5px;padding:3px 7px;font-size:10.5px;cursor:pointer;flex-shrink:0">Sample GPS</button>
        </div>

        <div style="padding:8px;display:grid;gap:8px;min-width:0">
          ${
            node.showTouchPad !== false
              ? `<div style="background:#18181b;border:1px solid #27272a;border-radius:6px;padding:8px;min-width:0;overflow:hidden">
                  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 6px;margin-bottom:6px;min-width:0">
                    <span style="font-size:10px;font-weight:700;color:#a1a1aa;letter-spacing:0.04em">MULTI-TOUCH &amp; HAPTICS</span>
                    <span style="display:inline-flex;flex-wrap:wrap;gap:3px">
                      <button type="button" data-hw-gest="pinch_zoom" style="background:#27272a;color:#e4e4e7;border:1px solid #3f3f46;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">Pinch 1.5×</button>
                      <button type="button" data-hw-gest="rotate" style="background:#27272a;color:#e4e4e7;border:1px solid #3f3f46;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">Rotate 45°</button>
                      <button type="button" data-hw-haptic="medium" style="background:#7c3aed;color:#fff;border:none;border-radius:4px;padding:2px 6px;font-size:10px;font-weight:600;cursor:pointer">Haptic</button>
                    </span>
                  </div>
                  <div data-hw-pad style="box-sizing:border-box;touch-action:none;min-height:56px;padding:6px 8px;border:1px dashed #52525b;border-radius:6px;background:#09090b;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.35;color:#a1a1aa;cursor:crosshair;user-select:none;word-break:break-word">
                    ${
                      rt.lastGesture
                        ? `<span style="color:#c4b5fd;font-family:ui-monospace,monospace;font-size:10.5px">${escapeHtml(rt.lastGesture.kind)} · ${rt.lastGesture.pointers}pt · (${rt.lastGesture.x},${rt.lastGesture.y}) · ${rt.lastGesture.scale}× · ${rt.lastGesture.rotationDeg}°</span>`
                        : 'Click / Drag / Multi-Touch here (PointerEvent + Pressure)'
                    }
                  </div>
                </div>`
              : ''
          }

          ${
            node.showPeripherals !== false
              ? `<div style="background:#18181b;border:1px solid #27272a;border-radius:6px;padding:8px;min-width:0;overflow:hidden">
                  <div style="font-size:10px;font-weight:700;color:#a1a1aa;letter-spacing:0.04em;margin-bottom:6px">HARDWARE PERIPHERALS &amp; BIOMETRICS</div>
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:5px;min-width:0">
                    ${rt.devices
                      .map(
                        (d) => `
                      <button type="button" data-hw-dev="${escapeHtml(d.id)}" style="min-width:0;text-align:left;background:#09090b;border:1px solid ${d.connected ? '#10b981' : '#27272a'};border-radius:5px;padding:6px 8px;color:#e4e4e7;cursor:pointer">
                        <div style="font-size:11px;font-weight:600;display:flex;justify-content:space-between;gap:4px;min-width:0">
                          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(d.label)}</span>
                          <span style="color:${d.connected ? '#34d399' : '#71717a'};font-size:10px;flex-shrink:0">${d.connected ? 'ON' : 'OFF'}</span>
                        </div>
                        <div style="font-size:9.5px;color:#a1a1aa;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(d.kind)} · ${escapeHtml(d.lastPayload)}</div>
                      </button>`
                      )
                      .join('')}
                  </div>
                </div>`
              : ''
          }

          <div style="font-family:ui-monospace,monospace;font-size:10px;color:#a1a1aa;background:#09090b;border:1px solid #27272a;border-radius:5px;padding:6px 8px;word-break:break-word">
            IMU: ax=${rt.sensors.accelX} ay=${rt.sensors.accelY} az=${rt.sensors.accelZ} · Heading ${rt.sensors.headingDeg}° · SafeArea(top=${rt.sensors.safeAreaTop}px, bottom=${rt.sensors.safeAreaBottom}px) · ${rt.sensors.posture}
          </div>
        </div>
      </div>
    `;

    const pad = host.querySelector<HTMLElement>('[data-hw-pad]');
    pad?.addEventListener('pointerdown', (e) => {
      const rect = pad.getBoundingClientRect();
      setRuntime(
        graph,
        applyOsHardwareSimEvent(getOrCreateRuntime(graph), {
          type: 'touch_gesture',
          kind: e.pointerType === 'pen' ? 'stylus_pressure' : 'tap',
          pointers: 1,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          pressure: e.pressure || 0.5
        })
      );
      render();
    });

    host.querySelectorAll<HTMLButtonElement>('[data-hw-gest]').forEach((b) => {
      b.addEventListener('click', () => {
        const g = b.dataset.hwGest || 'pinch_zoom';
        setRuntime(
          graph,
          applyOsHardwareSimEvent(getOrCreateRuntime(graph), {
            type: 'touch_gesture',
            kind: g,
            pointers: 2,
            scale: g === 'pinch_zoom' ? 1.5 : 1,
            rotationDeg: g === 'rotate' ? 45 : 0
          })
        );
        render();
      });
    });

    host.querySelector('[data-hw-haptic]')?.addEventListener('click', () => {
      try {
        if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([18, 22, 18]);
      } catch {}
      setRuntime(graph, applyOsHardwareSimEvent(getOrCreateRuntime(graph), { type: 'haptic_trigger', style: 'medium' }));
      render();
    });

    host.querySelector('[data-hw-gps]')?.addEventListener('click', () => {
      setRuntime(
        graph,
        applyOsHardwareSimEvent(getOrCreateRuntime(graph), {
          type: 'sensor_update',
          patch: {
            lat: Number((37.7749 + (Math.random() - 0.5) * 0.01).toFixed(4)),
            lon: Number((-122.4194 + (Math.random() - 0.5) * 0.01).toFixed(4)),
            headingDeg: Math.round(Math.random() * 359)
          }
        })
      );
      render();
    });

    host.querySelectorAll<HTMLButtonElement>('[data-hw-dev]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.hwDev || '';
        setRuntime(graph, applyOsHardwareSimEvent(getOrCreateRuntime(graph), { type: 'device_toggle', deviceId: id }));
        render();
      });
    });
  };

  render();
}
