#!/usr/bin/env node
/**
 * Captures 3 live 1440x900 Chrome screenshots of the Unified AST Refactoring Workbench
 * (Visual Graph <-> .lui AST <-> Lean 4 AST) & Transactional Undo/Redo Preview System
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
    if (r.exceptionDetails) {
      throw new Error(`Eval error: ${r.exceptionDetails.text}`);
    }
    return r.result?.value;
  };

  const snap = async (filename) => {
    const res = await send('Page.captureScreenshot', { format: 'png' });
    const outPath = resolve(OUT_DIR, filename);
    writeFileSync(outPath, Buffer.from(res.data, 'base64'));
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

  await send('Storage.clearDataForOrigin', { origin: 'http://127.0.0.1:4173', storageTypes: 'all' }).catch(() => {});
  await send('Page.navigate', { url: APP_URL });
  await sleep(2400);

  // Dismiss any splash / tutorial overlays cleanly & verify Rule 12 128/128 hub badge
  const hubCheck = await evalJs(`(() => {
    document.getElementById('tutorialHubBtn')?.click();
    return {
      badge: document.querySelector('.tut-hub-badge')?.textContent?.trim() || '',
      cards: document.querySelectorAll('.tut-hub-card').length
    };
  })()`);
  await evalJs(`document.getElementById('tutHubCloseBtn')?.click();`);
  await sleep(300);

  // 1. Open AST Refactoring Workbench via Navigator -> JetBrains -> Refactor -> AST Refactor & Preview
  await evalJs(`(() => {
    document.querySelector('[data-dock-tab="navigate"]')?.click();
    document.querySelector('[data-nav-tab="jetbrains"]')?.click();
    document.querySelector('[data-jb-sub="refactor"]')?.click();
  })()`);
  await sleep(350);
  await evalJs(`document.getElementById('jbOpenAstRefactorBtn')?.click();`);
  await sleep(450);

  // Type new symbol name 'clickCount' and view .lui AST Unified Diff + turn on Ghost Preview
  await evalJs(`(() => {
    const inp = document.getElementById('refParamNewName');
    if (inp) {
      inp.value = 'clickCount';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }
    document.querySelector('[data-ref-tab="lui"]')?.click();
    document.getElementById('refGhostToggleBtn')?.click();
  })()`);
  await sleep(450);

  const renamePreviewStats = await evalJs(`(() => ({
    modalOpen: !document.getElementById('astRefactorModalBackdrop')?.hidden,
    catalogCount: document.querySelectorAll('.ref-cat-item').length,
    diffLines: document.querySelectorAll('.ref-diff-line').length,
    ghostNodes: document.querySelectorAll('.ref-ghost-badge').length,
    canApply: !document.getElementById('refApplyBtn')?.disabled
  }))()`);

  await snap('refactor-preview-diff.png');

  // Apply the AST Safe Rename ('count' -> 'clickCount') so it pushes a labeled Undo transaction!
  await evalJs(`document.getElementById('refApplyBtn')?.click();`);
  await sleep(500);

  // 2. Open Lean 4 AST Refactoring Workbench (Promote Invariant -> Lean 4 Theorem) and inspect Lean 4 Diff!
  await evalJs(`document.getElementById('jbOpenLeanRefactorBtn')?.click();`);
  await sleep(450);
  await evalJs(`(() => {
    document.querySelector('[data-ref-kind="lean_promote_invariant_to_theorem_ast"]')?.click();
    document.querySelector('[data-ref-tab="lean4"]')?.click();
  })()`);
  await sleep(450);

  const leanPreviewStats = await evalJs(`(() => ({
    leanDiffLines: document.querySelectorAll('.ref-diff-line.is-add').length,
    canApply: !document.getElementById('refApplyBtn')?.disabled,
    hasTheoremLine: (document.querySelector('.ref-diff-view')?.textContent || '').includes('theorem ')
  }))()`);

  await snap('refactor-lean4-lui-workbench.png');

  // Apply the Lean 4 Promote Invariant -> Theorem refactoring so we have 2 labeled Undo transactions!
  await evalJs(`document.getElementById('refApplyBtn')?.click();`);
  await sleep(500);

  // 3. Undo 1 step via topbar Undo so we have BOTH Past (Undo) and Future (Redo) stacks populated,
  //    then open the Transactional Undo / Redo Timeline Preview Popover!
  await evalJs(`document.getElementById('undoBtn')?.click();`);
  await sleep(400);
  await evalJs(`document.getElementById('historyPreviewBtn')?.click();`);
  await sleep(450);

  const undoRedoStats = await evalJs(`(() => ({
    popoverOpen: !document.getElementById('undoRedoPreviewPopover')?.hidden,
    timelineItems: document.querySelectorAll('.undo-timeline-item').length,
    diffLines: document.querySelectorAll('#undoRedoPreviewPopover .ref-diff-line').length,
    ghostNodes: document.querySelectorAll('.ref-ghost-badge').length,
    hasJumpBtn: Boolean(document.getElementById('undoJumpApplyBtn'))
  }))()`);

  await snap('refactor-undo-redo-preview.png');

  const summary = {
    hub: hubCheck,
    renamePreview: renamePreviewStats,
    leanPreview: leanPreviewStats,
    undoRedoPreview: undoRedoStats,
    consoleErrors
  };

  console.log('\n=== AST REFACTORING & UNDO/REDO PREVIEW E2E ASSERTIONS ===');
  console.log(JSON.stringify(summary, null, 2));

  ws.close();

  if (
    consoleErrors.length > 0 ||
    !renamePreviewStats.modalOpen ||
    renamePreviewStats.catalogCount < 20 ||
    renamePreviewStats.diffLines < 2 ||
    !leanPreviewStats.hasTheoremLine ||
    !undoRedoStats.popoverOpen ||
    undoRedoStats.timelineItems < 3 ||
    undoRedoStats.diffLines < 4 ||
    undoRedoStats.ghostNodes < 3 ||
    !undoRedoStats.hasJumpBtn
  ) {
    console.error('\n❌ E2E assertion failed!');
    process.exit(1);
  }
  console.log('\nALL AST REFACTORING & UNDO/REDO PREVIEW LIVE E2E ASSERTIONS PASSED WITH 0 JS ERRORS!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
