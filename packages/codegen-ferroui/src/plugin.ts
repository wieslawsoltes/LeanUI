import { sanitizeIdent, type LeanUISolution, type SpecGraph } from '@leanui/core';
import { highlightRustLine, type CodegenPlugin } from '@leanui/codegen-common';
import {
  generateFerroUIProject,
  generateFerroUIProjectZip,
  generateFerroUIRs,
  generateFerroUISolutionProject,
  generateFerroUISolutionProjectZip,
  type FerroUICodeOptions,
  type FerroUIProjectOptions
} from './ferroui-generator.js';

export const ferroUiCodegenPlugin: CodegenPlugin = {
  id: 'ferroui',
  label: 'FerroUI (Rust)',
  shortLabel: 'FerroUI',
  icon: '🦀',
  language: 'rust',
  fileExtension: '.rs',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'syntax',
      label: 'Syntax Mode',
      description: 'Switch between React-like declarative rsx! macro and fluent Rust builder syntax',
      defaultValue: 'rsx',
      choices: [
        { value: 'rsx', label: 'rsx! (React-like Declarative)' },
        { value: 'builder', label: 'Fluent Rust Builder' }
      ]
    }
  ],
  getFileName(graph: SpecGraph): string {
    return `${sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp')}.rs`;
  },
  highlightLine: highlightRustLine,
  generateSingle(graph: SpecGraph, options?: Record<string, unknown>): string {
    return generateFerroUIRs(graph, options as FerroUICodeOptions);
  },
  generateProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
    return generateFerroUIProject(graph, options as FerroUIProjectOptions);
  },
  generateProjectZip(graph: SpecGraph, options?: Record<string, unknown>): Uint8Array {
    return generateFerroUIProjectZip(graph, options as FerroUIProjectOptions);
  },
  generateSolutionProject(solution: LeanUISolution, options?: Record<string, unknown>): Record<string, string> {
    return generateFerroUISolutionProject(solution, options as FerroUIProjectOptions);
  },
  generateSolutionProjectZip(solution: LeanUISolution, options?: Record<string, unknown>): Uint8Array {
    return generateFerroUISolutionProjectZip(solution, options as FerroUIProjectOptions);
  }
};
