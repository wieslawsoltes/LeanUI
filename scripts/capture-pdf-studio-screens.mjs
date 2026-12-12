#!/usr/bin/env node
/**
 * Captures 3 live 1440x900 Chrome screenshots of the Dual-Mode PDF 1.7 / PDF/A-2b Studio
 * (WYSIWYG Print Page + OCG Layers, Side-by-Side Graph <-> PDF Split, and OWL 2 + Lean 4 Proofs)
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

  // 1. Open 📄 PDF Studio — Multi-Page Print WYSIWYG + 16 Tools + Pages & OCG Layers
  await evalJs(`(() => {
    document.getElementById('stagePdfBtn')?.click();
  })()`);
  await sleep(500);

  const pdfStats = await evalJs(`(() => ({
    stageVisible: !document.getElementById('pdfStage')?.hidden,
    toolCount: document.querySelectorAll('.ps-tool-btn').length,
    svgElements: document.querySelectorAll('#psPaperFrame svg [data-pdf-el]').length,
    proofPillText: document.getElementById('psProofPillBtn')?.textContent?.trim() || ''
  }))()`);
  await snap('pdf-studio-wysiwyg.png');

  // 2. Toggle ◫ Graph ⇄ PDF Split — Live Procedural PDF DAG side-by-side with Print Paper!
  await evalJs(`(() => {
    document.getElementById('psToggleSplitBtn')?.click();
  })()`);
  await sleep(500);
  await evalJs(`(() => {
    document.getElementById('fitViewBtn')?.click();
  })()`);
  await sleep(450);

  const splitStats = await evalJs(`(() => ({
    isPdfSplit: document.querySelector('.center-stage-host')?.classList.contains('is-pdf-split') || false,
    canvasVisible: !document.getElementById('canvasViewport')?.hidden,
    pdfVisible: !document.getElementById('pdfStage')?.hidden,
    graphNodeCards: document.querySelectorAll('#canvasViewport [data-node-id], #canvasViewport .graph-node, #canvasViewport .node').length
  }))()`);
  await snap('pdf-studio-graph-split.png');

  // 3. Return to full PDF Studio, open 🕸 OWL Semantic Ontology tab (and check λ 10/10 Proofs)
  await evalJs(`(() => {
    document.getElementById('psToggleSplitBtn')?.click();
    document.querySelector('[data-ps-tab="ontology"]')?.click();
  })()`);
  await sleep(450);

  const ontoStats = await evalJs(`(() => ({
    tripleRows: document.querySelectorAll('.ps-triple-row').length,
    hasCoreGraphToggle: Boolean(document.querySelector('[data-pdf-onto-scope="core_graph"]')),
    hasExportTtl: Boolean(document.getElementById('psExportTtlBtn'))
  }))()`);
  await snap('pdf-studio-ontology-lean4.png');

  // Verify λ Proofs tab renders all 10/10 QED theorems cleanly with 0 sorry!
  await evalJs(`(() => {
    document.querySelector('[data-ps-tab="proofs"]')?.click();
  })()`);
  await sleep(250);
  const proofStats = await evalJs(`(() => ({
    theoremCards: document.querySelectorAll('.ps-theorem-card').length,
    qedBadges: Array.from(document.querySelectorAll('.ps-badge')).filter((e) => e.textContent?.trim() === 'QED').length,
    leanPreviewHasTheorem: (document.querySelector('.ps-lean-preview')?.textContent || '').includes('theorem pdf_xref_binary_soundness'),
    leanPreviewHasSorry: (document.querySelector('.ps-lean-preview')?.textContent || '').includes('sorry')
  }))()`);

  console.log('PDF Studio E2E Summary:', JSON.stringify({ pdfStats, splitStats, ontoStats, proofStats, consoleErrors }, null, 2));
  ws.close();

  if (consoleErrors.length > 0) {
    throw new Error(`JS console errors detected: ${consoleErrors.join('; ')}`);
  }
  if (!pdfStats.stageVisible || pdfStats.toolCount !== 16 || pdfStats.svgElements < 8) {
    throw new Error(`PDF WYSIWYG assertions failed: ${JSON.stringify(pdfStats)}`);
  }
  if (!splitStats.isPdfSplit || !splitStats.canvasVisible || !splitStats.pdfVisible || splitStats.graphNodeCards < 6) {
    throw new Error(`PDF Split assertions failed: ${JSON.stringify(splitStats)}`);
  }
  if (ontoStats.tripleRows < 5 || !ontoStats.hasCoreGraphToggle || !ontoStats.hasExportTtl) {
    throw new Error(`PDF Ontology assertions failed: ${JSON.stringify(ontoStats)}`);
  }
  if (proofStats.theoremCards !== 10 || proofStats.qedBadges !== 10 || !proofStats.leanPreviewHasTheorem || proofStats.leanPreviewHasSorry) {
    throw new Error(`PDF Proof assertions failed: ${JSON.stringify(proofStats)}`);
  }
  console.log('✅ ALL Dual-Mode PDF Studio live E2E assertions PASSED with 0 JS console errors!');
}

main().catch((err) => {
  console.error('❌ PDF Studio E2E failed:', err);
  process.exit(1);
});
