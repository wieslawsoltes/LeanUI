import {
  createPhysicsSimulation,
  escapeHtml,
  interpolateDocText,
  stepPhysicsSimulation,
  type PhysicsWorldNode,
  type PhysicsWorldSimulation,
  type RuntimeStateMap,
  type SpecGraph,
  type UiAtomNode
} from '@leanui/core';

const activeLoops = new WeakMap<HTMLElement, number>();

export function mountPhysicsWorldControl(
  host: HTMLElement,
  node: PhysicsWorldNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  opts: { onStep?: () => void; onCollide?: () => void } = {}
): void {
  const prevRaf = activeLoops.get(host);
  if (prevRaf) cancelAnimationFrame(prevRaf);

  let sim: PhysicsWorldSimulation = createPhysicsSimulation(node, graph, env);
  let playing = Boolean(node.autoPlay);
  let showVectors = Boolean(node.showVectors);

  host.innerHTML = `
    <div class="phy-world-card" style="border:1px solid #334155;border-radius:12px;overflow:hidden;background:${escapeHtml(node.bgHex || '#0f172a')};color:#f8fafc;font-family:Inter,system-ui,sans-serif">
      <div class="phy-toolbar" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;padding:8px 12px;background:rgba(15,23,42,0.92);border-bottom:1px solid rgba(148,163,184,0.18)">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:12px;font-weight:700;color:#fb923c">⚛ ${escapeHtml(node.title || node.name)}</span>
          <span class="phy-meta" style="font-size:10px;color:#94a3b8">${sim.bodies.length} bodies · ${sim.forces.length} forces · ${sim.mathValues.size} math atoms</span>
        </div>
        <div style="display:flex;gap:5px;align-items:center">
          <button type="button" class="phy-btn phy-play-btn" style="font-size:11px;padding:3px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#f8fafc;cursor:pointer">${playing ? '⏸ Pause' : '▶ Play'}</button>
          <button type="button" class="phy-btn phy-step-btn" style="font-size:11px;padding:3px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#f8fafc;cursor:pointer">⏭ +1 Step</button>
          <button type="button" class="phy-btn phy-vec-btn" style="font-size:11px;padding:3px 8px;border-radius:6px;border:1px solid #475569;background:${showVectors ? '#0369a1' : '#1e293b'};color:#f8fafc;cursor:pointer">↗ Vectors</button>
          <button type="button" class="phy-btn phy-reset-btn" style="font-size:11px;padding:3px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#f8fafc;cursor:pointer">↺ Reset</button>
        </div>
      </div>
      <div style="position:relative;padding:8px;display:flex;justify-content:center;background:#020617">
        <canvas class="phy-canvas" width="${sim.width}" height="${sim.height}" style="width:100%;max-width:${sim.width}px;height:auto;border-radius:8px;cursor:crosshair;display:block;background:${escapeHtml(node.bgHex || '#0f172a')}"></canvas>
      </div>
      <div class="phy-telemetry" style="display:flex;flex-wrap:wrap;gap:12px;padding:7px 12px;font-size:11px;color:#cbd5e1;background:rgba(15,23,42,0.92);border-top:1px solid rgba(148,163,184,0.18)"></div>
    </div>
  `;

  const canvas = host.querySelector<HTMLCanvasElement>('.phy-canvas')!;
  const ctx = canvas.getContext('2d');
  const telemetryEl = host.querySelector<HTMLElement>('.phy-telemetry')!;
  const playBtn = host.querySelector<HTMLButtonElement>('.phy-play-btn')!;
  const stepBtn = host.querySelector<HTMLButtonElement>('.phy-step-btn')!;
  const vecBtn = host.querySelector<HTMLButtonElement>('.phy-vec-btn')!;
  const resetBtn = host.querySelector<HTMLButtonElement>('.phy-reset-btn')!;

  const drawFrame = () => {
    if (!ctx) return;
    ctx.fillStyle = node.bgHex || '#0f172a';
    ctx.fillRect(0, 0, sim.width, sim.height);

    // Optional coordinate grid
    if (node.showGrid) {
      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < sim.width; gx += 40) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, sim.height); ctx.stroke();
      }
      for (let gy = 40; gy < sim.height; gy += 40) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(sim.width, gy); ctx.stroke();
      }
    }

    // Spring force tether lines
    for (const f of sim.forces) {
      if (f.forceKind === 'spring') {
        ctx.fillStyle = f.accentHex || '#10b981';
        ctx.beginPath(); ctx.arc(f.anchorX, f.anchorY, 5, 0, Math.PI * 2); ctx.fill();
        for (const b of sim.bodies) {
          if (f.isGlobal || b.localForceIds.includes(f.id)) {
            ctx.strokeStyle = f.accentHex || '#10b981';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            ctx.beginPath(); ctx.moveTo(f.anchorX, f.anchorY); ctx.lineTo(b.x, b.y); ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }
    }

    // Motion trails & bodies
    for (const b of sim.bodies) {
      if (b.trail.length > 1) {
        ctx.strokeStyle = b.fillHex + '66';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.trail[0].x, b.trail[0].y);
        for (let i = 1; i < b.trail.length; i++) ctx.lineTo(b.trail[i].x, b.trail[i].y);
        ctx.stroke();
      }

      ctx.fillStyle = b.fillHex;
      ctx.strokeStyle = b.isStatic ? '#e2e8f0' : '#ffffff88';
      ctx.lineWidth = b.isStatic ? 2.5 : 1.5;
      if (b.shape === 'box') {
        ctx.fillRect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height);
        ctx.strokeRect(b.x - b.width / 2, b.y - b.height / 2, b.width, b.height);
      } else {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Velocity vector overlay
      if (showVectors && !b.isStatic && (Math.abs(b.vx) > 2 || Math.abs(b.vy) > 2)) {
        const vxEnd = b.x + b.vx * 0.16;
        const vyEnd = b.y + b.vy * 0.16;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(vxEnd, vyEnd); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(vxEnd, vyEnd, 3, 0, Math.PI * 2); ctx.fill();
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '600 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x, b.y + 3);
    }

    if (node.showTelemetry) {
      telemetryEl.innerHTML = `
        <span><strong>Step:</strong> ${sim.stepCount}</span>
        <span><strong>t:</strong> ${sim.simTimeSec.toFixed(2)}s</span>
        <span><strong>KE:</strong> ${sim.kineticEnergy} J</span>
        <span><strong>PE:</strong> ${sim.potentialEnergy} J</span>
        <span><strong>Collisions:</strong> ${sim.collisionCount}</span>
        <span><strong>Max Speed:</strong> ${sim.maxSpeed} px/s</span>
        <span style="margin-left:auto;color:#38bdf8">Click arena to apply impulse</span>
      `;
    }
  };

  const tick = () => {
    if (!document.contains(canvas)) return;
    if (playing) {
      const prevCol = sim.collisionCount;
      stepPhysicsSimulation(sim, (node.timeStepMs || 16) / 1000);
      if (sim.collisionCount > prevCol) opts.onCollide?.();
    }
    drawFrame();
    const id = requestAnimationFrame(tick);
    activeLoops.set(host, id);
  };

  playBtn.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? '⏸ Pause' : '▶ Play';
  });
  stepBtn.addEventListener('click', () => {
    playing = false;
    playBtn.textContent = '▶ Play';
    stepPhysicsSimulation(sim, (node.timeStepMs || 16) / 1000);
    opts.onStep?.();
    drawFrame();
  });
  vecBtn.addEventListener('click', () => {
    showVectors = !showVectors;
    vecBtn.style.background = showVectors ? '#0369a1' : '#1e293b';
    drawFrame();
  });
  resetBtn.addEventListener('click', () => {
    sim = createPhysicsSimulation(node, graph, env);
    drawFrame();
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * sim.width;
    const cy = ((e.clientY - rect.top) / rect.height) * sim.height;
    let nearest = sim.bodies.find((b) => !b.isStatic);
    let bestD = Infinity;
    for (const b of sim.bodies) {
      if (b.isStatic) continue;
      const d = Math.hypot(b.x - cx, b.y - cy);
      if (d < bestD) { bestD = d; nearest = b; }
    }
    if (nearest) {
      nearest.vx += (nearest.x - cx) * 2.2;
      nearest.vy -= 260;
      drawFrame();
    }
  });

  drawFrame();
  const rafId = requestAnimationFrame(tick);
  activeLoops.set(host, rafId);
}

export function mountUiAtomControl(
  host: HTMLElement,
  node: UiAtomNode,
  env: RuntimeStateMap
): void {
  const txt = node.text ? interpolateDocText(node.text, env) : '';
  host.style.background = node.bgHex || '#0f172a';
  host.style.color = node.fgHex || '#f8fafc';
  host.style.padding = `${node.paddingPx ?? 10}px`;
  host.style.borderRadius = `${node.radiusPx ?? 8}px`;
  host.style.display = node.atomKind === 'flex_row' ? 'flex' : node.atomKind === 'flex_col' ? 'flex' : 'block';
  if (node.atomKind === 'flex_col') host.style.flexDirection = 'column';
  if (node.gapPx) host.style.gap = `${node.gapPx}px`;
  if (node.atomKind === 'svg_icon' && node.svgPath) {
    host.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="${escapeHtml(node.svgPath)}"/></svg>${txt ? ` <span>${escapeHtml(txt)}</span>` : ''}`;
  } else if (node.atomKind === 'spacer') {
    host.style.minHeight = `${node.paddingPx ?? 12}px`;
    host.style.background = 'transparent';
  } else if (txt) {
    const label = document.createElement('span');
    label.style.fontSize = '12px';
    label.style.fontWeight = '600';
    label.textContent = txt;
    host.prepend(label);
  }
}
