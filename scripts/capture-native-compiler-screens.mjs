#!/usr/bin/env node
/**
 * Captures 3 live 1440x900 Chrome screenshots of the In-Browser LLVM-Like Native Binary Compiler
 * (Linux ELF64, Windows PE32+, macOS Universal Fat, Android .apk, iOS .ipa + CPU Emulator)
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

  // Click the visible Instruments dock tab + ⚡ Native tab just like a real user!
  await evalJs(`(() => {
    const instTab = Array.from(document.querySelectorAll('button')).find((b) => /Instruments/i.test(b.textContent || ''));
    instTab?.click();
    const dock = document.getElementById('dockBottom');
    if (dock) dock.style.height = '470px';
    document.querySelector('[data-prof-tab="native"]')?.click();
  })()`);
  await sleep(450);

  // 1. Capture Disassembly view (macOS Universal Fat ARM64 disassembly)
  const disasmStats = await evalJs(`(() => ({
    targetCount: document.querySelectorAll('#ncTargetSelect option').length,
    disasmRows: document.querySelectorAll('#idewProfBody table tbody tr').length,
    hasVerifiedBadge: (document.getElementById('idewProfBody')?.textContent || '').includes('Verified')
  }))()`);
  await snap('native-compiler-disasm.png');

  // 2. Click "🚀 Build All 5 Platforms", select Android .apk & open Headers & Sections!
  await evalJs(`(() => {
    document.getElementById('ncBuildAllBtn')?.click();
    const sel = document.getElementById('ncTargetSelect');
    if (sel) {
      sel.value = 'android-apk';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    document.querySelector('[data-nc-tab="headers"]')?.click();
  })()`);
  await sleep(450);

  const matrixStats = await evalJs(`(() => {
    const text = document.getElementById('idewProfBody')?.textContent || '';
    return {
      hasMatrixZipBtn: Boolean(document.getElementById('ncDownloadAllZipBtn')),
      hasApkDex: text.includes('classes.dex'),
      hasArm64So: text.includes('arm64-v8a'),
      hasIosIpaInMatrix: text.includes('.ipa'),
      hasWinExeInMatrix: text.includes('.exe')
    };
  })()`);
  await snap('native-compiler-matrix-headers.png');

  // 3. Open In-Browser CPU Emulator view & scroll it cleanly into view!
  await evalJs(`(() => {
    document.querySelector('[data-nc-tab="emulator"]')?.click();
    const body = document.getElementById('idewProfBody');
    if (body) body.scrollTop = body.scrollHeight;
  })()`);
  await sleep(400);

  const emuStats = await evalJs(`(() => {
    const text = document.getElementById('idewProfBody')?.textContent || '';
    return {
      bitExactMatch: text.includes('BIT-EXACT SPEC MATCH'),
      hasRegisterFile: text.includes('Hardware Register File'),
      hasInitToStep: text.includes('After Action Step')
    };
  })()`);
  await snap('native-compiler-emulator.png');

  const summary = { disasmStats, matrixStats, emuStats, consoleErrors };
  console.log('\n=== IN-BROWSER LLVM NATIVE COMPILER E2E ASSERTIONS ===');
  console.log(JSON.stringify(summary, null, 2));

  ws.close();

  if (
    consoleErrors.length > 0 ||
    disasmStats.targetCount !== 9 ||
    disasmStats.disasmRows < 15 ||
    !disasmStats.hasVerifiedBadge ||
    !matrixStats.hasMatrixZipBtn ||
    !matrixStats.hasApkDex ||
    !matrixStats.hasIosIpaInMatrix ||
    !matrixStats.hasWinExeInMatrix ||
    !emuStats.bitExactMatch ||
    !emuStats.hasRegisterFile
  ) {
    console.error('\n❌ E2E assertion failed!');
    process.exit(1);
  }
  console.log('\nALL IN-BROWSER LLVM NATIVE COMPILER LIVE E2E ASSERTIONS PASSED WITH 0 JS ERRORS!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
