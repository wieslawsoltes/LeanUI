import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import {
  ACP_PROTOCOL_VERSION,
  type AcpConfigOption,
  type AcpInitializeResult,
  type AcpJsonRpcRequest,
  type AcpJsonRpcResponse,
  type AcpMcpServerSpec,
  type AcpSessionNewResult,
  type AcpSessionUpdateNotification,
  type AgentMode
} from './types.js';

export interface AcpClientCallbacks {
  onUpdate?: (note: AcpSessionUpdateNotification) => void;
  onPermissionRequest?: (params: Record<string, unknown>) => Promise<boolean>;
}

/**
 * Local ACP v1 STDIO Client — spawns ANY local ACP-compliant coding agent subprocess
 * (e.g. `gemini --experimental-acp`, `opencode acp`, `goose acp`, `claude-code-acp`, or `leanui-acp`)
 * and speaks strict line-delimited JSON-RPC 2.0 over stdin/stdout.
 */
export class AcpStdioClient {
  private child: ChildProcessWithoutNullStreams | null = null;
  private nextId = 1;
  private pending = new Map<number, { resolve: (val: unknown) => void; reject: (err: Error) => void }>();
  private callbacks: AcpClientCallbacks;
  private buf = '';

  constructor(callbacks: AcpClientCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public start(command: string, args: string[] = [], opts?: { cwd?: string; env?: Record<string, string> }): void {
    this.child = spawn(command, args, {
      cwd: opts?.cwd || process.cwd(),
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, ...(opts?.env || {}) }
    });

    this.child.stdout.on('data', (chunk: Buffer) => {
      this.buf += chunk.toString('utf8');
      const lines = this.buf.split('\n');
      this.buf = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const msg = JSON.parse(trimmed) as AcpJsonRpcRequest & AcpJsonRpcResponse;
          void this.handleIncoming(msg);
        } catch {
          // ignore non-JSON debug lines
        }
      }
    });

    this.child.on('error', (err) => {
      for (const p of this.pending.values()) p.reject(err);
      this.pending.clear();
    });

    this.child.on('close', (code) => {
      if (this.pending.size > 0) {
        const err = new Error(`ACP subprocess '${command}' exited unexpectedly with code ${code ?? -1}`);
        for (const p of this.pending.values()) p.reject(err);
        this.pending.clear();
      }
    });
  }

  private async handleIncoming(msg: AcpJsonRpcRequest & AcpJsonRpcResponse): Promise<void> {
    if (msg.id !== undefined && msg.id !== null && !msg.method) {
      const slot = this.pending.get(Number(msg.id));
      if (!slot) return;
      this.pending.delete(Number(msg.id));
      if (msg.error) slot.reject(new Error(`ACP error ${msg.error.code}: ${msg.error.message}`));
      else slot.resolve(msg.result);
      return;
    }

    if (msg.method === 'session/update') {
      this.callbacks.onUpdate?.(msg as unknown as AcpSessionUpdateNotification);
      return;
    }

    if (msg.method === 'session/request_permission' && msg.id !== undefined) {
      const allow = this.callbacks.onPermissionRequest ? await this.callbacks.onPermissionRequest(msg.params ?? {}) : true;
      const resp: AcpJsonRpcResponse = {
        jsonrpc: '2.0',
        id: msg.id,
        result: { outcome: { outcome: allow ? 'selected' : 'cancelled', optionId: allow ? 'allow_once' : 'reject_once' } }
      };
      this.child?.stdin.write(`${JSON.stringify(resp)}\n`);
    }
  }

  public request<T = unknown>(method: string, params: Record<string, unknown> = {}, timeoutMs = 45000): Promise<T> {
    if (!this.child) return Promise.reject(new Error('ACP subprocess not started'));
    const id = this.nextId++;
    const payload: AcpJsonRpcRequest = { jsonrpc: '2.0', id, method, params };
    return new Promise<T>((resolveReq, rejectReq) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          rejectReq(new Error(`ACP request '${method}' timed out after ${timeoutMs}ms`));
        }
      }, timeoutMs);

      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolveReq(val as T);
        },
        reject: (err) => {
          clearTimeout(timer);
          rejectReq(err);
        }
      });
      this.child!.stdin.write(`${JSON.stringify(payload)}\n`);
    });
  }

  public async initialize(): Promise<AcpInitializeResult> {
    return this.request<AcpInitializeResult>('initialize', {
      protocolVersion: ACP_PROTOCOL_VERSION,
      clientInfo: { name: 'LeanUI Studio', version: '0.2.0' },
      clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }
    });
  }

  public async newSession(
    cwd: string,
    mcpServers: AcpMcpServerSpec[] = [],
    extra: Record<string, unknown> = {}
  ): Promise<AcpSessionNewResult> {
    return this.request<AcpSessionNewResult>('session/new', { cwd, mcpServers, ...extra });
  }

  public async setMode(sessionId: string, modeId: AgentMode): Promise<{ sessionId: string; currentModeId: string; configOptions?: AcpConfigOption[] }> {
    return this.request('session/set_mode', { sessionId, modeId });
  }

  public async setModel(
    sessionId: string,
    modelId: string,
    opts?: { apiKey?: string; baseUrl?: string }
  ): Promise<{ sessionId: string; currentModelId: string; configOptions?: AcpConfigOption[] }> {
    return this.request('session/set_model', {
      sessionId,
      modelId,
      ...(opts?.apiKey ? { apiKey: opts.apiKey } : {}),
      ...(opts?.baseUrl ? { baseUrl: opts.baseUrl } : {})
    });
  }

  public async setConfigOption(
    sessionId: string,
    configId: string,
    value: string
  ): Promise<{ sessionId: string; configId: string; value: string; configOptions: AcpConfigOption[] }> {
    return this.request('session/set_config_option', { sessionId, configId, value });
  }

  public async prompt(sessionId: string, text: string): Promise<{ stopReason: string; message?: string }> {
    return this.request('session/prompt', {
      sessionId,
      prompt: [{ type: 'text', text }]
    });
  }

  public close(): void {
    if (this.child) {
      this.child.kill();
      this.child = null;
    }
  }
}

/**
 * Remote ACP v1 HTTP Client — connects to ANY remote ACP coding agent harness over HTTP JSON-RPC
 * (with optional Bearer token / custom headers) and supports full model/mode/reasoning/approval config.
 */
export class AcpRemoteHttpClient {
  private url: string;
  private headers: Record<string, string>;
  private nextId = 1;
  private callbacks: AcpClientCallbacks;

  constructor(url: string, opts?: { bearerToken?: string; headers?: Record<string, string>; callbacks?: AcpClientCallbacks }) {
    this.url = url;
    this.headers = {
      'Content-Type': 'application/json',
      ...(opts?.bearerToken ? { Authorization: `Bearer ${opts.bearerToken}` } : {}),
      ...(opts?.headers || {})
    };
    this.callbacks = opts?.callbacks || {};
  }

  public async request<T = unknown>(method: string, params: Record<string, unknown> = {}, signal?: AbortSignal): Promise<T> {
    const id = this.nextId++;
    const res = await fetch(this.url, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      signal
    });
    if (!res.ok) {
      throw new Error(`Remote ACP HTTP ${res.status}: ${await res.text()}`);
    }
    const data = (await res.json()) as AcpJsonRpcResponse;
    if (data.error) {
      throw new Error(`Remote ACP error ${data.error.code}: ${data.error.message}`);
    }
    const result = data.result as Record<string, unknown> | undefined;
    if (result && Array.isArray(result.updates)) {
      for (const u of result.updates as AcpSessionUpdateNotification[]) {
        this.callbacks.onUpdate?.(u);
      }
    }
    return data.result as T;
  }

  public async initialize(signal?: AbortSignal): Promise<AcpInitializeResult> {
    return this.request<AcpInitializeResult>(
      'initialize',
      {
        protocolVersion: ACP_PROTOCOL_VERSION,
        clientInfo: { name: 'LeanUI Studio Remote Client', version: '0.2.0' },
        clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }
      },
      signal
    );
  }

  public async newSession(
    cwd: string,
    mcpServers: AcpMcpServerSpec[] = [],
    extra?: Record<string, unknown>,
    signal?: AbortSignal
  ): Promise<AcpSessionNewResult> {
    return this.request<AcpSessionNewResult>('session/new', { cwd, mcpServers, ...(extra || {}) }, signal);
  }

  public async setMode(
    sessionId: string,
    modeId: AgentMode,
    signal?: AbortSignal
  ): Promise<{ sessionId: string; currentModeId: string; configOptions?: AcpConfigOption[] }> {
    return this.request('session/set_mode', { sessionId, modeId }, signal);
  }

  public async setModel(
    sessionId: string,
    modelId: string,
    opts?: { apiKey?: string; baseUrl?: string },
    signal?: AbortSignal
  ): Promise<{ sessionId: string; currentModelId: string; configOptions?: AcpConfigOption[] }> {
    return this.request(
      'session/set_model',
      {
        sessionId,
        modelId,
        ...(opts?.apiKey ? { apiKey: opts.apiKey } : {}),
        ...(opts?.baseUrl ? { baseUrl: opts.baseUrl } : {})
      },
      signal
    );
  }

  public async setConfigOption(
    sessionId: string,
    configId: string,
    value: string,
    signal?: AbortSignal
  ): Promise<{ sessionId: string; configId: string; value: string; configOptions: AcpConfigOption[] }> {
    return this.request('session/set_config_option', { sessionId, configId, value }, signal);
  }

  public async prompt(
    sessionId: string,
    text: string,
    signal?: AbortSignal
  ): Promise<{ stopReason: string; message?: string; updates?: AcpSessionUpdateNotification[] }> {
    return this.request('session/prompt', { sessionId, prompt: [{ type: 'text', text }] }, signal);
  }
}
