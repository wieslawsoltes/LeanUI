import { createCodegenRegistry, type CodegenPlugin, type CodegenRegistry } from '@leanui/codegen-common';
import { leanCodegenPlugin } from '@leanui/codegen-lean';
import { htmlCodegenPlugin } from '@leanui/codegen-html';
import { reactCodegenPlugin } from '@leanui/codegen-react';
import { unoReactorCodegenPlugin } from '@leanui/codegen-uno-reactor';
import { ferroUiCodegenPlugin } from '@leanui/codegen-ferroui';
import {
  mauiCodegenPlugin,
  winformsCodegenPlugin,
  winuiCodegenPlugin,
  wpfCodegenPlugin
} from './targets/dotnet-targets.js';
import {
  fltkCodegenPlugin,
  gtkCodegenPlugin,
  mfcCodegenPlugin,
  qtCodegenPlugin,
  win32CodegenPlugin,
  x11MotifCodegenPlugin
} from './targets/native-desktop-targets.js';
import {
  androidJavaCodegenPlugin,
  androidKotlinCodegenPlugin,
  appkitCodegenPlugin,
  flashCodegenPlugin,
  iosUikitCodegenPlugin,
  reactNativeCodegenPlugin,
  swiftuiCodegenPlugin,
  windowsPhoneCodegenPlugin
} from './targets/apple-mobile-targets.js';
import {
  cobolCodegenPlugin,
  fortranCodegenPlugin,
  win32AsmCodegenPlugin
} from './targets/systems-targets.js';
import { llvmIrCodegenPlugin } from './targets/llvm-ir-target.js';
import { vb6CodegenPlugin } from './targets/vb6-target.js';
import { delphiCodegenPlugin } from './targets/delphi-target.js';
import { tcltkCodegenPlugin } from './targets/tcltk-target.js';
import { ospreyCodegenPlugin } from './targets/osprey-target.js';
import { flutterCodegenPlugin } from './targets/flutter-target.js';
import { vanillaJsCodegenPlugin } from './targets/vanilla-js-target.js';
import {
  angularCodegenPlugin,
  nextjsCodegenPlugin,
  solidCodegenPlugin,
  svelteCodegenPlugin,
  vueCodegenPlugin
} from './targets/web-frameworks-targets.js';
import {
  bubbleteaCodegenPlugin,
  ftxuiCodegenPlugin,
  inkCodegenPlugin,
  ncursesCodegenPlugin,
  ratatuiCodegenPlugin,
  terminalGuiCodegenPlugin,
  textualCodegenPlugin
} from './targets/tui-targets.js';

// Enrich legacy core plugins with category, platformSummary, and Studio/CLI aliases
const enrichedCorePlugins: CodegenPlugin[] = [
  {
    ...leanCodegenPlugin,
    category: 'formal',
    platformSummary: 'Lean 4 Theorem Prover · Machine-Checked Invariants & Proofs',
    aliases: ['lean4']
  },
  {
    ...htmlCodegenPlugin,
    category: 'web',
    platformSummary: 'Zero-Dependency Standalone HTML5 + CSS + Vanilla JS',
    aliases: ['html5']
  },
  {
    ...reactCodegenPlugin,
    category: 'web',
    platformSummary: 'React 18 + TypeScript + Vite SPA',
    aliases: ['tsx', 'react_tsx']
  },
  {
    ...unoReactorCodegenPlugin,
    category: 'dotnet',
    platformSummary: 'Uno Platform 7 · C# & VB.NET Reactor (MVU) / MVVM + XAML (Cross-Platform)',
    aliases: ['uno']
  },
  {
    ...ferroUiCodegenPlugin,
    category: 'native',
    platformSummary: 'FerroUI Rust · rsx! / Builder / Compiled XAML',
    aliases: ['ferro', 'rust']
  }
];

export const BUILTIN_CODEGEN_PLUGINS: readonly CodegenPlugin[] = [
  // Formal Verification
  enrichedCorePlugins[0],
  // Web & Rich Media
  enrichedCorePlugins[1],
  vanillaJsCodegenPlugin,
  enrichedCorePlugins[2],
  vueCodegenPlugin,
  angularCodegenPlugin,
  svelteCodegenPlugin,
  solidCodegenPlugin,
  nextjsCodegenPlugin,
  flashCodegenPlugin,
  // Mobile Platforms
  flutterCodegenPlugin,
  reactNativeCodegenPlugin,
  androidJavaCodegenPlugin,
  androidKotlinCodegenPlugin,
  iosUikitCodegenPlugin,
  swiftuiCodegenPlugin,
  windowsPhoneCodegenPlugin,
  // Microsoft / .NET
  enrichedCorePlugins[3],
  winuiCodegenPlugin,
  wpfCodegenPlugin,
  winformsCodegenPlugin,
  mauiCodegenPlugin,
  // Native OS & Desktop UI
  enrichedCorePlugins[4],
  ospreyCodegenPlugin,
  win32CodegenPlugin,
  mfcCodegenPlugin,
  vb6CodegenPlugin,
  delphiCodegenPlugin,
  appkitCodegenPlugin,
  qtCodegenPlugin,
  gtkCodegenPlugin,
  x11MotifCodegenPlugin,
  fltkCodegenPlugin,
  tcltkCodegenPlugin,
  // Terminal UI (TUI)
  ncursesCodegenPlugin,
  ratatuiCodegenPlugin,
  bubbleteaCodegenPlugin,
  ftxuiCodegenPlugin,
  textualCodegenPlugin,
  terminalGuiCodegenPlugin,
  inkCodegenPlugin,
  // Systems, Mainframe & Assembly
  llvmIrCodegenPlugin,
  win32AsmCodegenPlugin,
  cobolCodegenPlugin,
  fortranCodegenPlugin
];

/**
 * Default pre-populated LeanUI codegen plugin registry containing all 45 built-in targets across 7 categories.
 * Register additional custom target plugins at runtime via `defaultCodegenRegistry.register(myPlugin)`.
 */
export const defaultCodegenRegistry: CodegenRegistry = createCodegenRegistry(BUILTIN_CODEGEN_PLUGINS);
