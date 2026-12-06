import {
  LeanUIShellEngine,
  ansi,
  completeShellInput,
  renderAnsiToHtml,
  type ShellHostAdapter,
  type ShellSessionState
} from '@leanui/cli/shell';
import {
  cloneGraph,
  escapeHtml,
  findModuleInSolution,
  getNodeById,
  uid,
  type RuntimeStateMap
} from '@leanui/core';
import {
  jumpToRuntimeTrace,
  recordRuntimeStep,
  syncRuntimeStateSchema,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { downloadFile, showToast } from './dom.js';
import { getModuleRuntimeState } from './module-live-renderer.js';
import {
  openMultiPreviewRenderers,
  previewRendererRegistry,
  setLatestBuiltBrowserHtml
} from './preview-renderers.js';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';

export type TerminalProfileId = 'shell' | 'tui' | 'build' | 'vcs' | 'debug';

interface TerminalOutputBlock {
  id: string;
  promptHtml?: string;
  commandText?: string;
  html: string;
  exitCode?: number;
}

interface TerminalTabInstance {
  id: string;
  title: string;
  profile: TerminalProfileId;
  session: ShellSessionState;
  blocks: TerminalOutputBlock[];
  historyCursor: number;
  draftInput: string;
}

const PROFILE_META: Record<TerminalProfileId, { label: string; icon: string; welcome: string; initCmd?: string }> = {
  shell: {
    label: 'LeanUI Shell',
    icon: '>_',
    welcome: `${ansi.bold(ansi.cyan('LeanUI Integrated Terminal'))} ${ansi.dim('· Full VFS (/workspace), 45 targets (incl. Raw LLVM IR), Build, Pkg, Verify, Debug, VCS & TUI')}\n${ansi.dim("Type 'help' for commands, Tab for autocomplete, or click a quick command above.")}`
  },
  tui: {
    label: 'TUI Runner',
    icon: '▤',
    welcome: `${ansi.bold(ansi.magenta('LeanUI TUI Preview Runner'))} ${ansi.dim('· Live ANSI terminal rendering of active module')}`,
    initCmd: 'tui run --target ratatui --cols 68 --rows 16'
  },
  build: {
    label: 'Build & Bundle',
    icon: '⚙',
    welcome: `${ansi.bold(ansi.green('LeanUI Browser & Multi-Target Builder'))} ${ansi.dim('· Builds verifiable bundles into /workspace/dist')}`,
    initCmd: 'doctor'
  },
  vcs: {
    label: 'Git / VCS',
    icon: '⎇',
    welcome: `${ansi.bold(ansi.yellow('LeanUI Version Control Shell'))}`,
    initCmd: 'git status'
  },
  debug: {
    label: 'Debugger REPL',
    icon: '⌖',
    welcome: `${ansi.bold(ansi.cyan('LeanUI Omnidirectional Debugger REPL'))}`,
    initCmd: 'debug status'
  }
};

class StudioMultiTerminalManager {
  private engine: LeanUIShellEngine | null = null;
  private tabs: TerminalTabInstance[] = [];
  private activeTabIds: string[] = [];
  private focusedTabId = '';
  private showVfsDrawer = false;
  private state: StudioState | null = null;
  private callbacks: StudioCallbacks | null = null;
  private hostEl: HTMLElement | null = null;

  public init(state: StudioState, callbacks: StudioCallbacks): void {
    this.state = state;
    this.callbacks = callbacks;
    this.hostEl = document.getElementById('terminalPanelRoot');
    if (!this.engine) {
      this.engine = new LeanUIShellEngine(this.buildHostAdapter(state, callbacks));
    }
    if (this.tabs.length === 0) {
      this.createTerminal('shell', { activate: true });
    } else {
      this.engine.syncVfsFromSolution();
      this.render();
    }
  }

  public syncSolution(): void {
    this.engine?.syncVfsFromSolution();
    if (this.showVfsDrawer) this.render();
  }

  public getEngine(): LeanUIShellEngine | null {
    return this.engine;
  }

  public createTerminal(profile: TerminalProfileId = 'shell', opts: { activate?: boolean; split?: boolean } = {}): TerminalTabInstance {
    if (!this.engine && this.state && this.callbacks) {
      this.engine = new LeanUIShellEngine(this.buildHostAdapter(this.state, this.callbacks));
    }
    const meta = PROFILE_META[profile];
    const num = this.tabs.filter((t) => t.profile === profile).length + 1;
    const tab: TerminalTabInstance = {
      id: uid('term'),
      title: num === 1 ? meta.label : `${meta.label} #${num}`,
      profile,
      session: this.engine!.createSession(),
      blocks: [{ id: uid('blk'), html: renderAnsiToHtml(meta.welcome) }],
      historyCursor: -1,
      draftInput: ''
    };
    this.tabs.push(tab);

    if (opts.split && this.activeTabIds.length > 0 && this.activeTabIds.length < 3) {
      this.activeTabIds.push(tab.id);
    } else if (opts.activate !== false || this.activeTabIds.length === 0) {
      if (this.activeTabIds.length <= 1) {
        this.activeTabIds = [tab.id];
      } else {
        this.activeTabIds[this.activeTabIds.length - 1] = tab.id;
      }
    }
    this.focusedTabId = tab.id;
    this.render();

    if (meta.initCmd) {
      void this.runCommandInTab(tab.id, meta.initCmd);
    }
    return tab;
  }

  public closeTerminal(tabId: string): void {
    if (this.tabs.length <= 1) {
      const only = this.tabs[0];
      if (only) {
        only.blocks = [];
        this.render();
      }
      return;
    }
    this.tabs = this.tabs.filter((t) => t.id !== tabId);
    this.activeTabIds = this.activeTabIds.filter((id) => id !== tabId);
    if (this.activeTabIds.length === 0 && this.tabs.length > 0) {
      this.activeTabIds = [this.tabs[this.tabs.length - 1].id];
    }
    if (this.focusedTabId === tabId) {
      this.focusedTabId = this.activeTabIds[0] || this.tabs[0]?.id || '';
    }
    this.render();
  }

  public async runCommandInTab(tabId: string, rawCmd: string): Promise<void> {
    if (!this.engine) return;
    const tab = this.tabs.find((t) => t.id === tabId);
    if (!tab) return;
    const trimmed = rawCmd.trim();
    if (!trimmed) return;

    this.engine.syncVfsFromSolution();
    const promptStr = `${ansi.cyan('leanui')}:${ansi.bold(tab.session.cwd)}$`;
    const res = await this.engine.execute(trimmed, tab.session);

    if (res.clearScreen) {
      tab.blocks = [];
    } else {
      const combined = [res.stdout, res.stderr].filter(Boolean).join('\n');
      tab.blocks.push({
        id: uid('blk'),
        promptHtml: renderAnsiToHtml(promptStr),
        commandText: trimmed,
        html: combined ? renderAnsiToHtml(combined) : '',
        exitCode: res.exitCode
      });
      if (tab.blocks.length > 180) tab.blocks.splice(0, tab.blocks.length - 180);
    }

    if (res.builtPreviewHtml) {
      setLatestBuiltBrowserHtml(res.builtPreviewHtml);
    }

    tab.historyCursor = -1;
    tab.draftInput = '';
    this.render();

    // Auto-scroll terminal output & keep input focused
    requestAnimationFrame(() => {
      const pane = this.hostEl?.querySelector<HTMLElement>(`[data-term-pane="${CSS.escape(tab.id)}"]`);
      const out = pane?.querySelector<HTMLElement>('.term-output');
      if (out) out.scrollTop = out.scrollHeight;
      if (this.focusedTabId === tab.id) {
        pane?.querySelector<HTMLInputElement>('.term-cmd-input')?.focus();
      }
    });
  }

  private buildHostAdapter(state: StudioState, callbacks: StudioCallbacks): ShellHostAdapter {
    return {
      runtimeKind: 'browser',
      getSolution: () => state.solution,
      setSolution: (next) => callbacks.loadSolution(next),
      getActiveModuleId: () => state.activeModuleId,
      openModule: (modId) => callbacks.openModuleTab(modId),
      openCanvas: (canvasId) => callbacks.openSpatialCanvasTab?.(canvasId),
      openPreviewRenderer: (rendererIds, opts) => {
        openMultiPreviewRenderers(state, callbacks, rendererIds, opts);
      },
      listPreviewRenderers: () =>
        previewRendererRegistry.list().map((r) => ({ id: r.id, label: r.label, category: r.category })),
      getRuntimeState: (modId) => {
        const found = findModuleInSolution(state.solution, modId);
        return found ? getModuleRuntimeState(state, modId, found.module.graph) : state.runtimeState;
      },
      setRuntimeState: (modId, nextState, actionName) => {
        const prev = cloneGraph(state.runtimeState);
        state.moduleRuntimeStates.set(modId, nextState);
        if (modId === state.activeModuleId) {
          state.runtimeState = nextState;
          recordRuntimeStep(state, actionName, prev);
          callbacks.refreshAll({ rebuildPreview: false, skipInspector: true });
          callbacks.renderDebugger();
          callbacks.renderRuntimeMonitor?.();
        }
      },
      resetRuntimeState: (modId) => {
        if (modId === state.activeModuleId) {
          syncRuntimeStateSchema(state, true);
          callbacks.refreshAll({ rebuildPreview: true });
        } else {
          state.moduleRuntimeStates.delete(modId);
        }
      },
      getVcs: () => state.vcs,
      onSolutionMutated: (reason) => {
        callbacks.refreshSolutionExplorer?.();
        callbacks.verifyEntireSolution();
        callbacks.renderScm?.();
        if (reason) showToast(reason);
      },
      triggerProof: () => {
        callbacks.runLeanProof();
        return 'Dispatched Lean 4 proof verification in Studio kernel';
      },
      downloadArtifact: (fileName, data, mime) => {
        if (typeof data === 'string') {
          downloadFile(fileName, data, mime || 'text/plain;charset=utf-8');
        } else {
          const blob = new Blob([data as unknown as BlobPart], { type: mime || 'application/zip' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
        }
      },
      debug: {
        isPaused: () => state.debug.paused,
        getBreakpoints: () => [...state.debug.breakpoints],
        toggleBreakpoint: (nodeIdOrName, enable) => {
          const found = state.nodes.find(
            (n) => n.id === nodeIdOrName || ('name' in n && String((n as { name?: string }).name).toLowerCase() === nodeIdOrName.toLowerCase())
          );
          const targetId = found?.id || nodeIdOrName;
          if (enable === true) state.debug.breakpoints.add(targetId);
          else if (enable === false) state.debug.breakpoints.delete(targetId);
          else callbacks.toggleBreakpoint(targetId);
          callbacks.renderDebugger();
          callbacks.renderNodes();
          return `Breakpoint ${state.debug.breakpoints.has(targetId) ? 'enabled' : 'disabled'} on '${found && 'name' in found ? (found as { name: string }).name : targetId}'`;
        },
        stepNext: () => {
          callbacks.setDebugPathStep(state.debug.activePathStep + 1, { pause: true });
          return `Stepped to path index #${state.debug.activePathStep}`;
        },
        stepBack: () => {
          callbacks.setDebugPathStep(Math.max(0, state.debug.activePathStep - 1), { pause: true });
          return `Stepped back to path index #${state.debug.activePathStep}`;
        },
        continueRun: () => {
          state.debug.paused = false;
          state.debug.activePathStep = -1;
          callbacks.renderDebugger();
          callbacks.renderNodes();
          return 'Resumed live execution';
        },
        getWatches: () => state.debug.watches.map((w) => ({ expr: w.expr, value: '' })),
        addWatch: (expr) => {
          state.debug.watches.push({ id: uid('watch'), expr });
          callbacks.renderDebugger();
        },
        getTraceSummary: () =>
          state.runtimeTrace.map((t, i) => ({
            step: t.step,
            action: t.action,
            diff: t.diff.map((d) => `${d.field}=${String(d.after)}`).join(', ') || 'init',
            active: i === state.runtimeTraceIndex
          })),
        jumpTrace: (idx) => {
          const entry = jumpToRuntimeTrace(state, idx);
          if (!entry) return `Invalid trace step #${idx}`;
          callbacks.refreshAll({ rebuildPreview: false, skipInspector: true });
          callbacks.renderDebugger();
          callbacks.renderRuntimeMonitor?.();
          return `Jumped to timeline step #${entry.step} (${entry.action})`;
        },
        clearTrace: () => {
          syncRuntimeStateSchema(state, true);
          callbacks.renderRuntimeMonitor?.();
        }
      }
    };
  }

  public render(): void {
    const host = this.hostEl || document.getElementById('terminalPanelRoot');
    if (!host || !this.engine) return;
    this.hostEl = host;

    const visibleTabs = this.activeTabIds
      .map((id) => this.tabs.find((t) => t.id === id))
      .filter((t): t is TerminalTabInstance => Boolean(t));

    if (visibleTabs.length === 0 && this.tabs.length > 0) {
      this.activeTabIds = [this.tabs[0].id];
      visibleTabs.push(this.tabs[0]);
    }

    const vfsFiles = this.showVfsDrawer ? this.engine.vfs.listAllFiles('/workspace', '/') : [];

    host.innerHTML = `
      <div class="term-shell">
        <div class="term-topbar" role="toolbar" aria-label="Multi-Terminal Controls">
          <div class="term-tabs-list" role="tablist">
            ${this.tabs
              .map((t) => {
                const isVisible = this.activeTabIds.includes(t.id);
                const isFocused = this.focusedTabId === t.id;
                return `<div class="term-tab${isFocused ? ' active' : ''}${isVisible ? ' is-shown' : ''}" data-term-select="${escapeHtml(t.id)}" role="tab" aria-selected="${isFocused ? 'true' : 'false'}">
                  <span class="term-tab-ico">${PROFILE_META[t.profile].icon}</span>
                  <span class="term-tab-name">${escapeHtml(t.title)}</span>
                  <button type="button" class="term-tab-close" data-term-close="${escapeHtml(t.id)}" title="Close terminal" aria-label="Close terminal">×</button>
                </div>`;
              })
              .join('')}
            <button type="button" class="term-tb-btn" id="termNewBtn" title="New Terminal Tab">+ New</button>
            <button type="button" class="term-tb-btn" id="termProfileBtn" aria-haspopup="menu" title="New Terminal Profile (Shell, TUI, Build, Git, Debugger)">▾</button>
          </div>
          <div class="term-tb-actions">
            <button type="button" class="term-tb-btn" id="termSplitBtn" title="Open a second terminal side-by-side (${this.activeTabIds.length}/3)">◫ Split</button>
            <button type="button" class="term-tb-btn${this.showVfsDrawer ? ' active' : ''}" id="termVfsBtn" title="Toggle Virtual File System (/workspace) Inspector">📁 VFS</button>
            <button type="button" class="term-tb-btn" id="termClearBtn" title="Clear active terminal">⌫ Clear</button>
          </div>
        </div>

        <div class="term-quickbar">
          <button type="button" class="term-qchip" data-term-quick="doctor">doctor</button>
          <button type="button" class="term-qchip" data-term-quick="tree /workspace -L 3">tree</button>
          <button type="button" class="term-qchip" data-term-quick="build --target html,react,vue">build web</button>
          <button type="button" class="term-qchip" data-term-quick="tui run --target ratatui">tui run</button>
          <button type="button" class="term-qchip" data-term-quick="preview split web_live,tui_live">web + tui preview</button>
          <button type="button" class="term-qchip" data-term-quick="verify --solution">verify</button>
          <button type="button" class="term-qchip" data-term-quick="test">test</button>
          <button type="button" class="term-qchip" data-term-quick="git status">git status</button>
          <button type="button" class="term-qchip" data-term-quick="pkg pack react">pkg pack</button>
        </div>

        <div class="term-main-row">
          <div class="term-panes-grid" data-pane-count="${visibleTabs.length}">
            ${visibleTabs
              .map(
                (t) => `
              <div class="term-pane${t.id === this.focusedTabId ? ' is-focused' : ''}" data-term-pane="${escapeHtml(t.id)}">
                <div class="term-output scroller" role="log" aria-live="polite">
                  ${t.blocks
                    .map(
                      (b) => `<div class="term-block${b.exitCode && b.exitCode !== 0 ? ' is-err' : ''}">
                        ${b.commandText ? `<div class="term-cmd-line">${b.promptHtml || ''} <span class="term-cmd-txt">${escapeHtml(b.commandText)}</span></div>` : ''}
                        ${b.html ? `<pre class="term-pre${/[┌┐└┘╔╗╚╝╭╮╰╯]/.test(b.html) ? ' is-tui' : ''}">${b.html}</pre>` : ''}
                      </div>`
                    )
                    .join('')}
                </div>
                <div class="term-suggest-bar" data-term-suggest="${escapeHtml(t.id)}" hidden></div>
                <div class="term-input-row">
                  <span class="term-prompt">${renderAnsiToHtml(`${ansi.cyan('leanui')}:${ansi.bold(t.session.cwd)}$`)}</span>
                  <input type="text" class="term-cmd-input" data-term-input="${escapeHtml(t.id)}" value="${escapeHtml(t.draftInput)}" placeholder="Type command (help, ls, build, tui run, debug, git, preview split…) · Tab completes" autocomplete="off" spellcheck="false" />
                  <button type="button" class="term-run-btn" data-term-run="${escapeHtml(t.id)}" title="Run command">↵</button>
                </div>
              </div>`
              )
              .join('')}
          </div>

          ${
            this.showVfsDrawer
              ? `<aside class="term-vfs-drawer scroller" aria-label="Virtual File System">
                  <div class="term-vfs-head">Virtual FS (/workspace · ${vfsFiles.length} files)</div>
                  ${vfsFiles
                    .slice(0, 120)
                    .map(
                      (f) => `<button type="button" class="term-vfs-file" data-vfs-cat="${escapeHtml(f.path)}" title="Click to cat ${escapeHtml(f.path)}">
                        <span class="term-vfs-path">${escapeHtml(f.path.replace(/^\/workspace\//, ''))}</span>
                        <span class="term-vfs-sz">${f.size < 1024 ? `${f.size}B` : `${(f.size / 1024).toFixed(1)}K`}</span>
                      </button>`
                    )
                    .join('')}
                </aside>`
              : ''
          }
        </div>
      </div>
    `;

    this.wireEvents(host);
  }

  private wireEvents(host: HTMLElement): void {
    host.querySelector<HTMLButtonElement>('#termNewBtn')?.addEventListener('click', () => {
      this.createTerminal('shell', { activate: true });
    });

    host.querySelector<HTMLButtonElement>('#termProfileBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openAnchoredToolbarMenu(
        e.currentTarget as HTMLElement,
        [
          { kind: 'heading', label: 'New Terminal Session Profile' },
          ...(Object.keys(PROFILE_META) as TerminalProfileId[]).map((pid) => ({
            id: `term_prof_${pid}`,
            icon: PROFILE_META[pid].icon,
            label: PROFILE_META[pid].label,
            onSelect: () => this.createTerminal(pid, { activate: true })
          })),
          { kind: 'separator' },
          { kind: 'heading', label: 'Split Side-by-Side Terminal' },
          { id: 'term_split_shell', icon: '◫', label: 'Split + LeanUI Shell', onSelect: () => this.createTerminal('shell', { split: true }) },
          { id: 'term_split_tui', icon: '▤', label: 'Split + TUI Preview Runner', onSelect: () => this.createTerminal('tui', { split: true }) },
          { id: 'term_split_dbg', icon: '⌖', label: 'Split + Debugger REPL', onSelect: () => this.createTerminal('debug', { split: true }) }
        ],
        'terminal-profiles'
      );
    });

    host.querySelector<HTMLButtonElement>('#termSplitBtn')?.addEventListener('click', () => {
      if (this.activeTabIds.length >= 3) {
        this.activeTabIds = [this.focusedTabId || this.tabs[0].id];
        this.render();
      } else {
        this.createTerminal(this.activeTabIds.length === 1 ? 'tui' : 'shell', { split: true });
      }
    });

    host.querySelector<HTMLButtonElement>('#termVfsBtn')?.addEventListener('click', () => {
      this.showVfsDrawer = !this.showVfsDrawer;
      this.engine?.syncVfsFromSolution();
      this.render();
    });

    host.querySelector<HTMLButtonElement>('#termClearBtn')?.addEventListener('click', () => {
      const tab = this.tabs.find((t) => t.id === this.focusedTabId);
      if (tab) {
        tab.blocks = [];
        this.render();
      }
    });

    host.querySelectorAll<HTMLElement>('[data-term-select]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('[data-term-close]')) return;
        const id = el.dataset.termSelect!;
        this.focusedTabId = id;
        if (!this.activeTabIds.includes(id)) {
          if (this.activeTabIds.length <= 1) this.activeTabIds = [id];
          else this.activeTabIds[this.activeTabIds.length - 1] = id;
        }
        this.render();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-term-close]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeTerminal(btn.dataset.termClose!);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-term-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.dataset.termQuick!;
        const targetId = this.focusedTabId || this.activeTabIds[0];
        if (targetId) void this.runCommandInTab(targetId, cmd);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-vfs-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.vfsCat!;
        const targetId = this.focusedTabId || this.activeTabIds[0];
        if (targetId) void this.runCommandInTab(targetId, `head -n 35 ${p}`);
      });
    });

    host.querySelectorAll<HTMLElement>('[data-term-pane]').forEach((pane) => {
      const tabId = pane.dataset.termPane!;
      const tab = this.tabs.find((t) => t.id === tabId);
      if (!tab) return;

      pane.addEventListener('pointerdown', () => {
        if (this.focusedTabId !== tabId) {
          this.focusedTabId = tabId;
          host.querySelectorAll('.term-pane').forEach((p) => p.classList.toggle('is-focused', p === pane));
        }
      });

      const input = pane.querySelector<HTMLInputElement>('[data-term-input]');
      const suggestEl = pane.querySelector<HTMLElement>('[data-term-suggest]');
      const runBtn = pane.querySelector<HTMLButtonElement>('[data-term-run]');

      const submit = () => {
        if (!input) return;
        const val = input.value;
        input.value = '';
        tab.draftInput = '';
        void this.runCommandInTab(tabId, val);
      };

      runBtn?.addEventListener('click', submit);

      input?.addEventListener('input', () => {
        tab.draftInput = input.value;
        if (suggestEl) suggestEl.hidden = true;
      });

      input?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submit();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (tab.session.history.length === 0) return;
          if (tab.historyCursor === -1) tab.historyCursor = tab.session.history.length - 1;
          else tab.historyCursor = Math.max(0, tab.historyCursor - 1);
          input.value = tab.session.history[tab.historyCursor] || '';
          tab.draftInput = input.value;
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (tab.historyCursor === -1) return;
          if (tab.historyCursor >= tab.session.history.length - 1) {
            tab.historyCursor = -1;
            input.value = '';
          } else {
            tab.historyCursor++;
            input.value = tab.session.history[tab.historyCursor] || '';
          }
          tab.draftInput = input.value;
        } else if (e.key === 'Tab') {
          e.preventDefault();
          if (!this.engine) return;
          const comp = completeShellInput(input.value, this.engine.vfs, tab.session, this.engine.host);
          input.value = comp.completed;
          tab.draftInput = comp.completed;
          if (suggestEl) {
            if (comp.suggestions.length > 1) {
              suggestEl.hidden = false;
              suggestEl.textContent = comp.suggestions.join('   ');
            } else {
              suggestEl.hidden = true;
            }
          }
        } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
          e.preventDefault();
          tab.blocks = [];
          this.render();
        }
      });
    });
  }

  public captureState(): TerminalManagerSnapshot {
    return {
      tabs: this.tabs.slice(0, 12).map((t) => ({
        id: t.id,
        title: t.title,
        profile: t.profile,
        cwd: t.session.cwd,
        env: { ...t.session.env },
        history: t.session.history.slice(-80),
        draftInput: t.draftInput,
        blocks: t.blocks.slice(-24).map((b) => ({
          id: b.id,
          promptHtml: b.promptHtml,
          commandText: b.commandText,
          html: b.html,
          exitCode: b.exitCode
        }))
      })),
      activeTabIds: [...this.activeTabIds],
      focusedTabId: this.focusedTabId,
      showVfsDrawer: this.showVfsDrawer
    };
  }

  public restoreState(
    snapshot: Partial<TerminalManagerSnapshot> | null | undefined,
    state: StudioState,
    callbacks: StudioCallbacks
  ): void {
    this.state = state;
    this.callbacks = callbacks;
    this.hostEl = document.getElementById('terminalPanelRoot');
    this.engine = new LeanUIShellEngine(this.buildHostAdapter(state, callbacks));

    const validProfiles = new Set<TerminalProfileId>(['shell', 'tui', 'build', 'vcs', 'debug']);
    const incomingTabs = Array.isArray(snapshot?.tabs) ? snapshot!.tabs : [];

    if (incomingTabs.length === 0) {
      this.tabs = [];
      this.activeTabIds = [];
      this.focusedTabId = '';
      this.showVfsDrawer = false;
      this.createTerminal('shell', { activate: true });
      return;
    }

    this.tabs = incomingTabs.slice(0, 12).map((raw) => {
      const profile: TerminalProfileId = validProfiles.has(raw.profile as TerminalProfileId)
        ? (raw.profile as TerminalProfileId)
        : 'shell';
      const session = this.engine!.createSession();
      if (typeof raw.cwd === 'string' && raw.cwd.startsWith('/')) {
        session.cwd = raw.cwd;
      }
      if (raw.env && typeof raw.env === 'object') {
        session.env = { ...session.env, ...raw.env };
      }
      if (Array.isArray(raw.history)) {
        session.history = raw.history.filter((x): x is string => typeof x === 'string').slice(-80);
      }
      const meta = PROFILE_META[profile];
      const blocks: TerminalOutputBlock[] =
        Array.isArray(raw.blocks) && raw.blocks.length > 0
          ? raw.blocks.slice(-24).map((b) => ({
              id: b.id || uid('blk'),
              promptHtml: b.promptHtml,
              commandText: b.commandText,
              html: typeof b.html === 'string' ? b.html : '',
              exitCode: typeof b.exitCode === 'number' ? b.exitCode : undefined
            }))
          : [{ id: uid('blk'), html: renderAnsiToHtml(meta.welcome) }];
      return {
        id: raw.id || uid('term'),
        title: raw.title || meta.label,
        profile,
        session,
        blocks,
        historyCursor: -1,
        draftInput: typeof raw.draftInput === 'string' ? raw.draftInput : ''
      };
    });

    const idSet = new Set(this.tabs.map((t) => t.id));
    const validActive = Array.isArray(snapshot?.activeTabIds)
      ? snapshot!.activeTabIds.filter((id) => idSet.has(id)).slice(0, 3)
      : [];
    this.activeTabIds = validActive.length > 0 ? validActive : [this.tabs[0].id];
    this.focusedTabId =
      typeof snapshot?.focusedTabId === 'string' && idSet.has(snapshot.focusedTabId)
        ? snapshot.focusedTabId
        : this.activeTabIds[0];
    this.showVfsDrawer = Boolean(snapshot?.showVfsDrawer);
    this.engine.syncVfsFromSolution();
    this.render();
  }
}

export interface TerminalManagerSnapshot {
  tabs: Array<{
    id: string;
    title: string;
    profile: TerminalProfileId;
    cwd: string;
    env: Record<string, string>;
    history: string[];
    draftInput: string;
    blocks: TerminalOutputBlock[];
  }>;
  activeTabIds: string[];
  focusedTabId: string;
  showVfsDrawer: boolean;
}

const terminalManager = new StudioMultiTerminalManager();

export function captureTerminalManagerState(): TerminalManagerSnapshot {
  return terminalManager.captureState();
}

export function restoreTerminalManagerState(
  snapshot: Partial<TerminalManagerSnapshot> | null | undefined,
  state: StudioState,
  callbacks: StudioCallbacks
): void {
  terminalManager.restoreState(snapshot, state, callbacks);
}

export function initTerminalPanel(state: StudioState, callbacks: StudioCallbacks): void {
  terminalManager.init(state, callbacks);
}

export function syncTerminalVfs(): void {
  terminalManager.syncSolution();
}

export function openNewTerminalTab(profile: TerminalProfileId = 'shell', split = false): void {
  terminalManager.createTerminal(profile, { activate: true, split });
}

export function runTerminalCommand(cmd: string): void {
  terminalManager.syncSolution();
  const active = document.querySelector<HTMLElement>('.term-pane.is-focused')?.dataset.termPane;
  if (active) void terminalManager.runCommandInTab(active, cmd);
}

export function writeFilesToTerminalVfs(prefix: string, files: Record<string, string>): void {
  const engine = (terminalManager as unknown as { engine?: LeanUIShellEngine }).engine;
  if (!engine) return;
  for (const [rel, content] of Object.entries(files)) {
    engine.vfs.writeFile(`${prefix}/${rel}`, content, { cwd: '/', meta: { kind: 'generated' } });
  }
  terminalManager.render();
}
