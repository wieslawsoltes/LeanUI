import { sanitizeIdent, type SpecGraph } from '@leanui/core';
import {
  LEAN_NATIVE_VERIFICATION_SUPPORT,
  highlightLeanLine,
  type CodegenPlugin
} from '@leanui/codegen-common';
import { generateLeanSpec, type GenerateLeanOptions } from './lean-generator.js';

export const leanCodegenPlugin: CodegenPlugin = {
  id: 'lean',
  label: 'Lean 4 Formal Spec',
  shortLabel: 'Lean 4',
  icon: 'λ',
  language: 'lean',
  fileExtension: '.lean',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: false,
  supportsSolutionZip: false,
  formalVerification: LEAN_NATIVE_VERIFICATION_SUPPORT,
  optionsSchema: [
    {
      key: 'mode',
      label: 'Import Mode',
      defaultValue: 'lake',
      choices: [
        { value: 'lake', label: 'Lake Library (import LeanUI)' },
        { value: 'standalone', label: 'Standalone (Self-Contained / WASM)' }
      ]
    }
  ],
  getFileName(graph: SpecGraph): string {
    return `${sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp')}.lean`;
  },
  highlightLine: highlightLeanLine,
  generateSingle(graph: SpecGraph, options?: Record<string, unknown>): string {
    const importLeanUI = options?.mode === 'standalone' ? false : options?.importLeanUI !== false;
    return generateLeanSpec(graph, { ...(options as GenerateLeanOptions), importLeanUI });
  }
};
