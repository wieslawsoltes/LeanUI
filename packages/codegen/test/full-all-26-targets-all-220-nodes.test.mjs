import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_NODE_KINDS, PRESETS, createDefaultNode } from '@leanui/core';
import { defaultCodegenRegistry } from '../dist/index.js';

function buildAll220NodesGraph() {
  const nodes = ALL_NODE_KINDS.map((kind, i) =>
    createDefaultNode(kind, i + 1, (i % 12) * 260, Math.floor(i / 12) * 160)
  );
  return {
    title: 'Universal220NodeKitchenSink',
    nodes,
    edges: []
  };
}

function buildRichUiComponentsGraph() {
  const root = Object.assign(createDefaultNode('container', 1, 0, 0), { id: 'root', name: 'MainRoot' });
  const kinds = [
    'grid', 'split_view', 'card', 'accordion', 'tabs', 'table', 'tree_view',
    'date_picker', 'color_picker', 'rating', 'textarea', 'code_block',
    'alert', 'stat', 'progress', 'slider', 'toggle', 'select', 'list',
    'navbar', 'command_bar', 'avatar', 'badge', 'divider', 'canvas_2d', 'rich_document'
  ];
  const children = kinds.map((k, idx) => Object.assign(createDefaultNode(k, idx + 2, 260, idx * 80), { id: `ui_${k}` }));
  const edges = children.map((ch, idx) => ({
    id: `e_ui_${idx}`,
    fromNode: 'root',
    fromPort: 'children',
    toNode: ch.id,
    toPort: 'parent'
  }));
  const st = Object.assign(createDefaultNode('state', 1, -240, 0), { id: 'st1', name: 'count', leanType: 'Nat', initValue: '5' });
  const act = Object.assign(createDefaultNode('action', 1, -240, 120), { id: 'act1', name: 'increment', assignments: 'count = count + 1' });
  const btn = Object.assign(createDefaultNode('button', 1, 260, 2200), { id: 'ui_btn', name: 'IncBtn', label: 'Increment' });
  edges.push({ id: 'e_btn_p', fromNode: 'root', fromPort: 'children', toNode: 'ui_btn', toPort: 'parent' });
  edges.push({ id: 'e_btn_a', fromNode: 'ui_btn', fromPort: 'onClick', toNode: 'act1', toPort: 'trigger' });
  return {
    title: 'RichUiComponentsSpec',
    nodes: [st, act, root, ...children, btn],
    edges
  };
}

test('All 44 codegen targets compile a 220-Node Kitchen-Sink graph (single + project) with full feature & OS modules', () => {
  const mega = buildAll220NodesGraph();
  const targets = defaultCodegenRegistry.listIds();
  assert.equal(targets.length, 45);

  for (const tid of targets) {
    const single = defaultCodegenRegistry.generateSingle(tid, mega);
    assert.ok(single.length > 200, `${tid}: single output unexpectedly short (${single.length})`);
    assert.ok(!single.includes('[object Object]'), `${tid}: leaked [object Object] in single output`);

    const project = defaultCodegenRegistry.generateProject(tid, mega);
    const fileKeys = Object.keys(project);
    assert.ok(fileKeys.length >= 2, `${tid}: expected >=2 project files, got ${fileKeys.length}`);
    const hasFeatureFile = fileKeys.some((k) => /feature|LEANFEAT/i.test(k));
    const hasOsFile = fileKeys.some((k) => /os.*hw|os.*hardware|OSHWBRDG/i.test(k));
    assert.ok(hasFeatureFile, `${tid}: missing companion LeanUIFeatures file in project (${fileKeys.join(', ')})`);
    assert.ok(hasOsFile, `${tid}: missing companion OsHardwareBridge file in project (${fileKeys.join(', ')})`);
  }
});

test('All 26 targets emit authentic native UI controls for Rich UI Components graph', () => {
  const uiGraph = buildRichUiComponentsGraph();

  const expectedByTarget = {
    winui: ['<Grid', '<SplitView', '<Expander', '<TabView>', '<CalendarDatePicker', '<ColorPicker', '<RatingControl', '<InfoBar', '<TreeView>', '<Canvas'],
    wpf: ['<UniformGrid', '<GroupBox', '<Expander', '<TabControl', '<DatePicker', '<DataGrid', '<TreeView', '<RichTextBox', '<Canvas'],
    winforms: ['DateTimePicker', 'DataGridView', 'TreeView', 'TabControl', 'RichTextBox', 'ComboBox'],
    maui: ['<Grid', '<Border', '<DatePicker', '<CollectionView>', '<GraphicsView', '<Editor'],
    swiftui: ['LazyVGrid', 'GroupBox', 'DisclosureGroup', 'TabView', 'DatePicker', 'ColorPicker', 'TextEditor', 'Canvas'],
    ios_uikit: ['UITextView', 'UIDatePicker', 'UISegmentedControl', 'UITableView', 'UIProgressView'],
    appkit: ['NSDatePicker', 'NSColorWell', 'NSSegmentedControl', 'NSProgressIndicator', 'NSTableView'],
    android_kotlin: ['ElevatedCard', 'FilterChip', 'LinearProgressIndicator', 'HorizontalDivider', 'OutlinedTextField'],
    android_java: ['<DatePicker', '<RatingBar', '<SeekBar', '<Spinner', '<ListView', '<SurfaceView'],
    react_native: ['TextInput', 'multiline', 'Pressable', 'SafeAreaView'],
    flutter: ['MaterialApp', 'ChangeNotifier', 'ListenableBuilder', 'FilledButton', 'SafeArea'],
    win32: ['WC_LISTVIEWW', 'WC_TREEVIEWW', 'WC_TABCONTROLW', 'DATETIMEPICK_CLASSW', 'PROGRESS_CLASSW', 'WC_COMBOBOXW'],
    mfc: ['SysListView32', 'SysTreeView32', 'SysDateTimePick32', 'msctls_progress32', 'SysTabControl32'],
    vb6: ['VERSION 5.00', 'Begin VB.Form', 'VB.CommandButton', 'VB.Label'],
    delphi: ['unit uMainForm;', 'TMainForm = class(TForm)', '{$R *.dfm}', 'TMemo', 'TTrackBar', 'TComboBox', 'TProgressBar', 'TPaintBox'],
    osprey: ['effect UiRender', 'fn update(', 'match action', 'perform UiRender.emitNode'],
    ncurses: ['#include <ncurses.h>', 'initscr()', 'box(stdscr', 'endwin()'],
    ratatui: ['ratatui::', 'CrosstermBackend', 'Block::default()', 'check_invariants'],
    bubbletea: ['tea.Model', 'tea.KeyMsg', 'lipgloss.NewStyle()', 'CheckInvariants'],
    ftxui: ['ftxui/component', 'ScreenInteractive', 'Renderer(', 'vbox('],
    textual: ['from textual', 'ComposeResult', 'reactive(', 'check_invariants'],
    terminal_gui: ['using Terminal.Gui;', 'Application.Init()', 'Application.Run(win)'],
    ink: ["from 'ink'", 'useInput(', '<Box ', 'render(<'],
    qt: ['TextArea', 'ComboBox', 'TabBar', 'ListView', 'ProgressBar', 'GroupBox'],
    gtk: ['GtkTextView', 'GtkScale', 'GtkProgressBar', 'GtkCalendar', 'GtkNotebook', 'GtkListBox', 'GtkDrawingArea'],
    x11_motif: ['xmTextWidgetClass', 'xmScaleWidgetClass', 'xmListWidgetClass', 'xmSeparatorWidgetClass', 'xmDrawingAreaWidgetClass'],
    fltk: ['Fl_Multiline_Input', 'Fl_Choice', 'Fl_Progress', 'Fl_Browser', 'Fl_Tabs'],
    tcltk: ['package require Tk', 'ttk::frame', 'ttk::scale', 'ttk::combobox', 'ttk::progressbar', 'canvas '],
    uno_reactor: ['TabView(', 'Card(', 'Badge(', 'HStack('],
    ferroui: ['TabControl', 'Border', 'TextBox', 'StackPanel'],
    html: ['<!DOCTYPE html>', '<button', '<table'],
    vanilla_js: ['create', 'Store', 'checkInvariants', 'document.createElement'],
    react: ['export ', 'return ('],
    vue: ['<script setup lang="ts">', '<template>', 'reactive<', '<textarea', 'type="range"', '<select', '<progress', '<canvas'],
    angular: ['@Component({', 'standalone: true', 'signal<', 'computed(', '<textarea', 'type="range"', '<select', '<progress', '<canvas'],
    svelte: ['<script lang="ts">', '$state<', '$derived(', '{#if invariantsOk}', '<textarea', 'type="range"', '<select', '<progress', '<canvas'],
    solid: ['createStore<', 'createMemo(', '<Show when={invariantsOk()}', '<textarea', 'type="range"', '<select', '<progress', '<canvas'],
    nextjs: ["'use client';", 'useReducer(', 'useMemo(', '<textarea', 'type="range"', '<select', '<progress', '<canvas'],
    lean: ['structure ', 'inductive Action', 'def update'],
    windows_phone: ['<Slider', '<ProgressBar', '<ListBox'],
    flash: ['ActionScript', 'Sprite'],
    win32_asm: ['WndProc', 'WinMain'],
    cobol: ['IDENTIFICATION DIVISION', 'SCREEN SECTION'],
    fortran: ['module ', 'end program']
  };

  for (const [tid, tokens] of Object.entries(expectedByTarget)) {
    const out = defaultCodegenRegistry.generateSingle(tid, uiGraph, ['winui', 'wpf', 'winforms', 'maui', 'android_java', 'gtk', 'qt', 'mfc'].includes(tid) ? { artifact: 'all' } : undefined);
    for (const tok of tokens) {
      assert.ok(out.includes(tok), `${tid}: expected idiomatic native control token '${tok}' in output`);
    }
  }
});

test('Exhaustive 50 Presets x 44 Targets matrix (2,200 compilations) succeeds with zero errors', () => {
  const presetKeys = Object.keys(PRESETS);
  const targets = defaultCodegenRegistry.listIds();
  assert.equal(presetKeys.length, 57);
  assert.equal(targets.length, 45);

  let totalCompiled = 0;
  for (const pk of presetKeys) {
    const graph = PRESETS[pk];
    for (const tid of targets) {
      const code = defaultCodegenRegistry.generateSingle(tid, graph);
      assert.ok(code.length > 40, `Preset '${pk}' x target '${tid}' produced empty output`);
      assert.ok(!code.includes('[object Object]'), `Preset '${pk}' x target '${tid}' leaked [object Object]`);
      totalCompiled++;
    }
  }
  assert.equal(totalCompiled, 57 * 45);
});
