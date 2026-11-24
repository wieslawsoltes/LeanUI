import { createCompiler, type LeanWasmCompiler } from '../vendor/index.js';

export interface LeanWasmDiagnostic {
  severity: 'error' | 'warning' | 'information';
  line: number;
  column: number;
  message: string;
}

export interface LeanWasmVerifyResult {
  available: boolean;
  ok: boolean;
  leanVersion: string;
  durationMs: number;
  diagnostics: LeanWasmDiagnostic[];
  output: string;
  errorMessage?: string;
}

export interface LeanWasmProbeStatus {
  available: boolean;
  crossOriginIsolated: boolean;
  coreVersion: string | null;
  baseUrl: string;
}

function parseErrorLine(raw: string): LeanWasmDiagnostic {
  let severity: LeanWasmDiagnostic['severity'] = 'error';
  let body = raw.trim();

  if (body.startsWith('warning:')) {
    severity = 'warning';
    body = body.slice('warning:'.length).trim();
  } else if (body.startsWith('error:')) {
    severity = 'error';
    body = body.slice('error:'.length).trim();
  } else if (body.startsWith('note:')) {
    severity = 'information';
    body = body.slice('note:'.length).trim();
  }

  let line = 1;
  let column = 0;
  const posMatch =
    body.match(/\(line (\d+)(?:,\s*col (\d+))?\)\s*$/) ||
    body.match(/at line (\d+)(?:,\s*column (\d+))?/);
  if (posMatch) {
    line = Number(posMatch[1]) || 1;
    column = Number(posMatch[2]) || 0;
  }

  return {
    severity,
    line,
    column,
    message: body
  };
}

export async function probeLeanWasmAssets(baseUrl = './'): Promise<LeanWasmProbeStatus> {
  const normalized = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const manifestUrl = new URL(`${normalized}lean-wasm/core-layer.json`, window.location.href).href;
  const isolated = Boolean(typeof window !== 'undefined' && window.crossOriginIsolated);

  try {
    const res = await fetch(manifestUrl, { method: 'GET' });
    if (!res.ok) {
      return { available: false, crossOriginIsolated: isolated, coreVersion: null, baseUrl: normalized };
    }
    const manifest = (await res.json()) as { version?: string; leanCommit?: string };
    const coreVersion = manifest.version || manifest.leanCommit || 'Lean 4 WASM';
    return { available: true, crossOriginIsolated: isolated, coreVersion, baseUrl: normalized };
  } catch {
    return { available: false, crossOriginIsolated: isolated, coreVersion: null, baseUrl: normalized };
  }
}

export class LeanWasmVerifier {
  private compiler: LeanWasmCompiler | null = null;
  private initPromise: Promise<LeanWasmCompiler> | null = null;
  private leanVersionLabel = 'Lean 4 (WebAssembly)';
  private readonly baseUrl: string;
  private readonly onProgress?: (message: string) => void;

  constructor(options: { baseUrl?: string; onProgress?: (message: string) => void } = {}) {
    this.baseUrl = options.baseUrl ?? './';
    this.onProgress = options.onProgress;
  }

  async ensureReady(): Promise<LeanWasmCompiler> {
    if (this.compiler) return this.compiler;
    if (!this.initPromise) {
      this.initPromise = (async () => {
        const probe = await probeLeanWasmAssets(this.baseUrl);
        if (!probe.available) {
          throw new Error(
            'Lean 4 WASM assets not found at lean-wasm/. Run `npm run fetch:lean-wasm` (or deploy via GitHub Actions).'
          );
        }
        if (probe.coreVersion) {
          this.leanVersionLabel = `Lean 4 WASM (${probe.coreVersion})`;
        }

        const absBase = new URL(this.baseUrl, window.location.href).href;
        const compiler = await createCompiler({
          baseUrl: absBase,
          syntaxCheck: 'off',
          onProgress: (msg) => this.onProgress?.(msg),
          onStatus: (msg) => this.onProgress?.(msg)
        });
        this.compiler = compiler;
        return compiler;
      })();

      this.initPromise.catch(() => {
        this.initPromise = null;
      });
    }
    return this.initPromise;
  }

  async verify(standaloneLeanSource: string): Promise<LeanWasmVerifyResult> {
    const startedAt = performance.now();
    try {
      const compiler = await this.ensureReady();
      // Strip `#eval` lines during kernel proof checking so stdout stays focused on proof diagnostics
      const checkSource = standaloneLeanSource
        .split('\n')
        .filter((l) => !l.trimStart().startsWith('#eval '))
        .join('\n');

      const result = await compiler.run(checkSource, undefined, { syntaxCheck: 'off' });
      const diagnostics = result.errors.map(parseErrorLine);
      const hasErrors = result.exitCode !== 0 || diagnostics.some((d) => d.severity === 'error');

      return {
        available: true,
        ok: !hasErrors,
        leanVersion: this.leanVersionLabel,
        durationMs: result.compileMs || Math.round(performance.now() - startedAt),
        diagnostics,
        output: result.output
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        available: false,
        ok: false,
        leanVersion: this.leanVersionLabel,
        durationMs: Math.round(performance.now() - startedAt),
        diagnostics: [],
        output: '',
        errorMessage: message
      };
    }
  }

  dispose(): void {
    this.compiler?.dispose();
    this.compiler = null;
    this.initPromise = null;
  }
}

export function createLeanWasmVerifier(options?: {
  baseUrl?: string;
  onProgress?: (message: string) => void;
}): LeanWasmVerifier {
  return new LeanWasmVerifier(options);
}
