#!/usr/bin/env node
/**
 * Captures 3 live 1440x900 Chrome screenshots of the Dual-Mode Microsoft Excel Studio
 * (Live Financial P&L Grid + Formula Bar + Charts, Side-by-Side Graph <-> Excel Split,
 * and OWL 2 Formula KG + 10/10 Lean 4 Proofs) and runs strict live E2E assertions with 0 JS console errors!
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

  // 1. Open 📊 Excel Studio — Live Financial P&L Model + Formula Bar + Embedded SVG Chart + Sheets Inspector
  await evalJs(`(() => {
    document.getElementById('stageExcelBtn')?.click();
  })()`);
  await sleep(500);

  const xlStats = await evalJs(`(() => ({
    stageVisible: !document.getElementById('excelStage')?.hidden,
    gridCells: document.querySelectorAll('#xsGridTable td[data-xl-row]').length,
    sheetTabs: document.querySelectorAll('[data-xl-tab-idx]').length,
    chartSvgs: document.querySelectorAll('#excelStage svg').length,
    proofPillText: document.getElementById('xsProofPillBtn')?.textContent?.trim() || ''
  }))()`);
  await snap('excel-studio-wysiwyg.png');

  // 2. Toggle ◫ Graph ⇄ Excel Split — Live Procedural Formula DAG side-by-side with Spreadsheet!
  await evalJs(`(() => {
    document.getElementById('xsToggleSplitBtn')?.click();
  })()`);
  await sleep(500);
  await evalJs(`(() => {
    document.getElementById('fitViewBtn')?.click();
  })()`);
  await sleep(450);

  const splitStats = await evalJs(`(() => ({
    isExcelSplit: document.querySelector('.center-stage-host')?.classList.contains('is-excel-split') || false,
    canvasVisible: !document.getElementById('canvasViewport')?.hidden,
    excelVisible: !document.getElementById('excelStage')?.hidden,
    graphNodeCards: document.querySelectorAll('#canvasViewport [data-node-id], #canvasViewport .graph-node, #canvasViewport .node').length
  }))()`);
  await snap('excel-studio-graph-split.png');

  // 3. Return to full Excel Studio, open 🕸 OWL tab (Excel Formula KG) + toggle fx formula view, then verify λ Proofs
  await evalJs(`(() => {
    document.getElementById('xsToggleSplitBtn')?.click();
    document.querySelector('[data-xs-tab="ontology"]')?.click();
  })()`);
  await sleep(450);

  const ontoStats = await evalJs(`(() => ({
    tripleRows: document.querySelectorAll('.xs-triple-row').length,
    hasCoreGraphToggle: Boolean(document.querySelector('[data-xl-onto-scope="core_graph"]')),
    hasExportTtl: Boolean(document.getElementById('xsExportTtlBtn'))
  }))()`);
  await snap('excel-studio-ontology-lean4.png');

  // Verify λ Proofs tab renders all 10/10 QED theorems cleanly with 0 sorry!
  await evalJs(`(() => {
    document.querySelector('[data-xs-tab="proofs"]')?.click();
  })()`);
  await sleep(250);
  const proofStats = await evalJs(`(() => ({
    theoremCards: document.querySelectorAll('.xs-theorem-card').length,
    qedBadges: Array.from(document.querySelectorAll('.xs-badge')).filter((e) => e.textContent?.trim() === 'QED').length,
    leanPreviewHasTheorem: (document.querySelector('.xs-lean-preview')?.textContent || '').includes('theorem xl_formula_dag_acyclic'),
    leanPreviewHasSorry: (document.querySelector('.xs-lean-preview')?.textContent || '').includes('sorry')
  }))()`);

  console.log('Excel Studio E2E Summary:', JSON.stringify({ xlStats, splitStats, ontoStats, proofStats, consoleErrors }, null, 2));
  ws.close();

  if (consoleErrors.length > 0) {
    throw new Error(`JS console errors detected: ${consoleErrors.join('; ')}`);
  }
  if (!xlStats.stageVisible || xlStats.gridCells < 40 || xlStats.sheetTabs < 2 || xlStats.chartSvgs < 1) {
    throw new Error(`Excel WYSIWYG assertions failed: ${JSON.stringify(xlStats)}`);
  }
  if (!splitStats.isExcelSplit || !splitStats.canvasVisible || !splitStats.excelVisible || splitStats.graphNodeCards < 8) {
    throw new Error(`Excel Graph Split assertions failed: ${JSON.stringify(splitStats)}`);
  }
  if (ontoStats.tripleRows < 5 || !ontoStats.hasCoreGraphToggle || !ontoStats.hasExportTtl) {
    throw new Error(`Excel Ontology assertions failed: ${JSON.stringify(ontoStats)}`);
  }
  if (proofStats.theoremCards !== 10 || proofStats.qedBadges !== 10 || !proofStats.leanPreviewHasTheorem || proofStats.leanPreviewHasSorry) {
    throw new Error(`Excel Lean 4 Proof assertions failed: ${JSON.stringify(proofStats)}`);
  }
  console.log('✅ All Dual-Mode Microsoft Excel Studio live E2E assertions PASSED with 0 JS console errors!');
}

main().catch((err) => {
  console.error('❌ Excel Studio E2E capture failed:', err);
  process.exit(1);
});
