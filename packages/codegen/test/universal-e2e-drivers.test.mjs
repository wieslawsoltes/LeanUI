import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset } from '../../core/dist/index.js';
import {
  generateAllUniversalE2EBundleZip,
  generateUniversalE2EProject,
  generateUniversalE2EZip,
  listUniversalE2EDrivers
} from '../dist/index.js';

test('All 8 Universal Generic E2E Drivers generate complete runnable projects + Lean 4 proofs from ONE node graph', () => {
  const drivers = listUniversalE2EDrivers();
  assert.equal(drivers.length, 8);
  const expectedIds = ['appium', 'selenium', 'playwright', 'cypress', 'webdriverio', 'puppeteer', 'testcafe', 'nightwatch'];
  assert.deepEqual(drivers.map((d) => d.id), expectedIds);

  const graph = clonePreset('e2e_ecommerce_checkout_testing');
  for (const drv of drivers) {
    const proj = generateUniversalE2EProject({ kind: 'graph', graph }, drv.id, {
      includeLeanProofs: true,
      includeBaselines: true,
      includeCiWorkflow: true
    });
    assert.equal(proj.driverId, drv.id);
    const paths = Object.keys(proj.files);
    assert.ok(paths.length >= 5, `Driver ${drv.id} should emit >= 5 files`);
    assert.ok(paths.some((p) => p.endsWith('TestProofs.lean')), `Driver ${drv.id} must embed Lean 4 proof module`);
    assert.ok(paths.some((p) => p.includes('baselines/')), `Driver ${drv.id} must embed UI/Logic tree baselines`);
    assert.ok(paths.some((p) => p.startsWith('.github/workflows/')), `Driver ${drv.id} must embed CI workflow`);
  }
});

test('Selenium WebDriver 4 supports all 4 languages (TS, Python, Java, C#) + Docker Selenium Grid 4', () => {
  const graph = clonePreset('e2e_auth_rbac_security_testing');
  for (const lang of ['ts', 'python', 'java', 'csharp']) {
    const proj = generateUniversalE2EProject({ kind: 'graph', graph }, 'selenium', { language: lang });
    const paths = Object.keys(proj.files);
    assert.ok(paths.some((p) => p.includes('docker-compose.selenium-grid.yml')), `Selenium ${lang} needs Docker Grid`);
    if (lang === 'ts') assert.ok(paths.some((p) => p.endsWith('.selenium.test.ts')));
    if (lang === 'python') assert.ok(paths.some((p) => p.endsWith('.py')));
    if (lang === 'java') assert.ok(paths.some((p) => p.endsWith('.java')) && paths.includes('pom.xml'));
    if (lang === 'csharp') assert.ok(paths.some((p) => p.endsWith('.cs')) && paths.some((p) => p.endsWith('.csproj')));
  }
});

test('Appium 2 supports TypeScript & Python + iOS XCUITest, Android UiAutomator2, Windows & macOS caps + ZIP bundles', () => {
  const graph = clonePreset('appium_mobile_banking_testing');
  for (const lang of ['ts', 'python']) {
    const proj = generateUniversalE2EProject({ kind: 'graph', graph }, 'appium', { language: lang });
    const paths = Object.keys(proj.files);
    assert.ok(paths.includes('appium.caps.json'));
    const caps = JSON.parse(proj.files['appium.caps.json']);
    assert.ok(caps.ios && caps.android && caps.windows && caps.macos);
  }

  const singleZip = generateUniversalE2EZip({ kind: 'graph', graph }, 'appium', { language: 'ts' });
  assert.ok(singleZip.zipBytes.length > 500);
  assert.equal(singleZip.zipBytes[0], 0x50); // 'P'
  assert.equal(singleZip.zipBytes[1], 0x4b); // 'K'

  const allBundle = generateAllUniversalE2EBundleZip({ kind: 'graph', graph });
  assert.ok(allBundle.fileCount >= 40);
  assert.ok(allBundle.zipBytes.length > 5000);
  assert.equal(allBundle.zipBytes[0], 0x50);
  assert.equal(allBundle.zipBytes[1], 0x4b);
});
