import { createCodegenRegistry, type CodegenPlugin, type CodegenRegistry } from '@leanui/codegen-common';
import { leanCodegenPlugin } from '@leanui/codegen-lean';
import { htmlCodegenPlugin } from '@leanui/codegen-html';
import { reactCodegenPlugin } from '@leanui/codegen-react';
import { unoReactorCodegenPlugin } from '@leanui/codegen-uno-reactor';
import { ferroUiCodegenPlugin } from '@leanui/codegen-ferroui';

export const BUILTIN_CODEGEN_PLUGINS: readonly CodegenPlugin[] = [
  leanCodegenPlugin,
  htmlCodegenPlugin,
  reactCodegenPlugin,
  unoReactorCodegenPlugin,
  ferroUiCodegenPlugin
];

/**
 * Default pre-populated LeanUI codegen plugin registry.
 * Register additional custom target plugins at runtime via `defaultCodegenRegistry.register(myPlugin)`.
 */
export const defaultCodegenRegistry: CodegenRegistry = createCodegenRegistry(BUILTIN_CODEGEN_PLUGINS);
