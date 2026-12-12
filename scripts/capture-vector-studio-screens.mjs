#!/usr/bin/env node
/**
 * Captures 3 live 1440x900 Chrome screenshots of the Dual-Mode Vector Graphics Studio
 * (WYSIWYG Bézier Handles, Side-by-Side Procedural Graph ⇄ Vector Split, and Lean 4 10/10 Proofs)
 * and runs strict live E2E assertions with 0 JS console errors!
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

  // 1. Open ✒ Vector Graphics Studio & activate Direct Selection (A) to showcase G¹ cubic Bézier handles + Inspector
  await evalJs(`(() => {
    document.getElementById('stageVectorBtn')?.click();
    // Collapse right/left Studio outer docks if present so Vector Studio gets full clean breathing room
    document.querySelector('[data-vec-tool="direct_select"]')?.click();
  })()`);
  await sleep(450);

  const wysiwygStats = await evalJs(`(() => ({
    stageVisible: !document.getElementById('vectorStage')?.hidden,
    toolCount: document.querySelectorAll('.vs-tool-btn').length,
    bezierHandles: document.querySelectorAll('#vsOverlaySvg [data-handle-kind]').length,
    bezierAnchors: document.querySelectorAll('#vsOverlaySvg [data-anchor-drag]').length,
    proofPillText: document.getElementById('vsProofPillBtn')?.textContent?.trim() || ''
  }))()`);
  await snap('vector-studio-wysiwyg-bezier.png');

  // 2. Toggle ◫ Graph ⇄ Vector Split Mode — shows live Procedural Node Graph side-by-side with WYSIWYG Artboard!
  await evalJs(`(() => {
    document.getElementById('vsToggleSplitBtn')?.click();
    document.getElementById('vsZoomFitBtn')?.click();
  })()`);
  await sleep(550);
  await evalJs(`(() => {
    document.getElementById('fitViewBtn')?.click();
  })()`);
  await sleep(400);

  const splitStats = await evalJs(`(() => ({
    isVectorSplit: document.querySelector('.center-stage-host')?.classList.contains('is-vector-split') || false,
    canvasVisible: !document.getElementById('canvasViewport')?.hidden,
    vectorVisible: !document.getElementById('vectorStage')?.hidden,
    graphNodeCards: document.querySelectorAll('#canvasViewport [data-node-id], #canvasViewport .graph-node, #canvasViewport .node').length,
    studioVerifyBadge: document.getElementById('statusBadge')?.textContent?.trim() || ''
  }))()`);
  await snap('vector-studio-graph-split.png');

  // 3. Return to full WYSIWYG Vector Studio, switch to UI Icon Pack (shows 4x Linear Array + Live Boolean + Round Corners + G¹ Wave) & open λ Proofs (10/10)!
  await evalJs(`(() => {
    document.getElementById('vsToggleSplitBtn')?.click();
    const sel = document.getElementById('vsTemplateSelect');
    if (sel) {
      sel.value = 'ui_icon_pack';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    document.getElementById('vsZoomFitBtn')?.click();
    document.querySelector('[data-vs-tab="proofs"]')?.click();
  })()`);
  await sleep(450);

  const proofStats = await evalJs(`(() => ({
    theoremCards: document.querySelectorAll('.vs-theorem-card').length,
    qedBadges: Array.from(document.querySelectorAll('.vs-theorem-badge')).filter((e) => e.textContent?.trim() === 'QED').length,
    leanPreviewHasTheorem: (document.querySelector('.vs-lean-preview')?.textContent || '').includes('theorem artboard_dimensions_positive'),
    leanPreviewHasSorry: (document.querySelector('.vs-lean-preview')?.textContent || '').includes('sorry')
  }))()`);
  await snap('vector-studio-lean4-modifiers.png');

  console.log('E2E Verification Summary:', JSON.stringify({ wysiwygStats, splitStats, proofStats, consoleErrors }, null, 2));

  ws.close();

  if (consoleErrors.length > 0) {
    throw new Error(`JS console errors detected: ${consoleErrors.join('; ')}`);
  }
  if (!wysiwygStats.stageVisible || wysiwygStats.toolCount !== 12 || wysiwygStats.bezierHandles < 2) {
    throw new Error(`WYSIWYG assertions failed: ${JSON.stringify(wysiwygStats)}`);
  }
  if (!splitStats.isVectorSplit || !splitStats.canvasVisible || !splitStats.vectorVisible || splitStats.graphNodeCards < 5) {
    throw new Error(`Split assertions failed: ${JSON.stringify(splitStats)}`);
  }
  if (proofStats.theoremCards !== 10 || proofStats.qedBadges !== 10 || !proofStats.leanPreviewHasTheorem || proofStats.leanPreviewHasSorry) {
    throw new Error(`Proof assertions failed: ${JSON.stringify(proofStats)}`);
  }
  console.log('✅ ALL Vector Graphics Studio live E2E assertions PASSED with 0 JS console errors!');
}

main().catch((err) => {
  console.error('❌ Vector Studio E2E failed:', err);
  process.exit(1);
});
