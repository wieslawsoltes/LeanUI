#!/usr/bin/env node
/**
 * Captures 3 live 1440x900 Chrome screenshots of the Dual-Mode Markdown Studio
 * (WYSIWYG/Source Split + Outline, Side-by-Side Graph <-> Markdown Split, and OWL 2 + Lean 4 Proofs)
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

  // 1. Open 📝 MD Studio — WYSIWYG RFC-042 Document + 14 Tools + Outline & Frontmatter
  await evalJs(`(() => {
    document.getElementById('stageMarkdownBtn')?.click();
  })()`);
  await sleep(500);

  const mdStats = await evalJs(`(() => ({
    stageVisible: !document.getElementById('markdownStage')?.hidden,
    toolCount: document.querySelectorAll('.ms-tool-btn').length,
    renderedBlocks: document.querySelectorAll('#msArticlePreview .md-block').length,
    proofPillText: document.getElementById('msProofPillBtn')?.textContent?.trim() || ''
  }))()`);
  await snap('markdown-studio-wysiwyg.png');

  // 2. Toggle ◫ Graph ⇄ MD Split — Live Procedural Markdown DAG side-by-side with WYSIWYG!
  await evalJs(`(() => {
    document.getElementById('msToggleSplitBtn')?.click();
  })()`);
  await sleep(500);
  await evalJs(`(() => {
    document.getElementById('fitViewBtn')?.click();
  })()`);
  await sleep(450);

  const splitStats = await evalJs(`(() => ({
    isMdSplit: document.querySelector('.center-stage-host')?.classList.contains('is-markdown-split') || false,
    canvasVisible: !document.getElementById('canvasViewport')?.hidden,
    mdVisible: !document.getElementById('markdownStage')?.hidden,
    graphNodeCards: document.querySelectorAll('#canvasViewport [data-node-id], #canvasViewport .graph-node, #canvasViewport .node').length
  }))()`);
  await snap('markdown-studio-graph-split.png');

  // 3. Return to full Markdown Studio, switch to Source | Preview + open 🕸 OWL tab
  await evalJs(`(() => {
    document.getElementById('msToggleSplitBtn')?.click();
    const sel = document.getElementById('msViewModeSelect');
    if (sel) { sel.value = 'source_split'; sel.dispatchEvent(new Event('change')); }
    document.querySelector('[data-ms-tab="ontology"]')?.click();
  })()`);
  await sleep(450);

  const ontoStats = await evalJs(`(() => ({
    hasSourcePane: Boolean(document.getElementById('msRawSourceInput')),
    tripleRows: document.querySelectorAll('.ms-triple-row').length,
    hasCoreGraphToggle: Boolean(document.querySelector('[data-md-onto-scope="core_graph"]')),
    hasExportTtl: Boolean(document.getElementById('msExportTtlBtn'))
  }))()`);
  await snap('markdown-studio-ontology-lean4.png');

  // Verify λ Proofs tab renders all 10/10 QED theorems cleanly with 0 sorry!
  await evalJs(`(() => {
    document.querySelector('[data-ms-tab="proofs"]')?.click();
  })()`);
  await sleep(250);
  const proofStats = await evalJs(`(() => ({
    theoremCards: document.querySelectorAll('.ms-theorem-card').length,
    qedBadges: Array.from(document.querySelectorAll('.ms-badge')).filter((e) => e.textContent?.trim() === 'QED').length,
    leanPreviewHasTheorem: (document.querySelector('.ms-lean-preview')?.textContent || '').includes('theorem md_single_h1_root'),
    leanPreviewHasSorry: (document.querySelector('.ms-lean-preview')?.textContent || '').includes('sorry')
  }))()`);

  console.log('Markdown Studio E2E Summary:', JSON.stringify({ mdStats, splitStats, ontoStats, proofStats, consoleErrors }, null, 2));
  ws.close();

  if (consoleErrors.length > 0) {
    throw new Error(`JS console errors detected: ${consoleErrors.join('; ')}`);
  }
  if (!mdStats.stageVisible || mdStats.toolCount !== 14 || mdStats.renderedBlocks < 10) {
    throw new Error(`Markdown WYSIWYG assertions failed: ${JSON.stringify(mdStats)}`);
  }
  if (!splitStats.isMdSplit || !splitStats.canvasVisible || !splitStats.mdVisible || splitStats.graphNodeCards < 8) {
    throw new Error(`Markdown Split assertions failed: ${JSON.stringify(splitStats)}`);
  }
  if (!ontoStats.hasSourcePane || ontoStats.tripleRows < 5 || !ontoStats.hasCoreGraphToggle || !ontoStats.hasExportTtl) {
    throw new Error(`Markdown Ontology assertions failed: ${JSON.stringify(ontoStats)}`);
  }
  if (proofStats.theoremCards !== 10 || proofStats.qedBadges !== 10 || !proofStats.leanPreviewHasTheorem || proofStats.leanPreviewHasSorry) {
    throw new Error(`Markdown Proof assertions failed: ${JSON.stringify(proofStats)}`);
  }
  console.log('✅ ALL Dual-Mode Markdown Studio live E2E assertions PASSED with 0 JS console errors!');
}

main().catch((err) => {
  console.error('❌ Markdown Studio E2E failed:', err);
  process.exit(1);
});
