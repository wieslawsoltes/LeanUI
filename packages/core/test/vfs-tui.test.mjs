import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TUI_FRAMEWORK_CHROME,
  TUI_THEMES,
  VirtualFileSystem,
  applyVfsModuleEditToSolution,
  clonePreset,
  computeInitialStateMap,
  createDefaultSolution,
  mountSolutionIntoVfs,
  renderGraphToTuiBuffer,
  renderTuiBufferToAnsi,
  renderTuiBufferToHtml,
  triggerTuiWidgetInteraction
} from '../dist/index.js';

test('VirtualFileSystem supports full POSIX CRUD, tree, find, grep, copy, move & change listeners', () => {
  const vfs = new VirtualFileSystem();
  let changes = 0;
  const unsub = vfs.onChange(() => {
    changes += 1;
  });

  vfs.mkdir('/workspace/src/app');
  vfs.writeFile('/workspace/src/app/main.ts', 'export const answer = 42;\nexport const greeting = "hello leanui";\n');
  vfs.writeFile('/workspace/README.md', '# LeanUI VFS\nIsomorphic virtual file system.\n');

  assert.equal(vfs.exists('/workspace/src/app/main.ts'), true);
  assert.equal(vfs.stat('/workspace/src/app/main.ts')?.kind, 'file');
  assert.equal(vfs.stat('/workspace/src')?.kind, 'dir');

  const content = vfs.readFile('/workspace/src/app/main.ts');
  assert.match(content, /answer = 42/);

  vfs.copy('/workspace/src/app/main.ts', '/workspace/src/app/main.bak.ts');
  assert.equal(vfs.exists('/workspace/src/app/main.bak.ts'), true);

  vfs.move('/workspace/src/app/main.bak.ts', '/workspace/main.moved.ts');
  assert.equal(vfs.exists('/workspace/src/app/main.bak.ts'), false);
  assert.equal(vfs.exists('/workspace/main.moved.ts'), true);

  const found = vfs.find('/workspace', '.ts');
  assert.equal(found.length, 2);

  const matches = vfs.grep('hello leanui', '/workspace');
  assert.equal(matches.length, 2);
  assert.equal(matches[0].line, 2);

  const tree = vfs.formatTree('/workspace', '/', 4).join('\n');
  assert.match(tree, /README\.md/);
  assert.match(tree, /main\.ts/);

  vfs.delete('/workspace/main.moved.ts');
  assert.equal(vfs.exists('/workspace/main.moved.ts'), false);
  assert.ok(changes > 0);
  unsub();
});

test('mountSolutionIntoVfs projects solution & modules and syncs VFS edits back into live solution', () => {
  const sln = createDefaultSolution();
  const vfs = new VirtualFileSystem();
  mountSolutionIntoVfs(vfs, sln);

  assert.equal(vfs.exists('/workspace/solution.leanui-sln.json'), true);
  assert.equal(vfs.exists('/workspace/.leanui/workspace.json'), true);

  const allFiles = vfs.listAllFiles('/workspace');
  const modFile = allFiles.find((f) => f.path.endsWith('.leanui.json'));
  assert.ok(modFile, 'Expected at least one .leanui.json module file in VFS');

  const parsed = JSON.parse(vfs.readFile(modFile.path));
  parsed.title = 'Renamed From VFS';
  vfs.writeFile(modFile.path, JSON.stringify(parsed, null, 2), { cwd: '/', meta: modFile.meta });

  const updatedId = applyVfsModuleEditToSolution(vfs, sln, modFile.path);
  assert.ok(updatedId, 'Expected applyVfsModuleEditToSolution to return updated module ID');
  const mod = sln.projects.flatMap((p) => p.modules).find((m) => m.id === updatedId);
  assert.equal(mod?.graph.title, 'Renamed From VFS');
});

test('TUI Rendering Engine renders all 7 framework styles & 6 ANSI themes with interactive buttons', () => {
  const graph = clonePreset('counter');
  const rtState = computeInitialStateMap(graph);

  const frameworks = Object.keys(TUI_FRAMEWORK_CHROME);
  const themes = Object.keys(TUI_THEMES);
  assert.equal(frameworks.length, 7);
  assert.equal(themes.length, 6);

  for (const framework of frameworks) {
    for (const theme of themes) {
      const buf = renderGraphToTuiBuffer(graph, rtState, {
        cols: 72,
        rows: 18,
        framework,
        theme,
        showStatePane: true,
        showProofsPane: true,
        showStatusBar: true
      });
      assert.equal(buf.cols, 72);
      assert.equal(buf.rows, 18);
      assert.ok(buf.widgets.length >= 1, `Expected interactive widgets for ${framework}/${theme}`);

      const ansiText = renderTuiBufferToAnsi(buf);
      assert.ok(ansiText.includes('38;2;') && ansiText.includes('48;2;'), 'Expected 24-bit TrueColor ANSI fg/bg sequences');
      assert.ok(ansiText.includes('Count'), 'Expected counter UI text in ANSI output');

      const html = renderTuiBufferToHtml(buf);
      assert.ok(html.includes('tui-screen'), 'Expected .tui-screen wrapper in HTML output');
      assert.ok(html.includes('data-tui-widget="'), 'Expected clickable interactive widget spans in HTML');
    }
  }

  // Trigger interactive button widget inside TUI engine and confirm live state transition!
  const firstBuf = renderGraphToTuiBuffer(graph, rtState, {
    cols: 76,
    rows: 18,
    framework: 'ratatui',
    theme: 'dracula'
  });
  const incBtn = firstBuf.widgets.find((w) => w.kind === 'button' && /inc|\+/i.test(w.label));
  assert.ok(incBtn, 'Expected Increment button widget in Bounded Counter TUI');

  const res = triggerTuiWidgetInteraction(graph, rtState, incBtn);
  assert.ok(res, 'Expected triggerTuiWidgetInteraction to return a state transition');
  assert.equal(res.nextState.count, 1);

  const afterBuf = renderGraphToTuiBuffer(graph, res.nextState, {
    cols: 76,
    rows: 18,
    framework: 'ratatui',
    theme: 'dracula'
  });
  const plainAfter = renderTuiBufferToAnsi(afterBuf).replace(/\x1b\[[0-9;]*m/g, '');
  assert.match(plainAfter, /Count:\s*1|count\s*=\s*1/i);
});
