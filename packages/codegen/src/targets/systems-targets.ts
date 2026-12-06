import { ExprEngine, sanitizeIdent, type ExprAst, type LeanUISolution, type SpecGraph } from '@leanui/core';
import {
  buildCodegenGraphIR,
  buildPrefixedZipArchive,
  collectSolutionScreens,
  highlightAsmLine,
  highlightCobolLine,
  highlightFortranLine,
  quotedCobolString,
  quotedCString,
  quotedFortranString,
  toKebabSlug,
  transpileExprToFortran,
  type CodegenGraphIR,
  type CodegenPlugin
} from '@leanui/codegen-common';
import { generateLeanSpec } from '@leanui/codegen-lean';

/* =========================================================================
 * SHARED x86-64 EXPRESSION COMPILER FOR WIN32 ASSEMBLY (MASM64 / NASM / FASM)
 * ========================================================================= */

type AsmFlavor = 'masm' | 'nasm' | 'fasm';

function compileAstToX64(ast: ExprAst, ir: CodegenGraphIR, flavor: AsmFlavor, out: string[], seq: { n: number }): void {
  const isNasm = flavor === 'nasm';
  const isFasm = flavor === 'fasm';
  const mem = (sym: string) => (isNasm ? `[rel ${sym}]` : isFasm ? `[${sym}]` : sym);
  switch (ast.kind) {
    case 'literal':
      if (ast.valueType === 'number') out.push(`    mov rax, ${Math.trunc(Number(ast.value) || 0)}`);
      else if (ast.valueType === 'boolean') out.push(`    mov rax, ${ast.value ? 1 : 0}`);
      else out.push(`    mov rax, ${String(ast.value).length}`);
      return;
    case 'ident': {
      const st = ir.stateByName.get(ast.name) ?? ir.states.find((s) => s.ident === ast.name || s.camel === ast.name || s.snake === ast.name);
      if (st) {
        out.push(`    mov rax, ${mem(`g_${st.snake}`)}`);
        return;
      }
      const cmp = ir.computedByName.get(ast.name) ?? ir.computeds.find((c) => c.ident === ast.name || c.camel === ast.name || c.snake === ast.name);
      if (cmp) {
        out.push(`    call ${isNasm || isFasm ? `compute_${cmp.snake}` : `Compute_${cmp.pascal}`}`);
        return;
      }
      out.push(`    xor rax, rax`);
      return;
    }
    case 'unary':
      compileAstToX64(ast.arg, ir, flavor, out, seq);
      if (ast.op === '-') out.push(`    neg rax`);
      else if (ast.op === '!') {
        out.push(`    test rax, rax`, `    sete al`, `    movzx rax, al`);
      }
      return;
    case 'binary': {
      compileAstToX64(ast.left, ir, flavor, out, seq);
      out.push(`    push rax`);
      compileAstToX64(ast.right, ir, flavor, out, seq);
      out.push(`    mov rcx, rax`, `    pop rax`);
      switch (ast.op) {
        case '+': out.push(`    add rax, rcx`); return;
        case '-': out.push(`    sub rax, rcx`); return;
        case '*': out.push(`    imul rax, rcx`); return;
        case '/': {
          const id = ++seq.n;
          const lbl = isNasm || isFasm ? `.div_done_${id}` : `div_done_${id}`;
          out.push(`    test rcx, rcx`, `    cmovz rax, rcx`, `    jz ${lbl}`, `    cqo`, `    idiv rcx`, `${lbl}:`);
          return;
        }
        case '%': {
          const id = ++seq.n;
          const lbl = isNasm || isFasm ? `.mod_done_${id}` : `mod_done_${id}`;
          out.push(`    test rcx, rcx`, `    cmovz rax, rcx`, `    jz ${lbl}`, `    cqo`, `    idiv rcx`, `    mov rax, rdx`, `${lbl}:`);
          return;
        }
        case '==':
        case '===':
          out.push(`    cmp rax, rcx`, `    sete al`, `    movzx rax, al`);
          return;
        case '!=':
        case '!==':
          out.push(`    cmp rax, rcx`, `    setne al`, `    movzx rax, al`);
          return;
        case '<': out.push(`    cmp rax, rcx`, `    setl al`, `    movzx rax, al`); return;
        case '<=': out.push(`    cmp rax, rcx`, `    setle al`, `    movzx rax, al`); return;
        case '>': out.push(`    cmp rax, rcx`, `    setg al`, `    movzx rax, al`); return;
        case '>=': out.push(`    cmp rax, rcx`, `    setge al`, `    movzx rax, al`); return;
        case '&&': out.push(`    test rax, rax`, `    setne al`, `    test rcx, rcx`, `    setne cl`, `    and al, cl`, `    movzx rax, al`); return;
        case '||': out.push(`    or rax, rcx`, `    setne al`, `    movzx rax, al`); return;
        case '=>': out.push(`    test rax, rax`, `    sete al`, `    test rcx, rcx`, `    setne cl`, `    or al, cl`, `    movzx rax, al`); return;
        default: out.push(`    xor rax, rax`); return;
      }
    }
    case 'call': {
      const calleeName = ast.callee.kind === 'ident' ? ast.callee.name : ast.callee.kind === 'member' ? ast.callee.property : '';
      const fn = calleeName.toLowerCase();
      if ((fn === 'max' || fn === 'min') && ast.args.length >= 2) {
        compileAstToX64(ast.args[0], ir, flavor, out, seq);
        out.push(`    push rax`);
        compileAstToX64(ast.args[1], ir, flavor, out, seq);
        out.push(`    mov rcx, rax`, `    pop rax`, `    cmp rax, rcx`, fn === 'max' ? `    cmovl rax, rcx` : `    cmovg rax, rcx`);
        return;
      }
      if (fn === 'abs' && ast.args.length >= 1) {
        compileAstToX64(ast.args[0], ir, flavor, out, seq);
        out.push(`    mov rcx, rax`, `    neg rcx`, `    test rax, rax`, `    cmovs rax, rcx`);
        return;
      }
      out.push(`    xor rax, rax`);
      return;
    }
    case 'ternary': {
      compileAstToX64(ast.test, ir, flavor, out, seq);
      out.push(`    push rax`);
      compileAstToX64(ast.consequent, ir, flavor, out, seq);
      out.push(`    push rax`);
      compileAstToX64(ast.alternate, ir, flavor, out, seq);
      out.push(`    mov rdx, rax`, `    pop rcx`, `    pop rax`, `    test rax, rax`, `    cmovnz rdx, rcx`, `    mov rax, rdx`);
      return;
    }
    case 'member':
      compileAstToX64(ast.object, ir, flavor, out, seq);
      return;
  }
}

function compileExprToX64(expr: string, ir: CodegenGraphIR, flavor: AsmFlavor, seq: { n: number }): string[] {
  const out: string[] = [];
  try {
    const ast = ExprEngine.parse(expr);
    compileAstToX64(ast, ir, flavor, out, seq);
  } catch {
    out.push(`    xor rax, rax`);
  }
  return out;
}

/* =========================================================================
 * 1. WIN32 ASSEMBLY (x86-64 MASM / NASM / FASM · Native Win32 GUI Executable)
 * ========================================================================= */

export function generateWin32AsmBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const assembler: AsmFlavor = options?.assembler === 'nasm' ? 'nasm' : options?.assembler === 'fasm' ? 'fasm' : 'masm';
  const isNasm = assembler === 'nasm';
  const isFasm = assembler === 'fasm';
  const flatViews = ir.allViews.filter((v) => v.viewKind !== 'container');
  const safeStr = (s: string) => s.replace(/["\\\r\n]/g, ' ').slice(0, 64);
  const mem = (sym: string) => (isNasm ? `[rel ${sym}]` : isFasm ? `[${sym}]` : sym);
  const seq = { n: 0 };

  const emitActionBody = (a: CodegenGraphIR['actions'][number], skipLabel: string): string[] => {
    const lines: string[] = [];
    if (a.guardExpr) {
      lines.push(`    ; Guard: ${a.guardExpr}`);
      lines.push(...compileExprToX64(a.guardExpr, ir, assembler, seq));
      lines.push(`    test rax, rax`, `    jz ${skipLabel}`);
    }
    for (const assign of a.assignments) {
      if (!assign.targetField) continue;
      lines.push(`    ; ${assign.targetField.name} := ${assign.expr}`);
      lines.push(...compileExprToX64(assign.expr, ir, assembler, seq));
      if (assign.targetField.leanType === 'Nat') {
        lines.push(`    xor r10, r10`, `    test rax, rax`, `    cmovs rax, r10`);
      }
      lines.push(`    mov ${mem(`g_${assign.targetField.snake}`)}, rax`);
    }
    lines.push(`${skipLabel}:`, `    ret`);
    return lines;
  };

  const emitInvariantsBody = (): string[] => {
    const lines: string[] = [`    mov rax, 1`];
    for (const inv of ir.invariants) {
      lines.push(`    ; Invariant: ${inv.name} (${inv.expr})`);
      lines.push(`    push rax`);
      lines.push(...compileExprToX64(inv.expr, ir, assembler, seq));
      lines.push(`    test rax, rax`, `    setne al`, `    movzx rax, al`, `    pop rcx`, `    and rax, rcx`);
    }
    lines.push(`    ret`);
    return lines;
  };

  const asm = isFasm
    ? [
        `; Auto-generated by LeanUI Win32 x86-64 Assembly CodeGen (FASM Flat Assembler · PE64 GUI)`,
        `; Spec: ${ir.title} (${ir.states.length} states, ${ir.computeds.length} computed, ${ir.actions.length} actions, ${ir.invariants.length} invariants)`,
        `format PE64 GUI 5.0`,
        `entry WinMain`,
        ``,
        `include 'win64a.inc'`,
        ``,
        `section '.data' data readable writeable`,
        `    szClassName db "${ir.appIdent}FasmWnd", 0`,
        `    szTitle     db "${safeStr(ir.title)}", 0`,
        `    szStatic    db "STATIC", 0`,
        `    szButton    db "BUTTON", 0`,
        `    szStatusOk  db "All ${ir.invariants.length} Lean 4 invariants verified", 0`,
        `    szStatusErr db "Invariant violation detected", 0`,
        `    g_hInst     dq 0`,
        ...ir.states.map((s) => `    g_${s.snake} dq ${s.leanType === 'Bool' ? (s.initValue ? 1 : 0) : Number(s.initValue) || 0}`),
        ...flatViews.map((v, i) => `    szCtl_${i} db "${safeStr(v.label)}", 0`),
        ``,
        `section '.text' code readable executable`,
        ...ir.computeds.flatMap((c) => [
          `compute_${c.snake}:`,
          ...compileExprToX64(c.expr, ir, 'fasm', seq),
          `    ret`,
          ``
        ]),
        `check_invariants:`,
        ...emitInvariantsBody(),
        ``,
        ...ir.actions.flatMap((a, i) => [
          `action_${a.snake}:`,
          ...emitActionBody(a, `.done_${i}`),
          ``
        ]),
        `SyncControls:`,
        `    sub rsp, 40`,
        `    push rbx`,
        `    mov rbx, rcx`,
        `    call check_invariants`,
        `    mov rcx, rbx`,
        `    mov edx, 1000`,
        `    lea r8, [szStatusOk]`,
        `    lea r9, [szStatusErr]`,
        `    test rax, rax`,
        `    cmovz r8, r9`,
        `    call [SetDlgItemTextA]`,
        `    pop rbx`,
        `    add rsp, 40`,
        `    ret`,
        ``,
        `WndProc:`,
        `    sub rsp, 104`,
        `    cmp edx, 0002h`,
        `    jne .check_cmd`,
        `    xor ecx, ecx`,
        `    call [PostQuitMessage]`,
        `    xor eax, eax`,
        `    add rsp, 104`,
        `    ret`,
        `.check_cmd:`,
        `    cmp edx, 0111h`,
        `    jne .def_proc`,
        ...ir.actions.flatMap((a, i) => [
          `    mov eax, r8d`,
          `    and eax, 0FFFFh`,
          `    cmp eax, ${1010 + i}`,
          `    jne .next_cmd_${i}`,
          `    mov [rsp+96], rcx`,
          `    call action_${a.snake}`,
          `    mov rcx, [rsp+96]`,
          `    call SyncControls`,
          `    xor eax, eax`,
          `    add rsp, 104`,
          `    ret`,
          `.next_cmd_${i}:`
        ]),
        `.def_proc:`,
        `    call [DefWindowProcA]`,
        `    add rsp, 104`,
        `    ret`,
        ``,
        `WinMain:`,
        `    sub rsp, 200`,
        `    xor rcx, rcx`,
        `    call [GetModuleHandleA]`,
        `    mov [g_hInst], rax`,
        `    call check_invariants`,
        `    xor ecx, ecx`,
        `    call [ExitProcess]`,
        ``,
        `section '.idata' import data readable writeable`,
        `    library kernel32,'KERNEL32.DLL', user32,'USER32.DLL'`,
        `    include 'api/kernel32.inc'`,
        `    include 'api/user32.inc'`
      ].join('\n')
    : isNasm
    ? [
        `; Auto-generated by LeanUI Win32 x86-64 Assembly CodeGen (NASM + Win64 ABI)`,
        `; Spec: ${ir.title} (${ir.states.length} states, ${ir.computeds.length} computed, ${ir.actions.length} actions, ${ir.invariants.length} invariants)`,
        `bits 64`,
        `default rel`,
        ``,
        `extern GetModuleHandleA`,
        `extern RegisterClassExA`,
        `extern CreateWindowExA`,
        `extern ShowWindow`,
        `extern UpdateWindow`,
        `extern GetMessageA`,
        `extern TranslateMessage`,
        `extern DispatchMessageA`,
        `extern DefWindowProcA`,
        `extern PostQuitMessage`,
        `extern SetDlgItemInt`,
        `extern SetDlgItemTextA`,
        `extern ExitProcess`,
        ``,
        `section .data`,
        `    szClassName db "${ir.appIdent}AsmWnd", 0`,
        `    szTitle     db "${safeStr(ir.title)}", 0`,
        `    szStatic    db "STATIC", 0`,
        `    szButton    db "BUTTON", 0`,
        `    szStatusOk  db "All ${ir.invariants.length} Lean 4 invariants verified", 0`,
        `    szStatusErr db "Invariant violation detected", 0`,
        `    g_hInst     dq 0`,
        ...ir.states.map((s) => `    g_${s.snake} dq ${s.leanType === 'Bool' ? (s.initValue ? 1 : 0) : Number(s.initValue) || 0}`),
        ...flatViews.map((v, i) => `    szCtl_${i} db "${safeStr(v.label)}", 0`),
        ``,
        `section .text`,
        `global WinMain`,
        ``,
        ...ir.computeds.flatMap((c) => [
          `compute_${c.snake}:`,
          ...compileExprToX64(c.expr, ir, 'nasm', seq),
          `    ret`,
          ``
        ]),
        `check_invariants:`,
        ...emitInvariantsBody(),
        ``,
        ...ir.actions.flatMap((a, i) => [
          `action_${a.snake}:`,
          ...emitActionBody(a, `.done_${i}`),
          ``
        ]),
        `SyncControls:`,
        `    sub rsp, 40`,
        `    push rbx`,
        `    mov rbx, rcx`,
        `    call check_invariants`,
        `    mov rcx, rbx`,
        `    mov edx, 1000`,
        `    lea r8, [rel szStatusOk]`,
        `    lea r9, [rel szStatusErr]`,
        `    test rax, rax`,
        `    cmovz r8, r9`,
        `    call SetDlgItemTextA`,
        `    pop rbx`,
        `    add rsp, 40`,
        `    ret`,
        ``,
        `WndProc:`,
        `    sub rsp, 104`,
        `    cmp edx, 0001h`,
        `    jne .check_destroy`,
        `    mov [rsp+96], rcx`,
        ...flatViews.slice(0, 12).flatMap((v, i) => {
          const cid = v.viewKind === 'button' && v.boundAction ? 1010 + ir.actions.findIndex((a) => a.id === v.boundAction!.id) : 1200 + i;
          return [
            `    xor ecx, ecx`,
            `    lea rdx, [rel ${v.viewKind === 'button' ? 'szButton' : 'szStatic'}]`,
            `    lea r8, [rel szCtl_${i}]`,
            `    mov r9d, 50000000h`,
            `    mov qword [rsp+32], 16`,
            `    mov qword [rsp+40], ${16 + i * 32}`,
            `    mov qword [rsp+48], 280`,
            `    mov qword [rsp+56], 26`,
            `    mov rax, [rsp+96]`,
            `    mov [rsp+64], rax`,
            `    mov qword [rsp+72], ${cid}`,
            `    mov rax, [rel g_hInst]`,
            `    mov [rsp+80], rax`,
            `    mov qword [rsp+88], 0`,
            `    call CreateWindowExA`
          ];
        }),
        `    mov rcx, [rsp+96]`,
        `    call SyncControls`,
        `    xor eax, eax`,
        `    add rsp, 104`,
        `    ret`,
        `.check_destroy:`,
        `    cmp edx, 0002h`,
        `    jne .check_cmd`,
        `    xor ecx, ecx`,
        `    call PostQuitMessage`,
        `    xor eax, eax`,
        `    add rsp, 104`,
        `    ret`,
        `.check_cmd:`,
        `    cmp edx, 0111h`,
        `    jne .def_proc`,
        ...ir.actions.flatMap((a, i) => [
          `    mov eax, r8d`,
          `    and eax, 0FFFFh`,
          `    cmp eax, ${1010 + i}`,
          `    jne .next_cmd_${i}`,
          `    mov [rsp+96], rcx`,
          `    call action_${a.snake}`,
          `    mov rcx, [rsp+96]`,
          `    call SyncControls`,
          `    xor eax, eax`,
          `    add rsp, 104`,
          `    ret`,
          `.next_cmd_${i}:`
        ]),
        `.def_proc:`,
        `    call DefWindowProcA`,
        `    add rsp, 104`,
        `    ret`,
        ``,
        `WinMain:`,
        `    sub rsp, 200`,
        `    xor rcx, rcx`,
        `    call GetModuleHandleA`,
        `    mov [rel g_hInst], rax`,
        `    ; Initialize WNDCLASSEXA on stack at [rsp+96] (80 bytes)`,
        `    mov dword [rsp+96], 80`,
        `    mov dword [rsp+100], 3`,
        `    lea rdx, [rel WndProc]`,
        `    mov [rsp+104], rdx`,
        `    mov qword [rsp+112], 0`,
        `    mov [rsp+120], rax`,
        `    mov qword [rsp+128], 0`,
        `    mov qword [rsp+136], 0`,
        `    mov qword [rsp+144], 6`,
        `    mov qword [rsp+152], 0`,
        `    lea rdx, [rel szClassName]`,
        `    mov [rsp+160], rdx`,
        `    mov qword [rsp+168], 0`,
        `    lea rcx, [rsp+96]`,
        `    call RegisterClassExA`,
        `    xor ecx, ecx`,
        `    lea rdx, [rel szClassName]`,
        `    lea r8, [rel szTitle]`,
        `    mov r9d, 00CF0000h`,
        `    mov qword [rsp+32], 100`,
        `    mov qword [rsp+40], 100`,
        `    mov qword [rsp+48], 460`,
        `    mov qword [rsp+56], ${Math.max(360, flatViews.length * 36 + 100)}`,
        `    mov qword [rsp+64], 0`,
        `    mov qword [rsp+72], 0`,
        `    mov rax, [rel g_hInst]`,
        `    mov [rsp+80], rax`,
        `    mov qword [rsp+88], 0`,
        `    call CreateWindowExA`,
        `    mov rbx, rax`,
        `    mov rcx, rbx`,
        `    mov edx, 5`,
        `    call ShowWindow`,
        `    mov rcx, rbx`,
        `    call UpdateWindow`,
        `.msg_loop:`,
        `    lea rcx, [rsp+96]`,
        `    xor edx, edx`,
        `    xor r8d, r8d`,
        `    xor r9d, r9d`,
        `    call GetMessageA`,
        `    test eax, eax`,
        `    jle .quit`,
        `    lea rcx, [rsp+96]`,
        `    call TranslateMessage`,
        `    lea rcx, [rsp+96]`,
        `    call DispatchMessageA`,
        `    jmp .msg_loop`,
        `.quit:`,
        `    xor ecx, ecx`,
        `    call ExitProcess`
      ].join('\n')
    : [
        `; Auto-generated by LeanUI Win32 x86-64 Assembly CodeGen (MASM ml64 · Win64 ABI)`,
        `; Spec: ${ir.title} (${ir.states.length} states, ${ir.computeds.length} computed, ${ir.actions.length} actions, ${ir.invariants.length} invariants)`,
        `OPTION CASEMAP:NONE`,
        ``,
        `INCLUDELIB kernel32.lib`,
        `INCLUDELIB user32.lib`,
        ``,
        `EXTERN GetModuleHandleA:PROC`,
        `EXTERN RegisterClassExA:PROC`,
        `EXTERN CreateWindowExA:PROC`,
        `EXTERN ShowWindow:PROC`,
        `EXTERN UpdateWindow:PROC`,
        `EXTERN GetMessageA:PROC`,
        `EXTERN TranslateMessage:PROC`,
        `EXTERN DispatchMessageA:PROC`,
        `EXTERN DefWindowProcA:PROC`,
        `EXTERN PostQuitMessage:PROC`,
        `EXTERN SetDlgItemInt:PROC`,
        `EXTERN SetDlgItemTextA:PROC`,
        `EXTERN ExitProcess:PROC`,
        ``,
        `WM_CREATE  EQU 0001h`,
        `WM_DESTROY EQU 0002h`,
        `WM_COMMAND EQU 0111h`,
        `WS_CHILD   EQU 40000000h`,
        `WS_VISIBLE EQU 10000000h`,
        `WS_OVERLAPPEDWINDOW EQU 00CF0000h`,
        ``,
        `.DATA`,
        `    szClassName BYTE "${ir.appIdent}AsmClass", 0`,
        `    szTitle     BYTE "${safeStr(ir.title)}", 0`,
        `    szStatic    BYTE "STATIC", 0`,
        `    szButton    BYTE "BUTTON", 0`,
        `    szStatusOk  BYTE "All ${ir.invariants.length} Lean 4 invariants verified", 0`,
        `    szStatusErr BYTE "Invariant violation detected", 0`,
        `    g_hInst     QWORD 0`,
        ...ir.states.map(
          (s) => `    g_${s.snake} QWORD ${s.leanType === 'Bool' ? (s.initValue ? 1 : 0) : Number(s.initValue) || 0} ; ${s.leanType}`
        ),
        ...flatViews.map((v, i) => `    szCtl_${i} BYTE "${safeStr(v.label)}", 0`),
        ``,
        `.CODE`,
        ...ir.computeds.flatMap((c) => [
          `Compute_${c.pascal} PROC`,
          ...compileExprToX64(c.expr, ir, 'masm', seq),
          `    ret`,
          `Compute_${c.pascal} ENDP`,
          ``
        ]),
        `CheckInvariants PROC`,
        ...emitInvariantsBody(),
        `CheckInvariants ENDP`,
        ``,
        ...ir.actions.flatMap((a, i) => [
          `Action_${a.pascal} PROC`,
          ...emitActionBody(a, `done_act_${i}`),
          `Action_${a.pascal} ENDP`,
          ``
        ]),
        `SyncControls PROC`,
        `    push rbx`,
        `    sub rsp, 32`,
        `    mov rbx, rcx`,
        `    call CheckInvariants`,
        `    mov rcx, rbx`,
        `    mov edx, 1000`,
        `    lea r8, szStatusOk`,
        `    lea r9, szStatusErr`,
        `    test rax, rax`,
        `    cmovz r8, r9`,
        `    call SetDlgItemTextA`,
        `    add rsp, 32`,
        `    pop rbx`,
        `    ret`,
        `SyncControls ENDP`,
        ``,
        `WndProc PROC`,
        `    ; RCX=hwnd, RDX=uMsg, R8=wParam, R9=lParam`,
        `    sub rsp, 104`,
        `    cmp edx, WM_CREATE`,
        `    jne check_destroy`,
        `    mov [rsp+96], rcx`,
        ...flatViews.slice(0, 12).flatMap((v, i) => {
          const cid = v.viewKind === 'button' && v.boundAction ? 1010 + ir.actions.findIndex((a) => a.id === v.boundAction!.id) : 1200 + i;
          return [
            `    xor ecx, ecx`,
            `    lea rdx, ${v.viewKind === 'button' ? 'szButton' : 'szStatic'}`,
            `    lea r8, szCtl_${i}`,
            `    mov r9d, WS_CHILD OR WS_VISIBLE`,
            `    mov qword ptr [rsp+32], 16`,
            `    mov qword ptr [rsp+40], ${16 + i * 32}`,
            `    mov qword ptr [rsp+48], 280`,
            `    mov qword ptr [rsp+56], 26`,
            `    mov rax, [rsp+96]`,
            `    mov [rsp+64], rax`,
            `    mov qword ptr [rsp+72], ${cid}`,
            `    mov rax, g_hInst`,
            `    mov [rsp+80], rax`,
            `    mov qword ptr [rsp+88], 0`,
            `    call CreateWindowExA`
          ];
        }),
        `    mov rcx, [rsp+96]`,
        `    call SyncControls`,
        `    xor eax, eax`,
        `    add rsp, 104`,
        `    ret`,
        `check_destroy:`,
        `    cmp edx, WM_DESTROY`,
        `    jne check_cmd`,
        `    xor ecx, ecx`,
        `    call PostQuitMessage`,
        `    xor eax, eax`,
        `    add rsp, 104`,
        `    ret`,
        `check_cmd:`,
        `    cmp edx, WM_COMMAND`,
        `    jne default_proc`,
        ...ir.actions.flatMap((a, i) => [
          `    mov eax, r8d`,
          `    and eax, 0FFFFh`,
          `    cmp eax, ${1010 + i}`,
          `    jne next_cmd_${i}`,
          `    mov [rsp+96], rcx`,
          `    call Action_${a.pascal}`,
          `    mov rcx, [rsp+96]`,
          `    call SyncControls`,
          `    xor eax, eax`,
          `    add rsp, 104`,
          `    ret`,
          `next_cmd_${i}:`
        ]),
        `default_proc:`,
        `    call DefWindowProcA`,
        `    add rsp, 104`,
        `    ret`,
        `WndProc ENDP`,
        ``,
        `WinMain PROC`,
        `    sub rsp, 200`,
        `    xor rcx, rcx`,
        `    call GetModuleHandleA`,
        `    mov g_hInst, rax`,
        `    mov dword ptr [rsp+96], 80`,
        `    mov dword ptr [rsp+100], 3`,
        `    lea rdx, WndProc`,
        `    mov [rsp+104], rdx`,
        `    mov qword ptr [rsp+112], 0`,
        `    mov [rsp+120], rax`,
        `    mov qword ptr [rsp+128], 0`,
        `    mov qword ptr [rsp+136], 0`,
        `    mov qword ptr [rsp+144], 6`,
        `    mov qword ptr [rsp+152], 0`,
        `    lea rdx, szClassName`,
        `    mov [rsp+160], rdx`,
        `    mov qword ptr [rsp+168], 0`,
        `    lea rcx, [rsp+96]`,
        `    call RegisterClassExA`,
        `    xor ecx, ecx`,
        `    lea rdx, szClassName`,
        `    lea r8, szTitle`,
        `    mov r9d, WS_OVERLAPPEDWINDOW`,
        `    mov qword ptr [rsp+32], 100`,
        `    mov qword ptr [rsp+40], 100`,
        `    mov qword ptr [rsp+48], 460`,
        `    mov qword ptr [rsp+56], ${Math.max(360, flatViews.length * 36 + 100)}`,
        `    mov qword ptr [rsp+64], 0`,
        `    mov qword ptr [rsp+72], 0`,
        `    mov rax, g_hInst`,
        `    mov [rsp+80], rax`,
        `    mov qword ptr [rsp+88], 0`,
        `    call CreateWindowExA`,
        `    mov rbx, rax`,
        `    mov rcx, rbx`,
        `    mov edx, 5`,
        `    call ShowWindow`,
        `    mov rcx, rbx`,
        `    call UpdateWindow`,
        `msg_loop:`,
        `    lea rcx, [rsp+96]`,
        `    xor edx, edx`,
        `    xor r8d, r8d`,
        `    xor r9d, r9d`,
        `    call GetMessageA`,
        `    test eax, eax`,
        `    jle msg_quit`,
        `    lea rcx, [rsp+96]`,
        `    call TranslateMessage`,
        `    lea rcx, [rsp+96]`,
        `    call DispatchMessageA`,
        `    jmp msg_loop`,
        `msg_quit:`,
        `    xor ecx, ecx`,
        `    call ExitProcess`,
        `WinMain ENDP`,
        `END`
      ].join('\n');

  return { ir, assembler, asm };
}

export const win32AsmCodegenPlugin: CodegenPlugin = {
  id: 'win32_asm',
  label: 'Win32 Assembly (x86-64 MASM / NASM)',
  shortLabel: 'Win32 ASM',
  icon: '⚡',
  category: 'systems',
  platformSummary: 'Windows x86-64 Bare-Metal · Win32 API Assembly (MASM / NASM / FASM)',
  aliases: ['asm', 'masm', 'nasm', 'assembly'],
  language: 'asm',
  fileExtension: '.asm',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'assembler',
      label: 'Assembler Syntax',
      defaultValue: 'masm',
      choices: [
        { value: 'masm', label: 'MASM64 (ml64.exe)' },
        { value: 'nasm', label: 'NASM (x86-64 Win64)' },
        { value: 'fasm', label: 'FASM (Flat Assembler)' }
      ]
    }
  ],
  getFileName: (g) => `${sanitizeIdent(g.title || 'App', 'App')}_win32.asm`,
  highlightLine: highlightAsmLine,
  generateSingle: (g, o) => generateWin32AsmBundle(g, o).asm,
  generateProject(graph, options) {
    const b = generateWin32AsmBundle(graph, options);
    const buildBat =
      b.assembler === 'fasm'
        ? `@echo off\nfasm ${b.ir.appIdent}_win32.asm ${b.ir.appIdent}.exe\n`
        : b.assembler === 'nasm'
          ? `@echo off\nnasm -f win64 ${b.ir.appIdent}_win32.asm -o ${b.ir.appIdent}.obj\nlink ${b.ir.appIdent}.obj kernel32.lib user32.lib /SUBSYSTEM:WINDOWS /ENTRY:WinMain /OUT:${b.ir.appIdent}.exe\n`
          : `@echo off\nml64 /c /Fo${b.ir.appIdent}.obj ${b.ir.appIdent}_win32.asm\nlink ${b.ir.appIdent}.obj kernel32.lib user32.lib /SUBSYSTEM:WINDOWS /ENTRY:WinMain /OUT:${b.ir.appIdent}.exe\n`;
    return {
      [`${b.ir.appIdent}_win32.asm`]: b.asm,
      'build.bat': buildBat,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (Win32 x86-64 Assembly · ${b.assembler.toUpperCase()})\n\nBuild on Windows x64 with \`build.bat\`.\n`
    };
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-win32-asm`, win32AsmCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    if (!screens.length) return {};
    const out = win32AsmCodegenPlugin.generateProject!(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateWin32AsmBundle(s.graph, options);
      out[`screens/${b.ir.appIdent}_win32.asm`] = b.asm;
    }
    return out;
  }
};

/* =========================================================================
 * 2. COBOL (GnuCOBOL / IBM Enterprise COBOL · SCREEN SECTION TUI + Reducer)
 * ========================================================================= */

function transpileAstToCobol(ast: ExprAst, ir: CodegenGraphIR, cobIdent: (s: string) => string): string {
  switch (ast.kind) {
    case 'literal':
      if (ast.valueType === 'number') return String(Math.trunc(Number(ast.value) || 0));
      if (ast.valueType === 'boolean') return ast.value ? '1' : '0';
      return quotedCobolString(String(ast.value));
    case 'ident': {
      const st = ir.stateByName.get(ast.name) ?? ir.states.find((s) => s.ident === ast.name || s.camel === ast.name || s.snake === ast.name);
      if (st) return `WS-${cobIdent(st.name)}`;
      const cmp = ir.computedByName.get(ast.name) ?? ir.computeds.find((c) => c.ident === ast.name || c.camel === ast.name || c.snake === ast.name);
      if (cmp) return `WS-${cobIdent(cmp.name)}`;
      return '0';
    }
    case 'unary':
      if (ast.op === '-') return `(-1 * (${transpileAstToCobol(ast.arg, ir, cobIdent)}))`;
      if (ast.op === '!') return `NOT (${transpileAstToCobol(ast.arg, ir, cobIdent)} = 1)`;
      return transpileAstToCobol(ast.arg, ir, cobIdent);
    case 'binary': {
      const l = transpileAstToCobol(ast.left, ir, cobIdent);
      const r = transpileAstToCobol(ast.right, ir, cobIdent);
      switch (ast.op) {
        case '==':
        case '===':
          return `(${l} = ${r})`;
        case '!=':
        case '!==':
          return `(${l} NOT = ${r})`;
        case '&&': return `(${l} AND ${r})`;
        case '||': return `(${l} OR ${r})`;
        case '=>': return `((NOT (${l})) OR (${r}))`;
        case '%': return `FUNCTION MOD(${l}, ${r})`;
        default: return `(${l} ${ast.op} ${r})`;
      }
    }
    case 'call': {
      const calleeName = ast.callee.kind === 'ident' ? ast.callee.name : ast.callee.kind === 'member' ? ast.callee.property : '';
      const fn = calleeName.toLowerCase();
      const args = ast.args.map((a) => transpileAstToCobol(a, ir, cobIdent)).join(', ');
      if (fn === 'max') return `FUNCTION MAX(${args})`;
      if (fn === 'min') return `FUNCTION MIN(${args})`;
      if (fn === 'abs') return `FUNCTION ABS(${args})`;
      return '0';
    }
    case 'ternary':
      return transpileAstToCobol(ast.consequent, ir, cobIdent);
    case 'member':
      return transpileAstToCobol(ast.object, ir, cobIdent);
  }
}

function transpileExprToCobol(expr: string, ir: CodegenGraphIR, cobIdent: (s: string) => string): string {
  try {
    return transpileAstToCobol(ExprEngine.parse(expr), ir, cobIdent);
  } catch {
    return '0';
  }
}

export function generateCobolBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const format = options?.sourceFormat === 'fixed' ? 'fixed' : 'free';
  const isIbm = options?.dialect === 'ibm';
  const dialect = isIbm ? 'IBM Enterprise COBOL' : 'GnuCOBOL 3.2';
  const pad = format === 'fixed' ? '       ' : '';
  const cmt = (text: string) => (format === 'fixed' ? `      * ${text}` : `*> ${text}`);
  const cobIdent = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'VAL';
  const progId = cobIdent(ir.appIdent).slice(0, 28);

  const wsLines = [
    ...ir.states.map((s) => {
      const pic =
        s.leanType === 'String'
          ? `PIC X(40) VALUE ${quotedCobolString(String(s.initValue))}`
          : s.leanType === 'Bool'
            ? `PIC 9 VALUE ${s.initValue ? '1' : '0'}`
            : `PIC S9(9) VALUE ${Number(s.initValue) || 0}`;
      return `${pad}01 WS-${cobIdent(s.name)} ${pic}.`;
    }),
    ...ir.computeds.map(
      (c) => `${pad}01 WS-${cobIdent(c.name)} PIC ${c.leanType === 'String' ? 'X(40)' : c.leanType === 'Bool' ? '9' : 'S9(9)'} VALUE ${c.leanType === 'String' ? 'SPACES' : '0'}.`
    ),
    `${pad}01 WS-USER-CHOICE PIC X(2) VALUE SPACES.`,
    `${pad}01 WS-INV-OK PIC 9 VALUE 1.`,
    `${pad}01 WS-INVARIANT-MSG PIC X(48) VALUE "All ${ir.invariants.length} Lean 4 invariants verified".`
  ];

  let scrLine = 4;
  const screenItems: string[] = [
    `${pad}    05 BLANK SCREEN.`,
    `${pad}    05 LINE 2 COL 4 VALUE ${quotedCobolString(ir.title.slice(0, 56))} HIGHLIGHT.`
  ];
  for (const s of ir.states) {
    screenItems.push(
      `${pad}    05 LINE ${scrLine} COL 4 VALUE "${s.pascal}:".`,
      `${pad}    05 LINE ${scrLine} COL 24 ${s.leanType === 'String' ? 'PIC X(30)' : s.leanType === 'Bool' ? 'PIC 9' : 'PIC S9(9)'} USING WS-${cobIdent(s.name)}.`
    );
    scrLine += 2;
  }
  for (const c of ir.computeds) {
    screenItems.push(
      `${pad}    05 LINE ${scrLine} COL 4 VALUE "${c.pascal}:".`,
      `${pad}    05 LINE ${scrLine} COL 24 ${c.leanType === 'String' ? 'PIC X(30)' : c.leanType === 'Bool' ? 'PIC 9' : 'PIC S9(9)'} FROM WS-${cobIdent(c.name)} HIGHLIGHT.`
    );
    scrLine += 2;
  }
  ir.actions.forEach((a, i) => {
    screenItems.push(`${pad}    05 LINE ${scrLine} COL 4 VALUE "[${i + 1}] ${a.pascal}".`);
    scrLine += 1;
  });
  screenItems.push(
    `${pad}    05 LINE ${scrLine + 1} COL 4 VALUE "[Q] Quit · Choice:".`,
    `${pad}    05 LINE ${scrLine + 1} COL 24 PIC X(2) USING WS-USER-CHOICE.`,
    `${pad}    05 LINE ${scrLine + 3} COL 4 PIC X(48) FROM WS-INVARIANT-MSG REVERSE-VIDEO.`
  );

  const cobol = [
    ...(format === 'free' ? [`>>SOURCE FORMAT FREE`] : []),
    cmt(`Auto-generated by LeanUI COBOL CodeGen (${dialect})`),
    cmt(`Spec: ${ir.title.replace(/\r?\n/g, ' ')}`),
    `${pad}IDENTIFICATION DIVISION.`,
    `${pad}PROGRAM-ID. ${progId}.`,
    ``,
    `${pad}DATA DIVISION.`,
    `${pad}WORKING-STORAGE SECTION.`,
    ...wsLines,
    ...(!isIbm
      ? [
          ``,
          `${pad}SCREEN SECTION.`,
          `${pad}01 MAIN-SCREEN.`,
          ...screenItems
        ]
      : []),
    ``,
    `${pad}PROCEDURE DIVISION.`,
    `${pad}MAIN-LOOP.`,
    `${pad}    PERFORM UNTIL WS-USER-CHOICE = "Q" OR WS-USER-CHOICE = "q"`,
    `${pad}        PERFORM RECOMPUTE-DERIVED`,
    `${pad}        PERFORM CHECK-INVARIANTS`,
    ...(isIbm
      ? [
          `${pad}        DISPLAY ${quotedCobolString(`=== ${ir.title.slice(0, 48)} ===`)}`,
          ...ir.states.map((s) => `${pad}        DISPLAY "${s.pascal}: " WS-${cobIdent(s.name)}`),
          ...ir.computeds.map((c) => `${pad}        DISPLAY "${c.pascal}: " WS-${cobIdent(c.name)}`),
          `${pad}        DISPLAY WS-INVARIANT-MSG`,
          ...ir.actions.map((a, i) => `${pad}        DISPLAY "[${i + 1}] ${a.pascal}"`),
          `${pad}        DISPLAY "[Q] Quit - Enter choice:"`,
          `${pad}        ACCEPT WS-USER-CHOICE`
        ]
      : [
          `${pad}        DISPLAY MAIN-SCREEN`,
          `${pad}        ACCEPT MAIN-SCREEN`
        ]),
    `${pad}        EVALUATE FUNCTION TRIM(WS-USER-CHOICE)`,
    ...ir.actions.flatMap((a, i) => [
      `${pad}            WHEN "${i + 1}"`,
      `${pad}                PERFORM ACTION-${cobIdent(a.name)}`
    ]),
    `${pad}            WHEN OTHER`,
    `${pad}                CONTINUE`,
    `${pad}        END-EVALUATE`,
    `${pad}    END-PERFORM.`,
    `${pad}    STOP RUN.`,
    ``,
    `${pad}RECOMPUTE-DERIVED.`,
    ...(ir.computeds.length
      ? ir.computeds.flatMap((c) => {
          const rhs = transpileExprToCobol(c.expr, ir, cobIdent);
          const wsName = `WS-${cobIdent(c.name)}`;
          if (c.leanType === 'String') return [`${pad}    MOVE ${rhs} TO ${wsName}.`];
          if (c.leanType === 'Bool') {
            return [
              `${pad}    IF ${rhs}`,
              `${pad}        MOVE 1 TO ${wsName}`,
              `${pad}    ELSE`,
              `${pad}        MOVE 0 TO ${wsName}`,
              `${pad}    END-IF.`
            ];
          }
          return [`${pad}    COMPUTE ${wsName} = ${rhs}.`];
        })
      : [`${pad}    CONTINUE.`]),
    ``,
    ...ir.actions.flatMap((a) => {
      const assignStmts = a.assignments
        .filter((x) => x.targetField)
        .flatMap((x) => {
          const tf = x.targetField!;
          const rhs = transpileExprToCobol(x.expr, ir, cobIdent);
          const wsName = `WS-${cobIdent(tf.name)}`;
          if (tf.leanType === 'String') return [`${pad}    MOVE ${rhs} TO ${wsName}`];
          if (tf.leanType === 'Bool') {
            return [
              `${pad}    IF ${rhs}`,
              `${pad}        MOVE 1 TO ${wsName}`,
              `${pad}    ELSE`,
              `${pad}        MOVE 0 TO ${wsName}`,
              `${pad}    END-IF`
            ];
          }
          const stmt = `${pad}    COMPUTE ${wsName} = ${rhs}`;
          return tf.leanType === 'Nat'
            ? [stmt, `${pad}    IF ${wsName} < 0 MOVE 0 TO ${wsName} END-IF`]
            : [stmt];
        });
      const body = a.guardExpr
        ? [
            `${pad}    IF ${transpileExprToCobol(a.guardExpr, ir, cobIdent)}`,
            ...(assignStmts.length ? assignStmts : [`${pad}        CONTINUE`]),
            `${pad}    END-IF.`
          ]
        : [...(assignStmts.length ? assignStmts.map((s, idx) => (idx === assignStmts.length - 1 ? `${s}.` : s)) : [`${pad}    CONTINUE.`])];
      return [
        `${pad}ACTION-${cobIdent(a.name)}.`,
        ...body,
        `${pad}    PERFORM RECOMPUTE-DERIVED.`,
        `${pad}    PERFORM CHECK-INVARIANTS.`,
        ``
      ];
    }),
    `${pad}CHECK-INVARIANTS.`,
    `${pad}    MOVE 1 TO WS-INV-OK.`,
    ...ir.invariants.map(
      (inv) => `${pad}    IF NOT (${transpileExprToCobol(inv.expr, ir, cobIdent)}) MOVE 0 TO WS-INV-OK END-IF.`
    ),
    `${pad}    IF WS-INV-OK = 1`,
    `${pad}        MOVE "All ${ir.invariants.length} Lean 4 invariants verified" TO WS-INVARIANT-MSG`,
    `${pad}    ELSE`,
    `${pad}        MOVE "Invariant violation detected" TO WS-INVARIANT-MSG`,
    `${pad}    END-IF.`
  ].join('\n');

  return { ir, format, isIbm, cobol };
}

export const cobolCodegenPlugin: CodegenPlugin = {
  id: 'cobol',
  label: 'COBOL (GnuCOBOL / Enterprise)',
  shortLabel: 'COBOL',
  icon: '▤',
  category: 'systems',
  platformSummary: 'Mainframe & POSIX · ISO COBOL 2014 · SCREEN SECTION TUI',
  aliases: ['gnucobol', 'cob'],
  language: 'cobol',
  fileExtension: '.cob',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'sourceFormat',
      label: 'COBOL Format',
      defaultValue: 'free',
      choices: [
        { value: 'free', label: 'Free Format (ISO 2014)' },
        { value: 'fixed', label: 'Fixed Column 72 (IBM)' }
      ]
    },
    {
      key: 'dialect',
      label: 'Dialect',
      defaultValue: 'gnucobol',
      choices: [
        { value: 'gnucobol', label: 'GnuCOBOL 3.2' },
        { value: 'ibm', label: 'IBM Enterprise COBOL' }
      ]
    }
  ],
  getFileName: (g) => `${sanitizeIdent(g.title || 'App', 'App')}.cob`,
  highlightLine: highlightCobolLine,
  generateSingle: (g, o) => generateCobolBundle(g, o).cobol,
  generateProject(graph, options) {
    const b = generateCobolBundle(graph, options);
    const flag = b.format === 'free' ? '-free' : '-fixed';
    return {
      [`${b.ir.appIdent}.cob`]: b.cobol,
      'Makefile': `all:\n\tcobc -x ${flag} ${b.ir.appIdent}.cob -o ${b.ir.appSnake}\n`,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (COBOL · SCREEN SECTION Interactive App)\n\nCompile & run with GnuCOBOL:\n\`\`\`bash\nmake && ./${b.ir.appSnake}\n\`\`\`\n`
    };
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-cobol`, cobolCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    if (!screens.length) return {};
    const out = cobolCodegenPlugin.generateProject!(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateCobolBundle(s.graph, options);
      out[`screens/${b.ir.appIdent}.cob`] = b.cobol;
    }
    return out;
  }
};

/* =========================================================================
 * 3. FORTRAN (Modern Fortran 2018/2023 + gtk-fortran GUI / Terminal Driver)
 * ========================================================================= */

export function generateFortranBundle(graph: SpecGraph, options?: Record<string, unknown>) {
  const ir = buildCodegenGraphIR(graph);
  const uiDriver = options?.uiDriver === 'gtk_fortran' ? 'gtk_fortran' : 'terminal';
  const fType = (t: string) =>
    t === 'Bool' ? 'logical' : t === 'String' ? 'character(len=64)' : 'integer';
  const fLit = (val: string | number | boolean, t: string) =>
    t === 'Bool' ? (val ? '.true.' : '.false.') : t === 'String' ? quotedFortranString(String(val)) : String(Number(val) || 0);

  const modName = `${ir.appSnake}_vm`;

  const fortran = [
    `! Auto-generated by LeanUI Modern Fortran 2018 CodeGen (${uiDriver === 'gtk_fortran' ? 'gtk-fortran Native GUI' : 'Interactive Terminal UI'})`,
    `! Spec: ${ir.title} (${ir.states.length} states, ${ir.computeds.length} computed, ${ir.actions.length} actions, ${ir.invariants.length} invariants)`,
    `module ${modName}`,
    `  implicit none`,
    `  private`,
    `  public :: ${ir.appSnake}_state_t, check_invariants${ir.computeds.map((c) => `, compute_${c.snake}`).join('')}${ir.actions.map((a) => `, action_${a.snake}`).join('')}`,
    ``,
    `  type :: ${ir.appSnake}_state_t`,
    ...ir.states.map((s) => `    ${fType(s.leanType)} :: ${s.snake} = ${fLit(s.initValue, s.leanType)}`),
    `  end type ${ir.appSnake}_state_t`,
    ``,
    `contains`,
    ...ir.computeds.flatMap((c) => {
      const expr = transpileExprToFortran(c.expr, ir, c.leanType, 'st%');
      return [
        ``,
        `  pure function compute_${c.snake}(st) result(res)`,
        `    type(${ir.appSnake}_state_t), intent(in) :: st`,
        `    ${fType(c.leanType)} :: res`,
        `    res = ${expr}`,
        `  end function compute_${c.snake}`
      ];
    }),
    ...ir.actions.flatMap((a) => [
      ``,
      `  pure subroutine action_${a.snake}(st)`,
      `    type(${ir.appSnake}_state_t), intent(inout) :: st`,
      ...(a.guardExpr ? [`    if (.not. (${transpileExprToFortran(a.guardExpr, ir, 'Bool', 'st%')})) return`] : []),
      ...a.assignments
        .filter((x) => x.targetField)
        .map((x) => {
          const rhs = transpileExprToFortran(x.expr, ir, x.targetField!.leanType, 'st%');
          return `    st%${x.targetField!.snake} = ${rhs}`;
        }),
      `  end subroutine action_${a.snake}`
    ]),
    ``,
    `  pure function check_invariants(st) result(ok)`,
    `    type(${ir.appSnake}_state_t), intent(in) :: st`,
    `    logical :: ok`,
    `    ok = .true.`,
    ...ir.invariants.map((inv) => `    ! Invariant: ${inv.name}\n    ok = ok .and. (${transpileExprToFortran(inv.expr, ir, 'Bool', 'st%')})`),
    `  end function check_invariants`,
    `end module ${modName}`,
    ...(uiDriver === 'gtk_fortran'
      ? [
          ``,
          `module ${ir.appSnake}_gtk_ffi`,
          `  use, intrinsic :: iso_c_binding`,
          `  implicit none`,
          `  interface`,
          `    subroutine gtk_init() bind(C, name="gtk_init")`,
          `    end subroutine gtk_init`,
          `    function gtk_window_new() bind(C, name="gtk_window_new") result(win)`,
          `      import :: c_ptr`,
          `      type(c_ptr) :: win`,
          `    end function gtk_window_new`,
          `    subroutine gtk_window_set_title(win, title) bind(C, name="gtk_window_set_title")`,
          `      import :: c_ptr, c_char`,
          `      type(c_ptr), value :: win`,
          `      character(kind=c_char), intent(in) :: title(*)`,
          `    end subroutine gtk_window_set_title`,
          `    subroutine gtk_window_present(win) bind(C, name="gtk_window_present")`,
          `      import :: c_ptr`,
          `      type(c_ptr), value :: win`,
          `    end subroutine gtk_window_present`,
          `  end interface`,
          `end module ${ir.appSnake}_gtk_ffi`
        ]
      : []),
    ``,
    `program ${ir.appSnake}_main`,
    `  use ${modName}`,
    ...(uiDriver === 'gtk_fortran' ? [`  use, intrinsic :: iso_c_binding`, `  use ${ir.appSnake}_gtk_ffi`] : []),
    `  implicit none`,
    `  type(${ir.appSnake}_state_t) :: state`,
    ...(uiDriver === 'gtk_fortran' ? [`  type(c_ptr) :: main_win`] : []),
    `  integer :: choice`,
    ...(uiDriver === 'gtk_fortran'
      ? [
          `  call gtk_init()`,
          `  main_win = gtk_window_new()`,
          `  call gtk_window_set_title(main_win, ${quotedFortranString(ir.title)} // c_null_char)`,
          `  call gtk_window_present(main_win)`
        ]
      : []),
    `  print '(A)', ${quotedFortranString(`=== ${ir.title} (LeanUI Fortran) ===`)}`,
    `  do`,
    ...ir.states.map((s) => `    print *, "${s.pascal} =", state%${s.snake}`),
    ...ir.computeds.map((c) => `    print *, "${c.pascal} =", compute_${c.snake}(state)`),
    `    print *, "Invariants OK:", check_invariants(state)`,
    ...ir.actions.map((a, i) => `    print '(A)', "  [${i + 1}] ${a.pascal}"`),
    `    print '(A)', "  [0] Quit"`,
    `    read(*, *, err=99, end=99) choice`,
    `    if (choice == 0) exit`,
    `    select case (choice)`,
    ...ir.actions.map((a, i) => `    case (${i + 1}); call action_${a.snake}(state)`),
    `    end select`,
    `  end do`,
    `99 continue`,
    `end program ${ir.appSnake}_main`
  ].join('\n');

  return { ir, uiDriver, fortran };
}

export const fortranCodegenPlugin: CodegenPlugin = {
  id: 'fortran',
  label: 'Fortran (Modern Fortran / gtk-fortran)',
  shortLabel: 'Fortran',
  icon: 'ƒ',
  category: 'systems',
  platformSummary: 'Scientific & HPC · Fortran 2018/2023 + fpm / CMake / gtk-fortran',
  aliases: ['f90', 'f2018'],
  language: 'fortran',
  fileExtension: '.f90',
  mimeType: 'text/plain;charset=utf-8',
  supportsProjectZip: true,
  supportsSolutionZip: true,
  optionsSchema: [
    {
      key: 'uiDriver',
      label: 'UI Driver',
      defaultValue: 'terminal',
      choices: [
        { value: 'terminal', label: 'Interactive Terminal UI' },
        { value: 'gtk_fortran', label: 'gtk-fortran Native GUI' }
      ]
    }
  ],
  getFileName: (g) => `${sanitizeIdent(g.title || 'App', 'App')}.f90`,
  highlightLine: highlightFortranLine,
  generateSingle: (g, o) => generateFortranBundle(g, o).fortran,
  generateProject(graph, options) {
    const b = generateFortranBundle(graph, options);
    const isGtk = b.uiDriver === 'gtk_fortran';
    const fpmToml = [
      `name = "${b.ir.appSlug}"`,
      `version = "0.1.0"`,
      `[build]`,
      `auto-executables = true`,
      ...(isGtk ? [`link = ["gtk-4"]`] : [])
    ].join('\n') + '\n';
    const cmake = isGtk
      ? [
          `cmake_minimum_required(VERSION 3.20)`,
          `project(${b.ir.appIdent}Fortran LANGUAGES Fortran)`,
          `find_package(PkgConfig REQUIRED)`,
          `pkg_check_modules(GTK4 REQUIRED gtk4)`,
          `add_executable(${b.ir.appSnake} app/${b.ir.appSnake}.f90)`,
          `target_link_libraries(${b.ir.appSnake} PRIVATE \${GTK4_LIBRARIES})`
        ].join('\n') + '\n'
      : `cmake_minimum_required(VERSION 3.20)\nproject(${b.ir.appIdent}Fortran LANGUAGES Fortran)\nadd_executable(${b.ir.appSnake} app/${b.ir.appSnake}.f90)\n`;
    return {
      [`app/${b.ir.appSnake}.f90`]: b.fortran,
      'fpm.toml': fpmToml,
      'CMakeLists.txt': cmake,
      [`Spec/${b.ir.appIdent}.lean`]: generateLeanSpec(graph, { importLeanUI: true }),
      'README.md': `# ${b.ir.title} (Modern Fortran 2018${isGtk ? ' · gtk-fortran' : ''})\n\nCompile with gfortran or fpm:\n\`\`\`bash\ngfortran -O2 app/${b.ir.appSnake}.f90 -o ${b.ir.appSnake}${isGtk ? ' $(pkg-config --libs gtk4)' : ''} && ./${b.ir.appSnake}\n\`\`\`\n`
    };
  },
  generateProjectZip: (g, o) => buildPrefixedZipArchive(`${toKebabSlug(sanitizeIdent(g.title || 'App', 'App'))}-fortran`, fortranCodegenPlugin.generateProject!(g, o)),
  generateSolutionProject(solution, options) {
    const screens = collectSolutionScreens(solution);
    if (!screens.length) return {};
    const out = fortranCodegenPlugin.generateProject!(screens[0].graph, options);
    for (const s of screens.slice(1)) {
      const b = generateFortranBundle(s.graph, options);
      out[`app/${b.ir.appSnake}.f90`] = b.fortran;
    }
    return out;
  }
};
