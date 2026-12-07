import { generateLeanSpec } from '@leanui/codegen';
import {
  ExprEngine,
  autoLayoutLogicGraph,
  cloneGraph,
  escapeHtml,
  exprToLogicGraph,
  getCollectionSchemas,
  getLeanDefFunctions,
  getLogicNodeSpec,
  getNodesByKind,
  getSymbolTypeMap,
  logicGraphToExpr,
  logicGraphToTactics,
  renderResponsiveMathHtml,
  tacticsToLogicGraph,
  uid,
  type GraphNode,
  type LeanType,
  type LogicGraph,
  type LogicGraphNode,
  type LogicNodeKind
} from '@leanui/core';
import { toSpecGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';
import { verifyWithLeanKernel } from './lean-bridge.js';
import { attachUniversalPanGestures, isGlobalSpacePanHeld } from './canvas-pan-zoom.js';

type EditableLogicNode = Extract<
  GraphNode,
  {
    kind:
      | 'computed'
      | 'predicate'
      | 'invariant'
      | 'action'
      | 'proof_rule'
      | 'lean_theorem'
      | 'service_method'
      | 'mock_stub'
      | 'doc_inline'
      | 'doc_list_item'
      | 'doc_fragment'
      | 'report_band'
      | 'report_field'
      | 'report_chart'
      | 'form_section'
      | 'form_field'
      | 'office_section'
      | 'form_rule'
      | 'schema_field'
      | 'schema_index'
      | 'fsm_state_atom'
      | 'query_op_atom'
      | 'ui_event_atom'
      | 'dcs_interlock_atom';
  }
>;

function getLogicNodeExpr(n: EditableLogicNode): string {
  if (n.kind === 'lean_theorem') return n.tactics || '';
  if (n.kind === 'service_method') return n.bodyExpr || '';
  if (n.kind === 'mock_stub') return n.returnExpr || '';
  if (n.kind === 'doc_inline') return n.expr || '';
  if (n.kind === 'doc_list_item') return n.checkedExpr || '';
  if (n.kind === 'doc_fragment') return n.conditionExpr || '';
  if (n.kind === 'report_band') return n.filterExpr || '';
  if (n.kind === 'report_field') return n.expr || '';
  if (n.kind === 'report_chart') return n.seriesExpr || '';
  if (n.kind === 'form_section') return n.visibleExpr || '';
  if (n.kind === 'form_field') return n.fieldType === 'computed' ? n.computedExpr || '' : n.validationExpr || n.visibleExpr || '';
  if (n.kind === 'office_section') return n.conditionExpr || '';
  if (n.kind === 'schema_field') return n.validationExpr || '';
  if (n.kind === 'schema_index') return n.checkExpr || '';
  if (n.kind === 'fsm_state_atom') return n.guardExpr || '';
  if (n.kind === 'query_op_atom') return n.conditionExpr || '';
  if (n.kind === 'ui_event_atom') return n.handlerExpr || '';
  if (n.kind === 'dcs_interlock_atom') return n.expr || '';
  return n.expr || '';
}

function setLogicNodeExpr(n: EditableLogicNode, val: string): void {
  if (n.kind === 'lean_theorem') n.tactics = val;
  else if (n.kind === 'service_method') n.bodyExpr = val;
  else if (n.kind === 'mock_stub') n.returnExpr = val;
  else if (n.kind === 'doc_inline') n.expr = val;
  else if (n.kind === 'doc_list_item') n.checkedExpr = val;
  else if (n.kind === 'doc_fragment') n.conditionExpr = val;
  else if (n.kind === 'report_band') n.filterExpr = val;
  else if (n.kind === 'report_field') n.expr = val;
  else if (n.kind === 'report_chart') n.seriesExpr = val;
  else if (n.kind === 'form_section') n.visibleExpr = val;
  else if (n.kind === 'form_field') {
    if (n.fieldType === 'computed') n.computedExpr = val;
    else n.validationExpr = val;
  } else if (n.kind === 'office_section') n.conditionExpr = val;
  else if (n.kind === 'schema_field') n.validationExpr = val;
  else if (n.kind === 'schema_index') n.checkExpr = val;
  else if (n.kind === 'fsm_state_atom') n.guardExpr = val;
  else if (n.kind === 'query_op_atom') n.conditionExpr = val;
  else if (n.kind === 'ui_event_atom') n.handlerExpr = val;
  else n.expr = val;
}

interface LogicWiring {
  nodeId: string;
  portId: string;
  dir: 'in' | 'out';
  startX: number;
  startY: number;
}

const PALETTE_GROUPS: Array<{ title: string; items: Array<{ kind: LogicNodeKind; label: string; color: string }> }> = [
  {
    title: 'Values & Lean Calls',
    items: [
      { kind: 'ref', label: 'Symbol Ref', color: '#3b82f6' },
      { kind: 'literal', label: 'Literal', color: '#64748b' },
      { kind: 'leanCall', label: 'λ Lean Def Call', color: '#6366f1' }
    ]
  },
  {
    title: 'Arithmetic & Math',
    items: [
      { kind: 'add', label: 'Add (+)', color: '#8b5cf6' },
      { kind: 'sub', label: 'Sub (−)', color: '#8b5cf6' },
      { kind: 'mul', label: 'Mul (×)', color: '#8b5cf6' },
      { kind: 'div', label: 'Div (/)', color: '#8b5cf6' },
      { kind: 'mod', label: 'Mod (%)', color: '#8b5cf6' },
      { kind: 'pow', label: 'Pow (^)', color: '#8b5cf6' },
      { kind: 'min', label: 'min(a,b)', color: '#8b5cf6' },
      { kind: 'max', label: 'max(a,b)', color: '#8b5cf6' },
      { kind: 'clamp', label: 'clamp', color: '#8b5cf6' },
      { kind: 'abs', label: 'abs(x)', color: '#8b5cf6' },
      { kind: 'gcd', label: 'gcd(a,b)', color: '#8b5cf6' },
      { kind: 'isEven', label: 'isEven(n)', color: '#8b5cf6' }
    ]
  },
  {
    title: 'Strings & Text',
    items: [
      { kind: 'concat', label: 'Concat (++)', color: '#06b6d4' },
      { kind: 'strLen', label: '.length', color: '#06b6d4' },
      { kind: 'strContains', label: 'contains', color: '#06b6d4' },
      { kind: 'strStartsWith', label: 'startsWith', color: '#06b6d4' },
      { kind: 'strEndsWith', label: 'endsWith', color: '#06b6d4' },
      { kind: 'strUpper', label: 'toUpper', color: '#06b6d4' },
      { kind: 'strLower', label: 'toLower', color: '#06b6d4' },
      { kind: 'strTrim', label: 'trim', color: '#06b6d4' },
      { kind: 'strReplace', label: 'replace', color: '#06b6d4' },
      { kind: 'strSlice', label: 'slice', color: '#06b6d4' }
    ]
  },
  {
    title: 'Compare & Formal Logic',
    items: [
      { kind: 'eq', label: 'Equal (==)', color: '#ec4899' },
      { kind: 'ne', label: 'Not Eq (!=)', color: '#ec4899' },
      { kind: 'lt', label: 'Less (<)', color: '#ec4899' },
      { kind: 'le', label: 'Less Eq (≤)', color: '#ec4899' },
      { kind: 'gt', label: 'Greater (>)', color: '#ec4899' },
      { kind: 'ge', label: 'Greater Eq (≥)', color: '#ec4899' },
      { kind: 'between', label: 'between', color: '#ec4899' },
      { kind: 'and', label: 'And (∧)', color: '#ec4899' },
      { kind: 'or', label: 'Or (∨)', color: '#ec4899' },
      { kind: 'not', label: 'Not (¬)', color: '#ec4899' },
      { kind: 'implies', label: 'Implies (→)', color: '#10b981' },
      { kind: 'iff', label: 'Iff (↔)', color: '#10b981' },
      { kind: 'xor', label: 'Xor (⊕)', color: '#ec4899' },
      { kind: 'ite', label: 'If / Else', color: '#f59e0b' },
      { kind: 'matchExpr', label: 'match (x)', color: '#f59e0b' },
      { kind: 'coalesce', label: 'Coalesce (??)', color: '#f59e0b' }
    ]
  },
  {
    title: 'Collections & Higher-Order',
    items: [
      { kind: 'listFilter', label: '.filter(f)', color: '#0ea5e9' },
      { kind: 'listMap', label: '.map(f)', color: '#0ea5e9' },
      { kind: 'listCount', label: '.count(f)', color: '#0ea5e9' },
      { kind: 'listSum', label: '.sum(f)', color: '#0ea5e9' },
      { kind: 'listAvg', label: '.avg(f)', color: '#0ea5e9' },
      { kind: 'listAny', label: '.any(f) ∃', color: '#0ea5e9' },
      { kind: 'listAll', label: '.all(f) ∀', color: '#0ea5e9' },
      { kind: 'listMin', label: '.minOf(f)', color: '#0ea5e9' },
      { kind: 'listMax', label: '.maxOf(f)', color: '#0ea5e9' },
      { kind: 'listPush', label: 'push(...)', color: '#0ea5e9' },
      { kind: 'listPop', label: 'pop(list)', color: '#0ea5e9' },
      { kind: 'listRemoveAt', label: 'removeAt', color: '#0ea5e9' },
      { kind: 'listTake', label: 'take(l,n)', color: '#0ea5e9' },
      { kind: 'listReverse', label: 'reverse', color: '#0ea5e9' },
      { kind: 'listClear', label: 'clear()', color: '#0ea5e9' }
    ]
  }
];

const TACTIC_PALETTE_GROUPS: Array<{ title: string; items: Array<{ kind: LogicNodeKind; label: string; color: string }> }> = [
  {
    title: 'Goal Introduction & Branching',
    items: [
      { kind: 'tactic_intro', label: 'intro h', color: '#10b981' },
      { kind: 'tactic_cases', label: 'cases x', color: '#10b981' },
      { kind: 'tactic_induction', label: 'induction n', color: '#10b981' },
      { kind: 'tactic_constructor', label: 'constructor', color: '#10b981' },
      { kind: 'tactic_have', label: 'have h : ...', color: '#6366f1' }
    ]
  },
  {
    title: 'Rewriting & Decision Procedures',
    items: [
      { kind: 'tactic_simp', label: 'simp [...]', color: '#8b5cf6' },
      { kind: 'tactic_rw', label: 'rw [...]', color: '#8b5cf6' },
      { kind: 'tactic_omega', label: 'omega', color: '#059669' },
      { kind: 'tactic_decide', label: 'decide', color: '#059669' },
      { kind: 'tactic_rfl', label: 'rfl', color: '#059669' }
    ]
  },
  {
    title: 'Term Application & Custom Tactics',
    items: [
      { kind: 'tactic_apply', label: 'apply thm', color: '#f59e0b' },
      { kind: 'tactic_exact', label: 'exact term', color: '#f59e0b' },
      { kind: 'tactic_custom', label: 'Custom Tactic', color: '#a855f7' }
    ]
  }
];

function makeLogicBezier(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.abs(x2 - x1);
  const off = Math.max(40, Math.min(130, dx * 0.5));
  return `M ${x1} ${y1} C ${x1 + off} ${y1}, ${x2 - off} ${y2}, ${x2} ${y2}`;
}

export class LogicEditorController {
  private dialog: HTMLDialogElement;
  private activeState: StudioState | null = null;
  private activeCallbacks: StudioCallbacks | null = null;
  private targetNode: EditableLogicNode | null = null;
  private mode: 'expr' | 'action' | 'tactic' = 'expr';
  private logicGraph: LogicGraph = { nodes: [], edges: [] };
  private wiring: LogicWiring | null = null;
  private initialized = false;

  constructor() {
    this.dialog = getRequiredEl<HTMLDialogElement>('logicEditorDialog');
  }

  private initOnce(): void {
    if (this.initialized) return;
    this.initialized = true;

    // Fallback outside-click close for browsers without native closedby="any"
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      this.dialog.addEventListener('click', (e) => {
        if (e.target !== this.dialog) return;
        const rect = this.dialog.getBoundingClientRect();
        const inside =
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom;
        if (!inside) this.dialog.close();
      });
    }

    this.dialog.addEventListener('close', () => {
      this.wiring = null;
      this.dialog.returnValue = '';
    });

    getRequiredEl('logicCloseBtn').addEventListener('click', () => this.dialog.close());
    getRequiredEl('logicCancelBtn').addEventListener('click', () => this.dialog.close());

    getRequiredEl('logicAutoLayoutBtn').addEventListener('click', () => {
      autoLayoutLogicGraph(this.logicGraph);
      this.renderCanvas();
    });

    getRequiredEl('logicResetFromTextBtn').addEventListener('click', () => {
      if (!this.targetNode) return;
      if (this.mode === 'tactic' && this.targetNode.kind === 'lean_theorem') {
        this.logicGraph = tacticsToLogicGraph(this.targetNode.tactics || 'omega');
      } else if (this.targetNode.kind !== 'lean_theorem') {
        this.logicGraph = exprToLogicGraph(getLogicNodeExpr(this.targetNode), this.mode === 'action' ? 'action' : 'expr');
      }
      this.renderAll();
      showToast(this.mode === 'tactic' ? 'Rebuilt tactic proof pipeline from Lean script' : 'Rebuilt logic graph from current expression');
    });

    getRequiredEl('logicApplyBtn').addEventListener('click', () => {
      if (!this.targetNode || !this.activeCallbacks) return;
      this.activeCallbacks.recordHistory();
      if (this.mode === 'tactic' && this.targetNode.kind === 'lean_theorem') {
        this.targetNode.tactics = logicGraphToTactics(this.logicGraph);
        this.targetNode.proofMode = 'tactic';
        this.targetNode.logicGraph = cloneGraph(this.logicGraph);
      } else if (this.targetNode.kind !== 'lean_theorem') {
        const compiled = logicGraphToExpr(this.logicGraph, this.mode === 'action' ? 'action' : 'expr');
        setLogicNodeExpr(this.targetNode, compiled);
        this.targetNode.logicGraph = cloneGraph(this.logicGraph);
      }
      this.activeCallbacks.refreshAll({ rebuildPreview: true });
      this.dialog.close();
      showToast(`Updated ${this.targetNode.kind} '${this.targetNode.name}' from Visual Editor`);
    });

    document.getElementById('logicCheckLeanBtn')?.addEventListener('click', () => {
      void this.runLiveLeanTacticCheck();
    });

    const stage = getRequiredEl('logicStage');
    isGlobalSpacePanHeld();
    attachUniversalPanGestures(stage, {
      isSpaceHeld: isGlobalSpacePanHeld,
      onPanBy: (dx, dy) => {
        stage.scrollLeft -= dx;
        stage.scrollTop -= dy;
      }
    });
    stage.addEventListener(
      'wheel',
      (e) => {
        if (e.shiftKey && Math.abs(e.deltaX) === 0 && e.deltaY !== 0) {
          e.preventDefault();
          stage.scrollLeft += e.deltaY;
        }
      },
      { passive: false }
    );
    stage.addEventListener('pointerdown', (e) => {
      if (e.target === stage && this.wiring) {
        this.wiring = null;
        this.renderCanvas();
      }
    });
  }

  public open(state: StudioState, callbacks: StudioCallbacks, nodeId: string): void {
    this.initOnce();
    const node = state.nodes.find((n) => n.id === nodeId);
    if (
      !node ||
      !['computed', 'predicate', 'invariant', 'action', 'proof_rule', 'lean_theorem', 'service_method', 'mock_stub', 'doc_inline', 'doc_list_item', 'doc_fragment', 'report_band', 'report_field', 'report_chart', 'form_section', 'form_field', 'office_section', 'form_rule', 'schema_field', 'schema_index', 'fsm_state_atom', 'query_op_atom', 'ui_event_atom', 'dcs_interlock_atom'].includes(
        node.kind
      )
    ) {
      showToast(
        'Visual Logic & Proof Editor supports Computed, Predicate, Invariant, Action, Proof Rule, Lean Theorem, Service Method, Mock Stub, DocInline, DocListItem & DocFragment nodes'
      );
      return;
    }

    this.activeState = state;
    this.activeCallbacks = callbacks;
    this.targetNode = node as EditableLogicNode;
    this.mode = node.kind === 'lean_theorem' ? 'tactic' : node.kind === 'action' ? 'action' : 'expr';
    this.wiring = null;

    if (this.mode === 'tactic' && node.kind === 'lean_theorem') {
      if (node.logicGraph && node.logicGraph.nodes.length > 0 && logicGraphToTactics(node.logicGraph).trim() === (node.tactics || '').trim()) {
        this.logicGraph = cloneGraph(node.logicGraph);
      } else {
        this.logicGraph = tacticsToLogicGraph(node.tactics || 'omega');
      }
      getRequiredEl('logicDialogTitle').textContent = `Lean 4 Visual Tactic Proof Builder — ${node.declKind.toUpperCase()} ${node.name}`;
      getRequiredEl('logicDialogSubtitle').textContent = `Goal: ${node.params ? `${node.params} → ` : ''}${node.statement} — Wire Lean 4 tactics into ∎ QED`;
    } else if (this.targetNode.kind !== 'lean_theorem') {
      const emode = this.mode === 'action' ? 'action' : 'expr';
      const curExpr = getLogicNodeExpr(this.targetNode);
      if (this.targetNode.logicGraph && this.targetNode.logicGraph.nodes.length > 0) {
        const compiledFromStored = logicGraphToExpr(this.targetNode.logicGraph, emode);
        if (compiledFromStored.trim() === curExpr.trim()) {
          this.logicGraph = cloneGraph(this.targetNode.logicGraph);
        } else {
          this.logicGraph = exprToLogicGraph(curExpr, emode);
        }
      } else {
        this.logicGraph = exprToLogicGraph(curExpr, emode);
      }
      getRequiredEl('logicDialogTitle').textContent = `Logic Node Editor — ${node.kind.toUpperCase()} ${node.name}`;
      getRequiredEl('logicDialogSubtitle').textContent =
        this.mode === 'action'
          ? 'Wire state/collection expressions & Lean Def calls into Assign targets to build verified reducers'
          : 'Wire symbols, Lean Defs, math/string/collection ops & formal logic (→, ↔, ⊕) into Result';
    }

    const checkBtn = document.getElementById('logicCheckLeanBtn') as HTMLButtonElement | null;
    if (checkBtn) checkBtn.hidden = this.mode !== 'tactic';

    this.renderPalette();
    this.renderAll();
    if (!this.dialog.open) {
      this.dialog.showModal();
    }
  }

  /** Appends a quick-fix tactic node and automatically splices it right before `tactic_qed`. */
  private insertQuickFixTactic(kind: LogicNodeKind, arg = ''): void {
    const qed = this.logicGraph.nodes.find((n) => n.kind === 'tactic_qed');
    const newNode: LogicGraphNode = {
      id: uid('ln'),
      kind,
      x: Math.max(40, (qed?.x ?? 380) - 180),
      y: qed?.y ?? 100,
      tacticArg: arg
    };
    this.logicGraph.nodes.push(newNode);
    if (qed) {
      const prevEdge = this.logicGraph.edges.find((e) => e.toNode === qed.id);
      if (prevEdge) {
        prevEdge.toNode = newNode.id;
        prevEdge.toPort = 'in';
      }
      this.logicGraph.edges.push({
        id: uid('le'),
        fromNode: newNode.id,
        fromPort: 'out',
        toNode: qed.id,
        toPort: 'in'
      });
    }
    autoLayoutLogicGraph(this.logicGraph);
    this.renderAll();
  }

  /** Runs the real Lean 4 WASM/Native compiler on the current draft tactic proof and surfaces live goal feedback. */
  private async runLiveLeanTacticCheck(): Promise<void> {
    if (!this.activeState || !this.targetNode || this.targetNode.kind !== 'lean_theorem') return;
    const statusOut = getRequiredEl('logicCompiledStatus');
    const checkBtn = document.getElementById('logicCheckLeanBtn') as HTMLButtonElement | null;
    const draftTactics = logicGraphToTactics(this.logicGraph);

    statusOut.className = 'logic-status';
    statusOut.textContent = '⏳ Checking with Lean 4 kernel…';
    if (checkBtn) checkBtn.disabled = true;

    try {
      const draftGraph = cloneGraph(toSpecGraph(this.activeState));
      const draftThm = draftGraph.nodes.find((n) => n.id === this.targetNode!.id);
      if (draftThm && draftThm.kind === 'lean_theorem') {
        draftThm.tactics = draftTactics;
        draftThm.proofMode = 'tactic';
      }
      const lakeCode = generateLeanSpec(draftGraph, { importLeanUI: true });
      const standaloneCode = generateLeanSpec(draftGraph, { importLeanUI: false });
      const res = await verifyWithLeanKernel({
        backend: this.activeState.leanProof.backend,
        lakeCode,
        standaloneCode
      });
      if (!res.available) {
        statusOut.className = 'logic-status err';
        statusOut.textContent = `⚠ Lean backend unavailable (${res.errorMessage || 'offline'})`;
      } else if (res.ok) {
        statusOut.className = 'logic-status ok';
        statusOut.textContent = `✓ QED verified by Lean 4 (${res.backend}) in ${res.durationMs}ms`;
      } else {
        const firstErr = res.diagnostics.find((d) => d.severity === 'error');
        const msg = firstErr ? firstErr.message.replace(/\s+/g, ' ').slice(0, 140) : res.errorMessage || 'Unsolved goal';
        statusOut.className = 'logic-status err';
        statusOut.textContent = `✗ Goal: ${msg}`;
      }
    } catch (err) {
      statusOut.className = 'logic-status err';
      statusOut.textContent = `✗ ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      if (checkBtn) checkBtn.disabled = false;
    }
  }

  private getAvailableSymbols(): string[] {
    if (!this.activeState) return [];
    const syms: string[] = [];
    getNodesByKind(this.activeState.nodes, 'state').forEach((n) => syms.push(n.name));
    getNodesByKind(this.activeState.nodes, 'collection').forEach((n) => syms.push(n.name));
    getNodesByKind(this.activeState.nodes, 'computed').forEach((n) => {
      if (n.id !== this.targetNode?.id) syms.push(n.name);
    });
    getNodesByKind(this.activeState.nodes, 'predicate').forEach((n) => {
      if (n.id !== this.targetNode?.id) syms.push(n.name);
    });
    return syms;
  }

  private getMutableTargets(): string[] {
    if (!this.activeState) return [];
    return [
      ...getNodesByKind(this.activeState.nodes, 'state').map((n) => n.name),
      ...getNodesByKind(this.activeState.nodes, 'collection').map((n) => n.name)
    ];
  }

  private addLogicNode(kind: LogicNodeKind, presetRef?: string): void {
    const syms = this.getAvailableSymbols();
    const mutables = this.getMutableTargets();
    const x = 60 + ((this.logicGraph.nodes.length * 42) % 360);
    const y = 50 + ((this.logicGraph.nodes.length * 36) % 240);
    const newNode: LogicGraphNode = {
      id: uid('ln'),
      kind,
      x,
      y
    };
    if (kind === 'ref') newNode.refName = presetRef || syms[0] || 'x';
    if (kind === 'leanCall') {
      const defInfo = this.activeState ? getLeanDefFunctions(this.activeState.nodes)[presetRef || ''] : null;
      newNode.refName = presetRef || (this.activeState ? getNodesByKind(this.activeState.nodes, 'lean_def')[0]?.name : '') || 'leanFn';
      newNode.extraArgs = Math.max(1, defInfo?.params.length ?? 2);
    }
    if (kind === 'literal') {
      newNode.literalType = 'Nat';
      newNode.literalValue = '0';
    }
    if (kind === 'listCount' || kind === 'listAny' || kind === 'listAll' || kind === 'listFilter') newNode.fieldName = 'done';
    if (kind === 'listMap') newNode.fieldName = 'title';
    if (kind === 'listSum' || kind === 'listAvg' || kind === 'listMin' || kind === 'listMax') newNode.fieldName = 'score';
    if (kind === 'listPush') newNode.extraArgs = 2;
    if (kind === 'assign') newNode.fieldName = mutables[0] || 'count';
    if (kind.startsWith('tactic_') && kind !== 'tactic_qed') {
      newNode.tacticArg = kind === 'tactic_intro' ? 'h' : kind === 'tactic_simp' ? '[]' : kind === 'tactic_rw' ? '[]' : '';
    }
    this.logicGraph.nodes.push(newNode);
    this.renderAll();
  }

  private renderPalette(): void {
    const container = getRequiredEl('logicPalette');
    const syms = this.getAvailableSymbols();
    const leanDefs = this.activeState ? getNodesByKind(this.activeState.nodes, 'lean_def') : [];

    let html = '';
    if (this.mode === 'tactic') {
      html += `<div class="logic-pal-group"><div class="logic-pal-title">⚡ Quick-Fix Tactics (Splice before QED)</div><div class="logic-pal-grid">
        <button type="button" class="logic-pal-btn" data-quick-tactic="tactic_omega" data-quick-arg=""><span class="dot" style="background:#059669"></span>+ omega</button>
        <button type="button" class="logic-pal-btn" data-quick-tactic="tactic_simp" data-quick-arg="[]"><span class="dot" style="background:#8b5cf6"></span>+ simp</button>
        <button type="button" class="logic-pal-btn" data-quick-tactic="tactic_decide" data-quick-arg=""><span class="dot" style="background:#059669"></span>+ decide</button>
        <button type="button" class="logic-pal-btn" data-quick-tactic="tactic_rfl" data-quick-arg=""><span class="dot" style="background:#059669"></span>+ rfl</button>
        <button type="button" class="logic-pal-btn" data-quick-tactic="tactic_intro" data-quick-arg="h"><span class="dot" style="background:#10b981"></span>+ intro h</button>
        <button type="button" class="logic-pal-btn" data-quick-tactic="tactic_cases" data-quick-arg="x"><span class="dot" style="background:#10b981"></span>+ cases</button>
      </div></div>`;
      TACTIC_PALETTE_GROUPS.forEach((grp) => {
        html += `<div class="logic-pal-group"><div class="logic-pal-title">${escapeHtml(grp.title)}</div><div class="logic-pal-grid">`;
        grp.items.forEach((item) => {
          html += `<button type="button" class="logic-pal-btn" data-add-logic="${item.kind}"><span class="dot" style="background:${item.color}"></span>${escapeHtml(item.label)}</button>`;
        });
        html += `</div></div>`;
      });
    } else {
      if (syms.length) {
        html += `<div class="logic-pal-group"><div class="logic-pal-title">ViewModel Symbols</div><div class="logic-pal-grid">`;
        syms.forEach((sym) => {
          html += `<button type="button" class="logic-pal-btn" data-add-sym="${escapeHtml(sym)}"><span class="dot" style="background:#3b82f6"></span>${escapeHtml(sym)}</button>`;
        });
        html += `</div></div>`;
      }
      if (leanDefs.length) {
        html += `<div class="logic-pal-group"><div class="logic-pal-title">Lean 4 Functions (lean_def)</div><div class="logic-pal-grid">`;
        leanDefs.forEach((ld) => {
          html += `<button type="button" class="logic-pal-btn" data-add-leancall="${escapeHtml(ld.name)}"><span class="dot" style="background:#6366f1"></span>λ ${escapeHtml(ld.name)}</button>`;
        });
        html += `</div></div>`;
      }
      if (this.mode === 'action') {
        html += `<div class="logic-pal-group"><div class="logic-pal-title">Action Targets</div><div class="logic-pal-grid">
          <button type="button" class="logic-pal-btn" data-add-logic="assign"><span class="dot" style="background:#f59e0b"></span>Assign (field = …)</button>
        </div></div>`;
      }
      PALETTE_GROUPS.forEach((grp) => {
        html += `<div class="logic-pal-group"><div class="logic-pal-title">${escapeHtml(grp.title)}</div><div class="logic-pal-grid">`;
        grp.items.forEach((item) => {
          html += `<button type="button" class="logic-pal-btn" data-add-logic="${item.kind}"><span class="dot" style="background:${item.color}"></span>${escapeHtml(item.label)}</button>`;
        });
        html += `</div></div>`;
      });
    }

    container.innerHTML = html;

    container.querySelectorAll<HTMLButtonElement>('[data-add-sym]').forEach((btn) => {
      btn.addEventListener('click', () => this.addLogicNode('ref', btn.dataset.addSym));
    });
    container.querySelectorAll<HTMLButtonElement>('[data-add-leancall]').forEach((btn) => {
      btn.addEventListener('click', () => this.addLogicNode('leanCall', btn.dataset.addLeancall));
    });
    container.querySelectorAll<HTMLButtonElement>('[data-add-logic]').forEach((btn) => {
      btn.addEventListener('click', () => this.addLogicNode(btn.dataset.addLogic as LogicNodeKind));
    });
    container.querySelectorAll<HTMLButtonElement>('[data-quick-tactic]').forEach((btn) => {
      btn.addEventListener('click', () =>
        this.insertQuickFixTactic(btn.dataset.quickTactic as LogicNodeKind, btn.dataset.quickArg || '')
      );
    });
  }

  private handlePortClick(nodeId: string, portId: string, dir: 'in' | 'out'): void {
    if (!this.wiring) {
      const coords = this.getPortCoords(nodeId, portId, dir);
      this.wiring = { nodeId, portId, dir, startX: coords?.x ?? 0, startY: coords?.y ?? 0 };
      this.renderCanvas();
      return;
    }

    const start = this.wiring;
    this.wiring = null;

    if (start.nodeId === nodeId || start.dir === dir) {
      this.renderCanvas();
      return;
    }

    const fromNode = start.dir === 'out' ? start.nodeId : nodeId;
    const fromPort = start.dir === 'out' ? start.portId : portId;
    const toNode = start.dir === 'in' ? start.nodeId : nodeId;
    const toPort = start.dir === 'in' ? start.portId : portId;

    // Replace existing wire into the same input port
    this.logicGraph.edges = this.logicGraph.edges.filter((e) => !(e.toNode === toNode && e.toPort === toPort));
    this.logicGraph.edges.push({ id: uid('le'), fromNode, fromPort, toNode, toPort });
    this.renderAll();
  }

  private getPortCoords(nodeId: string, portId: string, dir: 'in' | 'out'): { x: number; y: number } | null {
    const stage = getRequiredEl('logicStage');
    const dot = stage.querySelector<HTMLElement>(
      `.logic-port-dot[data-ln="${nodeId}"][data-lp="${portId}"][data-ld="${dir}"]`
    );
    if (!dot) return null;
    const dotRect = dot.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    return {
      x: dotRect.left + dotRect.width / 2 - stageRect.left + stage.scrollLeft,
      y: dotRect.top + dotRect.height / 2 - stageRect.top + stage.scrollTop
    };
  }

  private renderEdges(): void {
    const svg = getRequiredEl('logicEdgesLayer');
    svg.innerHTML = '';

    this.logicGraph.edges.forEach((edge) => {
      const p1 = this.getPortCoords(edge.fromNode, edge.fromPort, 'out');
      const p2 = this.getPortCoords(edge.toNode, edge.toPort, 'in');
      if (!p1 || !p2) return;
      const d = makeLogicBezier(p1.x, p1.y, p2.x, p2.y);

      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'logic-edge-group');
      const hit = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      hit.setAttribute('d', d);
      hit.setAttribute('class', 'edge-hit-path');
      hit.addEventListener('click', (e) => {
        e.stopPropagation();
        this.logicGraph.edges = this.logicGraph.edges.filter((ed) => ed.id !== edge.id);
        this.renderAll();
      });

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', 'edge-path');
      path.setAttribute('stroke', '#8b5cf6');

      g.appendChild(hit);
      g.appendChild(path);
      svg.appendChild(g);
    });
  }

  private renderCanvas(): void {
    const layer = getRequiredEl('logicNodesLayer');
    layer.innerHTML = '';
    const syms = this.getAvailableSymbols();
    const mutables = this.getMutableTargets();

    this.logicGraph.nodes.forEach((node) => {
      const spec = getLogicNodeSpec(node);
      const card = document.createElement('div');
      card.className = `logic-node kind-${node.kind}`;
      card.style.left = `${node.x}px`;
      card.style.top = `${node.y}px`;
      card.dataset.lnId = node.id;

      let ctrlHtml = '';
      if (node.kind === 'ref') {
        const opts = [...new Set([...syms, node.refName || ''])].filter(Boolean);
        ctrlHtml = `<select class="logic-inline-ctrl" data-ctrl="refName">
          ${opts.map((s) => `<option value="${escapeHtml(s)}"${node.refName === s ? ' selected' : ''}>${escapeHtml(s)}</option>`).join('')}
        </select>`;
      } else if (node.kind === 'literal') {
        const lt = node.literalType || 'Nat';
        ctrlHtml = `<div class="logic-inline-row">
          <select class="logic-inline-ctrl" data-ctrl="literalType" style="width:66px">
            ${(['Nat', 'Int', 'String', 'Bool'] as LeanType[]).map((t) => `<option value="${t}"${lt === t ? ' selected' : ''}>${t}</option>`).join('')}
          </select>
          <input class="logic-inline-ctrl" data-ctrl="literalValue" value="${escapeHtml(node.literalValue ?? '0')}" />
        </div>`;
      } else if (node.kind === 'leanCall') {
        ctrlHtml = `<input class="logic-inline-ctrl" data-ctrl="refName" placeholder="Lean def name" value="${escapeHtml(node.refName ?? '')}" />`;
      } else if (
        node.kind === 'listCount' ||
        node.kind === 'listSum' ||
        node.kind === 'listAvg' ||
        node.kind === 'listAny' ||
        node.kind === 'listAll' ||
        node.kind === 'listMin' ||
        node.kind === 'listMax' ||
        node.kind === 'listFilter' ||
        node.kind === 'listMap'
      ) {
        ctrlHtml = `<input class="logic-inline-ctrl" data-ctrl="fieldName" placeholder="field name" value="${escapeHtml(node.fieldName ?? '')}" />`;
      } else if (node.kind.startsWith('tactic_') && node.kind !== 'tactic_qed' && node.kind !== 'tactic_omega' && node.kind !== 'tactic_decide' && node.kind !== 'tactic_rfl' && node.kind !== 'tactic_constructor') {
        ctrlHtml = `<input class="logic-inline-ctrl" data-ctrl="tacticArg" placeholder="tactic arguments" value="${escapeHtml(node.tacticArg ?? '')}" />`;
      } else if (node.kind === 'assign') {
        const opts = [...new Set([...mutables, node.fieldName || ''])].filter(Boolean);
        ctrlHtml = `<select class="logic-inline-ctrl" data-ctrl="fieldName">
          ${opts.map((s) => `<option value="${escapeHtml(s)}"${node.fieldName === s ? ' selected' : ''}>${escapeHtml(s)}</option>`).join('')}
        </select>`;
      }

      const inputsHtml = spec.inputs
        .map((inp) => {
          const active = this.wiring?.nodeId === node.id && this.wiring.portId === inp.id && this.wiring.dir === 'in';
          return `<div class="logic-port-row in">
            <span class="logic-port-dot${active ? ' active-wire' : ''}" data-ln="${node.id}" data-lp="${inp.id}" data-ld="in"></span>
            <span>${escapeHtml(inp.label)}</span>
          </div>`;
        })
        .join('');

      const outputsHtml = spec.outputs
        .map((out) => {
          const active = this.wiring?.nodeId === node.id && this.wiring.portId === out.id && this.wiring.dir === 'out';
          return `<div class="logic-port-row out">
            <span>${escapeHtml(out.label)}</span>
            <span class="logic-port-dot${active ? ' active-wire' : ''}" data-ln="${node.id}" data-lp="${out.id}" data-ld="out"></span>
          </div>`;
        })
        .join('');

      const catColor: Record<string, string> = {
        source: '#3b82f6',
        math: '#8b5cf6',
        string: '#06b6d4',
        compare: '#ec4899',
        logic: '#f59e0b',
        collection: '#0ea5e9',
        tactic: '#10b981',
        sink: '#10b981'
      };
      const canDelete = node.kind !== 'output' && node.kind !== 'tactic_qed';
      card.innerHTML = `
        <div class="logic-node-header" style="border-top:2px solid ${catColor[spec.category] || '#8b5cf6'}">
          <span class="logic-node-title">${escapeHtml(spec.title)}</span>
          ${canDelete ? `<button type="button" class="logic-del-btn" title="Remove logic node">×</button>` : ''}
        </div>
        <div class="logic-node-body">
          ${ctrlHtml}
          <div class="logic-ports-wrap">
            <div class="logic-ports-col">${inputsHtml}</div>
            <div class="logic-ports-col out">${outputsHtml}</div>
          </div>
        </div>
      `;

      // Drag node
      const header = card.querySelector<HTMLElement>('.logic-node-header')!;
      header.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.stopPropagation();
        const sx = e.clientX;
        const sy = e.clientY;
        const ox = node.x;
        const oy = node.y;
        const onMove = (ev: PointerEvent) => {
          node.x = Math.max(12, Math.round(ox + (ev.clientX - sx)));
          node.y = Math.max(12, Math.round(oy + (ev.clientY - sy)));
          card.style.left = `${node.x}px`;
          card.style.top = `${node.y}px`;
          this.renderEdges();
        };
        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });

      card.querySelector<HTMLButtonElement>('.logic-del-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.logicGraph.nodes = this.logicGraph.nodes.filter((n) => n.id !== node.id);
        this.logicGraph.edges = this.logicGraph.edges.filter((ed) => ed.fromNode !== node.id && ed.toNode !== node.id);
        this.renderAll();
      });

      card.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-ctrl]').forEach((ctrl) => {
        const key = ctrl.dataset.ctrl!;
        const evt = ctrl.tagName === 'SELECT' ? 'change' : 'input';
        ctrl.addEventListener(evt, () => {
          (node as unknown as Record<string, unknown>)[key] = ctrl.value;
          this.renderCompiledPreview();
        });
      });

      card.querySelectorAll<HTMLElement>('.logic-port-dot').forEach((dot) => {
        dot.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          this.handlePortClick(dot.dataset.ln!, dot.dataset.lp!, dot.dataset.ld as 'in' | 'out');
        });
      });

      layer.appendChild(card);
    });

    requestAnimationFrame(() => this.renderEdges());
  }

  private renderCompiledPreview(): void {
    const exprOut = getRequiredEl('logicCompiledExpr');
    const leanOut = getRequiredEl('logicCompiledLean');
    const mathOut = document.getElementById('logicCompiledMath');
    const statusOut = getRequiredEl('logicCompiledStatus');

    if (this.mode === 'tactic' && this.targetNode?.kind === 'lean_theorem') {
      const tactics = logicGraphToTactics(this.logicGraph);
      exprOut.textContent = tactics.replace(/\n/g, ' ; ');
      leanOut.textContent = `theorem ${this.targetNode.name} ${this.targetNode.params} : ${this.targetNode.statement} := by ${tactics.replace(/\n/g, '; ')}`;
      if (mathOut) {
        const stmt = this.targetNode.params
          ? `∀ ${this.targetNode.params}, ${this.targetNode.statement || 'True'}`
          : this.targetNode.statement || 'True';
        mathOut.innerHTML = renderResponsiveMathHtml(`⊢ ${stmt}`, { display: 'inline' });
      }
      statusOut.className = 'logic-status ok';
      statusOut.textContent = `✓ ${tactics.split('\n').length} tactic step(s) ready for Lean 4`;
      return;
    }

    const compiled = logicGraphToExpr(this.logicGraph, this.mode === 'action' ? 'action' : 'expr');
    exprOut.textContent = compiled || '(empty)';
    if (mathOut) {
      mathOut.innerHTML = renderResponsiveMathHtml(compiled || 'True', { display: 'inline' });
    }

    if (!this.activeState) return;
    const scopeNodes = this.activeState.navStack.length
      ? [...this.activeState.navStack[0].parentGraph.nodes, ...this.activeState.nodes]
      : this.activeState.nodes;
    const symbolTypes = getSymbolTypeMap(scopeNodes);
    if (this.targetNode?.kind === 'service_method' && this.targetNode.params) {
      this.targetNode.params.split(',').forEach((part) => {
        const trimmed = part.trim();
        if (!trimmed) return;
        const [pName, pType] = trimmed.split(':').map((s) => s.trim());
        if (pName) {
          const t = (pType === 'Int' || pType === 'String' || pType === 'Bool' || pType === 'Nat' ? pType : 'Nat') as LeanType;
          symbolTypes[pName] = t;
        }
      });
    }
    if (this.targetNode?.kind === 'form_field' || this.targetNode?.kind === 'form_section') {
      const registerFormFields = (nodes: typeof scopeNodes): void => {
        for (const n of nodes) {
          if (n.kind === 'form_field' && n.fieldKey) {
            const ft = n.fieldType;
            symbolTypes[n.fieldKey] =
              ft === 'checkbox' ? 'Bool' : ft === 'number' || ft === 'currency' || ft === 'rating' || ft === 'computed' ? 'Int' : 'String';
          }
          if ('subGraph' in n && n.subGraph?.nodes?.length) registerFormFields(n.subGraph.nodes);
        }
      };
      registerFormFields(scopeNodes);
    }
    if (this.targetNode?.kind === 'report_field' || this.targetNode?.kind === 'report_band' || this.targetNode?.kind === 'office_section') {
      for (const col of getNodesByKind(scopeNodes, 'collection')) {
        for (const f of col.schema || []) {
          if (f.name && !symbolTypes[f.name]) symbolTypes[f.name] = f.type;
        }
      }
    }
    const collectionSchemas = getCollectionSchemas(scopeNodes);
    const customFuncs = getLeanDefFunctions(scopeNodes);
    const stateNames = new Set(getNodesByKind(scopeNodes, 'state').map((s) => s.name));
    const collectionNames = new Set(getNodesByKind(scopeNodes, 'collection').map((c) => c.name));
    const computedNames = new Set([
      ...getNodesByKind(scopeNodes, 'computed').map((c) => c.name),
      ...getNodesByKind(scopeNodes, 'predicate').map((p) => p.name)
    ]);

    try {
      if (this.mode === 'action') {
        const assigns = ExprEngine.parseActionAssignments(compiled);
        const leanParts = assigns.map(({ field, ast }) => {
          const rhs = ExprEngine.toLean(ast, {
            stateNames,
            computedNames,
            collectionNames,
            collectionSchemas,
            symbolTypes,
            customFuncs,
            asProp: false
          });
          return `${field} := ${rhs}`;
        });
        leanOut.textContent = leanParts.length ? `{ s with ${leanParts.join(', ')} }` : 's';
        statusOut.className = 'logic-status ok';
        statusOut.textContent = `✓ ${assigns.length} assignment(s) valid`;
      } else {
        const ast = ExprEngine.parse(compiled);
        const errs: string[] = [];
        const inferred = ExprEngine.inferType(ast, symbolTypes, errs, collectionSchemas, customFuncs);
        const lean = ExprEngine.toLean(ast, {
          stateNames,
          computedNames,
          collectionNames,
          collectionSchemas,
          symbolTypes,
          customFuncs,
          asProp: this.targetNode?.kind === 'invariant' || this.targetNode?.kind === 'proof_rule'
        });
        leanOut.textContent = lean;
        if (errs.length) {
          statusOut.className = 'logic-status err';
          statusOut.textContent = `✗ ${errs[0]}`;
        } else {
          statusOut.className = 'logic-status ok';
          statusOut.textContent = `✓ Type: ${inferred}`;
        }
      }
    } catch (err) {
      leanOut.textContent = '—';
      statusOut.className = 'logic-status err';
      statusOut.textContent = `✗ ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  private renderAll(): void {
    this.renderCanvas();
    this.renderCompiledPreview();
  }
}
