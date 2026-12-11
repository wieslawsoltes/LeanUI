#!/usr/bin/env node
/**
 * Captures 4 real 1440x900 live Studio screenshots of the JetBrains Pro IDE Workbench
 * (SSR, Refactor This & Safe Delete, Parameterized Live Templates & Local History, .http Client & Code Cleanup)
 * into `docs/assets/tutorials/` and asserts end-to-end correctness with 0 JS console errors.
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

  // 0. Verify Rule 12 Learning Hub reflects 124/124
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

  // 1. JetBrains Structural Search & Replace (SSR)
  assertions.ssr = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openJetBrainsTab('ssr');
    const txt = document.getElementById('navigatePanelBody')?.textContent || '';
    const hasReplaceBtn = Boolean(document.getElementById('jbSsrReplaceBtn'));
    return {
      hasHeader: txt.includes('Structural Search & Replace'),
      hasReplaceBtn,
      hasMatches: txt.includes('Structural Matches')
    };
  })()`);
  await cdp.screenshot('jb-structural-search');

  // 2. JetBrains Refactor This & Safe Delete Audit
  assertions.refactor = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openJetBrainsTab('refactor');
    const txt = document.getElementById('navigatePanelBody')?.textContent || '';
    return {
      hasSafeDelete: txt.includes('Safe Delete Audit'),
      hasUsages: txt.includes('usages'),
      hasInlineBtn: Boolean(document.getElementById('jbInlineBtn')),
      hasIntroBtn: Boolean(document.getElementById('jbIntroVarBtn'))
    };
  })()`);
  await cdp.screenshot('jb-refactor-safe-delete');

  // 3. JetBrains Parameterized Live Templates & Local History Time Machine
  assertions.templatesHistory = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openJetBrainsTab('templates');
    const tplTxt = document.getElementById('navigatePanelBody')?.textContent || '';
    document.getElementById('jbExpandTplBtn')?.click();
    wb.openJetBrainsTab('history');
    const lblInp = document.getElementById('jbHistLblInp');
    if (lblInp) { lblInp.value = 'Post Health Bound Milestone'; lblInp.dispatchEvent(new Event('input')); }
    document.getElementById('jbAddHistBtn')?.click();
    const histTxt = document.getElementById('navigatePanelBody')?.textContent || '';
    return {
      hasLiveTplPreview: tplTxt.includes('state health : Nat = 0'),
      hasHistoryTimeline: histTxt.includes('Local History Time Machine'),
      hasMilestone: histTxt.includes('Post Health Bound Milestone') && histTxt.includes('+3n')
    };
  })()`);
  await cdp.screenshot('jb-local-history-templates');

  // 4. JetBrains .http Client, Response Assertions, 1-Click DataSource Generator & Code Cleanup
  assertions.httpCleanup = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openJetBrainsHttpClient();
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '390px';
    document.getElementById('jbRunCleanupBtn')?.click();
    document.querySelector('[data-jb-run-http="req_1"]')?.click();
    document.getElementById('jbGenDsFromHttpBtn')?.click();
    const txt = document.getElementById('profilerPanelBody')?.textContent || '';
    const pill = document.getElementById('statusBadge')?.textContent || document.querySelector('.status-pill')?.textContent || '';
    return {
      hasCleanupScore: txt.includes('Quality Score:'),
      hasHttp200: txt.includes('200 OK'),
      hasAssertions: txt.includes('HTTP Status 2xx') && txt.includes('Typed Schema Inferred'),
      hasGenDsBtn: Boolean(document.getElementById('jbGenDsFromHttpBtn'))
    };
  })()`);
  await cdp.screenshot('jb-http-client');

  // 5. Verify JetBrains Double-Shift triggers Search Everywhere / Quick Open
  assertions.doubleShift = await cdp.eval(`(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift', bubbles: true }));
    return new Promise((resolve) => {
      setTimeout(() => {
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift', bubbles: true }));
        const opened = Boolean(document.querySelector('.idew-quickopen-modal'));
        window.__leanuiWorkbench.closeQuickOpen();
        resolve({ opened });
      }, 90);
    });
  })()`);

  assertions.consoleErrors = cdp.errors;
  console.log('\n=== JETBRAINS WORKBENCH E2E ASSERTIONS ===');
  console.log(JSON.stringify(assertions, null, 2));
  ws.close();

  if (cdp.errors.length > 0) {
    console.error('FAILED: Console errors:', cdp.errors);
    process.exit(1);
  }
  if (assertions.hub.cards !== 124) {
    console.error('FAILED: Expected 124 tutorial modules in Learning Hub, got', assertions.hub.cards);
    process.exit(1);
  }
  if (!assertions.ssr.hasHeader || !assertions.ssr.hasReplaceBtn) {
    console.error('FAILED: JetBrains SSR check failed');
    process.exit(1);
  }
  if (!assertions.refactor.hasSafeDelete || !assertions.refactor.hasIntroBtn) {
    console.error('FAILED: JetBrains Refactor / Safe Delete check failed');
    process.exit(1);
  }
  if (!assertions.templatesHistory.hasLiveTplPreview || !assertions.templatesHistory.hasMilestone) {
    console.error('FAILED: JetBrains Live Templates / Local History check failed');
    process.exit(1);
  }
  if (!assertions.httpCleanup.hasCleanupScore || !assertions.httpCleanup.hasHttp200 || !assertions.httpCleanup.hasAssertions) {
    console.error('FAILED: JetBrains .http Client / Code Cleanup check failed');
    process.exit(1);
  }
  if (!assertions.doubleShift.opened) {
    console.error('FAILED: JetBrains Double-Shift Search Everywhere check failed');
    process.exit(1);
  }
  console.log('\nALL JETBRAINS PRO IDE WORKBENCH LIVE E2E ASSERTIONS PASSED WITH 0 JS ERRORS!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
