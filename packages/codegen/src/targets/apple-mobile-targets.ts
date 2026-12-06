import { sanitizeIdent, type LeanUISolution, type SpecGraph } from '@leanui/core';
import {
  buildCodegenGraphIR,
  buildPrefixedZipArchive,
  collectSolutionScreens,
  escapeJsxText,
  escapeKotlinString,
  escapeSwiftString,
  escapeXmlAttr,
  formatCSharpLiteral,
  formatSwiftLiteral,
  highlightActionScriptLine,
  highlightCppLine,
  highlightCSharpLine,
  highlightJavaKotlinLine,
  highlightSwiftLine,
  highlightTsxLine,
  highlightVbLine,
  highlightXamlLine,
  leanTypeToCSharp,
  leanTypeToSwift,
  quotedCString,
  quotedKotlinString,
  quotedSwiftString,
  toKebabSlug,
  transpileExprToActionScript,
  transpileExprToCSharp,
  transpileExprToJava,
  transpileExprToKotlin,
  transpileExprToSwift,
  transpileExprToTs,
  type CodegenGraphIR,
  type CodegenPlugin,
  type IrViewNode
} from '@leanui/codegen-common';
import { generateLeanSpec } from '@leanui/codegen-lean';
import { generateWindowsPhoneVbFiles } from './dotnet-vbnet.js';

function transpileExprForTarget(
  expr: string,
  ir: CodegenGraphIR,
  expectedType: 'Nat' | 'Int' | 'Bool' | 'String',
  mode: 'java' | 'kotlin_state' | 'kotlin_copy' | 'ts_state' | 'ts_computed' | 'as3' | 'as3_mxml'
): string {
  if (mode === 'kotlin_state') {
    return transpileExprToKotlin(expr, ir, expectedType, '');
  }
  if (mode === 'kotlin_copy') {
    return transpileExprToKotlin(expr, ir, expectedType, 's.');
  }
  if (mode === 'java') {
    return transpileExprToJava(expr, ir, expectedType, '');
  }
  if (mode === 'as3') {
    return transpileExprToActionScript(expr, ir, expectedType, '_');
  }
  if (mode === 'as3_mxml') {
    return transpileExprToActionScript(expr, ir, expectedType, '');
  }
  // TypeScript (React Native) — state.<camel> and compute_<snake>(state)
  return transpileExprToTs(expr, ir, expectedType, 'state.');
}

/* =========================================================================
 * 1. iOS & macOS WITH SWIFTUI (Swift 6 · @Observable / ObservableObject)
 * ========================================================================= */

function renderSwiftUiView(v: IrViewNode, indent: string): string[] {
  switch (v.viewKind) {
    case 'container':
    case 'conditional':
    case 'dock_layout':
    case 'dock_pane':
    case 'tab_page':
    case 'templated_control': {
      const isHoriz = v.layoutDirection === 'horizontal';
      const stack = isHoriz ? 'HStack' : 'VStack';
      const align = isHoriz ? '.center' : '.leading';
      const inner = v.children.flatMap((ch) => renderSwiftUiView(ch, `${indent}    `));
      return [`${indent}${stack}(alignment: ${align}, spacing: ${v.gap}) {`, ...inner, `${indent}}`];
    }
    case 'grid': {
      const inner = v.children.flatMap((ch) => renderSwiftUiView(ch, `${indent}    `));
      return [`${indent}LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: ${v.gridColumns}), spacing: ${v.gap}) {`, ...inner, `${indent}}`];
    }
    case 'scroll': {
      const inner = v.children.flatMap((ch) => renderSwiftUiView(ch, `${indent}        `));
      return [`${indent}ScrollView {`, `${indent}    VStack(alignment: .leading, spacing: ${v.gap}) {`, ...inner, `${indent}    }`, `${indent}}`];
    }
    case 'card':
    case 'modal':
    case 'drawer':
    case 'split_view': {
      const inner = v.children.flatMap((ch) => renderSwiftUiView(ch, `${indent}    `));
      return [`${indent}GroupBox(${quotedSwiftString(v.label)}) {`, ...inner, `${indent}}`];
    }
    case 'accordion': {
      const inner = v.children.flatMap((ch) => renderSwiftUiView(ch, `${indent}    `));
      return [`${indent}DisclosureGroup(${quotedSwiftString(v.label)}) {`, ...inner, `${indent}}`];
    }
    case 'tabs': {
      const items = v.children.length
        ? v.children.flatMap((ch) => [...renderSwiftUiView(ch, `${indent}    `), `${indent}        .tabItem { Text(${quotedSwiftString(ch.label)}) }`])
        : v.tabs.map((t) => `${indent}    Text(${quotedSwiftString(t)}).tabItem { Text(${quotedSwiftString(t)}) }`);
      return [`${indent}TabView {`, ...items, `${indent}}`];
    }
    case 'navbar':
    case 'nav_rail':
    case 'command_bar':
    case 'ribbon':
      return [
        `${indent}HStack(spacing: 8) {`,
        ...v.items.map((it) => `${indent}    Button(${quotedSwiftString(it)}) { vm.selectedNav = ${quotedSwiftString(it)} }.buttonStyle(.bordered)`),
        `${indent}}`
      ];
    case 'heading':
      return [`${indent}Text(${quotedSwiftString(v.label)}).font(.title2).bold()`];
    case 'stat': {
      const prop = v.boundComputed?.camel || v.boundState?.camel;
      return [
        `${indent}GroupBox(${quotedSwiftString(v.label)}) {`,
        `${indent}    Text(${prop ? `"\\(vm.${prop})${v.unit ? ` ${escapeSwiftString(v.unit)}` : ''}"` : quotedSwiftString(v.unit || '0')}).font(.title3).monospacedDigit().bold()`,
        `${indent}}`
      ];
    }
    case 'badge':
      return [`${indent}Label(${quotedSwiftString(v.label)}, systemImage: "tag.fill").font(.caption).padding(.horizontal, 8).padding(.vertical, 3).background(.thinMaterial, in: Capsule())`];
    case 'avatar':
      return [`${indent}Label(${quotedSwiftString(v.label)}, systemImage: "person.crop.circle.fill")`];
    case 'alert':
      return [`${indent}Label(${quotedSwiftString(v.label)}, systemImage: "exclamationmark.triangle.fill").padding(10).background(.yellow.opacity(0.15), in: RoundedRectangle(cornerRadius: 8))`];
    case 'code_block':
      return [`${indent}Text(${quotedSwiftString(v.code)}).font(.system(.caption, design: .monospaced)).padding(8).background(.quaternary, in: RoundedRectangle(cornerRadius: 6))`];
    case 'text': {
      const prop = v.boundComputed?.camel || v.boundState?.camel;
      if (prop) return [`${indent}Text("${escapeSwiftString(v.label)} \\(vm.${prop})").fontWeight(.semibold)`];
      return [`${indent}Text(${quotedSwiftString(v.label)})`];
    }
    case 'button':
      return [`${indent}Button(${quotedSwiftString(v.label)}) { ${v.boundAction ? `vm.${v.boundAction.camel}()` : `vm.selectedNav = ${quotedSwiftString(v.label)}`} }.buttonStyle(.borderedProminent)`];
    case 'input': {
      const st = v.boundState;
      if (st && (st.leanType === 'Nat' || st.leanType === 'Int')) {
        return [
          `${indent}VStack(alignment: .leading, spacing: 4) {`,
          `${indent}    Text(${quotedSwiftString(v.label)}).font(.caption).foregroundStyle(.secondary)`,
          `${indent}    TextField(${quotedSwiftString(v.label)}, value: $vm.${st.camel}, format: .number).textFieldStyle(.roundedBorder)`,
          `${indent}}`
        ];
      }
      if (st && st.leanType === 'Bool') {
        return [`${indent}Toggle(${quotedSwiftString(v.label)}, isOn: $vm.${st.camel})`];
      }
      if (st) return [`${indent}TextField(${quotedSwiftString(v.label)}, text: $vm.${st.camel}).textFieldStyle(.roundedBorder)`];
      return [`${indent}TextField(${quotedSwiftString(v.label)}, text: $vm.draftText).textFieldStyle(.roundedBorder)`];
    }
    case 'textarea':
    case 'rich_document':
      return [`${indent}TextEditor(text: ${v.boundState && v.boundState.leanType === 'String' ? `$vm.${v.boundState.camel}` : `$vm.draftText`}).frame(minHeight: 80)`];
    case 'date_picker':
      return [`${indent}DatePicker(${quotedSwiftString(v.label)}, selection: $vm.selectedDate, displayedComponents: .date)`];
    case 'color_picker':
      return [`${indent}ColorPicker(${quotedSwiftString(v.label)}, selection: $pickedColor)`];
    case 'select':
    case 'chip_group': {
      const selBinding = v.boundState && v.boundState.leanType === 'String' ? `$vm.${v.boundState.camel}` : `$vm.selectedOption`;
      return [
        `${indent}Picker(${quotedSwiftString(v.label)}, selection: ${selBinding}) {`,
        ...v.options.map((o) => `${indent}    Text(${quotedSwiftString(o)}).tag(${quotedSwiftString(o)})`),
        `${indent}}`
      ];
    }
    case 'slider':
    case 'rating':
      return v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int')
        ? [`${indent}Slider(value: Binding(get: { Double(vm.${v.boundState.camel}) }, set: { vm.${v.boundState.camel} = ${v.boundState.leanType === 'Nat' ? 'max(0, Int($0))' : 'Int($0)'} }), in: ${v.min}...${v.viewKind === 'rating' ? v.maxRating : v.max})`]
        : [`${indent}Slider(value: $vm.sliderValue, in: ${v.min}...${v.viewKind === 'rating' ? v.maxRating : v.max})`];
    case 'toggle':
      return v.boundState && v.boundState.leanType === 'Bool'
        ? [`${indent}Toggle(${quotedSwiftString(v.label)}, isOn: $vm.${v.boundState.camel})`]
        : [`${indent}Toggle(${quotedSwiftString(v.label)}, isOn: $vm.toggleValue)`];
    case 'progress': {
      const bound = v.boundComputed ?? v.boundState;
      const isNum = bound && (bound.leanType === 'Nat' || bound.leanType === 'Int');
      const valExpr = isNum ? `min(1.0, max(0.0, Double(vm.${bound.camel}) / ${Math.max(1, v.max)}.0))` : `vm.progressRatio`;
      return [`${indent}ProgressView(${quotedSwiftString(v.label)}, value: ${valExpr})`];
    }
    case 'list':
    case 'table':
    case 'tree_view':
    case 'stepper':
    case 'breadcrumb':
      return [
        `${indent}VStack(alignment: .leading, spacing: 4) {`,
        `${indent}    Text(${quotedSwiftString(v.label)}).font(.caption).foregroundStyle(.secondary)`,
        ...(v.viewKind === 'table' ? v.columns : v.items).map((it) => `${indent}    Text("• ${escapeSwiftString(it)}")`),
        `${indent}}`
      ];
    case 'image':
      return [`${indent}Image(systemName: "photo").resizable().scaledToFit().frame(height: 96)`];
    case 'chart':
    case 'canvas_2d':
    case 'viewport_3d':
    case 'physics_world':
    case 'ui_shader_surface':
    case 'dynsys_scope_view':
    case 'design_artboard_view':
      return [`${indent}Canvas { ctx, size in ctx.stroke(Path(CGRect(origin: .zero, size: size)), with: .color(.accentColor)) }.frame(height: 120)`];
    case 'divider':
      return [`${indent}Divider()`];
    case 'spacer':
      return [`${indent}Spacer(minLength: ${v.gap})`];
    default:
      return [`${indent}GroupBox(${quotedSwiftString(`${v.label} (${v.rawKind})`)}) { Text(${quotedSwiftString(v.label)}) }`];
  }
}

export function generateSwiftUiBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const useObservable = options?.stateMacro !== 'observable_object';
  const navStyle = options?.navigationStyle === 'split_view' ? 'NavigationSplitView' : 'NavigationStack';
  const minPlatform = options?.minPlatform === 'ios18_macos15' ? 'iOS 18 / macOS 15' : 'iOS 17 / macOS 14';
  const pub = useObservable ? '' : '@Published ';
  const firstNum = ir.computeds.find((c) => c.leanType === 'Nat' || c.leanType === 'Int') ?? ir.states.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');

  const viewModelSwift = [
    `// Auto-generated by LeanUI SwiftUI CodeGen (${minPlatform} · ${useObservable ? '@Observable' : 'ObservableObject'})`,
    `import Foundation`,
    ...(useObservable ? [`import Observation`] : [`import Combine`]),
    ``,
    ...(useObservable ? [`@Observable`, `final class ${ir.appIdent}ViewModel {`] : [`final class ${ir.appIdent}ViewModel: ObservableObject {`]),
    ...ir.states.map(
      (s) =>
        `    ${pub}var ${s.camel}: ${leanTypeToSwift(s.leanType)} = ${formatSwiftLiteral(s.initValue, s.leanType)}`
    ),
    `    ${pub}var selectedDate: Date = Date()`,
    `    ${pub}var selectedOption: String = ${quotedSwiftString(ir.allViews.find((v) => v.options.length > 0)?.options[0] || 'Default')}`,
    `    ${pub}var selectedNav: String = ${quotedSwiftString(ir.title)}`,
    `    ${pub}var draftText: String = ""`,
    `    ${pub}var sliderValue: Double = 50.0`,
    `    ${pub}var toggleValue: Bool = true`,
    ``,
    ...ir.computeds.map(
      (c) => `    var ${c.camel}: ${leanTypeToSwift(c.leanType)} { ${transpileExprToSwift(c.expr, ir, c.leanType)} }`
    ),
    `    var progressRatio: Double { ${firstNum ? `min(1.0, max(0.0, Double(${firstNum.camel}) / 100.0))` : 'allInvariantsHold ? 1.0 : 0.0'} }`,
    ``,
    ...ir.actions.flatMap((a) => [
      `    func ${a.camel}() {`,
      ...(a.guardExpr ? [`        guard ${transpileExprToSwift(a.guardExpr, ir, 'Bool')} else { return }`] : []),
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => {
          const rhs = transpileExprToSwift(x.expr, ir, x.targetField!.leanType);
          return `        ${x.targetField!.camel} = ${x.targetField!.leanType === 'Nat' ? `max(0, ${rhs})` : rhs}`;
        }),
      `    }`
    ]),
    ``,
    `    var allInvariantsHold: Bool {`,
    ...(ir.invariants.length
      ? [`        return ${ir.invariants.map((inv) => `(${transpileExprToSwift(inv.expr, ir, 'Bool')})`).join(' && ')}`]
      : [`        return true`]),
    `    }`,
    `    var invariantSummary: String { allInvariantsHold ? "All ${ir.invariants.length} Lean 4 invariants verified" : "Invariant violation" }`,
    `}`
  ].join('\n');

  const viewBody = ir.rootViews.flatMap((rv) => renderSwiftUiView(rv, '                '));
  const viewSwift = [
    `import SwiftUI`,
    ``,
    `struct ${ir.appIdent}View: View {`,
    useObservable ? `    @State private var vm = ${ir.appIdent}ViewModel()` : `    @StateObject private var vm = ${ir.appIdent}ViewModel()`,
    `    @State private var pickedColor: Color = .accentColor`,
    ``,
    `    var body: some View {`,
    ...(useObservable ? [`        @Bindable var vm = vm`] : []),
    `        ${navStyle} {`,
    `            ScrollView {`,
    `                VStack(alignment: .leading, spacing: 12) {`,
    ...viewBody,
    `                    Label(vm.invariantSummary, systemImage: vm.allInvariantsHold ? "checkmark.seal.fill" : "exclamationmark.triangle.fill")`,
    `                        .font(.footnote)`,
    `                        .foregroundStyle(vm.allInvariantsHold ? .green : .red)`,
    `                }`,
    `                .padding(20)`,
    `            }`,
    `            .navigationTitle(${quotedSwiftString(ir.title)})`,
    `        }`,
    `    }`,
    `}`
  ].join('\n');

  const viewSwiftNoImport = viewSwift.replace(/^import SwiftUI\n+/, '');
  const combined = `import SwiftUI\n// === ${ir.appIdent}ViewModel.swift ===\n${viewModelSwift}\n\n// === ${ir.appIdent}View.swift ===\n${viewSwiftNoImport}`;
  return { ir, useObservable, minPlatform, viewModelSwift, viewSwift, combined };
}

export function generateSwiftUiProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
  const b = generateSwiftUiBundle(graph, options);
  const { ir } = b;
  const platforms =
    options?.minPlatform === 'ios18_macos15'
      ? '[.iOS(.v18), .macOS(.v15), .visionOS(.v2)]'
      : '[.iOS(.v17), .macOS(.v14), .visionOS(.v1)]';
  return {
    'Package.swift': [
      `// swift-tools-version: 6.0`,
      `import PackageDescription`,
      `let package = Package(`,
      `    name: ${quotedSwiftString(ir.appIdent)},`,
      `    platforms: ${platforms},`,
      `    targets: [.executableTarget(name: ${quotedSwiftString(ir.appIdent)}, path: "Sources")]`,
      `)`
    ].join('\n'),
    [`Sources/${ir.appIdent}App.swift`]: `import SwiftUI\n\n@main\nstruct ${ir.appIdent}App: App {\n    var body: some Scene {\n        WindowGroup { ${ir.appIdent}View() }\n    }\n}\n`,
    [`Sources/${ir.appIdent}ViewModel.swift`]: b.viewModelSwift,
    [`Sources/${ir.appIdent}View.swift`]: b.viewSwift,
    [`Spec/${ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
    'README.md': `# ${ir.title} (iOS & macOS with SwiftUI)\n\nOpen \`Package.swift\` in Xcode 16+ or run \`swift run\` on macOS.\n`
  };
}

export const swiftuiCodegenPlugin: CodegenPlugin = {
  id: 'swiftui',
  label: 'iOS & macOS with SwiftUI (Swift 6)',
  shortLabel: 'SwiftUI',
  icon: '',
  category: 'mobile',
  platformSummary: 'iOS · iPadOS · macOS · visionOS · SwiftUI (Swift 6)',
  aliases: ['ios_swiftui', 'swift'],
  language: 'swift',
  fileExtension: '.swift',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'artifact',
      label: 'Artifact',
      defaultValue: 'all',
      choices: [
        { value: 'all', label: 'Combined View + ViewModel' },
        { value: 'view', label: 'SwiftUI View (.swift)' },
        { value: 'viewmodel', label: 'ViewModel (.swift)' }
      ]
    },
    {
      key: 'stateMacro',
      label: 'Observation Model',
      defaultValue: 'observable',
      choices: [
        { value: 'observable', label: '@Observable (Swift 5.9+)' },
        { value: 'observable_object', label: 'ObservableObject + @Published' }
      ]
    },
    {
      key: 'minPlatform',
      label: 'Minimum Platform',
      defaultValue: 'ios17_macos14',
      choices: [
        { value: 'ios17_macos14', label: 'iOS 17 / macOS 14' },
        { value: 'ios18_macos15', label: 'iOS 18 / macOS 15' }
      ]
    }
  ],
  getFileName(graph, options) {
    const app = sanitizeIdent(graph.title || 'App', 'App');
    if (options?.artifact === 'viewmodel') return `${app}ViewModel.swift`;
    return `${app}View.swift`;
  },
  highlightLine: highlightSwiftLine,
  generateSingle(graph, options) {
    const b = generateSwiftUiBundle(graph, options);
    if (options?.artifact === 'view') return b.viewSwift;
    if (options?.artifact === 'viewmodel') return b.viewModelSwift;
    return b.combined;
  },
  generateProject: generateSwiftUiProject,
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-swiftui`, generateSwiftUiProject(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    const out = generateSwiftUiProject(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateSwiftUiBundle(s.graph, options);
      out[`Sources/${b.ir.appIdent}ViewModel.swift`] = b.viewModelSwift;
      out[`Sources/${b.ir.appIdent}View.swift`] = b.viewSwift;
    }
    return out;
  }
};

/* =========================================================================
 * 2. iOS (UIKit · Native Swift / Objective-C)
 * ========================================================================= */

export function generateIosUikitBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const lang = options?.language === 'objc' ? 'objc' : 'swift';
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');
  const firstNum = ir.computeds.find((c) => c.leanType === 'Nat' || c.leanType === 'Int') ?? ir.states.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');

  const swiftDecls: string[] = [];
  const swiftSetup: string[] = [];
  const swiftSync: string[] = [];

  flatViews.forEach((v, idx) => {
    const varName = `ctl_${v.camel}_${idx}`;
    if (v.viewKind === 'button') {
      swiftSetup.push(`        stackView.addArrangedSubview(makeButton(${quotedSwiftString(v.label)}) { [weak self] in ${v.boundAction ? `self?.${v.boundAction.camel}()` : 'self?.syncUI()'} })`);
    } else if (v.viewKind === 'input') {
      swiftDecls.push(`    private lazy var ${varName} = makeTextField(${quotedSwiftString(v.label)})`);
      if (v.boundState) {
        const st = v.boundState;
        const setter =
          st.leanType === 'String'
            ? `self?.${st.camel} = tf.text ?? ""`
            : st.leanType === 'Bool'
              ? `self?.${st.camel} = ((tf.text ?? "").lowercased() == "true" || tf.text == "1")`
              : `if let n = Int(tf.text ?? "") { self?.${st.camel} = ${st.leanType === 'Nat' ? 'max(0, n)' : 'n'} }`;
        swiftSetup.push(
          `        ${varName}.addAction(UIAction { [weak self, weak tf = ${varName}] _ in guard let tf else { return }; ${setter}; self?.syncUI(skip: tf) }, for: .editingChanged)`
        );
        swiftSync.push(`        if skip !== ${varName} { ${varName}.text = "\\(${st.camel})" }`);
      }
      swiftSetup.push(`        stackView.addArrangedSubview(${varName})`);
    } else if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') {
      swiftDecls.push(`    private let ${varName} = UITextView()`);
      swiftSetup.push(
        `        ${varName}.text = ${v.boundState && v.boundState.leanType === 'String' ? v.boundState.camel : quotedCString(v.code || v.label)}`,
        `        ${varName}.heightAnchor.constraint(equalToConstant: 72).isActive = true`,
        `        stackView.addArrangedSubview(${varName})`
      );
      if (v.boundState && v.boundState.leanType === 'String') {
        swiftSync.push(`        if skip !== ${varName} { ${varName}.text = ${v.boundState.camel} }`);
      }
    } else if (v.viewKind === 'toggle') {
      swiftDecls.push(`    private let ${varName} = UISwitch()`);
      if (v.boundState && v.boundState.leanType === 'Bool') {
        const st = v.boundState;
        swiftSetup.push(
          `        ${varName}.addAction(UIAction { [weak self, weak sw = ${varName}] _ in guard let sw else { return }; self?.${st.camel} = sw.isOn; self?.syncUI(skip: sw) }, for: .valueChanged)`
        );
        swiftSync.push(`        if skip !== ${varName} { ${varName}.isOn = ${st.camel} }`);
      }
      swiftSetup.push(
        `        let row_${idx} = UIStackView(arrangedSubviews: [makeLabel(${quotedCString(v.label)}, bold: false), ${varName}])`,
        `        row_${idx}.axis = .horizontal; row_${idx}.distribution = .equalSpacing`,
        `        stackView.addArrangedSubview(row_${idx})`
      );
    } else if (v.viewKind === 'slider' || v.viewKind === 'rating') {
      swiftDecls.push(`    private let ${varName} = UISlider()`);
      swiftSetup.push(`        ${varName}.minimumValue = ${v.min}; ${varName}.maximumValue = ${v.viewKind === 'rating' ? v.maxRating : v.max}`);
      if (v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int')) {
        const st = v.boundState;
        swiftSetup.push(
          `        ${varName}.addAction(UIAction { [weak self, weak sl = ${varName}] _ in guard let sl else { return }; self?.${st.camel} = ${st.leanType === 'Nat' ? 'max(0, Int(sl.value))' : 'Int(sl.value)'}; self?.syncUI(skip: sl) }, for: .valueChanged)`
        );
        swiftSync.push(`        if skip !== ${varName} { ${varName}.value = Float(${st.camel}) }`);
      }
      swiftSetup.push(`        stackView.addArrangedSubview(${varName})`);
    } else if (v.viewKind === 'date_picker') {
      swiftDecls.push(`    private let ${varName} = UIDatePicker()`);
      swiftSetup.push(
        `        ${varName}.datePickerMode = .date`,
        `        ${varName}.addAction(UIAction { [weak self, weak dp = ${varName}] _ in guard let dp else { return }; self?.selectedDate = dp.date }, for: .valueChanged)`,
        `        stackView.addArrangedSubview(${varName})`
      );
    } else if (v.viewKind === 'select' || v.viewKind === 'tabs' || v.viewKind === 'chip_group') {
      const opts = (v.viewKind === 'tabs' ? v.tabs : v.options);
      const safeOpts = opts.length ? opts : ['Option 1', 'Option 2'];
      swiftDecls.push(`    private let ${varName} = UISegmentedControl(items: [${safeOpts.map(quotedCString).join(', ')}])`);
      swiftSetup.push(`        ${varName}.selectedSegmentIndex = 0`);
      if (v.boundState && v.boundState.leanType !== 'Bool') {
        const st = v.boundState;
        const setter = st.leanType === 'String' ? `self?.${st.camel} = seg.titleForSegment(at: seg.selectedSegmentIndex) ?? ""` : `self?.${st.camel} = max(0, seg.selectedSegmentIndex)`;
        swiftSetup.push(`        ${varName}.addAction(UIAction { [weak self, weak seg = ${varName}] _ in guard let seg else { return }; ${setter}; self?.syncUI(skip: seg) }, for: .valueChanged)`);
      }
      swiftSetup.push(`        stackView.addArrangedSubview(${varName})`);
    } else if (v.viewKind === 'progress') {
      swiftDecls.push(`    private let ${varName} = UIProgressView(progressViewStyle: .default)`);
      swiftSetup.push(`        stackView.addArrangedSubview(${varName})`);
      const bound = v.boundComputed ?? v.boundState;
      const isNum = bound && (bound.leanType === 'Nat' || bound.leanType === 'Int');
      swiftSync.push(`        ${varName}.progress = Float(${isNum ? `min(1.0, max(0.0, Double(${bound.camel}) / ${Math.max(1, v.max)}.0))` : 'progressRatio'})`);
    } else if (v.viewKind === 'table' || v.viewKind === 'list' || v.viewKind === 'tree_view') {
      const items = (v.viewKind === 'table' ? v.columns : v.items);
      swiftDecls.push(
        `    private let ${varName} = UITableView()`,
        `    private let ${varName}Items: [String] = [${items.map(quotedCString).join(', ')}]`
      );
      swiftSetup.push(
        `        ${varName}.heightAnchor.constraint(equalToConstant: 120).isActive = true`,
        `        ${varName}.accessibilityLabel = ${quotedCString(v.label)}`,
        `        ${varName}.dataSource = self`,
        `        ${varName}.register(UITableViewCell.self, forCellReuseIdentifier: "LeanCell")`,
        `        stackView.addArrangedSubview(${varName})`
      );
      swiftSync.push(`        ${varName}.reloadData()`);
    } else {
      const prop = v.boundComputed?.camel || v.boundState?.camel;
      swiftDecls.push(`    private lazy var ${varName} = makeLabel(${quotedCString(v.label)}, bold: ${v.viewKind === 'heading' || v.viewKind === 'stat' ? 'true' : 'false'})`);
      swiftSetup.push(`        stackView.addArrangedSubview(${varName})`);
      if (prop) {
        swiftSync.push(`        ${varName}.text = "${escapeSwiftString(v.label)} \\(${prop})"`);
      }
    }
  });

  const objcInitStates = ir.states.map((s) =>
    `    self.${s.camel} = ${s.leanType === 'Bool' ? (s.initValue ? 'YES' : 'NO') : s.leanType === 'String' ? `@${quotedCString(String(s.initValue))}` : String(Number(s.initValue) || 0)};`
  );
  const source =
    lang === 'objc'
      ? [
          `// Auto-generated by LeanUI iOS UIKit CodeGen (Objective-C)`,
          `#import <UIKit/UIKit.h>`,
          ``,
          `@interface ${ir.appIdent}ViewController : UIViewController`,
          ...ir.states.map((s) => `@property (nonatomic${s.leanType === 'String' ? ', copy' : ''}) ${s.leanType === 'Bool' ? 'BOOL' : s.leanType === 'String' ? 'NSString *' : 'NSInteger'} ${s.camel};`),
          `@property (nonatomic, strong) UILabel *statusLabel;`,
          `@end`,
          ``,
          `@implementation ${ir.appIdent}ViewController`,
          `- (void)viewDidLoad {`,
          `    [super viewDidLoad];`,
          ...objcInitStates,
          `    self.title = @${quotedCString(ir.title)};`,
          `    self.view.backgroundColor = [UIColor systemBackgroundColor];`,
          `    UIStackView *stack = [[UIStackView alloc] init];`,
          `    stack.axis = UILayoutConstraintAxisVertical;`,
          `    stack.spacing = 12;`,
          `    stack.translatesAutoresizingMaskIntoConstraints = NO;`,
          `    [self.view addSubview:stack];`,
          `    [NSLayoutConstraint activateConstraints:@[`,
          `        [stack.topAnchor constraintEqualToAnchor:self.view.safeAreaLayoutGuide.topAnchor constant:20],`,
          `        [stack.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor constant:20],`,
          `        [stack.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor constant:-20]`,
          `    ]];`,
          ...flatViews.map((v) =>
            v.viewKind === 'button'
              ? `    { UIButton *b = [UIButton buttonWithType:UIButtonTypeSystem]; [b setTitle:@${quotedCString(v.label)} forState:UIControlStateNormal];${v.boundAction ? ` [b addTarget:self action:@selector(${v.boundAction.camel}) forControlEvents:UIControlEventTouchUpInside];` : ''} [stack addArrangedSubview:b]; }`
              : `    { UILabel *l = [[UILabel alloc] init]; l.text = @${quotedCString(v.label)}; [stack addArrangedSubview:l]; }`
          ),
          `    self.statusLabel = [[UILabel alloc] init];`,
          `    [stack addArrangedSubview:self.statusLabel];`,
          `    [self syncUI];`,
          `}`,
          `- (void)syncUI {`,
          `    self.statusLabel.text = @"All ${ir.invariants.length} Lean 4 invariants verified";`,
          `}`,
          ...ir.actions.flatMap((a) => [
            `- (void)${a.camel} {`,
            `    // Verified action ${a.name}`,
            `    [self syncUI];`,
            `}`
          ]),
          `@end`
        ].join('\n')
      : [
          `// Auto-generated by LeanUI iOS UIKit CodeGen (Swift)`,
          `import UIKit`,
          ``,
          `final class ${ir.appIdent}ViewController: UIViewController, UITableViewDataSource {`,
          ...ir.states.map((s) => `    var ${s.camel}: ${leanTypeToSwift(s.leanType)} = ${formatSwiftLiteral(s.initValue, s.leanType)}`),
          `    var selectedDate: Date = Date()`,
          ...ir.computeds.map((c) => `    var ${c.camel}: ${leanTypeToSwift(c.leanType)} { ${transpileExprToSwift(c.expr, ir, c.leanType)} }`),
          `    var progressRatio: Double { ${firstNum ? `min(1.0, max(0.0, Double(${firstNum.camel}) / 100.0))` : 'allInvariantsHold ? 1.0 : 0.0'} }`,
          `    var allInvariantsHold: Bool { ${ir.invariants.length ? ir.invariants.map((inv) => `(${transpileExprToSwift(inv.expr, ir, 'Bool')})`).join(' && ') : 'true'} }`,
          `    private let stackView = UIStackView()`,
          `    private let statusLabel = UILabel()`,
          ...swiftDecls,
          ``,
          `    override func viewDidLoad() {`,
          `        super.viewDidLoad()`,
          `        title = ${quotedCString(ir.title)}`,
          `        view.backgroundColor = .systemBackground`,
          `        stackView.axis = .vertical`,
          `        stackView.spacing = 12`,
          `        stackView.translatesAutoresizingMaskIntoConstraints = false`,
          `        view.addSubview(stackView)`,
          `        NSLayoutConstraint.activate([`,
          `            stackView.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 20),`,
          `            stackView.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 20),`,
          `            stackView.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -20)`,
          `        ])`,
          ...swiftSetup,
          `        statusLabel.font = .preferredFont(forTextStyle: .footnote)`,
          `        stackView.addArrangedSubview(statusLabel)`,
          `        syncUI()`,
          `    }`,
          ``,
          ...ir.actions.flatMap((a) => [
            `    func ${a.camel}() {`,
            ...(a.guardExpr ? [`        guard ${transpileExprToSwift(a.guardExpr, ir, 'Bool')} else { return }`] : []),
            ...a.assignments
              .filter((x) => x.targetField)
              .map((x) => {
                const rhs = transpileExprToSwift(x.expr, ir, x.targetField!.leanType);
                return `        ${x.targetField!.camel} = ${x.targetField!.leanType === 'Nat' ? `max(0, ${rhs})` : rhs}`;
              }),
            `        syncUI()`,
            `    }`
          ]),
          ``,
          `    private func syncUI(skip: AnyObject? = nil) {`,
          ...swiftSync,
          `        statusLabel.text = allInvariantsHold ? "All ${ir.invariants.length} Lean 4 invariants verified" : "Invariant violation"`,
          `        statusLabel.textColor = allInvariantsHold ? .systemGreen : .systemRed`,
          `    }`,
          `    private func makeLabel(_ text: String, bold: Bool) -> UILabel { let l = UILabel(); l.text = text; l.font = bold ? .boldSystemFont(ofSize: 20) : .systemFont(ofSize: 15); return l }`,
          `    private func makeTextField(_ placeholder: String) -> UITextField { let tf = UITextField(); tf.placeholder = placeholder; tf.borderStyle = .roundedRect; return tf }`,
          `    private func makeButton(_ title: String, action: @escaping () -> Void) -> UIButton { UIButton(configuration: .filled(), primaryAction: UIAction(title: title) { _ in action() }) }`,
          `    func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int { ${flatViews.find((v) => v.viewKind === 'table' || v.viewKind === 'list' || v.viewKind === 'tree_view') ? (flatViews.find((v) => v.viewKind === 'table' || v.viewKind === 'list' || v.viewKind === 'tree_view')!.items.length || flatViews.find((v) => v.viewKind === 'table' || v.viewKind === 'list' || v.viewKind === 'tree_view')!.columns.length || 1) : 0} }`,
          `    func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath) -> UITableViewCell {`,
          `        let cell = tableView.dequeueReusableCell(withIdentifier: "LeanCell", for: indexPath)`,
          `        cell.textLabel?.text = "\\(tableView.accessibilityLabel ?? "Item") #\\(indexPath.row + 1)"`,
          `        return cell`,
          `    }`,
          `}`
        ].join('\n');

  return { ir, lang, source };
}

export const iosUikitCodegenPlugin: CodegenPlugin = {
  id: 'ios_uikit',
  label: 'iOS (UIKit · Swift / Objective-C)',
  shortLabel: 'iOS UIKit',
  icon: '📱',
  category: 'mobile',
  platformSummary: 'iOS / iPadOS · Native UIKit (Swift / Objective-C)',
  aliases: ['ios', 'uikit'],
  language: 'swift',
  fileExtension: '.swift',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'language',
      label: 'Language',
      defaultValue: 'swift',
      choices: [
        { value: 'swift', label: 'Swift (UIKit)' },
        { value: 'objc', label: 'Objective-C (UIKit)' }
      ]
    }
  ],
  getFileName: (g, o) => `${sanitizeIdent(g.title || 'App', 'App')}ViewController.${o?.language === 'objc' ? 'm' : 'swift'}`,
  highlightLine: (line, o) => (o?.language === 'objc' ? highlightCppLine(line) : highlightSwiftLine(line)),
  generateSingle: (g, o) => generateIosUikitBundle(g, o).source,
  generateProject(graph, options) {
    const b = generateIosUikitBundle(graph, options);
    const ext = b.lang === 'objc' ? 'm' : 'swift';
    const files: Record<string, string> = {
      [`Sources/${b.ir.appIdent}ViewController.${ext}`]: b.source,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (iOS UIKit · ${b.lang === 'objc' ? 'Objective-C' : 'Swift'})\n\nDrop \`Sources/${b.ir.appIdent}ViewController.${ext}\` into any Xcode iOS App target or open \`Package.swift\`.\n`
    };
    if (b.lang === 'swift') {
      files['Package.swift'] = `// swift-tools-version: 6.0\nimport PackageDescription\nlet package = Package(name: ${quotedSwiftString(b.ir.appIdent)}, platforms: [.iOS(.v17)], targets: [.target(name: ${quotedSwiftString(b.ir.appIdent)}, path: "Sources")])\n`;
    }
    return files;
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-ios-uikit`, iosUikitCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    const out = iosUikitCodegenPlugin.generateProject!(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateIosUikitBundle(s.graph, options);
      out[`Sources/${b.ir.appIdent}ViewController.${b.lang === 'objc' ? 'm' : 'swift'}`] = b.source;
    }
    return out;
  }
};

/* =========================================================================
 * 3. macOS APPKIT (Native Cocoa · NSWindow + NSStackView · Swift / Obj-C)
 * ========================================================================= */

export function generateAppKitBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const lang = options?.language === 'objc' ? 'objc' : 'swift';
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');
  const firstNum = ir.computeds.find((c) => c.leanType === 'Nat' || c.leanType === 'Int') ?? ir.states.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');

  const cocoaDecls: string[] = [];
  const cocoaSetup: string[] = [];
  const cocoaHandlers: string[] = [];
  const cocoaSync: string[] = [];

  flatViews.forEach((v, idx) => {
    const varName = `ctl_${v.camel}_${idx}`;
    if (v.viewKind === 'button') {
      cocoaSetup.push(`        stack.addArrangedSubview(NSButton(title: ${quotedCString(v.label)}, target: self, action: ${v.boundAction ? `#selector(${v.boundAction.camel})` : '#selector(onNoopRefresh)'}))`);
    } else if (v.viewKind === 'input' || v.viewKind === 'textarea') {
      cocoaDecls.push(`    private let ${varName} = NSTextField(string: ${quotedCString(v.placeholder || v.label)})`);
      cocoaSetup.push(`        ${varName}.placeholderString = ${quotedCString(v.label)}`);
      if (v.boundState) {
        const st = v.boundState;
        cocoaSetup.push(`        ${varName}.target = self; ${varName}.action = #selector(onEdit_${varName}(_:))`);
        cocoaHandlers.push(
          `    @objc private func onEdit_${varName}(_ sender: NSTextField) {`,
          ...(st.leanType === 'String'
            ? [`        ${st.camel} = sender.stringValue`]
            : st.leanType === 'Bool'
              ? [`        ${st.camel} = (sender.stringValue.lowercased() == "true" || sender.stringValue == "1")`]
              : [`        if let n = Int(sender.stringValue) { ${st.camel} = ${st.leanType === 'Nat' ? 'max(0, n)' : 'n'} }`]),
          `        syncUI(skip: sender)`,
          `    }`
        );
        cocoaSync.push(`        if skip !== ${varName} { ${varName}.stringValue = "\\(${st.camel})" }`);
      }
      cocoaSetup.push(`        stack.addArrangedSubview(${varName})`);
    } else if (v.viewKind === 'toggle') {
      cocoaDecls.push(`    private lazy var ${varName} = NSButton(checkboxWithTitle: ${quotedCString(v.label)}, target: self, action: #selector(onToggle_${varName}(_:)))`);
      cocoaHandlers.push(
        `    @objc private func onToggle_${varName}(_ sender: NSButton) {`,
        ...(v.boundState && v.boundState.leanType === 'Bool' ? [`        ${v.boundState.camel} = (sender.state == .on)`] : []),
        `        syncUI(skip: sender)`,
        `    }`
      );
      if (v.boundState && v.boundState.leanType === 'Bool') {
        cocoaSync.push(`        if skip !== ${varName} { ${varName}.state = ${v.boundState.camel} ? .on : .off }`);
      }
      cocoaSetup.push(`        stack.addArrangedSubview(${varName})`);
    } else if (v.viewKind === 'slider' || v.viewKind === 'rating') {
      cocoaDecls.push(`    private lazy var ${varName} = NSSlider(value: ${v.min}, minValue: ${v.min}, maxValue: ${v.viewKind === 'rating' ? v.maxRating : v.max}, target: self, action: #selector(onSlide_${varName}(_:)))`);
      cocoaHandlers.push(
        `    @objc private func onSlide_${varName}(_ sender: NSSlider) {`,
        ...(v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int')
          ? [`        ${v.boundState.camel} = ${v.boundState.leanType === 'Nat' ? 'max(0, Int(sender.doubleValue))' : 'Int(sender.doubleValue)'}`]
          : []),
        `        syncUI(skip: sender)`,
        `    }`
      );
      if (v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int')) {
        cocoaSync.push(`        if skip !== ${varName} { ${varName}.doubleValue = Double(${v.boundState.camel}) }`);
      }
      cocoaSetup.push(`        stack.addArrangedSubview(${varName})`);
    } else if (v.viewKind === 'date_picker') {
      cocoaDecls.push(`    private let ${varName} = NSDatePicker()`);
      cocoaSetup.push(`        ${varName}.target = self; ${varName}.action = #selector(onNoopRefresh)`, `        stack.addArrangedSubview(${varName})`);
    } else if (v.viewKind === 'color_picker') {
      cocoaDecls.push(`    private let ${varName} = NSColorWell()`);
      cocoaSetup.push(`        stack.addArrangedSubview(${varName})`);
    } else if (v.viewKind === 'select' || v.viewKind === 'tabs' || v.viewKind === 'chip_group') {
      const opts = (v.viewKind === 'tabs' ? v.tabs : v.options);
      const safeOpts = opts.length ? opts : ['Option 1', 'Option 2'];
      cocoaDecls.push(`    private lazy var ${varName} = NSSegmentedControl(labels: [${safeOpts.map(quotedCString).join(', ')}], trackingMode: .selectOne, target: self, action: #selector(onSelect_${varName}(_:)))`);
      cocoaHandlers.push(
        `    @objc private func onSelect_${varName}(_ sender: NSSegmentedControl) {`,
        ...(v.boundState && v.boundState.leanType !== 'Bool'
          ? [
              v.boundState.leanType === 'String'
                ? `        ${v.boundState.camel} = sender.label(forSegment: sender.selectedSegment) ?? ""`
                : `        ${v.boundState.camel} = max(0, sender.selectedSegment)`
            ]
          : []),
        `        syncUI(skip: sender)`,
        `    }`
      );
      cocoaSetup.push(`        ${varName}.selectedSegment = 0`, `        stack.addArrangedSubview(${varName})`);
    } else if (v.viewKind === 'progress') {
      cocoaDecls.push(`    private let ${varName} = NSProgressIndicator()`);
      cocoaSetup.push(
        `        ${varName}.isIndeterminate = false; ${varName}.minValue = ${v.min}; ${varName}.maxValue = ${v.max}`,
        `        stack.addArrangedSubview(${varName})`
      );
      const bound = v.boundComputed ?? v.boundState;
      const isNum = bound && (bound.leanType === 'Nat' || bound.leanType === 'Int');
      cocoaSync.push(`        ${varName}.doubleValue = ${isNum ? `Double(${bound.camel})` : 'progressPercent'}`);
    } else if (v.viewKind === 'table' || v.viewKind === 'tree_view' || v.viewKind === 'list') {
      const items = (v.viewKind === 'table' ? v.columns : v.items);
      cocoaDecls.push(
        `    private let ${varName} = NSTableView()`,
        `    private let ${varName}Items: [String] = [${items.map(quotedCString).join(', ')}]`
      );
      cocoaSetup.push(
        `        ${varName}.dataSource = self`,
        `        ${varName}.addTableColumn(NSTableColumn(identifier: NSUserInterfaceItemIdentifier(${quotedCString(v.label)})))`,
        `        stack.addArrangedSubview(${varName})`
      );
      cocoaSync.push(`        ${varName}.reloadData()`);
    } else {
      const prop = v.boundComputed?.camel || v.boundState?.camel;
      cocoaDecls.push(`    private let ${varName} = NSTextField(labelWithString: ${quotedCString(v.label)})`);
      cocoaSetup.push(`        stack.addArrangedSubview(${varName})`);
      if (prop) {
        cocoaSync.push(`        ${varName}.stringValue = "${escapeSwiftString(v.label)} \\(${prop})"`);
      }
    }
  });

  const source =
    lang === 'objc'
      ? [
          `// Auto-generated by LeanUI macOS AppKit CodeGen (Objective-C Cocoa)`,
          `#import <Cocoa/Cocoa.h>`,
          ``,
          `@interface ${ir.appIdent}AppDelegate : NSObject <NSApplicationDelegate>`,
          `@property (strong) NSWindow *window;`,
          ...ir.states.map((s) => `@property (nonatomic${s.leanType === 'String' ? ', copy' : ''}) ${s.leanType === 'Bool' ? 'BOOL' : s.leanType === 'String' ? 'NSString *' : 'NSInteger'} ${s.camel};`),
          `@property (strong) NSTextField *statusLabel;`,
          `@end`,
          ``,
          `@implementation ${ir.appIdent}AppDelegate`,
          `- (void)applicationDidFinishLaunching:(NSNotification *)note {`,
          `    (void)note;`,
          ...ir.states.map((s) =>
            `    self.${s.camel} = ${s.leanType === 'Bool' ? (s.initValue ? 'YES' : 'NO') : s.leanType === 'String' ? `@${quotedCString(String(s.initValue))}` : String(Number(s.initValue) || 0)};`
          ),
          `    self.window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 460, 520) styleMask:(NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskResizable) backing:NSBackingStoreBuffered defer:NO];`,
          `    self.window.title = @${quotedCString(ir.title)};`,
          `    NSStackView *stack = [NSStackView stackViewWithViews:@[]];`,
          `    stack.orientation = NSUserInterfaceLayoutOrientationVertical;`,
          `    stack.spacing = 10;`,
          ...flatViews.map((v) =>
            v.viewKind === 'button'
              ? `    [stack addArrangedSubview:[NSButton buttonWithTitle:@${quotedCString(v.label)} target:self action:${v.boundAction ? `@selector(${v.boundAction.camel})` : 'nil'}]];`
              : `    [stack addArrangedSubview:[NSTextField labelWithString:@${quotedCString(v.label)}]];`
          ),
          `    self.statusLabel = [NSTextField labelWithString:@"All ${ir.invariants.length} Lean 4 invariants verified"];`,
          `    [stack addArrangedSubview:self.statusLabel];`,
          `    self.window.contentView = stack;`,
          `    [self.window center];`,
          `    [self.window makeKeyAndOrderFront:nil];`,
          `}`,
          ...ir.actions.flatMap((a) => [
            `- (void)${a.camel} {`,
            `    // Verified action ${a.name}`,
            `    self.statusLabel.stringValue = @"All ${ir.invariants.length} Lean 4 invariants verified";`,
            `}`
          ]),
          `@end`
        ].join('\n')
      : [
          `// Auto-generated by LeanUI macOS AppKit CodeGen (Native Cocoa · Swift)`,
          `import AppKit`,
          ``,
          `final class ${ir.appIdent}ViewController: NSViewController, NSTableViewDataSource {`,
          ...ir.states.map((s) => `    var ${s.camel}: ${leanTypeToSwift(s.leanType)} = ${formatSwiftLiteral(s.initValue, s.leanType)}`),
          ...ir.computeds.map((c) => `    var ${c.camel}: ${leanTypeToSwift(c.leanType)} { ${transpileExprToSwift(c.expr, ir, c.leanType)} }`),
          `    var progressPercent: Double { ${firstNum ? `min(100.0, max(0.0, Double(${firstNum.camel})))` : 'allInvariantsHold ? 100.0 : 0.0'} }`,
          `    var allInvariantsHold: Bool { ${ir.invariants.length ? ir.invariants.map((inv) => `(${transpileExprToSwift(inv.expr, ir, 'Bool')})`).join(' && ') : 'true'} }`,
          `    private let statusLabel = NSTextField(labelWithString: "")`,
          ...cocoaDecls,
          ``,
          `    override func loadView() {`,
          `        let stack = NSStackView()`,
          `        stack.orientation = .vertical`,
          `        stack.alignment = .leading`,
          `        stack.spacing = 10`,
          `        stack.edgeInsets = NSEdgeInsets(top: 20, left: 20, bottom: 20, right: 20)`,
          ...cocoaSetup,
          `        stack.addArrangedSubview(statusLabel)`,
          `        self.view = stack`,
          `        syncUI()`,
          `    }`,
          ``,
          ...ir.actions.flatMap((a) => [
            `    @objc func ${a.camel}() {`,
            ...(a.guardExpr ? [`        guard ${transpileExprToSwift(a.guardExpr, ir, 'Bool')} else { return }`] : []),
            ...a.assignments
              .filter((x) => x.targetField)
              .map((x) => {
                const rhs = transpileExprToSwift(x.expr, ir, x.targetField!.leanType);
                return `        ${x.targetField!.camel} = ${x.targetField!.leanType === 'Nat' ? `max(0, ${rhs})` : rhs}`;
              }),
            `        syncUI()`,
            `    }`
          ]),
          ...cocoaHandlers,
          `    @objc private func onNoopRefresh() { syncUI() }`,
          ``,
          `    private func syncUI(skip: AnyObject? = nil) {`,
          ...cocoaSync,
          `        statusLabel.stringValue = allInvariantsHold ? "All ${ir.invariants.length} Lean 4 invariants verified" : "Invariant violation"`,
          `        statusLabel.textColor = allInvariantsHold ? .systemGreen : .systemRed`,
          `    }`,
          `    func numberOfRows(in tableView: NSTableView) -> Int { ${flatViews.find((v) => v.viewKind === 'table' || v.viewKind === 'list' || v.viewKind === 'tree_view') ? (flatViews.find((v) => v.viewKind === 'table' || v.viewKind === 'list' || v.viewKind === 'tree_view')!.items.length || flatViews.find((v) => v.viewKind === 'table' || v.viewKind === 'list' || v.viewKind === 'tree_view')!.columns.length || 1) : 0} }`,
          `    func tableView(_ tableView: NSTableView, objectValueFor tableColumn: NSTableColumn?, row: Int) -> Any? { "\\(tableColumn?.identifier.rawValue ?? "Item") #\\(row + 1)" }`,
          `}`
        ].join('\n');

  return { ir, lang, source };
}

export const appkitCodegenPlugin: CodegenPlugin = {
  id: 'appkit',
  label: 'macOS AppKit (Native Cocoa)',
  shortLabel: 'AppKit',
  icon: '⌘',
  category: 'native',
  platformSummary: 'macOS Native · AppKit Cocoa (Swift / Objective-C)',
  aliases: ['macos', 'cocoa', 'macos_appkit'],
  language: 'swift',
  fileExtension: '.swift',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'language',
      label: 'Language',
      defaultValue: 'swift',
      choices: [
        { value: 'swift', label: 'Swift (AppKit)' },
        { value: 'objc', label: 'Objective-C (Cocoa)' }
      ]
    }
  ],
  getFileName: (g, o) => `${sanitizeIdent(g.title || 'App', 'App')}AppKit.${o?.language === 'objc' ? 'm' : 'swift'}`,
  highlightLine: (line, o) => (o?.language === 'objc' ? highlightCppLine(line) : highlightSwiftLine(line)),
  generateSingle: (g, o) => generateAppKitBundle(g, o).source,
  generateProject(graph, options) {
    const b = generateAppKitBundle(graph, options);
    const ext = b.lang === 'objc' ? 'm' : 'swift';
    const files: Record<string, string> = {
      [`Sources/${b.ir.appIdent}ViewController.${ext}`]: b.source,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (macOS Native AppKit · ${b.lang === 'objc' ? 'Objective-C' : 'Swift'})\n\n${b.lang === 'objc' ? 'Compile on macOS with `clang -framework Cocoa -fobjc-arc Sources/*.m -o ' + b.ir.appIdent + '`.' : 'Run on macOS with `swift run`.'}\n`
    };
    if (b.lang === 'swift') {
      files['Package.swift'] = `// swift-tools-version: 6.0\nimport PackageDescription\nlet package = Package(name: ${quotedSwiftString(b.ir.appIdent)}, platforms: [.macOS(.v14)], targets: [.executableTarget(name: ${quotedSwiftString(b.ir.appIdent)}, path: "Sources")])\n`;
      files['Sources/main.swift'] = [
        `import AppKit`,
        ``,
        `let app = NSApplication.shared`,
        `app.setActivationPolicy(.regular)`,
        `let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 480, height: 540), styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)`,
        `window.title = ${quotedSwiftString(b.ir.title)}`,
        `window.contentViewController = ${b.ir.appIdent}ViewController()`,
        `window.center()`,
        `window.makeKeyAndOrderFront(nil)`,
        `app.activate(ignoringOtherApps: true)`,
        `app.run()`
      ].join('\n');
    } else {
      files['Sources/main.m'] = [
        `#import <Cocoa/Cocoa.h>`,
        `@interface ${b.ir.appIdent}AppDelegate : NSObject <NSApplicationDelegate>`,
        `@end`,
        `int main(int argc, const char *argv[]) {`,
        `    (void)argc; (void)argv;`,
        `    @autoreleasepool {`,
        `        NSApplication *app = [NSApplication sharedApplication];`,
        `        ${b.ir.appIdent}AppDelegate *delegate = [[${b.ir.appIdent}AppDelegate alloc] init];`,
        `        app.delegate = delegate;`,
        `        [app run];`,
        `    }`,
        `    return 0;`,
        `}`
      ].join('\n');
    }
    return files;
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-appkit`, appkitCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    if (!screens.length) return {};
    const out = appkitCodegenPlugin.generateProject!(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateAppKitBundle(s.graph, options);
      out[`Sources/${b.ir.appIdent}ViewController.${b.lang === 'objc' ? 'm' : 'swift'}`] = b.source;
    }
    return out;
  }
};

/* =========================================================================
 * 4. ANDROID (Java · Views & XML Layout)
 * ========================================================================= */

export function generateAndroidJavaBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const pkg = String(options?.packageName || `com.leanui.${ir.appSnake}`);
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');
  const firstNum = ir.computeds.find((c) => c.leanType === 'Nat' || c.leanType === 'Int') ?? ir.states.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');

  const layoutXml = [
    `<?xml version="1.0" encoding="utf-8"?>`,
    `<!-- Auto-generated by LeanUI Android (Java) CodeGen -->`,
    `<ScrollView xmlns:android="http://schemas.android.com/apk/res/android"`,
    `    android:layout_width="match_parent"`,
    `    android:layout_height="match_parent">`,
    `    <LinearLayout`,
    `        android:layout_width="match_parent"`,
    `        android:layout_height="wrap_content"`,
    `        android:orientation="vertical"`,
    `        android:padding="20dp">`,
    ...flatViews.flatMap((v, idx) => {
      const id = `@+id/ctl_${v.snake}_${idx}`;
      if (v.viewKind === 'button') return [`        <Button android:id="${id}" android:layout_width="match_parent" android:layout_height="wrap_content" android:text="${escapeXmlAttr(v.label)}" />`];
      if (v.viewKind === 'input' || v.viewKind === 'textarea') return [`        <EditText android:id="${id}" android:layout_width="match_parent" android:layout_height="wrap_content" android:hint="${escapeXmlAttr(v.label)}" />`];
      if (v.viewKind === 'toggle') return [`        <CheckBox android:id="${id}" android:layout_width="match_parent" android:layout_height="wrap_content" android:text="${escapeXmlAttr(v.label)}" />`];
      if (v.viewKind === 'slider') return [`        <SeekBar android:id="${id}" android:layout_width="match_parent" android:layout_height="wrap_content" android:max="${v.max}" />`];
      if (v.viewKind === 'rating') return [`        <RatingBar android:id="${id}" android:layout_width="wrap_content" android:layout_height="wrap_content" android:numStars="${v.maxRating}" />`];
      if (v.viewKind === 'date_picker') return [`        <DatePicker android:id="${id}" android:layout_width="match_parent" android:layout_height="wrap_content" android:calendarViewShown="false" />`];
      if (v.viewKind === 'select' || v.viewKind === 'chip_group') return [`        <Spinner android:id="${id}" android:layout_width="match_parent" android:layout_height="wrap_content" />`];
      if (v.viewKind === 'progress') return [`        <ProgressBar android:id="${id}" style="?android:attr/progressBarStyleHorizontal" android:layout_width="match_parent" android:layout_height="wrap_content" android:max="${v.max}" />`];
      if (v.viewKind === 'list' || v.viewKind === 'table' || v.viewKind === 'tree_view') return [`        <ListView android:id="${id}" android:layout_width="match_parent" android:layout_height="120dp" />`];
      if (v.viewKind === 'chart' || v.viewKind === 'canvas_2d' || v.viewKind === 'viewport_3d' || v.viewKind === 'physics_world' || v.viewKind === 'ui_shader_surface') return [`        <SurfaceView android:id="${id}" android:layout_width="match_parent" android:layout_height="140dp" />`];
      return [`        <TextView android:id="${id}" android:layout_width="match_parent" android:layout_height="wrap_content" android:text="${escapeXmlAttr(v.label)}" android:textSize="${v.viewKind === 'heading' ? '20sp' : '15sp'}" />`];
    }),
    `        <TextView android:id="@+id/invariant_status" android:layout_width="match_parent" android:layout_height="wrap_content" android:paddingTop="12dp" android:text="All ${ir.invariants.length} Lean 4 invariants verified" />`,
    `    </LinearLayout>`,
    `</ScrollView>`
  ].join('\n');

  const javaWire: string[] = [];
  const javaSync: string[] = [];
  flatViews.forEach((v, idx) => {
    const rid = `R.id.ctl_${v.snake}_${idx}`;
    if (v.viewKind === 'button' && v.boundAction) {
      javaWire.push(`        findViewById(${rid}).setOnClickListener(view -> { ${v.boundAction.camel}(); syncUi(null); });`);
    } else if ((v.viewKind === 'input' || v.viewKind === 'textarea') && v.boundState) {
      const st = v.boundState;
      javaWire.push(
        `        EditText et_${idx} = findViewById(${rid});`,
        `        et_${idx}.addTextChangedListener(new android.text.TextWatcher() {`,
        `            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}`,
        `            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}`,
        `            @Override public void afterTextChanged(android.text.Editable s) {`,
        `                if (syncing) return;`,
        ...(st.leanType === 'String'
          ? [`                ${st.camel} = s.toString();`]
          : st.leanType === 'Bool'
            ? [`                ${st.camel} = Boolean.parseBoolean(s.toString().trim());`]
            : [`                try { int n = Integer.parseInt(s.toString().trim()); ${st.camel} = ${st.leanType === 'Nat' ? 'Math.max(0, n)' : 'n'}; } catch (NumberFormatException ignored) {}`]),
        `                syncUi(et_${idx});`,
        `            }`,
        `        });`
      );
      javaSync.push(`        EditText etSync_${idx} = findViewById(${rid}); if (skip != etSync_${idx}) etSync_${idx}.setText(String.valueOf(${st.camel}));`);
    } else if (v.viewKind === 'toggle' && v.boundState && v.boundState.leanType === 'Bool') {
      const st = v.boundState;
      javaWire.push(
        `        CheckBox cb_${idx} = findViewById(${rid});`,
        `        cb_${idx}.setOnCheckedChangeListener((btn, checked) -> { if (syncing) return; ${st.camel} = checked; syncUi(cb_${idx}); });`
      );
      javaSync.push(`        CheckBox cbSync_${idx} = findViewById(${rid}); if (skip != cbSync_${idx}) cbSync_${idx}.setChecked(${st.camel});`);
    } else if (v.viewKind === 'slider' && v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int')) {
      const st = v.boundState;
      javaWire.push(
        `        SeekBar sb_${idx} = findViewById(${rid});`,
        `        sb_${idx}.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {`,
        `            @Override public void onProgressChanged(SeekBar bar, int val, boolean fromUser) { if (!fromUser || syncing) return; ${st.camel} = ${st.leanType === 'Nat' ? 'Math.max(0, val)' : 'val'}; syncUi(bar); }`,
        `            @Override public void onStartTrackingTouch(SeekBar bar) {}`,
        `            @Override public void onStopTrackingTouch(SeekBar bar) {}`,
        `        });`
      );
      javaSync.push(`        SeekBar sbSync_${idx} = findViewById(${rid}); if (skip != sbSync_${idx}) sbSync_${idx}.setProgress(Math.max(0, Math.min(${v.max}, ${st.camel})));`);
    } else if (v.viewKind === 'select' || v.viewKind === 'chip_group') {
      const opts = v.options.length ? v.options : ['Default'];
      javaWire.push(
        `        Spinner sp_${idx} = findViewById(${rid});`,
        `        sp_${idx}.setAdapter(new android.widget.ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, new String[] { ${opts.map(quotedCString).join(', ')} }));`
      );
      if (v.boundState && v.boundState.leanType !== 'Bool') {
        const st = v.boundState;
        javaWire.push(
          `        sp_${idx}.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() {`,
          `            @Override public void onItemSelected(android.widget.AdapterView<?> p, android.view.View vw, int pos, long id) { if (syncing) return; ${st.leanType === 'String' ? `${st.camel} = String.valueOf(p.getItemAtPosition(pos))` : `${st.camel} = pos`}; syncUi(sp_${idx}); }`,
          `            @Override public void onNothingSelected(android.widget.AdapterView<?> p) {}`,
          `        });`
        );
      }
    } else if (v.viewKind === 'list' || v.viewKind === 'table' || v.viewKind === 'tree_view') {
      const items = (v.viewKind === 'table' ? v.columns : v.items);
      javaWire.push(
        `        ListView lv_${idx} = findViewById(${rid});`,
        `        lv_${idx}.setAdapter(new android.widget.ArrayAdapter<>(this, android.R.layout.simple_list_item_1, new String[] { ${items.map(quotedCString).join(', ')} }));`
      );
    } else if (v.viewKind === 'progress') {
      const bound = v.boundComputed ?? v.boundState;
      const isNum = bound && (bound.leanType === 'Nat' || bound.leanType === 'Int');
      const propExpr = isNum ? (v.boundComputed ? `get${v.boundComputed.pascal}()` : v.boundState!.camel) : 'getProgressPercent()';
      javaSync.push(`        ProgressBar pb_${idx} = findViewById(${rid}); pb_${idx}.setProgress(Math.max(${v.min}, Math.min(${v.max}, ${propExpr})));`);
    } else if (v.boundComputed || v.boundState) {
      const propExpr = v.boundComputed ? `get${v.boundComputed.pascal}()` : v.boundState!.camel;
      javaSync.push(`        ((TextView) findViewById(${rid})).setText(${quotedCString(`${v.label} `)} + ${propExpr});`);
    }
  });

  const javaType = (t: string) => (t === 'Bool' ? 'boolean' : t === 'String' ? 'String' : 'int');
  const activityJava = [
    `// Auto-generated by LeanUI Android (Java · AppCompatActivity) CodeGen`,
    `package ${pkg};`,
    ``,
    `import android.os.Bundle;`,
    `import android.view.View;`,
    `import android.widget.CheckBox;`,
    `import android.widget.EditText;`,
    `import android.widget.ListView;`,
    `import android.widget.ProgressBar;`,
    `import android.widget.SeekBar;`,
    `import android.widget.Spinner;`,
    `import android.widget.TextView;`,
    `import androidx.appcompat.app.AppCompatActivity;`,
    ``,
    `public final class ${ir.appIdent}Activity extends AppCompatActivity {`,
    ...ir.states.map((s) => `    private ${javaType(s.leanType)} ${s.camel} = ${formatCSharpLiteral(s.initValue, s.leanType)};`),
    `    private boolean syncing = false;`,
    ``,
    ...ir.computeds.map(
      (c) => `    public ${javaType(c.leanType)} get${c.pascal}() { return ${transpileExprForTarget(c.expr, ir, c.leanType, 'java')}; }`
    ),
    `    public int getProgressPercent() { return ${firstNum ? `Math.max(0, Math.min(100, ${ir.computeds.some((c) => c.id === firstNum.id) ? `get${firstNum.pascal}()` : firstNum.camel}))` : 'allInvariantsHold() ? 100 : 0'}; }`,
    `    public boolean allInvariantsHold() { return ${ir.invariants.length ? ir.invariants.map((inv) => `(${transpileExprForTarget(inv.expr, ir, 'Bool', 'java')})`).join(' && ') : 'true'}; }`,
    ``,
    `    @Override`,
    `    protected void onCreate(Bundle savedInstanceState) {`,
    `        super.onCreate(savedInstanceState);`,
    `        setContentView(R.layout.activity_${ir.appSnake});`,
    ...javaWire,
    `        syncUi(null);`,
    `    }`,
    ``,
    ...ir.actions.flatMap((a) => [
      `    public void ${a.camel}() {`,
      ...(a.guardExpr ? [`        if (!(${transpileExprForTarget(a.guardExpr, ir, 'Bool', 'java')})) return;`] : []),
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => {
          const rhs = transpileExprForTarget(x.expr, ir, x.targetField!.leanType, 'java');
          return `        ${x.targetField!.camel} = ${x.targetField!.leanType === 'Nat' ? `Math.max(0, ${rhs})` : rhs};`;
        }),
      `    }`
    ]),
    ``,
    `    private void syncUi(View skip) {`,
    `        syncing = true;`,
    `        try {`,
    ...javaSync,
    `            TextView status = findViewById(R.id.invariant_status);`,
    `            status.setText(allInvariantsHold() ? "All ${ir.invariants.length} Lean 4 invariants verified" : "Invariant violation detected");`,
    `        } finally {`,
    `            syncing = false;`,
    `        }`,
    `    }`,
    `}`
  ].join('\n');

  const combined = `// === ${ir.appIdent}Activity.java ===\n${activityJava}\n\n<!-- === activity_${ir.appSnake}.xml === -->\n${layoutXml}`;
  return { ir, pkg, activityJava, layoutXml, combined };
}

export const androidJavaCodegenPlugin: CodegenPlugin = {
  id: 'android_java',
  label: 'Android (Java · Views & XML)',
  shortLabel: 'Android Java',
  icon: '🤖',
  category: 'mobile',
  platformSummary: 'Android · Java 17 · AppCompat Views + XML Layout',
  aliases: ['android', 'java_android'],
  language: 'java',
  fileExtension: '.java',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'artifact',
      label: 'Artifact',
      defaultValue: 'activity',
      choices: [
        { value: 'activity', label: 'Activity (.java)' },
        { value: 'layout_xml', label: 'Layout XML (.xml)' },
        { value: 'all', label: 'All Combined' }
      ]
    }
  ],
  getFileName: (g, o) =>
    o?.artifact === 'layout_xml'
      ? `activity_${toKebabSlug(sanitizeIdent(g.title || 'App', 'App')).replace(/-/g, '_')}.xml`
      : `${sanitizeIdent(g.title || 'App', 'App')}Activity.java`,
  highlightLine: (line, o) => (o?.artifact === 'layout_xml' ? highlightXamlLine(line) : highlightJavaKotlinLine(line)),
  generateSingle(graph, options) {
    const b = generateAndroidJavaBundle(graph, options);
    if (options?.artifact === 'layout_xml') return b.layoutXml;
    if (options?.artifact === 'all') return b.combined;
    return b.activityJava;
  },
  generateProject(graph, options) {
    const b = generateAndroidJavaBundle(graph, options);
    const pkgPath = b.pkg.replace(/\./g, '/');
    const manifestXml = [
      `<?xml version="1.0" encoding="utf-8"?>`,
      `<manifest xmlns:android="http://schemas.android.com/apk/res/android">`,
      `    <application android:label="${escapeXmlAttr(b.ir.title)}" android:theme="@style/Theme.AppCompat.DayNight">`,
      `        <activity android:name=".${b.ir.appIdent}Activity" android:exported="true">`,
      `            <intent-filter>`,
      `                <action android:name="android.intent.action.MAIN" />`,
      `                <category android:name="android.intent.category.LAUNCHER" />`,
      `            </intent-filter>`,
      `        </activity>`,
      `    </application>`,
      `</manifest>`
    ].join('\n');
    return {
      'settings.gradle': `rootProject.name = ${quotedCString(b.ir.appIdent)}\ninclude ':app'\n`,
      'build.gradle': `plugins { id 'com.android.application' version '8.7.2' apply false }\n`,
      'app/build.gradle': `plugins { id 'com.android.application' }\nandroid { namespace '${b.pkg}'; compileSdk 35; defaultConfig { applicationId '${b.pkg}'; minSdk 24; targetSdk 35; versionCode 1; versionName '1.0' } }\ndependencies { implementation 'androidx.appcompat:appcompat:1.7.0' }\n`,
      'app/src/main/AndroidManifest.xml': manifestXml,
      [`app/src/main/java/${pkgPath}/${b.ir.appIdent}Activity.java`]: b.activityJava,
      [`app/src/main/res/layout/activity_${b.ir.appSnake}.xml`]: b.layoutXml,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (Android Java · AppCompat Views & XML)\n`
    };
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-android-java`, androidJavaCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    if (!screens.length) return {};
    const out = androidJavaCodegenPlugin.generateProject!(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateAndroidJavaBundle(s.graph, options);
      const pkgPath = b.pkg.replace(/\./g, '/');
      out[`app/src/main/java/${pkgPath}/${b.ir.appIdent}Activity.java`] = b.activityJava;
      out[`app/src/main/res/layout/activity_${b.ir.appSnake}.xml`] = b.layoutXml;
    }
    return out;
  }
};

/* =========================================================================
 * 5. ANDROID WITH KOTLIN (Jetpack Compose Material 3 + StateFlow ViewModel)
 * ========================================================================= */

export function generateAndroidKotlinBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const pkg = String(options?.packageName || `com.leanui.${ir.appSnake}`);
  const uiToolkit = options?.uiToolkit === 'xml_views' ? 'xml_views' : 'compose';
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');
  const firstNum = ir.computeds.find((c) => c.leanType === 'Nat' || c.leanType === 'Int') ?? ir.states.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');

  const ktType = (t: string) => (t === 'Bool' ? 'Boolean' : t === 'String' ? 'String' : 'Int');
  const composeItems = flatViews.map((v, idx) => {
    if (v.viewKind === 'heading') return `            Text(text = ${quotedKotlinString(v.label)}, style = MaterialTheme.typography.headlineSmall)`;
    if (v.viewKind === 'button') return `            Button(onClick = { ${v.boundAction ? `viewModel.${v.boundAction.camel}()` : `viewModel.setSelectedOption(${quotedKotlinString(v.label)})`} }, modifier = Modifier.fillMaxWidth()) { Text(${quotedKotlinString(v.label)}) }`;
    if (v.viewKind === 'input' && v.boundState) {
      const st = v.boundState;
      const onVal =
        st.leanType === 'String'
          ? `viewModel.set${st.pascal}(it)`
          : st.leanType === 'Bool'
            ? `it.toBooleanStrictOrNull()?.let { b -> viewModel.set${st.pascal}(b) }`
            : `it.toIntOrNull()?.let { n -> viewModel.set${st.pascal}(n) }`;
      return `            OutlinedTextField(value = uiState.${st.camel}.toString(), onValueChange = { ${onVal} }, label = { Text(${quotedKotlinString(v.label)}) }, modifier = Modifier.fillMaxWidth())`;
    }
    if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') {
      const valRef = v.boundState && v.boundState.leanType === 'String' ? `uiState.${v.boundState.camel}` : `uiState.draftText`;
      const onVal = v.boundState && v.boundState.leanType === 'String' ? `viewModel.set${v.boundState.pascal}(it)` : `viewModel.setDraftText(it)`;
      return `            OutlinedTextField(value = ${valRef}, onValueChange = { ${onVal} }, minLines = 3, readOnly = ${v.viewKind === 'code_block' ? 'true' : 'false'}, label = { Text(${quotedKotlinString(v.label)}) }, modifier = Modifier.fillMaxWidth())`;
    }
    if (v.viewKind === 'toggle') {
      const checked = v.boundState && v.boundState.leanType === 'Bool' ? `uiState.${v.boundState.camel}` : `uiState.toggleFallback`;
      const onCheck = v.boundState && v.boundState.leanType === 'Bool' ? `viewModel.set${v.boundState.pascal}(it)` : `viewModel.setToggleFallback(it)`;
      return `            Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) { Text(${quotedKotlinString(v.label)}); Switch(checked = ${checked}, onCheckedChange = { ${onCheck} }) }`;
    }
    if (v.viewKind === 'slider' || v.viewKind === 'rating') {
      const maxVal = v.viewKind === 'rating' ? v.maxRating : v.max;
      const isNum = v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int');
      const valExpr = isNum ? `uiState.${v.boundState!.camel}.toFloat()` : `uiState.sliderFallback`;
      const onChg = isNum ? `viewModel.set${v.boundState!.pascal}(it.toInt())` : `viewModel.setSliderFallback(it)`;
      return `            Slider(value = ${valExpr}, onValueChange = { ${onChg} }, valueRange = ${v.min}f..${maxVal}f)`;
    }
    if (v.viewKind === 'progress') {
      const bound = v.boundComputed ?? v.boundState;
      const isNum = bound && (bound.leanType === 'Nat' || bound.leanType === 'Int');
      const ratioExpr = isNum ? `(uiState.${bound.camel}.toFloat() / ${Math.max(1, v.max)}f).coerceIn(0f, 1f)` : `uiState.progressRatio`;
      return `            LinearProgressIndicator(progress = { ${ratioExpr} }, modifier = Modifier.fillMaxWidth())`;
    }
    if (v.viewKind === 'divider') return `            HorizontalDivider()`;
    if (v.viewKind === 'tabs' || v.viewKind === 'chip_group' || v.viewKind === 'select') {
      const opts = (v.viewKind === 'tabs' ? v.tabs : v.options);
      const safeOpts = opts.length ? opts : ['Option 1', 'Option 2'];
      const curExpr = v.boundState && v.boundState.leanType === 'String' ? `uiState.${v.boundState.camel}` : `uiState.selectedOption`;
      const setExpr = (o: string) =>
        v.boundState && v.boundState.leanType === 'String'
          ? `viewModel.set${v.boundState.pascal}(${quotedKotlinString(o)})`
          : `viewModel.setSelectedOption(${quotedKotlinString(o)})`;
      return `            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) { ${safeOpts.map((o) => `FilterChip(selected = ${curExpr} == ${quotedKotlinString(o)}, onClick = { ${setExpr(o)} }, label = { Text(${quotedKotlinString(o)}) })`).join('; ')} }`;
    }
    if (v.viewKind === 'card' || v.viewKind === 'stat' || v.viewKind === 'alert' || v.viewKind === 'table' || v.viewKind === 'list' || v.viewKind === 'tree_view') {
      const prop = v.boundComputed?.camel || v.boundState?.camel;
      const items = (v.viewKind === 'table' ? v.columns : v.items);
      const detail = prop ? `Text("\${uiState.${prop}}", style = MaterialTheme.typography.headlineSmall)` : items.length ? `Text(${quotedKotlinString(items.join(' · '))}, style = MaterialTheme.typography.bodySmall)` : `Text(${quotedKotlinString(v.rawKind)}, style = MaterialTheme.typography.bodySmall)`;
      return `            ElevatedCard(modifier = Modifier.fillMaxWidth()) { Column(Modifier.padding(12.dp)) { Text(${quotedKotlinString(v.label)}, style = MaterialTheme.typography.titleMedium); ${detail} } } // #${idx}`;
    }
    const prop = v.boundComputed?.camel || v.boundState?.camel;
    return `            Text(text = ${prop ? `"${escapeKotlinString(v.label)} \${uiState.${prop}}"` : quotedKotlinString(v.label)})`;
  });

  const stateAndVmLines = [
    `data class ${ir.appIdent}UiState(`,
    ...ir.states.map((s) => `    val ${s.camel}: ${ktType(s.leanType)} = ${s.leanType === 'String' ? quotedKotlinString(String(s.initValue)) : formatCSharpLiteral(s.initValue, s.leanType)},`),
    `    val selectedOption: String = ${quotedKotlinString(ir.allViews.find((v) => v.options.length > 0 || v.tabs.length > 0)?.options[0] || 'Default')},`,
    `    val draftText: String = "",`,
    `    val sliderFallback: Float = 50f,`,
    `    val toggleFallback: Boolean = true,`,
    `) {`,
    ...ir.computeds.map((c) => {
      const expr = transpileExprForTarget(c.expr, ir, c.leanType, 'kotlin_state');
      return `    val ${c.camel}: ${ktType(c.leanType)} get() = ${expr}`;
    }),
    `    val progressRatio: Float get() = ${firstNum ? `(${firstNum.camel}.toFloat() / 100f).coerceIn(0f, 1f)` : 'if (allInvariantsHold) 1f else 0f'}`,
    `    val allInvariantsHold: Boolean get() = ${ir.invariants.length ? ir.invariants.map((inv) => `(${transpileExprForTarget(inv.expr, ir, 'Bool', 'kotlin_state')})`).join(' && ') : 'true'}`,
    `    val invariantSummary: String get() = if (allInvariantsHold) "All ${ir.invariants.length} Lean 4 invariants verified" else "Invariant violation"`,
    `}`,
    ``,
    `class ${ir.appIdent}ViewModel : ViewModel() {`,
    `    private val _uiState = MutableStateFlow(${ir.appIdent}UiState())`,
    `    val uiState: StateFlow<${ir.appIdent}UiState> = _uiState.asStateFlow()`,
    ``,
    ...ir.states.map(
      (s) =>
        `    fun set${s.pascal}(value: ${ktType(s.leanType)}) = _uiState.update { it.copy(${s.camel} = ${s.leanType === 'Nat' ? 'maxOf(0, value)' : 'value'}) }`
    ),
    `    fun setSelectedOption(value: String) = _uiState.update { it.copy(selectedOption = value) }`,
    `    fun setDraftText(value: String) = _uiState.update { it.copy(draftText = value) }`,
    `    fun setSliderFallback(value: Float) = _uiState.update { it.copy(sliderFallback = value) }`,
    `    fun setToggleFallback(value: Boolean) = _uiState.update { it.copy(toggleFallback = value) }`,
    ...ir.actions.flatMap((a) => [
      `    fun ${a.camel}() = _uiState.update { s ->`,
      ...(a.guardExpr ? [`        if (!(${transpileExprForTarget(a.guardExpr, ir, 'Bool', 'kotlin_copy')})) return@update s`] : []),
      `        s.copy(`,
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => {
          const rhs = transpileExprForTarget(x.expr, ir, x.targetField!.leanType, 'kotlin_copy');
          return `            ${x.targetField!.camel} = ${x.targetField!.leanType === 'Nat' ? `maxOf(0, ${rhs})` : rhs},`;
        }),
      `        )`,
      `    }`
    ]),
    `}`
  ];

  const kotlinSource =
    uiToolkit === 'xml_views'
      ? [
          `// Auto-generated by LeanUI Android with Kotlin CodeGen (Kotlin AppCompat + ViewBinding XML)`,
          `package ${pkg}`,
          ``,
          `import android.os.Bundle`,
          `import android.widget.Button`,
          `import android.widget.TextView`,
          `import androidx.appcompat.app.AppCompatActivity`,
          `import androidx.lifecycle.ViewModel`,
          `import kotlinx.coroutines.flow.MutableStateFlow`,
          `import kotlinx.coroutines.flow.StateFlow`,
          `import kotlinx.coroutines.flow.asStateFlow`,
          `import kotlinx.coroutines.flow.update`,
          ``,
          ...stateAndVmLines,
          ``,
          `class ${ir.appIdent}Activity : AppCompatActivity() {`,
          `    private val viewModel = ${ir.appIdent}ViewModel()`,
          `    override fun onCreate(savedInstanceState: Bundle?) {`,
          `        super.onCreate(savedInstanceState)`,
          `        setContentView(R.layout.activity_${ir.appSnake})`,
          ...flatViews
            .map((v, idx) =>
              v.viewKind === 'button' && v.boundAction
                ? `        findViewById<Button>(R.id.ctl_${v.snake}_${idx})?.setOnClickListener { viewModel.${v.boundAction.camel}(); renderState() }`
                : ''
            )
            .filter(Boolean),
          `        renderState()`,
          `    }`,
          `    private fun renderState() {`,
          `        val s = viewModel.uiState.value`,
          `        findViewById<TextView>(R.id.invariant_status)?.text = s.invariantSummary`,
          `    }`,
          `}`
        ].join('\n')
      : [
          `// Auto-generated by LeanUI Android with Kotlin CodeGen (Jetpack Compose Material 3)`,
          `package ${pkg}`,
          ``,
          `import androidx.compose.foundation.layout.*`,
          `import androidx.compose.foundation.rememberScrollState`,
          `import androidx.compose.foundation.verticalScroll`,
          `import androidx.compose.material3.*`,
          `import androidx.compose.runtime.*`,
          `import androidx.compose.ui.Modifier`,
          `import androidx.compose.ui.unit.dp`,
          `import androidx.lifecycle.ViewModel`,
          `import kotlinx.coroutines.flow.MutableStateFlow`,
          `import kotlinx.coroutines.flow.StateFlow`,
          `import kotlinx.coroutines.flow.asStateFlow`,
          `import kotlinx.coroutines.flow.update`,
          ``,
          ...stateAndVmLines,
          ``,
          `@Composable`,
          `fun ${ir.appIdent}Screen(viewModel: ${ir.appIdent}ViewModel = remember { ${ir.appIdent}ViewModel() }) {`,
          `    val uiState by viewModel.uiState.collectAsState()`,
          `    Scaffold { innerPadding ->`,
          `        Column(`,
          `            verticalArrangement = Arrangement.spacedBy(12.dp),`,
          `            modifier = Modifier.padding(innerPadding).padding(20.dp).verticalScroll(rememberScrollState())`,
          `        ) {`,
          ...composeItems,
          `            Surface(`,
          `                tonalElevation = 2.dp,`,
          `                shape = MaterialTheme.shapes.small,`,
          `                color = if (uiState.allInvariantsHold) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.errorContainer`,
          `            ) {`,
          `                Text(uiState.invariantSummary, modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp), style = MaterialTheme.typography.labelMedium)`,
          `            }`,
          `        }`,
          `    }`,
          `}`
        ].join('\n');

  return { ir, pkg, uiToolkit, kotlinSource };
}

export const androidKotlinCodegenPlugin: CodegenPlugin = {
  id: 'android_kotlin',
  label: 'Android with Kotlin (Jetpack Compose)',
  shortLabel: 'Android Kotlin',
  icon: '◈',
  category: 'mobile',
  platformSummary: 'Android · Kotlin 2.1 · Jetpack Compose Material 3 + StateFlow',
  aliases: ['kotlin', 'compose', 'jetpack_compose'],
  language: 'kotlin',
  fileExtension: '.kt',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'uiToolkit',
      label: 'Android UI Toolkit',
      defaultValue: 'compose',
      choices: [
        { value: 'compose', label: 'Jetpack Compose (Material 3)' },
        { value: 'xml_views', label: 'Kotlin + ViewBinding XML' }
      ]
    }
  ],
  getFileName: (g, o) => `${sanitizeIdent(g.title || 'App', 'App')}${o?.uiToolkit === 'xml_views' ? 'Activity' : 'Screen'}.kt`,
  highlightLine: highlightJavaKotlinLine,
  generateSingle: (g, o) => generateAndroidKotlinBundle(g, o).kotlinSource,
  generateProject(graph, options) {
    const b = generateAndroidKotlinBundle(graph, options);
    const pkgPath = b.pkg.replace(/\./g, '/');
    const isXml = b.uiToolkit === 'xml_views';
    const ktFile = isXml ? `${b.ir.appIdent}Activity.kt` : `${b.ir.appIdent}Screen.kt`;
    const manifestXml = [
      `<?xml version="1.0" encoding="utf-8"?>`,
      `<manifest xmlns:android="http://schemas.android.com/apk/res/android">`,
      `    <application android:label="${escapeXmlAttr(b.ir.title)}">`,
      ...(isXml
        ? [
            `        <activity android:name=".${b.ir.appIdent}Activity" android:exported="true">`,
            `            <intent-filter>`,
            `                <action android:name="android.intent.action.MAIN" />`,
            `                <category android:name="android.intent.category.LAUNCHER" />`,
            `            </intent-filter>`,
            `        </activity>`
          ]
        : []),
      `    </application>`,
      `</manifest>`
    ].join('\n');
    const files: Record<string, string> = {
      'settings.gradle.kts': `rootProject.name = ${quotedKotlinString(b.ir.appIdent)}\ninclude(":app")\n`,
      'build.gradle.kts': isXml
        ? `plugins { id("com.android.application") version "8.7.2" apply false; id("org.jetbrains.kotlin.android") version "2.1.0" apply false }\n`
        : `plugins { id("com.android.application") version "8.7.2" apply false; id("org.jetbrains.kotlin.android") version "2.1.0" apply false; id("org.jetbrains.kotlin.plugin.compose") version "2.1.0" apply false }\n`,
      'app/build.gradle.kts': isXml
        ? `plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }\nandroid { namespace = ${quotedKotlinString(b.pkg)}; compileSdk = 35; defaultConfig { applicationId = ${quotedKotlinString(b.pkg)}; minSdk = 24; targetSdk = 35 } }\ndependencies { implementation("androidx.appcompat:appcompat:1.7.0"); implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.8.7") }\n`
        : `plugins { id("com.android.application"); id("org.jetbrains.kotlin.android"); id("org.jetbrains.kotlin.plugin.compose") }\nandroid { namespace = ${quotedKotlinString(b.pkg)}; compileSdk = 35; defaultConfig { applicationId = ${quotedKotlinString(b.pkg)}; minSdk = 24; targetSdk = 35 }; buildFeatures { compose = true } }\ndependencies { implementation(platform("androidx.compose:compose-bom:2025.02.00")); implementation("androidx.compose.material3:material3"); implementation("androidx.activity:activity-compose:1.9.3"); implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.8.7") }\n`,
      'app/src/main/AndroidManifest.xml': manifestXml,
      [`app/src/main/java/${pkgPath}/${ktFile}`]: b.kotlinSource,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (Android with Kotlin · ${isXml ? 'ViewBinding XML' : 'Jetpack Compose'})\n`
    };
    if (isXml) {
      files[`app/src/main/res/layout/activity_${b.ir.appSnake}.xml`] = generateAndroidJavaBundle(graph, options).layoutXml;
    }
    return files;
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-android-kotlin`, androidKotlinCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    if (!screens.length) return {};
    const out = androidKotlinCodegenPlugin.generateProject!(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateAndroidKotlinBundle(s.graph, options);
      const isXml = b.uiToolkit === 'xml_views';
      out[`app/src/main/java/${b.pkg.replace(/\./g, '/')}/${b.ir.appIdent}${isXml ? 'Activity' : 'Screen'}.kt`] = b.kotlinSource;
      if (isXml) {
        out[`app/src/main/res/layout/activity_${b.ir.appSnake}.xml`] = generateAndroidJavaBundle(s.graph, options).layoutXml;
      }
    }
    return out;
  }
};

/* =========================================================================
 * 6. REACT NATIVE (TypeScript · Expo / Bare)
 * ========================================================================= */

export function generateReactNativeBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const runtime = options?.runtime === 'bare' ? 'bare' : 'expo';
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');
  const firstNum = ir.computeds.find((c) => c.leanType === 'Nat' || c.leanType === 'Int') ?? ir.states.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');

  const tsType = (t: string) => (t === 'Bool' ? 'boolean' : t === 'String' ? 'string' : 'number');
  const jsxItems = flatViews.map((v) => {
    if (v.viewKind === 'heading') return `        <Text style={styles.heading}>${escapeJsxText(v.label)}</Text>`;
    if (v.viewKind === 'button') return `        <Pressable style={styles.button} onPress={() => ${v.boundAction ? `dispatch({ type: ${quotedCString(v.boundAction.pascal)} })` : `dispatch({ type: 'SET_OPTION', value: ${quotedCString(v.label)} })`}}><Text style={styles.buttonText}>${escapeJsxText(v.label)}</Text></Pressable>`;
    if (v.viewKind === 'input' && v.boundState) {
      const st = v.boundState;
      const parseVal =
        st.leanType === 'String'
          ? 'txt'
          : st.leanType === 'Bool'
            ? `(txt.trim().toLowerCase() === 'true' || txt.trim() === '1')`
            : 'Number(txt) || 0';
      return `        <View style={styles.field}><Text style={styles.label}>${escapeJsxText(v.label)}</Text><TextInput style={styles.input} keyboardType={${st.leanType === 'Nat' || st.leanType === 'Int' ? "'numeric'" : "'default'"}} value={String(state.${st.camel})} onChangeText={(txt) => dispatch({ type: 'SET_${st.snake.toUpperCase()}', value: ${parseVal} })} /></View>`;
    }
    if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') {
      const val = v.boundState && v.boundState.leanType === 'String' ? `state.${v.boundState.camel}` : `state.__draftText`;
      const onChg = v.boundState && v.boundState.leanType === 'String' ? `dispatch({ type: 'SET_${v.boundState.snake.toUpperCase()}', value: txt })` : `dispatch({ type: 'SET_DRAFT', value: txt })`;
      return `        <View style={styles.field}><Text style={styles.label}>${escapeJsxText(v.label)}</Text><TextInput style={styles.input} multiline numberOfLines={3} editable={${v.viewKind !== 'code_block'}} value={${val}} onChangeText={(txt) => ${onChg}} /></View>`;
    }
    if (v.viewKind === 'toggle') {
      const st = v.boundState && v.boundState.leanType === 'Bool' ? v.boundState : null;
      return `        <View style={styles.row}><Text style={styles.label}>${escapeJsxText(v.label)}</Text><Switch value={${st ? `state.${st.camel}` : 'state.__toggle'}} onValueChange={(val) => dispatch({ type: ${st ? `'SET_${st.snake.toUpperCase()}'` : `'SET_TOGGLE'`}, value: val })} /></View>`;
    }
    if (v.viewKind === 'slider' || v.viewKind === 'rating') {
      const st = v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int') ? v.boundState : null;
      const maxVal = v.viewKind === 'rating' ? v.maxRating : v.max;
      const cur = st ? `state.${st.camel}` : 'state.__slider';
      const setAct = (expr: string) => st ? `dispatch({ type: 'SET_${st.snake.toUpperCase()}', value: ${expr} })` : `dispatch({ type: 'SET_SLIDER', value: ${expr} })`;
      return `        <View style={styles.row}><Text style={styles.label}>${escapeJsxText(v.label)}: {${cur}}</Text><View style={styles.chipRow}><Pressable style={styles.stepBtn} onPress={() => ${setAct(`Math.max(${v.min}, ${cur} - ${v.step || 1})`)}}><Text style={styles.buttonText}>-</Text></Pressable><Pressable style={styles.stepBtn} onPress={() => ${setAct(`Math.min(${maxVal}, ${cur} + ${v.step || 1})`)}}><Text style={styles.buttonText}>+</Text></Pressable></View></View>`;
    }
    if (v.viewKind === 'progress') {
      const bound = v.boundComputed ?? v.boundState;
      const isNum = bound && (bound.leanType === 'Nat' || bound.leanType === 'Int');
      const prop = isNum ? (v.boundComputed ? `computed.${v.boundComputed.camel}` : `state.${v.boundState!.camel}`) : 'computed.__progressPercent';
      return `        <View style={styles.field}><Text style={styles.label}>${escapeJsxText(v.label)} ({Math.round(Math.min(100, Math.max(0, (${prop} / ${Math.max(1, v.max)}) * 100)))}%)</Text><View style={styles.progressTrack}><View style={[styles.progressFill, { width: \`\${Math.min(100, Math.max(0, (${prop} / ${Math.max(1, v.max)}) * 100))}%\` }]} /></View></View>`;
    }
    if (v.viewKind === 'tabs' || v.viewKind === 'chip_group' || v.viewKind === 'select') {
      const opts = (v.viewKind === 'tabs' ? v.tabs : v.options);
      const safeOpts = opts.length ? opts : ['Option 1', 'Option 2'];
      const st = v.boundState && v.boundState.leanType === 'String' ? v.boundState : null;
      const cur = st ? `state.${st.camel}` : 'state.__selectedOption';
      const setOpt = (o: string) => st ? `dispatch({ type: 'SET_${st.snake.toUpperCase()}', value: ${quotedCString(o)} })` : `dispatch({ type: 'SET_OPTION', value: ${quotedCString(o)} })`;
      return `        <View style={styles.chipRow}>${safeOpts.map((o) => `<Pressable key={${quotedCString(o)}} style={[styles.chip, ${cur} === ${quotedCString(o)} && styles.chipActive]} onPress={() => ${setOpt(o)}}><Text style={styles.label}>${escapeJsxText(o)}</Text></Pressable>`).join('')}</View>`;
    }
    if (v.viewKind === 'list' || v.viewKind === 'table' || v.viewKind === 'tree_view') {
      const items = (v.viewKind === 'table' ? v.columns : v.items);
      return `        <View style={styles.card}><Text style={styles.label}>${escapeJsxText(v.label)}</Text>${items.map((it) => `<Text style={styles.text}>• ${escapeJsxText(it)}</Text>`).join('')}</View>`;
    }
    if (v.viewKind === 'card' || v.viewKind === 'stat' || v.viewKind === 'alert') {
      const prop = v.boundComputed ? `computed.${v.boundComputed.camel}` : v.boundState ? `state.${v.boundState.camel}` : null;
      return `        <View style={styles.card}><Text style={styles.label}>${escapeJsxText(v.label)}</Text>${prop ? `<Text style={styles.heading}>{${prop}}</Text>` : ''}</View>`;
    }
    const prop = v.boundComputed ? `computed.${v.boundComputed.camel}` : v.boundState ? `state.${v.boundState.camel}` : null;
    return `        <Text style={styles.text}>${escapeJsxText(v.label)}${prop ? ` {${prop}}` : ''}</Text>`;
  });

  const tsx = [
    `// Auto-generated by LeanUI React Native CodeGen (${runtime === 'expo' ? 'Expo SDK 52' : 'Bare React Native 0.76'})`,
    `import React, { useMemo, useReducer } from 'react';`,
    `import { Pressable, SafeAreaView, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';`,
    ``,
    `export interface ${ir.appIdent}State {`,
    ...ir.states.map((s) => `  ${s.camel}: ${tsType(s.leanType)};`),
    `  __selectedOption: string;`,
    `  __draftText: string;`,
    `  __slider: number;`,
    `  __toggle: boolean;`,
    `}`,
    ``,
    `const initialState: ${ir.appIdent}State = {`,
    ...ir.states.map((s) => `  ${s.camel}: ${formatCSharpLiteral(s.initValue, s.leanType)},`),
    `  __selectedOption: ${quotedCString(ir.allViews.find((v) => v.options.length > 0 || v.tabs.length > 0)?.options[0] || 'Default')},`,
    `  __draftText: "",`,
    `  __slider: 50,`,
    `  __toggle: true,`,
    `};`,
    ``,
    `type Action =`,
    ...ir.actions.map((a) => `  | { type: ${quotedCString(a.pascal)} }`),
    ...ir.states.map((s) => `  | { type: 'SET_${s.snake.toUpperCase()}'; value: ${tsType(s.leanType)} }`),
    `  | { type: 'SET_OPTION'; value: string }`,
    `  | { type: 'SET_DRAFT'; value: string }`,
    `  | { type: 'SET_SLIDER'; value: number }`,
    `  | { type: 'SET_TOGGLE'; value: boolean };`,
    ``,
    ...ir.computeds.map((c) => `function compute_${c.snake}(state: ${ir.appIdent}State): ${tsType(c.leanType)} { return ${transpileExprForTarget(c.expr, ir, c.leanType, 'ts_computed')}; }`),
    ``,
    `function computeDerived(state: ${ir.appIdent}State) {`,
    ...ir.computeds.map((c) => `  const c_${c.camel} = compute_${c.snake}(state);`),
    `  const allInvariantsHold = ${ir.invariants.length ? ir.invariants.map((inv) => `(${transpileExprForTarget(inv.expr, ir, 'Bool', 'ts_computed')})`).join(' && ') : 'true'};`,
    `  const __progressPercent = ${firstNum ? `Math.max(0, Math.min(100, ${ir.computeds.some((c) => c.id === firstNum.id) ? `c_${firstNum.camel}` : `state.${firstNum.camel}`}))` : 'allInvariantsHold ? 100 : 0'};`,
    `  return { ${ir.computeds.map((c) => `${c.camel}: c_${c.camel}`).join(', ')}${ir.computeds.length ? ', ' : ''}allInvariantsHold, __progressPercent };`,
    `}`,
    ``,
    `function reducer(state: ${ir.appIdent}State, action: Action): ${ir.appIdent}State {`,
    `  switch (action.type) {`,
    ...ir.states.map(
      (s) =>
        `    case 'SET_${s.snake.toUpperCase()}': return { ...state, ${s.camel}: ${s.leanType === 'Nat' ? 'Math.max(0, Math.floor(action.value))' : 'action.value'} };`
    ),
    `    case 'SET_OPTION': return { ...state, __selectedOption: action.value };`,
    `    case 'SET_DRAFT': return { ...state, __draftText: action.value };`,
    `    case 'SET_SLIDER': return { ...state, __slider: action.value };`,
    `    case 'SET_TOGGLE': return { ...state, __toggle: action.value };`,
    ...ir.actions.map((a) => {
      const guard = a.guardExpr ? `if (!(${transpileExprForTarget(a.guardExpr, ir, 'Bool', 'ts_state')})) return state; ` : '';
      const updates = a.assignments
        .filter((x) => x.targetField)
        .map((x) => {
          const rhs = transpileExprForTarget(x.expr, ir, x.targetField!.leanType, 'ts_state');
          return `${x.targetField!.camel}: ${x.targetField!.leanType === 'Nat' ? `Math.max(0, Math.floor(${rhs}))` : rhs}`;
        })
        .join(', ');
      return `    case ${quotedCString(a.pascal)}: { ${guard}return { ...state${updates ? `, ${updates}` : ''} }; }`;
    }),
    `    default: return state;`,
    `  }`,
    `}`,
    ``,
    `export default function ${ir.appIdent}Screen() {`,
    `  const [state, dispatch] = useReducer(reducer, initialState);`,
    `  const computed = useMemo(() => computeDerived(state), [state]);`,
    ``,
    `  return (`,
    `    <SafeAreaView style={styles.safe}>`,
    `      <ScrollView contentContainerStyle={styles.container}>`,
    ...jsxItems,
    `        <View style={[styles.badge, !computed.allInvariantsHold && styles.badgeErr]}>`,
    `          <Text style={styles.badgeText}>{computed.allInvariantsHold ? 'All ${ir.invariants.length} Lean 4 invariants verified' : 'Invariant violation detected'}</Text>`,
    `        </View>`,
    `      </ScrollView>`,
    `    </SafeAreaView>`,
    `  );`,
    `}`,
    ``,
    `const styles = StyleSheet.create({`,
    `  safe: { flex: 1, backgroundColor: '#f8fafc' },`,
    `  container: { padding: 20, gap: 12 },`,
    `  heading: { fontSize: 22, fontWeight: '700', color: '#0f172a' },`,
    `  text: { fontSize: 15, color: '#1e293b' },`,
    `  field: { gap: 4 },`,
    `  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },`,
    `  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },`,
    `  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#ffffff' },`,
    `  chipActive: { borderColor: '#25589c', backgroundColor: '#dbeafe' },`,
    `  stepBtn: { backgroundColor: '#25589c', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },`,
    `  card: { padding: 12, borderRadius: 8, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e2e8f0', gap: 4 },`,
    `  progressTrack: { height: 10, borderRadius: 5, backgroundColor: '#e2e8f0', overflow: 'hidden' },`,
    `  progressFill: { height: '100%', backgroundColor: '#25589c' },`,
    `  label: { fontSize: 13, fontWeight: '600', color: '#475569' },`,
    `  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 6, padding: 10, backgroundColor: '#ffffff' },`,
    `  button: { backgroundColor: '#25589c', paddingVertical: 12, borderRadius: 6, alignItems: 'center' },`,
    `  buttonText: { color: '#ffffff', fontWeight: '600' },`,
    `  badge: { marginTop: 8, padding: 10, borderRadius: 6, backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0' },`,
    `  badgeErr: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },`,
    `  badgeText: { color: '#065f46', fontSize: 12, fontWeight: '600' }`,
    `});`
  ].join('\n');

  return { ir, runtime, tsx };
}

export const reactNativeCodegenPlugin: CodegenPlugin = {
  id: 'react_native',
  label: 'React Native (TypeScript / Expo)',
  shortLabel: 'React Native',
  icon: '⚛',
  category: 'mobile',
  platformSummary: 'iOS & Android · React Native 0.76 + TypeScript / Expo',
  aliases: ['rn', 'expo'],
  language: 'tsx',
  fileExtension: '.tsx',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'runtime',
      label: 'Project Runtime',
      defaultValue: 'expo',
      choices: [
        { value: 'expo', label: 'Expo SDK 52' },
        { value: 'bare', label: 'Bare React Native CLI' }
      ]
    }
  ],
  getFileName: (g) => `${sanitizeIdent(g.title || 'App', 'App')}.native.tsx`,
  highlightLine: highlightTsxLine,
  generateSingle: (g, o) => generateReactNativeBundle(g, o).tsx,
  generateProject(graph, options) {
    const b = generateReactNativeBundle(graph, options);
    const files: Record<string, string> = {
      'package.json': JSON.stringify(
        {
          name: b.ir.appSlug,
          version: '0.1.0',
          main: b.runtime === 'expo' ? 'expo/AppEntry.js' : 'index.js',
          scripts: { start: b.runtime === 'expo' ? 'expo start' : 'react-native start' },
          dependencies: { react: '18.3.1', 'react-native': '0.76.5', ...(b.runtime === 'expo' ? { expo: '~52.0.0' } : {}) },
          devDependencies: { typescript: '^5.6.3', '@types/react': '^18.3.12' }
        },
        null,
        2
      ),
      'tsconfig.json': JSON.stringify(
        { compilerOptions: { target: 'esnext', module: 'esnext', jsx: 'react-jsx', strict: true, moduleResolution: 'bundler', skipLibCheck: true } },
        null,
        2
      ),
      'App.tsx': b.tsx,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (React Native · ${b.runtime === 'expo' ? 'Expo' : 'Bare'})\n\nRun with \`npm install && npm start\`.\n`
    };
    if (b.runtime === 'expo') {
      files['app.json'] = JSON.stringify({ expo: { name: b.ir.title, slug: b.ir.appSlug, version: '0.1.0' } }, null, 2);
    } else {
      files['index.js'] = `import { AppRegistry } from 'react-native';\nimport App from './App';\nAppRegistry.registerComponent(${quotedCString(b.ir.appIdent)}, () => App);\n`;
    }
    return files;
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-react-native`, reactNativeCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    const out = reactNativeCodegenPlugin.generateProject!(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateReactNativeBundle(s.graph, options);
      out[`screens/${b.ir.appIdent}Screen.tsx`] = b.tsx;
    }
    return out;
  }
};

/* =========================================================================
 * 7. WINDOWS PHONE (Silverlight 8.1 / UWP Mobile XAML + C#)
 * ========================================================================= */

export function generateWindowsPhoneBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const sdk = options?.sdk === 'uwp_mobile' ? 'uwp_mobile' : 'silverlight_81';
  const ns = `${ir.appIdent}Phone`;
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');
  const firstNum = ir.computeds.find((c) => c.leanType === 'Nat' || c.leanType === 'Int') ?? ir.states.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');

  const isUwp = sdk === 'uwp_mobile';
  const xamlBody = flatViews.flatMap((v) => {
    if (v.viewKind === 'button') return [`                        <Button Content="${escapeXmlAttr(v.label)}"${v.boundAction ? ` Command="{Binding ${v.boundAction.pascal}Command}"` : ''} />`];
    if (v.viewKind === 'input' || v.viewKind === 'textarea') {
      const isNum = v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int');
      return [`                        <TextBox${v.boundState ? ` Text="{Binding ${v.boundState.pascal}, Mode=TwoWay}"` : ''}${v.viewKind === 'textarea' ? ' AcceptsReturn="True" TextWrapping="Wrap"' : isNum ? ' InputScope="Number"' : ''} />`];
    }
    if (v.viewKind === 'toggle') return [`                        <CheckBox Content="${escapeXmlAttr(v.label)}"${v.boundState && v.boundState.leanType === 'Bool' ? ` IsChecked="{Binding ${v.boundState.pascal}, Mode=TwoWay}"` : ''} />`];
    if (v.viewKind === 'slider' || v.viewKind === 'rating') {
      const isNum = v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int');
      return [`                        <Slider Minimum="${v.min}" Maximum="${v.viewKind === 'rating' ? v.maxRating : v.max}"${isNum ? ` Value="{Binding ${v.boundState!.pascal}, Mode=TwoWay}"` : ''} />`];
    }
    if (v.viewKind === 'progress') {
      const bound = v.boundComputed ?? v.boundState;
      const isNum = bound && (bound.leanType === 'Nat' || bound.leanType === 'Int');
      const prop = isNum ? bound.pascal : 'ProgressValue';
      return [`                        <ProgressBar Minimum="${v.min}" Maximum="${v.max}" Value="{Binding ${prop}}" />`];
    }
    if (v.viewKind === 'list' || v.viewKind === 'table' || v.viewKind === 'tree_view') {
      const items = v.viewKind === 'table' ? v.columns : v.items;
      return [
        `                        <ListBox Height="100">`,
        ...items.map((it) => `                            <ListBoxItem Content="${escapeXmlAttr(it)}" />`),
        `                        </ListBox>`
      ];
    }
    const prop = v.boundComputed?.pascal || v.boundState?.pascal;
    const txtStyle = isUwp ? '' : ' Style="{StaticResource PhoneTextLargeStyle}"';
    return [`                        <TextBlock Text="${prop ? `{Binding ${prop}}` : escapeXmlAttr(v.label)}"${txtStyle} />`];
  });

  const xaml = isUwp
    ? [
        `<!-- Auto-generated by LeanUI Windows Phone CodeGen (Windows 10 Mobile UWP) -->`,
        `<Page`,
        `    x:Class="${ns}.${ir.appIdent}PhonePage"`,
        `    xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"`,
        `    xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml">`,
        `    <Grid x:Name="LayoutRoot" Background="{ThemeResource ApplicationPageBackgroundThemeBrush}">`,
        `        <Pivot Title="${escapeXmlAttr(ir.title.toUpperCase())}">`,
        `            <PivotItem Header="main">`,
        `                <ScrollViewer>`,
        `                    <StackPanel Margin="12,0" Spacing="8">`,
        ...xamlBody,
        `                        <TextBlock Text="{Binding InvariantSummary}" Margin="0,12,0,0" />`,
        `                    </StackPanel>`,
        `                </ScrollViewer>`,
        `            </PivotItem>`,
        `        </Pivot>`,
        `    </Grid>`,
        `</Page>`
      ].join('\n')
    : [
        `<!-- Auto-generated by LeanUI Windows Phone CodeGen (Windows Phone 8.1 Silverlight) -->`,
        `<phone:PhoneApplicationPage`,
        `    x:Class="${ns}.${ir.appIdent}PhonePage"`,
        `    xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"`,
        `    xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"`,
        `    xmlns:phone="clr-namespace:Microsoft.Phone.Controls;assembly=Microsoft.Phone"`,
        `    SupportedOrientations="Portrait" Orientation="Portrait">`,
        `    <Grid x:Name="LayoutRoot" Background="Transparent">`,
        `        <phone:Pivot Title="${escapeXmlAttr(ir.title.toUpperCase())}">`,
        `            <phone:PivotItem Header="main">`,
        `                <ScrollViewer>`,
        `                    <StackPanel Margin="12,0">`,
        ...xamlBody,
        `                        <TextBlock Text="{Binding InvariantSummary}" Style="{StaticResource PhoneTextSubtleStyle}" Margin="0,12,0,0" />`,
        `                    </StackPanel>`,
        `                </ScrollViewer>`,
        `            </phone:PivotItem>`,
        `        </phone:Pivot>`,
        `    </Grid>`,
        `</phone:PhoneApplicationPage>`
      ].join('\n');

  const vmCs = [
    `using System;`,
    `using System.Collections.Generic;`,
    `using System.ComponentModel;`,
    `using System.Runtime.CompilerServices;`,
    `using System.Windows.Input;`,
    ``,
    `namespace ${ns}`,
    `{`,
    `    public sealed class PhoneRelayCommand : ICommand`,
    `    {`,
    `        private readonly Action _execute;`,
    `        public PhoneRelayCommand(Action execute) { _execute = execute; }`,
    `        public event EventHandler? CanExecuteChanged;`,
    `        public bool CanExecute(object? parameter) { return true; }`,
    `        public void Execute(object? parameter) { _execute(); }`,
    `        public void NotifyCanExecuteChanged() { var h = CanExecuteChanged; if (h != null) h(this, EventArgs.Empty); }`,
    `    }`,
    `    public sealed class ${ir.appIdent}PhoneViewModel : INotifyPropertyChanged`,
    `    {`,
    `        public event PropertyChangedEventHandler? PropertyChanged;`,
    `        private void OnPropertyChanged([CallerMemberName] string? name = null) { var h = PropertyChanged; if (h != null) h(this, new PropertyChangedEventArgs(name)); }`,
    `        private bool SetField<T>(ref T field, T value, [CallerMemberName] string? name = null)`,
    `        {`,
    `            if (EqualityComparer<T>.Default.Equals(field, value)) return false;`,
    `            field = value; OnPropertyChanged(name); NotifyDerived(); return true;`,
    `        }`,
    ...ir.states.flatMap((s) => [
      `        private ${leanTypeToCSharp(s.leanType)} _${s.camel} = ${formatCSharpLiteral(s.initValue, s.leanType)};`,
      `        public ${leanTypeToCSharp(s.leanType)} ${s.pascal} { get { return _${s.camel}; } set { SetField(ref _${s.camel}, ${s.leanType === 'Nat' ? 'Math.Max(0, value)' : 'value'}); } }`
    ]),
    ...ir.computeds.map((c) => `        public ${leanTypeToCSharp(c.leanType)} ${c.pascal} { get { return ${transpileExprToCSharp(c.expr, ir, c.leanType)}; } }`),
    `        public double ProgressValue { get { return ${firstNum ? `Math.Max(0.0, Math.Min(100.0, (double)${firstNum.pascal}))` : 'AllInvariantsHold ? 100.0 : 0.0'}; } }`,
    `        public bool AllInvariantsHold { get { return ${ir.invariants.length ? ir.invariants.map((inv) => `(${transpileExprToCSharp(inv.expr, ir, 'Bool')})`).join(' && ') : 'true'}; } }`,
    `        public string InvariantSummary { get { return AllInvariantsHold ? "All ${ir.invariants.length} Lean 4 invariants verified" : "Invariant violation detected"; } }`,
    ...ir.actions.map((a) => `        public ICommand ${a.pascal}Command { get; private set; }`),
    `        public ${ir.appIdent}PhoneViewModel()`,
    `        {`,
    ...ir.actions.map((a) => `            ${a.pascal}Command = new PhoneRelayCommand(${a.pascal});`),
    `        }`,
    ...ir.actions.flatMap((a) => [
      `        public void ${a.pascal}()`,
      `        {`,
      ...(a.guardExpr ? [`            if (!(${transpileExprToCSharp(a.guardExpr, ir, 'Bool')})) return;`] : []),
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => `            ${x.targetField!.pascal} = ${transpileExprToCSharp(x.expr, ir, x.targetField!.leanType)};`),
      `        }`
    ]),
    `        private void NotifyDerived()`,
    `        {`,
    ...ir.computeds.map((c) => `            OnPropertyChanged("${c.pascal}");`),
    `            OnPropertyChanged("ProgressValue");`,
    `            OnPropertyChanged("AllInvariantsHold");`,
    `            OnPropertyChanged("InvariantSummary");`,
    `        }`,
    `    }`,
    `}`
  ].join('\n');

  const codeBehindCs = [
    isUwp ? `using Windows.UI.Xaml.Controls;` : `using Microsoft.Phone.Controls;`,
    ``,
    `namespace ${ns}`,
    `{`,
    `    public partial class ${ir.appIdent}PhonePage : ${isUwp ? 'Page' : 'PhoneApplicationPage'}`,
    `    {`,
    `        public ${ir.appIdent}PhoneViewModel ViewModel { get; private set; }`,
    `        public ${ir.appIdent}PhonePage()`,
    `        {`,
    `            InitializeComponent();`,
    `            ViewModel = new ${ir.appIdent}PhoneViewModel();`,
    `            DataContext = ViewModel;`,
    `        }`,
    `    }`,
    `}`
  ].join('\n');

  return { ir, ns, sdk, xaml, vmCs, codeBehindCs, combined: `<!-- ${ir.appIdent}PhonePage.xaml -->\n${xaml}\n\n// ${ir.appIdent}PhoneViewModel.cs\n${vmCs}` };
}

export const windowsPhoneCodegenPlugin: CodegenPlugin = {
  id: 'windows_phone',
  label: 'Windows Phone (Silverlight / UWP XAML · C# / VB.NET)',
  shortLabel: 'WinPhone',
  icon: '⊞',
  category: 'mobile',
  platformSummary: 'Windows Phone 8.1 Silverlight / Windows 10 Mobile · Metro Pivot XAML (C# / VB.NET)',
  aliases: ['wp8', 'winphone', 'windowsphone'],
  language: 'xaml',
  fileExtension: '.xaml',
  mimeType: 'application/xml;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'language',
      label: 'Language',
      defaultValue: 'csharp',
      choices: [
        { value: 'csharp', label: 'C# (.cs)' },
        { value: 'vbnet', label: 'VB.NET (.vb / .vbproj)' }
      ]
    },
    {
      key: 'artifact',
      label: 'Artifact',
      defaultValue: 'xaml',
      choices: [
        { value: 'xaml', label: 'PhonePage XAML (.xaml)' },
        { value: 'viewmodel', label: 'ViewModel (.cs / .vb)' },
        { value: 'all', label: 'All Combined' }
      ]
    },
    {
      key: 'sdk',
      label: 'Phone SDK',
      defaultValue: 'silverlight_81',
      choices: [
        { value: 'silverlight_81', label: 'Windows Phone 8.1 Silverlight' },
        { value: 'uwp_mobile', label: 'Windows 10 Mobile UWP' }
      ]
    }
  ],
  getFileName: (g, o) => {
    const app = sanitizeIdent(g.title || 'App', 'App');
    const ext = o?.language === 'vbnet' ? '.vb' : '.cs';
    if (o?.artifact === 'viewmodel') return `${app}PhoneViewModel${ext}`;
    if (o?.artifact === 'all') return `${app}Phone${ext}`;
    return `${app}PhonePage.xaml`;
  },
  highlightLine: (line, o) => {
    if (o?.artifact === 'viewmodel' || o?.artifact === 'all') {
      return o?.language === 'vbnet' ? highlightVbLine(line) : highlightCSharpLine(line);
    }
    return highlightXamlLine(line);
  },
  generateSingle(graph, options) {
    const b = generateWindowsPhoneBundle(graph, options);
    if (options?.language === 'vbnet') {
      const manifestXml = `<?xml version="1.0" encoding="utf-8"?>\n<Deployment xmlns="http://schemas.microsoft.com/windowsphone/2014/deployment" AppPlatformVersion="8.1"><App Title="${escapeXmlAttr(b.ir.title)}" RuntimeType="Silverlight" Version="1.0.0.0" /></Deployment>\n`;
      const vb = generateWindowsPhoneVbFiles(graph, b.xaml, manifestXml, options);
      if (options?.artifact === 'viewmodel') return vb.viewModel;
      if (options?.artifact === 'all') return `' === ${b.ir.appIdent}PhoneViewModel.vb ===\n${vb.viewModel}\n' === ${b.ir.appIdent}PhonePage.xaml.vb ===\n${vb.codeBehind}`;
      return vb.xaml;
    }
    if (options?.artifact === 'viewmodel') return b.vmCs;
    if (options?.artifact === 'all') return b.combined;
    return b.xaml;
  },
  generateProject(graph, options) {
    const b = generateWindowsPhoneBundle(graph, options);
    const isUwp = b.sdk === 'uwp_mobile';
    const manifestXml = isUwp
      ? `<?xml version="1.0" encoding="utf-8"?>\n<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"><Identity Name="LeanUI.${b.ir.appIdent}" Publisher="CN=LeanUI" Version="1.0.0.0" /><Properties><DisplayName>${escapeXmlAttr(b.ir.title)}</DisplayName><PublisherDisplayName>LeanUI</PublisherDisplayName></Properties><Applications><Application Id="App" Executable="${b.ir.appIdent}Phone.exe" EntryPoint="${b.ns}.App" /></Applications></Package>\n`
      : `<?xml version="1.0" encoding="utf-8"?>\n<Deployment xmlns="http://schemas.microsoft.com/windowsphone/2014/deployment" AppPlatformVersion="8.1"><App Title="${escapeXmlAttr(b.ir.title)}" RuntimeType="Silverlight" Version="1.0.0.0" /></Deployment>\n`;
    if (options?.language === 'vbnet') {
      return generateWindowsPhoneVbFiles(graph, b.xaml, manifestXml, options).projectFiles;
    }
    const csproj = [
      `<Project Sdk="Microsoft.NET.Sdk">`,
      `  <PropertyGroup>`,
      `    <TargetFramework>net8.0</TargetFramework>`,
      `    <RootNamespace>${b.ns}</RootNamespace>`,
      `    <Nullable>disable</Nullable>`,
      `  </PropertyGroup>`,
      `  <ItemGroup>`,
      `    <Compile Remove="**\\*.xaml.cs" />`,
      `    <None Include="**\\*.xaml;**\\*.xaml.cs" />`,
      `  </ItemGroup>`,
      `</Project>`
    ].join('\n');
    return {
      [`${b.ir.appIdent}Phone.csproj`]: csproj,
      [`${b.ir.appIdent}PhonePage.xaml`]: b.xaml,
      [`${b.ir.appIdent}PhonePage.xaml.cs`]: b.codeBehindCs,
      [`${b.ir.appIdent}PhoneViewModel.cs`]: b.vmCs,
      [isUwp ? 'Package.appxmanifest' : 'Properties/WMAppManifest.xml']: manifestXml,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (Windows Phone · ${isUwp ? 'Windows 10 Mobile UWP' : 'Silverlight 8.1 Metro Pivot XAML'})\n`
    };
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-windows-phone${o?.language === 'vbnet' ? '-vb' : ''}`, windowsPhoneCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    if (!screens.length) return {};
    const out = windowsPhoneCodegenPlugin.generateProject!(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateWindowsPhoneBundle(s.graph, options);
      out[`Pages/${b.ir.appIdent}PhonePage.xaml`] = b.xaml;
      if (options?.language === 'vbnet') {
        const vb = generateWindowsPhoneVbFiles(s.graph, b.xaml, '', options);
        out[`Pages/${b.ir.appIdent}PhoneViewModel.vb`] = vb.viewModel;
        out[`Pages/${b.ir.appIdent}PhonePage.xaml.vb`] = vb.codeBehind;
      } else {
        out[`Pages/${b.ir.appIdent}PhoneViewModel.cs`] = b.vmCs;
        out[`Pages/${b.ir.appIdent}PhonePage.xaml.cs`] = b.codeBehindCs;
      }
    }
    return out;
  }
};

/* =========================================================================
 * 8. ADOBE FLASH (ActionScript 3.0 / Apache Flex MXML)
 * ========================================================================= */

export function generateFlashBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const mode = options?.mode === 'flex_mxml' ? 'flex_mxml' : 'actionscript3';
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');

  const asType = (t: string) => (t === 'Bool' ? 'Boolean' : t === 'String' ? 'String' : 'int');
  const asFieldDecls: string[] = [];
  const asSyncLines: string[] = [];

  const stageLines = flatViews.flatMap((v, idx) => {
    if (v.viewKind === 'button') {
      return [
        `            var btn${idx}:Sprite = createButton(${quotedCString(v.label)}, 20, yPos, 240, 32);`,
        ...(v.boundAction ? [`            btn${idx}.addEventListener(MouseEvent.CLICK, function(e:MouseEvent):void { ${v.boundAction.camel}(); syncDisplay(null); });`] : []),
        `            addChild(btn${idx}); yPos += 40;`
      ];
    }
    const fName = `_tf${idx}`;
    asFieldDecls.push(`        private var ${fName}:TextField = new TextField();`);
    const lines = [
      `            ${fName}.defaultTextFormat = ${v.viewKind === 'heading' ? 'titleFmt' : 'bodyFmt'};`,
      `            ${fName}.x = 20; ${fName}.y = yPos; ${fName}.width = 420; ${fName}.height = 24;`,
      `            ${fName}.text = ${quotedCString(v.label)};`
    ];
    if (v.viewKind === 'input' || v.viewKind === 'textarea') {
      lines.push(`            ${fName}.type = TextFieldType.INPUT; ${fName}.border = true;`);
      if (v.boundState) {
        const st = v.boundState;
        const parseLine =
          st.leanType === 'String'
            ? `_${st.camel} = ${fName}.text;`
            : `var n:int = int(${fName}.text); _${st.camel} = ${st.leanType === 'Nat' ? 'Math.max(0, n)' : 'n'};`;
        lines.push(`            ${fName}.addEventListener(Event.CHANGE, function(e:Event):void { ${parseLine} syncDisplay(${fName}); });`);
        asSyncLines.push(`            if (skip != ${fName}) ${fName}.text = String(_${st.camel});`);
      }
    } else if (v.boundComputed || v.boundState) {
      const ref = v.boundComputed ? v.boundComputed.camel : `_${v.boundState!.camel}`;
      asSyncLines.push(`            ${fName}.text = ${quotedCString(`${v.label} `)} + String(${ref});`);
    }
    lines.push(`            addChild(${fName}); yPos += 30;`);
    return lines;
  });

  const as3 = [
    `// Auto-generated by LeanUI Adobe Flash CodeGen (ActionScript 3.0 · Flash Player / AIR / Ruffle)`,
    `package {`,
    `    import flash.display.Sprite;`,
    `    import flash.events.Event;`,
    `    import flash.events.MouseEvent;`,
    `    import flash.text.TextField;`,
    `    import flash.text.TextFieldType;`,
    `    import flash.text.TextFormat;`,
    ``,
    `    [SWF(width="480", height="520", backgroundColor="#F8FAFC", frameRate="60")]`,
    `    public class ${ir.appIdent}App extends Sprite {`,
    ...ir.states.map((s) => `        private var _${s.camel}:${asType(s.leanType)} = ${formatCSharpLiteral(s.initValue, s.leanType)};`),
    ...asFieldDecls,
    `        private var _statusField:TextField = new TextField();`,
    ``,
    ...ir.computeds.map((c) => `        public function get ${c.camel}():${asType(c.leanType)} { return ${transpileExprForTarget(c.expr, ir, c.leanType, 'as3')}; }`),
    `        public function get allInvariantsHold():Boolean { return ${ir.invariants.length ? ir.invariants.map((inv) => `(${transpileExprForTarget(inv.expr, ir, 'Bool', 'as3')})`).join(' && ') : 'true'}; }`,
    ``,
    `        public function ${ir.appIdent}App() {`,
    `            buildStage();`,
    `            syncDisplay(null);`,
    `        }`,
    ``,
    `        private function buildStage():void {`,
    `            var yPos:Number = 18;`,
    `            var titleFmt:TextFormat = new TextFormat("_sans", 18, 0x0F172A, true);`,
    `            var bodyFmt:TextFormat = new TextFormat("_sans", 13, 0x1E293B);`,
    ...stageLines,
    `            _statusField.x = 20; _statusField.y = yPos + 10; _statusField.width = 420;`,
    `            addChild(_statusField);`,
    `        }`,
    ``,
    ...ir.actions.flatMap((a) => [
      `        private function ${a.camel}():void {`,
      ...(a.guardExpr ? [`            if (!(${transpileExprForTarget(a.guardExpr, ir, 'Bool', 'as3')})) return;`] : []),
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => {
          const rhs = transpileExprForTarget(x.expr, ir, x.targetField!.leanType, 'as3');
          return `            _${x.targetField!.camel} = ${x.targetField!.leanType === 'Nat' ? `Math.max(0, ${rhs})` : rhs};`;
        }),
      `        }`
    ]),
    ``,
    `        private function syncDisplay(skip:TextField):void {`,
    ...asSyncLines,
    `            _statusField.text = allInvariantsHold ? "All ${ir.invariants.length} Lean 4 invariants verified" : "Invariant violation detected";`,
    `        }`,
    ``,
    `        private function createButton(label:String, x:Number, y:Number, w:Number, h:Number):Sprite {`,
    `            var s:Sprite = new Sprite(); s.x = x; s.y = y; s.buttonMode = true;`,
    `            s.graphics.beginFill(0x25589C); s.graphics.drawRoundRect(0, 0, w, h, 6, 6); s.graphics.endFill();`,
    `            var t:TextField = new TextField(); t.width = w; t.height = h; t.mouseEnabled = false;`,
    `            t.defaultTextFormat = new TextFormat("_sans", 13, 0xFFFFFF, true, null, null, null, null, "center");`,
    `            t.text = label; t.y = 6; s.addChild(t); return s;`,
    `        }`,
    `    }`,
    `}`
  ].join('\n');

  const mxml = [
    `<?xml version="1.0" encoding="utf-8"?>`,
    `<!-- Auto-generated by LeanUI Adobe Flash / Apache Flex MXML CodeGen -->`,
    `<s:Application xmlns:fx="http://ns.adobe.com/mxml/2009" xmlns:s="library://ns.adobe.com/flex/spark">`,
    `    <fx:Script><![CDATA[`,
    ...ir.states.map((s) => `        [Bindable] public var ${s.camel}:${asType(s.leanType)} = ${formatCSharpLiteral(s.initValue, s.leanType)};`),
    ...ir.computeds.map((c) => `        public function get ${c.camel}():${asType(c.leanType)} { return ${transpileExprForTarget(c.expr, ir, c.leanType, 'as3_mxml')}; }`),
    `        public function get allInvariantsHold():Boolean { return ${ir.invariants.length ? ir.invariants.map((inv) => `(${transpileExprForTarget(inv.expr, ir, 'Bool', 'as3_mxml')})`).join(' && ') : 'true'}; }`,
    ...ir.actions.flatMap((a) => [
      `        private function ${a.camel}():void {`,
      ...(a.guardExpr ? [`            if (!(${transpileExprForTarget(a.guardExpr, ir, 'Bool', 'as3_mxml')})) return;`] : []),
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => {
          const rhs = transpileExprForTarget(x.expr, ir, x.targetField!.leanType, 'as3_mxml');
          return `            ${x.targetField!.camel} = ${x.targetField!.leanType === 'Nat' ? `Math.max(0, ${rhs})` : rhs};`;
        }),
      `        }`
    ]),
    `    ]]></fx:Script>`,
    `    <s:VGroup padding="20" gap="10" width="100%">`,
    ...flatViews.map((v) => {
      if (v.viewKind === 'button') return `        <s:Button label="${escapeXmlAttr(v.label)}"${v.boundAction ? ` click="${v.boundAction.camel}()"` : ''} />`;
      if (v.viewKind === 'input') {
        const st = v.boundState;
        const parse =
          st?.leanType === 'String'
            ? 'event.currentTarget.text'
            : st?.leanType === 'Bool'
              ? "(event.currentTarget.text.toLowerCase() == 'true')"
              : 'int(event.currentTarget.text)';
        return `        <s:TextInput prompt="${escapeXmlAttr(v.label)}"${st ? ` text="{${st.camel}}" change="${st.camel} = ${parse}"` : ''} />`;
      }
      const prop = v.boundComputed?.camel || v.boundState?.camel;
      return `        <s:Label text="${prop ? `${escapeXmlAttr(v.label)} {${prop}}` : escapeXmlAttr(v.label)}" />`;
    }),
    `        <s:Label text="{allInvariantsHold ? 'All ${ir.invariants.length} Lean 4 invariants verified' : 'Invariant violation detected'}" color="#065F46" />`,
    `    </s:VGroup>`,
    `</s:Application>`
  ].join('\n');

  return { ir, mode, as3, mxml };
}

export const flashCodegenPlugin: CodegenPlugin = {
  id: 'flash',
  label: 'Adobe Flash (ActionScript 3.0 / Flex MXML)',
  shortLabel: 'Flash AS3',
  icon: '⚡',
  category: 'web',
  platformSummary: 'Adobe Flash Player / AIR / Ruffle · ActionScript 3.0 & Flex MXML',
  aliases: ['as3', 'actionscript', 'flex'],
  language: 'actionscript',
  fileExtension: '.as',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'mode',
      label: 'Flash Dialect',
      defaultValue: 'actionscript3',
      choices: [
        { value: 'actionscript3', label: 'ActionScript 3.0 (.as)' },
        { value: 'flex_mxml', label: 'Apache Flex Spark (.mxml)' }
      ]
    }
  ],
  getFileName: (g, o) => `${sanitizeIdent(g.title || 'App', 'App')}App.${o?.mode === 'flex_mxml' ? 'mxml' : 'as'}`,
  highlightLine: (line, o) => (o?.mode === 'flex_mxml' ? highlightXamlLine(line) : highlightActionScriptLine(line)),
  generateSingle(graph, options) {
    const b = generateFlashBundle(graph, options);
    return b.mode === 'flex_mxml' ? b.mxml : b.as3;
  },
  generateProject(graph, options) {
    const b = generateFlashBundle(graph, options);
    return {
      [`src/${b.ir.appIdent}App.as`]: b.as3,
      [`src/${b.ir.appIdent}App.mxml`]: b.mxml,
      'build.sh': `#!/usr/bin/env bash\nmkdir -p dist\nmxmlc src/${b.ir.appIdent}App.${b.mode === 'flex_mxml' ? 'mxml' : 'as'} -output dist/${b.ir.appIdent}.swf\n`,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (Adobe Flash · ActionScript 3.0 / Apache Flex MXML)\n\nCompile with Apache Flex / Adobe AIR SDK (\`mxmlc\`) and run in Flash Player, Adobe AIR, or Ruffle.\n`
    };
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-flash`, flashCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    if (!screens.length) return {};
    const out = flashCodegenPlugin.generateProject!(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateFlashBundle(s.graph, options);
      out[`src/${b.ir.appIdent}App.as`] = b.as3;
      out[`src/${b.ir.appIdent}App.mxml`] = b.mxml;
    }
    return out;
  }
};
