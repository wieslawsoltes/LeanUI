#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, watch, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import {
  LeanUIShellEngine,
  ansi,
  completeShellInput,
  type ShellHostAdapter
} from './shell.js';
import {
  PRESETS,
  PRESET_LIST,
  SOLUTION_TEMPLATES,
  applyRefactoringPlan,
  analyzeSpecGraphOntology,
  auditGraphFeatureCoverage,
  autoRepairCadDocument,
  autoRepairExcelWorkbook,
  autoRepairHtmlDocument,
  autoRepairMarkdownDocument,
  autoRepairPdfDocument,
  autoRepairRasterDocument,
  autoRepairVectorDocument,
  autoRepairVisioDocument,
  cadDocumentToSpecGraph,
  captureDotMemorySnapshot,
  clonePreset,
  compileGraphToAllPlatforms,
  compileGraphToNativeBinary,
  compositeRasterDocument,
  createCadDocumentFromTemplate,
  createDefaultSolution,
  createExcelWorkbookFromTemplate,
  createHtmlDocumentFromTemplate,
  createMarkdownDocumentFromTemplate,
  createPdfDocumentFromTemplate,
  createRasterDocumentFromTemplate,
  createSolutionFromTemplate,
  createVectorDocumentFromTemplate,
  createVisioDocumentFromTemplate,
  discoverAvailableRefactorings,
  encodeExcelWorkbookToXlsxBytes,
  encodePdfDocumentToBytes,
  encodeRgbaToPng,
  encodeVisioDocumentToVsdxBytes,
  evaluateAtomicRuntime,
  excelWorkbookToPdfDocument,
  excelWorkbookToSpecGraph,
  exportCadToDwg,
  exportCadToDxf,
  exportDesignFile,
  exportExcelSheetToCsv,
  getAllModules,
  htmlDocumentToPdfDocument,
  htmlDocumentToSpecGraph,
  importDesignFile,
  inspectPdfBinary,
  inspectVsdxBinary,
  inspectXlsxBinary,
  markdownDocumentToPdfDocument,
  markdownDocumentToSpecGraph,
  parseAndNormalizeSolution,
  pdfDocumentToSpecGraph,
  planRefactoring,
  rasterDocumentToSpecGraph,
  renderMarkdownToHtml,
  renderPdfPageToSvg,
  renderVectorDocumentToSvg,
  renderVisioPageToSvg,
  resolveModuleGraph,
  runDotTraceProfile,
  sanitizeIdent,
  serializeCssRules,
  serializeHtmlDocument,
  serializeMarkdownDocument,
  serializeSolution,
  vectorDocumentToSpecGraph,
  verifyCadDocument,
  verifyExcelWorkbook,
  verifyHtmlDocument,
  verifyMarkdownDocument,
  verifyPdfDocument,
  verifyRasterDocument,
  verifyVectorDocument,
  verifyVisioDocument,
  visioDocumentToPdfDocument,
  visioDocumentToSpecGraph,
  type CadTemplateId,
  type ExcelTemplateId,
  type HtmlTemplateId,
  type LeanUISolution,
  type MarkdownTemplateId,
  type NativeOptLevel,
  type NativeTargetId,
  type PdfTemplateId,
  type PresetKey,
  type RasterTemplateId,
  type RefactorKind,
  type SpecGraph,
  type VectorTemplateId,
  type VisioTemplateId
} from '@leanui/core';
import {
  defaultCodegenRegistry,
  generateFerroUIMvvmXamlBundle,
  generateFerroUIProject,
  generateFerroUIProjectZip,
  generateFerroUIRs,
  generateFerroUISolutionProject,
  generateFerroUISolutionProjectZip,
  generateLeanSpec,
  generatePrototypeHtml,
  generateReactProject,
  generateReactProjectZip,
  generateReactSolutionProject,
  generateReactSolutionProjectZip,
  generateReactTsx,
  generateSolutionLakefile,
  generateSolutionLeanIndex,
  generateStandaloneHtml,
  generateUnoMvvmXamlBundle,
  generateUnoReactorCs,
  generateUnoReactorProject,
  generateUnoReactorProjectZip,
  generateUnoReactorSolutionProject,
  generateUnoReactorSolutionProjectZip,
  renderDiagramSvg,
  type CodegenTargetConfigMap,
  type DiagramExportMode,
  type DiagramTheme,
  type FerroUISyntax,
  type UnoGeneratorMode
} from '@leanui/codegen';
import { verifyGraph, verifySolution } from '@leanui/verifier';

interface CliOptions {
  all: boolean;
  preset?: PresetKey;
  input?: string;
  solution?: string;
  defaultSolution: boolean;
  newSolutionTemplate?: string;
  solutionName?: string;
  outPath?: string;
  prototypeOut?: string;
  leanDir?: string;
  htmlDir?: string;
  tsxDir?: string;
  unoDir?: string;
  unoProjectOut?: string;
  unoMode: UnoGeneratorMode;
  ferroDir?: string;
  ferroProjectOut?: string;
  ferroSyntax: FerroUISyntax;
  reactProjectOut?: string;
  svgDir?: string;
  svgMode: DiagramExportMode;
  svgTheme: DiagramTheme;
  svgAnnotate: boolean;
  listTargets: boolean;
  coverageReport: boolean;
  targets: string[];
  exportDir?: string;
  exportAllZip?: string;
  targetOptions: CodegenTargetConfigMap;
  targetProjects: Array<{ targetId: string; outPath: string }>;
  importDesign?: string;
  exportFigOut?: string;
  exportFigmaJsonOut?: string;
  exportSketchOut?: string;
  exportSketchJsonOut?: string;
  designMode: 'Light' | 'Dark' | 'Compact';
  pageIndex: number;
  leanProjectDir: string;
  checkOnly: boolean;
  verifyLean: boolean;
  watchMode: boolean;
  format: 'text' | 'json';
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    all: false,
    defaultSolution: false,
    unoMode: 'reactor',
    ferroSyntax: 'rsx',
    svgMode: 'graph',
    svgTheme: 'light',
    svgAnnotate: false,
    listTargets: false,
    coverageReport: false,
    targets: [],
    targetOptions: {},
    targetProjects: [],
    designMode: 'Light',
    pageIndex: 0,
    leanProjectDir: 'lean',
    checkOnly: false,
    verifyLean: false,
    watchMode: false,
    format: 'text'
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--all') opts.all = true;
    else if (arg === '--list-targets') opts.listTargets = true;
    else if (arg === '--coverage') opts.coverageReport = true;
    else if (arg === '--targets' && argv[i + 1]) {
      const raw = argv[++i];
      if (raw.trim().toLowerCase() === 'all') {
        opts.targets = defaultCodegenRegistry.listIds();
      } else {
        opts.targets.push(
          ...raw
            .split(',')
            .map((s) => defaultCodegenRegistry.resolveId(s.trim()))
            .filter(Boolean)
        );
      }
    } else if (arg === '--export-dir' && argv[i + 1]) opts.exportDir = argv[++i];
    else if (arg === '--export-all-zip' && argv[i + 1]) opts.exportAllZip = argv[++i];
    else if (arg === '--target-opt' && argv[i + 1]) {
      const spec = argv[++i];
      const eq = spec.indexOf('=');
      const dot = spec.indexOf('.');
      if (dot > 0 && eq > dot) {
        const tid = defaultCodegenRegistry.resolveId(spec.slice(0, dot).trim());
        const key = spec.slice(dot + 1, eq).trim();
        const val = spec.slice(eq + 1).trim();
        opts.targetOptions[tid] = { ...(opts.targetOptions[tid] || {}), [key]: val };
      }
    } else if (arg === '--target-project' && argv[i + 1]) {
      const spec = argv[++i];
      const colon = spec.indexOf(':');
      if (colon > 0) {
        opts.targetProjects.push({
          targetId: defaultCodegenRegistry.resolveId(spec.slice(0, colon).trim()),
          outPath: spec.slice(colon + 1).trim()
        });
      }
    } else if (arg.startsWith('--') && arg.endsWith('-project') && argv[i + 1]) {
      const prefix = arg.slice(2, -'-project'.length).replace(/-/g, '_');
      if (prefix === 'uno') opts.unoProjectOut = argv[++i];
      else if (prefix === 'ferro') opts.ferroProjectOut = argv[++i];
      else if (prefix === 'react') opts.reactProjectOut = argv[++i];
      else if (prefix === 'lean') opts.leanProjectDir = argv[++i];
      else if (defaultCodegenRegistry.has(prefix)) {
        opts.targetProjects.push({ targetId: defaultCodegenRegistry.resolveId(prefix), outPath: argv[++i] });
      }
    }
    else if (arg === '--check') opts.checkOnly = true;
    else if (arg === '--verify-lean') opts.verifyLean = true;
    else if (arg === '--default-solution') opts.defaultSolution = true;
    else if (arg === '--watch' || arg === '-w') opts.watchMode = true;
    else if (arg === '--preset' && argv[i + 1]) opts.preset = argv[++i] as PresetKey;
    else if (arg === '--input' && argv[i + 1]) opts.input = argv[++i];
    else if ((arg === '--import-design' || arg === '--import-figma' || arg === '--import-sketch') && argv[i + 1]) {
      opts.importDesign = argv[++i];
    } else if (arg === '--export-fig' && argv[i + 1]) opts.exportFigOut = argv[++i];
    else if (arg === '--export-figma-json' && argv[i + 1]) opts.exportFigmaJsonOut = argv[++i];
    else if (arg === '--export-sketch' && argv[i + 1]) opts.exportSketchOut = argv[++i];
    else if (arg === '--export-sketch-json' && argv[i + 1]) opts.exportSketchJsonOut = argv[++i];
    else if (arg === '--design-mode' && argv[i + 1]) {
      const m = argv[++i];
      opts.designMode = m === 'Dark' || m === 'Compact' ? m : 'Light';
    } else if (arg === '--page-index' && argv[i + 1]) {
      opts.pageIndex = Math.max(0, Number.parseInt(argv[++i], 10) || 0);
    }
    else if (arg === '--solution' && argv[i + 1]) opts.solution = argv[++i];
    else if (arg === '--new-solution' && argv[i + 1]) opts.newSolutionTemplate = argv[++i];
    else if (arg === '--name' && argv[i + 1]) opts.solutionName = argv[++i];
    else if (arg === '--out' && argv[i + 1]) opts.outPath = argv[++i];
    else if (arg === '--prototype' && argv[i + 1]) opts.prototypeOut = argv[++i];
    else if (arg === '--lean-dir' && argv[i + 1]) opts.leanDir = argv[++i];
    else if (arg === '--html-dir' && argv[i + 1]) opts.htmlDir = argv[++i];
    else if (arg === '--tsx-dir' && argv[i + 1]) opts.tsxDir = argv[++i];
    else if (arg === '--uno-dir' && argv[i + 1]) opts.unoDir = argv[++i];
    else if (arg === '--uno-project' && argv[i + 1]) opts.unoProjectOut = argv[++i];
    else if (arg === '--uno-mode' && argv[i + 1]) {
      const m = argv[++i];
      opts.unoMode = m === 'mvvm_xaml' || m === 'mvvm' || m === 'xaml' ? 'mvvm_xaml' : 'reactor';
    }
    else if (arg === '--ferro-dir' && argv[i + 1]) opts.ferroDir = argv[++i];
    else if (arg === '--ferro-project' && argv[i + 1]) opts.ferroProjectOut = argv[++i];
    else if (arg === '--ferro-syntax' && argv[i + 1]) {
      const s = argv[++i];
      opts.ferroSyntax =
        s === 'builder' ? 'builder' : s === 'mvvm_xaml' || s === 'mvvm' || s === 'xaml' ? 'mvvm_xaml' : 'rsx';
    }
    else if (arg === '--react-project' && argv[i + 1]) opts.reactProjectOut = argv[++i];
    else if (arg === '--svg-dir' && argv[i + 1]) opts.svgDir = argv[++i];
    else if (arg === '--svg-mode' && argv[i + 1]) opts.svgMode = argv[++i] as DiagramExportMode;
    else if (arg === '--theme' && argv[i + 1]) opts.svgTheme = argv[++i] === 'dark' ? 'dark' : 'light';
    else if (arg === '--annotate') opts.svgAnnotate = true;
    else if (arg === '--lean-project' && argv[i + 1]) opts.leanProjectDir = argv[++i];
    else if (arg === '--format' && argv[i + 1]) {
      const fmt = argv[++i];
      if (fmt === 'json' || fmt === 'text') opts.format = fmt;
    } else if (arg === '--help' || arg === '-h') {
      const presetKeys = Object.keys(PRESETS).join('|');
      const slnTpls = SOLUTION_TEMPLATES.map((t) => t.id).join('|');
      const allTargetIds = defaultCodegenRegistry.listIds().join(', ');
      console.log(`LeanUI CLI — Verify specs/solutions and generate code for all ${defaultCodegenRegistry.listIds().length} built-in targets (${allTargetIds})

Usage:
  leanui --list-targets [--format text|json]
  leanui --preset <${presetKeys}> --targets <all|id1,id2,...> [--target-opt <target.key=value>] [--export-dir <dir>] [--export-all-zip <out.zip>]
  leanui --preset <${presetKeys}> [--winui-project <dir|zip>] [--wpf-project <dir|zip>] [--maui-project <dir|zip>] [--swiftui-project <dir|zip>] [--qt-project <dir|zip>] [--gtk-project <dir|zip>] [--check] [--format text|json]
  leanui --all [--lean-dir <dir>] [--html-dir <dir>] [--tsx-dir <dir>] [--uno-dir <dir>] [--verify-lean] [--format text|json]
  leanui --input <spec.leanui.json> [--targets <all|ids>] [--export-dir <dir>] [--export-all-zip <out.zip>] [--watch] [--format text|json]
  leanui --import-figma <file.fig|file.figma.json> [--out <spec.leanui.json>] [--export-sketch <out.sketch>] [--targets <all|ids>] [--export-dir <dir>]
  leanui --import-sketch <file.sketch|file.sketch.json> [--out <spec.leanui.json>] [--export-fig <out.fig>] [--targets <all|ids>] [--export-dir <dir>]
  leanui --preset <${presetKeys}> [--export-fig <out.fig>] [--export-figma-json <out.figma.json>] [--export-sketch <out.sketch>] [--export-sketch-json <out.sketch.json>] [--design-mode Light|Dark|Compact]
  leanui --new-solution <${slnTpls}> [--name <SolutionName>] --out <app.leanui-sln.json> [--format text|json]
  leanui --solution <app.leanui-sln.json> [--targets <all|ids>] [--export-dir <dir>] [--export-all-zip <out.zip>] [--prototype <out.html>] [--check] [--watch] [--format text|json]
  leanui --default-solution [--targets <all|ids>] [--export-dir <dir>] [--export-all-zip <out.zip>] [--prototype <out.html>] [--check] [--format text|json]
  leanui --verify-lean [--lean-project <dir>]

Interactive & Desktop Subcommands:
  leanui shell | repl                                      Interactive POSIX + LeanUI VFS terminal
  leanui llvm emit|verify|opt|tv|audit-ct|wcet|cfg|build|to-lean|verify-graph|lift [--profile ...] [--write]
  leanui lang|lui emit|parse|format|check|prove|lsp-info   LeanUI Graph Language (.lui) & LSP 3.17 CLI
  leanui test run|gen|prove|examples|targets               Automated Testing Studio & Universal E2E
  leanui profile [preset] [--mode cpu|memory|all] [--speedscope out.json] [--heapsnapshot out.json] [--json]
  leanui refactor [preset] [--list] [--kind <kind>] [--node <idOrName>] [--new-name <name>] [--apply] [--json]
  leanui native-build [preset] [--target linux-x64|linux-arm64|windows-x64|windows-arm64|macos-arm64|macos-x64|macos-universal|android-apk|ios-ipa|all] [--opt O0|O1|O2|O3] [--out <dir>] [--json]
  leanui vector [preset] [--export-svg out.svg] [--prove] [--json]
  leanui raster [preset] [--export-png out.png] [--prove] [--json]
  leanui cad [preset] [--export-dxf out.dxf] [--export-dwg out.dwg] [--prove] [--json]
  leanui ontology [preset] [--export-turtle out.ttl] [--export-owl out.owl] [--json]
  leanui pdf [preset] [--export-pdf out.pdf] [--prove] [--json]
  leanui markdown|md [preset] [--export-md out.md] [--export-html out.html] [--export-pdf out.pdf] [--prove] [--json]
  leanui excel|xlsx [preset] [--export-xlsx out.xlsx] [--export-csv out.csv] [--export-pdf out.pdf] [--prove] [--json]
  leanui html [preset] [--export-html out.html] [--export-pdf out.pdf] [--prove] [--json]
  leanui visio|vsdx [preset] [--export-vsdx out.vsdx] [--export-svg out.svg] [--export-pdf out.pdf] [--prove] [--json]
  leanui doctor | build | codegen | verify | prove | git | tui | preview | vfs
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

function runLakeVerify(projectDir: string, quiet = false): boolean {
  const lakeBin = resolveLakeBinary();
  if (!lakeBin) {
    if (!quiet) {
      console.error(
        '\n[LeanUI] Lean 4 compiler (`lake`) not found on PATH or in ~/.elan/bin.\n' +
          '         Install elan/Lean 4 (https://leanprover-community.github.io/get_started.html) to run machine-checked proofs.'
      );
    }
    return false;
  }

  const cwd = resolve(projectDir);
  if (!quiet) {
    console.log(`\n[LeanUI] Running real Lean 4 formal verification via '${lakeBin} build' in ${cwd}...`);
  }
  const res = spawnSync(lakeBin, ['build'], { cwd, stdio: quiet ? 'pipe' : 'inherit' });
  return res.status === 0;
}

interface GraphRunReport {
  name: string;
  ok: boolean;
  errorCount: number;
  warningCount: number;
  diagnostics: Array<{ severity: string; code: string; message: string; nodeId?: string }>;
  emittedFiles: string[];
}

function processGraph(
  graph: SpecGraph,
  opts: CliOptions
): GraphRunReport {
  const result = verifyGraph(graph);
  const name = sanitizeIdent(graph.title, 'GeneratedApp');
  const emittedFiles: string[] = [];

  if (opts.format === 'text') {
    console.log(`\n[LeanUI] Verifying ${name}...`);
    for (const d of result.diagnostics) {
      const icon = d.severity === 'error' ? '✗' : d.severity === 'warning' ? '⚠' : '✓';
      console.log(`  ${icon} [${d.code}] ${d.message}`);
    }
  }

  if (result.errorCount === 0 && !opts.checkOnly) {
    if (opts.leanDir) {
      const dir = resolve(opts.leanDir);
      mkdirSync(dir, { recursive: true });
      const leanPath = resolve(dir, `${name}.lean`);
      writeFileSync(leanPath, generateLeanSpec(graph, { importLeanUI: true }), 'utf8');
      emittedFiles.push(leanPath);
      if (opts.format === 'text') console.log(`  → Wrote ${leanPath}`);
    }
    if (opts.htmlDir) {
      const dir = resolve(opts.htmlDir);
      mkdirSync(dir, { recursive: true });
      const htmlPath = resolve(dir, `${name}.html`);
      writeFileSync(htmlPath, generateStandaloneHtml(graph), 'utf8');
      emittedFiles.push(htmlPath);
      if (opts.format === 'text') console.log(`  → Wrote ${htmlPath}`);
    }
    if (opts.tsxDir) {
      const dir = resolve(opts.tsxDir);
      mkdirSync(dir, { recursive: true });
      const tsxPath = resolve(dir, `${name}.tsx`);
      writeFileSync(tsxPath, generateReactTsx(graph), 'utf8');
      emittedFiles.push(tsxPath);
      if (opts.format === 'text') console.log(`  → Wrote ${tsxPath}`);
    }
    if (opts.unoDir) {
      const dir = resolve(opts.unoDir);
      mkdirSync(dir, { recursive: true });
      if (opts.unoMode === 'mvvm_xaml') {
        const bundle = generateUnoMvvmXamlBundle(graph);
        const vmPath = resolve(dir, `${name}ViewModel.cs`);
        const xamlPath = resolve(dir, `${name}Page.xaml`);
        const cbPath = resolve(dir, `${name}Page.xaml.cs`);
        writeFileSync(vmPath, bundle.viewModelCs, 'utf8');
        writeFileSync(xamlPath, bundle.viewXaml, 'utf8');
        writeFileSync(cbPath, bundle.viewCodeBehindCs, 'utf8');
        emittedFiles.push(vmPath, xamlPath, cbPath);
        if (opts.format === 'text') console.log(`  → Wrote Uno MVVM+XAML (${name}Page.xaml, ${name}ViewModel.cs, ${name}Page.xaml.cs) in ${dir}`);
      } else {
        const csPath = resolve(dir, `${name}Component.cs`);
        writeFileSync(csPath, generateUnoReactorCs(graph), 'utf8');
        emittedFiles.push(csPath);
        if (opts.format === 'text') console.log(`  → Wrote ${csPath}`);
      }
    }
    if (opts.ferroDir) {
      const dir = resolve(opts.ferroDir);
      mkdirSync(dir, { recursive: true });
      if (opts.ferroSyntax === 'mvvm_xaml') {
        const bundle = generateFerroUIMvvmXamlBundle(graph);
        const xamlPath = resolve(dir, `${bundle.appIdent}View.xaml`);
        const vmPath = resolve(dir, `${bundle.modSnake}_view_model.rs`);
        const viewPath = resolve(dir, `${bundle.modSnake}_view.rs`);
        writeFileSync(xamlPath, bundle.viewXaml, 'utf8');
        writeFileSync(vmPath, bundle.viewModelRs, 'utf8');
        writeFileSync(viewPath, bundle.viewRs, 'utf8');
        emittedFiles.push(xamlPath, vmPath, viewPath);
        if (opts.format === 'text') console.log(`  → Wrote FerroUI MVVM+XAML (${bundle.appIdent}View.xaml, ${bundle.modSnake}_view_model.rs, ${bundle.modSnake}_view.rs) in ${dir}`);
      } else {
        const rsPath = resolve(dir, `${name}.rs`);
        writeFileSync(rsPath, generateFerroUIRs(graph, { syntax: opts.ferroSyntax }), 'utf8');
        emittedFiles.push(rsPath);
        if (opts.format === 'text') console.log(`  → Wrote ${rsPath} (${opts.ferroSyntax})`);
      }
    }
    if (opts.ferroProjectOut) {
      const target = resolve(opts.ferroProjectOut);
      const ferroOpts = { ...defaultCodegenRegistry.getDefaultOptions('ferroui'), ...(opts.targetOptions['ferroui'] || {}), syntax: opts.ferroSyntax };
      if (target.endsWith('.zip')) {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, defaultCodegenRegistry.generateProjectZip('ferroui', graph, ferroOpts));
        emittedFiles.push(target);
        if (opts.format === 'text') console.log(`  → Wrote FerroUI Project ZIP (${opts.ferroSyntax}): ${target}`);
      } else {
        const files = defaultCodegenRegistry.generateProject('ferroui', graph, ferroOpts);
        for (const [rel, content] of Object.entries(files)) {
          const out = resolve(target, rel);
          mkdirSync(dirname(out), { recursive: true });
          writeFileSync(out, content, 'utf8');
          emittedFiles.push(out);
        }
        if (opts.format === 'text') console.log(`  → Wrote FerroUI Project (${opts.ferroSyntax}, ${Object.keys(files).length} files) to ${target}`);
      }
    }
    if (opts.unoProjectOut) {
      const target = resolve(opts.unoProjectOut);
      const unoOpts = { ...defaultCodegenRegistry.getDefaultOptions('uno_reactor'), ...(opts.targetOptions['uno_reactor'] || {}), mode: opts.unoMode };
      if (target.endsWith('.zip')) {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, defaultCodegenRegistry.generateProjectZip('uno_reactor', graph, unoOpts));
        emittedFiles.push(target);
        if (opts.format === 'text') console.log(`  → Wrote Uno Platform 7 Project ZIP (${opts.unoMode}): ${target}`);
      } else {
        const files = defaultCodegenRegistry.generateProject('uno_reactor', graph, unoOpts);
        for (const [rel, content] of Object.entries(files)) {
          const out = resolve(target, rel);
          mkdirSync(dirname(out), { recursive: true });
          writeFileSync(out, content, 'utf8');
          emittedFiles.push(out);
        }
        if (opts.format === 'text') console.log(`  → Wrote Uno Platform 7 Project (${opts.unoMode}, ${Object.keys(files).length} files) to ${target}`);
      }
    }
    if (opts.reactProjectOut) {
      const target = resolve(opts.reactProjectOut);
      const reactOpts = { ...defaultCodegenRegistry.getDefaultOptions('react'), ...(opts.targetOptions['react'] || {}) };
      if (target.endsWith('.zip')) {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, defaultCodegenRegistry.generateProjectZip('react', graph, reactOpts));
        emittedFiles.push(target);
        if (opts.format === 'text') console.log(`  → Wrote React Project ZIP: ${target}`);
      } else {
        const files = defaultCodegenRegistry.generateProject('react', graph, reactOpts);
        for (const [rel, content] of Object.entries(files)) {
          const out = resolve(target, rel);
          mkdirSync(dirname(out), { recursive: true });
          writeFileSync(out, content, 'utf8');
          emittedFiles.push(out);
        }
        if (opts.format === 'text') console.log(`  → Wrote React Project (${Object.keys(files).length} files) to ${target}`);
      }
    }
    if (opts.svgDir) {
      const dir = resolve(opts.svgDir);
      mkdirSync(dir, { recursive: true });
      const svgPath = resolve(dir, `${name}-${opts.svgMode}.svg`);
      const rendered = renderDiagramSvg(graph, {
        mode: opts.svgMode,
        theme: opts.svgTheme,
        autoAnnotate: opts.svgAnnotate
      });
      writeFileSync(svgPath, rendered.svg, 'utf8');
      emittedFiles.push(svgPath);
      if (opts.format === 'text') console.log(`  → Wrote ${svgPath} (${rendered.width}×${rendered.height})`);
    }
    // Registry-driven single-target project exports (--<target>-project or --target-project <id>:<path>)
    for (const tp of opts.targetProjects) {
      const plugin = defaultCodegenRegistry.require(tp.targetId);
      const tOpts = { ...defaultCodegenRegistry.getDefaultOptions(plugin.id), ...(opts.targetOptions[plugin.id] || {}) };
      const outTarget = resolve(tp.outPath);
      if (outTarget.endsWith('.zip')) {
        mkdirSync(dirname(outTarget), { recursive: true });
        writeFileSync(outTarget, defaultCodegenRegistry.generateProjectZip(plugin.id, graph, tOpts));
        emittedFiles.push(outTarget);
        if (opts.format === 'text') console.log(`  → Wrote ${plugin.label} Project ZIP: ${outTarget}`);
      } else {
        const files = defaultCodegenRegistry.generateProject(plugin.id, graph, tOpts);
        for (const [rel, content] of Object.entries(files)) {
          const out = resolve(outTarget, rel);
          mkdirSync(dirname(out), { recursive: true });
          writeFileSync(out, content, 'utf8');
          emittedFiles.push(out);
        }
        if (opts.format === 'text') console.log(`  → Wrote ${plugin.label} Project (${Object.keys(files).length} files) to ${outTarget}`);
      }
    }
    // Registry-driven multi-target export directory (--export-dir) & Export-All ZIP (--export-all-zip)
    if (opts.exportDir) {
      const ids = opts.targets.length > 0 ? opts.targets : defaultCodegenRegistry.listIds();
      const { files, manifest } = defaultCodegenRegistry.generateExportAllFiles({ kind: 'graph', graph }, ids, opts.targetOptions);
      const rootDir = resolve(opts.exportDir);
      for (const [rel, content] of Object.entries(files)) {
        const out = resolve(rootDir, rel);
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, content, 'utf8');
        emittedFiles.push(out);
      }
      if (opts.format === 'text') {
        console.log(`  → Exported ${manifest.length} target(s) (${Object.keys(files).length} files) to ${rootDir}`);
      }
    }
    if (opts.coverageReport) {
      const cov = auditGraphFeatureCoverage(graph);
      const rt = evaluateAtomicRuntime(graph);
      if (opts.format === 'json') {
        console.log(JSON.stringify({ name, coverage: cov, atomicRuntime: rt, targetCount: defaultCodegenRegistry.listIds().length }, null, 2));
      } else {
        console.log(
          `  ✓ Coverage: ${cov.coveragePct}% (${cov.coveredNodes}/${cov.totalNodes} nodes · ${cov.atomicCount} Tier-0 atoms · ${cov.activeDomains.length} domains: ${cov.activeDomains.join(', ')}) across ${defaultCodegenRegistry.listIds().length} targets`
        );
      }
    }
    if (opts.exportAllZip) {
      const ids = opts.targets.length > 0 ? opts.targets : defaultCodegenRegistry.listIds();
      const outZip = resolve(opts.exportAllZip);
      mkdirSync(dirname(outZip), { recursive: true });
      writeFileSync(outZip, defaultCodegenRegistry.generateExportAllZip({ kind: 'graph', graph }, ids, opts.targetOptions));
      emittedFiles.push(outZip);
      if (opts.format === 'text') console.log(`  → Wrote Multi-Target Export-All ZIP (${ids.length} targets): ${outZip}`);
    }
    if (opts.exportFigOut) {
      const art = exportDesignFile(graph, 'figma_fig', { mode: opts.designMode, fileName: name });
      const out = resolve(opts.exportFigOut);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, art.bytes);
      emittedFiles.push(out);
      if (opts.format === 'text') console.log(`  → Wrote Figma Native Binary (.fig, ${art.bytes.length} bytes): ${out}`);
    }
    if (opts.exportFigmaJsonOut) {
      const art = exportDesignFile(graph, 'figma_json', { mode: opts.designMode, fileName: name });
      const out = resolve(opts.exportFigmaJsonOut);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, art.bytes);
      emittedFiles.push(out);
      if (opts.format === 'text') console.log(`  → Wrote Figma REST JSON: ${out}`);
    }
    if (opts.exportSketchOut) {
      const art = exportDesignFile(graph, 'sketch', { mode: opts.designMode, fileName: name });
      const out = resolve(opts.exportSketchOut);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, art.bytes);
      emittedFiles.push(out);
      if (opts.format === 'text') console.log(`  → Wrote Sketch Native Archive (.sketch, ${art.bytes.length} bytes): ${out}`);
    }
    if (opts.exportSketchJsonOut) {
      const art = exportDesignFile(graph, 'sketch_json', { mode: opts.designMode, fileName: name });
      const out = resolve(opts.exportSketchJsonOut);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, art.bytes);
      emittedFiles.push(out);
      if (opts.format === 'text') console.log(`  → Wrote Sketch JSON Bundle: ${out}`);
    }
  }

  return {
    name,
    ok: result.errorCount === 0,
    errorCount: result.errorCount,
    warningCount: result.warningCount,
    diagnostics: result.diagnostics.map((d) => ({
      severity: d.severity,
      code: d.code,
      message: d.message,
      ...(d.nodeId ? { nodeId: d.nodeId } : {})
    })),
    emittedFiles
  };
}

function processSolution(solution: LeanUISolution, opts: CliOptions): {
  ok: boolean;
  report: Record<string, unknown>;
} {
  const slnResult = verifySolution(solution);
  const emittedFiles: string[] = [];

  if (opts.format === 'text') {
    console.log(
      `\n[LeanUI] Solution '${solution.name}': ${slnResult.verifiedModuleCount}/${slnResult.totalModuleCount} modules verified ` +
        `(${slnResult.errorCount} errors, ${slnResult.warningCount} warnings in ${slnResult.durationMs}ms)`
    );
    for (const d of slnResult.diagnostics.slice(0, 40)) {
      const icon = d.severity === 'error' ? '✗' : d.severity === 'warning' ? '⚠' : '✓';
      console.log(`  ${icon} [${d.code}] ${d.message}`);
    }
  }

  const ok = slnResult.errorCount === 0;
  if (ok && !opts.checkOnly) {
    const allMods = getAllModules(solution);
    if (opts.leanDir) {
      const dir = resolve(opts.leanDir);
      mkdirSync(dir, { recursive: true });
      const lakePath = resolve(dir, 'lakefile.lean');
      writeFileSync(lakePath, generateSolutionLakefile(solution), 'utf8');
      emittedFiles.push(lakePath);
      const indexPath = resolve(dir, `${sanitizeIdent(solution.name, 'Solution')}.lean`);
      writeFileSync(indexPath, generateSolutionLeanIndex(solution), 'utf8');
      emittedFiles.push(indexPath);
      for (const { project, module } of allMods) {
        const nsDir = resolve(dir, sanitizeIdent(project.namespace || project.name, 'Project'));
        mkdirSync(nsDir, { recursive: true });
        const modPath = resolve(nsDir, `${sanitizeIdent(module.name, 'Module')}.lean`);
        writeFileSync(modPath, generateLeanSpec(resolveModuleGraph(solution, module.id, module.graph), { importLeanUI: true }), 'utf8');
        emittedFiles.push(modPath);
      }
      if (opts.format === 'text') console.log(`  → Wrote ${emittedFiles.length} Lean solution files under ${dir}`);
    }
    if (opts.htmlDir) {
      const dir = resolve(opts.htmlDir);
      mkdirSync(dir, { recursive: true });
      for (const { module } of allMods) {
        const htmlPath = resolve(dir, `${sanitizeIdent(module.name, 'Module')}.html`);
        writeFileSync(htmlPath, generateStandaloneHtml(resolveModuleGraph(solution, module.id, module.graph)), 'utf8');
        emittedFiles.push(htmlPath);
      }
      if (opts.format === 'text') console.log(`  → Wrote ${allMods.length} HTML files under ${dir}`);
    }
    if (opts.tsxDir) {
      const dir = resolve(opts.tsxDir);
      mkdirSync(dir, { recursive: true });
      for (const { module } of allMods) {
        const tsxPath = resolve(dir, `${sanitizeIdent(module.name, 'Module')}.tsx`);
        writeFileSync(tsxPath, generateReactTsx(resolveModuleGraph(solution, module.id, module.graph)), 'utf8');
        emittedFiles.push(tsxPath);
      }
      if (opts.format === 'text') console.log(`  → Wrote ${allMods.length} React TSX files under ${dir}`);
    }
    if (opts.unoDir) {
      const dir = resolve(opts.unoDir);
      mkdirSync(dir, { recursive: true });
      for (const { module } of allMods) {
        const modGraph = resolveModuleGraph(solution, module.id, module.graph);
        const modName = sanitizeIdent(module.name, 'Module');
        if (opts.unoMode === 'mvvm_xaml') {
          const bundle = generateUnoMvvmXamlBundle({ ...modGraph, title: modName });
          const vmPath = resolve(dir, `${modName}ViewModel.cs`);
          const xamlPath = resolve(dir, `${modName}Page.xaml`);
          const cbPath = resolve(dir, `${modName}Page.xaml.cs`);
          writeFileSync(vmPath, bundle.viewModelCs, 'utf8');
          writeFileSync(xamlPath, bundle.viewXaml, 'utf8');
          writeFileSync(cbPath, bundle.viewCodeBehindCs, 'utf8');
          emittedFiles.push(vmPath, xamlPath, cbPath);
        } else {
          const csPath = resolve(dir, `${modName}Component.cs`);
          writeFileSync(csPath, generateUnoReactorCs(modGraph), 'utf8');
          emittedFiles.push(csPath);
        }
      }
      if (opts.format === 'text') console.log(`  → Wrote ${allMods.length} Uno Platform 7 module(s) (${opts.unoMode}) under ${dir}`);
    }
    if (opts.ferroDir) {
      const dir = resolve(opts.ferroDir);
      mkdirSync(dir, { recursive: true });
      for (const { module } of allMods) {
        const modGraph = resolveModuleGraph(solution, module.id, module.graph);
        const modName = sanitizeIdent(module.name, 'Module');
        if (opts.ferroSyntax === 'mvvm_xaml') {
          const bundle = generateFerroUIMvvmXamlBundle({ ...modGraph, title: modName });
          const xamlPath = resolve(dir, `${bundle.appIdent}View.xaml`);
          const vmPath = resolve(dir, `${bundle.modSnake}_view_model.rs`);
          const viewPath = resolve(dir, `${bundle.modSnake}_view.rs`);
          writeFileSync(xamlPath, bundle.viewXaml, 'utf8');
          writeFileSync(vmPath, bundle.viewModelRs, 'utf8');
          writeFileSync(viewPath, bundle.viewRs, 'utf8');
          emittedFiles.push(xamlPath, vmPath, viewPath);
        } else {
          const rsPath = resolve(dir, `${modName}.rs`);
          writeFileSync(rsPath, generateFerroUIRs(modGraph, { syntax: opts.ferroSyntax }), 'utf8');
          emittedFiles.push(rsPath);
        }
      }
      if (opts.format === 'text') console.log(`  → Wrote ${allMods.length} FerroUI module(s) (${opts.ferroSyntax}) under ${dir}`);
    }
    if (opts.ferroProjectOut) {
      const target = resolve(opts.ferroProjectOut);
      const ferroOpts = { ...defaultCodegenRegistry.getDefaultOptions('ferroui'), ...(opts.targetOptions['ferroui'] || {}), syntax: opts.ferroSyntax };
      if (target.endsWith('.zip')) {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, defaultCodegenRegistry.generateSolutionProjectZip('ferroui', solution, ferroOpts));
        emittedFiles.push(target);
        if (opts.format === 'text') console.log(`  → Wrote FerroUI Solution ZIP (${opts.ferroSyntax}): ${target}`);
      } else {
        const files = defaultCodegenRegistry.generateSolutionProject('ferroui', solution, ferroOpts);
        for (const [rel, content] of Object.entries(files)) {
          const out = resolve(target, rel);
          mkdirSync(dirname(out), { recursive: true });
          writeFileSync(out, content, 'utf8');
          emittedFiles.push(out);
        }
        if (opts.format === 'text') console.log(`  → Wrote FerroUI Solution (${opts.ferroSyntax}, ${Object.keys(files).length} files) to ${target}`);
      }
    }
    if (opts.unoProjectOut) {
      const target = resolve(opts.unoProjectOut);
      const unoOpts = { ...defaultCodegenRegistry.getDefaultOptions('uno_reactor'), ...(opts.targetOptions['uno_reactor'] || {}), mode: opts.unoMode };
      if (target.endsWith('.zip')) {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, defaultCodegenRegistry.generateSolutionProjectZip('uno_reactor', solution, unoOpts));
        emittedFiles.push(target);
        if (opts.format === 'text') console.log(`  → Wrote Uno Platform 7 Solution ZIP (${opts.unoMode}): ${target}`);
      } else {
        const files = defaultCodegenRegistry.generateSolutionProject('uno_reactor', solution, unoOpts);
        for (const [rel, content] of Object.entries(files)) {
          const out = resolve(target, rel);
          mkdirSync(dirname(out), { recursive: true });
          writeFileSync(out, content, 'utf8');
          emittedFiles.push(out);
        }
        if (opts.format === 'text') console.log(`  → Wrote Uno Platform 7 Solution (${opts.unoMode}, ${Object.keys(files).length} files) to ${target}`);
      }
    }
    if (opts.reactProjectOut) {
      const target = resolve(opts.reactProjectOut);
      const reactOpts = { ...defaultCodegenRegistry.getDefaultOptions('react'), ...(opts.targetOptions['react'] || {}) };
      if (target.endsWith('.zip')) {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, defaultCodegenRegistry.generateSolutionProjectZip('react', solution, reactOpts));
        emittedFiles.push(target);
        if (opts.format === 'text') console.log(`  → Wrote React Solution ZIP: ${target}`);
      } else {
        const files = defaultCodegenRegistry.generateSolutionProject('react', solution, reactOpts);
        for (const [rel, content] of Object.entries(files)) {
          const out = resolve(target, rel);
          mkdirSync(dirname(out), { recursive: true });
          writeFileSync(out, content, 'utf8');
          emittedFiles.push(out);
        }
        if (opts.format === 'text') console.log(`  → Wrote React Solution (${Object.keys(files).length} files) to ${target}`);
      }
    }
    if (opts.prototypeOut) {
      const outPath = resolve(opts.prototypeOut);
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, generatePrototypeHtml(solution), 'utf8');
      emittedFiles.push(outPath);
      if (opts.format === 'text') console.log(`  → Wrote Connected Prototype HTML: ${outPath}`);
    }
    for (const tp of opts.targetProjects) {
      const plugin = defaultCodegenRegistry.require(tp.targetId);
      const tOpts = { ...defaultCodegenRegistry.getDefaultOptions(plugin.id), ...(opts.targetOptions[plugin.id] || {}) };
      const outTarget = resolve(tp.outPath);
      if (outTarget.endsWith('.zip')) {
        mkdirSync(dirname(outTarget), { recursive: true });
        writeFileSync(outTarget, defaultCodegenRegistry.generateSolutionProjectZip(plugin.id, solution, tOpts));
        emittedFiles.push(outTarget);
        if (opts.format === 'text') console.log(`  → Wrote ${plugin.label} Solution ZIP: ${outTarget}`);
      } else {
        const files = defaultCodegenRegistry.generateSolutionProject(plugin.id, solution, tOpts);
        for (const [rel, content] of Object.entries(files)) {
          const out = resolve(outTarget, rel);
          mkdirSync(dirname(out), { recursive: true });
          writeFileSync(out, content, 'utf8');
          emittedFiles.push(out);
        }
        if (opts.format === 'text') console.log(`  → Wrote ${plugin.label} Solution (${Object.keys(files).length} files) to ${outTarget}`);
      }
    }
    if (opts.exportDir) {
      const ids = opts.targets.length > 0 ? opts.targets : defaultCodegenRegistry.listIds();
      const { files, manifest } = defaultCodegenRegistry.generateExportAllFiles({ kind: 'solution', solution }, ids, opts.targetOptions);
      const rootDir = resolve(opts.exportDir);
      for (const [rel, content] of Object.entries(files)) {
        const out = resolve(rootDir, rel);
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, content, 'utf8');
        emittedFiles.push(out);
      }
      if (opts.format === 'text') {
        console.log(`  → Exported Solution across ${manifest.length} target(s) (${Object.keys(files).length} files) to ${rootDir}`);
      }
    }
    if (opts.coverageReport) {
      const mods = getAllModules(solution);
      const merged: SpecGraph = {
        title: solution.name,
        nodes: mods.flatMap((m) => m.module.graph.nodes),
        edges: mods.flatMap((m) => m.module.graph.edges)
      };
      const cov = auditGraphFeatureCoverage(merged);
      if (opts.format === 'json') {
        console.log(JSON.stringify({ solution: solution.name, modules: mods.length, coverage: cov, targetCount: defaultCodegenRegistry.listIds().length }, null, 2));
      } else {
        console.log(
          `  ✓ Solution Coverage: ${cov.coveragePct}% (${cov.coveredNodes}/${cov.totalNodes} nodes · ${cov.atomicCount} Tier-0 atoms · ${cov.activeDomains.length} domains) across ${defaultCodegenRegistry.listIds().length} targets`
        );
      }
    }
    if (opts.exportAllZip) {
      const ids = opts.targets.length > 0 ? opts.targets : defaultCodegenRegistry.listIds();
      const outZip = resolve(opts.exportAllZip);
      mkdirSync(dirname(outZip), { recursive: true });
      writeFileSync(outZip, defaultCodegenRegistry.generateExportAllZip({ kind: 'solution', solution }, ids, opts.targetOptions));
      emittedFiles.push(outZip);
      if (opts.format === 'text') console.log(`  → Wrote Solution Multi-Target Export-All ZIP (${ids.length} targets): ${outZip}`);
    }
    if (opts.exportFigOut) {
      const art = exportDesignFile(solution, 'figma_fig', { mode: opts.designMode, fileName: solution.name });
      const out = resolve(opts.exportFigOut);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, art.bytes);
      emittedFiles.push(out);
      if (opts.format === 'text') console.log(`  → Wrote Multi-Page Solution Figma Binary (.fig, ${art.bytes.length} bytes): ${out}`);
    }
    if (opts.exportSketchOut) {
      const art = exportDesignFile(solution, 'sketch', { mode: opts.designMode, fileName: solution.name });
      const out = resolve(opts.exportSketchOut);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, art.bytes);
      emittedFiles.push(out);
      if (opts.format === 'text') console.log(`  → Wrote Multi-Page Solution Sketch Archive (.sketch, ${art.bytes.length} bytes): ${out}`);
    }
  }

  return {
    ok,
    report: {
      mode: 'solution',
      solutionName: solution.name,
      projectCount: solution.projects.length,
      totalModuleCount: slnResult.totalModuleCount,
      verifiedModuleCount: slnResult.verifiedModuleCount,
      workflowCount: solution.workflows.length,
      ok,
      errorCount: slnResult.errorCount,
      warningCount: slnResult.warningCount,
      durationMs: slnResult.durationMs,
      emittedFiles,
      diagnostics: slnResult.diagnostics
    }
  };
}

function runOnce(opts: CliOptions): boolean {
  if (opts.listTargets) {
    const groups = defaultCodegenRegistry.listByCategory();
    if (opts.format === 'json') {
      console.log(
        JSON.stringify(
          {
            ok: true,
            totalTargets: defaultCodegenRegistry.listIds().length,
            categories: groups.map((g) => ({
              category: g.category,
              label: g.label,
              targets: g.plugins.map((p) => ({
                id: p.id,
                label: p.label,
                shortLabel: p.shortLabel,
                platformSummary: p.platformSummary,
                aliases: p.aliases || [],
                options: defaultCodegenRegistry.getEffectiveOptionsSchema(p.id)
              }))
            }))
          },
          null,
          2
        )
      );
    } else {
      console.log(`LeanUI Registered CodeGen Targets (${defaultCodegenRegistry.listIds().length} total):\n`);
      for (const g of groups) {
        console.log(`  [${g.label}]`);
        for (const p of g.plugins) {
          const optsStr = defaultCodegenRegistry.getEffectiveOptionsSchema(p.id).map((o) => `${o.key}=${o.defaultValue}`).join(', ');
          console.log(`    - ${p.id.padEnd(15)} ${p.label} ${optsStr ? `(${optsStr})` : ''}`);
        }
        console.log('');
      }
    }
    return true;
  }

  if (opts.newSolutionTemplate) {
    const sln = createSolutionFromTemplate(opts.newSolutionTemplate, opts.solutionName || 'NewLeanUISolution');
    const outFile = resolve(opts.outPath || `${sanitizeIdent(sln.name, 'LeanUISolution')}.leanui-sln.json`);
    mkdirSync(dirname(outFile), { recursive: true });
    writeFileSync(outFile, serializeSolution(sln), 'utf8');
    const { ok, report } = processSolution(sln, opts);
    if (opts.format === 'json') {
      console.log(JSON.stringify({ ...report, createdFile: outFile, templateId: opts.newSolutionTemplate, ok }, null, 2));
    } else {
      console.log(`  → Created Solution '${sln.name}' from template '${opts.newSolutionTemplate}': ${outFile}`);
    }
    return ok;
  }

  if (opts.solution || opts.defaultSolution) {
    const solution: LeanUISolution = opts.solution
      ? parseAndNormalizeSolution(readFileSync(resolve(opts.solution), 'utf8'))
      : createDefaultSolution();
    const { ok, report } = processSolution(solution, opts);
    let finalOk = ok;
    let leanVerified: boolean | undefined;
    if (finalOk && opts.verifyLean) {
      leanVerified = runLakeVerify(opts.leanProjectDir, opts.format === 'json');
      if (!leanVerified) finalOk = false;
    }
    if (opts.format === 'json') {
      console.log(JSON.stringify({ ...report, ...(leanVerified !== undefined ? { leanVerified } : {}), ok: finalOk }, null, 2));
    }
    return finalOk;
  }

  const graphs: SpecGraph[] = [];
  let importDesignReport: Record<string, unknown> | undefined;
  if (opts.importDesign) {
    const absPath = resolve(opts.importDesign);
    const rawBuf = readFileSync(absPath);
    const bytes = new Uint8Array(rawBuf.buffer, rawBuf.byteOffset, rawBuf.byteLength);
    const imported = importDesignFile(bytes, {
      fileName: absPath.split(/[\\/]/).pop() || 'design',
      pageIndex: opts.pageIndex
    });
    if (opts.outPath) {
      const outFile = resolve(opts.outPath);
      mkdirSync(dirname(outFile), { recursive: true });
      writeFileSync(outFile, JSON.stringify(imported.graph, null, 2), 'utf8');
      if (opts.format === 'text') console.log(`  → Imported ${imported.format} -> LeanUI SpecGraph: ${outFile}`);
    } else if (opts.format === 'text') {
      console.log(`  → ${imported.summary}`);
    }
    importDesignReport = {
      sourceFile: absPath,
      detectedFormat: imported.format,
      stats: imported.stats,
      auditScore: imported.audit.score,
      warnings: imported.warnings,
      summary: imported.summary,
      ...(opts.outPath ? { outFile: resolve(opts.outPath) } : {})
    };
    graphs.push(imported.graph);
  } else if (opts.input) {
    const raw = readFileSync(resolve(opts.input), 'utf8');
    graphs.push(JSON.parse(raw) as SpecGraph);
  } else if (opts.preset) {
    const preset = PRESETS[opts.preset];
    if (!preset) {
      const msg = `Unknown preset '${opts.preset}'. Available: ${Object.keys(PRESETS).join(', ')}`;
      if (opts.format === 'json') {
        console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
      } else {
        console.error(msg);
      }
      return false;
    }
    graphs.push(preset);
  } else if (opts.all) {
    graphs.push(...PRESET_LIST);
  } else if (!opts.verifyLean) {
    const msg = 'Specify --all, --preset <key>, --input <file.json>, --solution <file.json>, --default-solution, or --verify-lean. Use --help for usage.';
    if (opts.format === 'json') {
      console.log(JSON.stringify({ ok: false, error: msg }, null, 2));
    } else {
      console.error(msg);
    }
    return false;
  }

  const reports: GraphRunReport[] = [];
  let ok = true;
  for (const g of graphs) {
    const rep = processGraph(g, opts);
    reports.push(rep);
    if (!rep.ok) ok = false;
  }

  let leanVerified: boolean | undefined;
  if (ok && opts.verifyLean) {
    leanVerified = runLakeVerify(opts.leanProjectDir, opts.format === 'json');
    if (!leanVerified) ok = false;
  }

  if (opts.format === 'json') {
    console.log(
      JSON.stringify(
        {
          mode: 'graphs',
          ok,
          totalGraphs: reports.length,
          totalErrors: reports.reduce((s, r) => s + r.errorCount, 0),
          totalWarnings: reports.reduce((s, r) => s + r.warningCount, 0),
          ...(leanVerified !== undefined ? { leanVerified } : {}),
          ...(importDesignReport ? { importDesign: importDesignReport } : {}),
          graphs: reports
        },
        null,
        2
      )
    );
  }

  return ok;
}

const DESKTOP_SUBCOMMANDS = new Set([
  'shell', 'repl', 'doctor', 'new', 'bootstrap', 'init', 'sln', 'project', 'module',
  'canvas', 'targets', 'codegen', 'build', 'pkg', 'verify', 'prove', 'test',
  'llvm', 'lang', 'lui', 'debug', 'sim', 'trace', 'git', 'vcs', 'tui', 'preview', 'vfs'
]);

function flushVfsPrefixToDisk(engine: LeanUIShellEngine, vfsPrefix: string, diskDir: string): number {
  const map = engine.vfs.exportFileMap(vfsPrefix);
  let count = 0;
  for (const [relPath, content] of Object.entries(map)) {
    const abs = resolve(diskDir, relPath);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content, 'utf8');
    count++;
  }
  return count;
}

function createDesktopShellEngine(solutionFile?: string): { engine: LeanUIShellEngine; getSolution: () => LeanUISolution } {
  const candidatePath = solutionFile ? resolve(solutionFile) : resolve(process.cwd(), 'solution.leanui-sln.json');
  let activeSolution: LeanUISolution = existsSync(candidatePath)
    ? parseAndNormalizeSolution(readFileSync(candidatePath, 'utf8'))
    : createDefaultSolution();
  let activeModuleId = activeSolution.activeModuleId || getAllModules(activeSolution)[0]?.module.id || '';

  const host: ShellHostAdapter = {
    runtimeKind: 'desktop',
    getSolution: () => activeSolution,
    setSolution: (next) => {
      activeSolution = next;
      activeModuleId = next.activeModuleId || getAllModules(next)[0]?.module.id || '';
    },
    getActiveModuleId: () => activeModuleId,
    openModule: (mid) => {
      activeModuleId = mid;
    },
    downloadArtifact: (fileName, data) => {
      const outDir = resolve(process.cwd(), 'packages-out');
      mkdirSync(outDir, { recursive: true });
      const dest = resolve(outDir, fileName);
      writeFileSync(dest, data);
      console.log(ansi.green(`  Written archive to disk: ${dest}`));
    }
  };
  return { engine: new LeanUIShellEngine(host), getSolution: () => activeSolution };
}

async function runDesktopSubcommand(argv: string[]): Promise<boolean> {
  const slnFlagIdx = argv.indexOf('--solution');
  const slnFile = slnFlagIdx >= 0 ? argv[slnFlagIdx + 1] : undefined;
  const cleanArgv =
    slnFlagIdx >= 0
      ? argv.filter((_, idx) => idx !== slnFlagIdx && idx !== slnFlagIdx + 1)
      : argv;
  const sub = cleanArgv[0];

  const { engine, getSolution } = createDesktopShellEngine(slnFile);
  const session = engine.createSession();

  if (sub === 'shell' || sub === 'repl') {
    console.log(
      `${ansi.bold(ansi.cyan('LeanUI Interactive Desktop Terminal'))} ${ansi.dim(`(VFS mounted · ${defaultCodegenRegistry.listIds().length} targets · type 'help' or 'exit')`)}`
    );
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
      completer: (line: string) => {
        const res = completeShellInput(line, engine.vfs, session, engine.host);
        return [res.suggestions.length ? res.suggestions : [res.completed], line];
      }
    });
    const promptStr = () => `${ansi.cyan('leanui')}:${ansi.bold(session.cwd)}$ `;
    rl.setPrompt(promptStr());
    rl.prompt();

    return await new Promise<boolean>((resolvePromise) => {
      rl.on('line', async (line) => {
        const t = line.trim();
        if (t === 'exit' || t === 'quit') {
          rl.close();
          return;
        }
        const res = await engine.execute(line, session);
        if (res.clearScreen) process.stdout.write('\x1b[2J\x1b[H');
        if (res.stdout) console.log(res.stdout);
        if (res.stderr) console.error(res.stderr);
        rl.setPrompt(promptStr());
        rl.prompt();
      });
      rl.on('close', () => {
        resolvePromise(true);
      });
    });
  }

  // `leanui vfs <posix-cmd ...>` runs VFS commands directly from desktop shell
  const cmdTokens = sub === 'vfs' ? cleanArgv.slice(1) : ['leanui', ...cleanArgv];
  const line = cmdTokens.map((t) => (/\s/.test(t) ? JSON.stringify(t) : t)).join(' ');
  const res = await engine.execute(line, session);
  if (res.stdout) console.log(res.stdout);
  if (res.stderr) console.error(res.stderr);

  // If `--write` was passed (or out dir specified on build/codegen/new), flush VFS outputs to real disk!
  const writeFlag = cleanArgv.includes('--write');
  const outIdx = cleanArgv.indexOf('--out');
  if (res.exitCode === 0 && (writeFlag || (outIdx >= 0 && cleanArgv[outIdx + 1]))) {
    const outDisk = outIdx >= 0 && cleanArgv[outIdx + 1] ? resolve(cleanArgv[outIdx + 1]) : resolve(process.cwd(), 'leanui-out');
    if (sub === 'build') {
      const n = flushVfsPrefixToDisk(engine, '/workspace/dist', outDisk);
      console.log(ansi.green(`✓ Synced ${n} built file(s) to ${outDisk}`));
    } else if (sub === 'codegen') {
      const n = flushVfsPrefixToDisk(engine, '/workspace/generated', outDisk);
      console.log(ansi.green(`✓ Synced ${n} generated file(s) to ${outDisk}`));
    } else if (sub === 'llvm') {
      const n =
        flushVfsPrefixToDisk(engine, '/workspace/generated/llvm', outDisk) +
        flushVfsPrefixToDisk(engine, '/workspace/proofs', outDisk);
      console.log(ansi.green(`✓ Synced ${n} LLVM IR / proof artifact(s) to ${outDisk}`));
    } else if (sub === 'lang' || sub === 'lui') {
      const n =
        flushVfsPrefixToDisk(engine, '/workspace/src', outDisk) +
        flushVfsPrefixToDisk(engine, '/workspace/proofs', outDisk);
      console.log(ansi.green(`✓ Synced ${n} .lui / compiler proof artifact(s) to ${outDisk}`));
    } else if (sub === 'new' || sub === 'bootstrap' || sub === 'init') {
      mkdirSync(outDisk, { recursive: true });
      const dest = join(outDisk, 'solution.leanui-sln.json');
      writeFileSync(dest, serializeSolution(getSolution()), 'utf8');
      console.log(ansi.green(`✓ Wrote bootstrapped solution to ${dest}`));
    }
  }

  return res.exitCode === 0;
}

async function main() {
  const rawArgv = process.argv.slice(2);
  if (rawArgv[0] === 'profile') {
    const rest = rawArgv.slice(1);
    const presetArg = (rest.find((a) => !a.startsWith('-')) as PresetKey | undefined) || 'counter';
    const asJson = rest.includes('--json');
    const modeIdx = rest.indexOf('--mode');
    const mode = modeIdx >= 0 && rest[modeIdx + 1] ? rest[modeIdx + 1] : 'all';
    const ssIdx = rest.indexOf('--speedscope');
    const ssOut = ssIdx >= 0 && rest[ssIdx + 1] ? resolve(rest[ssIdx + 1]) : null;
    const hsIdx = rest.indexOf('--heapsnapshot');
    const hsOut = hsIdx >= 0 && rest[hsIdx + 1] ? resolve(rest[hsIdx + 1]) : null;

    const sln = createDefaultSolution();
    const graph = PRESETS[presetArg] ? clonePreset(presetArg) : clonePreset('counter');
    const dotTrace = mode === 'memory' ? null : runDotTraceProfile(sln, graph, { mode: 'timeline', frameCount: 36 });
    const dotMemory = mode === 'cpu' ? null : captureDotMemorySnapshot(sln, graph, { label: `CLI (${presetArg})` });

    if (ssOut && dotTrace) {
      mkdirSync(dirname(ssOut), { recursive: true });
      writeFileSync(ssOut, dotTrace.speedscopeJson, 'utf8');
    }
    if (hsOut && dotMemory) {
      mkdirSync(dirname(hsOut), { recursive: true });
      writeFileSync(hsOut, JSON.stringify(dotMemory, null, 2), 'utf8');
    }

    if (asJson) {
      console.log(JSON.stringify({ preset: presetArg, dotTrace, dotMemory }, null, 2));
    } else {
      console.log(`\n[LeanUI Profiler — JetBrains dotTrace & dotMemory] Preset: ${presetArg}`);
      if (dotTrace) {
        console.log(
          `  dotTrace CPU: ${dotTrace.estimatedFps} FPS (avg ${dotTrace.avgFrameMs}ms, p95 ${dotTrace.p95FrameMs}ms, total ${dotTrace.totalDurationMs}ms, ${dotTrace.totalSamples} samples)`
        );
        console.log(
          `  Top Hot Spots: ${dotTrace.hotSpots.slice(0, 4).map((h) => `${h.name}(${h.totalMs}ms)`).join(', ')}`
        );
      }
      if (dotMemory) {
        console.log(
          `  dotMemory Heap: ${(dotMemory.totalShallowBytes / 1024).toFixed(1)} KB (${dotMemory.objectCount} objects, Rule 8 CoW saved ${(dotMemory.totalCowSavedBytes / 1024).toFixed(1)} KB / ${dotMemory.cowDeduplicationPct}%)`
        );
        console.log(`  Leak Inspections: ${dotMemory.inspections.length} finding(s)`);
      }
      if (ssOut) console.log(`  ✓ Wrote Speedscope flamegraph to ${ssOut}`);
      if (hsOut) console.log(`  ✓ Wrote dotMemory heap snapshot to ${hsOut}`);
    }
    return;
  }
  if (rawArgv[0] === 'refactor') {
    const rest = rawArgv.slice(1);
    const presetArg = (rest.find((a) => !a.startsWith('-')) || 'counter') as PresetKey;
    const asJson = rest.includes('--json');
    const listOnly = rest.includes('--list');
    const doApply = rest.includes('--apply');
    const getFlag = (flag: string): string | undefined => {
      const idx = rest.indexOf(flag);
      return idx >= 0 && rest[idx + 1] ? rest[idx + 1] : undefined;
    };
    const kindArg = (getFlag('--kind') || 'ast_rename_symbol') as RefactorKind;
    const nodeArg = getFlag('--node');
    const newNameArg = getFlag('--new-name');
    const lemmaNameArg = getFlag('--lemma-name');

    if (!(presetArg in PRESETS)) {
      console.error(`[LeanUI] Unknown preset '${presetArg}'.`);
      process.exit(1);
    }
    const sln = createDefaultSolution();
    const graph = clonePreset(presetArg);
    const targetNode = nodeArg ? graph.nodes.find((n) => n.id === nodeArg || n.name === nodeArg) : graph.nodes[0];
    const targetIds = targetNode ? [targetNode.id] : [];

    if (listOnly) {
      const items = discoverAvailableRefactorings(sln, graph, { selectedNodeIds: targetIds, domain: 'all' });
      if (asJson) {
        console.log(JSON.stringify({ preset: presetArg, count: items.length, items }, null, 2));
      } else {
        console.log(`\n[LeanUI AST Refactoring Catalog] Preset: ${presetArg} (${items.length} refactorings)`);
        for (const it of items) {
          console.log(`  ${it.applicable ? '✓' : '·'} [${it.domain.padEnd(5)}] ${it.kind} — ${it.title}`);
        }
      }
      return;
    }

    const plan = planRefactoring(sln, graph, {
      kind: kindArg,
      targetNodeIds: targetIds,
      params: {
        ...(newNameArg ? { newName: newNameArg } : {}),
        ...(lemmaNameArg ? { lemmaName: lemmaNameArg } : {})
      }
    });
    const applied = doApply && plan.canApply ? applyRefactoringPlan(sln, graph, plan) : null;
    if (asJson) {
      console.log(
        JSON.stringify(
          {
            preset: presetArg,
            kind: plan.kind,
            domain: plan.domain,
            canApply: plan.canApply,
            safe: plan.safe,
            summary: plan.summary,
            proofImpact: plan.proofImpact,
            edits: plan.edits,
            luiDiff: { additions: plan.luiDiff.additions, deletions: plan.luiDiff.deletions, unifiedText: plan.luiDiff.unifiedText },
            leanDiff: { additions: plan.leanDiff.additions, deletions: plan.leanDiff.deletions, unifiedText: plan.leanDiff.unifiedText },
            applied: applied ? applied.transaction.meta : null
          },
          null,
          2
        )
      );
    } else {
      console.log(`\n[LeanUI AST Refactoring Preview] ${plan.title} (${plan.domain})`);
      console.log(`  Status: ${plan.canApply ? '✓ READY' : '✗ BLOCKED'} | ${plan.proofImpact.summary}`);
      console.log(`  Summary: ${plan.summary}`);
      console.log(`  Diffs: .lui (+${plan.luiDiff.additions}/-${plan.luiDiff.deletions}) | Lean 4 (+${plan.leanDiff.additions}/-${plan.leanDiff.deletions})`);
      if (applied) console.log(`  ✓ Applied transaction: ${applied.transaction.meta.id}`);
    }
    return;
  }
  if (rawArgv[0] === 'native-build') {
    const rest = rawArgv.slice(1);
    const presetArg = (rest.find((a) => !a.startsWith('-')) || 'counter') as PresetKey;
    const asJson = rest.includes('--json');
    const getFlag = (flag: string): string | undefined => {
      const idx = rest.indexOf(flag);
      return idx >= 0 && rest[idx + 1] ? rest[idx + 1] : undefined;
    };
    const targetArg = getFlag('--target') || 'all';
    const optArg = (getFlag('--opt') || 'O2') as NativeOptLevel;
    const outDir = getFlag('--out');

    if (!(presetArg in PRESETS)) {
      console.error(`[LeanUI] Unknown preset '${presetArg}'.`);
      process.exit(1);
    }
    const graph = clonePreset(presetArg);
    if (outDir) mkdirSync(resolve(outDir), { recursive: true });

    if (targetArg === 'all') {
      const matrix = compileGraphToAllPlatforms(graph, { optLevel: optArg });
      if (outDir) {
        for (const a of matrix.artifacts) {
          writeFileSync(resolve(outDir, a.fileName), a.bytes);
        }
        writeFileSync(resolve(outDir, matrix.releaseBundleFileName), matrix.releaseBundleZip);
      }
      if (asJson) {
        console.log(
          JSON.stringify(
            {
              preset: presetArg,
              optLevel: optArg,
              allVerified: matrix.allVerified,
              totalBytes: matrix.totalBytes,
              totalDurationMs: matrix.totalDurationMs,
              artifacts: matrix.artifacts.map((a) => ({
                target: a.target.id,
                triple: a.target.triple,
                fileName: a.fileName,
                sizeBytes: a.sizeBytes,
                sha256: a.sha256,
                emulationOk: a.emulation.ok
              }))
            },
            null,
            2
          )
        );
      } else {
        console.log(`\n[LeanUI In-Browser LLVM Native Compiler] Preset: ${presetArg} (-${optArg}) — All 5 Platforms`);
        for (const a of matrix.artifacts) {
          console.log(
            `  ✓ ${a.target.badge.padEnd(18)} ${a.fileName.padEnd(36)} ${(a.sizeBytes / 1024).toFixed(1).padStart(6)} KB  ${a.emulation.ok ? 'CPU OK' : 'CHECK'}  ${a.sha256.slice(0, 12)}`
          );
        }
        console.log(`  Total: ${(matrix.totalBytes / 1024).toFixed(1)} KB in ${matrix.totalDurationMs}ms`);
        if (outDir) console.log(`  → Wrote binaries + ${matrix.releaseBundleFileName} to ${resolve(outDir)}`);
      }
      return;
    }

    const art = compileGraphToNativeBinary(graph, targetArg as NativeTargetId, { optLevel: optArg });
    if (outDir) writeFileSync(resolve(outDir, art.fileName), art.bytes);
    if (asJson) {
      console.log(
        JSON.stringify(
          {
            preset: presetArg,
            target: art.target,
            fileName: art.fileName,
            sizeBytes: art.sizeBytes,
            sha256: art.sha256,
            emulation: art.emulation,
            headers: art.headers
          },
          null,
          2
        )
      );
    } else {
      console.log(`\n[LeanUI Native Compiler] ${art.summary}`);
      console.log(`  Triple: ${art.target.triple} | Magic: ${art.magicHex} | SHA-256: ${art.sha256.slice(0, 24)}...`);
      console.log(`  Emulator: ${art.emulation.summary}`);
      if (outDir) console.log(`  → Wrote ${resolve(outDir, art.fileName)}`);
    }
    return;
  }
  if (rawArgv[0] === 'vector') {
    const templateArg = (rawArgv[1] && !rawArgv[1].startsWith('--') ? rawArgv[1] : 'emblem_badge') as VectorTemplateId;
    const svgIdx = rawArgv.indexOf('--svg');
    const svgOut = svgIdx >= 0 ? rawArgv[svgIdx + 1] : undefined;
    const leanIdx = rawArgv.indexOf('--lean');
    const leanOut = leanIdx >= 0 ? rawArgv[leanIdx + 1] : undefined;
    const doRepair = rawArgv.includes('--repair');
    const asJson = rawArgv.includes('--json');

    let doc = createVectorDocumentFromTemplate(templateArg);
    let repairs: string[] = [];
    if (doRepair) {
      const res = autoRepairVectorDocument(doc);
      doc = res.doc;
      repairs = res.repairsApplied;
    }
    const report = verifyVectorDocument(doc);
    const svg = renderVectorDocumentToSvg(doc, { includeArtboardBg: true });
    const graph = vectorDocumentToSpecGraph(doc);

    if (svgOut) {
      mkdirSync(dirname(resolve(svgOut)), { recursive: true });
      writeFileSync(resolve(svgOut), svg, 'utf8');
    }
    if (leanOut) {
      mkdirSync(dirname(resolve(leanOut)), { recursive: true });
      writeFileSync(resolve(leanOut), report.lean4Spec, 'utf8');
    }

    if (asJson) {
      console.log(
        JSON.stringify(
          {
            template: templateArg,
            title: doc.title,
            artboard: doc.artboard,
            layerCount: doc.layers.length,
            nodeCount: doc.nodes.length,
            graphNodeCount: graph.nodes.length,
            graphEdgeCount: graph.edges.length,
            svgBytes: svg.length,
            repairsApplied: repairs,
            verification: {
              ok: report.ok,
              provedCount: report.provedCount,
              totalTheorems: report.totalTheorems,
              summary: report.summary
            }
          },
          null,
          2
        )
      );
    } else {
      console.log(`\n[LeanUI Vector Graphics Studio] ${doc.title} (${doc.artboard.width}x${doc.artboard.height}px)`);
      console.log(`  Layers: ${doc.layers.length} | Shapes: ${doc.nodes.length} | SpecGraph DAG: ${graph.nodes.length}n/${graph.edges.length}e`);
      console.log(`  Verification: ${report.summary}`);
      if (svgOut) console.log(`  → Wrote SVG (${svg.length} bytes) to ${resolve(svgOut)}`);
      if (leanOut) console.log(`  → Wrote Lean 4 spec to ${resolve(leanOut)}`);
    }
    if (!report.ok) process.exit(1);
    return;
  }
  if (rawArgv[0] === 'raster') {
    const templateArg = (rawArgv[1] && !rawArgv[1].startsWith('--') ? rawArgv[1] : 'studio_portrait_comp') as RasterTemplateId;
    const pngIdx = rawArgv.indexOf('--png');
    const pngOut = pngIdx >= 0 ? rawArgv[pngIdx + 1] : undefined;
    const leanIdx = rawArgv.indexOf('--lean');
    const leanOut = leanIdx >= 0 ? rawArgv[leanIdx + 1] : undefined;
    const doRepair = rawArgv.includes('--repair');
    const asJson = rawArgv.includes('--json');

    let doc = createRasterDocumentFromTemplate(templateArg);
    let repairs: string[] = [];
    if (doRepair) {
      const res = autoRepairRasterDocument(doc);
      doc = res.doc;
      repairs = res.repairsApplied;
    }
    const buf = compositeRasterDocument(doc);
    const report = verifyRasterDocument(doc, buf);
    const pngBytes = encodeRgbaToPng(buf);
    const graph = rasterDocumentToSpecGraph(doc);

    if (pngOut) {
      mkdirSync(dirname(resolve(pngOut)), { recursive: true });
      writeFileSync(resolve(pngOut), pngBytes);
    }
    if (leanOut) {
      mkdirSync(dirname(resolve(leanOut)), { recursive: true });
      writeFileSync(resolve(leanOut), report.lean4Spec, 'utf8');
    }

    if (asJson) {
      console.log(
        JSON.stringify(
          {
            template: templateArg,
            title: doc.title,
            canvas: doc.canvas,
            layerCount: doc.layers.length,
            graphNodeCount: graph.nodes.length,
            graphEdgeCount: graph.edges.length,
            pngBytes: pngBytes.length,
            repairsApplied: repairs,
            histogram: {
              meanLuminance: report.histogram.meanLuminance,
              dynamicRangePct: report.histogram.dynamicRangePct
            },
            verification: {
              ok: report.ok,
              provedCount: report.provedCount,
              totalTheorems: report.totalTheorems,
              summary: report.summary
            }
          },
          null,
          2
        )
      );
    } else {
      console.log(`\n[LeanUI Raster Graphics Studio] ${doc.title} (${doc.canvas.width}x${doc.canvas.height}px @ ${doc.canvas.dpi} DPI)`);
      console.log(`  Layers: ${doc.layers.length} | SpecGraph DAG: ${graph.nodes.length}n/${graph.edges.length}e | Mean Luma: ${report.histogram.meanLuminance}`);
      console.log(`  Verification: ${report.summary}`);
      if (pngOut) console.log(`  → Wrote PNG (${pngBytes.length} bytes) to ${resolve(pngOut)}`);
      if (leanOut) console.log(`  → Wrote Lean 4 spec to ${resolve(leanOut)}`);
    }
    if (!report.ok) process.exit(1);
    return;
  }
  if (rawArgv[0] === 'cad') {
    const templateArg = (rawArgv[1] && !rawArgv[1].startsWith('--') ? rawArgv[1] : 'mechanical_bracket_3d') as CadTemplateId;
    const dxfIdx = rawArgv.indexOf('--dxf');
    const dxfOut = dxfIdx >= 0 ? rawArgv[dxfIdx + 1] : undefined;
    const dwgIdx = rawArgv.indexOf('--dwg');
    const dwgOut = dwgIdx >= 0 ? rawArgv[dwgIdx + 1] : undefined;
    const ttlIdx = rawArgv.indexOf('--ttl');
    const ttlOut = ttlIdx >= 0 ? rawArgv[ttlIdx + 1] : undefined;
    const leanIdx = rawArgv.indexOf('--lean');
    const leanOut = leanIdx >= 0 ? rawArgv[leanIdx + 1] : undefined;
    const doRepair = rawArgv.includes('--repair');
    const asJson = rawArgv.includes('--json');

    let doc = createCadDocumentFromTemplate(templateArg);
    let repairs: string[] = [];
    if (doRepair) {
      const res = autoRepairCadDocument(doc);
      doc = res.doc;
      repairs = res.repairsApplied;
    }
    const report = verifyCadDocument(doc);
    const dxf = exportCadToDxf(doc);
    const dwg = exportCadToDwg(doc);
    const graph = cadDocumentToSpecGraph(doc);

    if (dxfOut) { mkdirSync(dirname(resolve(dxfOut)), { recursive: true }); writeFileSync(resolve(dxfOut), dxf, 'utf8'); }
    if (dwgOut) { mkdirSync(dirname(resolve(dwgOut)), { recursive: true }); writeFileSync(resolve(dwgOut), dwg); }
    if (ttlOut) { mkdirSync(dirname(resolve(ttlOut)), { recursive: true }); writeFileSync(resolve(ttlOut), report.ontology.rdfTurtle, 'utf8'); }
    if (leanOut) { mkdirSync(dirname(resolve(leanOut)), { recursive: true }); writeFileSync(resolve(leanOut), report.lean4Spec, 'utf8'); }

    if (asJson) {
      console.log(JSON.stringify({
        template: templateArg,
        title: doc.title,
        dxfVersion: doc.dxfVersion,
        units: doc.units,
        layerCount: doc.layers.length,
        entityCount: doc.entities.length,
        graphNodeCount: graph.nodes.length,
        totalVolumeMm3: report.totalVolumeMm3,
        dxfChars: dxf.length,
        dwgBytes: dwg.length,
        owlTriples: report.ontology.totalTripleCount,
        repairsApplied: repairs,
        verification: { ok: report.ok, provedCount: report.provedCount, totalTheorems: report.totalTheorems, summary: report.summary }
      }, null, 2));
    } else {
      console.log(`\n[LeanUI 2D/3D CAD Studio] ${doc.title} (${doc.dxfVersion} · ${doc.units})`);
      console.log(`  Layers: ${doc.layers.length} | Entities: ${doc.entities.length} | 3D Vol: ${report.totalVolumeMm3} ${doc.units}³ | OWL Triples: ${report.ontology.totalTripleCount}`);
      console.log(`  Verification: ${report.summary}`);
      if (dxfOut) console.log(`  → Wrote DXF (${dxf.length} chars) to ${resolve(dxfOut)}`);
      if (dwgOut) console.log(`  → Wrote Binary DWG (${dwg.length} bytes) to ${resolve(dwgOut)}`);
      if (ttlOut) console.log(`  → Wrote RDF Turtle to ${resolve(ttlOut)}`);
      if (leanOut) console.log(`  → Wrote Lean 4 spec to ${resolve(leanOut)}`);
    }
    if (!report.ok) process.exit(1);
    return;
  }
  if (rawArgv[0] === 'ontology') {
    const presetArg = (rawArgv[1] && !rawArgv[1].startsWith('--') ? rawArgv[1] : 'counter') as PresetKey;
    const ttlIdx = rawArgv.indexOf('--ttl');
    const ttlOut = ttlIdx >= 0 ? rawArgv[ttlIdx + 1] : undefined;
    const jldIdx = rawArgv.indexOf('--jsonld');
    const jldOut = jldIdx >= 0 ? rawArgv[jldIdx + 1] : undefined;
    const leanIdx = rawArgv.indexOf('--lean');
    const leanOut = leanIdx >= 0 ? rawArgv[leanIdx + 1] : undefined;
    const asJson = rawArgv.includes('--json');

    const graph = clonePreset(presetArg);
    const report = analyzeSpecGraphOntology(graph);
    if (ttlOut) { mkdirSync(dirname(resolve(ttlOut)), { recursive: true }); writeFileSync(resolve(ttlOut), report.rdfTurtle, 'utf8'); }
    if (jldOut) { mkdirSync(dirname(resolve(jldOut)), { recursive: true }); writeFileSync(resolve(jldOut), report.jsonLd, 'utf8'); }
    if (leanOut) { mkdirSync(dirname(resolve(leanOut)), { recursive: true }); writeFileSync(resolve(leanOut), report.lean4OntologySpec, 'utf8'); }

    if (asJson) {
      console.log(JSON.stringify({
        preset: presetArg,
        consistencyOk: report.consistencyOk,
        individualCount: report.individualCount,
        explicitTripleCount: report.explicitTripleCount,
        inferredTripleCount: report.inferredTripleCount,
        totalTripleCount: report.totalTripleCount,
        contradictions: report.contradictions,
        summary: report.summary
      }, null, 2));
    } else {
      console.log(`\n[LeanUI Semantic Ontology Analyzer] Preset: ${presetArg}`);
      console.log(`  ${report.summary}`);
      if (ttlOut) console.log(`  → Wrote RDF Turtle to ${resolve(ttlOut)}`);
      if (jldOut) console.log(`  → Wrote JSON-LD to ${resolve(jldOut)}`);
      if (leanOut) console.log(`  → Wrote Lean 4 Ontology spec to ${resolve(leanOut)}`);
    }
    if (!report.consistencyOk) process.exit(1);
    return;
  }
  if (rawArgv[0] === 'pdf') {
    const templateArg = (rawArgv[1] && !rawArgv[1].startsWith('--') ? rawArgv[1] : 'technical_spec_report') as PdfTemplateId;
    const pdfIdx = rawArgv.indexOf('--pdf');
    const pdfOut = pdfIdx >= 0 ? rawArgv[pdfIdx + 1] : undefined;
    const svgIdx = rawArgv.indexOf('--svg');
    const svgOut = svgIdx >= 0 ? rawArgv[svgIdx + 1] : undefined;
    const ttlIdx = rawArgv.indexOf('--ttl');
    const ttlOut = ttlIdx >= 0 ? rawArgv[ttlIdx + 1] : undefined;
    const leanIdx = rawArgv.indexOf('--lean');
    const leanOut = leanIdx >= 0 ? rawArgv[leanIdx + 1] : undefined;
    const doRepair = rawArgv.includes('--repair');
    const asJson = rawArgv.includes('--json');

    let doc = createPdfDocumentFromTemplate(templateArg);
    let fixes: string[] = [];
    if (doRepair) {
      const res = autoRepairPdfDocument(doc);
      doc = res.doc;
      fixes = res.fixes;
    }
    const report = verifyPdfDocument(doc);
    const bytes = encodePdfDocumentToBytes(doc);
    const inspection = inspectPdfBinary(bytes);
    const svg = renderPdfPageToSvg(doc, 0, { interactive: false, showSelection: false });
    const graph = pdfDocumentToSpecGraph(doc);

    if (pdfOut) { mkdirSync(dirname(resolve(pdfOut)), { recursive: true }); writeFileSync(resolve(pdfOut), bytes); }
    if (svgOut) { mkdirSync(dirname(resolve(svgOut)), { recursive: true }); writeFileSync(resolve(svgOut), svg, 'utf8'); }
    if (ttlOut) { mkdirSync(dirname(resolve(ttlOut)), { recursive: true }); writeFileSync(resolve(ttlOut), report.ontology.rdfTurtle, 'utf8'); }
    if (leanOut) { mkdirSync(dirname(resolve(leanOut)), { recursive: true }); writeFileSync(resolve(leanOut), report.lean4Spec, 'utf8'); }

    if (asJson) {
      console.log(JSON.stringify({
        template: templateArg,
        title: doc.metadata.title,
        conformance: doc.metadata.conformance,
        pages: doc.pages.length,
        layers: doc.layers.length,
        elements: report.elementCount,
        acroForms: report.acroFormFieldCount,
        graphNodes: graph.nodes.length,
        inspection,
        provedCount: report.provedCount,
        ok: report.ok,
        fixes,
        summary: report.summary
      }, null, 2));
    } else {
      console.log(`\n[LeanUI Dual-Mode PDF Studio] ${doc.metadata.title} (${doc.metadata.conformance} · PDF ${doc.metadata.pdfVersion})`);
      console.log(`  Pages: ${doc.pages.length} | OCG Layers: ${doc.layers.length} | Elements: ${report.elementCount} | AcroForms: ${report.acroFormFieldCount} | Binary: ${bytes.length} bytes`);
      console.log(`  Verification: ${report.summary}`);
      if (pdfOut) console.log(`  → Wrote Binary PDF (${bytes.length} bytes) to ${resolve(pdfOut)}`);
      if (svgOut) console.log(`  → Wrote SVG Preview to ${resolve(svgOut)}`);
      if (ttlOut) console.log(`  → Wrote RDF Turtle to ${resolve(ttlOut)}`);
      if (leanOut) console.log(`  → Wrote Lean 4 spec to ${resolve(leanOut)}`);
    }
    if (!report.ok) process.exit(1);
    return;
  }
  if (rawArgv[0] === 'markdown' || rawArgv[0] === 'md') {
    const templateArg = (rawArgv[1] && !rawArgv[1].startsWith('--') ? rawArgv[1] : 'architecture_rfc') as MarkdownTemplateId;
    const mdIdx = rawArgv.indexOf('--md');
    const mdOut = mdIdx >= 0 ? rawArgv[mdIdx + 1] : undefined;
    const htmlIdx = rawArgv.indexOf('--html');
    const htmlOut = htmlIdx >= 0 ? rawArgv[htmlIdx + 1] : undefined;
    const pdfIdx = rawArgv.indexOf('--pdf');
    const pdfOut = pdfIdx >= 0 ? rawArgv[pdfIdx + 1] : undefined;
    const ttlIdx = rawArgv.indexOf('--ttl');
    const ttlOut = ttlIdx >= 0 ? rawArgv[ttlIdx + 1] : undefined;
    const leanIdx = rawArgv.indexOf('--lean');
    const leanOut = leanIdx >= 0 ? rawArgv[leanIdx + 1] : undefined;
    const doRepair = rawArgv.includes('--repair');
    const asJson = rawArgv.includes('--json');

    let doc = createMarkdownDocumentFromTemplate(templateArg);
    let fixes: string[] = [];
    if (doRepair) {
      const res = autoRepairMarkdownDocument(doc);
      doc = res.doc;
      fixes = res.fixes;
    }
    const report = verifyMarkdownDocument(doc);
    const serialized = serializeMarkdownDocument(doc);
    const html = renderMarkdownToHtml(doc, { standalone: true });
    const graph = markdownDocumentToSpecGraph(doc);
    const pdfBytes = pdfOut ? encodePdfDocumentToBytes(markdownDocumentToPdfDocument(doc)) : undefined;

    if (mdOut) { mkdirSync(dirname(resolve(mdOut)), { recursive: true }); writeFileSync(resolve(mdOut), serialized, 'utf8'); }
    if (htmlOut) { mkdirSync(dirname(resolve(htmlOut)), { recursive: true }); writeFileSync(resolve(htmlOut), html, 'utf8'); }
    if (pdfOut && pdfBytes) { mkdirSync(dirname(resolve(pdfOut)), { recursive: true }); writeFileSync(resolve(pdfOut), pdfBytes); }
    if (ttlOut) { mkdirSync(dirname(resolve(ttlOut)), { recursive: true }); writeFileSync(resolve(ttlOut), report.ontology.rdfTurtle, 'utf8'); }
    if (leanOut) { mkdirSync(dirname(resolve(leanOut)), { recursive: true }); writeFileSync(resolve(leanOut), report.lean4Spec, 'utf8'); }

    if (asJson) {
      console.log(JSON.stringify({
        template: templateArg,
        title: doc.frontmatter.title,
        blocks: doc.blocks.length,
        stats: report.stats,
        graphNodes: graph.nodes.length,
        provedCount: report.provedCount,
        ok: report.ok,
        fixes,
        summary: report.summary
      }, null, 2));
    } else {
      console.log(`\n[LeanUI Dual-Mode Markdown Studio] ${doc.frontmatter.title} (v${doc.frontmatter.version} · GFM)`);
      console.log(`  Blocks: ${doc.blocks.length} | Words: ${report.stats.wordCount} | Headings: ${report.stats.headingCount} | Tasks: ${report.stats.taskCompleted}/${report.stats.taskTotal}`);
      console.log(`  Verification: ${report.summary}`);
      if (mdOut) console.log(`  → Wrote GFM Markdown to ${resolve(mdOut)}`);
      if (htmlOut) console.log(`  → Wrote Standalone HTML5 to ${resolve(htmlOut)}`);
      if (pdfOut && pdfBytes) console.log(`  → Wrote Binary PDF 1.7 (${pdfBytes.length} bytes) to ${resolve(pdfOut)}`);
      if (ttlOut) console.log(`  → Wrote RDF Turtle to ${resolve(ttlOut)}`);
      if (leanOut) console.log(`  → Wrote Lean 4 spec to ${resolve(leanOut)}`);
    }
    if (!report.ok) process.exit(1);
    return;
  }
  if (rawArgv[0] === 'excel' || rawArgv[0] === 'xlsx') {
    const templateArg = (rawArgv[1] && !rawArgv[1].startsWith('--') ? rawArgv[1] : 'financial_pnl_model') as ExcelTemplateId;
    const xlsxIdx = rawArgv.indexOf('--xlsx');
    const xlsxOut = xlsxIdx >= 0 ? rawArgv[xlsxIdx + 1] : undefined;
    const csvIdx = rawArgv.indexOf('--csv');
    const csvOut = csvIdx >= 0 ? rawArgv[csvIdx + 1] : undefined;
    const pdfIdx = rawArgv.indexOf('--pdf');
    const pdfOut = pdfIdx >= 0 ? rawArgv[pdfIdx + 1] : undefined;
    const ttlIdx = rawArgv.indexOf('--ttl');
    const ttlOut = ttlIdx >= 0 ? rawArgv[ttlIdx + 1] : undefined;
    const leanIdx = rawArgv.indexOf('--lean');
    const leanOut = leanIdx >= 0 ? rawArgv[leanIdx + 1] : undefined;
    const doRepair = rawArgv.includes('--repair');
    const asJson = rawArgv.includes('--json');

    let wb = createExcelWorkbookFromTemplate(templateArg);
    let fixes: string[] = [];
    if (doRepair) {
      const res = autoRepairExcelWorkbook(wb);
      wb = res.workbook;
      fixes = res.fixes;
    }
    const report = verifyExcelWorkbook(wb);
    const xlsxBytes = encodeExcelWorkbookToXlsxBytes(wb);
    const xlsxInspection = inspectXlsxBinary(xlsxBytes);
    const csv = exportExcelSheetToCsv(wb, wb.activeSheetIndex);
    const graph = excelWorkbookToSpecGraph(wb);
    const pdfBytes = pdfOut ? encodePdfDocumentToBytes(excelWorkbookToPdfDocument(wb)) : undefined;

    if (xlsxOut) { mkdirSync(dirname(resolve(xlsxOut)), { recursive: true }); writeFileSync(resolve(xlsxOut), xlsxBytes); }
    if (csvOut) { mkdirSync(dirname(resolve(csvOut)), { recursive: true }); writeFileSync(resolve(csvOut), csv, 'utf8'); }
    if (pdfOut && pdfBytes) { mkdirSync(dirname(resolve(pdfOut)), { recursive: true }); writeFileSync(resolve(pdfOut), pdfBytes); }
    if (ttlOut) { mkdirSync(dirname(resolve(ttlOut)), { recursive: true }); writeFileSync(resolve(ttlOut), report.ontology.rdfTurtle, 'utf8'); }
    if (leanOut) { mkdirSync(dirname(resolve(leanOut)), { recursive: true }); writeFileSync(resolve(leanOut), report.lean4Spec, 'utf8'); }

    if (asJson) {
      console.log(JSON.stringify({
        template: templateArg,
        title: wb.title,
        sheets: wb.sheets.length,
        cellCount: report.cellCount,
        formulaCount: report.formulaCount,
        namedRangeCount: Object.keys(wb.namedRanges).length,
        chartCount: wb.charts.length,
        xlsxBytes: xlsxBytes.length,
        xlsxInspection,
        graphNodes: graph.nodes.length,
        provedCount: report.provedCount,
        ok: report.ok,
        fixes,
        summary: report.summary
      }, null, 2));
    } else {
      console.log(`\n[LeanUI Dual-Mode Microsoft Excel Studio] ${wb.title} (OOXML .xlsx)`);
      console.log(`  Sheets: ${wb.sheets.length} | Cells: ${report.cellCount} | Formulas: ${report.formulaCount} | Named Ranges: ${Object.keys(wb.namedRanges).length} | Charts: ${wb.charts.length}`);
      console.log(`  OOXML Archive: ${xlsxBytes.length} bytes (${xlsxInspection.entryCount} parts · valid=${xlsxInspection.valid})`);
      console.log(`  Verification: ${report.summary}`);
      if (xlsxOut) console.log(`  → Wrote Binary OOXML .xlsx (${xlsxBytes.length} bytes) to ${resolve(xlsxOut)}`);
      if (csvOut) console.log(`  → Wrote Active Sheet CSV to ${resolve(csvOut)}`);
      if (pdfOut && pdfBytes) console.log(`  → Wrote Binary PDF 1.7 (${pdfBytes.length} bytes) to ${resolve(pdfOut)}`);
      if (ttlOut) console.log(`  → Wrote RDF Turtle to ${resolve(ttlOut)}`);
      if (leanOut) console.log(`  → Wrote Lean 4 spec to ${resolve(leanOut)}`);
    }
    if (!report.ok) process.exit(1);
    return;
  }
  if (rawArgv[0] === 'html') {
    const templateArg = (rawArgv[1] && !rawArgv[1].startsWith('--') ? rawArgv[1] : 'saas_landing_page') as HtmlTemplateId;
    const htmlIdx = rawArgv.indexOf('--html');
    const htmlOut = htmlIdx >= 0 ? rawArgv[htmlIdx + 1] : undefined;
    const cssIdx = rawArgv.indexOf('--css');
    const cssOut = cssIdx >= 0 ? rawArgv[cssIdx + 1] : undefined;
    const pdfIdx = rawArgv.indexOf('--pdf');
    const pdfOut = pdfIdx >= 0 ? rawArgv[pdfIdx + 1] : undefined;
    const ttlIdx = rawArgv.indexOf('--ttl');
    const ttlOut = ttlIdx >= 0 ? rawArgv[ttlIdx + 1] : undefined;
    const leanIdx = rawArgv.indexOf('--lean');
    const leanOut = leanIdx >= 0 ? rawArgv[leanIdx + 1] : undefined;
    const doRepair = rawArgv.includes('--repair');
    const asJson = rawArgv.includes('--json');

    let doc = createHtmlDocumentFromTemplate(templateArg);
    let fixes: string[] = [];
    if (doRepair) {
      const res = autoRepairHtmlDocument(doc);
      doc = res.document;
      fixes = res.fixes;
    }
    const report = verifyHtmlDocument(doc);
    const htmlText = serializeHtmlDocument(doc);
    const cssText = serializeCssRules(doc.cssRules);
    const graph = htmlDocumentToSpecGraph(doc);
    const pdfBytes = pdfOut ? encodePdfDocumentToBytes(htmlDocumentToPdfDocument(doc)) : undefined;

    if (htmlOut) { mkdirSync(dirname(resolve(htmlOut)), { recursive: true }); writeFileSync(resolve(htmlOut), htmlText, 'utf8'); }
    if (cssOut) { mkdirSync(dirname(resolve(cssOut)), { recursive: true }); writeFileSync(resolve(cssOut), cssText, 'utf8'); }
    if (pdfOut && pdfBytes) { mkdirSync(dirname(resolve(pdfOut)), { recursive: true }); writeFileSync(resolve(pdfOut), pdfBytes); }
    if (ttlOut) { mkdirSync(dirname(resolve(ttlOut)), { recursive: true }); writeFileSync(resolve(ttlOut), report.ontology.rdfTurtle, 'utf8'); }
    if (leanOut) { mkdirSync(dirname(resolve(leanOut)), { recursive: true }); writeFileSync(resolve(leanOut), report.lean4Spec, 'utf8'); }

    if (asJson) {
      console.log(JSON.stringify({
        template: templateArg,
        title: doc.head.title,
        lang: doc.head.lang,
        stats: report.stats,
        graphNodes: graph.nodes.length,
        provedCount: report.provedCount,
        ok: report.ok,
        fixes,
        summary: report.summary
      }, null, 2));
    } else {
      console.log(`\n[LeanUI Dual-Mode HTML5 & Semantic Web Studio] ${doc.head.title} (lang=${doc.head.lang})`);
      console.log(`  Elements: ${report.stats.elementCount} | Landmarks: ${report.stats.landmarkCount} | Headings: ${report.stats.headingCount} | CSS Rules: ${report.stats.cssRuleCount}`);
      console.log(`  Verification: ${report.summary}`);
      if (htmlOut) console.log(`  → Wrote Standalone HTML5 (${htmlText.length} chars) to ${resolve(htmlOut)}`);
      if (cssOut) console.log(`  → Wrote CSS3 Stylesheet to ${resolve(cssOut)}`);
      if (pdfOut && pdfBytes) console.log(`  → Wrote Binary PDF 1.7 (${pdfBytes.length} bytes) to ${resolve(pdfOut)}`);
      if (ttlOut) console.log(`  → Wrote RDF Turtle to ${resolve(ttlOut)}`);
      if (leanOut) console.log(`  → Wrote Lean 4 spec to ${resolve(leanOut)}`);
    }
    if (!report.ok) process.exit(1);
    return;
  }
  if (rawArgv[0] === 'visio' || rawArgv[0] === 'vsdx') {
    const templateArg = (rawArgv[1] && !rawArgv[1].startsWith('--') ? rawArgv[1] : 'order_fulfillment_bpmn') as VisioTemplateId;
    const vsdxIdx = rawArgv.indexOf('--vsdx');
    const vsdxOut = vsdxIdx >= 0 ? rawArgv[vsdxIdx + 1] : undefined;
    const svgIdx = rawArgv.indexOf('--svg');
    const svgOut = svgIdx >= 0 ? rawArgv[svgIdx + 1] : undefined;
    const pdfIdx = rawArgv.indexOf('--pdf');
    const pdfOut = pdfIdx >= 0 ? rawArgv[pdfIdx + 1] : undefined;
    const ttlIdx = rawArgv.indexOf('--ttl');
    const ttlOut = ttlIdx >= 0 ? rawArgv[ttlIdx + 1] : undefined;
    const leanIdx = rawArgv.indexOf('--lean');
    const leanOut = leanIdx >= 0 ? rawArgv[leanIdx + 1] : undefined;
    const doRepair = rawArgv.includes('--repair');
    const asJson = rawArgv.includes('--json');

    let doc = createVisioDocumentFromTemplate(templateArg);
    let fixes: string[] = [];
    if (doRepair) {
      const res = autoRepairVisioDocument(doc);
      doc = res.document;
      fixes = res.fixes;
    }
    const report = verifyVisioDocument(doc);
    const vsdxBytes = encodeVisioDocumentToVsdxBytes(doc);
    const vsdxInspection = inspectVsdxBinary(vsdxBytes);
    const svgText = renderVisioPageToSvg(doc, doc.activePageIndex, false);
    const graph = visioDocumentToSpecGraph(doc);
    const pdfBytes = pdfOut ? encodePdfDocumentToBytes(visioDocumentToPdfDocument(doc)) : undefined;

    if (vsdxOut) { mkdirSync(dirname(resolve(vsdxOut)), { recursive: true }); writeFileSync(resolve(vsdxOut), vsdxBytes); }
    if (svgOut) { mkdirSync(dirname(resolve(svgOut)), { recursive: true }); writeFileSync(resolve(svgOut), svgText, 'utf8'); }
    if (pdfOut && pdfBytes) { mkdirSync(dirname(resolve(pdfOut)), { recursive: true }); writeFileSync(resolve(pdfOut), pdfBytes); }
    if (ttlOut) { mkdirSync(dirname(resolve(ttlOut)), { recursive: true }); writeFileSync(resolve(ttlOut), report.ontology.rdfTurtle, 'utf8'); }
    if (leanOut) { mkdirSync(dirname(resolve(leanOut)), { recursive: true }); writeFileSync(resolve(leanOut), report.lean4Spec, 'utf8'); }

    if (asJson) {
      console.log(JSON.stringify({
        template: templateArg,
        title: doc.title,
        stats: report.stats,
        vsdxBytes: vsdxBytes.length,
        vsdxInspection,
        graphNodes: graph.nodes.length,
        provedCount: report.provedCount,
        ok: report.ok,
        fixes,
        summary: report.summary
      }, null, 2));
    } else {
      console.log(`\n[LeanUI Dual-Mode Microsoft Visio Studio] ${doc.title} (OPC .vsdx)`);
      console.log(`  Pages: ${report.stats.pageCount} | Shapes: ${report.stats.shapeCount} | Connectors: ${report.stats.connectorCount} | Decisions: ${report.stats.decisionCount}`);
      console.log(`  OPC .vsdx Archive: ${vsdxBytes.length} bytes (${vsdxInspection.entryCount} parts · valid=${vsdxInspection.valid})`);
      console.log(`  Verification: ${report.summary}`);
      if (vsdxOut) console.log(`  → Wrote Binary OPC .vsdx (${vsdxBytes.length} bytes) to ${resolve(vsdxOut)}`);
      if (svgOut) console.log(`  → Wrote Active Page SVG to ${resolve(svgOut)}`);
      if (pdfOut && pdfBytes) console.log(`  → Wrote Binary PDF 1.7 (${pdfBytes.length} bytes) to ${resolve(pdfOut)}`);
      if (ttlOut) console.log(`  → Wrote RDF Turtle to ${resolve(ttlOut)}`);
      if (leanOut) console.log(`  → Wrote Lean 4 spec to ${resolve(leanOut)}`);
    }
    if (!report.ok) process.exit(1);
    return;
  }
  if (rawArgv.length > 0 && DESKTOP_SUBCOMMANDS.has(rawArgv[0])) {
    const ok = await runDesktopSubcommand(rawArgv);
    if (!ok) process.exit(1);
    return;
  }

  const opts = parseArgs(rawArgv);
  const ok = runOnce(opts);

  if (opts.watchMode) {
    const targetFile = opts.input ? resolve(opts.input) : opts.solution ? resolve(opts.solution) : null;
    if (!targetFile) {
      console.error('[LeanUI] --watch requires --input <spec.leanui.json> or --solution <app.leanui-sln.json>.');
      process.exit(1);
    }
    console.log(`\n[LeanUI] Watching ${targetFile} for changes (Ctrl+C to stop)...`);
    let timer: ReturnType<typeof setTimeout> | null = null;
    watch(targetFile, () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          if (opts.format === 'text') {
            console.log(`\n[LeanUI] Change detected at ${new Date().toLocaleTimeString()} — re-running...`);
          }
          runOnce(opts);
        } catch (err) {
          console.error('[LeanUI] Watch run failed:', err instanceof Error ? err.message : String(err));
        }
      }, 150);
    });
    return;
  }

  if (!ok) {
    process.exit(1);
  }
}

void main();
