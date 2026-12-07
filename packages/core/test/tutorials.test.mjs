import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BUILTIN_FEATURE_TUTORIALS,
  FeatureTutorialRegistry,
  REQUIRED_TUTORIAL_DOCK_PANELS,
  REQUIRED_TUTORIAL_STAGE_MODES,
  TUTORIAL_CATEGORIES,
  featureTutorialRegistry
} from '../dist/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOCS_DIR = path.resolve(__dirname, '../../../docs');

test('Rule 12 Hard CI Gate: 100% of Stage Modes, Dock Panels & Studio Features have Guided Tutorial + Help + Automated Showcase', () => {
  const audit = featureTutorialRegistry.auditRule12Coverage();

  assert.equal(audit.violations.length, 0, `Rule 12 violations found:\n${audit.violations.map((v) => `  - [${v.code}] ${v.moduleId}: ${v.message}`).join('\n')}`);
  assert.equal(audit.ok, true);
  assert.equal(audit.missingStageModes.length, 0, `Missing CenterStageModes: ${audit.missingStageModes.join(', ')}`);
  assert.equal(audit.missingDockPanels.length, 0, `Missing DockPanelIds: ${audit.missingDockPanels.join(', ')}`);
  assert.equal(audit.coveredStageModes.length, REQUIRED_TUTORIAL_STAGE_MODES.length);
  assert.equal(audit.coveredDockPanels.length, REQUIRED_TUTORIAL_DOCK_PANELS.length);
  assert.ok(audit.totalModules >= 38, `Expected >= 38 built-in feature tutorials, got ${audit.totalModules}`);
  assert.ok(audit.totalSteps >= 114, `Expected >= 114 guided visual steps, got ${audit.totalSteps}`);
  assert.ok(audit.totalShowcaseBeats >= 114, `Expected >= 114 automated showcase beats, got ${audit.totalShowcaseBeats}`);
});

test('Rule 12 Docs Deep-Link Integrity: every tutorial help.docsPath resolves to an existing markdown document in docs/', () => {
  for (const mod of BUILTIN_FEATURE_TUTORIALS) {
    assert.ok(mod.help.docsPath.endsWith('.html'), `docsPath for "${mod.id}" must end with .html (got "${mod.help.docsPath}")`);
    const mdRel = mod.help.docsPath.replace(/\.html$/, '.md');
    const mdFull = path.join(DOCS_DIR, mdRel);
    assert.equal(
      fs.existsSync(mdFull),
      true,
      `Tutorial "${mod.id}" help.docsPath "${mod.help.docsPath}" has no source file at ${mdFull}`
    );
  }
});

test('FeatureTutorialRegistry supports category tracks, stage/dock lookup, fuzzy search, recommendations & Rule 12 violation detection', () => {
  // All 7 tracks populated
  for (const cat of TUTORIAL_CATEGORIES) {
    const mods = featureTutorialRegistry.listByCategory(cat.id);
    assert.ok(mods.length >= 5, `Category "${cat.id}" should have >= 5 modules (got ${mods.length})`);
  }

  // Exact stage & dock lookup
  assert.ok(featureTutorialRegistry.findForStageMode('lui_split').some((m) => m.id === 'stage_lui_split'));
  assert.ok(featureTutorialRegistry.findForStageMode('design_split').some((m) => m.id === 'stage_design_split'));
  assert.ok(featureTutorialRegistry.findForDockPanel('proofs').some((m) => m.id === 'panel_proofs'));
  assert.ok(featureTutorialRegistry.findForDockPanel('scm').some((m) => m.id === 'panel_scm'));

  // Search & difficulty filter
  const llvmHits = featureTutorialRegistry.search('llvm');
  assert.ok(llvmHits.some((m) => m.id === 'graph_ir_and_llvm_workbench'));
  const beginnerBasics = featureTutorialRegistry.search('', { category: 'basics', difficulty: 'beginner' });
  assert.equal(beginnerBasics.length, 5);

  // Recommended next advances past completed modules
  assert.equal(featureTutorialRegistry.getRecommendedNext([])?.id, 'getting_started_tour');
  assert.equal(featureTutorialRegistry.getRecommendedNext(['getting_started_tour'])?.id, 'stage_graph');

  // Strict violation detection on incomplete custom registry
  const incomplete = new FeatureTutorialRegistry();
  incomplete.register({
    id: 'broken_feature',
    title: 'Broken',
    shortTitle: 'Broken',
    tagline: 'Missing steps, help & showcase',
    category: 'basics',
    difficulty: 'beginner',
    estimatedMinutes: 1,
    order: 1,
    tags: [],
    steps: [{ id: 's1', title: 'Only 1', body: 'Too few', targetSelector: '#x' }],
    help: {
      summary: 'Short',
      whenToUse: '',
      keyConcepts: [],
      shortcuts: [],
      proTips: [],
      docsPath: ''
    },
    showcase: []
  });
  const badAudit = incomplete.auditRule12Coverage();
  assert.equal(badAudit.ok, false);
  assert.ok(badAudit.violations.some((v) => v.code === 'TOO_FEW_STEPS'));
  assert.ok(badAudit.violations.some((v) => v.code === 'INCOMPLETE_HELP'));
  assert.ok(badAudit.violations.some((v) => v.code === 'TOO_FEW_SHOWCASE_BEATS'));
  assert.ok(badAudit.violations.some((v) => v.code === 'MISSING_STAGE_MODE'));
  assert.ok(badAudit.violations.some((v) => v.code === 'MISSING_DOCK_PANEL'));
});
