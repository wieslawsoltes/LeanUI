export interface LeanCompilerDiagnostic {
  severity: 'error' | 'warning' | 'information';
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  message: string;
}

export interface LeanStatusResponse {
  available: boolean;
  leanVersion: string | null;
}

export interface LeanVerifyResponse {
  available: boolean;
  ok: boolean;
  leanVersion: string | null;
  durationMs: number;
  diagnostics: LeanCompilerDiagnostic[];
  errorMessage?: string;
}

export async function fetchLeanStatus(): Promise<LeanStatusResponse> {
  try {
    const res = await fetch('/api/lean-status', { method: 'GET' });
    if (!res.ok) return { available: false, leanVersion: null };
    return (await res.json()) as LeanStatusResponse;
  } catch {
    return { available: false, leanVersion: null };
  }
}

export async function verifyWithLeanKernel(code: string): Promise<LeanVerifyResponse> {
  try {
    const res = await fetch('/api/verify-lean', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code })
    });
    if (!res.ok) {
      return {
        available: false,
        ok: false,
        leanVersion: null,
        durationMs: 0,
        diagnostics: [],
        errorMessage: `Lean server returned HTTP ${res.status}`
      };
    }
    return (await res.json()) as LeanVerifyResponse;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      available: false,
      ok: false,
      leanVersion: null,
      durationMs: 0,
      diagnostics: [],
      errorMessage: `Lean verification bridge unavailable (${msg})`
    };
  }
}
