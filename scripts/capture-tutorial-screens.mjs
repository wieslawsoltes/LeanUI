#!/usr/bin/env node
/**
 * Captures real 1440x900 live Studio PNG screenshots into `docs/assets/tutorials/`
 * for the Documentation Portal's "Visual Tutorials & From-Scratch Labs (110)" section,
 * AND runs end-to-end assertions across Sandbox Mode, Live Workspace Assist Mode,
 * From-Scratch progressive building, Compact Showcase Mini-Player, and Sample Gallery Build Tours.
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
  const page = list.find((t) => t.type === 'page' && t.url.startsWith('http://127.0.0.1:4173')) || list.find((t) => t.type === 'page');
  if (!page?.webSocketDebuggerUrl) throw new Error('No Chrome DevTools page target found on ' + CDP_HTTP);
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
        const desc = msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'JS exception';
        this.errors.push(desc);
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
    await new Promise((r) => setTimeout(r, 260));
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    const file = join(outDir, `${name}.png`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    console.log(`  ✓ captured docs/assets/tutorials/${name}.png`);
    return file;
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

  // Clear localStorage for clean repeatable demo state, then reload
  await cdp.eval(`(() => { localStorage.clear(); return true; })()`);
  await cdp.send('Page.navigate', { url: STUDIO_URL });
  await new Promise((r) => setTimeout(r, 1500));

  const assertions = {};

  // 1. Learning Hub Overview
  assertions.hub = await cdp.eval(`(() => {
    document.getElementById('tutorialsHubBtn')?.click();
    const dlg = document.getElementById('tutorialHubDialog');
    return {
      open: Boolean(dlg?.open),
      badge: dlg?.querySelector('.tut-badge.is-ok')?.textContent?.trim(),
      cardCount: dlg?.querySelectorAll('.tut-card')?.length
    };
  })()`);
  await cdp.screenshot('hub-overview');
  await cdp.eval(`document.getElementById('tutorialHubDialog')?.close()`);

  // 2. From-Scratch Workshop 1 (Counter): Blank (0) -> State -> Logic -> Invariants -> Complete -> .lui Split + Sandbox Restore!
  const beforeNodes = await cdp.eval(`document.querySelectorAll('.graph-node').length`);
  const beforeTitle = await cdp.eval(`document.getElementById('appTitleInput')?.value || ''`);

  const stepCounts = [];
  const stepShots = [
    [0, 'scratch-counter-step1-blank'],
    [1, 'scratch-counter-step2-state'],
    [2, 'scratch-counter-step3-logic'],
    [3, 'scratch-counter-step4-invariants'],
    [4, 'scratch-counter-step5-complete'],
    [6, 'scratch-counter-step6-lui-split']
  ];

  await cdp.eval(`(async () => {
    const tut = window.__leanuiTutorials;
    tut.setWorkspaceMode('sandbox');
    await tut.startGuidedTutorial('scratch_verified_counter_app', 0);
  })()`);
  await new Promise((r) => setTimeout(r, 380));

  for (let i = 0; i < stepShots.length; i++) {
    const [idx, name] = stepShots[i];
    if (i > 0) {
      await cdp.eval(`(async () => { await window.__leanuiTutorials.startGuidedTutorial('scratch_verified_counter_app', ${idx}); })()`);
      await new Promise((r) => setTimeout(r, 420));
    }
    const info = await cdp.eval(`(() => {
      const card = document.getElementById('leanuiTutorialCard');
      return {
        step: ${idx + 1},
        nodes: document.querySelectorAll('.graph-node').length,
        whw: card?.querySelectorAll('.tut-whw-row')?.length || 0,
        title: card?.querySelector('.tut-coach-title')?.textContent?.trim(),
        sandboxChip: !document.getElementById('leanuiSandboxChip')?.hidden
      };
    })()`);
    stepCounts.push(info);
    await cdp.screenshot(name);
  }

  // Exit tutorial -> assert Sandbox auto-restored the user's real live workspace!
  await cdp.eval(`(async () => { await window.__leanuiTutorials.stopGuidedTutorial(); })()`);
  await new Promise((r) => setTimeout(r, 420));
  const afterRestore = await cdp.eval(`({
    nodes: document.querySelectorAll('.graph-node').length,
    title: document.getElementById('appTitleInput')?.value || '',
    sandboxChipHidden: Boolean(!document.getElementById('leanuiSandboxChip') || document.getElementById('leanuiSandboxChip')?.hidden)
  })`);
  assertions.sandboxFlow = { beforeTitle, beforeNodes, stepCounts, afterRestore };

  // 3. Live Workspace Assist Mode (non-destructive on user's current app + green "In Your App" hint!)
  assertions.liveAssist = await cdp.eval(`(async () => {
    const tut = window.__leanuiTutorials;
    const preNodes = document.querySelectorAll('.graph-node').length;
    tut.setWorkspaceMode('live');
    await tut.startGuidedTutorial('scratch_verified_counter_app', 0);
    await new Promise(r => setTimeout(r, 350));
    const card = document.getElementById('leanuiTutorialCard');
    return {
      preNodes,
      postNodes: document.querySelectorAll('.graph-node').length,
      preserved: document.querySelectorAll('.graph-node').length === preNodes,
      modePill: card?.querySelector('.tut-coach-mode-pill')?.textContent?.trim(),
      hasLiveHint: Boolean(card?.querySelector('.tut-coach-live-hint')?.textContent?.includes('In Your App'))
    };
  })()`);
  await cdp.screenshot('mode-live-assist');
  await cdp.eval(`(async () => { await window.__leanuiTutorials.stopGuidedTutorial(); window.__leanuiTutorials.setWorkspaceMode('sandbox'); })()`);
  await new Promise((r) => setTimeout(r, 250));

  // 4. Ultra-Compact Automated Showcase Mini-Player + Minimize Check
  assertions.miniPlayer = await cdp.eval(`(async () => {
    const tut = window.__leanuiTutorials;
    await tut.startAutomatedShowcase('getting_started_tour', 1);
    await new Promise(r => setTimeout(r, 450));
    tut.toggleShowcasePause();
    const bar = document.getElementById('leanuiShowcaseBar');
    const r = bar.getBoundingClientRect();
    return {
      width: Math.round(r.width),
      height: Math.round(r.height),
      bottomGap: Math.round(window.innerHeight - r.bottom),
      rightGap: Math.round(window.innerWidth - r.right),
      compactOk: r.width <= 460 && r.height <= 76
    };
  })()`);
  await cdp.screenshot('showcase-mini-player');
  const minimizedRect = await cdp.eval(`(() => {
    document.getElementById('tutScMinBtn')?.click();
    const r = document.getElementById('leanuiShowcaseBar').getBoundingClientRect();
    return { width: Math.round(r.width), height: Math.round(r.height) };
  })()`);
  assertions.miniPlayer.minimized = minimizedRect;
  await cdp.eval(`(async () => { await window.__leanuiTutorials.stopAutomatedShowcase(); })()`);
  await new Promise((r) => setTimeout(r, 350));

  // 5. Sample Gallery with 1-Click Build Tour & Showcase buttons
  assertions.sampleGallery = await cdp.eval(`(() => {
    document.getElementById('samplePickerBtn')?.click();
    return {
      buildBtn: document.getElementById('sampleBuildTourBtn')?.textContent?.trim(),
      showcaseBtn: document.getElementById('sampleShowcaseBtn')?.textContent?.trim(),
      detailBuildBtn: document.getElementById('sampleDetailBuildTourBtn')?.textContent?.trim()
    };
  })()`);
  await cdp.screenshot('sample-gallery-tour');
  await cdp.eval(`document.querySelectorAll('dialog[open]').forEach(d => d.close())`);
  await new Promise((r) => setTimeout(r, 200));

  // 6. Workshops 2-6 & Track 1-7 Representative Live Captured Screens
  const extraCaptures = [
    ['scratch-saas-data', 'scratch_fullstack_saas_solution', 4],
    ['scratch-design-figma', 'scratch_design_system_figma', 3],
    ['scratch-osprey-math', 'scratch_osprey_math_proof_app', 4],
    ['scratch-llvm-graphir', 'scratch_llvm_ir_verified_pipeline', 4],
    ['scratch-physics-hmi', 'scratch_dcs_shader_realtime_studio', 4],
    ['track-basics-graph', 'stage_graph', 1],
    ['track-workspace-layout', 'docking_and_splits', 1],
    ['track-design-canvas', 'stage_design_split', 1],
    ['track-codegen-lui', 'stage_lui_split', 1],
    ['track-proofs-math', 'panel_proofs', 1],
    ['track-testing-e2e', 'stage_testing', 1],
    ['track-spatial-ai', 'stage_spatial_canvas', 1]
  ];

  for (const [file, modId, stepIdx] of extraCaptures) {
    await cdp.eval(`(async () => {
      const tut = window.__leanuiTutorials;
      tut.setWorkspaceMode('sandbox');
      await tut.startGuidedTutorial(${JSON.stringify(modId)}, ${stepIdx});
    })()`);
    await new Promise((r) => setTimeout(r, 420));
    await cdp.screenshot(file);
  }
  await cdp.eval(`(async () => { await window.__leanuiTutorials.stopGuidedTutorial(); })()`);
  await new Promise((r) => setTimeout(r, 250));

  assertions.consoleErrors = cdp.errors;
  console.log('\n=== E2E ASSERTIONS ===');
  console.log(JSON.stringify(assertions, null, 2));

  ws.close();

  if (cdp.errors.length > 0) {
    console.error('FAILED: JS console errors detected:', cdp.errors);
    process.exit(1);
  }
  if (!assertions.hub.open || assertions.hub.cardCount !== 110) {
    console.error('FAILED: Learning Hub did not show 110 modules');
    process.exit(1);
  }
  if (assertions.sandboxFlow.stepCounts[0].nodes !== 0 || assertions.sandboxFlow.stepCounts[4].nodes < 6) {
    console.error('FAILED: From-Scratch progressive phase counts invalid');
    process.exit(1);
  }
  if (assertions.sandboxFlow.afterRestore.nodes !== beforeNodes || !assertions.sandboxFlow.afterRestore.sandboxChipHidden) {
    console.error('FAILED: Learning Sandbox did not cleanly restore original live workspace');
    process.exit(1);
  }
  if (!assertions.liveAssist.preserved || !assertions.liveAssist.hasLiveHint) {
    console.error('FAILED: Live Workspace Assist mode did not preserve live app or show hint');
    process.exit(1);
  }
  if (!assertions.miniPlayer.compactOk) {
    console.error('FAILED: Compact Showcase Mini-Player exceeded target compact dimensions');
    process.exit(1);
  }
  console.log('\nALL LIVE CHROME E2E ASSERTIONS PASSED WITH 0 JS ERRORS!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
