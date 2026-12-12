/**
 * LeanUI Studio In-Browser LLVM-Like Native Binary Compiler Workbench UI
 *
 * Compiles any LeanUI SpecGraph 100% client-side in the browser into native binaries
 * and mobile app bundles for Linux (ELF64), Windows (PE32+ .exe), macOS (Mach-O 64 &
 * Universal Fat), Android (.apk + multi-ABI .so + DEX), and iOS (.ipa + ARM64 Mach-O),
 * with interactive Disassembly, Headers & Sections, In-Browser CPU Emulator, LLVM SSA IR,
 * Hex Dump, and 1-click binary / 5-platform release ZIP download!
 */
import {
  NATIVE_TARGET_CATALOG,
  compileGraphToAllPlatforms,
  compileGraphToNativeBinary,
  escapeHtml,
  type NativeCompilationArtifact,
  type NativeOptLevel,
  type NativeTargetId
} from '@leanui/core';
import { syncActiveModuleToSolution, syncActiveSubProgramBack, toRuntimeGraph, type StudioState } from '../state.js';
import { showToast } from './dom.js';

export interface NativeCompilerUiContext {
  state: StudioState;
  rerenderProf: () => void;
}

type NativeInspectorTab = 'disasm' | 'headers' | 'emulator' | 'llvm' | 'hex';

let selectedTargetId: NativeTargetId = 'macos-universal';
let selectedOptLevel: NativeOptLevel = 'O2';
let activeInspectorTab: NativeInspectorTab = 'disasm';
let lastArtifact: NativeCompilationArtifact | null = null;
let lastMatrix: ReturnType<typeof compileGraphToAllPlatforms> | null = null;
let lastGraphKey = '';

function downloadBinaryBytes(bytes: Uint8Array, fileName: string, mimeType: string): void {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mimeType || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function renderNativeCompilerTab(body: HTMLElement, ctx: NativeCompilerUiContext): void {
  syncActiveSubProgramBack(ctx.state);
  syncActiveModuleToSolution(ctx.state);
  const graph = toRuntimeGraph(ctx.state);
  const graphKey = `${graph.title}:${graph.nodes.length}:${graph.edges.length}:${selectedTargetId}:${selectedOptLevel}`;

  if (!lastArtifact || lastGraphKey !== graphKey) {
    lastArtifact = compileGraphToNativeBinary(graph, selectedTargetId, { optLevel: selectedOptLevel });
    lastGraphKey = graphKey;
  }

  const art = lastArtifact;
  const emu = art.emulation;

  let inspectorHtml = '';

  if (activeInspectorTab === 'disasm') {
    const rows = art.disassembly
      .slice(0, 120)
      .map(
        (d) => `
        ${d.symbol ? `<tr class="nc-sym-row"><td colspan="4"><strong>${escapeHtml(d.symbol)}:</strong></td></tr>` : ''}
        <tr>
          <td style="font-family:var(--font-mono);color:var(--text-muted);white-space:nowrap">0x${d.address.toString(16)}</td>
          <td style="font-family:var(--font-mono);color:var(--text-secondary);white-space:nowrap">${escapeHtml(d.hexBytes)}</td>
          <td style="font-family:var(--font-mono);font-weight:700;color:var(--signal-focus, #2563eb);white-space:nowrap">${escapeHtml(d.mnemonic)}</td>
          <td style="font-family:var(--font-mono)">${escapeHtml(d.operands)}${d.comment ? ` <span style="color:var(--text-muted)">; ${escapeHtml(d.comment)}</span>` : ''}</td>
        </tr>`
      )
      .join('');
    inspectorHtml = `
      <div class="idew-section-hdr">
        <span>Hardware Machine Code Disassembly (${escapeHtml(emu.arch)} · ${art.disassembly.length} instructions)</span>
        <span>Magic: ${escapeHtml(art.magicHex)}</span>
      </div>
      <div style="max-height:240px;overflow:auto;border:1px solid var(--border);border-radius:7px">
        <table class="idew-table">
          <thead><tr><th>Address</th><th>Machine Bytes</th><th>Op</th><th>Operands &amp; Annotations</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  } else if (activeInspectorTab === 'headers') {
    inspectorHtml = `
      <div class="idew-section-hdr">
        <span>${escapeHtml(art.target.containerFormat)} Binary Headers</span>
        <span style="font-family:var(--font-mono)">SHA-256: ${escapeHtml(art.sha256.slice(0, 16))}…</span>
      </div>
      <table class="idew-table">
        <thead><tr><th>Header</th><th>Field</th><th>Value</th></tr></thead>
        <tbody>
          ${art.headers
            .map(
              (h) => `<tr>
                <td><span class="idew-pill">${escapeHtml(h.section)}</span></td>
                <td style="font-weight:600">${escapeHtml(h.key)}</td>
                <td style="font-family:var(--font-mono)">${escapeHtml(h.value)}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>

      <div class="idew-section-hdr"><span>Linked Sections &amp; Segments (${art.sections.length})</span><span>Symbols: ${art.symbols.length}</span></div>
      <table class="idew-table">
        <thead><tr><th>Section</th><th>VAddr</th><th>FileOff</th><th>Size</th><th>Flags</th><th>Purpose</th></tr></thead>
        <tbody>
          ${art.sections
            .map(
              (s) => `<tr>
                <td style="font-family:var(--font-mono);font-weight:700">${escapeHtml(s.name)}</td>
                <td style="font-family:var(--font-mono)">${escapeHtml(s.virtualAddress)}</td>
                <td style="font-family:var(--font-mono)">${escapeHtml(s.fileOffset)}</td>
                <td style="font-family:var(--font-mono)">${s.sizeBytes} B</td>
                <td><span class="idew-pill">${escapeHtml(s.flags)}</span></td>
                <td>${escapeHtml(s.purpose)}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>

      ${
        art.bundleEntries.length > 0
          ? `<div class="idew-section-hdr"><span>Package / Fat Archive Contents (${art.bundleEntries.length} entries)</span><span>Browser ZIP / Fat</span></div>
             <table class="idew-table">
               <thead><tr><th>Path</th><th>Size</th><th>Artifact Type</th></tr></thead>
               <tbody>
                 ${art.bundleEntries
                   .map(
                     (be) => `<tr>
                       <td style="font-family:var(--font-mono);font-weight:600">${escapeHtml(be.path)}</td>
                       <td style="font-family:var(--font-mono)">${be.sizeBytes.toLocaleString()} B</td>
                       <td>${escapeHtml(be.kind)}</td>
                     </tr>`
                   )
                   .join('')}
               </tbody>
             </table>`
          : ''
      }
    `;
  } else if (activeInspectorTab === 'emulator') {
    const stateRows = art.stateSlots
      .map(
        (sl) => `<tr>
          <td style="font-family:var(--font-mono);font-weight:600">${escapeHtml(sl.name)}</td>
          <td><span class="idew-pill">${escapeHtml(sl.leanType)}</span></td>
          <td style="font-family:var(--font-mono)">+0x${sl.byteOffset.toString(16)}</td>
          <td style="font-family:var(--font-mono)">${emu.stateBeforeStep[sl.name] ?? 0}</td>
          <td style="font-family:var(--font-mono);font-weight:700;color:var(--signal-success, #15803d)">${emu.stateAfterStep[sl.name] ?? 0}</td>
        </tr>`
      )
      .join('');
    const regRows = Object.entries(emu.registers)
      .map(
        ([k, v]) => `<div class="idew-kpi" style="padding:5px 7px">
          <div style="font-family:var(--font-mono);font-size:10.5px;font-weight:700">${escapeHtml(v)}</div>
          <div class="idew-kpi-lbl">${escapeHtml(k)}</div>
        </div>`
      )
      .join('');
    inspectorHtml = `
      <div class="idew-snippet-card">
        <div class="idew-row" style="justify-content:space-between;flex-wrap:nowrap">
          <span style="font-size:11.5px;font-weight:700">${escapeHtml(emu.summary)}</span>
          <span class="idew-pill ${emu.ok ? 'is-ok' : 'is-err'}">${emu.ok ? '✓ BIT-EXACT SPEC MATCH' : '⚠ CHECK'}</span>
        </div>
        <div style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-secondary)">stdout: ${escapeHtml(emu.stdoutOutput)}</div>
      </div>

      <div class="idew-section-hdr"><span>ViewModel Native Memory Slots (64-bit Virtual RAM)</span><span>leanui_init → step → invariant</span></div>
      <table class="idew-table">
        <thead><tr><th>State Field</th><th>LeanType</th><th>Offset</th><th>After Init</th><th>After Action Step</th></tr></thead>
        <tbody>${stateRows}</tbody>
      </table>

      <div class="idew-section-hdr"><span>Final ${escapeHtml(emu.arch)} Hardware Register File</span><span>Exit Code: ${emu.exitCode}</span></div>
      <div class="idew-kpi-grid">${regRows}</div>
    `;
  } else if (activeInspectorTab === 'llvm') {
    inspectorHtml = `
      <div class="idew-section-hdr">
        <span>Generated LLVM SSA IR (${escapeHtml(art.target.triple)} · -${art.optLevel})</span>
        <span>${art.optStats.passesRun.join(' → ')}</span>
      </div>
      <pre class="idew-code-pre" style="max-height:190px;overflow:auto">${escapeHtml(art.llvmIrText)}</pre>
      <div class="idew-section-hdr"><span>Linear-Scan Register Allocation (${art.regAlloc.length} bindings)</span><span>Physical ${escapeHtml(emu.arch)} Regs</span></div>
      <div class="idew-row" style="gap:4px">
        ${art.regAlloc
          .slice(0, 24)
          .map(
            (r) => `<span class="idew-pill" style="font-family:var(--font-mono)">${escapeHtml(r.virtualReg)} → ${escapeHtml(r.physicalReg)}</span>`
          )
          .join('')}
      </div>
    `;
  } else {
    inspectorHtml = `
      <div class="idew-section-hdr"><span>Raw Native Binary Hex Dump (First 256 / ${art.sizeBytes.toLocaleString()} bytes)</span><span>${escapeHtml(art.fileName)}</span></div>
      <pre class="idew-code-pre" style="max-height:240px;overflow:auto">${escapeHtml(art.hexPreview)}</pre>
    `;
  }

  const matrixHtml = lastMatrix
    ? `
      <div class="idew-section-hdr">
        <span>5-Platform Native Release Matrix (${lastMatrix.artifacts.length} binaries · ${(lastMatrix.totalBytes / 1024).toFixed(1)} KB total in ${lastMatrix.totalDurationMs}ms)</span>
        <button type="button" class="idew-btn is-primary" id="ncDownloadAllZipBtn">📦 Download All-Platforms .zip</button>
      </div>
      <table class="idew-table">
        <thead><tr><th>Platform Target</th><th>Triple</th><th>Container</th><th>Size</th><th>CPU Verify</th><th>Download</th></tr></thead>
        <tbody>
          ${lastMatrix.artifacts
            .map(
              (a) => `<tr>
                <td style="font-weight:600">${escapeHtml(a.target.badge)}</td>
                <td style="font-family:var(--font-mono)">${escapeHtml(a.target.triple)}</td>
                <td><span class="idew-pill">${escapeHtml(a.target.containerFormat)}</span></td>
                <td style="font-family:var(--font-mono)">${(a.sizeBytes / 1024).toFixed(1)} KB</td>
                <td><span class="idew-pill ${a.emulation.ok ? 'is-ok' : 'is-err'}">${a.emulation.ok ? '✓ Verified' : '✗ Check'}</span></td>
                <td><button type="button" class="idew-btn" data-nc-dl-target="${escapeHtml(a.target.id)}">⬇ ${escapeHtml(a.target.fileExt)}</button></td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `
    : '';

  body.innerHTML = `
    <div class="idew-row">
      <select id="ncTargetSelect" class="idew-select" style="max-width:255px" aria-label="Native Target Triple">
        ${NATIVE_TARGET_CATALOG.map(
          (t) => `<option value="${escapeHtml(t.id)}"${selectedTargetId === t.id ? ' selected' : ''}>${escapeHtml(t.badge)} — ${escapeHtml(t.triple)}</option>`
        ).join('')}
      </select>
      <select id="ncOptSelect" class="idew-select" style="max-width:86px" aria-label="Optimization Level">
        ${(['O0', 'O1', 'O2', 'O3'] as const)
          .map((o) => `<option value="${o}"${selectedOptLevel === o ? ' selected' : ''}>-${o}</option>`)
          .join('')}
      </select>
      <button type="button" class="idew-btn is-primary" id="ncCompileBtn">⚡ Compile</button>
      <button type="button" class="idew-btn is-focus" id="ncBuildAllBtn">🚀 Build All 5 Platforms</button>
      <button type="button" class="idew-btn" id="ncDownloadBtn">⬇ Download ${escapeHtml(art.fileName)}</button>
    </div>

    <div class="idew-kpi-grid">
      <div class="idew-kpi">
        <div class="idew-kpi-val">${escapeHtml(art.target.containerFormat)}</div>
        <div class="idew-kpi-lbl">${escapeHtml(art.target.triple)}</div>
      </div>
      <div class="idew-kpi">
        <div class="idew-kpi-val">${(art.sizeBytes / 1024).toFixed(1)} KB</div>
        <div class="idew-kpi-lbl">Built in ${art.totalDurationMs}ms</div>
      </div>
      <div class="idew-kpi">
        <div class="idew-kpi-val">${art.optStats.instructionsBefore} → ${art.optStats.instructionsAfter}</div>
        <div class="idew-kpi-lbl">SSA Ops (-${art.optLevel} · ${art.optStats.constantsFolded} folded)</div>
      </div>
      <div class="idew-kpi">
        <div class="idew-kpi-val" style="color:${emu.ok ? 'var(--signal-success, #15803d)' : 'var(--signal-danger, #b91c1c)'}">${emu.ok ? '✓ Verified' : '⚠ Check'}</div>
        <div class="idew-kpi-lbl">${emu.executedInstructions} ${escapeHtml(emu.arch)} insts · Exit ${emu.exitCode}</div>
      </div>
    </div>

    ${matrixHtml}

    <div class="idew-row" style="gap:4px">
      <button type="button" class="idew-btn${activeInspectorTab === 'disasm' ? ' is-focus' : ''}" data-nc-tab="disasm">⚙ Disassembly (${art.disassembly.length})</button>
      <button type="button" class="idew-btn${activeInspectorTab === 'headers' ? ' is-focus' : ''}" data-nc-tab="headers">📦 Headers &amp; Sections</button>
      <button type="button" class="idew-btn${activeInspectorTab === 'emulator' ? ' is-focus' : ''}" data-nc-tab="emulator">▶ CPU Emulator</button>
      <button type="button" class="idew-btn${activeInspectorTab === 'llvm' ? ' is-focus' : ''}" data-nc-tab="llvm">λ LLVM SSA IR</button>
      <button type="button" class="idew-btn${activeInspectorTab === 'hex' ? ' is-focus' : ''}" data-nc-tab="hex">🔢 Hex Dump</button>
    </div>

    ${inspectorHtml}
  `;

  body.querySelector<HTMLSelectElement>('#ncTargetSelect')?.addEventListener('change', (ev) => {
    selectedTargetId = (ev.target as HTMLSelectElement).value as NativeTargetId;
    lastArtifact = compileGraphToNativeBinary(graph, selectedTargetId, { optLevel: selectedOptLevel });
    lastGraphKey = `${graph.title}:${graph.nodes.length}:${graph.edges.length}:${selectedTargetId}:${selectedOptLevel}`;
    ctx.rerenderProf();
  });

  body.querySelector<HTMLSelectElement>('#ncOptSelect')?.addEventListener('change', (ev) => {
    selectedOptLevel = (ev.target as HTMLSelectElement).value as NativeOptLevel;
    lastArtifact = compileGraphToNativeBinary(graph, selectedTargetId, { optLevel: selectedOptLevel });
    lastGraphKey = `${graph.title}:${graph.nodes.length}:${graph.edges.length}:${selectedTargetId}:${selectedOptLevel}`;
    ctx.rerenderProf();
  });

  body.querySelector('#ncCompileBtn')?.addEventListener('click', () => {
    lastArtifact = compileGraphToNativeBinary(graph, selectedTargetId, { optLevel: selectedOptLevel });
    lastGraphKey = `${graph.title}:${graph.nodes.length}:${graph.edges.length}:${selectedTargetId}:${selectedOptLevel}`;
    showToast(`⚡ ${lastArtifact.summary}`);
    ctx.rerenderProf();
  });

  body.querySelector('#ncBuildAllBtn')?.addEventListener('click', () => {
    lastMatrix = compileGraphToAllPlatforms(graph, { optLevel: selectedOptLevel });
    showToast(
      `🚀 Built all 5 platforms (${lastMatrix.artifacts.length} binaries, ${(lastMatrix.totalBytes / 1024).toFixed(1)} KB) in ${lastMatrix.totalDurationMs}ms!`
    );
    ctx.rerenderProf();
  });

  body.querySelector('#ncDownloadBtn')?.addEventListener('click', () => {
    downloadBinaryBytes(art.bytes, art.fileName, art.target.mimeType);
    showToast(`⬇ Downloaded native binary: ${art.fileName} (${art.sizeBytes.toLocaleString()} bytes)`);
  });

  body.querySelector('#ncDownloadAllZipBtn')?.addEventListener('click', () => {
    if (!lastMatrix) return;
    downloadBinaryBytes(lastMatrix.releaseBundleZip, lastMatrix.releaseBundleFileName, 'application/zip');
    showToast(`📦 Downloaded 5-platform release bundle: ${lastMatrix.releaseBundleFileName}`);
  });

  body.querySelectorAll<HTMLButtonElement>('[data-nc-dl-target]').forEach((b) => {
    b.addEventListener('click', () => {
      const tid = b.dataset.ncDlTarget as NativeTargetId;
      const found = lastMatrix?.artifacts.find((a) => a.target.id === tid);
      if (found) {
        downloadBinaryBytes(found.bytes, found.fileName, found.target.mimeType);
        showToast(`⬇ Downloaded ${found.fileName}`);
      }
    });
  });

  body.querySelectorAll<HTMLButtonElement>('[data-nc-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      activeInspectorTab = (b.dataset.ncTab || 'disasm') as NativeInspectorTab;
      ctx.rerenderProf();
    });
  });
}
