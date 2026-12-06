/**
 * LeanUI Studio — Interactive Cross-Framework Modern UI Capabilities Live Workbench
 * Renders `ui_framework_workbench` and `ui_virtual_list` directly inside Studio Live Preview,
 * with narrow-dock-safe flex-wrap responsive layout.
 */

import {
  applyFrameworkUxEvent,
  createInitialFrameworkUxRuntime,
  escapeHtml,
  extractFrameworkUxSummary,
  type FrameworkUxRuntimeSnapshot,
  type SpecGraph,
  type UiFrameworkWorkbenchNode,
  type UiVirtualListNode
} from '@leanui/core';

const uxRuntimeByGraph = new Map<string, FrameworkUxRuntimeSnapshot>();

function getOrCreateUxRuntime(graph: SpecGraph): FrameworkUxRuntimeSnapshot {
  const key = `${graph.title || 'graph'}:${graph.nodes.length}`;
  let rt = uxRuntimeByGraph.get(key);
  if (!rt) {
    rt = createInitialFrameworkUxRuntime(graph);
    uxRuntimeByGraph.set(key, rt);
  }
  return rt;
}

function setUxRuntime(graph: SpecGraph, next: FrameworkUxRuntimeSnapshot): void {
  uxRuntimeByGraph.set(`${graph.title || 'graph'}:${graph.nodes.length}`, next);
}

export function mountFrameworkUxWorkbench(
  host: HTMLElement,
  graph: SpecGraph,
  node: UiFrameworkWorkbenchNode
): void {
  const render = () => {
    const rt = getOrCreateUxRuntime(graph);
    const sum = extractFrameworkUxSummary(graph);
    const routes = sum.routes.length ? sum.routes : [{ path: '/', title: 'Dashboard', requiresAuth: false }];

    host.innerHTML = `
      <div dir="${rt.direction}" style="box-sizing:border-box;width:100%;max-width:100%;min-width:0;border:1px solid ${rt.highContrast ? '#facc15' : '#27272a'};border-radius:8px;overflow:hidden;background:#111113;color:#e4e4e7;font-family:system-ui,-apple-system,sans-serif;font-size:11.5px">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;padding:8px 10px;background:#18181b;border-bottom:1px solid #27272a;gap:6px;min-width:0">
          <div style="min-width:0;flex:1 1 140px">
            <div style="font-size:12px;font-weight:700">${escapeHtml(node.title || 'Cross-Framework UX Workbench')}</div>
            <div style="font-size:10.5px;color:#a1a1aa">Route ${escapeHtml(rt.currentRoute)} · ${escapeHtml(rt.locale)} (${rt.direction.toUpperCase()}) · BP ${rt.activeBreakpoint} (${rt.viewportWidthPx}px)</div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:4px">
            <button type="button" data-ux-rtl style="background:#27272a;color:#f4f4f5;border:1px solid #3f3f46;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">${rt.direction === 'rtl' ? 'LTR' : 'RTL'}</button>
            <button type="button" data-ux-toast style="background:#2563eb;color:#fff;border:none;border-radius:4px;padding:2px 7px;font-size:10px;font-weight:600;cursor:pointer">+ Toast</button>
          </div>
        </div>

        <div style="padding:8px;display:grid;gap:8px;min-width:0">
          ${
            node.showRouterLab !== false
              ? `<div style="background:#18181b;border:1px solid #27272a;border-radius:6px;padding:8px;min-width:0">
                  <div style="font-size:10px;font-weight:700;color:#a1a1aa;margin-bottom:5px">ROUTER &amp; DEEP LINKS (STACK: ${rt.backStack.length})</div>
                  <div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center">
                    ${routes
                      .map(
                        (r) =>
                          `<button type="button" data-ux-nav="${escapeHtml(r.path)}" style="background:${rt.currentRoute === r.path ? '#2563eb' : '#27272a'};color:#fff;border:none;border-radius:4px;padding:2px 7px;font-size:10px;cursor:pointer">${escapeHtml(r.path)}${r.requiresAuth ? ' 🔒' : ''}</button>`
                      )
                      .join('')}
                    <button type="button" data-ux-back style="background:#27272a;color:#e4e4e7;border:1px solid #3f3f46;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">← Back</button>
                    <button type="button" data-ux-auth style="background:${rt.authenticated ? '#064e3b' : '#7f1d1d'};color:#fff;border:none;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">${rt.authenticated ? 'Auth: ON' : 'Auth: OFF'}</button>
                  </div>
                </div>`
              : ''
          }

          ${
            node.showMotionLab !== false
              ? `<div style="background:#18181b;border:1px solid #27272a;border-radius:6px;padding:8px;min-width:0">
                  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px;margin-bottom:5px">
                    <span style="font-size:10px;font-weight:700;color:#a1a1aa">SPRING MOTION &amp; TRANSITIONS</span>
                    <span style="display:inline-flex;flex-wrap:wrap;gap:4px">
                      <button type="button" data-ux-spring style="background:#7c3aed;color:#fff;border:none;border-radius:4px;padding:2px 7px;font-size:10px;font-weight:600;cursor:pointer">Trigger Spring</button>
                      <button type="button" data-ux-rm style="background:${rt.reducedMotion ? '#78350f' : '#27272a'};color:#e4e4e7;border:1px solid #3f3f46;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">Reduced: ${rt.reducedMotion ? 'ON' : 'OFF'}</button>
                    </span>
                  </div>
                  <div style="font-family:ui-monospace,monospace;font-size:10px;color:#c4b5fd;word-break:break-word">
                    ${rt.springs.map((s) => `${escapeHtml(s.name)}: val=${s.value} (k=${s.stiffness}, c=${s.damping})`).join(' · ')}
                  </div>
                </div>`
              : ''
          }

          ${
            node.showResponsiveOverlays !== false
              ? `<div style="background:#18181b;border:1px solid #27272a;border-radius:6px;padding:8px;min-width:0">
                  <div style="font-size:10px;font-weight:700;color:#a1a1aa;margin-bottom:5px">RESPONSIVE BREAKPOINTS &amp; ASYNC SUSPENSE</div>
                  <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px">
                    <button type="button" data-ux-vp="390" style="background:${rt.activeBreakpoint === 'compact' ? '#d97706' : '#27272a'};color:#fff;border:none;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">Compact 390px</button>
                    <button type="button" data-ux-vp="768" style="background:${rt.activeBreakpoint === 'medium' ? '#d97706' : '#27272a'};color:#fff;border:none;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">Medium 768px</button>
                    <button type="button" data-ux-vp="1280" style="background:${rt.activeBreakpoint === 'expanded' ? '#d97706' : '#27272a'};color:#fff;border:none;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">Expanded 1280px</button>
                    <button type="button" data-ux-async="loading" style="background:${rt.asyncStatus === 'loading' ? '#0284c7' : '#27272a'};color:#fff;border:none;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">Skeleton</button>
                    <button type="button" data-ux-async="error" style="background:${rt.asyncStatus === 'error' ? '#dc2626' : '#27272a'};color:#fff;border:none;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">Error</button>
                    <button type="button" data-ux-retry style="background:#059669;color:#fff;border:none;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">Retry (${rt.retryAttempts})</button>
                  </div>
                  <div style="font-size:10.5px;color:#93c5fd">NavMode: <strong>${rt.adaptiveNavMode}</strong> · Async: <strong>${rt.asyncStatus}</strong> · Toasts: ${rt.toasts.length}</div>
                </div>`
              : ''
          }

          <div style="font-family:ui-monospace,monospace;font-size:10px;color:#a1a1aa;background:#09090b;border:1px solid #27272a;border-radius:5px;padding:6px 8px;max-height:60px;overflow:auto;word-break:break-word">
            ${rt.eventLog.slice(0, 4).map((l) => `<div>› ${escapeHtml(l)}</div>`).join('')}
          </div>
        </div>
      </div>
    `;

    host.querySelector('[data-ux-rtl]')?.addEventListener('click', () => {
      setUxRuntime(graph, applyFrameworkUxEvent(getOrCreateUxRuntime(graph), { type: 'toggle_rtl' }, graph));
      render();
    });
    host.querySelector('[data-ux-toast]')?.addEventListener('click', () => {
      setUxRuntime(graph, applyFrameworkUxEvent(getOrCreateUxRuntime(graph), { type: 'push_toast', message: 'Toast queued across 26 targets', severity: 'success' }, graph));
      render();
    });
    host.querySelectorAll<HTMLButtonElement>('[data-ux-nav]').forEach((b) => {
      b.addEventListener('click', () => {
        setUxRuntime(graph, applyFrameworkUxEvent(getOrCreateUxRuntime(graph), { type: 'navigate', path: b.dataset.uxNav || '/' }, graph));
        render();
      });
    });
    host.querySelector('[data-ux-back]')?.addEventListener('click', () => {
      setUxRuntime(graph, applyFrameworkUxEvent(getOrCreateUxRuntime(graph), { type: 'navigate_back' }, graph));
      render();
    });
    host.querySelector('[data-ux-auth]')?.addEventListener('click', () => {
      const cur = getOrCreateUxRuntime(graph).authenticated;
      setUxRuntime(graph, applyFrameworkUxEvent(getOrCreateUxRuntime(graph), { type: 'set_auth', authenticated: !cur }, graph));
      render();
    });
    host.querySelector('[data-ux-spring]')?.addEventListener('click', () => {
      setUxRuntime(graph, applyFrameworkUxEvent(getOrCreateUxRuntime(graph), { type: 'spring_trigger' }, graph));
      render();
    });
    host.querySelector('[data-ux-rm]')?.addEventListener('click', () => {
      setUxRuntime(graph, applyFrameworkUxEvent(getOrCreateUxRuntime(graph), { type: 'toggle_reduced_motion' }, graph));
      render();
    });
    host.querySelectorAll<HTMLButtonElement>('[data-ux-vp]').forEach((b) => {
      b.addEventListener('click', () => {
        setUxRuntime(graph, applyFrameworkUxEvent(getOrCreateUxRuntime(graph), { type: 'set_viewport_width', widthPx: Number(b.dataset.uxVp || 1280) }, graph));
        render();
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-ux-async]').forEach((b) => {
      b.addEventListener('click', () => {
        setUxRuntime(graph, applyFrameworkUxEvent(getOrCreateUxRuntime(graph), { type: 'set_async_status', status: (b.dataset.uxAsync as 'loading' | 'error') || 'loading' }, graph));
        render();
      });
    });
    host.querySelector('[data-ux-retry]')?.addEventListener('click', () => {
      setUxRuntime(graph, applyFrameworkUxEvent(getOrCreateUxRuntime(graph), { type: 'retry_async' }, graph));
      render();
    });
  };

  render();
}

export function mountVirtualListView(
  host: HTMLElement,
  graph: SpecGraph,
  node: UiVirtualListNode
): void {
  const render = () => {
    const rt = getOrCreateUxRuntime(graph);
    const r = rt.virtualVisibleRange;
    const rows: string[] = [];
    for (let i = r.start; i <= Math.min(r.end, r.start + 5); i++) {
      rows.push(
        `<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 6px;border-bottom:1px solid #27272a;font-size:10.5px"><span>Row #${i + 1}</span><span style="color:#a1a1aa">${escapeHtml(node.swipeLeftAction)} / ${escapeHtml(node.swipeRightAction)}</span></div>`
      );
    }

    host.innerHTML = `
      <div style="box-sizing:border-box;width:100%;max-width:100%;min-width:0;border:1px solid #27272a;border-radius:8px;overflow:hidden;background:#111113;color:#e4e4e7;font-family:system-ui,-apple-system,sans-serif;font-size:11px">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;padding:7px 10px;background:#18181b;border-bottom:1px solid #27272a;gap:6px">
          <div>
            <div style="font-weight:700">${escapeHtml(node.title || 'Virtualized List')}</div>
            <div style="font-size:10px;color:#a1a1aa">Window [${r.start}..${r.end}] of ${node.itemCount.toLocaleString()} rows · ${node.itemHeightPx}px/row</div>
          </div>
          <div style="display:flex;gap:4px">
            <button type="button" data-vl-jump="0" style="background:#27272a;color:#fff;border:1px solid #3f3f46;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">Top</button>
            <button type="button" data-vl-jump="220000" style="background:#27272a;color:#fff;border:1px solid #3f3f46;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer">Row 5k</button>
          </div>
        </div>
        <div style="padding:4px 8px">${rows.join('')}</div>
      </div>
    `;

    host.querySelectorAll<HTMLButtonElement>('[data-vl-jump]').forEach((b) => {
      b.addEventListener('click', () => {
        setUxRuntime(graph, applyFrameworkUxEvent(getOrCreateUxRuntime(graph), { type: 'virtual_scroll', scrollTopPx: Number(b.dataset.vlJump || 0) }, graph));
        render();
      });
    });
  };

  render();
}
