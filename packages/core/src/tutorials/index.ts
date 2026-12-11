export * from './types.js';
export * from './registry.js';
export * from './build-phases.js';
export { BASICS_AND_WORKSPACE_TUTORIALS } from './catalog-basics-workspace.js';
export { DESIGN_AND_CODEGEN_TUTORIALS } from './catalog-design-codegen.js';
export { VERIFICATION_AND_TESTING_TUTORIALS } from './catalog-verification-testing.js';
export { SPATIAL_AND_AI_TUTORIALS } from './catalog-spatial-ai.js';
export { BUILD_FROM_SCRATCH_TUTORIALS } from './catalog-from-scratch.js';
export { IDE_WORKBENCH_TUTORIALS } from './catalog-ide-workbench.js';
export { JETBRAINS_TUTORIALS } from './catalog-jetbrains.js';
export { buildAllSampleProjectTutorials } from './catalog-samples.js';

import { BASICS_AND_WORKSPACE_TUTORIALS } from './catalog-basics-workspace.js';
import { DESIGN_AND_CODEGEN_TUTORIALS } from './catalog-design-codegen.js';
import { VERIFICATION_AND_TESTING_TUTORIALS } from './catalog-verification-testing.js';
import { SPATIAL_AND_AI_TUTORIALS } from './catalog-spatial-ai.js';
import { TUTORIAL_EXTENSIONS_A, type TutorialModuleExtension } from './catalog-extensions-a.js';
import { TUTORIAL_EXTENSIONS_B } from './catalog-extensions-b.js';
import { BUILD_FROM_SCRATCH_TUTORIALS } from './catalog-from-scratch.js';
import { IDE_WORKBENCH_TUTORIALS } from './catalog-ide-workbench.js';
import { JETBRAINS_TUTORIALS } from './catalog-jetbrains.js';
import { buildAllSampleProjectTutorials } from './catalog-samples.js';
import { featureTutorialRegistry } from './registry.js';
import type { FeatureTutorialModule } from './types.js';

const ALL_EXTENSIONS: Record<string, TutorialModuleExtension> = {
  ...TUTORIAL_EXTENSIONS_A,
  ...TUTORIAL_EXTENSIONS_B
};

function applyExtension(mod: FeatureTutorialModule): FeatureTutorialModule {
  const ext = ALL_EXTENSIONS[mod.id];
  if (!ext) return mod;
  const mergedSteps = [...mod.steps, ...ext.extraSteps].map((step) => ({
    ...step,
    liveAppHint: step.liveAppHint || ext.liveAppHintDefault
  }));
  return {
    ...mod,
    estimatedMinutes: ext.estimatedMinutes ?? mod.estimatedMinutes,
    learningPresetKey: ext.learningPresetKey ?? mod.learningPresetKey,
    useMultiModuleSandbox: ext.useMultiModuleSandbox ?? mod.useMultiModuleSandbox,
    steps: mergedSteps,
    showcase: [...mod.showcase, ...ext.extraShowcase]
  };
}

export const SAMPLE_PROJECT_TUTORIALS: readonly FeatureTutorialModule[] = buildAllSampleProjectTutorials();

export const BUILTIN_FEATURE_TUTORIALS: readonly FeatureTutorialModule[] = [
  ...[
    ...BASICS_AND_WORKSPACE_TUTORIALS,
    ...DESIGN_AND_CODEGEN_TUTORIALS,
    ...VERIFICATION_AND_TESTING_TUTORIALS,
    ...SPATIAL_AND_AI_TUTORIALS
  ].map(applyExtension),
  ...IDE_WORKBENCH_TUTORIALS,
  ...JETBRAINS_TUTORIALS,
  ...BUILD_FROM_SCRATCH_TUTORIALS,
  ...SAMPLE_PROJECT_TUTORIALS
];

featureTutorialRegistry.registerAll(BUILTIN_FEATURE_TUTORIALS);
