export * from './types.js';
export * from './registry.js';
export { BASICS_AND_WORKSPACE_TUTORIALS } from './catalog-basics-workspace.js';
export { DESIGN_AND_CODEGEN_TUTORIALS } from './catalog-design-codegen.js';
export { VERIFICATION_AND_TESTING_TUTORIALS } from './catalog-verification-testing.js';
export { SPATIAL_AND_AI_TUTORIALS } from './catalog-spatial-ai.js';

import { BASICS_AND_WORKSPACE_TUTORIALS } from './catalog-basics-workspace.js';
import { DESIGN_AND_CODEGEN_TUTORIALS } from './catalog-design-codegen.js';
import { VERIFICATION_AND_TESTING_TUTORIALS } from './catalog-verification-testing.js';
import { SPATIAL_AND_AI_TUTORIALS } from './catalog-spatial-ai.js';
import { featureTutorialRegistry } from './registry.js';
import type { FeatureTutorialModule } from './types.js';

export const BUILTIN_FEATURE_TUTORIALS: readonly FeatureTutorialModule[] = [
  ...BASICS_AND_WORKSPACE_TUTORIALS,
  ...DESIGN_AND_CODEGEN_TUTORIALS,
  ...VERIFICATION_AND_TESTING_TUTORIALS,
  ...SPATIAL_AND_AI_TUTORIALS
];

featureTutorialRegistry.registerAll(BUILTIN_FEATURE_TUTORIALS);
