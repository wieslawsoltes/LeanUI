#!/usr/bin/env node
/**
 * Captures 3 live 1440x900 Chrome screenshots of the 2D/3D AutoCAD & Semantic Ontology Studio
 * (Shaded 3D Bracket WYSIWYG, Side-by-Side Graph ⇄ 3D CAD Split, and OWL 2 / SHACL + Lean 4 Proofs)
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

  // 1. Open 📐 CAD Studio — Shaded 3D CNC Bracket + 16 AutoCAD Tools + Layers + Command Line
  await evalJs(`(() => {
    document.getElementById('stageCadBtn')?.click();
  })()`);
  await sleep(500);

  const cadStats = await evalJs(`(() => ({
    stageVisible: !document.getElementById('cadStage')?.hidden,
    toolCount: document.querySelectorAll('.cs-tool-btn').length,
    svgPolygons: document.querySelectorAll('#csViewportHost svg polygon').length,
    proofPillText: document.getElementById('csProofPillBtn')?.textContent?.trim() || ''
  }))()`);
  await snap('cad-studio-3d-wysiwyg.png');

  // 2. Toggle ◫ Graph ⇄ CAD Split — Live Procedural CAD DAG side-by-side with 3D Viewport!
  await evalJs(`(() => {
    document.getElementById('csToggleSplitBtn')?.click();
    document.getElementById('csZoomFitBtn')?.click();
  })()`);
  await sleep(500);
  await evalJs(`(() => {
    document.getElementById('fitViewBtn')?.click();
  })()`);
  await sleep(450);

  const splitStats = await evalJs(`(() => ({
    isCadSplit: document.querySelector('.center-stage-host')?.classList.contains('is-cad-split') || false,
    canvasVisible: !document.getElementById('canvasViewport')?.hidden,
    cadVisible: !document.getElementById('cadStage')?.hidden,
    graphNodeCards: document.querySelectorAll('#canvasViewport [data-node-id], #canvasViewport .graph-node, #canvasViewport .node').length
  }))()`);
  await snap('cad-studio-graph-split.png');

  // 3. Return to full CAD Studio, open 🕸 OWL Semantic Ontology tab (and check λ Proofs count)
  await evalJs(`(() => {
    document.getElementById('csToggleSplitBtn')?.click();
    document.getElementById('csZoomFitBtn')?.click();
    document.querySelector('[data-cs-tab="ontology"]')?.click();
  })()`);
  await sleep(450);

  const ontoStats = await evalJs(`(() => ({
    tripleRows: document.querySelectorAll('.cs-triple-row').length,
    hasCoreGraphToggle: Boolean(document.querySelector('[data-onto-scope="core_graph"]')),
    hasExportTtl: Boolean(document.getElementById('csExportTtlBtn'))
  }))()`);
  await snap('cad-studio-ontology-lean4.png');

  // Also verify λ Proofs tab renders all 10 QED theorems cleanly with 0 sorry!
  await evalJs(`(() => {
    document.querySelector('[data-cs-tab="proofs"]')?.click();
  })()`);
  await sleep(250);
  const proofStats = await evalJs(`(() => ({
    theoremCards: document.querySelectorAll('.cs-theorem-card').length,
    qedBadges: Array.from(document.querySelectorAll('.cs-badge')).filter((e) => e.textContent?.trim() === 'QED').length,
    leanPreviewHasTheorem: (document.querySelector('.cs-lean-preview')?.textContent || '').includes('theorem cad_layer_table_nonempty'),
    leanPreviewHasSorry: (document.querySelector('.cs-lean-preview')?.textContent || '').includes('sorry')
  }))()`);

  console.log('CAD + Ontology E2E Summary:', JSON.stringify({ cadStats, splitStats, ontoStats, proofStats, consoleErrors }, null, 2));
  ws.close();

  if (consoleErrors.length > 0) {
    throw new Error(`JS console errors detected: ${consoleErrors.join('; ')}`);
  }
  if (!cadStats.stageVisible || cadStats.toolCount !== 16 || cadStats.svgPolygons < 12) {
    throw new Error(`CAD WYSIWYG assertions failed: ${JSON.stringify(cadStats)}`);
  }
  if (!splitStats.isCadSplit || !splitStats.canvasVisible || !splitStats.cadVisible || splitStats.graphNodeCards < 6) {
    throw new Error(`CAD Split assertions failed: ${JSON.stringify(splitStats)}`);
  }
  if (ontoStats.tripleRows < 5 || !ontoStats.hasCoreGraphToggle || !ontoStats.hasExportTtl) {
    throw new Error(`Ontology assertions failed: ${JSON.stringify(ontoStats)}`);
  }
  if (proofStats.theoremCards !== 10 || proofStats.qedBadges !== 10 || !proofStats.leanPreviewHasTheorem || proofStats.leanPreviewHasSorry) {
    throw new Error(`Proof assertions failed: ${JSON.stringify(proofStats)}`);
  }
  console.log('✅ ALL 2D/3D CAD & Semantic Ontology live E2E assertions PASSED with 0 JS console errors!');
}

main().catch((err) => {
  console.error('❌ CAD + Ontology E2E failed:', err);
  process.exit(1);
});
