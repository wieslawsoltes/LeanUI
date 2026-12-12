import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  NATIVE_TARGET_CATALOG,
  clonePreset,
  compileGraphToAllPlatforms,
  compileGraphToNativeBinary,
  readZipEntries
} from '../dist/index.js';

test('In-browser LLVM-like Native Compiler builds & CPU-emulates ALL 9 targets across Linux, Windows, macOS, Android & iOS', () => {
  const graph = clonePreset('counter');
  assert.equal(NATIVE_TARGET_CATALOG.length, 9);

  for (const desc of NATIVE_TARGET_CATALOG) {
    const art = compileGraphToNativeBinary(graph, desc.id, { optLevel: 'O2' });
    assert.ok(art.bytes instanceof Uint8Array && art.sizeBytes > 256, `${desc.id} should emit non-empty binary`);
    assert.equal(art.sha256.length, 64);
    assert.ok(art.llvmIrText.includes('@leanui_init'));
    assert.ok(art.llvmIrText.includes('@leanui_check_invariant'));
    assert.ok(art.disassembly.length >= 15, `${desc.id} should emit disassembly`);

    // Real in-browser CPU emulator must execute emitted machine code bytes and match SpecGraph bit-for-bit!
    assert.equal(art.emulation.ok, true, `${desc.id} emulation must succeed: ${art.emulation.summary}`);
    assert.equal(art.emulation.invariantHeld, true, `${desc.id} invariant must hold`);
    assert.equal(art.emulation.matchesSpecEvaluator, true, `${desc.id} must match SpecGraph evaluator`);
    assert.equal(art.emulation.stateBeforeStep.count, 0, `${desc.id} init count == 0`);
    assert.equal(art.emulation.stateAfterStep.count, 1, `${desc.id} Increment step count == 1`);
    assert.equal(art.emulation.stateAfterStep.maxLimit, 10, `${desc.id} maxLimit == 10`);
  }

  // Verify Android .apk ZIP structure & Dalvik DEX 035 magic + native .so libs
  const apk = compileGraphToNativeBinary(graph, 'android-apk', { optLevel: 'O3' });
  const apkEntries = readZipEntries(apk.bytes);
  const apkPaths = apkEntries.map((e) => e.path);
  assert.ok(apkPaths.includes('AndroidManifest.xml'));
  assert.ok(apkPaths.includes('classes.dex'));
  assert.ok(apkPaths.includes('META-INF/MANIFEST.MF'));
  assert.ok(apkPaths.some((p) => p.startsWith('lib/arm64-v8a/lib') && p.endsWith('.so')));
  assert.ok(apkPaths.some((p) => p.startsWith('lib/x86_64/lib') && p.endsWith('.so')));
  const dexEntry = apkEntries.find((e) => e.path === 'classes.dex');
  assert.equal(Buffer.from(dexEntry.data.subarray(0, 8)).toString('ascii'), 'dex\n035\0');

  // Verify iOS .ipa ZIP structure & embedded ARM64 Mach-O magic
  const ipa = compileGraphToNativeBinary(graph, 'ios-ipa', { optLevel: 'O2' });
  const ipaEntries = readZipEntries(ipa.bytes);
  const ipaPaths = ipaEntries.map((e) => e.path);
  assert.ok(ipaPaths.some((p) => p.endsWith('.app/Info.plist')));
  assert.ok(ipaPaths.some((p) => p.endsWith('.app/PkgInfo')));
  const iosBin = ipaEntries.find((e) => pIsIosBin(e.path));
  assert.ok(iosBin, 'iOS .ipa must contain ARM64 Mach-O binary');
  assert.equal(new DataView(iosBin.data.buffer, iosBin.data.byteOffset, 4).getUint32(0, true), 0xfeedfacf);

  // Verify 1-Click All-5-Platforms Matrix Build & Release ZIP
  const matrix = compileGraphToAllPlatforms(graph, { optLevel: 'O2' });
  assert.equal(matrix.allVerified, true);
  assert.equal(matrix.artifacts.length, 6);
  const releaseEntries = readZipEntries(matrix.releaseBundleZip);
  assert.ok(releaseEntries.some((e) => e.path === 'SHA256SUMS.txt'));
});

function pIsIosBin(p) {
  return p.startsWith('Payload/') && !p.endsWith('.plist') && !p.endsWith('PkgInfo') && !p.endsWith('.png');
}

test('Real OS binary inspection tools (file, otool, lipo) validate emitted ELF64, PE32+, Mach-O 64 & Universal Fat binaries', () => {
  if (process.platform !== 'darwin') return;
  const graph = clonePreset('counter');
  const tmp = mkdtempSync(join(tmpdir(), 'leanui-native-'));
  try {
    const linuxX64 = compileGraphToNativeBinary(graph, 'linux-x64');
    const linuxArm64 = compileGraphToNativeBinary(graph, 'linux-arm64');
    const winX64 = compileGraphToNativeBinary(graph, 'windows-x64');
    const macArm64 = compileGraphToNativeBinary(graph, 'macos-arm64');
    const macUniv = compileGraphToNativeBinary(graph, 'macos-universal');

    const pLinuxX64 = join(tmp, 'app-x64.elf');
    const pLinuxArm = join(tmp, 'app-arm64.elf');
    const pWinX64 = join(tmp, 'app.exe');
    const pMacArm = join(tmp, 'app-arm64.macho');
    const pMacUniv = join(tmp, 'app-univ.macho');

    writeFileSync(pLinuxX64, linuxX64.bytes);
    writeFileSync(pLinuxArm, linuxArm64.bytes);
    writeFileSync(pWinX64, winX64.bytes);
    writeFileSync(pMacArm, macArm64.bytes);
    writeFileSync(pMacUniv, macUniv.bytes);

    const fLinuxX64 = execFileSync('file', [pLinuxX64], { encoding: 'utf8' });
    assert.match(fLinuxX64, /ELF 64-bit LSB executable, x86-64/i, `Unexpected file output: ${fLinuxX64}`);

    const fLinuxArm = execFileSync('file', [pLinuxArm], { encoding: 'utf8' });
    assert.match(fLinuxArm, /ELF 64-bit LSB executable, ARM aarch64/i, `Unexpected file output: ${fLinuxArm}`);

    const fWinX64 = execFileSync('file', [pWinX64], { encoding: 'utf8' });
    assert.match(fWinX64, /PE32\+ executable.*x86-64.*Windows/i, `Unexpected file output: ${fWinX64}`);

    const fMacArm = execFileSync('file', [pMacArm], { encoding: 'utf8' });
    assert.match(fMacArm, /Mach-O 64-bit executable arm64/i, `Unexpected file output: ${fMacArm}`);

    const otoolHdr = execFileSync('otool', ['-hvL', pMacArm], { encoding: 'utf8' });
    assert.ok(otoolHdr.includes('ARM64'), `otool must show ARM64: ${otoolHdr}`);
    assert.ok(otoolHdr.includes('libSystem.B.dylib'), `otool must list libSystem.B.dylib: ${otoolHdr}`);

    const lipoOut = execFileSync('lipo', ['-info', pMacUniv], { encoding: 'utf8' });
    assert.match(lipoOut, /x86_64.*arm64|arm64.*x86_64/i, `lipo must report both x86_64 and arm64: ${lipoOut}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
