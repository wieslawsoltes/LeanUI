import { sanitizeIdent, type LeanUISolution, type SpecGraph } from '@leanui/core';
import {
  buildCodegenGraphIR,
  buildPrefixedZipArchive,
  collectSolutionScreens,
  escapePrintfFormat,
  escapeXmlAttr,
  formatCppLiteral,
  highlightCppLine,
  highlightQmlLine,
  highlightXamlLine,
  leanTypeToCpp,
  quotedCString,
  toKebabSlug,
  transpileExprToCpp,
  type CodegenGraphIR,
  type CodegenPlugin
} from '@leanui/codegen-common';
import { generateLeanSpec } from '@leanui/codegen-lean';

function emitCppViewModelStruct(ir: CodegenGraphIR): string {
  const firstNum = ir.computeds.find((c) => c.leanType === 'Nat' || c.leanType === 'Int') ?? ir.states.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');
  const lines: string[] = [
    `inline std::string leanToStdString(int v) { return std::to_string(v); }`,
    `inline std::string leanToStdString(bool v) { return v ? "true" : "false"; }`,
    `inline std::string leanToStdString(const std::string& v) { return v; }`,
    ``,
    `struct ${ir.appIdent}ViewModel {`,
    ...ir.states.map((s) => `    ${leanTypeToCpp(s.leanType)} ${s.snake} = ${formatCppLiteral(s.initValue, s.leanType)};`),
    ``
  ];
  for (const c of ir.computeds) {
    const expr = transpileExprToCpp(c.expr, ir, { hint: c.leanType });
    lines.push(`    ${leanTypeToCpp(c.leanType)} ${c.camel}() const { return ${expr}; }`);
  }
  if (ir.computeds.length) lines.push(``);
  for (const a of ir.actions) {
    lines.push(`    void ${a.camel}() {`);
    if (a.guardExpr) {
      lines.push(`        if (!(${transpileExprToCpp(a.guardExpr, ir, { hint: 'Bool' })})) return;`);
    }
    for (const assign of a.assignments) {
      if (assign.targetField) {
        const rhs = transpileExprToCpp(assign.expr, ir, { hint: assign.targetField.leanType });
        lines.push(`        ${assign.targetField.snake} = ${assign.targetField.leanType === 'Nat' ? `std::max(0, ${rhs})` : rhs};`);
      }
    }
    lines.push(`    }`);
  }
  const progExpr = firstNum
    ? ir.computeds.some((c) => c.id === firstNum.id)
      ? `std::max(0, std::min(100, ${firstNum.camel}()))`
      : `std::max(0, std::min(100, ${firstNum.snake}))`
    : `allInvariantsHold() ? 100 : 0`;
  lines.push(
    ``,
    `    bool allInvariantsHold() const {`,
    ...(ir.invariants.length
      ? ir.invariants.map((inv) => `        if (!(${transpileExprToCpp(inv.expr, ir, { hint: 'Bool' })})) return false; // ${inv.name}`)
      : [`        // No invariants defined`]),
    `        return true;`,
    `    }`,
    `    int progressPercent() const { return ${progExpr}; }`,
    `};`
  );
  return lines.join('\n');
}

function transpileExprToPureC(expr: string, ir: CodegenGraphIR, hint: 'Nat' | 'Int' | 'Bool' | 'String'): string {
  let out = transpileExprToCpp(expr, ir, { selfPrefix: 'vm->', hint });
  // Replace C++ std::min/std::max/std::abs/std::string/static_cast with C11 equivalents
  out = out
    .replace(/static_cast<int>\s*\(/g, '(int)(')
    .replace(/std::max\s*\(/g, 'lean_max(')
    .replace(/std::min\s*\(/g, 'lean_min(')
    .replace(/std::abs\s*\(/g, 'lean_abs(')
    .replace(/std::string\s*\(([^)]*)\)/g, '$1')
    .replace(/([a-zA-Z0-9_>-]+)\.size\(\)/g, '(int)strlen($1)');
  // Replace computed method calls `vm->camel()` with `vm_camel(vm)`
  for (const c of ir.computeds) {
    out = out.replace(new RegExp(`vm->${c.camel}\\(\\)`, 'g'), `vm_${c.snake}(vm)`);
    out = out.replace(new RegExp(`\\b${c.camel}\\(\\)`, 'g'), `vm_${c.snake}(vm)`);
  }
  return out;
}

function emitCViewModelStruct(ir: CodegenGraphIR): string {
  const firstNum = ir.computeds.find((c) => c.leanType === 'Nat' || c.leanType === 'Int') ?? ir.states.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');
  const cType = (t: string) => (t === 'Bool' ? 'bool' : t === 'String' ? 'const char*' : 'int');
  const cInit = (v: string | number | boolean, t: string) =>
    t === 'Bool' ? (v ? 'true' : 'false') : t === 'String' ? quotedCString(String(v)) : String(Number(v) || 0);
  const lines: string[] = [
    `static int lean_max(int a, int b) { return a > b ? a : b; }`,
    `static int lean_min(int a, int b) { return a < b ? a : b; }`,
    `static int lean_abs(int a) { return a < 0 ? -a : a; }`,
    ``,
    `typedef struct ${ir.appIdent}ViewModel {`,
    ...(ir.states.length ? ir.states.map((s) => `    ${cType(s.leanType)} ${s.snake};`) : [`    int _ready;`]),
    `} ${ir.appIdent}ViewModel;`,
    ``,
    `static ${ir.appIdent}ViewModel g_vm = { ${ir.states.length ? ir.states.map((s) => cInit(s.initValue, s.leanType)).join(', ') : '1'} };`,
    ``
  ];
  for (const c of ir.computeds) {
    const rhs = transpileExprToPureC(c.expr, ir, c.leanType);
    lines.push(`static ${cType(c.leanType)} vm_${c.snake}(const ${ir.appIdent}ViewModel* vm) { (void)vm; return ${rhs}; }`);
  }
  for (const a of ir.actions) {
    lines.push(`static void vm_${a.snake}(${ir.appIdent}ViewModel* vm) {`, `    (void)vm;`);
    if (a.guardExpr) {
      lines.push(`    if (!(${transpileExprToPureC(a.guardExpr, ir, 'Bool')})) return;`);
    }
    for (const assign of a.assignments) {
      if (assign.targetField) {
        const rhs = transpileExprToPureC(assign.expr, ir, assign.targetField.leanType);
        lines.push(`    vm->${assign.targetField.snake} = ${assign.targetField.leanType === 'Nat' ? `lean_max(0, ${rhs})` : rhs};`);
      }
    }
    lines.push(`}`);
  }
  lines.push(
    `static bool vm_all_invariants_hold(const ${ir.appIdent}ViewModel* vm) {`,
    `    (void)vm;`,
    ...(ir.invariants.map((inv) => `    if (!(${transpileExprToPureC(inv.expr, ir, 'Bool')})) return false;`)),
    `    return true;`,
    `}`,
    `static int vm_progress_percent(const ${ir.appIdent}ViewModel* vm) {`,
    `    (void)vm;`,
    `    return ${firstNum ? (ir.computeds.some((c) => c.id === firstNum.id) ? `lean_max(0, lean_min(100, vm_${firstNum.snake}(vm)))` : `lean_max(0, lean_min(100, vm->${firstNum.snake}))`) : 'vm_all_invariants_hold(vm) ? 100 : 0'};`,
    `}`
  );
  return lines.join('\n');
}

/* =========================================================================
 * 1. PURE WIN32 API (C / C++ · Zero Frameworks · ComCtl32 Visual Styles)
 * ========================================================================= */

export function generateWin32Bundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const lang = options?.language === 'c' ? 'c' : 'cpp';
  const unicode = String(options?.unicode ?? 'true') !== 'false';
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');

  const idDefines: string[] = ['#define IDC_INVARIANT_STATUS 1000'];
  const createLines: string[] = [];
  const syncLines: string[] = [];
  const cmdCases: string[] = [];
  const hscrollLines: string[] = [];

  const L = unicode ? 'L' : '';
  const cw = unicode ? 'CreateWindowExW' : 'CreateWindowExA';
  const setDlgTxt = unicode ? 'SetDlgItemTextW' : 'SetDlgItemTextA';
  const sendDlgMsg = unicode ? 'SendDlgItemMessageW' : 'SendDlgItemMessageA';

  let y = 16;
  flatViews.forEach((v, i) => {
    const cid = 1010 + i * 2;
    const macro = `IDC_${v.snake.toUpperCase()}_${i}`;
    idDefines.push(`#define ${macro} ${cid}`);

    if (v.viewKind === 'heading' || v.viewKind === 'text' || v.viewKind === 'badge' || v.viewKind === 'stat' || v.viewKind === 'alert') {
      createLines.push(
        `        ${cw}(0, ${L}"STATIC", ${L}${quotedCString(v.label)}, WS_CHILD | WS_VISIBLE, 16, ${y}, 360, ${v.viewKind === 'heading' ? 28 : 22}, hwnd, (HMENU)${macro}, hInst, NULL);`
      );
      const boundExpr = v.boundComputed
        ? lang === 'cpp' ? `g_vm.${v.boundComputed.camel}()` : `vm_${v.boundComputed.snake}(&g_vm)`
        : v.boundState
          ? `g_vm.${v.boundState.snake}`
          : null;
      const boundType = v.boundComputed?.leanType ?? v.boundState?.leanType;
      if (boundExpr) {
        if (lang === 'cpp') {
          syncLines.push(
            `    { std::string s = std::string(${quotedCString(v.label + ' ')}) + leanToStdString(${boundExpr}); ${unicode ? `std::wstring ws(s.begin(), s.end()); SetDlgItemTextW(hwnd, ${macro}, ws.c_str());` : `SetDlgItemTextA(hwnd, ${macro}, s.c_str());`} }`
          );
        } else if (boundType === 'String') {
          syncLines.push(`    { char buf[256]; snprintf(buf, sizeof(buf), ${quotedCString(`${escapePrintfFormat(v.label)} %s`)}, ${boundExpr}); SetDlgItemTextA(hwnd, ${macro}, buf); }`);
        } else {
          syncLines.push(`    { char buf[128]; snprintf(buf, sizeof(buf), ${quotedCString(`${escapePrintfFormat(v.label)} %d`)}, (int)(${boundExpr})); SetDlgItemTextA(hwnd, ${macro}, buf); }`);
        }
      }
      y += 30;
    } else if (v.viewKind === 'button') {
      createLines.push(
        `        ${cw}(0, ${L}"BUTTON", ${L}${quotedCString(v.label)}, WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON, 16, ${y}, 260, 30, hwnd, (HMENU)${macro}, hInst, NULL);`
      );
      if (v.boundAction) {
        cmdCases.push(
          `        case ${macro}: ${lang === 'cpp' ? `g_vm.${v.boundAction.camel}();` : `vm_${v.boundAction.snake}(&g_vm);`} SyncControls(hwnd); break;`
        );
      }
      y += 38;
    } else if (v.viewKind === 'input') {
      createLines.push(
        `        ${cw}(0, ${L}"STATIC", ${L}${quotedCString(v.label)}, WS_CHILD | WS_VISIBLE, 16, ${y}, 260, 18, hwnd, NULL, hInst, NULL);`,
        `        ${cw}(WS_EX_CLIENTEDGE, ${L}"EDIT", ${L}"", WS_CHILD | WS_VISIBLE | ES_AUTOHSCROLL, 16, ${y + 20}, 260, 24, hwnd, (HMENU)${macro}, hInst, NULL);`
      );
      if (v.boundState) {
        const st = v.boundState;
        if (st.leanType === 'Nat' || st.leanType === 'Int') {
          syncLines.push(`    SetDlgItemInt(hwnd, ${macro}, (UINT)g_vm.${st.snake}, ${st.leanType === 'Int' ? 'TRUE' : 'FALSE'});`);
          cmdCases.push(
            `        case ${macro}: if (HIWORD(wParam) == EN_CHANGE) { BOOL ok = FALSE; int val = (int)GetDlgItemInt(hwnd, ${macro}, &ok, TRUE); if (ok) { g_vm.${st.snake} = ${st.leanType === 'Nat' ? 'val < 0 ? 0 : val' : 'val'}; SyncControls(hwnd); } } break;`
          );
        } else if (st.leanType === 'Bool') {
          syncLines.push(`    SetDlgItemTextA(hwnd, ${macro}, g_vm.${st.snake} ? "true" : "false");`);
          cmdCases.push(
            `        case ${macro}: if (HIWORD(wParam) == EN_CHANGE) { char buf[32] = {0}; GetDlgItemTextA(hwnd, ${macro}, buf, 32); g_vm.${st.snake} = (strcmp(buf, "true") == 0 || strcmp(buf, "1") == 0); SyncControls(hwnd); } break;`
          );
        } else if (lang === 'cpp') {
          syncLines.push(`    SetDlgItemTextA(hwnd, ${macro}, g_vm.${st.snake}.c_str());`);
          cmdCases.push(
            `        case ${macro}: if (HIWORD(wParam) == EN_CHANGE) { char buf[256] = {}; GetDlgItemTextA(hwnd, ${macro}, buf, 256); g_vm.${st.snake} = buf; SyncControls(hwnd); } break;`
          );
        } else {
          syncLines.push(`    SetDlgItemTextA(hwnd, ${macro}, g_vm.${st.snake});`);
        }
      }
      y += 52;
    } else if (v.viewKind === 'toggle') {
      createLines.push(
        `        ${cw}(0, ${L}"BUTTON", ${L}${quotedCString(v.label)}, WS_CHILD | WS_VISIBLE | BS_AUTOCHECKBOX, 16, ${y}, 260, 24, hwnd, (HMENU)${macro}, hInst, NULL);`
      );
      if (v.boundState && v.boundState.leanType === 'Bool') {
        syncLines.push(`    CheckDlgButton(hwnd, ${macro}, g_vm.${v.boundState.snake} ? BST_CHECKED : BST_UNCHECKED);`);
        cmdCases.push(
          `        case ${macro}: g_vm.${v.boundState.snake} = (IsDlgButtonChecked(hwnd, ${macro}) == BST_CHECKED); SyncControls(hwnd); break;`
        );
      }
      y += 30;
    } else if (v.viewKind === 'slider' || v.viewKind === 'rating') {
      const tbCls = unicode ? 'TRACKBAR_CLASSW' : 'TRACKBAR_CLASSA';
      createLines.push(
        `        ${cw}(0, ${tbCls}, ${L}${quotedCString(v.label)}, WS_CHILD | WS_VISIBLE | TBS_AUTOTICKS, 16, ${y}, 260, 30, hwnd, (HMENU)${macro}, hInst, NULL);`,
        `        ${sendDlgMsg}(hwnd, ${macro}, TBM_SETRANGE, TRUE, MAKELPARAM(${v.min}, ${v.viewKind === 'rating' ? v.maxRating : v.max}));`
      );
      if (v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int')) {
        syncLines.push(`    ${sendDlgMsg}(hwnd, ${macro}, TBM_SETPOS, TRUE, (LPARAM)g_vm.${v.boundState.snake});`);
        hscrollLines.push(
          `        if ((HWND)lParam == GetDlgItem(hwnd, ${macro})) { int pos = (int)${sendDlgMsg}(hwnd, ${macro}, TBM_GETPOS, 0, 0); g_vm.${v.boundState.snake} = ${v.boundState.leanType === 'Nat' ? 'pos < 0 ? 0 : pos' : 'pos'}; SyncControls(hwnd); }`
        );
      }
      y += 38;
    } else if (v.viewKind === 'select' || v.viewKind === 'chip_group') {
      const cbCls = unicode ? 'WC_COMBOBOXW' : 'WC_COMBOBOXA';
      const opts = v.options.length ? v.options : ['Default'];
      createLines.push(
        `        ${cw}(0, ${cbCls}, ${L}"", WS_CHILD | WS_VISIBLE | CBS_DROPDOWNLIST, 16, ${y}, 260, 120, hwnd, (HMENU)${macro}, hInst, NULL);`,
        ...opts.map((o) => `        ${sendDlgMsg}(hwnd, ${macro}, CB_ADDSTRING, 0, (LPARAM)${L}${quotedCString(o)});`),
        `        ${sendDlgMsg}(hwnd, ${macro}, CB_SETCURSEL, 0, 0);`
      );
      if (v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int')) {
        cmdCases.push(
          `        case ${macro}: if (HIWORD(wParam) == CBN_SELCHANGE) { int sel = (int)${sendDlgMsg}(hwnd, ${macro}, CB_GETCURSEL, 0, 0); if (sel >= 0) { g_vm.${v.boundState.snake} = sel; SyncControls(hwnd); } } break;`
        );
      }
      y += 34;
    } else if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') {
      createLines.push(
        `        ${cw}(WS_EX_CLIENTEDGE, ${L}"EDIT", ${L}${quotedCString(v.code || v.label)}, WS_CHILD | WS_VISIBLE | ES_MULTILINE | ES_AUTOVSCROLL | WS_VSCROLL, 16, ${y}, 360, 76, hwnd, (HMENU)${macro}, hInst, NULL);`
      );
      y += 84;
    } else if (v.viewKind === 'date_picker') {
      createLines.push(
        `        ${cw}(0, ${unicode ? 'DATETIMEPICK_CLASSW' : 'DATETIMEPICK_CLASSA'}, ${L}"", WS_CHILD | WS_VISIBLE | DTS_SHORTDATEFORMAT, 16, ${y}, 220, 26, hwnd, (HMENU)${macro}, hInst, NULL);`
      );
      y += 34;
    } else if (v.viewKind === 'progress') {
      const bound = v.boundComputed ?? v.boundState;
      const isNum = bound && (bound.leanType === 'Nat' || bound.leanType === 'Int');
      const boundExpr = isNum
        ? v.boundComputed
          ? lang === 'cpp' ? `g_vm.${v.boundComputed.camel}()` : `vm_${v.boundComputed.snake}(&g_vm)`
          : `g_vm.${v.boundState!.snake}`
        : lang === 'cpp' ? `g_vm.progressPercent()` : `vm_progress_percent(&g_vm)`;
      createLines.push(
        `        ${cw}(0, ${unicode ? 'PROGRESS_CLASSW' : 'PROGRESS_CLASSA'}, ${L}"", WS_CHILD | WS_VISIBLE, 16, ${y}, 260, 20, hwnd, (HMENU)${macro}, hInst, NULL);`,
        `        ${sendDlgMsg}(hwnd, ${macro}, PBM_SETRANGE32, ${v.min}, ${v.max});`
      );
      syncLines.push(`    ${sendDlgMsg}(hwnd, ${macro}, PBM_SETPOS, (WPARAM)(${boundExpr}), 0);`);
      y += 28;
    } else if (v.viewKind === 'table' || v.viewKind === 'list') {
      createLines.push(
        `        ${cw}(WS_EX_CLIENTEDGE, ${unicode ? 'WC_LISTVIEWW' : 'WC_LISTVIEWA'}, ${L}${quotedCString(v.label)}, WS_CHILD | WS_VISIBLE | LVS_REPORT, 16, ${y}, 360, 108, hwnd, (HMENU)${macro}, hInst, NULL);`
      );
      y += 116;
    } else if (v.viewKind === 'tree_view') {
      createLines.push(
        `        ${cw}(WS_EX_CLIENTEDGE, ${unicode ? 'WC_TREEVIEWW' : 'WC_TREEVIEWA'}, ${L}${quotedCString(v.label)}, WS_CHILD | WS_VISIBLE | TVS_HASLINES | TVS_HASBUTTONS, 16, ${y}, 360, 108, hwnd, (HMENU)${macro}, hInst, NULL);`
      );
      y += 116;
    } else if (v.viewKind === 'tabs') {
      createLines.push(
        `        ${cw}(0, ${unicode ? 'WC_TABCONTROLW' : 'WC_TABCONTROLA'}, ${L}${quotedCString(v.label)}, WS_CHILD | WS_VISIBLE, 16, ${y}, 360, 32, hwnd, (HMENU)${macro}, hInst, NULL);`
      );
      y += 40;
    } else {
      createLines.push(
        `        ${cw}(0, ${L}"BUTTON", ${L}${quotedCString(`${v.label} (${v.rawKind})`)}, WS_CHILD | WS_VISIBLE | BS_GROUPBOX, 16, ${y}, 360, 44, hwnd, (HMENU)${macro}, hInst, NULL);`
      );
      y += 50;
    }
  });

  const cVm = lang === 'cpp' ? emitCppViewModelStruct(ir) : emitCViewModelStruct(ir);
  const wndClassType = unicode ? 'WNDCLASSEXW' : 'WNDCLASSEXA';
  const regClass = unicode ? 'RegisterClassExW' : 'RegisterClassExA';
  const defWndProc = unicode ? 'DefWindowProcW' : 'DefWindowProcA';
  const getMsg = unicode ? 'GetMessageW' : 'GetMessageA';
  const dispMsg = unicode ? 'DispatchMessageW' : 'DispatchMessageA';
  const entrySig = unicode
    ? `int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE hPrev, PWSTR cmdLine, int nCmdShow)`
    : `int WINAPI WinMain(HINSTANCE hInst, HINSTANCE hPrev, LPSTR cmdLine, int nCmdShow)`;

  const source = [
    `// Auto-generated by LeanUI Pure Win32 API CodeGen (${lang === 'cpp' ? 'C++17' : 'C11'} · ComCtl32 v6 · ${unicode ? 'Unicode' : 'ANSI'})`,
    `// Spec: ${ir.title}`,
    ...(unicode ? [`#define UNICODE`, `#define _UNICODE`] : []),
    `#define WIN32_LEAN_AND_MEAN`,
    `#include <windows.h>`,
    `#include <commctrl.h>`,
    ...(lang === 'cpp' ? [`#include <algorithm>`, `#include <cstdlib>`, `#include <cstring>`, `#include <string>`] : [`#include <stdio.h>`, `#include <stdlib.h>`, `#include <string.h>`, `#include <stdbool.h>`]),
    `#pragma comment(lib, "comctl32.lib")`,
    `#pragma comment(linker, "/manifestdependency:\\"type='win32' name='Microsoft.Windows.Common-Controls' version='6.0.0.0' processorArchitecture='*' publicKeyToken='6595b64144ccf1df' language='*'\\"")`,
    ``,
    ...idDefines,
    ``,
    cVm,
    ...(lang === 'cpp' ? [`static ${ir.appIdent}ViewModel g_vm;`] : []),
    `static BOOL g_syncing = FALSE;`,
    ``,
    `static void SyncControls(HWND hwnd) {`,
    `    if (g_syncing) return;`,
    `    g_syncing = TRUE;`,
    ...syncLines,
    `    ${setDlgTxt}(hwnd, IDC_INVARIANT_STATUS, ${lang === 'cpp' ? `g_vm.allInvariantsHold()` : `vm_all_invariants_hold(&g_vm)`} ? ${L}"All ${ir.invariants.length} Lean 4 invariants verified" : ${L}"Invariant violation");`,
    `    g_syncing = FALSE;`,
    `}`,
    ``,
    `static LRESULT CALLBACK WndProc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {`,
    `    switch (msg) {`,
    `    case WM_CREATE: {`,
    `        HINSTANCE hInst = ((LPCREATESTRUCT)lParam)->hInstance;`,
    ...createLines,
    `        ${cw}(0, ${L}"STATIC", ${L}"", WS_CHILD | WS_VISIBLE, 16, ${y + 8}, 360, 22, hwnd, (HMENU)IDC_INVARIANT_STATUS, hInst, NULL);`,
    `        SyncControls(hwnd);`,
    `        return 0;`,
    `    }`,
    `    case WM_COMMAND:`,
    `        if (g_syncing) return 0;`,
    `        switch (LOWORD(wParam)) {`,
    ...cmdCases,
    `        }`,
    `        return 0;`,
    ...(hscrollLines.length ? [`    case WM_HSCROLL:`, `        if (g_syncing) return 0;`, ...hscrollLines, `        return 0;`] : []),
    `    case WM_DESTROY:`,
    `        PostQuitMessage(0);`,
    `        return 0;`,
    `    }`,
    `    return ${defWndProc}(hwnd, msg, wParam, lParam);`,
    `}`,
    ``,
    `${entrySig} {`,
    `    (void)hPrev; (void)cmdLine;`,
    `    INITCOMMONCONTROLSEX icc = { sizeof(icc), ICC_STANDARD_CLASSES | ICC_BAR_CLASSES };`,
    `    InitCommonControlsEx(&icc);`,
    `    ${wndClassType} wc = { sizeof(wc) };`,
    `    wc.lpfnWndProc = WndProc;`,
    `    wc.hInstance = hInst;`,
    `    wc.hCursor = LoadCursor(NULL, IDC_ARROW);`,
    `    wc.hbrBackground = (HBRUSH)(COLOR_WINDOW + 1);`,
    `    wc.lpszClassName = ${L}"${ir.appIdent}Win32Class";`,
    `    ${regClass}(&wc);`,
    `    HWND hwnd = ${cw}(0, wc.lpszClassName, ${L}${quotedCString(ir.title)}, WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT, 440, ${Math.max(380, y + 96)}, NULL, NULL, hInst, NULL);`,
    `    ShowWindow(hwnd, nCmdShow);`,
    `    UpdateWindow(hwnd);`,
    `    MSG msg;`,
    `    while (${getMsg}(&msg, NULL, 0, 0) > 0) {`,
    `        TranslateMessage(&msg);`,
    `        ${dispMsg}(&msg);`,
    `    }`,
    `    return (int)msg.wParam;`,
    `}`
  ].join('\n');

  return { ir, lang, unicode, source };
}

export function generateWin32Project(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
  const b = generateWin32Bundle(graph, options);
  const ext = b.lang === 'c' ? 'c' : 'cpp';
  const ehFlag = b.lang === 'cpp' ? ' /EHsc' : '';
  const uniFlags = b.unicode ? ' /DUNICODE /D_UNICODE' : '';
  return {
    [`main.${ext}`]: b.source,
    'CMakeLists.txt': [
      `cmake_minimum_required(VERSION 3.20)`,
      `project(${b.ir.appIdent}Win32 LANGUAGES ${b.lang === 'c' ? 'C' : 'CXX'})`,
      ...(b.lang === 'cpp' ? [`set(CMAKE_CXX_STANDARD 17)`] : [`set(CMAKE_C_STANDARD 11)`]),
      `add_executable(${b.ir.appIdent} WIN32 main.${ext})`,
      `target_link_libraries(${b.ir.appIdent} PRIVATE user32 gdi32 comctl32)`
    ].join('\n'),
    'build.bat': `@echo off\ncl /W4${ehFlag}${uniFlags} main.${ext} user32.lib gdi32.lib comctl32.lib /Fe:${b.ir.appIdent}.exe\n`,
    [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
    'README.md': `# ${b.ir.title} (Pure Win32 API)\n\nCompile with MSVC (\`build.bat\`), MinGW, or CMake.\n`
  };
}

export const win32CodegenPlugin: CodegenPlugin = {
  id: 'win32',
  label: 'Win32 API (Pure C / C++)',
  shortLabel: 'Win32',
  icon: '▤',
  category: 'native',
  platformSummary: 'Windows Native · Pure Win32 API · Zero Dependencies',
  aliases: ['win32_api'],
  language: 'cpp',
  fileExtension: '.cpp',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'language',
      label: 'Language',
      defaultValue: 'cpp',
      choices: [
        { value: 'cpp', label: 'C++17 (Win32)' },
        { value: 'c', label: 'Pure C11 (Win32)' }
      ]
    },
    {
      key: 'unicode',
      label: 'Character Set',
      defaultValue: 'true',
      choices: [
        { value: 'true', label: 'Unicode (UTF-16 W)' },
        { value: 'false', label: 'ANSI (A)' }
      ]
    }
  ],
  getFileName(graph, options) {
    const app = sanitizeIdent(graph.title || 'App', 'App');
    return `${app}_win32.${options?.language === 'c' ? 'c' : 'cpp'}`;
  },
  highlightLine: highlightCppLine,
  generateSingle: (g, o) => generateWin32Bundle(g, o).source,
  generateProject: generateWin32Project,
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-win32`, generateWin32Project(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    const out = generateWin32Project(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateWin32Bundle(s.graph, options);
      out[`screens/${b.ir.appSnake}.${b.lang === 'c' ? 'c' : 'cpp'}`] = b.source;
    }
    return out;
  }
};

/* =========================================================================
 * 2. MFC (Microsoft Foundation Classes C++ · CDialogEx / SDI + .rc)
 * ========================================================================= */

export function generateMfcBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const uiStyle = options?.uiStyle === 'sdi_docview' ? 'sdi_docview' : 'dialog';
  const cppStd = options?.cppStd === 'c++20' ? 'c++20' : 'c++17';
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');

  const resDefines = [`#define IDD_${ir.appSnake.toUpperCase()}_DIALOG 102`, `#define IDC_INVARIANT_LBL 1000`];
  const rcControls: string[] = [];
  const msgMap: string[] = [];
  const handlerDecls: string[] = [];
  const handlers: string[] = [];
  const initLines: string[] = [];
  const syncLines: string[] = [];

  let dluY = 12;
  flatViews.forEach((v, idx) => {
    const id = 1010 + idx;
    const macro = `IDC_${v.snake.toUpperCase()}_${idx}`;
    resDefines.push(`#define ${macro} ${id}`);
    if (v.viewKind === 'button') {
      rcControls.push(`    PUSHBUTTON      ${quotedCString(v.label)},${macro},12,${dluY},160,16`);
      if (v.boundAction) {
        const fn = `OnBtn_${v.boundAction.pascal}_${idx}`;
        msgMap.push(`    ON_BN_CLICKED(${macro}, &C${ir.appIdent}Dlg::${fn})`);
        handlerDecls.push(`    afx_msg void ${fn}();`);
        handlers.push(
          `void C${ir.appIdent}Dlg::${fn}() {`,
          `    m_vm.${v.boundAction.camel}();`,
          `    SyncViewModelToControls();`,
          `}`
        );
      }
      dluY += 22;
    } else if (v.viewKind === 'input') {
      rcControls.push(
        `    LTEXT           ${quotedCString(v.label)},IDC_STATIC,12,${dluY},160,10`,
        `    EDITTEXT        ${macro},12,${dluY + 11},160,14,ES_AUTOHSCROLL`
      );
      if (v.boundState) {
        const st = v.boundState;
        const fn = `OnEdit_${st.pascal}_${idx}`;
        msgMap.push(`    ON_EN_CHANGE(${macro}, &C${ir.appIdent}Dlg::${fn})`);
        handlerDecls.push(`    afx_msg void ${fn}();`);
        if (st.leanType === 'Nat' || st.leanType === 'Int') {
          syncLines.push(`    SetDlgItemInt(${macro}, static_cast<UINT>(m_vm.${st.snake}), ${st.leanType === 'Int' ? 'TRUE' : 'FALSE'});`);
          handlers.push(
            `void C${ir.appIdent}Dlg::${fn}() {`,
            `    if (m_syncing) return;`,
            `    BOOL ok = FALSE; int val = static_cast<int>(GetDlgItemInt(${macro}, &ok, TRUE));`,
            `    if (ok) { m_vm.${st.snake} = ${st.leanType === 'Nat' ? 'std::max(0, val)' : 'val'}; SyncViewModelToControls(); }`,
            `}`
          );
        } else if (st.leanType === 'Bool') {
          syncLines.push(`    SetDlgItemText(${macro}, m_vm.${st.snake} ? _T("true") : _T("false"));`);
          handlers.push(
            `void C${ir.appIdent}Dlg::${fn}() {`,
            `    if (m_syncing) return;`,
            `    CString txt; GetDlgItemText(${macro}, txt);`,
            `    m_vm.${st.snake} = (txt.CompareNoCase(_T("true")) == 0 || txt == _T("1")); SyncViewModelToControls();`,
            `}`
          );
        } else {
          syncLines.push(`    SetDlgItemText(${macro}, CString(m_vm.${st.snake}.c_str()));`);
          handlers.push(
            `void C${ir.appIdent}Dlg::${fn}() {`,
            `    if (m_syncing) return;`,
            `    CString txt; GetDlgItemText(${macro}, txt);`,
            `    m_vm.${st.snake} = std::string(CT2A(txt)); SyncViewModelToControls();`,
            `}`
          );
        }
      }
      dluY += 30;
    } else if (v.viewKind === 'toggle') {
      rcControls.push(`    CONTROL         ${quotedCString(v.label)},${macro},"Button",BS_AUTOCHECKBOX | WS_TABSTOP,12,${dluY},160,12`);
      if (v.boundState && v.boundState.leanType === 'Bool') {
        const st = v.boundState;
        const fn = `OnToggle_${st.pascal}_${idx}`;
        msgMap.push(`    ON_BN_CLICKED(${macro}, &C${ir.appIdent}Dlg::${fn})`);
        handlerDecls.push(`    afx_msg void ${fn}();`);
        syncLines.push(`    CheckDlgButton(${macro}, m_vm.${st.snake} ? BST_CHECKED : BST_UNCHECKED);`);
        handlers.push(
          `void C${ir.appIdent}Dlg::${fn}() {`,
          `    if (m_syncing) return;`,
          `    m_vm.${st.snake} = (IsDlgButtonChecked(${macro}) == BST_CHECKED);`,
          `    SyncViewModelToControls();`,
          `}`
        );
      }
      dluY += 18;
    } else if (v.viewKind === 'select' || v.viewKind === 'chip_group') {
      rcControls.push(`    COMBOBOX        ${macro},12,${dluY},160,60,CBS_DROPDOWNLIST | WS_VSCROLL | WS_TABSTOP`);
      const opts = v.options.length ? v.options : ['Default'];
      initLines.push(
        `    if (auto* cb = static_cast<CComboBox*>(GetDlgItem(${macro}))) { ${opts.map((o) => `cb->AddString(_T(${quotedCString(o)}));`).join(' ')} cb->SetCurSel(0); }`
      );
      if (v.boundState) {
        const st = v.boundState;
        const fn = `OnSel_${st.pascal}_${idx}`;
        msgMap.push(`    ON_CBN_SELCHANGE(${macro}, &C${ir.appIdent}Dlg::${fn})`);
        handlerDecls.push(`    afx_msg void ${fn}();`);
        handlers.push(
          `void C${ir.appIdent}Dlg::${fn}() {`,
          `    if (m_syncing) return;`,
          `    if (auto* cb = static_cast<CComboBox*>(GetDlgItem(${macro}))) { int sel = cb->GetCurSel(); if (sel >= 0) { ${st.leanType === 'String' ? `CString s; cb->GetLBText(sel, s); m_vm.${st.snake} = CT2A(s);` : `m_vm.${st.snake} = sel;`} SyncViewModelToControls(); } }`,
          `}`
        );
      }
      dluY += 20;
    } else if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') {
      rcControls.push(`    EDITTEXT        ${macro},12,${dluY},180,44,ES_MULTILINE | ES_AUTOVSCROLL | WS_VSCROLL`);
      initLines.push(`    SetDlgItemText(${macro}, _T(${quotedCString(v.code || v.label)}));`);
      dluY += 50;
    } else if (v.viewKind === 'table' || v.viewKind === 'list') {
      rcControls.push(`    CONTROL         ${quotedCString(v.label)},${macro},"SysListView32",LVS_REPORT | WS_BORDER | WS_TABSTOP,12,${dluY},180,54`);
      dluY += 60;
    } else if (v.viewKind === 'tree_view') {
      rcControls.push(`    CONTROL         ${quotedCString(v.label)},${macro},"SysTreeView32",TVS_HASLINES | TVS_HASBUTTONS | WS_BORDER,12,${dluY},180,54`);
      dluY += 60;
    } else if (v.viewKind === 'date_picker') {
      rcControls.push(`    CONTROL         "",${macro},"SysDateTimePick32",DTS_RIGHTALIGN | WS_TABSTOP,12,${dluY},120,14`);
      dluY += 20;
    } else if (v.viewKind === 'progress') {
      rcControls.push(`    CONTROL         "",${macro},"msctls_progress32",WS_BORDER,12,${dluY},160,12`);
      const boundNode = v.boundComputed ?? v.boundState;
      const isNum = boundNode && (boundNode.leanType === 'Nat' || boundNode.leanType === 'Int');
      const bound = isNum ? (v.boundComputed ? `m_vm.${v.boundComputed.camel}()` : `m_vm.${v.boundState!.snake}`) : `m_vm.progressPercent()`;
      initLines.push(`    SendDlgItemMessage(${macro}, PBM_SETRANGE32, ${v.min}, ${v.max});`);
      syncLines.push(`    SendDlgItemMessage(${macro}, PBM_SETPOS, static_cast<WPARAM>(${bound}), 0);`);
      dluY += 18;
    } else if (v.viewKind === 'tabs') {
      rcControls.push(`    CONTROL         "",${macro},"SysTabControl32",0x0,12,${dluY},180,22`);
      dluY += 28;
    } else {
      rcControls.push(`    LTEXT           ${quotedCString(v.label)},${macro},12,${dluY},180,12`);
      const bound = v.boundComputed ? `m_vm.${v.boundComputed.camel}()` : v.boundState ? `m_vm.${v.boundState.snake}` : null;
      if (bound) {
        syncLines.push(`    { std::string s = std::string(${quotedCString(v.label + ' ')}) + leanToStdString(${bound}); SetDlgItemText(${macro}, CString(s.c_str())); }`);
      }
      dluY += 16;
    }
  });
  rcControls.push(`    LTEXT           "Lean 4 invariants verified",IDC_INVARIANT_LBL,12,${dluY + 6},200,12`);

  const resourceH = [`#pragma once`, ...resDefines].join('\n');
  const resourceRc = [
    `#include "resource.h"`,
    `#include <afxres.h>`,
    ``,
    `IDD_${ir.appSnake.toUpperCase()}_DIALOG DIALOGEX 0, 0, 240, ${Math.max(180, dluY + 34)}`,
    `STYLE DS_SETFONT | DS_MODALFRAME | WS_POPUP | WS_CAPTION | WS_SYSMENU`,
    `CAPTION ${quotedCString(ir.title)}`,
    `FONT 9, "Segoe UI"`,
    `BEGIN`,
    ...rcControls,
    `END`
  ].join('\n');

  const header = [
    `// Auto-generated by LeanUI MFC C++ CodeGen (${cppStd} · ${uiStyle === 'sdi_docview' ? 'SDI Doc/View' : 'CDialogEx'})`,
    `#pragma once`,
    `#include <afxwin.h>`,
    `#include <afxdialogex.h>`,
    `#include <atlconv.h>`,
    `#include <algorithm>`,
    `#include <cstdlib>`,
    `#include <string>`,
    `#include "resource.h"`,
    ``,
    emitCppViewModelStruct(ir),
    ``,
    `class C${ir.appIdent}Dlg : public CDialogEx {`,
    `public:`,
    `    explicit C${ir.appIdent}Dlg(CWnd* pParent = nullptr);`,
    `    enum { IDD = IDD_${ir.appSnake.toUpperCase()}_DIALOG };`,
    `protected:`,
    `    virtual BOOL OnInitDialog() override;`,
    `    void SyncViewModelToControls();`,
    ...handlerDecls,
    `    DECLARE_MESSAGE_MAP()`,
    `private:`,
    `    ${ir.appIdent}ViewModel m_vm;`,
    `    bool m_syncing = false;`,
    `};`,
    ...(uiStyle === 'sdi_docview'
      ? [
          ``,
          `class C${ir.appIdent}MainFrame : public CFrameWnd {`,
          `public:`,
          `    C${ir.appIdent}MainFrame() { Create(nullptr, _T(${quotedCString(ir.title)})); }`,
          `};`
        ]
      : [])
  ].join('\n');

  const source = [
    `#include "${ir.appIdent}Dlg.h"`,
    ``,
    `C${ir.appIdent}Dlg::C${ir.appIdent}Dlg(CWnd* pParent)`,
    `    : CDialogEx(IDD_${ir.appSnake.toUpperCase()}_DIALOG, pParent) {}`,
    ``,
    `BEGIN_MESSAGE_MAP(C${ir.appIdent}Dlg, CDialogEx)`,
    ...msgMap,
    `END_MESSAGE_MAP()`,
    ``,
    `BOOL C${ir.appIdent}Dlg::OnInitDialog() {`,
    `    CDialogEx::OnInitDialog();`,
    ...initLines,
    `    SyncViewModelToControls();`,
    `    return TRUE;`,
    `}`,
    ``,
    `void C${ir.appIdent}Dlg::SyncViewModelToControls() {`,
    `    if (m_syncing) return;`,
    `    m_syncing = true;`,
    ...syncLines,
    `    SetDlgItemText(IDC_INVARIANT_LBL, m_vm.allInvariantsHold() ? _T("All ${ir.invariants.length} Lean 4 invariants verified") : _T("Invariant violation"));`,
    `    m_syncing = false;`,
    `}`,
    ``,
    ...handlers,
    ``,
    `class C${ir.appIdent}App : public CWinApp {`,
    `public:`,
    `    BOOL InitInstance() override {`,
    `        CWinApp::InitInstance();`,
    `        C${ir.appIdent}Dlg dlg;`,
    `        m_pMainWnd = &dlg;`,
    `        dlg.DoModal();`,
    `        return FALSE;`,
    `    }`,
    `};`,
    `C${ir.appIdent}App theApp;`
  ].join('\n');

  const combined = `// === ${ir.appIdent}Dlg.h ===\n${header}\n\n// === ${ir.appIdent}Dlg.cpp ===\n${source}\n\n// === ${ir.appIdent}.rc ===\n${resourceRc}`;
  return { ir, cppStd, header, source, resourceH, resourceRc, combined };
}

export function generateMfcProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
  const b = generateMfcBundle(graph, options);
  return {
    'resource.h': b.resourceH,
    [`${b.ir.appIdent}.rc`]: b.resourceRc,
    [`${b.ir.appIdent}Dlg.h`]: b.header,
    [`${b.ir.appIdent}Dlg.cpp`]: b.source,
    'CMakeLists.txt': [
      `cmake_minimum_required(VERSION 3.20)`,
      `project(${b.ir.appIdent}MFC LANGUAGES CXX)`,
      `set(CMAKE_CXX_STANDARD ${b.cppStd === 'c++20' ? '20' : '17'})`,
      `set(CMAKE_MFC_FLAG 2)`,
      `add_definitions(-D_AFXDLL -DUNICODE -D_UNICODE)`,
      `add_executable(${b.ir.appIdent} WIN32 ${b.ir.appIdent}Dlg.cpp ${b.ir.appIdent}.rc)`
    ].join('\n'),
    [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
    'README.md': `# ${b.ir.title} (MFC C++ · Microsoft Foundation Classes)\n\nBuild on Windows with Visual Studio (Desktop Development with C++ + MFC component) via CMake.\n`
  };
}

export const mfcCodegenPlugin: CodegenPlugin = {
  id: 'mfc',
  label: 'MFC (Microsoft Foundation Classes C++)',
  shortLabel: 'MFC C++',
  icon: '⚙',
  category: 'native',
  platformSummary: 'Windows Native · MFC C++17/20 · CDialogEx + .rc',
  language: 'cpp',
  fileExtension: '.cpp',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'artifact',
      label: 'Artifact',
      defaultValue: 'source',
      choices: [
        { value: 'source', label: 'Dialog Source (.cpp)' },
        { value: 'header', label: 'Dialog Header (.h)' },
        { value: 'resource_rc', label: 'Resource Script (.rc)' },
        { value: 'all', label: 'All Combined' }
      ]
    },
    {
      key: 'uiStyle',
      label: 'MFC Architecture',
      defaultValue: 'dialog',
      choices: [
        { value: 'dialog', label: 'CDialogEx App' },
        { value: 'sdi_docview', label: 'SDI Doc/View' }
      ]
    },
    {
      key: 'cppStd',
      label: 'C++ Standard',
      defaultValue: 'c++17',
      choices: [
        { value: 'c++17', label: 'C++17' },
        { value: 'c++20', label: 'C++20' }
      ]
    }
  ],
  getFileName(graph, options) {
    const app = sanitizeIdent(graph.title || 'App', 'App');
    if (options?.artifact === 'header') return `${app}Dlg.h`;
    if (options?.artifact === 'resource_rc') return `${app}.rc`;
    if (options?.artifact === 'all') return `${app}.MFC.cpp`;
    return `${app}Dlg.cpp`;
  },
  highlightLine: highlightCppLine,
  generateSingle(graph, options) {
    const b = generateMfcBundle(graph, options);
    if (options?.artifact === 'header') return b.header;
    if (options?.artifact === 'resource_rc') return b.resourceRc;
    if (options?.artifact === 'all') return b.combined;
    return b.source;
  },
  generateProject: generateMfcProject,
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-mfc`, generateMfcProject(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    const out = generateMfcProject(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateMfcBundle(s.graph, options);
      out[`Pages/${b.ir.appIdent}Dlg.h`] = b.header;
      out[`Pages/${b.ir.appIdent}Dlg.cpp`] = b.source;
    }
    return out;
  }
};

/* =========================================================================
 * 3. QT 6 (Cross-Platform C++20 · QML & Qt Widgets)
 * ========================================================================= */

export function generateQtBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const mode = options?.mode === 'widgets' ? 'widgets' : 'qml';
  const qtVersion = String(options?.qtVersion || '6.8');
  const buildSystem = options?.buildSystem === 'qmake' ? 'qmake' : 'cmake';
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');
  const firstNum = ir.computeds.find((c) => c.leanType === 'Nat' || c.leanType === 'Int') ?? ir.states.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');

  const mapQtExpr = (expr: string, hint: 'Nat' | 'Int' | 'Bool' | 'String') =>
    transpileExprToCpp(expr, ir, { selfPrefix: 'm_', hint })
      .replace(/(?<![A-Za-z0-9_])m_([a-z0-9_]+)/g, (full, sn) => {
        const st = ir.states.find((x) => x.snake === sn);
        return st ? `m_${st.camel}` : full;
      })
      .replace(/std::string\s*\(([^)]*)\)/g, 'QStringLiteral($1)');

  const vmHeader = [
    `// Auto-generated by LeanUI Qt ${qtVersion} CodeGen (${mode === 'qml' ? 'Qt Quick QML' : 'Qt Widgets'})`,
    `#pragma once`,
    `#include <QObject>`,
    `#include <QString>`,
    `#include <algorithm>`,
    `#include <cstdlib>`,
    `#include <string>`,
    ``,
    `class ${ir.appIdent}ViewModel : public QObject {`,
    `    Q_OBJECT`,
    ...ir.states.map((s) => {
      const qtType = s.leanType === 'Bool' ? 'bool' : s.leanType === 'String' ? 'QString' : 'int';
      return `    Q_PROPERTY(${qtType} ${s.camel} READ ${s.camel} WRITE set${s.pascal} NOTIFY stateChanged)`;
    }),
    ...ir.computeds.map((c) => {
      const qtType = c.leanType === 'Bool' ? 'bool' : c.leanType === 'String' ? 'QString' : 'int';
      return `    Q_PROPERTY(${qtType} ${c.camel} READ ${c.camel} NOTIFY stateChanged)`;
    }),
    `    Q_PROPERTY(double progressRatio READ progressRatio NOTIFY stateChanged)`,
    `    Q_PROPERTY(QString selectedOption READ selectedOption WRITE setSelectedOption NOTIFY stateChanged)`,
    `    Q_PROPERTY(QString draftText READ draftText WRITE setDraftText NOTIFY stateChanged)`,
    `    Q_PROPERTY(bool allInvariantsHold READ allInvariantsHold NOTIFY stateChanged)`,
    `    Q_PROPERTY(QString invariantSummary READ invariantSummary NOTIFY stateChanged)`,
    `public:`,
    `    explicit ${ir.appIdent}ViewModel(QObject* parent = nullptr) : QObject(parent) {}`,
    ``,
    ...ir.states.flatMap((s) => {
      const qtType = s.leanType === 'Bool' ? 'bool' : s.leanType === 'String' ? 'QString' : 'int';
      return [
        `    ${qtType} ${s.camel}() const { return m_${s.camel}; }`,
        `    void set${s.pascal}(${s.leanType === 'String' ? 'const QString&' : qtType} v) {`,
        `        const auto next = ${s.leanType === 'Nat' ? 'std::max(0, v)' : 'v'};`,
        `        if (m_${s.camel} == next) return;`,
        `        m_${s.camel} = next;`,
        `        emit stateChanged();`,
        `    }`
      ];
    }),
    `    QString selectedOption() const { return m_selectedOption; }`,
    `    void setSelectedOption(const QString& v) { if (m_selectedOption != v) { m_selectedOption = v; emit stateChanged(); } }`,
    `    QString draftText() const { return m_draftText; }`,
    `    void setDraftText(const QString& v) { if (m_draftText != v) { m_draftText = v; emit stateChanged(); } }`,
    ``,
    ...ir.computeds.map((c) => {
      const qtType = c.leanType === 'Bool' ? 'bool' : c.leanType === 'String' ? 'QString' : 'int';
      return `    ${qtType} ${c.camel}() const { return ${mapQtExpr(c.expr, c.leanType)}; }`;
    }),
    ``,
    ...ir.actions.flatMap((a) => [
      `    Q_INVOKABLE void ${a.camel}() {`,
      ...(a.guardExpr ? [`        if (!(${mapQtExpr(a.guardExpr, 'Bool')})) return;`] : []),
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => {
          const rhs = mapQtExpr(x.expr, x.targetField!.leanType);
          return `        m_${x.targetField!.camel} = ${x.targetField!.leanType === 'Nat' ? `std::max(0, ${rhs})` : rhs};`;
        }),
      `        emit stateChanged();`,
      `    }`
    ]),
    ``,
    `    bool allInvariantsHold() const {`,
    ...ir.invariants.map((inv) => `        if (!(${mapQtExpr(inv.expr, 'Bool')})) return false;`),
    `        return true;`,
    `    }`,
    `    double progressRatio() const { return ${firstNum ? `std::clamp(static_cast<double>(${ir.computeds.some((c) => c.id === firstNum.id) ? `${firstNum.camel}()` : `m_${firstNum.camel}`}) / 100.0, 0.0, 1.0)` : 'allInvariantsHold() ? 1.0 : 0.0'}; }`,
    `    QString invariantSummary() const { return allInvariantsHold() ? QStringLiteral("All ${ir.invariants.length} Lean 4 invariants verified") : QStringLiteral("Invariant violation"); }`,
    `signals:`,
    `    void stateChanged();`,
    `private:`,
    ...ir.states.map((s) => {
      const qtType = s.leanType === 'Bool' ? 'bool' : s.leanType === 'String' ? 'QString' : 'int';
      const init =
        s.leanType === 'String'
          ? `QStringLiteral(${quotedCString(String(s.initValue))})`
          : s.leanType === 'Bool'
            ? s.initValue
              ? 'true'
              : 'false'
            : String(Number(s.initValue) || 0);
      return `    ${qtType} m_${s.camel} = ${init};`;
    }),
    `    QString m_selectedOption = QStringLiteral(${quotedCString(ir.allViews.find((v) => v.options.length > 0)?.options[0] || 'Default')});`,
    `    QString m_draftText;`,
    `};`
  ].join('\n');

  const qmlItems = flatViews.map((v) => {
    if (v.viewKind === 'heading') return `            Label { text: ${quotedCString(v.label)}; font.pixelSize: 20; font.bold: true }`;
    if (v.viewKind === 'button') return `            Button { text: ${quotedCString(v.label)}; Layout.fillWidth: true${v.boundAction ? `; onClicked: vm.${v.boundAction.camel}()` : `; onClicked: vm.selectedOption = ${quotedCString(v.label)}`} }`;
    if (v.viewKind === 'input' && v.boundState) {
      const st = v.boundState;
      const parse = st.leanType === 'String' ? 'text' : 'parseInt(text) || 0';
      return `            ColumnLayout { Layout.fillWidth: true; Label { text: ${quotedCString(v.label)}; opacity: 0.75 } TextField { Layout.fillWidth: true; text: String(vm.${st.camel}); onTextEdited: vm.${st.camel} = ${parse} } }`;
    }
    if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') {
      const prop = v.boundState && v.boundState.leanType === 'String' ? `vm.${v.boundState.camel}` : `vm.draftText`;
      return `            TextArea { Layout.fillWidth: true; text: ${prop}; readOnly: ${v.viewKind === 'code_block' ? 'true' : 'false'}; onTextChanged: if (!readOnly && text !== ${prop}) ${prop} = text; wrapMode: TextEdit.Wrap }`;
    }
    if ((v.viewKind === 'slider' || v.viewKind === 'rating') && v.boundState) {
      return `            Slider { Layout.fillWidth: true; from: ${v.min}; to: ${v.viewKind === 'rating' ? v.maxRating : v.max}; value: vm.${v.boundState.camel}; onMoved: vm.${v.boundState.camel} = Math.round(value) }`;
    }
    if (v.viewKind === 'toggle' && v.boundState) {
      return `            CheckBox { text: ${quotedCString(v.label)}; checked: vm.${v.boundState.camel}; onToggled: vm.${v.boundState.camel} = checked }`;
    }
    if (v.viewKind === 'select' || v.viewKind === 'chip_group') {
      const opts = v.options.length ? v.options : ['Default'];
      const onAct = v.boundState
        ? v.boundState.leanType === 'String'
          ? `onActivated: vm.${v.boundState.camel} = currentText`
          : `onActivated: vm.${v.boundState.camel} = currentIndex`
        : `onActivated: vm.selectedOption = currentText`;
      return `            ComboBox { Layout.fillWidth: true; model: [${opts.map(quotedCString).join(', ')}]; ${onAct} }`;
    }
    if (v.viewKind === 'progress') {
      const prop = v.boundComputed?.camel || v.boundState?.camel;
      const valExpr = prop ? `Math.min(1.0, Math.max(0.0, vm.${prop} / ${Math.max(1, v.max)}.0))` : `vm.progressRatio`;
      return `            ProgressBar { Layout.fillWidth: true; value: ${valExpr} }`;
    }
    if (v.viewKind === 'tabs') return `            TabBar { Layout.fillWidth: true; ${v.tabs.map((t) => `TabButton { text: ${quotedCString(t)}; onClicked: vm.selectedOption = ${quotedCString(t)} }`).join(' ')} }`;
    if (v.viewKind === 'list' || v.viewKind === 'table' || v.viewKind === 'tree_view') {
      return `            ListView { Layout.fillWidth: true; implicitHeight: 110; model: [${(v.viewKind === 'table' ? v.columns : v.items).map(quotedCString).join(', ')}]; delegate: ItemDelegate { text: modelData } }`;
    }
    if (v.viewKind === 'chart' || v.viewKind === 'canvas_2d' || v.viewKind === 'viewport_3d' || v.viewKind === 'physics_world' || v.viewKind === 'ui_shader_surface' || v.viewKind === 'dynsys_scope_view') {
      return `            Canvas { Layout.fillWidth: true; implicitHeight: 120; onPaint: { var ctx = getContext("2d"); ctx.fillStyle = "#18181b"; ctx.fillRect(0, 0, width, height); } }`;
    }
    if (v.viewKind === 'card' || v.viewKind === 'stat' || v.viewKind === 'alert') {
      const prop = v.boundComputed?.camel || v.boundState?.camel;
      return `            GroupBox { title: ${quotedCString(v.label)}; Layout.fillWidth: true; Label { text: ${prop ? `String(vm.${prop})` : quotedCString(v.rawKind)} } }`;
    }
    const prop = v.boundComputed?.camel || v.boundState?.camel;
    return `            Label { text: ${prop ? `${quotedCString(v.label + ' ')} + vm.${prop}` : quotedCString(v.label)}; font.bold: ${prop ? 'true' : 'false'} }`;
  });

  const qml = [
    `// Auto-generated by LeanUI Qt ${qtVersion} Quick QML CodeGen`,
    `import QtQuick`,
    `import QtQuick.Controls`,
    `import QtQuick.Layouts`,
    ``,
    `ApplicationWindow {`,
    `    width: 480`,
    `    height: 540`,
    `    visible: true`,
    `    title: ${quotedCString(ir.title)}`,
    ``,
    `    ScrollView {`,
    `        anchors.fill: parent`,
    `        padding: 20`,
    `        ColumnLayout {`,
    `            width: parent.width`,
    `            spacing: 10`,
    ...qmlItems,
    `            Frame { Layout.fillWidth: true; Label { text: vm.invariantSummary; font.pixelSize: 12 } }`,
    `        }`,
    `    }`,
    `}`
  ].join('\n');

  const qtWidgetLines = flatViews.flatMap((v, idx) => {
    if (v.viewKind === 'button') {
      return [`    { auto* b = new QPushButton(${quotedCString(v.label)});${v.boundAction ? ` QObject::connect(b, &QPushButton::clicked, [&]{ vm.${v.boundAction.camel}(); });` : ''} layout->addWidget(b); }`];
    }
    if (v.viewKind === 'input' && v.boundState) {
      const st = v.boundState;
      const setExpr = st.leanType === 'String' ? `vm.set${st.pascal}(t)` : `vm.set${st.pascal}(t.toInt())`;
      const readExpr = st.leanType === 'String' ? `vm.${st.camel}()` : `QString::number(vm.${st.camel}())`;
      return [
        `    { auto* ed = new QLineEdit(${readExpr}); ed->setPlaceholderText(${quotedCString(v.label)}); QObject::connect(ed, &QLineEdit::textEdited, [&](const QString& t){ ${setExpr}; }); QObject::connect(&vm, &${ir.appIdent}ViewModel::stateChanged, [ed, &vm]{ if (!ed->hasFocus()) ed->setText(${readExpr}); }); layout->addWidget(ed); }`
      ];
    }
    if (v.viewKind === 'toggle') {
      const st = v.boundState && v.boundState.leanType === 'Bool' ? v.boundState : null;
      return [
        `    { auto* cb = new QCheckBox(${quotedCString(v.label)});${st ? ` cb->setChecked(vm.${st.camel}()); QObject::connect(cb, &QCheckBox::toggled, [&](bool chk){ vm.set${st.pascal}(chk); }); QObject::connect(&vm, &${ir.appIdent}ViewModel::stateChanged, [cb, &vm]{ cb->setChecked(vm.${st.camel}()); });` : ''} layout->addWidget(cb); }`
      ];
    }
    if (v.viewKind === 'slider' || v.viewKind === 'rating') {
      const st = v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int') ? v.boundState : null;
      return [
        `    { auto* sl = new QSlider(Qt::Horizontal); sl->setRange(${v.min}, ${v.viewKind === 'rating' ? v.maxRating : v.max});${st ? ` sl->setValue(vm.${st.camel}()); QObject::connect(sl, &QSlider::valueChanged, [&](int val){ vm.set${st.pascal}(val); });` : ''} layout->addWidget(sl); }`
      ];
    }
    if (v.viewKind === 'progress') {
      const prop = v.boundComputed?.camel || v.boundState?.camel;
      return [
        `    { auto* pb = new QProgressBar(); pb->setRange(${v.min}, ${v.max}); pb->setValue(${prop ? `vm.${prop}()` : `static_cast<int>(vm.progressRatio() * 100.0)`}); QObject::connect(&vm, &${ir.appIdent}ViewModel::stateChanged, [pb, &vm]{ pb->setValue(${prop ? `vm.${prop}()` : `static_cast<int>(vm.progressRatio() * 100.0)`}); }); layout->addWidget(pb); }`
      ];
    }
    if (v.viewKind === 'select' || v.viewKind === 'chip_group') {
      const opts = v.options.length ? v.options : ['Default'];
      return [
        `    { auto* cb = new QComboBox(); ${opts.map((o) => `cb->addItem(${quotedCString(o)});`).join(' ')} QObject::connect(cb, &QComboBox::currentTextChanged, [&](const QString& t){ vm.setSelectedOption(t); }); layout->addWidget(cb); }`
      ];
    }
    const prop = v.boundComputed?.camel || v.boundState?.camel;
    if (prop) {
      const isStr = (v.boundComputed?.leanType ?? v.boundState?.leanType) === 'String';
      const fmt = isStr ? `QStringLiteral(${quotedCString(v.label + ' ')}) + vm.${prop}()` : `QStringLiteral(${quotedCString(v.label + ' ')}) + QString::number(vm.${prop}())`;
      return [
        `    { auto* lbl_${idx} = new QLabel(${fmt}); QObject::connect(&vm, &${ir.appIdent}ViewModel::stateChanged, [lbl_${idx}, &vm]{ lbl_${idx}->setText(${fmt}); }); layout->addWidget(lbl_${idx}); }`
      ];
    }
    return [`    layout->addWidget(new QLabel(${quotedCString(v.label)}));`];
  });

  const mainCpp =
    mode === 'qml'
      ? [
          `#include <QGuiApplication>`,
          `#include <QQmlApplicationEngine>`,
          `#include <QQmlContext>`,
          `#include "${ir.appIdent}ViewModel.h"`,
          ``,
          `int main(int argc, char* argv[]) {`,
          `    QGuiApplication app(argc, argv);`,
          `    ${ir.appIdent}ViewModel vm;`,
          `    QQmlApplicationEngine engine;`,
          `    engine.rootContext()->setContextProperty("vm", &vm);`,
          `    engine.load(QUrl(QStringLiteral("qrc:/Main.qml")));`,
          `    return app.exec();`,
          `}`
        ].join('\n')
      : [
          `#include <QApplication>`,
          `#include <QMainWindow>`,
          `#include <QVBoxLayout>`,
          `#include <QLabel>`,
          `#include <QPushButton>`,
          `#include <QLineEdit>`,
          `#include <QCheckBox>`,
          `#include <QSlider>`,
          `#include <QProgressBar>`,
          `#include <QComboBox>`,
          `#include "${ir.appIdent}ViewModel.h"`,
          ``,
          `int main(int argc, char* argv[]) {`,
          `    QApplication app(argc, argv);`,
          `    ${ir.appIdent}ViewModel vm;`,
          `    QMainWindow win;`,
          `    win.setWindowTitle(QStringLiteral(${quotedCString(ir.title)}));`,
          `    auto* central = new QWidget(&win);`,
          `    auto* layout = new QVBoxLayout(central);`,
          ...qtWidgetLines,
          `    auto* inv = new QLabel(vm.invariantSummary());`,
          `    QObject::connect(&vm, &${ir.appIdent}ViewModel::stateChanged, [inv, &vm]{ inv->setText(vm.invariantSummary()); });`,
          `    layout->addWidget(inv);`,
          `    win.setCentralWidget(central);`,
          `    win.resize(460, 520);`,
          `    win.show();`,
          `    return app.exec();`,
          `}`
        ].join('\n');

  const combined = `// === Main.qml ===\n${qml}\n\n// === ${ir.appIdent}ViewModel.h ===\n${vmHeader}\n\n// === main.cpp ===\n${mainCpp}`;
  return { ir, mode, qtVersion, buildSystem, qml, vmHeader, mainCpp, combined };
}

export function generateQtProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
  const b = generateQtBundle(graph, options);
  const files: Record<string, string> = {
    [`${b.ir.appIdent}ViewModel.h`]: b.vmHeader,
    'main.cpp': b.mainCpp,
    [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
    'README.md': `# ${b.ir.title} (Qt ${b.qtVersion} · ${b.mode === 'qml' ? 'Qt Quick QML' : 'Qt Widgets'})\n\nBuild with CMake:\n\`\`\`bash\ncmake -B build && cmake --build build\n\`\`\`\n`
  };
  if (b.mode === 'qml') {
    files['Main.qml'] = b.qml;
    files['resources.qrc'] = [
      `<RCC>`,
      `    <qresource prefix="/">`,
      `        <file>Main.qml</file>`,
      `    </qresource>`,
      `</RCC>`
    ].join('\n');
  }
  if (b.buildSystem === 'qmake') {
    files[`${b.ir.appIdent}.pro`] = [
      `QT += ${b.mode === 'qml' ? 'quick quickcontrols2' : 'widgets'}`,
      `CONFIG += c++20`,
      `SOURCES += main.cpp`,
      `HEADERS += ${b.ir.appIdent}ViewModel.h`,
      ...(b.mode === 'qml' ? [`RESOURCES += resources.qrc`] : [])
    ].join('\n') + '\n';
  } else {
    files['CMakeLists.txt'] = [
      `cmake_minimum_required(VERSION 3.21)`,
      `project(${b.ir.appIdent}Qt LANGUAGES CXX)`,
      `set(CMAKE_CXX_STANDARD 20)`,
      `set(CMAKE_AUTOMOC ON)`,
      ...(b.mode === 'qml' ? [`set(CMAKE_AUTORCC ON)`] : []),
      `find_package(Qt6 REQUIRED COMPONENTS ${b.mode === 'qml' ? 'Quick QuickControls2' : 'Widgets'})`,
      `qt_add_executable(${b.ir.appIdent} main.cpp ${b.ir.appIdent}ViewModel.h${b.mode === 'qml' ? ' resources.qrc' : ''})`,
      `target_link_libraries(${b.ir.appIdent} PRIVATE ${b.mode === 'qml' ? 'Qt6::Quick Qt6::QuickControls2' : 'Qt6::Widgets'})`
    ].join('\n');
  }
  return files;
}

export const qtCodegenPlugin: CodegenPlugin = {
  id: 'qt',
  label: 'Qt 6 (C++20 / QML & Widgets)',
  shortLabel: 'Qt 6',
  icon: '◈',
  category: 'native',
  platformSummary: 'Linux · Windows · macOS · Qt 6.8 QML / Widgets',
  aliases: ['qt6', 'qml'],
  language: 'qml',
  fileExtension: '.qml',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'mode',
      label: 'Qt UI Stack',
      defaultValue: 'qml',
      choices: [
        { value: 'qml', label: 'Qt Quick (QML + C++)' },
        { value: 'widgets', label: 'Qt Widgets (Pure C++)' }
      ]
    },
    {
      key: 'artifact',
      label: 'Artifact',
      defaultValue: 'qml',
      choices: [
        { value: 'qml', label: 'Main.qml / main.cpp' },
        { value: 'header', label: 'ViewModel (.h)' },
        { value: 'source', label: 'main.cpp' },
        { value: 'all', label: 'All Combined' }
      ]
    },
    {
      key: 'buildSystem',
      label: 'Build System',
      defaultValue: 'cmake',
      choices: [
        { value: 'cmake', label: 'CMake' },
        { value: 'qmake', label: 'qmake (.pro)' }
      ]
    },
    {
      key: 'qtVersion',
      label: 'Qt Version',
      defaultValue: '6.8',
      choices: [
        { value: '6.8', label: 'Qt 6.8 LTS' },
        { value: '6.5', label: 'Qt 6.5 LTS' }
      ]
    }
  ],
  getFileName(graph, options) {
    const app = sanitizeIdent(graph.title || 'App', 'App');
    if (options?.artifact === 'header') return `${app}ViewModel.h`;
    if (options?.artifact === 'source' || options?.mode === 'widgets') return `${app}_qt.cpp`;
    if (options?.artifact === 'all') return `${app}.Qt.cpp`;
    return `${app}.qml`;
  },
  highlightLine(rawLine, options) {
    return options?.mode === 'qml' && (options?.artifact === 'qml' || !options?.artifact)
      ? highlightQmlLine(rawLine)
      : highlightCppLine(rawLine);
  },
  generateSingle(graph, options) {
    const b = generateQtBundle(graph, options);
    if (options?.artifact === 'header') return b.vmHeader;
    if (options?.artifact === 'source' || (options?.mode === 'widgets' && options?.artifact !== 'all')) return b.mainCpp;
    if (options?.artifact === 'all') return b.combined;
    return b.qml;
  },
  generateProject: generateQtProject,
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-qt6`, generateQtProject(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    const out = generateQtProject(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateQtBundle(s.graph, options);
      out[`screens/${b.ir.appIdent}ViewModel.h`] = b.vmHeader;
      if (b.mode === 'qml') out[`screens/${b.ir.appIdent}.qml`] = b.qml;
    }
    return out;
  }
};

/* =========================================================================
 * 4. GTK 4 (Linux GNOME · gtkmm4 C++20 / GTK4 C + Libadwaita + UI XML / Blueprint)
 * ========================================================================= */

export function generateGtkBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const binding = options?.binding === 'gtk4_c' ? 'gtk4_c' : 'gtkmm4';
  const adwaita = String(options?.adwaita ?? 'true') !== 'false';
  const buildSystem = options?.buildSystem === 'cmake' ? 'cmake' : 'meson';
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');

  const uiXml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!-- Auto-generated by LeanUI GTK 4 CodeGen (${adwaita ? 'Libadwaita' : 'GTK 4'}) -->`,
    `<interface>`,
    `  <requires lib="gtk" version="4.0"/>`,
    `  <object class="${adwaita ? 'AdwApplicationWindow' : 'GtkApplicationWindow'}" id="main_window">`,
    `    <property name="title">${escapeXmlAttr(ir.title)}</property>`,
    `    <property name="default-width">460</property>`,
    `    <property name="default-height">540</property>`,
    `    <child>`,
    `      <object class="GtkBox" id="root_box">`,
    `        <property name="orientation">vertical</property>`,
    `        <property name="spacing">10</property>`,
    `        <property name="margin-top">18</property>`,
    `        <property name="margin-bottom">18</property>`,
    `        <property name="margin-start">18</property>`,
    `        <property name="margin-end">18</property>`,
    ...flatViews.flatMap((v, idx) => {
      const id = `ctl_${v.snake}_${idx}`;
      if (v.viewKind === 'button') return [`        <child><object class="GtkButton" id="${id}"><property name="label">${escapeXmlAttr(v.label)}</property></object></child>`];
      if (v.viewKind === 'input') return [`        <child><object class="GtkEntry" id="${id}"><property name="placeholder-text">${escapeXmlAttr(v.label)}</property></object></child>`];
      if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') return [`        <child><object class="GtkTextView" id="${id}"></object></child>`];
      if (v.viewKind === 'toggle') return [`        <child><object class="GtkCheckButton" id="${id}"><property name="label">${escapeXmlAttr(v.label)}</property></object></child>`];
      if (v.viewKind === 'slider' || v.viewKind === 'rating') return [`        <child><object class="GtkScale" id="${id}"></object></child>`];
      if (v.viewKind === 'progress') return [`        <child><object class="GtkProgressBar" id="${id}"></object></child>`];
      if (v.viewKind === 'date_picker') return [`        <child><object class="GtkCalendar" id="${id}"></object></child>`];
      if (v.viewKind === 'tabs') return [`        <child><object class="GtkNotebook" id="${id}"></object></child>`];
      if (v.viewKind === 'list' || v.viewKind === 'table' || v.viewKind === 'tree_view') return [`        <child><object class="GtkListBox" id="${id}"></object></child>`];
      if (v.viewKind === 'chart' || v.viewKind === 'canvas_2d' || v.viewKind === 'viewport_3d' || v.viewKind === 'physics_world' || v.viewKind === 'ui_shader_surface') return [`        <child><object class="GtkDrawingArea" id="${id}"><property name="content-height">120</property></object></child>`];
      return [`        <child><object class="GtkLabel" id="${id}"><property name="label">${escapeXmlAttr(v.label)}</property><property name="xalign">0</property></object></child>`];
    }),
    `        <child><object class="GtkLabel" id="invariant_status"><property name="label">All ${ir.invariants.length} Lean 4 invariants verified</property></object></child>`,
    `      </object>`,
    `    </child>`,
    `  </object>`,
    `</interface>`
  ].join('\n');

  const blueprint = [
    `// Auto-generated by LeanUI GTK 4 Blueprint (.blp)`,
    `using Gtk 4.0;`,
    ...(adwaita ? [`using Adw 1;`] : []),
    ``,
    `${adwaita ? 'Adw.ApplicationWindow' : 'ApplicationWindow'} main_window {`,
    `  title: ${quotedCString(ir.title)};`,
    `  default-width: 460;`,
    `  default-height: 540;`,
    `  Box root_box {`,
    `    orientation: vertical;`,
    `    spacing: 10;`,
    ...flatViews.map((v, i) => {
      const id = `ctl_${v.snake}_${i}`;
      if (v.viewKind === 'button') return `    Button ${id} { label: ${quotedCString(v.label)}; }`;
      if (v.viewKind === 'input') return `    Entry ${id} { placeholder-text: ${quotedCString(v.label)}; }`;
      if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') return `    TextView ${id} {}`;
      if (v.viewKind === 'toggle') return `    CheckButton ${id} { label: ${quotedCString(v.label)}; }`;
      if (v.viewKind === 'slider' || v.viewKind === 'rating') return `    Scale ${id} {}`;
      if (v.viewKind === 'progress') return `    ProgressBar ${id} {}`;
      if (v.viewKind === 'date_picker') return `    Calendar ${id} {}`;
      if (v.viewKind === 'tabs') return `    Notebook ${id} {}`;
      if (v.viewKind === 'list' || v.viewKind === 'table' || v.viewKind === 'tree_view') return `    ListBox ${id} {}`;
      if (v.viewKind === 'chart' || v.viewKind === 'canvas_2d' || v.viewKind === 'viewport_3d' || v.viewKind === 'physics_world' || v.viewKind === 'ui_shader_surface') return `    DrawingArea ${id} { content-height: 120; }`;
      return `    Label ${id} { label: ${quotedCString(v.label)}; xalign: 0; }`;
    }),
    `    Label invariant_status { label: "All ${ir.invariants.length} Lean 4 invariants verified"; }`,
    `  }`,
    `}`
  ].join('\n');

  const gtkmmDecls: string[] = [];
  const gtkmmCreate: string[] = [];
  const gtkmmSync: string[] = [];
  flatViews.forEach((v, i) => {
    if (v.viewKind === 'button') {
      gtkmmCreate.push(
        `        { auto* b = Gtk::make_managed<Gtk::Button>(${quotedCString(v.label)});${v.boundAction ? ` b->signal_clicked().connect([this]{ m_vm.${v.boundAction.camel}(); sync(); });` : ''} m_box.append(*b); }`
      );
    } else if (v.viewKind === 'input') {
      gtkmmDecls.push(`    Gtk::Entry* m_ent_${i} = nullptr;`);
      gtkmmCreate.push(`        m_ent_${i} = Gtk::make_managed<Gtk::Entry>(); m_ent_${i}->set_placeholder_text(${quotedCString(v.label)});`);
      if (v.boundState) {
        const st = v.boundState;
        const parseStmt =
          st.leanType === 'String'
            ? `m_vm.${st.snake} = m_ent_${i}->get_text().raw();`
            : st.leanType === 'Bool'
              ? `{ auto s = m_ent_${i}->get_text().raw(); m_vm.${st.snake} = (s == "true" || s == "1"); }`
              : `try { int n = std::stoi(m_ent_${i}->get_text().raw()); m_vm.${st.snake} = ${st.leanType === 'Nat' ? 'std::max(0, n)' : 'n'}; } catch (...) {}`;
        gtkmmCreate.push(
          `        m_ent_${i}->signal_changed().connect([this]{ if (m_syncing) return; ${parseStmt} sync(); });`
        );
        gtkmmSync.push(`        if (m_ent_${i} && !m_ent_${i}->has_focus()) m_ent_${i}->set_text(leanToStdString(m_vm.${st.snake}));`);
      }
      gtkmmCreate.push(`        m_box.append(*m_ent_${i});`);
    } else if (v.viewKind === 'toggle') {
      gtkmmDecls.push(`    Gtk::CheckButton* m_chk_${i} = nullptr;`);
      gtkmmCreate.push(`        m_chk_${i} = Gtk::make_managed<Gtk::CheckButton>(${quotedCString(v.label)});`);
      if (v.boundState && v.boundState.leanType === 'Bool') {
        const st = v.boundState;
        gtkmmCreate.push(`        m_chk_${i}->signal_toggled().connect([this]{ if (m_syncing) return; m_vm.${st.snake} = m_chk_${i}->get_active(); sync(); });`);
        gtkmmSync.push(`        if (m_chk_${i}) m_chk_${i}->set_active(m_vm.${st.snake});`);
      }
      gtkmmCreate.push(`        m_box.append(*m_chk_${i});`);
    } else if (v.viewKind === 'slider' || v.viewKind === 'rating') {
      gtkmmDecls.push(`    Gtk::Scale* m_scl_${i} = nullptr;`);
      gtkmmCreate.push(`        m_scl_${i} = Gtk::make_managed<Gtk::Scale>(Gtk::Orientation::HORIZONTAL); m_scl_${i}->set_range(${v.min}, ${v.viewKind === 'rating' ? v.maxRating : v.max});`);
      if (v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int')) {
        const st = v.boundState;
        gtkmmCreate.push(`        m_scl_${i}->signal_value_changed().connect([this]{ if (m_syncing) return; m_vm.${st.snake} = static_cast<int>(m_scl_${i}->get_value()); sync(); });`);
        gtkmmSync.push(`        if (m_scl_${i}) m_scl_${i}->set_value(m_vm.${st.snake});`);
      }
      gtkmmCreate.push(`        m_box.append(*m_scl_${i});`);
    } else if (v.viewKind === 'progress') {
      gtkmmDecls.push(`    Gtk::ProgressBar* m_pb_${i} = nullptr;`);
      gtkmmCreate.push(`        m_pb_${i} = Gtk::make_managed<Gtk::ProgressBar>(); m_box.append(*m_pb_${i});`);
      const boundNode = v.boundComputed ?? v.boundState;
      const isNum = boundNode && (boundNode.leanType === 'Nat' || boundNode.leanType === 'Int');
      const bound = isNum ? (v.boundComputed ? `m_vm.${v.boundComputed.camel}()` : `m_vm.${v.boundState!.snake}`) : `m_vm.progressPercent()`;
      gtkmmSync.push(`        if (m_pb_${i}) m_pb_${i}->set_fraction(std::clamp(static_cast<double>(${bound}) / ${Math.max(1, v.max)}.0, 0.0, 1.0));`);
    } else {
      gtkmmDecls.push(`    Gtk::Label* m_lbl_${i} = nullptr;`);
      gtkmmCreate.push(`        m_lbl_${i} = Gtk::make_managed<Gtk::Label>(${quotedCString(v.label)}); m_lbl_${i}->set_xalign(0.0f); m_box.append(*m_lbl_${i});`);
      const bound = v.boundComputed ? `m_vm.${v.boundComputed.camel}()` : v.boundState ? `m_vm.${v.boundState.snake}` : null;
      if (bound) {
        gtkmmSync.push(`        if (m_lbl_${i}) m_lbl_${i}->set_text(std::string(${quotedCString(v.label + ' ')}) + leanToStdString(${bound}));`);
      }
    }
  });

  const gtkCCallbacks: string[] = [];
  const gtkCCreate: string[] = [];
  const gtkCSync: string[] = [];
  const gtkCGlobals: string[] = [`static GtkWidget* g_inv_lbl = NULL;`];
  flatViews.forEach((v, i) => {
    if (v.viewKind === 'button') {
      if (v.boundAction) {
        gtkCCallbacks.push(`static void on_btn_${i}(GtkButton* b, gpointer ud) { (void)b; (void)ud; vm_${v.boundAction.snake}(&g_vm); sync_gtk_ui(); }`);
      }
      gtkCCreate.push(
        `    { GtkWidget* b = gtk_button_new_with_label(${quotedCString(v.label)});${v.boundAction ? ` g_signal_connect(b, "clicked", G_CALLBACK(on_btn_${i}), NULL);` : ''} gtk_box_append(GTK_BOX(box), b); }`
      );
    } else if (v.viewKind === 'toggle') {
      gtkCGlobals.push(`static GtkWidget* g_chk_${i} = NULL;`);
      if (v.boundState && v.boundState.leanType === 'Bool') {
        gtkCCallbacks.push(`static void on_chk_${i}(GtkCheckButton* c, gpointer ud) { (void)ud; g_vm.${v.boundState.snake} = gtk_check_button_get_active(c); sync_gtk_ui(); }`);
        gtkCSync.push(`    if (g_chk_${i}) gtk_check_button_set_active(GTK_CHECK_BUTTON(g_chk_${i}), g_vm.${v.boundState.snake});`);
      }
      gtkCCreate.push(
        `    g_chk_${i} = gtk_check_button_new_with_label(${quotedCString(v.label)});${v.boundState && v.boundState.leanType === 'Bool' ? ` g_signal_connect(g_chk_${i}, "toggled", G_CALLBACK(on_chk_${i}), NULL);` : ''} gtk_box_append(GTK_BOX(box), g_chk_${i});`
      );
    } else if (v.viewKind === 'progress') {
      gtkCGlobals.push(`static GtkWidget* g_pb_${i} = NULL;`);
      const boundNode = v.boundComputed ?? v.boundState;
      const isNum = boundNode && (boundNode.leanType === 'Nat' || boundNode.leanType === 'Int');
      const bound = isNum ? (v.boundComputed ? `vm_${v.boundComputed.snake}(&g_vm)` : `g_vm.${v.boundState!.snake}`) : `vm_progress_percent(&g_vm)`;
      gtkCCreate.push(`    g_pb_${i} = gtk_progress_bar_new(); gtk_box_append(GTK_BOX(box), g_pb_${i});`);
      gtkCSync.push(`    if (g_pb_${i}) gtk_progress_bar_set_fraction(GTK_PROGRESS_BAR(g_pb_${i}), (double)(${bound}) / ${Math.max(1, v.max)}.0);`);
    } else {
      gtkCGlobals.push(`static GtkWidget* g_lbl_${i} = NULL;`);
      gtkCCreate.push(`    g_lbl_${i} = gtk_label_new(${quotedCString(v.label)}); gtk_box_append(GTK_BOX(box), g_lbl_${i});`);
      const bound = v.boundComputed ? `vm_${v.boundComputed.snake}(&g_vm)` : v.boundState ? `g_vm.${v.boundState.snake}` : null;
      const bType = v.boundComputed?.leanType ?? v.boundState?.leanType;
      if (bound) {
        gtkCSync.push(
          bType === 'String'
            ? `    if (g_lbl_${i}) { char buf[256]; snprintf(buf, sizeof(buf), ${quotedCString(`${escapePrintfFormat(v.label)} %s`)}, ${bound}); gtk_label_set_text(GTK_LABEL(g_lbl_${i}), buf); }`
            : `    if (g_lbl_${i}) { char buf[128]; snprintf(buf, sizeof(buf), ${quotedCString(`${escapePrintfFormat(v.label)} %d`)}, (int)(${bound})); gtk_label_set_text(GTK_LABEL(g_lbl_${i}), buf); }`
        );
      }
    }
  });

  const source =
    binding === 'gtk4_c'
      ? [
          `// Auto-generated by LeanUI GTK 4 (Pure C + GObject${adwaita ? ' + Libadwaita' : ''})`,
          `#include <gtk/gtk.h>`,
          ...(adwaita ? [`#include <adwaita.h>`] : []),
          `#include <stdbool.h>`,
          `#include <stdio.h>`,
          `#include <stdlib.h>`,
          `#include <string.h>`,
          ``,
          emitCViewModelStruct(ir),
          ...gtkCGlobals,
          ``,
          `static void sync_gtk_ui(void) {`,
          ...gtkCSync,
          `    if (g_inv_lbl) gtk_label_set_text(GTK_LABEL(g_inv_lbl), vm_all_invariants_hold(&g_vm) ? "All ${ir.invariants.length} Lean 4 invariants verified" : "Invariant violation");`,
          `}`,
          ...gtkCCallbacks,
          ``,
          `static void on_activate(GtkApplication* app, gpointer user_data) {`,
          `    (void)user_data;`,
          `    GtkWidget* win = ${adwaita ? 'adw_application_window_new(app)' : 'gtk_application_window_new(app)'};`,
          `    gtk_window_set_title(GTK_WINDOW(win), ${quotedCString(ir.title)});`,
          `    gtk_window_set_default_size(GTK_WINDOW(win), 460, 520);`,
          `    GtkWidget* box = gtk_box_new(GTK_ORIENTATION_VERTICAL, 10);`,
          ...gtkCCreate,
          `    g_inv_lbl = gtk_label_new(""); gtk_box_append(GTK_BOX(box), g_inv_lbl);`,
          `    sync_gtk_ui();`,
          `    ${adwaita ? 'adw_application_window_set_content(ADW_APPLICATION_WINDOW(win), box);' : 'gtk_window_set_child(GTK_WINDOW(win), box);'}`,
          `    gtk_window_present(GTK_WINDOW(win));`,
          `}`,
          ``,
          `int main(int argc, char** argv) {`,
          `    g_autoptr(${adwaita ? 'AdwApplication' : 'GtkApplication'}) app = ${adwaita ? `adw_application_new("org.leanui.${ir.appSnake}", G_APPLICATION_DEFAULT_FLAGS)` : `gtk_application_new("org.leanui.${ir.appSnake}", G_APPLICATION_DEFAULT_FLAGS)`};`,
          `    g_signal_connect(app, "activate", G_CALLBACK(on_activate), NULL);`,
          `    return g_application_run(G_APPLICATION(app), argc, argv);`,
          `}`
        ].join('\n')
      : [
          `// Auto-generated by LeanUI GTK 4 (gtkmm4 C++20${adwaita ? ' · GNOME Libadwaita Theme' : ''})`,
          `#include <gtkmm.h>`,
          `#include <algorithm>`,
          `#include <cstdlib>`,
          `#include <string>`,
          ``,
          emitCppViewModelStruct(ir),
          ``,
          `class ${ir.appIdent}Window : public Gtk::Window {`,
          `public:`,
          `    ${ir.appIdent}Window() {`,
          `        set_title(${quotedCString(ir.title)});`,
          `        set_default_size(460, 520);`,
          `        m_box.set_margin(18);`,
          `        m_box.set_spacing(10);`,
          ...gtkmmCreate,
          `        m_box.append(m_invLabel);`,
          `        set_child(m_box);`,
          `        sync();`,
          `    }`,
          `private:`,
          `    void sync() {`,
          `        if (m_syncing) return;`,
          `        m_syncing = true;`,
          ...gtkmmSync,
          `        m_invLabel.set_text(m_vm.allInvariantsHold() ? "All ${ir.invariants.length} Lean 4 invariants verified" : "Invariant violation");`,
          `        m_syncing = false;`,
          `    }`,
          `    ${ir.appIdent}ViewModel m_vm;`,
          `    bool m_syncing = false;`,
          `    Gtk::Box m_box{Gtk::Orientation::VERTICAL};`,
          ...gtkmmDecls,
          `    Gtk::Label m_invLabel;`,
          `};`,
          ``,
          `int main(int argc, char* argv[]) {`,
          `    auto app = Gtk::Application::create("org.leanui.${ir.appSnake}");`,
          `    return app->make_window_and_run<${ir.appIdent}Window>(argc, argv);`,
          `}`
        ].join('\n');

  const combined = `// === main.${binding === 'gtk4_c' ? 'c' : 'cpp'} ===\n${source}\n\n// === window.blp ===\n${blueprint}\n\n<!-- === window.ui === -->\n${uiXml}`;
  return { ir, binding, adwaita, buildSystem, source, uiXml, blueprint, combined };
}

export function generateGtkProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
  const b = generateGtkBundle(graph, options);
  const ext = b.binding === 'gtk4_c' ? 'c' : 'cpp';
  const files: Record<string, string> = {
    [`main.${ext}`]: b.source,
    'window.ui': b.uiXml,
    'window.blp': b.blueprint,
    [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
    'README.md': `# ${b.ir.title} (GTK 4 · ${b.binding === 'gtk4_c' ? 'GTK4 C' : 'gtkmm4 C++20'})\n\nBuild with Meson:\n\`\`\`bash\nmeson setup build && meson compile -C build\n\`\`\`\n`
  };
  if (b.buildSystem === 'cmake') {
    const stdLine = b.binding === 'gtk4_c' ? `set(CMAKE_C_STANDARD 11)\n` : `set(CMAKE_CXX_STANDARD 20)\n`;
    files['CMakeLists.txt'] = `cmake_minimum_required(VERSION 3.20)\nproject(${b.ir.appIdent}GTK LANGUAGES ${b.binding === 'gtk4_c' ? 'C' : 'CXX'})\n${stdLine}find_package(PkgConfig REQUIRED)\npkg_check_modules(GTK REQUIRED ${b.binding === 'gtk4_c' ? (b.adwaita ? 'libadwaita-1' : 'gtk4') : 'gtkmm-4.0'})\nadd_executable(${b.ir.appSnake} main.${ext})\ntarget_include_directories(${b.ir.appSnake} PRIVATE \${GTK_INCLUDE_DIRS})\ntarget_link_libraries(${b.ir.appSnake} PRIVATE \${GTK_LIBRARIES})\n`;
  } else {
    const opts = b.binding === 'gtk4_c' ? `default_options: ['c_std=c11']` : `default_options: ['cpp_std=c++20']`;
    files['meson.build'] = `project('${b.ir.appSlug}', '${ext}', version: '0.1.0', ${opts})\ndep = dependency('${b.binding === 'gtk4_c' ? (b.adwaita ? 'libadwaita-1' : 'gtk4') : 'gtkmm-4.0'}')\nexecutable('${b.ir.appSnake}', 'main.${ext}', dependencies: [dep])\n`;
  }
  return files;
}

export const gtkCodegenPlugin: CodegenPlugin = {
  id: 'gtk',
  label: 'GTK 4 (Linux GNOME · gtkmm4 / C)',
  shortLabel: 'GTK 4',
  icon: '◩',
  category: 'native',
  platformSummary: 'Linux GNOME · GTK 4 · gtkmm4 C++20 / C + Libadwaita',
  aliases: ['gtk4', 'gtkmm'],
  language: 'cpp',
  fileExtension: '.cpp',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'binding',
      label: 'Language Binding',
      defaultValue: 'gtkmm4',
      choices: [
        { value: 'gtkmm4', label: 'gtkmm4 (C++20)' },
        { value: 'gtk4_c', label: 'GTK 4 (Pure C)' }
      ]
    },
    {
      key: 'artifact',
      label: 'Artifact',
      defaultValue: 'source',
      choices: [
        { value: 'source', label: 'Source (.cpp / .c)' },
        { value: 'ui_xml', label: 'GtkBuilder XML (.ui)' },
        { value: 'blueprint', label: 'Blueprint (.blp)' },
        { value: 'all', label: 'All Combined' }
      ]
    },
    {
      key: 'adwaita',
      label: 'Libadwaita',
      defaultValue: 'true',
      choices: [
        { value: 'true', label: 'GNOME Libadwaita' },
        { value: 'false', label: 'Plain GTK 4' }
      ]
    },
    {
      key: 'buildSystem',
      label: 'Build System',
      defaultValue: 'meson',
      choices: [
        { value: 'meson', label: 'Meson' },
        { value: 'cmake', label: 'CMake' }
      ]
    }
  ],
  getFileName(graph, options) {
    const app = sanitizeIdent(graph.title || 'App', 'App');
    if (options?.artifact === 'ui_xml') return `${app}.ui`;
    if (options?.artifact === 'blueprint') return `${app}.blp`;
    return `${app}_gtk4.${options?.binding === 'gtk4_c' ? 'c' : 'cpp'}`;
  },
  highlightLine(rawLine, options) {
    if (options?.artifact === 'ui_xml') return highlightXamlLine(rawLine);
    if (options?.artifact === 'blueprint') return highlightQmlLine(rawLine);
    return highlightCppLine(rawLine);
  },
  generateSingle(graph, options) {
    const b = generateGtkBundle(graph, options);
    if (options?.artifact === 'ui_xml') return b.uiXml;
    if (options?.artifact === 'blueprint') return b.blueprint;
    if (options?.artifact === 'all') return b.combined;
    return b.source;
  },
  generateProject: generateGtkProject,
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-gtk4`, generateGtkProject(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    const out = generateGtkProject(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateGtkBundle(s.graph, options);
      out[`screens/${b.ir.appSnake}.ui`] = b.uiXml;
    }
    return out;
  }
};

/* =========================================================================
 * 5. LINUX NATIVE (X11 / Motif & Wayland / Cairo · Pure POSIX C)
 * ========================================================================= */

export function generateLinuxNativeBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const protocol = options?.protocol === 'wayland_cairo' ? 'wayland_cairo' : 'x11_motif';
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');

  const motifGlobals: string[] = [`static Widget g_status_lbl = NULL;`];
  const motifSync: string[] = [];
  const motifCallbacks: string[] = [];
  const motifCreate: string[] = [];

  flatViews.forEach((v, i) => {
    if (v.viewKind === 'button') {
      motifCreate.push(
        `    { XmString s = XmStringCreateLocalized(${quotedCString(v.label)}); Widget b = XtVaCreateManagedWidget("btn_${i}", xmPushButtonWidgetClass, rc, XmNlabelString, s, NULL); XmStringFree(s);${v.boundAction ? ` XtAddCallback(b, XmNactivateCallback, on_${v.boundAction.snake}, NULL);` : ''} }`
      );
    } else if (v.viewKind === 'input') {
      motifGlobals.push(`static Widget g_inp_${i} = NULL;`);
      if (v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int')) {
        const st = v.boundState;
        motifCallbacks.push(
          `static void on_inp_${i}(Widget w, XtPointer client, XtPointer call) { (void)client; (void)call; char* s = XmTextFieldGetString(w); if (s) { int n = atoi(s); g_vm.${st.snake} = ${st.leanType === 'Nat' ? 'lean_max(0, n)' : 'n'}; XtFree(s); refresh_motif_ui(); } }`
        );
        motifCreate.push(`    g_inp_${i} = XtVaCreateManagedWidget("inp_${i}", xmTextFieldWidgetClass, rc, NULL); XtAddCallback(g_inp_${i}, XmNactivateCallback, on_inp_${i}, NULL);`);
      } else {
        motifCreate.push(`    g_inp_${i} = XtVaCreateManagedWidget("inp_${i}", xmTextFieldWidgetClass, rc, NULL);`);
      }
    } else if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') {
      motifCreate.push(`    XtVaCreateManagedWidget("txt_${i}", xmTextWidgetClass, rc, XmNeditMode, XmMULTI_LINE_EDIT, XmNrows, 4, NULL);`);
    } else if (v.viewKind === 'toggle') {
      motifGlobals.push(`static Widget g_tog_${i} = NULL;`);
      if (v.boundState && v.boundState.leanType === 'Bool') {
        const st = v.boundState;
        motifCallbacks.push(
          `static void on_tog_${i}(Widget w, XtPointer client, XtPointer call) { (void)w; (void)client; XmToggleButtonCallbackStruct* cbs = (XmToggleButtonCallbackStruct*)call; g_vm.${st.snake} = cbs->set ? true : false; refresh_motif_ui(); }`
        );
        motifCreate.push(`    g_tog_${i} = XtVaCreateManagedWidget("tog_${i}", xmToggleButtonWidgetClass, rc, XmNlabelString, XmStringCreateLocalized(${quotedCString(v.label)}), NULL); XtAddCallback(g_tog_${i}, XmNvalueChangedCallback, on_tog_${i}, NULL);`);
        motifSync.push(`    if (g_tog_${i}) XmToggleButtonSetState(g_tog_${i}, g_vm.${st.snake} ? True : False, False);`);
      } else {
        motifCreate.push(`    g_tog_${i} = XtVaCreateManagedWidget("tog_${i}", xmToggleButtonWidgetClass, rc, XmNlabelString, XmStringCreateLocalized(${quotedCString(v.label)}), NULL);`);
      }
    } else if (v.viewKind === 'slider' || v.viewKind === 'rating') {
      motifGlobals.push(`static Widget g_scl_${i} = NULL;`);
      if (v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int')) {
        const st = v.boundState;
        motifCallbacks.push(
          `static void on_scl_${i}(Widget w, XtPointer client, XtPointer call) { (void)w; (void)client; XmScaleCallbackStruct* cbs = (XmScaleCallbackStruct*)call; g_vm.${st.snake} = ${st.leanType === 'Nat' ? 'lean_max(0, cbs->value)' : 'cbs->value'}; refresh_motif_ui(); }`
        );
        motifCreate.push(`    g_scl_${i} = XtVaCreateManagedWidget("scl_${i}", xmScaleWidgetClass, rc, XmNorientation, XmHORIZONTAL, XmNminimum, ${v.min}, XmNmaximum, ${v.viewKind === 'rating' ? v.maxRating : v.max}, NULL); XtAddCallback(g_scl_${i}, XmNvalueChangedCallback, on_scl_${i}, NULL);`);
      } else {
        motifCreate.push(`    g_scl_${i} = XtVaCreateManagedWidget("scl_${i}", xmScaleWidgetClass, rc, XmNorientation, XmHORIZONTAL, XmNminimum, ${v.min}, XmNmaximum, ${v.viewKind === 'rating' ? v.maxRating : v.max}, NULL);`);
      }
    } else if (v.viewKind === 'list' || v.viewKind === 'table' || v.viewKind === 'tree_view') {
      motifCreate.push(`    XtVaCreateManagedWidget("lst_${i}", xmListWidgetClass, rc, XmNvisibleItemCount, 5, NULL);`);
    } else if (v.viewKind === 'divider') {
      motifCreate.push(`    XtVaCreateManagedWidget("sep_${i}", xmSeparatorWidgetClass, rc, NULL);`);
    } else if (v.viewKind === 'chart' || v.viewKind === 'canvas_2d' || v.viewKind === 'viewport_3d' || v.viewKind === 'physics_world') {
      motifCreate.push(`    XtVaCreateManagedWidget("drw_${i}", xmDrawingAreaWidgetClass, rc, XmNheight, 120, NULL);`);
    } else {
      motifGlobals.push(`static Widget g_lbl_${i} = NULL;`);
      motifCreate.push(`    { XmString s = XmStringCreateLocalized(${quotedCString(v.label)}); g_lbl_${i} = XtVaCreateManagedWidget("lbl_${i}", xmLabelWidgetClass, rc, XmNlabelString, s, NULL); XmStringFree(s); }`);
      const bound = v.boundComputed ? `vm_${v.boundComputed.snake}(&g_vm)` : v.boundState ? `g_vm.${v.boundState.snake}` : null;
      const bType = v.boundComputed?.leanType ?? v.boundState?.leanType;
      if (bound) {
        motifSync.push(
          bType === 'String'
            ? `    if (g_lbl_${i}) { char buf[256]; snprintf(buf, sizeof(buf), ${quotedCString(`${escapePrintfFormat(v.label)} %s`)}, ${bound}); XmString s = XmStringCreateLocalized(buf); XtVaSetValues(g_lbl_${i}, XmNlabelString, s, NULL); XmStringFree(s); }`
            : `    if (g_lbl_${i}) { char buf[128]; snprintf(buf, sizeof(buf), ${quotedCString(`${escapePrintfFormat(v.label)} %d`)}, (int)(${bound})); XmString s = XmStringCreateLocalized(buf); XtVaSetValues(g_lbl_${i}, XmNlabelString, s, NULL); XmStringFree(s); }`
        );
      }
    }
  });

  const source =
    protocol === 'wayland_cairo'
      ? [
          `/* Auto-generated by LeanUI Linux Native Wayland + Cairo Client (Pure C11) */`,
          `/* Spec: ${ir.title} */`,
          `#include <wayland-client.h>`,
          `#include <cairo/cairo.h>`,
          `#include <stdio.h>`,
          `#include <stdlib.h>`,
          `#include <string.h>`,
          `#include <stdbool.h>`,
          ``,
          emitCViewModelStruct(ir),
          ``,
          `static void render_cairo_frame(cairo_t* cr, int width, int height) {`,
          `    cairo_set_source_rgb(cr, 0.96, 0.97, 0.98);`,
          `    cairo_rectangle(cr, 0, 0, width, height);`,
          `    cairo_fill(cr);`,
          `    cairo_set_source_rgb(cr, 0.12, 0.14, 0.18);`,
          `    cairo_select_font_face(cr, "Sans", CAIRO_FONT_SLANT_NORMAL, CAIRO_FONT_WEIGHT_BOLD);`,
          `    cairo_set_font_size(cr, 18.0);`,
          `    cairo_move_to(cr, 20.0, 36.0);`,
          `    cairo_show_text(cr, ${quotedCString(ir.title)});`,
          `    cairo_set_font_size(cr, 13.0);`,
          ...flatViews.slice(0, 12).map((v, i) => {
            const bound = v.boundComputed ? `vm_${v.boundComputed.snake}(&g_vm)` : v.boundState ? `g_vm.${v.boundState.snake}` : null;
            const bType = v.boundComputed?.leanType ?? v.boundState?.leanType;
            if (bound && bType !== 'String') {
              return `    { char line[128]; snprintf(line, sizeof(line), ${quotedCString(`${escapePrintfFormat(v.label)} %d`)}, (int)(${bound})); cairo_move_to(cr, 20.0, ${(72 + i * 26).toFixed(1)}); cairo_show_text(cr, line); }`;
            }
            return `    cairo_move_to(cr, 20.0, ${(72 + i * 26).toFixed(1)}); cairo_show_text(cr, ${quotedCString(v.label)});`;
          }),
          `    cairo_move_to(cr, 20.0, ${(height_y => height_y.toFixed(1))(72 + Math.min(12, flatViews.length) * 26 + 14)});`,
          `    cairo_show_text(cr, vm_all_invariants_hold(&g_vm) ? "All ${ir.invariants.length} Lean 4 invariants verified" : "Invariant violation");`,
          `}`,
          ``,
          `int main(void) {`,
          `    struct wl_display* display = wl_display_connect(NULL);`,
          `    if (!display) { fprintf(stderr, "Wayland compositor not available\\n"); return 1; }`,
          `    printf("Connected to Wayland display for %s (invariants=%s)\\n", ${quotedCString(ir.title)}, vm_all_invariants_hold(&g_vm) ? "OK" : "FAIL");`,
          `    (void)render_cairo_frame;`,
          `    wl_display_disconnect(display);`,
          `    return 0;`,
          `}`
        ].join('\n')
      : [
          `/* Auto-generated by LeanUI Linux Native X11 / Motif (Xm) Client (Pure POSIX C) */`,
          `/* Spec: ${ir.title} */`,
          `#include <Xm/Xm.h>`,
          `#include <Xm/RowColumn.h>`,
          `#include <Xm/Label.h>`,
          `#include <Xm/PushB.h>`,
          `#include <Xm/TextF.h>`,
          `#include <Xm/Text.h>`,
          `#include <Xm/ToggleB.h>`,
          `#include <Xm/Scale.h>`,
          `#include <Xm/List.h>`,
          `#include <Xm/Separator.h>`,
          `#include <Xm/DrawingA.h>`,
          `#include <stdbool.h>`,
          `#include <stdio.h>`,
          `#include <stdlib.h>`,
          `#include <string.h>`,
          ``,
          emitCViewModelStruct(ir),
          ...motifGlobals,
          ``,
          `static void refresh_motif_ui(void) {`,
          ...motifSync,
          `    if (!g_status_lbl) return;`,
          `    XmString s = XmStringCreateLocalized(vm_all_invariants_hold(&g_vm) ? "All ${ir.invariants.length} Lean 4 invariants verified" : "Invariant violation");`,
          `    XtVaSetValues(g_status_lbl, XmNlabelString, s, NULL);`,
          `    XmStringFree(s);`,
          `}`,
          ``,
          ...ir.actions.map(
            (a) =>
              `static void on_${a.snake}(Widget w, XtPointer client, XtPointer call) { (void)w; (void)client; (void)call; vm_${a.snake}(&g_vm); refresh_motif_ui(); }`
          ),
          ...motifCallbacks,
          ``,
          `int main(int argc, char* argv[]) {`,
          `    XtAppContext app;`,
          `    Widget toplevel = XtVaAppInitialize(&app, ${quotedCString(ir.appIdent)}, NULL, 0, &argc, argv, NULL, XmNtitle, ${quotedCString(ir.title)}, NULL);`,
          `    Widget rc = XtVaCreateManagedWidget("root", xmRowColumnWidgetClass, toplevel, XmNorientation, XmVERTICAL, XmNspacing, 8, XmNmarginWidth, 16, XmNmarginHeight, 16, NULL);`,
          ...motifCreate,
          `    g_status_lbl = XtVaCreateManagedWidget("status", xmLabelWidgetClass, rc, NULL);`,
          `    refresh_motif_ui();`,
          `    XtRealizeWidget(toplevel);`,
          `    XtAppMainLoop(app);`,
          `    return 0;`,
          `}`
        ].join('\n');

  return { ir, protocol, source };
}

export function generateLinuxNativeProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
  const b = generateLinuxNativeBundle(graph, options);
  const libs = b.protocol === 'wayland_cairo' ? '-lwayland-client -lcairo' : '-lXm -lXt -lX11';
  return {
    'main.c': b.source,
    'Makefile': `CC=cc\nCFLAGS=-O2 -Wall -Wextra\nLIBS=${libs}\n\n${b.ir.appSnake}: main.c\n\t$(CC) $(CFLAGS) main.c -o ${b.ir.appSnake} $(LIBS)\n`,
    [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
    'README.md': `# ${b.ir.title} (Linux Native ${b.protocol === 'wayland_cairo' ? 'Wayland + Cairo' : 'X11 / Motif'})\n\nBuild on Linux with:\n\`\`\`bash\nmake\n\`\`\`\n`
  };
}

export const x11MotifCodegenPlugin: CodegenPlugin = {
  id: 'x11_motif',
  label: 'Linux Native (X11/Motif & Wayland)',
  shortLabel: 'X11/Wayland',
  icon: '⌘',
  category: 'native',
  platformSummary: 'Linux / BSD Native · X11 Motif (Xm) or Wayland + Cairo',
  aliases: ['x11', 'motif', 'wayland', 'linux'],
  language: 'c',
  fileExtension: '.c',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'protocol',
      label: 'Display Server Stack',
      defaultValue: 'x11_motif',
      choices: [
        { value: 'x11_motif', label: 'X11 / Motif (Xm + Xlib)' },
        { value: 'wayland_cairo', label: 'Wayland + Cairo (C11)' }
      ]
    }
  ],
  getFileName(graph, options) {
    const app = sanitizeIdent(graph.title || 'App', 'App');
    return `${app}_${options?.protocol === 'wayland_cairo' ? 'wayland' : 'x11'}.c`;
  },
  highlightLine: highlightCppLine,
  generateSingle: (g, o) => generateLinuxNativeBundle(g, o).source,
  generateProject: generateLinuxNativeProject,
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-linux-native`, generateLinuxNativeProject(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    if (!screens.length) return {};
    const out = generateLinuxNativeProject(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateLinuxNativeBundle(s.graph, options);
      out[`screens/${b.ir.appSnake}.c`] = b.source;
    }
    return out;
  }
};

/* =========================================================================
 * 6. FLTK 1.4 (Cross-Platform Ultra-Light Native C++ GUI)
 * ========================================================================= */

export function generateFltkBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const scheme = String(options?.scheme || 'gtk+');
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');

  let y = 16;
  const ctxFields: string[] = [];
  const ctxSync: string[] = [];
  const widgets: string[] = [];

  flatViews.forEach((v, i) => {
    if (v.viewKind === 'button') {
      widgets.push(
        `    auto* btn_${i} = new Fl_Button(16, ${y}, 340, 32, ${quotedCString(v.label)});`,
        ...(v.boundAction ? [`    btn_${i}->callback([](Fl_Widget*, void* ud){ auto* ctx = static_cast<AppContext*>(ud); ctx->vm.${v.boundAction.camel}(); ctx->sync(); }, &ctx);`] : [])
      );
      y += 40;
    } else if (v.viewKind === 'input') {
      ctxFields.push(`    Fl_Input* inp_${i} = nullptr;`);
      widgets.push(`    ctx.inp_${i} = new Fl_Input(120, ${y}, 236, 26, ${quotedCString(v.label)});`);
      if (v.boundState) {
        const st = v.boundState;
        const parseStmt =
          st.leanType === 'String'
            ? `ctx->vm.${st.snake} = inp->value();`
            : st.leanType === 'Bool'
              ? `{ std::string s(inp->value()); ctx->vm.${st.snake} = (s == "true" || s == "1"); }`
              : `try { int n = std::stoi(inp->value()); ctx->vm.${st.snake} = ${st.leanType === 'Nat' ? 'std::max(0, n)' : 'n'}; } catch (...) {}`;
        widgets.push(
          `    ctx.inp_${i}->when(FL_WHEN_CHANGED);`,
          `    ctx.inp_${i}->callback([](Fl_Widget* w, void* ud){ auto* ctx = static_cast<AppContext*>(ud); auto* inp = static_cast<Fl_Input*>(w); ${parseStmt} ctx->sync(inp); }, &ctx);`
        );
        ctxSync.push(`        if (inp_${i} && skip != inp_${i}) inp_${i}->value(leanToStdString(vm.${st.snake}).c_str());`);
      }
      y += 34;
    } else if (v.viewKind === 'textarea' || v.viewKind === 'code_block' || v.viewKind === 'rich_document') {
      ctxFields.push(`    Fl_Multiline_Input* mul_${i} = nullptr;`);
      widgets.push(`    ctx.mul_${i} = new Fl_Multiline_Input(16, ${y}, 340, 64, ${quotedCString(v.label)}); ctx.mul_${i}->value(${quotedCString(v.code || v.label)});`);
      if (v.boundState && v.boundState.leanType === 'String') {
        const st = v.boundState;
        widgets.push(`    ctx.mul_${i}->when(FL_WHEN_CHANGED); ctx.mul_${i}->callback([](Fl_Widget* w, void* ud){ auto* ctx = static_cast<AppContext*>(ud); ctx->vm.${st.snake} = static_cast<Fl_Multiline_Input*>(w)->value(); ctx->sync(w); }, &ctx);`);
        ctxSync.push(`        if (mul_${i} && skip != mul_${i}) mul_${i}->value(vm.${st.snake}.c_str());`);
      }
      y += 72;
    } else if (v.viewKind === 'toggle') {
      ctxFields.push(`    Fl_Check_Button* chk_${i} = nullptr;`);
      widgets.push(`    ctx.chk_${i} = new Fl_Check_Button(16, ${y}, 340, 24, ${quotedCString(v.label)});`);
      if (v.boundState && v.boundState.leanType === 'Bool') {
        const st = v.boundState;
        widgets.push(`    ctx.chk_${i}->callback([](Fl_Widget* w, void* ud){ auto* ctx = static_cast<AppContext*>(ud); ctx->vm.${st.snake} = static_cast<Fl_Check_Button*>(w)->value() != 0; ctx->sync(w); }, &ctx);`);
        ctxSync.push(`        if (chk_${i} && skip != chk_${i}) chk_${i}->value(vm.${st.snake} ? 1 : 0);`);
      }
      y += 30;
    } else if (v.viewKind === 'slider' || v.viewKind === 'rating') {
      ctxFields.push(`    Fl_Hor_Value_Slider* sl_${i} = nullptr;`);
      widgets.push(`    ctx.sl_${i} = new Fl_Hor_Value_Slider(16, ${y}, 340, 26, ${quotedCString(v.label)}); ctx.sl_${i}->bounds(${v.min}, ${v.viewKind === 'rating' ? v.maxRating : v.max});`);
      if (v.boundState && (v.boundState.leanType === 'Nat' || v.boundState.leanType === 'Int')) {
        const st = v.boundState;
        widgets.push(`    ctx.sl_${i}->callback([](Fl_Widget* w, void* ud){ auto* ctx = static_cast<AppContext*>(ud); int val = static_cast<int>(static_cast<Fl_Hor_Value_Slider*>(w)->value()); ctx->vm.${st.snake} = ${st.leanType === 'Nat' ? 'std::max(0, val)' : 'val'}; ctx->sync(w); }, &ctx);`);
        ctxSync.push(`        if (sl_${i} && skip != sl_${i}) sl_${i}->value(vm.${st.snake});`);
      }
      y += 42;
    } else if (v.viewKind === 'select' || v.viewKind === 'chip_group') {
      const opts = v.options.length ? v.options : ['Default'];
      ctxFields.push(`    Fl_Choice* ch_${i} = nullptr;`);
      widgets.push(`    ctx.ch_${i} = new Fl_Choice(120, ${y}, 236, 26, ${quotedCString(v.label)}); ${opts.map((o) => `ctx.ch_${i}->add(${quotedCString(o)});`).join(' ')} ctx.ch_${i}->value(0);`);
      if (v.boundState) {
        const st = v.boundState;
        widgets.push(`    ctx.ch_${i}->callback([](Fl_Widget* w, void* ud){ auto* ctx = static_cast<AppContext*>(ud); auto* ch = static_cast<Fl_Choice*>(w); ${st.leanType === 'String' ? `if (ch->text()) ctx->vm.${st.snake} = ch->text();` : `ctx->vm.${st.snake} = ch->value();`} ctx->sync(w); }, &ctx);`);
      }
      y += 34;
    } else if (v.viewKind === 'progress') {
      ctxFields.push(`    Fl_Progress* pr_${i} = nullptr;`);
      widgets.push(`    ctx.pr_${i} = new Fl_Progress(16, ${y}, 340, 22, ${quotedCString(v.label)}); ctx.pr_${i}->minimum(${v.min}); ctx.pr_${i}->maximum(${v.max});`);
      const boundNode = v.boundComputed ?? v.boundState;
      const isNum = boundNode && (boundNode.leanType === 'Nat' || boundNode.leanType === 'Int');
      const bound = isNum ? (v.boundComputed ? `vm.${v.boundComputed.camel}()` : `vm.${v.boundState!.snake}`) : `vm.progressPercent()`;
      ctxSync.push(`        if (pr_${i}) pr_${i}->value(static_cast<float>(${bound}));`);
      y += 30;
    } else if (v.viewKind === 'list' || v.viewKind === 'table' || v.viewKind === 'tree_view') {
      widgets.push(`    auto* br_${i} = new Fl_Browser(16, ${y}, 340, 84, ${quotedCString(v.label)}); ${(v.viewKind === 'table' ? v.columns : v.items).map((it) => `br_${i}->add(${quotedCString(it)});`).join(' ')}`);
      y += 92;
    } else if (v.viewKind === 'tabs') {
      widgets.push(`    auto* tb_${i} = new Fl_Tabs(16, ${y}, 340, 64); tb_${i}->end();`);
      y += 72;
    } else {
      ctxFields.push(`    Fl_Box* box_${i} = nullptr;`, `    std::string lbl_${i};`);
      widgets.push(`    ctx.box_${i} = new Fl_Box(16, ${y}, 340, 26, ${quotedCString(v.label)}); ctx.box_${i}->align(FL_ALIGN_LEFT | FL_ALIGN_INSIDE);`);
      const bound = v.boundComputed ? `vm.${v.boundComputed.camel}()` : v.boundState ? `vm.${v.boundState.snake}` : null;
      if (bound) {
        ctxSync.push(`        if (box_${i}) { lbl_${i} = std::string(${quotedCString(v.label + ' ')}) + leanToStdString(${bound}); box_${i}->label(lbl_${i}.c_str()); }`);
      }
      y += 30;
    }
  });

  const source = [
    `// Auto-generated by LeanUI FLTK 1.4 Native C++ CodeGen (Scheme: ${scheme})`,
    `#include <FL/Fl.H>`,
    `#include <FL/Fl_Window.H>`,
    `#include <FL/Fl_Box.H>`,
    `#include <FL/Fl_Button.H>`,
    `#include <FL/Fl_Input.H>`,
    `#include <FL/Fl_Multiline_Input.H>`,
    `#include <FL/Fl_Choice.H>`,
    `#include <FL/Fl_Progress.H>`,
    `#include <FL/Fl_Browser.H>`,
    `#include <FL/Fl_Tabs.H>`,
    `#include <FL/Fl_Check_Button.H>`,
    `#include <FL/Fl_Hor_Value_Slider.H>`,
    `#include <algorithm>`,
    `#include <cstdlib>`,
    `#include <string>`,
    ``,
    emitCppViewModelStruct(ir),
    ``,
    `struct AppContext {`,
    `    ${ir.appIdent}ViewModel vm;`,
    ...ctxFields,
    `    Fl_Box* inv = nullptr;`,
    `    void sync(Fl_Widget* skip = nullptr) {`,
    `        (void)skip;`,
    ...ctxSync,
    `        if (inv) inv->label(vm.allInvariantsHold() ? "All ${ir.invariants.length} Lean 4 invariants verified" : "Invariant violation");`,
    `    }`,
    `};`,
    ``,
    `int main(int argc, char** argv) {`,
    `    Fl::scheme(${quotedCString(scheme)});`,
    `    AppContext ctx;`,
    `    auto* win = new Fl_Window(380, ${Math.max(320, y + 54)}, ${quotedCString(ir.title)});`,
    ...widgets,
    `    ctx.inv = new Fl_Box(16, ${y + 10}, 340, 24, "");`,
    `    ctx.inv->align(FL_ALIGN_LEFT | FL_ALIGN_INSIDE);`,
    `    ctx.sync();`,
    `    win->end();`,
    `    win->show(argc, argv);`,
    `    return Fl::run();`,
    `}`
  ].join('\n');

  return { ir, scheme, source };
}

export function generateFltkProject(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
  const b = generateFltkBundle(graph, options);
  return {
    'main.cpp': b.source,
    'CMakeLists.txt': [
      `cmake_minimum_required(VERSION 3.20)`,
      `project(${b.ir.appIdent}FLTK LANGUAGES CXX)`,
      `set(CMAKE_CXX_STANDARD 17)`,
      `find_package(FLTK REQUIRED)`,
      `add_executable(${b.ir.appSnake} main.cpp)`,
      `target_include_directories(${b.ir.appSnake} PRIVATE \${FLTK_INCLUDE_DIRS})`,
      `target_link_libraries(${b.ir.appSnake} PRIVATE \${FLTK_LIBRARIES})`
    ].join('\n'),
    [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
    'README.md': `# ${b.ir.title} (FLTK 1.4 Native C++)\n\nUltra-light cross-platform GUI for Linux, macOS, and Windows.\n`
  };
}

export const fltkCodegenPlugin: CodegenPlugin = {
  id: 'fltk',
  label: 'FLTK 1.4 (Cross-Platform Native C++)',
  shortLabel: 'FLTK',
  icon: '◧',
  category: 'native',
  platformSummary: 'Linux · macOS · Windows · FLTK 1.4 Lightweight C++',
  language: 'cpp',
  fileExtension: '.cpp',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'scheme',
      label: 'FLTK Scheme',
      defaultValue: 'gtk+',
      choices: [
        { value: 'gtk+', label: 'GTK+ Scheme' },
        { value: 'gleam', label: 'Gleam Scheme' },
        { value: 'oxy', label: 'Oxy Scheme' },
        { value: 'plastic', label: 'Plastic Scheme' }
      ]
    }
  ],
  getFileName: (g) => `${sanitizeIdent(g.title || 'App', 'App')}_fltk.cpp`,
  highlightLine: highlightCppLine,
  generateSingle: (g, o) => generateFltkBundle(g, o).source,
  generateProject: generateFltkProject,
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-fltk`, generateFltkProject(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    if (!screens.length) return {};
    const out = generateFltkProject(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateFltkBundle(s.graph, options);
      out[`screens/${b.ir.appSnake}.cpp`] = b.source;
    }
    return out;
  }
};
