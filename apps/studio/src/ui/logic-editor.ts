import {
  ExprEngine,
  autoLayoutLogicGraph,
  cloneGraph,
  escapeHtml,
  exprToLogicGraph,
  getCollectionSchemas,
  getLogicNodeSpec,
  getNodesByKind,
  getSymbolTypeMap,
  logicGraphToExpr,
  uid,
  type GraphNode,
  type LeanType,
  type LogicGraph,
  type LogicGraphNode,
  type LogicNodeKind
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';

type EditableLogicNode = Extract<GraphNode, { kind: 'computed' | 'predicate' | 'invariant' | 'action' | 'proof_rule' }>;

interface LogicWiring {
  nodeId: string;
  portId: string;
  dir: 'in' | 'out';
  startX: number;
  startY: number;
}

const PALETTE_GROUPS: Array<{ title: string; items: Array<{ kind: LogicNodeKind; label: string; color: string }> }> = [
  {
    title: 'Values & Literals',
    items: [
      { kind: 'ref', label: 'Symbol Ref', color: '#3b82f6' },
      { kind: 'literal', label: 'Literal', color: '#64748b' }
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
      { kind: 'min', label: 'Math.min', color: '#8b5cf6' },
      { kind: 'max', label: 'Math.max', color: '#8b5cf6' },
      { kind: 'clamp', label: 'Math.clamp', color: '#8b5cf6' },
      { kind: 'abs', label: 'Math.abs', color: '#8b5cf6' },
      { kind: 'concat', label: 'Concat (++)', color: '#06b6d4' }
    ]
  },
  {
    title: 'Compare & Predicates',
    items: [
      { kind: 'eq', label: 'Equal (==)', color: '#ec4899' },
      { kind: 'ne', label: 'Not Eq (!=)', color: '#ec4899' },
      { kind: 'lt', label: 'Less (<)', color: '#ec4899' },
      { kind: 'le', label: 'Less Eq (≤)', color: '#ec4899' },
      { kind: 'gt', label: 'Greater (>)', color: '#ec4899' },
      { kind: 'ge', label: 'Greater Eq (≥)', color: '#ec4899' },
      { kind: 'and', label: 'And (&&)', color: '#ec4899' },
      { kind: 'or', label: 'Or (||)', color: '#ec4899' },
      { kind: 'not', label: 'Not (!)', color: '#ec4899' },
      { kind: 'ite', label: 'If / Else', color: '#f59e0b' }
    ]
  },
  {
    title: 'String & Collections',
    items: [
      { kind: 'strLen', label: '.length', color: '#0ea5e9' },
      { kind: 'listCount', label: '.count(f)', color: '#0ea5e9' },
      { kind: 'listSum', label: '.sum(f)', color: '#0ea5e9' },
      { kind: 'listPush', label: 'push(...)', color: '#0ea5e9' },
      { kind: 'listPop', label: 'pop(list)', color: '#0ea5e9' },
      { kind: 'listClear', label: 'clear()', color: '#0ea5e9' }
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
  private mode: 'expr' | 'action' = 'expr';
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
      this.logicGraph = exprToLogicGraph(this.targetNode.expr, this.mode);
      this.renderAll();
      showToast('Rebuilt logic graph from current expression');
    });

    getRequiredEl('logicApplyBtn').addEventListener('click', () => {
      if (!this.targetNode || !this.activeCallbacks) return;
      const compiled = logicGraphToExpr(this.logicGraph, this.mode);
      this.activeCallbacks.recordHistory();
      this.targetNode.expr = compiled;
      this.targetNode.logicGraph = cloneGraph(this.logicGraph);
      this.activeCallbacks.refreshAll({ rebuildPreview: true });
      this.dialog.close();
      showToast(`Updated ${this.targetNode.kind} '${this.targetNode.name}' from Logic Node Editor`);
    });

    const stage = getRequiredEl('logicStage');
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
    if (!node || !['computed', 'predicate', 'invariant', 'action', 'proof_rule'].includes(node.kind)) {
      showToast('Logic Node Editor supports Computed, Predicate, Invariant, Action, and Proof Rule nodes');
      return;
    }

    this.activeState = state;
    this.activeCallbacks = callbacks;
    this.targetNode = node as EditableLogicNode;
    this.mode = node.kind === 'action' ? 'action' : 'expr';
    this.wiring = null;

    if (this.targetNode.logicGraph && this.targetNode.logicGraph.nodes.length > 0) {
      const compiledFromStored = logicGraphToExpr(this.targetNode.logicGraph, this.mode);
      if (compiledFromStored.trim() === (this.targetNode.expr || '').trim()) {
        this.logicGraph = cloneGraph(this.targetNode.logicGraph);
      } else {
        this.logicGraph = exprToLogicGraph(this.targetNode.expr || '', this.mode);
      }
    } else {
      this.logicGraph = exprToLogicGraph(this.targetNode.expr || '', this.mode);
    }

    getRequiredEl('logicDialogTitle').textContent = `Logic Node Editor — ${node.kind.toUpperCase()} ${node.name}`;
    getRequiredEl('logicDialogSubtitle').textContent =
      this.mode === 'action'
        ? 'Wire state/collection expressions into Assign targets to build multi-step Lean 4 reducer transitions'
        : 'Wire symbols, operators, and collection queries into Result to build verified Lean 4 formulas & predicates';

    this.renderPalette();
    this.renderAll();
    if (!this.dialog.open) {
      this.dialog.showModal();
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
    if (kind === 'literal') {
      newNode.literalType = 'Nat';
      newNode.literalValue = '0';
    }
    if (kind === 'listCount') newNode.fieldName = 'done';
    if (kind === 'listSum') newNode.fieldName = 'stock';
    if (kind === 'listPush') newNode.extraArgs = 2;
    if (kind === 'assign') newNode.fieldName = mutables[0] || 'count';
    this.logicGraph.nodes.push(newNode);
    this.renderAll();
  }

  private renderPalette(): void {
    const container = getRequiredEl('logicPalette');
    const syms = this.getAvailableSymbols();

    let html = '';
    if (syms.length) {
      html += `<div class="logic-pal-group"><div class="logic-pal-title">ViewModel Symbols</div><div class="logic-pal-grid">`;
      syms.forEach((sym) => {
        html += `<button type="button" class="logic-pal-btn" data-add-sym="${escapeHtml(sym)}"><span class="dot" style="background:#3b82f6"></span>${escapeHtml(sym)}</button>`;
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

    container.innerHTML = html;

    container.querySelectorAll<HTMLButtonElement>('[data-add-sym]').forEach((btn) => {
      btn.addEventListener('click', () => this.addLogicNode('ref', btn.dataset.addSym));
    });
    container.querySelectorAll<HTMLButtonElement>('[data-add-logic]').forEach((btn) => {
      btn.addEventListener('click', () => this.addLogicNode(btn.dataset.addLogic as LogicNodeKind));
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
      } else if (node.kind === 'listCount' || node.kind === 'listSum') {
        ctrlHtml = `<input class="logic-inline-ctrl" data-ctrl="fieldName" placeholder="field name" value="${escapeHtml(node.fieldName ?? '')}" />`;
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
        compare: '#ec4899',
        logic: '#f59e0b',
        collection: '#0ea5e9',
        sink: '#10b981'
      };
      const canDelete = node.kind !== 'output';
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
    const compiled = logicGraphToExpr(this.logicGraph, this.mode);
    const exprOut = getRequiredEl('logicCompiledExpr');
    const leanOut = getRequiredEl('logicCompiledLean');
    const statusOut = getRequiredEl('logicCompiledStatus');
    exprOut.textContent = compiled || '(empty)';

    if (!this.activeState) return;
    const symbolTypes = getSymbolTypeMap(this.activeState.nodes);
    const collectionSchemas = getCollectionSchemas(this.activeState.nodes);
    const stateNames = new Set(getNodesByKind(this.activeState.nodes, 'state').map((s) => s.name));
    const collectionNames = new Set(getNodesByKind(this.activeState.nodes, 'collection').map((c) => c.name));
    const computedNames = new Set([
      ...getNodesByKind(this.activeState.nodes, 'computed').map((c) => c.name),
      ...getNodesByKind(this.activeState.nodes, 'predicate').map((p) => p.name)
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
        const inferred = ExprEngine.inferType(ast, symbolTypes, errs, collectionSchemas);
        const lean = ExprEngine.toLean(ast, {
          stateNames,
          computedNames,
          collectionNames,
          collectionSchemas,
          symbolTypes,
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
