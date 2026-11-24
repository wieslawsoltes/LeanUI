import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

export interface LeanCompilerDiagnostic {
  severity: 'error' | 'warning' | 'information';
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  message: string;
}

export interface LeanStatus {
  available: boolean;
  lakePath: string | null;
  leanVersion: string | null;
  projectDir: string;
}

export interface LeanVerifyResult {
  available: boolean;
  ok: boolean;
  leanVersion: string | null;
  durationMs: number;
  diagnostics: LeanCompilerDiagnostic[];
  errorMessage?: string;
}

export function resolveLakeBinary(): string | null {
  const probe = spawnSync('lake', ['--version'], { stdio: 'pipe', encoding: 'utf8' });
  if (probe.status === 0) return 'lake';

  const elanLake = join(homedir(), '.elan', 'bin', 'lake');
  if (existsSync(elanLake)) return elanLake;
  return null;
}

export function getLeanStatus(leanProjectDir: string): LeanStatus {
  const projectDir = resolve(leanProjectDir);
  const lakePath = resolveLakeBinary();
  if (!lakePath) {
    return { available: false, lakePath: null, leanVersion: null, projectDir };
  }

  const env = { ...process.env };
  const binDir = dirname(lakePath);
  if (binDir && binDir !== '.' && !(env.PATH || '').includes(binDir)) {
    env.PATH = `${binDir}:${env.PATH || ''}`;
  }

  const ver = spawnSync(lakePath, ['env', 'lean', '--version'], {
    cwd: existsSync(projectDir) ? projectDir : undefined,
    env,
    stdio: 'pipe',
    encoding: 'utf8'
  });

  const firstLine = (ver.stdout || '').trim().split('\n')[0] || null;
  return {
    available: ver.status === 0,
    lakePath,
    leanVersion: firstLine,
    projectDir
  };
}

function parseLeanJsonLines(stdout: string, stderr: string): LeanCompilerDiagnostic[] {
  const diagnostics: LeanCompilerDiagnostic[] = [];
  const combined = `${stdout}\n${stderr}`.split('\n');

  for (const rawLine of combined) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('{') && line.endsWith('}')) {
      try {
        const parsed = JSON.parse(line) as {
          severity?: string;
          pos?: { line?: number; column?: number };
          endPos?: { line?: number; column?: number };
          data?: string;
        };
        const sev =
          parsed.severity === 'error'
            ? 'error'
            : parsed.severity === 'warning'
              ? 'warning'
              : 'information';
        diagnostics.push({
          severity: sev,
          line: parsed.pos?.line ?? 1,
          column: parsed.pos?.column ?? 0,
          endLine: parsed.endPos?.line,
          endColumn: parsed.endPos?.column,
          message: String(parsed.data ?? '').trim()
        });
        continue;
      } catch {
        // fall through to non-JSON handling
      }
    }
  }

  return diagnostics;
}

export async function verifyLeanCode(
  leanSource: string,
  options: { leanProjectDir: string; timeoutMs?: number }
): Promise<LeanVerifyResult> {
  const startedAt = Date.now();
  const status = getLeanStatus(options.leanProjectDir);
  if (!status.available || !status.lakePath) {
    return {
      available: false,
      ok: false,
      leanVersion: null,
      durationMs: Date.now() - startedAt,
      diagnostics: [],
      errorMessage: 'Lean 4 compiler (lake/lean) not installed. Install elan to enable formal verification.'
    };
  }

  const tmpDir = mkdtempSync(join(tmpdir(), 'leanui-verify-'));
  const tmpFile = join(tmpDir, 'SpecCheck.lean');
  // Strip `#eval` lines during proof checking so HTML output doesn't flood stdout diagnostics
  const checkSource = leanSource
    .split('\n')
    .filter((l) => !l.trimStart().startsWith('#eval '))
    .join('\n');
  writeFileSync(tmpFile, checkSource, 'utf8');

  const env = { ...process.env };
  const binDir = dirname(status.lakePath);
  if (binDir && binDir !== '.' && !(env.PATH || '').includes(binDir)) {
    env.PATH = `${binDir}:${env.PATH || ''}`;
  }

  const timeoutMs = options.timeoutMs ?? 30000;

  try {
    const { code, stdout, stderr, timedOut } = await new Promise<{
      code: number | null;
      stdout: string;
      stderr: string;
      timedOut: boolean;
    }>((resolvePromise) => {
      const child = spawn(status.lakePath!, ['env', 'lean', '--json', tmpFile], {
        cwd: status.projectDir,
        env,
        stdio: ['ignore', 'pipe', 'pipe']
      });

      let out = '';
      let err = '';
      let didTimeout = false;

      const timer = setTimeout(() => {
        didTimeout = true;
        child.kill('SIGKILL');
      }, timeoutMs);

      child.stdout.on('data', (chunk: Buffer) => {
        out += chunk.toString('utf8');
      });
      child.stderr.on('data', (chunk: Buffer) => {
        err += chunk.toString('utf8');
      });
      child.on('close', (exitCode) => {
        clearTimeout(timer);
        resolvePromise({ code: exitCode, stdout: out, stderr: err, timedOut: didTimeout });
      });
      child.on('error', (spawnErr) => {
        clearTimeout(timer);
        resolvePromise({ code: 1, stdout: out, stderr: spawnErr.message, timedOut: false });
      });
    });

    const diagnostics = parseLeanJsonLines(stdout, stderr);
    if (timedOut) {
      diagnostics.push({
        severity: 'error',
        line: 1,
        column: 0,
        message: `Lean 4 verification timed out after ${timeoutMs}ms`
      });
    } else if (code !== 0 && !diagnostics.some((d) => d.severity === 'error')) {
      const fallbackMsg = (stderr || stdout || `Lean exited with code ${code}`).trim();
      diagnostics.push({
        severity: 'error',
        line: 1,
        column: 0,
        message: fallbackMsg
      });
    }

    const hasErrors = diagnostics.some((d) => d.severity === 'error');
    return {
      available: true,
      ok: code === 0 && !hasErrors && !timedOut,
      leanVersion: status.leanVersion,
      durationMs: Date.now() - startedAt,
      diagnostics
    };
  } finally {
    try {
      rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // best-effort cleanup
    }
  }
}
