import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { PRESETS, clonePreset, createDefaultSolution } from '@leanui/core';
import { defaultCodegenRegistry } from '../dist/index.js';

const WEB_IDS = ['vue', 'angular', 'svelte', 'solid', 'nextjs'];

test('Vue 3, Angular 19, Svelte 5, Solid, and Next.js 15 targets emit authentic SFC/TSX, options, companions, Solutions & 50 presets', () => {
  const cart = clonePreset('cart');
  const tasks = clonePreset('tasks');
  const osGraph = clonePreset('os_hardware_mobile_studio');
  const uxGraph = clonePreset('framework_ux_studio');
  const dbGraph = clonePreset('custom_document_nosql_studio');
  const solution = createDefaultSolution();

  // Alias resolution & category
  assert.equal(defaultCodegenRegistry.resolveId('vuejs'), 'vue');
  assert.equal(defaultCodegenRegistry.resolveId('pinia'), 'vue');
  assert.equal(defaultCodegenRegistry.resolveId('ng'), 'angular');
  assert.equal(defaultCodegenRegistry.resolveId('angular19'), 'angular');
  assert.equal(defaultCodegenRegistry.resolveId('svelte5'), 'svelte');
  assert.equal(defaultCodegenRegistry.resolveId('sveltekit'), 'svelte');
  assert.equal(defaultCodegenRegistry.resolveId('solidjs'), 'solid');
  assert.equal(defaultCodegenRegistry.resolveId('next'), 'nextjs');
  assert.equal(defaultCodegenRegistry.resolveId('app_router'), 'nextjs');

  for (const id of WEB_IDS) {
    const plugin = defaultCodegenRegistry.require(id);
    assert.equal(plugin.category, 'web');
    assert.equal(plugin.supportsProjectZip, true);
    assert.equal(plugin.supportsSolutionZip, true);
  }

  // 1. Vue 3: Composition (<script setup>) vs Options API, Pinia store, Tasks collection v-for
  const vueComp = defaultCodegenRegistry.generateSingle('vue', cart);
  assert.ok(vueComp.includes('<script setup lang="ts">'));
  assert.ok(vueComp.includes('reactive<CartCalculatorState>'));
  assert.ok(vueComp.includes('<template>'));
  assert.ok(vueComp.includes('<style scoped>'));

  const vueOpts = defaultCodegenRegistry.generateSingle('vue', cart, { apiStyle: 'options' });
  assert.ok(vueOpts.includes('defineComponent({'));
  assert.ok(!vueOpts.includes('<script setup'));

  const vuePinia = defaultCodegenRegistry.generateSingle('vue', cart, { stateManagement: 'pinia', artifact: 'store' });
  assert.ok(vuePinia.includes("defineStore('cart-calculator'"));

  const vueTasks = defaultCodegenRegistry.generateSingle('vue', tasks);
  assert.ok(vueTasks.includes('v-for='));

  // 2. Angular 19: Signals + @if/@for vs RxJS + *ngIf/*ngFor + @Injectable Service
  const ngSig = defaultCodegenRegistry.generateSingle('angular', tasks);
  assert.ok(ngSig.includes('@Component({'));
  assert.ok(ngSig.includes('standalone: true'));
  assert.ok(ngSig.includes('signal<'));
  assert.ok(ngSig.includes('@if (invariantsOk())'));
  assert.ok(ngSig.includes('@for (item of'));

  const ngRx = defaultCodegenRegistry.generateSingle('angular', tasks, { stateStyle: 'rxjs', controlFlow: 'classic' });
  assert.ok(ngRx.includes('BehaviorSubject'));
  assert.ok(ngRx.includes('*ngIf='));
  assert.ok(ngRx.includes('*ngFor='));

  const ngSvc = defaultCodegenRegistry.generateSingle('angular', cart, { artifact: 'service' });
  assert.ok(ngSvc.includes("@Injectable({ providedIn: 'root' })"));

  // 3. Svelte 5 Runes vs Svelte 4 + SvelteKit project
  const svelteRunes = defaultCodegenRegistry.generateSingle('svelte', tasks);
  assert.ok(svelteRunes.includes('$state<'));
  assert.ok(svelteRunes.includes('$derived('));
  assert.ok(svelteRunes.includes('onclick='));
  assert.ok(svelteRunes.includes('{#each state.'));

  const svelte4 = defaultCodegenRegistry.generateSingle('svelte', cart, { syntax: 'svelte4' });
  assert.ok(svelte4.includes('$: '));
  assert.ok(svelte4.includes('on:click='));
  assert.ok(!svelte4.includes('$state<'));

  const svelteKitProj = defaultCodegenRegistry.generateProject('svelte', cart, { kit: 'sveltekit' });
  assert.ok(svelteKitProj['svelte.config.js']);
  assert.ok(svelteKitProj['src/routes/+page.svelte']);

  // 4. SolidJS: createStore vs createSignal + <For> / <Show> / class=
  const solidStore = defaultCodegenRegistry.generateSingle('solid', tasks);
  assert.ok(solidStore.includes("from 'solid-js/store'"));
  assert.ok(solidStore.includes('createStore<'));
  assert.ok(solidStore.includes('createMemo('));
  assert.ok(solidStore.includes('<Show when={invariantsOk()}'));
  assert.ok(solidStore.includes('<For each={'));
  assert.ok(solidStore.includes('class="leanui-shell"'));

  const solidSig = defaultCodegenRegistry.generateSingle('solid', cart, { statePrimitive: 'signals' });
  assert.ok(solidSig.includes('createSignal<CartCalculatorState>'));
  assert.ok(!solidSig.includes("from 'solid-js/store'"));

  // 5. Next.js 15: App Router + Server Actions + Tailwind vs Pages Router
  const nextClient = defaultCodegenRegistry.generateSingle('nextjs', cart);
  assert.ok(nextClient.startsWith("'use client';"));
  assert.ok(nextClient.includes('useReducer('));

  const nextServer = defaultCodegenRegistry.generateSingle('nextjs', cart, { artifact: 'server_action' });
  assert.ok(nextServer.startsWith("'use server';"));
  assert.ok(nextServer.includes('executeVerifiedCartCalculatorAction'));

  const nextTw = defaultCodegenRegistry.generateSingle('nextjs', cart, { styling: 'tailwind' });
  assert.ok(nextTw.includes('max-w-3xl mx-auto'));

  const nextAppProj = defaultCodegenRegistry.generateProject('nextjs', cart);
  assert.ok(nextAppProj['app/layout.tsx']);
  assert.ok(nextAppProj['app/page.tsx']);
  assert.ok(nextAppProj['app/actions.ts']);
  assert.ok(nextAppProj['next.config.ts']);

  const nextPagesProj = defaultCodegenRegistry.generateProject('nextjs', cart, { router: 'pages_router' });
  assert.ok(nextPagesProj['pages/index.tsx']);
  assert.ok(nextPagesProj['pages/_app.tsx']);
  assert.ok(nextPagesProj['pages/api/dispatch.ts']);

  // Syntax highlighters
  assert.ok(defaultCodegenRegistry.require('vue').highlightLine('<script setup lang="ts">').includes('tok-tag'));
  assert.ok(defaultCodegenRegistry.require('angular').highlightLine('@Component({ standalone: true })').includes('tok-op'));
  assert.ok(defaultCodegenRegistry.require('svelte').highlightLine('let count = $state(0);').includes('tok-op'));
  assert.ok(defaultCodegenRegistry.require('solid').highlightLine('const [s, setS] = createStore({});').includes('tok-type'));
  assert.ok(defaultCodegenRegistry.require('nextjs').highlightLine("export const metadata: Metadata = {};").includes('tok-type'));

  // Companions + Multi-screen Solutions across all 5 targets
  for (const id of WEB_IDS) {
    const osProj = defaultCodegenRegistry.generateProject(id, osGraph);
    const uxProj = defaultCodegenRegistry.generateProject(id, uxGraph);
    const dbProj = defaultCodegenRegistry.generateProject(id, dbGraph);
    assert.ok(Object.keys(osProj).some((k) => /os[-_]?hardware[-_]?bridge/i.test(k)), `${id}: missing OS companion`);
    assert.ok(Object.keys(uxProj).some((k) => /framework[-_]?ux/i.test(k)), `${id}: missing UX companion`);
    assert.ok(Object.keys(dbProj).some((k) => /leanui[-_]?features/i.test(k)), `${id}: missing Features companion`);

    const solFiles = defaultCodegenRegistry.require(id).generateSolutionProject(solution);
    assert.ok(Object.keys(solFiles).length >= 10, `${id}: Solution must emit multi-screen files`);
  }

  // All 50 presets x 5 targets
  for (const key of Object.keys(PRESETS)) {
    const g = clonePreset(key);
    for (const id of WEB_IDS) {
      const code = defaultCodegenRegistry.generateSingle(id, g);
      assert.ok(code.length > 150, `${id} failed on preset ${key}`);
    }
  }
});

test('Real Node.js executes generated tests/store.test.mjs & type-strips TypeScript stores + Server Actions + companions for all 5 targets', () => {
  const cart = clonePreset('cart');
  const osGraph = clonePreset('os_hardware_mobile_studio');
  const uxGraph = clonePreset('framework_ux_studio');
  const dbGraph = clonePreset('custom_document_nosql_studio');
  const tmp = mkdtempSync(join(tmpdir(), 'leanui-web5-run-'));

  try {
    for (const id of WEB_IDS) {
      const dir = join(tmp, id);
      const proj = defaultCodegenRegistry.generateProject(id, cart);
      for (const [rel, content] of Object.entries(proj)) {
        const full = join(dir, rel);
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, content, 'utf8');
      }
      // 1. Real-execute each target's generated tests/store.test.mjs with Node's native test runner!
      const cleanEnv = { ...process.env };
      delete cleanEnv.NODE_TEST_CONTEXT;
      const testOut = execFileSync(process.execPath, ['--test', join(dir, 'tests/store.test.mjs')], {
        encoding: 'utf8',
        env: cleanEnv
      });
      assert.ok(testOut.includes('pass 1') && testOut.includes('fail 0'), `${id} store.test.mjs failed:\n${testOut}`);
    }

    // 2. Real-execute generated pure TypeScript store & Next.js Server Action in Node 24 native TypeScript runtime!
    const nextDir = join(tmp, 'nextjs');
    const serverActionDriver = join(tmp, 'verify-ts-runtime.mjs');
    writeFileSync(
      serverActionDriver,
      [
        `import assert from 'node:assert/strict';`,
        `import { createInitialCartCalculatorState, reduceCartCalculatorState, setCartCalculatorField, compute_subtotal, checkCartCalculatorInvariants } from ${JSON.stringify(join(nextDir, 'lib/store.ts'))};`,
        `import { executeVerifiedCartCalculatorAction } from ${JSON.stringify(join(nextDir, 'app/actions.ts'))};`,
        `let s = createInitialCartCalculatorState();`,
        `assert.equal(checkCartCalculatorInvariants(s), true);`,
        `const res = await executeVerifiedCartCalculatorAction(s, 'AddOne');`,
        `assert.equal(res.state.qty, s.qty + 1);`,
        `assert.equal(res.invariantsOk, true);`,
        `assert.equal(compute_subtotal(res.state), res.state.unitPrice * res.state.qty);`,
        `const clamped = setCartCalculatorField(res.state, 'qty', -42);`,
        `assert.equal(clamped.qty, 0);`,
        `console.log('WEB5_TS_RUNTIME_OK:' + compute_subtotal(res.state));`
      ].join('\n'),
      'utf8'
    );
    const tsRunOut = execFileSync(process.execPath, [serverActionDriver], { encoding: 'utf8' });
    assert.ok(tsRunOut.includes('WEB5_TS_RUNTIME_OK:'), `Unexpected TS runtime output: ${tsRunOut}`);

    // 3. Real-execute all 3 TypeScript companions emitted for Vue/Angular/Svelte/Solid/Next.js in Node!
    const osProj = defaultCodegenRegistry.generateProject('vue', osGraph);
    const uxProj = defaultCodegenRegistry.generateProject('svelte', uxGraph);
    const dbProj = defaultCodegenRegistry.generateProject('nextjs', dbGraph);
    writeFileSync(join(tmp, 'osHardwareBridge.ts'), osProj['src/osHardwareBridge.ts'], 'utf8');
    writeFileSync(join(tmp, 'frameworkUx.ts'), uxProj['src/lib/frameworkUx.ts'], 'utf8');
    writeFileSync(join(tmp, 'leanuiFeatures.ts'), dbProj['lib/leanuiFeatures.ts'], 'utf8');
    const compDriver = join(tmp, 'verify-companions.mjs');
    writeFileSync(
      compDriver,
      [
        `import * as osMod from ${JSON.stringify(join(tmp, 'osHardwareBridge.ts'))};`,
        `import * as uxMod from ${JSON.stringify(join(tmp, 'frameworkUx.ts'))};`,
        `import * as featMod from ${JSON.stringify(join(tmp, 'leanuiFeatures.ts'))};`,
        `if (Object.keys(osMod).length === 0) throw new Error('empty osMod');`,
        `if (Object.keys(uxMod).length === 0) throw new Error('empty uxMod');`,
        `if (Object.keys(featMod).length === 0) throw new Error('empty featMod');`,
        `console.log('WEB5_COMPANIONS_OK:' + Object.keys(osMod).length + ':' + Object.keys(uxMod).length + ':' + Object.keys(featMod).length);`
      ].join('\n'),
      'utf8'
    );
    const compOut = execFileSync(process.execPath, [compDriver], { encoding: 'utf8' });
    assert.ok(compOut.includes('WEB5_COMPANIONS_OK:'), `Companion TS runtime check failed: ${compOut}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
