import { uid } from '@leanui/core';
import type { LeanUIMcpServer } from '@leanui/mcp-server';
import { AgentHarnessEngine } from './harness.js';
import { PROVIDER_CATALOG } from './providers.js';
import {
  ACP_PROTOCOL_VERSION,
  type AcpContentBlock,
  type AcpInitializeResult,
  type AcpJsonRpcRequest,
  type AcpJsonRpcResponse,
  type AcpMcpServerSpec,
  type AcpSessionNewParams,
  type AcpSessionPromptParams,
  type AcpSessionUpdateNotification,
  type AcpSessionUpdatePayload,
  type AgentMode,
  type AgentPermissionMode,
  type AgentProviderId
} from './types.js';

export interface AcpSessionState {
  sessionId: string;
  cwd: string;
  mcpServers: AcpMcpServerSpec[];
  provider: AgentProviderId;
  model: string;
  apiKey?: string;
  baseUrl?: string;
  mode: AgentMode;
  permissionMode: AgentPermissionMode;
  history: Array<{ role: 'user' | 'assistant'; text: string; timestamp: string }>;
  abortController?: AbortController;
}

export interface LeanUIAcpAgentOptions {
  mcpServer: LeanUIMcpServer;
  defaultProvider?: AgentProviderId;
  defaultModel?: string;
  onNotification?: (note: AcpSessionUpdateNotification) => void;
}

function acpSuccess(id: string | number | null, result: unknown): AcpJsonRpcResponse {
  return { jsonrpc: '2.0', id, result };
}

function acpError(id: string | number | null, code: number, message: string, data?: unknown): AcpJsonRpcResponse {
  return { jsonrpc: '2.0', id, error: { code, message, ...(data !== undefined ? { data } : {}) } };
}

function extractPromptText(prompt: AcpSessionPromptParams['prompt']): string {
  const blocks: AcpContentBlock[] = Array.isArray(prompt) ? prompt : Array.isArray(prompt?.content) ? prompt.content : [];
  return blocks
    .map((b) => (b.type === 'text' ? b.text || '' : b.uri ? `[Resource: ${b.uri}]` : ''))
    .filter(Boolean)
    .join('\n')
    .trim();
}

/**
 * Official Agent Client Protocol (ACP v1) compliant Coding Agent Server for LeanUI.
 * Works over STDIO (Zed / JetBrains / local ACP clients) and HTTP/SSE (remote ACP clients).
 */
export class LeanUIAcpAgent {
  private engine: AgentHarnessEngine;
  private sessions = new Map<string, AcpSessionState>();
  private defaultProvider: AgentProviderId;
  private defaultModel: string;
  private onNotification?: (note: AcpSessionUpdateNotification) => void;

  constructor(options: LeanUIAcpAgentOptions) {
    this.engine = new AgentHarnessEngine(options.mcpServer);
    this.defaultProvider = options.defaultProvider ?? 'leanui_builtin';
    this.defaultModel = options.defaultModel ?? 'leanui-architect-v1';
    this.onNotification = options.onNotification;
  }

  public getEngine(): AgentHarnessEngine {
    return this.engine;
  }

  public listSessions(): Array<{ sessionId: string; cwd: string; provider: AgentProviderId; model: string; mode: AgentMode; turns: number }> {
    return [...this.sessions.values()].map((s) => ({
      sessionId: s.sessionId,
      cwd: s.cwd,
      provider: s.provider,
      model: s.model,
      mode: s.mode,
      turns: s.history.length
    }));
  }

  private emitUpdate(
    sessionId: string,
    update: AcpSessionUpdatePayload,
    collector?: AcpSessionUpdateNotification[]
  ): void {
    const note: AcpSessionUpdateNotification = {
      jsonrpc: '2.0',
      method: 'session/update',
      params: { sessionId, update }
    };
    collector?.push(note);
    this.onNotification?.(note);
  }

  public async handleRequest(
    req: AcpJsonRpcRequest,
    extraNotify?: (note: AcpSessionUpdateNotification) => void
  ): Promise<AcpJsonRpcResponse | null> {
    const id = req.id ?? null;

    // Notifications without id do not return a JSON-RPC response
    if (req.method === 'session/cancel') {
      const sid = String(req.params?.sessionId ?? '');
      const sess = this.sessions.get(sid);
      if (sess?.abortController) {
        sess.abortController.abort();
      }
      return req.id !== undefined ? acpSuccess(id, { cancelled: Boolean(sess) }) : null;
    }

    try {
      switch (req.method) {
        case 'initialize': {
          const result: AcpInitializeResult = {
            protocolVersion: ACP_PROTOCOL_VERSION,
            agentInfo: {
              name: '@leanui/acp-agent',
              title: 'LeanUI Formally Verified UI Coding Agent',
              version: '0.1.0'
            },
            agentCapabilities: {
              loadSession: true,
              promptCapabilities: { embeddedContext: true, image: false, audio: false },
              mcpCapabilities: { http: true, sse: true }
            },
            authMethods: [
              { id: 'builtin', name: 'LeanUI Built-In Local Architect', description: 'Zero-key deterministic MCP architect & Lean 4 verifier' },
              { id: 'api_key', name: 'Provider API Key (Gemini / OpenAI Codex / Claude)', description: 'Supply GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY' },
              { id: 'subscription', name: 'Subscription Coding CLI (Claude Code / Codex / Gemini CLI)', description: 'Delegate via local subscription-authenticated coding CLI' }
            ]
          };
          return acpSuccess(id, result);
        }

        case 'authenticate': {
          const methodId = String(req.params?.methodId ?? 'builtin');
          if (methodId === 'api_key' && typeof req.params?.provider === 'string') {
            this.defaultProvider = req.params.provider as AgentProviderId;
            if (typeof req.params.model === 'string') this.defaultModel = req.params.model;
          }
          return acpSuccess(id, { authenticated: true, methodId });
        }

        case 'session/new': {
          const p = (req.params ?? {}) as unknown as AcpSessionNewParams;
          const sessionId = uid('acp_sess');
          const provider = (p.provider ?? this.defaultProvider) as AgentProviderId;
          const cat = PROVIDER_CATALOG.find((c) => c.provider === provider);
          const model = p.model || cat?.defaultModel || this.defaultModel;
          const session: AcpSessionState = {
            sessionId,
            cwd: typeof p.cwd === 'string' && p.cwd.trim() ? p.cwd : process.cwd(),
            mcpServers: Array.isArray(p.mcpServers) ? p.mcpServers : [],
            provider,
            model,
            apiKey: p.apiKey,
            baseUrl: p.baseUrl,
            mode: p.mode ?? 'builder',
            permissionMode: p.permissionMode ?? 'auto',
            history: []
          };
          this.sessions.set(sessionId, session);
          return acpSuccess(id, {
            sessionId,
            modes: {
              currentModeId: session.mode,
              availableModes: [
                { id: 'builder', name: 'Builder', description: 'Full Solution & Graph authoring + Lean 4 verification' },
                { id: 'architect', name: 'Architect', description: 'Macro Views, ViewModels & App Flow navigation design' },
                { id: 'verifier', name: 'Verifier', description: 'Formal Lean 4 proof & WCAG/i18n audit focus' },
                { id: 'read_only', name: 'Read-Only', description: 'Inspect, analyze, diff & prove without mutating graphs' }
              ]
            },
            models: {
              currentModelId: `${session.provider}:${session.model}`,
              availableModels: PROVIDER_CATALOG.flatMap((c) =>
                c.models.map((m) => ({
                  modelId: `${c.provider}:${m}`,
                  name: `${c.label} — ${m}`,
                  description: c.description
                }))
              )
            }
          });
        }

        case 'session/load': {
          const sid = String(req.params?.sessionId ?? '');
          const sess = this.sessions.get(sid);
          if (!sess) return acpError(id, -32002, `ACP session '${sid}' not found`);
          return acpSuccess(id, {
            sessionId: sess.sessionId,
            mode: sess.mode,
            model: `${sess.provider}:${sess.model}`,
            historyCount: sess.history.length
          });
        }

        case 'session/set_mode': {
          const sid = String(req.params?.sessionId ?? '');
          const sess = this.sessions.get(sid);
          if (!sess) return acpError(id, -32002, `ACP session '${sid}' not found`);
          const modeId = String(req.params?.modeId ?? 'builder') as AgentMode;
          sess.mode = modeId;
          if (modeId === 'read_only') sess.permissionMode = 'read_only';
          return acpSuccess(id, { sessionId: sid, currentModeId: sess.mode });
        }

        case 'session/set_model': {
          const sid = String(req.params?.sessionId ?? '');
          const sess = this.sessions.get(sid);
          if (!sess) return acpError(id, -32002, `ACP session '${sid}' not found`);
          const raw = String(req.params?.modelId ?? '');
          if (raw.includes(':')) {
            const idx = raw.indexOf(':');
            sess.provider = raw.slice(0, idx) as AgentProviderId;
            sess.model = raw.slice(idx + 1);
          } else if (raw) {
            sess.model = raw;
          }
          if (typeof req.params?.apiKey === 'string') sess.apiKey = req.params.apiKey;
          return acpSuccess(id, { sessionId: sid, currentModelId: `${sess.provider}:${sess.model}` });
        }

        case 'session/prompt': {
          const p = (req.params ?? {}) as unknown as AcpSessionPromptParams;
          const sess = this.sessions.get(String(p.sessionId ?? ''));
          if (!sess) return acpError(id, -32002, `ACP session '${p.sessionId}' not found`);
          const text = extractPromptText(p.prompt);
          if (!text) return acpError(id, -32602, 'Empty ACP prompt content');

          sess.history.push({ role: 'user', text, timestamp: new Date().toISOString() });
          sess.abortController = new AbortController();
          const collectedUpdates: AcpSessionUpdateNotification[] = [];

          const forward = (update: AcpSessionUpdatePayload) => {
            this.emitUpdate(sess.sessionId, update, collectedUpdates);
            if (extraNotify) {
              extraNotify({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: sess.sessionId, update } });
            }
          };

          const runRes = await this.engine.run(
            text,
            {
              provider: sess.provider,
              model: sess.model,
              apiKey: sess.apiKey,
              baseUrl: sess.baseUrl,
              cwd: sess.cwd,
              mode: sess.mode,
              permissionMode: sess.permissionMode
            },
            {
              signal: sess.abortController.signal,
              onEvent: (ev) => {
                if (ev.type === 'plan') {
                  forward({
                    sessionUpdate: 'plan',
                    entries: ev.steps.map((s) => ({
                      content: s.title,
                      priority: 'medium',
                      status: s.status === 'failed' ? 'completed' : s.status
                    }))
                  });
                } else if (ev.type === 'thought') {
                  forward({ sessionUpdate: 'agent_thought_chunk', content: { type: 'text', text: ev.text } });
                } else if (ev.type === 'tool_call') {
                  forward({
                    sessionUpdate: 'tool_call',
                    toolCallId: ev.call.id,
                    title: ev.call.name,
                    kind: ev.call.name.startsWith('get_') || ev.call.name.startsWith('list_') || ev.call.name.startsWith('verify') || ev.call.name.startsWith('analyze')
                      ? 'read'
                      : 'edit',
                    status: 'in_progress',
                    rawInput: ev.call.args
                  });
                } else if (ev.type === 'tool_result') {
                  forward({
                    sessionUpdate: 'tool_call_update',
                    toolCallId: ev.call.id,
                    status: ev.call.ok ? 'completed' : 'failed',
                    rawOutput: ev.call.output
                  });
                } else if (ev.type === 'message_delta') {
                  forward({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: ev.text } });
                }
              }
            }
          );

          sess.abortController = undefined;
          sess.history.push({ role: 'assistant', text: runRes.finalMessage, timestamp: new Date().toISOString() });

          return acpSuccess(id, {
            stopReason: runRes.stopReason,
            message: runRes.finalMessage,
            toolCallCount: runRes.toolCalls.length,
            solutionMutated: runRes.solutionMutated,
            updates: collectedUpdates
          });
        }

        default:
          return acpError(id, -32601, `ACP method not found: ${req.method}`);
      }
    } catch (err) {
      return acpError(id, -32603, err instanceof Error ? err.message : String(err));
    }
  }
}
