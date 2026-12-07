import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  compileLuiFullPipeline,
  compileLuiToSpecGraph
} from '../dist/index.js';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const repoRoot = resolve(__dirname, '../../..');
const luiDocsDir = join(repoRoot, 'docs', 'lui');

function extractLuiBlocks(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const openMatch = line.match(/^(\s*)```lui\s*$/);
    if (!openMatch) continue;
    const indent = openMatch[1].length;
    const prevLine = i > 0 ? lines[i - 1].trim() : '';
    const errTag = prevLine.match(/^<!--\s*expect-lui-(error|warning):\s*(LUI\d+)\s*-->$/);
    const codeLines = [];
    const startLine = i + 2;
    i++;
    while (i < lines.length && !lines[i].trim().startsWith('```')) {
      codeLines.push(lines[i].replace(new RegExp(`^\\s{0,${indent}}`), ''));
      i++;
    }
    blocks.push({
      startLine,
      code: codeLines.join('\n').trim(),
      expectSeverity: errTag ? errTag[1] : null,
      expectCode: errTag ? errTag[2] : null
    });
  }
  return blocks;
}

test('All 10 .lui Handbook chapters exist and every documented .lui code block compiles & certifies cleanly', () => {
  const files = readdirSync(luiDocsDir).filter((f) => f.endsWith('.md')).sort();
  assert.equal(files.length, 10, `Expected 10 chapters in docs/lui/, found ${files.length}`);

  let validFullBlocks = 0;
  let expectedDiagBlocks = 0;

  for (const file of files) {
    const md = readFileSync(join(luiDocsDir, file), 'utf8');
    const blocks = extractLuiBlocks(md);

    for (const blk of blocks) {
      if (blk.expectCode) {
        expectedDiagBlocks++;
        const compiled = compileLuiToSpecGraph(blk.code);
        const found = compiled.diagnostics.some((d) => d.code === blk.expectCode);
        assert.ok(
          found,
          `${file}:${blk.startLine} expected diagnostic ${blk.expectCode}, got: ${compiled.diagnostics.map((d) => `${d.code}:${d.message}`).join('; ')}`
        );
        continue;
      }

      // Skip miniature syntax-pattern illustrations like `wire <fromNodeRef>...` or partial 1-3 line fragments
      if (blk.code.includes('<fromNodeRef>') || blk.code.includes('...') || blk.code.startsWith('meta {')) {
        continue;
      }

      // Skip standalone wire-only snippet illustrations (which intentionally reference nodes declared in prose)
      const isWireOnly = blk.code.split('\n').every((l) => !l.trim() || l.trim().startsWith('wire ') || l.trim().startsWith('--'));
      if (isWireOnly) continue;

      validFullBlocks++;
      const full = compileLuiFullPipeline(blk.code);
      assert.equal(
        full.compile.ok,
        true,
        `${file}:${blk.startLine} failed compile: ${full.compile.diagnostics.map((d) => `${d.code}:${d.message}`).join('; ')}`
      );
      assert.equal(
        full.compilerProof.roundTripMatches,
        true,
        `${file}:${blk.startLine} failed lossless Graph ⇄ .lui round-trip bijection`
      );
      assert.equal(
        full.compilerProof.theorems.every((t) => t.ok),
        true,
        `${file}:${blk.startLine} failed compiler proof theorem(s)`
      );
      assert.equal(
        full.graphIr.graphIr.allValid,
        true,
        `${file}:${blk.startLine} failed GraphIR self-verification`
      );
    }
  }

  assert.ok(validFullBlocks >= 12, `Expected >= 12 certified valid .lui examples across docs/lui/, got ${validFullBlocks}`);
  assert.ok(expectedDiagBlocks >= 8, `Expected >= 8 verified diagnostic repros in Chapter 5, got ${expectedDiagBlocks}`);
});
