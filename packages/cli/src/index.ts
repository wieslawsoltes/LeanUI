#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { PRESETS, PRESET_LIST, sanitizeIdent, type PresetKey, type SpecGraph } from '@leanui/core';
import { generateLeanSpec, generateReactTsx, generateStandaloneHtml } from '@leanui/codegen';
import { verifyGraph } from '@leanui/verifier';

function parseArgs(argv: string[]) {
  const opts: {
    all: boolean;
    preset?: PresetKey;
    input?: string;
    leanDir?: string;
    htmlDir?: string;
    tsxDir?: string;
    leanProjectDir: string;
    checkOnly: boolean;
    verifyLean: boolean;
  } = {
    all: false,
    leanProjectDir: 'lean',
    checkOnly: false,
    verifyLean: false
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--all') opts.all = true;
    else if (arg === '--check') opts.checkOnly = true;
    else if (arg === '--verify-lean') opts.verifyLean = true;
    else if (arg === '--preset' && argv[i + 1]) opts.preset = argv[++i] as PresetKey;
    else if (arg === '--input' && argv[i + 1]) opts.input = argv[++i];
    else if (arg === '--lean-dir' && argv[i + 1]) opts.leanDir = argv[++i];
    else if (arg === '--html-dir' && argv[i + 1]) opts.htmlDir = argv[++i];
    else if (arg === '--tsx-dir' && argv[i + 1]) opts.tsxDir = argv[++i];
    else if (arg === '--lean-project' && argv[i + 1]) opts.leanProjectDir = argv[++i];
    else if (arg === '--help' || arg === '-h') {
      console.log(`LeanUI CLI — Verify specs and generate Lean 4 (.lean), HTML (.html), and React (.tsx)

Usage:
  leanui --all [--lean-dir <dir>] [--html-dir <dir>] [--tsx-dir <dir>] [--verify-lean]
  leanui --preset <counter|cart|form|tasks|inventory|design_system|hacker_news|access_crm|firebase_board> [--lean-dir <dir>] [--html-dir <dir>] [--tsx-dir <dir>]
  leanui --input <spec.json> [--lean-dir <dir>] [--html-dir <dir>] [--tsx-dir <dir>]
  leanui --all --check
  leanui --verify-lean [--lean-project <dir>]
`);
      process.exit(0);
    }
  }

  return opts;
}

function resolveLakeBinary(): string | null {
  const probe = spawnSync('lake', ['--version'], { stdio: 'pipe' });
  if (probe.status === 0) return 'lake';

  const elanLake = join(homedir(), '.elan', 'bin', 'lake');
  if (existsSync(elanLake)) return elanLake;
  return null;
}

function runLakeVerify(projectDir: string): boolean {
  const lakeBin = resolveLakeBinary();
  if (!lakeBin) {
    console.error(
      '\n[LeanUI] Lean 4 compiler (`lake`) not found on PATH or in ~/.elan/bin.\n' +
        '         Install elan/Lean 4 (https://leanprover-community.github.io/get_started.html) to run machine-checked proofs.'
    );
    return false;
  }

  const cwd = resolve(projectDir);
  console.log(`\n[LeanUI] Running real Lean 4 formal verification via '${lakeBin} build' in ${cwd}...`);
  const res = spawnSync(lakeBin, ['build'], { cwd, stdio: 'inherit' });
  return res.status === 0;
}

function processGraph(
  graph: SpecGraph,
  leanDir?: string,
  htmlDir?: string,
  tsxDir?: string,
  checkOnly = false
): boolean {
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
    if (tsxDir) {
      const dir = resolve(tsxDir);
      mkdirSync(dir, { recursive: true });
      const tsxPath = resolve(dir, `${name}.tsx`);
      writeFileSync(tsxPath, generateReactTsx(graph), 'utf8');
      console.log(`  → Wrote ${tsxPath}`);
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
  } else if (!opts.verifyLean) {
    console.error('Specify --all, --preset <key>, --input <file.json>, or --verify-lean. Use --help for usage.');
    process.exit(1);
  }

  let ok = true;
  for (const g of graphs) {
    if (!processGraph(g, opts.leanDir, opts.htmlDir, opts.tsxDir, opts.checkOnly)) {
      ok = false;
    }
  }

  if (ok && opts.verifyLean) {
    if (!runLakeVerify(opts.leanProjectDir)) {
      ok = false;
    }
  }

  if (!ok) {
    process.exit(1);
  }
}

main();
