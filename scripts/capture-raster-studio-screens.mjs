#!/usr/bin/env node
/**
 * Captures 3 live 1440x900 Chrome screenshots of the Dual-Mode Raster Graphics Studio
 * (WYSIWYG Pixel Canvas + RGB Histogram, Side-by-Side Procedural Graph ⇄ Raster Split,
 * and Lean 4 10/10 Proofs + Alpine Sunset Grade) and runs strict E2E assertions with 0 JS errors!
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const CDP_HTTP = 'http://127.0.0.1:9222/json';
const APP_URL = `http://127.0.0.1:4173/?preset=counter&fresh=${Date.now()}`;
const OUT_DIR = resolve('docs/assets/tutorials');
mkdirSync(OUT_DIR, { recursive: true });

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const targets = await (await fetch(CDP_HTTP)).json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  if (!pageTarget?.webSocketDebuggerUrl) {
    throw new Error('No Chrome DevTools page target found on :9222');
  }

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });

  let nextId = 1;
  const pending = new Map();
  const consoleErrors = [];

  ws.onmessage = (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve: res, reject: rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message));
      else res(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params?.exceptionDetails?.text || 'Runtime exception');
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      consoleErrors.push((msg.params.args || []).map((a) => a.value || a.description || '').join(' '));
    }
  };

  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const id = nextId++;
      pending.set(id, { resolve: res, reject: rej });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(`Eval error: ${r.exceptionDetails.text}`);
    return r.result?.value;
  };

  const snap = async (filename) => {
    const res = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(resolve(OUT_DIR, filename), Buffer.from(res.data, 'base64'));
    console.log(`  ✓ captured docs/assets/tutorials/${filename}`);
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false
  });

  await send('Page.navigate', { url: APP_URL });
  await sleep(2400);

  // 1. Open 🎨 Raster Graphics Studio — Studio Lighting Composite + Live RGB Histogram + 14 Tools
  await evalJs(`(() => {
    document.getElementById('stageRasterBtn')?.click();
  })()`);
  await sleep(550);

  const wysiwygStats = await evalJs(`(() => ({
    stageVisible: !document.getElementById('rasterStage')?.hidden,
    toolCount: document.querySelectorAll('.rs-tool-btn').length,
    layerRows: document.querySelectorAll('.rs-layer-row').length,
    hasHistogramSvg: Boolean(document.querySelector('.rs-histogram-box svg')),
    canvasDims: [
      document.getElementById('rsPixelCanvas')?.width || 0,
      document.getElementById('rsPixelCanvas')?.height || 0
    ],
    proofPillText: document.getElementById('rsProofPillBtn')?.textContent?.trim() || ''
  }))()`);
  await snap('raster-studio-wysiwyg-brush.png');

  // 2. Toggle ◫ Graph ⇄ Raster Split — Procedural Layer & Smart Filter DAG side-by-side with WYSIWYG Pixel Canvas!
  await evalJs(`(() => {
    document.getElementById('rsToggleSplitBtn')?.click();
    document.getElementById('rsZoomFitBtn')?.click();
  })()`);
  await sleep(550);
  await evalJs(`(() => {
    document.getElementById('fitViewBtn')?.click();
  })()`);
  await sleep(450);

  const splitStats = await evalJs(`(() => ({
    isRasterSplit: document.querySelector('.center-stage-host')?.classList.contains('is-raster-split') || false,
    canvasVisible: !document.getElementById('canvasViewport')?.hidden,
    rasterVisible: !document.getElementById('rasterStage')?.hidden,
    graphNodeCards: document.querySelectorAll('#canvasViewport [data-node-id], #canvasViewport .graph-node, #canvasViewport .node').length
  }))()`);
  await snap('raster-studio-graph-split.png');

  // 3. Return to full WYSIWYG Raster Studio, load Alpine Sunset Color Grade & open λ Proofs (10/10)!
  await evalJs(`(() => {
    document.getElementById('rsToggleSplitBtn')?.click();
    const sel = document.getElementById('rsTemplateSelect');
    if (sel) {
      sel.value = 'sunset_landscape_grade';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    document.getElementById('rsZoomFitBtn')?.click();
    document.querySelector('[data-rs-tab="proofs"]')?.click();
  })()`);
  await sleep(550);

  const proofStats = await evalJs(`(() => ({
    theoremCards: document.querySelectorAll('.rs-theorem-card').length,
    qedBadges: Array.from(document.querySelectorAll('.rs-theorem-badge')).filter((e) => e.textContent?.trim() === 'QED').length,
    leanPreviewHasTheorem: (document.querySelector('.rs-lean-preview')?.textContent || '').includes('theorem canvas_dimensions_positive'),
    leanPreviewHasSorry: (document.querySelector('.rs-lean-preview')?.textContent || '').includes('sorry')
  }))()`);
  await snap('raster-studio-lean4-filters.png');

  console.log('Raster E2E Summary:', JSON.stringify({ wysiwygStats, splitStats, proofStats, consoleErrors }, null, 2));
  ws.close();

  if (consoleErrors.length > 0) {
    throw new Error(`JS console errors detected: ${consoleErrors.join('; ')}`);
  }
  if (!wysiwygStats.stageVisible || wysiwygStats.toolCount !== 14 || wysiwygStats.layerRows < 4 || !wysiwygStats.hasHistogramSvg) {
    throw new Error(`WYSIWYG assertions failed: ${JSON.stringify(wysiwygStats)}`);
  }
  if (!splitStats.isRasterSplit || !splitStats.canvasVisible || !splitStats.rasterVisible || splitStats.graphNodeCards < 5) {
    throw new Error(`Split assertions failed: ${JSON.stringify(splitStats)}`);
  }
  if (proofStats.theoremCards !== 10 || proofStats.qedBadges !== 10 || !proofStats.leanPreviewHasTheorem || proofStats.leanPreviewHasSorry) {
    throw new Error(`Proof assertions failed: ${JSON.stringify(proofStats)}`);
  }
  console.log('✅ ALL Raster Graphics Studio live E2E assertions PASSED with 0 JS console errors!');
}

main().catch((err) => {
  console.error('❌ Raster Studio E2E failed:', err);
  process.exit(1);
});
