import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset, createDefaultSolution } from '@leanui/core';
import {
  buildPdfFromJpegPages,
  buildPrefixedZipArchive,
  buildZipArchive,
  collectSolutionScreens,
  computeCrc32,
  createCodegenRegistry,
  highlightCSharpLine,
  highlightHtmlLine,
  highlightLeanLine,
  highlightRustLine,
  highlightTsxLine,
  toKebabSlug
} from '../dist/index.js';

test('CodegenRegistry registers, queries, and executes custom drop-in CodegenPlugins', () => {
  const registry = createCodegenRegistry();
  registry.register({
    id: 'mock_swiftui',
    label: 'SwiftUI (Mock)',
    shortLabel: 'SwiftUI',
    icon: '🍎',
    language: 'swift',
    fileExtension: '.swift',
    mimeType: 'text/plain;charset=utf-8',
    supportsProjectZip: true,
    supportsSolutionZip: false,
    getFileName: (g) => `${g.title}.swift`,
    highlightLine: (l) => l,
    generateSingle: (g) => `struct ${g.title}View: View {}`
  });

  assert.equal(registry.has('mock_swiftui'), true);
  assert.deepEqual(registry.listIds(), ['mock_swiftui']);

  const ctr = clonePreset('counter');
  assert.equal(registry.generateSingle('mock_swiftui', ctr), 'struct BoundedCounterView: View {}');
  const zip = registry.generateProjectZip('mock_swiftui', ctr);
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(zip[2], 0x03);
  assert.equal(zip[3], 0x04);
});

test('Shared ZIP, PDF, slug, solution screen, and highlighter utilities work cleanly', () => {
  assert.equal(toKebabSlug('WorkspaceIDE'), 'workspace-ide');
  assert.ok(computeCrc32(new TextEncoder().encode('LeanUI')) > 0);
  const z = buildPrefixedZipArchive('demo', { 'a.txt': 'hello' });
  assert.equal(z[0], 0x50);
  assert.equal(z[1], 0x4b);

  const z2 = buildZipArchive({ 'b.txt': 'world' });
  assert.ok(z2.length > 40);

  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
  const pdf = buildPdfFromJpegPages([{ jpegBytes: fakeJpeg, pixelWidth: 800, pixelHeight: 600 }]);
  assert.ok(new TextDecoder().decode(pdf).startsWith('%PDF-1.4\n'));

  const screens = collectSolutionScreens(createDefaultSolution());
  assert.ok(screens.length >= 1);

  assert.ok(highlightLeanLine('theorem foo : True := by trivial').includes('tok-kw'));
  assert.ok(highlightHtmlLine('<div class="a">').includes('tok-tag'));
  assert.ok(highlightTsxLine('export function App() {}').includes('tok-kw'));
  assert.ok(highlightCSharpLine('public sealed class App : Component').includes('tok-kw'));
  assert.ok(highlightRustLine('#[component(rerender)] pub fn App() -> Element').includes('tok-kw'));
});
