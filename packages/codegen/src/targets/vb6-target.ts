import { sanitizeIdent, type LeanUISolution, type SpecGraph } from '@leanui/core';
import {
  buildCodegenGraphIR,
  buildPrefixedZipArchive,
  collectSolutionScreens,
  formatVbLiteral,
  highlightVbLine,
  leanTypeToVb6,
  quotedVbPropString,
  quotedVbString,
  toKebabSlug,
  transpileExprToVb6,
  type CodegenGraphIR,
  type CodegenPlugin,
  type IrViewNode
} from '@leanui/codegen-common';
import { generateLeanSpec } from '@leanui/codegen-lean';

/* =========================================================================
 * VISUAL BASIC 6.0 (VB6 CLASSIC) — FULL .vbp / .frm / .cls / .bas CODEGEN
 * ========================================================================= */

interface Vb6ControlEntry {
  kind: 'label' | 'heading' | 'button' | 'textbox' | 'checkbox' | 'hscroll' | 'listbox';
  name: string;
  caption: string;
  topTwips: number;
  leftTwips: number;
  widthTwips: number;
  heightTwips: number;
  min?: number;
  max?: number;
  boundStatePascal?: string;
  boundStateType?: 'Nat' | 'Int' | 'Bool' | 'String';
  boundComputedPascal?: string;
  boundActionPascal?: string;
}

function collectVb6Controls(
  views: IrViewNode[],
  ir: CodegenGraphIR,
  out: Vb6ControlEntry[],
  state: { idx: number; top: number }
): void {
  for (const v of views) {
    if (
      v.children.length > 0 &&
      (v.viewKind === 'container' ||
        v.viewKind === 'card' ||
        v.viewKind === 'scroll' ||
        v.viewKind === 'grid' ||
        v.viewKind === 'split_view' ||
        v.viewKind === 'tabs' ||
        v.viewKind === 'tab_page')
    ) {
      collectVb6Controls(v.children, ir, out, state);
      continue;
    }
    const i = state.idx++;
    const left = 240;
    if (v.viewKind === 'button' || v.viewKind === 'command_bar') {
      const act = v.boundAction ?? ir.actions[i % Math.max(1, ir.actions.length)];
      out.push({
        kind: 'button',
        name: `cmdAction${i}`,
        caption: v.label || act?.name || `Action ${i + 1}`,
        topTwips: state.top,
        leftTwips: left,
        widthTwips: 2600,
        heightTwips: 420,
        boundActionPascal: act?.pascal
      });
      state.top += 520;
    } else if (v.viewKind === 'input' || v.viewKind === 'textarea') {
      if (v.label) {
        out.push({
          kind: 'label',
          name: `lblInput${i}`,
          caption: v.label,
          topTwips: state.top,
          leftTwips: left,
          widthTwips: 4800,
          heightTwips: 260
        });
        state.top += 290;
      }
      out.push({
        kind: 'textbox',
        name: `txtField${i}`,
        caption: v.boundState ? String(v.boundState.initValue ?? '') : '',
        topTwips: state.top,
        leftTwips: left,
        widthTwips: 3600,
        heightTwips: 360,
        boundStatePascal: v.boundState?.pascal,
        boundStateType: v.boundState?.leanType
      });
      state.top += 460;
    } else if (v.viewKind === 'toggle') {
      out.push({
        kind: 'checkbox',
        name: `chkFlag${i}`,
        caption: v.label || v.boundState?.name || 'Enabled',
        topTwips: state.top,
        leftTwips: left,
        widthTwips: 3600,
        heightTwips: 340,
        boundStatePascal: v.boundState?.pascal,
        boundStateType: v.boundState?.leanType
      });
      state.top += 420;
    } else if (v.viewKind === 'slider') {
      out.push({
        kind: 'hscroll',
        name: `hsbSlider${i}`,
        caption: v.label || 'Slider',
        topTwips: state.top,
        leftTwips: left,
        widthTwips: 3600,
        heightTwips: 300,
        min: Math.trunc(v.min ?? 0),
        max: Math.trunc(v.max ?? 100),
        boundStatePascal: v.boundState?.pascal,
        boundStateType: v.boundState?.leanType
      });
      state.top += 400;
    } else if (v.viewKind === 'list' || v.viewKind === 'table') {
      out.push({
        kind: 'listbox',
        name: `lstItems${i}`,
        caption: v.label || 'Items',
        topTwips: state.top,
        leftTwips: left,
        widthTwips: 4800,
        heightTwips: 1200
      });
      state.top += 1320;
    } else {
      out.push({
        kind: v.viewKind === 'heading' ? 'heading' : 'label',
        name: `lblText${i}`,
        caption: v.label || v.boundComputed?.name || v.boundState?.name || ir.title,
        topTwips: state.top,
        leftTwips: left,
        widthTwips: 5600,
        heightTwips: v.viewKind === 'heading' ? 420 : 300,
        boundStatePascal: v.boundState?.pascal,
        boundComputedPascal: v.boundComputed?.pascal
      });
      state.top += v.viewKind === 'heading' ? 480 : 360;
    }
  }
}

function emitVb6ViewModelClass(ir: CodegenGraphIR): string {
  const clsName = `cls${ir.appIdent}ViewModel`;
  const L: string[] = [
    `VERSION 1.0 CLASS`,
    `BEGIN`,
    `  MultiUse = -1  'True`,
    `  Persistable = 0  'NotPersistable`,
    `  DataBindingBehavior = 0  'vbNone`,
    `  DataSourceBehavior  = 0  'vbNone`,
    `  MTSTransactionMode  = 0  'NotAnMTSObject`,
    `END`,
    `Attribute VB_Name = "${clsName}"`,
    `Attribute VB_GlobalNameSpace = False`,
    `Attribute VB_Creatable = True`,
    `Attribute VB_PredeclaredId = False`,
    `Attribute VB_Exposed = False`,
    `Option Explicit`,
    `' =========================================================================`,
    `' Auto-generated by LeanUI Visual Basic 6.0 (VB6 Classic) CodeGen`,
    `' Spec: ${ir.title} (${ir.summary.stateCount} state, ${ir.summary.computedCount} computed, ${ir.summary.actionCount} actions, ${ir.summary.invariantCount} invariants)`,
    `' =========================================================================`,
    ``,
    `Public Event StateChanged()`,
    ``,
    `Private m_Items As Collection`
  ];

  for (const s of ir.states) {
    L.push(`Private m_${s.pascal} As ${leanTypeToVb6(s.leanType)}`);
  }

  L.push(
    ``,
    `Private Sub Class_Initialize()`,
    `    Set m_Items = New Collection`,
    ...ir.states.map((s) => `    m_${s.pascal} = ${formatVbLiteral(s.initValue, s.leanType)}`),
    `End Sub`,
    ``
  );

  for (const s of ir.states) {
    const t = leanTypeToVb6(s.leanType);
    L.push(
      `Public Property Get ${s.pascal}() As ${t}`,
      `    ${s.pascal} = m_${s.pascal}`,
      `End Property`,
      ``,
      `Public Property Let ${s.pascal}(ByVal newVal As ${t})`,
      ...(s.leanType === 'Nat' ? [`    If newVal < 0 Then newVal = 0`] : []),
      `    If m_${s.pascal} <> newVal Then`,
      `        m_${s.pascal} = newVal`,
      `        RaiseEvent StateChanged`,
      `    End If`,
      `End Property`,
      ``
    );
  }

  L.push(
    `Public Property Get Items() As Collection`,
    `    Set Items = m_Items`,
    `End Property`,
    ``
  );

  for (const c of ir.computeds) {
    const t = leanTypeToVb6(c.leanType);
    const expr = transpileExprToVb6(c.expr, ir, c.leanType);
    L.push(
      `Public Property Get ${c.pascal}() As ${t}`,
      `    ${c.pascal} = ${expr}`,
      `End Property`,
      ``
    );
  }

  for (const act of ir.actions) {
    const hasGuard = Boolean(act.guardExpr && act.guardExpr.trim() && act.guardExpr.trim() !== 'true');
    if (hasGuard) {
      const gExpr = transpileExprToVb6(act.guardExpr, ir, 'Bool');
      L.push(
        `Public Function Can${act.pascal}() As Boolean`,
        `    Can${act.pascal} = (${gExpr})`,
        `End Function`,
        ``
      );
    }
    L.push(`Public Sub ${act.pascal}()`);
    if (hasGuard) {
      L.push(`    If Not Can${act.pascal}() Then Exit Sub`);
    }
    const declaredNext = new Set<string>();
    for (const asgn of act.assignments) {
      const tf = asgn.targetField;
      if (tf) {
        const expr = transpileExprToVb6(asgn.expr, ir, tf.leanType);
        if (!declaredNext.has(tf.pascal)) {
          declaredNext.add(tf.pascal);
          L.push(`    Dim next_${tf.pascal} As ${leanTypeToVb6(tf.leanType)}`);
        }
        L.push(`    next_${tf.pascal} = ${expr}`);
        if (tf.leanType === 'Nat') {
          L.push(`    If next_${tf.pascal} < 0 Then next_${tf.pascal} = 0`);
        }
        L.push(`    m_${tf.pascal} = next_${tf.pascal}`);
      }
    }
    L.push(`    RaiseEvent StateChanged`, `End Sub`, ``);
  }

  L.push(`Public Function CheckInvariants() As Boolean`, `    Dim ok As Boolean`, `    ok = True`);
  for (const inv of ir.invariants) {
    const expr = transpileExprToVb6(inv.expr, ir, 'Bool');
    L.push(`    ' Invariant: ${inv.name}`);
    L.push(`    If Not (${expr}) Then ok = False`);
  }
  L.push(
    `    CheckInvariants = ok`,
    `End Function`,
    ``,
    `Public Property Get InvariantSummary() As String`,
    `    If CheckInvariants() Then`,
    `        InvariantSummary = "All ${ir.invariants.length} Lean 4 invariants verified"`,
    `    Else`,
    `        InvariantSummary = "Invariant violation detected"`,
    `    End If`,
    `End Property`,
    ``
  );

  return L.join('\n');
}

function emitVb6StandardModule(ir: CodegenGraphIR, architecture: 'form_class' | 'form_module'): string {
  const modName = `mod${ir.appIdent}`;
  const L: string[] = [
    `Attribute VB_Name = "${modName}"`,
    `Option Explicit`,
    `' =========================================================================`,
    `' Auto-generated by LeanUI Visual Basic 6.0 Standard Module`,
    `' Architecture: ${architecture === 'form_module' ? 'Classic Form + Standard Module' : 'Form + ViewModel Class'}`,
    `' =========================================================================`,
    ``
  ];

  if (architecture === 'form_module') {
    for (const s of ir.states) {
      L.push(`Public g_${s.pascal} As ${leanTypeToVb6(s.leanType)}`);
    }
    L.push(
      ``,
      `Public Sub InitState()`,
      ...ir.states.map((s) => `    g_${s.pascal} = ${formatVbLiteral(s.initValue, s.leanType)}`),
      `End Sub`,
      ``
    );
  }

  L.push(
    `Public Function ClampNat(ByVal v As Long) As Long`,
    `    If v < 0 Then`,
    `        ClampNat = 0`,
    `    Else`,
    `        ClampNat = v`,
    `    End If`,
    `End Function`,
    ``,
    `Public Sub Main()`,
    ...(architecture === 'form_module' ? [`    Call InitState`] : []),
    `    frm${ir.appIdent}.Show`,
    `End Sub`,
    ``
  );

  return L.join('\n');
}

function emitVb6Form(ir: CodegenGraphIR, controls: Vb6ControlEntry[]): string {
  const frmName = `frm${ir.appIdent}`;
  const clsName = `cls${ir.appIdent}ViewModel`;
  const statusTop = Math.max(2400, (controls[controls.length - 1]?.topTwips ?? 1800) + 640);
  const clientHeight = statusTop + 720;

  const L: string[] = [
    `VERSION 5.00`,
    `Begin VB.Form ${frmName}`,
    `   Caption         =   ${quotedVbString(ir.title)}`,
    `   ClientHeight    =   ${clientHeight}`,
    `   ClientLeft      =   120`,
    `   ClientTop       =   450`,
    `   ClientWidth     =   6600`,
    `   LinkTopic       =   "Form1"`,
    `   ScaleHeight     =   ${clientHeight}`,
    `   ScaleMode       =   1  'Twip`,
    `   ScaleWidth      =   6600`,
    `   StartUpPosition =   2  'CenterScreen`
  ];

  for (const ctl of controls) {
    if (ctl.kind === 'button') {
      L.push(
        `   Begin VB.CommandButton ${ctl.name}`,
        `      Caption         =   ${quotedVbString(ctl.caption)}`,
        `      Height          =   ${ctl.heightTwips}`,
        `      Left            =   ${ctl.leftTwips}`,
        `      Top             =   ${ctl.topTwips}`,
        `      Width           =   ${ctl.widthTwips}`,
        `   End`
      );
    } else if (ctl.kind === 'textbox') {
      L.push(
        `   Begin VB.TextBox ${ctl.name}`,
        `      Height          =   ${ctl.heightTwips}`,
        `      Left            =   ${ctl.leftTwips}`,
        `      Text            =   ${quotedVbString(ctl.caption)}`,
        `      Top             =   ${ctl.topTwips}`,
        `      Width           =   ${ctl.widthTwips}`,
        `   End`
      );
    } else if (ctl.kind === 'checkbox') {
      L.push(
        `   Begin VB.CheckBox ${ctl.name}`,
        `      Caption         =   ${quotedVbString(ctl.caption)}`,
        `      Height          =   ${ctl.heightTwips}`,
        `      Left            =   ${ctl.leftTwips}`,
        `      Top             =   ${ctl.topTwips}`,
        `      Width           =   ${ctl.widthTwips}`,
        `   End`
      );
    } else if (ctl.kind === 'hscroll') {
      L.push(
        `   Begin VB.HScrollBar ${ctl.name}`,
        `      Height          =   ${ctl.heightTwips}`,
        `      Left            =   ${ctl.leftTwips}`,
        `      Max             =   ${ctl.max ?? 100}`,
        `      Min             =   ${ctl.min ?? 0}`,
        `      Top             =   ${ctl.topTwips}`,
        `      Width           =   ${ctl.widthTwips}`,
        `   End`
      );
    } else if (ctl.kind === 'listbox') {
      L.push(
        `   Begin VB.ListBox ${ctl.name}`,
        `      Height          =   ${ctl.heightTwips}`,
        `      Left            =   ${ctl.leftTwips}`,
        `      Top             =   ${ctl.topTwips}`,
        `      Width           =   ${ctl.widthTwips}`,
        `   End`
      );
    } else {
      L.push(
        `   Begin VB.Label ${ctl.name}`,
        `      Caption         =   ${quotedVbString(ctl.caption)}`,
        ...(ctl.kind === 'heading'
          ? [
              `      BeginProperty Font`,
              `         Name            =   "MS Sans Serif"`,
              `         Size            =   12`,
              `         Weight          =   700`,
              `      EndProperty`
            ]
          : []),
        `      Height          =   ${ctl.heightTwips}`,
        `      Left            =   ${ctl.leftTwips}`,
        `      Top             =   ${ctl.topTwips}`,
        `      Width           =   ${ctl.widthTwips}`,
        `   End`
      );
    }
  }

  L.push(
    `   Begin VB.Label lblStatus`,
    `      Caption         =   "Verifying Lean 4 invariants..."`,
    `      ForeColor       =   &H00008000&`,
    `      Height          =   320`,
    `      Left            =   240`,
    `      Top             =   ${statusTop}`,
    `      Width           =   6000`,
    `   End`,
    `End`,
    `Attribute VB_Name = "${frmName}"`,
    `Attribute VB_GlobalNameSpace = False`,
    `Attribute VB_Creatable = False`,
    `Attribute VB_PredeclaredId = True`,
    `Attribute VB_Exposed = False`,
    `Option Explicit`,
    ``,
    `Private WithEvents m_vm As ${clsName}`,
    `Private m_Updating As Boolean`,
    ``,
    `Private Sub Form_Load()`,
    `    Set m_vm = New ${clsName}`,
    `    Call RefreshUI`,
    `End Sub`,
    ``,
    `Private Sub m_vm_StateChanged()`,
    `    Call RefreshUI`,
    `End Sub`,
    ``,
    `Private Sub RefreshUI()`,
    `    Dim it As Variant`,
    `    m_Updating = True`
  );

  for (const ctl of controls) {
    if (ctl.kind === 'label' || ctl.kind === 'heading') {
      if (ctl.boundComputedPascal) {
        L.push(`    ${ctl.name}.Caption = ${quotedVbString(`${ctl.caption}: `)} & CStr(m_vm.${ctl.boundComputedPascal})`);
      } else if (ctl.boundStatePascal) {
        L.push(`    ${ctl.name}.Caption = ${quotedVbString(`${ctl.caption}: `)} & CStr(m_vm.${ctl.boundStatePascal})`);
      }
    } else if (ctl.kind === 'textbox' && ctl.boundStatePascal) {
      L.push(`    If ActiveControl Is Nothing Or Not (ActiveControl Is ${ctl.name}) Then ${ctl.name}.Text = CStr(m_vm.${ctl.boundStatePascal})`);
    } else if (ctl.kind === 'checkbox' && ctl.boundStatePascal && ctl.boundStateType === 'Bool') {
      L.push(`    ${ctl.name}.Value = IIf(m_vm.${ctl.boundStatePascal}, vbChecked, vbUnchecked)`);
    } else if (ctl.kind === 'hscroll' && ctl.boundStatePascal && (ctl.boundStateType === 'Nat' || ctl.boundStateType === 'Int')) {
      L.push(`    If m_vm.${ctl.boundStatePascal} >= ${ctl.name}.Min And m_vm.${ctl.boundStatePascal} <= ${ctl.name}.Max Then ${ctl.name}.Value = CInt(m_vm.${ctl.boundStatePascal})`);
    } else if (ctl.kind === 'listbox') {
      L.push(`    ${ctl.name}.Clear`, `    For Each it In m_vm.Items`, `        ${ctl.name}.AddItem CStr(it)`, `    Next it`);
    }
  }

  L.push(
    `    lblStatus.Caption = m_vm.InvariantSummary`,
    `    lblStatus.ForeColor = IIf(m_vm.CheckInvariants(), &H8000&, &HFF&)`,
    `    m_Updating = False`,
    `End Sub`,
    ``
  );

  for (const ctl of controls) {
    if (ctl.kind === 'button' && ctl.boundActionPascal) {
      L.push(
        `Private Sub ${ctl.name}_Click()`,
        `    m_vm.${ctl.boundActionPascal}`,
        `End Sub`,
        ``
      );
    } else if (ctl.kind === 'textbox' && ctl.boundStatePascal) {
      L.push(`Private Sub ${ctl.name}_Change()`, `    If m_Updating Then Exit Sub`);
      if (ctl.boundStateType === 'String') {
        L.push(`    m_vm.${ctl.boundStatePascal} = ${ctl.name}.Text`);
      } else {
        L.push(`    If IsNumeric(${ctl.name}.Text) Then m_vm.${ctl.boundStatePascal} = CLng(Val(${ctl.name}.Text))`);
      }
      L.push(`End Sub`, ``);
    } else if (ctl.kind === 'checkbox' && ctl.boundStatePascal && ctl.boundStateType === 'Bool') {
      L.push(
        `Private Sub ${ctl.name}_Click()`,
        `    If m_Updating Then Exit Sub`,
        `    m_vm.${ctl.boundStatePascal} = (${ctl.name}.Value = vbChecked)`,
        `End Sub`,
        ``
      );
    } else if (ctl.kind === 'hscroll' && ctl.boundStatePascal) {
      L.push(
        `Private Sub ${ctl.name}_Change()`,
        `    If m_Updating Then Exit Sub`,
        `    m_vm.${ctl.boundStatePascal} = ${ctl.name}.Value`,
        `End Sub`,
        ``
      );
    }
  }

  return L.join('\n');
}

export function generateVb6Bundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const architecture = String(options?.architecture || 'form_class') === 'form_module' ? 'form_module' : 'form_class';
  const compileTarget = String(options?.compileTarget || 'native_code') === 'pcode' ? 'pcode' : 'native_code';

  const controls: Vb6ControlEntry[] = [];
  collectVb6Controls(ir.rootViews, ir, controls, { idx: 0, top: 240 });
  if (controls.length === 0) {
    controls.push({
      kind: 'heading',
      name: 'lblTitle',
      caption: ir.title,
      topTwips: 240,
      leftTwips: 240,
      widthTwips: 5600,
      heightTwips: 420
    });
  }

  const formFrm = emitVb6Form(ir, controls);
  const viewModelCls = emitVb6ViewModelClass(ir);
  const moduleBas = emitVb6StandardModule(ir, architecture);

  const vbp = [
    `Type=Exe`,
    `Form=${ir.appIdent}Form.frm`,
    `Class=cls${ir.appIdent}ViewModel; ${ir.appIdent}ViewModel.cls`,
    `Module=mod${ir.appIdent}; mod${ir.appIdent}.bas`,
    `Startup="${architecture === 'form_module' ? 'Sub Main' : `frm${ir.appIdent}`}"`,
    `Title=${quotedVbPropString(ir.title)}`,
    `ExeName32="${ir.appIdent}.exe"`,
    `Name="${ir.appIdent}Project"`,
    `MajorVer=1`,
    `MinorVer=0`,
    `RevisionVer=0`,
    `CompilationType=${compileTarget === 'pcode' ? -1 : 0}`,
    `OptimizationType=0`,
    `FavorPentiumPro(tm)=0`,
    `CodeViewDebugInfo=0`,
    `NoAliasing=0`,
    `BoundsCheck=0`,
    `OverflowCheck=0`,
    `FlPointCheck=0`,
    `FDIVCheck=0`,
    `UnroundedFP=0`,
    `StartMode=0`,
    `Unattended=0`,
    `Retained=0`,
    `ThreadPerObject=0`,
    `MaxNumberOfThreads=1`,
    ``
  ].join('\n');

  const buildBat = [
    `@echo off`,
    `REM Build ${ir.title} with Visual Basic 6.0 (VB6.EXE)`,
    `set VB6="C:\\Program Files (x86)\\Microsoft Visual Studio\\VB98\\VB6.EXE"`,
    `if not exist %VB6% set VB6=VB6.EXE`,
    `%VB6% /make ${ir.appIdent}.vbp /out build.log`,
    `if errorlevel 1 (type build.log & exit /b 1)`,
    `echo Built ${ir.appIdent}.exe successfully.`,
    ``
  ].join('\n');

  const combined = [
    `' =========================================================================`,
    `' ${ir.appIdent}Form.frm`,
    `' =========================================================================`,
    formFrm,
    `' =========================================================================`,
    `' ${ir.appIdent}ViewModel.cls`,
    `' =========================================================================`,
    viewModelCls,
    `' =========================================================================`,
    `' mod${ir.appIdent}.bas`,
    `' =========================================================================`,
    moduleBas
  ].join('\n');

  const projectFiles: Record<string, string> = {
    [`${ir.appIdent}.vbp`]: vbp,
    [`${ir.appIdent}Form.frm`]: formFrm,
    [`${ir.appIdent}ViewModel.cls`]: viewModelCls,
    [`mod${ir.appIdent}.bas`]: moduleBas,
    'build.bat': buildBat,
    [`Spec/${ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: false }),
    'README.md': [
      `# ${ir.title} (Visual Basic 6.0 Classic)`,
      '',
      `Generated by LeanUI VB6 CodeGen (\`${architecture}\` · \`${compileTarget === 'pcode' ? 'P-Code' : 'Native x86 Code'}\`).`,
      '',
      '## Build & Run',
      '- Open `' + ir.appIdent + '.vbp` in **Microsoft Visual Basic 6.0 IDE** and press **F5**, or',
      '- Run `build.bat` (`VB6.EXE /make ' + ir.appIdent + '.vbp /out build.log`) to compile `' + ir.appIdent + '.exe`.',
      ''
    ].join('\n')
  };

  return { ir, formFrm, viewModelCls, moduleBas, vbp, combined, projectFiles };
}

export function generateVb6SolutionProject(
  solution: LeanUISolution,
  options?: Record<string, unknown>
): Record<string, string> {
  const screens = collectSolutionScreens(solution);
  const slnIdent = sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution');
  const compileTarget = String(options?.compileTarget || 'native_code') === 'pcode' ? 'pcode' : 'native_code';
  const files: Record<string, string> = {};
  const formEntries: string[] = [];
  const classEntries: string[] = [];

  for (const scr of screens) {
    const b = generateVb6Bundle(scr.graph, options);
    const renamedFrm = b.formFrm
      .replace(`Begin VB.Form frm${b.ir.appIdent}`, `Begin VB.Form frm${scr.uniqueIdent}`)
      .replace(`Attribute VB_Name = "frm${b.ir.appIdent}"`, `Attribute VB_Name = "frm${scr.uniqueIdent}"`)
      .replace(new RegExp(`cls${b.ir.appIdent}ViewModel`, 'g'), `cls${scr.uniqueIdent}ViewModel`);
    const renamedCls = b.viewModelCls.replace(
      `Attribute VB_Name = "cls${b.ir.appIdent}ViewModel"`,
      `Attribute VB_Name = "cls${scr.uniqueIdent}ViewModel"`
    );
    files[`${scr.uniqueIdent}Form.frm`] = renamedFrm;
    files[`${scr.uniqueIdent}ViewModel.cls`] = renamedCls;
    files[`Spec/${scr.uniqueIdent}.lean`] = generateLeanSpec(scr.graph, { importLeanUI: false });
    formEntries.push(`Form=${scr.uniqueIdent}Form.frm`);
    classEntries.push(`Class=cls${scr.uniqueIdent}ViewModel; ${scr.uniqueIdent}ViewModel.cls`);
  }

  const navButtons = screens.map(
    (s, idx) =>
      `   Begin VB.CommandButton cmdNav${idx}\n      Caption         =   ${quotedVbString(s.label)}\n      Height          =   420\n      Left            =   240\n      Top             =   ${840 + idx * 520}\n      Width           =   3600\n   End`
  );
  const navHandlers = screens.map(
    (s, idx) => `Private Sub cmdNav${idx}_Click()\n    frm${s.uniqueIdent}.Show\nEnd Sub`
  );

  const mainFrm = [
    `VERSION 5.00`,
    `Begin VB.Form frmMain`,
    `   Caption         =   ${quotedVbString(solution.name)}`,
    `   ClientHeight    =   ${1400 + screens.length * 520}`,
    `   ClientLeft      =   120`,
    `   ClientTop       =   450`,
    `   ClientWidth     =   4200`,
    `   ScaleMode       =   1  'Twip`,
    `   StartUpPosition =   2  'CenterScreen`,
    `   Begin VB.Label lblHeading`,
    `      Caption         =   ${quotedVbString(`${solution.name} (${screens.length} Screens)`)}`,
    `      Height          =   400`,
    `      Left            =   240`,
    `      Top             =   240`,
    `      Width           =   3600`,
    `   End`,
    ...navButtons,
    `End`,
    `Attribute VB_Name = "frmMain"`,
    `Attribute VB_GlobalNameSpace = False`,
    `Attribute VB_Creatable = False`,
    `Attribute VB_PredeclaredId = True`,
    `Attribute VB_Exposed = False`,
    `Option Explicit`,
    ``,
    ...navHandlers,
    ``
  ].join('\n');

  files['frmMain.frm'] = mainFrm;
  files[`${slnIdent}.vbp`] = [
    `Type=Exe`,
    `Form=frmMain.frm`,
    ...formEntries,
    ...classEntries,
    `Startup="frmMain"`,
    `Title=${quotedVbString(solution.name)}`,
    `ExeName32="${slnIdent}.exe"`,
    `CompilationType=${compileTarget === 'pcode' ? -1 : 0}`,
    ``
  ].join('\n');
  files['README.md'] = `# ${solution.name} (Visual Basic 6.0 Multi-Form Solution)\n\nContains ${screens.length} verified forms: ${screens.map((s) => s.uniqueIdent).join(', ')}.\n`;
  return files;
}

export const vb6CodegenPlugin: CodegenPlugin = {
  id: 'vb6',
  label: 'Visual Basic 6.0 (VB6 Classic)',
  shortLabel: 'VB6',
  icon: '◫',
  category: 'native',
  platformSummary: 'Windows Classic Native · Visual Basic 6.0 (.vbp / .frm / .cls / .bas)',
  aliases: ['visual_basic_6', 'vbclassic', 'classic_vb'],
  language: 'vb6',
  fileExtension: '.frm',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'artifact',
      label: 'Artifact',
      defaultValue: 'form',
      choices: [
        { value: 'form', label: 'Form (.frm)' },
        { value: 'class', label: 'ViewModel Class (.cls)' },
        { value: 'module', label: 'Standard Module (.bas)' },
        { value: 'all', label: 'All Combined' }
      ]
    },
    {
      key: 'architecture',
      label: 'VB6 Architecture',
      defaultValue: 'form_class',
      choices: [
        { value: 'form_class', label: 'Form + ViewModel Class (.frm + .cls)' },
        { value: 'form_module', label: 'Classic Form + Standard Module (.frm + .bas)' }
      ]
    },
    {
      key: 'compileTarget',
      label: 'Compiler Mode',
      defaultValue: 'native_code',
      choices: [
        { value: 'native_code', label: 'Native x86 Code (C2.EXE)' },
        { value: 'pcode', label: 'P-Code Interpreted' }
      ]
    }
  ],
  getFileName(graph, options) {
    const app = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
    if (options?.artifact === 'class') return `${app}ViewModel.cls`;
    if (options?.artifact === 'module') return `mod${app}.bas`;
    if (options?.artifact === 'all') return `${app}_vb6_all.bas`;
    return `${app}Form.frm`;
  },
  highlightLine: highlightVbLine,
  generateSingle(graph, options) {
    const b = generateVb6Bundle(graph, options);
    if (options?.artifact === 'class') return b.viewModelCls;
    if (options?.artifact === 'module') return b.moduleBas;
    if (options?.artifact === 'all') return b.combined;
    return b.formFrm;
  },
  generateProject(graph, options) {
    return generateVb6Bundle(graph, options).projectFiles;
  },
  generateProjectZip(graph, options) {
    const slug = toKebabSlug(sanitizeIdent(graph.title || 'App', 'App'));
    return buildPrefixedZipArchive(`${slug}-vb6`, generateVb6Bundle(graph, options).projectFiles);
  },
  generateSolutionProject: generateVb6SolutionProject,
  generateSolutionProjectZip(solution, options) {
    const slug = toKebabSlug(sanitizeIdent(solution.name || 'Solution', 'Solution'));
    return buildPrefixedZipArchive(`${slug}-vb6-solution`, generateVb6SolutionProject(solution, options));
  }
};
