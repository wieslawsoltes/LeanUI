import {
  getAllModules,
  resolveModuleGraph,
  sanitizeIdent,
  toPascalCase,
  type LeanUISolution,
  type SpecGraph
} from '@leanui/core';
import {
  buildCodegenGraphIR,
  collectSolutionScreens,
  fmtFloatLiteral,
  formatDartLiteral,
  highlightCodeLine,
  leanTypeToDart,
  quotedDartString,
  toCamelCase,
  toSnakeCase,
  transpileExprToDart,
  type CodegenGraphIR,
  type CodegenPlugin,
  type IrViewNode
} from '@leanui/codegen-common';
import { generateLeanSpec } from '@leanui/codegen-lean';

export interface FlutterTargetOptions {
  designSystem?: 'material3' | 'cupertino';
  stateManagement?: 'change_notifier' | 'riverpod';
  artifact?: 'all' | 'viewmodel' | 'widget';
}

interface FlutterCollectionInfo {
  name: string;
  camel: string;
  pascal: string;
  sampleItems: string[];
}

function extractCollections(graph: SpecGraph): FlutterCollectionInfo[] {
  const seen = new Set<string>();
  const out: FlutterCollectionInfo[] = [];
  for (const n of graph.nodes) {
    if (n.kind !== 'collection') continue;
    const rawName = String(n.name || n.id || 'items');
    const ident = sanitizeIdent(rawName, 'items');
    const camel = toCamelCase(ident);
    if (seen.has(camel)) continue;
    seen.add(camel);
    const rawItems = n.initialRows;
    const sampleItems = Array.isArray(rawItems) && rawItems.length > 0
      ? rawItems.map((x) => {
          const vals = Object.values(x || {});
          return vals.length > 0 ? String(vals[0]) : JSON.stringify(x);
        })
      : ['Item 1', 'Item 2'];
    out.push({
      name: rawName,
      camel,
      pascal: toPascalCase(ident),
      sampleItems
    });
  }
  return out;
}

function getFlutterOpts(options?: Record<string, unknown>): Required<FlutterTargetOptions> {
  return {
    designSystem: options?.designSystem === 'cupertino' ? 'cupertino' : 'material3',
    stateManagement: options?.stateManagement === 'riverpod' ? 'riverpod' : 'change_notifier',
    artifact:
      options?.artifact === 'viewmodel' || options?.artifact === 'widget'
        ? options.artifact
        : 'all'
  };
}

function emitViewModelDart(
  ir: CodegenGraphIR,
  collections: FlutterCollectionInfo[],
  opts: Required<FlutterTargetOptions>,
  standalone: boolean
): string {
  const isRiverpod = opts.stateManagement === 'riverpod';
  const cls = ir.appIdent;
  const vmClass = `${cls}ViewModel`;
  const stateClass = `${cls}State`;
  const providerName = `${toCamelCase(cls)}Provider`;

  const imports = standalone
    ? [
        `import 'dart:math' as math;`,
        isRiverpod
          ? `import 'package:flutter_riverpod/flutter_riverpod.dart';`
          : `import 'package:flutter/foundation.dart';`,
        ``
      ]
    : [];

  const invExprs = ir.invariants.map((inv) => transpileExprToDart(inv.expr, ir, 'Bool', ''));

  if (isRiverpod) {
    const fields = ir.states.map((s) => `  final ${leanTypeToDart(s.leanType)} ${s.camel};`);
    const colFields = collections.map((c) => `  final List<String> ${c.camel};`);
    const ctorParams = [
      ...ir.states.map((s) => `    this.${s.camel} = ${formatDartLiteral(s.initValue, s.leanType)},`),
      ...collections.map(
        (c) => `    this.${c.camel} = const <String>[${c.sampleItems.map((it) => quotedDartString(it)).join(', ')}],`
      )
    ];
    const copyParams = [
      ...ir.states.map((s) => `    ${leanTypeToDart(s.leanType)}? ${s.camel},`),
      ...collections.map((c) => `    List<String>? ${c.camel},`)
    ];
    const copyBody = [
      ...ir.states.map((s) => `      ${s.camel}: ${s.camel} ?? this.${s.camel},`),
      ...collections.map((c) => `      ${c.camel}: ${c.camel} ?? this.${c.camel},`)
    ];

    const computedGetters = ir.computeds.map((c) => {
      const ty = leanTypeToDart(c.leanType);
      const expr = transpileExprToDart(c.expr, ir, c.leanType, '');
      return `  ${ty} get ${c.camel} => ${expr};`;
    });

    const invChecks = ir.invariants.map((inv, idx) => {
      const expr = invExprs[idx];
      return `    if (!(${expr})) failed.add(${quotedDartString(inv.name)});`;
    });

    const actionMethods = ir.actions.map((act) => {
      const hasGuard = Boolean(act.guardExpr && act.guardExpr.trim() && act.guardExpr.trim() !== 'true');
      const guard = hasGuard ? transpileExprToDart(act.guardExpr, ir, 'Bool', 'state.') : '';
      const updates = act.assignments
        .filter((a) => a.targetField)
        .map((a) => {
          const tf = a.targetField!;
          const expr = transpileExprToDart(a.expr, ir, tf.leanType, 'state.');
          return `      ${tf.camel}: ${expr},`;
        });
      return [
        `  void ${act.camel}() {`,
        ...(hasGuard ? [`    if (!(${guard})) return;`] : []),
        ...(updates.length ? [`    state = state.copyWith(`, ...updates, `    );`] : [`    state = state.copyWith();`]),
        `  }`
      ].join('\n');
    });

    const setterMethods = ir.states.map((s) => {
      const ty = leanTypeToDart(s.leanType);
      const valExpr = s.leanType === 'Nat' ? 'math.max(0, value)' : 'value';
      return [
        `  void set${s.pascal}(${ty} value) {`,
        `    state = state.copyWith(${s.camel}: ${valExpr});`,
        `  }`
      ].join('\n');
    });

    const colMethods = collections.map((c) =>
      [
        `  void addTo${c.pascal}(String item) {`,
        `    if (item.trim().isEmpty) return;`,
        `    state = state.copyWith(${c.camel}: <String>[...state.${c.camel}, item.trim()]);`,
        `  }`,
        `  void removeFrom${c.pascal}(int index) {`,
        `    if (index < 0 || index >= state.${c.camel}.length) return;`,
        `    final next = <String>[...state.${c.camel}]..removeAt(index);`,
        `    state = state.copyWith(${c.camel}: next);`,
        `  }`
      ].join('\n')
    );

    return [
      ...imports,
      `/// Immutable verified state snapshot for ${ir.title} (LeanUI Flutter · Riverpod).`,
      `class ${stateClass} {`,
      ...(fields.length ? fields : [`  final bool ready;`]),
      ...colFields,
      ``,
      `  const ${stateClass}({`,
      ...(ctorParams.length ? ctorParams : [`    this.ready = true,`]),
      `  });`,
      ``,
      `  ${stateClass} copyWith({`,
      ...(copyParams.length ? copyParams : [`    bool? ready,`]),
      `  }) {`,
      `    return ${stateClass}(`,
      ...(copyBody.length ? copyBody : [`      ready: ready ?? this.ready,`]),
      `    );`,
      `  }`,
      ``,
      ...computedGetters,
      ``,
      `  bool get invariantsHold => ${invExprs.length ? invExprs.map((e) => `(${e})`).join(' && ') : 'true'};`,
      ``,
      `  List<String> get violatedInvariants {`,
      `    final failed = <String>[];`,
      ...invChecks,
      `    return failed;`,
      `  }`,
      `}`,
      ``,
      `/// Riverpod Notifier controller enforcing Lean 4 guards and Nat clamping.`,
      `class ${cls}Notifier extends Notifier<${stateClass}> {`,
      `  @override`,
      `  ${stateClass} build() => const ${stateClass}();`,
      ``,
      ...actionMethods,
      ...setterMethods,
      ...colMethods,
      `}`,
      ``,
      `final ${providerName} = NotifierProvider<${cls}Notifier, ${stateClass}>(${cls}Notifier.new);`
    ].join('\n');
  }

  // Default: Built-in Flutter ChangeNotifier (zero external dependencies)
  const fields = ir.states.map(
    (s) => `  ${leanTypeToDart(s.leanType)} _${s.camel} = ${formatDartLiteral(s.initValue, s.leanType)};`
  );
  const getters = ir.states.map((s) => `  ${leanTypeToDart(s.leanType)} get ${s.camel} => _${s.camel};`);
  const colFields = collections.map(
    (c) => `  final List<String> _${c.camel} = <String>[${c.sampleItems.map((it) => quotedDartString(it)).join(', ')}];`
  );
  const colGetters = collections.map(
    (c) => `  List<String> get ${c.camel} => List<String>.unmodifiable(_${c.camel});`
  );

  const computedGetters = ir.computeds.map((c) => {
    const ty = leanTypeToDart(c.leanType);
    const expr = transpileExprToDart(c.expr, ir, c.leanType, '');
    return `  ${ty} get ${c.camel} => ${expr};`;
  });

  const invChecks = ir.invariants.map((inv, idx) => {
    const expr = invExprs[idx];
    return `    if (!(${expr})) failed.add(${quotedDartString(inv.name)});`;
  });

  const actionMethods = ir.actions.map((act) => {
    const hasGuard = Boolean(act.guardExpr && act.guardExpr.trim() && act.guardExpr.trim() !== 'true');
    const guard = hasGuard ? transpileExprToDart(act.guardExpr, ir, 'Bool', '') : '';
    const assigns = act.assignments
      .filter((a) => a.targetField)
      .map((a) => {
        const tf = a.targetField!;
        const expr = transpileExprToDart(a.expr, ir, tf.leanType, '');
        return `    _${tf.camel} = ${expr};`;
      });
    return [
      `  void ${act.camel}() {`,
      ...(hasGuard ? [`    if (!(${guard})) return;`] : []),
      ...assigns,
      `    notifyListeners();`,
      `  }`
    ].join('\n');
  });

  const setterMethods = ir.states.map((s) => {
    const ty = leanTypeToDart(s.leanType);
    const valExpr = s.leanType === 'Nat' ? 'math.max(0, value)' : 'value';
    return [
      `  void set${s.pascal}(${ty} value) {`,
      `    _${s.camel} = ${valExpr};`,
      `    notifyListeners();`,
      `  }`
    ].join('\n');
  });

  const colMethods = collections.map((c) =>
    [
      `  void addTo${c.pascal}(String item) {`,
      `    if (item.trim().isEmpty) return;`,
      `    _${c.camel}.add(item.trim());`,
      `    notifyListeners();`,
      `  }`,
      `  void removeFrom${c.pascal}(int index) {`,
      `    if (index < 0 || index >= _${c.camel}.length) return;`,
      `    _${c.camel}.removeAt(index);`,
      `    notifyListeners();`,
      `  }`
    ].join('\n')
  );

  return [
    ...imports,
    `/// Reactive ChangeNotifier ViewModel for ${ir.title} (LeanUI Flutter).`,
    `class ${vmClass} extends ChangeNotifier {`,
    ...(fields.length ? fields : [`  bool _ready = true;`]),
    ...(getters.length ? getters : [`  bool get ready => _ready;`]),
    ...colFields,
    ...colGetters,
    ``,
    ...computedGetters,
    ``,
    `  bool get invariantsHold => ${invExprs.length ? invExprs.map((e) => `(${e})`).join(' && ') : 'true'};`,
    ``,
    `  List<String> get violatedInvariants {`,
    `    final failed = <String>[];`,
    ...invChecks,
    `    return failed;`,
    `  }`,
    ``,
    ...actionMethods,
    ...setterMethods,
    ...colMethods,
    `}`
  ].join('\n');
}

function emitFlutterWidgetNode(
  vn: IrViewNode,
  ir: CodegenGraphIR,
  opts: Required<FlutterTargetOptions>,
  indent: string,
  stateRef: string,
  ctrlRef: string
): string {
  const isCupertino = opts.designSystem === 'cupertino';
  const label = quotedDartString(vn.label || vn.name);

  switch (vn.viewKind) {
    case 'button': {
      const act = vn.boundAction;
      const onPressed = act ? `() => ${ctrlRef}.${act.camel}()` : '() {}';
      if (isCupertino) {
        return `${indent}CupertinoButton.filled(\n${indent}  onPressed: ${onPressed},\n${indent}  child: Text(${label}),\n${indent})`;
      }
      return `${indent}FilledButton(\n${indent}  onPressed: ${onPressed},\n${indent}  child: Text(${label}),\n${indent})`;
    }
    case 'input':
    case 'textarea': {
      const st = vn.boundState;
      const isNum = st && (st.leanType === 'Int' || st.leanType === 'Nat');
      const maxLines = vn.viewKind === 'textarea' ? 4 : 1;
      const onChanged = st
        ? isNum
          ? `(v) => ${ctrlRef}.set${st.pascal}(int.tryParse(v) ?? ${stateRef}.${st.camel})`
          : `(v) => ${ctrlRef}.set${st.pascal}(v)`
        : '(_) {}';
      if (isCupertino) {
        return `${indent}CupertinoTextField(\n${indent}  placeholder: ${quotedDartString(vn.placeholder || vn.label || vn.name)},\n${indent}  maxLines: ${maxLines},\n${indent}  keyboardType: ${isNum ? 'TextInputType.number' : 'TextInputType.text'},\n${indent}  onChanged: ${onChanged},\n${indent})`;
      }
      return `${indent}TextField(\n${indent}  maxLines: ${maxLines},\n${indent}  decoration: InputDecoration(\n${indent}    labelText: ${label},\n${indent}    hintText: ${quotedDartString(vn.placeholder || '')},\n${indent}    border: const OutlineInputBorder(),\n${indent}  ),\n${indent}  keyboardType: ${isNum ? 'TextInputType.number' : 'TextInputType.text'},\n${indent}  onChanged: ${onChanged},\n${indent})`;
    }
    case 'slider': {
      const st = vn.boundState;
      const min = Number.isFinite(vn.min) ? vn.min : 0;
      const max = Number.isFinite(vn.max) && vn.max > min ? vn.max : min + 100;
      const minLit = fmtFloatLiteral(min);
      const maxLit = fmtFloatLiteral(max);
      const valExpr = st && (st.leanType === 'Nat' || st.leanType === 'Int')
        ? `${stateRef}.${st.camel}.toDouble().clamp(${minLit}, ${maxLit}).toDouble()`
        : minLit;
      const onChanged = st && (st.leanType === 'Nat' || st.leanType === 'Int')
        ? `(v) => ${ctrlRef}.set${st.pascal}(v.round())`
        : '(_) {}';
      const sliderWidget = isCupertino
        ? `CupertinoSlider(value: ${valExpr}, min: ${minLit}, max: ${maxLit}, onChanged: ${onChanged})`
        : `Slider(value: ${valExpr}, min: ${minLit}, max: ${maxLit}, label: ${st ? `'\${${stateRef}.${st.camel}}'` : label}, onChanged: ${onChanged})`;
      return `${indent}Column(\n${indent}  crossAxisAlignment: CrossAxisAlignment.start,\n${indent}  children: <Widget>[\n${indent}    Text(${label}),\n${indent}    ${sliderWidget},\n${indent}  ],\n${indent})`;
    }
    case 'toggle': {
      const st = vn.boundState;
      const valExpr = st && st.leanType === 'Bool' ? `${stateRef}.${st.camel}` : 'false';
      const onChanged = st && st.leanType === 'Bool' ? `(v) => ${ctrlRef}.set${st.pascal}(v)` : '(_) {}';
      if (isCupertino) {
        return `${indent}Row(\n${indent}  mainAxisAlignment: MainAxisAlignment.spaceBetween,\n${indent}  children: <Widget>[\n${indent}    Text(${label}),\n${indent}    CupertinoSwitch(value: ${valExpr}, onChanged: ${onChanged}),\n${indent}  ],\n${indent})`;
      }
      return `${indent}SwitchListTile(\n${indent}  title: Text(${label}),\n${indent}  value: ${valExpr},\n${indent}  onChanged: ${onChanged},\n${indent})`;
    }
    case 'select': {
      const items = vn.options.length ? vn.options : ['Option A', 'Option B'];
      const st = vn.boundState;
      const curVal = st && st.leanType === 'String' ? `${stateRef}.${st.camel}` : quotedDartString(items[0]);
      const onChanged =
        st && st.leanType === 'String' ? `(v) { if (v != null) ${ctrlRef}.set${st.pascal}(v); }` : '(_) {}';
      const dartItems = `const <String>[${items.map((o) => quotedDartString(o)).join(', ')}]`;
      if (isCupertino) {
        return `${indent}CupertinoButton(\n${indent}  onPressed: () { showCupertinoModalPopup<void>(context: context, builder: (ctx) => CupertinoActionSheet(title: Text(${label}), actions: ${dartItems}.map((o) => CupertinoActionSheetAction(onPressed: () { ${st && st.leanType === 'String' ? `${ctrlRef}.set${st.pascal}(o);` : ''} Navigator.pop(ctx); }, child: Text(o))).toList(), cancelButton: CupertinoActionSheetAction(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')))); },\n${indent}  child: Text(${quotedDartString(vn.label || vn.name)} + ': ' + (${curVal}).toString()),\n${indent})`;
      }
      return `${indent}DropdownButtonFormField<String>(\n${indent}  value: ${dartItems}.contains(${curVal}) ? ${curVal} : ${quotedDartString(items[0])},\n${indent}  decoration: InputDecoration(labelText: ${label}, border: const OutlineInputBorder()),\n${indent}  items: ${dartItems}.map((o) => DropdownMenuItem<String>(value: o, child: Text(o))).toList(),\n${indent}  onChanged: ${onChanged},\n${indent})`;
    }
    case 'progress': {
      const st = vn.boundState;
      const cmp = vn.boundComputed;
      const rawExpr = st && (st.leanType === 'Nat' || st.leanType === 'Int')
        ? `${stateRef}.${st.camel}`
        : cmp && (cmp.leanType === 'Nat' || cmp.leanType === 'Int')
          ? `${stateRef}.${cmp.camel}`
          : '50';
      const maxVal = vn.max > 0 ? vn.max : 100;
      return `${indent}Column(\n${indent}  crossAxisAlignment: CrossAxisAlignment.start,\n${indent}  children: <Widget>[\n${indent}    Text(${label}),\n${indent}    const SizedBox(height: 6),\n${indent}    LinearProgressIndicator(value: (${rawExpr} / ${fmtFloatLiteral(maxVal)}).clamp(0.0, 1.0).toDouble()),\n${indent}  ],\n${indent})`;
    }
    case 'badge':
    case 'chip_group': {
      const val = vn.boundState
        ? `${stateRef}.${vn.boundState.camel}`
        : vn.boundComputed
          ? `${stateRef}.${vn.boundComputed.camel}`
          : '';
      const txt = val ? `${quotedDartString(`${vn.label || vn.name}: `)} + (${val}).toString()` : label;
      if (isCupertino) {
        return `${indent}DecoratedBox(\n${indent}  decoration: BoxDecoration(color: CupertinoColors.systemGrey5, borderRadius: BorderRadius.circular(12)),\n${indent}  child: Padding(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4), child: Text(${txt})),\n${indent})`;
      }
      return `${indent}Chip(label: Text(${txt}))`;
    }
    case 'alert': {
      const bg =
        vn.severity === 'error'
          ? 'const Color(0xFFFEE2E2)'
          : vn.severity === 'warning'
            ? 'const Color(0xFFFEF3C7)'
            : 'const Color(0xFFE0F2FE)';
      return `${indent}Container(\n${indent}  width: double.infinity,\n${indent}  padding: const EdgeInsets.all(12),\n${indent}  decoration: BoxDecoration(color: ${bg}, borderRadius: BorderRadius.circular(10)),\n${indent}  child: Text(${label}),\n${indent})`;
    }
    case 'stat': {
      const unitSuffix = vn.unit ? ` + ${quotedDartString(` ${vn.unit}`)}` : '';
      const val = vn.boundComputed
        ? `(${stateRef}.${vn.boundComputed.camel}).toString()${unitSuffix}`
        : vn.boundState
          ? `(${stateRef}.${vn.boundState.camel}).toString()${unitSuffix}`
          : quotedDartString(vn.unit || '0');
      return `${indent}Container(\n${indent}  padding: const EdgeInsets.all(12),\n${indent}  decoration: BoxDecoration(border: Border.all(color: const Color(0xFFCBD5E1)), borderRadius: BorderRadius.circular(10)),\n${indent}  child: Column(\n${indent}    crossAxisAlignment: CrossAxisAlignment.start,\n${indent}    children: <Widget>[\n${indent}      Text(${label}, style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),\n${indent}      const SizedBox(height: 4),\n${indent}      Text(${val}, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),\n${indent}    ],\n${indent}  ),\n${indent})`;
    }
    case 'code_block': {
      return `${indent}Container(\n${indent}  width: double.infinity,\n${indent}  padding: const EdgeInsets.all(12),\n${indent}  decoration: BoxDecoration(color: const Color(0xFF0F172A), borderRadius: BorderRadius.circular(8)),\n${indent}  child: Text(${quotedDartString(vn.code || vn.label || '// Verified LeanUI')}, style: const TextStyle(fontFamily: 'monospace', color: Color(0xFFE2E8F0))),\n${indent})`;
    }
    case 'canvas_2d':
    case 'viewport_3d':
    case 'ui_shader_surface': {
      return `${indent}SizedBox(\n${indent}  height: 140,\n${indent}  width: double.infinity,\n${indent}  child: CustomPaint(painter: _${ir.appIdent}CanvasPainter()),\n${indent})`;
    }
    case 'divider':
      return isCupertino ? `${indent}const SizedBox(height: 12)` : `${indent}const Divider()`;
    case 'spacer':
      return `${indent}const SizedBox(height: 12)`;
    case 'heading':
      return `${indent}Text(${label}, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold))`;
    case 'container':
    case 'grid':
    case 'card':
    case 'scroll':
    case 'split_view':
    case 'tabs':
    case 'tab_page': {
      const kids = vn.children.map((ch) =>
        emitFlutterWidgetNode(ch, ir, opts, `${indent}    `, stateRef, ctrlRef)
      );
      if (vn.layoutDirection === 'horizontal') {
        return `${indent}Wrap(\n${indent}  spacing: ${vn.gap || 8},\n${indent}  runSpacing: ${vn.gap || 8},\n${indent}  crossAxisAlignment: WrapCrossAlignment.center,\n${indent}  children: <Widget>[\n${kids.join(',\n')}\n${indent}  ],\n${indent})`;
      }
      const colBody = `${indent}  child: Column(\n${indent}    crossAxisAlignment: CrossAxisAlignment.stretch,\n${indent}    children: <Widget>[\n${kids.join(`,\n${indent}      const SizedBox(height: ${vn.gap || 8}),\n`)}\n${indent}    ],\n${indent}  )`;
      if (vn.viewKind === 'card' && !isCupertino) {
        return `${indent}Card(\n${indent}  child: Padding(\n${indent}    padding: const EdgeInsets.all(${vn.padding || 12}),\n${colBody},\n${indent}  ),\n${indent})`;
      }
      return `${indent}Padding(\n${indent}  padding: const EdgeInsets.all(${vn.padding || 8}),\n${colBody},\n${indent})`;
    }
    default: {
      const expr = vn.boundComputed
        ? `${quotedDartString(`${vn.label || vn.name}: `)} + (${stateRef}.${vn.boundComputed.camel}).toString()`
        : vn.boundState
          ? `${quotedDartString(`${vn.label || vn.name}: `)} + (${stateRef}.${vn.boundState.camel}).toString()`
          : label;
      return `${indent}Text(${expr}, style: const TextStyle(fontSize: 15))`;
    }
  }
}

function emitScreenDart(
  ir: CodegenGraphIR,
  collections: FlutterCollectionInfo[],
  opts: Required<FlutterTargetOptions>,
  standalone: boolean
): string {
  const isCupertino = opts.designSystem === 'cupertino';
  const isRiverpod = opts.stateManagement === 'riverpod';
  const cls = ir.appIdent;
  const vmClass = `${cls}ViewModel`;
  const providerName = `${toCamelCase(cls)}Provider`;
  const stateRef = isRiverpod ? 'state' : 'viewModel';
  const ctrlRef = isRiverpod ? 'notifier' : 'viewModel';

  const imports = standalone
    ? [
        isCupertino
          ? `import 'package:flutter/cupertino.dart';`
          : `import 'package:flutter/material.dart';`,
        ...(isRiverpod ? [`import 'package:flutter_riverpod/flutter_riverpod.dart';`] : []),
        `import 'view_model.dart';`,
        ``
      ]
    : [];

  const hasCanvas = ir.allViews.some(
    (v) => v.viewKind === 'canvas_2d' || v.viewKind === 'viewport_3d' || v.viewKind === 'ui_shader_surface'
  );
  const canvasPainter = hasCanvas
    ? [
        ``,
        `class _${cls}CanvasPainter extends CustomPainter {`,
        `  @override`,
        `  void paint(Canvas canvas, Size size) {`,
        `    final paint = Paint()..color = const Color(0xFF2563EB)..strokeWidth = 2..style = PaintingStyle.stroke;`,
        `    canvas.drawRRect(RRect.fromRectAndRadius(Offset.zero & size, const Radius.circular(10)), paint);`,
        `  }`,
        `  @override`,
        `  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;`,
        `}`
      ]
    : [];

  const viewWidgets = ir.rootViews.map((rv) =>
    emitFlutterWidgetNode(rv, ir, opts, '              ', stateRef, ctrlRef)
  );

  const metricsRows = [
    ...ir.states.map(
      (s) =>
        `              Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: <Widget>[const Text(${quotedDartString(s.name)}), Text('\${${stateRef}.${s.camel}}', style: const TextStyle(fontWeight: FontWeight.w600))]),`
    ),
    ...ir.computeds.map(
      (c) =>
        `              Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: <Widget>[const Text(${quotedDartString(c.name)}), Text('\${${stateRef}.${c.camel}}', style: const TextStyle(fontWeight: FontWeight.bold))]),`
    )
  ];

  const actionButtons = ir.actions.map((act) =>
    isCupertino
      ? `                CupertinoButton.filled(padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8), onPressed: () => ${ctrlRef}.${act.camel}(), child: Text(${quotedDartString(act.name)})),`
      : `                FilledButton(onPressed: () => ${ctrlRef}.${act.camel}(), child: Text(${quotedDartString(act.name)})),`
  );

  const collectionWidgets = collections.map((c) =>
    [
      `              const SizedBox(height: 12),`,
      `              Text('${c.name.replace(/'/g, "\\'")} (\${${stateRef}.${c.camel}.length})', style: const TextStyle(fontWeight: FontWeight.bold)),`,
      `              ...${stateRef}.${c.camel}.asMap().entries.map((entry) => Row(`,
      `                mainAxisAlignment: MainAxisAlignment.spaceBetween,`,
      `                children: <Widget>[`,
      `                  Expanded(child: Text(entry.value)),`,
      `                  ${isCupertino ? 'CupertinoButton' : 'TextButton'}(onPressed: () => ${ctrlRef}.removeFrom${c.pascal}(entry.key), child: const Text('Remove')),`,
      `                ],`,
      `              )),`
    ].join('\n')
  );

  const bodyContent = [
    `        SafeArea(`,
    `          child: SingleChildScrollView(`,
    `            padding: const EdgeInsets.all(16),`,
    `            child: Column(`,
    `              crossAxisAlignment: CrossAxisAlignment.stretch,`,
    `              children: <Widget>[`,
    `                Semantics(`,
    `                  label: 'Lean 4 Invariant Verification Status',`,
    `                  child: Container(`,
    `                    padding: const EdgeInsets.all(12),`,
    `                    decoration: BoxDecoration(`,
    `                      color: ${stateRef}.invariantsHold ? const Color(0xFFDCFCE7) : const Color(0xFFFEE2E2),`,
    `                      borderRadius: BorderRadius.circular(10),`,
    `                    ),`,
    `                    child: Text(`,
    `                      ${stateRef}.invariantsHold ? 'All ${ir.invariants.length} Lean 4 invariants verified' : 'Invariant violation: \${${stateRef}.violatedInvariants.join(", ")}',`,
    `                      style: TextStyle(fontWeight: FontWeight.w700, color: ${stateRef}.invariantsHold ? const Color(0xFF166534) : const Color(0xFF991B1B)),`,
    `                    ),`,
    `                  ),`,
    `                ),`,
    `                const SizedBox(height: 16),`,
    ...(metricsRows.length
      ? [
          `                Container(`,
          `                  padding: const EdgeInsets.all(12),`,
          `                  decoration: BoxDecoration(border: Border.all(color: const Color(0xFFCBD5E1)), borderRadius: BorderRadius.circular(10)),`,
          `                  child: Column(children: <Widget>[`,
          ...metricsRows,
          `                  ]),`,
          `                ),`,
          `                const SizedBox(height: 12),`
        ]
      : []),
    ...(actionButtons.length
      ? [
          `                Wrap(`,
          `                  spacing: 8,`,
          `                  runSpacing: 8,`,
          `                  children: <Widget>[`,
          ...actionButtons,
          `                  ],`,
          `                ),`,
          `                const SizedBox(height: 12),`
        ]
      : []),
    ...(viewWidgets.length
      ? [
          ...viewWidgets.map((w) => `${w},`),
          `                const SizedBox(height: 12),`
        ]
      : []),
    ...collectionWidgets,
    `              ],`,
    `            ),`,
    `          ),`,
    `        )`
  ].join('\n');

  const scaffold = isCupertino
    ? [
        `    return CupertinoPageScaffold(`,
        `      navigationBar: CupertinoNavigationBar(middle: Text(${quotedDartString(ir.title)})),`,
        `      child: ${bodyContent.trimStart()},`,
        `    );`
      ].join('\n')
    : [
        `    return Scaffold(`,
        `      appBar: AppBar(title: Text(${quotedDartString(ir.title)})),`,
        `      body: ${bodyContent.trimStart()},`,
        `    );`
      ].join('\n');

  if (isRiverpod) {
    return [
      ...imports,
      `class ${cls}Screen extends ConsumerWidget {`,
      `  const ${cls}Screen({super.key});`,
      ``,
      `  @override`,
      `  Widget build(BuildContext context, WidgetRef ref) {`,
      `    final state = ref.watch(${providerName});`,
      `    final notifier = ref.read(${providerName}.notifier);`,
      scaffold,
      `  }`,
      `}`,
      ...canvasPainter
    ].join('\n');
  }

  return [
    ...imports,
    `class ${cls}Screen extends StatelessWidget {`,
    `  final ${vmClass} viewModel;`,
    `  const ${cls}Screen({super.key, required this.viewModel});`,
    ``,
    `  @override`,
    `  Widget build(BuildContext context) {`,
    `    return ListenableBuilder(`,
    `      listenable: viewModel,`,
    `      builder: (BuildContext context, Widget? _) {`,
    scaffold
      .split('\n')
      .map((l) => `    ${l}`)
      .join('\n'),
    `      },`,
    `    );`,
    `  }`,
    `}`,
    ...canvasPainter
  ].join('\n');
}

function emitAppEntryDart(ir: CodegenGraphIR, opts: Required<FlutterTargetOptions>, standalone: boolean): string {
  const isCupertino = opts.designSystem === 'cupertino';
  const isRiverpod = opts.stateManagement === 'riverpod';
  const cls = ir.appIdent;
  const vmClass = `${cls}ViewModel`;

  const imports = standalone
    ? [
        isCupertino
          ? `import 'package:flutter/cupertino.dart';`
          : `import 'package:flutter/material.dart';`,
        ...(isRiverpod ? [`import 'package:flutter_riverpod/flutter_riverpod.dart';`] : []),
        `import 'screen.dart';`,
        ...(!isRiverpod ? [`import 'view_model.dart';`] : []),
        ``
      ]
    : [];

  const mainFn = isRiverpod
    ? `void main() => runApp(const ProviderScope(child: ${cls}App()));`
    : `void main() => runApp(${cls}App());`;

  const homeExpr = isRiverpod ? `const ${cls}Screen()` : `${cls}Screen(viewModel: _viewModel)`;

  const appWidget = isCupertino
    ? [
        `    return CupertinoApp(`,
        `      title: ${quotedDartString(ir.title)},`,
        `      theme: const CupertinoThemeData(primaryColor: CupertinoColors.activeBlue),`,
        `      home: ${homeExpr},`,
        `    );`
      ].join('\n')
    : [
        `    return MaterialApp(`,
        `      title: ${quotedDartString(ir.title)},`,
        `      debugShowCheckedModeBanner: false,`,
        `      theme: ThemeData(`,
        `        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF2563EB)),`,
        `        useMaterial3: true,`,
        `      ),`,
        `      home: ${homeExpr},`,
        `    );`
      ].join('\n');

  return [
    ...imports,
    mainFn,
    ``,
    `class ${cls}App extends StatelessWidget {`,
    ...(isRiverpod
      ? [`  const ${cls}App({super.key});`]
      : [`  final ${vmClass} _viewModel = ${vmClass}();`, `  ${cls}App({super.key});`]),
    ``,
    `  @override`,
    `  Widget build(BuildContext context) {`,
    appWidget,
    `  }`,
    `}`
  ].join('\n');
}

export function generateFlutterCode(graph: SpecGraph, options?: Record<string, unknown>): string {
  const ir = buildCodegenGraphIR(graph);
  const collections = extractCollections(graph);
  const opts = getFlutterOpts(options);
  const isCupertino = opts.designSystem === 'cupertino';
  const isRiverpod = opts.stateManagement === 'riverpod';

  if (opts.artifact === 'viewmodel') {
    return [
      `// Auto-generated by LeanUI Flutter CodeGen (${isCupertino ? 'Cupertino' : 'Material 3'} · ${isRiverpod ? 'Riverpod' : 'ChangeNotifier'})`,
      `// Spec: ${ir.title} (${ir.summary.stateCount} state, ${ir.summary.computedCount} computed, ${ir.summary.actionCount} actions, ${ir.summary.invariantCount} invariants)`,
      emitViewModelDart(ir, collections, opts, true),
      ``
    ].join('\n');
  }

  if (opts.artifact === 'widget') {
    return [
      `// Auto-generated by LeanUI Flutter CodeGen (${isCupertino ? 'Cupertino' : 'Material 3'} · ${isRiverpod ? 'Riverpod' : 'ChangeNotifier'})`,
      emitScreenDart(ir, collections, opts, true),
      ``
    ].join('\n');
  }

  return [
    `// Auto-generated by LeanUI Flutter CodeGen (${isCupertino ? 'Cupertino' : 'Material 3'} · ${isRiverpod ? 'Riverpod' : 'ChangeNotifier'})`,
    `// Spec: ${ir.title} (${ir.summary.stateCount} state, ${ir.summary.computedCount} computed, ${ir.summary.actionCount} actions, ${ir.summary.invariantCount} invariants)`,
    `import 'dart:math' as math;`,
    isCupertino
      ? `import 'package:flutter/cupertino.dart';`
      : `import 'package:flutter/material.dart';`,
    ...(isRiverpod ? [`import 'package:flutter_riverpod/flutter_riverpod.dart';`] : []),
    ``,
    emitViewModelDart(ir, collections, opts, false),
    ``,
    emitScreenDart(ir, collections, opts, false),
    ``,
    emitAppEntryDart(ir, opts, false),
    ``
  ].join('\n');
}

function buildPubspecYaml(pkgName: string, title: string, isRiverpod: boolean): string {
  return [
    `name: ${pkgName}`,
    `description: "Formally verified Flutter application generated by LeanUI (${title.replace(/"/g, '\\"')})"`,
    `publish_to: 'none'`,
    `version: 1.0.0+1`,
    ``,
    `environment:`,
    `  sdk: '>=3.5.0 <4.0.0'`,
    ``,
    `dependencies:`,
    `  flutter:`,
    `    sdk: flutter`,
    `  cupertino_icons: ^1.0.8`,
    ...(isRiverpod ? [`  flutter_riverpod: ^2.6.1`] : []),
    ``,
    `dev_dependencies:`,
    `  flutter_test:`,
    `    sdk: flutter`,
    `  flutter_lints: ^5.0.0`,
    ``,
    `flutter:`,
    `  uses-material-design: true`,
    ``
  ].join('\n');
}

function buildFlutterWidgetTest(ir: CodegenGraphIR, pkgName: string, opts: Required<FlutterTargetOptions>): string {
  const isRiverpod = opts.stateManagement === 'riverpod';
  const cls = ir.appIdent;
  const firstAction = ir.actions[0];
  return [
    `import 'package:flutter_test/flutter_test.dart';`,
    ...(isRiverpod ? [`import 'package:flutter_riverpod/flutter_riverpod.dart';`] : []),
    `import 'package:${pkgName}/main.dart';`,
    `import 'package:${pkgName}/view_model.dart';`,
    ``,
    `void main() {`,
    `  test('Lean 4 invariants hold initially and after action dispatch', () {`,
    ...(isRiverpod
      ? [
          `    final container = ProviderContainer();`,
          `    addTearDown(container.dispose);`,
          `    expect(container.read(${toCamelCase(cls)}Provider).invariantsHold, isTrue);`,
          ...(firstAction
            ? [
                `    container.read(${toCamelCase(cls)}Provider.notifier).${firstAction.camel}();`,
                `    expect(container.read(${toCamelCase(cls)}Provider).invariantsHold, isTrue);`
              ]
            : [])
        ]
      : [
          `    final vm = ${cls}ViewModel();`,
          `    expect(vm.invariantsHold, isTrue);`,
          ...(firstAction
            ? [
                `    vm.${firstAction.camel}();`,
                `    expect(vm.invariantsHold, isTrue);`
              ]
            : [])
        ]),
    `  });`,
    ``,
    `  testWidgets(${quotedDartString(`Renders verified ${ir.title} screen`)}, (WidgetTester tester) async {`,
    `    await tester.pumpWidget(${isRiverpod ? `const ProviderScope(child: ${cls}App())` : `${cls}App()`});`,
    `    expect(find.text(${quotedDartString(ir.title)}), findsOneWidget);`,
    `  });`,
    `}`,
    ``
  ].join('\n');
}

export function generateFlutterProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
  const ir = buildCodegenGraphIR(graph);
  const collections = extractCollections(graph);
  const opts = getFlutterOpts(options);
  const pkgName = toSnakeCase(ir.appIdent) || 'leanui_flutter_app';
  const isRiverpod = opts.stateManagement === 'riverpod';

  return {
    'pubspec.yaml': buildPubspecYaml(pkgName, ir.title, isRiverpod),
    'analysis_options.yaml': `include: package:flutter_lints/flutter.yaml\n`,
    'lib/view_model.dart': emitViewModelDart(ir, collections, opts, true) + '\n',
    'lib/screen.dart': emitScreenDart(ir, collections, opts, true) + '\n',
    'lib/main.dart': emitAppEntryDart(ir, opts, true) + '\n',
    'test/widget_test.dart': buildFlutterWidgetTest(ir, pkgName, opts),
    [`specs/${ir.appIdent}.lean`]: generateLeanSpec(graph),
    'README.md': [
      `# ${ir.title} — Flutter (${opts.designSystem === 'cupertino' ? 'Cupertino' : 'Material 3'} · ${isRiverpod ? 'Riverpod' : 'ChangeNotifier'})`,
      ``,
      `Generated by **LeanUI** from verified SpecGraph \`${ir.title}\`.`,
      ``,
      `## Quick Start`,
      `\`\`\`bash`,
      `flutter pub get`,
      `flutter test`,
      `flutter run`,
      `# Platform builds: flutter build apk | ios | web | macos | windows | linux`,
      `\`\`\``,
      ``
    ].join('\n')
  };
}

export function generateFlutterSolutionProject(
  solution: LeanUISolution,
  options?: Record<string, unknown>
): Record<string, string> {
  const opts = getFlutterOpts(options);
  const isCupertino = opts.designSystem === 'cupertino';
  const isRiverpod = opts.stateManagement === 'riverpod';
  const slnIdent = sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution');
  const pkgName = toSnakeCase(slnIdent) || 'leanui_solution';
  const files: Record<string, string> = {
    'pubspec.yaml': buildPubspecYaml(pkgName, solution.name || slnIdent, isRiverpod),
    'analysis_options.yaml': `include: package:flutter_lints/flutter.yaml\n`
  };

  const resolvedScreens = collectSolutionScreens(solution);
  const screenEntries: Array<{ slug: string; cls: string; title: string }> = [];

  for (const scr of resolvedScreens) {
    const g = scr.graph;
    const ir = buildCodegenGraphIR(g);
    const collections = extractCollections(g);
    const slug = toSnakeCase(scr.uniqueIdent);
    screenEntries.push({ slug, cls: ir.appIdent, title: ir.title });

    files[`lib/view_models/${slug}_view_model.dart`] = emitViewModelDart(ir, collections, opts, true) + '\n';
    files[`lib/screens/${slug}_screen.dart`] =
      emitScreenDart(ir, collections, opts, true).replace(
        `import 'view_model.dart';`,
        `import '../view_models/${slug}_view_model.dart';`
      ) + '\n';
    files[`specs/${scr.uniqueIdent}.lean`] = generateLeanSpec(g);
  }

  const navImports = screenEntries.flatMap((s) => [
    `import 'screens/${s.slug}_screen.dart';`,
    ...(!isRiverpod ? [`import 'view_models/${s.slug}_view_model.dart';`] : [])
  ]);

  const pagesList = screenEntries.map((s) =>
    isRiverpod ? `const ${s.cls}Screen()` : `${s.cls}Screen(viewModel: ${s.cls}ViewModel())`
  );

  files['lib/main.dart'] = [
    isCupertino
      ? `import 'package:flutter/cupertino.dart';`
      : `import 'package:flutter/material.dart';`,
    ...(isRiverpod ? [`import 'package:flutter_riverpod/flutter_riverpod.dart';`] : []),
    ...navImports,
    ``,
    isRiverpod
      ? `void main() => runApp(const ProviderScope(child: ${slnIdent}App()));`
      : `void main() => runApp(const ${slnIdent}App());`,
    ``,
    `class ${slnIdent}App extends StatefulWidget {`,
    `  const ${slnIdent}App({super.key});`,
    `  @override`,
    `  State<${slnIdent}App> createState() => _${slnIdent}AppState();`,
    `}`,
    ``,
    `class _${slnIdent}AppState extends State<${slnIdent}App> {`,
    `  int _selectedIndex = 0;`,
    `  late final List<Widget> _pages = <Widget>[`,
    ...pagesList.map((p) => `    ${p},`),
    `  ];`,
    ``,
    `  @override`,
    `  Widget build(BuildContext context) {`,
    ...(isCupertino
      ? [
          `    return CupertinoApp(`,
          `      title: ${quotedDartString(solution.name || slnIdent)},`,
          ...(screenEntries.length >= 2
            ? [
                `      home: CupertinoTabScaffold(`,
                `        tabBar: CupertinoTabBar(`,
                `          currentIndex: _selectedIndex,`,
                `          onTap: (int idx) => setState(() => _selectedIndex = idx),`,
                `          items: const <BottomNavigationBarItem>[`,
                ...screenEntries.slice(0, 5).map(
                  (s) => `            BottomNavigationBarItem(icon: Icon(CupertinoIcons.layers), label: ${quotedDartString(s.title)}),`
                ),
                `          ],`,
                `        ),`,
                `        tabBuilder: (BuildContext context, int index) => _pages[index],`,
                `      ),`
              ]
            : [
                `      home: CupertinoPageScaffold(`,
                `        child: IndexedStack(index: _selectedIndex, children: _pages),`,
                `      ),`
              ]),
          `    );`
        ]
      : [
          `    return MaterialApp(`,
          `      title: ${quotedDartString(solution.name || slnIdent)},`,
          `      theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF2563EB)), useMaterial3: true),`,
          `      home: Scaffold(`,
          `        body: IndexedStack(index: _selectedIndex, children: _pages),`,
          ...(screenEntries.length >= 2
            ? [
                `        bottomNavigationBar: NavigationBar(`,
                `          selectedIndex: _selectedIndex,`,
                `          onDestinationSelected: (int idx) => setState(() => _selectedIndex = idx),`,
                `          destinations: const <NavigationDestination>[`,
                ...screenEntries.slice(0, 5).map(
                  (s) => `            NavigationDestination(icon: Icon(Icons.layers_outlined), label: ${quotedDartString(s.title)}),`
                ),
                `          ],`,
                `        ),`
              ]
            : []),
          `      ),`,
          `    );`
        ]),
    `  }`,
    `}`,
    ``
  ].join('\n');

  files['README.md'] = [
    `# ${solution.name || slnIdent} — Flutter Multi-Screen Solution`,
    ``,
    `Includes ${screenEntries.length} verified Flutter screens with co-delivered Lean 4 specs in \`specs/\`.`,
    ``,
    `\`\`\`bash`,
    `flutter pub get && flutter run`,
    `\`\`\``,
    ``
  ].join('\n');

  return files;
}

export const flutterCodegenPlugin: CodegenPlugin = {
  id: 'flutter',
  aliases: ['dart', 'flutter_dart', 'material3', 'cupertino'],
  label: 'Flutter (Dart 3 · Material 3 & Cupertino)',
  shortLabel: 'Flutter',
  category: 'mobile',
  language: 'dart',
  fileExtension: '.dart',
  mimeType: 'text/x-dart;charset=utf-8',
  platformSummary: 'Cross-platform Flutter (Dart 3) for iOS, Android, Web, macOS, Windows & Linux with Material 3 / Cupertino and ChangeNotifier / Riverpod',
  icon: 'smartphone',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'designSystem',
      label: 'Design System',
      defaultValue: 'material3',
      choices: [
        { value: 'material3', label: 'Material 3 (MaterialApp)' },
        { value: 'cupertino', label: 'Cupertino (iOS / macOS)' }
      ]
    },
    {
      key: 'stateManagement',
      label: 'State Management',
      defaultValue: 'change_notifier',
      choices: [
        { value: 'change_notifier', label: 'ChangeNotifier (Built-in)' },
        { value: 'riverpod', label: 'Riverpod (NotifierProvider)' }
      ]
    },
    {
      key: 'artifact',
      label: 'Artifact',
      defaultValue: 'all',
      choices: [
        { value: 'all', label: 'All (main.dart)' },
        { value: 'viewmodel', label: 'ViewModel (view_model.dart)' },
        { value: 'widget', label: 'Screen Widget (screen.dart)' }
      ]
    }
  ],
  getFileName: (graph, options) => {
    const opts = getFlutterOpts(options);
    if (opts.artifact === 'viewmodel') return 'lib/view_model.dart';
    if (opts.artifact === 'widget') return 'lib/screen.dart';
    return `${toSnakeCase(sanitizeIdent(graph.title || 'App', 'App'))}.dart`;
  },
  generateSingle: (graph, options) => generateFlutterCode(graph, options),
  generateProject: (graph, options) => generateFlutterProject(graph, options),
  generateSolutionProject: (solution, options) => generateFlutterSolutionProject(solution, options),
  highlightLine: (line) => highlightCodeLine('dart', line)
};
