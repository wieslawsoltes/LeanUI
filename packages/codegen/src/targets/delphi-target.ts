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
  formatPascalLiteral,
  highlightCodeLine,
  leanTypeToPascal,
  quotedDfmString,
  quotedPascalString,
  toSnakeCase,
  transpileExprToPascal,
  type CodegenGraphIR,
  type CodegenPlugin,
  type IrViewNode
} from '@leanui/codegen-common';
import { generateLeanSpec } from '@leanui/codegen-lean';

export interface DelphiTargetOptions {
  framework?: 'vcl' | 'fmx' | 'lcl';
  artifact?: 'unit' | 'dfm' | 'viewmodel' | 'dpr';
}

interface DelphiCollectionInfo {
  name: string;
  pascal: string;
  sampleItems: string[];
}

function getDelphiOpts(options?: Record<string, unknown>): Required<DelphiTargetOptions> {
  return {
    framework: options?.framework === 'fmx' ? 'fmx' : options?.framework === 'lcl' ? 'lcl' : 'vcl',
    artifact:
      options?.artifact === 'dfm' || options?.artifact === 'viewmodel' || options?.artifact === 'dpr'
        ? options.artifact
        : 'unit'
  };
}

function formExt(fw: 'vcl' | 'fmx' | 'lcl'): string {
  return fw === 'fmx' ? '.fmx' : fw === 'lcl' ? '.lfm' : '.dfm';
}

function projProgExt(fw: 'vcl' | 'fmx' | 'lcl'): string {
  return fw === 'lcl' ? '.lpr' : '.dpr';
}

function escapeXml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractCollections(graph: SpecGraph): DelphiCollectionInfo[] {
  const seen = new Set<string>();
  const out: DelphiCollectionInfo[] = [];
  for (const n of graph.nodes) {
    if (n.kind !== 'collection') continue;
    const rawName = String(n.name || n.id || 'Items');
    const ident = sanitizeIdent(rawName, 'Items');
    const pascal = toPascalCase(ident);
    if (seen.has(pascal)) continue;
    seen.add(pascal);
    const rawRows = n.initialRows;
    const sampleItems =
      Array.isArray(rawRows) && rawRows.length > 0
        ? rawRows.map((x) => {
            const vals = Object.values(x || {});
            return vals.length > 0 ? String(vals[0]) : JSON.stringify(x);
          })
        : ['Item 1', 'Item 2'];
    out.push({ name: rawName, pascal, sampleItems });
  }
  return out;
}

function emitViewModelUnit(
  ir: CodegenGraphIR,
  collections: DelphiCollectionInfo[],
  opts: Required<DelphiTargetOptions>,
  unitName?: string
): string {
  const cls = ir.appIdent;
  const uName = unitName || `u${cls}ViewModel`;
  const isLcl = opts.framework === 'lcl';

  const usesLine = isLcl
    ? `  SysUtils, Classes, Math, StrUtils;`
    : `  System.SysUtils, System.Classes, System.Math, System.StrUtils;`;

  const privateFields = [
    ...ir.states.map((s) => `    F${s.pascal}: ${leanTypeToPascal(s.leanType)};`),
    ...collections.map((c) => `    F${c.pascal}: TStringList;`),
    ...(ir.states.length === 0 && collections.length === 0 ? [`    FReady: Boolean;`] : []),
    `    FOnChanged: TNotifyEvent;`
  ];

  const getterDecls = ir.computeds.map(
    (c) => `    function Get${c.pascal}: ${leanTypeToPascal(c.leanType)};`
  );
  const setterDecls = ir.states.map(
    (s) => `    procedure Set${s.pascal}(const AValue: ${leanTypeToPascal(s.leanType)});`
  );

  const propDecls = [
    ...ir.states.map(
      (s) => `    property ${s.pascal}: ${leanTypeToPascal(s.leanType)} read F${s.pascal} write Set${s.pascal};`
    ),
    ...ir.computeds.map(
      (c) => `    property ${c.pascal}: ${leanTypeToPascal(c.leanType)} read Get${c.pascal};`
    ),
    ...collections.map((c) => `    property ${c.pascal}: TStringList read F${c.pascal};`),
    `    property OnChanged: TNotifyEvent read FOnChanged write FOnChanged;`
  ];

  const actionDecls = ir.actions.map((a) => `    procedure ${a.pascal};`);
  const colMethodDecls = collections.flatMap((c) => [
    `    procedure AddTo${c.pascal}(const AItem: string);`,
    `    procedure RemoveFrom${c.pascal}(AIndex: Integer);`
  ]);

  const initLines = [
    ...ir.states.map((s) => `  F${s.pascal} := ${formatPascalLiteral(s.initValue, s.leanType)};`),
    ...collections.flatMap((c) => [
      `  F${c.pascal} := TStringList.Create;`,
      ...c.sampleItems.map((it) => `  F${c.pascal}.Add(${quotedPascalString(it)});`)
    ]),
    ...(ir.states.length === 0 && collections.length === 0 ? [`  FReady := True;`] : [])
  ];

  const destroyLines = collections.map((c) => `  F${c.pascal}.Free;`);

  const getterImpls = ir.computeds.map((c) => {
    const expr = transpileExprToPascal(c.expr, ir, c.leanType, 'Self.');
    return [
      `function T${cls}ViewModel.Get${c.pascal}: ${leanTypeToPascal(c.leanType)};`,
      `begin`,
      `  Result := ${expr};`,
      `end;`,
      ``
    ].join('\n');
  });

  const setterImpls = ir.states.map((s) => {
    const rhs = s.leanType === 'Nat' ? 'Max(0, AValue)' : 'AValue';
    return [
      `procedure T${cls}ViewModel.Set${s.pascal}(const AValue: ${leanTypeToPascal(s.leanType)});`,
      `begin`,
      `  F${s.pascal} := ${rhs};`,
      `  NotifyChanged;`,
      `end;`,
      ``
    ].join('\n');
  });

  const actionImpls = ir.actions.map((act) => {
    const hasGuard = Boolean(act.guardExpr && act.guardExpr.trim() && act.guardExpr.trim() !== 'true');
    const guard = hasGuard ? transpileExprToPascal(act.guardExpr, ir, 'Bool', 'Self.') : '';
    const assigns = act.assignments
      .filter((a) => a.targetField)
      .map((a) => {
        const tf = a.targetField!;
        const expr = transpileExprToPascal(a.expr, ir, tf.leanType, 'Self.');
        return `  F${tf.pascal} := ${expr};`;
      });
    return [
      `procedure T${cls}ViewModel.${act.pascal};`,
      `begin`,
      ...(hasGuard ? [`  if not (${guard}) then Exit;`] : []),
      ...assigns,
      `  NotifyChanged;`,
      `end;`,
      ``
    ].join('\n');
  });

  const colImpls = collections.flatMap((c) => [
    `procedure T${cls}ViewModel.AddTo${c.pascal}(const AItem: string);`,
    `begin`,
    `  if Trim(AItem) = '' then Exit;`,
    `  F${c.pascal}.Add(Trim(AItem));`,
    `  NotifyChanged;`,
    `end;`,
    ``,
    `procedure T${cls}ViewModel.RemoveFrom${c.pascal}(AIndex: Integer);`,
    `begin`,
    `  if (AIndex < 0) or (AIndex >= F${c.pascal}.Count) then Exit;`,
    `  F${c.pascal}.Delete(AIndex);`,
    `  NotifyChanged;`,
    `end;`,
    ``
  ]);

  const invChecks = ir.invariants.map((inv) => {
    const expr = transpileExprToPascal(inv.expr, ir, 'Bool', 'Self.');
    return `  if not (${expr}) then List.Add(${quotedPascalString(inv.name)});`;
  });

  return [
    `unit ${uName};`,
    ``,
    `{$IFDEF FPC}`,
    `  {$MODE DELPHI}`,
    `{$ENDIF}`,
    ``,
    `// Auto-generated by LeanUI Delphi / Object Pascal CodeGen (${opts.framework.toUpperCase()})`,
    `// Spec: ${ir.title} (${ir.summary.stateCount} state, ${ir.summary.computedCount} computed, ${ir.summary.actionCount} actions, ${ir.summary.invariantCount} invariants)`,
    `interface`,
    ``,
    `uses`,
    usesLine,
    ``,
    `type`,
    `  T${cls}ViewModel = class(TObject)`,
    `  private`,
    ...privateFields,
    ...getterDecls,
    ...setterDecls,
    `    procedure NotifyChanged;`,
    `  public`,
    `    constructor Create;`,
    `    destructor Destroy; override;`,
    ...actionDecls,
    ...colMethodDecls,
    `    function CheckInvariants: Boolean;`,
    `    function GetViolatedInvariants: string;`,
    ...propDecls,
    `  end;`,
    ``,
    `function SafeDiv(ALeft, ARight: Integer): Integer;`,
    `function SafeMod(ALeft, ARight: Integer): Integer;`,
    ``,
    `implementation`,
    ``,
    `function SafeDiv(ALeft, ARight: Integer): Integer;`,
    `begin`,
    `  if ARight = 0 then Result := 0 else Result := ALeft div ARight;`,
    `end;`,
    ``,
    `function SafeMod(ALeft, ARight: Integer): Integer;`,
    `begin`,
    `  if ARight = 0 then Result := 0 else Result := ALeft mod ARight;`,
    `end;`,
    ``,
    `constructor T${cls}ViewModel.Create;`,
    `begin`,
    `  inherited Create;`,
    ...initLines,
    `end;`,
    ``,
    `destructor T${cls}ViewModel.Destroy;`,
    `begin`,
    ...destroyLines,
    `  inherited Destroy;`,
    `end;`,
    ``,
    `procedure T${cls}ViewModel.NotifyChanged;`,
    `begin`,
    `  if Assigned(FOnChanged) then`,
    `    FOnChanged(Self);`,
    `end;`,
    ``,
    ...getterImpls,
    ...setterImpls,
    ...actionImpls,
    ...colImpls,
    `function T${cls}ViewModel.GetViolatedInvariants: string;`,
    `var`,
    `  List: TStringList;`,
    `begin`,
    `  List := TStringList.Create;`,
    `  try`,
    ...invChecks,
    `    Result := List.CommaText;`,
    `  finally`,
    `    List.Free;`,
    `  end;`,
    `end;`,
    ``,
    `function T${cls}ViewModel.CheckInvariants: Boolean;`,
    `begin`,
    `  Result := GetViolatedInvariants = '';`,
    `end;`,
    ``,
    `end.`,
    ``
  ].join('\n');
}

interface DelphiControlDef {
  ident: string;
  delphiClass: string;
  caption: string;
  left: number;
  top: number;
  width: number;
  height: number;
  kind: string;
  actionPascal?: string;
  statePascal?: string;
  stateType?: string;
}

function buildFormControls(ir: CodegenGraphIR, collections: DelphiCollectionInfo[], opts: Required<DelphiTargetOptions>): DelphiControlDef[] {
  const isFmx = opts.framework === 'fmx';
  const controls: DelphiControlDef[] = [];
  let y = 20;

  // Title header label
  controls.push({
    ident: 'lblTitle',
    delphiClass: 'TLabel',
    caption: ir.title,
    left: 20,
    top: y,
    width: 480,
    height: 28,
    kind: 'heading'
  });
  y += 38;

  // Invariant status label
  controls.push({
    ident: 'lblInvariant',
    delphiClass: 'TLabel',
    caption: `All ${ir.invariants.length} Lean 4 invariants verified`,
    left: 20,
    top: y,
    width: 480,
    height: 24,
    kind: 'invariant'
  });
  y += 34;

  // State & Computed readouts
  for (const s of ir.states) {
    controls.push({
      ident: `lblState${s.pascal}`,
      delphiClass: 'TLabel',
      caption: `${s.name}: ${s.initValue}`,
      left: 20,
      top: y,
      width: 320,
      height: 22,
      kind: 'state_label',
      statePascal: s.pascal,
      stateType: s.leanType
    });
    y += 26;
  }
  for (const c of ir.computeds) {
    controls.push({
      ident: `lblComputed${c.pascal}`,
      delphiClass: 'TLabel',
      caption: `${c.name}: 0`,
      left: 20,
      top: y,
      width: 320,
      height: 22,
      kind: 'computed_label',
      statePascal: c.pascal,
      stateType: c.leanType
    });
    y += 26;
  }

  y += 8;
  // Action buttons
  let bx = 20;
  for (const act of ir.actions) {
    controls.push({
      ident: `btn${act.pascal}`,
      delphiClass: 'TButton',
      caption: act.name,
      left: bx,
      top: y,
      width: 120,
      height: 32,
      kind: 'action_button',
      actionPascal: act.pascal
    });
    bx += 130;
    if (bx > 420) {
      bx = 20;
      y += 40;
    }
  }
  if (ir.actions.length > 0) y += 44;

  // Interactive view controls from SpecGraph
  const seenCtrl = new Set<string>(controls.map((c) => c.ident));
  const walk = (vn: IrViewNode) => {
    const baseId = toPascalCase(sanitizeIdent(vn.name || vn.id, 'Ctrl'));
    if (vn.viewKind === 'input' && !seenCtrl.has(`edt${baseId}`)) {
      seenCtrl.add(`edt${baseId}`);
      controls.push({
        ident: `edt${baseId}`,
        delphiClass: 'TEdit',
        caption: vn.label || vn.name,
        left: 20,
        top: y,
        width: 240,
        height: 28,
        kind: 'input',
        statePascal: vn.boundState?.pascal,
        stateType: vn.boundState?.leanType
      });
      y += 36;
    } else if (vn.viewKind === 'textarea' && !seenCtrl.has(`mem${baseId}`)) {
      seenCtrl.add(`mem${baseId}`);
      controls.push({
        ident: `mem${baseId}`,
        delphiClass: 'TMemo',
        caption: vn.label || vn.name,
        left: 20,
        top: y,
        width: 380,
        height: 72,
        kind: 'textarea',
        statePascal: vn.boundState?.pascal
      });
      y += 80;
    } else if (vn.viewKind === 'slider' && !seenCtrl.has(`tb${baseId}`)) {
      seenCtrl.add(`tb${baseId}`);
      controls.push({
        ident: `tb${baseId}`,
        delphiClass: 'TTrackBar',
        caption: vn.label || vn.name,
        left: 20,
        top: y,
        width: 260,
        height: 30,
        kind: 'slider',
        statePascal: vn.boundState?.pascal
      });
      y += 38;
    } else if (vn.viewKind === 'toggle' && !seenCtrl.has(`chk${baseId}`)) {
      seenCtrl.add(`chk${baseId}`);
      controls.push({
        ident: `chk${baseId}`,
        delphiClass: isFmx ? 'TSwitch' : 'TCheckBox',
        caption: vn.label || vn.name,
        left: 20,
        top: y,
        width: 220,
        height: 26,
        kind: 'toggle',
        statePascal: vn.boundState?.pascal
      });
      y += 32;
    } else if (vn.viewKind === 'select' && !seenCtrl.has(`cmb${baseId}`)) {
      seenCtrl.add(`cmb${baseId}`);
      controls.push({
        ident: `cmb${baseId}`,
        delphiClass: 'TComboBox',
        caption: vn.label || vn.name,
        left: 20,
        top: y,
        width: 220,
        height: 28,
        kind: 'select',
        statePascal: vn.boundState?.pascal
      });
      y += 36;
    } else if (vn.viewKind === 'progress' && !seenCtrl.has(`pb${baseId}`)) {
      seenCtrl.add(`pb${baseId}`);
      controls.push({
        ident: `pb${baseId}`,
        delphiClass: 'TProgressBar',
        caption: vn.label || vn.name,
        left: 20,
        top: y,
        width: 280,
        height: 20,
        kind: 'progress',
        statePascal: vn.boundState?.pascal || vn.boundComputed?.pascal
      });
      y += 28;
    } else if (vn.viewKind === 'canvas_2d' && !seenCtrl.has(`pbx${baseId}`)) {
      seenCtrl.add(`pbx${baseId}`);
      controls.push({
        ident: `pbx${baseId}`,
        delphiClass: 'TPaintBox',
        caption: vn.label || vn.name,
        left: 20,
        top: y,
        width: 380,
        height: 110,
        kind: 'canvas'
      });
      y += 118;
    }
    for (const ch of vn.children) walk(ch);
  };
  for (const rv of ir.rootViews) walk(rv);

  for (const c of collections) {
    controls.push({
      ident: `lb${c.pascal}`,
      delphiClass: 'TListBox',
      caption: c.name,
      left: 20,
      top: y,
      width: 380,
      height: 100,
      kind: 'collection',
      statePascal: c.pascal
    });
    y += 110;
  }

  return controls;
}

function emitFormResource(ir: CodegenGraphIR, collections: DelphiCollectionInfo[], opts: Required<DelphiTargetOptions>): string {
  const isFmx = opts.framework === 'fmx';
  const controls = buildFormControls(ir, collections, opts);
  const maxY = controls.reduce((m, c) => Math.max(m, c.top + c.height), 260) + 40;
  const textProp = isFmx ? 'Text' : 'Caption';

  const ctrlBlocks = controls.map((c, idx) => {
    const lines = [`  object ${c.ident}: ${c.delphiClass}`];
    if (isFmx) {
      lines.push(`    Position.X = ${c.left}.000000000000000000`);
      lines.push(`    Position.Y = ${c.top}.000000000000000000`);
      lines.push(`    Size.Width = ${c.width}.000000000000000000`);
      lines.push(`    Size.Height = ${c.height}.000000000000000000`);
    } else {
      lines.push(`    Left = ${c.left}`);
      lines.push(`    Top = ${c.top}`);
      lines.push(`    Width = ${c.width}`);
      lines.push(`    Height = ${c.height}`);
    }
    if (['TLabel', 'TButton', 'TCheckBox'].includes(c.delphiClass)) {
      lines.push(`    ${textProp} = ${quotedPascalString(c.caption)}`);
    }
    if (c.actionPascal) {
      lines.push(`    OnClick = btn${c.actionPascal}Click`);
    }
    if (c.kind === 'input' && c.statePascal) {
      lines.push(`    OnChange = ${c.ident}Change`);
    }
    if (!isFmx && ['TButton', 'TEdit', 'TMemo', 'TTrackBar', 'TCheckBox', 'TComboBox', 'TListBox'].includes(c.delphiClass)) {
      lines.push(`    TabOrder = ${idx}`);
    }
    lines.push(`  end`);
    return lines.join('\n');
  });

  return [
    `object MainForm: TMainForm`,
    `  Caption = ${quotedPascalString(`${ir.title} — LeanUI Delphi (${opts.framework.toUpperCase()})`)}`,
    `  ClientHeight = ${maxY}`,
    `  ClientWidth = 540`,
    `  OnCreate = FormCreate`,
    `  OnDestroy = FormDestroy`,
    ...ctrlBlocks,
    `end`,
    ``
  ].join('\n');
}

function emitMainFormUnit(ir: CodegenGraphIR, collections: DelphiCollectionInfo[], opts: Required<DelphiTargetOptions>): string {
  const isFmx = opts.framework === 'fmx';
  const isLcl = opts.framework === 'lcl';
  const cls = ir.appIdent;
  const controls = buildFormControls(ir, collections, opts);
  const textProp = isFmx ? 'Text' : 'Caption';
  const rDir = isFmx ? '{$R *.fmx}' : isLcl ? '{$R *.lfm}' : '{$R *.dfm}';

  const usesLine = isFmx
    ? `  System.SysUtils, System.Classes, FMX.Types, FMX.Controls, FMX.Forms, FMX.Graphics,\n  FMX.StdCtrls, FMX.Edit, FMX.Memo, FMX.ListBox, FMX.Objects, u${cls}ViewModel;`
    : isLcl
      ? `  SysUtils, Classes, Forms, Controls, Graphics, StdCtrls, ComCtrls, ExtCtrls, u${cls}ViewModel;`
      : `  System.SysUtils, System.Classes, Vcl.Graphics, Vcl.Controls, Vcl.Forms,\n  Vcl.StdCtrls, Vcl.ComCtrls, Vcl.ExtCtrls, u${cls}ViewModel;`;

  const actionHandlerDecls = ir.actions.map((a) => `    procedure btn${a.pascal}Click(Sender: TObject);`);
  const inputHandlers = controls.filter((c) => c.kind === 'input' && c.statePascal);
  const inputHandlerDecls = inputHandlers.map((c) => `    procedure ${c.ident}Change(Sender: TObject);`);

  const refreshLines = [
    ...ir.states.map((s) => {
      const valStr =
        s.leanType === 'String'
          ? `FViewModel.${s.pascal}`
          : s.leanType === 'Bool'
            ? `BoolToStr(FViewModel.${s.pascal}, True)`
            : `IntToStr(FViewModel.${s.pascal})`;
      return `  lblState${s.pascal}.${textProp} := ${quotedPascalString(`${s.name}: `)} + ${valStr};`;
    }),
    ...ir.computeds.map((c) => {
      const valStr =
        c.leanType === 'String'
          ? `FViewModel.${c.pascal}`
          : c.leanType === 'Bool'
            ? `BoolToStr(FViewModel.${c.pascal}, True)`
            : `IntToStr(FViewModel.${c.pascal})`;
      return `  lblComputed${c.pascal}.${textProp} := ${quotedPascalString(`${c.name}: `)} + ${valStr};`;
    }),
    ...collections.map((c) => `  lb${c.pascal}.Items.Assign(FViewModel.${c.pascal});`),
    `  if FViewModel.CheckInvariants then`,
    `    lblInvariant.${textProp} := 'All ${ir.invariants.length} Lean 4 invariants verified'`,
    `  else`,
    `    lblInvariant.${textProp} := 'Invariant violation: ' + FViewModel.GetViolatedInvariants;`
  ];

  const actionHandlerImpls = ir.actions.map((a) =>
    [
      `procedure TMainForm.btn${a.pascal}Click(Sender: TObject);`,
      `begin`,
      `  FViewModel.${a.pascal};`,
      `end;`,
      ``
    ].join('\n')
  );

  const inputHandlerImpls = inputHandlers.map((c) => {
    const parseExpr =
      c.stateType === 'String'
        ? `${c.ident}.Text`
        : c.stateType === 'Bool'
          ? `StrToBoolDef(${c.ident}.Text, FViewModel.${c.statePascal})`
          : `StrToIntDef(${c.ident}.Text, FViewModel.${c.statePascal})`;
    return [
      `procedure TMainForm.${c.ident}Change(Sender: TObject);`,
      `begin`,
      `  FViewModel.${c.statePascal} := ${parseExpr};`,
      `end;`,
      ``
    ].join('\n');
  });

  return [
    `unit uMainForm;`,
    ``,
    `{$IFDEF FPC}`,
    `  {$MODE DELPHI}`,
    `{$ENDIF}`,
    ``,
    `// Auto-generated by LeanUI Delphi / Object Pascal CodeGen (${opts.framework.toUpperCase()})`,
    `// Spec: ${ir.title} (${ir.summary.stateCount} state, ${ir.summary.computedCount} computed, ${ir.summary.actionCount} actions, ${ir.summary.invariantCount} invariants)`,
    `interface`,
    ``,
    `uses`,
    usesLine,
    ``,
    `type`,
    `  TMainForm = class(TForm)`,
    ...controls.map((c) => `    ${c.ident}: ${c.delphiClass};`),
    `    procedure FormCreate(Sender: TObject);`,
    `    procedure FormDestroy(Sender: TObject);`,
    ...actionHandlerDecls,
    ...inputHandlerDecls,
    `  private`,
    `    FViewModel: T${cls}ViewModel;`,
    `    procedure HandleViewModelChanged(Sender: TObject);`,
    `    procedure RefreshUI;`,
    `  public`,
    `    property ViewModel: T${cls}ViewModel read FViewModel;`,
    `  end;`,
    ``,
    `var`,
    `  MainForm: TMainForm;`,
    ``,
    `implementation`,
    ``,
    rDir,
    ``,
    `procedure TMainForm.FormCreate(Sender: TObject);`,
    `begin`,
    `  FViewModel := T${cls}ViewModel.Create;`,
    `  FViewModel.OnChanged := HandleViewModelChanged;`,
    `  RefreshUI;`,
    `end;`,
    ``,
    `procedure TMainForm.FormDestroy(Sender: TObject);`,
    `begin`,
    `  FViewModel.Free;`,
    `end;`,
    ``,
    `procedure TMainForm.HandleViewModelChanged(Sender: TObject);`,
    `begin`,
    `  RefreshUI;`,
    `end;`,
    ``,
    `procedure TMainForm.RefreshUI;`,
    `begin`,
    ...refreshLines,
    `end;`,
    ``,
    ...actionHandlerImpls,
    ...inputHandlerImpls,
    `end.`,
    ``
  ].join('\n');
}

function emitDprProgram(ir: CodegenGraphIR, opts: Required<DelphiTargetOptions>): string {
  const isFmx = opts.framework === 'fmx';
  const isLcl = opts.framework === 'lcl';
  const cls = ir.appIdent;
  const appUnit = isFmx ? 'FMX.Forms' : isLcl ? 'Interfaces, Forms' : 'Vcl.Forms';

  const sep = isLcl ? '/' : '\\';
  return [
    `program ${cls};`,
    ``,
    `{$IFDEF FPC}`,
    `  {$MODE DELPHI}`,
    `{$ENDIF}`,
    ``,
    `uses`,
    `  ${appUnit},`,
    `  u${cls}ViewModel in 'src${sep}u${cls}ViewModel.pas',`,
    `  uMainForm in 'src${sep}uMainForm.pas' {MainForm};`,
    ``,
    ...(isLcl ? [] : [`{$R *.res}`, ``]),
    `begin`,
    `  Application.Initialize;`,
    ...(isFmx ? [] : [`  Application.MainFormOnTaskbar := True;`]),
    `  Application.CreateForm(TMainForm, MainForm);`,
    `  Application.Run;`,
    `end.`,
    ``
  ].join('\n');
}

function emitDprojXml(ir: CodegenGraphIR, opts: Required<DelphiTargetOptions>, extraUnits: string[] = [], mainName?: string): string {
  const cls = mainName || ir.appIdent;
  const fwType = opts.framework === 'fmx' ? 'FMX' : 'VCL';
  if (opts.framework === 'lcl') {
    const allExtra = extraUnits.filter((u) => u !== `src/u${ir.appIdent}ViewModel.pas`);
    const unitCount = 3 + allExtra.length;
    return [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<CONFIG>`,
      `  <ProjectOptions>`,
      `    <Version Value="12"/>`,
      `    <General>`,
      `      <Title Value="${escapeXml(ir.title)}"/>`,
      `      <UseAppBundle Value="False"/>`,
      `    </General>`,
      `    <RequiredPackages Count="1">`,
      `      <Item1>`,
      `        <PackageName Value="LCL"/>`,
      `      </Item1>`,
      `    </RequiredPackages>`,
      `    <Units Count="${unitCount}">`,
      `      <Unit0><Filename Value="${cls}.lpr"/><IsPartOfProject Value="True"/></Unit0>`,
      `      <Unit1><Filename Value="src/u${ir.appIdent}ViewModel.pas"/><IsPartOfProject Value="True"/></Unit1>`,
      `      <Unit2><Filename Value="src/uMainForm.pas"/><IsPartOfProject Value="True"/><ComponentName Value="MainForm"/><HasResources Value="True"/></Unit2>`,
      ...allExtra.map((u, idx) => `      <Unit${idx + 3}><Filename Value="${escapeXml(u)}"/><IsPartOfProject Value="True"/></Unit${idx + 3}>`),
      `    </Units>`,
      `  </ProjectOptions>`,
      `  <CompilerOptions>`,
      `    <SearchPaths>`,
      `      <OtherUnitFiles Value="src"/>`,
      `    </SearchPaths>`,
      `  </CompilerOptions>`,
      `</CONFIG>`,
      ``
    ].join('\n');
  }

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<Project xmlns="http://schemas.microsoft.com/developer/msbuild/2003">`,
    `  <PropertyGroup>`,
    `    <ProjectGuid>{7A9E3C12-4F5B-4D81-9E2A-112233445566}</ProjectGuid>`,
    `    <MainSource>${cls}.dpr</MainSource>`,
    `    <FrameworkType>${fwType}</FrameworkType>`,
    `    <Config Condition="'$(Config)'==''">Debug</Config>`,
    `    <Platform Condition="'$(Platform)'==''">Win64</Platform>`,
    `    <TargetedPlatforms>3</TargetedPlatforms>`,
    `    <AppType>Application</AppType>`,
    `  </PropertyGroup>`,
    `  <ItemGroup>`,
    `    <DelphiCompile Include="${cls}.dpr">`,
    `      <MainSource>MainSource</MainSource>`,
    `    </DelphiCompile>`,
    `    <DCCReference Include="src\\u${cls}ViewModel.pas"/>`,
    `    <DCCReference Include="src\\uMainForm.pas">`,
    `      <Form>MainForm</Form>`,
    `      <FormType>${opts.framework}</FormType>`,
    `    </DCCReference>`,
    ...extraUnits.map((u) => `    <DCCReference Include="${escapeXml(u.replace(/\//g, '\\'))}"/>`),
    `  </ItemGroup>`,
    `  <Import Project="$(BDS)\\Bin\\CodeGear.Delphi.Targets" Condition="Exists('$(BDS)\\Bin\\CodeGear.Delphi.Targets')"/>`,
    `</Project>`,
    ``
  ].join('\n');
}

function emitDelphiTestsUnit(ir: CodegenGraphIR, opts: Required<DelphiTargetOptions>): string {
  const cls = ir.appIdent;
  const firstAction = ir.actions[0];
  return [
    `unit u${cls}Tests;`,
    ``,
    `{$IFDEF FPC}`,
    `  {$MODE DELPHI}`,
    `{$ENDIF}`,
    ``,
    `// Automated Lean 4 Invariant & Guard Test Suite (DUnitX / FPCUnit)`,
    `interface`,
    ``,
    `uses`,
    opts.framework === 'lcl' ? `  SysUtils, u${cls}ViewModel;` : `  System.SysUtils, u${cls}ViewModel;`,
    ``,
    `procedure Run${cls}InvariantTests;`,
    ``,
    `implementation`,
    ``,
    `procedure Run${cls}InvariantTests;`,
    `var`,
    `  VM: T${cls}ViewModel;`,
    `begin`,
    `  VM := T${cls}ViewModel.Create;`,
    `  try`,
    `    if not VM.CheckInvariants then`,
    `      raise Exception.Create('Initial invariants failed: ' + VM.GetViolatedInvariants);`,
    ...(firstAction
      ? [
          `    VM.${firstAction.pascal};`,
          `    if not VM.CheckInvariants then`,
          `      raise Exception.Create('Post-action invariants failed: ' + VM.GetViolatedInvariants);`
        ]
      : []),
    `  finally`,
    `    VM.Free;`,
    `  end;`,
    `end;`,
    ``,
    `end.`,
    ``
  ].join('\n');
}

export function generateDelphiSingle(graph: SpecGraph, options?: Record<string, unknown>): string {
  const ir = buildCodegenGraphIR(graph);
  const collections = extractCollections(graph);
  const opts = getDelphiOpts(options);

  if (opts.artifact === 'dfm') return emitFormResource(ir, collections, opts);
  if (opts.artifact === 'viewmodel') return emitViewModelUnit(ir, collections, opts);
  if (opts.artifact === 'dpr') return emitDprProgram(ir, opts);
  return emitMainFormUnit(ir, collections, opts);
}

export function generateDelphiProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
  const ir = buildCodegenGraphIR(graph);
  const collections = extractCollections(graph);
  const opts = getDelphiOpts(options);
  const cls = ir.appIdent;
  const fExt = formExt(opts.framework);
  const pExt = projProgExt(opts.framework);
  const projFile = opts.framework === 'lcl' ? `${cls}.lpi` : `${cls}.dproj`;

  return {
    [`${cls}${pExt}`]: emitDprProgram(ir, opts),
    [projFile]: emitDprojXml(ir, opts),
    [`src/u${cls}ViewModel.pas`]: emitViewModelUnit(ir, collections, opts),
    [`src/uMainForm.pas`]: emitMainFormUnit(ir, collections, opts),
    [`src/uMainForm${fExt}`]: emitFormResource(ir, collections, opts),
    [`tests/u${cls}Tests.pas`]: emitDelphiTestsUnit(ir, opts),
    [`specs/${cls}.lean`]: generateLeanSpec(graph),
    'README.md': [
      `# ${ir.title} — Delphi / Object Pascal (${opts.framework.toUpperCase()})`,
      ``,
      `Generated by **LeanUI** from verified SpecGraph \`${ir.title}\`.`,
      ``,
      `## Build & Run`,
      `\`\`\`bash`,
      ...(opts.framework === 'lcl'
        ? [`# Build with Lazarus / Free Pascal`, `lazbuild ${cls}.lpi`, `./${cls}`]
        : [
            `# Open ${cls}.dproj in Embarcadero RAD Studio / Delphi, or build via MSBuild:`,
            `rsvars.bat && msbuild ${cls}.dproj /t:Build /p:Config=Release /p:Platform=Win64`
          ]),
      `\`\`\``,
      ``
    ].join('\n')
  };
}

export function generateDelphiSolutionProject(
  solution: LeanUISolution,
  options?: Record<string, unknown>
): Record<string, string> {
  const opts = getDelphiOpts(options);
  const isFmx = opts.framework === 'fmx';
  const isLcl = opts.framework === 'lcl';
  const slnName = solution.name || 'LeanUISolution';
  const slnIdent = sanitizeIdent(slnName, 'LeanUISolution');
  const fExt = formExt(opts.framework);
  const pExt = projProgExt(opts.framework);
  const projFile = isLcl ? `${slnIdent}.lpi` : `${slnIdent}.dproj`;
  const files: Record<string, string> = {};

  const resolvedScreens = collectSolutionScreens(solution);
  const vmUnits: string[] = [];
  const screenTitles: string[] = [];

  for (const scr of resolvedScreens) {
    const g = scr.graph;
    const ir = buildCodegenGraphIR(g);
    const collections = extractCollections(g);
    const uPath = `src/u${scr.uniqueIdent}ViewModel.pas`;
    vmUnits.push(uPath);
    screenTitles.push(ir.title);
    files[uPath] = emitViewModelUnit(ir, collections, opts).replace(`unit u${ir.appIdent}ViewModel;`, `unit u${scr.uniqueIdent}ViewModel;`);
    files[`specs/${scr.uniqueIdent}.lean`] = generateLeanSpec(g);
  }

  const firstGraph = resolvedScreens[0]?.graph ?? null;
  const firstIr = firstGraph
    ? buildCodegenGraphIR(firstGraph)
    : buildCodegenGraphIR({ id: 'sln', title: slnName, nodes: [], edges: [] } as unknown as SpecGraph);

  const tabClass = isFmx ? 'TTabControl' : 'TPageControl';
  const tabItemClass = isFmx ? 'TTabItem' : 'TTabSheet';
  const tabTextProp = isFmx ? 'Text' : 'Caption';
  const sep = isLcl ? '/' : '\\';
  const usesUnits = isFmx
    ? '  System.SysUtils, System.Classes, FMX.Types, FMX.Controls, FMX.Forms, FMX.TabControl;'
    : isLcl
      ? '  SysUtils, Classes, Controls, Forms, ComCtrls;'
      : '  System.SysUtils, System.Classes, Vcl.Controls, Vcl.Forms, Vcl.ComCtrls;';
  const rDir = isFmx ? '{$R *.fmx}' : isLcl ? '{$R *.lfm}' : '{$R *.dfm}';

  files[`src/uMainForm${fExt}`] = [
    `object MainForm: TMainForm`,
    `  Caption = ${quotedDfmString(`${slnName} — LeanUI Delphi Multi-Screen Solution`)}`,
    `  ClientHeight = 520`,
    `  ClientWidth = 760`,
    `  object MainTabs: ${tabClass}`,
    `    object Tab0: ${tabItemClass}`,
    `      ${tabTextProp} = ${quotedDfmString(screenTitles[0] || slnName)}`,
    `    end`,
    ...screenTitles.slice(1).map(
      (t, i) => `    object Tab${i + 1}: ${tabItemClass}\n      ${tabTextProp} = ${quotedDfmString(t)}\n    end`
    ),
    `  end`,
    `end`,
    ``
  ].join('\n');

  files[`src/uMainForm.pas`] = [
    `unit uMainForm;`,
    ``,
    `{$IFDEF FPC}{$MODE DELPHI}{$ENDIF}`,
    ``,
    `interface`,
    ``,
    `uses`,
    usesUnits,
    ``,
    `type`,
    `  TMainForm = class(TForm)`,
    `    MainTabs: ${tabClass};`,
    `    Tab0: ${tabItemClass};`,
    ...screenTitles.slice(1).map((_, i) => `    Tab${i + 1}: ${tabItemClass};`),
    `  end;`,
    ``,
    `var`,
    `  MainForm: TMainForm;`,
    ``,
    `implementation`,
    ``,
    rDir,
    ``,
    `end.`,
    ``
  ].join('\n');

  files[`${slnIdent}${pExt}`] = [
    `program ${slnIdent};`,
    ``,
    `{$IFDEF FPC}`,
    `  {$MODE DELPHI}`,
    `{$ENDIF}`,
    ``,
    `uses`,
    `  ${isFmx ? 'FMX.Forms' : isLcl ? 'Interfaces, Forms' : 'Vcl.Forms'},`,
    ...vmUnits.map((u) => {
      const name = u.replace(/^src\//, '').replace(/\.pas$/i, '');
      return `  ${name} in '${isLcl ? u : u.replace(/\//g, '\\')}',`;
    }),
    `  uMainForm in 'src${sep}uMainForm.pas' {MainForm};`,
    ``,
    `begin`,
    `  Application.Initialize;`,
    `  Application.CreateForm(TMainForm, MainForm);`,
    `  Application.Run;`,
    `end.`,
    ``
  ].join('\n');
  files[projFile] = emitDprojXml(firstIr, opts, vmUnits, slnIdent);
  files['README.md'] = `# ${slnName} — Delphi Multi-Screen Solution (${opts.framework.toUpperCase()})\n\nIncludes ${vmUnits.length} verified ViewModel units and Lean 4 specs in \`specs/\`.\n`;

  return files;
}

export const delphiCodegenPlugin: CodegenPlugin = {
  id: 'delphi',
  aliases: ['pascal', 'object_pascal', 'vcl', 'fmx', 'firemonkey', 'lazarus', 'fpc'],
  label: 'Delphi / Object Pascal (VCL · FMX · Lazarus)',
  shortLabel: 'Delphi',
  category: 'native',
  language: 'pascal',
  fileExtension: '.pas',
  mimeType: 'text/x-pascal;charset=utf-8',
  platformSummary: 'Embarcadero Delphi (VCL Windows & FMX FireMonkey cross-platform) and Lazarus / Free Pascal (LCL) with .pas, .dfm/.fmx/.lfm, .dpr & .dproj',
  icon: 'code',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'framework',
      label: 'UI Framework',
      defaultValue: 'vcl',
      choices: [
        { value: 'vcl', label: 'VCL (Windows Native · .dfm)' },
        { value: 'fmx', label: 'FMX FireMonkey (Cross-Platform · .fmx)' },
        { value: 'lcl', label: 'Lazarus / Free Pascal LCL (.lfm)' }
      ]
    },
    {
      key: 'artifact',
      label: 'Artifact',
      defaultValue: 'unit',
      choices: [
        { value: 'unit', label: 'Main Form Unit (uMainForm.pas)' },
        { value: 'viewmodel', label: 'ViewModel Unit (uViewModel.pas)' },
        { value: 'dfm', label: 'Form Resource (.dfm / .fmx / .lfm)' },
        { value: 'dpr', label: 'Program Entry (.dpr / .lpr)' }
      ]
    }
  ],
  getFileName: (graph, options) => {
    const opts = getDelphiOpts(options);
    const cls = sanitizeIdent(graph.title || 'App', 'App');
    if (opts.artifact === 'dfm') return `uMainForm${formExt(opts.framework)}`;
    if (opts.artifact === 'viewmodel') return `u${cls}ViewModel.pas`;
    if (opts.artifact === 'dpr') return `${cls}${projProgExt(opts.framework)}`;
    return `uMainForm_${toSnakeCase(cls)}.pas`;
  },
  generateSingle: (graph, options) => generateDelphiSingle(graph, options),
  generateProject: (graph, options) => generateDelphiProject(graph, options),
  generateSolutionProject: (solution, options) => generateDelphiSolutionProject(solution, options),
  highlightLine: (line) => highlightCodeLine('pascal', line)
};
