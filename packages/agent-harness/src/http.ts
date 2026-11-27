import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import {
  formatGuidelinesMarkdown,
  getGuidelinesForTopic,
  LEANUI_MCP_TOOLS,
  LeanUIMcpServer,
  type GuidelineTopic
} from '@leanui/mcp-server';
import { AcpRemoteHttpClient, AcpStdioClient } from './acp-client.js';
import {
  ACP_APPROVAL_OPTIONS,
  ACP_AVAILABLE_COMMANDS,
  ACP_AVAILABLE_MODES,
  ACP_REASONING_OPTIONS,
  ACP_SESSION_CAPABILITIES,
  getAllAcpModels,
  LeanUIAcpAgent
} from './acp-server.js';
import { AgentHarnessEngine } from './harness.js';
import { detectLocalCodingAgents, fetchProviderModels, getLiveProviderCatalog } from './providers.js';
import {
  ACP_LATEST_PROTOCOL_VERSION,
  ACP_PROTOCOL_VERSION,
  ACP_SUPPORTED_PROTOCOL_VERSIONS,
  type AcpAvailableCommand,
  type AcpJsonRpcRequest,
  type AgentApprovalDecision,
  type AgentHarnessEvent,
  type AgentMode,
  type AgentProviderId,
  type AgentRunConfig,
  type GenUiCard
} from './types.js';

export interface LeanAgentAcpHttpOptions {
  leanProjectDir?: string;
  mcpServer?: LeanUIMcpServer;
  acpPath?: string;
  agentPath?: string;
  /** Optional bearer token required for remote `/acp` calls (if unset, open on localhost). */
  remoteBearerToken?: string;
  mcpEndpointUrl?: string;
}

function readJsonBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
    req.on('error', rejectBody);
  });
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');
  res.end(JSON.stringify(body));
}

function writeSseEvent(res: ServerResponse, event: AgentHarnessEvent): void {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

/**
 * Unified HTTP + Streamable SSE middleware exposing BOTH:
 * - Official Remote ACP v1 & v2 Latest Server (`POST /acp` JSON or SSE, `GET /acp/info`)
 * - Studio Agentic Harness API (`GET /agent/info`, `POST /agent/models`, `GET /agent/guidelines`,
 *   `POST /agent/run` SSE stream, `POST /agent/permission`, `POST /agent/cancel`,
 *   `POST /agent/acp-handshake`, `POST /agent/acp-config`, `POST /agent/acp-session`)
 */
export function createAgentAcpHttpMiddleware(options: LeanAgentAcpHttpOptions = {}) {
  const acpPath = options.acpPath ?? '/acp';
  const agentPath = options.agentPath ?? '/agent';
  const mcpServer = options.mcpServer ?? new LeanUIMcpServer({ leanProjectDir: options.leanProjectDir });
  const acpAgent = new LeanUIAcpAgent({ mcpServer });
  const engine = new AgentHarnessEngine(mcpServer);

  const pendingPermissions = new Map<string, (decision: AgentApprovalDecision) => void>();
  const activeRuns = new Map<string, AbortController>();

  return async function agentAcpMiddleware(
    req: IncomingMessage,
    res: ServerResponse,
    next?: () => void
  ): Promise<void> {
    const url = (req.url || '').split('?')[0];
    const isAcp = url === acpPath || url === `${acpPath}/info`;
    const isAgent =
      url === `${agentPath}/info` ||
      url === `${agentPath}/models` ||
      url === `${agentPath}/guidelines` ||
      url === `${agentPath}/run` ||
      url === `${agentPath}/permission` ||
      url === `${agentPath}/cancel` ||
      url === `${agentPath}/acp-handshake` ||
      url === `${agentPath}/acp-config` ||
      url === `${agentPath}/acp-session`;

    if (!isAcp && !isAgent) {
      if (next) next();
      return;
    }

    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {});
      return;
    }

    // Optional remote Bearer auth check for `/acp`
    const expectedToken = options.remoteBearerToken || process.env.LEANUI_ACP_TOKEN;
    if (isAcp && expectedToken && req.method === 'POST') {
      const auth = req.headers.authorization || '';
      if (auth !== `Bearer ${expectedToken}`) {
        sendJson(res, 401, { error: 'Unauthorized: valid Bearer token required for remote ACP endpoint' });
        return;
      }
    }

    // 1. ACP Info & Remote ACP v1/v2 JSON-RPC 2.0 + Streamable HTTP SSE Endpoint
    if (url === `${acpPath}/info` && req.method === 'GET') {
      sendJson(res, 200, {
        name: '@leanui/acp-agent',
        protocolVersion: ACP_PROTOCOL_VERSION,
        latestProtocolVersion: ACP_LATEST_PROTOCOL_VERSION,
        supportedProtocolVersions: [...ACP_SUPPORTED_PROTOCOL_VERSIONS],
        sessionCapabilities: ACP_SESSION_CAPABILITIES,
        availableCommands: ACP_AVAILABLE_COMMANDS,
        endpoint: acpPath,
        transports: ['stdio', 'http', 'http-sse'],
        mcpToolCount: LEANUI_MCP_TOOLS.length,
        availableModes: ACP_AVAILABLE_MODES,
        availableModels: getAllAcpModels(),
        reasoningOptions: ACP_REASONING_OPTIONS,
        approvalOptions: ACP_APPROVAL_OPTIONS,
        activeSessions: acpAgent.listSessions(),
        authRequired: Boolean(expectedToken)
      });
      return;
    }

    if (url === acpPath && req.method === 'POST') {
      try {
        const raw = await readJsonBody(req);
        const parsed = JSON.parse(raw) as AcpJsonRpcRequest;
        const wantsSse = (req.headers.accept || '').includes('text/event-stream');

        if (wantsSse) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('Connection', 'keep-alive');
          res.setHeader('Access-Control-Allow-Origin', '*');
          const resp = await acpAgent.handleRequest(parsed, (note) => {
            res.write(`event: session/update\ndata: ${JSON.stringify(note)}\n\n`);
          });
          if (resp) {
            res.write(`event: response\ndata: ${JSON.stringify(resp)}\n\n`);
          }
          res.end();
          return;
        }

        const resp = await acpAgent.handleRequest(parsed);
        if (!resp) {
          res.statusCode = 202;
          res.end();
          return;
        }
        sendJson(res, 200, resp);
      } catch (err) {
        sendJson(res, 400, {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: `Invalid ACP payload: ${err instanceof Error ? err.message : String(err)}` }
        });
      }
      return;
    }

    // 2. Agent Harness Info (live local CLI models + detected subscription CLIs with auth status + ACP v1/v2 catalog)
    if (url === `${agentPath}/info` && req.method === 'GET') {
      const sln = mcpServer.getSolution();
      sendJson(res, 200, {
        acpProtocolVersion: ACP_PROTOCOL_VERSION,
        acpLatestProtocolVersion: ACP_LATEST_PROTOCOL_VERSION,
        acpSupportedVersions: [...ACP_SUPPORTED_PROTOCOL_VERSIONS],
        acpSessionCapabilities: ACP_SESSION_CAPABILITIES,
        acpAvailableCommands: ACP_AVAILABLE_COMMANDS,
        acpActiveSessions: acpAgent.listSessions(),
        acpEndpoint: acpPath,
        mcpToolCount: LEANUI_MCP_TOOLS.length,
        providers: getLiveProviderCatalog(),
        detectedAgents: detectLocalCodingAgents(),
        acpModes: ACP_AVAILABLE_MODES,
        acpModels: getAllAcpModels(),
        acpReasoningOptions: ACP_REASONING_OPTIONS,
        acpApprovalOptions: ACP_APPROVAL_OPTIONS,
        activeSolutionName: sln.name,
        activeGraphTitle: mcpServer.getGraph().title
      });
      return;
    }

    // 2b. Live Model Discovery across ALL Modes (`POST /agent/models`)
    if (url === `${agentPath}/models` && req.method === 'POST') {
      try {
        const body = JSON.parse(await readJsonBody(req)) as {
          provider?: AgentProviderId;
          apiKey?: string;
          baseUrl?: string;
          bearerToken?: string;
          acpCommand?: string;
          acpArgs?: string[];
          acpRemoteUrl?: string;
          forceRefresh?: boolean;
        };
        const provider = body.provider || 'leanui_builtin';

        // Live ACP discovery via initialize (v2) + session/new
        if (provider === 'acp_local' || provider === 'acp_remote') {
          const fetchedAt = new Date().toISOString();
          try {
            if (provider === 'acp_remote' && body.acpRemoteUrl) {
              const client = new AcpRemoteHttpClient(body.acpRemoteUrl, { bearerToken: body.bearerToken });
              await client.initialize({ protocolVersion: ACP_LATEST_PROTOCOL_VERSION });
              const sess = await client.newSession(process.cwd(), []);
              const models = (sess.models?.availableModels ?? []).map((m) => ({
                id: m.modelId,
                name: m.name,
                provider: 'acp_remote' as const,
                description: m.description,
                supportsReasoning: m.supportsReasoning ?? true,
                contextWindow: m.contextWindow
              }));
              // Clean up ephemeral discovery session so session/list stays uncluttered
              try {
                await client.closeSession(sess.sessionId);
              } catch {
                // ignore if external remote agent doesn't implement session/close
              }
              sendJson(res, 200, {
                ok: true,
                provider,
                source: 'live_acp',
                fetchedAt,
                models,
                modes: sess.modes?.availableModes,
                configOptions: sess.configOptions
              });
              return;
            }
            const cmd = body.acpCommand?.trim() || process.execPath;
            const cmdArgs =
              body.acpArgs && body.acpArgs.length > 0
                ? body.acpArgs
                : [resolve(import.meta.dirname, './acp-stdio.js'), '--lean-project', mcpServer.getLeanProjectDir()];
            const client = new AcpStdioClient();
            try {
              client.start(cmd, cmdArgs, { cwd: process.cwd() });
              await client.initialize(ACP_LATEST_PROTOCOL_VERSION);
              const sess = await client.newSession(process.cwd(), []);
              const models = (sess.models?.availableModels ?? []).map((m) => ({
                id: m.modelId,
                name: m.name,
                provider: 'acp_local' as const,
                description: m.description,
                supportsReasoning: m.supportsReasoning ?? true,
                contextWindow: m.contextWindow
              }));
              sendJson(res, 200, {
                ok: true,
                provider,
                source: 'live_acp',
                fetchedAt,
                models,
                modes: sess.modes?.availableModes,
                configOptions: sess.configOptions
              });
            } finally {
              client.close();
            }
            return;
          } catch (err) {
            sendJson(res, 200, {
              ok: true,
              provider,
              source: 'catalog',
              fetchedAt,
              models: getAllAcpModels().map((m) => ({
                id: m.modelId,
                name: m.name,
                provider,
                description: m.description,
                supportsReasoning: m.supportsReasoning,
                contextWindow: m.contextWindow
              })),
              warning: `Live ACP discovery failed (${err instanceof Error ? err.message : String(err)}); showing local ACP catalog.`
            });
            return;
          }
        }

        const result = await fetchProviderModels({
          provider,
          apiKey: body.apiKey,
          baseUrl: body.baseUrl,
          bearerToken: body.bearerToken,
          forceRefresh: body.forceRefresh
        });
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }

    // 2c. LeanUI Architecture & Agent Guidelines (`GET /agent/guidelines?topic=all`)
    if (url === `${agentPath}/guidelines` && req.method === 'GET') {
      const qs = new URLSearchParams((req.url || '').split('?')[1] || '');
      const topic = (qs.get('topic') || 'all') as GuidelineTopic;
      sendJson(res, 200, {
        topic,
        sections: getGuidelinesForTopic(topic),
        markdown: formatGuidelinesMarkdown(topic)
      });
      return;
    }

    // 3. Interactive Permission Resolution (`POST /agent/permission`)
    if (url === `${agentPath}/permission` && req.method === 'POST') {
      try {
        const body = JSON.parse(await readJsonBody(req)) as {
          requestId?: string;
          approved?: boolean;
          decision?: AgentApprovalDecision;
        };
        const resolver = body.requestId ? pendingPermissions.get(body.requestId) : undefined;
        if (resolver) {
          pendingPermissions.delete(body.requestId!);
          const decision: AgentApprovalDecision =
            body.decision === 'allow_once' || body.decision === 'allow_session' || body.decision === 'deny'
              ? body.decision
              : body.approved
                ? 'allow_once'
                : 'deny';
          resolver(decision);
          sendJson(res, 200, { ok: true, requestId: body.requestId, decision, approved: decision !== 'deny' });
        } else {
          sendJson(res, 404, { error: 'Permission request not found or already resolved' });
        }
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }

    // 4. Cancel Active Run (`POST /agent/cancel`)
    if (url === `${agentPath}/cancel` && req.method === 'POST') {
      try {
        const body = JSON.parse(await readJsonBody(req)) as { runId?: string };
        if (body.runId && activeRuns.has(body.runId)) {
          activeRuns.get(body.runId)!.abort();
          activeRuns.delete(body.runId);
          sendJson(res, 200, { cancelled: true, runId: body.runId });
          return;
        }
        for (const ac of activeRuns.values()) ac.abort();
        activeRuns.clear();
        sendJson(res, 200, { cancelled: true });
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }

    // 5. Live ACP v1/v2 Handshake & Config Tester (Local STDIO or Remote HTTP)
    if (url === `${agentPath}/acp-handshake` && req.method === 'POST') {
      try {
        const body = JSON.parse(await readJsonBody(req)) as {
          transport?: 'local_stdio' | 'remote_http';
          protocolVersion?: number;
          command?: string;
          args?: string[];
          url?: string;
          bearerToken?: string;
          title?: string;
          mode?: AgentMode;
          modelId?: string;
          reasoningEffort?: string;
          approvalPolicy?: string;
          autoProveLean?: boolean;
        };
        const targetProto =
          typeof body.protocolVersion === 'number' ? body.protocolVersion : ACP_LATEST_PROTOCOL_VERSION;

        const applyConfig = async (client: AcpStdioClient | AcpRemoteHttpClient, sessionId: string) => {
          let latestConfigOptions: unknown = undefined;
          if (body.mode) {
            const r = await client.setMode(sessionId, body.mode);
            latestConfigOptions = r.configOptions ?? latestConfigOptions;
          }
          if (body.modelId) {
            const r = await client.setModel(sessionId, body.modelId);
            latestConfigOptions = r.configOptions ?? latestConfigOptions;
          }
          if (body.reasoningEffort) {
            const r = await client.setConfigOption(sessionId, 'reasoning_effort', body.reasoningEffort);
            latestConfigOptions = r.configOptions ?? latestConfigOptions;
          }
          if (body.approvalPolicy) {
            const r = await client.setConfigOption(sessionId, 'approval_policy', body.approvalPolicy);
            latestConfigOptions = r.configOptions ?? latestConfigOptions;
          }
          if (typeof body.autoProveLean === 'boolean') {
            const r = await client.setConfigOption(
              sessionId,
              'auto_prove_lean',
              targetProto >= 2 ? body.autoProveLean : String(body.autoProveLean)
            );
            latestConfigOptions = r.configOptions ?? latestConfigOptions;
          }
          return latestConfigOptions;
        };

        if (body.transport === 'remote_http' && body.url) {
          const client = new AcpRemoteHttpClient(body.url, { bearerToken: body.bearerToken });
          const init = await client.initialize({ protocolVersion: targetProto });
          const sess = await client.newSession(process.cwd(), [], {
            protocolVersion: init.protocolVersion,
            ...(body.title ? { title: body.title } : {})
          });
          const updatedConfig = await applyConfig(client, sess.sessionId);
          let sessionsList: unknown[] = [];
          try {
            const listed = await client.listSessions();
            sessionsList = listed.sessions;
          } catch {
            sessionsList = [];
          }
          sendJson(res, 200, {
            ok: true,
            transport: 'remote_http',
            init,
            session: { ...sess, ...(updatedConfig ? { configOptions: updatedConfig } : {}) },
            sessions: sessionsList
          });
          return;
        }
        const cmd = body.command || process.execPath;
        const cmdArgs = body.args?.length
          ? body.args
          : [resolve(import.meta.dirname, './acp-stdio.js'), '--lean-project', mcpServer.getLeanProjectDir()];
        const client = new AcpStdioClient();
        try {
          client.start(cmd, cmdArgs, { cwd: process.cwd() });
          const init = await client.initialize(targetProto);
          const sess = await client.newSession(process.cwd(), [], {
            protocolVersion: init.protocolVersion,
            ...(body.title ? { title: body.title } : {})
          });
          const updatedConfig = await applyConfig(client, sess.sessionId);
          let sessionsList: unknown[] = [];
          try {
            const listed = await client.listSessions();
            sessionsList = listed.sessions;
          } catch {
            sessionsList = [];
          }
          sendJson(res, 200, {
            ok: true,
            transport: 'local_stdio',
            command: cmd,
            init,
            session: { ...sess, ...(updatedConfig ? { configOptions: updatedConfig } : {}) },
            sessions: sessionsList
          });
        } finally {
          client.close();
        }
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }

    // 5b. Live ACP Session Config Mutation (`POST /agent/acp-config`)
    if (url === `${agentPath}/acp-config` && req.method === 'POST') {
      try {
        const body = JSON.parse(await readJsonBody(req)) as {
          sessionId: string;
          configId: string;
          value: string | boolean;
          remoteUrl?: string;
          bearerToken?: string;
        };
        if (body.remoteUrl) {
          const client = new AcpRemoteHttpClient(body.remoteUrl, { bearerToken: body.bearerToken });
          const result = await client.setConfigOption(body.sessionId, body.configId, body.value);
          sendJson(res, 200, { ok: true, result });
          return;
        }
        const rpc = await acpAgent.handleRequest({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'session/set_config_option',
          params: { sessionId: body.sessionId, configId: body.configId, value: body.value }
        });
        if (rpc?.error) {
          sendJson(res, 400, { ok: false, error: rpc.error.message });
          return;
        }
        sendJson(res, 200, { ok: true, result: rpc?.result });
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }

    // 5c. Live ACP Latest Session Lifecycle (`POST /agent/acp-session`: list | load | resume | fork | close)
    if (url === `${agentPath}/acp-session` && req.method === 'POST') {
      try {
        const body = JSON.parse(await readJsonBody(req)) as {
          action: 'list' | 'load' | 'resume' | 'fork' | 'close';
          sessionId?: string;
          title?: string;
          cwd?: string;
          remoteUrl?: string;
          bearerToken?: string;
        };

        if (body.remoteUrl) {
          const client = new AcpRemoteHttpClient(body.remoteUrl, { bearerToken: body.bearerToken });
          let result: unknown;
          if (body.action === 'list') result = await client.listSessions({ cwd: body.cwd });
          else if (body.action === 'load' && body.sessionId) result = await client.loadSession(body.sessionId);
          else if (body.action === 'resume' && body.sessionId) result = await client.resumeSession(body.sessionId, { cwd: body.cwd });
          else if (body.action === 'fork' && body.sessionId) result = await client.forkSession(body.sessionId, { title: body.title, cwd: body.cwd });
          else if (body.action === 'close' && body.sessionId) result = await client.closeSession(body.sessionId);
          else throw new Error(`Invalid ACP session action '${body.action}' or missing sessionId`);
          const listed = await client.listSessions();
          sendJson(res, 200, { ok: true, action: body.action, result, sessions: listed.sessions });
          return;
        }

        const methodMap: Record<typeof body.action, string> = {
          list: 'session/list',
          load: 'session/load',
          resume: 'session/resume',
          fork: 'session/fork',
          close: 'session/close'
        };
        const method = methodMap[body.action];
        if (!method) {
          sendJson(res, 400, { ok: false, error: `Unsupported action '${String(body.action)}'` });
          return;
        }
        const rpc = await acpAgent.handleRequest({
          jsonrpc: '2.0',
          id: Date.now(),
          method,
          params: {
            ...(body.sessionId ? { sessionId: body.sessionId } : {}),
            ...(body.title ? { title: body.title } : {}),
            ...(body.cwd ? { cwd: body.cwd } : {})
          }
        });
        if (rpc?.error) {
          sendJson(res, 400, { ok: false, error: rpc.error.message });
          return;
        }
        const listRpc = await acpAgent.handleRequest({ jsonrpc: '2.0', id: Date.now() + 1, method: 'session/list', params: {} });
        const sessions = ((listRpc?.result as { sessions?: unknown[] } | undefined)?.sessions) ?? [];
        sendJson(res, 200, { ok: true, action: body.action, result: rpc?.result, sessions });
      } catch (err) {
        sendJson(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }

    // 6. Streaming SSE Agent Run (`POST /agent/run`)
    if (url === `${agentPath}/run` && req.method === 'POST') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('Access-Control-Allow-Origin', '*');

      const ac = new AbortController();
      let currentRunId = '';

      try {
        const body = JSON.parse(await readJsonBody(req)) as {
          prompt: string;
          config: AgentRunConfig;
        };
        const cfg: AgentRunConfig = {
          ...(body.config || { provider: 'leanui_builtin' }),
          mcpEndpointUrl: body.config?.mcpEndpointUrl || options.mcpEndpointUrl || 'http://localhost:5173/mcp',
          leanProjectDir: mcpServer.getLeanProjectDir()
        };

        // Route Local or Remote ACP Clients cleanly through SSE with full ACP v1/v2 Model, Mode, Reasoning, Approval, Usage & GenUI!
        if (cfg.provider === 'acp_local' || cfg.provider === 'acp_remote') {
          const targetProto = cfg.acpProtocolVersion ?? ACP_LATEST_PROTOCOL_VERSION;
          writeSseEvent(res, {
            type: 'run_started',
            runId: 'acp_run',
            provider: cfg.provider,
            model: cfg.acpModelId || cfg.model || cfg.acpRemoteUrl || cfg.acpCommand || `acp-v${targetProto}`,
            mode: cfg.mode,
            permissionMode: cfg.permissionMode,
            reasoningEffort: cfg.reasoningEffort
          });
          const onUpdate = (note: { params: { sessionId?: string; update: Record<string, unknown> } }) => {
            const u = note.params?.update;
            if (!u) return;
            if (u.sessionUpdate === 'plan' && Array.isArray(u.entries)) {
              writeSseEvent(res, {
                type: 'plan',
                steps: (u.entries as Array<{ content: string; status: string }>).map((e, i) => ({
                  id: `p_${i}`,
                  title: e.content,
                  status: (e.status as 'pending' | 'in_progress' | 'completed') || 'pending'
                }))
              });
            } else if (u.sessionUpdate === 'agent_thought_chunk') {
              const txt = (u.content as { text?: string })?.text || '';
              if (txt) writeSseEvent(res, { type: 'thought', text: txt });
            } else if (u.sessionUpdate === 'agent_message_chunk') {
              const txt = (u.content as { text?: string })?.text || '';
              if (txt) writeSseEvent(res, { type: 'message_delta', text: txt });
            } else if (u.sessionUpdate === 'tool_call') {
              writeSseEvent(res, {
                type: 'tool_call',
                call: {
                  id: String(u.toolCallId || 'tc'),
                  name: String(u.title || 'tool'),
                  args: (u.rawInput as Record<string, unknown>) || {}
                }
              });
            } else if (u.sessionUpdate === 'tool_call_update') {
              const metaGenUi = (u._meta as { genui?: GenUiCard } | undefined)?.genui;
              const rawGenUi = (u.rawOutput as { genui?: GenUiCard } | undefined)?.genui;
              const genuiCard = metaGenUi || rawGenUi;
              if (!String(u.toolCallId || '').includes('_genui_')) {
                writeSseEvent(res, {
                  type: 'tool_result',
                  call: {
                    id: String(u.toolCallId || 'tc'),
                    name: 'tool',
                    args: {},
                    ok: u.status !== 'failed',
                    output: u.rawOutput
                  }
                });
              }
              if (genuiCard && genuiCard.kind) {
                writeSseEvent(res, { type: 'genui', card: genuiCard });
              }
            } else if (u.sessionUpdate === 'usage_update') {
              writeSseEvent(res, {
                type: 'usage_update',
                used: Number(u.used ?? 0),
                size: Number(u.size ?? 128000),
                cost: u.cost as { amount: number; currency: string } | undefined,
                sessionId: note.params?.sessionId
              });
            } else if (u.sessionUpdate === 'session_info_update') {
              writeSseEvent(res, {
                type: 'session_info',
                sessionId: note.params?.sessionId || '',
                title: typeof u.title === 'string' ? u.title : undefined,
                updatedAt: typeof u.updatedAt === 'string' ? u.updatedAt : undefined,
                protocolVersion: targetProto
              });
            } else if (u.sessionUpdate === 'available_commands_update' && Array.isArray(u.availableCommands)) {
              writeSseEvent(res, {
                type: 'available_commands',
                commands: u.availableCommands as AcpAvailableCommand[]
              });
            }
          };

          const mcpSpecs = [
            {
              name: 'leanui',
              type: 'http' as const,
              url: cfg.mcpEndpointUrl || 'http://localhost:5173/mcp'
            }
          ];

          const configureAcpSession = async (client: AcpStdioClient | AcpRemoteHttpClient, sessionId: string) => {
            if (cfg.mode) {
              try {
                await client.setMode(sessionId, cfg.mode);
              } catch {
                // External ACP agents may support a subset of modes
              }
            }
            const targetModel = cfg.acpModelId || cfg.model;
            if (targetModel && targetModel !== 'acp-v1' && targetModel !== 'acp-v1-stdio' && targetModel !== 'acp-v1-remote') {
              try {
                await client.setModel(sessionId, targetModel, { apiKey: cfg.apiKey, baseUrl: cfg.baseUrl });
              } catch {
                // ignore if external ACP agent does not support session/set_model
              }
            }
            if (cfg.reasoningEffort) {
              try {
                await client.setConfigOption(sessionId, 'reasoning_effort', cfg.reasoningEffort);
              } catch {
                // ignore if external ACP agent lacks this configId
              }
            }
            if (cfg.permissionMode) {
              try {
                await client.setConfigOption(sessionId, 'approval_policy', cfg.permissionMode);
              } catch {
                // ignore if external ACP agent lacks this configId
              }
            }
            if (typeof cfg.autoProveLean === 'boolean') {
              try {
                await client.setConfigOption(
                  sessionId,
                  'auto_prove_lean',
                  targetProto >= 2 ? cfg.autoProveLean : String(cfg.autoProveLean)
                );
              } catch {
                // ignore
              }
            }
          };

          if (cfg.provider === 'acp_remote') {
            if (!cfg.acpRemoteUrl) throw new Error('acpRemoteUrl is required for remote ACP mode');
            const client = new AcpRemoteHttpClient(cfg.acpRemoteUrl, {
              bearerToken: cfg.bearerToken,
              stream: true,
              callbacks: { onUpdate: onUpdate as never }
            });
            const init = await client.initialize({ protocolVersion: targetProto, signal: ac.signal });
            let activeSid = cfg.acpSessionId;
            if (activeSid) {
              try {
                await client.resumeSession(activeSid, { cwd: cfg.cwd || process.cwd(), mcpServers: mcpSpecs }, ac.signal);
              } catch {
                activeSid = undefined;
              }
            }
            if (!activeSid) {
              const sess = await client.newSession(
                cfg.cwd || process.cwd(),
                mcpSpecs,
                { protocolVersion: init.protocolVersion },
                ac.signal
              );
              activeSid = sess.sessionId;
            }
            await configureAcpSession(client, activeSid);
            const out = await client.prompt(activeSid, body.prompt, { stream: true, signal: ac.signal });
            writeSseEvent(res, {
              type: 'completed',
              stopReason: (out.stopReason as 'end_turn') || 'end_turn',
              summary: out.message || `Remote ACP v${init.protocolVersion} turn completed.`,
              toolCalls: []
            });
          } else {
            const cmd = cfg.acpCommand?.trim() || process.execPath;
            const args =
              cfg.acpArgs && cfg.acpArgs.length > 0
                ? cfg.acpArgs
                : [resolve(import.meta.dirname, './acp-stdio.js'), '--lean-project', mcpServer.getLeanProjectDir()];
            const client = new AcpStdioClient({ onUpdate: onUpdate as never });
            try {
              client.start(cmd, args, { cwd: cfg.cwd || process.cwd() });
              const init = await client.initialize(targetProto);
              const sess = await client.newSession(cfg.cwd || process.cwd(), mcpSpecs, {
                protocolVersion: init.protocolVersion
              });
              await configureAcpSession(client, sess.sessionId);
              const out = await client.prompt(sess.sessionId, body.prompt);
              writeSseEvent(res, {
                type: 'completed',
                stopReason: (out.stopReason as 'end_turn') || 'end_turn',
                summary: out.message || `Local ACP v${init.protocolVersion} turn completed.`,
                toolCalls: []
              });
            } finally {
              client.close();
            }
          }
          res.end();
          return;
        }

        await engine.run(body.prompt || '', cfg, {
          signal: ac.signal,
          onEvent: (ev) => {
            if (ev.type === 'run_started') {
              currentRunId = ev.runId;
              activeRuns.set(currentRunId, ac);
            }
            writeSseEvent(res, ev);
          },
          onPermissionRequest: (perm) =>
            new Promise<AgentApprovalDecision>((resolvePerm) => {
              pendingPermissions.set(perm.requestId, resolvePerm);
              setTimeout(() => {
                if (pendingPermissions.has(perm.requestId)) {
                  pendingPermissions.delete(perm.requestId);
                  resolvePerm('deny');
                }
              }, 120000);
            })
        });
      } catch (err) {
        writeSseEvent(res, { type: 'error', message: err instanceof Error ? err.message : String(err) });
      } finally {
        if (currentRunId) activeRuns.delete(currentRunId);
        res.end();
      }
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  };
}

/** Vite plugin mounting `/acp` (remote ACP v1/v2 server + SSE) and `/agent` (Studio Agentic Harness API) sharing the same LeanUIMcpServer! */
export function leanAgentAcpVitePlugin(options: LeanAgentAcpHttpOptions = {}) {
  const middleware = createAgentAcpHttpMiddleware(options);
  return {
    name: 'leanui-agent-acp-server',
    configureServer(server: { middlewares: { use: (fn: typeof middleware) => void } }) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server: { middlewares: { use: (fn: typeof middleware) => void } }) {
      server.middlewares.use(middleware);
    }
  };
}

/** Standalone Remote ACP v1/v2 + Agent Harness HTTP Server (`npm run acp:http`). */
export function startHttpAcpServer(port = 4179, options: LeanAgentAcpHttpOptions = {}) {
  const middleware = createAgentAcpHttpMiddleware(options);
  const srv = createServer((req, res) => {
    void middleware(req, res, () => {
      sendJson(res, 404, { error: 'Not found — POST ACP v1/v2 JSON-RPC to /acp or GET /acp/info or /agent/info' });
    });
  });
  srv.listen(port, () => {
    process.stderr.write(`[LeanUI ACP] Remote ACP v1/v2 & Agent Harness listening at http://localhost:${port}/acp\n`);
  });
  return srv;
}

const isDirectRun = process.argv[1]?.endsWith('/http.js');
if (isDirectRun) {
  const portArg = process.argv.indexOf('--port');
  const port = portArg !== -1 ? Number(process.argv[portArg + 1]) || 4179 : 4179;
  const dirArg = process.argv.indexOf('--lean-project');
  const leanProjectDir = dirArg !== -1 ? process.argv[dirArg + 1] : undefined;
  startHttpAcpServer(port, { leanProjectDir });
}
