import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import test from 'node:test';
import { LEANUI_MCP_TOOLS, LeanUIMcpServer } from '@leanui/mcp-server';
import {
  ACP_LATEST_PROTOCOL_VERSION,
  ACP_PROTOCOL_VERSION,
  AcpRemoteHttpClient,
  AcpStdioClient,
  AgentHarnessEngine,
  LeanUIAcpAgent,
  PROVIDER_CATALOG,
  detectLocalCodingAgents,
  fetchProviderModels,
  getLiveProviderCatalog,
  startHttpAcpServer
} from '../dist/index.js';

const LEAN_PROJECT_DIR = resolve(import.meta.dirname, '../../../lean');

function startMockHttpServer(handler) {
  return new Promise((resolveSrv) => {
    const srv = createServer((req, res) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        let parsed = null;
        try {
          parsed = body ? JSON.parse(body) : null;
        } catch {
          parsed = null;
        }
        try {
          handler(req, res, parsed);
        } catch (err) {
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
          }
          if (!res.writableEnded) {
            res.end(JSON.stringify({ error: String(err) }));
          }
          throw err;
        }
      });
    });
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      resolveSrv({
        server: srv,
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => srv.close(() => r()))
      });
    });
  });
}

test('Provider catalog & local CLI agent detector report all 9 providers cleanly', () => {
  assert.equal(PROVIDER_CATALOG.length, 9);
  const ids = PROVIDER_CATALOG.map((p) => p.provider);
  for (const expected of [
    'leanui_builtin',
    'gemini',
    'openai_codex',
    'claude',
    'claude_code_sub',
    'codex_sub',
    'gemini_cli_sub',
    'acp_local',
    'acp_remote'
  ]) {
    assert.ok(ids.includes(expected), `Missing provider ${expected}`);
  }

  const detected = detectLocalCodingAgents();
  assert.equal(detected.length, 5);
  assert.ok(detected.some((d) => d.command === 'claude'));
  assert.ok(detected.some((d) => d.command === 'codex'));
  assert.ok(detected.some((d) => d.command === 'gemini'));
});

test('AgentHarnessEngine built-in architect creates Solution, ControlTemplate & verifies + honors read_only and ask permission gates', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });
  const engine = new AgentHarnessEngine(mcp);

  // 1. Auto-approve build run
  const events = [];
  const res = await engine.run(
    'Create a new mvvm_app solution named HarnessBuiltApp and add a control template',
    { provider: 'leanui_builtin', mode: 'builder', permissionMode: 'auto', autoVerify: true },
    { onEvent: (e) => events.push(e) }
  );
  assert.equal(res.stopReason, 'end_turn');
  assert.equal(res.solutionMutated, true);
  assert.equal(mcp.getSolution().name, 'HarnessBuiltApp');
  assert.ok(events.some((e) => e.type === 'plan'));
  assert.ok(events.some((e) => e.type === 'tool_call'));
  assert.ok(events.some((e) => e.type === 'workspace_synced'));

  // 2. Read-only mode blocks mutating tools safely
  const roRes = await engine.run(
    'Create a new saas_suite solution named ShouldNotMutate',
    { provider: 'leanui_builtin', mode: 'read_only', permissionMode: 'read_only' }
  );
  assert.equal(roRes.stopReason, 'end_turn');
  assert.equal(mcp.getSolution().name, 'HarnessBuiltApp', 'Read-only policy must prevent solution mutation');

  // 3. Interactive `ask` permission gate denies mutation when callback returns false
  let askedTools = [];
  await engine.run(
    'Create a new saas_suite solution named DeniedApp',
    { provider: 'leanui_builtin', mode: 'builder', permissionMode: 'ask' },
    {
      onPermissionRequest: async (req) => {
        askedTools.push(req.toolName);
        return false;
      }
    }
  );
  assert.ok(askedTools.length >= 1, 'Ask mode must invoke onPermissionRequest for mutating tools');
  assert.equal(mcp.getSolution().name, 'HarnessBuiltApp', 'Denied tool must not mutate Solution');
});

test('Token/API-Key Multi-Turn Tool Calling: Gemini API, OpenAI/Codex API & Anthropic Claude API adapters', async () => {
  const expectedMcpTools = LEANUI_MCP_TOOLS.length;
  assert.ok(expectedMcpTools >= 150, `Expected >= 150 MCP tools, got ${expectedMcpTools}`);

  // 1. Gemini API mock server (Turn 1: functionCall -> Turn 2: final text)
  let geminiCalls = 0;
  const geminiMock = await startMockHttpServer((req, res, body) => {
    geminiCalls++;
    assert.ok(req.url.includes(':generateContent'));
    assert.equal(body.tools?.[0]?.functionDeclarations?.length, expectedMcpTools, `Gemini must receive all ${expectedMcpTools} MCP tools`);
    res.setHeader('Content-Type', 'application/json');
    if (geminiCalls === 1) {
      res.end(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    functionCall: {
                      name: 'scaffold_solution',
                      args: { action: 'create_solution', templateId: 'mvvm_app', name: 'GeminiApiApp' }
                    }
                  }
                ]
              }
            }
          ]
        })
      );
    } else {
      res.end(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'Created and verified GeminiApiApp.' }] } }]
        })
      );
    }
  });

  // 2. OpenAI / Codex API mock server
  let openaiCalls = 0;
  const openaiMock = await startMockHttpServer((req, res, body) => {
    openaiCalls++;
    assert.equal(req.url, '/chat/completions');
    assert.equal(req.headers.authorization, 'Bearer test-openai-key');
    assert.equal(body.tools?.length, expectedMcpTools, `OpenAI/Codex must receive all ${expectedMcpTools} MCP tools`);
    res.setHeader('Content-Type', 'application/json');
    if (openaiCalls === 1) {
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                role: 'assistant',
                content: null,
                tool_calls: [
                  {
                    id: 'call_codex_1',
                    type: 'function',
                    function: {
                      name: 'scaffold_solution',
                      arguments: JSON.stringify({ action: 'create_solution', templateId: 'mvvm_app', name: 'CodexApiApp' })
                    }
                  }
                ]
              }
            }
          ]
        })
      );
    } else {
      res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'Created CodexApiApp cleanly.' } }] }));
    }
  });

  // 3. Anthropic Claude API mock server
  let claudeCalls = 0;
  const claudeMock = await startMockHttpServer((req, res, body) => {
    claudeCalls++;
    assert.equal(req.url, '/messages');
    assert.equal(req.headers['x-api-key'], 'test-claude-key');
    assert.equal(body.tools?.length, expectedMcpTools, `Claude must receive all ${expectedMcpTools} MCP tools`);
    res.setHeader('Content-Type', 'application/json');
    if (claudeCalls === 1) {
      res.end(
        JSON.stringify({
          content: [
            {
              type: 'tool_use',
              id: 'toolu_claude_1',
              name: 'scaffold_solution',
              input: { action: 'create_solution', templateId: 'mvvm_app', name: 'ClaudeApiApp' }
            }
          ]
        })
      );
    } else {
      res.end(JSON.stringify({ content: [{ type: 'text', text: 'Created ClaudeApiApp cleanly.' }] }));
    }
  });

  try {
    const mcpGem = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });
    const gemRes = await new AgentHarnessEngine(mcpGem).run('Build GeminiApiApp', {
      provider: 'gemini',
      model: 'gemini-2.5-pro',
      apiKey: 'test-gemini-key',
      baseUrl: geminiMock.baseUrl
    });
    assert.equal(gemRes.stopReason, 'end_turn');
    assert.equal(mcpGem.getSolution().name, 'GeminiApiApp');
    assert.equal(geminiCalls, 2);

    const mcpOai = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });
    const oaiRes = await new AgentHarnessEngine(mcpOai).run('Build CodexApiApp', {
      provider: 'openai_codex',
      model: 'gpt-5-codex',
      apiKey: 'test-openai-key',
      baseUrl: openaiMock.baseUrl
    });
    assert.equal(oaiRes.stopReason, 'end_turn');
    assert.equal(mcpOai.getSolution().name, 'CodexApiApp');
    assert.equal(openaiCalls, 2);

    const mcpCla = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });
    const claRes = await new AgentHarnessEngine(mcpCla).run('Build ClaudeApiApp', {
      provider: 'claude',
      model: 'claude-sonnet-4-5',
      apiKey: 'test-claude-key',
      baseUrl: claudeMock.baseUrl
    });
    assert.equal(claRes.stopReason, 'end_turn');
    assert.equal(mcpCla.getSolution().name, 'ClaudeApiApp');
    assert.equal(claudeCalls, 2);
  } finally {
    await Promise.all([geminiMock.close(), openaiMock.close(), claudeMock.close()]);
  }
});

test('ACP v1 Local STDIO Server & AcpStdioClient full handshake, session/new & streaming session/prompt', async () => {
  const acpStdioBin = resolve(import.meta.dirname, '../dist/acp-stdio.js');
  const updates = [];
  const client = new AcpStdioClient({ onUpdate: (u) => updates.push(u) });

  try {
    client.start(process.execPath, [acpStdioBin, '--lean-project', LEAN_PROJECT_DIR], { cwd: process.cwd() });
    const init = await client.initialize();
    assert.equal(init.protocolVersion, ACP_PROTOCOL_VERSION);
    assert.equal(init.agentInfo.name, '@leanui/acp-agent');

    const sess = await client.newSession(process.cwd(), []);
    assert.ok(sess.sessionId.startsWith('acp_sess_'));
    assert.ok(sess.modes.availableModes.length >= 3);

    await client.request('session/set_mode', { sessionId: sess.sessionId, modeId: 'builder' });
    const promptRes = await client.prompt(
      sess.sessionId,
      'Create a new mvvm_app solution named AcpStdioApp and verify'
    );
    assert.equal(promptRes.stopReason, 'end_turn');
    assert.ok(updates.some((u) => u.params?.update?.sessionUpdate === 'plan'));
    assert.ok(updates.some((u) => u.params?.update?.sessionUpdate === 'tool_call'));
    assert.ok(updates.some((u) => u.params?.update?.sessionUpdate === 'agent_message_chunk'));
  } finally {
    client.close();
  }
});

test('ACP v1 Remote HTTP Server + Bearer Auth + AcpRemoteHttpClient + SSE /agent/run', async () => {
  const secret = 'leanui-acp-test-secret';
  const server = startHttpAcpServer(0, {
    leanProjectDir: LEAN_PROJECT_DIR,
    remoteBearerToken: secret
  });
  await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
  const port = server.address().port;
  const acpUrl = `http://127.0.0.1:${port}/acp`;
  const agentUrl = `http://127.0.0.1:${port}/agent`;

  try {
    // 1. Unauthorized remote ACP call must return HTTP 401
    const unauth = await fetch(acpUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: 1 } })
    });
    assert.equal(unauth.status, 401);

    // 2. Authorized AcpRemoteHttpClient round-trip
    const updates = [];
    const client = new AcpRemoteHttpClient(acpUrl, {
      bearerToken: secret,
      callbacks: { onUpdate: (u) => updates.push(u) }
    });
    const init = await client.initialize();
    assert.equal(init.protocolVersion, ACP_PROTOCOL_VERSION);

    const sess = await client.newSession(process.cwd(), []);
    const turn = await client.prompt(sess.sessionId, 'Inspect the active solution overview and verify');
    assert.equal(turn.stopReason, 'end_turn');

    // 3. GET /agent/info reports all MCP tools (>= 150), 9 providers, 5 detected local agents
    const infoRes = await fetch(`${agentUrl}/info`);
    assert.equal(infoRes.status, 200);
    const info = await infoRes.json();
    assert.equal(info.acpProtocolVersion, ACP_PROTOCOL_VERSION);
    assert.ok(info.mcpToolCount >= 150, `Expected >= 150 MCP tools, got ${info.mcpToolCount}`);
    assert.equal(info.providers.length, 9);
    assert.equal(info.detectedAgents.length, 5);

    // 4. POST /agent/run streams SSE events cleanly
    const sseRes = await fetch(`${agentUrl}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Inspect the active solution overview and verify',
        config: { provider: 'leanui_builtin', mode: 'verifier' }
      })
    });
    assert.equal(sseRes.status, 200);
    const sseText = await sseRes.text();
    assert.ok(sseText.includes('"type":"run_started"'));
    assert.ok(sseText.includes('"type":"completed"'));
  } finally {
    await new Promise((r) => server.close(() => r()));
  }
});

test('LeanUIAcpAgent in-process session/load & session/set_model', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });
  const agent = new LeanUIAcpAgent({ mcpServer: mcp });
  const init = await agent.handleRequest({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: 1 } });
  assert.equal(init.result.protocolVersion, 1);

  const created = await agent.handleRequest({ jsonrpc: '2.0', id: 2, method: 'session/new', params: { cwd: process.cwd() } });
  const sid = created.result.sessionId;

  const setModel = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'session/set_model',
    params: { sessionId: sid, modelId: 'gemini:gemini-2.5-pro' }
  });
  assert.equal(setModel.result.currentModelId, 'gemini:gemini-2.5-pro');

  const loaded = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'session/load',
    params: { sessionId: sid }
  });
  assert.equal(loaded.result.sessionId, sid);
});

test('ACP v1 full model catalog, reasoning_effort, all 7 modes (including full) & all 6 approval policies over STDIO & HTTP', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });
  const agent = new LeanUIAcpAgent({ mcpServer: mcp });

  // 1. session/new exposes all 7 modes, full model catalog (20+ models) & 6 configOptions
  const created = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 1,
    method: 'session/new',
    params: { cwd: process.cwd() }
  });
  const sid = created.result.sessionId;
  assert.equal(created.result.modes.availableModes.length, 7);
  assert.ok(created.result.modes.availableModes.some((m) => m.id === 'full'));
  assert.ok(created.result.modes.availableModes.some((m) => m.id === 'plan'));
  assert.ok(created.result.models.availableModels.length >= 20);
  const cfgIds = created.result.configOptions.map((c) => c.id);
  for (const reqId of ['model', 'mode', 'reasoning_effort', 'approval_policy', 'auto_prove_lean', 'max_turns']) {
    assert.ok(cfgIds.includes(reqId), `Missing ACP configOption '${reqId}'`);
  }

  // 2. Switch to 'full' mode -> auto-sets approval_policy to 'full_auto'
  const setFull = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'session/set_mode',
    params: { sessionId: sid, modeId: 'full' }
  });
  assert.equal(setFull.result.currentModeId, 'full');
  assert.equal(setFull.result.permissionMode, 'full_auto');

  // 3. Configure reasoning_effort='high', approval_policy='ask_destructive', model='openai_codex:gpt-5-codex'
  const setReason = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'session/set_config_option',
    params: { sessionId: sid, configId: 'reasoning_effort', value: 'high' }
  });
  assert.equal(
    setReason.result.configOptions.find((c) => c.id === 'reasoning_effort').currentValue,
    'high'
  );

  const setApproval = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'session/set_config_option',
    params: { sessionId: sid, configId: 'approval_policy', value: 'ask_destructive' }
  });
  assert.equal(
    setApproval.result.configOptions.find((c) => c.id === 'approval_policy').currentValue,
    'ask_destructive'
  );

  const setModel = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'session/set_model',
    params: { sessionId: sid, modelId: 'openai_codex:gpt-5-codex' }
  });
  assert.equal(setModel.result.currentModelId, 'openai_codex:gpt-5-codex');

  // 4. Verify Harness approval policies: plan_only blocks writes, full_auto & allow_session permit writes
  const engine = new AgentHarnessEngine(mcp);
  await engine.run('Create a new mvvm_app solution named PlanBlockedApp', {
    provider: 'leanui_builtin',
    mode: 'plan',
    permissionMode: 'plan_only',
    reasoningEffort: 'max'
  });
  assert.notEqual(mcp.getSolution().name, 'PlanBlockedApp', 'plan_only must block mutating writes');

  let askCount = 0;
  await engine.run(
    'Create a new mvvm_app solution named SessionAllowedApp and add a control template',
    { provider: 'leanui_builtin', mode: 'builder', permissionMode: 'ask', reasoningEffort: 'high' },
    {
      onPermissionRequest: async () => {
        askCount++;
        return 'allow_session';
      }
    }
  );
  assert.equal(askCount, 1, 'allow_session must approve all subsequent mutating tools in the same run');
  assert.equal(mcp.getSolution().name, 'SessionAllowedApp');

  // 5. Verify reasoning parameters on wire for Gemini, OpenAI/Codex & Claude
  let sawGeminiThinking = false;
  let sawOpenAiEffort = false;
  let sawClaudeThinking = false;

  const mockSrv = await startMockHttpServer((req, res, body) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.includes(':generateContent')) {
      if (body.generationConfig?.thinkingConfig?.thinkingBudget === 16384) sawGeminiThinking = true;
      res.end(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ thought: true, text: 'Gemini reasoning' }, { text: 'Gemini done.' }] } }
          ]
        })
      );
    } else if (req.url === '/chat/completions') {
      if (body.reasoning_effort === 'high') sawOpenAiEffort = true;
      res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'OpenAI done.' } }] }));
    } else if (req.url === '/messages') {
      if (body.thinking?.type === 'enabled' && body.thinking?.budget_tokens === 16384) sawClaudeThinking = true;
      res.end(
        JSON.stringify({
          content: [{ type: 'thinking', thinking: 'Claude reasoning' }, { type: 'text', text: 'Claude done.' }]
        })
      );
    }
  });

  try {
    const gemThoughts = [];
    await engine.run(
      'Check architecture',
      { provider: 'gemini', model: 'gemini-2.5-pro', apiKey: 'k', baseUrl: mockSrv.baseUrl, reasoningEffort: 'high' },
      { onEvent: (e) => { if (e.type === 'thought') gemThoughts.push(e.text); } }
    );
    await engine.run('Check architecture', {
      provider: 'openai_codex',
      model: 'gpt-5-codex',
      apiKey: 'k',
      baseUrl: mockSrv.baseUrl,
      reasoningEffort: 'high'
    });
    const claudeThoughts = [];
    await engine.run(
      'Check architecture',
      { provider: 'claude', model: 'claude-sonnet-4-5', apiKey: 'k', baseUrl: mockSrv.baseUrl, reasoningEffort: 'high' },
      { onEvent: (e) => { if (e.type === 'thought') claudeThoughts.push(e.text); } }
    );
    assert.equal(sawGeminiThinking, true, 'Gemini must receive thinkingConfig.thinkingBudget');
    assert.equal(sawOpenAiEffort, true, 'OpenAI/Codex must receive reasoning_effort');
    assert.equal(sawClaudeThinking, true, 'Claude must receive thinking.budget_tokens');
    assert.deepEqual(gemThoughts, ['Gemini reasoning']);
    assert.deepEqual(claudeThoughts, ['Claude reasoning']);
  } finally {
    await mockSrv.close();
  }
});

test('Live model discovery (POST /agent/models & fetchProviderModels) works across Gemini, OpenAI/Codex, Claude, Built-In & ACP v1', async () => {
  // 1. Mock live /models endpoints for Gemini, OpenAI/Codex & Claude
  const mockModelsSrv = await startMockHttpServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.startsWith('/models?key=')) {
      res.end(
        JSON.stringify({
          models: [
            { name: 'models/gemini-3-pro-preview', displayName: 'Gemini 3 Pro Preview', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-2.5-pro', displayName: 'Gemini 2.5 Pro', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/text-embedding-004', displayName: 'Embedding', supportedGenerationMethods: ['embedContent'] }
          ]
        })
      );
    } else if (req.url === '/models' && req.headers.authorization === 'Bearer test-oai') {
      res.end(
        JSON.stringify({
          data: [
            { id: 'gpt-5-codex', owned_by: 'openai' },
            { id: 'o4-mini', owned_by: 'openai' },
            { id: 'text-embedding-3-large', owned_by: 'openai' }
          ]
        })
      );
    } else if (req.url.startsWith('/models?limit=') && req.headers['x-api-key'] === 'test-claude') {
      res.end(
        JSON.stringify({
          data: [
            { id: 'claude-opus-4-1', display_name: 'Claude Opus 4.1' },
            { id: 'claude-sonnet-4-5', display_name: 'Claude Sonnet 4.5' }
          ]
        })
      );
    } else {
      res.statusCode = 404;
      res.end('{}');
    }
  });

  const acpSrv = startHttpAcpServer(0, { leanProjectDir: LEAN_PROJECT_DIR });
  await new Promise((r) => (acpSrv.listening ? r() : acpSrv.once('listening', r)));
  const port = acpSrv.address().port;

  try {
    const gem = await fetchProviderModels({ provider: 'gemini', apiKey: 'test-gem', baseUrl: mockModelsSrv.baseUrl });
    assert.equal(gem.source, 'live_api');
    assert.equal(gem.models.length, 2, 'Should filter out embedding models');
    assert.equal(gem.models[0].id, 'gemini-3-pro-preview');

    const oai = await fetchProviderModels({ provider: 'openai_codex', apiKey: 'test-oai', baseUrl: mockModelsSrv.baseUrl });
    assert.equal(oai.source, 'live_api');
    assert.equal(oai.models.length, 2, 'Should filter out embedding models');
    assert.equal(oai.models[0].id, 'gpt-5-codex');

    const cla = await fetchProviderModels({ provider: 'claude', apiKey: 'test-claude', baseUrl: mockModelsSrv.baseUrl });
    assert.equal(cla.source, 'live_api');
    assert.equal(cla.models.length, 2);
    assert.equal(cla.models[0].id, 'claude-opus-4-1');

    // 2. Live ACP model discovery via POST /agent/models (both remote_http & local_stdio)
    const acpRemoteRes = await fetch(`http://127.0.0.1:${port}/agent/models`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'acp_remote', acpRemoteUrl: `http://127.0.0.1:${port}/acp` })
    });
    assert.equal(acpRemoteRes.status, 200);
    const acpRemoteData = await acpRemoteRes.json();
    assert.equal(acpRemoteData.source, 'live_acp');
    assert.ok(acpRemoteData.models.length >= 20);
    assert.equal(acpRemoteData.modes.length, 7);

    const acpLocalRes = await fetch(`http://127.0.0.1:${port}/agent/models`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'acp_local' })
    });
    assert.equal(acpLocalRes.status, 200);
    const acpLocalData = await acpLocalRes.json();
    assert.equal(acpLocalData.source, 'live_acp');
    assert.ok(acpLocalData.models.length >= 20);

    // 3. Local CLI live provider catalog hydration (codex, claude, gemini)
    const liveCat = getLiveProviderCatalog();
    assert.equal(liveCat.length, 9);
    for (const pid of ['codex_sub', 'claude_code_sub', 'gemini_cli_sub']) {
      const p = liveCat.find((x) => x.provider === pid);
      assert.ok(p && p.models.length >= 3, `Expected current models for ${pid}`);
    }
  } finally {
    await mockModelsSrv.close();
    await new Promise((r) => acpSrv.close(() => r()));
  }
});

test('AgentHarness emits interactive GenUI cards (live_preview, solution_map, proof_matrix, interactive_form) & serves GET /agent/guidelines', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });
  const engine = new AgentHarnessEngine(mcp);

  // 1. Build View + ViewModel emits live_preview + kpi_dashboard + action_checklist GenUI cards
  const viewEvents = [];
  const viewRes = await engine.run(
    'Build a new ViewModel and View dashboard named TelemetryPanel',
    { provider: 'leanui_builtin', mode: 'full', permissionMode: 'full_auto' },
    { onEvent: (e) => viewEvents.push(e) }
  );
  assert.equal(viewRes.stopReason, 'end_turn');
  const genuiCards = viewEvents.filter((e) => e.type === 'genui').map((e) => e.card);
  assert.ok(genuiCards.some((c) => c.kind === 'live_preview' && typeof c.html === 'string' && c.html.includes('<!DOCTYPE html>')));
  assert.ok(genuiCards.some((c) => c.kind === 'action_checklist'));

  // 2. Wizard prompt emits interactive_form GenUI card
  const wizEvents = [];
  await engine.run(
    'Open the interactive form wizard to configure app',
    { provider: 'leanui_builtin', mode: 'builder', permissionMode: 'auto' },
    { onEvent: (e) => wizEvents.push(e) }
  );
  assert.ok(wizEvents.some((e) => e.type === 'genui' && e.card.kind === 'interactive_form'));

  // 3. Organize prompt invokes organize_solution and emits solution_map GenUI card
  const orgEvents = [];
  await engine.run(
    'Organize my solution folders and clean up projects',
    { provider: 'leanui_builtin', mode: 'builder', permissionMode: 'auto' },
    { onEvent: (e) => orgEvents.push(e) }
  );
  assert.ok(orgEvents.some((e) => e.type === 'genui' && e.card.kind === 'solution_map'));

    // 4. GET /agent/guidelines endpoint serves all architecture sections (>= 10)
  const srv = startHttpAcpServer(0, { leanProjectDir: LEAN_PROJECT_DIR });
  await new Promise((r) => (srv.listening ? r() : srv.once('listening', r)));
  const port = srv.address().port;
  try {
    const gRes = await fetch(`http://127.0.0.1:${port}/agent/guidelines?topic=all`);
    assert.equal(gRes.status, 200);
    const gJson = await gRes.json();
    assert.ok(gJson.sections.length >= 10, `Expected >= 10 guideline sections, got ${gJson.sections.length}`);
    assert.ok(gJson.markdown.includes('Multi-Project Solution Structure'));
  } finally {
    await new Promise((r) => srv.close(() => r()));
  }
});

test('ACP Latest (v2) protocol negotiation, session/list, fork, resume, load replay, close, boolean config & usage/cursor updates', async () => {
  const mcp = new LeanUIMcpServer({ leanProjectDir: LEAN_PROJECT_DIR });
  const notifications = [];
  const agent = new LeanUIAcpAgent({
    mcpServer: mcp,
    onNotification: (n) => notifications.push(n)
  });

  // 1. Negotiate ACP v2 Latest
  const init = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: ACP_LATEST_PROTOCOL_VERSION }
  });
  assert.equal(init.result.protocolVersion, 2);
  assert.deepEqual(init.result.supportedProtocolVersions, [1, 2]);
  assert.ok(init.result.agentCapabilities.sessionCapabilities.list);
  assert.ok(init.result.agentCapabilities.sessionCapabilities.fork);
  assert.ok(init.result.agentCapabilities.sessionCapabilities.resume);
  assert.ok(init.result.agentCapabilities.sessionCapabilities.close);
  assert.equal(init.result.agentCapabilities.sessionCapabilities.configOptions.boolean, true);
  assert.equal(init.result.agentCapabilities.promptCapabilities.image, true);

  // 2. session/new emits available_commands_update + session_info_update & exposes native boolean configOption
  const created = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'session/new',
    params: { cwd: '/tmp/leanui-v2-test' }
  });
  const sid1 = created.result.sessionId;
  assert.equal(created.result.protocolVersion, 2);
  assert.ok(created.result.availableCommands.length >= 10);
  const boolOpt = created.result.configOptions.find((c) => c.id === 'auto_prove_lean');
  assert.equal(boolOpt.type, 'boolean');
  assert.equal(boolOpt.currentValue, false);
  assert.ok(notifications.some((n) => n.params.update.sessionUpdate === 'available_commands_update'));
  assert.ok(notifications.some((n) => n.params.update.sessionUpdate === 'session_info_update'));

  // 3. Mutate native boolean configOption with boolean true
  const setBool = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'session/set_config_option',
    params: { sessionId: sid1, configId: 'auto_prove_lean', value: true }
  });
  assert.equal(setBool.result.value, true);
  assert.equal(setBool.result.configOptions.find((c) => c.id === 'auto_prove_lean').currentValue, true);
  // Turn back off so prompt doesn't invoke slow Lean build
  await agent.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'session/set_config_option',
    params: { sessionId: sid1, configId: 'auto_prove_lean', value: false }
  });

  // 4. Multi-block prompt emits usage_update, cursor_update, session_info_update & auto-title
  const promptRes = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'session/prompt',
    params: {
      sessionId: sid1,
      prompt: [
        { type: 'text', text: 'Inspect the active solution overview and verify' },
        { type: 'resource', resource: { uri: 'leanui://solution/overview', text: 'Context check' } }
      ]
    }
  });
  assert.equal(promptRes.result.stopReason, 'end_turn');
  assert.equal(promptRes.result.cursor, 1);
  assert.ok(promptRes.result.usage.used > 0);
  assert.ok(promptRes.result.usage.size >= 128000);
  assert.ok(promptRes.result.updates.some((u) => u.params.update.sessionUpdate === 'usage_update'));
  assert.ok(promptRes.result.updates.some((u) => u.params.update.sessionUpdate === 'cursor_update' && u.params.update.cursor === 1));

  // 5. session/fork clones history & metadata into an independent session
  const forked = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 6,
    method: 'session/fork',
    params: { sessionId: sid1, title: 'Experimental Branch' }
  });
  const sid2 = forked.result.sessionId;
  assert.notEqual(sid2, sid1);
  assert.equal(forked.result.forkedFrom, sid1);
  assert.equal(forked.result.title, 'Experimental Branch');
  assert.equal(forked.result.historyCount, 2);

  // 6. session/list supports cwd filter & pagination
  const listedPage1 = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 7,
    method: 'session/list',
    params: { cwd: '/tmp/leanui-v2-test', limit: 1 }
  });
  assert.equal(listedPage1.result.sessions.length, 1);
  assert.equal(listedPage1.result.nextCursor, '1');
  const listedPage2 = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 8,
    method: 'session/list',
    params: { cwd: '/tmp/leanui-v2-test', limit: 1, cursor: listedPage1.result.nextCursor }
  });
  assert.equal(listedPage2.result.sessions.length, 1);
  assert.equal(listedPage2.result.nextCursor, undefined);

  // 7. session/resume reconnects without replaying message chunks; session/load replays user & agent chunks
  const resumed = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 9,
    method: 'session/resume',
    params: { sessionId: sid2 }
  });
  assert.equal(resumed.result.sessionId, sid2);
  assert.equal(resumed.result.historyCount, 2);
  assert.ok(!resumed.result.updates.some((u) => u.params.update.sessionUpdate === 'user_message_chunk'));

  const loaded = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 10,
    method: 'session/load',
    params: { sessionId: sid1 }
  });
  assert.ok(loaded.result.updates.some((u) => u.params.update.sessionUpdate === 'user_message_chunk'));
  assert.ok(loaded.result.updates.some((u) => u.params.update.sessionUpdate === 'agent_message_chunk'));

  // 8. session/close deletes session cleanly
  const closed = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 11,
    method: 'session/close',
    params: { sessionId: sid2 }
  });
  assert.equal(closed.result.closed, true);
  const missing = await agent.handleRequest({
    jsonrpc: '2.0',
    id: 12,
    method: 'session/resume',
    params: { sessionId: sid2 }
  });
  assert.equal(missing.error.code, -32002);
});

test('ACP Latest (v2) bidirectional STDIO session/request_permission + Streamable HTTP SSE + /agent/acp-session', async () => {
  // 1. Bidirectional STDIO permission request & session lifecycle over real subprocess
  const acpStdioBin = resolve(import.meta.dirname, '../dist/acp-stdio.js');
  const permPrompts = [];
  const stdioUpdates = [];
  const stdioClient = new AcpStdioClient({
    onUpdate: (u) => stdioUpdates.push(u),
    onPermissionRequest: async (params) => {
      permPrompts.push(params);
      return 'cancelled';
    }
  });
  try {
    stdioClient.start(process.execPath, [acpStdioBin, '--lean-project', LEAN_PROJECT_DIR], { cwd: process.cwd() });
    const init = await stdioClient.initialize(ACP_LATEST_PROTOCOL_VERSION);
    assert.equal(init.protocolVersion, 2);
    const s1 = await stdioClient.newSession(process.cwd(), [], { permissionMode: 'ask' });
    await stdioClient.prompt(s1.sessionId, 'Create a new mvvm_app solution named StdioPermDeniedApp');
    assert.ok(permPrompts.length >= 1, 'STDIO ACP server must send bidirectional session/request_permission when approval=ask');
    assert.ok(stdioUpdates.some((u) => u.params?.update?.sessionUpdate === 'cursor_update'));

    const forked = await stdioClient.forkSession(s1.sessionId, { title: 'STDIO Fork' });
    assert.equal(forked.forkedFrom, s1.sessionId);
    const listed = await stdioClient.listSessions();
    assert.equal(listed.sessions.length, 2);
    const closed = await stdioClient.closeSession(forked.sessionId);
    assert.equal(closed.closed, true);
  } finally {
    stdioClient.close();
  }

  // 2. Remote ACP v2 Streamable HTTP SSE (`Accept: text/event-stream`) + `/agent/acp-session`
  const srv = startHttpAcpServer(0, { leanProjectDir: LEAN_PROJECT_DIR });
  await new Promise((r) => (srv.listening ? r() : srv.once('listening', r)));
  const port = srv.address().port;
  const acpUrl = `http://127.0.0.1:${port}/acp`;
  const agentUrl = `http://127.0.0.1:${port}/agent`;

  try {
    const streamedUpdates = [];
    const httpClient = new AcpRemoteHttpClient(acpUrl, {
      stream: true,
      callbacks: { onUpdate: (u) => streamedUpdates.push(u) }
    });
    const init = await httpClient.initialize({ protocolVersion: ACP_LATEST_PROTOCOL_VERSION });
    assert.equal(init.protocolVersion, 2);
    const sess = await httpClient.newSession(process.cwd(), [], { protocolVersion: 2 });
    const turn = await httpClient.prompt(sess.sessionId, 'Inspect the active solution overview and verify', { stream: true });
    assert.equal(turn.stopReason, 'end_turn');
    assert.equal(turn.cursor, 1);
    assert.ok(streamedUpdates.some((u) => u.params?.update?.sessionUpdate === 'usage_update'));
    assert.ok(streamedUpdates.some((u) => u.params?.update?.sessionUpdate === 'cursor_update'));

    // Exercise Studio's `/agent/acp-session` lifecycle endpoint
    const forkResp = await fetch(`${agentUrl}/acp-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'fork', sessionId: sess.sessionId, title: 'Studio Forked Session' })
    });
    assert.equal(forkResp.status, 200);
    const forkJson = await forkResp.json();
    assert.equal(forkJson.ok, true);
    assert.equal(forkJson.result.forkedFrom, sess.sessionId);
    assert.ok(forkJson.sessions.length >= 2);

    const closeResp = await fetch(`${agentUrl}/acp-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'close', sessionId: forkJson.result.sessionId })
    });
    assert.equal(closeResp.status, 200);
    const closeJson = await closeResp.json();
    assert.equal(closeJson.ok, true);
    assert.equal(closeJson.result.closed, true);
  } finally {
    await new Promise((r) => srv.close(() => r()));
  }
});
