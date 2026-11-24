#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PRESETS, PRESET_LIST, sanitizeIdent, type PresetKey, type SpecGraph } from '@leanui/core';
import { generateLeanSpec, generateStandaloneHtml } from '@leanui/codegen';
import { verifyGraph } from '@leanui/verifier';

function parseArgs(argv: string[]) {
  const opts: {
    all: boolean;
    preset?: PresetKey;
    input?: string;
    leanDir?: string;
    htmlDir?: string;
    checkOnly: boolean;
  } = {
    all: false,
    checkOnly: false
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--all') opts.all = true;
    else if (arg === '--check') opts.checkOnly = true;
    else if (arg === '--preset' && argv[i + 1]) opts.preset = argv[++i] as PresetKey;
    else if (arg === '--input' && argv[i + 1]) opts.input = argv[++i];
    else if (arg === '--lean-dir' && argv[i + 1]) opts.leanDir = argv[++i];
    else if (arg === '--html-dir' && argv[i + 1]) opts.htmlDir = argv[++i];
    else if (arg === '--help' || arg === '-h') {
      console.log(`LeanUI CLI — Verify specs and generate Lean 4 (.lean) + HTML (.html)

Usage:
  leanui --all [--lean-dir <dir>] [--html-dir <dir>]
  leanui --preset <counter|cart|form> [--lean-dir <dir>] [--html-dir <dir>]
  leanui --input <spec.json> [--lean-dir <dir>] [--html-dir <dir>]
  leanui --all --check
`);
      process.exit(0);
    }
  }

  return opts;
}

function processGraph(graph: SpecGraph, leanDir?: string, htmlDir?: string, checkOnly = false): boolean {
  const result = verifyGraph(graph);
  const name = sanitizeIdent(graph.title, 'GeneratedApp');

  console.log(`\n[LeanUI] Verifying ${name}...`);
  for (const d of result.diagnostics) {
    const icon = d.severity === 'error' ? '✗' : d.severity === 'warning' ? '⚠' : '✓';
    console.log(`  ${icon} [${d.code}] ${d.message}`);
  }

  if (result.errorCount > 0) {
    return false;
  }

  if (!checkOnly) {
    if (leanDir) {
      const dir = resolve(leanDir);
      mkdirSync(dir, { recursive: true });
      const leanPath = resolve(dir, `${name}.lean`);
      writeFileSync(leanPath, generateLeanSpec(graph, { importLeanUI: true }), 'utf8');
      console.log(`  → Wrote ${leanPath}`);
    }
    if (htmlDir) {
      const dir = resolve(htmlDir);
      mkdirSync(dir, { recursive: true });
      const htmlPath = resolve(dir, `${name}.html`);
      writeFileSync(htmlPath, generateStandaloneHtml(graph), 'utf8');
      console.log(`  → Wrote ${htmlPath}`);
    }
  }

  return true;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const graphs: SpecGraph[] = [];

  if (opts.input) {
    const raw = readFileSync(resolve(opts.input), 'utf8');
    graphs.push(JSON.parse(raw) as SpecGraph);
  } else if (opts.preset) {
    const preset = PRESETS[opts.preset];
    if (!preset) {
      console.error(`Unknown preset '${opts.preset}'. Available: ${Object.keys(PRESETS).join(', ')}`);
      process.exit(1);
    }
    graphs.push(preset);
  } else if (opts.all) {
    graphs.push(...PRESET_LIST);
  } else {
    console.error('Specify --all, --preset <key>, or --input <file.json>. Use --help for usage.');
    process.exit(1);
  }

  let ok = true;
  for (const g of graphs) {
    if (!processGraph(g, opts.leanDir, opts.htmlDir, opts.checkOnly)) {
      ok = false;
    }
  }

  if (!ok) {
    process.exit(1);
  }
}

main();
