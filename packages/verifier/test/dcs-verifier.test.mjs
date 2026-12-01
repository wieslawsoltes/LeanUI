import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clonePreset,
  createDefaultNode,
  createSolutionFromTemplate
} from '@leanui/core';
import { verifyGraph } from '../dist/index.js';

test('Both flagship DCS/SCADA presets and both solution templates pass verification with 0 errors', () => {
  for (const key of ['dcs_process_plant_studio', 'scada_power_water_telemetry']) {
    const graph = clonePreset(key);
    const res = verifyGraph(graph);
    assert.equal(res.errorCount, 0, `Preset ${key} failed: ${JSON.stringify(res.diagnostics.filter((d) => d.severity === 'error'))}`);
  }

  for (const tplId of ['dcs_scada_plant_starter', 'enterprise_dcs_scada_platform']) {
    const sln = createSolutionFromTemplate(tplId, 'AcmeDcs');
    for (const proj of sln.projects) {
      for (const mod of proj.modules) {
        const res = verifyGraph(mod.graph);
        assert.equal(res.errorCount, 0, `Solution template ${tplId} module ${mod.name} failed: ${JSON.stringify(res.diagnostics.filter((d) => d.severity === 'error'))}`);
      }
    }
  }
});

test('Verifier reports DCS001, DCS002, DCS003, and DCS004 on invalid DCS/SCADA/HMI configurations', () => {
  const badTag = createDefaultNode('dcs_tag_atom', 0, 0);
  badTag.engMin = 100;
  badTag.engMax = 50;

  const badPid = createDefaultNode('dcs_pid_controller', 0, 0);
  badPid.mvMin = 90;
  badPid.mvMax = 10;

  const badInterlock = createDefaultNode('dcs_interlock_atom', 0, 0);
  badInterlock.expr = 'pv > === !!';

  const badMimic = createDefaultNode('dcs_mimic_screen', 0, 0);
  badMimic.mimicId = '';

  const res = verifyGraph({
    title: 'InvalidDcsTest',
    nodes: [badTag, badPid, badInterlock, badMimic],
    edges: []
  });

  const codes = new Set(res.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code));
  assert.ok(codes.has('DCS001'), 'Expected DCS001 for invalid tag range');
  assert.ok(codes.has('DCS002'), 'Expected DCS002 for invalid PID mv bounds');
  assert.ok(codes.has('DCS003'), 'Expected DCS003 for invalid SIS interlock expr');
  assert.ok(codes.has('DCS004'), 'Expected DCS004 for empty mimicId');
});
