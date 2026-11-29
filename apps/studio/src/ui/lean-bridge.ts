import { createLeanWasmVerifier, probeLeanWasmAssets, type LeanWasmVerifier } from '@leanui/lean-wasm';

export type LeanBackendMode = 'wasm' | 'native';

export interface LeanCompilerDiagnostic {
  severity: 'error' | 'warning' | 'information';
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  message: string;
}

export interface LeanBackendsStatus {
  wasmAvailable: boolean;
  wasmVersion: string | null;
  nativeAvailable: boolean;
  nativeVersion: string | null;
  crossOriginIsolated: boolean;
}

export interface LeanVerifyResponse {
  available: boolean;
  ok: boolean;
  backend: LeanBackendMode;
  leanVersion: string | null;
  durationMs: number;
  diagnostics: LeanCompilerDiagnostic[];
  errorMessage?: string;
}

let sharedWasmVerifier: LeanWasmVerifier | null = null;
let activeProgressCallback: ((message: string) => void) | null = null;

/**
 * On static hosts like GitHub Pages where custom HTTP headers cannot be configured,
 * register a tiny service worker that injects COOP/COEP so Lean 4 WASM SharedArrayBuffer works.
 */
export function ensureCrossOriginIsolation(): void {
  if (typeof window === 'undefined' || window.crossOriginIsolated) return;
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return;
  }

  const reloadKey = 'leanui_coi_reloaded';
  void navigator.serviceWorker
    .register('./coi-serviceworker.js')
    .then((reg) => {
      const triggerReload = () => {
        if (!window.crossOriginIsolated && !sessionStorage.getItem(reloadKey)) {
          sessionStorage.setItem(reloadKey, '1');
          window.location.reload();
        }
      };
      if (reg.active && !navigator.serviceWorker.controller) {
        triggerReload();
      } else if (reg.installing) {
        reg.installing.addEventListener('statechange', () => {
          if (reg.installing?.state === 'activated') triggerReload();
        });
      }
    })
    .catch(() => {
      // Service worker unavailable; native or unshared WASM still works
    });
}

async function fetchNativeLeanStatus(): Promise<{ available: boolean; leanVersion: string | null }> {
  if (typeof location !== 'undefined' && /\.github\.io$/i.test(location.hostname)) {
    return { available: false, leanVersion: null };
  }
  try {
    const res = await fetch('/api/lean-status', { method: 'GET' });
    if (!res.ok) return { available: false, leanVersion: null };
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return { available: false, leanVersion: null };
    const data = (await res.json()) as { available?: boolean; leanVersion?: string | null };
    return { available: Boolean(data.available), leanVersion: data.leanVersion ?? null };
  } catch {
    return { available: false, leanVersion: null };
  }
}

export async function probeLeanBackends(): Promise<LeanBackendsStatus> {
  const [wasm, native] = await Promise.all([probeLeanWasmAssets('./'), fetchNativeLeanStatus()]);
  return {
    wasmAvailable: wasm.available,
    wasmVersion: wasm.coreVersion ? `Lean 4 WASM (${wasm.coreVersion})` : null,
    nativeAvailable: native.available,
    nativeVersion: native.leanVersion,
    crossOriginIsolated: wasm.crossOriginIsolated
  };
}

export async function verifyWithLeanKernel(params: {
  backend: LeanBackendMode;
  lakeCode: string;
  standaloneCode: string;
  onProgress?: (message: string) => void;
}): Promise<LeanVerifyResponse> {
  const { backend, lakeCode, standaloneCode, onProgress } = params;

  if (backend === 'wasm') {
    activeProgressCallback = onProgress ?? null;
    if (!sharedWasmVerifier) {
      sharedWasmVerifier = createLeanWasmVerifier({
        baseUrl: './',
        onProgress: (msg) => activeProgressCallback?.(msg)
      });
    }
    const res = await sharedWasmVerifier.verify(standaloneCode);
    activeProgressCallback = null;
    return {
      available: res.available,
      ok: res.ok,
      backend: 'wasm',
      leanVersion: res.leanVersion,
      durationMs: res.durationMs,
      diagnostics: res.diagnostics,
      errorMessage: res.errorMessage
    };
  }

  try {
    const res = await fetch('/api/verify-lean', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: lakeCode })
    });
    if (!res.ok) {
      return {
        available: false,
        ok: false,
        backend: 'native',
        leanVersion: null,
        durationMs: 0,
        diagnostics: [],
        errorMessage: `Native Lean server returned HTTP ${res.status}`
      };
    }
    const data = (await res.json()) as Omit<LeanVerifyResponse, 'backend'>;
    return { ...data, backend: 'native' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      available: false,
      ok: false,
      backend: 'native',
      leanVersion: null,
      durationMs: 0,
      diagnostics: [],
      errorMessage: `Native Lean server unavailable (${msg})`
    };
  }
}
