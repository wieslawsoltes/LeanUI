#!/usr/bin/env node
/**
 * Captures 3 live 1440x900 Chrome screenshots of the Dual-Mode Microsoft Visio (.vsdx) Studio
 * (BPMN Swimlanes + 14 Stencils + Pages/Layers, Side-by-Side Graph <-> Visio Split,
 * and Cloud Architecture + OWL 2 Process KG + 10/10 Lean 4 Proofs)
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

  // 1. Open ❖ Visio Studio — 2-Page BPMN Swimlanes + 14 Stencils + Pages & Layers Inspector
  await evalJs(`(() => {
    document.getElementById('stageVisioBtn')?.click();
  })()`);
  await sleep(550);

  const vsStats = await evalJs(`(() => ({
    stageVisible: !document.getElementById('visioStage')?.hidden,
    stencilCount: document.querySelectorAll('.vs-stencil-btn').length,
    svgShapes: document.querySelectorAll('#vsPageSheet .vs-shape-group').length,
    svgConnectors: document.querySelectorAll('#vsPageSheet .vs-conn-group').length,
    pageTabs: document.querySelectorAll('[data-vs-tab-idx]').length,
    proofPillText: document.getElementById('vsProofPillBtn')?.textContent?.trim() || ''
  }))()`);
  await snap('visio-studio-wysiwyg.png');

  // 2. Toggle ◫ Graph ⇄ Visio Split — Live Procedural Process DAG side-by-side with Visio Canvas!
  await evalJs(`(() => {
    document.getElementById('vsToggleSplitBtn')?.click();
  })()`);
  await sleep(550);
  await evalJs(`(() => {
    document.getElementById('fitViewBtn')?.click();
  })()`);
  await sleep(450);

  const splitStats = await evalJs(`(() => ({
    isVisioSplit: document.querySelector('.center-stage-host')?.classList.contains('is-visio-split') || false,
    canvasVisible: !document.getElementById('canvasViewport')?.hidden,
    visioVisible: !document.getElementById('visioStage')?.hidden,
    graphNodeCards: document.querySelectorAll('#canvasViewport [data-node-id], #canvasViewport .graph-node, #canvasViewport .node').length
  }))()`);
  await snap('visio-studio-graph-split.png');

  // 3. Return to full Visio Studio, switch to Cloud Microservices Architecture & open 🕸 OWL tab
  await evalJs(`(() => {
    document.getElementById('vsToggleSplitBtn')?.click();
    const sel = document.getElementById('vsTemplateSelect');
    if (sel) { sel.value = 'cloud_microservices_arch'; sel.dispatchEvent(new Event('change')); }
    document.querySelector('[data-vs-tab="ontology"]')?.click();
  })()`);
  await sleep(500);

  const ontoStats = await evalJs(`(() => ({
    tripleRows: document.querySelectorAll('.vs-triple-row').length,
    hasCoreGraphToggle: Boolean(document.querySelector('[data-vs-onto-scope="core_graph"]')),
    hasExportTtl: Boolean(document.getElementById('vsExportTtlBtn'))
  }))()`);
  await snap('visio-studio-ontology-lean4.png');

  // Verify λ Proofs tab renders all 10/10 QED theorems cleanly with 0 sorry!
  await evalJs(`(() => {
    document.querySelector('[data-vs-tab="proofs"]')?.click();
  })()`);
  await sleep(300);
  const proofStats = await evalJs(`(() => ({
    theoremCards: document.querySelectorAll('.vs-theorem-card').length,
    qedBadges: Array.from(document.querySelectorAll('.vs-badge')).filter((e) => e.textContent?.trim() === 'QED').length,
    leanPreviewHasTheorem: (document.querySelector('.vs-lean-preview')?.textContent || '').includes('theorem visio_ooxml_vsdx_sound'),
    leanPreviewHasSorry: (document.querySelector('.vs-lean-preview')?.textContent || '').includes('sorry')
  }))()`);

  console.log('Visio Studio E2E Summary:', JSON.stringify({ vsStats, splitStats, ontoStats, proofStats, consoleErrors }, null, 2));
  ws.close();

  if (consoleErrors.length > 0) {
    throw new Error(`JS console errors detected: ${consoleErrors.join('; ')}`);
  }
  if (!vsStats.stageVisible || vsStats.stencilCount !== 14 || vsStats.svgShapes < 10 || vsStats.svgConnectors < 6 || vsStats.pageTabs < 2) {
    throw new Error(`Visio WYSIWYG assertions failed: ${JSON.stringify(vsStats)}`);
  }
  if (!splitStats.isVisioSplit || !splitStats.canvasVisible || !splitStats.visioVisible || splitStats.graphNodeCards < 8) {
    throw new Error(`Visio Graph Split assertions failed: ${JSON.stringify(splitStats)}`);
  }
  if (ontoStats.tripleRows < 5 || !ontoStats.hasCoreGraphToggle || !ontoStats.hasExportTtl) {
    throw new Error(`Visio Ontology assertions failed: ${JSON.stringify(ontoStats)}`);
  }
  if (proofStats.theoremCards !== 10 || proofStats.qedBadges !== 10 || !proofStats.leanPreviewHasTheorem || proofStats.leanPreviewHasSorry) {
    throw new Error(`Visio Lean 4 Proof assertions failed: ${JSON.stringify(proofStats)}`);
  }
  console.log('✅ All Dual-Mode Microsoft Visio (.vsdx) Studio live E2E assertions PASSED with 0 JS console errors!');
}

main().catch((err) => {
  console.error('❌ Visio Studio E2E capture failed:', err);
  process.exit(1);
});
