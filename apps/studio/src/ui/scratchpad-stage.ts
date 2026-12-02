import {
  SCRATCHPAD_BOARD_TEMPLATES,
  SCRATCHPAD_VIEWPORT_DIMS,
  createAutoScratchpadBoard,
  createScratchpadBoardFromTemplate,
  createSolutionFromTemplate,
  escapeHtml,
  evaluateScratchpadAssertions,
  evaluateScratchpadBoard,
  findModuleInSolution,
  generateScratchpadTestCode,
  getNodesByKind,
  getSolutionGraphIndex,
  resolveDataNodeValues,
  resolveModuleGraph,
  runScratchpadTestSuite,
  sanitizeIdent,
  stepScratchpadGenerator,
  uid,
  type RuntimeStateMap,
  type ScratchpadAssertion,
  type ScratchpadAssertionKind,
  type ScratchpadAssertionResult,
  type ScratchpadBoard,
  type ScratchpadBoardTemplateId,
  type ScratchpadDataNode,
  type ScratchpadPreviewCard,
  type ScratchpadTestSuiteReport,
  type ScratchpadViewportPreset,
  type ScratchpadWire
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { downloadFile, getRequiredEl, showToast } from './dom.js';
import { evaluateModuleSummary, renderLiveModuleUi } from './module-live-renderer.js';
import { saveSolutionToBrowser } from './solution-store.js';
import { attachUniversalPanGestures, classifyWheelAction, isGlobalSpacePanHeld } from './canvas-pan-zoom.js';

interface ScratchpadDragWire {
  fromKind: 'data' | 'preview';
  fromNodeId: string;
  fromField: string;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

const DATA_KIND_META: Record<ScratchpadDataNode['kind'], { label: string; color: string; icon: string }> = {
  fixture: { label: 'Fixture', color: '#06b6d4', icon: '▤' },
  scenario: { label: 'Scenarios', color: '#8b5cf6', icon: '◈' },
  generator: { label: 'Generator', color: '#10b981', icon: '⟳' },
  mock: { label: 'Mock DI', color: '#f59e0b', icon: '🎭' }
};

class ScratchpadStageController {
  private panX = 36;
  private panY = 28;
  private zoom = 0.92;
  private showInspector = true;
  private addViewQuery = '';

  private selectedWireId: string | null = null;
  private selectedDataNodeId: string | null = null;
  private selectedCardId: string | null = null;
  private lastTestReport: ScratchpadTestSuiteReport | null = null;
  private baselineSnapshots = new Map<string, RuntimeStateMap>();
  private playingGeneratorIds = new Set<string>();
  private generatorTimer: number | null = null;

  private isPanning = false;
  private panStartX = 0;
  private panStartY = 0;
  private panOriginX = 0;
  private panOriginY = 0;

  private draggingItem: {
    kind: 'card' | 'data';
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null = null;

  private resizingCard: {
    cardId: string;
    startClientX: number;
    startClientY: number;
    origW: number;
    origH: number;
  } | null = null;

  private activeWire: ScratchpadDragWire | null = null;
  private pointerBound = false;
  private lastSolutionId = '';
  private lastState: StudioState | null = null;
  private lastCallbacks: StudioCallbacks | null = null;

  private ensureActiveBoard(state: StudioState): ScratchpadBoard {
    const sln = state.solution;
    if (this.lastSolutionId !== sln.id) {
      this.lastSolutionId = sln.id;
      this.selectedWireId = null;
      this.selectedDataNodeId = null;
      this.selectedCardId = null;
      this.lastTestReport = null;
      this.baselineSnapshots.clear();
      this.stopAllGenerators();
      state.activeScratchpadBoardId = sln.scratchpads?.[0]?.id || '';
      state.scratchpadCardStates.clear();
    }

    if (!sln.scratchpads || sln.scratchpads.length === 0) {
      const autoBoard = createAutoScratchpadBoard(sln, 'Multi-View Scratchpad');
      sln.scratchpads = [autoBoard];
      state.activeScratchpadBoardId = autoBoard.id;
    }

    let board = sln.scratchpads.find((b) => b.id === state.activeScratchpadBoardId);
    if (!board) {
      board = sln.scratchpads[0];
      state.activeScratchpadBoardId = board.id;
    }
    return board;
  }

  public addCardForModule(state: StudioState, callbacks: StudioCallbacks, moduleId: string): void {
    const board = this.ensureActiveBoard(state);
    const idx = getSolutionGraphIndex(state.solution);
    const entry = idx.moduleById.get(moduleId);
    if (!entry) return;

    const offset = board.cards.length;
    // Place neatly without overlapping any existing card (respects arbitrary custom/tablet/desktop card widths)
    let nextX = 420;
    let nextY = 40;
    if (board.cards.length > 0) {
      const col = offset % 2;
      const col0Cards = board.cards.filter((c) => c.x < 680);
      const col1Cards = board.cards.filter((c) => c.x >= 680);
      if (col === 0) {
        nextX = 420;
        nextY = col0Cards.reduce((acc, c) => Math.max(acc, c.y + c.height + 36), 40);
      } else {
        const col0MaxRight = col0Cards.reduce((acc, c) => Math.max(acc, c.x + c.width + 40), 860);
        nextX = Math.max(860, col0MaxRight);
        nextY = col1Cards.reduce((acc, c) => Math.max(acc, c.y + c.height + 36), 40);
      }
    }
    const card: ScratchpadPreviewCard = {
      id: uid('sp_card'),
      moduleId: entry.module.id,
      title: `${entry.module.name} (#${offset + 1})`,
      x: nextX,
      y: nextY,
      width: 390,
      height: 350,
      viewport: 'mobile'
    };
    board.cards.push(card);
    this.selectedCardId = card.id;
    this.selectedDataNodeId = null;
    this.selectedWireId = null;
    saveSolutionToBrowser(state.solution);
    this.render(state, callbacks);
    showToast(`Inserted '${entry.module.name}' preview into Scratchpad`);
  }

  private stopAllGenerators(): void {
    this.playingGeneratorIds.clear();
    if (this.generatorTimer !== null) {
      window.clearInterval(this.generatorTimer);
      this.generatorTimer = null;
    }
  }

  private toggleGeneratorPlay(state: StudioState, callbacks: StudioCallbacks, nodeId: string): void {
    if (this.playingGeneratorIds.has(nodeId)) {
      this.playingGeneratorIds.delete(nodeId);
    } else {
      this.playingGeneratorIds.add(nodeId);
    }
    if (this.playingGeneratorIds.size === 0) {
      this.stopAllGenerators();
    } else if (this.generatorTimer === null) {
      this.generatorTimer = window.setInterval(() => {
        const host = document.getElementById('scratchpadStage');
        if (!host || host.hidden || !this.lastState || !this.lastCallbacks) {
          this.stopAllGenerators();
          return;
        }
        const board = this.ensureActiveBoard(this.lastState);
        let stepped = false;
        for (const dn of board.dataNodes) {
          if (this.playingGeneratorIds.has(dn.id) && dn.generator) {
            stepScratchpadGenerator(dn);
            stepped = true;
          }
        }
        if (stepped) {
          this.render(this.lastState, this.lastCallbacks);
        } else {
          this.stopAllGenerators();
        }
      }, 900);
    }
    this.render(state, callbacks);
  }

  private fitToView(board: ScratchpadBoard): void {
    const vp = document.getElementById('spViewport');
    const vw = vp?.clientWidth || 920;
    const vh = vp?.clientHeight || 560;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const dn of board.dataNodes) {
      const w = dn.width || 276;
      minX = Math.min(minX, dn.x);
      minY = Math.min(minY, dn.y);
      maxX = Math.max(maxX, dn.x + w);
      maxY = Math.max(maxY, dn.y + 240);
    }
    for (const c of board.cards) {
      minX = Math.min(minX, c.x);
      minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x + c.width);
      maxY = Math.max(maxY, c.y + c.height);
    }

    if (!Number.isFinite(minX)) {
      this.panX = 36;
      this.panY = 28;
      this.zoom = 0.92;
      return;
    }
    const pad = 44;
    const bw = Math.max(320, maxX - minX + pad * 2);
    const bh = Math.max(260, maxY - minY + pad * 2);
    this.zoom = Math.max(0.35, Math.min(1.05, Math.min(vw / bw, vh / bh)));
    this.panX = Math.round((vw - (maxX - minX) * this.zoom) / 2 - minX * this.zoom);
    this.panY = Math.round((vh - (maxY - minY) * this.zoom) / 2 - minY * this.zoom);
  }

  private applyWorldTransform(): void {
    const world = document.getElementById('spWorld');
    if (world) {
      world.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
    }
    const vp = document.getElementById('spViewport');
    if (vp) {
      const step = Math.max(10, 20 * this.zoom);
      vp.style.backgroundSize = `${step}px ${step}px`;
      vp.style.backgroundPosition = `${this.panX}px ${this.panY}px`;
    }
    const lbl = document.getElementById('spZoomLbl');
    if (lbl) lbl.textContent = `${Math.round(this.zoom * 100)}%`;
  }

  private getPortWorldPosition(
    board: ScratchpadBoard,
    side: 'out' | 'in',
    kind: 'data' | 'preview',
    nodeId: string,
    field: string
  ): { x: number; y: number } {
    // Prefer exact live DOM port coordinates when available
    const world = document.getElementById('spWorld');
    if (world) {
      const selector =
        side === 'out'
          ? `[data-sp-port-out="${CSS.escape(field)}"][data-sp-node-id="${CSS.escape(nodeId)}"]`
          : `[data-sp-port-in="${CSS.escape(field)}"][data-sp-card-id="${CSS.escape(nodeId)}"]`;
      const dot = world.querySelector<HTMLElement>(selector) ||
        world.querySelector<HTMLElement>(
          side === 'out'
            ? `[data-sp-port-out="*"][data-sp-node-id="${CSS.escape(nodeId)}"]`
            : `[data-sp-port-in="*"][data-sp-card-id="${CSS.escape(nodeId)}"]`
        );
      if (dot) {
        const wRect = world.getBoundingClientRect();
        const dRect = dot.getBoundingClientRect();
        return {
          x: (dRect.left + dRect.width / 2 - wRect.left) / this.zoom,
          y: (dRect.top + dRect.height / 2 - wRect.top) / this.zoom
        };
      }
    }

    // Fallback deterministic geometry
    if (kind === 'data') {
      const dn = board.dataNodes.find((d) => d.id === nodeId);
      if (dn) return { x: dn.x + (dn.width || 276), y: dn.y + 64 };
    } else {
      const card = board.cards.find((c) => c.id === nodeId);
      if (card) {
        return { x: side === 'out' ? card.x + card.width : card.x, y: card.y + 64 };
      }
    }
    return { x: 0, y: 0 };
  }

  private renderWiresOnly(state: StudioState): void {
    const board = this.ensureActiveBoard(state);
    const svgG = document.getElementById('spWiresG');
    const labelsLayer = document.getElementById('spWireLabels');
    if (!svgG || !labelsLayer) return;

    const paths: string[] = [];
    const pills: string[] = [];

    for (const wire of board.wires) {
      const p1 = this.getPortWorldPosition(board, 'out', wire.fromKind, wire.fromNodeId, wire.fromField);
      const p2 = this.getPortWorldPosition(board, 'in', 'preview', wire.toCardId, wire.toField);
      const dx = Math.max(54, Math.abs(p2.x - p1.x) * 0.45);
      const c1x = p1.x + dx;
      const c2x = p2.x - dx;
      const d = `M ${p1.x} ${p1.y} C ${c1x} ${p1.y}, ${c2x} ${p2.y}, ${p2.x} ${p2.y}`;
      const mx = 0.125 * p1.x + 0.375 * c1x + 0.375 * c2x + 0.125 * p2.x;
      const my = 0.125 * p1.y + 0.375 * p1.y + 0.375 * p2.y + 0.125 * p2.y;

      let stroke = '#f59e0b';
      if (wire.fromKind === 'data') {
        const dn = board.dataNodes.find((x) => x.id === wire.fromNodeId);
        stroke = dn?.color || DATA_KIND_META[dn?.kind || 'fixture'].color;
      }
      const isSelected = wire.id === this.selectedWireId;
      const isDisabled = wire.enabled === false;
      const cls = `sp-wire-path${isSelected ? ' selected' : ''}${isDisabled ? ' disabled' : ''}`;

      paths.push(
        `<path class="${cls}" data-sp-wire="${escapeHtml(wire.id)}" d="${d}" stroke="${escapeHtml(stroke)}" marker-end="url(#spArrow)" />`
      );

      const mapText =
        wire.fromField === '*' && wire.toField === '*'
          ? wire.label || 'All Fields'
          : `${wire.fromField} → ${wire.toField}`;
      const txBadge = wire.transformExpr ? ` <span class="sp-wire-fx">ƒ(${escapeHtml(wire.transformExpr)})</span>` : '';
      pills.push(
        `<button type="button" class="sp-wire-pill${isSelected ? ' selected' : ''}${isDisabled ? ' disabled' : ''}" data-sp-wire="${escapeHtml(wire.id)}" style="left:${Math.round(mx)}px;top:${Math.round(my)}px;border-color:${escapeHtml(stroke)}88">
          <span class="dot" style="background:${escapeHtml(stroke)}"></span>
          <span>${escapeHtml(mapText)}</span>${txBadge}
        </button>`
      );
    }

    svgG.innerHTML = paths.join('');
    labelsLayer.innerHTML = pills.join('');

    const bindWireClick = (el: Element) => {
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const id = (el as HTMLElement).dataset.spWire;
        if (!id || !this.lastState || !this.lastCallbacks) return;
        this.selectedWireId = id;
        this.selectedCardId = null;
        this.selectedDataNodeId = null;
        this.showInspector = true;
        this.render(this.lastState, this.lastCallbacks);
      });
    };
    svgG.querySelectorAll('[data-sp-wire]').forEach(bindWireClick);
    labelsLayer.querySelectorAll('[data-sp-wire]').forEach(bindWireClick);
  }

  private bindGlobalPointerEvents(): void {
    if (this.pointerBound) return;
    this.pointerBound = true;

    window.addEventListener('pointermove', (e) => {
      if (!this.lastState || !this.lastCallbacks) return;
      const stage = document.getElementById('scratchpadStage');
      if (!stage || stage.hidden) return;
      const board = this.ensureActiveBoard(this.lastState);

      if (this.isPanning) {
        this.panX = this.panOriginX + (e.clientX - this.panStartX);
        this.panY = this.panOriginY + (e.clientY - this.panStartY);
        this.applyWorldTransform();
        return;
      }

      if (this.draggingItem) {
        const dx = (e.clientX - this.draggingItem.startClientX) / this.zoom;
        const dy = (e.clientY - this.draggingItem.startClientY) / this.zoom;
        const snap = board.snapGrid !== false ? 20 : 1;
        const nx = Math.round((this.draggingItem.origX + dx) / snap) * snap;
        const ny = Math.round((this.draggingItem.origY + dy) / snap) * snap;

        if (this.draggingItem.kind === 'card') {
          const card = board.cards.find((c) => c.id === this.draggingItem!.id);
          if (card) {
            card.x = nx;
            card.y = ny;
            const el = document.querySelector<HTMLElement>(`.sp-card[data-sp-card="${card.id}"]`);
            if (el) {
              el.style.left = `${nx}px`;
              el.style.top = `${ny}px`;
            }
          }
        } else {
          const dn = board.dataNodes.find((d) => d.id === this.draggingItem!.id);
          if (dn) {
            dn.x = nx;
            dn.y = ny;
            const el = document.querySelector<HTMLElement>(`.sp-data-node[data-sp-data="${dn.id}"]`);
            if (el) {
              el.style.left = `${nx}px`;
              el.style.top = `${ny}px`;
            }
          }
        }
        this.renderWiresOnly(this.lastState);
        return;
      }

      if (this.resizingCard) {
        const card = board.cards.find((c) => c.id === this.resizingCard!.cardId);
        if (card) {
          const dw = (e.clientX - this.resizingCard.startClientX) / this.zoom;
          const dh = (e.clientY - this.resizingCard.startClientY) / this.zoom;
          card.width = Math.max(280, Math.min(920, Math.round(this.resizingCard.origW + dw)));
          card.height = Math.max(240, Math.min(820, Math.round(this.resizingCard.origH + dh)));
          card.viewport = 'custom';
          const el = document.querySelector<HTMLElement>(`.sp-card[data-sp-card="${card.id}"]`);
          if (el) {
            el.style.width = `${card.width}px`;
            el.style.height = `${card.height}px`;
          }
          this.renderWiresOnly(this.lastState);
        }
        return;
      }

      if (this.activeWire) {
        const vp = document.getElementById('spViewport');
        if (!vp) return;
        const rect = vp.getBoundingClientRect();
        this.activeWire.curX = (e.clientX - rect.left - this.panX) / this.zoom;
        this.activeWire.curY = (e.clientY - rect.top - this.panY) / this.zoom;
        const preview = document.getElementById('spWirePreview');
        if (preview) {
          const { startX, startY, curX, curY } = this.activeWire;
          const dx = Math.max(48, Math.abs(curX - startX) * 0.45);
          preview.setAttribute('d', `M ${startX} ${startY} C ${startX + dx} ${startY}, ${curX - dx} ${curY}, ${curX} ${curY}`);
          preview.style.display = 'block';
        }
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.lastState || !this.lastCallbacks) return;
      if (this.isPanning) {
        this.isPanning = false;
        document.getElementById('spViewport')?.classList.remove('panning');
      }
      if (this.draggingItem) {
        this.draggingItem = null;
        saveSolutionToBrowser(this.lastState.solution);
      }
      if (this.resizingCard) {
        this.resizingCard = null;
        saveSolutionToBrowser(this.lastState.solution);
        this.render(this.lastState, this.lastCallbacks);
      }
      if (this.activeWire) {
        const wire = this.activeWire;
        this.activeWire = null;
        const preview = document.getElementById('spWirePreview');
        if (preview) preview.style.display = 'none';

        const targetEl = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
        const inPortEl = targetEl?.closest<HTMLElement>('[data-sp-port-in]');
        const cardEl = targetEl?.closest<HTMLElement>('[data-sp-card]');
        const toCardId = inPortEl?.dataset.spCardId || cardEl?.dataset.spCard || null;

        if (toCardId && !(wire.fromKind === 'preview' && wire.fromNodeId === toCardId)) {
          const board = this.ensureActiveBoard(this.lastState);
          const toField = inPortEl?.dataset.spPortIn || (wire.fromField === '*' ? '*' : wire.fromField);
          const created: ScratchpadWire = {
            id: uid('sp_w'),
            fromKind: wire.fromKind,
            fromNodeId: wire.fromNodeId,
            fromField: wire.fromField,
            toCardId,
            toField,
            label: `${wire.fromField} → ${toField}`,
            enabled: true
          };
          board.wires.push(created);
          this.selectedWireId = created.id;
          this.selectedCardId = null;
          this.selectedDataNodeId = null;
          this.showInspector = true;
          saveSolutionToBrowser(this.lastState.solution);
          this.render(this.lastState, this.lastCallbacks);
          showToast(`Wired ${wire.fromField} → ${toField}`);
        }
      }
    });
  }

  private parseTypedInputValue(raw: string, currentVal: unknown): unknown {
    const trimmed = raw.trim();
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    if (typeof currentVal === 'number' || (trimmed !== '' && /^-?\d+(\.\d+)?$/.test(trimmed))) {
      const n = Number(trimmed);
      if (Number.isFinite(n)) return n;
    }
    return raw;
  }

  public render(state: StudioState, callbacks: StudioCallbacks): void {
    this.lastState = state;
    this.lastCallbacks = callbacks;
    this.bindGlobalPointerEvents();

    const host = getRequiredEl('scratchpadStage');
    const sln = state.solution;
    const idx = getSolutionGraphIndex(sln);
    const board = this.ensureActiveBoard(state);
    const evaluated = evaluateScratchpadBoard(sln, board, state.scratchpadCardStates);
    const { assertionResults } = evaluateScratchpadAssertions(sln, board, evaluated);
    const assertionsPass = assertionResults.filter((r) => r.passed).length;

    const boardsOpts = (sln.scratchpads || [])
      .map((b) => `<option value="${escapeHtml(b.id)}"${b.id === board.id ? ' selected' : ''}>${escapeHtml(b.name)} (${b.cards.length} views · ${b.wires.length} wires)</option>`)
      .join('');

    const tplOpts = SCRATCHPAD_BOARD_TEMPLATES.map(
      (t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name.replace(/\s*\([^)]*\)/g, ''))} (${escapeHtml(t.badge)})</option>`
    ).join('');

    const addHits = this.addViewQuery.trim()
      ? idx.search(this.addViewQuery, { limit: 16 })
      : [];
    const addDropdownHtml = this.addViewQuery.trim()
      ? `<div class="sp-add-dropdown scroller" id="spAddDropdown">
          ${
            addHits.length === 0
              ? `<div class="af-search-empty">No matching views across ${idx.allModules.length.toLocaleString()} modules</div>`
              : addHits
                  .map(
                    (h) => `<button type="button" class="af-search-hit" data-sp-insert-mod="${escapeHtml(h.module.id)}">
                      <span class="dot" style="background:${escapeHtml(h.project.color)}"></span>
                      <span class="af-search-hit-name">${escapeHtml(h.module.name)}</span>
                      <span class="af-search-hit-meta">${escapeHtml(h.project.namespace)}/${escapeHtml(h.topFolder)} · ${h.module.kind}</span>
                    </button>`
                  )
                  .join('')
          }
        </div>`
      : '';

    // Render Test Data Nodes
    const dataNodesHtml = board.dataNodes
      .map((dn) => {
        const meta = DATA_KIND_META[dn.kind];
        const accent = dn.color || meta.color;
        const isSel = dn.id === this.selectedDataNodeId;
        const resolved = resolveDataNodeValues(dn);
        const entries = Object.entries(resolved);

        let bodyHtml = '';
        if (dn.kind === 'scenario' && dn.scenarios?.length) {
          const chips = dn.scenarios
            .map(
              (sc) =>
                `<button type="button" class="sp-scen-chip${sc.id === dn.activeScenarioId ? ' active' : ''}" data-sp-set-scen="${escapeHtml(dn.id)}" data-sp-scen-id="${escapeHtml(sc.id)}">${escapeHtml(sc.name)}</button>`
            )
            .join('');
          bodyHtml = `
            <div class="sp-scen-grid">${chips}</div>
            <div class="sp-kv-list">
              ${entries
                .map(
                  ([k, v]) => `<div class="sp-port-row out">
                    <span class="sp-kv-k">${escapeHtml(k)}</span>
                    <span class="sp-kv-v mono">${escapeHtml(JSON.stringify(v))}</span>
                    <span class="sp-port-dot out" data-sp-port-out="${escapeHtml(k)}" data-sp-node-id="${escapeHtml(dn.id)}" data-sp-node-kind="data" style="background:${escapeHtml(accent)}" title="Drag wire from '${escapeHtml(k)}' to any preview card"></span>
                  </div>`
                )
                .join('')}
            </div>
          `;
        } else if (dn.kind === 'generator' && dn.generator) {
          const g = dn.generator;
          const isPlaying = this.playingGeneratorIds.has(dn.id);
          bodyHtml = `
            <div class="sp-gen-box">
              <div class="sp-gen-top">
                <span class="mono"><strong>${escapeHtml(g.field)}</strong> = <span class="sp-gen-val">${g.current}</span></span>
                <span class="sp-gen-mode">${escapeHtml(g.mode)} [${g.min}..${g.max}]</span>
              </div>
              <input type="range" class="sp-gen-slider" data-sp-gen-slide="${escapeHtml(dn.id)}" min="${g.min}" max="${g.max}" step="${Math.max(1, g.step)}" value="${g.current}" />
              <div class="sp-gen-controls">
                <button type="button" class="btn btn-sm" data-sp-gen-step="${escapeHtml(dn.id)}">⏭ Step</button>
                <button type="button" class="btn btn-sm${isPlaying ? ' btn-hero' : ''}" data-sp-gen-play="${escapeHtml(dn.id)}">${isPlaying ? '⏸ Pause' : '▶ Sweep'}</button>
                <select class="console-select" data-sp-gen-mode="${escapeHtml(dn.id)}" aria-label="Generator Mode">
                  <option value="boundary"${g.mode === 'boundary' ? ' selected' : ''}>boundary</option>
                  <option value="linear"${g.mode === 'linear' ? ' selected' : ''}>linear</option>
                  <option value="random"${g.mode === 'random' ? ' selected' : ''}>random</option>
                </select>
              </div>
            </div>
            <div class="sp-kv-list">
              <div class="sp-port-row out">
                <span class="sp-kv-k">${escapeHtml(g.field)}</span>
                <span class="sp-kv-v mono">${g.current}</span>
                <span class="sp-port-dot out" data-sp-port-out="${escapeHtml(g.field)}" data-sp-node-id="${escapeHtml(dn.id)}" data-sp-node-kind="data" style="background:${escapeHtml(accent)}" title="Drag wire from '${escapeHtml(g.field)}'"></span>
              </div>
            </div>
          `;
        } else if (dn.kind === 'mock' && dn.mockConfig) {
          const mc = dn.mockConfig;
          const chips = (mc.presets || [])
            .map(
              (mp) =>
                `<button type="button" class="sp-scen-chip${mp.id === mc.activePresetId ? ' active' : ''}" data-sp-set-mock-preset="${escapeHtml(dn.id)}" data-sp-mock-preset-id="${escapeHtml(mp.id)}">${escapeHtml(mp.name)}</button>`
            )
            .join('');
          bodyHtml = `
            <div class="sp-gen-top" style="margin-bottom:4px">
              <span class="mono" style="font-size:10px"><strong>${escapeHtml(mc.targetContract)}</strong></span>
              <span class="sp-gen-mode">${mc.mockEnabled ? `MOCK:${escapeHtml(mc.mockMode)}` : 'LIVE DI'}</span>
            </div>
            ${chips ? `<div class="sp-scen-grid">${chips}</div>` : ''}
            <div class="sp-kv-list">
              ${entries
                .slice(0, 5)
                .map(
                  ([k, v]) => `<div class="sp-port-row out">
                    <span class="sp-kv-k">${escapeHtml(k)}</span>
                    <span class="sp-kv-v mono">${escapeHtml(JSON.stringify(v))}</span>
                    <span class="sp-port-dot out" data-sp-port-out="${escapeHtml(k)}" data-sp-node-id="${escapeHtml(dn.id)}" data-sp-node-kind="data" style="background:${escapeHtml(accent)}" title="Drag wire from '${escapeHtml(k)}'"></span>
                  </div>`
                )
                .join('')}
            </div>
          `;
        } else {
          // Fixture key-value table with live inline editing
          bodyHtml = `
            <div class="sp-kv-list">
              ${entries
                .map(
                  ([k, v]) => `<div class="sp-port-row out">
                    <span class="sp-kv-k">${escapeHtml(k)}</span>
                    <input class="sp-kv-input mono" data-sp-fix-node="${escapeHtml(dn.id)}" data-sp-fix-key="${escapeHtml(k)}" value="${escapeHtml(String(v ?? ''))}" />
                    <span class="sp-port-dot out" data-sp-port-out="${escapeHtml(k)}" data-sp-node-id="${escapeHtml(dn.id)}" data-sp-node-kind="data" style="background:${escapeHtml(accent)}" title="Drag wire from '${escapeHtml(k)}'"></span>
                  </div>`
                )
                .join('')}
            </div>
          `;
        }

        return `<article class="sp-data-node${isSel ? ' selected' : ''}" data-sp-data="${escapeHtml(dn.id)}" style="left:${dn.x}px;top:${dn.y}px;width:${dn.width || 276}px">
          <div class="sp-node-stripe" style="background:${escapeHtml(accent)}"></div>
          <header class="sp-node-head" data-sp-drag-data="${escapeHtml(dn.id)}">
            <div class="sp-node-title">
              <span style="color:${escapeHtml(accent)}">${meta.icon}</span>
              <strong>${escapeHtml(dn.title)}</strong>
              <span class="sp-kind-pill">${meta.label}</span>
            </div>
            <div class="sp-node-btns">
              <button type="button" class="mv-mini-btn" data-sp-del-data="${escapeHtml(dn.id)}" title="Remove Test Data Node">×</button>
            </div>
          </header>
          <div class="sp-data-body">
            <div class="sp-port-row out all-port">
              <span class="sp-kv-k" style="color:${escapeHtml(accent)}">* All Matching Fields</span>
              <span class="sp-port-dot out" data-sp-port-out="*" data-sp-node-id="${escapeHtml(dn.id)}" data-sp-node-kind="data" style="background:${escapeHtml(accent)}" title="Drag wire to inject all matching fields into any Preview Card"></span>
            </div>
            ${bodyHtml}
          </div>
        </article>`;
      })
      .join('');

    // Render Live View Preview Cards
    let cardsPassCount = 0;
    let cardsFailCount = 0;

    const cardsHtml = board.cards
      .map((card) => {
        const entry = idx.moduleById.get(card.moduleId);
        const evalCard = evaluated.get(card.id);
        const isSel = card.id === this.selectedCardId;
        if (!entry || !evalCard) {
          return `<article class="sp-card${isSel ? ' selected' : ''}" data-sp-card="${escapeHtml(card.id)}" style="left:${card.x}px;top:${card.y}px;width:${card.width}px;height:${card.height}px">
            <header class="sp-card-head" data-sp-drag-card="${escapeHtml(card.id)}">
              <strong>Missing module: ${escapeHtml(card.moduleId)}</strong>
              <button type="button" class="mv-mini-btn" data-sp-del-card="${escapeHtml(card.id)}">×</button>
            </header>
          </article>`;
        }

        const graph = resolveModuleGraph(sln, entry.module.id, entry.module.graph);
        const summary = evaluateModuleSummary(graph, evalCard.effectiveState);
        if (summary.allHold) cardsPassCount++;
        else cardsFailCount++;

        const stateNodes = getNodesByKind(graph.nodes, 'state');
        const inPortsHtml = [
          `<div class="sp-port-chip in">
            <span class="sp-port-dot in" data-sp-port-in="*" data-sp-card-id="${escapeHtml(card.id)}" style="background:#8b5cf6" title="Drop test-data wire here to bind all matching fields"></span>
            <span>* In</span>
          </div>`,
          ...stateNodes.slice(0, 4).map((st) => {
            const wired = evalCard.wiredFields.has(st.name);
            return `<div class="sp-port-chip in${wired ? ' wired' : ''}">
              <span class="sp-port-dot in" data-sp-port-in="${escapeHtml(st.name)}" data-sp-card-id="${escapeHtml(card.id)}" style="background:${wired ? '#8b5cf6' : '#64748b'}" title="Drop wire onto state '${escapeHtml(st.name)}'"></span>
              <span>${escapeHtml(st.name)}</span>
            </div>`;
          })
        ].join('');

        const outPortsHtml = stateNodes
          .slice(0, 3)
          .map((st) => {
            const val = evalCard.effectiveState[st.name];
            return `<div class="sp-port-chip out dnd-draggable-chip" data-sp-card-field="${escapeHtml(st.name)}" data-sp-card-id="${escapeHtml(card.id)}" data-sp-card-val="${escapeHtml(String(val ?? ''))}" title="Drag '${escapeHtml(st.name)}' onto another Preview Card, Data Node, or Inspector field">
              <span class="mono">${escapeHtml(st.name)}=${escapeHtml(String(val ?? ''))}</span>
              <span class="sp-port-dot out" data-sp-port-out="${escapeHtml(st.name)}" data-sp-node-id="${escapeHtml(card.id)}" data-sp-node-kind="preview" style="background:#f59e0b" title="Drag wire from '${escapeHtml(st.name)}' to another Preview Card!"></span>
            </div>`;
          })
          .join('');

        const baseline = this.baselineSnapshots.get(card.id);
        const diffBadges: string[] = [];
        if (baseline) {
          for (const st of stateNodes) {
            const prevV = baseline[st.name];
            const curV = evalCard.effectiveState[st.name];
            if (prevV !== curV) {
              diffBadges.push(
                `<span class="sp-diff-pill" title="Changed since 📌 baseline snapshot">${escapeHtml(st.name)}: <s>${escapeHtml(String(prevV ?? ''))}</s> → <strong>${escapeHtml(String(curV ?? ''))}</strong></span>`
              );
            }
          }
        }

        return `<article class="sp-card${isSel ? ' selected' : ''}${!summary.allHold ? ' inv-fail' : ''}" data-sp-card="${escapeHtml(card.id)}" style="left:${card.x}px;top:${card.y}px;width:${card.width}px;height:${card.height}px">
          <div class="sp-node-stripe" style="background:${escapeHtml(entry.project.color)}"></div>
          <header class="sp-card-head" data-sp-drag-card="${escapeHtml(card.id)}">
            <div class="sp-card-ident">
              <span class="doc-tab-dot" style="background:${escapeHtml(entry.project.color)}"></span>
              <strong class="sp-card-title">${escapeHtml(card.title || entry.module.name)}</strong>
              <span class="mv-inv ${summary.allHold ? 'ok' : 'err'}" title="${summary.allHold ? 'All Lean 4 invariants hold' : 'Invariant violated under current wired test data!'}">${summary.allHold ? `✓ ${summary.invariants.length} inv` : `✗ Breach`}</span>
            </div>
            <div class="sp-card-actions">
              <button type="button" class="sp-vp-btn${card.viewport === 'mobile' ? ' active' : ''}" data-sp-card-vp="${escapeHtml(card.id)}" data-sp-vp="mobile" title="Mobile 340px">M</button>
              <button type="button" class="sp-vp-btn${card.viewport === 'tablet' ? ' active' : ''}" data-sp-card-vp="${escapeHtml(card.id)}" data-sp-vp="tablet" title="Tablet 480px">T</button>
              <button type="button" class="sp-vp-btn${card.viewport === 'desktop' ? ' active' : ''}" data-sp-card-vp="${escapeHtml(card.id)}" data-sp-vp="desktop" title="Desktop 640px">D</button>
              <button type="button" class="mv-mini-btn${baseline ? ' active' : ''}" data-sp-snap-card="${escapeHtml(card.id)}" title="${baseline ? 'Clear/Update Baseline Diff Snapshot' : 'Pin Baseline State Snapshot for Live Diff'}">📌</button>
              <button type="button" class="mv-mini-btn" data-sp-dup-card="${escapeHtml(card.id)}" title="Duplicate preview card (compare same view side-by-side)">⧉</button>
              <button type="button" class="mv-mini-btn" data-sp-open-mod="${escapeHtml(entry.module.id)}" title="Open module Node Graph">◈</button>
              <button type="button" class="mv-mini-btn" data-sp-reset-card="${escapeHtml(card.id)}" title="Reset card local state">↺</button>
              <button type="button" class="mv-mini-btn" data-sp-del-card="${escapeHtml(card.id)}" title="Remove preview card">×</button>
            </div>
          </header>
          <div class="sp-card-ports-strip">
            <div class="sp-ports-group in">${inPortsHtml}</div>
            <div class="sp-ports-group out">${outPortsHtml}</div>
          </div>
          ${diffBadges.length > 0 ? `<div class="sp-diff-strip">${diffBadges.join('')}</div>` : ''}
          <div class="sp-card-body scroller">
            <div class="sp-ui-mount" data-sp-ui-mount="${escapeHtml(card.id)}"></div>
          </div>
          <div class="sp-resize-handle" data-sp-resize="${escapeHtml(card.id)}" title="Drag to resize preview card"></div>
        </article>`;
      })
      .join('');

    const inspectorHtml = this.buildInspectorHtml(state, board, cardsPassCount, cardsFailCount, assertionResults);

    const activeReport = this.lastTestReport && this.lastTestReport.boardId === board.id ? this.lastTestReport : null;
    const testReportDrawerHtml = activeReport
      ? `<section class="sp-test-drawer" id="spTestReportBar">
          <div class="sp-test-drawer-head">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <strong>🧪 Automated Test Matrix</strong>
              <span class="${activeReport.failedCases === 0 ? 'count-ok' : 'count-err'}" style="font-weight:700;font-size:11px">
                ${activeReport.passedCases}/${activeReport.totalCases} cases passed
              </span>
              <span class="mono" style="font-size:10.5px;color:var(--text-muted)">
                ${activeReport.passedAssertions}/${activeReport.totalAssertions} assertions · ${activeReport.durationMs}ms · Click any case to reproduce live
              </span>
            </div>
            <button type="button" class="btn btn-sm" id="spCloseReportBtn">✕</button>
          </div>
          <div class="sp-test-cases scroller">
            ${activeReport.cases
              .map((tc) => {
                const detail =
                  tc.assertionResults
                    .filter((a) => !a.passed)
                    .map((a) => `${a.name}: ${a.detail}`)
                    .join(' · ') ||
                  tc.cardInvariantFailures.map((f) => `${f.cardTitle} breached ${f.failedInvariants.join(', ')}`).join(' · ') ||
                  (tc.assertionResults.length ? `${tc.assertionResults.length} assertion(s) passed` : 'All invariants hold');
                return `<button type="button" class="sp-test-case-row ${tc.passed ? 'pass' : 'fail'}" data-sp-repro-case="${escapeHtml(tc.id)}">
                  <span class="sp-tc-status">${tc.passed ? '✓ PASS' : '✗ FAIL'}</span>
                  <strong class="sp-tc-label">${escapeHtml(tc.label)}</strong>
                  <span class="sp-tc-detail">${escapeHtml(detail)}</span>
                </button>`;
              })
              .join('')}
          </div>
        </section>`
      : '';

    host.innerHTML = `
      <div class="sp-toolbar">
        <div class="sp-tb-group">
          <select id="spBoardSelect" class="console-select" aria-label="Active Scratchpad Board">${boardsOpts}</select>
          <button type="button" class="btn btn-sm" id="spNewBoardBtn" title="Create Blank Scratchpad Board">+ Board</button>
          <select id="spTemplateSelect" class="console-select" aria-label="Scratchpad Testing Template">${tplOpts}</select>
          <button type="button" class="btn btn-sm" id="spCreateFromTplBtn" title="Create a new pre-wired Scratchpad Testing Board from the selected template">+ Template</button>
          ${(sln.scratchpads?.length || 0) > 1 ? `<button type="button" class="btn btn-sm" id="spDelBoardBtn" title="Delete Active Board">✕</button>` : ''}
        </div>

        <div class="sp-tb-group">
          <div class="sp-add-wrap">
            <input id="spAddViewInput" class="input-ctrl mono" style="width:185px;height:24px;font-size:10.5px" placeholder="+ Insert View (${idx.allModules.length.toLocaleString()} avail)…" value="${escapeHtml(this.addViewQuery)}" />
            ${addDropdownHtml}
          </div>
          <button type="button" class="btn btn-sm" id="spAddFixtureBtn" title="Insert editable Key-Value Test Data Fixture">+ Fixture</button>
          <button type="button" class="btn btn-sm" id="spAddScenarioBtn" title="Insert Multi-Scenario Preset Switcher">+ Scenario</button>
          <button type="button" class="btn btn-sm" id="spAddGenBtn" title="Insert Boundary / Sweep Value Generator">+ Generator</button>
          <button type="button" class="btn btn-sm" id="spAddMockBtn" title="Insert DI Service Mock / Fault-Injection Override Node">+ Mock</button>
        </div>

        <div class="sp-tb-group">
          <button type="button" class="btn btn-sm btn-hero" id="spRunTestsBtn" title="Automatically sweep all Scenarios &amp; Generator stops and verify all Lean 4 invariants + custom assertions">▶ Run Tests</button>
          <button type="button" class="btn btn-sm" id="spExportTestsBtn" title="Export standalone node:test regression test file (.test.mjs)">⬇ Tests</button>
          <button type="button" class="btn btn-sm" id="spTidyBtn" title="Auto-arrange data nodes & preview cards">⊞ Tidy</button>
          <button type="button" class="btn btn-sm" id="spResetAllBtn" title="Reset local interactive state across all preview cards">↺</button>
          <button type="button" class="btn btn-sm" id="spLoadLabBtn" title="Open the 5-board Scratchpad Testing Lab Showcase">🧪 5-Board Lab</button>
          <button type="button" class="btn btn-sm${this.showInspector ? ' active' : ''}" id="spToggleInspBtn">⚙ Info</button>
        </div>
      </div>

      <div class="sp-workspace">
        <div class="sp-viewport" id="spViewport">
          <div class="sp-world" id="spWorld">
            <svg class="sp-wires-svg" id="spWiresSvg">
              <defs>
                <marker id="spArrow" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
                  <polygon points="0 0, 7 3.5, 0 7" fill="#8b5cf6" />
                </marker>
              </defs>
              <g id="spWiresG"></g>
              <path id="spWirePreview" class="sp-wire-preview" d="" style="display:none"></path>
            </svg>
            <div class="sp-wire-labels" id="spWireLabels"></div>
            <div class="sp-nodes-layer">${dataNodesHtml}${cardsHtml}</div>
          </div>

          <div class="af-hud-bottom">
            <span class="mono" style="color:var(--text-muted);font-size:10px">
              ${board.cards.length} previews · ${board.dataNodes.length} data · ${board.wires.length} wires ·
              <span class="count-ok">${cardsPassCount} ✓</span>${cardsFailCount ? ` · <span class="count-err">${cardsFailCount} ✗</span>` : ''}${assertionResults.length ? ` · <span class="${assertionsPass === assertionResults.length ? 'count-ok' : 'count-err'}">${assertionsPass}/${assertionResults.length} assert</span>` : ''}
            </span>
            <span class="af-tb-sep"></span>
            <button type="button" class="hud-btn" id="spZoomOutBtn">−</button>
            <button type="button" class="hud-btn" id="spZoomResetBtn"><span id="spZoomLbl">${Math.round(this.zoom * 100)}%</span></button>
            <button type="button" class="hud-btn" id="spZoomInBtn">+</button>
            <button type="button" class="hud-btn" id="spFitBtn">Fit</button>
          </div>
        </div>

        <aside class="sp-inspector" id="spInspector" ${this.showInspector ? '' : 'hidden'}>
          ${inspectorHtml}
        </aside>
      </div>
      ${testReportDrawerHtml}
    `;

    // Mount live interactive UI inside each Scratchpad Preview Card!
    for (const card of board.cards) {
      const mountEl = host.querySelector<HTMLElement>(`[data-sp-ui-mount="${card.id}"]`);
      const entry = idx.moduleById.get(card.moduleId);
      const evalCard = evaluated.get(card.id);
      if (!mountEl || !entry || !evalCard) continue;
      const graph = resolveModuleGraph(sln, entry.module.id, entry.module.graph);

      renderLiveModuleUi({
        mountEl,
        graph,
        rtState: evalCard.effectiveState,
        locale: card.locale || state.previewLocale,
        onStateMutated: (nextState) => {
          state.scratchpadCardStates.set(card.id, { ...nextState });
          // If the user clicked a button inside a card whose field was wired by a data node,
          // let local interaction update the card's local state & propagate downstream!
          this.render(state, callbacks);
        }
      });
    }

    this.applyWorldTransform();
    requestAnimationFrame(() => this.renderWiresOnly(state));
    this.wireStageEvents(state, callbacks, board);
  }

  private buildInspectorHtml(
    state: StudioState,
    board: ScratchpadBoard,
    passCount: number,
    failCount: number,
    assertionResults: ScratchpadAssertionResult[]
  ): string {
    const idx = getSolutionGraphIndex(state.solution);

    // 1. Wire Inspector
    if (this.selectedWireId) {
      const wire = board.wires.find((w) => w.id === this.selectedWireId);
      if (wire) {
        const srcName =
          wire.fromKind === 'data'
            ? board.dataNodes.find((d) => d.id === wire.fromNodeId)?.title || wire.fromNodeId
            : board.cards.find((c) => c.id === wire.fromNodeId)?.title || wire.fromNodeId;
        const dstCard = board.cards.find((c) => c.id === wire.toCardId);
        return `
          <div class="af-insp-head">
            <span class="af-insp-title">Test Data Wire</span>
            <button type="button" class="btn btn-sm" id="spClearSelBtn">Board</button>
          </div>
          <div class="af-insp-body scroller">
            <div class="af-insp-card">
              <div class="af-insp-label">Binding</div>
              <div style="font-size:11.5px"><strong>${escapeHtml(srcName)}</strong> → <strong>${escapeHtml(dstCard?.title || wire.toCardId)}</strong></div>
              <label class="sln-field">
                <span>Source Field (or <code>*</code>)</span>
                <input id="spWireFromField" class="input-ctrl mono" value="${escapeHtml(wire.fromField)}" />
              </label>
              <label class="sln-field">
                <span>Target State Field (or <code>*</code>)</span>
                <input id="spWireToField" class="input-ctrl mono" value="${escapeHtml(wire.toField)}" />
              </label>
              <label class="sln-field">
                <span>Pure Transform Expr in <code>x</code> (optional)</span>
                <input id="spWireTransform" class="input-ctrl mono" placeholder="e.g. Math.min(100, x * 2)" value="${escapeHtml(wire.transformExpr || '')}" />
              </label>
              <label class="sln-field">
                <span>Label</span>
                <input id="spWireLabel" class="input-ctrl" value="${escapeHtml(wire.label || '')}" />
              </label>
              <label class="dbg-check-inline">
                <input type="checkbox" id="spWireEnabled" ${wire.enabled !== false ? 'checked' : ''} />
                <span>Wire Enabled</span>
              </label>
              <button type="button" class="btn btn-sm" id="spDelWireBtn" style="color:var(--accent-danger-text);margin-top:4px">✕ Delete Wire</button>
            </div>
          </div>
        `;
      }
    }

    // 2. Test Data Node Inspector
    if (this.selectedDataNodeId) {
      const dn = board.dataNodes.find((d) => d.id === this.selectedDataNodeId);
      if (dn) {
        return `
          <div class="af-insp-head">
            <span class="af-insp-title">Test Data Node</span>
            <button type="button" class="btn btn-sm" id="spClearSelBtn">Board</button>
          </div>
          <div class="af-insp-body scroller">
            <div class="af-insp-card">
              <label class="sln-field">
                <span>Title</span>
                <input id="spDnTitle" class="input-ctrl" value="${escapeHtml(dn.title)}" />
              </label>
              ${
                dn.kind === 'generator' && dn.generator
                  ? `<label class="sln-field">
                      <span>Target Field</span>
                      <input id="spGenField" class="input-ctrl mono" value="${escapeHtml(dn.generator.field)}" />
                    </label>
                    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px">
                      <label class="sln-field"><span>Min</span><input id="spGenMin" type="number" class="input-ctrl mono" value="${dn.generator.min}" /></label>
                      <label class="sln-field"><span>Max</span><input id="spGenMax" type="number" class="input-ctrl mono" value="${dn.generator.max}" /></label>
                      <label class="sln-field"><span>Step</span><input id="spGenStep" type="number" class="input-ctrl mono" value="${dn.generator.step}" /></label>
                    </div>`
                  : `<div class="af-insp-label">Add Key-Value Field</div>
                    <div style="display:flex;gap:4px">
                      <input id="spAddFieldKey" class="input-ctrl mono" placeholder="field" style="width:48%" />
                      <input id="spAddFieldVal" class="input-ctrl mono" placeholder="value" style="width:52%" />
                    </div>
                    <button type="button" class="btn btn-sm" id="spAddFieldBtn">+ Set Field</button>`
              }
              <button type="button" class="btn btn-sm" data-sp-del-data="${escapeHtml(dn.id)}" style="color:var(--accent-danger-text);margin-top:4px">✕ Delete Node</button>
            </div>
          </div>
        `;
      }
    }

    // 3. Preview Card Inspector
    if (this.selectedCardId) {
      const card = board.cards.find((c) => c.id === this.selectedCardId);
      if (card) {
        const entry = idx.moduleById.get(card.moduleId);
        return `
          <div class="af-insp-head">
            <span class="af-insp-title">Preview Card</span>
            <button type="button" class="btn btn-sm" id="spClearSelBtn">Board</button>
          </div>
          <div class="af-insp-body scroller">
            <div class="af-insp-card">
              <div style="font-size:11px;color:var(--text-secondary)">Module: <code>${escapeHtml(entry?.project.namespace || '')}.${escapeHtml(entry?.module.name || card.moduleId)}</code></div>
              <label class="sln-field">
                <span>Card Title</span>
                <input id="spCardTitle" class="input-ctrl" value="${escapeHtml(card.title || '')}" />
              </label>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">
                <label class="sln-field"><span>Width (px)</span><input id="spCardW" type="number" class="input-ctrl mono" value="${card.width}" /></label>
                <label class="sln-field"><span>Height (px)</span><input id="spCardH" type="number" class="input-ctrl mono" value="${card.height}" /></label>
              </div>
              <button type="button" class="btn btn-sm" data-sp-dup-card="${escapeHtml(card.id)}">⧉ Duplicate Card</button>
              <button type="button" class="btn btn-sm" data-sp-del-card="${escapeHtml(card.id)}" style="color:var(--accent-danger-text)">✕ Remove Card</button>
            </div>
          </div>
        `;
      }
    }

    // 4. Board Overview + Quick-Wire Builder
    const sourceOpts = [
      ...board.dataNodes.map((d) => `<option value="data:${escapeHtml(d.id)}">[Data] ${escapeHtml(d.title)}</option>`),
      ...board.cards.map((c) => `<option value="preview:${escapeHtml(c.id)}">[View] ${escapeHtml(c.title || c.moduleId)}</option>`)
    ].join('');
    const cardOpts = board.cards
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title || c.moduleId)}</option>`)
      .join('');

    return `
      <div class="af-insp-head">
        <span class="af-insp-title">Scratchpad Board</span>
      </div>
      <div class="af-insp-body scroller">
        <div class="af-health-grid">
          <div class="af-health-tile"><strong>${board.cards.length}</strong><span>Live Previews</span></div>
          <div class="af-health-tile"><strong>${board.dataNodes.length}</strong><span>Test Data</span></div>
          <div class="af-health-tile"><strong>${board.wires.length}</strong><span>Data Wires</span></div>
          <div class="af-health-tile"><strong class="${failCount === 0 ? 'count-ok' : 'count-err'}">${passCount}/${passCount + failCount}</strong><span>Invariants OK</span></div>
        </div>

        <div class="af-insp-card">
          <label class="sln-field">
            <span>Board Name</span>
            <input id="spBoardNameInp" class="input-ctrl" value="${escapeHtml(board.name)}" />
          </label>
          <div style="font-size:10.5px;color:var(--text-muted)">
            Drag from any colored right output dot (<code>*</code> or field) onto a Preview Card's left dot to wire live test data or cross-view bindings.
          </div>
        </div>

        ${
          sourceOpts && cardOpts
            ? `<div class="af-insp-card">
                <div class="af-insp-label">Quick-Wire Data → View</div>
                <select id="spQwSrc" class="select-ctrl">${sourceOpts}</select>
                <select id="spQwDst" class="select-ctrl">${cardOpts}</select>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">
                  <input id="spQwFromField" class="input-ctrl mono" value="*" placeholder="from (* or key)" />
                  <input id="spQwToField" class="input-ctrl mono" value="*" placeholder="to (* or key)" />
                </div>
                <input id="spQwTransform" class="input-ctrl mono" placeholder="Transform expr (optional, e.g. x * 2)" />
                <button type="button" class="btn btn-sm btn-hero" id="spQwAddBtn">+ Wire Connection</button>
              </div>`
            : ''
        }

        <div class="af-insp-card">
          <div class="af-insp-label">Live Assertions (${assertionResults.filter((r) => r.passed).length}/${assertionResults.length})</div>
          ${
            assertionResults.length === 0
              ? `<div style="font-size:11px;color:var(--text-muted)">Add invariant or expression assertions below, then click ▶ Run Tests.</div>`
              : assertionResults
                  .map(
                    (ar) => `<div class="sp-ast-row ${ar.passed ? 'pass' : 'fail'}">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:4px">
                        <strong>${ar.passed ? '✓' : '✗'} ${escapeHtml(ar.name)}</strong>
                        <button type="button" class="unlink-btn" data-sp-del-ast="${escapeHtml(ar.assertionId)}" title="Remove assertion">×</button>
                      </div>
                      <div style="font-size:10px;opacity:0.8">${escapeHtml(ar.cardTitle)} · ${escapeHtml(ar.detail)}</div>
                    </div>`
                  )
                  .join('')
          }
          <div class="sp-ast-add">
            <input id="spAstNameInp" class="input-ctrl" placeholder="Assertion name…" />
            <select id="spAstCardSel" class="select-ctrl">
              <option value="*">* All Preview Cards</option>
              ${cardOpts}
            </select>
            <select id="spAstKindSel" class="select-ctrl">
              <option value="invariant_holds">✓ Lean 4 Invariants Hold</option>
              <option value="invariant_fails">✗ Expect Invariant Breach (Negative)</option>
              <option value="expr">ƒ Custom Expr (e.g. qty &gt;= 0)</option>
            </select>
            <input id="spAstExprInp" class="input-ctrl mono" placeholder="Boolean expr (when Custom Expr)" />
            <button type="button" class="btn btn-sm" id="spAddAstBtn">+ Add Assertion</button>
          </div>
        </div>

        <div class="af-insp-card">
          <div class="af-insp-label">Active Wires (${board.wires.length})</div>
          ${
            board.wires.length === 0
              ? `<div style="font-size:11px;color:var(--text-muted)">No wires yet.</div>`
              : board.wires
                  .map(
                    (w) => `<div class="af-conn-row" data-sp-select-wire="${escapeHtml(w.id)}">
                      <span>${escapeHtml(w.label || `${w.fromField} → ${w.toField}`)}</span>
                      <span style="font-size:10px;opacity:0.7">${w.transformExpr ? 'ƒ(x)' : w.enabled === false ? 'off' : 'live'}</span>
                    </div>`
                  )
                  .join('')
          }
        </div>
      </div>
    `;
  }

  private wireStageEvents(state: StudioState, callbacks: StudioCallbacks, board: ScratchpadBoard): void {
    const host = getRequiredEl('scratchpadStage');
    const vp = document.getElementById('spViewport');

    // Board selector & CRUD
    host.querySelector<HTMLSelectElement>('#spBoardSelect')?.addEventListener('change', (e) => {
      state.activeScratchpadBoardId = (e.currentTarget as HTMLSelectElement).value;
      this.selectedCardId = null;
      this.selectedDataNodeId = null;
      this.selectedWireId = null;
      this.stopAllGenerators();
      this.render(state, callbacks);
    });

    host.querySelector('#spNewBoardBtn')?.addEventListener('click', () => {
      const nextBoard: ScratchpadBoard = {
        id: uid('sp_board'),
        name: `Scratchpad ${(state.solution.scratchpads?.length || 0) + 1}`,
        snapGrid: true,
        cards: [],
        dataNodes: [],
        wires: []
      };
      if (!state.solution.scratchpads) state.solution.scratchpads = [];
      state.solution.scratchpads.push(nextBoard);
      state.activeScratchpadBoardId = nextBoard.id;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
      showToast(`Created board '${nextBoard.name}'`);
    });

    host.querySelector('#spCreateFromTplBtn')?.addEventListener('click', () => {
      const tplId = (host.querySelector('#spTemplateSelect') as HTMLSelectElement | null)?.value as ScratchpadBoardTemplateId;
      if (!tplId) return;
      const created = createScratchpadBoardFromTemplate(state.solution, tplId, state.activeModuleId);
      if (!state.solution.scratchpads) state.solution.scratchpads = [];
      state.solution.scratchpads.push(created);
      state.activeScratchpadBoardId = created.id;
      this.lastTestReport = null;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
      showToast(`Created '${created.name}' from template (${created.cards.length} views, ${created.wires.length} wires)`);
    });

    host.querySelector('#spRunTestsBtn')?.addEventListener('click', () => {
      const report = runScratchpadTestSuite(state.solution, board, state.scratchpadCardStates);
      this.lastTestReport = report;
      this.render(state, callbacks);
      showToast(
        report.failedCases === 0
          ? `✓ Scratchpad Suite: ${report.passedCases}/${report.totalCases} cases passed (${report.durationMs}ms)`
          : `⚠ Scratchpad Suite: ${report.passedCases}/${report.totalCases} passed, ${report.failedCases} failed`
      );
    });

    host.querySelector('#spExportTestsBtn')?.addEventListener('click', () => {
      const code = generateScratchpadTestCode(state.solution, board);
      const fname = `${sanitizeIdent(board.name, 'ScratchpadSuite')}.scratchpad.test.mjs`;
      downloadFile(fname, code, 'text/javascript;charset=utf-8');
      showToast(`⬇ Exported Scratchpad regression tests (${fname})`);
    });

    host.querySelector('#spCloseReportBtn')?.addEventListener('click', () => {
      this.lastTestReport = null;
      this.render(state, callbacks);
    });

    host.querySelectorAll<HTMLButtonElement>('[data-sp-repro-case]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tc = this.lastTestReport?.cases.find((c) => c.id === btn.dataset.spReproCase);
        if (!tc) return;
        if (tc.kind === 'scenario' && tc.dataNodeId && tc.scenarioId) {
          const dn = board.dataNodes.find((d) => d.id === tc.dataNodeId);
          if (dn) dn.activeScenarioId = tc.scenarioId;
        } else if (tc.kind === 'generator_step' && tc.dataNodeId && typeof tc.generatorValue === 'number') {
          const dn = board.dataNodes.find((d) => d.id === tc.dataNodeId);
          if (dn?.generator) {
            dn.generator.current = tc.generatorValue;
            dn.values[dn.generator.field] = tc.generatorValue;
          }
        }
        state.scratchpadCardStates.clear();
        this.render(state, callbacks);
        showToast(`Reproduced test case: ${tc.label}`);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-sp-snap-card]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cardId = btn.dataset.spSnapCard!;
        if (this.baselineSnapshots.has(cardId)) {
          this.baselineSnapshots.delete(cardId);
          showToast('Cleared baseline diff snapshot');
        } else {
          const ev = evaluateScratchpadBoard(state.solution, board, state.scratchpadCardStates).get(cardId);
          if (ev) {
            this.baselineSnapshots.set(cardId, { ...ev.effectiveState });
            showToast('📌 Pinned baseline state snapshot — switch scenarios to inspect live diffs!');
          }
        }
        this.render(state, callbacks);
      });
    });

    host.querySelector('#spAddAstBtn')?.addEventListener('click', () => {
      const name = (host.querySelector('#spAstNameInp') as HTMLInputElement | null)?.value.trim();
      const cardId = (host.querySelector('#spAstCardSel') as HTMLSelectElement | null)?.value || '*';
      const kind = ((host.querySelector('#spAstKindSel') as HTMLSelectElement | null)?.value || 'invariant_holds') as ScratchpadAssertionKind;
      const expr = (host.querySelector('#spAstExprInp') as HTMLInputElement | null)?.value.trim();
      if (kind === 'expr' && !expr) {
        showToast('Enter a boolean expression (e.g. count <= 10)');
        return;
      }
      const created: ScratchpadAssertion = {
        id: uid('sp_ast'),
        name: name || (kind === 'expr' ? expr! : kind === 'invariant_fails' ? 'Expect Invariant Breach' : 'Invariants Hold'),
        cardId,
        kind,
        ...(kind === 'expr' && expr ? { expr } : {}),
        enabled: true
      };
      if (!board.assertions) board.assertions = [];
      board.assertions.push(created);
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
      showToast(`Added assertion '${created.name}'`);
    });

    host.querySelectorAll<HTMLButtonElement>('[data-sp-del-ast]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.spDelAst!;
        board.assertions = (board.assertions || []).filter((a) => a.id !== id);
        saveSolutionToBrowser(state.solution);
        this.render(state, callbacks);
      });
    });

    host.querySelector('#spDelBoardBtn')?.addEventListener('click', () => {
      if (!state.solution.scratchpads || state.solution.scratchpads.length <= 1) return;
      state.solution.scratchpads = state.solution.scratchpads.filter((b) => b.id !== board.id);
      state.activeScratchpadBoardId = state.solution.scratchpads[0]?.id || '';
      this.stopAllGenerators();
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
    });

    // Searchable 10k-scale "+ Insert View Preview"
    const addInp = host.querySelector<HTMLInputElement>('#spAddViewInput');
    addInp?.addEventListener('input', () => {
      this.addViewQuery = addInp.value;
      this.render(state, callbacks);
      const next = document.getElementById('spAddViewInput') as HTMLInputElement | null;
      if (next) {
        next.focus();
        next.setSelectionRange(this.addViewQuery.length, this.addViewQuery.length);
      }
    });
    addInp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && this.addViewQuery.trim()) {
        const hit = getSolutionGraphIndex(state.solution).search(this.addViewQuery, { limit: 1 })[0];
        if (hit) {
          this.addViewQuery = '';
          this.addCardForModule(state, callbacks, hit.module.id);
        }
      } else if (e.key === 'Escape') {
        this.addViewQuery = '';
        this.render(state, callbacks);
      }
    });
    host.querySelectorAll<HTMLButtonElement>('[data-sp-insert-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.addViewQuery = '';
        this.addCardForModule(state, callbacks, btn.dataset.spInsertMod!);
      });
    });

    // Add Test Data Nodes
    host.querySelector('#spAddFixtureBtn')?.addEventListener('click', () => {
      const dn: ScratchpadDataNode = {
        id: uid('sp_fix'),
        title: `Test Fixture ${board.dataNodes.length + 1}`,
        kind: 'fixture',
        x: 36,
        y: 40 + board.dataNodes.length * 240,
        color: '#06b6d4',
        values: { count: 5, qty: 3, username: 'TestUser', agreed: true }
      };
      board.dataNodes.push(dn);
      this.selectedDataNodeId = dn.id;
      this.selectedCardId = null;
      this.selectedWireId = null;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
    });

    host.querySelector('#spAddScenarioBtn')?.addEventListener('click', () => {
      const dn: ScratchpadDataNode = {
        id: uid('sp_scen'),
        title: `Scenario Matrix ${board.dataNodes.length + 1}`,
        kind: 'scenario',
        x: 36,
        y: 40 + board.dataNodes.length * 240,
        color: '#8b5cf6',
        values: { count: 3 },
        activeScenarioId: 's_nom',
        scenarios: [
          { id: 's_zero', name: 'Zero (0)', values: { count: 0, qty: 0 } },
          { id: 's_nom', name: 'Nominal (3)', values: { count: 3, qty: 3 } },
          { id: 's_max', name: 'Max (10)', values: { count: 10, qty: 10 } },
          { id: 's_over', name: 'Overflow (25)', values: { count: 25, qty: 25 } }
        ]
      };
      board.dataNodes.push(dn);
      this.selectedDataNodeId = dn.id;
      this.selectedCardId = null;
      this.selectedWireId = null;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
    });

    host.querySelector('#spAddGenBtn')?.addEventListener('click', () => {
      const dn: ScratchpadDataNode = {
        id: uid('sp_gen'),
        title: `Sweep Generator ${board.dataNodes.length + 1}`,
        kind: 'generator',
        x: 36,
        y: 40 + board.dataNodes.length * 240,
        color: '#10b981',
        values: { count: 0 },
        generator: { field: 'count', min: 0, max: 15, step: 3, mode: 'boundary', current: 0 }
      };
      board.dataNodes.push(dn);
      this.selectedDataNodeId = dn.id;
      this.selectedCardId = null;
      this.selectedWireId = null;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
    });

    // Tidy / Reset / Showcase / Inspector toggle
    host.querySelector('#spTidyBtn')?.addEventListener('click', () => {
      board.dataNodes.forEach((dn, i) => {
        dn.x = 36;
        dn.y = 36 + i * 280;
      });
      board.cards.forEach((c, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        c.x = 400 + col * 480;
        c.y = 36 + row * 430;
      });
      this.fitToView(board);
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
    });

    host.querySelector('#spResetAllBtn')?.addEventListener('click', () => {
      state.scratchpadCardStates.clear();
      this.render(state, callbacks);
      showToast('Reset local states across all Scratchpad cards');
    });

    host.querySelector('#spAddMockBtn')?.addEventListener('click', () => {
      const y = board.dataNodes.reduce((acc, d) => Math.max(acc, d.y + 240), 40);
      const mockDn: ScratchpadDataNode = {
        id: uid('sp_mk'),
        kind: 'mock',
        title: `Mock Override #${board.dataNodes.length + 1}`,
        x: 36,
        y,
        width: 288,
        color: '#f59e0b',
        values: { balance: 250 },
        mockConfig: {
          targetContract: 'IPaymentGateway',
          mockEnabled: true,
          mockMode: 'stub',
          latencyMs: 15,
          failRate: 0,
          errorMessage: 'Simulated 504 Fault',
          activePresetId: 'mk_stub',
          presets: [
            { id: 'mk_live', name: 'Live DI', mockEnabled: false, mockMode: 'stub', failRate: 0, values: { balance: 100 } },
            { id: 'mk_stub', name: 'Stub (+250)', mockEnabled: true, mockMode: 'stub', failRate: 0, values: { balance: 250 } },
            { id: 'mk_fault', name: '504 Fault', mockEnabled: true, mockMode: 'fault', failRate: 100, values: { balance: 0 } }
          ]
        }
      };
      board.dataNodes.push(mockDn);
      this.selectedDataNodeId = mockDn.id;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
      showToast('Added DI Mock / Fault-Injection override node');
    });

    host.querySelectorAll<HTMLButtonElement>('[data-sp-set-mock-preset]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const dn = board.dataNodes.find((d) => d.id === btn.dataset.spSetMockPreset);
        const presetId = btn.dataset.spMockPresetId;
        if (!dn?.mockConfig || !presetId) return;
        const preset = dn.mockConfig.presets?.find((p) => p.id === presetId);
        if (!preset) return;
        dn.mockConfig.activePresetId = preset.id;
        dn.mockConfig.mockEnabled = preset.mockEnabled;
        dn.mockConfig.mockMode = preset.mockMode;
        saveSolutionToBrowser(state.solution);
        this.render(state, callbacks);
      });
    });

    host.querySelector('#spLoadLabBtn')?.addEventListener('click', () => {
      const lab = createSolutionFromTemplate('scratchpad_showcase', 'Scratchpad Multi-View & Test-Data Lab');
      callbacks.loadSolution(lab);
      callbacks.setCenterStageMode('scratchpad');
      showToast('Loaded 3-board Scratchpad Showcase Lab');
    });

    host.querySelector('#spToggleInspBtn')?.addEventListener('click', () => {
      this.showInspector = !this.showInspector;
      this.render(state, callbacks);
    });

    // Zoom & Fit HUD (center-anchored so clicking +/-/100% never shifts view off-center)
    const zoomSpAtCenter = (nextZoomRaw: number) => {
      const prev = this.zoom;
      const next = Math.max(0.35, Math.min(1.4, +nextZoomRaw.toFixed(4)));
      if (vp) {
        const cx = vp.clientWidth / 2;
        const cy = vp.clientHeight / 2;
        this.panX = cx - ((cx - this.panX) / prev) * next;
        this.panY = cy - ((cy - this.panY) / prev) * next;
      }
      this.zoom = next;
      this.applyWorldTransform();
    };
    host.querySelector('#spZoomOutBtn')?.addEventListener('click', () => zoomSpAtCenter(this.zoom / 1.15));
    host.querySelector('#spZoomInBtn')?.addEventListener('click', () => zoomSpAtCenter(this.zoom * 1.15));
    host.querySelector('#spZoomResetBtn')?.addEventListener('click', () => zoomSpAtCenter(1));
    host.querySelector('#spFitBtn')?.addEventListener('click', () => {
      this.fitToView(board);
      this.applyWorldTransform();
    });

    // Viewport pan & zoom (Universal Middle/Right/Space/Alt-Drag + Trackpad 2D Pan + Shift/Alt+Wheel)
    if (vp) {
      isGlobalSpacePanHeld();
      attachUniversalPanGestures(vp, {
        isSpaceHeld: isGlobalSpacePanHeld,
        ignoreSelector:
          'input, textarea, select, option, [contenteditable="true"], .af-hud-bottom, .sp-hud, .context-menu',
        onPanBy: (dx, dy) => {
          this.panX += dx;
          this.panY += dy;
          this.applyWorldTransform();
        }
      });

      vp.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        if ((e.target as HTMLElement).closest('.sp-card, .sp-data-node, .sp-wire-pill, .af-hud-bottom')) return;
        this.isPanning = true;
        this.panStartX = e.clientX;
        this.panStartY = e.clientY;
        this.panOriginX = this.panX;
        this.panOriginY = this.panY;
        vp.classList.add('panning');
      });

      vp.addEventListener(
        'wheel',
        (e) => {
          if ((e.target as HTMLElement).closest('.sp-card-body') && !e.ctrlKey && !e.metaKey) return;
          e.preventDefault();
          const action = classifyWheelAction(e, 1.1);
          if (action.kind === 'pan') {
            this.panX += action.dx;
            this.panY += action.dy;
            this.applyWorldTransform();
            return;
          }
          const rect = vp.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const prev = this.zoom;
          this.zoom = Math.max(0.35, Math.min(1.4, +(prev * action.factor).toFixed(3)));
          this.panX = mx - ((mx - this.panX) / prev) * this.zoom;
          this.panY = my - ((my - this.panY) / prev) * this.zoom;
          this.applyWorldTransform();
        },
        { passive: false }
      );
    }

    // Drag cards & data nodes
    host.querySelectorAll<HTMLElement>('[data-sp-drag-card]').forEach((h) => {
      h.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.stopPropagation();
        const id = h.dataset.spDragCard!;
        const card = board.cards.find((c) => c.id === id);
        if (!card) return;
        this.draggingItem = { kind: 'card', id, startClientX: e.clientX, startClientY: e.clientY, origX: card.x, origY: card.y };
      });
    });

    host.querySelectorAll<HTMLElement>('[data-sp-drag-data]').forEach((h) => {
      h.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.stopPropagation();
        const id = h.dataset.spDragData!;
        const dn = board.dataNodes.find((d) => d.id === id);
        if (!dn) return;
        this.draggingItem = { kind: 'data', id, startClientX: e.clientX, startClientY: e.clientY, origX: dn.x, origY: dn.y };
      });
    });

    // Resize preview cards
    host.querySelectorAll<HTMLElement>('[data-sp-resize]').forEach((h) => {
      h.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const cardId = h.dataset.spResize!;
        const card = board.cards.find((c) => c.id === cardId);
        if (!card) return;
        this.resizingCard = {
          cardId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          origW: card.width,
          origH: card.height
        };
      });
    });

    // Select card / data node
    host.querySelectorAll<HTMLElement>('.sp-card[data-sp-card]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.sp-ui-mount, button, [data-sp-port-out], [data-sp-port-in]')) return;
        this.selectedCardId = el.dataset.spCard!;
        this.selectedDataNodeId = null;
        this.selectedWireId = null;
        this.render(state, callbacks);
      });
    });

    host.querySelectorAll<HTMLElement>('.sp-data-node[data-sp-data]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('button, input, select, [data-sp-port-out]')) return;
        this.selectedDataNodeId = el.dataset.spData!;
        this.selectedCardId = null;
        this.selectedWireId = null;
        this.render(state, callbacks);
      });
    });

    // Drag-to-Wire from any output port dot
    host.querySelectorAll<HTMLElement>('[data-sp-port-out]').forEach((dot) => {
      dot.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const fromField = dot.dataset.spPortOut!;
        const fromNodeId = dot.dataset.spNodeId!;
        const fromKind = (dot.dataset.spNodeKind as 'data' | 'preview') || 'data';
        const start = this.getPortWorldPosition(board, 'out', fromKind, fromNodeId, fromField);
        this.activeWire = {
          fromKind,
          fromNodeId,
          fromField,
          startX: start.x,
          startY: start.y,
          curX: start.x + 24,
          curY: start.y
        };
      });
    });

    // Scenario preset switching
    host.querySelectorAll<HTMLButtonElement>('[data-sp-set-scen]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const dn = board.dataNodes.find((d) => d.id === btn.dataset.spSetScen);
        if (!dn) return;
        dn.activeScenarioId = btn.dataset.spScenId!;
        state.scratchpadCardStates.clear();
        saveSolutionToBrowser(state.solution);
        this.render(state, callbacks);
      });
    });

    // Generator slider, step, play & mode
    host.querySelectorAll<HTMLInputElement>('[data-sp-gen-slide]').forEach((sl) => {
      sl.addEventListener('input', () => {
        const dn = board.dataNodes.find((d) => d.id === sl.dataset.spGenSlide);
        if (!dn?.generator) return;
        dn.generator.current = Number(sl.value);
        dn.values[dn.generator.field] = dn.generator.current;
        this.render(state, callbacks);
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-sp-gen-step]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const dn = board.dataNodes.find((d) => d.id === btn.dataset.spGenStep);
        if (!dn?.generator) return;
        stepScratchpadGenerator(dn);
        this.render(state, callbacks);
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-sp-gen-play]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleGeneratorPlay(state, callbacks, btn.dataset.spGenPlay!);
      });
    });
    host.querySelectorAll<HTMLSelectElement>('[data-sp-gen-mode]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const dn = board.dataNodes.find((d) => d.id === sel.dataset.spGenMode);
        if (!dn?.generator) return;
        dn.generator.mode = sel.value as 'linear' | 'boundary' | 'random';
        this.render(state, callbacks);
      });
    });

    // Fixture inline field editing
    host.querySelectorAll<HTMLInputElement>('[data-sp-fix-node]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const dn = board.dataNodes.find((d) => d.id === inp.dataset.spFixNode);
        const key = inp.dataset.spFixKey!;
        if (!dn) return;
        dn.values[key] = this.parseTypedInputValue(inp.value, dn.values[key]);
        saveSolutionToBrowser(state.solution);
        this.render(state, callbacks);
      });
    });

    // Card viewport presets, dup, reset, open graph, delete
    host.querySelectorAll<HTMLButtonElement>('[data-sp-card-vp]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = board.cards.find((c) => c.id === btn.dataset.spCardVp);
        const vpPreset = btn.dataset.spVp as Exclude<ScratchpadViewportPreset, 'custom'>;
        if (!card || !SCRATCHPAD_VIEWPORT_DIMS[vpPreset]) return;
        card.viewport = vpPreset;
        card.width = SCRATCHPAD_VIEWPORT_DIMS[vpPreset].width;
        card.height = SCRATCHPAD_VIEWPORT_DIMS[vpPreset].height;
        saveSolutionToBrowser(state.solution);
        this.render(state, callbacks);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-sp-dup-card]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const orig = board.cards.find((c) => c.id === btn.dataset.spDupCard);
        if (!orig) return;
        const copy: ScratchpadPreviewCard = {
          ...orig,
          id: uid('sp_card'),
          title: `${orig.title || orig.moduleId} (Copy)`,
          x: orig.x + orig.width + 36,
          y: orig.y
        };
        board.cards.push(copy);
        this.selectedCardId = copy.id;
        saveSolutionToBrowser(state.solution);
        this.render(state, callbacks);
        showToast('Duplicated preview card for side-by-side comparison');
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-sp-open-mod]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.openModuleTab(btn.dataset.spOpenMod!);
        callbacks.setCenterStageMode('graph');
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-sp-reset-card]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.scratchpadCardStates.delete(btn.dataset.spResetCard!);
        this.render(state, callbacks);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-sp-del-card]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.spDelCard!;
        board.cards = board.cards.filter((c) => c.id !== id);
        board.wires = board.wires.filter((w) => w.toCardId !== id && !(w.fromKind === 'preview' && w.fromNodeId === id));
        state.scratchpadCardStates.delete(id);
        if (this.selectedCardId === id) this.selectedCardId = null;
        saveSolutionToBrowser(state.solution);
        this.render(state, callbacks);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-sp-del-data]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.spDelData!;
        board.dataNodes = board.dataNodes.filter((d) => d.id !== id);
        board.wires = board.wires.filter((w) => !(w.fromKind === 'data' && w.fromNodeId === id));
        this.playingGeneratorIds.delete(id);
        if (this.selectedDataNodeId === id) this.selectedDataNodeId = null;
        saveSolutionToBrowser(state.solution);
        this.render(state, callbacks);
      });
    });

    // Inspector bindings
    host.querySelector('#spClearSelBtn')?.addEventListener('click', () => {
      this.selectedWireId = null;
      this.selectedDataNodeId = null;
      this.selectedCardId = null;
      this.render(state, callbacks);
    });

    host.querySelectorAll<HTMLElement>('[data-sp-select-wire]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedWireId = el.dataset.spSelectWire!;
        this.selectedCardId = null;
        this.selectedDataNodeId = null;
        this.render(state, callbacks);
      });
    });

    if (this.selectedWireId) {
      const wire = board.wires.find((w) => w.id === this.selectedWireId);
      if (wire) {
        const updateWire = (patch: Partial<ScratchpadWire>) => {
          Object.assign(wire, patch);
          saveSolutionToBrowser(state.solution);
          this.render(state, callbacks);
        };
        host.querySelector<HTMLInputElement>('#spWireFromField')?.addEventListener('change', (e) => {
          updateWire({ fromField: (e.currentTarget as HTMLInputElement).value.trim() || '*' });
        });
        host.querySelector<HTMLInputElement>('#spWireToField')?.addEventListener('change', (e) => {
          updateWire({ toField: (e.currentTarget as HTMLInputElement).value.trim() || '*' });
        });
        host.querySelector<HTMLInputElement>('#spWireTransform')?.addEventListener('change', (e) => {
          const val = (e.currentTarget as HTMLInputElement).value.trim();
          updateWire({ transformExpr: val || undefined });
        });
        host.querySelector<HTMLInputElement>('#spWireLabel')?.addEventListener('change', (e) => {
          updateWire({ label: (e.currentTarget as HTMLInputElement).value });
        });
        host.querySelector<HTMLInputElement>('#spWireEnabled')?.addEventListener('change', (e) => {
          updateWire({ enabled: (e.currentTarget as HTMLInputElement).checked });
        });
        host.querySelector('#spDelWireBtn')?.addEventListener('click', () => {
          board.wires = board.wires.filter((w) => w.id !== wire.id);
          this.selectedWireId = null;
          saveSolutionToBrowser(state.solution);
          this.render(state, callbacks);
        });
      }
    }

    if (this.selectedDataNodeId) {
      const dn = board.dataNodes.find((d) => d.id === this.selectedDataNodeId);
      if (dn) {
        host.querySelector<HTMLInputElement>('#spDnTitle')?.addEventListener('change', (e) => {
          dn.title = (e.currentTarget as HTMLInputElement).value.trim() || dn.title;
          saveSolutionToBrowser(state.solution);
          this.render(state, callbacks);
        });
        host.querySelector('#spAddFieldBtn')?.addEventListener('click', () => {
          const k = (host.querySelector('#spAddFieldKey') as HTMLInputElement | null)?.value.trim();
          const v = (host.querySelector('#spAddFieldVal') as HTMLInputElement | null)?.value ?? '';
          if (!k) return;
          dn.values[k] = this.parseTypedInputValue(v, dn.values[k]);
          saveSolutionToBrowser(state.solution);
          this.render(state, callbacks);
        });
        if (dn.generator) {
          host.querySelector<HTMLInputElement>('#spGenField')?.addEventListener('change', (e) => {
            dn.generator!.field = (e.currentTarget as HTMLInputElement).value.trim() || 'count';
            this.render(state, callbacks);
          });
          host.querySelector<HTMLInputElement>('#spGenMin')?.addEventListener('change', (e) => {
            dn.generator!.min = Number((e.currentTarget as HTMLInputElement).value) || 0;
            this.render(state, callbacks);
          });
          host.querySelector<HTMLInputElement>('#spGenMax')?.addEventListener('change', (e) => {
            dn.generator!.max = Number((e.currentTarget as HTMLInputElement).value) || 100;
            this.render(state, callbacks);
          });
          host.querySelector<HTMLInputElement>('#spGenStep')?.addEventListener('change', (e) => {
            dn.generator!.step = Math.max(1, Number((e.currentTarget as HTMLInputElement).value) || 1);
            this.render(state, callbacks);
          });
        }
      }
    }

    if (this.selectedCardId) {
      const card = board.cards.find((c) => c.id === this.selectedCardId);
      if (card) {
        host.querySelector<HTMLInputElement>('#spCardTitle')?.addEventListener('change', (e) => {
          card.title = (e.currentTarget as HTMLInputElement).value;
          saveSolutionToBrowser(state.solution);
          this.render(state, callbacks);
        });
        host.querySelector<HTMLInputElement>('#spCardW')?.addEventListener('change', (e) => {
          card.width = Math.max(280, Math.min(920, Number((e.currentTarget as HTMLInputElement).value) || card.width));
          card.viewport = 'custom';
          this.render(state, callbacks);
        });
        host.querySelector<HTMLInputElement>('#spCardH')?.addEventListener('change', (e) => {
          card.height = Math.max(240, Math.min(820, Number((e.currentTarget as HTMLInputElement).value) || card.height));
          card.viewport = 'custom';
          this.render(state, callbacks);
        });
      }
    }

    host.querySelector<HTMLInputElement>('#spBoardNameInp')?.addEventListener('change', (e) => {
      board.name = (e.currentTarget as HTMLInputElement).value.trim() || board.name;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
    });

    host.querySelector('#spQwAddBtn')?.addEventListener('click', () => {
      const rawSrc = (host.querySelector('#spQwSrc') as HTMLSelectElement | null)?.value || '';
      const toCardId = (host.querySelector('#spQwDst') as HTMLSelectElement | null)?.value || '';
      const fromField = (host.querySelector('#spQwFromField') as HTMLInputElement | null)?.value.trim() || '*';
      const toField = (host.querySelector('#spQwToField') as HTMLInputElement | null)?.value.trim() || '*';
      const transformExpr = (host.querySelector('#spQwTransform') as HTMLInputElement | null)?.value.trim() || undefined;
      const [fromKind, fromNodeId] = rawSrc.split(':') as ['data' | 'preview', string];
      if (!fromNodeId || !toCardId) return;
      if (fromKind === 'preview' && fromNodeId === toCardId) {
        showToast('Choose a different destination preview card');
        return;
      }
      const created: ScratchpadWire = {
        id: uid('sp_w'),
        fromKind,
        fromNodeId,
        fromField,
        toCardId,
        toField,
        ...(transformExpr ? { transformExpr } : {}),
        label: `${fromField} → ${toField}`,
        enabled: true
      };
      board.wires.push(created);
      this.selectedWireId = created.id;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
      showToast(`Wired ${fromField} → ${toField}`);
    });
  }

  public clientToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const vp = document.getElementById('spViewport');
    if (!vp) return { x: 420, y: 60 };
    const r = vp.getBoundingClientRect();
    const wx = Math.round(((clientX - r.left - this.panX) / this.zoom) / 20) * 20;
    const wy = Math.round(((clientY - r.top - this.panY) / this.zoom) / 20) * 20;
    return { x: wx, y: wy };
  }

  public dropModuleAt(
    state: StudioState,
    callbacks: StudioCallbacks,
    moduleId: string,
    clientX: number,
    clientY: number,
    opts?: { targetCardId?: string | null; targetDataNodeId?: string | null }
  ): void {
    const board = this.ensureActiveBoard(state);
    const idx = getSolutionGraphIndex(state.solution);
    const entry = idx.moduleById.get(moduleId);
    if (!entry) return;

    const pos = this.clientToWorld(clientX, clientY);
    let x = pos.x - 195;
    let y = pos.y - 40;

    if (opts?.targetCardId) {
      const target = board.cards.find((c) => c.id === opts.targetCardId);
      if (target) {
        x = target.x + target.width + 64;
        y = target.y;
      }
    }

    const card: ScratchpadPreviewCard = {
      id: uid('sp_card'),
      moduleId: entry.module.id,
      title: `${entry.module.name} (#${board.cards.length + 1})`,
      x: Math.round(x / 20) * 20,
      y: Math.round(y / 20) * 20,
      width: 390,
      height: 350,
      viewport: 'mobile'
    };
    board.cards.push(card);

    let extraMsg = '';
    if (opts?.targetCardId) {
      const wire: ScratchpadWire = {
        id: uid('sp_w'),
        fromKind: 'preview',
        fromNodeId: opts.targetCardId,
        fromField: '*',
        toCardId: card.id,
        toField: '*',
        label: 'Sync All Fields',
        enabled: true
      };
      board.wires.push(wire);
      extraMsg = ' & wired sync';
    } else if (opts?.targetDataNodeId) {
      const wire: ScratchpadWire = {
        id: uid('sp_w'),
        fromKind: 'data',
        fromNodeId: opts.targetDataNodeId,
        fromField: '*',
        toCardId: card.id,
        toField: '*',
        label: 'Inject All Fields',
        enabled: true
      };
      board.wires.push(wire);
      extraMsg = ' & wired test data';
    } else if (board.dataNodes.length > 0) {
      // Auto-wire matching fields from the nearest data node if any field names match!
      const graph = resolveModuleGraph(state.solution, entry.module.id, entry.module.graph);
      const stateNames = new Set(getNodesByKind(graph.nodes, 'state').map((s) => s.name));
      const matchingDn = board.dataNodes.find((dn) =>
        Object.keys(resolveDataNodeValues(dn)).some((k) => stateNames.has(k))
      );
      if (matchingDn) {
        board.wires.push({
          id: uid('sp_w'),
          fromKind: 'data',
          fromNodeId: matchingDn.id,
          fromField: '*',
          toCardId: card.id,
          toField: '*',
          label: `${matchingDn.title} → ${entry.module.name}`,
          enabled: true
        });
        extraMsg = ` & auto-wired from ${matchingDn.title}`;
      }
    }

    this.selectedCardId = card.id;
    this.selectedDataNodeId = null;
    this.selectedWireId = null;
    saveSolutionToBrowser(state.solution);
    this.render(state, callbacks);
    showToast(`Dropped '${entry.module.name}' into Scratchpad${extraMsg}`);
  }

  public dropModulesBatchAt(
    state: StudioState,
    callbacks: StudioCallbacks,
    moduleIds: string[],
    batchLabel: string,
    clientX: number,
    clientY: number
  ): void {
    const board = this.ensureActiveBoard(state);
    const idx = getSolutionGraphIndex(state.solution);
    const slice = moduleIds.slice(0, 6);
    if (!slice.length) return;
    const base = this.clientToWorld(clientX, clientY);
    const seedValues: Record<string, string | number | boolean> = {};
    const addedCardIds: string[] = [];

    slice.forEach((mid, i) => {
      const entry = idx.moduleById.get(mid);
      if (!entry) return;
      const col = i % 2;
      const row = Math.floor(i / 2);
      const card: ScratchpadPreviewCard = {
        id: uid('sp_card'),
        moduleId: entry.module.id,
        title: entry.module.name,
        x: Math.round((base.x + 320 + col * 430) / 20) * 20,
        y: Math.round((base.y + row * 380) / 20) * 20,
        width: 390,
        height: 340,
        viewport: 'mobile'
      };
      board.cards.push(card);
      addedCardIds.push(card.id);
      const graph = resolveModuleGraph(state.solution, entry.module.id, entry.module.graph);
      for (const st of getNodesByKind(graph.nodes, 'state')) {
        if (!(st.name in seedValues)) {
          const v = st.initValue;
          seedValues[st.name] = st.leanType === 'Bool' ? v === 'true' : st.leanType === 'Nat' || st.leanType === 'Int' ? Number(v) || 0 : String(v ?? '');
        }
      }
    });

    if (addedCardIds.length > 0 && Object.keys(seedValues).length > 0) {
      const dn: ScratchpadDataNode = {
        id: uid('sp_dn'),
        kind: 'fixture',
        title: `${batchLabel} Fixture`,
        x: Math.round(base.x / 20) * 20,
        y: Math.round(base.y / 20) * 20,
        width: 280,
        color: '#3b82f6',
        values: seedValues
      };
      board.dataNodes.push(dn);
      for (const cid of addedCardIds) {
        board.wires.push({
          id: uid('sp_w'),
          fromKind: 'data',
          fromNodeId: dn.id,
          fromField: '*',
          toCardId: cid,
          toField: '*',
          label: 'All Matching',
          enabled: true
        });
      }
    }

    saveSolutionToBrowser(state.solution);
    this.render(state, callbacks);
    showToast(`Inserted ${addedCardIds.length} views from '${batchLabel}' with shared test fixture`);
  }

  public dropStateFieldAt(
    state: StudioState,
    callbacks: StudioCallbacks,
    fieldName: string,
    currentValue: unknown,
    clientX: number,
    clientY: number,
    opts?: { targetDataNodeId?: string | null; targetCardId?: string | null }
  ): void {
    const board = this.ensureActiveBoard(state);
    const prim: string | number | boolean =
      typeof currentValue === 'boolean' || typeof currentValue === 'number' || typeof currentValue === 'string'
        ? currentValue
        : Array.isArray(currentValue)
          ? currentValue.length
          : 0;

    if (opts?.targetDataNodeId) {
      const dn = board.dataNodes.find((d) => d.id === opts.targetDataNodeId);
      if (dn) {
        dn.values[fieldName] = prim;
        this.selectedDataNodeId = dn.id;
        saveSolutionToBrowser(state.solution);
        this.render(state, callbacks);
        showToast(`Added '${fieldName} = ${JSON.stringify(prim)}' to ${dn.title}`);
        return;
      }
    }

    const pos = this.clientToWorld(clientX, clientY);
    const targetCard = opts?.targetCardId ? board.cards.find((c) => c.id === opts.targetCardId) : null;
    const dn: ScratchpadDataNode = {
      id: uid('sp_dn'),
      kind: typeof prim === 'number' ? 'generator' : 'fixture',
      title: `Test · ${fieldName}`,
      x: targetCard ? Math.max(20, targetCard.x - 320) : Math.round((pos.x - 140) / 20) * 20,
      y: targetCard ? targetCard.y : Math.round((pos.y - 40) / 20) * 20,
      width: 280,
      color: typeof prim === 'number' ? '#10b981' : '#3b82f6',
      values: { [fieldName]: prim },
      ...(typeof prim === 'number'
        ? {
            generator: {
              field: fieldName,
              mode: 'boundary' as const,
              min: Math.min(0, prim),
              max: Math.max(10, prim * 2),
              step: 1,
              current: prim
            }
          }
        : {})
    };
    board.dataNodes.push(dn);

    const wireTarget = targetCard || board.cards[0];
    if (wireTarget) {
      board.wires.push({
        id: uid('sp_w'),
        fromKind: 'data',
        fromNodeId: dn.id,
        fromField: fieldName,
        toCardId: wireTarget.id,
        toField: fieldName,
        label: `${fieldName} → ${fieldName}`,
        enabled: true
      });
    }
    this.selectedDataNodeId = dn.id;
    this.selectedCardId = null;
    this.selectedWireId = null;
    saveSolutionToBrowser(state.solution);
    this.render(state, callbacks);
    showToast(`Dropped '${fieldName}' ${dn.kind} into Scratchpad${wireTarget ? ` → ${wireTarget.title || 'Card'}` : ''}`);
  }

  public dropInvariant(
    state: StudioState,
    callbacks: StudioCallbacks,
    invariantName: string,
    expr?: string,
    moduleId?: string
  ): void {
    const board = this.ensureActiveBoard(state);
    const matchingCard =
      (moduleId ? board.cards.find((c) => c.moduleId === moduleId) : null) || board.cards[0];
    if (!matchingCard) {
      showToast('Add a preview card first to attach an assertion');
      return;
    }
    if (!board.assertions) board.assertions = [];
    board.assertions.push({
      id: uid('sp_ast'),
      name: `${invariantName} holds`,
      cardId: matchingCard.id,
      kind: 'invariant_holds',
      ...(expr ? { expr } : {}),
      enabled: true
    });
    this.showInspector = true;
    saveSolutionToBrowser(state.solution);
    this.render(state, callbacks);
    showToast(`Added live assertion '${invariantName}' on ${matchingCard.title || matchingCard.moduleId}`);
  }

  public dropPaletteKindAt(
    state: StudioState,
    callbacks: StudioCallbacks,
    kind: string,
    clientX: number,
    clientY: number
  ): void {
    const board = this.ensureActiveBoard(state);
    const pos = this.clientToWorld(clientX, clientY);
    if (kind === 'mock_service' || kind === 'di_container' || kind === 'service_class' || kind === 'service_contract') {
      const dn: ScratchpadDataNode = {
        id: uid('sp_mk'),
        kind: 'mock',
        title: `Mock Override · ${kind}`,
        x: Math.round((pos.x - 140) / 20) * 20,
        y: Math.round((pos.y - 40) / 20) * 20,
        width: 288,
        color: '#f59e0b',
        values: { balance: 250 },
        mockConfig: {
          targetContract: 'IAccountService',
          mockEnabled: true,
          mockMode: 'stub',
          latencyMs: 15,
          failRate: 0,
          errorMessage: 'Simulated 504 Fault',
          activePresetId: 'mk_stub',
          presets: [
            { id: 'mk_live', name: 'Live DI', mockEnabled: false, mockMode: 'stub', failRate: 0, values: { balance: 100 } },
            { id: 'mk_stub', name: 'Stub (+250)', mockEnabled: true, mockMode: 'stub', failRate: 0, values: { balance: 250 } },
            { id: 'mk_fault', name: '504 Fault', mockEnabled: true, mockMode: 'fault', failRate: 100, values: { balance: 0 } }
          ]
        }
      };
      board.dataNodes.push(dn);
      this.selectedDataNodeId = dn.id;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
      showToast(`Dropped DI Mock Override from ${kind}`);
      return;
    }
    if (kind === 'invariant' || kind === 'validator' || kind === 'predicate' || kind === 'proof_rule') {
      const dn: ScratchpadDataNode = {
        id: uid('sp_dn'),
        kind: 'generator',
        title: `Boundary Sweep #${board.dataNodes.length + 1}`,
        x: Math.round((pos.x - 140) / 20) * 20,
        y: Math.round((pos.y - 40) / 20) * 20,
        width: 280,
        color: '#10b981',
        values: { count: 0 },
        generator: { field: 'count', mode: 'boundary', min: 0, max: 12, step: 2, current: 0 }
      };
      board.dataNodes.push(dn);
      this.selectedDataNodeId = dn.id;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
      showToast(`Dropped Boundary Generator from ${kind}`);
      return;
    }
    if (kind === 'state_machine' || kind === 'action') {
      const dn: ScratchpadDataNode = {
        id: uid('sp_dn'),
        kind: 'scenario',
        title: `Scenario Matrix #${board.dataNodes.length + 1}`,
        x: Math.round((pos.x - 140) / 20) * 20,
        y: Math.round((pos.y - 40) / 20) * 20,
        width: 280,
        color: '#8b5cf6',
        values: { count: 0 },
        activeScenarioId: 'sc_init',
        scenarios: [
          { id: 'sc_init', name: 'Initial', values: { count: 0 } },
          { id: 'sc_mid', name: 'Active', values: { count: 5 } },
          { id: 'sc_edge', name: 'Boundary', values: { count: 10 } }
        ]
      };
      board.dataNodes.push(dn);
      this.selectedDataNodeId = dn.id;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
      showToast(`Dropped Scenario Switcher from ${kind}`);
      return;
    }
    // Default: drop a Fixture pre-populated from active module state
    const activeMod = findModuleInSolution(state.solution, state.activeModuleId)?.module;
    const graph = activeMod ? resolveModuleGraph(state.solution, activeMod.id, activeMod.graph) : null;
    const vals: Record<string, string | number | boolean> = {};
    if (graph) {
      for (const st of getNodesByKind(graph.nodes, 'state').slice(0, 4)) {
        vals[st.name] = st.leanType === 'Bool' ? st.initValue === 'true' : st.leanType === 'Nat' || st.leanType === 'Int' ? Number(st.initValue) || 0 : String(st.initValue ?? '');
      }
    }
    if (Object.keys(vals).length === 0) vals.value = 1;
    const dn: ScratchpadDataNode = {
      id: uid('sp_dn'),
      kind: 'fixture',
      title: `Fixture · ${kind}`,
      x: Math.round((pos.x - 140) / 20) * 20,
      y: Math.round((pos.y - 40) / 20) * 20,
      width: 280,
      color: '#3b82f6',
      values: vals
    };
    board.dataNodes.push(dn);
    this.selectedDataNodeId = dn.id;
    saveSolutionToBrowser(state.solution);
    this.render(state, callbacks);
    showToast(`Dropped Test Fixture (${Object.keys(vals).join(', ')}) into Scratchpad`);
  }

  public wireCardFieldToCard(
    state: StudioState,
    callbacks: StudioCallbacks,
    fromCardId: string,
    fromField: string,
    toCardId: string,
    toField = fromField
  ): void {
    if (fromCardId === toCardId) return;
    const board = this.ensureActiveBoard(state);
    const created: ScratchpadWire = {
      id: uid('sp_w'),
      fromKind: 'preview',
      fromNodeId: fromCardId,
      fromField,
      toCardId,
      toField,
      label: `${fromField} → ${toField}`,
      enabled: true
    };
    board.wires.push(created);
    this.selectedWireId = created.id;
    saveSolutionToBrowser(state.solution);
    this.render(state, callbacks);
    showToast(`Wired preview card field ${fromField} → ${toField}`);
  }
}

const scratchpadController = new ScratchpadStageController();

export function renderScratchpadStage(state: StudioState, callbacks: StudioCallbacks): void {
  scratchpadController.render(state, callbacks);
}

export function addModuleToScratchpad(state: StudioState, callbacks: StudioCallbacks, moduleId: string): void {
  scratchpadController.addCardForModule(state, callbacks, moduleId);
}

export function dropModuleOntoScratchpad(
  state: StudioState,
  callbacks: StudioCallbacks,
  moduleId: string,
  clientX: number,
  clientY: number,
  opts?: { targetCardId?: string | null; targetDataNodeId?: string | null }
): void {
  scratchpadController.dropModuleAt(state, callbacks, moduleId, clientX, clientY, opts);
}

export function dropModulesBatchOntoScratchpad(
  state: StudioState,
  callbacks: StudioCallbacks,
  moduleIds: string[],
  batchLabel: string,
  clientX: number,
  clientY: number
): void {
  scratchpadController.dropModulesBatchAt(state, callbacks, moduleIds, batchLabel, clientX, clientY);
}

export function dropStateFieldOntoScratchpad(
  state: StudioState,
  callbacks: StudioCallbacks,
  fieldName: string,
  currentValue: unknown,
  clientX: number,
  clientY: number,
  opts?: { targetDataNodeId?: string | null; targetCardId?: string | null }
): void {
  scratchpadController.dropStateFieldAt(state, callbacks, fieldName, currentValue, clientX, clientY, opts);
}

export function dropInvariantOntoScratchpad(
  state: StudioState,
  callbacks: StudioCallbacks,
  invariantName: string,
  expr?: string,
  moduleId?: string
): void {
  scratchpadController.dropInvariant(state, callbacks, invariantName, expr, moduleId);
}

export function dropPaletteNodeOntoScratchpad(
  state: StudioState,
  callbacks: StudioCallbacks,
  kind: string,
  clientX: number,
  clientY: number
): void {
  scratchpadController.dropPaletteKindAt(state, callbacks, kind, clientX, clientY);
}

export function wireScratchpadCardFieldToCard(
  state: StudioState,
  callbacks: StudioCallbacks,
  fromCardId: string,
  fromField: string,
  toCardId: string,
  toField = fromField
): void {
  scratchpadController.wireCardFieldToCard(state, callbacks, fromCardId, fromField, toCardId, toField);
}
