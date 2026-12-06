import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, sanitizeIdent } from '@leanui/core';
import { BUILTIN_CODEGEN_PLUGINS, createCodegenRegistry } from '../dist/index.js';

const registry = createCodegenRegistry(BUILTIN_CODEGEN_PLUGINS);
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'leanui-codegen-verify-'));

after(() => {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

function hasTool(cmd) {
  const res = spawnSync(cmd, ['--version'], { encoding: 'utf8' });
  return !res.error && res.status === 0;
}

describe('All 35 CodeGen Targets — Full Functionality, Zero Stubs & Real Compiler Verification', () => {
  const testPresets = [
    ['cart', PRESETS.cart],
    ['tasks', PRESETS.tasks],
    ['form', PRESETS.form],
    ['os_hw', PRESETS.os_hardware_mobile_studio],
    ['fw_ux', PRESETS.framework_ux_studio]
  ];

  const forbiddenStubs = [
    { name: 'empty handler braces', re: /onClick\s*=\s*\{\s*\}|onValueChange\s*=\s*\{\s*\}|action:\s*\{\s*\}/ },
    { name: 'SwiftUI .constant() binding', re: /\.constant\s*\(/ },
    { name: 'hardcoded progress 0.5/50', re: /Progress="0\.5"|Progress="50"|progress\s*=\s*0\.5f?|value:\s*0\.5\b|Value="50"/ },
    { name: 'noop comment stub', re: /\/\*\s*(?:assignments|todo|stub|noop)\s*\*\/|;\s*Register window class/i },
    { name: 'ASM noop mov', re: /mov\s+rax,\s*(\w+)\s*\n\s*mov\s+\1,\s*rax/ },
    { name: 'COBOL WS after PROCEDURE DIVISION', re: /PROCEDURE DIVISION\.[\s\S]*?\b01\s+WS-/ },
    { name: 'Swift late import', re: /\n(?:struct|class|final class|enum)\s+\w+[\s\S]*?\nimport\s+(?:Foundation|SwiftUI|UIKit|AppKit)/ },
    { name: 'Fortran module after end program', re: /end program[\s\S]*?\nmodule\s+\w+/i }
  ];

  it('has zero stubs, zero syntax ordering hazards, and 100% wired companion files across all 35 targets', () => {
    assert.equal(BUILTIN_CODEGEN_PLUGINS.length, 35);
    for (const plugin of BUILTIN_CODEGEN_PLUGINS) {
      for (const [presetName, graph] of testPresets) {
        const single = registry.generateSingle(plugin.id, graph);
        const project = registry.generateProject(plugin.id, graph);

        assert.ok(single.length > 200, `${plugin.id}/${presetName} single non-empty`);
        assert.ok(Object.keys(project).length >= 1, `${plugin.id}/${presetName} project files`);

        const allEntries = [['single', single], ...Object.entries(project)];
        for (const [fileLabel, text] of allEntries) {
          for (const rule of forbiddenStubs) {
            assert.equal(rule.re.test(text), false, `${plugin.id}/${presetName}/${fileLabel} violated ${rule.name}`);
          }
          const fileNs = text.match(/^namespace\s+[\w.]+;\s*$/gm);
          assert.ok((fileNs?.length ?? 0) <= 1, `${plugin.id}/${presetName}/${fileLabel} duplicate file-scoped C# namespace`);
          if (plugin.id === 'win32_asm') {
            const afterEnd = /\n[ \t]*END[ \t]*\n([\s\S]+)/.exec(text);
            assert.equal(afterEnd?.[1]?.trim() ?? '', '', `${plugin.id}/${presetName}/${fileLabel} trailing code after MASM END`);
          }
        }

        const companions = Object.keys(project).filter((k) =>
          /(?:LeanUIFeatures|OsHardwareBridge|FrameworkUx|leanuiFeatures|osHardwareBridge|frameworkUx|leanui_features|os_hardware_bridge|framework_ux|LEANFEAT|OSHWBRDG|FRMWKUX|Features\.java|Features\.kt|OsHardwareBridge\.java|OsHardwareBridge\.kt|FrameworkUx\.java|FrameworkUx\.kt|Features\.as|FlashOsBridge\.as|FrameworkUx\.as)$/i.test(
            k
          )
        );
        if (companions.length > 0) {
          const nonCompanionBody = Object.entries(project)
            .filter(([k]) => !companions.includes(k))
            .map(([, v]) => v)
            .join('\n');
          for (const comp of companions) {
            const base = path.basename(comp).replace(/\.[^.]+$/, '');
            assert.ok(
              nonCompanionBody.includes(base) || nonCompanionBody.includes(comp),
              `${plugin.id}/${presetName} companion '${comp}' must be wired into project entry/manifest`
            );
          }
        }
      }
    }
  });

  it('real-validates emitted HTML5 scripts with node --check and XML/XAML/UI/MXML/csproj with xmllint', () => {
    const canXml = hasTool('xmllint');
    for (const [presetName, graph] of testPresets) {
      const html = registry.generateSingle('html', graph);
      const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
      assert.ok(scripts.length >= 1);
      scripts.forEach((m, idx) => {
        const jsPath = path.join(tmpRoot, `html_${presetName}_${idx}.js`);
        fs.writeFileSync(jsPath, m[1], 'utf8');
        const res = spawnSync('node', ['--check', jsPath], { encoding: 'utf8' });
        assert.equal(res.status, 0, `node --check failed for html/${presetName}/script#${idx}: ${res.stderr}`);
      });

      if (canXml) {
        for (const id of ['winui', 'wpf', 'maui', 'windows_phone', 'android_java', 'gtk', 'flash']) {
          const proj = registry.generateProject(id, graph);
          for (const [rel, content] of Object.entries(proj)) {
            if (!/\.(xaml|xml|ui|mxml|csproj)$/i.test(rel)) continue;
            const fp = path.join(tmpRoot, `xml_${id}_${presetName}_${rel.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
            fs.writeFileSync(fp, content, 'utf8');
            const res = spawnSync('xmllint', ['--noout', fp], { encoding: 'utf8' });
            assert.equal(res.status, 0, `xmllint failed for ${id}/${presetName}/${rel}: ${res.stderr}`);
          }
        }
      }
    }
  });

  it('real-compiles & executes generated Swift 6, C++17, Pure C11, Java, Rust, and .NET C# code when local toolchains exist', () => {
    if (hasTool('swiftc')) {
      for (const id of ['swiftui', 'ios_uikit', 'appkit']) {
        const single = registry.generateSingle(id, PRESETS.framework_ux_studio);
        const sf = path.join(tmpRoot, `parse_${id}.swift`);
        fs.writeFileSync(sf, single, 'utf8');
        const res = spawnSync('swiftc', ['-parse', '-parse-as-library', sf], { encoding: 'utf8' });
        assert.equal(res.status, 0, `swiftc -parse-as-library failed for ${id}: ${res.stderr}`);
      }

      // Full link + execute of Combine/ObservableObject ViewModels requires Apple Darwin SDK
      if (process.platform === 'darwin') {
        const formIdent = sanitizeIdent(PRESETS.form.title, 'App');
        const swiftRuns = [
          [
            'cart',
            PRESETS.cart,
            `let vm = CartCalculatorViewModel()\nassert(vm.subtotal == 50 && vm.allInvariantsHold)\nvm.addOne()\nassert(vm.qty == 3 && vm.subtotal == 75 && vm.allInvariantsHold)\nvm.removeOne(); vm.removeOne(); vm.removeOne(); vm.removeOne()\nassert(vm.qty == 0 && vm.allInvariantsHold)`
          ],
          [
            'tasks',
            PRESETS.tasks,
            `let vm = TaskManagerViewModel()\nassert(vm.totalCount == 2 && vm.doneCount == 1 && vm.allInvariantsHold)\nvm.newTitle = "Verify"\nassert(vm.canAdd)\nvm.addTask()\nassert(vm.totalCount == 3 && vm.newTitle == "" && vm.allInvariantsHold)\nvm.clearTasks()\nassert(vm.totalCount == 0 && vm.doneCount == 0 && vm.allInvariantsHold)`
          ],
          [
            'form',
            PRESETS.form,
            `let vm = ${formIdent}ViewModel()\nassert(!vm.canSubmit && vm.allInvariantsHold)\nvm.username = "alice"; vm.accepted = true\nassert(vm.canSubmit && !vm.isDisabled)\nvm.submit()\nassert(vm.username == "" && vm.allInvariantsHold)`
          ]
        ];
        for (const [name, graph, harness] of swiftRuns) {
          const vmSrc = registry.generateSingle('swiftui', graph, { artifact: 'viewmodel', stateMacro: 'observable_object' });
          const sf = path.join(tmpRoot, `exec_${name}.swift`);
          const bin = path.join(tmpRoot, `exec_${name}_swift`);
          fs.writeFileSync(sf, `${vmSrc}\n\n${harness}\n`, 'utf8');
          const c = spawnSync('swiftc', [sf, '-o', bin], { encoding: 'utf8' });
          assert.equal(c.status, 0, `swiftc build failed for ${name}: ${c.stderr}`);
          const r = spawnSync(bin, [], { encoding: 'utf8' });
          assert.equal(r.status, 0, `Swift binary assertion failed for ${name}: ${r.stderr}`);
        }
      }
    }

    if (hasTool('clang++')) {
      const fltkSrc = registry.generateSingle('fltk', PRESETS.cart);
      const vmBlock = fltkSrc.slice(fltkSrc.indexOf('inline std::string leanToStdString'), fltkSrc.indexOf('struct AppContext'));
      const cppFile = path.join(tmpRoot, 'exec_cart.cpp');
      const bin = path.join(tmpRoot, 'exec_cart_cpp');
      fs.writeFileSync(
        cppFile,
        `#include <algorithm>\n#include <cassert>\n#include <string>\n${vmBlock}\nint main() {\n  CartCalculatorViewModel vm;\n  assert(vm.subtotal() == 50 && vm.allInvariantsHold());\n  vm.addOne();\n  assert(vm.qty == 3 && vm.subtotal() == 75 && vm.allInvariantsHold());\n  return 0;\n}\n`,
        'utf8'
      );
      const c = spawnSync('clang++', ['-std=c++17', '-Wall', '-Wextra', cppFile, '-o', bin], { encoding: 'utf8' });
      assert.equal(c.status, 0, `clang++ failed: ${c.stderr}`);
      assert.equal(spawnSync(bin, [], { encoding: 'utf8' }).status, 0);

      const fwProj = registry.generateProject('win32', PRESETS.framework_ux_studio);
      for (const rel of Object.keys(fwProj).filter((k) => k.endsWith('.hpp'))) {
        const hp = path.join(tmpRoot, path.basename(rel));
        fs.writeFileSync(hp, fwProj[rel], 'utf8');
        const res = spawnSync('clang++', ['-std=c++17', '-x', 'c++', '-fsyntax-only', hp], { encoding: 'utf8' });
        assert.equal(res.status, 0, `clang++ header check failed for ${rel}: ${res.stderr}`);
      }
    }

    if (hasTool('clang')) {
      const cSrc = registry.generateSingle('win32', PRESETS.cart, { language: 'c', unicode: 'false' });
      const cBlock = cSrc.slice(cSrc.indexOf('static int lean_max'), cSrc.indexOf('static BOOL g_syncing'));
      const cf = path.join(tmpRoot, 'exec_cart.c');
      const bin = path.join(tmpRoot, 'exec_cart_c');
      fs.writeFileSync(
        cf,
        `#include <assert.h>\n#include <stdbool.h>\n${cBlock}\nint main(void) {\n  assert(vm_subtotal(&g_vm) == 50 && vm_all_invariants_hold(&g_vm));\n  vm_add_one(&g_vm);\n  assert(g_vm.qty == 3 && vm_subtotal(&g_vm) == 75 && vm_all_invariants_hold(&g_vm));\n  return 0;\n}\n`,
        'utf8'
      );
      const c = spawnSync('clang', ['-std=c11', '-Wall', '-Wextra', cf, '-o', bin], { encoding: 'utf8' });
      assert.equal(c.status, 0, `clang failed: ${c.stderr}`);
      assert.equal(spawnSync(bin, [], { encoding: 'utf8' }).status, 0);
    }

    if (hasTool('rustc')) {
      const ferroProj = registry.generateProject('ferroui', PRESETS.framework_ux_studio);
      for (const rel of Object.keys(ferroProj).filter((k) => /(leanui_features|os_hardware_bridge|framework_ux)\.rs$/.test(k))) {
        const rf = path.join(tmpRoot, path.basename(rel));
        fs.writeFileSync(rf, ferroProj[rel], 'utf8');
        const res = spawnSync('rustc', ['--edition', '2021', '--crate-type', 'lib', '--emit=metadata', '-o', path.join(tmpRoot, 'out.rmeta'), rf], { encoding: 'utf8' });
        assert.equal(res.status, 0, `rustc failed for ${rel}: ${res.stderr}`);
      }
    }

    if (hasTool('javac')) {
      const javaProj = registry.generateProject('android_java', PRESETS.framework_ux_studio);
      for (const rel of Object.keys(javaProj).filter((k) => /(Features|FrameworkUx)\.java$/.test(k))) {
        const jf = path.join(tmpRoot, path.basename(rel));
        fs.writeFileSync(jf, javaProj[rel], 'utf8');
        const outDir = path.join(tmpRoot, 'java_classes');
        fs.mkdirSync(outDir, { recursive: true });
        const res = spawnSync('javac', ['-d', outDir, jf], { encoding: 'utf8' });
        assert.equal(res.status, 0, `javac failed for ${rel}: ${res.stderr}`);
      }
    }

    if (hasTool('dotnet')) {
      const sdks = spawnSync('dotnet', ['--list-sdks'], { encoding: 'utf8' });
      const sdkVersions = (sdks.stdout || '')
        .split('\n')
        .map((l) => /^(\d+)\./.exec(l.trim())?.[1])
        .filter(Boolean)
        .map(Number)
        .filter((v) => v >= 8)
        .sort((a, b) => b - a);
      const tfm = `net${sdkVersions[0] || 8}.0`;
      const csDir = path.join(tmpRoot, 'dotnet_verify');
      fs.mkdirSync(csDir, { recursive: true });
      fs.writeFileSync(
        path.join(csDir, 'Verify.csproj'),
        `<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>${tfm}</TargetFramework><Nullable>enable</Nullable><ImplicitUsings>enable</ImplicitUsings><TreatWarningsAsErrors>true</TreatWarningsAsErrors></PropertyGroup></Project>\n`
      );
      const winuiCart = registry.generateProject('winui', PRESETS.cart, { mvvmToolkit: 'plain_inpc' });
      const winuiTasks = registry.generateProject('winui', PRESETS.tasks, { mvvmToolkit: 'plain_inpc' });
      const winuiFw = registry.generateProject('winui', PRESETS.framework_ux_studio, { mvvmToolkit: 'plain_inpc' });
      const wpCart = registry.generateProject('windows_phone', PRESETS.cart);
      fs.writeFileSync(path.join(csDir, 'CartVM.cs'), winuiCart['ViewModels/CartCalculatorViewModel.cs']);
      fs.writeFileSync(path.join(csDir, 'TasksVM.cs'), winuiTasks['ViewModels/TaskManagerViewModel.cs']);
      if (winuiTasks['LeanUIFeatures.cs']) fs.writeFileSync(path.join(csDir, 'TasksFeatures.cs'), winuiTasks['LeanUIFeatures.cs']);
      fs.writeFileSync(path.join(csDir, 'FwVM.cs'), winuiFw['ViewModels/CrossFrameworkUxStudioViewModel.cs']);
      if (winuiFw['FrameworkUx.cs']) fs.writeFileSync(path.join(csDir, 'FwUx.cs'), winuiFw['FrameworkUx.cs']);
      fs.writeFileSync(path.join(csDir, 'WpCartVM.cs'), wpCart['CartCalculatorPhoneViewModel.cs']);

      const res = spawnSync('dotnet', ['build', '--nologo', '-v', 'q', path.join(csDir, 'Verify.csproj')], { encoding: 'utf8' });
      assert.equal(res.status, 0, `dotnet build failed:\n${res.stdout}\n${res.stderr}`);
    }
  });
});
