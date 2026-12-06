import { sanitizeIdent, type LeanUISolution, type SpecGraph } from '@leanui/core';
import {
  RUST_CONTRACTS_VERIFICATION_SUPPORT,
  buildVerificationModeOption,
  highlightRustLine,
  highlightXamlLine,
  type CodegenPlugin
} from '@leanui/codegen-common';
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
  label: 'FerroUI (Rust — rsx! / Builder / MVVM + XAML)',
  shortLabel: 'FerroUI',
  icon: '🦀',
  language: 'rust',
  fileExtension: '.rs',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  formalVerification: RUST_CONTRACTS_VERIFICATION_SUPPORT,
  optionsSchema: [
    {
      key: 'syntax',
      label: 'Architecture / Syntax Mode',
      description: 'Switch between React-like declarative rsx!, fluent Rust builder, or MVVM + Views + Compiled XAML',
      defaultValue: 'rsx',
      choices: [
        { value: 'rsx', label: 'rsx! (React-like Declarative)' },
        { value: 'builder', label: 'Fluent Rust Builder' },
        { value: 'mvvm_xaml', label: 'MVVM + Views + XAML' }
      ]
    },
    {
      key: 'artifact',
      label: 'MVVM Artifact',
      description: 'Select XAML View, ViewModel Rust, View Host Rust, or combined preview when in mvvm_xaml mode',
      defaultValue: 'xaml',
      choices: [
        { value: 'xaml', label: 'View (.xaml)' },
        { value: 'viewmodel', label: 'ViewModel (.rs)' },
        { value: 'view', label: 'View Host (.rs)' },
        { value: 'all', label: 'All (Combined)' }
      ]
    },
    buildVerificationModeOption(RUST_CONTRACTS_VERIFICATION_SUPPORT)
  ],
  getFileName(graph: SpecGraph, options?: Record<string, unknown>): string {
    const app = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
    if (options?.syntax === 'mvvm_xaml') {
      const snake = app
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[^a-zA-Z0-9_]+/g, '_')
        .toLowerCase();
      if (options.artifact === 'viewmodel') return `${snake}_view_model.rs`;
      if (options.artifact === 'view') return `${snake}_view.rs`;
      return `${app}View.xaml`;
    }
    return `${app}.rs`;
  },
  highlightLine(rawLine: string, options?: Record<string, unknown>): string {
    if (options?.syntax === 'mvvm_xaml' && (!options.artifact || options.artifact === 'xaml')) {
      return highlightXamlLine(rawLine);
    }
    return highlightRustLine(rawLine);
  },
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
