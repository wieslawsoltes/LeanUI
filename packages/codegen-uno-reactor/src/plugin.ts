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
  label: 'Uno Platform 7 (Reactor / MVVM + XAML)',
  shortLabel: 'Uno 7',
  icon: '⚡',
  language: 'csharp',
  fileExtension: '.cs',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'mode',
      label: 'Architecture Mode',
      description: 'Switch between Uno Platform 7 C# Reactor (MVU) and CommunityToolkit.Mvvm + Views + XAML',
      defaultValue: 'reactor',
      choices: [
        { value: 'reactor', label: 'Reactor (C# MVU)' },
        { value: 'mvvm_xaml', label: 'MVVM + Views + XAML' }
      ]
    },
    {
      key: 'artifact',
      label: 'MVVM Artifact',
      description: 'Select XAML View, ViewModel C#, Code-Behind C#, or combined preview when in mvvm_xaml mode',
      defaultValue: 'xaml',
      choices: [
        { value: 'xaml', label: 'View (.xaml)' },
        { value: 'viewmodel', label: 'ViewModel (.cs)' },
        { value: 'codebehind', label: 'Code-Behind (.xaml.cs)' },
        { value: 'all', label: 'All (Combined)' }
      ]
    }
  ],
  getFileName(graph: SpecGraph, options?: Record<string, unknown>): string {
    const app = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
    if (options?.mode === 'mvvm_xaml') {
      if (options.artifact === 'viewmodel') return `${app}ViewModel.cs`;
      if (options.artifact === 'codebehind') return `${app}Page.xaml.cs`;
      return `${app}Page.xaml`;
    }
    return `${app}Component.cs`;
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
