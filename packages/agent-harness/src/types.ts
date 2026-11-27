import type { LeanUISolution, SpecGraph } from '@leanui/core';

export type AgentProviderId =
  | 'leanui_builtin'
  | 'gemini'
  | 'openai_codex'
  | 'claude'
  | 'claude_code_sub'
  | 'codex_sub'
  | 'gemini_cli_sub'
  | 'acp_local'
  | 'acp_remote';

export type AgentAuthMode = 'none' | 'api_key' | 'subscription' | 'bearer';

/** All supported approval / permission policies across Harness, Subscription CLIs & ACP v1. */
export type AgentPermissionMode =
  | 'full_auto'
  | 'auto'
  | 'ask_destructive'
  | 'ask'
  | 'plan_only'
  | 'read_only';

/** All supported coding agent operating modes (including Full Autonomous & Plan Only). */
export type AgentMode =
  | 'full'
  | 'builder'
  | 'architect'
  | 'plan'
  | 'verifier'
  | 'debug'
  | 'read_only';

/** Unified reasoning / thinking effort levels across Gemini, OpenAI/Codex, Claude, CLIs & ACP v1. */
export type AgentReasoningEffort = 'off' | 'minimal' | 'low' | 'medium' | 'high' | 'max';

export type AgentApprovalDecision = 'allow_once' | 'allow_session' | 'deny';

export interface ProviderModelCatalogEntry {
  provider: AgentProviderId;
  label: string;
  authMode: AgentAuthMode;
  category: 'builtin' | 'api' | 'subscription' | 'acp';
  defaultModel: string;
  models: string[];
  supportsReasoning: boolean;
  defaultReasoning: AgentReasoningEffort;
  description: string;
  envVarHint?: string;
  cliCommand?: string;
}

export interface DetectedCodingAgent {
  id: string;
  name: string;
  provider: AgentProviderId;
  command: string;
  installed: boolean;
  version?: string;
  authenticated?: boolean;
  authStatus?: string;
  acpCapable: boolean;
  authHint: string;
}

export type ModelDiscoverySource = 'live_api' | 'live_acp' | 'cli_detected' | 'builtin' | 'catalog';

export interface DiscoveredModelEntry {
  id: string;
  name: string;
  provider: AgentProviderId;
  description?: string;
  supportsReasoning?: boolean;
  reasoningEfforts?: string[];
  contextWindow?: number;
  isDefault?: boolean;
}

export interface ModelDiscoveryRequest {
  provider: AgentProviderId;
  apiKey?: string;
  baseUrl?: string;
  bearerToken?: string;
  acpCommand?: string;
  acpArgs?: string[];
  acpRemoteUrl?: string;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}

export interface ModelDiscoveryResult {
  ok: boolean;
  provider: AgentProviderId;
  source: ModelDiscoverySource;
  fetchedAt: string;
  models: DiscoveredModelEntry[];
  modes?: AcpModeInfo[];
  configOptions?: AcpConfigOption[];
  cliVersion?: string;
  warning?: string;
}

export type GenUiCardKind =
  | 'live_preview'
  | 'solution_map'
  | 'kpi_dashboard'
  | 'proof_matrix'
  | 'wcag_palette'
  | 'action_checklist'
  | 'diff_summary'
  | 'interactive_form'
  | 'guidelines_browser'
  | 'viewmodel_workbench'
  | 'fsm_simulator'
  | 'control_template_showcase'
  | 'data_explorer'
  | 'code_inspector'
  | 'trace_debugger'
  | 'genui_spec_app';

export interface GenUiCard {
  id: string;
  kind: GenUiCardKind;
  title?: string;
  subtitle?: string;
  [key: string]: unknown;
}

export interface AgentChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export interface AgentContextAttachments {
  includeActiveGraph?: boolean;
  includeDiagnostics?: boolean;
  mentionedModules?: string[];
}

export interface AgentRunConfig {
  provider: AgentProviderId;
  model?: string;
  acpModelId?: string;
  apiKey?: string;
  baseUrl?: string;
  bearerToken?: string;
  acpCommand?: string;
  acpArgs?: string[];
  acpRemoteUrl?: string;
  cwd?: string;
  mode?: AgentMode;
  permissionMode?: AgentPermissionMode;
  reasoningEffort?: AgentReasoningEffort;
  thinkingBudgetTokens?: number;
  maxTurns?: number;
  autoVerify?: boolean;
  autoProveLean?: boolean;
  mcpEndpointUrl?: string;
  mcpStdioScript?: string;
  leanProjectDir?: string;
  history?: AgentChatHistoryItem[];
  contextAttachments?: AgentContextAttachments;
}

export interface AgentPlanStep {
  id: string;
  title: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
}

export interface AgentToolCallRecord {
  id: string;
  name: string;
  args: Record<string, unknown>;
  ok?: boolean;
  output?: unknown;
  durationMs?: number;
}

export type AgentHarnessEvent =
  | {
      type: 'run_started';
      runId: string;
      provider: AgentProviderId;
      model: string;
      mode?: AgentMode;
      permissionMode?: AgentPermissionMode;
      reasoningEffort?: AgentReasoningEffort;
    }
  | { type: 'plan'; steps: AgentPlanStep[] }
  | { type: 'thought'; text: string }
  | { type: 'tool_call'; call: AgentToolCallRecord }
  | { type: 'tool_result'; call: AgentToolCallRecord }
  | { type: 'permission_request'; requestId: string; toolName: string; args: Record<string, unknown>; reason: string }
  | { type: 'message_delta'; text: string }
  | { type: 'genui'; card: GenUiCard }
  | { type: 'workspace_synced'; solutionName: string; activeGraphTitle: string; moduleCount: number; errorCount: number }
  | { type: 'completed'; stopReason: 'end_turn' | 'cancelled' | 'max_turn_requests' | 'error'; summary: string; toolCalls: AgentToolCallRecord[] }
  | { type: 'error'; message: string };

export interface AgentRunResult {
  runId: string;
  provider: AgentProviderId;
  model: string;
  mode: AgentMode;
  permissionMode: AgentPermissionMode;
  reasoningEffort: AgentReasoningEffort;
  stopReason: 'end_turn' | 'cancelled' | 'max_turn_requests' | 'error';
  finalMessage: string;
  plan: AgentPlanStep[];
  toolCalls: AgentToolCallRecord[];
  solutionMutated: boolean;
  graphMutated: boolean;
  updatedSolution?: LeanUISolution;
  updatedGraph?: SpecGraph;
}

/* =========================================================================
 * AGENT CLIENT PROTOCOL (ACP v1) OFFICIAL JSON-RPC 2.0 TYPES
 * ========================================================================= */
export const ACP_PROTOCOL_VERSION = 1;

export interface AcpJsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface AcpJsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export interface AcpMcpServerSpec {
  name: string;
  type?: 'stdio' | 'http' | 'sse';
  command?: string;
  args?: string[];
  env?: Array<{ name: string; value: string }>;
  url?: string;
  headers?: Array<{ name: string; value: string }>;
}

export interface AcpConfigOptionValue {
  value: string;
  name: string;
  description?: string;
}

export interface AcpConfigOption {
  id: string;
  name: string;
  description?: string;
  category?: 'model' | 'mode' | 'thought_level' | 'approval' | 'boolean' | 'other';
  type: 'select';
  currentValue: string;
  options: AcpConfigOptionValue[];
}

export interface AcpModeInfo {
  id: AgentMode;
  name: string;
  description: string;
}

export interface AcpModelInfo {
  modelId: string;
  name: string;
  description: string;
  provider?: AgentProviderId;
  supportsReasoning?: boolean;
}

export interface AcpSessionNewResult {
  sessionId: string;
  modes: {
    currentModeId: AgentMode;
    availableModes: AcpModeInfo[];
  };
  models: {
    currentModelId: string;
    availableModels: AcpModelInfo[];
  };
  configOptions: AcpConfigOption[];
}

export interface AcpInitializeParams {
  protocolVersion: number;
  clientInfo?: { name: string; version?: string };
  clientCapabilities?: {
    fs?: { readTextFile?: boolean; writeTextFile?: boolean };
    terminal?: boolean;
  };
}

export interface AcpInitializeResult {
  protocolVersion: number;
  agentInfo: { name: string; title: string; version: string };
  agentCapabilities: {
    loadSession: boolean;
    promptCapabilities: { embeddedContext: boolean; image: boolean; audio: boolean };
    mcpCapabilities: { http: boolean; sse: boolean };
  };
  authMethods: Array<{
    id: string;
    name: string;
    description: string;
  }>;
}

export interface AcpSessionNewParams {
  cwd: string;
  mcpServers?: AcpMcpServerSpec[];
  provider?: AgentProviderId;
  model?: string;
  apiKey?: string;
  baseUrl?: string;
  mode?: AgentMode;
  permissionMode?: AgentPermissionMode;
  reasoningEffort?: AgentReasoningEffort;
  autoProveLean?: boolean;
  maxTurns?: number;
}

export interface AcpContentBlock {
  type: 'text' | 'resource' | 'resource_link';
  text?: string;
  uri?: string;
  mimeType?: string;
}

export interface AcpSessionPromptParams {
  sessionId: string;
  prompt: AcpContentBlock[] | { content: AcpContentBlock[] };
}

export type AcpSessionUpdatePayload =
  | { sessionUpdate: 'plan'; entries: Array<{ content: string; priority: 'high' | 'medium' | 'low'; status: 'pending' | 'in_progress' | 'completed' }> }
  | { sessionUpdate: 'agent_thought_chunk'; content: { type: 'text'; text: string } }
  | { sessionUpdate: 'agent_message_chunk'; content: { type: 'text'; text: string } }
  | { sessionUpdate: 'current_mode_update'; currentModeId: string }
  | { sessionUpdate: 'config_option_update'; configOptions: AcpConfigOption[] }
  | {
      sessionUpdate: 'tool_call';
      toolCallId: string;
      title: string;
      kind: 'read' | 'edit' | 'execute' | 'think' | 'other';
      status: 'pending' | 'in_progress' | 'completed' | 'failed';
      rawInput?: unknown;
    }
  | {
      sessionUpdate: 'tool_call_update';
      toolCallId: string;
      status: 'in_progress' | 'completed' | 'failed';
      rawOutput?: unknown;
      content?: Array<{ type: 'content'; content: { type: 'text'; text: string } }>;
    };

export interface AcpSessionUpdateNotification {
  jsonrpc: '2.0';
  method: 'session/update';
  params: {
    sessionId: string;
    update: AcpSessionUpdatePayload;
  };
}
