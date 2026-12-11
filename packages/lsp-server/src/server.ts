/**
 * Reusable LSP 3.17 Language Server for the LeanUI Graph Language (`.lui`).
 *
 * Implements standard LSP 3.17 JSON-RPC 2.0 protocol over any transport (STDIO, WebWorker, IPC)
 * plus LeanUI-specific verification extensions (`leanui/verifyFullPipeline`, `leanui/exportGraphJson`,
 * `leanui/importGraphJson`) connecting `.lui` directly to `@leanui/verifier`, Proof-Carrying LLVM IR,
 * Alive2 BitVec 64 Translation Validation, Constant-Time/WCET, GraphIR, and Lean 4 proofs!
 */
import {
  LUI_SEMANTIC_TOKEN_MODIFIERS,
  LUI_SEMANTIC_TOKEN_TYPES,
  auditLlvmSecurityAndWcet,
  compileLuiFullPipeline,
  compileLuiToSpecGraph,
  convertLlvmIrToLean,
  getLuiCodeActions,
  getLuiCodeLenses,
  getLuiCompletions,
  getLuiDefinition,
  getLuiDiagnostics,
  getLuiDocumentSymbols,
  getLuiFoldingRanges,
  getLuiFormatEdits,
  getLuiHover,
  getLuiInlayHints,
  getLuiReferences,
  getLuiRenameEdits,
  getLuiSemanticTokens,
  prepareLuiRename,
  printSpecGraphToLui,
  runLlvmIrPasses,
  validateLlvmPassRefinement,
  type LspDiagnostic,
  type LspPosition,
  type LspRange,
  type SpecGraph
} from '@leanui/core';
import { verifyGraph } from '@leanui/verifier';
import { defaultCodegenRegistry, generateLeanSpec } from '@leanui/codegen';

export interface JsonRpcMessage {
  jsonrpc: '2.0';
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export interface LspServerOptions {
  onNotification?: (msg: JsonRpcMessage) => void;
}

export class LeanUILspServer {
  private readonly documents = new Map<string, { text: string; version: number }>();
  private readonly onNotification?: (msg: JsonRpcMessage) => void;
  private shutdownRequested = false;

  constructor(options: LspServerOptions = {}) {
    this.onNotification = options.onNotification;
  }

  public getDocumentText(uri: string): string {
    return this.documents.get(uri)?.text ?? '';
  }

  public listOpenDocumentUris(): string[] {
    return [...this.documents.keys()];
  }

  private emitDiagnostics(uri: string, text: string): LspDiagnostic[] {
    const luiDiags = getLuiDiagnostics(text);
    const compiled = compileLuiToSpecGraph(text);
    const merged: LspDiagnostic[] = [...luiDiags];

    // Also surface static @leanui/verifier invariant / type / safety diagnostics directly in editor!
    if (compiled.ok && compiled.graph.nodes.length > 0) {
      const ver = verifyGraph(compiled.graph);
      for (const vd of ver.diagnostics) {
        if (vd.severity !== 'error' && vd.severity !== 'warning') continue;
        const span = vd.nodeId
          ? compiled.sourceMap.nodeIdToSpan.get(vd.nodeId)
          : vd.edgeId
            ? compiled.sourceMap.edgeIdToSpan.get(vd.edgeId)
            : compiled.ast.titleSpan;
        const r: LspRange = span
          ? { start: { line: span.start.line, character: span.start.character }, end: { line: span.end.line, character: span.end.character } }
          : { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } };
        merged.push({
          range: r,
          severity: vd.severity === 'error' ? 1 : 2,
          code: vd.code,
          source: 'leanui-lui',
          message: `[Verifier] ${vd.message}`
        });
      }
    }

    this.onNotification?.({
      jsonrpc: '2.0',
      method: 'textDocument/publishDiagnostics',
      params: { uri, diagnostics: merged }
    });
    return merged;
  }

  public handleMessage(msg: JsonRpcMessage): JsonRpcMessage | null {
    const method = msg.method;
    const params = (msg.params ?? {}) as Record<string, unknown>;
    const hasId = msg.id !== undefined && msg.id !== null;

    const reply = (result: unknown): JsonRpcMessage | null =>
      hasId ? { jsonrpc: '2.0', id: msg.id, result } : null;
    const errorReply = (code: number, message: string): JsonRpcMessage | null =>
      hasId ? { jsonrpc: '2.0', id: msg.id, error: { code, message } } : null;

    if (!method) return null;

    switch (method) {
      case 'initialize':
        return reply({
          serverInfo: {
            name: 'leanui-lsp',
            version: '0.1.0'
          },
          capabilities: {
            textDocumentSync: {
              openClose: true,
              change: 1, // Full sync
              save: { includeText: true }
            },
            completionProvider: {
              triggerCharacters: ['.', '@', ':', ' ', '>'],
              resolveProvider: false
            },
            hoverProvider: true,
            definitionProvider: true,
            referencesProvider: true,
            renameProvider: { prepareProvider: true },
            documentSymbolProvider: true,
            documentFormattingProvider: true,
            foldingRangeProvider: true,
            codeActionProvider: {
              codeActionKinds: ['quickfix', 'refactor', 'refactor.extract', 'refactor.inline', 'refactor.rewrite', 'source.format']
            },
            codeLensProvider: { resolveProvider: false },
            executeCommandProvider: {
              commands: [
                'leanui.proveLuiPipeline',
                'leanui.compileLuiToLlvm',
                'leanui.syncLuiToCanvas',
                'leanui.verifyTheorem'
              ]
            },
            inlayHintProvider: true,
            semanticTokensProvider: {
              legend: {
                tokenTypes: [...LUI_SEMANTIC_TOKEN_TYPES],
                tokenModifiers: [...LUI_SEMANTIC_TOKEN_MODIFIERS]
              },
              full: true
            }
          }
        });

      case 'initialized':
        return null;

      case 'shutdown':
        this.shutdownRequested = true;
        return reply(null);

      case 'exit':
        return null;

      case 'textDocument/didOpen': {
        const td = params.textDocument as { uri: string; text: string; version?: number } | undefined;
        if (td?.uri) {
          this.documents.set(td.uri, { text: td.text ?? '', version: td.version ?? 1 });
          this.emitDiagnostics(td.uri, td.text ?? '');
        }
        return null;
      }

      case 'textDocument/didChange': {
        const td = params.textDocument as { uri: string; version?: number } | undefined;
        const changes = params.contentChanges as Array<{ text: string }> | undefined;
        if (td?.uri && Array.isArray(changes) && changes.length > 0) {
          const text = changes[changes.length - 1].text;
          this.documents.set(td.uri, { text, version: td.version ?? 1 });
          this.emitDiagnostics(td.uri, text);
        }
        return null;
      }

      case 'textDocument/didSave': {
        const td = params.textDocument as { uri: string } | undefined;
        const text = typeof params.text === 'string' ? params.text : td?.uri ? this.getDocumentText(td.uri) : '';
        if (td?.uri) {
          this.documents.set(td.uri, { text, version: (this.documents.get(td.uri)?.version ?? 0) + 1 });
          this.emitDiagnostics(td.uri, text);
        }
        return null;
      }

      case 'textDocument/didClose': {
        const td = params.textDocument as { uri: string } | undefined;
        if (td?.uri) {
          this.documents.delete(td.uri);
          this.onNotification?.({
            jsonrpc: '2.0',
            method: 'textDocument/publishDiagnostics',
            params: { uri: td.uri, diagnostics: [] }
          });
        }
        return null;
      }

      case 'textDocument/completion': {
        const td = params.textDocument as { uri?: string } | undefined;
        const pos = params.position as LspPosition | undefined;
        if (!td?.uri || !pos) return reply({ isIncomplete: false, items: [] });
        const items = getLuiCompletions(this.getDocumentText(td.uri), pos);
        return reply({ isIncomplete: false, items });
      }

      case 'textDocument/hover': {
        const td = params.textDocument as { uri?: string } | undefined;
        const pos = params.position as LspPosition | undefined;
        if (!td?.uri || !pos) return reply(null);
        return reply(getLuiHover(this.getDocumentText(td.uri), pos));
      }

      case 'textDocument/definition': {
        const td = params.textDocument as { uri?: string } | undefined;
        const pos = params.position as LspPosition | undefined;
        if (!td?.uri || !pos) return reply(null);
        return reply(getLuiDefinition(this.getDocumentText(td.uri), pos, td.uri));
      }

      case 'textDocument/references': {
        const td = params.textDocument as { uri?: string } | undefined;
        const pos = params.position as LspPosition | undefined;
        if (!td?.uri || !pos) return reply([]);
        const ctx = params.context as { includeDeclaration?: boolean } | undefined;
        const refs = getLuiReferences(this.getDocumentText(td.uri), pos, td.uri);
        if (ctx?.includeDeclaration === false) {
          const def = getLuiDefinition(this.getDocumentText(td.uri), pos, td.uri);
          if (def) {
            return reply(
              refs.filter(
                (r) =>
                  r.range.start.line !== def.range.start.line ||
                  r.range.start.character !== def.range.start.character
              )
            );
          }
        }
        return reply(refs);
      }

      case 'textDocument/prepareRename': {
        const td = params.textDocument as { uri?: string } | undefined;
        const pos = params.position as LspPosition | undefined;
        if (!td?.uri || !pos) return reply(null);
        return reply(prepareLuiRename(this.getDocumentText(td.uri), pos));
      }

      case 'textDocument/rename': {
        const td = params.textDocument as { uri?: string } | undefined;
        const pos = params.position as LspPosition | undefined;
        if (!td?.uri || !pos) return reply(null);
        const newName = String(params.newName ?? '');
        return reply(getLuiRenameEdits(this.getDocumentText(td.uri), pos, newName, td.uri));
      }

      case 'textDocument/documentSymbol': {
        const td = params.textDocument as { uri?: string } | undefined;
        if (!td?.uri) return reply([]);
        return reply(getLuiDocumentSymbols(this.getDocumentText(td.uri)));
      }

      case 'textDocument/semanticTokens/full': {
        const td = params.textDocument as { uri?: string } | undefined;
        if (!td?.uri) return reply({ data: [] });
        return reply(getLuiSemanticTokens(this.getDocumentText(td.uri)));
      }

      case 'textDocument/inlayHint': {
        const td = params.textDocument as { uri?: string } | undefined;
        if (!td?.uri) return reply([]);
        const range = params.range as LspRange | undefined;
        const allHints = getLuiInlayHints(this.getDocumentText(td.uri));
        if (!range) return reply(allHints);
        return reply(
          allHints.filter(
            (h) => h.position.line >= range.start.line && h.position.line <= range.end.line
          )
        );
      }

      case 'textDocument/codeAction': {
        const td = params.textDocument as { uri?: string } | undefined;
        const range = params.range as LspRange | undefined;
        if (!td?.uri || !range) return reply([]);
        return reply(getLuiCodeActions(this.getDocumentText(td.uri), range, td.uri));
      }

      case 'textDocument/foldingRange': {
        const td = params.textDocument as { uri?: string } | undefined;
        if (!td?.uri) return reply([]);
        return reply(getLuiFoldingRanges(this.getDocumentText(td.uri)));
      }

      case 'textDocument/codeLens': {
        const td = params.textDocument as { uri?: string } | undefined;
        if (!td?.uri) return reply([]);
        return reply(getLuiCodeLenses(this.getDocumentText(td.uri)));
      }

      case 'textDocument/formatting': {
        const td = params.textDocument as { uri?: string } | undefined;
        if (!td?.uri) return reply([]);
        return reply(getLuiFormatEdits(this.getDocumentText(td.uri)));
      }

      case 'workspace/executeCommand': {
        const cmd = String(params.command ?? '');
        const args = Array.isArray(params.arguments) ? params.arguments : [];
        const firstArg = args[0];
        const uri = typeof firstArg === 'string' && firstArg.includes('://')
          ? firstArg
          : Array.from(this.documents.keys())[0] ?? '';
        const text = uri ? this.getDocumentText(uri) : '';
        if (cmd === 'leanui.proveLuiPipeline' || cmd === 'leanui.verifyTheorem') {
          const full = compileLuiFullPipeline(text);
          const theoremTarget = typeof firstArg === 'string' && !firstArg.includes('://') ? firstArg : undefined;
          return reply({
            command: cmd,
            ok: full.allCertified,
            theoremTarget,
            compilerTheorems: full.compilerProof.theorems.length,
            graphIrValid: full.graphIr.graphIr.allValid,
            leanCode: full.compilerProof.leanCode
          });
        }
        if (cmd === 'leanui.compileLuiToLlvm') {
          const compiled = compileLuiToSpecGraph(text);
          const llvmIr = defaultCodegenRegistry.generateSingle('llvm_ir', compiled.graph, {
            proofCarryingProfile: 'proof_carrying_assume'
          });
          return reply({ command: cmd, ok: compiled.ok, llvmIr });
        }
        if (cmd === 'leanui.syncLuiToCanvas') {
          const compiled = compileLuiToSpecGraph(text);
          return reply({
            command: cmd,
            ok: compiled.ok,
            graph: compiled.graph,
            nodeCount: compiled.stats.nodeCount,
            edgeCount: compiled.stats.edgeCount
          });
        }
        return reply({ command: cmd, ok: false, error: `Unknown LeanUI command: ${cmd}` });
      }

      /* Custom LeanUI LSP Extensions for Full Formal Pipeline & Bidirectional Graph Sync */
      case 'leanui/verifyFullPipeline': {
        const uri = String(params.uri ?? '');
        const text = typeof params.text === 'string' ? params.text : this.getDocumentText(uri);
        const full = compileLuiFullPipeline(text);
        const ver = verifyGraph(full.compile.graph);
        const llvmIr = defaultCodegenRegistry.generateSingle('llvm_ir', full.compile.graph, {
          proofCarryingProfile: 'proof_carrying_assume'
        });
        const optPipe = runLlvmIrPasses(llvmIr, ['verify', 'mem2reg', 'instcombine', 'constprop', 'dce', 'simplifycfg']);
        const tv = validateLlvmPassRefinement(llvmIr, optPipe.outputIr, {
          moduleName: full.compile.graph.title,
          appliedRules: optPipe.appliedPeepholeRules
        });
        const sec = auditLlvmSecurityAndWcet(optPipe.outputIr, { moduleName: full.compile.graph.title });
        const irToLean = convertLlvmIrToLean(optPipe.outputIr, { moduleName: full.compile.graph.title });
        const leanSpec = generateLeanSpec(full.compile.graph);

        const verifierErrors = ver.diagnostics.filter((d) => d.severity === 'error').length;
        return reply({
          ok: full.allCertified && verifierErrors === 0 && tv.refined && irToLean.ownership.overallSafe,
          nodeCount: full.compile.graph.nodes.length,
          edgeCount: full.compile.graph.edges.length,
          verifierErrors,
          graphIrValid: full.graphIr.graphIr.allValid,
          compilerProofCertified: full.compilerProof.roundTripMatches,
          translationValidationRefined: tv.refined,
          constantTimeSafe: sec.constantTime.constantTimeSafe,
          ebpfWcetSafe: sec.wcet.overallSafe,
          irOwnershipSafe: irToLean.ownership.overallSafe,
          artifacts: {
            leanSpec,
            compilerProofLean: full.compilerProof.leanCode,
            graphIrLean: full.graphIr.leanCode,
            llvmIr: optPipe.outputIr,
            translationValidationLean: tv.leanCode,
            securityWcetLean: sec.leanCode,
            irToLean: irToLean.leanCode
          }
        });
      }

      case 'leanui/exportGraphJson': {
        const uri = String(params.uri ?? '');
        const text = typeof params.text === 'string' ? params.text : this.getDocumentText(uri);
        const compiled = compileLuiToSpecGraph(text);
        return reply({ ok: compiled.ok, graph: compiled.graph, diagnostics: compiled.diagnostics });
      }

      case 'leanui/importGraphJson': {
        const graph = params.graph as SpecGraph | undefined;
        if (!graph || !Array.isArray(graph.nodes)) {
          return errorReply(-32602, 'Invalid SpecGraph payload for leanui/importGraphJson');
        }
        return reply({ lui: printSpecGraphToLui(graph, { includeLayout: true, sectionComments: true }) });
      }

      default:
        return errorReply(-32601, `Method not found: ${method}`);
    }
  }

  public isShutdown(): boolean {
    return this.shutdownRequested;
  }
}
