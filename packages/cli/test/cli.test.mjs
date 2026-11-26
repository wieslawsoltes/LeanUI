import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const CLI_BIN = resolve(import.meta.dirname, '../dist/index.js');

test('CLI --all --check --format json verifies all 13 built-in presets with 0 errors', () => {
  const out = execFileSync(process.execPath, [CLI_BIN, '--all', '--check', '--format', 'json'], {
    encoding: 'utf8'
  });
  const parsed = JSON.parse(out);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.mode, 'graphs');
  assert.equal(parsed.totalGraphs, 13);
  assert.equal(parsed.totalErrors, 0);
});

test('CLI --preset custom_logic --check --format json succeeds cleanly', () => {
  const out = execFileSync(process.execPath, [CLI_BIN, '--preset', 'custom_logic', '--check', '--format', 'json'], {
    encoding: 'utf8'
  });
  const parsed = JSON.parse(out);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.totalGraphs, 1);
  assert.equal(parsed.graphs[0].name, 'CustomLogicEngine');
});

test('CLI --default-solution --prototype writes connected multi-screen prototype HTML & returns JSON report', () => {
  const tmpDir = mkdtempSync(join(tmpdir(), 'leanui-cli-test-'));
  try {
    const protoPath = join(tmpDir, 'enterprise-prototype.html');
    const out = execFileSync(
      process.execPath,
      [CLI_BIN, '--default-solution', '--prototype', protoPath, '--format', 'json'],
      { encoding: 'utf8' }
    );
    const parsed = JSON.parse(out);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.mode, 'solution');
    assert.ok(parsed.totalModuleCount >= 14);
    assert.equal(parsed.errorCount, 0);
    assert.ok(existsSync(protoPath), 'Prototype HTML file should be created');
    const html = readFileSync(protoPath, 'utf8');
    assert.ok(html.includes('Connected LeanUI Prototype'));
    assert.ok(html.includes('data-vp="mobile"'));
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});
