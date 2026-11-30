import { sanitizeIdent, type LeanUISolution, type SpecGraph } from '@leanui/core';
import { highlightTsxLine, type CodegenPlugin } from '@leanui/codegen-common';
import { generateReactTsx } from './react-generator.js';
import {
  generateReactProject,
  generateReactProjectZip,
  generateReactSolutionProject,
  generateReactSolutionProjectZip,
  type ReactProjectOptions
} from './react-project-generator.js';

export const reactCodegenPlugin: CodegenPlugin = {
  id: 'react',
  label: 'React + TypeScript (Vite)',
  shortLabel: 'React',
  icon: '⚛',
  language: 'tsx',
  fileExtension: '.tsx',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  getFileName(graph: SpecGraph): string {
    return `${sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp')}.tsx`;
  },
  highlightLine: highlightTsxLine,
  generateSingle(graph: SpecGraph): string {
    return generateReactTsx(graph);
  },
  generateProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
    return generateReactProject(graph, options as ReactProjectOptions);
  },
  generateProjectZip(graph: SpecGraph, options?: Record<string, unknown>): Uint8Array {
    return generateReactProjectZip(graph, options as ReactProjectOptions);
  },
  generateSolutionProject(solution: LeanUISolution, options?: Record<string, unknown>): Record<string, string> {
    return generateReactSolutionProject(solution, options as ReactProjectOptions);
  },
  generateSolutionProjectZip(solution: LeanUISolution, options?: Record<string, unknown>): Uint8Array {
    return generateReactSolutionProjectZip(solution, options as ReactProjectOptions);
  }
};
