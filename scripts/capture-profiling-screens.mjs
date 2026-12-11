#!/usr/bin/env node
/**
 * Captures 3 real 1440x900 live Studio screenshots of the JetBrains dotTrace & dotMemory
 * Memory & Performance Profiling Suite into `docs/assets/tutorials/` and asserts end-to-end
 * correctness with 0 JS console errors + 126/126 Rule 12 tutorials.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const repoRoot = resolve(__dirname, '..');
const outDir = join(repoRoot, 'docs', 'assets', 'tutorials');
mkdirSync(outDir, { recursive: true });

const CDP_HTTP = process.env.CDP_URL || 'http://127.0.0.1:9222';
const STUDIO_URL = process.env.STUDIO_URL || 'http://127.0.0.1:4173/';

async function getTargetWsUrl() {
  const res = await fetch(`${CDP_HTTP}/json/list`);
  const list = await res.json();
  const page = list.find((t) => t.type === 'page') || list[0];
  if (!page?.webSocketDebuggerUrl) throw new Error('No Chrome DevTools page found on ' + CDP_HTTP);
  return page.webSocketDebuggerUrl;
}

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.seq = 0;
    this.pending = new Map();
    this.errors = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve: res, reject: rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
        else res(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'JS exception');
      } else if (msg.method === 'Console.messageAdded' && msg.params?.message?.level === 'error') {
        this.errors.push(msg.params.message.text);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((res, rej) => {
      this.pending.set(id, { resolve: res, reject: rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  }
  async screenshot(name) {
    await this.eval(`document.querySelectorAll('.toast, #toastHost > *, .toast-container > *').forEach(el => el.remove())`);
    await new Promise((r) => setTimeout(r, 240));
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(outDir, `${name}.png`), Buffer.from(data, 'base64'));
    console.log(`  ✓ captured docs/assets/tutorials/${name}.png`);
  }
}

async function main() {
  const wsUrl = await getTargetWsUrl();
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });

  const cdp = new CdpClient(ws);
  await cdp.send('Page.enable');
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Runtime.enable');
  await cdp.send('Console.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  await cdp.send('Page.navigate', { url: STUDIO_URL });
  await new Promise((r) => setTimeout(r, 1500));
  await cdp.eval(`localStorage.clear()`);
  await cdp.send('Page.navigate', { url: STUDIO_URL });
  await new Promise((r) => setTimeout(r, 1500));

  const assertions = {};

  // 0. Verify Rule 12 Learning Hub reflects 126/126
  assertions.hub = await cdp.eval(`(() => {
    document.getElementById('tutorialsHubBtn')?.click();
    const dlg = document.getElementById('tutorialHubDialog');
    const out = {
      badge: dlg?.querySelector('.tut-badge.is-ok')?.textContent?.trim(),
      cards: dlg?.querySelectorAll('.tut-card')?.length
    };
    dlg?.close();
    return out;
  })()`);

  // 1. JetBrains dotTrace: Live Recording + 36-Frame Benchmark + Timeline Swimlanes + SVG Flame Graph
  assertions.dotTrace = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openProfilerTab('instruments');
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '410px';
    // Toggle Record Live, trigger a preview interaction to capture REAL live spans, then stop & benchmark
    document.getElementById('dtRecordBtn')?.click();
    document.querySelector('#previewMount button')?.click();
    document.getElementById('dtRecordBtn')?.click();
    document.getElementById('dtBenchmarkBtn')?.click();
    const txt = document.getElementById('profilerPanelBody')?.textContent || '';
    const flameRects = document.querySelectorAll('#dtFlameGraphHost svg rect').length;
    return {
      hasTimeline: txt.includes('Timeline Swimlanes'),
      hasFlameGraph: flameRects >= 5,
      hasFps: txt.includes('FPS'),
      hasSpeedscopeBtn: Boolean(document.getElementById('dtExportSpeedscopeBtn'))
    };
  })()`);
  await cdp.screenshot('prof-dottrace-flamegraph');

  // 2. Live Canvas Performance Heat Overlay with Inline Per-Node ms & KB Badges
  assertions.canvasHeat = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '185px';
    wb.setCanvasHeatMode('perf');
    const badges = document.querySelectorAll('.idew-node-prof-badge').length;
    const hotOrWarm = document.querySelectorAll('.graph-node.perf-hot, .graph-node.perf-warm').length;
    return {
      badgeCount: badges,
      highlightedNodes: hotOrWarm,
      jumpPillActive: Boolean(document.getElementById('idewJumpHeatBtn')?.classList.contains('active'))
    };
  })()`);
  await cdp.screenshot('prof-canvas-heat-overlay');

  // 3. JetBrains dotMemory: Snapshots + New/Survived/Dead Diff + Dominator Tree + Shortest Retention Path + MEM002 Auto-Fix
  assertions.dotMemory = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.setCanvasHeatMode('memory');
    wb.openDotMemory();
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '430px';
    document.getElementById('dmGetSnapBtn')?.click();
    // Apply MEM002 auto-fix so Snapshot Comparison shows real New objects & byte delta!
    document.querySelector('[data-dm-fix]')?.click();
    const txt = document.getElementById('profilerPanelBody')?.textContent || '';
    const memBadges = document.querySelectorAll('.idew-node-prof-badge').length;
    return {
      hasGenBreakdown: txt.includes('GC Heap Generations'),
      hasSnapshotDiff: txt.includes('Snapshot Comparison') && txt.includes('Survived'),
      hasDominatorTree: txt.includes('Dominator Tree'),
      hasRetentionPath: Boolean(document.getElementById('dmRetentionPathBox')?.textContent?.includes('GC Root')),
      memCanvasBadges: memBadges
    };
  })()`);
  await cdp.screenshot('prof-dotmemory-dominators');

  assertions.consoleErrors = cdp.errors;
  console.log('\n=== DOTTRACE & DOTMEMORY PROFILING E2E ASSERTIONS ===');
  console.log(JSON.stringify(assertions, null, 2));
  ws.close();

  if (cdp.errors.length > 0) {
    console.error('FAILED: Console errors:', cdp.errors);
    process.exit(1);
  }
  if (assertions.hub.cards !== 126) {
    console.error('FAILED: Expected 126 tutorial modules in Learning Hub, got', assertions.hub.cards);
    process.exit(1);
  }
  if (!assertions.dotTrace.hasTimeline || !assertions.dotTrace.hasFlameGraph || !assertions.dotTrace.hasSpeedscopeBtn) {
    console.error('FAILED: dotTrace Flame Graph / Timeline check failed');
    process.exit(1);
  }
  if (assertions.canvasHeat.badgeCount < 5 || !assertions.canvasHeat.jumpPillActive) {
    console.error('FAILED: Canvas Performance Heat Overlay check failed');
    process.exit(1);
  }
  if (!assertions.dotMemory.hasSnapshotDiff || !assertions.dotMemory.hasDominatorTree || !assertions.dotMemory.hasRetentionPath) {
    console.error('FAILED: dotMemory Dominator Tree / Retention Path / Snapshot Diff check failed');
    process.exit(1);
  }
  console.log('\nALL DOTTRACE & DOTMEMORY PROFILING LIVE E2E ASSERTIONS PASSED WITH 0 JS ERRORS!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
