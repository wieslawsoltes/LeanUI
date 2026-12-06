#!/usr/bin/env node
/**
 * Generates comprehensive, live-code-backed Testing & E2E documentation for ALL 44 LeanUI targets:
 *   - docs/testing/00-testing-overview.md
 *   - docs/testing/testing-<slug>.md (all 44 targets!)
 * Every code block is emitted directly from `@leanui/codegen`'s `generateTestProjectForTarget()`
 * against the real `BoundedCounter` preset so every snippet stays 100% aligned and authentic.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clonePreset } from '../packages/core/dist/index.js';
import {
  generateTestProjectForTarget,
  listTargetTestingProfiles
} from '../packages/codegen/dist/index.js';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const repoRoot = resolve(__dirname, '..');
const outDir = join(repoRoot, 'docs', 'testing');
mkdirSync(outDir, { recursive: true });

const sampleGraph = clonePreset('counter');
const profiles = listTargetTestingProfiles();

const EXPORT_SLUG_BY_TARGET = {
  lean: 'target-lean',
  html: 'target-html',
  vanilla_js: 'target-vanilla-js',
  react: 'target-react',
  vue: 'target-vue',
  angular: 'target-angular',
  svelte: 'target-svelte',
  solid: 'target-solid',
  nextjs: 'target-nextjs',
  flash: 'target-flash',
  flutter: 'target-flutter',
  react_native: 'target-react-native',
  android_java: 'target-android-java',
  android_kotlin: 'target-android-kotlin',
  ios_uikit: 'target-ios-uikit',
  swiftui: 'target-swiftui',
  windows_phone: 'target-windows-phone',
  uno_reactor: 'target-uno-reactor',
  winui: 'target-winui',
  wpf: 'target-wpf',
  winforms: 'target-winforms',
  maui: 'target-maui',
  ferroui: 'target-ferroui',
  osprey: 'target-osprey',
  win32: 'target-win32',
  mfc: 'target-mfc',
  vb6: 'target-vb6',
  delphi: 'target-delphi',
  appkit: 'target-appkit',
  qt: 'target-qt',
  gtk: 'target-gtk',
  x11_motif: 'target-x11-motif',
  fltk: 'target-fltk',
  tcltk: 'target-tcltk',
  ncurses: 'target-ncurses',
  ratatui: 'target-ratatui',
  bubbletea: 'target-bubbletea',
  ftxui: 'target-ftxui',
  textual: 'target-textual',
  terminal_gui: 'target-terminal-gui',
  ink: 'target-ink',
  win32_asm: 'target-win32-asm',
  cobol: 'target-cobol',
  fortran: 'target-fortran'
};

function langFenceForFile(filename) {
  if (filename.endsWith('.ts') || filename.endsWith('.tsx')) return 'ts';
  if (filename.endsWith('.js') || filename.endsWith('.mjs') || filename.endsWith('.cjs')) return 'js';
  if (filename.endsWith('.cs')) return 'csharp';
  if (filename.endsWith('.csproj') || filename.endsWith('.xml')) return 'xml';
  if (filename.endsWith('.dart')) return 'dart';
  if (filename.endsWith('.rs')) return 'rust';
  if (filename.endsWith('.go')) return 'go';
  if (filename.endsWith('.py')) return 'python';
  if (filename.endsWith('.swift')) return 'swift';
  if (filename.endsWith('.kt') || filename.endsWith('.kts')) return 'kotlin';
  if (filename.endsWith('.java')) return 'java';
  if (filename.endsWith('.cpp') || filename.endsWith('.c')) return 'cpp';
  if (filename.endsWith('.pas') || filename.endsWith('.dpr')) return 'pascal';
  if (filename.endsWith('.tcl') || filename.endsWith('.test')) return 'tcl';
  if (filename.endsWith('.lean')) return 'lean';
  if (filename.endsWith('.cob')) return 'cobol';
  if (filename.endsWith('.f90')) return 'fortran';
  if (filename.endsWith('.yml') || filename.endsWith('.yaml')) return 'yaml';
  if (filename.endsWith('.json')) return 'json';
  if (filename.endsWith('.toml')) return 'toml';
  if (filename.endsWith('.sh') || filename.endsWith('.ps1')) return 'bash';
  return 'text';
}

// 1. Master 44-Target Testing Overview Hub
const overviewLines = [
  '# Testing & E2E Generation Overview · All 44 Targets',
  '',
  'LeanUI generates complete, aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, **Property Fuzzing**, and **End-to-End (E2E) Automation** projects for **every single one of its 44 compilation targets** — with multiple selectable testing frameworks per target.',
  '',
  '---',
  '',
  '## Quick Start (Studio IDE & CLI)',
  '',
  '```bash',
  '# Run live headless Unit, UI, Visual Diff, Tree Diff, TUI, A11y & Fuzz tests',
  'leanui test run --solution',
  '',
  '# List all 44 targets & their selectable Unit/UI and E2E testing frameworks',
  'leanui test targets',
  '',
  '# Generate aligned testing projects for one or many targets',
  'leanui test generate --target react --framework vitest-rtl --e2e playwright',
  'leanui test generate --target flutter,uno_reactor,ratatui,bubbletea,textual --write --out ./tests-out',
  '```',
  '',
  '---',
  '',
  '## Complete 44-Target Aligned Testing Matrix',
  '',
  '| Target | Category | Language | Selectable Unit / Headless UI Frameworks | Selectable E2E Frameworks | Guide |',
  '| :--- | :--- | :--- | :--- | :--- | :--- |',
  ...profiles.map(
    (p) =>
      `| **${p.label}** (\`${p.targetId}\`) | \`${p.category}\` | ${p.language} | ${p.unitFrameworks.map((u) => `\`${u.id}\``).join(', ')} | ${p.e2eFrameworks.map((e) => `\`${e.id}\``).join(', ')} | [Testing Guide](./${p.docsSlug}.md) |`
  ),
  '',
  '---',
  '',
  '## Related Guides',
  '- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)',
  '- [Chapter 16 · Atomic Testing & Verification Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)',
  '- [Automated Testing, Visual Diff & E2E Technical Reference](../27-automated-testing-visual-diff-and-e2e-reference.md)',
  '- [44-Target Export Overview](../export/00-export-overview.md)'
];

writeFileSync(join(outDir, '00-testing-overview.md'), overviewLines.join('\n') + '\n', 'utf8');

// 2. All 44 Dedicated Per-Target Testing Guides
for (const profile of profiles) {
  const proj = generateTestProjectForTarget({ kind: 'graph', graph: sampleGraph }, profile.targetId, {
    includeVisualDiff: true,
    includeE2E: true,
    includeCiWorkflow: true
  });

  const allFiles = Object.keys(proj.files).sort();
  const unitFile =
    allFiles.find((f) => /unit|viewmodel|theorem|test_bounded|test_viewmodel/i.test(f) && !f.endsWith('.json')) ||
    allFiles.find((f) => !f.startsWith('baselines/') && !f.startsWith('.github/') && f !== 'TESTING_README.md');
  const uiFile = allFiles.find((f) => f !== unitFile && /ui|headless|pilot|teatest|golden|snapshot/i.test(f) && !f.endsWith('.json') && !f.endsWith('.svg'));
  const e2eFile = allFiles.find((f) => /e2e|xcuitest|integration_test|ruffle|tape|playwright|cypress/i.test(f) && f !== 'playwright.config.ts' && f !== 'cypress.config.ts');
  const ciFile = allFiles.find((f) => f.startsWith('.github/workflows/'));
  const exportSlug = EXPORT_SLUG_BY_TARGET[profile.targetId] || `target-${profile.targetId}`;

  const sections = [
    `# ${profile.label} — Automated Testing, Visual Diff & E2E Guide`,
    '',
    `Complete aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, and **End-to-End (E2E)** testing project generation for **${profile.label}** (\`${profile.targetId}\`).`,
    '',
    '---',
    '',
    '## Target Testing Identity & Capabilities',
    '',
    '| Property | Value |',
    '| :--- | :--- |',
    `| **Target ID** | \`${profile.targetId}\` |`,
    `| **Category** | \`${profile.category}\` |`,
    `| **Primary Language** | ${profile.language} |`,
    `| **Headless Driver** | ${profile.headlessDriver} |`,
    `| **Visual & Tree Diff Tools** | ${profile.visualDiffTools.join(' · ')} |`,
    `| **Default CI Runner OS** | \`${profile.ciRunnerOs}\` |`,
    `| **Generated Project Size** | ${allFiles.length} files (${(proj.totalBytes / 1024).toFixed(1)} KB on \`BoundedCounter\`) |`,
    `| **Companion Export Guide** | [${profile.label} Export Reference](../export/${exportSlug}.md) |`,
    '',
    '---',
    '',
    '## Selectable Unit & Headless UI Frameworks',
    '',
    '| Framework ID | Name | Install Command | Run Command | Capabilities |',
    '| :--- | :--- | :--- | :--- | :--- |',
    ...profile.unitFrameworks.map(
      (u) => `| \`${u.id}\` | **${u.label}** | \`${u.installCmd}\` | \`${u.runnerCmd}\` | ${u.summary} |`
    ),
    '',
    '## Selectable E2E & Automation Frameworks',
    '',
    '| E2E ID | Name | Install Command | Run Command | Capabilities |',
    '| :--- | :--- | :--- | :--- | :--- |',
    ...profile.e2eFrameworks.map(
      (e) => `| \`${e.id}\` | **${e.label}** | \`${e.installCmd}\` | \`${e.runnerCmd}\` | ${e.summary} |`
    ),
    '',
    '---',
    '',
    '## Generating This Aligned Testing Project',
    '',
    '### From LeanUI Studio IDE',
    '1. Open **`Views ▾ → 🧪 Automated Testing Studio`**.',
    '2. Run **`▶ Run All`** (or **`⚡ Auto-Gen Module`** / **`⚡ Full Solution + E2E`**) to verify scenarios, Visual Diff heatmaps, and UI/Logic tree diffs live in the browser.',
    `3. Switch to the **\`⚙ 44-Target Generator\`** tab, select **${profile.label}**, pick your preferred Unit/UI and E2E framework options, and click **\`⬇ Download Test Project (.zip)\`** or **\`📁 Write to VFS\`**.`,
    '',
    '### From Browser Terminal or Real Desktop CLI',
    '```bash',
    `# Generate default aligned testing project for ${profile.targetId}`,
    `leanui test generate --target ${profile.targetId}`,
    '',
    `# Choose explicit Unit & E2E framework options and write directly to disk`,
    `leanui test generate --target ${profile.targetId} --framework ${profile.unitFrameworks[0].id} --e2e ${profile.e2eFrameworks[0].id} --write --out ./tests-${profile.targetId}`,
    '```',
    '',
    '---',
    '',
    '## Generated Project Structure (`BoundedCounter`)',
    '',
    '```text',
    ...allFiles.map((f) => `├── ${f}`),
    '```',
    ''
  ];

  if (unitFile) {
    sections.push(
      `## Live Generated Unit & ViewModel Test (\`${unitFile}\`)`,
      '',
      `\`\`\`${langFenceForFile(unitFile)}`,
      proj.files[unitFile].trim(),
      '```',
      ''
    );
  }

  if (uiFile) {
    sections.push(
      `## Live Generated Headless UI & Tree Diff Test (\`${uiFile}\`)`,
      '',
      `\`\`\`${langFenceForFile(uiFile)}`,
      proj.files[uiFile].trim(),
      '```',
      ''
    );
  }

  if (e2eFile) {
    sections.push(
      `## Live Generated E2E & Visual Automation Suite (\`${e2eFile}\`)`,
      '',
      `\`\`\`${langFenceForFile(e2eFile)}`,
      proj.files[e2eFile].trim(),
      '```',
      ''
    );
  }

  if (ciFile) {
    sections.push(
      `## Generated CI Workflow (\`${ciFile}\`)`,
      '',
      '```yaml',
      proj.files[ciFile].trim(),
      '```',
      ''
    );
  }

  sections.push(
    '---',
    '',
    '## Visual Diff, UI Tree Diff & Logic Tree Diff Integration',
    '',
    `Every generated **${profile.label}** test project includes three deterministic baseline files under \`baselines/\`:`,
    '- `baselines/BoundedCounter.ui-tree.baseline.json` — full hierarchical UI Visual Tree (kinds, ARIA roles, bound texts, bounds, disabled/visible flags).',
    '- `baselines/BoundedCounter.logic-tree.baseline.json` — ViewModel states, computed values, action guards, and formal invariant statuses.',
    '- `baselines/BoundedCounter.visual.svg` — baseline visual snapshot matching LeanUI Testing Studio\'s deterministic rasterizer.',
    '',
    '## Related Documentation',
    `- [44-Target Testing & E2E Matrix Hub](./00-testing-overview.md)`,
    `- [${profile.label} Export Reference](../export/${exportSlug}.md)`,
    '- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)',
    '- [Chapter 16 · Atomic Testing Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)'
  );

  writeFileSync(join(outDir, `${profile.docsSlug}.md`), sections.join('\n') + '\n', 'utf8');
}

console.log(`Generated 1 overview + ${profiles.length} per-target testing documentation files in docs/testing/`);
