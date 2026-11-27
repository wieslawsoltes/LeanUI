import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import {
  ACP_PROTOCOL_VERSION,
  type AcpConfigOption,
  type AcpContentBlock,
  type AcpInitializeResult,
  type AcpJsonRpcRequest,
  type AcpJsonRpcResponse,
  type AcpMcpServerSpec,
  type AcpSessionCloseResult,
  type AcpSessionForkResult,
  type AcpSessionListParams,
  type AcpSessionListResult,
  type AcpSessionNewResult,
  type AcpSessionResumeResult,
  type AcpSessionUpdateNotification,
  type AgentMode
} from './types.js';

export type AcpPermissionCallbackResult =
  | boolean
  | 'allow_once'
  | 'allow_always'
  | 'reject_once'
  | 'reject_always'
  | 'cancelled';

export interface AcpClientCallbacks {
  onUpdate?: (note: AcpSessionUpdateNotification) => void;
  onPermissionRequest?: (params: Record<string, unknown>) => Promise<AcpPermissionCallbackResult>;
  onReadTextFile?: (params: { path: string; line?: number; limit?: number }) => Promise<{ content: string }>;
  onWriteTextFile?: (params: { path: string; content: string }) => Promise<{ written: boolean }>;
}

/**
 * Local ACP v1 / v2 Latest STDIO Client — spawns ANY local ACP-compliant coding agent subprocess
 * (e.g. `gemini --experimental-acp`, `opencode acp`, `goose acp`, `claude-code-acp`, or `leanui-acp`)
 * and speaks strict bidirectional line-delimited JSON-RPC 2.0 over stdin/stdout.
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
      const decision: AcpPermissionCallbackResult = this.callbacks.onPermissionRequest
        ? await this.callbacks.onPermissionRequest(msg.params ?? {})
        : 'allow_once';
      let outcome: { outcome: 'selected'; optionId: string } | { outcome: 'cancelled' };
      if (decision === true) {
        outcome = { outcome: 'selected', optionId: 'allow_once' };
      } else if (decision === false || decision === 'cancelled') {
        outcome = { outcome: 'cancelled' };
      } else {
        outcome = { outcome: 'selected', optionId: decision };
      }
      const resp: AcpJsonRpcResponse = {
        jsonrpc: '2.0',
        id: msg.id,
        result: { outcome }
      };
      this.child?.stdin.write(`${JSON.stringify(resp)}\n`);
      return;
    }

    if (msg.method === 'fs/read_text_file' && msg.id !== undefined) {
      try {
        if (!this.callbacks.onReadTextFile) throw new Error('Client fs/read_text_file capability disabled');
        const out = await this.callbacks.onReadTextFile(msg.params as { path: string; line?: number; limit?: number });
        this.child?.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: out })}\n`);
      } catch (err) {
        this.child?.stdin.write(
          `${JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: err instanceof Error ? err.message : String(err) } })}\n`
        );
      }
      return;
    }

    if (msg.method === 'fs/write_text_file' && msg.id !== undefined) {
      try {
        if (!this.callbacks.onWriteTextFile) throw new Error('Client fs/write_text_file capability disabled');
        const out = await this.callbacks.onWriteTextFile(msg.params as { path: string; content: string });
        this.child?.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: out })}\n`);
      } catch (err) {
        this.child?.stdin.write(
          `${JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: err instanceof Error ? err.message : String(err) } })}\n`
        );
      }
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

  public async initialize(protocolVersion: number = ACP_PROTOCOL_VERSION): Promise<AcpInitializeResult> {
    return this.request<AcpInitializeResult>('initialize', {
      protocolVersion,
      clientInfo: { name: 'LeanUI Studio', version: '0.3.0' },
      clientCapabilities: {
        fs: {
          readTextFile: Boolean(this.callbacks.onReadTextFile),
          writeTextFile: Boolean(this.callbacks.onWriteTextFile)
        },
        terminal: false
      }
    });
  }

  public async authenticate(methodId: string, extra: Record<string, unknown> = {}): Promise<{ authenticated: boolean; methodId: string }> {
    return this.request('authenticate', { methodId, ...extra });
  }

  public async newSession(
    cwd: string,
    mcpServers: AcpMcpServerSpec[] = [],
    extra: Record<string, unknown> = {}
  ): Promise<AcpSessionNewResult> {
    return this.request<AcpSessionNewResult>('session/new', { cwd, mcpServers, ...extra });
  }

  public async listSessions(params: AcpSessionListParams = {}): Promise<AcpSessionListResult> {
    return this.request<AcpSessionListResult>('session/list', params as Record<string, unknown>);
  }

  public async loadSession(sessionId: string): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>('session/load', { sessionId });
  }

  public async resumeSession(
    sessionId: string,
    opts?: { cwd?: string; mcpServers?: AcpMcpServerSpec[] }
  ): Promise<AcpSessionResumeResult> {
    return this.request<AcpSessionResumeResult>('session/resume', { sessionId, ...(opts || {}) });
  }

  public async forkSession(
    sessionId: string,
    opts?: { cwd?: string; title?: string; mcpServers?: AcpMcpServerSpec[] }
  ): Promise<AcpSessionForkResult> {
    return this.request<AcpSessionForkResult>('session/fork', { sessionId, ...(opts || {}) });
  }

  public async closeSession(sessionId: string): Promise<AcpSessionCloseResult> {
    return this.request<AcpSessionCloseResult>('session/close', { sessionId });
  }

  public async cancelSession(sessionId: string): Promise<{ cancelled: boolean }> {
    return this.request<{ cancelled: boolean }>('session/cancel', { sessionId });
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
    value: string | boolean
  ): Promise<{ sessionId: string; configId: string; value: string | boolean; configOptions: AcpConfigOption[] }> {
    return this.request('session/set_config_option', { sessionId, configId, value });
  }

  public async prompt(
    sessionId: string,
    textOrBlocks: string | AcpContentBlock[],
    opts?: { steer?: boolean }
  ): Promise<{ stopReason: string; message?: string; usage?: { used: number; size: number }; cursor?: number }> {
    const promptBlocks: AcpContentBlock[] =
      typeof textOrBlocks === 'string' ? [{ type: 'text', text: textOrBlocks }] : textOrBlocks;
    return this.request('session/prompt', {
      sessionId,
      prompt: promptBlocks,
      ...(opts?.steer ? { steer: true } : {})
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
 * Remote ACP v1 / v2 Latest HTTP + Streamable SSE Client — connects to ANY remote ACP coding agent harness
 * over HTTP JSON-RPC (with optional Bearer token, live SSE `Accept: text/event-stream` notifications,
 * and full session lifecycle: list, load, resume, fork, close, cancel, set_mode, set_model, set_config_option).
 */
export class AcpRemoteHttpClient {
  private url: string;
  private headers: Record<string, string>;
  private nextId = 1;
  private callbacks: AcpClientCallbacks;
  private preferStream: boolean;

  constructor(
    url: string,
    opts?: {
      bearerToken?: string;
      headers?: Record<string, string>;
      callbacks?: AcpClientCallbacks;
      stream?: boolean;
    }
  ) {
    this.url = url;
    this.preferStream = Boolean(opts?.stream);
    this.headers = {
      'Content-Type': 'application/json',
      ...(opts?.bearerToken ? { Authorization: `Bearer ${opts.bearerToken}` } : {}),
      ...(opts?.headers || {})
    };
    this.callbacks = opts?.callbacks || {};
  }

  public async request<T = unknown>(
    method: string,
    params: Record<string, unknown> = {},
    signal?: AbortSignal,
    opts?: { stream?: boolean }
  ): Promise<T> {
    const id = this.nextId++;
    const useStream = opts?.stream ?? this.preferStream;
    const reqHeaders: Record<string, string> = {
      ...this.headers,
      ...(useStream ? { Accept: 'text/event-stream, application/json' } : { Accept: 'application/json' })
    };
    const res = await fetch(this.url, {
      method: 'POST',
      headers: reqHeaders,
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      signal
    });
    if (!res.ok) {
      throw new Error(`Remote ACP HTTP ${res.status}: ${await res.text()}`);
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/event-stream') && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let finalResponse: AcpJsonRpcResponse | null = null;
      let streamedUpdates = 0;

      const processBlock = (block: string) => {
        const lines = block.split('\n');
        let eventName = 'message';
        const dataLines: string[] = [];
        for (const l of lines) {
          if (l.startsWith('event:')) eventName = l.slice(6).trim();
          else if (l.startsWith('data:')) dataLines.push(l.slice(5).trim());
        }
        const payload = dataLines.join('\n');
        if (!payload) return;
        try {
          const parsed = JSON.parse(payload) as AcpSessionUpdateNotification & AcpJsonRpcResponse;
          if (eventName === 'session/update' || parsed.method === 'session/update') {
            streamedUpdates++;
            this.callbacks.onUpdate?.(parsed as AcpSessionUpdateNotification);
          } else if (eventName === 'response' || parsed.id !== undefined) {
            finalResponse = parsed as AcpJsonRpcResponse;
          }
        } catch {
          // ignore malformed SSE chunk
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf('\n\n')) !== -1) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          processBlock(chunk);
        }
      }
      if (buf.trim()) processBlock(buf);

      const resolved = finalResponse as AcpJsonRpcResponse | null;
      if (!resolved) {
        throw new Error(`Remote ACP SSE stream for '${method}' ended without a JSON-RPC response`);
      }
      if (resolved.error) {
        throw new Error(`Remote ACP error ${resolved.error.code}: ${resolved.error.message}`);
      }
      const result = resolved.result as Record<string, unknown> | undefined;
      if (streamedUpdates === 0 && result && Array.isArray(result.updates)) {
        for (const u of result.updates as AcpSessionUpdateNotification[]) {
          this.callbacks.onUpdate?.(u);
        }
      }
      return resolved.result as T;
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

  public async initialize(
    optsOrSignal?: AbortSignal | { protocolVersion?: number; signal?: AbortSignal }
  ): Promise<AcpInitializeResult> {
    const isSignal = optsOrSignal && typeof (optsOrSignal as AbortSignal).aborted === 'boolean';
    const signal = isSignal ? (optsOrSignal as AbortSignal) : (optsOrSignal as { signal?: AbortSignal } | undefined)?.signal;
    const protocolVersion =
      !isSignal && typeof (optsOrSignal as { protocolVersion?: number } | undefined)?.protocolVersion === 'number'
        ? (optsOrSignal as { protocolVersion: number }).protocolVersion
        : ACP_PROTOCOL_VERSION;
    return this.request<AcpInitializeResult>(
      'initialize',
      {
        protocolVersion,
        clientInfo: { name: 'LeanUI Studio Remote Client', version: '0.3.0' },
        clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }
      },
      signal,
      { stream: false }
    );
  }

  public async authenticate(
    methodId: string,
    extra: Record<string, unknown> = {},
    signal?: AbortSignal
  ): Promise<{ authenticated: boolean; methodId: string }> {
    return this.request('authenticate', { methodId, ...extra }, signal, { stream: false });
  }

  public async newSession(
    cwd: string,
    mcpServers: AcpMcpServerSpec[] = [],
    extra?: Record<string, unknown>,
    signal?: AbortSignal
  ): Promise<AcpSessionNewResult> {
    return this.request<AcpSessionNewResult>('session/new', { cwd, mcpServers, ...(extra || {}) }, signal, { stream: false });
  }

  public async listSessions(params: AcpSessionListParams = {}, signal?: AbortSignal): Promise<AcpSessionListResult> {
    return this.request<AcpSessionListResult>('session/list', params as Record<string, unknown>, signal, { stream: false });
  }

  public async loadSession(sessionId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>('session/load', { sessionId }, signal);
  }

  public async resumeSession(
    sessionId: string,
    opts?: { cwd?: string; mcpServers?: AcpMcpServerSpec[] },
    signal?: AbortSignal
  ): Promise<AcpSessionResumeResult> {
    return this.request<AcpSessionResumeResult>('session/resume', { sessionId, ...(opts || {}) }, signal);
  }

  public async forkSession(
    sessionId: string,
    opts?: { cwd?: string; title?: string; mcpServers?: AcpMcpServerSpec[] },
    signal?: AbortSignal
  ): Promise<AcpSessionForkResult> {
    return this.request<AcpSessionForkResult>('session/fork', { sessionId, ...(opts || {}) }, signal, { stream: false });
  }

  public async closeSession(sessionId: string, signal?: AbortSignal): Promise<AcpSessionCloseResult> {
    return this.request<AcpSessionCloseResult>('session/close', { sessionId }, signal, { stream: false });
  }

  public async cancelSession(sessionId: string, signal?: AbortSignal): Promise<{ cancelled: boolean }> {
    return this.request<{ cancelled: boolean }>('session/cancel', { sessionId }, signal, { stream: false });
  }

  public async setMode(
    sessionId: string,
    modeId: AgentMode,
    signal?: AbortSignal
  ): Promise<{ sessionId: string; currentModeId: string; configOptions?: AcpConfigOption[] }> {
    return this.request('session/set_mode', { sessionId, modeId }, signal, { stream: false });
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
      signal,
      { stream: false }
    );
  }

  public async setConfigOption(
    sessionId: string,
    configId: string,
    value: string | boolean,
    signal?: AbortSignal
  ): Promise<{ sessionId: string; configId: string; value: string | boolean; configOptions: AcpConfigOption[] }> {
    return this.request('session/set_config_option', { sessionId, configId, value }, signal, { stream: false });
  }

  public async prompt(
    sessionId: string,
    textOrBlocks: string | AcpContentBlock[],
    optsOrSignal?: AbortSignal | { steer?: boolean; stream?: boolean; signal?: AbortSignal }
  ): Promise<{
    stopReason: string;
    message?: string;
    usage?: { used: number; size: number };
    cursor?: number;
    updates?: AcpSessionUpdateNotification[];
  }> {
    const isSignal = optsOrSignal && typeof (optsOrSignal as AbortSignal).aborted === 'boolean';
    const signal = isSignal ? (optsOrSignal as AbortSignal) : (optsOrSignal as { signal?: AbortSignal } | undefined)?.signal;
    const steer = !isSignal ? Boolean((optsOrSignal as { steer?: boolean } | undefined)?.steer) : false;
    const stream = !isSignal ? (optsOrSignal as { stream?: boolean } | undefined)?.stream : undefined;
    const promptBlocks: AcpContentBlock[] =
      typeof textOrBlocks === 'string' ? [{ type: 'text', text: textOrBlocks }] : textOrBlocks;
    return this.request(
      'session/prompt',
      { sessionId, prompt: promptBlocks, ...(steer ? { steer: true } : {}) },
      signal,
      stream !== undefined ? { stream } : undefined
    );
  }
}
