import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IDE_PROJECT_ARCHIVE_FORMAT_ID,
  IDE_STATE_FORMAT_ID,
  IDE_STATE_SCHEMA_VERSION,
  IdeStateRegistry,
  createDefaultSolution,
  createIdeProjectArchive,
  createIdeWorkProject,
  deserializeRecordMap,
  deserializeStringSet,
  parseIdeProjectArchive,
  serializeIdeStateEnvelope,
  serializeRecordMap,
  serializeStringSet
} from '../dist/index.js';

function createMockIdeContext() {
  return {
    solution: createDefaultSolution(),
    stageMode: 'graph',
    zoom: 1.0,
    runtimeStep: 0,
    runtimeValues: { count: 0 },
    breakpoints: new Set(['n_act_1']),
    watches: new Map([['w1', 'count > 0']]),
    dockPreset: 'ide',
    theme: 'dark',
    restoreLog: []
  };
}

function createMockRegistry() {
  const reg = new IdeStateRegistry();

  reg.registerSlice({
    id: 'solution',
    label: 'Solution & Modules',
    category: 'solution',
    version: 1,
    restoreOrder: 10,
    defaultData: () => ({ solution: createDefaultSolution(), solutionClosed: false }),
    capture: (ctx) => ({ solution: ctx.solution, solutionClosed: false }),
    restore: (data, ctx) => {
      ctx.solution = data.solution;
      ctx.restoreLog.push('solution');
    }
  });

  reg.registerSlice({
    id: 'workspace',
    label: 'Workspace View',
    category: 'layout',
    version: 2, // v2 tests independent per-slice migration from v1!
    restoreOrder: 20,
    defaultData: () => ({ centerStageMode: 'graph', zoom: 1.0 }),
    capture: (ctx) => ({ centerStageMode: ctx.stageMode, zoom: ctx.zoom }),
    migrate: (raw, fromVer) => {
      if (fromVer === 1 && raw && typeof raw === 'object') {
        // v1 used legacy `stage` key instead of `centerStageMode`
        return {
          centerStageMode: raw.stage === 'legacy_3d' ? 'orbit3d' : raw.stage || 'graph',
          zoom: typeof raw.zoom === 'number' ? raw.zoom : 1.0
        };
      }
      return raw;
    },
    sanitize: (raw) => {
      const valid = ['graph', 'design', 'code', 'spatial_canvas', 'orbit3d', 'testing'];
      const mode = valid.includes(raw?.centerStageMode) ? raw.centerStageMode : 'graph';
      const zoom = typeof raw?.zoom === 'number' ? Math.max(0.1, Math.min(2.5, raw.zoom)) : 1.0;
      return { centerStageMode: mode, zoom };
    },
    restore: (data, ctx) => {
      ctx.stageMode = data.centerStageMode;
      ctx.zoom = data.zoom;
      ctx.restoreLog.push('workspace');
    },
    summarizeDiff: (a, b) => {
      const out = [];
      if (a.centerStageMode !== b.centerStageMode) out.push(`Stage: ${a.centerStageMode} -> ${b.centerStageMode}`);
      if (a.zoom !== b.zoom) out.push(`Zoom: ${a.zoom} -> ${b.zoom}`);
      return out;
    }
  });

  reg.registerSlice({
    id: 'runtime',
    label: 'Running Simulation',
    category: 'runtime',
    version: 1,
    restoreOrder: 30,
    defaultData: () => ({ runtimeStep: 0, runtimeValues: {}, breakpoints: [], watches: {} }),
    capture: (ctx) => ({
      runtimeStep: ctx.runtimeStep,
      runtimeValues: { ...ctx.runtimeValues },
      breakpoints: serializeStringSet(ctx.breakpoints),
      watches: serializeRecordMap(ctx.watches)
    }),
    restore: (data, ctx) => {
      ctx.runtimeStep = data.runtimeStep;
      ctx.runtimeValues = { ...data.runtimeValues };
      ctx.breakpoints = deserializeStringSet(data.breakpoints);
      ctx.watches = deserializeRecordMap(data.watches);
      ctx.restoreLog.push('runtime');
    }
  });

  reg.registerSlice({
    id: 'dockLayout',
    label: 'IDE Dock Layout',
    category: 'layout',
    version: 1,
    restoreOrder: 40,
    defaultData: () => ({ preset: 'ide' }),
    capture: (ctx) => ({ preset: ctx.dockPreset }),
    restore: (data, ctx) => {
      ctx.dockPreset = data.preset;
      ctx.restoreLog.push('dockLayout');
    }
  });

  return reg;
}

test('IdeStateRegistry captures, serializes, restores in dependency order, and diffs cleanly', async () => {
  const reg = createMockRegistry();
  const ctx = createMockIdeContext();
  ctx.stageMode = 'spatial_canvas';
  ctx.zoom = 0.85;
  ctx.runtimeStep = 14;
  ctx.runtimeValues = { count: 7, status: 'running' };
  ctx.breakpoints.add('n_inv_2');
  ctx.watches.set('w2', 'count <= 10');
  ctx.dockPreset = 'architecture';

  const env = reg.captureEnvelope(ctx, {
    name: 'Mid-Debug Spatial Checkpoint',
    description: 'Exact running state at step 14',
    kind: 'snapshot',
    tags: ['debug', 'spatial']
  });

  assert.equal(env.format, IDE_STATE_FORMAT_ID);
  assert.equal(env.schemaVersion, IDE_STATE_SCHEMA_VERSION);
  assert.equal(Object.keys(env.slices).length, 4);

  const json = serializeIdeStateEnvelope(env);
  const summary = reg.summarizeEnvelope(env, json.length);
  assert.equal(summary.centerStageMode, 'spatial_canvas');
  assert.equal(summary.runtimeStep, 14);
  assert.equal(summary.dockPreset, 'architecture');
  assert.equal(summary.sliceCount, 4);

  // Restore into a brand-new clean context
  const fresh = createMockIdeContext();
  const report = await reg.restoreEnvelope(json, fresh);
  assert.equal(report.ok, true);
  assert.deepEqual(fresh.restoreLog, ['solution', 'workspace', 'runtime', 'dockLayout'], 'restores strictly in restoreOrder');
  assert.equal(fresh.stageMode, 'spatial_canvas');
  assert.equal(fresh.zoom, 0.85);
  assert.equal(fresh.runtimeStep, 14);
  assert.deepEqual(fresh.runtimeValues, { count: 7, status: 'running' });
  assert.equal(fresh.breakpoints.has('n_inv_2'), true);
  assert.equal(fresh.watches.get('w2'), 'count <= 10');
  assert.equal(fresh.dockPreset, 'architecture');

  // Diff against mutated live state
  fresh.stageMode = 'testing';
  fresh.runtimeStep = 19;
  const liveEnv = reg.captureEnvelope(fresh, { name: 'Live IDE' });
  const diff = reg.diffEnvelopes(env, liveEnv);
  assert.equal(diff.changedSliceCount, 2, 'only workspace and runtime slices changed');
  const wsDiff = diff.slices.find((s) => s.sliceId === 'workspace');
  assert.equal(wsDiff?.status, 'modified');
  assert.ok(wsDiff?.details.some((d) => d.includes('spatial_canvas -> testing')));
});

test('Backward & Forward Compatibility: v0 Solution wrap, v1 flat migration, per-slice migration, removed enum sanitization & lossless unknown slices', async () => {
  const reg = createMockRegistry();

  // 1. v0 raw `.leanui-sln.json` Solution file auto-wraps into v2 envelope!
  const rawSolution = createDefaultSolution();
  rawSolution.name = 'LegacyExportedSolution';
  const ctx0 = createMockIdeContext();
  const rep0 = await reg.restoreEnvelope(JSON.stringify(rawSolution), ctx0);
  assert.equal(rep0.ok, true);
  assert.equal(rep0.sourceSchemaVersion, 0);
  assert.equal(ctx0.solution.name, 'LegacyExportedSolution');
  assert.ok(rep0.notices.some((n) => n.code === 'solution_wrapped'));
  assert.ok(rep0.notices.some((n) => n.code === 'slice_missing_defaulted'), 'missing slices initialize safe defaults');

  // 2. v1 flat legacy IDE state migrates to v2 AND runs per-slice v1->v2 migration + sanitization!
  const legacyV1 = {
    format: IDE_STATE_FORMAT_ID,
    schemaVersion: 1,
    name: 'Old v1 State',
    solution: rawSolution,
    dockLayout: { preset: 'design' },
    slices: {
      workspace: { version: 1, data: { stage: 'legacy_3d', zoom: 99 } }
    }
  };
  const ctx1 = createMockIdeContext();
  const rep1 = await reg.restoreEnvelope(JSON.stringify(legacyV1), ctx1);
  assert.equal(rep1.ok, true);
  assert.equal(rep1.sourceSchemaVersion, 1);
  assert.equal(ctx1.stageMode, 'orbit3d', 'v1 slice migrated legacy_3d -> orbit3d');
  assert.equal(ctx1.zoom, 2.5, 'sanitize clamped out-of-range zoom safely');
  assert.equal(ctx1.dockPreset, 'design');
  assert.ok(rep1.notices.some((n) => n.code === 'envelope_migrated'));
  assert.ok(rep1.notices.some((n) => n.code === 'slice_migrated' && n.sliceId === 'workspace'));

  // 3. Forward compatibility: future schema v9 + unknown plugin slice preserved losslessly on re-capture!
  const futureV9 = {
    format: IDE_STATE_FORMAT_ID,
    schemaVersion: 9,
    appVersion: '9.0.0',
    id: 'future_env_1',
    name: 'Future IDE 9.0 Snapshot',
    kind: 'snapshot',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    slices: {
      workspace: { version: 2, data: { centerStageMode: 'removed_hologram_mode', zoom: 1.2 } },
      future_quantum_debugger: { version: 3, data: { qubits: 64, entangled: true } }
    },
    extensions: { vendorTag: 'enterprise-beta' }
  };
  const ctxFuture = createMockIdeContext();
  const repFuture = await reg.restoreEnvelope(JSON.stringify(futureV9), ctxFuture);
  assert.equal(repFuture.ok, true);
  assert.equal(ctxFuture.stageMode, 'graph', 'removed/future enum falls back safely to graph');
  assert.deepEqual(repFuture.preservedUnknownSlices, ['future_quantum_debugger']);
  assert.ok(repFuture.notices.some((n) => n.code === 'newer_schema_version'));
  assert.ok(repFuture.notices.some((n) => n.code === 'unknown_slice_preserved'));

  // Re-capturing after restoring a future file MUST preserve unknown slices + extensions losslessly!
  const reSaved = reg.captureEnvelope(ctxFuture, { name: 'Re-Saved After Future Load' });
  assert.deepEqual(reSaved.slices.future_quantum_debugger?.data, { qubits: 64, entangled: true });
  assert.equal(reSaved.extensions?.vendorTag, 'enterprise-beta');
});

test('Selective Partial Restore and Multi-Project Archive (.leanui-projects.json) round-trip', async () => {
  const reg = createMockRegistry();
  const ctx = createMockIdeContext();
  ctx.stageMode = 'code';
  ctx.dockPreset = 'graph';
  ctx.runtimeStep = 42;
  const savedEnv = reg.captureEnvelope(ctx, { name: 'Code Focus Layout' });

  // Selective restore: ONLY dockLayout (keeps runtimeStep = 0 and stageMode = 'graph' untouched!)
  const target = createMockIdeContext();
  target.runtimeStep = 5;
  const rep = await reg.restoreEnvelope(savedEnv, target, { onlySliceIds: ['dockLayout'], skipMissingSlices: true });
  assert.deepEqual(rep.restoredSlices, ['dockLayout']);
  assert.equal(target.dockPreset, 'graph', 'dockLayout restored');
  assert.equal(target.stageMode, 'graph', 'workspace untouched');
  assert.equal(target.runtimeStep, 5, 'runtime untouched');

  // Multi-project archive round-trip
  const projA = createIdeWorkProject({ name: 'LLVM Refactor', icon: '⚡', color: '#6366f1' });
  const projB = createIdeWorkProject({ name: 'Mobile Audit', icon: '🧪', color: '#10b981' });
  const rec = {
    id: savedEnv.id,
    projectId: projA.id,
    name: savedEnv.name,
    kind: 'snapshot',
    tags: ['layout'],
    createdAt: savedEnv.createdAt,
    updatedAt: savedEnv.updatedAt,
    summary: reg.summarizeEnvelope(savedEnv),
    envelope: savedEnv
  };
  const archive = createIdeProjectArchive([projA, projB], [rec]);
  assert.equal(archive.format, IDE_PROJECT_ARCHIVE_FORMAT_ID);

  const parsed = parseIdeProjectArchive(JSON.stringify(archive), reg);
  assert.equal(parsed.archive.projects.length, 2);
  assert.equal(parsed.archive.records.length, 1);
  assert.equal(parsed.archive.records[0].projectId, projA.id);
  assert.equal(parsed.archive.records[0].summary.dockPreset, 'graph');
});

test('Auto-save layout mirror overlays newer split layout & editor slices without clobbering solution', async () => {
  const reg = new IdeStateRegistry();
  reg.registerSlice({
    id: 'solution',
    label: 'Solution',
    category: 'solution',
    version: 1,
    restoreOrder: 10,
    defaultData: () => ({ name: 'Default' }),
    capture: (ctx) => ({ name: ctx.solutionName }),
    restore: (data, ctx) => {
      ctx.solutionName = data.name;
    }
  });
  reg.registerSlice({
    id: 'docSplit',
    label: 'Split Layout',
    category: 'layout',
    version: 1,
    restoreOrder: 55,
    defaultData: () => ({ luiSplitLeft: '38%', vdSplitLeft: '50%', stageSwapped: false }),
    capture: (ctx) => ({ ...ctx.docSplit }),
    restore: (data, ctx) => {
      ctx.docSplit = { ...data };
    }
  });
  reg.registerSlice({
    id: 'lui_editor',
    label: '.lui Editor UI',
    category: 'layout',
    version: 1,
    restoreOrder: 58,
    defaultData: () => ({ showOutline: null, drawerOpen: false, drawerTab: 'proof', drawerHeight: 176 }),
    capture: (ctx) => ({ ...ctx.luiEditor }),
    restore: (data, ctx) => {
      ctx.luiEditor = { ...data };
    }
  });
  reg.registerSlice({
    id: 'proof_workbench',
    label: 'Proof Workbench',
    category: 'tools',
    version: 1,
    restoreOrder: 62,
    defaultData: () => ({ mode: 'matrix', treeStyle: 'stacked', blueprintView: 'auto' }),
    capture: (ctx) => ({ ...ctx.proof }),
    restore: (data, ctx) => {
      ctx.proof = { ...data };
    }
  });

  const live = {
    solutionName: 'EnterpriseSuite',
    docSplit: { luiSplitLeft: '54.5%', vdSplitLeft: '61.0%', stageSwapped: true },
    luiEditor: { showOutline: true, drawerOpen: true, drawerTab: 'problems', drawerHeight: 240 },
    proof: { mode: 'tree', treeStyle: 'gentzen', blueprintView: 'dag' }
  };

  // Simulate compact layout-only mirror (no `solution` slice) restored on top of an already-loaded solution
  const fullEnv = reg.captureEnvelope(live, { name: 'Auto-Save', kind: 'autosave' });
  const compactLayoutMirror = {
    ...fullEnv,
    slices: {
      docSplit: fullEnv.slices.docSplit,
      lui_editor: fullEnv.slices.lui_editor,
      proof_workbench: fullEnv.slices.proof_workbench
    }
  };

  const reloaded = {
    solutionName: 'LoadedFromDiskSolution',
    docSplit: { luiSplitLeft: '38%', vdSplitLeft: '50%', stageSwapped: false },
    luiEditor: { showOutline: null, drawerOpen: false, drawerTab: 'proof', drawerHeight: 176 },
    proof: { mode: 'matrix', treeStyle: 'stacked', blueprintView: 'auto' }
  };

  const rep = await reg.restoreEnvelope(compactLayoutMirror, reloaded, {
    onlySliceIds: ['docSplit', 'lui_editor', 'proof_workbench'],
    skipMissingSlices: true
  });

  assert.equal(rep.ok, true);
  assert.equal(reloaded.solutionName, 'LoadedFromDiskSolution', 'layout-only fallback preserves loaded solution');
  assert.deepEqual(reloaded.docSplit, { luiSplitLeft: '54.5%', vdSplitLeft: '61.0%', stageSwapped: true });
  assert.deepEqual(reloaded.luiEditor, { showOutline: true, drawerOpen: true, drawerTab: 'problems', drawerHeight: 240 });
  assert.deepEqual(reloaded.proof, { mode: 'tree', treeStyle: 'gentzen', blueprintView: 'dag' });

  // Reset layout-only back to slice defaults while keeping loaded solution intact
  const defaultLayoutSlices = {};
  for (const s of reg.listSlices()) {
    if (s.id === 'solution') continue;
    defaultLayoutSlices[s.id] = { version: s.version, data: s.defaultData() };
  }
  const resetLayoutEnv = { ...fullEnv, slices: defaultLayoutSlices };
  const layoutResetRep = await reg.restoreEnvelope(resetLayoutEnv, reloaded, {
    onlySliceIds: ['docSplit', 'lui_editor', 'proof_workbench'],
    skipMissingSlices: true
  });
  assert.equal(layoutResetRep.ok, true);
  assert.equal(reloaded.solutionName, 'LoadedFromDiskSolution', 'layout reset preserves current solution');
  assert.deepEqual(reloaded.docSplit, { luiSplitLeft: '38%', vdSplitLeft: '50%', stageSwapped: false });
  assert.deepEqual(reloaded.luiEditor, { showOutline: null, drawerOpen: false, drawerTab: 'proof', drawerHeight: 176 });
  assert.deepEqual(reloaded.proof, { mode: 'matrix', treeStyle: 'stacked', blueprintView: 'auto' });

  // Full reset to factory defaults resets solution + all slices
  const allDefaultSlices = {};
  for (const s of reg.listSlices()) {
    allDefaultSlices[s.id] = { version: s.version, data: s.defaultData() };
  }
  const fullResetRep = await reg.restoreEnvelope({ ...fullEnv, slices: allDefaultSlices }, reloaded);
  assert.equal(fullResetRep.ok, true);
  assert.equal(reloaded.solutionName, 'Default', 'full factory reset restores default solution');
});
