import {
  CODEGEN_CATEGORY_META,
  buildZipArchive,
  defaultCodegenRegistry,
  generateLeanSpec,
  generateSolutionLakefile,
  generateStandaloneHtml,
  generateTestProjectForTarget,
  generateUniversalE2EProject,
  listTargetTestingProfiles,
  listUniversalE2EDrivers,
  type CodegenCategory,
  type UniversalE2EDriverId,
  type UniversalE2ELanguage
} from '@leanui/codegen';
import {
  ExprEngine,
  PRESET_LIST,
  SOLUTION_TEMPLATES,
  TUI_FRAMEWORK_CHROME,
  TUI_THEMES,
  VirtualFileSystem,
  addSpatialCanvasToSolution,
  applyActionToState,
  applyVfsModuleEditToSolution,
  auditLlvmConstantTime,
  auditLlvmSecurityAndWcet,
  autoGenerateTestsForModule,
  autoGenerateTestsForSolution,
  buildTestingExampleForPreset,
  buildTestingExampleForSolutionTemplate,
  checkoutBranch,
  cloneGraph,
  commitChanges,
  compileLuiFullPipeline,
  compileLuiToSpecGraph,
  computeInitialStateMap,
  computeWorkingTreeStatus,
  convertGraphIrToLean,
  convertLlvmIrToLean,
  createBranch,
  createModuleFromGraph,
  createModuleFromTemplate,
  createProjectFromTemplate,
  createSolutionFromTemplate,
  createVcsRepository,
  deleteModuleFromSolution,
  deleteProjectFromSolution,
  escapeHtml,
  evaluateFullEnv,
  executeAndProveSampleTestingExample,
  exportTestReportToHtml,
  exportTestReportToJUnitXml,
  exportTestReportToMarkdown,
  exportTestReportToSarif,
  findModuleInSolution,
  findSpatialCanvasInSolution,
  formatLuiSource,
  generateSpatialCanvasForSolution,
  getAllModules,
  getCollectionSchemas,
  getLuiDocumentSymbols,
  getLuiInlayHints,
  getLuiSemanticTokens,
  getNodesByKind,
  listAllSampleTestingExamples,
  mountSolutionIntoVfs,
  normalizeVfsPath,
  parseAndAnalyzeLlvmIr,
  printSpecGraphToLui,
  renderGraphToTuiBuffer,
  renderLlvmCfgAscii,
  renderTuiBufferToAnsi,
  resolveModuleGraph,
  validateLlvmPassRefinement,
  runLlvmIrPasses,
  runTestSuite,
  sanitizeIdent,
  stageAllChanges,
  testSuiteToSpecGraph,
  verifyTestSuiteWithLeanProofs,
  type LeanUIModule,
  type LeanUISolution,
  type LlvmOptPassId,
  type ModuleKind,
  type PresetKey,
  type RuntimeStateMap,
  type SpatialCanvasLayoutMode,
  type SpecGraph,
  type TuiColorThemeId,
  type TuiFrameworkStyle,
  type VcsRepositoryState
} from '@leanui/core';
import { verifyGraph, verifySolution } from '@leanui/verifier';

/* =========================================================================
 * ANSI COLOR HELPERS & ISOMORPHIC ANSI -> HTML RENDERER
 * ========================================================================= */

export const ansi = {
  reset: '\x1b[0m',
  bold: (s: string) => `\x1b[1m${s}\x1b[0m`,
  dim: (s: string) => `\x1b[2m${s}\x1b[0m`,
  red: (s: string) => `\x1b[31m${s}\x1b[0m`,
  green: (s: string) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s: string) => `\x1b[33m${s}\x1b[0m`,
  blue: (s: string) => `\x1b[34m${s}\x1b[0m`,
  magenta: (s: string) => `\x1b[35m${s}\x1b[0m`,
  cyan: (s: string) => `\x1b[36m${s}\x1b[0m`,
  gray: (s: string) => `\x1b[90m${s}\x1b[0m`,
  bgBlue: (s: string) => `\x1b[44;97m${s}\x1b[0m`
};

const ANSI_16_FG: Record<number, string> = {
  30: '#1e293b', 31: '#f87171', 32: '#34d399', 33: '#fbbf24',
  34: '#60a5fa', 35: '#c084fc', 36: '#38bdf8', 37: '#e2e8f0',
  90: '#64748b', 91: '#fca5a5', 92: '#6ee7b7', 93: '#fde68a',
  94: '#93c5fd', 95: '#d8b4fe', 96: '#67e8f9', 97: '#ffffff'
};

const ANSI_16_BG: Record<number, string> = {
  40: '#0f172a', 41: '#7f1d1d', 42: '#064e3b', 43: '#78350f',
  44: '#1e3a8a', 45: '#581c87', 46: '#164e63', 47: '#475569',
  100: '#334155', 101: '#991b1b', 102: '#065f46', 103: '#92400e',
  104: '#1d4ed8', 105: '#7e22ce', 106: '#0e7490', 107: '#64748b'
};

/** Strips ANSI SGR escape sequences (useful for piping / plain-text search / unit tests). */
export function stripAnsi(input: string): string {
  return input.replace(/\x1b\[[0-9;]*m/g, '');
}

/** Converts ANSI 16-color + 24-bit TrueColor SGR output to clean HTML spans for Studio terminals. */
export function renderAnsiToHtml(input: string): string {
  const regex = /\x1b\[([0-9;]*)m/g;
  let lastIndex = 0;
  let fg = '';
  let bg = '';
  let bold = false;
  let dim = false;
  let underline = false;
  const out: string[] = [];

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const escaped = escapeHtml(chunk);
    if (!fg && !bg && !bold && !dim && !underline) {
      out.push(escaped);
      return;
    }
    const styles: string[] = [];
    if (fg) styles.push(`color:${fg}`);
    if (bg) styles.push(`background:${bg}`);
    if (bold) styles.push('font-weight:700');
    if (dim) styles.push('opacity:0.68');
    if (underline) styles.push('text-decoration:underline');
    out.push(`<span style="${styles.join(';')}">${escaped}</span>`);
  };

  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    pushText(input.slice(lastIndex, match.index));
    lastIndex = match.index + match[0].length;
    const codes = (match[1] || '0').split(';').map((n) => parseInt(n, 10));
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
      if (c === 0 || Number.isNaN(c)) {
        fg = '';
        bg = '';
        bold = false;
        dim = false;
        underline = false;
      } else if (c === 1) bold = true;
      else if (c === 2) dim = true;
      else if (c === 4) underline = true;
      else if (c === 22) { bold = false; dim = false; }
      else if (c === 24) underline = false;
      else if (c === 39) fg = '';
      else if (c === 49) bg = '';
      else if (c === 38 && codes[i + 1] === 2 && i + 4 < codes.length) {
        fg = `rgb(${codes[i + 2]},${codes[i + 3]},${codes[i + 4]})`;
        i += 4;
      } else if (c === 48 && codes[i + 1] === 2 && i + 4 < codes.length) {
        bg = `rgb(${codes[i + 2]},${codes[i + 3]},${codes[i + 4]})`;
        i += 4;
      } else if (ANSI_16_FG[c]) {
        fg = ANSI_16_FG[c];
      } else if (ANSI_16_BG[c]) {
        bg = ANSI_16_BG[c];
      }
    }
  }
  pushText(input.slice(lastIndex));
  return out.join('');
}

/* =========================================================================
 * SHELL ENVIRONMENT & HOST BRIDGE CONTRACT (BROWSER STUDIO + DESKTOP NODE)
 * ========================================================================= */

export interface ShellDebugBridge {
  isPaused: () => boolean;
  getBreakpoints: () => string[];
  toggleBreakpoint: (nodeIdOrName: string, enable?: boolean) => string;
  stepNext: () => string;
  stepBack: () => string;
  continueRun: () => string;
  getWatches: () => Array<{ expr: string; value: string }>;
  addWatch: (expr: string) => void;
  getTraceSummary: () => Array<{ step: number; action: string; diff: string; active: boolean }>;
  jumpTrace: (stepIndex: number) => string;
  clearTrace: () => void;
}

export interface ShellHostAdapter {
  getSolution: () => LeanUISolution;
  setSolution?: (solution: LeanUISolution) => void;
  getActiveModuleId: () => string;
  openModule?: (moduleId: string) => void;
  openCanvas?: (canvasId: string) => void;
  openPreviewRenderer?: (rendererIds: string[], opts?: { moduleId?: string; split?: boolean }) => void;
  listPreviewRenderers?: () => Array<{ id: string; label: string; category: string }>;
  getRuntimeState?: (moduleId: string) => RuntimeStateMap;
  setRuntimeState?: (moduleId: string, nextState: RuntimeStateMap, actionName: string) => void;
  resetRuntimeState?: (moduleId: string) => void;
  getVcs?: () => VcsRepositoryState;
  onSolutionMutated?: (reason?: string) => void;
  triggerProof?: (moduleId?: string) => Promise<string> | string;
  downloadArtifact?: (fileName: string, data: string | Uint8Array, mime?: string) => void;
  debug?: ShellDebugBridge;
  runtimeKind?: 'browser' | 'desktop';
}

export interface ShellCommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  clearScreen?: boolean;
  /** Optional raw zip/binary download or built preview HTML produced by `build`/`pkg`. */
  builtPreviewHtml?: string;
}

export interface ShellSessionState {
  cwd: string;
  env: Record<string, string>;
  history: string[];
}

const ALL_TOP_COMMANDS = [
  'leanui', 'help', 'clear', 'ls', 'll', 'cd', 'pwd', 'tree', 'cat', 'head', 'tail',
  'grep', 'find', 'mkdir', 'touch', 'cp', 'mv', 'rm', 'stat', 'wc', 'diff', 'echo',
  'env', 'export', 'history', 'build', 'codegen', 'pkg', 'verify', 'prove', 'test',
  'llvm', 'lang', 'lui', 'sln', 'project', 'module', 'canvas', 'targets', 'new', 'bootstrap', 'init',
  'debug', 'sim', 'trace', 'git', 'vcs', 'tui', 'preview', 'doctor'
];

const LEANUI_SUBCOMMANDS = [
  'help', 'doctor', 'version', 'new', 'bootstrap', 'init', 'sln', 'project', 'module',
  'canvas', 'targets', 'codegen', 'build', 'pkg', 'verify', 'prove', 'test',
  'llvm', 'lang', 'lui', 'debug', 'sim', 'trace', 'git', 'vcs', 'tui', 'preview'
];

/** Shell-aware argument tokenizer supporting quotes and `$VAR` expansion. */
export function tokenizeShellArgs(input: string, env: Record<string, string> = {}): string[] {
  const tokens: string[] = [];
  let cur = '';
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  const pushCur = () => {
    if (cur.length > 0) {
      tokens.push(cur);
      cur = '';
    }
  };

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (escaped) {
      cur += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && !inSingle) {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (!inSingle && !inDouble) {
      if (/\s/.test(ch)) {
        pushCur();
        continue;
      }
      if (ch === '>' || ch === '|' || ch === ';') {
        pushCur();
        if (ch === '>' && input[i + 1] === '>') {
          tokens.push('>>');
          i++;
        } else {
          tokens.push(ch);
        }
        continue;
      }
      if (ch === '&' && input[i + 1] === '&') {
        pushCur();
        tokens.push('&&');
        i++;
        continue;
      }
    }
    cur += ch;
  }
  pushCur();

  return tokens.map((t) =>
    t.replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (_, name: string) => env[name] ?? '')
  );
}

/** Tab autocompletion across commands, LeanUI subcommands, VFS paths, modules, projects & all 45 targets. */
export function completeShellInput(
  rawInput: string,
  vfs: VirtualFileSystem,
  session: ShellSessionState,
  host: ShellHostAdapter
): { completed: string; suggestions: string[] } {
  const parts = rawInput.split(/\s+/);
  const trailingSpace = /\s$/.test(rawInput);
  const curWord = trailingSpace ? '' : (parts[parts.length - 1] ?? '');
  const prefixWords = trailingSpace ? parts.filter(Boolean) : parts.slice(0, -1).filter(Boolean);

  let pool: string[] = [];
  if (prefixWords.length === 0) {
    pool = ALL_TOP_COMMANDS;
  } else if (prefixWords[0] === 'leanui' && prefixWords.length === 1) {
    pool = LEANUI_SUBCOMMANDS;
  } else {
    const cmd = prefixWords[0] === 'leanui' ? prefixWords[1] || '' : prefixWords[0];
    if (cmd === 'codegen' || cmd === 'build' || cmd === 'pkg' || cmd === 'targets') {
      pool = ['all', ...defaultCodegenRegistry.listIds(), 'html', 'vanilla_js', 'react', 'vue', 'angular', 'svelte', 'solid', 'nextjs', '--opt'];
    } else if (cmd === 'llvm') {
      pool = ['emit', 'verify', 'opt', 'tv', 'audit-ct', 'wcet', 'cfg', 'build', 'to-lean', 'verify-graph', '--profile', '--passes', '--triple', '--opt'];
    } else if (cmd === 'lang' || cmd === 'lui') {
      pool = ['emit', 'parse', 'format', 'check', 'prove', 'lsp-info', '--out'];
    } else if (cmd === 'tui') {
      pool = ['run', 'ratatui', 'bubbletea', 'ncurses', 'textual', 'ink', 'blessed', 'terminal_gui', '--theme', '--target'];
    } else if (cmd === 'module' || cmd === 'sim') {
      pool = ['list', 'open', 'create', 'inspect', 'nodes', 'delete', ...getAllModules(host.getSolution()).map((m) => m.module.name)];
    } else if (cmd === 'project') {
      pool = ['list', 'create', 'delete', ...host.getSolution().projects.map((p) => p.name)];
    } else if (cmd === 'preview') {
      pool = ['list', 'open', 'split', ...(host.listPreviewRenderers?.().map((r) => r.id) ?? ['web_live', 'tui_live', 'browser_bundle', 'mobile_frame', 'wireframe_a11y', 'state_matrix'])];
    } else {
      // Complete VFS paths
      const slashIdx = curWord.lastIndexOf('/');
      const dirPart = slashIdx >= 0 ? curWord.slice(0, slashIdx + 1) : '';
      const baseDir = dirPart ? normalizeVfsPath(dirPart, session.cwd) : session.cwd;
      try {
        pool = vfs.readdir(baseDir, '/').map((st) => `${dirPart}${st.name}${st.kind === 'dir' ? '/' : ''}`);
      } catch {
        pool = [];
      }
    }
  }

  const lower = curWord.toLowerCase();
  const matches = Array.from(new Set(pool)).filter((s) => s.toLowerCase().startsWith(lower)).sort();
  if (matches.length === 0) return { completed: rawInput, suggestions: [] };

  let common = matches[0];
  for (let i = 1; i < matches.length; i++) {
    let j = 0;
    while (j < common.length && j < matches[i].length && common[j] === matches[i][j]) j++;
    common = common.slice(0, j);
  }
  const before = trailingSpace ? rawInput : rawInput.slice(0, rawInput.length - curWord.length);
  const completed = `${before}${common}${matches.length === 1 && !common.endsWith('/') ? ' ' : ''}`;
  return { completed, suggestions: matches.slice(0, 24) };
}

/**
 * Unified Isomorphic LeanUI CLI & Virtual Shell Engine.
 * Identical command semantics, VFS mount, browser target bundler, formal verifier, debugger, VCS & TUI runner
 * in BOTH LeanUI Studio browser terminals AND real Node.js desktop terminals (`@leanui/cli`).
 */
export class LeanUIShellEngine {
  public readonly vfs: VirtualFileSystem;
  public readonly host: ShellHostAdapter;
  private localRuntimeStates = new Map<string, RuntimeStateMap>();
  private localVcs: VcsRepositoryState | null = null;
  private localWatches: string[] = [];

  constructor(host: ShellHostAdapter, vfs?: VirtualFileSystem) {
    this.host = host;
    this.vfs = vfs ?? new VirtualFileSystem();
    this.syncVfsFromSolution();
  }

  public syncVfsFromSolution(): void {
    const sln = this.host.getSolution();
    mountSolutionIntoVfs(this.vfs, sln);
    try {
      this.vfs.writeFile('/workspace/lakefile.lean', generateSolutionLakefile(sln), {
        cwd: '/',
        meta: { kind: 'generated', targetId: 'lean' }
      });
    } catch {
      // ignore on empty blank solutions
    }
  }

  public createSession(): ShellSessionState {
    const sln = this.host.getSolution();
    return {
      cwd: '/workspace',
      env: {
        PWD: '/workspace',
        HOME: '/workspace',
        SOLUTION: sln.name,
        RUNTIME: this.host.runtimeKind || 'browser',
        TARGET: 'html'
      },
      history: []
    };
  }

  private getVcs(): VcsRepositoryState {
    if (this.host.getVcs) return this.host.getVcs();
    if (!this.localVcs) {
      const mod = this.resolveModule();
      const baseGraph: SpecGraph = mod?.resolved ?? { title: this.host.getSolution().name, nodes: [], edges: [] };
      this.localVcs = createVcsRepository(baseGraph, { message: 'Initial workspace snapshot' });
    }
    return this.localVcs;
  }

  private resolveModule(nameOrId?: string): { projectId: string; projectName: string; module: LeanUIModule; resolved: SpecGraph } | null {
    const sln = this.host.getSolution();
    if (nameOrId) {
      const byId = findModuleInSolution(sln, nameOrId);
      if (byId) {
        return {
          projectId: byId.project.id,
          projectName: byId.project.name,
          module: byId.module,
          resolved: resolveModuleGraph(sln, byId.module.id, byId.module.graph)
        };
      }
      const lower = nameOrId.toLowerCase();
      const byName = getAllModules(sln).find(
        (m) => m.module.name.toLowerCase() === lower || m.module.name.toLowerCase().includes(lower)
      );
      if (byName) {
        return {
          projectId: byName.project.id,
          projectName: byName.project.name,
          module: byName.module,
          resolved: resolveModuleGraph(sln, byName.module.id, byName.module.graph)
        };
      }
      return null;
    }
    const activeId = this.host.getActiveModuleId() || sln.activeModuleId;
    const found = findModuleInSolution(sln, activeId) ?? getAllModules(sln)[0];
    if (!found) return null;
    return {
      projectId: found.project.id,
      projectName: found.project.name,
      module: found.module,
      resolved: resolveModuleGraph(sln, found.module.id, found.module.graph)
    };
  }

  private getModuleState(modId: string, graph: SpecGraph): RuntimeStateMap {
    if (this.host.getRuntimeState) return this.host.getRuntimeState(modId);
    let rt = this.localRuntimeStates.get(modId);
    if (!rt) {
      rt = cloneGraph(computeInitialStateMap(graph));
      this.localRuntimeStates.set(modId, rt);
    }
    return rt;
  }

  private setModuleState(modId: string, next: RuntimeStateMap, actionName: string): void {
    this.localRuntimeStates.set(modId, next);
    this.host.setRuntimeState?.(modId, next, actionName);
  }

  /** Executes a full command line (supporting `;`, `&&`, `|`, `>`, `>>`). */
  public async execute(rawLine: string, session: ShellSessionState): Promise<ShellCommandResult> {
    const trimmed = rawLine.trim();
    if (!trimmed) return { exitCode: 0, stdout: '', stderr: '' };

    session.history.push(trimmed);
    if (session.history.length > 200) session.history.shift();
    session.env.PWD = session.cwd;
    session.env.SOLUTION = this.host.getSolution().name;

    // Split raw line by unquoted `;` and `&&` first so `export X=1 && echo $X` expands dynamically per segment
    const segments: Array<{ op: 'start' | ';' | '&&'; raw: string }> = [];
    let curRaw = '';
    let nextOp: 'start' | ';' | '&&' = 'start';
    let inQuote: "'" | '"' | null = null;
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch === '\\' && inQuote !== "'" && i + 1 < trimmed.length) {
        curRaw += ch + trimmed[++i];
        continue;
      }
      if ((ch === '"' || ch === "'") && !inQuote) {
        inQuote = ch;
        curRaw += ch;
        continue;
      }
      if (ch === inQuote) {
        inQuote = null;
        curRaw += ch;
        continue;
      }
      if (!inQuote && ch === ';') {
        if (curRaw.trim()) segments.push({ op: nextOp, raw: curRaw.trim() });
        curRaw = '';
        nextOp = ';';
        continue;
      }
      if (!inQuote && ch === '&' && trimmed[i + 1] === '&') {
        if (curRaw.trim()) segments.push({ op: nextOp, raw: curRaw.trim() });
        curRaw = '';
        nextOp = '&&';
        i++;
        continue;
      }
      curRaw += ch;
    }
    if (curRaw.trim()) segments.push({ op: nextOp, raw: curRaw.trim() });
    if (segments.length === 0) return { exitCode: 0, stdout: '', stderr: '' };

    let combinedOut = '';
    let combinedErr = '';
    let lastCode = 0;
    let clearScreen = false;
    let builtPreviewHtml: string | undefined;

    for (const seg of segments) {
      if (seg.op === '&&' && lastCode !== 0) break;
      session.env.PWD = session.cwd;
      const segTokens = tokenizeShellArgs(seg.raw, session.env);
      if (segTokens.length === 0) continue;
      const res = await this.executePipeline(segTokens, session);
      if (res.clearScreen) clearScreen = true;
      if (res.builtPreviewHtml) builtPreviewHtml = res.builtPreviewHtml;
      if (res.stdout) combinedOut += (combinedOut ? '\n' : '') + res.stdout;
      if (res.stderr) combinedErr += (combinedErr ? '\n' : '') + res.stderr;
      lastCode = res.exitCode;
    }

    return { exitCode: lastCode, stdout: combinedOut, stderr: combinedErr, clearScreen, builtPreviewHtml };
  }

  private async executePipeline(tokens: string[], session: ShellSessionState): Promise<ShellCommandResult> {
    // Handle output redirection (`>` or `>>`) at end
    let redirectPath: string | null = null;
    let redirectAppend = false;
    const cleaned: string[] = [];
    for (let i = 0; i < tokens.length; i++) {
      if ((tokens[i] === '>' || tokens[i] === '>>') && tokens[i + 1]) {
        redirectAppend = tokens[i] === '>>';
        redirectPath = tokens[++i];
      } else {
        cleaned.push(tokens[i]);
      }
    }

    // Split by pipes `|`
    const stages: string[][] = [];
    let cur: string[] = [];
    for (const t of cleaned) {
      if (t === '|') {
        if (cur.length > 0) stages.push(cur);
        cur = [];
      } else {
        cur.push(t);
      }
    }
    if (cur.length > 0) stages.push(cur);
    if (stages.length === 0) return { exitCode: 0, stdout: '', stderr: '' };

    let stdinText = '';
    let lastResult: ShellCommandResult = { exitCode: 0, stdout: '', stderr: '' };
    for (const stageTokens of stages) {
      lastResult = await this.executeSingle(stageTokens, session, stdinText);
      stdinText = stripAnsi(lastResult.stdout);
      if (lastResult.exitCode !== 0) break;
    }

    if (redirectPath && lastResult.exitCode === 0) {
      try {
        const written = this.vfs.writeFile(redirectPath, `${stripAnsi(lastResult.stdout)}\n`, {
          cwd: session.cwd,
          append: redirectAppend
        });
        const modId = applyVfsModuleEditToSolution(this.vfs, this.host.getSolution(), written);
        if (modId) this.host.onSolutionMutated?.(`Updated module from VFS ${written}`);
        return { exitCode: 0, stdout: '', stderr: lastResult.stderr };
      } catch (err) {
        return { exitCode: 1, stdout: '', stderr: ansi.red(err instanceof Error ? err.message : String(err)) };
      }
    }
    return lastResult;
  }

  private async executeSingle(
    rawTokens: string[],
    session: ShellSessionState,
    stdinText: string
  ): Promise<ShellCommandResult> {
    const first = rawTokens[0];
    const isPrefixed = first === 'leanui';
    const cmd = isPrefixed ? (rawTokens[1] || 'help') : first;
    const args = isPrefixed ? rawTokens.slice(2) : rawTokens.slice(1);

    try {
      // POSIX & Virtual File System commands
      if (!isPrefixed) {
        switch (cmd) {
          case 'clear':
          case 'cls':
            return { exitCode: 0, stdout: '', stderr: '', clearScreen: true };
          case 'pwd':
            return { exitCode: 0, stdout: session.cwd, stderr: '' };
          case 'cd': {
            const target = args[0] || '/workspace';
            const next = normalizeVfsPath(target, session.cwd);
            const st = this.vfs.stat(next, '/');
            if (!st) return { exitCode: 1, stdout: '', stderr: ansi.red(`cd: no such directory: ${next}`) };
            if (st.kind !== 'dir') return { exitCode: 1, stdout: '', stderr: ansi.red(`cd: not a directory: ${next}`) };
            session.cwd = next;
            session.env.PWD = next;
            return { exitCode: 0, stdout: '', stderr: '' };
          }
          case 'ls':
          case 'll': {
            const long = cmd === 'll' || args.includes('-l') || args.includes('-la') || args.includes('-al');
            const target = args.find((a) => !a.startsWith('-')) || '.';
            const entries = this.vfs.readdir(target, session.cwd);
            if (entries.length === 0) return { exitCode: 0, stdout: ansi.dim('(empty directory)'), stderr: '' };
            if (long) {
              const lines = entries.map((e) => {
                const kind = e.kind === 'dir' ? ansi.cyan('drwxr-xr-x') : ansi.gray('-rw-r--r--');
                const size = String(e.size).padStart(8, ' ');
                const name = e.kind === 'dir' ? ansi.bold(ansi.cyan(`${e.name}/`)) : e.name;
                return `${kind}  ${size}  ${name}`;
              });
              return { exitCode: 0, stdout: lines.join('\n'), stderr: '' };
            }
            return {
              exitCode: 0,
              stdout: entries.map((e) => (e.kind === 'dir' ? ansi.cyan(`${e.name}/`) : e.name)).join('   '),
              stderr: ''
            };
          }
          case 'tree': {
            const target = args.find((a) => !a.startsWith('-')) || '.';
            const depthIdx = args.indexOf('-L');
            const depth = depthIdx >= 0 ? Math.max(1, Number(args[depthIdx + 1]) || 4) : 4;
            return { exitCode: 0, stdout: this.vfs.formatTree(target, session.cwd, depth).join('\n'), stderr: '' };
          }
          case 'cat': {
            if (args.length === 0) return { exitCode: 0, stdout: stdinText, stderr: '' };
            const chunks = args.map((p) => this.vfs.readFile(p, session.cwd));
            return { exitCode: 0, stdout: chunks.join('\n'), stderr: '' };
          }
          case 'head': {
            const nIdx = args.indexOf('-n');
            const n = nIdx >= 0 ? Math.max(1, Number(args[nIdx + 1]) || 15) : 15;
            const file = args.find((a, idx) => !a.startsWith('-') && idx !== nIdx + 1);
            const content = file ? this.vfs.readFile(file, session.cwd) : stdinText;
            return { exitCode: 0, stdout: content.split('\n').slice(0, n).join('\n'), stderr: '' };
          }
          case 'tail': {
            const nIdx = args.indexOf('-n');
            const n = nIdx >= 0 ? Math.max(1, Number(args[nIdx + 1]) || 15) : 15;
            const file = args.find((a, idx) => !a.startsWith('-') && idx !== nIdx + 1);
            const content = file ? this.vfs.readFile(file, session.cwd) : stdinText;
            const lines = content.split('\n');
            return { exitCode: 0, stdout: lines.slice(-n).join('\n'), stderr: '' };
          }
          case 'wc': {
            const file = args.find((a) => !a.startsWith('-'));
            const content = file ? this.vfs.readFile(file, session.cwd) : stdinText;
            const lines = content ? content.split('\n').length : 0;
            const words = content.trim() ? content.trim().split(/\s+/).length : 0;
            return { exitCode: 0, stdout: `${lines} lines  ${words} words  ${content.length} bytes${file ? `  ${file}` : ''}`, stderr: '' };
          }
          case 'grep': {
            const pattern = args[0];
            if (!pattern) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: grep <pattern> [path]') };
            const pathArg = args[1];
            if (!pathArg && stdinText) {
              const lower = pattern.toLowerCase();
              const hits = stdinText.split('\n').filter((ln) => ln.toLowerCase().includes(lower));
              return { exitCode: hits.length ? 0 : 1, stdout: hits.join('\n'), stderr: '' };
            }
            const matches = this.vfs.grep(pattern, pathArg || '.', session.cwd);
            if (matches.length === 0) return { exitCode: 1, stdout: ansi.dim(`No matches for '${pattern}'`), stderr: '' };
            return {
              exitCode: 0,
              stdout: matches.map((m) => `${ansi.cyan(m.path)}:${ansi.yellow(String(m.line))}: ${m.text.trim()}`).join('\n'),
              stderr: ''
            };
          }
          case 'find': {
            const root = args[0] && !args[0].startsWith('-') ? args[0] : '.';
            const nameIdx = args.indexOf('-name');
            const pattern = nameIdx >= 0 ? args[nameIdx + 1] || '' : (args[1] && !args[1].startsWith('-') ? args[1] : '');
            const found = this.vfs.find(root, pattern, session.cwd);
            return { exitCode: 0, stdout: found.join('\n'), stderr: '' };
          }
          case 'mkdir': {
            const targets = args.filter((a) => !a.startsWith('-'));
            if (!targets.length) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: mkdir <dir>') };
            const created = targets.map((t) => this.vfs.mkdir(t, session.cwd));
            return { exitCode: 0, stdout: ansi.green(`Created ${created.join(', ')}`), stderr: '' };
          }
          case 'touch': {
            const targets = args.filter((a) => !a.startsWith('-'));
            if (!targets.length) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: touch <file>') };
            for (const t of targets) {
              if (!this.vfs.exists(t, session.cwd)) this.vfs.writeFile(t, '', { cwd: session.cwd });
            }
            return { exitCode: 0, stdout: '', stderr: '' };
          }
          case 'cp': {
            const positional = args.filter((a) => !a.startsWith('-'));
            if (positional.length < 2) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: cp <src> <dst>') };
            const n = this.vfs.copy(positional[0], positional[1], session.cwd);
            return { exitCode: 0, stdout: ansi.green(`Copied ${n} file(s)`), stderr: '' };
          }
          case 'mv': {
            const positional = args.filter((a) => !a.startsWith('-'));
            if (positional.length < 2) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: mv <src> <dst>') };
            this.vfs.move(positional[0], positional[1], session.cwd);
            return { exitCode: 0, stdout: ansi.green(`Moved ${positional[0]} -> ${positional[1]}`), stderr: '' };
          }
          case 'rm': {
            const recursive = args.includes('-r') || args.includes('-rf') || args.includes('-fr');
            const targets = args.filter((a) => !a.startsWith('-'));
            if (!targets.length) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: rm [-r] <path>') };
            let total = 0;
            for (const t of targets) total += this.vfs.delete(t, { cwd: session.cwd, recursive });
            return { exitCode: 0, stdout: ansi.yellow(`Removed ${total} entry(ies)`), stderr: '' };
          }
          case 'stat': {
            const target = args[0] || '.';
            const st = this.vfs.stat(target, session.cwd);
            if (!st) return { exitCode: 1, stdout: '', stderr: ansi.red(`stat: not found: ${target}`) };
            return {
              exitCode: 0,
              stdout: [
                `${ansi.cyan('Path:')} ${st.path}`,
                `${ansi.cyan('Kind:')} ${st.kind}`,
                `${ansi.cyan('Size:')} ${st.size} bytes`,
                `${ansi.cyan('Modified:')} ${new Date(st.mtime).toISOString()}`,
                ...(st.meta ? [`${ansi.cyan('Semantic:')} ${JSON.stringify(st.meta)}`] : [])
              ].join('\n'),
              stderr: ''
            };
          }
          case 'diff': {
            if (args.length < 2) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: diff <fileA> <fileB>') };
            const aLines = this.vfs.readFile(args[0], session.cwd).split('\n');
            const bLines = this.vfs.readFile(args[1], session.cwd).split('\n');
            const max = Math.max(aLines.length, bLines.length);
            const out: string[] = [];
            for (let i = 0; i < max; i++) {
              if (aLines[i] !== bLines[i]) {
                if (aLines[i] !== undefined) out.push(ansi.red(`- ${i + 1}: ${aLines[i]}`));
                if (bLines[i] !== undefined) out.push(ansi.green(`+ ${i + 1}: ${bLines[i]}`));
              }
            }
            return { exitCode: out.length ? 1 : 0, stdout: out.length ? out.slice(0, 120).join('\n') : ansi.green('Files are identical.'), stderr: '' };
          }
          case 'echo':
            return { exitCode: 0, stdout: args.join(' '), stderr: '' };
          case 'env':
            return {
              exitCode: 0,
              stdout: Object.entries(session.env).map(([k, v]) => `${ansi.cyan(k)}=${v}`).join('\n'),
              stderr: ''
            };
          case 'export': {
            const pair = args[0] || '';
            const eq = pair.indexOf('=');
            if (eq > 0) {
              session.env[pair.slice(0, eq)] = pair.slice(eq + 1);
              return { exitCode: 0, stdout: '', stderr: '' };
            }
            return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: export KEY=VALUE') };
          }
          case 'history':
            return {
              exitCode: 0,
              stdout: session.history.map((h, i) => `${ansi.gray(String(i + 1).padStart(3, ' '))}  ${h}`).join('\n'),
              stderr: ''
            };
          default:
            break;
        }
      }

      // LeanUI Full CLI Subcommands (work both with `leanui <cmd>` and directly as `<cmd>`)
      switch (cmd) {
        case 'help':
        case '--help':
        case '-h':
          return { exitCode: 0, stdout: this.renderHelpText(), stderr: '' };
        case 'version':
        case '--version':
        case '-v':
          return { exitCode: 0, stdout: `${ansi.bold(ansi.cyan('LeanUI CLI & Shell'))} v0.1.0 (${defaultCodegenRegistry.listIds().length} targets · ${this.host.runtimeKind || 'browser'})`, stderr: '' };
        case 'doctor':
          return this.cmdDoctor();
        case 'targets':
          return this.cmdTargets(args);
        case 'sln':
          return this.cmdSolution(args);
        case 'new':
        case 'bootstrap':
        case 'init':
          return this.cmdBootstrap(cmd, args);
        case 'project':
          return this.cmdProject(args);
        case 'module':
          return this.cmdModule(args);
        case 'canvas':
          return this.cmdCanvas(args);
        case 'codegen':
          return this.cmdCodegen(args, session);
        case 'build':
          return this.cmdBuild(args, session);
        case 'pkg':
          return this.cmdPkg(args, session);
        case 'verify':
          return this.cmdVerify(args);
        case 'prove':
          return await this.cmdProve(args);
        case 'test':
          return this.cmdTest(args);
        case 'debug':
          return this.cmdDebug(args);
        case 'sim':
          return this.cmdSim(args);
        case 'trace':
          return this.cmdTrace(args);
        case 'git':
        case 'vcs':
          return this.cmdVcs(args);
        case 'tui':
          return this.cmdTui(args);
        case 'llvm':
          return this.cmdLlvm(args);
        case 'lang':
        case 'lui':
          return this.cmdLang(args);
        case 'preview':
          return this.cmdPreview(args);
        default:
          return {
            exitCode: 127,
            stdout: '',
            stderr: ansi.red(`Command not found: '${cmd}'. Type 'help' to see all Virtual FS, Build, Package, Verify, Debug, VCS & TUI commands.`)
          };
      }
    } catch (err) {
      return {
        exitCode: 1,
        stdout: '',
        stderr: ansi.red(`Error: ${err instanceof Error ? err.message : String(err)}`)
      };
    }
  }

  /* -------------------------------------------------------------------------
   * LEANUI CLI COMMAND IMPLEMENTATIONS
   * ----------------------------------------------------------------------- */

  private renderHelpText(): string {
    return [
      `${ansi.bold(ansi.cyan('LeanUI Unified Terminal & CLI'))} ${ansi.dim(`(${defaultCodegenRegistry.listIds().length} codegen targets · VFS mounted at /workspace)`)}`,
      '',
      ansi.bold('Virtual File System & Shell:'),
      '  ls, ll, tree, cd, pwd, cat, head, tail, grep, find, mkdir, touch, cp, mv, rm, stat, wc, diff, echo, env, export, history, clear',
      '  Supports pipes (|), redirects (> and >>), chaining (&& and ;), and $VAR expansion.',
      '',
      ansi.bold('Solution, Projects, Modules & Infinite Canvases:'),
      '  leanui new <name> [--template <id>]       Bootstrap a new Solution from templates',
      '  leanui sln info | list | templates | samples',
      '  leanui project list | create <name> | delete <name>',
      '  leanui module list | open <name> | create <name> [--kind screen|viewmodel|data|proof] | inspect <name> | nodes <name>',
      '  leanui canvas list | create <name> [--project <p>] [--targets lean,tsx,vue] [--layout mvvm_pipeline] | open <name>',
      '',
      ansi.bold(`Build, Codegen, Browser Bundles & Packaging (${defaultCodegenRegistry.listIds().length} Targets):`),
      '  leanui targets [--category formal|web|mobile|dotnet|native|tui|systems]',
      '  leanui codegen <target|all> [--module <name>] [--opt key=val] [--out <vfs-dir>]',
      '  leanui build [--target html|vanilla_js|react|vue|angular|svelte|solid|nextjs|all] [--module <name>] [--bundle]',
      '  leanui pkg list | init | build <target> | pack <target|all>',
      '',
      ansi.bold('Formal Verification, Tests, Live Debugger & Simulation:'),
      '  leanui verify [--module <name> | --solution]   Run formal invariant & graph verifier',
      '  leanui prove [--module <name>]                 Generate & verify Lean 4 theorems',
      '  leanui test [--module <name>]                  Execute transition & invariant checks',
      '  leanui test e2e --driver <appium|selenium|playwright|cypress|webdriverio|puppeteer|testcafe|nightwatch|all> [--lang ts|python|java|csharp]',
      '  leanui test prove [--module <name>]            Verify Lean 4 formal proof obligations for test suite',
      '  leanui test samples [--filter <q>]             List testing examples for all 66 presets & 41 solutions',
      '  leanui test sample <key>                       Execute & prove testing example for any sample project',
      '  leanui debug status | break <node> | step | back | continue | watch <expr> | eval <expr> | state',
      '  leanui sim state | actions | dispatch <action> | set <field> <value> | reset',
      '  leanui trace list | jump <step> | clear',
      '',
      ansi.bold('Version Control (VCS / Git), TUI Engine, Raw LLVM IR & Multi-Preview:'),
      '  leanui llvm emit|verify|opt|tv|audit-ct|wcet|cfg|build|to-lean|verify-graph [--triple <t>] [--opt O0..Oz] [--profile proof_carrying_assume|const_time_crypto|ebpf_wcet_safe|standard] [--passes mem2reg,instcombine,constprop,dce,simplifycfg]',
      '  leanui lang emit|parse|format|check|prove|lsp-info [<file.lui>] [--out <path>]',
      '  leanui git status | log | diff | branch [name] | checkout <branch> | commit -m "<msg>"',
      '  leanui tui run [module] [--target ratatui|bubbletea|ncurses|textual|ink|blessed|terminal_gui] [--theme dracula|nord|amber_crt|green_phosphor|dark_ansi|solarized_light]',
      '  leanui preview list | open <renderer> | split <r1,r2,...>   (e.g. preview split web_live,tui_live,mobile_frame)',
      '  leanui doctor                                  Run workspace & toolchain diagnostics'
    ].join('\n');
  }

  private cmdDoctor(): ShellCommandResult {
    const sln = this.host.getSolution();
    const mods = getAllModules(sln);
    const vfsFiles = this.vfs.listAllFiles('/workspace').length;
    const sv = verifySolution(sln);
    return {
      exitCode: sv.errorCount > 0 ? 1 : 0,
      stdout: [
        ansi.bold(ansi.cyan('LeanUI Toolchain & Workspace Doctor')),
        `  ${ansi.green('✓')} Runtime Environment : ${this.host.runtimeKind || 'browser'}`,
        `  ${ansi.green('✓')} Codegen Registry    : ${defaultCodegenRegistry.listIds().length} targets ready across 7 categories`,
        `  ${ansi.green('✓')} Active Solution     : ${sln.name} (${sln.projects.length} projects, ${mods.length} modules, ${sln.canvases?.length ?? 0} canvases)`,
        `  ${ansi.green('✓')} Virtual File System : ${vfsFiles} files mounted under /workspace`,
        `  ${sv.errorCount === 0 ? ansi.green('✓') : ansi.red('✗')} Solution Verifier   : ${sv.errorCount} errors, ${sv.warningCount} warnings`,
        `  ${ansi.green('✓')} TUI Render Engine   : 7 frameworks · 6 ANSI color themes ready`
      ].join('\n'),
      stderr: ''
    };
  }

  private cmdTargets(args: string[]): ShellCommandResult {
    const catIdx = args.indexOf('--category');
    const catFilter = catIdx >= 0 ? (args[catIdx + 1] || '').toLowerCase() : '';
    const groups = defaultCodegenRegistry.listByCategory();
    const lines: string[] = [ansi.bold(ansi.cyan(`LeanUI Codegen Targets (${defaultCodegenRegistry.listIds().length} total)`))];
    for (const g of groups) {
      if (catFilter && g.category !== catFilter && !g.label.toLowerCase().includes(catFilter)) continue;
      lines.push(`\n${ansi.bold(ansi.yellow(`${g.label} (${g.plugins.length})`))}`);
      for (const p of g.plugins) {
        const zip = p.supportsProjectZip ? ansi.green('zip') : ansi.gray('file');
        lines.push(`  ${ansi.cyan(p.id.padEnd(16, ' '))} ${p.label.padEnd(48, ' ')} [${zip}]`);
      }
    }
    return { exitCode: 0, stdout: lines.join('\n'), stderr: '' };
  }

  private cmdBootstrap(cmd: string, args: string[]): ShellCommandResult {
    const tplIdx = args.indexOf('--template');
    const tplId = tplIdx >= 0 ? args[tplIdx + 1] : (cmd === 'bootstrap' ? args[0] : 'enterprise_suite');
    const name = args.find((a, i) => !a.startsWith('-') && i !== tplIdx + 1 && (cmd !== 'bootstrap' || i > 0)) || 'LeanUIApp';
    const validTpl = SOLUTION_TEMPLATES.find((t) => t.id === tplId) || SOLUTION_TEMPLATES[0];
    const nextSln = createSolutionFromTemplate(validTpl.id, sanitizeIdent(name, 'LeanUIApp'));
    if (this.host.setSolution) {
      this.host.setSolution(nextSln);
      this.syncVfsFromSolution();
    } else {
      mountSolutionIntoVfs(this.vfs, nextSln);
    }
    return {
      exitCode: 0,
      stdout: [
        `${ansi.green('✓')} Bootstrapped Solution ${ansi.bold(nextSln.name)} from template ${ansi.cyan(validTpl.id)}`,
        `  Projects: ${nextSln.projects.length} · Modules: ${getAllModules(nextSln).length}`,
        `  Mounted live into ${ansi.cyan('/workspace')}`
      ].join('\n'),
      stderr: ''
    };
  }

  private cmdSolution(args: string[]): ShellCommandResult {
    const sub = args[0] || 'info';
    const sln = this.host.getSolution();
    if (sub === 'templates') {
      return {
        exitCode: 0,
        stdout: SOLUTION_TEMPLATES.map((t) => `${ansi.cyan(t.id.padEnd(26, ' '))} ${t.name} ${ansi.dim(`(${t.category})`)}`).join('\n'),
        stderr: ''
      };
    }
    if (sub === 'samples') {
      return {
        exitCode: 0,
        stdout: PRESET_LIST.map((p, i) => `${ansi.gray(String(i + 1).padStart(2, ' '))}. ${ansi.cyan(p.title)} (${p.nodes.length} nodes)`).join('\n'),
        stderr: ''
      };
    }
    if (sub === 'save') {
      this.syncVfsFromSolution();
      this.host.onSolutionMutated?.('Saved solution via CLI');
      return { exitCode: 0, stdout: ansi.green(`✓ Synced '${sln.name}' to /workspace/solution.leanui-sln.json`), stderr: '' };
    }
    const mods = getAllModules(sln);
    return {
      exitCode: 0,
      stdout: [
        `${ansi.bold(ansi.cyan(sln.name))} ${ansi.dim(`(id: ${sln.id})`)}`,
        `  Projects : ${sln.projects.map((p) => `${p.name} (${p.modules.length})`).join(', ')}`,
        `  Modules  : ${mods.length}`,
        `  Workflows: ${sln.workflows.length}`,
        `  Canvases : ${(sln.canvases ?? []).map((c) => c.name).join(', ') || '(none)'}`
      ].join('\n'),
      stderr: ''
    };
  }

  private cmdProject(args: string[]): ShellCommandResult {
    const sub = args[0] || 'list';
    const sln = this.host.getSolution();
    if (sub === 'list') {
      return {
        exitCode: 0,
        stdout: sln.projects
          .map((p) => `${ansi.cyan(p.name.padEnd(22, ' '))} ns=${p.namespace.padEnd(20, ' ')} modules=${p.modules.length}`)
          .join('\n'),
        stderr: ''
      };
    }
    if (sub === 'create') {
      const name = args[1];
      if (!name) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: project create <Name>') };
      const proj = createProjectFromTemplate(sln, 'feature_app', name);
      this.syncVfsFromSolution();
      this.host.onSolutionMutated?.(`Created project ${proj.name}`);
      return { exitCode: 0, stdout: ansi.green(`✓ Created project '${proj.name}' (${proj.modules.length} starter modules)`), stderr: '' };
    }
    if (sub === 'delete') {
      const name = args[1];
      const proj = sln.projects.find((p) => p.name.toLowerCase() === (name || '').toLowerCase() || p.id === name);
      if (!proj) return { exitCode: 1, stdout: '', stderr: ansi.red(`Project not found: ${name}`) };
      deleteProjectFromSolution(sln, proj.id);
      this.syncVfsFromSolution();
      this.host.onSolutionMutated?.(`Deleted project ${proj.name}`);
      return { exitCode: 0, stdout: ansi.yellow(`Deleted project '${proj.name}'`), stderr: '' };
    }
    return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: project list | create <name> | delete <name>') };
  }

  private cmdModule(args: string[]): ShellCommandResult {
    const sub = args[0] || 'list';
    const sln = this.host.getSolution();
    if (sub === 'list') {
      const mods = getAllModules(sln);
      return {
        exitCode: 0,
        stdout: mods
          .map(({ project, module }) => {
            const active = module.id === this.host.getActiveModuleId() ? ansi.green('*') : ' ';
            return `${active} ${ansi.cyan(module.name.padEnd(26, ' '))} ${module.kind.padEnd(14, ' ')} ${ansi.dim(`${project.name}/${module.folder}`)} (${module.graph.nodes.length}n)`;
          })
          .join('\n'),
        stderr: ''
      };
    }
    if (sub === 'open') {
      const res = this.resolveModule(args[1]);
      if (!res) return { exitCode: 1, stdout: '', stderr: ansi.red(`Module not found: ${args[1]}`) };
      this.host.openModule?.(res.module.id);
      return { exitCode: 0, stdout: ansi.green(`Opened module '${res.module.name}' (${res.projectName})`), stderr: '' };
    }
    if (sub === 'create') {
      const name = args[1];
      if (!name) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: module create <Name> [--kind screen|viewmodel|data|proof] [--project <proj>]') };
      const kindIdx = args.indexOf('--kind');
      const kind = (kindIdx >= 0 ? args[kindIdx + 1] : 'screen') as ModuleKind;
      const projIdx = args.indexOf('--project');
      const projHint = projIdx >= 0 ? args[projIdx + 1] : '';
      const proj =
        sln.projects.find((p) => p.name.toLowerCase() === projHint.toLowerCase() || p.id === projHint) ||
        sln.projects[0];
      if (!proj) return { exitCode: 1, stdout: '', stderr: ansi.red('No project in solution. Create a project first.') };
      const created =
        createModuleFromTemplate(sln, proj.id, kind === 'viewmodel' ? 'shared_viewmodel' : 'counter_screen', name) ||
        createModuleFromGraph(sln, proj.id, name, kind, 'Views', { title: name, nodes: [], edges: [] });
      if (!created) return { exitCode: 1, stdout: '', stderr: ansi.red('Failed to create module.') };
      this.syncVfsFromSolution();
      this.host.onSolutionMutated?.(`Created module ${created.name}`);
      this.host.openModule?.(created.id);
      return { exitCode: 0, stdout: ansi.green(`✓ Created module '${created.name}' in ${proj.name}/${created.folder}`), stderr: '' };
    }
    if (sub === 'inspect' || sub === 'nodes') {
      const res = this.resolveModule(args[1]);
      if (!res) return { exitCode: 1, stdout: '', stderr: ansi.red(`Module not found: ${args[1]}`) };
      const g = res.resolved;
      const lines = [
        `${ansi.bold(ansi.cyan(res.module.name))} (${res.module.kind} · ${res.projectName}/${res.module.folder})`,
        `  Nodes: ${g.nodes.length} · Edges: ${g.edges.length}`,
        ...g.nodes.slice(0, 40).map((n) => `  • ${ansi.yellow(n.kind.padEnd(14, ' '))} ${(n as { name?: string; text?: string }).name || (n as { text?: string }).text || n.id} ${ansi.dim(`(${n.id})`)}`)
      ];
      return { exitCode: 0, stdout: lines.join('\n'), stderr: '' };
    }
    if (sub === 'delete') {
      const res = this.resolveModule(args[1]);
      if (!res) return { exitCode: 1, stdout: '', stderr: ansi.red(`Module not found: ${args[1]}`) };
      deleteModuleFromSolution(sln, res.module.id);
      this.syncVfsFromSolution();
      this.host.onSolutionMutated?.(`Deleted module ${res.module.name}`);
      return { exitCode: 0, stdout: ansi.yellow(`Deleted module '${res.module.name}'`), stderr: '' };
    }
    return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: module list | open <name> | create <name> | inspect <name> | delete <name>') };
  }

  private cmdCanvas(args: string[]): ShellCommandResult {
    const sub = args[0] || 'list';
    const sln = this.host.getSolution();
    if (sub === 'list') {
      const list = sln.canvases ?? [];
      if (list.length === 0) return { exitCode: 0, stdout: ansi.dim('No spatial canvases yet. Run: leanui canvas create MyBoard --targets lean,tsx,vue'), stderr: '' };
      return {
        exitCode: 0,
        stdout: list
          .map((c) => `${ansi.cyan(`${c.name}.canvas`.padEnd(28, ' '))} layout=${c.layoutMode.padEnd(18, ' ')} cards=${c.cards.filter((x) => x.kind !== 'group').length}`)
          .join('\n'),
        stderr: ''
      };
    }
    if (sub === 'create') {
      const name = args[1] || `${sln.name}Canvas`;
      const targetsIdx = args.indexOf('--targets');
      const targets =
        targetsIdx >= 0 && args[targetsIdx + 1]
          ? args[targetsIdx + 1].split(',').map((s) => s.trim()).filter(Boolean)
          : ['lean', 'tsx'];
      const layoutIdx = args.indexOf('--layout');
      const layout = (layoutIdx >= 0 ? args[layoutIdx + 1] : 'mvvm_pipeline') as SpatialCanvasLayoutMode;
      const projIdx = args.indexOf('--project');
      const projHint = projIdx >= 0 ? args[projIdx + 1] : '';
      const proj = projHint ? sln.projects.find((p) => p.name.toLowerCase() === projHint.toLowerCase() || p.id === projHint) : null;

      const created = generateSpatialCanvasForSolution(sln, {
        name,
        ownerProjectId: proj?.id,
        includeAllProjects: !proj,
        projectIds: proj ? [proj.id] : [],
        layoutMode: layout,
        includeGraphs: true,
        includePreviews: true,
        codeTargets: targets,
        panels: ['debug', 'monitor', 'proofs']
      });
      addSpatialCanvasToSolution(sln, created);
      this.syncVfsFromSolution();
      this.host.onSolutionMutated?.(`Created spatial canvas ${created.name}`);
      this.host.openCanvas?.(created.id);
      return {
        exitCode: 0,
        stdout: ansi.green(`✓ Created Spatial Canvas '${created.name}.canvas' (${created.cards.filter((x) => x.kind !== 'group').length} cards · targets: ${targets.join(', ')})`),
        stderr: ''
      };
    }
    if (sub === 'open') {
      const hint = (args[1] || '').toLowerCase();
      const found =
        findSpatialCanvasInSolution(sln, args[1] || '') ||
        (sln.canvases ?? []).find((c) => c.name.toLowerCase() === hint || `${c.name}.canvas`.toLowerCase() === hint);
      if (!found) return { exitCode: 1, stdout: '', stderr: ansi.red(`Canvas not found: ${args[1]}`) };
      this.host.openCanvas?.(found.id);
      return { exitCode: 0, stdout: ansi.green(`Opened Spatial Canvas '${found.name}.canvas'`), stderr: '' };
    }
    return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: canvas list | create <name> [--project <p>] [--targets lean,tsx] | open <name>') };
  }

  private cmdCodegen(args: string[], session: ShellSessionState): ShellCommandResult {
    const rawTarget = args[0] || 'lean';
    const modIdx = args.indexOf('--module');
    const outIdx = args.indexOf('--out');
    const mod = this.resolveModule(modIdx >= 0 ? args[modIdx + 1] : undefined);
    if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No module found to generate code from.') };

    const targetIds =
      rawTarget === 'all'
        ? defaultCodegenRegistry.listIds()
        : rawTarget
            .split(',')
            .map((t) => defaultCodegenRegistry.resolveId(t.trim()))
            .filter((id) => defaultCodegenRegistry.has(id));

    if (targetIds.length === 0) {
      return { exitCode: 1, stdout: '', stderr: ansi.red(`Unknown target '${rawTarget}'. Run 'leanui targets' to list all ${defaultCodegenRegistry.listIds().length} targets.`) };
    }

    const optOverrides: Record<string, string | boolean> = {};
    for (let i = 0; i < args.length; i++) {
      if ((args[i] === '--opt' || args[i] === '--target-opt') && args[i + 1]) {
        const pair = args[++i];
        const eq = pair.indexOf('=');
        if (eq > 0) {
          const k = pair.slice(0, eq).trim();
          const v = pair.slice(eq + 1).trim();
          optOverrides[k] = v === 'true' ? true : v === 'false' ? false : v;
        }
      }
    }

    const baseOut = outIdx >= 0 ? normalizeVfsPath(args[outIdx + 1], session.cwd) : '/workspace/generated';
    const lines: string[] = [];
    let totalBytes = 0;

    for (const regId of targetIds) {
      const plugin = defaultCodegenRegistry.require(regId);
      const opts = { ...defaultCodegenRegistry.getDefaultOptions(regId), ...optOverrides };
      const fileName = plugin.getFileName(mod.resolved, opts);
      const code = defaultCodegenRegistry.generateSingle(regId, mod.resolved, opts);
      const dest = `${baseOut}/${regId}/${fileName}`;
      this.vfs.writeFile(dest, code, {
        cwd: '/',
        meta: { kind: 'generated', moduleId: mod.module.id, targetId: regId }
      });
      totalBytes += code.length;
      lines.push(`  ${ansi.green('✓')} ${ansi.cyan(regId.padEnd(15, ' '))} -> ${dest} ${ansi.dim(`(${code.length} B)`)}`);
    }

    return {
      exitCode: 0,
      stdout: [
        `${ansi.bold(`Generated ${targetIds.length} target(s) for ${mod.module.name}`)} ${ansi.dim(`(${(totalBytes / 1024).toFixed(1)} KB)`)}`,
        ...lines
      ].join('\n'),
      stderr: ''
    };
  }

  /**
   * Full Build & Browser Target Bundler (`leanui build`):
   * Verifies the graph, compiles single or multi-target bundles into `/workspace/dist/<target>/`,
   * emits runnable HTML5/Vanilla JS/React/Vue/Angular/Svelte/Solid/Next.js browser builds + manifest,
   * and returns the live built browser preview HTML for immediate inspection!
   */
  private cmdBuild(args: string[], session: ShellSessionState): ShellCommandResult {
    const t0 = Date.now();
    const tIdx = args.indexOf('--target');
    const rawTarget = tIdx >= 0 ? args[tIdx + 1] : (args[0] && !args[0].startsWith('-') ? args[0] : 'html');
    const modIdx = args.indexOf('--module');
    const outIdx = args.indexOf('--out');
    const mod = this.resolveModule(modIdx >= 0 ? args[modIdx + 1] : undefined);
    if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module to build.') };

    // Step 1: Formal Verification gate
    const vr = verifyGraph(mod.resolved);
    const errors = vr.diagnostics.filter((d) => d.severity === 'error');
    if (errors.length > 0) {
      return {
        exitCode: 1,
        stdout: '',
        stderr: [
          ansi.red(`✗ Build failed verification for '${mod.module.name}' (${errors.length} error(s)):`),
          ...errors.slice(0, 8).map((e) => `  ${ansi.red('•')} ${e.message}`)
        ].join('\n')
      };
    }

    const targets =
      rawTarget === 'all'
        ? ['html', 'vanilla_js', 'react', 'vue', 'angular', 'svelte', 'solid', 'nextjs']
        : rawTarget
            .split(',')
            .map((t) => defaultCodegenRegistry.resolveId(t.trim()))
            .filter((id) => defaultCodegenRegistry.has(id));

    if (targets.length === 0) {
      return { exitCode: 1, stdout: '', stderr: ansi.red(`Unknown build target: '${rawTarget}'`) };
    }

    const distRoot = outIdx >= 0 ? normalizeVfsPath(args[outIdx + 1], session.cwd) : '/workspace/dist';
    const builtRows: string[] = [];
    let totalFiles = 0;
    let totalBytes = 0;
    let previewHtml: string | undefined;

    for (const regId of targets) {
      const plugin = defaultCodegenRegistry.require(regId);
      const opts = defaultCodegenRegistry.getDefaultOptions(regId);
      const targetDir = `${distRoot}/${regId}`;
      let filesMap: Record<string, string> = {};

      if (plugin.supportsProjectZip && plugin.generateProject) {
        filesMap = plugin.generateProject(mod.resolved, opts);
      } else {
        const fn = plugin.getFileName(mod.resolved, opts);
        filesMap[fn] = plugin.generateSingle(mod.resolved, opts);
      }

      // Ensure every browser target build also emits a runnable `index.html` preview entry!
      if (!filesMap['index.html'] && (regId === 'html' || regId === 'vanilla_js' || regId === 'react' || regId === 'vue' || regId === 'svelte' || regId === 'solid' || regId === 'angular' || regId === 'nextjs')) {
        const standalone = generateStandaloneHtml(mod.resolved);
        filesMap['preview.bundle.html'] = standalone;
        if (!previewHtml) previewHtml = standalone;
      } else if (filesMap['index.html'] && !previewHtml) {
        previewHtml = regId === 'html' ? filesMap['index.html'] : generateStandaloneHtml(mod.resolved);
      }

      let tBytes = 0;
      for (const [rel, content] of Object.entries(filesMap)) {
        this.vfs.writeFile(`${targetDir}/${rel}`, content, {
          cwd: '/',
          meta: { kind: 'dist', moduleId: mod.module.id, targetId: regId }
        });
        tBytes += content.length;
        totalFiles++;
      }
      totalBytes += tBytes;
      builtRows.push(`  ${ansi.green('✓')} ${ansi.cyan(regId.padEnd(14, ' '))} ${String(Object.keys(filesMap).length).padStart(2, ' ')} files  ${(tBytes / 1024).toFixed(1).padStart(7, ' ')} KB  -> ${targetDir}/`);
    }

    // Write build manifest
    const manifest = {
      solution: this.host.getSolution().name,
      module: mod.module.name,
      targets,
      totalFiles,
      totalBytes,
      builtAt: new Date().toISOString()
    };
    this.vfs.writeFile(`${distRoot}/build-manifest.json`, JSON.stringify(manifest, null, 2), {
      cwd: '/',
      meta: { kind: 'dist', moduleId: mod.module.id }
    });

    const elapsedMs = Math.max(1, Date.now() - t0);
    return {
      exitCode: 0,
      builtPreviewHtml: previewHtml,
      stdout: [
        `${ansi.bold(ansi.green(`✓ Built ${mod.module.name}`))} in ${elapsedMs}ms (${totalFiles} files · ${(totalBytes / 1024).toFixed(1)} KB)`,
        ...builtRows,
        ansi.dim(`  Manifest: ${distRoot}/build-manifest.json · Inspect with 'tree ${distRoot}' or 'preview open browser_bundle'`)
      ].join('\n'),
      stderr: ''
    };
  }

  private cmdPkg(args: string[], session: ShellSessionState): ShellCommandResult {
    const sub = args[0] || 'list';
    const sln = this.host.getSolution();
    const mod = this.resolveModule();
    if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module for packaging.') };

    if (sub === 'list') {
      const files = this.vfs.listAllFiles('/workspace/packages', '/');
      if (files.length === 0) {
        return { exitCode: 0, stdout: ansi.dim('No packages built yet. Run: leanui pkg pack react  OR  leanui pkg pack all'), stderr: '' };
      }
      return {
        exitCode: 0,
        stdout: files.map((f) => `${ansi.cyan(f.path)} ${ansi.dim(`(${(f.size / 1024).toFixed(1)} KB)`)}`).join('\n'),
        stderr: ''
      };
    }

    if (sub === 'init') {
      const pkgJson = {
        name: `@leanui/${sanitizeIdent(sln.name, 'app').toLowerCase()}`,
        version: sln.version || '1.0.0',
        private: false,
        type: 'module',
        description: sln.description || `Formally verified LeanUI package for ${sln.name}`,
        scripts: {
          verify: 'leanui verify --solution',
          build: 'leanui build --target html,react,vue',
          'build:tui': 'leanui build --target ratatui,bubbletea,ink',
          prove: 'leanui prove'
        }
      };
      this.vfs.writeFile('/workspace/package.json', JSON.stringify(pkgJson, null, 2), {
        cwd: '/',
        meta: { kind: 'package' }
      });
      return { exitCode: 0, stdout: ansi.green('✓ Created /workspace/package.json'), stderr: '' };
    }

    if (sub === 'pack' || sub === 'build' || sub === 'zip') {
      const rawTarget = args[1] || 'react';
      const targetIds =
        rawTarget === 'all'
          ? defaultCodegenRegistry.listIds()
          : rawTarget
              .split(',')
              .map((t) => defaultCodegenRegistry.resolveId(t.trim()))
              .filter((id) => defaultCodegenRegistry.has(id));
      if (targetIds.length === 0) {
        return { exitCode: 1, stdout: '', stderr: ansi.red(`Unknown package target: '${rawTarget}'`) };
      }
      const bundle = defaultCodegenRegistry.generateExportAllFiles({ kind: 'graph', graph: mod.resolved }, targetIds);
      const zipBytes = buildZipArchive(bundle.files);
      const pkgName = `${sanitizeIdent(mod.module.name, 'App')}-${rawTarget === 'all' ? 'all-44' : targetIds.join('-')}.zip`;
      const manifestPath = `/workspace/packages/${pkgName}.manifest.json`;
      this.vfs.writeFile(
        manifestPath,
        JSON.stringify(
          {
            archive: pkgName,
            zipBytes: zipBytes.byteLength,
            fileCount: Object.keys(bundle.files).length,
            targets: bundle.manifest,
            createdAt: new Date().toISOString()
          },
          null,
          2
        ),
        { cwd: '/', meta: { kind: 'package', moduleId: mod.module.id } }
      );
      if (args.includes('--download') || this.host.runtimeKind === 'browser') {
        this.host.downloadArtifact?.(pkgName, zipBytes, 'application/zip');
      }
      return {
        exitCode: 0,
        stdout: [
          `${ansi.green('✓')} Packaged ${ansi.bold(pkgName)} (${(zipBytes.byteLength / 1024).toFixed(1)} KB · ${Object.keys(bundle.files).length} files across ${targetIds.length} target(s))`,
          `  Manifest: ${ansi.cyan(manifestPath)}`
        ].join('\n'),
        stderr: ''
      };
    }

    return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: pkg list | init | pack <target|all> [--download]') };
  }

  private cmdVerify(args: string[]): ShellCommandResult {
    const sln = this.host.getSolution();
    const isSolution = args.includes('--solution') || args.includes('-s');
    const modIdx = args.indexOf('--module');

    if (isSolution) {
      const res = verifySolution(sln);
      const lines = [
        `${res.errorCount === 0 ? ansi.green('✓ Solution Verified') : ansi.red('✗ Solution Verification Failed')}: ${sln.name}`,
        `  Modules: ${res.moduleResults.size} · Errors: ${res.errorCount} · Warnings: ${res.warningCount}`
      ];
      for (const [mid, mr] of res.moduleResults.entries()) {
        if (mr.errorCount > 0 || mr.warningCount > 0) {
          const m = findModuleInSolution(sln, mid)?.module.name || mid;
          lines.push(`  ${mr.errorCount > 0 ? ansi.red('✗') : ansi.yellow('⚠')} ${m}: ${mr.errorCount} err, ${mr.warningCount} warn`);
        }
      }
      return { exitCode: res.errorCount > 0 ? 1 : 0, stdout: lines.join('\n'), stderr: '' };
    }

    const mod = this.resolveModule(modIdx >= 0 ? args[modIdx + 1] : undefined);
    if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No module to verify.') };
    const vr = verifyGraph(mod.resolved);
    const errs = vr.diagnostics.filter((d) => d.severity === 'error');
    const warns = vr.diagnostics.filter((d) => d.severity === 'warning');
    const lines = [
      `${errs.length === 0 ? ansi.green('✓ Verified') : ansi.red('✗ Failed')}: ${mod.module.name} (${errs.length} err, ${warns.length} warn)`,
      ...vr.diagnostics.slice(0, 20).map((d) => `  ${d.severity === 'error' ? ansi.red('ERR') : ansi.yellow('WARN')} ${d.message}`)
    ];
    return { exitCode: errs.length > 0 ? 1 : 0, stdout: lines.join('\n'), stderr: '' };
  }

  private async cmdProve(args: string[]): Promise<ShellCommandResult> {
    const modIdx = args.indexOf('--module');
    const mod = this.resolveModule(modIdx >= 0 ? args[modIdx + 1] : undefined);
    if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No module to prove.') };
    const leanCode = generateLeanSpec(mod.resolved);
    const outPath = `/workspace/generated/lean/${sanitizeIdent(mod.module.name, 'Module')}.lean`;
    this.vfs.writeFile(outPath, leanCode, { cwd: '/', meta: { kind: 'generated', moduleId: mod.module.id, targetId: 'lean' } });

    const theorems = leanCode.match(/theorem\s+[A-Za-z0-9_']+/g) ?? [];
    let bridgeNote = '';
    if (this.host.triggerProof) {
      const msg = await this.host.triggerProof(mod.module.id);
      if (msg) bridgeNote = `\n  ${ansi.cyan('Kernel:')} ${msg}`;
    }
    return {
      exitCode: 0,
      stdout: `${ansi.green('✓')} Generated Lean 4 proof module ${ansi.cyan(outPath)} (${theorems.length} theorem(s): ${theorems.map((t) => t.replace(/^theorem\s+/, '')).slice(0, 6).join(', ') || 'preservation'})${bridgeNote}`,
      stderr: ''
    };
  }

  private cmdTest(args: string[]): ShellCommandResult {
    const sub = args[0] && !args[0].startsWith('-') ? args[0] : 'run';
    const sln = this.host.getSolution();

    if (sub === 'targets') {
      const fIdx = args.indexOf('--filter');
      const filter = fIdx >= 0 ? (args[fIdx + 1] || '').toLowerCase() : '';
      const profiles = listTargetTestingProfiles().filter(
        (p) => !filter || p.targetId.includes(filter) || p.label.toLowerCase().includes(filter) || p.category.includes(filter)
      );
      const rows = profiles.map(
        (p) =>
          `  ${ansi.cyan(p.targetId.padEnd(15, ' '))} ${ansi.dim(`[${p.category.padEnd(7, ' ')}]`)} Unit: ${ansi.green(p.unitFrameworks.map((u) => u.id).join(', '))} | E2E: ${ansi.yellow(p.e2eFrameworks.map((e) => e.id).join(', '))}`
      );
      return {
        exitCode: 0,
        stdout: `${ansi.bold(ansi.cyan(`Aligned Testing Matrix (${profiles.length}/${defaultCodegenRegistry.listIds().length} targets)`))}\n${rows.join('\n')}`,
        stderr: ''
      };
    }

    if (sub === 'e2e') {
      const dIdx = args.indexOf('--driver');
      const rawDriver = (dIdx >= 0 ? args[dIdx + 1] : args[1] && !args[1].startsWith('-') ? args[1] : 'all') || 'all';
      const lIdx = args.indexOf('--lang');
      const lang = ((lIdx >= 0 ? args[lIdx + 1] : 'ts') || 'ts') as UniversalE2ELanguage;
      const outIdx = args.indexOf('--out');
      const modIdx = args.indexOf('--module');
      const mod = this.resolveModule(modIdx >= 0 ? args[modIdx + 1] : undefined);
      if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module found for Universal E2E generation.') };

      const allDrivers = listUniversalE2EDrivers();
      const driverIds: UniversalE2EDriverId[] =
        rawDriver === 'all'
          ? allDrivers.map((d) => d.id)
          : (rawDriver.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) as UniversalE2EDriverId[]);

      const lines: string[] = [];
      let totalFiles = 0;
      for (const drv of driverIds) {
        const proj = generateUniversalE2EProject({ kind: 'graph', graph: mod.resolved }, drv, {
          language: lang,
          suite: sln.testSuites?.[0],
          includeLeanProofs: true,
          includeBaselines: true,
          includeCiWorkflow: true
        });
        const baseDir = outIdx >= 0 ? args[outIdx + 1] : `/workspace/tests/e2e-${proj.driverId}-${proj.language}`;
        for (const [rel, content] of Object.entries(proj.files)) {
          this.vfs.writeFile(`${baseDir}/${rel}`, content, { cwd: '/', meta: { kind: 'generated', targetId: `e2e-${proj.driverId}` } });
          totalFiles++;
        }
        lines.push(`  ${ansi.green('✓')} ${ansi.cyan(proj.driverId.padEnd(13, ' '))} [${proj.language.padEnd(6, ' ')}] ${proj.profile.label} -> ${baseDir}/ (${Object.keys(proj.files).length} files)`);
      }

      return {
        exitCode: 0,
        stdout: `${ansi.bold(ansi.green(`✓ Generated Universal E2E suites from 1 node graph (${totalFiles} files)`))}\n${lines.join('\n')}`,
        stderr: ''
      };
    }

    if (sub === 'prove') {
      const modIdx = args.indexOf('--module');
      const mod = this.resolveModule(modIdx >= 0 ? args[modIdx + 1] : undefined);
      if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module to prove.') };
      const suite = sln.testSuites?.[0] || {
        id: `suite_${sanitizeIdent(mod.module.name)}`,
        name: `${mod.module.name} Proof Suite`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        scenarios: autoGenerateTestsForModule(mod.resolved, { moduleId: mod.module.id, moduleName: mod.module.name })
      };
      const proofReport = verifyTestSuiteWithLeanProofs(mod.resolved, suite);
      const outIdx = args.indexOf('--out');
      const leanPath = outIdx >= 0 ? args[outIdx + 1] : `/workspace/tests/proofs/${sanitizeIdent(mod.module.name)}TestProofs.lean`;
      this.vfs.writeFile(leanPath, proofReport.leanCode, { cwd: '/', meta: { kind: 'generated', targetId: 'lean' } });

      const rows = proofReport.obligations.map(
        (ob) =>
          `  ${ob.status === 'proved' ? ansi.green('✓ PROVED ') : ansi.red('✗ REFUTED')} ${ansi.cyan(ob.theoremName.padEnd(40, ' '))} [${ob.category}] ${ob.detail}`
      );
      return {
        exitCode: proofReport.allProved ? 0 : 1,
        stdout: `${ansi.bold(ansi.cyan(`λ Lean 4 Test Proof Verification — ${proofReport.provedCount}/${proofReport.totalCount} obligations proved`))}\n${rows.join('\n')}\n${ansi.dim(`Saved Lean 4 proof artifact -> ${leanPath}`)}`,
        stderr: ''
      };
    }

    if (sub === 'samples') {
      const fIdx = args.indexOf('--filter');
      const q = (fIdx >= 0 ? args[fIdx + 1] : '').toLowerCase();
      const all = listAllSampleTestingExamples();
      const combined = [...all.presets, ...all.solutions].filter(
        (ex) => !q || ex.key.toLowerCase().includes(q) || ex.title.toLowerCase().includes(q) || ex.domain.toLowerCase().includes(q)
      );
      const rows = combined.slice(0, 60).map(
        (ex) =>
          `  ${ansi.cyan(ex.key.padEnd(36, ' '))} ${ansi.dim(`[${ex.kind === 'preset' ? 'preset' : 'sln   '}]`)} ${ex.suite.scenarios.length} scenarios · ${ex.recommendedDrivers.slice(0, 4).join(', ')}`
      );
      return {
        exitCode: 0,
        stdout: `${ansi.bold(ansi.cyan(`Sample Testing Examples (${combined.length}/${all.totalCount} total: ${all.presets.length} presets + ${all.solutions.length} solutions)`))}\n${rows.join('\n')}${combined.length > 60 ? `\n  ${ansi.dim(`... +${combined.length - 60} more (use --filter <keyword> or 'leanui test sample <key>')`)}` : ''}`,
        stderr: ''
      };
    }

    if (sub === 'sample') {
      const key = args[1];
      if (!key) {
        return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: leanui test sample <presetKey|solutionTemplateId>') };
      }
      const isPreset = PRESET_LIST.some((p) => p.key === key);
      const isSln = SOLUTION_TEMPLATES.some((t) => t.id === key);
      if (!isPreset && !isSln) {
        return { exitCode: 1, stdout: '', stderr: ansi.red(`Unknown sample '${key}'. Run 'leanui test samples' to list all ${PRESET_LIST.length} presets & ${SOLUTION_TEMPLATES.length} solution templates.`) };
      }
      const example = isPreset
        ? buildTestingExampleForPreset(key as PresetKey)
        : buildTestingExampleForSolutionTemplate(key);
      const exec = executeAndProveSampleTestingExample(example);
      return {
        exitCode: exec.headlessResult.failedScenarios === 0 && exec.leanProofReport.allProved ? 0 : 1,
        stdout: [
          ansi.bold(ansi.cyan(`🧪 Sample Testing Example: ${example.title} (${example.key})`)),
          `  Domain:      ${example.domain}`,
          `  Drivers:     ${example.recommendedDrivers.join(', ')}`,
          `  Headless:    ${exec.headlessResult.passedScenarios}/${exec.headlessResult.totalScenarios} passed (${exec.headlessResult.passRatePct}%) · Coverage ${exec.headlessResult.coverage.overallPct}%`,
          `  Lean 4:      ${exec.leanProofReport.provedCount}/${exec.leanProofReport.totalCount} proof obligations proved (${exec.leanProofReport.allProved ? 'ALL PROVED' : 'COUNTEREXAMPLES'})`,
          `  Proof Focus: ${example.leanProofFocus}`
        ].join('\n'),
        stderr: ''
      };
    }

    if (sub === 'generate' || sub === 'gen') {
      const tIdx = args.indexOf('--target');
      const rawTarget = tIdx >= 0 ? args[tIdx + 1] || 'react' : args[1] && !args[1].startsWith('-') ? args[1] : 'react';
      const fwIdx = args.indexOf('--framework');
      const e2eIdx = args.indexOf('--e2e');
      const outIdx = args.indexOf('--out');
      const modIdx = args.indexOf('--module');
      const mod = this.resolveModule(modIdx >= 0 ? args[modIdx + 1] : undefined);
      if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module found for test generation.') };

      const targetIds = rawTarget === 'all' ? defaultCodegenRegistry.listIds() : rawTarget.split(',').map((t) => t.trim()).filter(Boolean);
      const lines: string[] = [];
      let totalFiles = 0;

      for (const tid of targetIds) {
        const proj = generateTestProjectForTarget({ kind: 'graph', graph: mod.resolved }, tid, {
          unitFramework: fwIdx >= 0 ? args[fwIdx + 1] : undefined,
          e2eFramework: e2eIdx >= 0 ? args[e2eIdx + 1] : undefined,
          suite: sln.testSuites?.[0]
        });
        const baseDir = outIdx >= 0 ? args[outIdx + 1] : `/workspace/tests/${proj.targetId}`;
        for (const [rel, content] of Object.entries(proj.files)) {
          this.vfs.writeFile(`${baseDir}/${rel}`, content, { cwd: '/', meta: { kind: 'generated', targetId: proj.targetId } });
          totalFiles++;
        }
        lines.push(`  ${ansi.green('✓')} ${ansi.cyan(proj.targetId.padEnd(14, ' '))} ${proj.unitFramework.label} + ${proj.e2eFramework.label} -> ${baseDir}/ (${Object.keys(proj.files).length} files)`);
      }

      return {
        exitCode: 0,
        stdout: `${ansi.bold(ansi.green(`✓ Generated aligned test projects (${totalFiles} files)`))}\n${lines.join('\n')}`,
        stderr: ''
      };
    }

    if (sub === 'graph') {
      const mod = this.resolveModule();
      if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module.') };
      const suite = sln.testSuites?.[0] || {
        id: `suite_${sanitizeIdent(mod.module.name)}`,
        name: `${mod.module.name} Test Suite`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        scenarios: autoGenerateTestsForModule(mod.resolved, { moduleId: mod.module.id, moduleName: mod.module.name })
      };
      const testGraph = testSuiteToSpecGraph(suite);
      const targetProj = sln.projects[0];
      if (targetProj) {
        const newMod = createModuleFromGraph(sln, targetProj.id, `${mod.module.name}Tests`, 'screen', 'Tests', testGraph);
        if (newMod) {
          this.syncVfsFromSolution();
          this.host.onSolutionMutated?.(`Created Atomic Test Graph module '${newMod.name}'`);
        }
      }
      return {
        exitCode: 0,
        stdout: ansi.green(`✓ Materialized Atomic Test Node Graph (${testGraph.nodes.length} nodes, ${testGraph.edges.length} edges)`),
        stderr: ''
      };
    }

    // `test` / `test run` / `test diff`
    const runSolution = args.includes('--solution');
    const updateBaselines = args.includes('--update-baselines');
    const modIdx = args.indexOf('--module');
    const mod = this.resolveModule(modIdx >= 0 ? args[modIdx + 1] : undefined);
    if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No module to test.') };

    const suite = runSolution
      ? autoGenerateTestsForSolution(sln)
      : sln.testSuites?.[0] || {
          id: `suite_${sanitizeIdent(mod.module.name)}`,
          name: `${mod.module.name} Automated Suite`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          scenarios: autoGenerateTestsForModule(mod.resolved, { moduleId: mod.module.id, moduleName: mod.module.name })
        };

    const report = runTestSuite(suite, {
      solution: sln,
      activeGraph: mod.resolved,
      updateBaselines
    });
    if (Object.keys(report.updatedBaselines).length > 0) {
      sln.testBaselines = { ...(sln.testBaselines || {}), ...report.updatedBaselines };
    }

    // Write enterprise reports into VFS `/workspace/test-results/`
    this.vfs.writeFile('/workspace/test-results/junit.xml', exportTestReportToJUnitXml(report), { cwd: '/', meta: { kind: 'dist' } });
    this.vfs.writeFile('/workspace/test-results/results.sarif.json', exportTestReportToSarif(report), { cwd: '/', meta: { kind: 'dist' } });
    this.vfs.writeFile('/workspace/test-results/report.html', exportTestReportToHtml(report), { cwd: '/', meta: { kind: 'dist' } });
    this.vfs.writeFile('/workspace/test-results/summary.md', exportTestReportToMarkdown(report), { cwd: '/', meta: { kind: 'dist' } });

    const lines: string[] = [
      ansi.bold(ansi.cyan(`LeanUI Automated Test Runner — ${report.suiteName}`)),
      ...report.results.map((r) => {
        const badge = r.status === 'passed' ? ansi.green('PASS') : ansi.red('FAIL');
        const extra = r.visualDiff
          ? ansi.dim(` [visual diff ${r.visualDiff.diffPercent}%, UI Δ=${r.uiTreeDiffs.length}, Logic Δ=${r.logicTreeDiffs.length}]`)
          : r.fuzzSummary
            ? ansi.dim(` [${r.fuzzSummary.totalTransitions} transitions · ${r.fuzzSummary.uniqueStatesVisited} states]`)
            : '';
        return `  ${badge} ${r.title} ${ansi.dim(`(${r.mode} · ${r.durationMs}ms)`)}${extra}`;
      }),
      '',
      `  Coverage : Overall ${ansi.cyan(`${report.coverage.overallPct}%`)} (States ${report.coverage.statesPct}%, Actions ${report.coverage.actionsPct}%, Invariants ${report.coverage.invariantsPct}%, UI ${report.coverage.widgetsPct}%)`,
      `  Reports  : /workspace/test-results/{junit.xml, results.sarif.json, report.html, summary.md}`,
      report.failedScenarios === 0
        ? ansi.green(`\n✓ All ${report.totalScenarios} scenario(s) passed in ${report.durationMs}ms!`)
        : ansi.red(`\n✗ ${report.failedScenarios}/${report.totalScenarios} scenario(s) failed.`)
    ];
    return { exitCode: report.failedScenarios > 0 ? 1 : 0, stdout: lines.join('\n'), stderr: '' };
  }

  private cmdDebug(args: string[]): ShellCommandResult {
    const sub = args[0] || 'status';
    const dbg = this.host.debug;
    const mod = this.resolveModule();
    if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module.') };

    if (sub === 'status') {
      const paused = dbg?.isPaused() ?? false;
      const bps = dbg?.getBreakpoints() ?? [];
      return {
        exitCode: 0,
        stdout: [
          `${ansi.bold(ansi.cyan('Omnidirectional Debugger'))} (${mod.module.name})`,
          `  State       : ${paused ? ansi.yellow('PAUSED') : ansi.green('LIVE')}`,
          `  Breakpoints : ${bps.length ? bps.join(', ') : '(none)'}`,
          `  Watches     : ${this.localWatches.length + (dbg?.getWatches().length ?? 0)}`
        ].join('\n'),
        stderr: ''
      };
    }
    if (sub === 'break' || sub === 'unbreak') {
      if (!args[1]) return { exitCode: 1, stdout: '', stderr: ansi.red(`Usage: debug ${sub} <nodeNameOrId>`) };
      const msg = dbg ? dbg.toggleBreakpoint(args[1], sub === 'break') : `Breakpoint ${sub === 'break' ? 'set' : 'cleared'} on ${args[1]}`;
      return { exitCode: 0, stdout: ansi.yellow(msg), stderr: '' };
    }
    if (sub === 'breakpoints') {
      const bps = dbg?.getBreakpoints() ?? [];
      return { exitCode: 0, stdout: bps.length ? bps.join('\n') : ansi.dim('No breakpoints set.'), stderr: '' };
    }
    if (sub === 'step') return { exitCode: 0, stdout: dbg ? dbg.stepNext() : 'Stepped forward', stderr: '' };
    if (sub === 'back') return { exitCode: 0, stdout: dbg ? dbg.stepBack() : 'Stepped backward', stderr: '' };
    if (sub === 'continue') return { exitCode: 0, stdout: dbg ? dbg.continueRun() : 'Resumed execution', stderr: '' };
    if (sub === 'watch') {
      const expr = args.slice(1).join(' ');
      if (!expr) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: debug watch <expression>') };
      this.localWatches.push(expr);
      dbg?.addWatch(expr);
      return { exitCode: 0, stdout: ansi.green(`Added watch: ${expr}`), stderr: '' };
    }
    if (sub === 'eval') {
      const expr = args.slice(1).join(' ');
      if (!expr) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: debug eval <expression>') };
      const rt = this.getModuleState(mod.module.id, mod.resolved);
      const env = evaluateFullEnv(mod.resolved, rt);
      const val = ExprEngine.evaluate(ExprEngine.parse(expr), env, getCollectionSchemas(mod.resolved.nodes));
      return { exitCode: 0, stdout: `${ansi.cyan(expr)} => ${ansi.green(JSON.stringify(val))}`, stderr: '' };
    }
    if (sub === 'state') {
      const rt = this.getModuleState(mod.module.id, mod.resolved);
      return { exitCode: 0, stdout: JSON.stringify(rt, null, 2), stderr: '' };
    }
    return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: debug status | break <node> | step | back | continue | watch <expr> | eval <expr> | state') };
  }

  private cmdSim(args: string[]): ShellCommandResult {
    const sub = args[0] || 'state';
    const mod = this.resolveModule();
    if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module.') };

    if (sub === 'state') {
      const rt = this.getModuleState(mod.module.id, mod.resolved);
      const env = evaluateFullEnv(mod.resolved, rt);
      const lines = [ansi.bold(ansi.cyan(`Live State (${mod.module.name})`))];
      for (const [k, v] of Object.entries(rt)) {
        lines.push(`  ${ansi.cyan(k.padEnd(20, ' '))} = ${ansi.green(JSON.stringify(v))}`);
      }
      for (const c of getNodesByKind(mod.resolved.nodes, 'computed')) {
        lines.push(`  ${ansi.magenta(`Σ ${c.name}`.padEnd(20, ' '))} = ${JSON.stringify(env[c.name])}`);
      }
      return { exitCode: 0, stdout: lines.join('\n'), stderr: '' };
    }
    if (sub === 'actions') {
      const acts = getNodesByKind(mod.resolved.nodes, 'action');
      return {
        exitCode: 0,
        stdout: acts.map((a) => `  ⚡ ${ansi.yellow(a.name.padEnd(22, ' '))} ${ansi.dim(a.expr || '')}`).join('\n') || ansi.dim('(no actions)'),
        stderr: ''
      };
    }
    if (sub === 'dispatch') {
      const actName = args[1];
      const act = getNodesByKind(mod.resolved.nodes, 'action').find((a) => a.name.toLowerCase() === (actName || '').toLowerCase());
      if (!act) return { exitCode: 1, stdout: '', stderr: ansi.red(`Action not found: '${actName}'. Run 'sim actions' to list.`) };
      const cur = this.getModuleState(mod.module.id, mod.resolved);
      const next = applyActionToState(mod.resolved, act, cloneGraph(cur));
      this.setModuleState(mod.module.id, next, act.name);
      return { exitCode: 0, stdout: `${ansi.green('⚡ Dispatched')} ${ansi.bold(act.name)} -> ${JSON.stringify(next)}`, stderr: '' };
    }
    if (sub === 'set') {
      const field = args[1];
      const rawVal = args.slice(2).join(' ');
      if (!field) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: sim set <field> <value>') };
      const cur = cloneGraph(this.getModuleState(mod.module.id, mod.resolved));
      let parsed: unknown = rawVal;
      if (rawVal === 'true') parsed = true;
      else if (rawVal === 'false') parsed = false;
      else if (/^-?\d+(\.\d+)?$/.test(rawVal)) parsed = Number(rawVal);
      cur[field] = parsed as RuntimeStateMap[string];
      this.setModuleState(mod.module.id, cur, `cli:set:${field}`);
      return { exitCode: 0, stdout: `${ansi.green('✓')} Set ${ansi.cyan(field)} = ${JSON.stringify(parsed)}`, stderr: '' };
    }
    if (sub === 'reset') {
      const init = computeInitialStateMap(mod.resolved);
      this.localRuntimeStates.set(mod.module.id, cloneGraph(init));
      this.host.resetRuntimeState?.(mod.module.id);
      return { exitCode: 0, stdout: ansi.green(`↺ Reset runtime state of '${mod.module.name}' to initState`), stderr: '' };
    }
    return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: sim state | actions | dispatch <action> | set <field> <value> | reset') };
  }

  private cmdTrace(args: string[]): ShellCommandResult {
    const sub = args[0] || 'list';
    const dbg = this.host.debug;
    if (!dbg) return { exitCode: 0, stdout: ansi.dim('Runtime timeline trace is active inside LeanUI Studio.'), stderr: '' };
    if (sub === 'list') {
      const list = dbg.getTraceSummary();
      return {
        exitCode: 0,
        stdout: list.map((t) => `${t.active ? ansi.green('▶') : ' '} #${String(t.step).padEnd(3, ' ')} ${ansi.cyan(t.action.padEnd(20, ' '))} ${ansi.dim(t.diff)}`).join('\n') || ansi.dim('(empty trace)'),
        stderr: ''
      };
    }
    if (sub === 'jump') {
      const idx = Number(args[1]);
      if (!Number.isFinite(idx)) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: trace jump <stepIndex>') };
      return { exitCode: 0, stdout: ansi.green(dbg.jumpTrace(idx)), stderr: '' };
    }
    if (sub === 'clear') {
      dbg.clearTrace();
      return { exitCode: 0, stdout: ansi.yellow('Cleared runtime timeline trace.'), stderr: '' };
    }
    return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: trace list | jump <step> | clear') };
  }

  private cmdVcs(args: string[]): ShellCommandResult {
    const sub = args[0] || 'status';
    const vcs = this.getVcs();
    const mod = this.resolveModule();
    const activeGraph: SpecGraph = mod?.resolved ?? { title: this.host.getSolution().name, nodes: [], edges: [] };

    if (sub === 'status') {
      const wt = computeWorkingTreeStatus(vcs, activeGraph);
      const lines = [
        `${ansi.bold('On branch')} ${ansi.cyan(wt.branch)} (${Object.keys(vcs.commits).length} commits)`,
        `  Staged hunks: ${wt.stagedCount} · Unstaged hunks: ${wt.unstagedCount}`
      ];
      for (const h of [...wt.stagedHunks, ...wt.unstagedHunks].slice(0, 15)) {
        lines.push(`  ${h.staged ? ansi.green('S') : ansi.yellow('M')} ${h.label} ${ansi.dim(`(${h.kind})`)}`);
      }
      if (!wt.isDirty) lines.push(ansi.green('  nothing to commit, working tree clean'));
      return { exitCode: 0, stdout: lines.join('\n'), stderr: '' };
    }
    if (sub === 'log') {
      const commits = Object.values(vcs.commits).slice(-12).reverse();
      return {
        exitCode: 0,
        stdout: commits.map((c) => `${ansi.yellow(c.id.slice(0, 8))} ${ansi.bold(c.message)} ${ansi.dim(`(${c.author} · ${c.timestamp})`)}`).join('\n'),
        stderr: ''
      };
    }
    if (sub === 'branch') {
      if (args[1]) {
        createBranch(vcs, args[1]);
        return { exitCode: 0, stdout: ansi.green(`Created branch '${args[1]}'`), stderr: '' };
      }
      return {
        exitCode: 0,
        stdout: Object.keys(vcs.branches).map((b) => (b === vcs.activeBranch ? ansi.green(`* ${b}`) : `  ${b}`)).join('\n'),
        stderr: ''
      };
    }
    if (sub === 'checkout') {
      const target = args[1];
      if (!target) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: git checkout <branch>') };
      const res = checkoutBranch(vcs, target);
      if (res.ok && res.snapshot && mod) {
        mod.module.graph = cloneGraph(res.snapshot);
        this.syncVfsFromSolution();
        this.host.onSolutionMutated?.(`Checked out branch ${target}`);
      }
      return { exitCode: res.ok ? 0 : 1, stdout: res.ok ? ansi.green(`Switched to branch '${target}'`) : '', stderr: res.ok ? '' : ansi.red(res.error || 'Checkout failed') };
    }
    if (sub === 'commit') {
      const mIdx = args.indexOf('-m');
      const message = mIdx >= 0 ? args.slice(mIdx + 1).join(' ') : args.slice(1).join(' ');
      if (!message) return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: git commit -m "<message>"') };
      stageAllChanges(vcs, activeGraph);
      const res = commitChanges(vcs, activeGraph, { message });
      if (!res.ok || !res.commit) {
        return { exitCode: 1, stdout: '', stderr: ansi.yellow(res.error || 'Nothing to commit') };
      }
      this.host.onSolutionMutated?.(`Committed ${res.commit.id.slice(0, 7)}`);
      return { exitCode: 0, stdout: ansi.green(`[${vcs.activeBranch} ${res.commit.id.slice(0, 7)}] ${res.commit.message}`), stderr: '' };
    }
    if (sub === 'diff') {
      const wt = computeWorkingTreeStatus(vcs, activeGraph);
      if (!wt.isDirty) return { exitCode: 0, stdout: ansi.dim('No uncommitted changes.'), stderr: '' };
      return {
        exitCode: 0,
        stdout: [...wt.stagedHunks, ...wt.unstagedHunks]
          .slice(0, 25)
          .map((h) => `${h.staged ? ansi.green('[staged]') : ansi.yellow('[unstaged]')} ${ansi.bold(h.label)} ${ansi.dim(`(${h.kind})`)}`)
          .join('\n'),
        stderr: ''
      };
    }
    return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: git status | log | diff | branch [name] | checkout <branch> | commit -m "<msg>"') };
  }

  private cmdTui(args: string[]): ShellCommandResult {
    const startIdx = args[0] === 'run' || args[0] === 'preview' ? 1 : 0;
    const targetIdx = args.indexOf('--target');
    const themeIdx = args.indexOf('--theme');
    const colsIdx = args.indexOf('--cols');
    const rowsIdx = args.indexOf('--rows');

    const rawFw = (targetIdx >= 0 ? args[targetIdx + 1] : 'ratatui') as TuiFrameworkStyle;
    const framework: TuiFrameworkStyle = rawFw in TUI_FRAMEWORK_CHROME ? rawFw : 'ratatui';
    const rawTheme = (themeIdx >= 0 ? args[themeIdx + 1] : 'dark_ansi') as TuiColorThemeId;
    const theme: TuiColorThemeId = rawTheme in TUI_THEMES ? rawTheme : 'dark_ansi';
    const cols = colsIdx >= 0 ? Number(args[colsIdx + 1]) || 74 : 74;
    const rows = rowsIdx >= 0 ? Number(args[rowsIdx + 1]) || 22 : 22;

    const modHint = args[startIdx] && !args[startIdx].startsWith('-') ? args[startIdx] : undefined;
    const mod = this.resolveModule(modHint);
    if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No module found for TUI preview.') };

    const rt = this.getModuleState(mod.module.id, mod.resolved);
    const buf = renderGraphToTuiBuffer(mod.resolved, rt, { cols, rows, framework, theme });
    const ansiFrame = renderTuiBufferToAnsi(buf);

    if (args.includes('--open-panel')) {
      this.host.openPreviewRenderer?.(['tui_live'], { moduleId: mod.module.id });
    }

    return {
      exitCode: 0,
      stdout: `${ansiFrame}\n${ansi.dim(`Tip: Run 'sim dispatch <action>' then 'tui run' or 'preview open tui_live' for full interactive mouse/keyboard TUI.`)}`,
      stderr: ''
    };
  }

  private cmdLlvm(args: string[]): ShellCommandResult {
    const sub = args[0] && !args[0].startsWith('-') ? args[0].toLowerCase() : 'emit';
    const modIdx = args.indexOf('--module');
    const mod = this.resolveModule(modIdx >= 0 ? args[modIdx + 1] : undefined);
    const tripleIdx = args.indexOf('--triple');
    const triple = tripleIdx >= 0 ? args[tripleIdx + 1] : 'native_auto';
    const optIdx = args.indexOf('--opt');
    const optLevel = optIdx >= 0 ? args[optIdx + 1] : 'O2';
    const simdIdx = args.indexOf('--simd');
    const vectorizeSimd = simdIdx >= 0 ? args[simdIdx + 1] : 'off';
    const profIdx = args.indexOf('--profile');
    const proofCarryingProfile = profIdx >= 0 ? args[profIdx + 1] : 'proof_carrying_assume';
    const debugInfo = args.includes('--debug') ? 'dwarf_minimal' : 'none';
    const outIdx = args.indexOf('--out');

    const loadIrFromArgOrModule = (fileArg?: string): { ir: string; sourceLabel: string } | null => {
      if (fileArg && !fileArg.startsWith('-')) {
        const read = this.vfs.readFile(fileArg, '/workspace');
        if (read !== null) return { ir: read, sourceLabel: fileArg };
      }
      if (!mod) return null;
      const ir = defaultCodegenRegistry.generateSingle('llvm_ir', mod.resolved, {
        targetTriple: triple,
        optLevel,
        vectorizeSimd,
        proofCarryingProfile,
        debugInfo
      });
      return { ir, sourceLabel: `${mod.module.name}.ll` };
    };

    if (sub === 'emit') {
      if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module for LLVM IR emission.') };
      const ir = defaultCodegenRegistry.generateSingle('llvm_ir', mod.resolved, {
        targetTriple: triple,
        optLevel,
        vectorizeSimd,
        proofCarryingProfile,
        debugInfo
      });
      const outPath = outIdx >= 0 ? args[outIdx + 1] : `/workspace/build/llvm/${sanitizeIdent(mod.module.name).toLowerCase()}.ll`;
      this.vfs.writeFile(outPath, ir, { cwd: '/', meta: { kind: 'generated', targetId: 'llvm_ir' } });
      const analysis = parseAndAnalyzeLlvmIr(ir);
      return {
        exitCode: analysis.metrics.isValid ? 0 : 1,
        stdout: `${ansi.bold(ansi.green(`✓ Emitted raw LLVM IR -> ${outPath}`))} (${analysis.metrics.functionCount} functions · ${analysis.metrics.basicBlockCount} blocks · ${analysis.metrics.instructionCount} ops · SSA ${analysis.metrics.isValid ? 'VALID' : 'INVALID'})\n${ir.split('\n').slice(0, 28).join('\n')}`,
        stderr: ''
      };
    }

    if (sub === 'verify') {
      const src = loadIrFromArgOrModule(args[1]);
      if (!src) return { exitCode: 1, stdout: '', stderr: ansi.red('No LLVM IR file or active module to verify.') };
      const a = parseAndAnalyzeLlvmIr(src.ir);
      const diagLines = a.diagnostics.map(
        (d) => `  ${d.severity === 'error' ? ansi.red('✗') : d.severity === 'warning' ? ansi.yellow('⚠') : ansi.cyan('ℹ')} [${d.code}] L${d.line}: ${d.message}`
      );
      return {
        exitCode: a.metrics.isValid ? 0 : 1,
        stdout: [
          ansi.bold(a.metrics.isValid ? ansi.green(`✓ LLVM IR Verified (${src.sourceLabel})`) : ansi.red(`✗ LLVM IR Verification Failed (${src.sourceLabel})`)),
          `  Functions: ${a.metrics.functionCount} | Basic Blocks: ${a.metrics.basicBlockCount} | Instructions: ${a.metrics.instructionCount} | SSA Regs: ${a.metrics.ssaRegisterCount}`,
          `  Cyclomatic Complexity: ${a.metrics.cyclomaticComplexity} | Est. Native Size: ~${a.metrics.estimatedCodeBytes} bytes | Errors: ${a.metrics.errorCount} | Warnings: ${a.metrics.warningCount}`,
          ...(diagLines.length > 0 ? diagLines : ['  Zero SSA/CFG diagnostics.'])
        ].join('\n'),
        stderr: ''
      };
    }

    if (sub === 'opt') {
      const pIdx = args.indexOf('--passes');
      const passes = (
        pIdx >= 0
          ? args[pIdx + 1].split(',').map((s) => s.trim()).filter(Boolean)
          : ['verify', 'mem2reg', 'instcombine', 'constprop', 'dce', 'simplifycfg']
      ) as LlvmOptPassId[];
      const src = loadIrFromArgOrModule(args[1]);
      if (!src) return { exitCode: 1, stdout: '', stderr: ansi.red('No LLVM IR file or active module to optimize.') };
      const res = runLlvmIrPasses(src.ir, passes);
      const outPath = outIdx >= 0 ? args[outIdx + 1] : `/workspace/build/llvm/optimized.opt.ll`;
      this.vfs.writeFile(outPath, res.outputIr, { cwd: '/', meta: { kind: 'generated', targetId: 'llvm_ir' } });
      const logs = res.passLogs.map(
        (l) => `  ${l.changed ? ansi.green('⚡') : ansi.dim('·')} ${ansi.cyan(l.pass.padEnd(12, ' '))} ${l.instructionsBefore} -> ${l.instructionsAfter} ops | ${l.detail}`
      );
      return {
        exitCode: res.analysis.metrics.isValid ? 0 : 1,
        stdout: [
          ansi.bold(ansi.cyan(`⚙ LLVM IR Pass Pipeline (${passes.join(' -> ')}) -> ${outPath}`)),
          ...logs,
          ansi.green(`  Total delta: -${res.instructionDelta} ops (-${res.reductionPct}%) | Post-pass SSA: ${res.analysis.metrics.isValid ? 'VALID' : 'ERRORS'}`)
        ].join('\n'),
        stderr: ''
      };
    }

    if (sub === 'cfg') {
      const fnIdx = args.indexOf('--fn');
      const fnName = fnIdx >= 0 ? args[fnIdx + 1] : undefined;
      const src = loadIrFromArgOrModule(args[1]);
      if (!src) return { exitCode: 1, stdout: '', stderr: ansi.red('No LLVM IR file or active module for CFG.') };
      const a = parseAndAnalyzeLlvmIr(src.ir);
      return {
        exitCode: 0,
        stdout: `${ansi.bold(ansi.cyan(`🔀 LLVM IR Control-Flow Graph (${src.sourceLabel})`))}\n${renderLlvmCfgAscii(a, fnName)}`,
        stderr: ''
      };
    }

    if (sub === 'build') {
      if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module to build LLVM IR project.') };
      const files = defaultCodegenRegistry.generateProject('llvm_ir', mod.resolved, {
        targetTriple: triple,
        optLevel,
        vectorizeSimd,
        debugInfo,
        proofCarryingProfile
      });
      const baseDir = outIdx >= 0 ? args[outIdx + 1] : `/workspace/build/llvm_ir`;
      for (const [rel, content] of Object.entries(files)) {
        this.vfs.writeFile(`${baseDir}/${rel}`, content, { cwd: '/', meta: { kind: 'generated', targetId: 'llvm_ir' } });
      }
      return {
        exitCode: 0,
        stdout: `${ansi.bold(ansi.green(`✓ Built complete LLVM IR multi-file project (${Object.keys(files).length} files) -> ${baseDir}/`))}\n${Object.keys(files).map((f) => `  - ${f}`).join('\n')}`,
        stderr: ''
      };
    }

    if (sub === 'to-lean') {
      const src = loadIrFromArgOrModule(args[1]);
      if (!src) return { exitCode: 1, stdout: '', stderr: ansi.red('No LLVM IR file or active module to convert via IrToLean.') };
      const res = convertLlvmIrToLean(src.ir, {
        moduleName: mod ? mod.module.name : undefined
      });
      const outPath = outIdx >= 0 ? args[outIdx + 1] : `/workspace/proofs/${res.moduleName}_ir_proof.lean`;
      this.vfs.writeFile(outPath, res.leanCode, { cwd: '/', meta: { kind: 'generated', targetId: 'lean' } });
      const own = res.ownership;
      const thmLines = res.theorems.map(
        (t) => `  ${t.ok ? ansi.green('✓') : ansi.red('✗')} ${ansi.cyan(t.name)} — ${t.scope}`
      );
      return {
        exitCode: own.overallSafe ? 0 : 1,
        stdout: [
          ansi.bold(own.overallSafe ? ansi.green(`λ IrToLean Converted & Ownership-Verified (${src.sourceLabel}) -> ${outPath}`) : ansi.red(`λ IrToLean Ownership Violations Detected (${src.sourceLabel}) -> ${outPath}`)),
          `  Functions: ${res.stats.functionsLowered} | Blocks: ${res.stats.blocksLowered} | Ops: ${res.stats.instrsLowered} | Allocs Tracked: ${res.stats.allocsTracked} | Lean Lines: ${res.stats.leanLines}`,
          `  Ownership Ledger: UAF=${own.uafCount} · Double-Free=${own.doubleFreeCount} · Leaks=${own.leakCount} · UndefSSA=${own.undefRegCount}`,
          ...thmLines
        ].join('\n'),
        stderr: ''
      };
    }

    if (sub === 'verify-graph') {
      if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module to lower into GraphIR.') };
      const res = convertGraphIrToLean(mod.resolved);
      const outPath = outIdx >= 0 ? args[outIdx + 1] : `/workspace/proofs/${res.moduleName}_graph_ir_verify.lean`;
      this.vfs.writeFile(outPath, res.leanCode, { cwd: '/', meta: { kind: 'generated', targetId: 'lean' } });
      const checkLines = res.theorems.map(
        (c) => `  ${c.ok ? ansi.green('✓') : ansi.red('✗')} ${ansi.cyan(c.id)} — ${c.detail}`
      );
      return {
        exitCode: res.graphIr.allValid ? 0 : 1,
        stdout: [
          ansi.bold(res.graphIr.allValid ? ansi.green(`⬡ GraphIR Self-Verified (${mod.module.name}) -> ${outPath}`) : ansi.red(`⬡ GraphIR Verification Failed (${mod.module.name}) -> ${outPath}`)),
          `  Nodes: ${res.graphIr.stats.nodeCount} | Edges: ${res.graphIr.stats.edgeCount} | Max DAG Rank: ${res.graphIr.stats.maxTopoRank} | Owned Slots: ${res.graphIr.stats.allocSlotCount} | Est. Stack: ${res.graphIr.stats.estimatedStackBytes}B | Est. WCET: ~${res.graphIr.stats.estimatedWcetCycles} cyc`,
          ...checkLines
        ].join('\n'),
        stderr: ''
      };
    }

    if (sub === 'tv') {
      const pIdx = args.indexOf('--passes');
      const passes = (
        pIdx >= 0
          ? args[pIdx + 1].split(',').map((s) => s.trim()).filter(Boolean)
          : ['verify', 'mem2reg', 'instcombine', 'constprop', 'dce', 'simplifycfg']
      ) as LlvmOptPassId[];
      const src = loadIrFromArgOrModule(args[1]);
      if (!src) return { exitCode: 1, stdout: '', stderr: ansi.red('No LLVM IR file or active module for Translation Validation.') };
      const pipe = runLlvmIrPasses(src.ir, passes);
      const tv = validateLlvmPassRefinement(src.ir, pipe.outputIr, {
        moduleName: mod ? mod.module.name : undefined,
        appliedRules: pipe.appliedPeepholeRules
      });
      const outPath = outIdx >= 0 ? args[outIdx + 1] : `/workspace/proofs/${tv.moduleName}_translation_validation.lean`;
      this.vfs.writeFile(outPath, tv.leanCode, { cwd: '/', meta: { kind: 'generated', targetId: 'lean' } });
      return {
        exitCode: tv.refined ? 0 : 1,
        stdout: [
          ansi.bold(tv.refined ? ansi.green(`⊑ Alive2 / BitVec 64 Translation Validation PROVED (${src.sourceLabel}) -> ${outPath}`) : ansi.red(`⊑ Translation Validation MISCOMPILATION (${src.sourceLabel})`)),
          `  Passes: ${passes.join(' -> ')} | Functions: ${tv.functionsChecked} | Vectors: ${tv.vectorsPassed}/${tv.vectorsTested} refined | Peephole Rewrites: ${tv.appliedRules.length} | Delta: -${tv.instructionDelta} ops (-${tv.reductionPct}%)`,
          ...tv.theorems.slice(0, 8).map((t) => `  ${t.ok ? ansi.green('✓') : ansi.red('✗')} ${ansi.cyan(t.name)} — ${t.scope}`)
        ].join('\n'),
        stderr: ''
      };
    }

    if (sub === 'audit-ct') {
      const src = loadIrFromArgOrModule(args[1]);
      if (!src) return { exitCode: 1, stdout: '', stderr: ansi.red('No LLVM IR file or active module for Constant-Time audit.') };
      const ct = auditLlvmConstantTime(src.ir, { moduleName: mod ? mod.module.name : undefined });
      const outPath = outIdx >= 0 ? args[outIdx + 1] : `/workspace/proofs/${ct.moduleName}_const_time.lean`;
      this.vfs.writeFile(outPath, ct.leanCode, { cwd: '/', meta: { kind: 'generated', targetId: 'lean' } });
      return {
        exitCode: ct.constantTimeSafe ? 0 : 1,
        stdout: [
          ansi.bold(ct.constantTimeSafe ? ansi.green(`🛡 Constant-Time Non-Interference VERIFIED (${src.sourceLabel}) -> ${outPath}`) : ansi.red(`🛡 Constant-Time Side-Channel Leaks Detected (${src.sourceLabel})`)),
          `  Secret Branch Leaks: ${ct.secretBranchLeaks} | Secret Cache-Index Leaks: ${ct.secretCacheIndexLeaks} | Secret Var-Latency Divs: ${ct.secretVarLatencyDivs}`,
          ...ct.diagnostics.map((d) => `  ${ansi.red('✗')} [${d.code}] L${d.line} (${d.functionName}): ${d.message}`)
        ].join('\n'),
        stderr: ''
      };
    }

    if (sub === 'wcet') {
      const src = loadIrFromArgOrModule(args[1]);
      if (!src) return { exitCode: 1, stdout: '', stderr: ansi.red('No LLVM IR file or active module for eBPF/WCET audit.') };
      const maxStackIdx = args.indexOf('--max-stack');
      const maxWcetIdx = args.indexOf('--max-wcet');
      const audit = auditLlvmSecurityAndWcet(src.ir, {
        moduleName: mod ? mod.module.name : undefined,
        maxStackBytes: maxStackIdx >= 0 ? Number(args[maxStackIdx + 1]) || 512 : 512,
        maxWcetCycles: maxWcetIdx >= 0 ? Number(args[maxWcetIdx + 1]) || 4096 : 4096
      });
      const outPath = outIdx >= 0 ? args[outIdx + 1] : `/workspace/proofs/${audit.moduleName}_security_wcet.lean`;
      this.vfs.writeFile(outPath, audit.leanCode, { cwd: '/', meta: { kind: 'generated', targetId: 'lean' } });
      return {
        exitCode: audit.wcet.overallSafe ? 0 : 1,
        stdout: [
          ansi.bold(audit.wcet.overallSafe ? ansi.green(`⏱ eBPF / Embedded WCET & Stack Budget VERIFIED (${src.sourceLabel}) -> ${outPath}`) : ansi.red(`⏱ eBPF / WCET Policy Violation (${src.sourceLabel})`)),
          `  Peak Stack: ${audit.wcet.maxObservedStackBytes}B / ${audit.wcet.policy.maxStackBytes}B | Peak WCET: ${audit.wcet.maxObservedWcetCycles} / ${audit.wcet.policy.maxWcetCycles} cyc | Heap Calls: ${audit.wcet.totalHeapCalls} | Cyclic Fns: ${audit.wcet.cyclicFunctions.length}`,
          ...audit.wcet.diagnostics.map((d) => `  ${ansi.red('✗')} [${d.code}] L${d.line} (${d.functionName}): ${d.message}`)
        ].join('\n'),
        stderr: ''
      };
    }

    return {
      exitCode: 1,
      stdout: '',
      stderr: ansi.red(`Unknown llvm subcommand '${sub}'. Use: leanui llvm emit | verify | opt | tv | audit-ct | wcet | cfg | build | to-lean | verify-graph`)
    };
  }

  private cmdLang(args: string[]): ShellCommandResult {
    const sub = args[0] || 'emit';
    const mod = this.resolveModule();
    const outIdx = args.indexOf('--out');

    const loadLuiSource = (fileArg?: string): { src: string; label: string } | null => {
      if (fileArg && !fileArg.startsWith('-')) {
        const read = this.vfs.readFile(fileArg, '/workspace');
        if (read !== null) return { src: read, label: fileArg };
      }
      if (!mod) return null;
      return {
        src: printSpecGraphToLui(mod.resolved, { includeLayout: true, sectionComments: true }),
        label: `${mod.module.name}.lui`
      };
    };

    if (sub === 'emit') {
      if (!mod) return { exitCode: 1, stdout: '', stderr: ansi.red('No active module to emit as .lui.') };
      const lui = printSpecGraphToLui(mod.resolved, { includeLayout: true, sectionComments: true });
      const outPath = outIdx >= 0 ? args[outIdx + 1] : `/workspace/src/${sanitizeIdent(mod.module.name).toLowerCase()}.lui`;
      this.vfs.writeFile(outPath, lui, { cwd: '/', meta: { kind: 'generated', targetId: 'lui' } });
      return {
        exitCode: 0,
        stdout: `${ansi.bold(ansi.green(`λ Emitted LeanUI Language (.lui) -> ${outPath}`))} (${mod.resolved.nodes.length} nodes · ${mod.resolved.edges.length} wires)\n${lui.split('\n').slice(0, 26).join('\n')}`,
        stderr: ''
      };
    }

    if (sub === 'parse' || sub === 'check') {
      const loaded = loadLuiSource(args[1]);
      if (!loaded) return { exitCode: 1, stdout: '', stderr: ansi.red('No .lui file or active module to check.') };
      const c = compileLuiToSpecGraph(loaded.src);
      return {
        exitCode: c.ok ? 0 : 1,
        stdout: [
          ansi.bold(c.ok ? ansi.green(`✓ LeanUI (.lui) Parsed & Typechecked (${loaded.label})`) : ansi.red(`✗ LeanUI (.lui) Diagnostics (${loaded.label})`)),
          `  Graph: ${c.graph.title} | Nodes: ${c.stats.nodeCount} (Tier-0: ${c.stats.tier0AtomicCount}, Atomic-Backed: ${c.stats.complexAtomicBackedCount}) | Wires: ${c.stats.edgeCount} | Errors: ${c.stats.errorCount}`,
          ...c.diagnostics.map((d) => `  ${d.severity === 'error' ? ansi.red('✗') : ansi.yellow('⚠')} [${d.code}] L${d.span.start.line + 1}:${d.span.start.character + 1}: ${d.message}`)
        ].join('\n'),
        stderr: ''
      };
    }

    if (sub === 'format') {
      const loaded = loadLuiSource(args[1]);
      if (!loaded) return { exitCode: 1, stdout: '', stderr: ansi.red('No .lui file or active module to format.') };
      const fmt = formatLuiSource(loaded.src);
      if (!fmt.ok) return { exitCode: 1, stdout: '', stderr: ansi.red('Cannot format .lui document with syntax errors.') };
      const outPath = outIdx >= 0 ? args[outIdx + 1] : `/workspace/src/formatted.lui`;
      this.vfs.writeFile(outPath, fmt.formatted, { cwd: '/', meta: { kind: 'generated', targetId: 'lui' } });
      return {
        exitCode: 0,
        stdout: ansi.green(`✦ Formatted .lui document -> ${outPath} (${fmt.formatted.split('\n').length} lines)`),
        stderr: ''
      };
    }

    if (sub === 'prove') {
      const loaded = loadLuiSource(args[1]);
      if (!loaded) return { exitCode: 1, stdout: '', stderr: ansi.red('No .lui file or active module to prove.') };
      const full = compileLuiFullPipeline(loaded.src);
      const outPath = outIdx >= 0 ? args[outIdx + 1] : `/workspace/proofs/${full.compilerProof.moduleName}_lui_compiler_proof.lean`;
      this.vfs.writeFile(outPath, full.compilerProof.leanCode, { cwd: '/', meta: { kind: 'generated', targetId: 'lean' } });
      return {
        exitCode: full.allCertified ? 0 : 1,
        stdout: [
          ansi.bold(full.allCertified ? ansi.green(`λ LeanUI (.lui) Compiler, Round-Trip & GraphIR CERTIFIED -> ${outPath}`) : ansi.red(`λ LeanUI (.lui) Verification Failed`)),
          `  Compiler Proofs: ${full.compilerProof.theorems.filter((t) => t.ok).length}/${full.compilerProof.theorems.length} | GraphIR Checks: ${full.graphIr.theorems.filter((t) => t.ok).length}/${full.graphIr.theorems.length} | Lossless Bijection: ${full.compilerProof.roundTripMatches}`,
          ...full.compilerProof.theorems.map((t) => `  ${t.ok ? ansi.green('✓') : ansi.red('✗')} ${ansi.cyan(t.name)} — ${t.scope}`)
        ].join('\n'),
        stderr: ''
      };
    }

    if (sub === 'lsp-info') {
      const loaded = loadLuiSource(args[1]);
      if (!loaded) return { exitCode: 1, stdout: '', stderr: ansi.red('No .lui file or active module for LSP inspection.') };
      const syms = getLuiDocumentSymbols(loaded.src);
      const hints = getLuiInlayHints(loaded.src);
      const sem = getLuiSemanticTokens(loaded.src);
      return {
        exitCode: 0,
        stdout: [
          ansi.bold(ansi.cyan(`LSP 3.17 Inspection (${loaded.label}) — Server binary: leanui-lsp (npm run lsp:stdio)`)),
          `  Document Symbols: ${syms[0]?.children?.length ?? 0} | Inlay Hints: ${hints.length} | Semantic Tokens: ${Math.floor(sem.data.length / 5)}`,
          `  Editors: VS Code / Cursor (editors/vscode), Neovim (neovim-lsp.lua), Helix (helix-languages.toml), Zed (zed-settings.json)`
        ].join('\n'),
        stderr: ''
      };
    }

    return {
      exitCode: 1,
      stdout: '',
      stderr: ansi.red(`Unknown lang subcommand '${sub}'. Use: leanui lang emit | parse | format | check | prove | lsp-info`)
    };
  }

  private cmdPreview(args: string[]): ShellCommandResult {
    const sub = args[0] || 'list';
    const renderers = this.host.listPreviewRenderers?.() ?? [
      { id: 'web_live', label: 'Interactive Web / DOM UI', category: 'web' },
      { id: 'tui_live', label: 'Live TUI Terminal Engine', category: 'tui' },
      { id: 'browser_bundle', label: 'Built Browser Bundle Sandbox', category: 'web' },
      { id: 'mobile_frame', label: 'Mobile Device Frame', category: 'mobile' },
      { id: 'wireframe_a11y', label: 'Wireframe & A11y Blueprint', category: 'formal' },
      { id: 'state_matrix', label: 'Live State & Invariant Matrix', category: 'formal' }
    ];

    if (sub === 'list') {
      return {
        exitCode: 0,
        stdout: [
          ansi.bold(ansi.cyan('Registered Preview Renderers (Extensible Registry):')),
          ...renderers.map((r) => `  ${ansi.cyan(r.id.padEnd(18, ' '))} ${r.label} ${ansi.dim(`[${r.category}]`)}`)
        ].join('\n'),
        stderr: ''
      };
    }
    if (sub === 'open') {
      const id = args[1] || 'tui_live';
      this.host.openPreviewRenderer?.([id], { split: false });
      return { exitCode: 0, stdout: ansi.green(`✓ Switched Preview to '${id}'`), stderr: '' };
    }
    if (sub === 'split') {
      const ids = (args[1] || 'web_live,tui_live').split(',').map((s) => s.trim()).filter(Boolean);
      this.host.openPreviewRenderer?.(ids, { split: true });
      return { exitCode: 0, stdout: ansi.green(`✓ Opened Multi-Preview Split: ${ids.join(' | ')}`), stderr: '' };
    }
    return { exitCode: 1, stdout: '', stderr: ansi.red('Usage: preview list | open <rendererId> | split <r1,r2,...>') };
  }
}

export function listBuiltinCodegenCategories(): CodegenCategory[] {
  return Object.keys(CODEGEN_CATEGORY_META) as CodegenCategory[];
}
