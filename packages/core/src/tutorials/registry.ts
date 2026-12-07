import { PRESET_LIST } from '../presets/index.js';
import type { PresetKey } from '../types.js';
import {
  REQUIRED_TUTORIAL_DOCK_PANELS,
  REQUIRED_TUTORIAL_STAGE_MODES,
  RULE_12_MIN_GUIDED_STEPS,
  RULE_12_MIN_SHOWCASE_BEATS,
  TUTORIAL_CATEGORIES,
  type FeatureTutorialModule,
  type Rule12CoverageAuditResult,
  type Rule12Violation,
  type TutorialCategory,
  type TutorialDifficulty,
  type TutorialDockPanelId,
  type TutorialStageModeId
} from './types.js';

export class FeatureTutorialRegistry {
  private modules = new Map<string, FeatureTutorialModule>();

  public register(mod: FeatureTutorialModule): void {
    if (!mod || !mod.id) throw new Error('Tutorial module must have a non-empty id');
    this.modules.set(mod.id, mod);
  }

  public registerAll(mods: readonly FeatureTutorialModule[]): void {
    for (const m of mods) this.register(m);
  }

  public get(id: string): FeatureTutorialModule | undefined {
    return this.modules.get(id);
  }

  public list(): FeatureTutorialModule[] {
    return [...this.modules.values()].sort((a, b) => a.order - b.order);
  }

  public listByCategory(category: TutorialCategory): FeatureTutorialModule[] {
    return this.list().filter((m) => m.category === category);
  }

  public findForStageMode(mode: TutorialStageModeId): FeatureTutorialModule[] {
    return this.list().filter((m) => m.stageModes?.includes(mode));
  }

  public findForDockPanel(panel: TutorialDockPanelId): FeatureTutorialModule[] {
    return this.list().filter((m) => m.dockPanels?.includes(panel));
  }

  public findForSamplePreset(presetKey: PresetKey): FeatureTutorialModule | undefined {
    return this.list().find((m) => m.samplePresetKey === presetKey || m.id === `sample_${presetKey}`);
  }

  public search(
    query: string,
    filters?: { category?: TutorialCategory | 'all'; difficulty?: TutorialDifficulty | 'all' }
  ): FeatureTutorialModule[] {
    const q = (query || '').trim().toLowerCase();
    return this.list().filter((m) => {
      if (filters?.category && filters.category !== 'all' && m.category !== filters.category) return false;
      if (filters?.difficulty && filters.difficulty !== 'all' && m.difficulty !== filters.difficulty) return false;
      if (!q) return true;
      const hay = [
        m.id,
        m.title,
        m.shortTitle,
        m.tagline,
        m.help.summary,
        ...m.tags,
        ...(m.stageModes || []),
        ...(m.dockPanels || [])
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  public getRecommendedNext(completedIds: Iterable<string>): FeatureTutorialModule | undefined {
    const done = new Set(completedIds);
    return this.list().find((m) => !done.has(m.id)) ?? this.list()[0];
  }

  /**
   * Rule 12 Hard CI Gate: Verifies that 100% of CenterStageModes, 100% of DockPanels,
   * 100% of PRESET_LIST Sample Projects, and every registered Studio feature module ship
   * a complete Guided Visual Tutorial (>= 6 steps), Contextual Feature Help, and
   * Automated Interactive Showcase (>= 5 beats).
   */
  public auditRule12Coverage(): Rule12CoverageAuditResult {
    const all = this.list();
    const idSet = new Set(all.map((m) => m.id));
    const violations: Rule12Violation[] = [];
    const coveredStages = new Set<TutorialStageModeId>();
    const coveredDocks = new Set<TutorialDockPanelId>();
    const coveredSamples = new Set<PresetKey>();
    let totalSteps = 0;
    let totalShowcaseBeats = 0;

    for (const m of all) {
      for (const sm of m.stageModes || []) coveredStages.add(sm);
      for (const dp of m.dockPanels || []) coveredDocks.add(dp);
      if (m.samplePresetKey) coveredSamples.add(m.samplePresetKey);

      if (!Array.isArray(m.steps) || m.steps.length < RULE_12_MIN_GUIDED_STEPS) {
        violations.push({
          moduleId: m.id,
          code: 'TOO_FEW_STEPS',
          message: `Module "${m.id}" has ${m.steps?.length ?? 0} guided steps (minimum ${RULE_12_MIN_GUIDED_STEPS} required by Rule 12).`
        });
      } else {
        totalSteps += m.steps.length;
        for (const s of m.steps) {
          if (!s.id || !s.title?.trim() || !s.body?.trim() || !s.targetSelector?.trim()) {
            violations.push({
              moduleId: m.id,
              code: 'INVALID_STEP',
              message: `Module "${m.id}" step "${s.id || '?'}" is missing required title, body, or targetSelector.`
            });
          }
        }
      }

      const h = m.help;
      if (
        !h ||
        !h.summary?.trim() ||
        !h.whenToUse?.trim() ||
        !Array.isArray(h.keyConcepts) ||
        h.keyConcepts.length < 2 ||
        !Array.isArray(h.shortcuts) ||
        h.shortcuts.length < 1 ||
        !Array.isArray(h.proTips) ||
        h.proTips.length < 2 ||
        !h.docsPath?.trim()
      ) {
        violations.push({
          moduleId: m.id,
          code: 'INCOMPLETE_HELP',
          message: `Module "${m.id}" help spec is incomplete (requires summary, whenToUse, >=2 keyConcepts, >=1 shortcut, >=2 proTips, docsPath).`
        });
      }

      for (const rel of h?.relatedFeatureIds || []) {
        if (!idSet.has(rel)) {
          violations.push({
            moduleId: m.id,
            code: 'BROKEN_RELATED_ID',
            message: `Module "${m.id}" references unknown relatedFeatureId "${rel}".`
          });
        }
      }

      if (!Array.isArray(m.showcase) || m.showcase.length < RULE_12_MIN_SHOWCASE_BEATS) {
        violations.push({
          moduleId: m.id,
          code: 'TOO_FEW_SHOWCASE_BEATS',
          message: `Module "${m.id}" has ${m.showcase?.length ?? 0} showcase beats (minimum ${RULE_12_MIN_SHOWCASE_BEATS} required by Rule 12).`
        });
      } else {
        totalShowcaseBeats += m.showcase.length;
        for (const b of m.showcase) {
          if (!b.id || !b.caption?.trim() || !b.targetSelector?.trim() || !(b.durationMs >= 800)) {
            violations.push({
              moduleId: m.id,
              code: 'INVALID_SHOWCASE_BEAT',
              message: `Module "${m.id}" showcase beat "${b.id || '?'}" must have caption, targetSelector, and durationMs >= 800.`
            });
          }
        }
      }
    }

    const missingStageModes = REQUIRED_TUTORIAL_STAGE_MODES.filter((s) => !coveredStages.has(s));
    for (const sm of missingStageModes) {
      violations.push({
        moduleId: `stage:${sm}`,
        code: 'MISSING_STAGE_MODE',
        message: `CenterStageMode "${sm}" has no registered Rule 12 tutorial, help & showcase module.`
      });
    }

    const missingDockPanels = REQUIRED_TUTORIAL_DOCK_PANELS.filter((d) => !coveredDocks.has(d));
    for (const dp of missingDockPanels) {
      violations.push({
        moduleId: `dock:${dp}`,
        code: 'MISSING_DOCK_PANEL',
        message: `DockPanelId "${dp}" has no registered Rule 12 tutorial, help & showcase module.`
      });
    }

    const requiredSampleKeys: PresetKey[] = PRESET_LIST.map((p) => p.key);
    const missingSampleKeys = requiredSampleKeys.filter((k) => !coveredSamples.has(k));
    for (const sk of missingSampleKeys) {
      violations.push({
        moduleId: `sample:${sk}`,
        code: 'MISSING_SAMPLE_PROJECT',
        message: `Sample preset "${sk}" has no registered Rule 12 from-scratch build tutorial, help & showcase module.`
      });
    }

    return {
      ok: violations.length === 0,
      totalModules: all.length,
      totalSteps,
      totalShowcaseBeats,
      coveredStageModes: [...coveredStages],
      missingStageModes,
      coveredDockPanels: [...coveredDocks],
      missingDockPanels,
      coveredSampleKeys: [...coveredSamples],
      missingSampleKeys,
      violations
    };
  }

  public getCategoryProgress(completedIds: Iterable<string>): Array<{
    category: TutorialCategory;
    label: string;
    total: number;
    completed: number;
  }> {
    const done = new Set(completedIds);
    return TUTORIAL_CATEGORIES.map((c) => {
      const mods = this.listByCategory(c.id);
      return {
        category: c.id,
        label: c.label,
        total: mods.length,
        completed: mods.filter((m) => done.has(m.id)).length
      };
    });
  }
}

export const featureTutorialRegistry = new FeatureTutorialRegistry();
