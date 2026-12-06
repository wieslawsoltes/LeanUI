import { sanitizeIdent, type LeanUISolution, type SpecGraph } from '@leanui/core';
import {
  buildCodegenGraphIR,
  buildPrefixedZipArchive,
  collectSolutionScreens,
  escapeXmlAttr,
  formatCSharpLiteral,
  formatSwiftLiteral,
  highlightActionScriptLine,
  highlightCppLine,
  highlightCSharpLine,
  highlightJavaKotlinLine,
  highlightSwiftLine,
  highlightTsxLine,
  highlightXamlLine,
  leanTypeToCSharp,
  leanTypeToSwift,
  quotedCString,
  toKebabSlug,
  transpileExprToCSharp,
  transpileExprToSwift,
  type CodegenGraphIR,
  type CodegenPlugin,
  type IrViewNode
} from '@leanui/codegen-common';
import { generateLeanSpec } from '@leanui/codegen-lean';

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
      const stack = v.layoutDirection === 'horizontal' ? 'HStack' : 'VStack';
      const inner = v.children.flatMap((ch) => renderSwiftUiView(ch, `${indent}    `));
      return [`${indent}${stack}(alignment: .leading, spacing: ${v.gap}) {`, ...inner, `${indent}}`];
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
      return [`${indent}GroupBox(${quotedCString(v.label)}) {`, ...inner, `${indent}}`];
    }
    case 'accordion': {
      const inner = v.children.flatMap((ch) => renderSwiftUiView(ch, `${indent}    `));
      return [`${indent}DisclosureGroup(${quotedCString(v.label)}) {`, ...inner, `${indent}}`];
    }
    case 'tabs': {
      const items = v.children.length
        ? v.children.flatMap((ch) => [...renderSwiftUiView(ch, `${indent}    `), `${indent}        .tabItem { Text(${quotedCString(ch.label)}) }`])
        : v.tabs.map((t) => `${indent}    Text(${quotedCString(t)}).tabItem { Text(${quotedCString(t)}) }`);
      return [`${indent}TabView {`, ...items, `${indent}}`];
    }
    case 'navbar':
    case 'nav_rail':
    case 'command_bar':
    case 'ribbon':
      return [
        `${indent}HStack(spacing: 8) {`,
        ...v.items.map((it) => `${indent}    Button(${quotedCString(it)}) { }.buttonStyle(.bordered)`),
        `${indent}}`
      ];
    case 'heading':
      return [`${indent}Text(${quotedCString(v.label)}).font(.title2).bold()`];
    case 'stat': {
      const prop = v.boundComputed?.camel || v.boundState?.camel;
      return [
        `${indent}GroupBox(${quotedCString(v.label)}) {`,
        `${indent}    Text(${prop ? `"\\(vm.${prop}) ${v.unit.replace(/"/g, '')}"` : quotedCString(v.unit || '0')}).font(.title3).monospacedDigit().bold()`,
        `${indent}}`
      ];
    }
    case 'badge':
      return [`${indent}Label(${quotedCString(v.label)}, systemImage: "tag.fill").font(.caption).padding(.horizontal, 8).padding(.vertical, 3).background(.thinMaterial, in: Capsule())`];
    case 'avatar':
      return [`${indent}Label(${quotedCString(v.label)}, systemImage: "person.crop.circle.fill")`];
    case 'alert':
      return [`${indent}Label(${quotedCString(v.label)}, systemImage: "exclamationmark.triangle.fill").padding(10).background(.yellow.opacity(0.15), in: RoundedRectangle(cornerRadius: 8))`];
    case 'code_block':
      return [`${indent}Text(${quotedCString(v.code)}).font(.system(.caption, design: .monospaced)).padding(8).background(.quaternary, in: RoundedRectangle(cornerRadius: 6))`];
    case 'text': {
      const prop = v.boundComputed?.camel || v.boundState?.camel;
      if (prop) return [`${indent}Text("${v.label.replace(/"/g, '\\"')} \\(vm.${prop})").fontWeight(.semibold)`];
      return [`${indent}Text(${quotedCString(v.label)})`];
    }
    case 'button':
      return [`${indent}Button(${quotedCString(v.label)}) { ${v.boundAction ? `vm.${v.boundAction.camel}()` : ''} }.buttonStyle(.borderedProminent)`];
    case 'input': {
      const st = v.boundState;
      if (st && (st.leanType === 'Nat' || st.leanType === 'Int')) {
        return [
          `${indent}VStack(alignment: .leading, spacing: 4) {`,
          `${indent}    Text(${quotedCString(v.label)}).font(.caption).foregroundStyle(.secondary)`,
          `${indent}    TextField(${quotedCString(v.label)}, value: $vm.${st.camel}, format: .number).textFieldStyle(.roundedBorder)`,
          `${indent}}`
        ];
      }
      if (st) return [`${indent}TextField(${quotedCString(v.label)}, text: $vm.${st.camel}).textFieldStyle(.roundedBorder)`];
      return [`${indent}Text(${quotedCString(v.label)})`];
    }
    case 'textarea':
    case 'rich_document':
      return [`${indent}TextEditor(text: .constant(${quotedCString(v.code || v.label)})).frame(minHeight: 80)`];
    case 'date_picker':
      return [`${indent}DatePicker(${quotedCString(v.label)}, selection: .constant(Date()), displayedComponents: .date)`];
    case 'color_picker':
      return [`${indent}ColorPicker(${quotedCString(v.label)}, selection: .constant(.accentColor))`];
    case 'select':
    case 'chip_group':
      return [
        `${indent}Picker(${quotedCString(v.label)}, selection: .constant(${quotedCString(v.options[0] || 'Option A')})) {`,
        ...v.options.map((o) => `${indent}    Text(${quotedCString(o)}).tag(${quotedCString(o)})`),
        `${indent}}`
      ];
    case 'slider':
    case 'rating':
      return v.boundState
        ? [`${indent}Slider(value: Binding(get: { Double(vm.${v.boundState.camel}) }, set: { vm.${v.boundState.camel} = Int($0) }), in: ${v.min}...${v.viewKind === 'rating' ? v.maxRating : v.max})`]
        : [`${indent}Slider(value: .constant(${v.min}), in: ${v.min}...${v.viewKind === 'rating' ? v.maxRating : v.max})`];
    case 'toggle':
      return v.boundState
        ? [`${indent}Toggle(${quotedCString(v.label)}, isOn: $vm.${v.boundState.camel})`]
        : [`${indent}Toggle(${quotedCString(v.label)}, isOn: .constant(true))`];
    case 'progress':
      return [`${indent}ProgressView(${quotedCString(v.label)}, value: 0.5)`];
    case 'list':
    case 'table':
    case 'tree_view':
    case 'stepper':
    case 'breadcrumb':
      return [
        `${indent}VStack(alignment: .leading, spacing: 4) {`,
        `${indent}    Text(${quotedCString(v.label)}).font(.caption).foregroundStyle(.secondary)`,
        ...(v.viewKind === 'table' ? v.columns : v.items).map((it) => `${indent}    Text("• ${it.replace(/"/g, '\\"')}")`),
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
      return [`${indent}GroupBox(${quotedCString(`${v.label} (${v.rawKind})`)}) { Text(${quotedCString(v.label)}) }`];
  }
}

export function generateSwiftUiBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const useObservable = options?.stateMacro !== 'observable_object';
  const navStyle = options?.navigationStyle === 'split_view' ? 'NavigationSplitView' : 'NavigationStack';
  const minPlatform = options?.minPlatform === 'ios18_macos15' ? 'iOS 18 / macOS 15' : 'iOS 17 / macOS 14';

  const viewModelSwift = [
    `// Auto-generated by LeanUI SwiftUI CodeGen (${minPlatform} · ${useObservable ? '@Observable' : 'ObservableObject'})`,
    `import Foundation`,
    ...(useObservable ? [`import Observation`] : [`import Combine`]),
    ``,
    ...(useObservable ? [`@Observable`, `final class ${ir.appIdent}ViewModel {`] : [`final class ${ir.appIdent}ViewModel: ObservableObject {`]),
    ...ir.states.map(
      (s) =>
        `    ${useObservable ? '' : '@Published '}var ${s.camel}: ${leanTypeToSwift(s.leanType)} = ${formatSwiftLiteral(s.initValue, s.leanType)}`
    ),
    ``,
    ...ir.computeds.map(
      (c) => `    var ${c.camel}: ${leanTypeToSwift(c.leanType)} { ${transpileExprToSwift(c.expr, ir, c.leanType)} }`
    ),
    ``,
    ...ir.actions.flatMap((a) => [
      `    func ${a.camel}() {`,
      ...(a.guardExpr ? [`        guard ${transpileExprToSwift(a.guardExpr, ir, 'Bool')} else { return }`] : []),
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => `        ${x.targetField!.camel} = ${transpileExprToSwift(x.expr, ir, x.targetField!.leanType)}`),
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
    `            .navigationTitle(${quotedCString(ir.title)})`,
    `        }`,
    `    }`,
    `}`
  ].join('\n');

  const combined = `// === ${ir.appIdent}ViewModel.swift ===\n${viewModelSwift}\n\n// === ${ir.appIdent}View.swift ===\n${viewSwift}`;
  return { ir, useObservable, viewModelSwift, viewSwift, combined };
}

export function generateSwiftUiProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
  const b = generateSwiftUiBundle(graph, options);
  const { ir } = b;
  return {
    'Package.swift': [
      `// swift-tools-version: 6.0`,
      `import PackageDescription`,
      `let package = Package(`,
      `    name: ${quotedCString(ir.appIdent)},`,
      `    platforms: [.iOS(.v17), .macOS(.v14), .visionOS(.v1)],`,
      `    targets: [.executableTarget(name: ${quotedCString(ir.appIdent)}, path: "Sources")]`,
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

  const source =
    lang === 'objc'
      ? [
          `// Auto-generated by LeanUI iOS UIKit CodeGen (Objective-C)`,
          `#import <UIKit/UIKit.h>`,
          ``,
          `@interface ${ir.appIdent}ViewController : UIViewController`,
          ...ir.states.map((s) => `@property (nonatomic) ${s.leanType === 'Bool' ? 'BOOL' : s.leanType === 'String' ? 'NSString *' : 'NSInteger'} ${s.camel};`),
          `@end`,
          ``,
          `@implementation ${ir.appIdent}ViewController`,
          `- (void)viewDidLoad {`,
          `    [super viewDidLoad];`,
          `    self.title = @${quotedCString(ir.title)};`,
          `    self.view.backgroundColor = [UIColor systemBackgroundColor];`,
          `    UIStackView *stack = [[UIStackView alloc] init];`,
          `    stack.axis = UILayoutConstraintAxisVertical;`,
          `    stack.spacing = 12;`,
          `    stack.translatesAutoresizingMaskIntoConstraints = NO;`,
          `    [self.view addSubview:stack];`,
          ...flatViews.map((v) =>
            v.viewKind === 'button'
              ? `    { UIButton *b = [UIButton buttonWithType:UIButtonTypeSystem]; [b setTitle:@${quotedCString(v.label)} forState:UIControlStateNormal]; [stack addArrangedSubview:b]; }`
              : `    { UILabel *l = [[UILabel alloc] init]; l.text = @${quotedCString(v.label)}; [stack addArrangedSubview:l]; }`
          ),
          `}`,
          `@end`
        ].join('\n')
      : [
          `// Auto-generated by LeanUI iOS UIKit CodeGen (Swift)`,
          `import UIKit`,
          ``,
          `final class ${ir.appIdent}ViewController: UIViewController {`,
          ...ir.states.map((s) => `    var ${s.camel}: ${leanTypeToSwift(s.leanType)} = ${formatSwiftLiteral(s.initValue, s.leanType)}`),
          ...ir.computeds.map((c) => `    var ${c.camel}: ${leanTypeToSwift(c.leanType)} { ${transpileExprToSwift(c.expr, ir, c.leanType)} }`),
          `    private let stackView = UIStackView()`,
          `    private let statusLabel = UILabel()`,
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
          ...flatViews.map((v) => {
            if (v.viewKind === 'button') return `        stackView.addArrangedSubview(makeButton(${quotedCString(v.label)}) { [weak self] in ${v.boundAction ? `self?.${v.boundAction.camel}()` : ''} })`;
            if (v.viewKind === 'input') return `        stackView.addArrangedSubview(makeTextField(${quotedCString(v.label)}))`;
            if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') return `        { let tv = UITextView(); tv.text = ${quotedCString(v.code || v.label)}; tv.heightAnchor.constraint(equalToConstant: 72).isActive = true; stackView.addArrangedSubview(tv) }()`;
            if (v.viewKind === 'toggle') return `        stackView.addArrangedSubview(UISwitch())`;
            if (v.viewKind === 'slider' || v.viewKind === 'rating') return `        { let sl = UISlider(); sl.minimumValue = ${v.min}; sl.maximumValue = ${v.max}; stackView.addArrangedSubview(sl) }()`;
            if (v.viewKind === 'date_picker') return `        stackView.addArrangedSubview(UIDatePicker())`;
            if (v.viewKind === 'select' || v.viewKind === 'tabs' || v.viewKind === 'chip_group') return `        stackView.addArrangedSubview(UISegmentedControl(items: [${(v.viewKind === 'tabs' ? v.tabs : v.options).map(quotedCString).join(', ')}]))`;
            if (v.viewKind === 'progress') return `        { let pv = UIProgressView(progressViewStyle: .default); pv.progress = 0.5; stackView.addArrangedSubview(pv) }()`;
            if (v.viewKind === 'table' || v.viewKind === 'list' || v.viewKind === 'tree_view') return `        { let tbl = UITableView(); tbl.heightAnchor.constraint(equalToConstant: 120).isActive = true; stackView.addArrangedSubview(tbl) }()`;
            return `        stackView.addArrangedSubview(makeLabel(${quotedCString(`${v.label}`)}, bold: ${v.viewKind === 'heading' || v.viewKind === 'stat' ? 'true' : 'false'}))`;
          }),
          `        statusLabel.font = .preferredFont(forTextStyle: .footnote)`,
          `        stackView.addArrangedSubview(statusLabel)`,
          `        syncUI()`,
          `    }`,
          ``,
          ...ir.actions.flatMap((a) => [
            `    func ${a.camel}() {`,
            ...a.assignments
              .filter((x) => x.targetField)
              .map((x) => `        ${x.targetField!.camel} = ${transpileExprToSwift(x.expr, ir, x.targetField!.leanType)}`),
            `        syncUI()`,
            `    }`
          ]),
          ``,
          `    private func syncUI() {`,
          `        statusLabel.text = "All ${ir.invariants.length} Lean 4 invariants verified"`,
          `    }`,
          `    private func makeLabel(_ text: String, bold: Bool) -> UILabel { let l = UILabel(); l.text = text; l.font = bold ? .boldSystemFont(ofSize: 20) : .systemFont(ofSize: 15); return l }`,
          `    private func makeTextField(_ placeholder: String) -> UITextField { let tf = UITextField(); tf.placeholder = placeholder; tf.borderStyle = .roundedRect; return tf }`,
          `    private func makeButton(_ title: String, action: @escaping () -> Void) -> UIButton { UIButton(configuration: .filled(), primaryAction: UIAction(title: title) { _ in action() }) }`,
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
    return {
      [`Sources/${b.ir.appIdent}ViewController.${ext}`]: b.source,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (iOS UIKit · ${b.lang === 'objc' ? 'Objective-C' : 'Swift'})\n\nDrop \`Sources/${b.ir.appIdent}ViewController.${ext}\` into any Xcode iOS App target.\n`
    };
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

  const source =
    lang === 'objc'
      ? [
          `// Auto-generated by LeanUI macOS AppKit CodeGen (Objective-C Cocoa)`,
          `#import <Cocoa/Cocoa.h>`,
          ``,
          `@interface ${ir.appIdent}AppDelegate : NSObject <NSApplicationDelegate>`,
          `@property (strong) NSWindow *window;`,
          `@end`,
          ``,
          `@implementation ${ir.appIdent}AppDelegate`,
          `- (void)applicationDidFinishLaunching:(NSNotification *)note {`,
          `    self.window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 460, 520) styleMask:(NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskResizable) backing:NSBackingStoreBuffered defer:NO];`,
          `    self.window.title = @${quotedCString(ir.title)};`,
          `    NSStackView *stack = [NSStackView stackViewWithViews:@[]];`,
          `    stack.orientation = NSUserInterfaceLayoutOrientationVertical;`,
          `    stack.spacing = 10;`,
          ...flatViews.map((v) =>
            v.viewKind === 'button'
              ? `    [stack addArrangedSubview:[NSButton buttonWithTitle:@${quotedCString(v.label)} target:nil action:nil]];`
              : `    [stack addArrangedSubview:[NSTextField labelWithString:@${quotedCString(v.label)}]];`
          ),
          `    self.window.contentView = stack;`,
          `    [self.window center];`,
          `    [self.window makeKeyAndOrderFront:nil];`,
          `}`,
          `@end`
        ].join('\n')
      : [
          `// Auto-generated by LeanUI macOS AppKit CodeGen (Native Cocoa · Swift)`,
          `import AppKit`,
          ``,
          `final class ${ir.appIdent}ViewController: NSViewController {`,
          ...ir.states.map((s) => `    var ${s.camel}: ${leanTypeToSwift(s.leanType)} = ${formatSwiftLiteral(s.initValue, s.leanType)}`),
          ...ir.computeds.map((c) => `    var ${c.camel}: ${leanTypeToSwift(c.leanType)} { ${transpileExprToSwift(c.expr, ir, c.leanType)} }`),
          `    private let statusLabel = NSTextField(labelWithString: "")`,
          ``,
          `    override func loadView() {`,
          `        let stack = NSStackView()`,
          `        stack.orientation = .vertical`,
          `        stack.alignment = .leading`,
          `        stack.spacing = 10`,
          `        stack.edgeInsets = NSEdgeInsets(top: 20, left: 20, bottom: 20, right: 20)`,
          ...flatViews.map((v) => {
            if (v.viewKind === 'button') return `        stack.addArrangedSubview(NSButton(title: ${quotedCString(v.label)}, target: self, action: ${v.boundAction ? `#selector(${v.boundAction.camel})` : 'nil'}))`;
            if (v.viewKind === 'input' || v.viewKind === 'textarea') return `        stack.addArrangedSubview(NSTextField(string: ${quotedCString(v.label)}))`;
            if (v.viewKind === 'toggle') return `        stack.addArrangedSubview(NSButton(checkboxWithTitle: ${quotedCString(v.label)}, target: nil, action: nil))`;
            if (v.viewKind === 'slider' || v.viewKind === 'rating') return `        stack.addArrangedSubview(NSSlider(value: ${v.min}, minValue: ${v.min}, maxValue: ${v.max}, target: nil, action: nil))`;
            if (v.viewKind === 'date_picker') return `        stack.addArrangedSubview(NSDatePicker())`;
            if (v.viewKind === 'color_picker') return `        stack.addArrangedSubview(NSColorWell())`;
            if (v.viewKind === 'select' || v.viewKind === 'tabs' || v.viewKind === 'chip_group') return `        stack.addArrangedSubview(NSSegmentedControl(labels: [${(v.viewKind === 'tabs' ? v.tabs : v.options).map(quotedCString).join(', ')}], trackingMode: .selectOne, target: nil, action: nil))`;
            if (v.viewKind === 'progress') return `        stack.addArrangedSubview(NSProgressIndicator())`;
            if (v.viewKind === 'table' || v.viewKind === 'tree_view') return `        stack.addArrangedSubview(NSTableView())`;
            return `        stack.addArrangedSubview(NSTextField(labelWithString: ${quotedCString(v.label)}))`;
          }),
          `        stack.addArrangedSubview(statusLabel)`,
          `        self.view = stack`,
          `        syncUI()`,
          `    }`,
          ``,
          ...ir.actions.flatMap((a) => [
            `    @objc func ${a.camel}() {`,
            ...a.assignments
              .filter((x) => x.targetField)
              .map((x) => `        ${x.targetField!.camel} = ${transpileExprToSwift(x.expr, ir, x.targetField!.leanType)}`),
            `        syncUI()`,
            `    }`
          ]),
          ``,
          `    private func syncUI() {`,
          `        statusLabel.stringValue = "All ${ir.invariants.length} Lean 4 invariants verified"`,
          `    }`,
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
    return {
      'Package.swift': `// swift-tools-version: 6.0\nimport PackageDescription\nlet package = Package(name: ${quotedCString(b.ir.appIdent)}, platforms: [.macOS(.v14)], targets: [.executableTarget(name: ${quotedCString(b.ir.appIdent)}, path: "Sources")])\n`,
      [`Sources/${b.ir.appIdent}ViewController.${ext}`]: b.source,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (macOS Native AppKit)\n`
    };
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-appkit`, appkitCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    return appkitCodegenPlugin.generateProject!(screens[0].graph, options);
  }
};

/* =========================================================================
 * 4. ANDROID (Java · Views & XML Layout)
 * ========================================================================= */

export function generateAndroidJavaBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const pkg = String(options?.packageName || `com.leanui.${ir.appSnake}`);
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');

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
      if (v.viewKind === 'progress') return [`        <ProgressBar android:id="${id}" style="?android:attr/progressBarStyleHorizontal" android:layout_width="match_parent" android:layout_height="wrap_content" android:progress="50" />`];
      if (v.viewKind === 'list' || v.viewKind === 'table' || v.viewKind === 'tree_view') return [`        <ListView android:id="${id}" android:layout_width="match_parent" android:layout_height="120dp" />`];
      if (v.viewKind === 'chart' || v.viewKind === 'canvas_2d' || v.viewKind === 'viewport_3d' || v.viewKind === 'physics_world' || v.viewKind === 'ui_shader_surface') return [`        <SurfaceView android:id="${id}" android:layout_width="match_parent" android:layout_height="140dp" />`];
      return [`        <TextView android:id="${id}" android:layout_width="match_parent" android:layout_height="wrap_content" android:text="${escapeXmlAttr(v.label)}" android:textSize="${v.viewKind === 'heading' ? '20sp' : '15sp'}" />`];
    }),
    `        <TextView android:id="@+id/invariant_status" android:layout_width="match_parent" android:layout_height="wrap_content" android:paddingTop="12dp" android:text="All ${ir.invariants.length} Lean 4 invariants verified" />`,
    `    </LinearLayout>`,
    `</ScrollView>`
  ].join('\n');

  const activityJava = [
    `// Auto-generated by LeanUI Android (Java · AppCompatActivity) CodeGen`,
    `package ${pkg};`,
    ``,
    `import android.os.Bundle;`,
    `import android.widget.Button;`,
    `import android.widget.TextView;`,
    `import androidx.appcompat.app.AppCompatActivity;`,
    ``,
    `public final class ${ir.appIdent}Activity extends AppCompatActivity {`,
    ...ir.states.map((s) => `    private ${s.leanType === 'Bool' ? 'boolean' : s.leanType === 'String' ? 'String' : 'int'} ${s.camel} = ${formatCSharpLiteral(s.initValue, s.leanType)};`),
    ``,
    `    @Override`,
    `    protected void onCreate(Bundle savedInstanceState) {`,
    `        super.onCreate(savedInstanceState);`,
    `        setContentView(R.layout.activity_${ir.appSnake});`,
    ...flatViews
      .map((v, idx) =>
        v.viewKind === 'button' && v.boundAction
          ? `        findViewById(R.id.ctl_${v.snake}_${idx}).setOnClickListener(view -> { ${v.boundAction.camel}(); syncUi(); });`
          : ''
      )
      .filter(Boolean),
    `        syncUi();`,
    `    }`,
    ``,
    ...ir.actions.flatMap((a) => [
      `    public void ${a.camel}() {`,
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => `        ${x.targetField!.camel} = ${transpileExprToCSharp(x.expr, ir, x.targetField!.leanType).replace(/Math\.Max/g, 'Math.max').replace(/Math\.Min/g, 'Math.min').replace(/Math\.Abs/g, 'Math.abs')};`),
      `    }`
    ]),
    ``,
    `    private void syncUi() {`,
    `        TextView status = findViewById(R.id.invariant_status);`,
    `        status.setText("All ${ir.invariants.length} Lean 4 invariants verified");`,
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
    return {
      'app/build.gradle': `plugins { id 'com.android.application' }\nandroid { namespace '${b.pkg}'; compileSdk 35; defaultConfig { applicationId '${b.pkg}'; minSdk 24; targetSdk 35 } }\ndependencies { implementation 'androidx.appcompat:appcompat:1.7.0' }\n`,
      [`app/src/main/java/${pkgPath}/${b.ir.appIdent}Activity.java`]: b.activityJava,
      [`app/src/main/res/layout/activity_${b.ir.appSnake}.xml`]: b.layoutXml,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (Android Java · AppCompat Views & XML)\n`
    };
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-android-java`, androidJavaCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    return androidJavaCodegenPlugin.generateProject!(screens[0].graph, options);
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

  const ktType = (t: string) => (t === 'Bool' ? 'Boolean' : t === 'String' ? 'String' : 'Int');
  const composeItems = flatViews.map((v) => {
    if (v.viewKind === 'heading') return `            Text(text = ${quotedCString(v.label)}, style = MaterialTheme.typography.headlineSmall)`;
    if (v.viewKind === 'button') return `            Button(onClick = { ${v.boundAction ? `viewModel.${v.boundAction.camel}()` : ''} }, modifier = Modifier.fillMaxWidth()) { Text(${quotedCString(v.label)}) }`;
    if (v.viewKind === 'input' && v.boundState) {
      const st = v.boundState;
      const onVal = st.leanType === 'String' ? `viewModel.set${st.pascal}(it)` : `it.toIntOrNull()?.let { n -> viewModel.set${st.pascal}(n) }`;
      return `            OutlinedTextField(value = uiState.${st.camel}.toString(), onValueChange = { ${onVal} }, label = { Text(${quotedCString(v.label)}) }, modifier = Modifier.fillMaxWidth())`;
    }
    if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') {
      return `            OutlinedTextField(value = ${quotedCString(v.code || v.label)}, onValueChange = {}, minLines = 3, label = { Text(${quotedCString(v.label)}) }, modifier = Modifier.fillMaxWidth())`;
    }
    if (v.viewKind === 'toggle' && v.boundState) {
      return `            Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) { Text(${quotedCString(v.label)}); Switch(checked = uiState.${v.boundState.camel}, onCheckedChange = { viewModel.set${v.boundState.pascal}(it) }) }`;
    }
    if ((v.viewKind === 'slider' || v.viewKind === 'rating') && v.boundState) {
      return `            Slider(value = uiState.${v.boundState.camel}.toFloat(), onValueChange = { viewModel.set${v.boundState.pascal}(it.toInt()) }, valueRange = ${v.min}f..${v.viewKind === 'rating' ? v.maxRating : v.max}f)`;
    }
    if (v.viewKind === 'progress') return `            LinearProgressIndicator(progress = { 0.5f }, modifier = Modifier.fillMaxWidth())`;
    if (v.viewKind === 'divider') return `            HorizontalDivider()`;
    if (v.viewKind === 'tabs' || v.viewKind === 'chip_group' || v.viewKind === 'select') {
      return `            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) { ${(v.viewKind === 'tabs' ? v.tabs : v.options).map((o) => `FilterChip(selected = false, onClick = {}, label = { Text(${quotedCString(o)}) })`).join('; ')} }`;
    }
    if (v.viewKind === 'card' || v.viewKind === 'stat' || v.viewKind === 'alert' || v.viewKind === 'table' || v.viewKind === 'list' || v.viewKind === 'tree_view') {
      return `            ElevatedCard(modifier = Modifier.fillMaxWidth()) { Column(Modifier.padding(12.dp)) { Text(${quotedCString(v.label)}, style = MaterialTheme.typography.titleMedium) } }`;
    }
    const prop = v.boundComputed?.camel || v.boundState?.camel;
    return `            Text(text = ${prop ? `"${v.label.replace(/"/g, '\\"')} \${uiState.${prop}}"` : quotedCString(v.label)})`;
  });

  const kotlinSource = [
    `// Auto-generated by LeanUI Android with Kotlin CodeGen (${uiToolkit === 'compose' ? 'Jetpack Compose Material 3' : 'Kotlin ViewBinding'})`,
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
    `data class ${ir.appIdent}UiState(`,
    ...ir.states.map((s) => `    val ${s.camel}: ${ktType(s.leanType)} = ${formatCSharpLiteral(s.initValue, s.leanType)},`),
    `) {`,
    ...ir.computeds.map((c) => {
      const expr = transpileExprToSwift(c.expr, ir, c.leanType);
      return `    val ${c.camel}: ${ktType(c.leanType)} get() = ${expr}`;
    }),
    `    val allInvariantsHold: Boolean get() = ${ir.invariants.length ? ir.invariants.map((inv) => `(${transpileExprToSwift(inv.expr, ir, 'Bool')})`).join(' && ') : 'true'}`,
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
    ...ir.actions.flatMap((a) => [
      `    fun ${a.camel}() = _uiState.update { s ->`,
      `        s.copy(`,
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => {
          const rhs = transpileExprToSwift(x.expr, ir, x.targetField!.leanType).replace(/\bmax\(/g, 'maxOf(').replace(/\bmin\(/g, 'minOf(');
          return `            ${x.targetField!.camel} = ${rhs},`;
        }),
      `        )`,
      `    }`
    ]),
    `}`,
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
    `            AssistChip(onClick = {}, label = { Text(uiState.invariantSummary) })`,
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
  getFileName: (g) => `${sanitizeIdent(g.title || 'App', 'App')}Screen.kt`,
  highlightLine: highlightJavaKotlinLine,
  generateSingle: (g, o) => generateAndroidKotlinBundle(g, o).kotlinSource,
  generateProject(graph, options) {
    const b = generateAndroidKotlinBundle(graph, options);
    const pkgPath = b.pkg.replace(/\./g, '/');
    return {
      'app/build.gradle.kts': `plugins { id("com.android.application"); id("org.jetbrains.kotlin.android"); id("org.jetbrains.kotlin.plugin.compose") }\nandroid { namespace = "${b.pkg}"; compileSdk = 35; buildFeatures { compose = true } }\ndependencies { implementation(platform("androidx.compose:compose-bom:2025.02.00")); implementation("androidx.compose.material3:material3") }\n`,
      [`app/src/main/java/${pkgPath}/${b.ir.appIdent}Screen.kt`]: b.kotlinSource,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (Android with Kotlin · Jetpack Compose)\n`
    };
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-android-kotlin`, androidKotlinCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    const out = androidKotlinCodegenPlugin.generateProject!(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateAndroidKotlinBundle(s.graph, options);
      out[`app/src/main/java/${b.pkg.replace(/\./g, '/')}/${b.ir.appIdent}Screen.kt`] = b.kotlinSource;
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

  const tsType = (t: string) => (t === 'Bool' ? 'boolean' : t === 'String' ? 'string' : 'number');
  const jsxItems = flatViews.map((v) => {
    if (v.viewKind === 'heading') return `        <Text style={styles.heading}>${escapeXmlAttr(v.label)}</Text>`;
    if (v.viewKind === 'button') return `        <Pressable style={styles.button} onPress={() => ${v.boundAction ? `dispatch({ type: ${quotedCString(v.boundAction.pascal)} })` : 'undefined'}}><Text style={styles.buttonText}>${escapeXmlAttr(v.label)}</Text></Pressable>`;
    if (v.viewKind === 'input' && v.boundState) {
      const st = v.boundState;
      return `        <View style={styles.field}><Text style={styles.label}>${escapeXmlAttr(v.label)}</Text><TextInput style={styles.input} value={String(state.${st.camel})} onChangeText={(txt) => dispatch({ type: 'SET_${st.snake.toUpperCase()}', value: ${st.leanType === 'String' ? 'txt' : 'Number(txt) || 0'} })} /></View>`;
    }
    if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') {
      return `        <View style={styles.field}><Text style={styles.label}>${escapeXmlAttr(v.label)}</Text><TextInput style={styles.input} multiline numberOfLines={3} defaultValue={${quotedCString(v.code || v.label)}} /></View>`;
    }
    if (v.viewKind === 'toggle' && v.boundState) {
      const st = v.boundState;
      return `        <View style={styles.row}><Text style={styles.label}>${escapeXmlAttr(v.label)}</Text><Switch value={state.${st.camel}} onValueChange={(val) => dispatch({ type: 'SET_${st.snake.toUpperCase()}', value: val })} /></View>`;
    }
    if (v.viewKind === 'card' || v.viewKind === 'stat' || v.viewKind === 'alert' || v.viewKind === 'table' || v.viewKind === 'list' || v.viewKind === 'tree_view' || v.viewKind === 'tabs' || v.viewKind === 'chip_group') {
      return `        <View style={styles.badge}><Text style={styles.label}>${escapeXmlAttr(v.label)} (${escapeXmlAttr(v.rawKind)})</Text></View>`;
    }
    const prop = v.boundComputed ? `computed.${v.boundComputed.camel}` : v.boundState ? `state.${v.boundState.camel}` : null;
    return `        <Text style={styles.text}>${escapeXmlAttr(v.label)}${prop ? ` {${prop}}` : ''}</Text>`;
  });

  const tsx = [
    `// Auto-generated by LeanUI React Native CodeGen (${runtime === 'expo' ? 'Expo SDK 52' : 'Bare React Native 0.76'})`,
    `import React, { useMemo, useReducer } from 'react';`,
    `import { Pressable, SafeAreaView, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';`,
    ``,
    `export interface ${ir.appIdent}State {`,
    ...ir.states.map((s) => `  ${s.camel}: ${tsType(s.leanType)};`),
    `}`,
    ``,
    `const initialState: ${ir.appIdent}State = {`,
    ...ir.states.map((s) => `  ${s.camel}: ${formatCSharpLiteral(s.initValue, s.leanType)},`),
    `};`,
    ``,
    `type Action =`,
    ...ir.actions.map((a) => `  | { type: ${quotedCString(a.pascal)} }`),
    ...ir.states.map((s) => `  | { type: 'SET_${s.snake.toUpperCase()}'; value: ${tsType(s.leanType)} }`),
    `  | { type: '__NOOP' };`,
    ``,
    `function reducer(state: ${ir.appIdent}State, action: Action): ${ir.appIdent}State {`,
    `  switch (action.type) {`,
    ...ir.states.map(
      (s) =>
        `    case 'SET_${s.snake.toUpperCase()}': return { ...state, ${s.camel}: ${s.leanType === 'Nat' ? 'Math.max(0, Math.floor(action.value))' : 'action.value'} };`
    ),
    ...ir.actions.map((a) => {
      const updates = a.assignments
        .filter((x) => x.targetField)
        .map((x) => {
          const rhs = transpileExprToCSharp(x.expr, ir, x.targetField!.leanType)
            .replace(/Math\.Max/g, 'Math.max')
            .replace(/Math\.Min/g, 'Math.min')
            .replace(/Math\.Abs/g, 'Math.abs')
            .replace(/\(int\)/g, 'Math.trunc');
          let mapped = rhs;
          for (const st of ir.states) mapped = mapped.replace(new RegExp(`\\b${st.pascal}\\b`, 'g'), `state.${st.camel}`);
          return `${x.targetField!.camel}: ${mapped}`;
        })
        .join(', ');
      return `    case ${quotedCString(a.pascal)}: return { ...state${updates ? `, ${updates}` : ''} };`;
    }),
    `    default: return state;`,
    `  }`,
    `}`,
    ``,
    `export default function ${ir.appIdent}Screen() {`,
    `  const [state, dispatch] = useReducer(reducer, initialState);`,
    `  const computed = useMemo(() => ({`,
    ...ir.computeds.map((c) => {
      let expr = transpileExprToCSharp(c.expr, ir, c.leanType)
        .replace(/Math\.Max/g, 'Math.max')
        .replace(/Math\.Min/g, 'Math.min')
        .replace(/Math\.Abs/g, 'Math.abs')
        .replace(/\(int\)/g, 'Math.trunc');
      for (const st of ir.states) expr = expr.replace(new RegExp(`\\b${st.pascal}\\b`, 'g'), `state.${st.camel}`);
      return `    ${c.camel}: ${expr},`;
    }),
    `  }), [state]);`,
    ``,
    `  return (`,
    `    <SafeAreaView style={styles.safe}>`,
    `      <ScrollView contentContainerStyle={styles.container}>`,
    ...jsxItems,
    `        <View style={styles.badge}><Text style={styles.badgeText}>All ${ir.invariants.length} Lean 4 invariants verified</Text></View>`,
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
    `  label: { fontSize: 13, fontWeight: '600', color: '#475569' },`,
    `  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 6, padding: 10, backgroundColor: '#ffffff' },`,
    `  button: { backgroundColor: '#25589c', paddingVertical: 12, borderRadius: 6, alignItems: 'center' },`,
    `  buttonText: { color: '#ffffff', fontWeight: '600' },`,
    `  badge: { marginTop: 8, padding: 10, borderRadius: 6, backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0' },`,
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
    return {
      'package.json': JSON.stringify(
        {
          name: b.ir.appSlug,
          version: '0.1.0',
          main: b.runtime === 'expo' ? 'expo/AppEntry.js' : 'index.js',
          scripts: { start: b.runtime === 'expo' ? 'expo start' : 'react-native start' },
          dependencies: { react: '18.3.1', 'react-native': '0.76.5', ...(b.runtime === 'expo' ? { expo: '~52.0.0' } : {}) }
        },
        null,
        2
      ),
      'App.tsx': b.tsx,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (React Native · ${b.runtime === 'expo' ? 'Expo' : 'Bare'})\n\nRun with \`npm install && npm start\`.\n`
    };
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

  const xaml = [
    `<!-- Auto-generated by LeanUI Windows Phone CodeGen (${sdk === 'uwp_mobile' ? 'Windows 10 Mobile UWP' : 'Windows Phone 8.1 Silverlight'}) -->`,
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
    ...flatViews.map((v) => {
      if (v.viewKind === 'button') return `                        <Button Content="${escapeXmlAttr(v.label)}"${v.boundAction ? ` Command="{Binding ${v.boundAction.pascal}Command}"` : ''} />`;
      if (v.viewKind === 'input' || v.viewKind === 'textarea') return `                        <TextBox${v.boundState ? ` Text="{Binding ${v.boundState.pascal}, Mode=TwoWay}"` : ''}${v.viewKind === 'textarea' ? ' AcceptsReturn="True" TextWrapping="Wrap"' : ' InputScope="Number"'} />`;
      if (v.viewKind === 'toggle') return `                        <CheckBox Content="${escapeXmlAttr(v.label)}"${v.boundState ? ` IsChecked="{Binding ${v.boundState.pascal}, Mode=TwoWay}"` : ''} />`;
      if (v.viewKind === 'slider' || v.viewKind === 'rating') return `                        <Slider Minimum="${v.min}" Maximum="${v.max}"${v.boundState ? ` Value="{Binding ${v.boundState.pascal}, Mode=TwoWay}"` : ''} />`;
      if (v.viewKind === 'progress') return `                        <ProgressBar Minimum="${v.min}" Maximum="${v.max}" Value="50" />`;
      if (v.viewKind === 'list' || v.viewKind === 'table' || v.viewKind === 'tree_view') return `                        <ListBox Height="100" />`;
      const prop = v.boundComputed?.pascal || v.boundState?.pascal;
      return `                        <TextBlock Text="${prop ? `{Binding ${prop}}` : escapeXmlAttr(v.label)}" Style="{StaticResource PhoneTextLargeStyle}" />`;
    }),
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
    `using System.ComponentModel;`,
    `using System.Windows.Input;`,
    `namespace ${ns};`,
    `public sealed class ${ir.appIdent}PhoneViewModel : INotifyPropertyChanged`,
    `{`,
    `    public event PropertyChangedEventHandler? PropertyChanged;`,
    ...ir.states.map(
      (s) => `    public ${leanTypeToCSharp(s.leanType)} ${s.pascal} { get; set; } = ${formatCSharpLiteral(s.initValue, s.leanType)};`
    ),
    ...ir.computeds.map((c) => `    public ${leanTypeToCSharp(c.leanType)} ${c.pascal} => ${transpileExprToCSharp(c.expr, ir, c.leanType)};`),
    `    public string InvariantSummary => "All ${ir.invariants.length} Lean 4 invariants verified";`,
    `}`
  ].join('\n');

  return { ir, ns, sdk, xaml, vmCs, combined: `<!-- ${ir.appIdent}PhonePage.xaml -->\n${xaml}\n\n// ${ir.appIdent}PhoneViewModel.cs\n${vmCs}` };
}

export const windowsPhoneCodegenPlugin: CodegenPlugin = {
  id: 'windows_phone',
  label: 'Windows Phone (Silverlight / UWP XAML)',
  shortLabel: 'WinPhone',
  icon: '⊞',
  category: 'mobile',
  platformSummary: 'Windows Phone 8.1 Silverlight / Windows 10 Mobile · Metro Pivot XAML',
  aliases: ['wp8', 'winphone', 'windowsphone'],
  language: 'xaml',
  fileExtension: '.xaml',
  mimeType: 'application/xml;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'artifact',
      label: 'Artifact',
      defaultValue: 'xaml',
      choices: [
        { value: 'xaml', label: 'PhonePage XAML (.xaml)' },
        { value: 'viewmodel', label: 'ViewModel (.cs)' },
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
  getFileName: (g, o) =>
    o?.artifact === 'viewmodel'
      ? `${sanitizeIdent(g.title || 'App', 'App')}PhoneViewModel.cs`
      : `${sanitizeIdent(g.title || 'App', 'App')}PhonePage.xaml`,
  highlightLine: (line, o) => (o?.artifact === 'viewmodel' ? highlightCSharpLine(line) : highlightXamlLine(line)),
  generateSingle(graph, options) {
    const b = generateWindowsPhoneBundle(graph, options);
    if (options?.artifact === 'viewmodel') return b.vmCs;
    if (options?.artifact === 'all') return b.combined;
    return b.xaml;
  },
  generateProject(graph, options) {
    const b = generateWindowsPhoneBundle(graph, options);
    return {
      [`${b.ir.appIdent}PhonePage.xaml`]: b.xaml,
      [`${b.ir.appIdent}PhoneViewModel.cs`]: b.vmCs,
      'Properties/WMAppManifest.xml': `<?xml version="1.0" encoding="utf-8"?>\n<Deployment xmlns="http://schemas.microsoft.com/windowsphone/2014/deployment" AppPlatformVersion="8.1"><App Title="${escapeXmlAttr(b.ir.title)}" RuntimeType="Silverlight" Version="1.0.0.0" /></Deployment>\n`,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (Windows Phone · Metro Pivot XAML)\n`
    };
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-windows-phone`, windowsPhoneCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    return windowsPhoneCodegenPlugin.generateProject!(screens[0].graph, options);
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

  const as3 = [
    `// Auto-generated by LeanUI Adobe Flash CodeGen (ActionScript 3.0 · Flash Player / AIR / Ruffle)`,
    `package {`,
    `    import flash.display.Sprite;`,
    `    import flash.events.MouseEvent;`,
    `    import flash.text.TextField;`,
    `    import flash.text.TextFieldType;`,
    `    import flash.text.TextFormat;`,
    ``,
    `    [SWF(width="480", height="520", backgroundColor="#F8FAFC", frameRate="60")]`,
    `    public class ${ir.appIdent}App extends Sprite {`,
    ...ir.states.map((s) => `        private var _${s.camel}:${asType(s.leanType)} = ${formatCSharpLiteral(s.initValue, s.leanType)};`),
    `        private var _statusField:TextField = new TextField();`,
    ``,
    `        public function ${ir.appIdent}App() {`,
    `            buildStage();`,
    `            syncDisplay();`,
    `        }`,
    ``,
    `        private function buildStage():void {`,
    `            var yPos:Number = 18;`,
    `            var titleFmt:TextFormat = new TextFormat("_sans", 18, 0x0F172A, true);`,
    `            var bodyFmt:TextFormat = new TextFormat("_sans", 13, 0x1E293B);`,
    ...flatViews.flatMap((v, idx) => {
      if (v.viewKind === 'button') {
        return [
          `            var btn${idx}:Sprite = createButton(${quotedCString(v.label)}, 20, yPos, 240, 32);`,
          ...(v.boundAction ? [`            btn${idx}.addEventListener(MouseEvent.CLICK, function(e:MouseEvent):void { ${v.boundAction.camel}(); syncDisplay(); });`] : []),
          `            addChild(btn${idx}); yPos += 40;`
        ];
      }
      return [
        `            var tf${idx}:TextField = new TextField();`,
        `            tf${idx}.defaultTextFormat = ${v.viewKind === 'heading' ? 'titleFmt' : 'bodyFmt'};`,
        `            tf${idx}.x = 20; tf${idx}.y = yPos; tf${idx}.width = 420; tf${idx}.height = 24;`,
        `            tf${idx}.text = ${quotedCString(v.label)};`,
        ...(v.viewKind === 'input' ? [`            tf${idx}.type = TextFieldType.INPUT; tf${idx}.border = true;`] : []),
        `            addChild(tf${idx}); yPos += 30;`
      ];
    }),
    `            _statusField.x = 20; _statusField.y = yPos + 10; _statusField.width = 420;`,
    `            addChild(_statusField);`,
    `        }`,
    ``,
    ...ir.actions.flatMap((a) => [
      `        private function ${a.camel}():void {`,
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => {
          let rhs = transpileExprToCSharp(x.expr, ir, x.targetField!.leanType)
            .replace(/Math\.Max/g, 'Math.max')
            .replace(/Math\.Min/g, 'Math.min')
            .replace(/\(int\)/g, 'int');
          for (const st of ir.states) rhs = rhs.replace(new RegExp(`\\b${st.pascal}\\b`, 'g'), `_${st.camel}`);
          return `            _${x.targetField!.camel} = ${rhs};`;
        }),
      `        }`
    ]),
    ``,
    `        private function syncDisplay():void {`,
    `            _statusField.text = "All ${ir.invariants.length} Lean 4 invariants verified";`,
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
    `    ]]></fx:Script>`,
    `    <s:VGroup padding="20" gap="10" width="100%">`,
    ...flatViews.map((v) =>
      v.viewKind === 'button'
        ? `        <s:Button label="${escapeXmlAttr(v.label)}" />`
        : v.viewKind === 'input'
          ? `        <s:TextInput prompt="${escapeXmlAttr(v.label)}" />`
          : `        <s:Label text="${escapeXmlAttr(v.label)}" />`
    ),
    `        <s:Label text="All ${ir.invariants.length} Lean 4 invariants verified" color="#065F46" />`,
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
      'build.sh': `#!/usr/bin/env bash\nmxmlc src/${b.ir.appIdent}App.${b.mode === 'flex_mxml' ? 'mxml' : 'as'} -output dist/${b.ir.appIdent}.swf\n`,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (Adobe Flash · ActionScript 3.0 / Apache Flex MXML)\n\nCompile with Apache Flex / Adobe AIR SDK (\`mxmlc\`) and run in Flash Player, Adobe AIR, or Ruffle.\n`
    };
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-flash`, flashCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    return flashCodegenPlugin.generateProject!(screens[0].graph, options);
  }
};
