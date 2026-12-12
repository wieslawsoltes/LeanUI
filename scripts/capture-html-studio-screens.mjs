#!/usr/bin/env node
/**
 * Captures 3 live 1440x900 Chrome screenshots of the Dual-Mode HTML5 & Semantic Web Studio
 * (Sandboxed WYSIWYG + 14 Tools + DOM Tree, Side-by-Side Graph <-> HTML5 Split,
 * and Code | Preview Split + OWL 2 DOM KG + 10/10 Lean 4 Proofs)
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

  // 1. Open 🌐 HTML Studio — Sandboxed WYSIWYG SaaS Landing Page + 14 Tools + DOM Tree
  await evalJs(`(() => {
    document.getElementById('stageHtmlBtn')?.click();
  })()`);
  await sleep(700);

  const htmlStats = await evalJs(`(() => {
    const iframe = document.getElementById('hsPreviewIframe');
    const innerH1 = iframe?.contentDocument?.querySelector('h1')?.textContent?.trim() || '';
    return {
      stageVisible: !document.getElementById('htmlStage')?.hidden,
      toolCount: document.querySelectorAll('.hs-tool-btn').length,
      domTreeRows: document.querySelectorAll('[data-hs-select-node]').length,
      iframeLoaded: innerH1.length > 0,
      innerH1,
      proofPillText: document.getElementById('hsProofPillBtn')?.textContent?.trim() || ''
    };
  })()`);
  await snap('html-studio-wysiwyg.png');

  // 2. Toggle ◫ Graph ⇄ HTML Split — Live Procedural DOM DAG side-by-side with Sandboxed WYSIWYG!
  await evalJs(`(() => {
    document.getElementById('hsToggleSplitBtn')?.click();
  })()`);
  await sleep(600);
  await evalJs(`(() => {
    document.getElementById('fitViewBtn')?.click();
  })()`);
  await sleep(500);

  const splitStats = await evalJs(`(() => ({
    isHtmlSplit: document.querySelector('.center-stage-host')?.classList.contains('is-html-split') || false,
    canvasVisible: !document.getElementById('canvasViewport')?.hidden,
    htmlVisible: !document.getElementById('htmlStage')?.hidden,
    graphNodeCards: document.querySelectorAll('#canvasViewport [data-node-id], #canvasViewport .graph-node, #canvasViewport .node').length
  }))()`);
  await snap('html-studio-graph-split.png');

  // 3. Return to full HTML5 Studio, switch to Code | Preview Split + open 🕸 OWL tab
  await evalJs(`(() => {
    document.getElementById('hsToggleSplitBtn')?.click();
    const sel = document.getElementById('hsViewModeSelect');
    if (sel) { sel.value = 'code_split'; sel.dispatchEvent(new Event('change')); }
    document.querySelector('[data-hs-tab="ontology"]')?.click();
  })()`);
  await sleep(600);

  const ontoStats = await evalJs(`(() => ({
    hasRawCodePane: Boolean(document.getElementById('hsRawHtmlInput')),
    tripleRows: document.querySelectorAll('.hs-triple-row').length,
    hasCoreGraphToggle: Boolean(document.querySelector('[data-hs-onto-scope="core_graph"]')),
    hasExportTtl: Boolean(document.getElementById('hsExportTtlBtn'))
  }))()`);
  await snap('html-studio-ontology-lean4.png');

  // Verify λ Proofs tab renders all 10/10 QED theorems cleanly with 0 sorry!
  await evalJs(`(() => {
    document.querySelector('[data-hs-tab="proofs"]')?.click();
  })()`);
  await sleep(300);
  const proofStats = await evalJs(`(() => ({
    theoremCards: document.querySelectorAll('.hs-theorem-card').length,
    qedBadges: Array.from(document.querySelectorAll('.hs-badge')).filter((e) => e.textContent?.trim() === 'QED').length,
    leanPreviewHasTheorem: (document.querySelector('.hs-lean-preview')?.textContent || '').includes('theorem html_xss_security_clean'),
    leanPreviewHasSorry: (document.querySelector('.hs-lean-preview')?.textContent || '').includes('sorry')
  }))()`);

  console.log('HTML5 Studio E2E Summary:', JSON.stringify({ htmlStats, splitStats, ontoStats, proofStats, consoleErrors }, null, 2));
  ws.close();

  if (consoleErrors.length > 0) {
    throw new Error(`JS console errors detected: ${consoleErrors.join('; ')}`);
  }
  if (!htmlStats.stageVisible || htmlStats.toolCount !== 14 || htmlStats.domTreeRows < 20 || !htmlStats.iframeLoaded) {
    throw new Error(`HTML5 WYSIWYG assertions failed: ${JSON.stringify(htmlStats)}`);
  }
  if (!splitStats.isHtmlSplit || !splitStats.canvasVisible || !splitStats.htmlVisible || splitStats.graphNodeCards < 8) {
    throw new Error(`HTML5 Graph Split assertions failed: ${JSON.stringify(splitStats)}`);
  }
  if (!ontoStats.hasRawCodePane || ontoStats.tripleRows < 5 || !ontoStats.hasCoreGraphToggle || !ontoStats.hasExportTtl) {
    throw new Error(`HTML5 Ontology assertions failed: ${JSON.stringify(ontoStats)}`);
  }
  if (proofStats.theoremCards !== 10 || proofStats.qedBadges !== 10 || !proofStats.leanPreviewHasTheorem || proofStats.leanPreviewHasSorry) {
    throw new Error(`HTML5 Lean 4 Proof assertions failed: ${JSON.stringify(proofStats)}`);
  }
  console.log('✅ All Dual-Mode HTML5 & Semantic Web Studio live E2E assertions PASSED with 0 JS console errors!');
}

main().catch((err) => {
  console.error('❌ HTML5 Studio E2E capture failed:', err);
  process.exit(1);
});
