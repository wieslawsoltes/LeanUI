import {
  cloneGraph,
  createTemplateFromSelection,
  escapeHtml,
  featureTutorialRegistry,
  generateLargeScaleSolution,
  getAllModules,
  getNodesByKind,
  instantiateTemplate,
  uid,
  type GraphNode,
  type TemplateDefinition
} from '@leanui/core';
import { tutorialController } from './tutorial-engine.js';
import { ideWorkbenchController } from './ide-workbench-panels.js';
import { openAstRefactoringModal, openUndoRedoPreviewPopover } from './refactoring-workbench-ui.js';
import {
  syncActiveModuleToSolution,
  syncActiveSubProgramBack,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { applyCanvasTransform, fitGraphToView } from './canvas.js';
import type { DockManager, DockPresetKey } from './dock-manager.js';
import { getRequiredEl, showToast } from './dom.js';
import { renderModuleKindIcon, renderNodeKindIcon } from './icons.js';
import {
  deleteCustomTemplate,
  getEffectiveBuiltinTemplates,
  loadCustomTemplates,
  resetBuiltinTemplateOverride,
  saveCustomTemplates,
  upsertCustomTemplate
} from './template-store.js';

function addOutsideClickFallback(dialog: HTMLDialogElement): void {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!inside) dialog.close();
  });
}

const TEMPLATE_CATEGORIES: TemplateDefinition['category'][] = [
  'ViewModel',
  'Data & Lists',
  'Forms & Controls',
  'Architecture',
  'Lean 4 Proofs',
  'Design & Templates'
];

export function initTemplatesDialog(state: StudioState, callbacks: StudioCallbacks): { open: () => void } {
  const dialog = getRequiredEl<HTMLDialogElement>('templatesDialog');
  const toolbar = getRequiredEl('templatesToolbar');
  const grid = getRequiredEl('templatesGrid');

  let customTemplates: TemplateDefinition[] = loadCustomTemplates();
  let editingCustomId: string | null = null;
  let showSaveForm = false;

  addOutsideClickFallback(dialog);
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
    editingCustomId = null;
    showSaveForm = false;
  });
  getRequiredEl('templatesCloseBtn').addEventListener('click', () => dialog.close());

  function insertTemplateOnCanvas(tpl: TemplateDefinition): void {
    const vp = getRequiredEl('canvasViewport').getBoundingClientRect();
    const anchorX = Math.round((vp.width * 0.18 - state.panX) / state.zoom);
    const anchorY = Math.round((vp.height * 0.18 - state.panY) / state.zoom);

    callbacks.recordHistory();
    const inserted = instantiateTemplate(tpl, anchorX, anchorY, state.nodes);
    state.nodes.push(...inserted.nodes);
    state.edges.push(...inserted.edges);
    state.selectedNodeIds = new Set(inserted.nodes.map((n) => n.id));
    state.selectedEdgeId = null;
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    callbacks.syncRuntimeStateSchema(false);
    callbacks.refreshAll({ rebuildPreview: true });
    dialog.close();
    showToast(`Inserted template '${tpl.name}' (${inserted.nodes.length} nodes)`);
  }

  function renderTemplates(): void {
    const builtins = getEffectiveBuiltinTemplates();
    const selCount = state.selectedNodeIds.size;
    const captureLabel = selCount > 0 ? `Save Selection (${selCount} nodes)` : `Save Active Graph (${state.nodes.length} nodes)`;
    const editingItem = editingCustomId ? customTemplates.find((t) => t.id === editingCustomId) || null : null;

    toolbar.innerHTML = `
      <div class="templates-toolbar-row">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn btn-primary btn-sm" id="tplLibToggleSaveBtn">+ ${escapeHtml(captureLabel)} as Template</button>
          <button type="button" class="btn btn-sm" id="tplLibNewControlTplBtn">❖ New Control Template (Node Graph)</button>
        </div>
        <span class="template-meta">${customTemplates.length} custom • ${builtins.length} built-in (${builtins.filter((b) => b.isCustomized).length} customized)</span>
      </div>
      ${
        showSaveForm || editingItem
          ? `<form class="templates-save-form" id="tplLibSaveForm">
              <input class="input-ctrl" id="tplLibNameInp" value="${escapeHtml(editingItem?.name || (selCount > 0 ? 'My Custom Block' : `${state.appTitle} Template`))}" placeholder="Template Name" required />
              <select class="select-ctrl" id="tplLibCatSel">
                ${TEMPLATE_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}"${(editingItem?.category || 'Design & Templates') === c ? ' selected' : ''}>${escapeHtml(c)}</option>`).join('')}
              </select>
              <input class="input-ctrl" id="tplLibDescInp" value="${escapeHtml(editingItem?.description || '')}" placeholder="Short description…" />
              <div style="display:flex;gap:4px">
                <button type="submit" class="btn btn-emerald btn-sm">${editingItem ? '✓ Update' : '✓ Save'}</button>
                <button type="button" class="btn btn-sm" id="tplLibCancelSaveBtn">Cancel</button>
              </div>
            </form>`
          : ''
      }
    `;

    toolbar.querySelector('#tplLibToggleSaveBtn')?.addEventListener('click', () => {
      editingCustomId = null;
      showSaveForm = !showSaveForm;
      renderTemplates();
    });
    toolbar.querySelector('#tplLibCancelSaveBtn')?.addEventListener('click', () => {
      editingCustomId = null;
      showSaveForm = false;
      renderTemplates();
    });
    toolbar.querySelector('#tplLibNewControlTplBtn')?.addEventListener('click', () => {
      const beforeIds = new Set(state.nodes.map((n) => n.id));
      callbacks.addNodeAt('control_template');
      const created = state.nodes.find((n) => !beforeIds.has(n.id) && n.kind === 'control_template');
      dialog.close();
      if (created) callbacks.openTemplateEditor(created.id);
    });
    toolbar.querySelector<HTMLFormElement>('#tplLibSaveForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = (toolbar.querySelector<HTMLInputElement>('#tplLibNameInp')?.value || '').trim();
      const category = (toolbar.querySelector<HTMLSelectElement>('#tplLibCatSel')?.value || 'Architecture') as TemplateDefinition['category'];
      const description = (toolbar.querySelector<HTMLInputElement>('#tplLibDescInp')?.value || '').trim();
      if (!name) return;

      if (editingItem) {
        editingItem.name = name;
        editingItem.category = category;
        editingItem.description = description || editingItem.description;
        saveCustomTemplates(customTemplates);
        editingCustomId = null;
        showSaveForm = false;
        showToast(`Updated template '${name}'`);
      } else {
        const created = createTemplateFromSelection({
          name,
          category,
          description,
          nodes: state.nodes,
          edges: state.edges,
          selectedNodeIds: state.selectedNodeIds
        });
        customTemplates = upsertCustomTemplate(created);
        showSaveForm = false;
        showToast(`Saved custom template '${created.name}' (${created.nodes.length} nodes)`);
      }
      renderTemplates();
    });

    const controlTemplates = getNodesByKind(state.nodes, 'control_template');
    const sections: string[] = [];

    if (controlTemplates.length > 0) {
      sections.push(`<div class="templates-section-hdr"><span>Node-Based Control Templates in Active Graph (${controlTemplates.length})</span></div>`);
      controlTemplates.forEach((ct) => {
        sections.push(`
          <div class="template-card">
            <div class="template-card-top">
              <span class="template-cat" style="color:#c026d3;border-color:rgba(217,70,239,0.45)">ControlTemplate · ${escapeHtml(ct.targetKind)}</span>
              <span class="template-meta">${(ct.props || []).length} props • ${(ct.parts || []).length} parts</span>
            </div>
            <div class="template-name">${escapeHtml(ct.name)} <span style="opacity:0.65;font-weight:500">(${escapeHtml(ct.templateName)})</span></div>
            <p class="template-desc">${escapeHtml(ct.description || 'Reusable node-based ControlTemplate bound to Resource tokens & ContentPresenter')}</p>
            <div class="template-card-actions">
              <button type="button" class="btn btn-primary btn-sm" data-open-visual-ctpl="${escapeHtml(ct.id)}">❖ Edit Node Graph</button>
            </div>
          </div>
        `);
      });
    }

    if (customTemplates.length > 0) {
      sections.push(`<div class="templates-section-hdr"><span>My Custom Templates (${customTemplates.length})</span></div>`);
      customTemplates.forEach((tpl) => {
        sections.push(`
          <div class="template-card">
            <div class="template-card-top">
              <span class="template-cat">${escapeHtml(tpl.category)}</span>
              <span class="template-meta">${tpl.nodes.length} nodes • ${tpl.edges.length} wires</span>
            </div>
            <div class="template-name">${escapeHtml(tpl.name)}</div>
            <p class="template-desc">${escapeHtml(tpl.description)}</p>
            <div class="template-card-actions">
              <button type="button" class="btn btn-primary btn-sm" data-insert-custom-tpl="${escapeHtml(tpl.id)}">+ Insert</button>
              <button type="button" class="btn btn-sm" data-visual-edit-custom-tpl="${escapeHtml(tpl.id)}" title="Open this template on the Node-Wire Canvas to edit visually">◈ Edit Visually</button>
              <button type="button" class="btn btn-sm" data-edit-custom-tpl="${escapeHtml(tpl.id)}" title="Edit template title, category & description">✎ Info</button>
              <button type="button" class="btn btn-sm" data-replace-custom-tpl="${escapeHtml(tpl.id)}" title="Update template nodes/wires from current canvas selection">↻ From Canvas</button>
              <button type="button" class="btn btn-sm" data-del-custom-tpl="${escapeHtml(tpl.id)}" title="Delete custom template">×</button>
            </div>
          </div>
        `);
      });
    }

    sections.push(`<div class="templates-section-hdr"><span>Built-In Verified Templates (${builtins.length}) — Editable Node Graphs</span></div>`);
    builtins.forEach((tpl) => {
      sections.push(`
        <div class="template-card">
          <div class="template-card-top">
            <span class="template-cat">${escapeHtml(tpl.category)}${tpl.isCustomized ? ' · Customized' : ''}</span>
            <span class="template-meta">${tpl.nodes.length} nodes • ${tpl.edges.length} wires</span>
          </div>
          <div class="template-name">${escapeHtml(tpl.name)}</div>
          <p class="template-desc">${escapeHtml(tpl.description)}</p>
          <div class="template-card-actions">
            <button type="button" class="btn btn-primary btn-sm" data-insert-tpl="${escapeHtml(tpl.id)}">+ Insert</button>
            <button type="button" class="btn btn-sm" data-visual-edit-builtin-tpl="${escapeHtml(tpl.id)}" title="Edit this built-in verified template visually on the Node-Wire Canvas">◈ Edit Visually</button>
            <button type="button" class="btn btn-sm" data-fork-tpl="${escapeHtml(tpl.id)}" title="Copy into My Custom Templates">⧉ Fork</button>
            ${tpl.isCustomized ? `<button type="button" class="btn btn-sm" data-reset-builtin-tpl="${escapeHtml(tpl.id)}" title="Restore original built-in verified template">↺ Reset</button>` : ''}
          </div>
        </div>
      `);
    });

    grid.innerHTML = sections.join('');

    grid.querySelectorAll<HTMLButtonElement>('[data-open-visual-ctpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.openVisualCtpl!;
        dialog.close();
        callbacks.openTemplateEditor(id);
      });
    });

    grid.querySelectorAll<HTMLButtonElement>('[data-insert-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tpl = builtins.find((t) => t.id === btn.dataset.insertTpl);
        if (tpl) insertTemplateOnCanvas(tpl);
      });
    });

    grid.querySelectorAll<HTMLButtonElement>('[data-visual-edit-builtin-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tpl = builtins.find((t) => t.id === btn.dataset.visualEditBuiltinTpl);
        if (!tpl) return;
        dialog.close();
        callbacks.enterTemplateEditMode(tpl, true);
      });
    });

    grid.querySelectorAll<HTMLButtonElement>('[data-reset-builtin-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.resetBuiltinTpl!;
        const orig = resetBuiltinTemplateOverride(id);
        renderTemplates();
        if (orig) showToast(`Reset '${orig.name}' to original verified template`);
      });
    });

    grid.querySelectorAll<HTMLButtonElement>('[data-fork-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const orig = builtins.find((t) => t.id === btn.dataset.forkTpl);
        if (!orig) return;
        const copy: TemplateDefinition = {
          ...cloneGraph(orig),
          id: uid('custom_tpl'),
          name: `${orig.name} (Custom)`
        };
        customTemplates = upsertCustomTemplate(copy);
        editingCustomId = copy.id;
        renderTemplates();
        showToast(`Forked '${orig.name}' into My Custom Templates`);
      });
    });

    grid.querySelectorAll<HTMLButtonElement>('[data-insert-custom-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tpl = customTemplates.find((t) => t.id === btn.dataset.insertCustomTpl);
        if (tpl) insertTemplateOnCanvas(tpl);
      });
    });

    grid.querySelectorAll<HTMLButtonElement>('[data-visual-edit-custom-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tpl = customTemplates.find((t) => t.id === btn.dataset.visualEditCustomTpl);
        if (!tpl) return;
        dialog.close();
        callbacks.enterTemplateEditMode(tpl, false);
      });
    });

    grid.querySelectorAll<HTMLButtonElement>('[data-edit-custom-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingCustomId = btn.dataset.editCustomTpl!;
        showSaveForm = false;
        renderTemplates();
      });
    });

    grid.querySelectorAll<HTMLButtonElement>('[data-replace-custom-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tpl = customTemplates.find((t) => t.id === btn.dataset.replaceCustomTpl);
        if (!tpl) return;
        const updated = createTemplateFromSelection({
          name: tpl.name,
          category: tpl.category,
          description: tpl.description,
          nodes: state.nodes,
          edges: state.edges,
          selectedNodeIds: state.selectedNodeIds,
          existingId: tpl.id
        });
        customTemplates = upsertCustomTemplate(updated);
        renderTemplates();
        showToast(`Updated '${tpl.name}' from canvas (${updated.nodes.length} nodes)`);
      });
    });

    grid.querySelectorAll<HTMLButtonElement>('[data-del-custom-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delCustomTpl!;
        const target = customTemplates.find((t) => t.id === id);
        customTemplates = deleteCustomTemplate(id);
        if (editingCustomId === id) editingCustomId = null;
        renderTemplates();
        if (target) showToast(`Deleted custom template '${target.name}'`);
      });
    });
  }

  return {
    open: () => {
      customTemplates = loadCustomTemplates();
      editingCustomId = null;
      showSaveForm = false;
      renderTemplates();
      if (!dialog.open) dialog.showModal();
    }
  };
}

/** Universal Command, Module (1,000+ fuzzy search) & Node Palette (Cmd/Ctrl+K) */
export function initSearchDialog(
  state: StudioState,
  callbacks: StudioCallbacks,
  dockManager: DockManager
): { open: () => void } {
  const dialog = getRequiredEl<HTMLDialogElement>('searchDialog');
  const input = getRequiredEl<HTMLInputElement>('searchInput');
  const results = getRequiredEl('searchResults');

  addOutsideClickFallback(dialog);
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
  });
  getRequiredEl('searchCloseBtn').addEventListener('click', () => dialog.close());

  function focusNode(node: GraphNode): void {
    const vp = getRequiredEl('canvasViewport').getBoundingClientRect();
    state.panX = Math.round(vp.width / 2 - (node.x + 98) * state.zoom);
    state.panY = Math.round(vp.height / 2 - (node.y + 48) * state.zoom);
    applyCanvasTransform(state, callbacks);
    callbacks.selectNode(node.id);
    dialog.close();
  }

  const ideCommands: Array<{ id: string; label: string; extra: string; run: () => void }> = [
    { id: 'cmd_build_scheme', label: 'Build Solution & Open Build Timeline (Xcode / VS)', extra: '⇧⌘B · Scheme', run: () => ideWorkbenchController.runActiveBuild(true) },
    { id: 'cmd_ws_search', label: 'Find & Replace Across Entire Solution', extra: '⇧⌘F · Search', run: () => ideWorkbenchController.openWorkspaceSearch() },
    { id: 'cmd_sym_nav', label: 'Open Symbol Navigator, Call Hierarchy & Safe Rename', extra: '⑂ Symbols', run: () => ideWorkbenchController.openSymbolNavigator('symbols') },
    { id: 'cmd_find_refs', label: 'Find All References for Selected Node', extra: '⇧F12 · Refs', run: () => ideWorkbenchController.findReferencesForSelection() },
    { id: 'cmd_quick_ref', label: 'Quick Actions & Refactorings (Lightbulb)', extra: 'Ctrl+. · Refactor', run: () => ideWorkbenchController.openQuickRefactorMenu() },
    { id: 'cmd_bookmark', label: 'Toggle Bookmark on Selected Node', extra: '⚑ Bookmarks', run: () => ideWorkbenchController.toggleBookmarkForSelection() },
    { id: 'cmd_instruments', label: 'Open Instruments Performance & Heap Profiler', extra: 'Alt+Shift+I', run: () => ideWorkbenchController.openProfilerTab('instruments') },
    { id: 'cmd_pkg_cat', label: 'Open Package Manager, Asset & String Catalogs', extra: '📦 Lake/SPM/NuGet', run: () => ideWorkbenchController.openProfilerTab('packages') },
    { id: 'cmd_metrics_docc', label: 'Open Code Metrics & Project DocC Generator', extra: '📐 MI & DocC', run: () => ideWorkbenchController.openProfilerTab('metrics') },
    { id: 'cmd_peek_def', label: 'Peek Definition for Selected Symbol (Visual Studio)', extra: 'Alt+F12 · Peek', run: () => ideWorkbenchController.openPeekDefinition() },
    { id: 'cmd_nav_back', label: 'Navigate Back in Jump Bar History', extra: 'Alt+← · History', run: () => ideWorkbenchController.navigateBack() },
    { id: 'cmd_nav_fwd', label: 'Navigate Forward in Jump Bar History', extra: 'Alt+→ · History', run: () => ideWorkbenchController.navigateForward() },
    { id: 'cmd_snippets', label: 'Open Code & Graph Snippets Library (Xcode / VS)', extra: '⇧⌘L · Snippets', run: () => ideWorkbenchController.openSnippetsLibrary() },
    { id: 'cmd_test_nav', label: 'Run All Proofs & Invariants in Test Navigator', extra: 'Alt+⇧+T · Tests', run: () => ideWorkbenchController.openTestNavigator(true) },
    { id: 'cmd_static_ana', label: 'Open Static Analyzer Ruleset (ANA001–ANA008) & Coverage', extra: 'Alt+⇧+A · Analyzer', run: () => ideWorkbenchController.openStaticAnalyzer() },
    { id: 'cmd_cov_overlay', label: 'Toggle Live Execution Coverage Overlay on Canvas', extra: '🎨 Coverage', run: () => ideWorkbenchController.toggleCanvasCoverageOverlay() },
    { id: 'cmd_organizer', label: 'Open Organizer (Release Archives, Capabilities & Publish)', extra: 'Alt+⇧+O · Organizer', run: () => ideWorkbenchController.openOrganizer() },
    { id: 'cmd_quick_open', label: 'Open Quickly / Go To All (Symbols, Modules, Snippets & Tutorials)', extra: '⇧⌘O / Ctrl+T', run: () => ideWorkbenchController.openQuickOpen() },
    { id: 'cmd_arch_dgml', label: 'Open Solution Architecture (.dgml), Coupling & Crash/Proof Triage', extra: 'Alt+⇧+D · Arch', run: () => ideWorkbenchController.openArchitecture() },
    { id: 'cmd_git_changes', label: 'Open Structural Git Changes, Per-Node Revert & Stash Shelf', extra: 'Alt+⇧+C · Changes', run: () => ideWorkbenchController.openGitChanges() },
    { id: 'cmd_jb_ssr', label: 'JetBrains Structural Search & Replace (SSR)', extra: '⚡ JetBrains · SSR', run: () => ideWorkbenchController.openJetBrainsTab('ssr') },
    { id: 'cmd_jb_refactor', label: 'JetBrains Refactor This & Safe Delete Audit', extra: 'Ctrl+Alt+T / Alt+Del', run: () => ideWorkbenchController.openJetBrainsTab('refactor') },
    { id: 'cmd_jb_templates', label: 'JetBrains Parameterized Live Templates ($VAR$)', extra: '⚡ Templates', run: () => ideWorkbenchController.openJetBrainsTab('templates') },
    { id: 'cmd_jb_history', label: 'JetBrains Local History Time Machine', extra: '⏱ Local History', run: () => ideWorkbenchController.openJetBrainsTab('history') },
    { id: 'cmd_jb_http', label: 'JetBrains .http Client & Batch Code Cleanup', extra: 'Alt+⇧+H · HTTP', run: () => ideWorkbenchController.openJetBrainsHttpClient() },
    { id: 'cmd_dottrace', label: 'Open JetBrains dotTrace CPU, Timeline & Flame Graph Profiler', extra: 'Alt+⇧+I · dotTrace', run: () => ideWorkbenchController.openProfilerTab('instruments') },
    { id: 'cmd_dotmemory', label: 'Open JetBrains dotMemory Heap, Dominators & Leak Analyzer', extra: 'Alt+⇧+M · dotMemory', run: () => ideWorkbenchController.openDotMemory() },
    { id: 'cmd_heat_cycle', label: 'Cycle Live Canvas Performance / Memory Heat Overlay', extra: 'Alt+⇧+P · Heat', run: () => ideWorkbenchController.cycleCanvasHeatMode() },
    { id: 'cmd_ast_refactor', label: 'AST Refactoring Workbench & Live Diff Preview (Graph / .lui / Lean 4)', extra: 'Ctrl+Alt+T · 22 AST', run: () => openAstRefactoringModal({ domain: 'all' }) },
    { id: 'cmd_ast_refactor_lean4', label: 'Lean 4 AST Refactorings (Extract Lemma, Promote Invariant, Generalize, Harden)', extra: 'Lean 4 AST', run: () => openAstRefactoringModal({ domain: 'lean4' }) },
    { id: 'cmd_ast_refactor_lui', label: '.lui Language AST Refactorings (Normalize, Explicit Types, Block/Shorthand)', extra: '.lui AST', run: () => openAstRefactoringModal({ domain: 'lui' }) },
    { id: 'cmd_undo_redo_preview', label: 'Open Transactional Undo / Redo Timeline & Multi-Representation Diff Preview', extra: 'Ctrl+Alt+Z · History', run: () => openUndoRedoPreviewPopover() },
    { id: 'cmd_native_compiler', label: 'Open In-Browser LLVM Native Binary Compiler (Linux, Windows, macOS, Android & iOS)', extra: 'Alt+⇧+B · Native', run: () => ideWorkbenchController.openNativeCompiler() },
    { id: 'cmd_vector_studio', label: 'Open Dual-Mode Vector Graphics Studio (Illustrator / CorelDRAW + Lean 4 Verified)', extra: '✒ Vector', run: () => callbacks.setCenterStageMode('vector') },
    { id: 'cmd_vector_split', label: 'Open Live Procedural Graph ⇄ WYSIWYG Vector Split Mode', extra: '◫ Graph ⇄ Vector', run: () => callbacks.setCenterStageMode('vector_split') },
    { id: 'cmd_raster_studio', label: 'Open Dual-Mode Raster Graphics Studio (Photoshop / Corel PHOTO-PAINT + Lean 4 Verified)', extra: '🎨 Raster', run: () => callbacks.setCenterStageMode('raster') },
    { id: 'cmd_raster_split', label: 'Open Live Procedural Graph ⇄ WYSIWYG Raster Split Mode', extra: '◫ Graph ⇄ Raster', run: () => callbacks.setCenterStageMode('raster_split') },
    { id: 'cmd_cad_studio', label: 'Open 2D/3D AutoCAD & Semantic Ontology Studio (DXF/DWG + OWL 2 + Lean 4)', extra: '📐 CAD', run: () => callbacks.setCenterStageMode('cad') },
    { id: 'cmd_cad_split', label: 'Open Live Procedural Graph ⇄ 2D/3D CAD Split Mode', extra: '◫ Graph ⇄ CAD', run: () => callbacks.setCenterStageMode('cad_split') },
    { id: 'cmd_pdf_studio', label: 'Open Dual-Mode PDF 1.7 / PDF/A-2b Studio (AcroForm + OCG Layers + Lean 4 + OWL)', extra: '📄 PDF', run: () => callbacks.setCenterStageMode('pdf') },
    { id: 'cmd_pdf_split', label: 'Open Live Procedural Graph ⇄ Multi-Page PDF Split Mode', extra: '◫ Graph ⇄ PDF', run: () => callbacks.setCenterStageMode('pdf_split') },
    { id: 'cmd_markdown_studio', label: 'Open Dual-Mode Markdown Studio (GFM + Frontmatter + Mermaid + PDF 1.7 + Lean 4 + OWL)', extra: '📝 MD', run: () => callbacks.setCenterStageMode('markdown') },
    { id: 'cmd_markdown_split', label: 'Open Live Procedural Graph ⇄ Markdown Split Mode', extra: '◫ Graph ⇄ MD', run: () => callbacks.setCenterStageMode('markdown_split') },
    { id: 'cmd_excel_studio', label: 'Open Dual-Mode Microsoft Excel Studio (.xlsx OOXML + Formulas + Charts + PDF 1.7 + Lean 4 + OWL)', extra: '📊 Excel', run: () => callbacks.setCenterStageMode('excel') },
    { id: 'cmd_excel_split', label: 'Open Live Procedural Graph ⇄ Microsoft Excel Split Mode', extra: '◫ Graph ⇄ Excel', run: () => callbacks.setCenterStageMode('excel_split') },
    { id: 'cmd_html_studio', label: 'Open Dual-Mode HTML5 & Semantic Web Studio (WYSIWYG / Code + CSS3 + WCAG + PDF 1.7 + Lean 4 + OWL)', extra: '🌐 HTML', run: () => callbacks.setCenterStageMode('html') },
    { id: 'cmd_html_split', label: 'Open Live Procedural Graph ⇄ HTML5 Split Mode', extra: '◫ Graph ⇄ HTML', run: () => callbacks.setCenterStageMode('html_split') },
    { id: 'cmd_visio_studio', label: 'Open Dual-Mode Microsoft Visio Studio (.vsdx OPC + 14 Stencils + Swimlanes + PDF 1.7 + Lean 4 + OWL)', extra: '❖ Visio', run: () => callbacks.setCenterStageMode('visio') },
    { id: 'cmd_visio_split', label: 'Open Live Procedural Graph ⇄ Microsoft Visio Split Mode', extra: '◫ Graph ⇄ Visio', run: () => callbacks.setCenterStageMode('visio_split') },
    { id: 'cmd_wf', label: 'Open Solution Workflow & Dependency Graph', extra: 'Architecture', run: () => callbacks.openWorkflowTab() },
    {
      id: 'cmd_scale',
      label: 'Generate 1,200-Module Enterprise Scale Benchmark',
      extra: '12 proj • 1,200 mods',
      run: () => callbacks.loadSolution(generateLargeScaleSolution(1200))
    },
    { id: 'cmd_ver_sln', label: 'Verify Entire Solution Incrementally', extra: 'All modules', run: () => callbacks.verifyEntireSolution() },
    { id: 'cmd_fit', label: 'Fit Active Graph to Screen', extra: 'Canvas', run: () => fitGraphToView(state, callbacks.renderEdges, callbacks) },
    { id: 'cmd_autosize_all', label: 'Auto-Size All Nodes (Comfortable)', extra: 'Sizing', run: () => callbacks.autoSizeAllNodes('comfortable') },
    { id: 'cmd_autosize_compact', label: 'Auto-Size All Nodes (Compact)', extra: 'Sizing', run: () => callbacks.autoSizeAllNodes('compact') },
    { id: 'cmd_autosize_expanded', label: 'Auto-Size All Nodes (Expanded)', extra: 'Sizing', run: () => callbacks.autoSizeAllNodes('expanded') },
    { id: 'cmd_autosize_sel', label: 'Auto-Size Selected Nodes to Content', extra: 'Sizing', run: () => callbacks.autoSizeSelection('comfortable') },
    { id: 'cmd_match_w', label: 'Match Width of Selected Nodes', extra: 'Sizing', run: () => callbacks.matchSelectionSizes('width') },
    { id: 'cmd_match_h', label: 'Match Height of Selected Nodes', extra: 'Sizing', run: () => callbacks.matchSelectionSizes('height') },
    { id: 'cmd_match_both', label: 'Match Size (Width & Height) of Selected Nodes', extra: 'Sizing', run: () => callbacks.matchSelectionSizes('both') },
    { id: 'cmd_reset_sizes', label: 'Reset All Node Sizes to Hug Content', extra: 'Sizing', run: () => callbacks.resetNodeSizes(false) },
    { id: 'cmd_autofit_groups', label: 'Auto-Fit All Group Frames', extra: 'Sizing', run: () => callbacks.autoFitGroups() },
    { id: 'cmd_toggle_autosize_layout', label: 'Toggle Auto-Size Nodes on Auto-Layout', extra: 'Sizing', run: () => callbacks.toggleAutoSizeOnLayout() },
    { id: 'cmd_export_diagram', label: 'Export Visual Diagram (SVG / PNG / Multi-Page PDF)…', extra: 'Export', run: () => callbacks.openDiagramExport() },
    { id: 'cmd_lay_ide', label: 'Dock Layout: IDE Default', extra: 'Layout Preset', run: () => dockManager.applyPreset('ide' as DockPresetKey) },
    { id: 'cmd_lay_graph', label: 'Dock Layout: Graph Focus (Max Canvas)', extra: 'Layout Preset', run: () => dockManager.applyPreset('graph' as DockPresetKey) },
    { id: 'cmd_lay_design', label: 'Dock Layout: Design & Preview', extra: 'Layout Preset', run: () => dockManager.applyPreset('design' as DockPresetKey) },
    { id: 'cmd_lay_arch', label: 'Dock Layout: Architecture & Code', extra: 'Layout Preset', run: () => dockManager.applyPreset('architecture' as DockPresetKey) },
    { id: 'cmd_ide_states', label: 'IDE State & Snapshot Manager… (Work Projects & Snapshots)', extra: 'Alt+Shift+S', run: () => document.getElementById('openIdeStateManagerBtn')?.click() },
    { id: 'cmd_ide_snap', label: 'Quick Snapshot Current Running IDE State', extra: 'Alt+Shift+K', run: () => document.getElementById('quickIdeSnapshotBtn')?.click() },
    { id: 'cmd_ide_save_file', label: 'Save Full IDE State to Disk (.leanui-state.json)', extra: 'File Save', run: () => document.getElementById('saveIdeStateFileBtn')?.click() },
    { id: 'cmd_ide_load_file', label: 'Load Full IDE State or Projects Archive from Disk…', extra: 'File Open', run: () => document.getElementById('loadIdeStateFileBtn')?.click() },
    { id: 'cmd_tut_hub', label: '🎓 Open Guided Visual Tutorials, Help & Showcases Hub…', extra: 'Alt+G', run: () => tutorialController.openHub() },
    { id: 'cmd_tut_start', label: '▶ Start Beginner Workspace Guided Tour', extra: 'Tutorial', run: () => void tutorialController.startGuidedTutorial('getting_started_tour') },
    ...featureTutorialRegistry.list().map((mod) => ({
      id: `cmd_tut_${mod.id}`,
      label: `🎓 Tutorial: ${mod.title}`,
      extra: `${mod.difficulty} · Guided`,
      run: () => void tutorialController.startGuidedTutorial(mod.id)
    })),
    ...featureTutorialRegistry.list().map((mod) => ({
      id: `cmd_sc_${mod.id}`,
      label: `🎬 Showcase: ${mod.title}`,
      extra: `Auto Demo`,
      run: () => void tutorialController.startAutomatedShowcase(mod.id)
    }))
  ];

  function renderResults(): void {
    const q = input.value.trim().toLowerCase();
    const htmlParts: string[] = [];

    // 1. Matching IDE Commands
    const cmdMatches = ideCommands.filter((c) => !q || c.label.toLowerCase().includes(q) || c.extra.toLowerCase().includes(q));
    if (cmdMatches.length) {
      htmlParts.push(`<div class="search-group-hdr">IDE Commands &amp; Layouts</div>`);
      cmdMatches.slice(0, q ? 6 : 4).forEach((c) => {
        htmlParts.push(`<button type="button" class="search-row" data-cmd-id="${c.id}">
          <span class="search-kind cmd">CMD</span>
          <span class="search-name">${escapeHtml(c.label)}</span>
          <span class="search-extra">${escapeHtml(c.extra)}</span>
        </button>`);
      });
    }

    // 2. Matching Solution Modules (fast scan across 1,200+ modules, capped to top 15 results)
    const allMods = getAllModules(state.solution);
    const modMatches = allMods.filter(({ project, module }) => {
      if (!q) return true;
      return (
        module.name.toLowerCase().includes(q) ||
        project.name.toLowerCase().includes(q) ||
        module.folder.toLowerCase().includes(q) ||
        module.kind.toLowerCase().includes(q)
      );
    });
    if (modMatches.length) {
      htmlParts.push(`<div class="search-group-hdr">Solution Modules (${modMatches.length.toLocaleString()} matches)</div>`);
      modMatches.slice(0, 15).forEach(({ project, module }) => {
        htmlParts.push(`<button type="button" class="search-row" data-open-mod="${escapeHtml(module.id)}">
          <span class="search-kind mod" style="display:inline-flex;align-items:center;gap:4px">${renderModuleKindIcon(module.kind, 12)}${escapeHtml(module.kind)}</span>
          <span class="search-name">${escapeHtml(module.name)}</span>
          <span class="search-extra">${escapeHtml(project.namespace)}/${escapeHtml(module.folder)} (${module.graph.nodes.length})</span>
        </button>`);
      });
    }

    // 3. Matching Nodes in Active Graph
    const nodeMatches = state.nodes.filter((n) => {
      if (!q) return true;
      const expr = 'expr' in n ? String(n.expr) : '';
      return n.name.toLowerCase().includes(q) || n.kind.toLowerCase().includes(q) || expr.toLowerCase().includes(q);
    });
    if (nodeMatches.length) {
      htmlParts.push(`<div class="search-group-hdr">Active Graph Nodes (${nodeMatches.length})</div>`);
      nodeMatches.slice(0, 15).forEach((n) => {
        const extra = 'expr' in n && n.expr ? n.expr : n.category;
        htmlParts.push(`<button type="button" class="search-row" data-jump-node="${escapeHtml(n.id)}">
          <span class="search-kind" style="display:inline-flex;align-items:center;gap:4px">${renderNodeKindIcon(n.kind, { size: 12 })}${escapeHtml(n.kind)}</span>
          <span class="search-name">${escapeHtml(n.name)}</span>
          <span class="search-extra">${escapeHtml(extra)}</span>
        </button>`);
      });
    }

    if (!htmlParts.length) {
      results.innerHTML = `<div class="search-empty">No matching commands, modules, or nodes found.</div>`;
      return;
    }

    results.innerHTML = htmlParts.join('');

    results.querySelectorAll<HTMLButtonElement>('[data-cmd-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = ideCommands.find((c) => c.id === btn.dataset.cmdId);
        dialog.close();
        cmd?.run();
      });
    });

    results.querySelectorAll<HTMLButtonElement>('[data-open-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        dialog.close();
        if (btn.dataset.openMod) callbacks.openModuleTab(btn.dataset.openMod);
      });
    });

    results.querySelectorAll<HTMLButtonElement>('[data-jump-node]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const node = state.nodes.find((n) => n.id === btn.dataset.jumpNode);
        if (node) focusNode(node);
      });
    });
  }

  input.addEventListener('input', renderResults);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = results.querySelector<HTMLButtonElement>('.search-row');
      if (first) first.click();
    }
  });

  return {
    open: () => {
      input.value = '';
      renderResults();
      if (!dialog.open) dialog.showModal();
      requestAnimationFrame(() => input.focus());
    }
  };
}
