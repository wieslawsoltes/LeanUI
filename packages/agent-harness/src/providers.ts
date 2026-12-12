import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import type { McpToolDefinition } from '@leanui/mcp-server';
import type {
  AgentMode,
  AgentPermissionMode,
  AgentProviderId,
  AgentReasoningEffort,
  AgentToolCallRecord,
  DetectedCodingAgent,
  DiscoveredModelEntry,
  ModelDiscoveryRequest,
  ModelDiscoveryResult,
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
    defaultModel: 'gemini-3.5-flash',
    models: [
      'gemini-3.5-flash',
      'gemini-3.1-flash-lite',
      'gemini-2.5-pro',
      'gemini-2.5-flash'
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
    defaultModel: 'gpt-6.2-sol',
    models: [
      'gpt-6.2-sol',
      'gpt-6.2-astra',
      'gpt-6.1-terra',
      'gpt-6.1-sol',
      'gpt-6-astra',
      'gpt-6-sol',
      'gpt-5.6-sol'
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
    defaultModel: 'claude-sonnet-5-5',
    models: [
      'claude-opus-5-5',
      'claude-sonnet-5-5',
      'claude-fable-5-2',
      'claude-haiku-5-5',
      'claude-opus-4-8',
      'claude-sonnet-4-6'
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
    defaultModel: 'claude-sonnet-5-5',
    models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-fable-5-2', 'claude-haiku-5-5', 'sonnet', 'opus', 'haiku'],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    cliCommand: 'claude',
    description: 'Uses your local Claude Pro/Max subscription CLI (`claude -p`) with streaming JSON, effort levels & LeanUI MCP.'
  },
  {
    provider: 'codex_sub',
    label: 'OpenAI Codex CLI (Subscription Auth)',
    authMode: 'subscription',
    category: 'subscription',
    defaultModel: 'gpt-6.2-sol',
    models: ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-6-astra', 'gpt-6-sol', 'gpt-5.6-sol'],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    cliCommand: 'codex',
    description: 'Uses your local ChatGPT Plus/Pro Codex CLI (`codex exec --json`) with live LeanUI MCP tools & reasoning effort.'
  },
  {
    provider: 'gemini_cli_sub',
    label: 'Gemini CLI (Subscription / Google Auth)',
    authMode: 'subscription',
    category: 'subscription',
    defaultModel: 'auto',
    models: ['auto', 'gemini-3.5-flash', 'gemini-2.5-pro', 'gemini-3.1-flash-lite'],
    supportsReasoning: true,
    defaultReasoning: 'medium',
    cliCommand: 'gemini',
    description: 'Uses your local Gemini CLI (`gemini -p -o stream-json`) with approval modes & live `gemini models` discovery.'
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
      'codex_sub:gpt-6.2-sol',
      'codex_sub:gpt-6.2-astra',
      'claude_code_sub:claude-opus-5-5',
      'claude_code_sub:claude-sonnet-5-5',
      'gemini_cli_sub:auto',
      'gemini_cli_sub:gemini-3.5-flash',
      'gemini_cli_sub:gemini-2.5-pro',
      'openai_codex:gpt-6.2-sol',
      'claude:claude-opus-5-5',
      'gemini:gemini-3.5-flash'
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
      'codex_sub:gpt-6.2-sol',
      'codex_sub:gpt-6.2-astra',
      'claude_code_sub:claude-opus-5-5',
      'claude_code_sub:claude-sonnet-5-5',
      'gemini_cli_sub:auto',
      'gemini_cli_sub:gemini-3.5-flash',
      'gemini_cli_sub:gemini-2.5-pro',
      'openai_codex:gpt-6.2-sol',
      'claude:claude-opus-5-5',
      'gemini:gemini-3.5-flash'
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
    const res = spawnSync(cmd, versionArgs, { stdio: 'pipe', timeout: 2500, encoding: 'utf8' });
    if (res.status === 0 || (res.stdout && res.stdout.trim().length > 0)) {
      const firstLine = (res.stdout || res.stderr || '').trim().split('\n')[0]?.slice(0, 64);
      return { installed: true, version: firstLine || 'installed' };
    }
    return { installed: false };
  } catch {
    return { installed: false };
  }
}

/* =========================================================================
 * LIVE LOCAL CLI MODEL & AUTH DISCOVERY (CODEX, CLAUDE CODE, GEMINI CLI)
 * ========================================================================= */
const LOCAL_CLI_CACHE_TTL_MS = 30_000;
let codexLocalCache: { at: number; models: DiscoveredModelEntry[]; defaultModel?: string } | null = null;
let claudeLocalCache: { at: number; models: DiscoveredModelEntry[] } | null = null;
let geminiLocalCache: { at: number; models: DiscoveredModelEntry[] } | null = null;

function readCodexDefaultModelFromConfig(codexHome: string): string | undefined {
  try {
    const cfgPath = join(codexHome, 'config.toml');
    if (!existsSync(cfgPath)) return undefined;
    const raw = readFileSync(cfgPath, 'utf8');
    // Only scan top-level TOML keys before the first [table] header
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.startsWith('[')) break;
      const m = trimmed.match(/^model\s*=\s*["']([^"']+)["']/);
      if (m?.[1]) return m[1];
    }
  } catch {
    // ignore
  }
  return undefined;
}

/** Read current live Codex models from `$CODEX_HOME/models_cache.json` (updated by codex-cli). */
export function readCodexLocalModels(forceRefresh = false): { models: DiscoveredModelEntry[]; defaultModel?: string } {
  if (!forceRefresh && codexLocalCache && Date.now() - codexLocalCache.at < LOCAL_CLI_CACHE_TTL_MS) {
    return { models: codexLocalCache.models, defaultModel: codexLocalCache.defaultModel };
  }
  const codexHome = process.env.CODEX_HOME || join(homedir(), '.codex');
  const cachePath = join(codexHome, 'models_cache.json');
  const configuredDefault = readCodexDefaultModelFromConfig(codexHome);
  const out: DiscoveredModelEntry[] = [];

  try {
    if (existsSync(cachePath)) {
      const parsed = JSON.parse(readFileSync(cachePath, 'utf8')) as {
        models?: Array<{
          slug?: string;
          display_name?: string;
          description?: string;
          visibility?: string;
          context_window?: number;
          supported_reasoning_levels?: Array<{ effort?: string } | string>;
        }>;
      };
      for (const m of parsed.models ?? []) {
        if (!m.slug || m.visibility === 'hide') continue;
        const efforts = (m.supported_reasoning_levels ?? [])
          .map((r) => (typeof r === 'string' ? r : r?.effort || ''))
          .filter(Boolean);
        out.push({
          id: m.slug,
          name: m.display_name || m.slug,
          provider: 'codex_sub',
          description: m.description,
          contextWindow: typeof m.context_window === 'number' ? m.context_window : undefined,
          supportsReasoning: efforts.length > 0,
          reasoningEfforts: efforts.length > 0 ? efforts : undefined,
          isDefault: m.slug === configuredDefault
        });
      }
      if (configuredDefault) {
        const idx = out.findIndex((m) => m.id === configuredDefault);
        if (idx > 0) {
          const [picked] = out.splice(idx, 1);
          out.unshift(picked);
        }
      }
    }
  } catch {
    // fall through to empty
  }

  codexLocalCache = { at: Date.now(), models: out, defaultModel: configuredDefault || out[0]?.id };
  return { models: out, defaultModel: codexLocalCache.defaultModel };
}

/** Read current live Claude Code models from `~/.claude/cache/model-catalog/*.json`. */
export function readClaudeLocalModels(forceRefresh = false): DiscoveredModelEntry[] {
  if (!forceRefresh && claudeLocalCache && Date.now() - claudeLocalCache.at < LOCAL_CLI_CACHE_TTL_MS) {
    return claudeLocalCache.models;
  }
  const catalogDir = join(homedir(), '.claude', 'cache', 'model-catalog');
  const out: DiscoveredModelEntry[] = [];
  try {
    if (existsSync(catalogDir)) {
      const files = readdirSync(catalogDir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => ({ path: join(catalogDir, f), mtime: statSync(join(catalogDir, f)).mtimeMs }))
        .sort((a, b) => b.mtime - a.mtime);
      if (files.length > 0) {
        const parsed = JSON.parse(readFileSync(files[0].path, 'utf8')) as {
          catalog?: {
            config?: {
              models?: Array<{
                id?: string;
                name?: string;
                section?: string;
                runtime?: { max_input_tokens?: number; effort_levels?: string[] };
              }>;
            };
          };
        };
        const seen = new Set<string>();
        for (const m of parsed.catalog?.config?.models ?? []) {
          if (!m.id || seen.has(m.id)) continue;
          seen.add(m.id);
          const efforts = m.runtime?.effort_levels;
          out.push({
            id: m.id,
            name: m.name ? `${m.name} (${m.id})` : m.id,
            provider: 'claude_code_sub',
            description: m.section === 'main' ? 'Primary Claude model' : 'Claude catalog model',
            contextWindow: m.runtime?.max_input_tokens,
            supportsReasoning: Array.isArray(efforts) && efforts.length > 0,
            reasoningEfforts: efforts
          });
        }
      }
    }
  } catch {
    // ignore
  }
  claudeLocalCache = { at: Date.now(), models: out };
  return out;
}

/** Query live Gemini CLI models via `gemini models -o json` (with text fallback). */
export function readGeminiLocalModels(forceRefresh = false): DiscoveredModelEntry[] {
  if (!forceRefresh && geminiLocalCache && Date.now() - geminiLocalCache.at < LOCAL_CLI_CACHE_TTL_MS) {
    return geminiLocalCache.models;
  }
  const out: DiscoveredModelEntry[] = [];
  try {
    const res = spawnSync('gemini', ['models', '-o', 'json'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 7000,
      encoding: 'utf8'
    });
    const raw = (res.stdout || '').trim();
    const jsonStart = raw.indexOf('[');
    if (res.status === 0 && jsonStart >= 0) {
      const arr = JSON.parse(raw.slice(jsonStart)) as Array<{
        modelId?: string;
        id?: string;
        name?: string;
        displayName?: string;
        description?: string;
        contextLimits?: { inputTokens?: number; outputTokens?: number };
      }>;
      for (const m of arr) {
        const id = m.modelId || m.id || '';
        if (!id) continue;
        out.push({
          id,
          name: m.displayName || m.name || id,
          provider: 'gemini_cli_sub',
          description: m.description || undefined,
          contextWindow: m.contextLimits?.inputTokens,
          supportsReasoning: true
        });
      }
    }
  } catch {
    // ignore
  }
  geminiLocalCache = { at: Date.now(), models: out };
  return out;
}

export function probeCliAuthStatus(cmd: string): { authenticated?: boolean; authStatus?: string } {
  try {
    if (cmd === 'codex') {
      const res = spawnSync('codex', ['login', 'status'], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 2500, encoding: 'utf8' });
      const text = `${res.stdout || ''} ${res.stderr || ''}`.trim();
      if (/logged in/i.test(text)) return { authenticated: true, authStatus: text.split('\n')[0] };
      return { authenticated: false, authStatus: "Not signed in — run 'codex login'" };
    }
    if (cmd === 'claude') {
      const res = spawnSync('claude', ['auth', 'status'], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 2500, encoding: 'utf8' });
      const raw = (res.stdout || '').trim();
      if (raw.startsWith('{')) {
        const parsed = JSON.parse(raw) as { loggedIn?: boolean; authMethod?: string };
        if (parsed.loggedIn) {
          return { authenticated: true, authStatus: `Signed in (${parsed.authMethod || 'subscription'})` };
        }
        return { authenticated: false, authStatus: "Not signed in — run 'claude auth login'" };
      }
      return { authenticated: false, authStatus: "Not signed in — run 'claude auth login'" };
    }
    if (cmd === 'gemini') {
      if (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) {
        return { authenticated: true, authStatus: 'Signed in (API key env)' };
      }
      const oauthCreds = join(homedir(), '.gemini', 'oauth_creds.json');
      if (existsSync(oauthCreds)) {
        return { authenticated: true, authStatus: 'Signed in (Google OAuth)' };
      }
      return { authenticated: false, authStatus: "Not signed in — run 'gemini' in terminal to sign in" };
    }
  } catch {
    // ignore
  }
  return {};
}

/**
 * Returns PROVIDER_CATALOG dynamically hydrated with the real current models from local
 * Codex (`~/.codex/models_cache.json`), Claude (`~/.claude/cache/model-catalog`), and Gemini (`gemini models -o json`).
 */
export function getLiveProviderCatalog(forceRefresh = false): ProviderModelCatalogEntry[] {
  const codexLocal = readCodexLocalModels(forceRefresh);
  const claudeLocal = readClaudeLocalModels(forceRefresh);
  const geminiLocal = readGeminiLocalModels(forceRefresh);

  const codexIds = codexLocal.models.map((m) => m.id);
  const claudeIds = claudeLocal.map((m) => m.id);
  const geminiIds = geminiLocal.map((m) => m.id);
  const geminiNonAutoIds = geminiIds.filter((id) => id !== 'auto');

  const mergeUnique = (primary: string[], fallback: string[]) => Array.from(new Set([...primary, ...fallback]));

  return PROVIDER_CATALOG.map((entry) => {
    if (entry.provider === 'codex_sub' && codexIds.length > 0) {
      return { ...entry, defaultModel: codexLocal.defaultModel || codexIds[0], models: mergeUnique(codexIds, entry.models) };
    }
    if (entry.provider === 'openai_codex' && codexIds.length > 0) {
      return { ...entry, defaultModel: codexLocal.defaultModel || codexIds[0], models: mergeUnique(codexIds, entry.models) };
    }
    if (entry.provider === 'claude_code_sub' && claudeIds.length > 0) {
      const merged = mergeUnique(claudeIds, [...entry.models, 'sonnet', 'opus', 'haiku']);
      return { ...entry, defaultModel: claudeIds[0], models: merged };
    }
    if (entry.provider === 'claude' && claudeIds.length > 0) {
      return { ...entry, defaultModel: claudeIds[0], models: mergeUnique(claudeIds, entry.models) };
    }
    if (entry.provider === 'gemini_cli_sub' && geminiIds.length > 0) {
      return { ...entry, defaultModel: geminiIds[0], models: mergeUnique(geminiIds, entry.models) };
    }
    if (entry.provider === 'gemini' && geminiNonAutoIds.length > 0) {
      return { ...entry, defaultModel: geminiNonAutoIds[0], models: mergeUnique(geminiNonAutoIds, entry.models) };
    }
    if (entry.provider === 'acp_local' || entry.provider === 'acp_remote') {
      const acpModels = [
        'leanui_builtin:leanui-architect-v1',
        'leanui_builtin:leanui-verifier-v1',
        ...(codexIds.length ? codexIds.slice(0, 6) : ['gpt-6.2-sol', 'gpt-6.2-astra']).map((m) => `codex_sub:${m}`),
        ...(claudeIds.length ? claudeIds.slice(0, 6) : ['claude-opus-5-5', 'claude-sonnet-5-5']).map((m) => `claude_code_sub:${m}`),
        ...(geminiIds.length ? geminiIds : ['auto', 'gemini-3.5-flash', 'gemini-2.5-pro']).map((m) => `gemini_cli_sub:${m}`),
        ...(codexIds.length ? codexIds.slice(0, 4) : ['gpt-6.2-sol']).map((m) => `openai_codex:${m}`),
        ...(claudeIds.length ? claudeIds.slice(0, 4) : ['claude-opus-5-5']).map((m) => `claude:${m}`),
        ...(geminiNonAutoIds.length ? geminiNonAutoIds : ['gemini-3.5-flash', 'gemini-2.5-pro']).map((m) => `gemini:${m}`)
      ];
      return { ...entry, models: acpModels };
    }
    return { ...entry, models: [...entry.models] };
  });
}

/** Detect locally installed subscription-based & ACP coding agent CLIs plus real auth status. */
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
      authHint: 'Uses Claude Pro/Max OAuth login (`claude auth login`)'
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
    const auth = p.installed ? probeCliAuthStatus(c.command) : {};
    return {
      ...c,
      installed: p.installed,
      ...(p.version ? { version: p.version } : {}),
      ...(auth.authenticated !== undefined ? { authenticated: auth.authenticated } : {}),
      ...(auth.authStatus ? { authStatus: auth.authStatus } : {})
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

function mapCodexCliReasoningEffort(effort?: AgentReasoningEffort): string | undefined {
  if (!effort || effort === 'off') return undefined;
  if (effort === 'minimal') return 'low';
  if (effort === 'low' || effort === 'medium' || effort === 'high' || effort === 'max') return effort;
  return 'medium';
}

function mapClaudeCliEffort(effort?: AgentReasoningEffort): 'low' | 'medium' | 'high' | undefined {
  if (!effort || effort === 'off') return undefined;
  if (effort === 'minimal' || effort === 'low') return 'low';
  if (effort === 'medium') return 'medium';
  return 'high';
}

export interface SubscriptionCliRunResult {
  text: string;
  exitCode: number;
  isError?: boolean;
  errorMessage?: string;
}

/**
 * Execute a locally authenticated subscription-based coding agent CLI (`claude`, `codex`, or `gemini`)
 * with real JSONL streaming, auto-injected LeanUI MCP configuration, model, reasoning effort,
 * approval/sandbox flags, and instant auth-prompt hang protection.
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
  readOnlyTools?: string[];
  onChunk?: (text: string) => void;
  onThought?: (text: string) => void;
  onToolCall?: (call: AgentToolCallRecord) => void;
  onToolResult?: (call: AgentToolCallRecord) => void;
  signal?: AbortSignal;
}): Promise<SubscriptionCliRunResult> {
  const cmd = opts.provider === 'claude_code_sub' ? 'claude' : opts.provider === 'codex_sub' ? 'codex' : 'gemini';
  const probe = probeBinary(cmd);
  if (!probe.installed) {
    return {
      text: `Subscription CLI '${cmd}' is not installed on PATH. Install it and sign in with your subscription, or choose an API Key / ACP / Built-In provider.`,
      exitCode: 127,
      isError: true,
      errorMessage: `Subscription CLI '${cmd}' is not installed on PATH.`
    };
  }

  let tmpDir: string | null = null;
  const args: string[] = [];
  const isReadOnly =
    opts.permissionMode === 'read_only' || opts.permissionMode === 'plan_only' || opts.mode === 'plan' || opts.mode === 'read_only';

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
    args.push(
      '-p',
      opts.prompt,
      '--output-format',
      'stream-json',
      '--verbose',
      '--include-partial-messages',
      '--no-session-persistence',
      '--mcp-config',
      mcpCfgPath
    );
    if (opts.model && opts.model !== 'claude-code-subscription') {
      args.push('--model', opts.model);
    }
    const claudeEffort = mapClaudeCliEffort(opts.reasoningEffort);
    if (claudeEffort) {
      args.push('--effort', claudeEffort);
    }
    if (opts.permissionMode === 'full_auto' || opts.mode === 'full') {
      args.push('--permission-mode', 'bypassPermissions');
    } else if (isReadOnly) {
      args.push('--permission-mode', 'plan');
    } else if (opts.permissionMode === 'auto') {
      args.push('--permission-mode', 'acceptEdits');
    } else if (opts.permissionMode === 'ask_destructive') {
      args.push('--permission-mode', 'dontAsk');
    }
  } else if (opts.provider === 'codex_sub') {
    args.push('exec', '--json', '--ephemeral', '--skip-git-repo-check');
    if (opts.model && opts.model !== 'codex-subscription') {
      args.push('-m', opts.model);
    }
    if (opts.permissionMode === 'full_auto' || opts.mode === 'full') {
      args.push('--dangerously-bypass-approvals-and-sandbox');
    } else if (isReadOnly) {
      args.push('-s', 'read-only');
    } else {
      args.push('--approve-for-me');
    }
    const effort = mapCodexCliReasoningEffort(opts.reasoningEffort);
    if (effort) {
      args.push('-c', `model_reasoning_effort="${effort}"`);
    }
    // Auto-inject LeanUI's live 41-tool MCP server directly into Codex!
    if (opts.mcpEndpointUrl) {
      args.push('-c', `mcp_servers.leanui.url="${opts.mcpEndpointUrl}"`);
    } else if (opts.mcpStdioScript) {
      args.push('-c', `mcp_servers.leanui.command="${process.execPath}"`);
      args.push(
        '-c',
        `mcp_servers.leanui.args=${JSON.stringify([opts.mcpStdioScript, '--lean-project', opts.leanProjectDir || 'lean'])}`
      );
    }
    if (isReadOnly && opts.readOnlyTools && opts.readOnlyTools.length > 0) {
      args.push('-c', `mcp_servers.leanui.enabled_tools=${JSON.stringify(opts.readOnlyTools)}`);
    }
    args.push('--', opts.prompt);
  } else {
    args.push('--skip-trust', '-o', 'stream-json');
    if (opts.model && opts.model !== 'gemini-cli-subscription' && opts.model !== 'auto') {
      args.push('-m', opts.model);
    }
    if (opts.permissionMode === 'full_auto' || opts.mode === 'full') {
      args.push('--approval-mode', 'yolo');
    } else if (isReadOnly) {
      args.push('--approval-mode', 'plan');
    } else if (opts.permissionMode === 'auto') {
      args.push('--approval-mode', 'auto_edit');
    } else {
      args.push('--approval-mode', 'default');
    }
    args.push('-p', opts.prompt);
  }

  try {
    return await new Promise<SubscriptionCliRunResult>((resolveRun, rejectRun) => {
      const child = spawn(cmd, args, {
        cwd: opts.cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          ...(opts.mcpEndpointUrl ? { LEANUI_MCP_URL: opts.mcpEndpointUrl } : {})
        }
      });

      let lineBuf = '';
      let rawStdout = '';
      let stderrBuf = '';
      let streamedText = '';
      let finalResultText = '';
      let detectedError: string | undefined;
      let killedForAuthPrompt = false;
      const seenTools = new Map<string, AgentToolCallRecord>();

      const emitCleanText = (piece: string) => {
        if (!piece) return;
        streamedText += piece;
        opts.onChunk?.(piece);
      };

      const checkInteractiveAuthHang = (chunkStr: string) => {
        if (killedForAuthPrompt) return;
        if (/Opening authentication page|Do you want to continue\?\s*\[Y\/n\]|Please visit the following URL to authorize/i.test(chunkStr)) {
          killedForAuthPrompt = true;
          detectedError =
            opts.provider === 'gemini_cli_sub'
              ? "Gemini CLI is not signed in (tried to open interactive browser auth). Run 'gemini' once in your terminal to sign in, or switch to Gemini API Key."
              : `${cmd} CLI requires interactive login. Run '${cmd} login' in your terminal first.`;
          child.kill('SIGTERM');
        }
      };

      const processJsonLine = (rawLine: string) => {
        const line = rawLine.trim();
        if (!line) return;
        if (!line.startsWith('{')) {
          checkInteractiveAuthHang(line);
          return;
        }
        let ev: Record<string, unknown>;
        try {
          ev = JSON.parse(line) as Record<string, unknown>;
        } catch {
          return;
        }

        if (opts.provider === 'codex_sub') {
          const evType = String(ev.type || '');
          if (evType === 'error' || evType === 'turn.failed') {
            const msg =
              typeof ev.message === 'string'
                ? ev.message
                : typeof (ev.error as { message?: string } | undefined)?.message === 'string'
                  ? (ev.error as { message: string }).message
                  : 'Codex turn failed.';
            detectedError = msg;
            return;
          }
          const item = ev.item as Record<string, unknown> | undefined;
          if (!item) return;
          const itemType = String(item.type || '');
          const itemId = String(item.id || `codex_${Date.now()}`);
          if (evType === 'item.completed' && itemType === 'agent_message' && typeof item.text === 'string') {
            const prefix = streamedText.length > 0 && !streamedText.endsWith('\n') ? '\n\n' : '';
            emitCleanText(prefix + item.text);
          } else if (itemType === 'reasoning' && typeof item.text === 'string' && evType === 'item.completed') {
            opts.onThought?.(item.text);
          } else if (itemType === 'mcp_tool_call') {
            const toolName = String(item.tool || item.server || 'mcp_tool');
            const toolArgs = (item.arguments && typeof item.arguments === 'object' ? item.arguments : {}) as Record<string, unknown>;
            if (evType === 'item.started') {
              const rec: AgentToolCallRecord = { id: itemId, name: toolName, args: toolArgs };
              seenTools.set(itemId, rec);
              opts.onToolCall?.(rec);
            } else if (evType === 'item.completed') {
              const rec: AgentToolCallRecord = seenTools.get(itemId) ?? { id: itemId, name: toolName, args: toolArgs };
              const errObj = item.error as { message?: string } | null | undefined;
              rec.ok = item.status === 'completed' && !errObj;
              rec.output = errObj ?? (item.result as { structured_content?: unknown } | undefined)?.structured_content ?? item.result ?? {};
              opts.onToolResult?.(rec);
            }
          } else if (itemType === 'command_execution') {
            const cmdStr = String(item.command || 'shell');
            if (evType === 'item.started') {
              const rec: AgentToolCallRecord = { id: itemId, name: 'shell', args: { command: cmdStr } };
              seenTools.set(itemId, rec);
              opts.onToolCall?.(rec);
            } else if (evType === 'item.completed') {
              const rec: AgentToolCallRecord = seenTools.get(itemId) ?? { id: itemId, name: 'shell', args: { command: cmdStr } };
              rec.ok = item.exit_code === 0 || item.status === 'completed';
              rec.output = { exitCode: item.exit_code, output: String(item.aggregated_output || '').slice(0, 600) };
              opts.onToolResult?.(rec);
            }
          }
          return;
        }

        if (opts.provider === 'claude_code_sub') {
          const evType = String(ev.type || '');
          if (evType === 'stream_event') {
            const inner = ev.event as Record<string, unknown> | undefined;
            const delta = inner?.delta as Record<string, unknown> | undefined;
            if (delta?.type === 'text_delta' && typeof delta.text === 'string') {
              emitCleanText(delta.text);
            } else if (delta?.type === 'thinking_delta' && typeof delta.thinking === 'string') {
              opts.onThought?.(delta.thinking);
            }
          } else if (evType === 'assistant') {
            if (ev.error === 'authentication_failed') {
              detectedError = "Claude Code CLI is not signed in. Run 'claude auth login' in your terminal (or switch to Claude API Key).";
              return;
            }
            const msg = ev.message as { content?: Array<Record<string, unknown>> } | undefined;
            for (const block of msg?.content ?? []) {
              if (block.type === 'tool_use' && typeof block.name === 'string') {
                const rec: AgentToolCallRecord = {
                  id: String(block.id || `cld_${Date.now()}`),
                  name: block.name.replace(/^mcp__leanui__/, ''),
                  args: (block.input && typeof block.input === 'object' ? block.input : {}) as Record<string, unknown>
                };
                seenTools.set(rec.id, rec);
                opts.onToolCall?.(rec);
              } else if (block.type === 'text' && typeof block.text === 'string' && !streamedText) {
                finalResultText = block.text;
              }
            }
          } else if (evType === 'user') {
            const msg = ev.message as { content?: Array<Record<string, unknown>> } | undefined;
            for (const block of msg?.content ?? []) {
              if (block.type === 'tool_result' && typeof block.tool_use_id === 'string') {
                const rec = seenTools.get(block.tool_use_id);
                if (rec) {
                  rec.ok = !block.is_error;
                  rec.output = block.content;
                  opts.onToolResult?.(rec);
                }
              }
            }
          } else if (evType === 'result') {
            const resText = typeof ev.result === 'string' ? ev.result : '';
            if (ev.is_error) {
              detectedError = /not logged in|login/i.test(resText)
                ? "Claude Code CLI is not signed in. Run 'claude auth login' in your terminal (or switch to Claude API Key)."
                : resText || 'Claude Code CLI returned an error.';
            } else if (resText && !streamedText) {
              finalResultText = resText;
            }
          }
          return;
        }

        // Gemini CLI `-o stream-json`
        const evType = String(ev.type || '');
        if (evType === 'error') {
          detectedError = String(ev.message || (ev.error as { message?: string } | undefined)?.message || 'Gemini CLI error');
        } else if (evType === 'message' && ev.role === 'assistant' && typeof ev.content === 'string') {
          emitCleanText(ev.content);
        } else if (evType === 'tool_use') {
          const rec: AgentToolCallRecord = {
            id: String(ev.tool_id || ev.id || `gem_${Date.now()}`),
            name: String(ev.tool_name || ev.name || 'tool'),
            args: (ev.parameters && typeof ev.parameters === 'object' ? ev.parameters : {}) as Record<string, unknown>
          };
          seenTools.set(rec.id, rec);
          opts.onToolCall?.(rec);
        } else if (evType === 'tool_result') {
          const id = String(ev.tool_id || ev.id || '');
          const rec = seenTools.get(id) ?? { id: id || `gem_${Date.now()}`, name: String(ev.tool_name || 'tool'), args: {} };
          rec.ok = ev.status !== 'error';
          rec.output = ev.output ?? ev.error ?? {};
          opts.onToolResult?.(rec);
        } else if (evType === 'result' && typeof ev.response === 'string' && !streamedText) {
          finalResultText = ev.response;
        }
      };

      const onAbort = () => {
        child.kill('SIGTERM');
      };
      opts.signal?.addEventListener('abort', onAbort, { once: true });

      child.stdout.on('data', (chunk: Buffer) => {
        const str = chunk.toString('utf8');
        rawStdout += str;
        checkInteractiveAuthHang(str);
        lineBuf += str;
        const lines = lineBuf.split('\n');
        lineBuf = lines.pop() ?? '';
        for (const l of lines) processJsonLine(l);
      });

      child.stderr.on('data', (chunk: Buffer) => {
        const str = chunk.toString('utf8');
        stderrBuf += str;
        checkInteractiveAuthHang(str);
      });

      child.on('error', (err) => {
        opts.signal?.removeEventListener('abort', onAbort);
        rejectRun(err);
      });

      child.on('close', (code) => {
        opts.signal?.removeEventListener('abort', onAbort);
        if (lineBuf.trim()) processJsonLine(lineBuf);
        const exitCode = killedForAuthPrompt ? 1 : (code ?? 0);
        if (detectedError) {
          resolveRun({ text: detectedError, exitCode: exitCode || 1, isError: true, errorMessage: detectedError });
          return;
        }
        const cleanText = streamedText.trim() || finalResultText.trim();
        if (exitCode !== 0 && !cleanText) {
          const errMsg = stderrBuf.trim() || rawStdout.trim() || `${cmd} exited with code ${exitCode}`;
          resolveRun({ text: errMsg, exitCode, isError: true, errorMessage: errMsg });
          return;
        }
        if (!streamedText && finalResultText) {
          opts.onChunk?.(finalResultText);
        }
        resolveRun({
          text: cleanText || rawStdout.trim() || `${cmd} completed.`,
          exitCode,
          isError: exitCode !== 0,
          ...(exitCode !== 0 ? { errorMessage: stderrBuf.trim() || `${cmd} exited with code ${exitCode}` } : {})
        });
      });
    });
  } finally {
    if (tmpDir) rmSync(tmpDir, { recursive: true, force: true });
  }
}

/* =========================================================================
 * LIVE MODEL DISCOVERY ACROSS ALL API, SUBSCRIPTION CLI & BUILT-IN PROVIDERS
 * ========================================================================= */

function rankModelId(id: string): number {
  const low = id.toLowerCase();
  if (low === 'auto') return 0;
  if (/(gpt-6\.2|claude-opus-5-5|claude-sonnet-5-5|claude-fable-5-2|gemini-3\.5|gemini-3-pro)/i.test(low)) return 0;
  if (/(gpt-6\.1|gpt-6-|claude-haiku-5-5|claude-opus-5|claude-sonnet-5|gemini-3\.1|gemini-2\.5-pro)/i.test(low)) return 1;
  if (/(gpt-5\.6|gpt-5-codex|claude-opus-4-8|claude-opus-4-7|claude-opus-4-6|claude-sonnet-4-6|claude-opus-4-1|claude-sonnet-4-5)/i.test(low)) return 2;
  if (/(gpt-5|codex|o4-mini|o3|gemini-2\.5-flash|claude-opus-4|claude-sonnet-4)/i.test(low)) return 3;
  if (/(gpt-4\.1|gpt-4o|gemini-2\.0|haiku)/i.test(low)) return 4;
  return 5;
}

function catalogFallbackModels(provider: AgentProviderId, forceRefresh = false): DiscoveredModelEntry[] {
  if (provider === 'codex_sub') {
    const local = readCodexLocalModels(forceRefresh);
    if (local.models.length > 0) return local.models;
  } else if (provider === 'openai_codex') {
    const local = readCodexLocalModels(forceRefresh);
    if (local.models.length > 0) return local.models.map((m) => ({ ...m, provider: 'openai_codex' }));
  } else if (provider === 'claude_code_sub') {
    const local = readClaudeLocalModels(forceRefresh);
    if (local.length > 0) {
      return [
        ...local,
        { id: 'sonnet', name: 'Sonnet (Latest CLI Alias)', provider: 'claude_code_sub', supportsReasoning: true },
        { id: 'opus', name: 'Opus (Latest CLI Alias)', provider: 'claude_code_sub', supportsReasoning: true },
        { id: 'haiku', name: 'Haiku (Latest CLI Alias)', provider: 'claude_code_sub', supportsReasoning: true }
      ];
    }
  } else if (provider === 'claude') {
    const local = readClaudeLocalModels(forceRefresh);
    if (local.length > 0) return local.map((m) => ({ ...m, provider: 'claude' }));
  } else if (provider === 'gemini_cli_sub') {
    const local = readGeminiLocalModels(forceRefresh);
    if (local.length > 0) return local;
  } else if (provider === 'gemini') {
    const local = readGeminiLocalModels(forceRefresh).filter((m) => m.id !== 'auto');
    if (local.length > 0) return local.map((m) => ({ ...m, provider: 'gemini' }));
  }

  const entry = PROVIDER_CATALOG.find((p) => p.provider === provider);
  if (!entry) return [];
  return entry.models.map((m) => ({
    id: m,
    name: m,
    provider,
    supportsReasoning: entry.supportsReasoning,
    description: entry.description
  }));
}

async function fetchGeminiLiveModels(apiKey: string, baseUrl?: string, signal?: AbortSignal): Promise<DiscoveredModelEntry[]> {
  const base = (baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const url = `${base}/models?key=${encodeURIComponent(apiKey)}&pageSize=100`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Gemini models API HTTP ${res.status}`);
  const data = (await res.json()) as {
    models?: Array<{
      name?: string;
      displayName?: string;
      description?: string;
      inputTokenLimit?: number;
      supportedGenerationMethods?: string[];
    }>;
  };
  const list = (data.models ?? [])
    .filter((m) => {
      const id = (m.name || '').replace(/^models\//, '');
      if (!id) return false;
      const methods = m.supportedGenerationMethods ?? [];
      if (methods.length > 0 && !methods.includes('generateContent')) return false;
      return !/(embedding|aqa|imagen|veo|tts|bison|gecko)/i.test(id);
    })
    .map((m): DiscoveredModelEntry => {
      const id = (m.name || '').replace(/^models\//, '');
      return {
        id,
        name: m.displayName ? `${m.displayName} (${id})` : id,
        provider: 'gemini',
        description: m.description,
        contextWindow: m.inputTokenLimit,
        supportsReasoning: /(2\.5|3\.|thinking)/i.test(id)
      };
    });
  list.sort((a, b) => rankModelId(a.id) - rankModelId(b.id) || a.id.localeCompare(b.id));
  return list;
}

async function fetchOpenAiLiveModels(apiKey: string, baseUrl?: string, signal?: AbortSignal): Promise<DiscoveredModelEntry[]> {
  const base = (baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const url = `${base}/models`;
  const headers: Record<string, string> = {};
  if (apiKey.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`;
  const res = await fetch(url, { headers, signal });
  if (!res.ok) throw new Error(`OpenAI/Codex models API HTTP ${res.status}`);
  const data = (await res.json()) as {
    data?: Array<{ id?: string; owned_by?: string }>;
  };
  const list = (data.data ?? [])
    .filter((m) => {
      const id = m.id || '';
      if (!id) return false;
      return !/(embedding|whisper|tts|dall-e|moderation|babbage|davinci|transcribe|realtime|audio|sora|omni-moderation|text-)/i.test(id);
    })
    .map((m): DiscoveredModelEntry => {
      const id = m.id!;
      return {
        id,
        name: id,
        provider: 'openai_codex',
        description: m.owned_by ? `Owner: ${m.owned_by}` : undefined,
        supportsReasoning: /(^o[134]|codex|gpt-5|reasoner|r1)/i.test(id)
      };
    });
  list.sort((a, b) => rankModelId(a.id) - rankModelId(b.id) || a.id.localeCompare(b.id));
  return list;
}

async function fetchClaudeLiveModels(apiKey: string, baseUrl?: string, signal?: AbortSignal): Promise<DiscoveredModelEntry[]> {
  const base = (baseUrl || 'https://api.anthropic.com/v1').replace(/\/+$/, '');
  const url = `${base}/models?limit=100`;
  const res = await fetch(url, {
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    signal
  });
  if (!res.ok) throw new Error(`Claude models API HTTP ${res.status}`);
  const data = (await res.json()) as {
    data?: Array<{ id?: string; display_name?: string; created_at?: string }>;
  };
  const list = (data.data ?? [])
    .filter((m) => Boolean(m.id))
    .map((m): DiscoveredModelEntry => ({
      id: m.id!,
      name: m.display_name ? `${m.display_name} (${m.id})` : m.id!,
      provider: 'claude',
      supportsReasoning: /(claude-4|opus-4|sonnet-4|3-7-sonnet|3\.7)/i.test(m.id!)
    }));
  list.sort((a, b) => rankModelId(a.id) - rankModelId(b.id) || a.id.localeCompare(b.id));
  return list;
}

/**
 * Fetch the live current list of models for API-key providers, Subscription CLIs, and Built-In.
 * Gracefully falls back to curated catalog with an informative warning if offline or no key is set.
 */
export async function fetchProviderModels(req: ModelDiscoveryRequest): Promise<ModelDiscoveryResult> {
  const fetchedAt = new Date().toISOString();
  const provider = req.provider;

  if (provider === 'leanui_builtin') {
    return {
      ok: true,
      provider,
      source: 'builtin',
      fetchedAt,
      models: catalogFallbackModels(provider)
    };
  }

  // API-key providers: query live provider /models endpoint
  if (provider === 'gemini' || provider === 'openai_codex' || provider === 'claude') {
    const apiKey =
      req.apiKey?.trim() ||
      (provider === 'gemini'
        ? process.env.GEMINI_API_KEY
        : provider === 'openai_codex'
          ? process.env.OPENAI_API_KEY
          : process.env.ANTHROPIC_API_KEY) ||
      '';
    const hasCustomLocalBase = Boolean(req.baseUrl && /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(req.baseUrl));

    if (!apiKey && !hasCustomLocalBase) {
      const fallback = catalogFallbackModels(provider, req.forceRefresh);
      return {
        ok: true,
        provider,
        source: 'catalog',
        fetchedAt,
        models: fallback,
        warning: `Set ${provider === 'gemini' ? 'GEMINI_API_KEY' : provider === 'openai_codex' ? 'OPENAI_API_KEY' : 'ANTHROPIC_API_KEY'} (or a local Base URL) to query live provider /models API.`
      };
    }

    try {
      const live =
        provider === 'gemini'
          ? await fetchGeminiLiveModels(apiKey, req.baseUrl, req.signal)
          : provider === 'openai_codex'
            ? await fetchOpenAiLiveModels(apiKey, req.baseUrl, req.signal)
            : await fetchClaudeLiveModels(apiKey, req.baseUrl, req.signal);
      if (live.length > 0) {
        return { ok: true, provider, source: 'live_api', fetchedAt, models: live };
      }
      return {
        ok: true,
        provider,
        source: 'catalog',
        fetchedAt,
        models: catalogFallbackModels(provider, req.forceRefresh),
        warning: 'Provider returned an empty model list; showing current local catalog.'
      };
    } catch (err) {
      return {
        ok: true,
        provider,
        source: 'catalog',
        fetchedAt,
        models: catalogFallbackModels(provider, req.forceRefresh),
        warning: `Live model fetch failed (${err instanceof Error ? err.message : String(err)}); showing local catalog.`
      };
    }
  }

  // Subscription CLIs: probe local CLI binary + live local model catalog/command + auth status
  if (provider === 'claude_code_sub' || provider === 'codex_sub' || provider === 'gemini_cli_sub') {
    const cmd = provider === 'claude_code_sub' ? 'claude' : provider === 'codex_sub' ? 'codex' : 'gemini';
    const probed = probeBinary(cmd);
    const auth = probed.installed ? probeCliAuthStatus(cmd) : {};
    const baseModels = catalogFallbackModels(provider, req.forceRefresh);
    const envKey =
      provider === 'claude_code_sub'
        ? process.env.ANTHROPIC_API_KEY
        : provider === 'codex_sub'
          ? process.env.OPENAI_API_KEY
          : process.env.GEMINI_API_KEY;

    if (envKey) {
      try {
        const live =
          provider === 'claude_code_sub'
            ? await fetchClaudeLiveModels(envKey, undefined, req.signal)
            : provider === 'codex_sub'
              ? await fetchOpenAiLiveModels(envKey, undefined, req.signal)
              : await fetchGeminiLiveModels(envKey, undefined, req.signal);
        const seen = new Set(baseModels.map((m) => m.id));
        const merged = [
          ...baseModels,
          ...live
            .filter((m) => !seen.has(m.id))
            .map((m) => ({ ...m, provider }))
        ];
        return {
          ok: true,
          provider,
          source: 'live_api',
          fetchedAt,
          cliVersion: probed.version,
          models: merged
        };
      } catch {
        // fall through to CLI-detected live local models
      }
    }

    const warning = !probed.installed
      ? `Local '${cmd}' CLI not detected on PATH.`
      : auth.authenticated === false
        ? auth.authStatus
        : undefined;

    return {
      ok: true,
      provider,
      source: probed.installed ? 'cli_detected' : 'catalog',
      fetchedAt,
      cliVersion: probed.version,
      models: baseModels,
      ...(warning ? { warning } : {})
    };
  }

  return {
    ok: true,
    provider,
    source: 'catalog',
    fetchedAt,
    models: catalogFallbackModels(provider, req.forceRefresh)
  };
}
