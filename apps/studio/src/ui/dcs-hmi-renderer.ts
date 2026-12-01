import {
  DcsRuntimeEngine,
  type CompiledDcsMimic,
  type DcsControllerMode,
  type DcsMimicAtomNode,
  type DcsOperationMode,
  type HmiDcsConsoleNode,
  type HmiTrendHistorianNode,
  type LiveDcsLoopState,
  type SpecGraph
} from '@leanui/core';

interface DcsUiSession {
  signature: string;
  engine: DcsRuntimeEngine;
  activeTab: 'mimics' | 'trends' | 'alarms' | 'tuning';
  activeMimicId: string;
  selectedLoopTag: string;
  running: boolean;
  timerId: number | null;
  hiddenTags: Set<string>;
  showSp: boolean;
  showMv: boolean;
}

const dcsSessionCache = new Map<string, DcsUiSession>();

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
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

function computeDcsSignature(graph: SpecGraph): string {
  return graph.nodes
    .filter((n) => n.kind.startsWith('dcs_') || n.kind.startsWith('hmi_'))
    .map((n) => `${n.id}:${n.kind}:${n.name}`)
    .sort()
    .join('|');
}

function getOrCreateSession(
  cacheKey: string,
  graph: SpecGraph,
  defaultTab: DcsUiSession['activeTab'],
  defaultOpMode: DcsOperationMode
): DcsUiSession {
  const sig = computeDcsSignature(graph);
  const existing = dcsSessionCache.get(cacheKey);
  if (existing && existing.signature === sig) {
    return existing;
  }
  if (existing?.timerId !== null && existing?.timerId !== undefined) {
    window.clearInterval(existing.timerId);
  }
  const engine = new DcsRuntimeEngine(graph, defaultOpMode);
  // Pre-warm 24 realistic scans (12 seconds) so trends & KPIs are live immediately on open
  for (let i = 0; i < 24; i++) engine.step(0.5);

  const firstMimic = engine.compiled.mimics[0]?.mimicId ?? 'L1';
  const firstLoop = Array.from(engine.loops.keys())[0] ?? '';
  const session: DcsUiSession = {
    signature: sig,
    engine,
    activeTab: defaultTab,
    activeMimicId: firstMimic,
    selectedLoopTag: firstLoop,
    running: false,
    timerId: null,
    hiddenTags: new Set(),
    showSp: true,
    showMv: true
  };
  dcsSessionCache.set(cacheKey, session);
  return session;
}

function stopSessionTimer(session: DcsUiSession): void {
  if (session.timerId !== null) {
    window.clearInterval(session.timerId);
    session.timerId = null;
  }
  session.running = false;
}

function priorityColor(priority: string): string {
  switch (priority) {
    case 'CRITICAL':
      return '#ef4444';
    case 'HIGH':
      return '#f97316';
    case 'MEDIUM':
      return '#eab308';
    case 'LOW':
      return '#38bdf8';
    default:
      return '#94a3b8';
  }
}

function modeBadgeColor(mode: DcsControllerMode): { bg: string; fg: string } {
  switch (mode) {
    case 'AUTO':
      return { bg: '#065f46', fg: '#6ee7b7' };
    case 'CAS':
      return { bg: '#1e3a8a', fg: '#93c5fd' };
    case 'MAN':
      return { bg: '#78350f', fg: '#fcd34d' };
    case 'TRIP':
      return { bg: '#7f1d1d', fg: '#fca5a5' };
    default:
      return { bg: '#334155', fg: '#cbd5e1' };
  }
}

function getThemePalette(theme: string) {
  if (theme === 'isa101_gray') {
    return {
      surface: '#1e242b',
      canvasBg: '#262e38',
      cardBg: '#2c3540',
      border: '#475569',
      text: '#e2e8f0',
      muted: '#94a3b8',
      pipe: '#64748b',
      equipFill: '#334155',
      equipStroke: '#cbd5e1'
    };
  }
  if (theme === 'high_contrast') {
    return {
      surface: '#020617',
      canvasBg: '#090d16',
      cardBg: '#0f172a',
      border: '#38bdf8',
      text: '#f8fafc',
      muted: '#94a3b8',
      pipe: '#38bdf8',
      equipFill: '#1e293b',
      equipStroke: '#f8fafc'
    };
  }
  return {
    surface: '#0b1120',
    canvasBg: '#0f172a',
    cardBg: '#162033',
    border: '#334155',
    text: '#e2e8f0',
    muted: '#94a3b8',
    pipe: '#475569',
    equipFill: '#1e293b',
    equipStroke: '#94a3b8'
  };
}

function renderMimicSymbolSvg(
  sym: DcsMimicAtomNode,
  loop: LiveDcsLoopState | undefined,
  alarmActive: boolean,
  selected: boolean,
  pal: ReturnType<typeof getThemePalette>
): string {
  const x = Math.max(40, Math.min(620, sym.px || 120));
  const y = Math.max(40, Math.min(255, sym.py || 120));
  const sc = sym.scale ?? 1;
  const stroke = alarmActive ? '#ef4444' : selected ? '#38bdf8' : sym.accentHex || pal.equipStroke;
  const fill = alarmActive ? 'rgba(239,68,68,0.18)' : pal.equipFill;
  const pvFrac = loop ? Math.max(0, Math.min(1, (loop.pv - loop.pvMin) / Math.max(1e-6, loop.pvMax - loop.pvMin))) : 0.5;
  const mvFrac = loop ? Math.max(0, Math.min(1, (loop.mv - loop.mvMin) / Math.max(1e-6, loop.mvMax - loop.mvMin))) : 0.5;
  const tagClick = loop ? loop.loopTag : sym.tagRef;

  let shape = '';
  switch (sym.symbolKind) {
    case 'vessel_tank': {
      const fillH = Math.round(48 * pvFrac);
      shape = `
        <rect x="-24" y="-30" width="48" height="60" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <rect x="-21" y="${28 - fillH}" width="42" height="${fillH}" rx="4" fill="#0ea5e9" fill-opacity="0.45" />
        <line x1="-24" y1="0" x2="-34" y2="0" stroke="${pal.pipe}" stroke-width="3" />
        <line x1="24" y1="18" x2="34" y2="18" stroke="${pal.pipe}" stroke-width="3" />`;
      break;
    }
    case 'reactor_cstr': {
      const fillH = Math.round(44 * pvFrac);
      shape = `
        <rect x="-28" y="-32" width="56" height="64" rx="16" fill="${fill}" stroke="${stroke}" stroke-width="2.2" />
        <rect x="-24" y="${28 - fillH}" width="48" height="${fillH}" rx="8" fill="${alarmActive ? '#ef4444' : '#f59e0b'}" fill-opacity="0.42" />
        <line x1="0" y1="-40" x2="0" y2="18" stroke="${stroke}" stroke-width="2" />
        <line x1="-14" y1="16" x2="14" y2="16" stroke="${stroke}" stroke-width="3" />
        <rect x="-32" y="-12" width="4" height="36" rx="2" fill="#38bdf8" fill-opacity="0.7" />
        <rect x="28" y="-12" width="4" height="36" rx="2" fill="#38bdf8" fill-opacity="0.7" />`;
      break;
    }
    case 'heat_exchanger': {
      shape = `
        <circle cx="0" cy="0" r="24" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <polyline points="-18,-8 -6,8 6,-8 18,8" fill="none" stroke="#f59e0b" stroke-width="2.4" />`;
      break;
    }
    case 'centrifugal_pump': {
      shape = `
        <circle cx="0" cy="0" r="19" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <polygon points="-8,-10 14,0 -8,10" fill="#10b981" fill-opacity="0.75" />
        <line x1="-16" y1="19" x2="16" y2="19" stroke="${stroke}" stroke-width="2.5" />`;
      break;
    }
    case 'control_valve': {
      const pctW = Math.round(32 * mvFrac);
      shape = `
        <polygon points="-18,-12 0,0 -18,12" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <polygon points="18,-12 0,0 18,12" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <line x1="0" y1="0" x2="0" y2="-20" stroke="${stroke}" stroke-width="2" />
        <path d="M -12 -20 A 12 10 0 0 1 12 -20 Z" fill="#0ea5e9" fill-opacity="0.55" stroke="${stroke}" stroke-width="1.6" />
        <rect x="-16" y="16" width="32" height="5" rx="2" fill="#0f172a" stroke="${pal.border}" stroke-width="1" />
        <rect x="-16" y="16" width="${pctW}" height="5" rx="2" fill="#38bdf8" />`;
      break;
    }
    case 'compressor': {
      shape = `
        <polygon points="-22,-18 22,-10 22,10 -22,18" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <line x1="-10" y1="-12" x2="-10" y2="12" stroke="${stroke}" stroke-width="1.5" />
        <line x1="6" y1="-9" x2="6" y2="9" stroke="${stroke}" stroke-width="1.5" />`;
      break;
    }
    case 'boiler_drum': {
      const fillH = Math.round(24 * pvFrac);
      shape = `
        <rect x="-34" y="-18" width="68" height="36" rx="16" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <rect x="-30" y="${16 - fillH}" width="60" height="${fillH}" rx="10" fill="#38bdf8" fill-opacity="0.45" />
        <line x1="0" y1="-18" x2="0" y2="-30" stroke="#f59e0b" stroke-width="2.5" />`;
      break;
    }
    case 'distillation_col': {
      shape = `
        <rect x="-18" y="-38" width="36" height="76" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <line x1="-14" y1="-18" x2="14" y2="-18" stroke="${stroke}" stroke-dasharray="3,2" />
        <line x1="-14" y1="0" x2="14" y2="0" stroke="${stroke}" stroke-dasharray="3,2" />
        <line x1="-14" y1="18" x2="14" y2="18" stroke="${stroke}" stroke-dasharray="3,2" />`;
      break;
    }
    case 'pipe_segment': {
      shape = `
        <line x1="-38" y1="0" x2="38" y2="0" stroke="${stroke}" stroke-width="5" stroke-linecap="round" />
        <line x1="-32" y1="0" x2="32" y2="0" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6,6" />`;
      break;
    }
    case 'motor_drive': {
      shape = `
        <circle cx="0" cy="0" r="18" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <text x="0" y="5" text-anchor="middle" fill="${pal.text}" font-size="13" font-weight="700">M</text>`;
      break;
    }
    case 'level_gauge': {
      const fillH = Math.round(44 * pvFrac);
      shape = `
        <rect x="-10" y="-24" width="20" height="48" rx="4" fill="#0f172a" stroke="${stroke}" stroke-width="1.8" />
        <rect x="-8" y="${22 - fillH}" width="16" height="${fillH}" rx="2" fill="#22c55e" />`;
      break;
    }
    default: {
      // instrument_bubble
      shape = `
        <circle cx="0" cy="0" r="20" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <line x1="-18" y1="0" x2="18" y2="0" stroke="${stroke}" stroke-width="1.2" />
        <text x="0" y="-4" text-anchor="middle" fill="${pal.text}" font-size="8.5" font-weight="700">${esc((sym.tagRef || sym.label).slice(0, 7))}</text>
        <text x="0" y="10" text-anchor="middle" fill="#38bdf8" font-size="8.5">${loop ? loop.pv.toFixed(1) : 'OK'}</text>`;
      break;
    }
  }

  const badge = loop
    ? `<g transform="translate(0, 42)">
        <rect x="-46" y="-10" width="92" height="22" rx="4" fill="#0f172a" fill-opacity="0.92" stroke="${selected ? '#38bdf8' : pal.border}" stroke-width="1" />
        <text x="0" y="-1" text-anchor="middle" fill="${pal.text}" font-size="9" font-weight="700">${esc(loop.loopTag)} · ${esc(loop.mode)}</text>
        <text x="0" y="9" text-anchor="middle" fill="${alarmActive ? '#fca5a5' : '#7dd3fc'}" font-size="8.5">${loop.pv.toFixed(1)} ${esc(loop.unit)} | MV ${loop.mv.toFixed(0)}%</text>
      </g>`
    : `<text x="0" y="38" text-anchor="middle" fill="${pal.muted}" font-size="9.5" font-weight="600">${esc(sym.label || sym.tagRef)}</text>`;

  return `
    <g class="dcs-mimic-symbol" data-select-loop="${esc(tagClick)}" transform="translate(${x}, ${y}) scale(${sc})" style="cursor:pointer">
      ${selected ? `<circle cx="0" cy="0" r="36" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="4,3" />` : ''}
      ${shape}
      <text x="0" y="-36" text-anchor="middle" fill="${pal.text}" font-size="9.5" font-weight="600">${esc(sym.label)}</text>
      ${badge}
    </g>`;
}

function renderTrendChartSvg(
  engine: DcsRuntimeEngine,
  hiddenTags: Set<string>,
  showSp: boolean,
  showMv: boolean,
  width = 660,
  height = 230
): string {
  const palette = ['#38bdf8', '#34d399', '#f59e0b', '#f472b6', '#a78bfa', '#fb7185'];
  const loops = Array.from(engine.loops.values());
  const seriesToDraw: Array<{ key: string; label: string; color: string; dashed: boolean; pts: Array<{ t: number; v: number }> }> = [];

  loops.forEach((lp, idx) => {
    if (hiddenTags.has(lp.loopTag)) return;
    const color = palette[idx % palette.length];
    const pvPts = engine.historian.get(`${lp.loopTag}.PV`)?.getPoints() ?? [];
    if (pvPts.length) seriesToDraw.push({ key: `${lp.loopTag}.PV`, label: `${lp.loopTag}.PV`, color, dashed: false, pts: pvPts });
    if (showSp) {
      const spPts = engine.historian.get(`${lp.loopTag}.SP`)?.getPoints() ?? [];
      if (spPts.length) seriesToDraw.push({ key: `${lp.loopTag}.SP`, label: `${lp.loopTag}.SP`, color, dashed: true, pts: spPts });
    }
    if (showMv) {
      const mvPts = engine.historian.get(`${lp.loopTag}.MV`)?.getPoints() ?? [];
      if (mvPts.length) seriesToDraw.push({ key: `${lp.loopTag}.MV`, label: `${lp.loopTag}.MV`, color: '#a78bfa', dashed: true, pts: mvPts });
    }
  });

  let minT = Infinity;
  let maxT = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const s of seriesToDraw) {
    for (const p of s.pts) {
      if (p.t < minT) minT = p.t;
      if (p.t > maxT) maxT = p.t;
      if (p.v < minV) minV = p.v;
      if (p.v > maxV) maxV = p.v;
    }
  }
  if (!Number.isFinite(minT)) {
    minT = 0;
    maxT = 10;
    minV = 0;
    maxV = 100;
  }
  if (maxT <= minT) maxT = minT + 1;
  if (maxV - minV < 5) {
    minV -= 5;
    maxV += 5;
  }

  const padL = 44;
  const padR = 16;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const mapX = (t: number) => padL + ((t - minT) / (maxT - minT)) * plotW;
  const mapY = (v: number) => padT + (1 - (v - minV) / (maxV - minV)) * plotH;

  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const gy = padT + (plotH * i) / 4;
    const val = maxV - ((maxV - minV) * i) / 4;
    grid += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${width - padR}" y2="${gy.toFixed(1)}" stroke="#1e293b" stroke-width="1" />`;
    grid += `<text x="${padL - 6}" y="${(gy + 3).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="9">${val.toFixed(0)}</text>`;
  }
  for (let i = 0; i <= 4; i++) {
    const gx = padL + (plotW * i) / 4;
    const tv = minT + ((maxT - minT) * i) / 4;
    grid += `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${height - padB}" stroke="#1e293b" stroke-width="1" />`;
    grid += `<text x="${gx.toFixed(1)}" y="${height - 8}" text-anchor="middle" fill="#94a3b8" font-size="9">${tv.toFixed(0)}s</text>`;
  }

  const linesSvg = seriesToDraw
    .map((s) => {
      const d = s.pts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.t).toFixed(1)} ${mapY(p.v).toFixed(1)}`)
        .join(' ');
      return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.dashed ? 1.4 : 2.2}" ${s.dashed ? 'stroke-dasharray="5,3" opacity="0.82"' : ''} />`;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:${height}px;background:#090d16;border:1px solid #334155;border-radius:8px;display:block">
      ${grid}
      ${linesSvg}
    </svg>`;
}

export function mountHmiDcsConsoleControl(
  host: HTMLElement,
  node: HmiDcsConsoleNode,
  graph: SpecGraph,
  _env?: Record<string, unknown>
): void {
  const cacheKey = `dcs_console:${node.id}`;
  const session = getOrCreateSession(cacheKey, graph, node.defaultTab || 'mimics', node.defaultOpMode || 'NORMAL_AUTO');
  const pal = getThemePalette(node.hmiTheme || 'isa101_gray');

  const render = () => {
    if (!host.isConnected) {
      stopSessionTimer(session);
      return;
    }
    const { engine } = session;
    const loops = Array.from(engine.loops.values());
    const alarms = Array.from(engine.alarms.values());
    const interlocks = Array.from(engine.interlocks.values());
    const activeAlarms = alarms.filter((a) => a.state === 'UNACK_ACTIVE' || a.state === 'ACK_ACTIVE');
    const unackAlarms = alarms.filter((a) => a.state === 'UNACK_ACTIVE' || a.state === 'RTN_UNACK');
    const trippedSis = interlocks.filter((il) => il.tripped);
    const activeAlarmTags = new Set(activeAlarms.map((a) => a.tagRef));

    if (!engine.loops.has(session.selectedLoopTag) && loops.length > 0) {
      session.selectedLoopTag = loops[0].loopTag;
    }
    const selLoop = engine.loops.get(session.selectedLoopTag) ?? loops[0];

    const mimics: CompiledDcsMimic[] =
      engine.compiled.mimics.length > 0
        ? engine.compiled.mimics
        : [
            {
              mimicId: 'L1',
              title: 'Auto-Generated Plant Overview',
              areaName: node.plantName,
              level: 'L1_Overview',
              bgStyle: node.hmiTheme || 'isa101_gray',
              symbols: loops.map((lp, idx) => ({
                id: `auto_sym_${idx}`,
                category: 'design',
                kind: 'dcs_mimic_atom',
                name: lp.loopTag,
                x: 0,
                y: 0,
                symbolKind: idx % 2 === 0 ? 'reactor_cstr' : 'control_valve',
                tagRef: lp.loopTag,
                label: lp.title,
                px: 110 + (idx % 4) * 155,
                py: 120 + Math.floor(idx / 4) * 110
              }))
            }
          ];

    const activeMimic = mimics.find((m) => m.mimicId === session.activeMimicId) ?? mimics[0];

    // Top ISA-18.2 Alarm Banner
    const topAlarm = activeAlarms[0] ?? unackAlarms[0];
    const bannerHtml =
      node.showAlarmBanner !== false
        ? `<div class="dcs-alarm-banner" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 11px;border-radius:8px;margin-bottom:8px;border:1px solid ${activeAlarms.length || trippedSis.length ? '#ef4444' : '#334155'};background:${activeAlarms.length || trippedSis.length ? 'rgba(127,29,29,0.45)' : '#111827'};font-size:11.5px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span style="padding:2px 7px;border-radius:5px;font-weight:700;background:${activeAlarms.length ? '#dc2626' : '#065f46'};color:#fff">${activeAlarms.length} ACTIVE</span>
              <span style="padding:2px 7px;border-radius:5px;font-weight:700;background:${unackAlarms.length ? '#d97706' : '#1e293b'};color:#fff">${unackAlarms.length} UNACK</span>
              <span style="padding:2px 7px;border-radius:5px;font-weight:700;background:${trippedSis.length ? '#991b1b' : '#1e293b'};color:${trippedSis.length ? '#fecaca' : '#94a3b8'}">SIS: ${trippedSis.length ? 'TRIPPED' : 'NORMAL'}</span>
              <span style="color:${pal.text};font-weight:500">${topAlarm ? `[${esc(topAlarm.priority)}] ${esc(topAlarm.tagRef)}: ${esc(topAlarm.message)} (PV=${topAlarm.currentPv.toFixed(1)})` : 'All ISA-18.2 process alarms normal · Plant operating within bounds'}</span>
            </div>
            <div style="display:flex;gap:5px">
              <button type="button" data-dcs-act="ackAll" style="padding:3px 8px;border-radius:5px;border:1px solid #475569;background:#1e293b;color:#f8fafc;cursor:pointer;font-size:11px">✓ Ack All</button>
              <button type="button" data-dcs-act="silence" style="padding:3px 8px;border-radius:5px;border:1px solid #475569;background:${engine.silenced ? '#475569' : '#1e293b'};color:#f8fafc;cursor:pointer;font-size:11px">🔇 ${engine.silenced ? 'Silenced' : 'Silence'}</button>
              ${trippedSis.length || engine.operationMode === 'EMERGENCY_TRIP' ? `<button type="button" data-dcs-act="resetTrips" style="padding:3px 8px;border-radius:5px;border:1px solid #f59e0b;background:#78350f;color:#fef3c7;cursor:pointer;font-size:11px">↺ Reset SIS</button>` : ''}
            </div>
          </div>`
        : '';

    // Operation Mode Bar
    const opModes: Array<{ id: DcsOperationMode; label: string; color: string }> = [
      { id: 'NORMAL_AUTO', label: 'NORMAL (AUTO)', color: '#059669' },
      { id: 'OPEN_LOOP_MAN', label: 'OPEN LOOP (MAN)', color: '#d97706' },
      { id: 'CASCADE_OPT', label: 'CASCADE (CAS)', color: '#2563eb' },
      { id: 'MAINTENANCE_SIM', label: 'MAINT / SIM', color: '#7c3aed' },
      { id: 'EMERGENCY_TRIP', label: 'E-STOP TRIP', color: '#dc2626' }
    ];

    const opBarHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;padding:7px 10px;border-radius:8px;background:${pal.cardBg};border:1px solid ${pal.border}">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <strong style="font-size:12.5px;color:${pal.text}">🏭 ${esc(node.title || node.name)}</strong>
          <span style="font-size:11px;color:${pal.muted}">· ${esc(node.plantName)} · t=${engine.simTimeSec.toFixed(1)}s (${engine.scanCount} scans)</span>
        </div>
        <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">
          ${
            node.allowModeSwitch !== false
              ? opModes
                  .map(
                    (m) =>
                      `<button type="button" data-dcs-opmode="${m.id}" style="padding:3px 7px;border-radius:5px;border:1px solid ${engine.operationMode === m.id ? m.color : '#475569'};background:${engine.operationMode === m.id ? m.color : '#0f172a'};color:#fff;font-size:10.5px;font-weight:600;cursor:pointer">${m.label}</button>`
                  )
                  .join('')
              : ''
          }
          <button type="button" data-dcs-act="toggleRun" style="padding:3px 9px;border-radius:5px;border:none;background:${session.running ? '#dc2626' : '#10b981'};color:#fff;font-size:11px;font-weight:700;cursor:pointer">${session.running ? '⏸ Pause' : '▶ Run'}</button>
          <button type="button" data-dcs-act="step10" style="padding:3px 8px;border-radius:5px;border:1px solid #38bdf8;background:#0c4a6e;color:#e0f2fe;font-size:11px;cursor:pointer">⏭ +10s</button>
          <button type="button" data-dcs-act="bump" style="padding:3px 8px;border-radius:5px;border:1px solid #f59e0b;background:#451a03;color:#fde68a;font-size:11px;cursor:pointer">⚡ Load Bump</button>
          <button type="button" data-dcs-act="reset" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:#1e293b;color:#cbd5e1;font-size:11px;cursor:pointer">↺ Reset</button>
        </div>
      </div>`;

    // Main Console Tabs
    const tabs: Array<{ id: DcsUiSession['activeTab']; label: string }> = [
      { id: 'mimics', label: `🖥 Mimics & Faceplates (${mimics.length})` },
      { id: 'trends', label: `📈 Trends & Historian (${engine.historian.size})` },
      { id: 'alarms', label: `🔔 Alarms & SIS (${activeAlarms.length}/${alarms.length})` },
      { id: 'tuning', label: `⚙ Tuning & Open/Closed KPIs (${loops.length})` }
    ];
    const tabBarHtml = `
      <div style="display:flex;gap:5px;margin-bottom:8px;flex-wrap:wrap">
        ${tabs
          .map(
            (t) =>
              `<button type="button" data-dcs-tab="${t.id}" style="padding:5px 10px;border-radius:6px;border:1px solid ${session.activeTab === t.id ? '#38bdf8' : pal.border};background:${session.activeTab === t.id ? '#0284c7' : pal.cardBg};color:#fff;font-size:11.5px;font-weight:600;cursor:pointer">${t.label}</button>`
          )
          .join('')}
      </div>`;

    let bodyHtml = '';

    if (session.activeTab === 'mimics') {
      const mimicStrip = `
        <div style="display:flex;gap:5px;margin-bottom:8px;flex-wrap:wrap">
          ${mimics
            .map(
              (m) =>
                `<button type="button" data-dcs-mimic="${esc(m.mimicId)}" style="padding:4px 9px;border-radius:5px;border:1px solid ${activeMimic.mimicId === m.mimicId ? '#38bdf8' : '#334155'};background:${activeMimic.mimicId === m.mimicId ? '#1e3a5f' : '#0f172a'};color:#e2e8f0;font-size:11px;cursor:pointer"><b>${esc(m.mimicId)}</b> · ${esc(m.title)} <span style="opacity:0.65">(${esc(m.level.slice(0, 2))})</span></button>`
            )
            .join('')}
        </div>`;

      // Auto-connect adjacent equipment symbols with subtle process piping lines
      const pipesSvg = activeMimic.symbols
        .slice(0, -1)
        .map((s, idx) => {
          const next = activeMimic.symbols[idx + 1];
          return `<line x1="${s.px}" y1="${s.py}" x2="${next.px}" y2="${next.py}" stroke="${pal.pipe}" stroke-width="2.5" stroke-dasharray="6,4" opacity="0.65" />`;
        })
        .join('');

      const symbolsSvg = activeMimic.symbols
        .map((sym) => {
          const lp = engine.loops.get(sym.tagRef);
          return renderMimicSymbolSvg(sym, lp, activeAlarmTags.has(sym.tagRef), sym.tagRef === session.selectedLoopTag, pal);
        })
        .join('');

      const mimicSvgHtml = `
        <svg viewBox="0 0 680 310" style="width:100%;height:310px;background:${pal.canvasBg};border:1px solid ${pal.border};border-radius:8px;display:block">
          <defs>
            <pattern id="dcsGrid_${esc(node.id)}" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#334155" stroke-opacity="0.25" stroke-width="0.7" />
            </pattern>
          </defs>
          <rect width="680" height="310" fill="url(#dcsGrid_${esc(node.id)})" />
          <text x="12" y="18" fill="${pal.muted}" font-size="10.5" font-weight="600">${esc(activeMimic.mimicId)} · ${esc(activeMimic.title)} (${esc(activeMimic.areaName)})</text>
          ${pipesSvg}
          ${symbolsSvg}
        </svg>`;

      // Interactive DCS Faceplate for selected loop
      let faceplateHtml = '';
      if (selLoop && node.allowFaceplateControl !== false) {
        const mb = modeBadgeColor(selLoop.mode);
        const pvPct = Math.max(0, Math.min(100, ((selLoop.pv - selLoop.pvMin) / Math.max(1e-6, selLoop.pvMax - selLoop.pvMin)) * 100));
        const spPct = Math.max(0, Math.min(100, ((selLoop.sp - selLoop.pvMin) / Math.max(1e-6, selLoop.pvMax - selLoop.pvMin)) * 100));
        const mvPct = Math.max(0, Math.min(100, ((selLoop.mv - selLoop.mvMin) / Math.max(1e-6, selLoop.mvMax - selLoop.mvMin)) * 100));
        faceplateHtml = `
          <div class="dcs-faceplate" style="background:${pal.cardBg};border:1px solid #38bdf8;border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:8px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <div style="font-size:13px;font-weight:700;color:#f8fafc">${esc(selLoop.loopTag)} <span style="font-size:10.5px;padding:1px 6px;border-radius:4px;background:${mb.bg};color:${mb.fg}">${esc(selLoop.mode)}</span></div>
                <div style="font-size:11px;color:${pal.muted}">${esc(selLoop.title)} · ${esc(selLoop.topology)}</div>
              </div>
              <div style="display:flex;gap:3px">
                ${(['MAN', 'AUTO', 'CAS'] as DcsControllerMode[])
                  .map(
                    (md) =>
                      `<button type="button" data-fp-mode="${md}" style="padding:3px 7px;border-radius:4px;border:1px solid ${selLoop.mode === md ? '#38bdf8' : '#475569'};background:${selLoop.mode === md ? '#0284c7' : '#0f172a'};color:#fff;font-size:10.5px;font-weight:700;cursor:pointer">${md}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;font-size:11px">
              <div style="background:#0f172a;padding:6px;border-radius:6px">
                <div style="color:${pal.muted}">PV (Process)</div>
                <div style="font-size:15px;font-weight:700;color:#38bdf8">${selLoop.pv.toFixed(2)} ${esc(selLoop.unit)}</div>
                <div style="height:5px;background:#1e293b;border-radius:3px;margin-top:4px"><div style="height:100%;width:${pvPct.toFixed(1)}%;background:#38bdf8;border-radius:3px"></div></div>
              </div>
              <div style="background:#0f172a;padding:6px;border-radius:6px">
                <div style="color:${pal.muted}">SP (Setpoint)</div>
                <div style="font-size:15px;font-weight:700;color:#f59e0b">${selLoop.sp.toFixed(2)} ${esc(selLoop.unit)}</div>
                <div style="height:5px;background:#1e293b;border-radius:3px;margin-top:4px"><div style="height:100%;width:${spPct.toFixed(1)}%;background:#f59e0b;border-radius:3px"></div></div>
              </div>
              <div style="background:#0f172a;padding:6px;border-radius:6px">
                <div style="color:${pal.muted}">MV (Output)</div>
                <div style="font-size:15px;font-weight:700;color:#34d399">${selLoop.mv.toFixed(1)}%</div>
                <div style="height:5px;background:#1e293b;border-radius:3px;margin-top:4px"><div style="height:100%;width:${mvPct.toFixed(1)}%;background:#34d399;border-radius:3px"></div></div>
              </div>
            </div>
            <label style="font-size:11px;color:${pal.text};display:flex;flex-direction:column;gap:3px">
              <span>Closed-Loop Setpoint (SP): <b>${selLoop.sp.toFixed(1)} ${esc(selLoop.unit)}</b></span>
              <input type="range" data-fp-sp min="${selLoop.pvMin}" max="${selLoop.pvMax}" step="0.5" value="${selLoop.sp}" />
            </label>
            <label style="font-size:11px;color:${pal.text};display:flex;flex-direction:column;gap:3px">
              <span>Open-Loop Manual Output (MV): <b>${selLoop.mvManual.toFixed(1)}%</b> ${selLoop.mode === 'MAN' ? '(ACTIVE)' : '(switch to MAN to drive directly)'}</span>
              <input type="range" data-fp-mv min="${selLoop.mvMin}" max="${selLoop.mvMax}" step="0.5" value="${selLoop.mvManual}" />
            </label>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;font-size:10.5px">
              <label style="display:flex;flex-direction:column;gap:2px;color:${pal.muted}">Kp <input type="number" step="0.1" data-fp-kp value="${selLoop.kp}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:3px 5px;font-size:11px" /></label>
              <label style="display:flex;flex-direction:column;gap:2px;color:${pal.muted}">Ti (s) <input type="number" step="1" data-fp-ti value="${selLoop.tiSec}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:3px 5px;font-size:11px" /></label>
              <label style="display:flex;flex-direction:column;gap:2px;color:${pal.muted}">Td (s) <input type="number" step="0.2" data-fp-td value="${selLoop.tdSec}" style="background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:3px 5px;font-size:11px" /></label>
            </div>
            <div style="display:flex;gap:5px;justify-content:space-between;font-size:10.5px;color:${pal.muted}">
              <span>IAE: ${selLoop.iae.toFixed(1)} · ISE: ${selLoop.ise.toFixed(1)} · Overshoot: ${selLoop.maxOvershootPct.toFixed(1)}%</span>
              <button type="button" data-fp-disturb style="padding:2px 7px;border-radius:4px;border:1px solid #f59e0b;background:#451a03;color:#fde68a;font-size:10.5px;cursor:pointer">⚡ +12 Load</button>
            </div>
          </div>`;
      }

      const loopCardsHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px;margin-top:8px">
          ${loops
            .map((lp) => {
              const mb = modeBadgeColor(lp.mode);
              const isSel = lp.loopTag === session.selectedLoopTag;
              return `<button type="button" data-select-loop="${esc(lp.loopTag)}" style="text-align:left;padding:7px 9px;border-radius:7px;border:1px solid ${isSel ? '#38bdf8' : pal.border};background:${isSel ? '#172554' : pal.cardBg};color:${pal.text};cursor:pointer">
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;font-weight:700">
                  <span>${esc(lp.loopTag)}</span>
                  <span style="font-size:9.5px;padding:1px 5px;border-radius:4px;background:${mb.bg};color:${mb.fg}">${esc(lp.mode)}</span>
                </div>
                <div style="font-size:10.5px;color:${pal.muted};margin-top:2px">PV ${lp.pv.toFixed(1)} · SP ${lp.sp.toFixed(1)} · MV ${lp.mv.toFixed(0)}%</div>
              </button>`;
            })
            .join('')}
        </div>`;

      bodyHtml = `
        ${mimicStrip}
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;align-items:start">
          <div>${mimicSvgHtml}${loopCardsHtml}</div>
          <div>${faceplateHtml}</div>
        </div>`;
    } else if (session.activeTab === 'trends') {
      const tagPills = loops
        .map((lp) => {
          const on = !session.hiddenTags.has(lp.loopTag);
          return `<button type="button" data-trend-toggle="${esc(lp.loopTag)}" style="padding:3px 8px;border-radius:5px;border:1px solid ${on ? '#38bdf8' : '#475569'};background:${on ? '#0c4a6e' : '#0f172a'};color:#e2e8f0;font-size:11px;cursor:pointer">${on ? '✓' : '○'} ${esc(lp.loopTag)}</button>`;
        })
        .join('');

      const statsRows = Array.from(engine.historian.values())
        .map((s) => s.getStats())
        .map(
          (st) => `
          <tr style="border-top:1px solid #1e293b">
            <td style="padding:4px 6px;font-weight:600">${esc(st.tag)}</td>
            <td style="padding:4px 6px">${st.last}</td>
            <td style="padding:4px 6px">${st.min} / ${st.max}</td>
            <td style="padding:4px 6px">${st.avg} ± ${st.stdDev}</td>
            <td style="padding:4px 6px">${st.archivedSamples}/${st.rawSamples} (${st.compressionPct}% SDT)</td>
          </tr>`
        )
        .join('');

      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">
          <div style="display:flex;gap:5px;flex-wrap:wrap">
            ${tagPills}
            <button type="button" data-trend-opt="sp" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:${session.showSp ? '#78350f' : '#0f172a'};color:#fde68a;font-size:11px;cursor:pointer">${session.showSp ? '✓' : '○'} SP</button>
            <button type="button" data-trend-opt="mv" style="padding:3px 7px;border-radius:5px;border:1px solid #475569;background:${session.showMv ? '#4c1d95' : '#0f172a'};color:#ddd6fe;font-size:11px;cursor:pointer">${session.showMv ? '✓' : '○'} MV</button>
          </div>
          <button type="button" data-dcs-act="exportCsv" style="padding:4px 9px;border-radius:5px;border:1px solid #10b981;background:#064e3b;color:#a7f3d0;font-size:11px;cursor:pointer">⬇ Export Historian CSV</button>
        </div>
        ${renderTrendChartSvg(engine, session.hiddenTags, session.showSp, session.showMv)}
        <div style="overflow:auto;margin-top:8px;border:1px solid ${pal.border};border-radius:7px;background:#0f172a">
          <table style="width:100%;border-collapse:collapse;font-size:11px;color:${pal.text}">
            <thead><tr style="background:#1e293b;text-align:left">
              <th style="padding:5px 6px">Tag</th><th style="padding:5px 6px">Last</th><th style="padding:5px 6px">Min / Max</th><th style="padding:5px 6px">Avg ± σ</th><th style="padding:5px 6px">Swinging-Door Compression</th>
            </tr></thead>
            <tbody>${statsRows}</tbody>
          </table>
        </div>`;
    } else if (session.activeTab === 'alarms') {
      const alarmRows = alarms
        .map(
          (a) => `
          <tr style="border-top:1px solid #1e293b">
            <td style="padding:5px 6px"><span style="padding:1px 6px;border-radius:4px;background:${priorityColor(a.priority)};color:#020617;font-weight:700;font-size:10px">${esc(a.priority)}</span></td>
            <td style="padding:5px 6px;font-weight:600">${esc(a.alarmId)} (${esc(a.tagRef)})</td>
            <td style="padding:5px 6px">${esc(a.condition)} ${a.limitValue} (PV=${a.currentPv.toFixed(1)})</td>
            <td style="padding:5px 6px;font-weight:700;color:${a.state.includes('ACTIVE') ? '#fca5a5' : '#94a3b8'}">${esc(a.state)}</td>
            <td style="padding:5px 6px;display:flex;gap:4px">
              <button type="button" data-alarm-ack="${esc(a.alarmId)}" style="padding:2px 6px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:10.5px;cursor:pointer">✓ Ack</button>
              <button type="button" data-alarm-shelve="${esc(a.alarmId)}" style="padding:2px 6px;border-radius:4px;border:1px solid #475569;background:#0f172a;color:#cbd5e1;font-size:10.5px;cursor:pointer">${a.state === 'SHELVED' ? 'Unshelve' : 'Shelve'}</button>
            </td>
          </tr>`
        )
        .join('');

      const sisRows = interlocks
        .map(
          (il) => `
          <tr style="border-top:1px solid #1e293b">
            <td style="padding:5px 6px;font-weight:700">${esc(il.interlockId)} (${esc(il.silLevel)})</td>
            <td style="padding:5px 6px">${esc(il.logicKind)} · <code>${esc(il.expr)}</code></td>
            <td style="padding:5px 6px;font-weight:700;color:${il.tripped ? '#ef4444' : '#34d399'}">${il.tripped ? (il.firstOutLatched ? 'TRIPPED (FIRST-OUT)' : 'TRIPPED') : il.bypassed ? 'BYPASSED' : 'HEALTHY'}</td>
          </tr>`
        )
        .join('');

      const journalRows = engine.alarmJournal
        .slice(0, 8)
        .map(
          (ev) =>
            `<div style="font-size:11px;padding:3px 0;border-bottom:1px solid #1e293b;color:${pal.muted}"><b>t=${ev.timeSec.toFixed(1)}s</b> · [${esc(ev.transition)}] ${esc(ev.alarmId)} (${esc(ev.tagRef)}): ${esc(ev.message)} (PV=${ev.pv.toFixed(1)})</div>`
        )
        .join('');

      bodyHtml = `
        <div style="display:flex;flex-direction:column;gap:8px">
          <div style="border:1px solid ${pal.border};border-radius:7px;overflow:auto;background:#0f172a">
            <table style="width:100%;border-collapse:collapse;font-size:11px;color:${pal.text}">
              <thead><tr style="background:#1e293b;text-align:left"><th style="padding:5px 6px">Priority</th><th style="padding:5px 6px">Alarm</th><th style="padding:5px 6px">Condition</th><th style="padding:5px 6px">ISA-18.2 State</th><th style="padding:5px 6px">Actions</th></tr></thead>
              <tbody>${alarmRows || '<tr><td colspan="5" style="padding:8px;color:#94a3b8">No alarm atoms configured</td></tr>'}</tbody>
            </table>
          </div>
          <div style="border:1px solid ${pal.border};border-radius:7px;overflow:auto;background:#0f172a">
            <table style="width:100%;border-collapse:collapse;font-size:11px;color:${pal.text}">
              <thead><tr style="background:#1e293b;text-align:left"><th style="padding:5px 6px">SIS Interlock</th><th style="padding:5px 6px">Voting / Trip Logic</th><th style="padding:5px 6px">Status</th></tr></thead>
              <tbody>${sisRows || '<tr><td colspan="3" style="padding:8px;color:#94a3b8">No SIS interlock atoms configured</td></tr>'}</tbody>
            </table>
          </div>
          <div style="border:1px solid ${pal.border};border-radius:7px;padding:8px;background:#0f172a">
            <div style="font-size:11px;font-weight:700;margin-bottom:4px;color:${pal.text}">ISA-18.2 Alarm & Event Journal</div>
            ${journalRows || '<div style="font-size:11px;color:#64748b">No alarm transitions logged yet. Raise SP or click Load Bump to test alarm response.</div>'}
          </div>
        </div>`;
    } else {
      // Tuning & Open/Closed KPIs
      const rows = loops
        .map((lp) => {
          const mb = modeBadgeColor(lp.mode);
          return `<tr style="border-top:1px solid #1e293b">
            <td style="padding:5px 6px;font-weight:700">${esc(lp.loopTag)}</td>
            <td style="padding:5px 6px"><span style="padding:1px 5px;border-radius:4px;background:${mb.bg};color:${mb.fg};font-size:10px;font-weight:700">${esc(lp.mode)}</span></td>
            <td style="padding:5px 6px">${lp.pv.toFixed(2)} ${esc(lp.unit)}</td>
            <td style="padding:5px 6px">${lp.sp.toFixed(2)}</td>
            <td style="padding:5px 6px">${lp.mv.toFixed(1)}%</td>
            <td style="padding:5px 6px">${lp.kp} / ${lp.tiSec}s / ${lp.tdSec}s</td>
            <td style="padding:5px 6px">IAE ${lp.iae.toFixed(1)} · OS ${lp.maxOvershootPct.toFixed(1)}%</td>
            <td style="padding:5px 6px;display:flex;gap:3px">
              <button type="button" data-tune-mode="${esc(lp.loopTag)}:MAN" style="padding:2px 5px;border-radius:4px;border:1px solid #475569;background:#0f172a;color:#fcd34d;font-size:10px;cursor:pointer">MAN</button>
              <button type="button" data-tune-mode="${esc(lp.loopTag)}:AUTO" style="padding:2px 5px;border-radius:4px;border:1px solid #475569;background:#0f172a;color:#6ee7b7;font-size:10px;cursor:pointer">AUTO</button>
              <button type="button" data-tune-step="${esc(lp.loopTag)}" style="padding:2px 5px;border-radius:4px;border:1px solid #38bdf8;background:#0c4a6e;color:#e0f2fe;font-size:10px;cursor:pointer">+10 SP</button>
            </td>
          </tr>`;
        })
        .join('');

      bodyHtml = `
        <div style="border:1px solid ${pal.border};border-radius:7px;overflow:auto;background:#0f172a">
          <table style="width:100%;border-collapse:collapse;font-size:11px;color:${pal.text}">
            <thead><tr style="background:#1e293b;text-align:left">
              <th style="padding:5px 6px">Loop</th><th style="padding:5px 6px">Mode</th><th style="padding:5px 6px">PV</th><th style="padding:5px 6px">SP</th><th style="padding:5px 6px">MV</th><th style="padding:5px 6px">Kp / Ti / Td</th><th style="padding:5px 6px">Step KPIs</th><th style="padding:5px 6px">Quick Control</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    }

    host.innerHTML = `
      <div class="dcs-console-root" style="background:${pal.surface};border:1px solid ${pal.border};border-radius:10px;padding:10px;color:${pal.text};font-family:system-ui,-apple-system,sans-serif">
        ${bannerHtml}
        ${opBarHtml}
        ${tabBarHtml}
        ${bodyHtml}
      </div>`;

    // Bind event listeners
    host.querySelectorAll('[data-dcs-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        session.activeTab = (btn.getAttribute('data-dcs-tab') as DcsUiSession['activeTab']) || 'mimics';
        render();
      });
    });
    host.querySelectorAll('[data-dcs-mimic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        session.activeMimicId = btn.getAttribute('data-dcs-mimic') || session.activeMimicId;
        render();
      });
    });
    host.querySelectorAll('[data-select-loop]').forEach((el) => {
      el.addEventListener('click', () => {
        const tag = el.getAttribute('data-select-loop');
        if (tag && engine.loops.has(tag)) {
          session.selectedLoopTag = tag;
          render();
        }
      });
    });
    host.querySelectorAll('[data-dcs-opmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const md = btn.getAttribute('data-dcs-opmode') as DcsOperationMode;
        if (md) {
          engine.setOperationMode(md);
          engine.step(0.5);
          render();
        }
      });
    });
    host.querySelectorAll('[data-dcs-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-dcs-act');
        if (act === 'toggleRun') {
          if (session.running) {
            stopSessionTimer(session);
          } else {
            session.running = true;
            session.timerId = window.setInterval(() => {
              if (!host.isConnected) {
                stopSessionTimer(session);
                return;
              }
              engine.step(0.5);
              render();
            }, Math.max(150, Math.min(1000, node.scanRateMs || 300)));
          }
          render();
        } else if (act === 'step10') {
          for (let i = 0; i < 20; i++) engine.step(0.5);
          render();
        } else if (act === 'bump') {
          const tgt = selLoop?.loopTag || loops[0]?.loopTag;
          if (tgt) {
            engine.injectDisturbance(tgt, 15);
            for (let i = 0; i < 10; i++) engine.step(0.5);
          }
          render();
        } else if (act === 'reset') {
          stopSessionTimer(session);
          engine.reset();
          for (let i = 0; i < 12; i++) engine.step(0.5);
          render();
        } else if (act === 'ackAll') {
          engine.ackAllAlarms();
          render();
        } else if (act === 'silence') {
          engine.silenced = !engine.silenced;
          render();
        } else if (act === 'resetTrips') {
          engine.resetTrips();
          render();
        } else if (act === 'exportCsv') {
          downloadCsv(`${node.plantName.replace(/[^a-zA-Z0-9_-]/g, '_')}_historian.csv`, engine.exportHistorianCsv());
        }
      });
    });

    // Faceplate controls
    if (selLoop) {
      host.querySelectorAll('[data-fp-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const md = btn.getAttribute('data-fp-mode') as DcsControllerMode;
          if (md) {
            engine.setLoopMode(selLoop.loopTag, md);
            engine.step(0.5);
            render();
          }
        });
      });
      const spInput = host.querySelector<HTMLInputElement>('[data-fp-sp]');
      spInput?.addEventListener('change', () => {
        engine.setSetpoint(selLoop.loopTag, Number(spInput.value));
        for (let i = 0; i < 6; i++) engine.step(0.5);
        render();
      });
      const mvInput = host.querySelector<HTMLInputElement>('[data-fp-mv]');
      mvInput?.addEventListener('change', () => {
        engine.setManualOutput(selLoop.loopTag, Number(mvInput.value));
        for (let i = 0; i < 6; i++) engine.step(0.5);
        render();
      });
      const kpEl = host.querySelector<HTMLInputElement>('[data-fp-kp]');
      const tiEl = host.querySelector<HTMLInputElement>('[data-fp-ti]');
      const tdEl = host.querySelector<HTMLInputElement>('[data-fp-td]');
      const onTuneChange = () => {
        engine.setTuning(selLoop.loopTag, Number(kpEl?.value ?? selLoop.kp), Number(tiEl?.value ?? selLoop.tiSec), Number(tdEl?.value ?? selLoop.tdSec));
        render();
      };
      kpEl?.addEventListener('change', onTuneChange);
      tiEl?.addEventListener('change', onTuneChange);
      tdEl?.addEventListener('change', onTuneChange);
      host.querySelector('[data-fp-disturb]')?.addEventListener('click', () => {
        engine.injectDisturbance(selLoop.loopTag, 12);
        for (let i = 0; i < 8; i++) engine.step(0.5);
        render();
      });
    }

    // Trend toggles
    host.querySelectorAll('[data-trend-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tag = btn.getAttribute('data-trend-toggle') || '';
        if (session.hiddenTags.has(tag)) session.hiddenTags.delete(tag);
        else session.hiddenTags.add(tag);
        render();
      });
    });
    host.querySelectorAll('[data-trend-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opt = btn.getAttribute('data-trend-opt');
        if (opt === 'sp') session.showSp = !session.showSp;
        if (opt === 'mv') session.showMv = !session.showMv;
        render();
      });
    });

    // Alarm actions
    host.querySelectorAll('[data-alarm-ack]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-alarm-ack');
        if (id) engine.ackAlarm(id);
        render();
      });
    });
    host.querySelectorAll('[data-alarm-shelve]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-alarm-shelve');
        if (id) {
          const cur = engine.alarms.get(id);
          engine.shelveAlarm(id, cur?.state !== 'SHELVED');
        }
        render();
      });
    });

    // Tuning table quick controls
    host.querySelectorAll('[data-tune-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [tag, md] = (btn.getAttribute('data-tune-mode') || '').split(':');
        if (tag && md) {
          engine.setLoopMode(tag, md as DcsControllerMode);
          engine.step(0.5);
          render();
        }
      });
    });
    host.querySelectorAll('[data-tune-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tag = btn.getAttribute('data-tune-step');
        if (tag) {
          const lp = engine.loops.get(tag);
          if (lp) {
            engine.setSetpoint(tag, lp.sp + 10);
            for (let i = 0; i < 12; i++) engine.step(0.5);
          }
          render();
        }
      });
    });
  };

  render();
}

export function mountHmiTrendHistorianControl(
  host: HTMLElement,
  node: HmiTrendHistorianNode,
  graph: SpecGraph,
  _env?: Record<string, unknown>
): void {
  const cacheKey = `dcs_trend:${node.id}`;
  const session = getOrCreateSession(cacheKey, graph, 'trends', 'NORMAL_AUTO');

  const render = () => {
    if (!host.isConnected) {
      stopSessionTimer(session);
      return;
    }
    const { engine } = session;
    const loops = Array.from(engine.loops.values());
    const statsRows = Array.from(engine.historian.values())
      .map((s) => s.getStats())
      .map(
        (st) => `
        <tr style="border-top:1px solid #1e293b">
          <td style="padding:4px 6px;font-weight:600">${esc(st.tag)}</td>
          <td style="padding:4px 6px">${st.last}</td>
          <td style="padding:4px 6px">${st.min} / ${st.max}</td>
          <td style="padding:4px 6px">${st.avg} ± ${st.stdDev}</td>
          <td style="padding:4px 6px">${st.archivedSamples}/${st.rawSamples} (${st.compressionPct}% SDT)</td>
        </tr>`
      )
      .join('');

    host.innerHTML = `
      <div class="dcs-trend-root" style="background:#0b1120;border:1px solid #334155;border-radius:10px;padding:10px;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
          <div>
            <strong style="font-size:12.5px">📈 ${esc(node.title || node.name)}</strong>
            <span style="font-size:11px;color:#94a3b8"> · Window ${node.timeWindowSec}s · t=${engine.simTimeSec.toFixed(1)}s</span>
          </div>
          <div style="display:flex;gap:5px">
            <button type="button" data-tr-act="step10" style="padding:3px 8px;border-radius:5px;border:1px solid #38bdf8;background:#0c4a6e;color:#e0f2fe;font-size:11px;cursor:pointer">⏭ +10s</button>
            ${node.allowExportCsv !== false ? `<button type="button" data-tr-act="csv" style="padding:3px 8px;border-radius:5px;border:1px solid #10b981;background:#064e3b;color:#a7f3d0;font-size:11px;cursor:pointer">⬇ CSV</button>` : ''}
          </div>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px">
          ${loops
            .map((lp) => {
              const on = !session.hiddenTags.has(lp.loopTag);
              return `<button type="button" data-tr-tag="${esc(lp.loopTag)}" style="padding:2px 7px;border-radius:5px;border:1px solid ${on ? '#38bdf8' : '#475569'};background:${on ? '#0c4a6e' : '#0f172a'};color:#e2e8f0;font-size:11px;cursor:pointer">${on ? '✓' : '○'} ${esc(lp.loopTag)}</button>`;
            })
            .join('')}
        </div>
        ${renderTrendChartSvg(engine, session.hiddenTags, true, true, 660, 210)}
        ${
          node.showStatsTable !== false
            ? `<div style="overflow:auto;margin-top:8px;border:1px solid #334155;border-radius:7px;background:#0f172a">
                <table style="width:100%;border-collapse:collapse;font-size:11px;color:#e2e8f0">
                  <thead><tr style="background:#1e293b;text-align:left"><th style="padding:4px 6px">Tag</th><th style="padding:4px 6px">Last</th><th style="padding:4px 6px">Min / Max</th><th style="padding:4px 6px">Avg ± σ</th><th style="padding:4px 6px">SDT Compression</th></tr></thead>
                  <tbody>${statsRows}</tbody>
                </table>
              </div>`
            : ''
        }
      </div>`;

    host.querySelector('[data-tr-act="step10"]')?.addEventListener('click', () => {
      for (let i = 0; i < 20; i++) engine.step(0.5);
      render();
    });
    host.querySelector('[data-tr-act="csv"]')?.addEventListener('click', () => {
      downloadCsv(`${node.name}_trends.csv`, engine.exportHistorianCsv());
    });
    host.querySelectorAll('[data-tr-tag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tag = btn.getAttribute('data-tr-tag') || '';
        if (session.hiddenTags.has(tag)) session.hiddenTags.delete(tag);
        else session.hiddenTags.add(tag);
        render();
      });
    });
  };

  render();
}
