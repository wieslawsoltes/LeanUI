import { sanitizeIdent, type LeanUISolution, type SpecGraph } from '@leanui/core';
import { highlightCSharpLine, type CodegenPlugin } from '@leanui/codegen-common';
import {
  generateUnoReactorCs,
  generateUnoReactorProject,
  generateUnoReactorProjectZip,
  generateUnoReactorSolutionProject,
  generateUnoReactorSolutionProjectZip,
  type UnoReactorCodeOptions,
  type UnoReactorProjectOptions
} from './uno-reactor-generator.js';

export const unoReactorCodegenPlugin: CodegenPlugin = {
  id: 'uno_reactor',
  label: 'Uno Platform 7 Reactor (C#)',
  shortLabel: 'Uno 7',
  icon: '⚡',
  language: 'csharp',
  fileExtension: '.cs',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  getFileName(graph: SpecGraph): string {
    return `${sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp')}Component.cs`;
  },
  highlightLine: highlightCSharpLine,
  generateSingle(graph: SpecGraph, options?: Record<string, unknown>): string {
    return generateUnoReactorCs(graph, options as UnoReactorCodeOptions);
  },
  generateProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
    return generateUnoReactorProject(graph, options as UnoReactorProjectOptions);
  },
  generateProjectZip(graph: SpecGraph, options?: Record<string, unknown>): Uint8Array {
    return generateUnoReactorProjectZip(graph, options as UnoReactorProjectOptions);
  },
  generateSolutionProject(solution: LeanUISolution, options?: Record<string, unknown>): Record<string, string> {
    return generateUnoReactorSolutionProject(solution, options as UnoReactorProjectOptions);
  },
  generateSolutionProjectZip(solution: LeanUISolution, options?: Record<string, unknown>): Uint8Array {
    return generateUnoReactorSolutionProjectZip(solution, options as UnoReactorProjectOptions);
  }
};
