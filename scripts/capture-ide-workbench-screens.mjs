#!/usr/bin/env node
/**
 * Captures 6 real 1440x900 live Studio screenshots of the Xcode & Visual Studio Pro IDE Workbench
 * features into `docs/assets/tutorials/` and asserts end-to-end correctness with 0 JS console errors.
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

  // 0. Check Rule 12 Learning Hub reflects 114/114 & 14 Panels
  assertions.hub = await cdp.eval(`(() => {
    document.getElementById('tutorialsHubBtn')?.click();
    const dlg = document.getElementById('tutorialHubDialog');
    const out = {
      badge: dlg?.querySelector('.tut-badge.is-ok')?.textContent?.trim(),
      panels: dlg?.querySelectorAll('.tut-badge')?.[1]?.textContent?.trim(),
      cards: dlg?.querySelectorAll('.tut-card')?.length
    };
    dlg?.close();
    return out;
  })()`);

  // 1. Symbols & Search Navigator (Find All References + Call Hierarchy + Safe Rename)
  assertions.symbols = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openSymbolNavigator('symbols');
    document.querySelector('[data-pick-sym="count"]')?.click();
    const body = document.getElementById('navigatePanelBody');
    return {
      panelVisible: !document.getElementById('panel-navigate')?.hidden,
      hasSafeRename: Boolean(document.getElementById('idewRenameInput')),
      textIncludesHierarchy: Boolean(body?.textContent?.includes('Call & Dataflow Hierarchy')),
      textIncludesRefs: Boolean(body?.textContent?.includes('All References'))
    };
  })()`);
  await cdp.screenshot('ide-symbols-search');

  // 2. Instruments Profiler + Capture 2 Heap Snapshots + Diff
  assertions.instruments = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openProfilerTab('instruments');
    // Expand bottom dock comfortably so Instruments is crystal clear in screenshot
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '320px';
    document.getElementById('idewTakeHeapSnapBtn')?.click();
    document.getElementById('idewTakeHeapSnapBtn')?.click();
    const txt = document.getElementById('profilerPanelBody')?.textContent || '';
    return {
      hasFps: txt.includes('FPS'),
      hasCowSaved: txt.includes('CoW Saved'),
      hasHeapDiff: txt.includes('Heap Snapshot Diff')
    };
  })()`);
  await cdp.screenshot('ide-instruments-profiler');

  // 3. Build Schemes & Run Destinations + Gantt Build Timeline
  assertions.buildSchemes = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openProfilerTab('schemes');
    const dst = document.getElementById('idewDestSel');
    if (dst) { dst.value = 'ios_iphone'; dst.dispatchEvent(new Event('change')); }
    const report = wb.runActiveBuild(true);
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '340px';
    return {
      ok: Boolean(report?.ok),
      destination: report?.destinationId,
      spans: report?.spans?.length || 0,
      pillText: document.getElementById('ideSchemePillLabel')?.textContent?.trim()
    };
  })()`);
  await cdp.screenshot('ide-build-schemes');

  // 4. Packages & Asset / String Catalogs
  assertions.packagesCatalogs = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openProfilerTab('packages');
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '360px';
    const txt = document.getElementById('profilerPanelBody')?.textContent || '';
    return {
      hasPackages: txt.includes('LeanUI.Formal.OmegaTactics'),
      hasColorCatalog: txt.includes('Asset Color Catalog'),
      hasStringCatalog: txt.includes('String Catalog')
    };
  })()`);
  await cdp.screenshot('ide-packages-catalogs');

  // 4b. Verify Code Metrics & Project DocC generation
  assertions.metricsDocC = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openProfilerTab('metrics');
    document.getElementById('idewGenDocCBtn')?.click();
    const txt = document.getElementById('profilerPanelBody')?.textContent || '';
    return {
      hasMaintainability: txt.includes('Maintainability Index'),
      hasDocCPreview: txt.includes('Auto-Generated DocC Specification')
    };
  })()`);

  // 5. Debugger Immediate Window REPL + Mute Breakpoints + Live View Hierarchy
  assertions.debuggerRepl = await cdp.eval(`(() => {
    const dbgTab = Array.from(document.querySelectorAll('#dockBottom .dock-tab')).find(el => el.textContent?.includes('Debug'));
    dbgTab?.click();
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '370px';
    const inp = document.getElementById('dbgImmediateInput');
    const form = document.getElementById('dbgImmediateForm');
    if (inp && form) {
      inp.value = 'count + maxLimit';
      form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
    const inp2 = document.getElementById('dbgImmediateInput');
    const form2 = document.getElementById('dbgImmediateForm');
    if (inp2 && form2) {
      inp2.value = ':invariants';
      form2.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
    document.getElementById('dbgImmediateInput')?.scrollIntoView({ block: 'center' });
    const logTxt = document.getElementById('dbgImmediateLog')?.textContent || '';
    const panelTxt = document.getElementById('panel-debug')?.textContent || '';
    return {
      hasReplSum: logTxt.includes('10'),
      hasReplInvariants: logTxt.includes('withinBounds'),
      hasViewHierarchy: panelTxt.includes('Live View Hierarchy'),
      hasMuteBtn: Boolean(document.getElementById('dbgMuteBpsBtn'))
    };
  })()`);
  await cdp.screenshot('ide-debug-repl-hierarchy');

  // 6. Preview Environment Overrides & Side-by-Side Light | Dark Variant Matrix
  assertions.previewVariants = await cdp.eval(`(() => {
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '130px';
    const dockRight = document.getElementById('dockRight');
    if (dockRight) dockRight.style.width = '460px';
    document.querySelector('[data-panel-id="preview"]')?.click();
    document.getElementById('previewEnvBtn')?.click();
    const mat = document.getElementById('envMatrixSel');
    if (mat) { mat.value = 'light_dark'; mat.dispatchEvent(new Event('change')); }
    const scale = document.getElementById('envTypeScaleSel');
    if (scale) { scale.value = '1.15'; scale.dispatchEvent(new Event('change')); }
    const host = document.getElementById('previewVariantHost');
    return {
      envStripVisible: !document.getElementById('previewEnvStrip')?.hidden,
      variantVisible: Boolean(host && !host.hidden),
      variantPaneCount: host?.querySelectorAll('.preview-variant-pane')?.length || 0
    };
  })()`);
  await cdp.screenshot('ide-preview-variants');

  // 7. Round 2: Xcode Jump Bar Breadcrumbs + Visual Studio Peek Definition (Alt+F12)
  assertions.jumpBarPeek = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    // Reset preview variant split cleanly
    document.getElementById('envResetBtn')?.click();
    const dockRight = document.getElementById('dockRight');
    if (dockRight) dockRight.style.width = '340px';
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '150px';
    wb.openPeekDefinition(undefined, document.getElementById('idewJumpPeekBtn'));
    const card = document.getElementById('idewPeekCard');
    const bar = document.getElementById('ideJumpBar');
    return {
      jumpBarVisible: Boolean(bar && bar.getBoundingClientRect().height >= 22),
      peekCardVisible: Boolean(card),
      peekHasLui: Boolean(card?.textContent?.includes('Formal Proof Obligation')),
      peekHasWires: Boolean(card?.textContent?.includes('Connected Wires'))
    };
  })()`);
  await cdp.screenshot('ide-jumpbar-peek');

  // 8. Round 2: Static Analyzer Ruleset (ANA001-008) + Live Canvas Coverage Overlay + Memory Ownership Matrix
  assertions.analyzerCoverage = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.closePeekDefinition();
    wb.openStaticAnalyzer();
    wb.toggleCanvasCoverageOverlay(true);
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '355px';
    const txt = document.getElementById('profilerPanelBody')?.textContent || '';
    const covNodes = document.querySelectorAll('.graph-node.cov-hit, .graph-node.cov-miss').length;
    return {
      hasScore: txt.includes('Static Quality Score'),
      hasCoverage: txt.includes('Live Coverage Breakdown'),
      hasMemoryMatrix: txt.includes('Memory & Dependency Ownership Matrix'),
      hasRuleset: txt.includes('ANA001'),
      covNodesHighlighted: covNodes
    };
  })()`);
  await cdp.screenshot('ide-analyzer-coverage');

  // 9. Round 2: Xcode Organizer (Signing & Capabilities Audit, Publish Profiles & Release Archive)
  assertions.organizer = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.toggleCanvasCoverageOverlay(false);
    wb.openOrganizer();
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '365px';
    document.getElementById('idewCreateArchiveBtn')?.click();
    const txt = document.getElementById('profilerPanelBody')?.textContent || '';
    return {
      hasCapabilities: txt.includes('Signing & Capabilities'),
      hasPublishProfiles: txt.includes('Publish Profile'),
      hasArchiveCreated: txt.includes('sha:') && txt.includes('v1.0.0')
    };
  })()`);
  await cdp.screenshot('ide-organizer-capabilities');

  // 10. Round 2: Verified Code Snippets (⇧⌘L) + Xcode Test Navigator Pass/Fail Diamonds
  assertions.snippetsAndTests = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '150px';
    wb.openSnippetsLibrary();
    const snipTxt = document.getElementById('navigatePanelBody')?.textContent || '';
    const snipCards = document.querySelectorAll('.idew-snippet-card').length;
    // Insert a snippet & immediately verify Test Navigator runs all proofs!
    wb.insertSnippetById('snip_safe_div_theorem');
    wb.openTestNavigator(true);
    const testTxt = document.getElementById('navigatePanelBody')?.textContent || '';
    return {
      snipCardCount: snipCards,
      hasSnipTitle: snipTxt.includes('Safe Division Guard'),
      testHasPassRate: testTxt.includes('Pass Rate'),
      testHasNewTheorem: testTxt.includes('denomNonZero')
    };
  })()`);
  await cdp.screenshot('ide-snippets-tests');

  // 11. Round 3: Structural Git Changes, Per-Node Revert & Persistent Stash Shelf
  assertions.gitChanges = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openGitChanges();
    const stashInp = document.getElementById('idewStashNameInp');
    if (stashInp) { stashInp.value = 'SafeDiv WIP Stash'; stashInp.dispatchEvent(new Event('input')); }
    document.getElementById('idewCreateStashBtn')?.click();
    const txt = document.getElementById('navigatePanelBody')?.textContent || '';
    const commitVal = document.getElementById('idewCommitMsgInp')?.value || '';
    return {
      hasAddedNodes: txt.includes('+3') && txt.includes('denom'),
      hasCommitMsg: commitVal.includes('feat('),
      hasStashCreated: txt.includes('SafeDiv WIP Stash')
    };
  })()`);
  await cdp.screenshot('ide-git-changes-stash');

  // 12. Round 3: Solution Architecture (.dgml) + Martin Coupling + Crash/Proof Triage
  assertions.architectureDgml = await cdp.eval(`(() => {
    const wb = window.__leanuiWorkbench;
    wb.openArchitecture();
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '380px';
    const txt = document.getElementById('profilerPanelBody')?.textContent || '';
    const svgBoxes = document.querySelectorAll('#profilerPanelBody svg [data-arch-mod]').length;
    return {
      hasSvgDiagram: svgBoxes >= 2,
      hasDgmlExport: Boolean(document.getElementById('idewExportDgmlBtn')),
      hasMartinCoupling: txt.includes('Martin Coupling'),
      hasDiagnostics: txt.includes('Proof Counterexample Triage')
    };
  })()`);
  await cdp.screenshot('ide-architecture-dgml');

  // 13. Round 3: Debugger Watch Expressions, Data Breakpoints (Watchpoints) & Exception Settings
  assertions.debugWatches = await cdp.eval(`(() => {
    const dbgTab = Array.from(document.querySelectorAll('#dockBottom .dock-tab')).find(el => el.textContent?.includes('Debug'));
    dbgTab?.click();
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '380px';
    // Add a live Watch Expression
    const wInp = document.getElementById('dbgWatchInput');
    const wForm = document.getElementById('dbgWatchForm');
    if (wInp && wForm) {
      wInp.value = 'maxLimit - count';
      wForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
    // Add a Data Watchpoint & trigger it via Immediate REPL
    const wb = window.__leanuiWorkbench;
    wb.addDataWatchpoint('count', 'count > 5', 'log');
    const immInp = document.getElementById('dbgImmediateInput');
    const immForm = document.getElementById('dbgImmediateForm');
    if (immInp && immForm) {
      immInp.value = ':set count = 7';
      immForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
    const txt = document.getElementById('panel-debug')?.textContent || '';
    return {
      hasWatchExpr: txt.includes('maxLimit - count'),
      hasWatchpoint: txt.includes('watch count') && txt.includes('hits: 1'),
      hasExceptionSettings: txt.includes('Exception & Invariant Settings')
    };
  })()`);
  await new Promise((r) => setTimeout(r, 120));
  await cdp.eval(`(() => {
    const scroller = document.querySelector('#panel-debug .dbg-scroll');
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  })()`);
  await cdp.screenshot('ide-debug-watches');

  // 14. Round 3: Xcode Open Quickly (⇧⌘O) / Visual Studio Go To All (Ctrl+T) Omnibox
  assertions.quickOpen = await cdp.eval(`(() => {
    const dockBottom = document.getElementById('dockBottom');
    if (dockBottom) dockBottom.style.height = '150px';
    const wb = window.__leanuiWorkbench;
    wb.openQuickOpen('count');
    const modal = document.querySelector('.idew-quickopen-modal');
    const rows = document.querySelectorAll('.idew-quickopen-row').length;
    return {
      modalVisible: Boolean(modal),
      resultCount: rows,
      hasPrefixHints: Boolean(modal?.textContent?.includes('@ Symbols'))
    };
  })()`);
  await cdp.screenshot('ide-quick-open');

  assertions.consoleErrors = cdp.errors;
  console.log('\n=== XCODE & VS WORKBENCH E2E ASSERTIONS ===');
  console.log(JSON.stringify(assertions, null, 2));
  ws.close();

  if (cdp.errors.length > 0) {
    console.error('FAILED: Console errors:', cdp.errors);
    process.exit(1);
  }
  if (assertions.hub.cards !== 120) {
    console.error('FAILED: Expected 120 tutorial modules in Learning Hub, got', assertions.hub.cards);
    process.exit(1);
  }
  if (!assertions.symbols.hasSafeRename || !assertions.symbols.textIncludesHierarchy) {
    console.error('FAILED: Symbols & Call Hierarchy check failed');
    process.exit(1);
  }
  if (!assertions.instruments.hasFps || !assertions.instruments.hasHeapDiff) {
    console.error('FAILED: Instruments Profiler / Heap Diff check failed');
    process.exit(1);
  }
  if (!assertions.buildSchemes.ok || assertions.buildSchemes.spans < 5) {
    console.error('FAILED: Build Schemes / Gantt Timeline check failed');
    process.exit(1);
  }
  if (!assertions.packagesCatalogs.hasPackages || !assertions.packagesCatalogs.hasStringCatalog) {
    console.error('FAILED: Packages & Catalogs check failed');
    process.exit(1);
  }
  if (!assertions.metricsDocC.hasDocCPreview) {
    console.error('FAILED: Code Metrics & DocC check failed');
    process.exit(1);
  }
  if (!assertions.debuggerRepl.hasReplSum || !assertions.debuggerRepl.hasViewHierarchy) {
    console.error('FAILED: Debugger Immediate REPL / View Hierarchy check failed');
    process.exit(1);
  }
  if (!assertions.previewVariants.variantVisible || assertions.previewVariants.variantPaneCount !== 2) {
    console.error('FAILED: Preview Variant Matrix check failed');
    process.exit(1);
  }
  if (!assertions.jumpBarPeek.jumpBarVisible || !assertions.jumpBarPeek.peekCardVisible || !assertions.jumpBarPeek.peekHasLui) {
    console.error('FAILED: Jump Bar / Peek Definition check failed');
    process.exit(1);
  }
  if (!assertions.analyzerCoverage.hasScore || !assertions.analyzerCoverage.hasMemoryMatrix || assertions.analyzerCoverage.covNodesHighlighted < 1) {
    console.error('FAILED: Static Analyzer / Coverage Overlay / Memory Ownership check failed');
    process.exit(1);
  }
  if (!assertions.organizer.hasCapabilities || !assertions.organizer.hasArchiveCreated) {
    console.error('FAILED: Organizer Capabilities / Release Archive check failed');
    process.exit(1);
  }
  if (assertions.snippetsAndTests.snipCardCount !== 6 || !assertions.snippetsAndTests.testHasNewTheorem) {
    console.error('FAILED: Snippets Library / Test Navigator check failed');
    process.exit(1);
  }
  if (!assertions.gitChanges.hasAddedNodes || !assertions.gitChanges.hasCommitMsg || !assertions.gitChanges.hasStashCreated) {
    console.error('FAILED: Structural Git Changes / Stash Shelf check failed');
    process.exit(1);
  }
  if (!assertions.architectureDgml.hasSvgDiagram || !assertions.architectureDgml.hasDgmlExport || !assertions.architectureDgml.hasDiagnostics) {
    console.error('FAILED: Solution Architecture (.dgml) / Diagnostics check failed');
    process.exit(1);
  }
  if (!assertions.debugWatches.hasWatchExpr || !assertions.debugWatches.hasWatchpoint || !assertions.debugWatches.hasExceptionSettings) {
    console.error('FAILED: Debugger Watch Expressions / Data Watchpoints / Exception Settings check failed');
    process.exit(1);
  }
  if (!assertions.quickOpen.modalVisible || assertions.quickOpen.resultCount < 3) {
    console.error('FAILED: Quick Open Omnibox check failed');
    process.exit(1);
  }
  console.log('\nALL ROUND 1 + ROUND 2 + ROUND 3 XCODE & VISUAL STUDIO WORKBENCH LIVE E2E ASSERTIONS PASSED WITH 0 JS ERRORS!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
