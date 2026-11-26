import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { McpToolDefinition } from '@leanui/mcp-server';
import type {
  AgentMode,
  AgentPermissionMode,
  AgentProviderId,
  AgentReasoningEffort,
  DetectedCodingAgent,
  ProviderModelCatalogEntry
} from './types.js';

export const PROVIDER_CATALOG: ProviderModelCatalogEntry[] = [
  {
    provider: 'leanui_builtin',
    label: 'LeanUI Built-In Architect (Offline / Zero-Key)',
    authMode: 'none',
    category: 'builtin',
    defaultModel: 'leanui-architect-v1',
    models: ['leanui-architect-v1', 'leanui-verifier-v1'],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    description: 'Deterministic local LeanUI architect & verifier executing real 41-tool MCP workflows with zero external API keys.'
  },
  {
    provider: 'gemini',
    label: 'Google Gemini (Token / API Key)',
    authMode: 'api_key',
    category: 'api',
    defaultModel: 'gemini-2.5-pro',
    models: [
      'gemini-2.5-pro',
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-3-pro-preview',
      'gemini-2.0-flash'
    ],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    envVarHint: 'GEMINI_API_KEY',
    description: 'Native Gemini function-calling multi-turn agent harness with thinkingBudget reasoning over all 41 MCP tools.'
  },
  {
    provider: 'openai_codex',
    label: 'OpenAI / Codex (Token / API Key)',
    authMode: 'api_key',
    category: 'api',
    defaultModel: 'gpt-5-codex',
    models: [
      'gpt-5-codex',
      'gpt-5',
      'gpt-5-mini',
      'o3',
      'o4-mini',
      'gpt-4.1',
      'gpt-4.1-mini',
      'gpt-4o'
    ],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    envVarHint: 'OPENAI_API_KEY',
    description: 'OpenAI & Codex function-calling harness with reasoning_effort control (supports custom OpenAI-compatible base URLs).'
  },
  {
    provider: 'claude',
    label: 'Anthropic Claude (Token / API Key)',
    authMode: 'api_key',
    category: 'api',
    defaultModel: 'claude-sonnet-4-5',
    models: [
      'claude-opus-4-1',
      'claude-sonnet-4-5',
      'claude-sonnet-4-20250514',
      'claude-opus-4-20250514',
      'claude-3-7-sonnet-latest',
      'claude-3-5-haiku-latest'
    ],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    envVarHint: 'ANTHROPIC_API_KEY',
    description: 'Native Anthropic Messages API tool-use harness with Extended Thinking budgets for Claude Opus & Sonnet.'
  },
  {
    provider: 'claude_code_sub',
    label: 'Claude Code CLI (Subscription Auth)',
    authMode: 'subscription',
    category: 'subscription',
    defaultModel: 'sonnet',
    models: ['claude-code-subscription', 'opus', 'sonnet', 'haiku', 'claude-opus-4-1', 'claude-sonnet-4-5'],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    cliCommand: 'claude',
    description: 'Uses your local Claude Pro/Max subscription CLI (`claude -p`) with permission modes & auto-injected LeanUI MCP config.'
  },
  {
    provider: 'codex_sub',
    label: 'OpenAI Codex CLI (Subscription Auth)',
    authMode: 'subscription',
    category: 'subscription',
    defaultModel: 'gpt-5-codex',
    models: ['codex-subscription', 'gpt-5-codex', 'gpt-5', 'o3', 'o4-mini'],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    cliCommand: 'codex',
    description: 'Uses your local ChatGPT Plus/Pro Codex CLI (`codex exec`) with reasoning effort, approval modes & LeanUI MCP.'
  },
  {
    provider: 'gemini_cli_sub',
    label: 'Gemini CLI (Subscription / Google Auth)',
    authMode: 'subscription',
    category: 'subscription',
    defaultModel: 'gemini-2.5-pro',
    models: ['gemini-cli-subscription', 'gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-3-pro-preview'],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    cliCommand: 'gemini',
    description: 'Uses your local Gemini CLI (Google account / Code Assist subscription) with approval modes & LeanUI MCP.'
  },
  {
    provider: 'acp_local',
    label: 'Local ACP Coding Agent (STDIO JSON-RPC)',
    authMode: 'subscription',
    category: 'acp',
    defaultModel: 'leanui_builtin:leanui-architect-v1',
    models: [
      'leanui_builtin:leanui-architect-v1',
      'leanui_builtin:leanui-verifier-v1',
      'gemini:gemini-2.5-pro',
      'gemini:gemini-2.5-flash',
      'gemini:gemini-3-pro-preview',
      'openai_codex:gpt-5-codex',
      'openai_codex:gpt-5',
      'openai_codex:o3',
      'openai_codex:o4-mini',
      'claude:claude-opus-4-1',
      'claude:claude-sonnet-4-5',
      'claude_code_sub:sonnet',
      'claude_code_sub:opus',
      'codex_sub:gpt-5-codex',
      'gemini_cli_sub:gemini-2.5-pro'
    ],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    description: 'Spawns any local ACP v1 coding agent over stdin/stdout with full session/set_model, mode, reasoning & approval config.'
  },
  {
    provider: 'acp_remote',
    label: 'Remote ACP Coding Agent (HTTP + Bearer)',
    authMode: 'bearer',
    category: 'acp',
    defaultModel: 'leanui_builtin:leanui-architect-v1',
    models: [
      'leanui_builtin:leanui-architect-v1',
      'leanui_builtin:leanui-verifier-v1',
      'gemini:gemini-2.5-pro',
      'gemini:gemini-2.5-flash',
      'gemini:gemini-3-pro-preview',
      'openai_codex:gpt-5-codex',
      'openai_codex:gpt-5',
      'openai_codex:o3',
      'openai_codex:o4-mini',
      'claude:claude-opus-4-1',
      'claude:claude-sonnet-4-5',
      'claude_code_sub:sonnet',
      'claude_code_sub:opus',
      'codex_sub:gpt-5-codex',
      'gemini_cli_sub:gemini-2.5-pro'
    ],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    description: 'Connects to any remote ACP v1 HTTP JSON-RPC server with Bearer auth & full model, mode, reasoning & approval controls.'
  }
];

export const REASONING_EFFORT_BUDGETS: Record<AgentReasoningEffort, number> = {
  off: 0,
  minimal: 512,
  low: 2048,
  medium: 8192,
  high: 16384,
  max: 32000
};

function probeBinary(cmd: string, versionArgs = ['--version']): { installed: boolean; version?: string } {
  try {
    const res = spawnSync(cmd, versionArgs, { stdio: 'pipe', timeout: 2000, encoding: 'utf8' });
    if (res.status === 0 || (res.stdout && res.stdout.trim().length > 0)) {
      const firstLine = (res.stdout || res.stderr || '').trim().split('\n')[0]?.slice(0, 64);
      return { installed: true, version: firstLine || 'installed' };
    }
    return { installed: false };
  } catch {
    return { installed: false };
  }
}

/** Detect locally installed subscription-based & ACP coding agent CLIs without touching external auth state. */
export function detectLocalCodingAgents(): DetectedCodingAgent[] {
  const candidates: Array<{
    id: string;
    name: string;
    provider: AgentProviderId;
    command: string;
    acpCapable: boolean;
    authHint: string;
  }> = [
    {
      id: 'claude_code',
      name: 'Claude Code CLI',
      provider: 'claude_code_sub',
      command: 'claude',
      acpCapable: true,
      authHint: 'Uses Claude Pro/Max OAuth login (`claude login`)'
    },
    {
      id: 'codex_cli',
      name: 'OpenAI Codex CLI',
      provider: 'codex_sub',
      command: 'codex',
      acpCapable: true,
      authHint: 'Uses ChatGPT Plus/Pro OAuth login (`codex login`)'
    },
    {
      id: 'gemini_cli',
      name: 'Gemini CLI',
      provider: 'gemini_cli_sub',
      command: 'gemini',
      acpCapable: true,
      authHint: 'Uses Google / Gemini Code Assist login (`gemini`)'
    },
    {
      id: 'opencode',
      name: 'OpenCode ACP Agent',
      provider: 'acp_local',
      command: 'opencode',
      acpCapable: true,
      authHint: 'Supports native `opencode acp` (API or subscription providers)'
    },
    {
      id: 'goose',
      name: 'Goose Coding Agent',
      provider: 'acp_local',
      command: 'goose',
      acpCapable: true,
      authHint: 'Supports `goose acp` local coding agent harness'
    }
  ];

  return candidates.map((c) => {
    const p = probeBinary(c.command);
    return {
      ...c,
      installed: p.installed,
      ...(p.version ? { version: p.version } : {})
    };
  });
}

/* =========================================================================
 * UNIFIED MULTI-TURN TOOL-CALLING CHAT MESSAGE FORMAT FOR API PROVIDERS
 * ========================================================================= */
export interface LlmToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface LlmMessage {
  role: 'user' | 'assistant' | 'tool';
  text?: string;
  toolCalls?: LlmToolCall[];
  toolCallId?: string;
  toolName?: string;
  toolResult?: unknown;
}

export interface LlmTurnResponse {
  text: string;
  thinking?: string;
  toolCalls: LlmToolCall[];
  rawUsage?: Record<string, unknown>;
}

export interface ApiProviderCallOptions {
  provider: 'gemini' | 'openai_codex' | 'claude';
  model: string;
  apiKey: string;
  baseUrl?: string;
  systemPrompt: string;
  messages: LlmMessage[];
  tools: McpToolDefinition[];
  reasoningEffort?: AgentReasoningEffort;
  thinkingBudgetTokens?: number;
  signal?: AbortSignal;
}

/** Sanitize JSON Schema for Gemini functionDeclarations (strips unsupported keys cleanly). */
function toGeminiSchema(schema: unknown): unknown {
  if (!schema || typeof schema !== 'object') return { type: 'OBJECT', properties: {} };
  const s = schema as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof s.type === 'string') out.type = s.type.toUpperCase();
  if (typeof s.description === 'string') out.description = s.description;
  if (Array.isArray(s.enum)) out.enum = s.enum;
  if (Array.isArray(s.required)) out.required = s.required;
  if (s.properties && typeof s.properties === 'object') {
    const props: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(s.properties as Record<string, unknown>)) {
      props[k] = toGeminiSchema(v);
    }
    out.properties = props;
  }
  if (s.items) out.items = toGeminiSchema(s.items);
  if (!out.type) out.type = 'OBJECT';
  return out;
}

async function callGeminiApi(opts: ApiProviderCallOptions): Promise<LlmTurnResponse> {
  const base = (opts.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const url = `${base}/models/${encodeURIComponent(opts.model)}:generateContent?key=${encodeURIComponent(opts.apiKey)}`;

  const contents = opts.messages.map((m) => {
    if (m.role === 'user') {
      return { role: 'user', parts: [{ text: m.text || '' }] };
    }
    if (m.role === 'assistant') {
      const parts: Array<Record<string, unknown>> = [];
      if (m.text) parts.push({ text: m.text });
      for (const tc of m.toolCalls ?? []) {
        parts.push({ functionCall: { name: tc.name, args: tc.args } });
      }
      return { role: 'model', parts };
    }
    return {
      role: 'user',
      parts: [
        {
          functionResponse: {
            name: m.toolName || 'tool',
            response: { result: m.toolResult ?? {} }
          }
        }
      ]
    };
  });

  const effort = opts.reasoningEffort;
  const budget =
    typeof opts.thinkingBudgetTokens === 'number'
      ? opts.thinkingBudgetTokens
      : effort
        ? REASONING_EFFORT_BUDGETS[effort]
        : undefined;

  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: opts.systemPrompt }] },
    contents,
    tools: [
      {
        functionDeclarations: opts.tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: toGeminiSchema(t.inputSchema)
        }))
      }
    ]
  };

  if (budget !== undefined) {
    body.generationConfig = {
      thinkingConfig: {
        thinkingBudget: budget,
        ...(budget > 0 ? { includeThoughts: true } : {})
      }
    };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: opts.signal
  });
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    const errObj = data.error as { message?: string } | undefined;
    throw new Error(`Gemini API HTTP ${res.status}: ${errObj?.message || JSON.stringify(data).slice(0, 240)}`);
  }

  const candidates = (data.candidates as Array<{ content?: { parts?: Array<Record<string, unknown>> } }>) ?? [];
  const parts = candidates[0]?.content?.parts ?? [];
  const texts: string[] = [];
  const thoughts: string[] = [];
  const toolCalls: LlmToolCall[] = [];
  parts.forEach((p, idx) => {
    if (typeof p.text === 'string') {
      if (p.thought === true) thoughts.push(p.text);
      else texts.push(p.text);
    }
    if (p.functionCall && typeof p.functionCall === 'object') {
      const fc = p.functionCall as { name?: string; args?: Record<string, unknown> };
      if (fc.name) {
        toolCalls.push({
          id: `gem_tc_${Date.now()}_${idx}`,
          name: fc.name,
          args: fc.args && typeof fc.args === 'object' ? fc.args : {}
        });
      }
    }
  });

  return {
    text: texts.join('\n').trim(),
    ...(thoughts.length ? { thinking: thoughts.join('\n').trim() } : {}),
    toolCalls,
    rawUsage: data.usageMetadata as Record<string, unknown> | undefined
  };
}

function mapOpenAiReasoningEffort(effort?: AgentReasoningEffort): 'low' | 'medium' | 'high' | undefined {
  if (!effort || effort === 'off') return undefined;
  if (effort === 'minimal' || effort === 'low') return 'low';
  if (effort === 'medium') return 'medium';
  return 'high';
}

async function callOpenAiCodexApi(opts: ApiProviderCallOptions): Promise<LlmTurnResponse> {
  const base = (opts.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const url = `${base}/chat/completions`;

  const messages: Array<Record<string, unknown>> = [{ role: 'system', content: opts.systemPrompt }];
  for (const m of opts.messages) {
    if (m.role === 'user') {
      messages.push({ role: 'user', content: m.text || '' });
    } else if (m.role === 'assistant') {
      messages.push({
        role: 'assistant',
        content: m.text || null,
        ...(m.toolCalls?.length
          ? {
              tool_calls: m.toolCalls.map((tc) => ({
                id: tc.id,
                type: 'function',
                function: { name: tc.name, arguments: JSON.stringify(tc.args) }
              }))
            }
          : {})
      });
    } else if (m.role === 'tool') {
      messages.push({
        role: 'tool',
        tool_call_id: m.toolCallId || 'call_0',
        content: typeof m.toolResult === 'string' ? m.toolResult : JSON.stringify(m.toolResult ?? {})
      });
    }
  }

  const mappedEffort = mapOpenAiReasoningEffort(opts.reasoningEffort);
  const body: Record<string, unknown> = {
    model: opts.model,
    messages,
    tools: opts.tools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.inputSchema
      }
    })),
    tool_choice: 'auto',
    ...(mappedEffort ? { reasoning_effort: mappedEffort } : {})
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opts.apiKey}`
    },
    body: JSON.stringify(body),
    signal: opts.signal
  });
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    const errObj = data.error as { message?: string } | undefined;
    throw new Error(`OpenAI/Codex API HTTP ${res.status}: ${errObj?.message || JSON.stringify(data).slice(0, 240)}`);
  }

  const choice = ((data.choices as Array<{ message?: Record<string, unknown> }>) ?? [])[0]?.message ?? {};
  const text = typeof choice.content === 'string' ? choice.content : '';
  const thinking = typeof choice.reasoning_content === 'string' ? choice.reasoning_content : undefined;
  const rawCalls = Array.isArray(choice.tool_calls) ? (choice.tool_calls as Array<Record<string, unknown>>) : [];
  const toolCalls: LlmToolCall[] = rawCalls.map((tc, idx) => {
    const fn = (tc.function ?? {}) as { name?: string; arguments?: string };
    let parsedArgs: Record<string, unknown> = {};
    if (typeof fn.arguments === 'string' && fn.arguments.trim()) {
      try {
        parsedArgs = JSON.parse(fn.arguments) as Record<string, unknown>;
      } catch {
        parsedArgs = {};
      }
    }
    return {
      id: typeof tc.id === 'string' ? tc.id : `oai_tc_${Date.now()}_${idx}`,
      name: fn.name || '',
      args: parsedArgs
    };
  });

  return { text, ...(thinking ? { thinking } : {}), toolCalls, rawUsage: data.usage as Record<string, unknown> | undefined };
}

async function callClaudeApi(opts: ApiProviderCallOptions): Promise<LlmTurnResponse> {
  const base = (opts.baseUrl || 'https://api.anthropic.com/v1').replace(/\/+$/, '');
  const url = `${base}/messages`;

  const messages: Array<Record<string, unknown>> = [];
  for (const m of opts.messages) {
    if (m.role === 'user') {
      messages.push({ role: 'user', content: m.text || '' });
    } else if (m.role === 'assistant') {
      const blocks: Array<Record<string, unknown>> = [];
      if (m.text) blocks.push({ type: 'text', text: m.text });
      for (const tc of m.toolCalls ?? []) {
        blocks.push({ type: 'tool_use', id: tc.id, name: tc.name, input: tc.args });
      }
      messages.push({ role: 'assistant', content: blocks });
    } else if (m.role === 'tool') {
      messages.push({
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: m.toolCallId || 'tool_0',
            content: typeof m.toolResult === 'string' ? m.toolResult : JSON.stringify(m.toolResult ?? {})
          }
        ]
      });
    }
  }

  const budget =
    typeof opts.thinkingBudgetTokens === 'number'
      ? opts.thinkingBudgetTokens
      : opts.reasoningEffort && opts.reasoningEffort !== 'off'
        ? Math.max(1024, REASONING_EFFORT_BUDGETS[opts.reasoningEffort])
        : 0;

  const body: Record<string, unknown> = {
    model: opts.model,
    max_tokens: budget > 0 ? budget + 4096 : 4096,
    system: opts.systemPrompt,
    messages,
    tools: opts.tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema
    })),
    ...(budget > 0 ? { thinking: { type: 'enabled', budget_tokens: budget } } : {})
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': opts.apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify(body),
    signal: opts.signal
  });
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    const errObj = data.error as { message?: string } | undefined;
    throw new Error(`Claude API HTTP ${res.status}: ${errObj?.message || JSON.stringify(data).slice(0, 240)}`);
  }

  const blocks = Array.isArray(data.content) ? (data.content as Array<Record<string, unknown>>) : [];
  const texts: string[] = [];
  const thoughts: string[] = [];
  const toolCalls: LlmToolCall[] = [];
  for (const b of blocks) {
    if (b.type === 'text' && typeof b.text === 'string') texts.push(b.text);
    if (b.type === 'thinking' && typeof b.thinking === 'string') thoughts.push(b.thinking);
    if (b.type === 'tool_use' && typeof b.name === 'string') {
      toolCalls.push({
        id: typeof b.id === 'string' ? b.id : `cld_tc_${Date.now()}`,
        name: b.name,
        args: b.input && typeof b.input === 'object' ? (b.input as Record<string, unknown>) : {}
      });
    }
  }
  return {
    text: texts.join('\n').trim(),
    ...(thoughts.length ? { thinking: thoughts.join('\n').trim() } : {}),
    toolCalls,
    rawUsage: data.usage as Record<string, unknown> | undefined
  };
}

export async function callLlmApiProvider(opts: ApiProviderCallOptions): Promise<LlmTurnResponse> {
  if (!opts.apiKey.trim()) {
    throw new Error(`Missing API key for provider '${opts.provider}'. Provide an API key or switch to a Subscription CLI / Built-In agent.`);
  }
  if (opts.provider === 'gemini') return callGeminiApi(opts);
  if (opts.provider === 'openai_codex') return callOpenAiCodexApi(opts);
  return callClaudeApi(opts);
}

/**
 * Execute a locally authenticated subscription-based coding agent CLI (`claude`, `codex`, or `gemini`)
 * with auto-injected LeanUI MCP configuration, model, reasoning effort, and approval mode flags.
 */
export async function runSubscriptionCliAgent(opts: {
  provider: 'claude_code_sub' | 'codex_sub' | 'gemini_cli_sub';
  prompt: string;
  cwd: string;
  model?: string;
  mode?: AgentMode;
  permissionMode?: AgentPermissionMode;
  reasoningEffort?: AgentReasoningEffort;
  mcpEndpointUrl?: string;
  mcpStdioScript?: string;
  leanProjectDir?: string;
  onChunk?: (text: string) => void;
  signal?: AbortSignal;
}): Promise<{ text: string; exitCode: number }> {
  const cmd = opts.provider === 'claude_code_sub' ? 'claude' : opts.provider === 'codex_sub' ? 'codex' : 'gemini';
  const probe = probeBinary(cmd);
  if (!probe.installed) {
    throw new Error(
      `Subscription CLI '${cmd}' is not installed on PATH. Install it and sign in with your subscription, or choose an API Key / ACP / Built-In provider.`
    );
  }

  let tmpDir: string | null = null;
  const args: string[] = [];

  if (opts.provider === 'claude_code_sub') {
    tmpDir = mkdtempSync(join(tmpdir(), 'leanui-claude-mcp-'));
    const mcpCfgPath = join(tmpDir, 'mcp.json');
    const mcpServerEntry = opts.mcpEndpointUrl
      ? { type: 'http', url: opts.mcpEndpointUrl }
      : {
          command: process.execPath,
          args: [opts.mcpStdioScript || 'packages/mcp-server/dist/stdio.js', '--lean-project', opts.leanProjectDir || 'lean']
        };
    writeFileSync(mcpCfgPath, JSON.stringify({ mcpServers: { leanui: mcpServerEntry } }, null, 2), 'utf8');
    args.push('-p', opts.prompt, '--mcp-config', mcpCfgPath);
    if (opts.model && opts.model !== 'claude-code-subscription') {
      args.push('--model', opts.model);
    }
    if (opts.permissionMode === 'full_auto' || opts.mode === 'full') {
      args.push('--permission-mode', 'bypassPermissions');
    } else if (opts.permissionMode === 'plan_only' || opts.mode === 'plan' || opts.permissionMode === 'read_only') {
      args.push('--permission-mode', 'plan');
    } else if (opts.permissionMode === 'auto') {
      args.push('--permission-mode', 'acceptEdits');
    }
  } else if (opts.provider === 'codex_sub') {
    args.push('exec', opts.prompt);
    if (opts.model && opts.model !== 'codex-subscription') {
      args.push('--model', opts.model);
    }
    if (opts.permissionMode === 'full_auto' || opts.mode === 'full') {
      args.push('--full-auto');
    } else if (opts.permissionMode === 'read_only' || opts.permissionMode === 'plan_only' || opts.mode === 'plan') {
      args.push('--sandbox', 'read-only');
    }
    const effort = mapOpenAiReasoningEffort(opts.reasoningEffort);
    if (effort) {
      args.push('-c', `model_reasoning_effort="${effort}"`);
    }
  } else {
    args.push('-p', opts.prompt);
    if (opts.model && opts.model !== 'gemini-cli-subscription') {
      args.push('-m', opts.model);
    }
    if (opts.permissionMode === 'full_auto' || opts.mode === 'full') {
      args.push('--yolo');
    }
  }

  try {
    return await new Promise<{ text: string; exitCode: number }>((resolveRun, rejectRun) => {
      const child = spawn(cmd, args, {
        cwd: opts.cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          ...(opts.mcpEndpointUrl ? { LEANUI_MCP_URL: opts.mcpEndpointUrl } : {})
        }
      });

      let stdoutBuf = '';
      let stderrBuf = '';

      const onAbort = () => {
        child.kill('SIGTERM');
      };
      opts.signal?.addEventListener('abort', onAbort, { once: true });

      child.stdout.on('data', (chunk: Buffer) => {
        const str = chunk.toString('utf8');
        stdoutBuf += str;
        opts.onChunk?.(str);
      });
      child.stderr.on('data', (chunk: Buffer) => {
        stderrBuf += chunk.toString('utf8');
      });
      child.on('error', (err) => {
        opts.signal?.removeEventListener('abort', onAbort);
        rejectRun(err);
      });
      child.on('close', (code) => {
        opts.signal?.removeEventListener('abort', onAbort);
        const combined = stdoutBuf.trim() || stderrBuf.trim() || `${cmd} exited with code ${code ?? 0}`;
        resolveRun({ text: combined, exitCode: code ?? 0 });
      });
    });
  } finally {
    if (tmpDir) rmSync(tmpDir, { recursive: true, force: true });
  }
}
