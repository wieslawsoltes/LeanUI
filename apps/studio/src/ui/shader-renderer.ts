import {
  ShaderComputeRuntime,
  compileEffectiveShaderGraph,
  type CompiledShaderBundle,
  type ShaderComputeStageNode,
  type ShaderComputeStudioNode,
  type ShaderFormatTarget,
  type SpecGraph,
  type UiShaderEffectNode,
  type UiShaderSurfaceNode
} from '@leanui/core';

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hexToRgb01(hex: string | undefined, fb: [number, number, number]): [number, number, number] {
  const c = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
  return [parseInt(c.slice(0, 2), 16) / 255, parseInt(c.slice(2, 4), 16) / 255, parseInt(c.slice(4, 6), 16) / 255];
}

function downloadShaderFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 150);
}

const FORMAT_LABELS: Array<{ id: ShaderFormatTarget; label: string; ext: string }> = [
  { id: 'wgsl', label: 'WGSL (WebGPU)', ext: 'wgsl' },
  { id: 'webgl2_glsl', label: 'GLSL ES 3.00 (WebGL 2)', ext: 'glsl' },
  { id: 'vulkan_glsl', label: 'GLSL 450 (Vulkan)', ext: 'vert.glsl' },
  { id: 'hlsl', label: 'HLSL SM 6.0 (DX12)', ext: 'hlsl' },
  { id: 'msl', label: 'MSL 2.4 (Metal)', ext: 'metal' },
  { id: 'spirv_asm', label: 'SPIR-V ASM', ext: 'spvasm' }
];

/** Apply a wired UiShaderEffectNode directly onto ANY UI control DOM element in Studio Live Preview! */
export function applyUiShaderEffectToElement(el: HTMLElement, fx: UiShaderEffectNode): void {
  const accent = fx.accentHex || '#38bdf8';
  const sec = fx.secondaryHex || '#a855f7';
  const r = Math.max(0, fx.borderRadiusPx || 12);
  const blur = Math.max(0, fx.blurPx || 12);
  el.dataset.uiShaderFx = fx.effectKind;
  el.style.borderRadius = `${r}px`;
  el.style.position = el.style.position || 'relative';
  el.style.transition = 'box-shadow 180ms ease, transform 180ms ease, border-color 180ms ease';

  if (fx.effectKind === 'frosted_glass') {
    el.style.backdropFilter = `blur(${blur}px) saturate(140%)`;
    el.style.background = `linear-gradient(135deg, ${accent}24, ${sec}22)`;
    el.style.border = `1px solid ${accent}88`;
    el.style.boxShadow = `0 8px 28px ${accent}22`;
  } else if (fx.effectKind === 'holographic_border') {
    el.style.background = `linear-gradient(145deg, rgba(15,23,42,0.92), rgba(30,41,59,0.88)) padding-box, linear-gradient(125deg, ${accent}, ${sec}, #34d399) border-box`;
    el.style.border = '2px solid transparent';
    el.style.boxShadow = `0 0 ${Math.round(18 * fx.intensity)}px ${accent}44, inset 0 0 18px ${sec}22`;
    el.style.backdropFilter = `blur(${blur}px)`;
  } else if (fx.effectKind === 'sdf_glow' || fx.effectKind === 'chromatic_bloom') {
    el.style.border = `1px solid ${accent}`;
    el.style.boxShadow = `0 0 ${Math.round(22 * fx.intensity)}px ${accent}66, 0 0 ${Math.round(10 * fx.intensity)}px ${sec}55`;
  } else {
    el.style.border = `1px solid ${accent}aa`;
    el.style.background = `radial-gradient(circle at 20% 20%, ${accent}28, ${sec}18 65%, rgba(15,23,42,0.9))`;
    el.style.boxShadow = `0 4px 20px ${accent}33`;
  }
}

interface SurfaceSession {
  activeFmt: ShaderFormatTarget;
  intensity: number;
  speed: number;
  hover: number;
  pointerX: number;
  pointerY: number;
  timeSec: number;
  running: boolean;
  rafId: number | null;
  pulseCount: number;
}

const surfaceSessions = new Map<string, SurfaceSession>();

function stopSurfaceRaf(s: SurfaceSession): void {
  if (s.rafId !== null) {
    cancelAnimationFrame(s.rafId);
    s.rafId = null;
  }
}

export function mountUiShaderSurfaceControl(
  host: HTMLElement,
  node: UiShaderSurfaceNode,
  graph: SpecGraph,
  env?: Record<string, unknown>
): void {
  const compiled = compileEffectiveShaderGraph(graph);
  const bundle: CompiledShaderBundle | undefined = compiled.compiledPipelines[0];
  if (!bundle) {
    host.innerHTML = `<div style="padding:10px;border:1px solid #334155;border-radius:8px;background:#0f172a;color:#94a3b8;font-size:12px">Wire a ShaderPipeline or Vertex/Fragment stage to render live WebGPU/WebGL2 shaders.</div>`;
    return;
  }

  let session = surfaceSessions.get(node.id);
  if (!session) {
    session = {
      activeFmt: node.defaultTarget || 'wgsl',
      intensity: bundle.fragmentStage?.intensity ?? 1.0,
      speed: 1.0,
      hover: 0.25,
      pointerX: 0.5,
      pointerY: 0.5,
      timeSec: 1.4,
      running: true,
      rafId: null,
      pulseCount: 0
    };
    surfaceSessions.set(node.id, session);
  }
  stopSurfaceRaf(session);

  // Sync ViewModel bound uniform (e.g. glowIntensity -> intensity) if present in env
  const boundInt = bundle.uniforms.find((u) => u.bindExpr && env && typeof env[u.bindExpr] === 'number');
  const effectiveEnvBoost = boundInt && env ? Math.max(0.2, Math.min(2.2, Number(env[boundInt.bindExpr!]) / 100)) : null;
  if (effectiveEnvBoost !== null && session.pulseCount === 0) {
    session.intensity = Math.round(effectiveEnvBoost * 100) / 100;
  }

  const c1 = hexToRgb01(bundle.fragmentStage?.primaryHex, [0.22, 0.74, 0.97]);
  const c2 = hexToRgb01(bundle.fragmentStage?.secondaryHex, [0.66, 0.33, 0.97]);
  const hasWebGpuApi = typeof navigator !== 'undefined' && 'gpu' in navigator;

  const renderUi = () => {
    stopSurfaceRaf(session!);
    const backendLabel = hasWebGpuApi ? '⚡ WebGPU Ready · WebGL2 Live' : '🟢 WebGL 2 Live · WGSL Canonical';
    const w = Math.max(260, Math.min(820, node.widthPx || 620));
    const h = Math.max(150, Math.min(460, node.heightPx || 260));

    host.innerHTML = `
      <div class="shader-surface-root" style="background:#0b1120;border:1px solid #334155;border-radius:10px;padding:10px;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
          <div>
            <strong style="font-size:12.5px">🎨 ${esc(node.title || node.name)}</strong>
            <span style="margin-left:6px;font-size:10.5px;padding:2px 6px;border-radius:5px;background:#1e1b4b;color:#c4b5fd;border:1px solid #6366f1">${backendLabel}</span>
          </div>
          <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap">
            ${
              node.showUniformControls !== false
                ? `<label style="font-size:10.5px;color:#94a3b8;display:flex;align-items:center;gap:4px">Intensity <input type="range" data-sh-int min="0.2" max="2.2" step="0.05" value="${session!.intensity}" style="width:70px" /></label>
                   <label style="font-size:10.5px;color:#94a3b8;display:flex;align-items:center;gap:4px">Speed <input type="range" data-sh-spd min="0" max="3" step="0.1" value="${session!.speed}" style="width:60px" /></label>`
                : ''
            }
            <button type="button" data-sh-act="toggle" style="padding:3px 8px;border-radius:5px;border:none;background:${session!.running ? '#dc2626' : '#10b981'};color:#fff;font-size:11px;font-weight:700;cursor:pointer">${session!.running ? '⏸ Pause' : '▶ Run'}</button>
          </div>
        </div>
        <div style="position:relative;border-radius:8px;overflow:hidden;border:1px solid #334155">
          <canvas data-sh-canvas width="${w}" height="${h}" style="width:100%;height:${h}px;display:block;background:#020617;cursor:crosshair"></canvas>
          ${
            node.showUiOverlay !== false
              ? `<div style="position:absolute;inset:14px;pointer-events:none;display:flex;align-items:flex-end;justify-content:space-between;gap:8px">
                  <div style="pointer-events:auto;padding:10px 13px;border-radius:10px;background:rgba(15,23,42,0.68);backdrop-filter:blur(12px);border:1px solid rgba(56,189,248,0.55);box-shadow:0 8px 24px rgba(0,0,0,0.4)">
                    <div style="font-size:12px;font-weight:700;color:#f8fafc">${esc(node.overlayTitle || 'GPU-Accelerated UI Overlay')}</div>
                    <div style="font-size:10.5px;color:#cbd5e1">Pipeline: ${esc(bundle.pipelineName)} · ${bundle.mathDecls.length} Math Nodes · WGSL → 6 Formats</div>
                  </div>
                  <button type="button" data-sh-act="pulse" style="pointer-events:auto;padding:7px 12px;border-radius:8px;border:1px solid #38bdf8;background:rgba(2,132,199,0.85);backdrop-filter:blur(8px);color:#fff;font-size:11.5px;font-weight:700;cursor:pointer">✨ ${esc(node.overlayCtaLabel || 'Pulse Shader')} (${session!.pulseCount})</button>
                </div>`
              : ''
          }
        </div>
        ${
          node.showCodeInspector !== false
            ? `<div style="margin-top:8px">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;margin-bottom:5px">
                  <div style="display:flex;gap:4px;flex-wrap:wrap">
                    ${FORMAT_LABELS.map(
                      (f) =>
                        `<button type="button" data-sh-fmt="${f.id}" style="padding:3px 7px;border-radius:5px;border:1px solid ${session!.activeFmt === f.id ? '#a855f7' : '#334155'};background:${session!.activeFmt === f.id ? '#6d28d9' : '#0f172a'};color:#fff;font-size:10.5px;font-weight:600;cursor:pointer">${f.label}</button>`
                    ).join('')}
                  </div>
                  <button type="button" data-sh-act="download" style="padding:3px 8px;border-radius:5px;border:1px solid #38bdf8;background:#0c4a6e;color:#e0f2fe;font-size:10.5px;cursor:pointer">⬇ Export Shader</button>
                </div>
                <pre data-sh-code style="margin:0;max-height:145px;overflow:auto;font-size:10.5px;line-height:1.4;background:#020617;border:1px solid #1e293b;border-radius:6px;padding:8px;color:#cbd5e1;white-space:pre-wrap"></pre>
              </div>`
            : ''
        }
      </div>`;

    const pre = host.querySelector<HTMLElement>('[data-sh-code]');
    if (pre) pre.textContent = bundle.targets[session!.activeFmt] || bundle.wgsl;

    const canvas = host.querySelector<HTMLCanvasElement>('[data-sh-canvas]');
    if (canvas) {
      canvas.addEventListener('pointermove', (ev) => {
        const rect = canvas.getBoundingClientRect();
        session!.pointerX = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
        session!.pointerY = 1 - Math.max(0, Math.min(1, (ev.clientY - rect.top) / Math.max(1, rect.height)));
        session!.hover = 1.0;
      });
      canvas.addEventListener('pointerleave', () => {
        session!.hover = 0.25;
      });

      const gl = canvas.getContext('webgl2');
      let glProg: WebGLProgram | null = null;
      if (gl) {
        const mk = (type: number, src: string) => {
          const sh = gl.createShader(type);
          if (!sh) return null;
          gl.shaderSource(sh, src);
          gl.compileShader(sh);
          if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
          return sh;
        };
        const vs = mk(gl.VERTEX_SHADER, bundle.webgl2VertexGlsl);
        const fs = mk(gl.FRAGMENT_SHADER, bundle.webgl2FragmentGlsl);
        if (vs && fs) {
          glProg = gl.createProgram();
          if (glProg) {
            gl.attachShader(glProg, vs);
            gl.attachShader(glProg, fs);
            gl.linkProgram(glProg);
            if (!gl.getProgramParameter(glProg, gl.LINK_STATUS)) glProg = null;
          }
        }
        if (glProg) {
          gl.useProgram(glProg);
          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
          const loc = gl.getAttribLocation(glProg, 'a_pos');
          if (loc >= 0) {
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
          }
        }
      }

      const drawFrame = () => {
        if (!host.isConnected) {
          stopSurfaceRaf(session!);
          return;
        }
        if (gl && glProg) {
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.useProgram(glProg);
          gl.uniform1f(gl.getUniformLocation(glProg, 'u_time'), session!.timeSec);
          gl.uniform1f(gl.getUniformLocation(glProg, 'u_intensity'), session!.intensity);
          gl.uniform1f(gl.getUniformLocation(glProg, 'u_hover'), session!.hover);
          gl.uniform2f(gl.getUniformLocation(glProg, 'u_pointer'), session!.pointerX, session!.pointerY);
          gl.uniform3f(gl.getUniformLocation(glProg, 'u_primary'), c1[0], c1[1], c1[2]);
          gl.uniform3f(gl.getUniformLocation(glProg, 'u_secondary'), c2[0], c2[1], c2[2]);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        } else {
          // Software Canvas2D WGSL-parity fallback
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            grad.addColorStop(0, bundle.fragmentStage?.primaryHex || '#38bdf8');
            grad.addColorStop(1, bundle.fragmentStage?.secondaryHex || '#a855f7');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
        }
        if (session!.running) {
          session!.timeSec += 0.025 * session!.speed;
          session!.rafId = requestAnimationFrame(drawFrame);
        }
      };
      drawFrame();
    }

    host.querySelector<HTMLInputElement>('[data-sh-int]')?.addEventListener('input', (e) => {
      session!.intensity = Number((e.target as HTMLInputElement).value);
    });
    host.querySelector<HTMLInputElement>('[data-sh-spd]')?.addEventListener('input', (e) => {
      session!.speed = Number((e.target as HTMLInputElement).value);
    });
    host.querySelectorAll('[data-sh-fmt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        session!.activeFmt = (btn.getAttribute('data-sh-fmt') as ShaderFormatTarget) || 'wgsl';
        renderUi();
      });
    });
    host.querySelectorAll('[data-sh-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-sh-act');
        if (act === 'toggle') {
          session!.running = !session!.running;
          renderUi();
        } else if (act === 'pulse') {
          session!.pulseCount++;
          session!.intensity = Math.min(2.0, session!.intensity + 0.15);
          session!.timeSec += 0.8;
          renderUi();
        } else if (act === 'download') {
          const meta = FORMAT_LABELS.find((f) => f.id === session!.activeFmt) || FORMAT_LABELS[0];
          downloadShaderFile(`${bundle.pipelineName}.${meta.ext}`, bundle.targets[session!.activeFmt] || bundle.wgsl);
        }
      });
    });
  };

  renderUi();
}

interface ComputeSession {
  runtime: ShaderComputeRuntime;
  activeFmt: ShaderFormatTarget;
  preset: ShaderComputeStageNode['preset'];
  running: boolean;
  rafId: number | null;
}

const computeSessions = new Map<string, ComputeSession>();

export function mountShaderComputeStudioControl(
  host: HTMLElement,
  node: ShaderComputeStudioNode,
  graph: SpecGraph,
  _env?: Record<string, unknown>
): void {
  const compiled = compileEffectiveShaderGraph(graph);
  const bundle = compiled.compiledPipelines[0];
  let session = computeSessions.get(node.id);
  if (!session || session.runtime.count !== Math.max(16, Math.min(16384, node.particleCount || 256))) {
    const rt = new ShaderComputeRuntime(bundle, node.particleCount || 256);
    for (let i = 0; i < 16; i++) rt.dispatch(0.016, bundle?.computeStage?.preset || 'physics_verlet_particles');
    session = {
      runtime: rt,
      activeFmt: node.defaultTarget || 'wgsl',
      preset: bundle?.computeStage?.preset || 'physics_verlet_particles',
      running: false,
      rafId: null
    };
    computeSessions.set(node.id, session);
  }
  if (session.rafId !== null) {
    cancelAnimationFrame(session.rafId);
    session.rafId = null;
  }

  const renderCompute = () => {
    if (!host.isConnected) {
      if (session!.rafId !== null) cancelAnimationFrame(session!.rafId);
      session!.rafId = null;
      return;
    }
    const { runtime } = session!;
    const tel = runtime.getTelemetry();
    const w = Math.max(260, Math.min(820, node.widthPx || 620));
    const h = Math.max(150, Math.min(440, node.heightPx || 250));

    const bufRows = Array.from({ length: Math.min(5, runtime.count) }, (_, i) => {
      const off = i * 6;
      return `<tr style="border-top:1px solid #1e293b">
        <td style="padding:3px 6px;font-weight:700">[${i}]</td>
        <td style="padding:3px 6px">${runtime.data[off].toFixed(3)}, ${runtime.data[off + 1].toFixed(3)}</td>
        <td style="padding:3px 6px">${runtime.data[off + 2].toFixed(3)}, ${runtime.data[off + 3].toFixed(3)}</td>
        <td style="padding:3px 6px;color:#34d399">${runtime.data[off + 4].toFixed(3)}</td>
      </tr>`;
    }).join('');

    host.innerHTML = `
      <div class="shader-compute-root" style="background:#0b1120;border:1px solid #10b981;border-radius:10px;padding:10px;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">
          <div>
            <strong style="font-size:12.5px">⚡ ${esc(node.title || node.name)}</strong>
            <span style="margin-left:6px;font-size:10.5px;color:#6ee7b7">@workgroup_size(${bundle?.workgroup.x ?? 64},${bundle?.workgroup.y ?? 1},${bundle?.workgroup.z ?? 1}) · ${tel.dispatchCount} dispatches · E=${tel.avgEnergy}</span>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            <button type="button" data-cs-preset="physics_verlet_particles" style="padding:3px 7px;border-radius:5px;border:1px solid #334155;background:${session!.preset === 'physics_verlet_particles' ? '#059669' : '#0f172a'};color:#fff;font-size:10.5px;cursor:pointer">Verlet Physics</button>
            <button type="button" data-cs-preset="nbody_attractor" style="padding:3px 7px;border-radius:5px;border:1px solid #334155;background:${session!.preset === 'nbody_attractor' ? '#059669' : '#0f172a'};color:#fff;font-size:10.5px;cursor:pointer">N-Body Orbit</button>
            <button type="button" data-cs-act="toggle" style="padding:3px 8px;border-radius:5px;border:none;background:${session!.running ? '#dc2626' : '#10b981'};color:#fff;font-size:11px;font-weight:700;cursor:pointer">${session!.running ? '⏸ Pause' : '▶ Run'}</button>
            <button type="button" data-cs-act="step20" style="padding:3px 7px;border-radius:5px;border:1px solid #38bdf8;background:#0c4a6e;color:#e0f2fe;font-size:10.5px;cursor:pointer">⏭ +20 Passes</button>
            <button type="button" data-cs-act="reset" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:#1e293b;color:#cbd5e1;font-size:10.5px;cursor:pointer">↺ Reset</button>
          </div>
        </div>
        <canvas data-cs-canvas width="${w}" height="${h}" style="width:100%;height:${h}px;display:block;background:#020617;border:1px solid #334155;border-radius:8px;cursor:crosshair"></canvas>
        ${
          node.showBufferInspector !== false
            ? `<div style="margin-top:8px;border:1px solid #334155;border-radius:7px;overflow:auto;background:#0f172a">
                <table style="width:100%;border-collapse:collapse;font-size:10.5px;color:#e2e8f0">
                  <thead><tr style="background:#1e293b;text-align:left"><th style="padding:4px 6px">Particle Buffer</th><th style="padding:4px 6px">pos (x, y)</th><th style="padding:4px 6px">vel (vx, vy)</th><th style="padding:4px 6px">Kinetic Energy</th></tr></thead>
                  <tbody>${bufRows}</tbody>
                </table>
              </div>`
            : ''
        }
        ${
          node.showWgslCode !== false && bundle
            ? `<div style="margin-top:8px">
                <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:5px">
                  ${FORMAT_LABELS.map(
                    (f) =>
                      `<button type="button" data-cs-fmt="${f.id}" style="padding:2px 6px;border-radius:5px;border:1px solid ${session!.activeFmt === f.id ? '#10b981' : '#334155'};background:${session!.activeFmt === f.id ? '#047857' : '#0f172a'};color:#fff;font-size:10px;cursor:pointer">${f.label}</button>`
                  ).join('')}
                </div>
                <pre data-cs-code style="margin:0;max-height:130px;overflow:auto;font-size:10px;line-height:1.35;background:#020617;border:1px solid #1e293b;border-radius:6px;padding:7px;color:#a7f3d0;white-space:pre-wrap"></pre>
              </div>`
            : ''
        }
      </div>`;

    const pre = host.querySelector<HTMLElement>('[data-cs-code]');
    if (pre && bundle) pre.textContent = bundle.targets[session!.activeFmt] || bundle.wgsl;

    const canvas = host.querySelector<HTMLCanvasElement>('[data-cs-canvas]');
    const paintParticles = () => {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const d = runtime.data;
      for (let i = 0; i < runtime.count; i++) {
        const off = i * 6;
        const cx = ((d[off] + 1) * 0.5) * canvas.width;
        const cy = ((1 - (d[off + 1] + 1) * 0.5)) * canvas.height;
        const spd = Math.min(1, d[off + 4] * 0.7);
        const r = Math.round(56 + spd * 190);
        const g = Math.round(189 + (1 - spd) * 50);
        const b = Math.round(248 - spd * 110);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.4 + spd * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Draw attractor crosshair
      const ax = ((runtime.pointerX + 1) * 0.5) * canvas.width;
      const ay = ((1 - (runtime.pointerY + 1) * 0.5)) * canvas.height;
      ctx.strokeStyle = 'rgba(56,189,248,0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ax, ay, 10, 0, Math.PI * 2);
      ctx.stroke();
    };

    paintParticles();

    if (canvas) {
      canvas.addEventListener('pointermove', (ev) => {
        const rect = canvas.getBoundingClientRect();
        runtime.pointerX = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        runtime.pointerY = 1 - ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2;
      });
    }

    if (session!.running) {
      const tick = () => {
        if (!host.isConnected || !session!.running) return;
        runtime.dispatch(0.016, session!.preset);
        paintParticles();
        session!.rafId = requestAnimationFrame(tick);
      };
      session!.rafId = requestAnimationFrame(tick);
    }

    host.querySelectorAll('[data-cs-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        session!.preset = (btn.getAttribute('data-cs-preset') as ShaderComputeStageNode['preset']) || 'physics_verlet_particles';
        runtime.dispatch(0.016, session!.preset);
        renderCompute();
      });
    });
    host.querySelectorAll('[data-cs-fmt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        session!.activeFmt = (btn.getAttribute('data-cs-fmt') as ShaderFormatTarget) || 'wgsl';
        renderCompute();
      });
    });
    host.querySelectorAll('[data-cs-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-cs-act');
        if (act === 'toggle') {
          session!.running = !session!.running;
          renderCompute();
        } else if (act === 'step20') {
          for (let i = 0; i < 20; i++) runtime.dispatch(0.016, session!.preset);
          renderCompute();
        } else if (act === 'reset') {
          session!.running = false;
          runtime.reset('ring');
          renderCompute();
        }
      });
    });
  };

  renderCompute();
}
