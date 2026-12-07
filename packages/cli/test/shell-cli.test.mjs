import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { VirtualFileSystem, createDefaultSolution } from '@leanui/core';
import {
  LeanUIShellEngine,
  completeShellInput,
  renderAnsiToHtml,
  stripAnsi
} from '../dist/shell.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_ENTRY = path.resolve(__dirname, '../dist/index.js');

function createTestShell() {
  let solution = createDefaultSolution();
  const vfs = new VirtualFileSystem();
  const previewCalls = [];

  const engine = new LeanUIShellEngine(
    {
      runtimeKind: 'browser',
      getSolution: () => solution,
      setSolution: (next) => {
        solution = next;
      },
      getActiveModuleId: () => solution.activeModuleId || solution.projects[0]?.modules[0]?.id || null,
      openPreviewRenderer: (renderers) => {
        previewCalls.push(renderers);
      }
    },
    vfs
  );
  const session = engine.createSession();
  return { engine, session, vfs, previewCalls, getSolution: () => solution };
}

test('Isomorphic LeanUIShellEngine supports POSIX pipes, redirects, variables, and VFS commands', async () => {
  const { engine, session, vfs } = createTestShell();

  const r1 = await engine.execute('pwd && ls /workspace', session);
  assert.equal(r1.exitCode, 0);
  assert.match(stripAnsi(r1.stdout), /\/workspace/);
  assert.match(stripAnsi(r1.stdout), /solution\.leanui-sln\.json/);

  const r2 = await engine.execute('export FOO=LeanUI_44 && echo "Hello $FOO" > /workspace/note.txt && cat /workspace/note.txt', session);
  assert.equal(r2.exitCode, 0);
  assert.match(stripAnsi(r2.stdout), /Hello LeanUI_44/);
  assert.equal(vfs.exists('/workspace/note.txt'), true);

  const r3 = await engine.execute('tree /workspace -L 2 | grep solution', session);
  assert.equal(r3.exitCode, 0);
  assert.match(stripAnsi(r3.stdout), /solution\.leanui-sln\.json/);

  const { suggestions } = completeShellInput('bu', session.cwd, vfs);
  assert.ok(suggestions.includes('build'));

  const html = renderAnsiToHtml('\x1b[1m\x1b[32mOK\x1b[0m');
  assert.match(html, /font-weight:700/);
  assert.match(html, /OK/);
});

test('Isomorphic LeanUIShellEngine executes full IDE/CLI commands (doctor, build, pkg, verify, sim, debug, git, tui, preview)', async () => {
  const { engine, session, vfs, previewCalls, getSolution } = createTestShell();

  const doc = await engine.execute('doctor', session);
  assert.equal(doc.exitCode, 0);
  assert.match(stripAnsi(doc.stdout), /Workspace Doctor/);

  const targets = await engine.execute('targets --filter react', session);
  assert.equal(targets.exitCode, 0);
  assert.match(stripAnsi(targets.stdout), /react/i);

  // Build browser targets (html, react, vue) into /workspace/dist/
  const bld = await engine.execute('build --target html,react,vue', session);
  assert.equal(bld.exitCode, 0);
  assert.match(stripAnsi(bld.stdout), /Built /);
  assert.ok(vfs.listAllFiles('/workspace/dist/html').length >= 1);
  assert.ok(vfs.listAllFiles('/workspace/dist/react').length >= 1);
  assert.ok(vfs.listAllFiles('/workspace/dist/vue').length >= 1);

  // Package init & pack ZIP archive into /workspace/packages/
  const pInit = await engine.execute('pkg init --name my-counter', session);
  assert.equal(pInit.exitCode, 0);
  assert.equal(vfs.exists('/workspace/package.json'), true);

  const pPack = await engine.execute('pkg pack html', session);
  assert.equal(pPack.exitCode, 0);
  assert.ok(vfs.listAllFiles('/workspace/packages').some((f) => f.path.endsWith('.zip.manifest.json')));

  // Verify, prove, test
  const ver = await engine.execute('verify --solution', session);
  assert.equal(ver.exitCode, 0);
  const prv = await engine.execute('prove', session);
  assert.equal(prv.exitCode, 0);
  const tst = await engine.execute('test', session);
  assert.equal(tst.exitCode, 0);

  // Simulator & Debugger REPL
  const sim = await engine.execute('sim dispatch increment', session);
  assert.equal(sim.exitCode, 0);
  assert.match(stripAnsi(sim.stdout), /"count"\s*:\s*1/i);

  const dbg = await engine.execute('debug eval "count + 10"', session);
  assert.equal(dbg.exitCode, 0);
  assert.match(stripAnsi(dbg.stdout), /11/);

  // Git / VCS (branch, checkout, edit, commit, log)
  const gStat = await engine.execute('git status', session);
  assert.equal(gStat.exitCode, 0);
  const gBr = await engine.execute('git branch feat/tui && git checkout feat/tui', session);
  assert.equal(gBr.exitCode, 0);
  const firstNode = getSolution().projects[0].modules[0].graph.nodes[0];
  firstNode.label = 'Updated Counter Node';
  const gCommit = await engine.execute('git commit -m "update node label for tui"', session);
  assert.equal(gCommit.exitCode, 0);
  const gLog = await engine.execute('git log', session);
  assert.equal(gLog.exitCode, 0);
  assert.match(stripAnsi(gLog.stdout), /update node label for tui/);

  // TUI Rendering Engine inside CLI
  const tui = await engine.execute('tui run --target ratatui --theme dracula --cols 70 --rows 16', session);
  assert.equal(tui.exitCode, 0);
  assert.match(stripAnsi(tui.stdout), /Bounded Counter/i);

  // Multi-Preview dispatch
  const prev = await engine.execute('preview split web_live,tui_live', session);
  assert.equal(prev.exitCode, 0);
  assert.deepEqual(previewCalls[0], ['web_live', 'tui_live']);

  // Automated Testing CLI commands (targets, run, generate, graph)
  const tTargets = await engine.execute('test targets --filter tui', session);
  assert.equal(tTargets.exitCode, 0);
  assert.match(stripAnsi(tTargets.stdout), /ratatui/);

  const tGen = await engine.execute('test generate --target react,flutter,ratatui', session);
  assert.equal(tGen.exitCode, 0);
  assert.ok(vfs.listAllFiles('/workspace/tests/react').length >= 5);
  assert.ok(vfs.listAllFiles('/workspace/tests/flutter').length >= 5);
  assert.ok(vfs.listAllFiles('/workspace/tests/ratatui').length >= 5);

  const tGraph = await engine.execute('test graph', session);
  assert.equal(tGraph.exitCode, 0);
  assert.match(stripAnsi(tGraph.stdout), /Atomic Test Node Graph/);

  const tProve = await engine.execute('test prove', session);
  assert.equal(tProve.exitCode, 0);
  assert.match(stripAnsi(tProve.stdout), /Lean 4 Test Proof Verification/);
  assert.ok(vfs.listAllFiles('/workspace/tests/proofs').length >= 1);

  const tE2eSel = await engine.execute('test e2e --driver selenium --lang python', session);
  assert.equal(tE2eSel.exitCode, 0);
  assert.ok(vfs.listAllFiles('/workspace/tests/e2e-selenium-python').length >= 5);

  const tE2eAll = await engine.execute('test e2e --driver all', session);
  assert.equal(tE2eAll.exitCode, 0);
  assert.ok(vfs.listAllFiles('/workspace/tests/e2e-appium-ts').length >= 5);
  assert.ok(vfs.listAllFiles('/workspace/tests/e2e-playwright-ts').length >= 5);
  assert.ok(vfs.listAllFiles('/workspace/tests/e2e-cypress-ts').length >= 5);

  const tSamples = await engine.execute('test samples --filter appium', session);
  assert.equal(tSamples.exitCode, 0);
  assert.match(stripAnsi(tSamples.stdout), /appium_mobile_banking_testing/);

  const tSampleRun = await engine.execute('test sample e2e_ecommerce_checkout_testing', session);
  assert.equal(tSampleRun.exitCode, 0);
  assert.match(stripAnsi(tSampleRun.stdout), /ALL PROVED/);

  // Raw LLVM IR CLI suite (emit, verify, opt, cfg, build)
  const lEmit = await engine.execute('llvm emit --triple native_auto --opt O2 --simd simd_4xi32', session);
  assert.equal(lEmit.exitCode, 0);
  assert.match(stripAnsi(lEmit.stdout), /Emitted raw LLVM IR/);

  const lVerify = await engine.execute('llvm verify', session);
  assert.equal(lVerify.exitCode, 0);
  assert.match(stripAnsi(lVerify.stdout), /LLVM IR Verified/);

  const lOpt = await engine.execute('llvm opt --passes verify,mem2reg,constprop,dce,simplifycfg', session);
  assert.equal(lOpt.exitCode, 0);
  assert.match(stripAnsi(lOpt.stdout), /LLVM IR Pass Pipeline/);

  const lCfg = await engine.execute('llvm cfg', session);
  assert.equal(lCfg.exitCode, 0);
  assert.match(stripAnsi(lCfg.stdout), /Control-Flow Graph/);

  const lBuild = await engine.execute('llvm build --triple wasm32-unknown-unknown --opt Oz', session);
  assert.equal(lBuild.exitCode, 0);
  assert.ok(vfs.listAllFiles('/workspace/build/llvm_ir').length >= 12);

  const lTv = await engine.execute('llvm tv', session);
  assert.equal(lTv.exitCode, 0);
  assert.match(stripAnsi(lTv.stdout), /Translation Validation PROVED/);

  const lCt = await engine.execute('llvm audit-ct', session);
  assert.equal(lCt.exitCode, 0);
  assert.match(stripAnsi(lCt.stdout), /Constant-Time Non-Interference VERIFIED/);

  const lWcet = await engine.execute('llvm wcet --max-stack 512 --max-wcet 4096', session);
  assert.equal(lWcet.exitCode, 0);
  assert.match(stripAnsi(lWcet.stdout), /WCET & Stack Budget VERIFIED/);

  // LeanUI Language (.lui) CLI suite (emit, check, format, prove, lsp-info)
  const luiEmit = await engine.execute('lang emit', session);
  assert.equal(luiEmit.exitCode, 0);
  assert.match(stripAnsi(luiEmit.stdout), /Emitted LeanUI Language/);

  const luiCheck = await engine.execute('lang check', session);
  assert.equal(luiCheck.exitCode, 0);
  assert.match(stripAnsi(luiCheck.stdout), /Parsed & Typechecked/);

  const luiProve = await engine.execute('lang prove', session);
  assert.equal(luiProve.exitCode, 0);
  assert.match(stripAnsi(luiProve.stdout), /CERTIFIED/);

  const luiLsp = await engine.execute('lang lsp-info', session);
  assert.equal(luiLsp.exitCode, 0);
  assert.match(stripAnsi(luiLsp.stdout), /LSP 3\.17 Inspection/);
});

test('Real Desktop CLI runs doctor, build, vfs tree, and tui run in Node.js terminal', () => {
  const outDoctor = execFileSync(process.execPath, [CLI_ENTRY, 'doctor'], { encoding: 'utf8' });
  assert.match(stripAnsi(outDoctor), /Workspace Doctor/);

  const outBuild = execFileSync(process.execPath, [CLI_ENTRY, 'build', '--target', 'html,vue'], { encoding: 'utf8' });
  assert.match(stripAnsi(outBuild), /Built /);

  const outTui = execFileSync(process.execPath, [CLI_ENTRY, 'tui', 'run', '--target', 'ncurses', '--cols', '68', '--rows', '15'], {
    encoding: 'utf8'
  });
  assert.match(stripAnsi(outTui), /Bounded Counter/i);
});
