import { sanitizeIdent, type SpecGraph } from '@leanui/core';
import { highlightHtmlLine, type CodegenPlugin } from '@leanui/codegen-common';
import { generateStandaloneHtml } from './html-generator.js';

export const htmlCodegenPlugin: CodegenPlugin = {
  id: 'html',
  label: 'Standalone HTML5',
  shortLabel: 'HTML',
  icon: '◇',
  language: 'html',
  fileExtension: '.html',
  mimeType: 'text/html;charset=utf-8',
  supportsProjectZip: false,
  supportsSolutionZip: false,
  getFileName(graph: SpecGraph): string {
    return `${sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp')}.html`;
  },
  highlightLine: highlightHtmlLine,
  generateSingle(graph: SpecGraph): string {
    return generateStandaloneHtml(graph);
  }
};
