import { ExprEngine } from '../expr/index.js';
import type {
  DcsAlarmAtomNode,
  DcsAlarmPriority,
  DcsControlLoopNode,
  DcsControllerMode,
  DcsHistorianNode,
  DcsInterlockAtomNode,
  DcsMimicAtomNode,
  DcsMimicScreenNode,
  DcsOperationMode,
  DcsPidControllerNode,
  DcsProcessPlantNode,
  DcsSignalAtomNode,
  DcsTagAtomNode,
  GraphNode,
  HmiDcsConsoleNode,
  HmiTrendHistorianNode,
  SpecGraph
} from '../types.js';

/* =========================================================================
 * 1. EFFECTIVE DCS / SCADA / HMI GRAPH COMPILER
 * ========================================================================= */

export interface CompiledDcsLoop {
  loopTag: string;
  title: string;
  topology: DcsControlLoopNode['topology'];
  scanRateMs: number;
  masterLoopTag?: string;
  pid: DcsPidControllerNode;
  plant: DcsProcessPlantNode;
  tag?: DcsTagAtomNode;
  signalChain: DcsSignalAtomNode[];
  alarms: DcsAlarmAtomNode[];
  interlocks: DcsInterlockAtomNode[];
}

export interface CompiledDcsMimic {
  mimicId: string;
  title: string;
  areaName: string;
  level: DcsMimicScreenNode['level'];
  bgStyle: DcsMimicScreenNode['bgStyle'];
  symbols: DcsMimicAtomNode[];
}

export interface EffectiveDcsGraph {
  tags: DcsTagAtomNode[];
  signals: DcsSignalAtomNode[];
  interlocks: DcsInterlockAtomNode[];
  alarms: DcsAlarmAtomNode[];
  mimicAtoms: DcsMimicAtomNode[];
  pids: DcsPidControllerNode[];
  plants: DcsProcessPlantNode[];
  loopNodes: DcsControlLoopNode[];
  historians: DcsHistorianNode[];
  mimicScreenNodes: DcsMimicScreenNode[];
  consoles: HmiDcsConsoleNode[];
  trendViews: HmiTrendHistorianNode[];
  loops: CompiledDcsLoop[];
  mimics: CompiledDcsMimic[];
  allNodes: GraphNode[];
}

export function compileEffectiveDcsGraph(graph: Pick<SpecGraph, 'nodes' | 'edges'>): EffectiveDcsGraph {
  const res: EffectiveDcsGraph = {
    tags: [],
    signals: [],
    interlocks: [],
    alarms: [],
    mimicAtoms: [],
    pids: [],
    plants: [],
    loopNodes: [],
    historians: [],
    mimicScreenNodes: [],
    consoles: [],
    trendViews: [],
    loops: [],
    mimics: [],
    allNodes: []
  };

  const seen = new Set<string>();
  const walk = (nodes: readonly GraphNode[], depth: number) => {
    if (depth > 6) return;
    for (const n of nodes) {
      if (!seen.has(n.id)) {
        seen.add(n.id);
        if (n.kind === 'dcs_tag_atom') { res.tags.push(n); res.allNodes.push(n); }
        else if (n.kind === 'dcs_signal_atom') { res.signals.push(n); res.allNodes.push(n); }
        else if (n.kind === 'dcs_interlock_atom') { res.interlocks.push(n); res.allNodes.push(n); }
        else if (n.kind === 'dcs_alarm_atom') { res.alarms.push(n); res.allNodes.push(n); }
        else if (n.kind === 'dcs_mimic_atom') { res.mimicAtoms.push(n); res.allNodes.push(n); }
        else if (n.kind === 'dcs_pid_controller') { res.pids.push(n); res.allNodes.push(n); }
        else if (n.kind === 'dcs_process_plant') { res.plants.push(n); res.allNodes.push(n); }
        else if (n.kind === 'dcs_control_loop') { res.loopNodes.push(n); res.allNodes.push(n); }
        else if (n.kind === 'dcs_historian') { res.historians.push(n); res.allNodes.push(n); }
        else if (n.kind === 'dcs_mimic_screen') { res.mimicScreenNodes.push(n); res.allNodes.push(n); }
        else if (n.kind === 'hmi_dcs_console') { res.consoles.push(n); res.allNodes.push(n); }
        else if (n.kind === 'hmi_trend_historian') { res.trendViews.push(n); res.allNodes.push(n); }
      }
      if ('subGraph' in n && n.subGraph?.nodes?.length) {
        walk(n.subGraph.nodes, depth + 1);
      }
    }
  };
  walk(graph.nodes, 0);

  // Compile loops from explicit dcs_control_loop nodes (including embedded subGraphs!) or standalone PID/Plant pairs
  const usedPids = new Set<string>();
  const defaultPlantFor = (tag: string, unit: string): DcsProcessPlantNode => ({
    id: `auto_plant_${tag}`,
    category: 'viewmodel',
    kind: 'dcs_process_plant',
    name: `${tag}_Plant`,
    plantTag: tag,
    modelKind: 'fopdt',
    processGain: 1.5,
    tauSec: 8,
    deadTimeSec: 0.5,
    ambientPv: 20,
    disturbanceLoad: 0,
    pvMin: 0,
    pvMax: 200,
    unit,
    x: 0,
    y: 0
  });
  const defaultPidFor = (tag: string, unit: string, mode: DcsControllerMode): DcsPidControllerNode => ({
    id: `auto_pid_${tag}`,
    category: 'viewmodel',
    kind: 'dcs_pid_controller',
    name: `${tag}_PID`,
    controllerTag: tag,
    mode,
    actionDir: 'reverse',
    kp: 1.8,
    tiSec: 10,
    tdSec: 1.2,
    sp: 80,
    mvManual: 45,
    mvMin: 0,
    mvMax: 100,
    derivOnPv: true,
    derivFilterN: 8,
    trackingGain: 0.5,
    unit,
    x: 0,
    y: 0
  });

  for (const ln of res.loopNodes) {
    const subNodes = ln.subGraph?.nodes || [];
    const subPid = subNodes.find((n): n is DcsPidControllerNode => n.kind === 'dcs_pid_controller');
    const subPlant = subNodes.find((n): n is DcsProcessPlantNode => n.kind === 'dcs_process_plant');
    const subTag = subNodes.find((n): n is DcsTagAtomNode => n.kind === 'dcs_tag_atom');
    const subSignals = subNodes.filter((n): n is DcsSignalAtomNode => n.kind === 'dcs_signal_atom');
    const subAlarms = subNodes.filter((n): n is DcsAlarmAtomNode => n.kind === 'dcs_alarm_atom');
    const subInterlocks = subNodes.filter((n): n is DcsInterlockAtomNode => n.kind === 'dcs_interlock_atom');

    const matchedPid =
      subPid ||
      res.pids.find((p) => p.controllerTag === ln.loopTag) ||
      defaultPidFor(ln.loopTag, subTag?.unit || '%', ln.topology === 'open_manual' ? 'MAN' : ln.topology === 'closed_cascade' ? 'CAS' : 'AUTO');
    usedPids.add(matchedPid.id);

    const matchedPlant =
      subPlant ||
      res.plants.find((p) => p.plantTag === ln.loopTag || p.plantTag === matchedPid.controllerTag) ||
      defaultPlantFor(ln.loopTag, matchedPid.unit);

    const matchedTag = subTag || res.tags.find((t) => t.tagId === ln.loopTag);
    const matchedAlarms = [
      ...subAlarms,
      ...res.alarms.filter((a) => a.tagRef === ln.loopTag && !subAlarms.some((sa) => sa.id === a.id))
    ];
    const matchedInterlocks = [...subInterlocks];

    res.loops.push({
      loopTag: ln.loopTag,
      title: ln.title || ln.name,
      topology: ln.topology,
      scanRateMs: Math.max(10, ln.scanRateMs || 100),
      masterLoopTag: ln.masterLoopTag,
      pid: matchedPid,
      plant: matchedPlant,
      tag: matchedTag,
      signalChain: subSignals,
      alarms: matchedAlarms,
      interlocks: matchedInterlocks
    });
  }

  // Also include any standalone PID controllers not already wrapped inside a dcs_control_loop
  for (const pid of res.pids) {
    if (usedPids.has(pid.id)) continue;
    const plant = res.plants.find((p) => p.plantTag === pid.controllerTag) || res.plants[0] || defaultPlantFor(pid.controllerTag, pid.unit);
    const tag = res.tags.find((t) => t.tagId === pid.controllerTag);
    const alarms = res.alarms.filter((a) => a.tagRef === pid.controllerTag);
    res.loops.push({
      loopTag: pid.controllerTag,
      title: pid.name,
      topology: pid.mode === 'MAN' ? 'open_manual' : pid.mode === 'CAS' ? 'closed_cascade' : 'closed_auto',
      scanRateMs: 100,
      pid,
      plant,
      tag,
      signalChain: [],
      alarms,
      interlocks: []
    });
  }

  // Compile mimic screens
  for (const ms of res.mimicScreenNodes) {
    const subSyms = (ms.subGraph?.nodes || []).filter((n): n is DcsMimicAtomNode => n.kind === 'dcs_mimic_atom');
    const wiredSyms = graph.edges
      .filter((e) => e.toNode === ms.id && e.toPort === 'symbols')
      .map((e) => graph.nodes.find((n) => n.id === e.fromNode))
      .filter((n): n is DcsMimicAtomNode => Boolean(n && n.kind === 'dcs_mimic_atom'));
    const allSyms = [...subSyms, ...wiredSyms.filter((w) => !subSyms.some((s) => s.id === w.id))];
    res.mimics.push({
      mimicId: ms.mimicId,
      title: ms.title || ms.name,
      areaName: ms.areaName || 'Plant Area',
      level: ms.level,
      bgStyle: ms.bgStyle,
      symbols: allSyms
    });
  }

  if (res.mimics.length === 0 && res.mimicAtoms.length > 0) {
    res.mimics.push({
      mimicId: 'MIMIC-L1',
      title: 'L1 Plant Overview Mimic',
      areaName: 'Main Process Unit',
      level: 'L1_Overview',
      bgStyle: 'isa101_gray',
      symbols: res.mimicAtoms
    });
  }

  return res;
}

/* =========================================================================
 * 2. HIGH-PERFORMANCE SIGNAL PROCESSING PRIMITIVE EVALUATOR
 * ========================================================================= */

export interface DcsSignalAtomState {
  prevIn: number;
  prevOut: number;
  integrator: number;
  delayBuf: Float64Array;
  delayHead: number;
}

export function createSignalAtomState(deadTimeSamples = 16): DcsSignalAtomState {
  return {
    prevIn: 0,
    prevOut: 0,
    integrator: 0,
    delayBuf: new Float64Array(Math.max(1, deadTimeSamples)),
    delayHead: 0
  };
}

export function stepDcsSignalAtom(
  node: DcsSignalAtomNode,
  st: DcsSignalAtomState,
  input: number,
  input2: number,
  dtSec: number,
  simTimeSec: number
): number {
  const dt = Math.max(0.001, dtSec);
  const gain = Number.isFinite(node.gain) ? node.gain : 1;
  const tau = Math.max(0.001, node.tauSec || 1);
  const bias = node.bias ?? 0;
  let out = input;

  switch (node.opKind) {
    case 'first_order_lag': {
      const alpha = 1 - Math.exp(-dt / tau);
      out = st.prevOut + alpha * (gain * input + bias - st.prevOut);
      break;
    }
    case 'lead_lag': {
      const lead = node.leadSec ?? 0.5;
      const alpha = dt / (tau + dt);
      const deriv = (input - st.prevIn) / dt;
      out = st.prevOut + alpha * (gain * (input + lead * deriv) + bias - st.prevOut);
      break;
    }
    case 'integrator': {
      st.integrator += gain * input * dt;
      if (node.minLimit !== undefined) st.integrator = Math.max(node.minLimit, st.integrator);
      if (node.maxLimit !== undefined) st.integrator = Math.min(node.maxLimit, st.integrator);
      out = st.integrator + bias;
      break;
    }
    case 'derivative': {
      const rawDeriv = (input - st.prevIn) / dt;
      const alpha = dt / (tau + dt);
      out = st.prevOut + alpha * (gain * rawDeriv - st.prevOut);
      break;
    }
    case 'dead_time': {
      const len = st.delayBuf.length;
      const delayed = st.delayBuf[st.delayHead];
      st.delayBuf[st.delayHead] = input;
      st.delayHead = (st.delayHead + 1) % len;
      out = gain * delayed + bias;
      break;
    }
    case 'rate_limiter': {
      const maxDelta = Math.max(0.01, (node.rateLimitPerSec ?? 20) * dt);
      const diff = input - st.prevOut;
      out = st.prevOut + Math.max(-maxDelta, Math.min(maxDelta, diff));
      break;
    }
    case 'clamp_limit': {
      const lo = node.minLimit ?? 0;
      const hi = node.maxLimit ?? 100;
      out = Math.max(lo, Math.min(hi, gain * input + bias));
      break;
    }
    case 'scale_linear':
      out = gain * input + bias;
      break;
    case 'high_select':
      out = Math.max(input, input2);
      break;
    case 'low_select':
      out = Math.min(input, input2);
      break;
    case 'median_3': {
      const mid = [input, input2, st.prevIn].sort((a, b) => a - b)[1];
      out = mid;
      break;
    }
    case 'sqrt_flow':
      out = gain * Math.sqrt(Math.max(0, input)) + bias;
      break;
    case 'ramp_gen':
      out = Math.min(node.maxLimit ?? 100, bias + gain * simTimeSec);
      break;
    case 'step_gen':
      out = simTimeSec >= (node.deadTimeSec ?? 2) ? gain + bias : bias;
      break;
    case 'sine_disturb':
      out = bias + gain * Math.sin(2 * Math.PI * (node.freqHz ?? 0.1) * simTimeSec);
      break;
    case 'pulse_pwm': {
      const period = 1 / Math.max(0.01, node.freqHz ?? 0.25);
      const duty = Math.max(0, Math.min(1, input / 100));
      out = (simTimeSec % period) < duty * period ? (node.maxLimit ?? 100) : (node.minLimit ?? 0);
      break;
    }
  }

  st.prevIn = input;
  st.prevOut = out;
  return out;
}

/* =========================================================================
 * 3. SWINGING-DOOR TRENDING (SDT) HIGH-PERFORMANCE RING-BUFFER HISTORIAN
 * ========================================================================= */

export interface HistorianSeriesStats {
  tag: string;
  count: number;
  rawSamples: number;
  archivedSamples: number;
  compressionPct: number;
  min: number;
  max: number;
  avg: number;
  stdDev: number;
  last: number;
}

export class SwingingDoorSeries {
  readonly tag: string;
  readonly capacity: number;
  readonly compressionDev: number;
  readonly enableSdt: boolean;
  private readonly ts: Float64Array;
  private readonly vals: Float64Array;
  private head = 0;
  private count = 0;
  private rawSamples = 0;

  // Swinging-door corridor state
  private anchorT = 0;
  private anchorV = 0;
  private lastT = 0;
  private lastV = 0;
  private slopeMax = Infinity;
  private slopeMin = -Infinity;
  private hasAnchor = false;

  constructor(tag: string, capacity = 1200, compressionDev = 0.25, enableSdt = true) {
    this.tag = tag;
    this.capacity = Math.max(32, capacity);
    this.compressionDev = Math.max(0, compressionDev);
    this.enableSdt = enableSdt;
    this.ts = new Float64Array(this.capacity);
    this.vals = new Float64Array(this.capacity);
  }

  private pushPoint(t: number, v: number): void {
    this.ts[this.head] = t;
    this.vals[this.head] = v;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
  }

  record(t: number, v: number): void {
    this.rawSamples++;
    if (!this.enableSdt || this.compressionDev <= 0) {
      this.pushPoint(t, v);
      this.lastT = t;
      this.lastV = v;
      return;
    }
    if (!this.hasAnchor) {
      this.anchorT = t;
      this.anchorV = v;
      this.lastT = t;
      this.lastV = v;
      this.hasAnchor = true;
      this.pushPoint(t, v);
      return;
    }
    const dt = t - this.anchorT;
    if (dt <= 0) {
      this.lastT = t;
      this.lastV = v;
      return;
    }
    const upper = (v + this.compressionDev - this.anchorV) / dt;
    const lower = (v - this.compressionDev - this.anchorV) / dt;
    const nextMax = Math.min(this.slopeMax, upper);
    const nextMin = Math.max(this.slopeMin, lower);

    if (nextMin > nextMax) {
      // Corridor broken: archive previous point and start new door!
      this.pushPoint(this.lastT, this.lastV);
      this.anchorT = this.lastT;
      this.anchorV = this.lastV;
      const dt2 = Math.max(1e-6, t - this.anchorT);
      this.slopeMax = (v + this.compressionDev - this.anchorV) / dt2;
      this.slopeMin = (v - this.compressionDev - this.anchorV) / dt2;
    } else {
      this.slopeMax = nextMax;
      this.slopeMin = nextMin;
    }
    this.lastT = t;
    this.lastV = v;
  }

  getPoints(maxPoints = this.capacity): Array<{ t: number; v: number }> {
    const out: Array<{ t: number; v: number }> = [];
    const n = Math.min(this.count, maxPoints);
    const start = (this.head - n + this.capacity) % this.capacity;
    for (let i = 0; i < n; i++) {
      const idx = (start + i) % this.capacity;
      out.push({ t: this.ts[idx], v: this.vals[idx] });
    }
    // Always append latest live point for crisp trend tip
    if (this.hasAnchor && (out.length === 0 || out[out.length - 1].t < this.lastT)) {
      out.push({ t: this.lastT, v: this.lastV });
    }
    return out;
  }

  getStats(): HistorianSeriesStats {
    const pts = this.getPoints();
    if (pts.length === 0) {
      return {
        tag: this.tag,
        count: 0,
        rawSamples: this.rawSamples,
        archivedSamples: this.count,
        compressionPct: 0,
        min: 0,
        max: 0,
        avg: 0,
        stdDev: 0,
        last: 0
      };
    }
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    for (const p of pts) {
      if (p.v < min) min = p.v;
      if (p.v > max) max = p.v;
      sum += p.v;
    }
    const avg = sum / pts.length;
    let sq = 0;
    for (const p of pts) {
      const d = p.v - avg;
      sq += d * d;
    }
    const stdDev = Math.sqrt(sq / pts.length);
    const compPct = this.rawSamples > 0 ? Math.max(0, Math.round((1 - this.count / this.rawSamples) * 1000) / 10) : 0;
    return {
      tag: this.tag,
      count: pts.length,
      rawSamples: this.rawSamples,
      archivedSamples: this.count,
      compressionPct: compPct,
      min: Math.round(min * 100) / 100,
      max: Math.round(max * 100) / 100,
      avg: Math.round(avg * 100) / 100,
      stdDev: Math.round(stdDev * 100) / 100,
      last: Math.round(pts[pts.length - 1].v * 100) / 100
    };
  }
}

/* =========================================================================
 * 4. FULL DCS RUNTIME ENGINE (OPEN/CLOSED LOOPS, ISA-18.2 ALARMS, SIS, HISTORIAN)
 * ========================================================================= */

export type DcsAlarmLifecycleState = 'NORMAL' | 'UNACK_ACTIVE' | 'ACK_ACTIVE' | 'RTN_UNACK' | 'SHELVED';

export interface LiveDcsAlarm {
  alarmId: string;
  tagRef: string;
  condition: DcsAlarmAtomNode['condition'];
  priority: DcsAlarmPriority;
  limitValue: number;
  deadband: number;
  message: string;
  state: DcsAlarmLifecycleState;
  activeSinceSec: number | null;
  currentPv: number;
}

export interface LiveDcsAlarmEvent {
  timeSec: number;
  alarmId: string;
  tagRef: string;
  priority: DcsAlarmPriority;
  transition: string;
  message: string;
  pv: number;
}

export interface LiveDcsInterlockState {
  interlockId: string;
  name: string;
  logicKind: DcsInterlockAtomNode['logicKind'];
  silLevel: DcsInterlockAtomNode['silLevel'];
  tripped: boolean;
  bypassed: boolean;
  firstOutLatched: boolean;
  safeOutput: number;
  expr: string;
}

export interface LiveDcsLoopState {
  loopTag: string;
  title: string;
  unit: string;
  topology: DcsControlLoopNode['topology'];
  mode: DcsControllerMode;
  masterLoopTag?: string;
  pv: number;
  sp: number;
  mv: number;
  mvManual: number;
  kp: number;
  tiSec: number;
  tdSec: number;
  mvMin: number;
  mvMax: number;
  pvMin: number;
  pvMax: number;
  actionDir: 'reverse' | 'direct';
  disturbance: number;
  // Internal PID & plant states
  integral: number;
  derivFiltered: number;
  prevPv: number;
  prevErr: number;
  plantState: number;
  deadBuf: Float64Array;
  deadHead: number;
  // Step response KPIs
  iae: number;
  ise: number;
  maxOvershootPct: number;
  lastSpStep: number;
  trippedBySis: boolean;
  signalStates: DcsSignalAtomState[];
}

export class DcsRuntimeEngine {
  readonly compiled: EffectiveDcsGraph;
  readonly loops = new Map<string, LiveDcsLoopState>();
  readonly alarms = new Map<string, LiveDcsAlarm>();
  readonly interlocks = new Map<string, LiveDcsInterlockState>();
  readonly historian = new Map<string, SwingingDoorSeries>();
  readonly alarmJournal: LiveDcsAlarmEvent[] = [];

  simTimeSec = 0;
  scanCount = 0;
  operationMode: DcsOperationMode = 'NORMAL_AUTO';
  silenced = false;
  firstOutTripId: string | null = null;
  private noiseSeed = 1337;

  constructor(graph: Pick<SpecGraph, 'nodes' | 'edges'>, defaultOpMode: DcsOperationMode = 'NORMAL_AUTO') {
    this.compiled = compileEffectiveDcsGraph(graph);
    this.operationMode = defaultOpMode;
    this.reset();
  }

  private nextNoise(): number {
    // Deterministic fast LCG in [-1, 1]
    this.noiseSeed = (this.noiseSeed * 1664525 + 1013904223) >>> 0;
    return (this.noiseSeed / 0xffffffff) * 2 - 1;
  }

  reset(): void {
    this.simTimeSec = 0;
    this.scanCount = 0;
    this.silenced = false;
    this.firstOutTripId = null;
    this.alarmJournal.length = 0;
    this.loops.clear();
    this.alarms.clear();
    this.interlocks.clear();
    this.historian.clear();

    const histNode = this.compiled.historians[0];
    const capacity = histNode?.retentionPoints || 1200;
    const compDev = histNode?.compressionDev ?? 0.25;
    const enableSdt = histNode?.enableSdtCompression ?? true;

    for (const lp of this.compiled.loops) {
      const initPv = lp.tag?.initValue ?? lp.plant.ambientPv + lp.plant.processGain * lp.pid.mvManual * 0.5;
      const dtBase = Math.max(0.05, lp.scanRateMs / 1000);
      const deadSamples = Math.max(1, Math.round((lp.plant.deadTimeSec || 0) / dtBase));
      const deadBuf = new Float64Array(deadSamples);
      deadBuf.fill(lp.pid.mvManual);

      const st: LiveDcsLoopState = {
        loopTag: lp.loopTag,
        title: lp.title,
        unit: lp.pid.unit || lp.plant.unit || '%',
        topology: lp.topology,
        mode: lp.pid.mode,
        masterLoopTag: lp.masterLoopTag,
        pv: initPv,
        sp: lp.pid.sp,
        mv: lp.pid.mvManual,
        mvManual: lp.pid.mvManual,
        kp: lp.pid.kp,
        tiSec: lp.pid.tiSec,
        tdSec: lp.pid.tdSec,
        mvMin: lp.pid.mvMin,
        mvMax: lp.pid.mvMax,
        pvMin: lp.plant.pvMin,
        pvMax: lp.plant.pvMax,
        actionDir: lp.pid.actionDir,
        disturbance: lp.plant.disturbanceLoad || 0,
        integral: lp.pid.mvManual,
        derivFiltered: 0,
        prevPv: initPv,
        prevErr: lp.pid.sp - initPv,
        plantState: initPv,
        deadBuf,
        deadHead: 0,
        iae: 0,
        ise: 0,
        maxOvershootPct: 0,
        lastSpStep: lp.pid.sp,
        trippedBySis: false,
        signalStates: lp.signalChain.map(() => createSignalAtomState(8))
      };
      this.loops.set(lp.loopTag, st);

      // Register PV, SP, MV historian series
      this.historian.set(`${lp.loopTag}.PV`, new SwingingDoorSeries(`${lp.loopTag}.PV`, capacity, compDev, enableSdt));
      this.historian.set(`${lp.loopTag}.SP`, new SwingingDoorSeries(`${lp.loopTag}.SP`, capacity, compDev * 0.5, enableSdt));
      this.historian.set(`${lp.loopTag}.MV`, new SwingingDoorSeries(`${lp.loopTag}.MV`, capacity, compDev, enableSdt));
      this.historian.get(`${lp.loopTag}.PV`)!.record(0, st.pv);
      this.historian.get(`${lp.loopTag}.SP`)!.record(0, st.sp);
      this.historian.get(`${lp.loopTag}.MV`)!.record(0, st.mv);
    }

    for (const a of this.compiled.alarms) {
      this.alarms.set(a.alarmId, {
        alarmId: a.alarmId,
        tagRef: a.tagRef,
        condition: a.condition,
        priority: a.priority,
        limitValue: a.limitValue,
        deadband: a.deadband,
        message: a.message,
        state: 'NORMAL',
        activeSinceSec: null,
        currentPv: this.loops.get(a.tagRef)?.pv ?? 0
      });
    }

    for (const il of this.compiled.interlocks) {
      this.interlocks.set(il.interlockId, {
        interlockId: il.interlockId,
        name: il.name,
        logicKind: il.logicKind,
        silLevel: il.silLevel,
        tripped: false,
        bypassed: Boolean(il.bypassed),
        firstOutLatched: false,
        safeOutput: il.safeOutput,
        expr: il.expr
      });
    }
  }

  /** Switch global plant operation mode (Open-Loop Manual, Closed-Loop Auto, Cascade, Maintenance Sim, Emergency Trip). */
  setOperationMode(mode: DcsOperationMode): void {
    this.operationMode = mode;
    for (const lp of this.loops.values()) {
      if (mode === 'OPEN_LOOP_MAN') {
        lp.mvManual = lp.mv; // Bumpless track
        lp.mode = 'MAN';
        lp.trippedBySis = false;
      } else if (mode === 'NORMAL_AUTO') {
        lp.integral = lp.mv; // Bumpless transfer into AUTO!
        lp.mode = lp.topology === 'open_manual' ? 'MAN' : 'AUTO';
        lp.trippedBySis = false;
      } else if (mode === 'CASCADE_OPT') {
        lp.integral = lp.mv;
        lp.mode = lp.masterLoopTag ? 'CAS' : 'AUTO';
        lp.trippedBySis = false;
      } else if (mode === 'EMERGENCY_TRIP') {
        lp.mode = 'TRIP';
        lp.mv = lp.mvMin;
        lp.trippedBySis = true;
      } else if (mode === 'MAINTENANCE_SIM') {
        lp.trippedBySis = false;
      }
    }
  }

  /** Bumpless per-loop mode change (`MAN` <-> `AUTO` <-> `CAS`). */
  setLoopMode(loopTag: string, mode: DcsControllerMode): void {
    const lp = this.loops.get(loopTag);
    if (!lp) return;
    if (mode === 'MAN') {
      lp.mvManual = lp.mv;
    } else if (mode === 'AUTO' || mode === 'CAS') {
      lp.integral = lp.mv; // Bumpless transfer!
      lp.trippedBySis = false;
    }
    lp.mode = mode;
  }

  setSetpoint(loopTag: string, sp: number): void {
    const lp = this.loops.get(loopTag);
    if (!lp) return;
    lp.sp = Math.max(lp.pvMin, Math.min(lp.pvMax, sp));
    lp.lastSpStep = lp.sp;
    lp.maxOvershootPct = 0;
  }

  setManualOutput(loopTag: string, mv: number): void {
    const lp = this.loops.get(loopTag);
    if (!lp) return;
    lp.mvManual = Math.max(lp.mvMin, Math.min(lp.mvMax, mv));
    if (lp.mode === 'MAN') lp.mv = lp.mvManual;
  }

  setTuning(loopTag: string, kp: number, tiSec: number, tdSec: number): void {
    const lp = this.loops.get(loopTag);
    if (!lp) return;
    if (Number.isFinite(kp)) lp.kp = kp;
    if (Number.isFinite(tiSec) && tiSec >= 0) lp.tiSec = tiSec;
    if (Number.isFinite(tdSec) && tdSec >= 0) lp.tdSec = tdSec;
  }

  injectDisturbance(loopTag: string, deltaLoad: number): void {
    const lp = this.loops.get(loopTag);
    if (!lp) return;
    lp.disturbance += deltaLoad;
  }

  ackAlarm(alarmId: string): void {
    const a = this.alarms.get(alarmId);
    if (!a) return;
    if (a.state === 'UNACK_ACTIVE') {
      a.state = 'ACK_ACTIVE';
      this.alarmJournal.unshift({ timeSec: this.simTimeSec, alarmId: a.alarmId, tagRef: a.tagRef, priority: a.priority, transition: 'ACK', message: a.message, pv: a.currentPv });
    } else if (a.state === 'RTN_UNACK') {
      a.state = 'NORMAL';
      this.alarmJournal.unshift({ timeSec: this.simTimeSec, alarmId: a.alarmId, tagRef: a.tagRef, priority: a.priority, transition: 'ACK_RTN', message: a.message, pv: a.currentPv });
    }
    if (this.alarmJournal.length > 120) this.alarmJournal.length = 120;
  }

  ackAllAlarms(): void {
    for (const a of this.alarms.values()) this.ackAlarm(a.alarmId);
  }

  shelveAlarm(alarmId: string, shelved: boolean): void {
    const a = this.alarms.get(alarmId);
    if (!a) return;
    a.state = shelved ? 'SHELVED' : 'NORMAL';
  }

  resetTrips(): void {
    this.firstOutTripId = null;
    for (const il of this.interlocks.values()) {
      il.tripped = false;
      il.firstOutLatched = false;
    }
    for (const lp of this.loops.values()) {
      lp.trippedBySis = false;
      if (lp.mode === 'TRIP') {
        lp.mode = 'AUTO';
        lp.integral = lp.mv;
      }
    }
    if (this.operationMode === 'EMERGENCY_TRIP') {
      this.operationMode = 'NORMAL_AUTO';
    }
  }

  /** Advance the entire DCS plant, signal chains, open/closed PID loops, SIS interlocks, alarms & historian by `dtSec`. */
  step(dtSec = 0.2): void {
    const dt = Math.max(0.01, Math.min(2.0, dtSec));
    this.simTimeSec = Math.round((this.simTimeSec + dt) * 1000) / 1000;
    this.scanCount++;

    // 1. Evaluate Safety Interlocks (SIS)
    let globalTrip = this.operationMode === 'EMERGENCY_TRIP';
    const envVars: Record<string, number | boolean> = {};
    for (const lp of this.loops.values()) {
      envVars[lp.loopTag.replace(/[^a-zA-Z0-9_]/g, '_')] = lp.pv;
    }
    const firstLoop = this.loops.values().next().value as LiveDcsLoopState | undefined;
    envVars.pv = firstLoop?.pv ?? 0;
    envVars.sp = firstLoop?.sp ?? 0;
    envVars.mv = firstLoop?.mv ?? 0;

    for (const il of this.interlocks.values()) {
      if (il.bypassed) {
        il.tripped = false;
        continue;
      }
      let cond = false;
      try {
        cond = Boolean(ExprEngine.evaluate(ExprEngine.parse(il.expr), envVars));
      } catch {
        cond = false;
      }
      if (cond) {
        il.tripped = true;
        if (!this.firstOutTripId) {
          this.firstOutTripId = il.interlockId;
          il.firstOutLatched = true;
        }
        globalTrip = true;
      } else if (il.logicKind !== 'trip_latch' && il.logicKind !== 'first_out') {
        il.tripped = false;
      }
    }

    // 2. Step each Control Loop (Cascade master -> slave order)
    for (const spec of this.compiled.loops) {
      const lp = this.loops.get(spec.loopTag)!;

      // Cascade remote setpoint from master loop MV!
      if (lp.mode === 'CAS' && lp.masterLoopTag) {
        const master = this.loops.get(lp.masterLoopTag);
        if (master) {
          const frac = (master.mv - master.mvMin) / Math.max(1e-6, master.mvMax - master.mvMin);
          lp.sp = lp.pvMin + frac * (lp.pvMax - lp.pvMin);
        }
      }

      // Compute Controller Output (MV)
      if (globalTrip || lp.mode === 'TRIP') {
        lp.trippedBySis = true;
        lp.mv = lp.mvMin;
      } else if (lp.mode === 'MAN') {
        // OPEN LOOP: direct manual output, integrator tracks MV for bumpless transfer!
        lp.mv = Math.max(lp.mvMin, Math.min(lp.mvMax, lp.mvManual));
        lp.integral = lp.mv;
        lp.derivFiltered = 0;
      } else {
        // CLOSED LOOP (AUTO / CAS): ISA Standard PID with derivative-on-PV & back-calculation anti-windup
        const dirSign = lp.actionDir === 'direct' ? -1 : 1;
        const err = (lp.sp - lp.pv) * dirSign;
        const pTerm = lp.kp * err;

        // Filtered derivative on PV (eliminates derivative kick!)
        const td = Math.max(0, lp.tdSec);
        const nFilt = Math.max(1, spec.pid.derivFilterN || 8);
        let dTerm = 0;
        if (td > 0) {
          const dInput = spec.pid.derivOnPv ? -(lp.pv - lp.prevPv) * dirSign : err - lp.prevErr;
          const alphaD = dt / (td / nFilt + dt);
          const rawD = lp.kp * td * (dInput / dt);
          lp.derivFiltered += alphaD * (rawD - lp.derivFiltered);
          dTerm = lp.derivFiltered;
        }

        // Integral accumulation
        const ti = lp.tiSec;
        if (ti > 0) {
          lp.integral += (lp.kp / ti) * err * dt;
        }

        const ffTerm = (spec.pid.ffGain || 0) * lp.disturbance;
        const rawMv = pTerm + lp.integral + dTerm + ffTerm;
        const clampedMv = Math.max(lp.mvMin, Math.min(lp.mvMax, rawMv));

        // Back-calculation anti-windup clamping
        if (rawMv !== clampedMv && ti > 0) {
          const kt = Math.max(0.05, spec.pid.trackingGain || 0.5);
          lp.integral += kt * (clampedMv - rawMv);
        }
        lp.mv = clampedMv;
        lp.prevErr = err;
      }

      // Run optional atomic signal-processing chain on MV
      let actuatorSignal = lp.mv;
      for (let i = 0; i < spec.signalChain.length; i++) {
        actuatorSignal = stepDcsSignalAtom(spec.signalChain[i], lp.signalStates[i], actuatorSignal, lp.disturbance, dt, this.simTimeSec);
      }

      // Dead-time ring buffer on plant actuator input
      const delayedMv = lp.deadBuf[lp.deadHead];
      lp.deadBuf[lp.deadHead] = actuatorSignal;
      lp.deadHead = (lp.deadHead + 1) % lp.deadBuf.length;

      // Step Continuous Plant Process Dynamics
      const pl = spec.plant;
      const tau = Math.max(0.1, pl.tauSec || 8);
      let nextPv = lp.plantState;
      if (pl.modelKind === 'integrating_tank') {
        const netFlow = (delayedMv - 50) * (pl.processGain * 0.08) - lp.disturbance * 0.15;
        nextPv = lp.plantState + netFlow * dt;
      } else {
        // Exact exponential FOPDT / CSTR / Heat Exchanger / Boiler / Pipeline integration
        const steadyTarget = pl.ambientPv + pl.processGain * delayedMv - lp.disturbance * 0.8;
        const decay = Math.exp(-dt / tau);
        nextPv = steadyTarget + (lp.plantState - steadyTarget) * decay;
      }
      nextPv = Math.max(pl.pvMin, Math.min(pl.pvMax, nextPv));
      lp.plantState = nextPv;

      // Optional sensor noise + 1st-order PV filter from dcs_tag_atom
      const noise = (spec.tag?.simNoiseAmp || 0) * this.nextNoise();
      const rawMeas = Math.max(pl.pvMin, Math.min(pl.pvMax, nextPv + noise));
      const filterTau = Math.max(0, spec.tag?.filterTauSec || 0);
      lp.prevPv = lp.pv;
      if (filterTau > 0) {
        const aF = 1 - Math.exp(-dt / filterTau);
        lp.pv = lp.pv + aF * (rawMeas - lp.pv);
      } else {
        lp.pv = rawMeas;
      }

      // Update Control Loop Step-Response KPIs
      const absErr = Math.abs(lp.sp - lp.pv);
      lp.iae += absErr * dt;
      lp.ise += absErr * absErr * dt;
      if (lp.lastSpStep > 0 && lp.pv > lp.lastSpStep) {
        const ov = ((lp.pv - lp.lastSpStep) / Math.max(1, lp.pvMax - lp.pvMin)) * 100;
        if (ov > lp.maxOvershootPct) lp.maxOvershootPct = Math.round(ov * 10) / 10;
      }

      // Archive to Swinging-Door Historian
      this.historian.get(`${lp.loopTag}.PV`)?.record(this.simTimeSec, lp.pv);
      this.historian.get(`${lp.loopTag}.SP`)?.record(this.simTimeSec, lp.sp);
      this.historian.get(`${lp.loopTag}.MV`)?.record(this.simTimeSec, lp.mv);
    }

    // 3. Evaluate ISA-18.2 Alarm Limits
    for (const a of this.alarms.values()) {
      const lp = this.loops.get(a.tagRef);
      const pv = lp?.pv ?? 0;
      const sp = lp?.sp ?? 0;
      a.currentPv = pv;
      if (a.state === 'SHELVED') continue;

      const isActive = a.state === 'UNACK_ACTIVE' || a.state === 'ACK_ACTIVE';
      const db = isActive ? a.deadband : 0;
      let triggered = false;
      if (a.condition === 'HIHI' || a.condition === 'HI') triggered = pv >= a.limitValue - db;
      else if (a.condition === 'LO' || a.condition === 'LOLO') triggered = pv <= a.limitValue + db;
      else if (a.condition === 'DEV_HI') triggered = pv - sp >= a.limitValue - db;
      else if (a.condition === 'DEV_LO') triggered = sp - pv >= a.limitValue - db;
      else if (a.condition === 'ROC' && lp) triggered = Math.abs((lp.pv - lp.prevPv) / dt) >= a.limitValue;

      if (triggered && !isActive) {
        a.state = 'UNACK_ACTIVE';
        a.activeSinceSec = this.simTimeSec;
        this.silenced = false;
        this.alarmJournal.unshift({ timeSec: this.simTimeSec, alarmId: a.alarmId, tagRef: a.tagRef, priority: a.priority, transition: 'ACTIVE', message: a.message, pv });
      } else if (!triggered && isActive) {
        a.state = a.state === 'UNACK_ACTIVE' ? 'RTN_UNACK' : 'NORMAL';
        this.alarmJournal.unshift({ timeSec: this.simTimeSec, alarmId: a.alarmId, tagRef: a.tagRef, priority: a.priority, transition: 'RTN', message: a.message, pv });
      }
    }
    if (this.alarmJournal.length > 120) this.alarmJournal.length = 120;
  }

  /** High-speed batch simulation helper (runs N scans cleanly). */
  runScans(count: number, dtSec = 0.2): void {
    for (let i = 0; i < count; i++) this.step(dtSec);
  }

  getActiveAlarmCount(): number {
    let cnt = 0;
    for (const a of this.alarms.values()) {
      if (a.state === 'UNACK_ACTIVE' || a.state === 'ACK_ACTIVE' || a.state === 'RTN_UNACK') cnt++;
    }
    return cnt;
  }

  exportHistorianCsv(): string {
    const seriesList = [...this.historian.values()];
    if (!seriesList.length) return 'timeSec\n';
    const headers = ['timeSec', ...seriesList.map((s) => s.tag)];
    const primary = seriesList[0].getPoints();
    const lines = [headers.join(',')];
    for (let i = 0; i < primary.length; i++) {
      const t = primary[i].t;
      const row = [t.toFixed(2)];
      for (const s of seriesList) {
        const pts = s.getPoints();
        const match = pts[Math.min(i, pts.length - 1)];
        row.push(match ? match.v.toFixed(3) : '');
      }
      lines.push(row.join(','));
    }
    return lines.join('\n');
  }
}

/* =========================================================================
 * 5. BIDIRECTIONAL "⇄ TO NODES" CONVERTERS (ALL 7 COMPLEX DCS/HMI KINDS)
 * ========================================================================= */

export function dcsPidToSubGraph(node: DcsPidControllerNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.controllerTag} PID Atomic Sub-Graph`,
    nodes: [
      { id: `${node.id}_p`, category: 'viewmodel', kind: 'dcs_signal_atom', name: 'ProportionalGain', opKind: 'scale_linear', gain: node.kp, tauSec: 0.1, bias: 0, x: 60, y: 60 },
      { id: `${node.id}_i`, category: 'viewmodel', kind: 'dcs_signal_atom', name: 'IntegralAction', opKind: 'integrator', gain: node.tiSec > 0 ? node.kp / node.tiSec : 0, tauSec: Math.max(1, node.tiSec), minLimit: node.mvMin, maxLimit: node.mvMax, x: 60, y: 190 },
      { id: `${node.id}_d`, category: 'viewmodel', kind: 'dcs_signal_atom', name: 'DerivOnPvFilter', opKind: 'derivative', gain: node.tdSec, tauSec: Math.max(0.1, node.tdSec / Math.max(1, node.derivFilterN)), x: 320, y: 60 },
      { id: `${node.id}_cl`, category: 'viewmodel', kind: 'dcs_signal_atom', name: 'OutputClampAntiWindup', opKind: 'clamp_limit', gain: 1, tauSec: 0.1, minLimit: node.mvMin, maxLimit: node.mvMax, x: 320, y: 190 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: `${node.id}_p`, fromPort: 'out', toNode: `${node.id}_cl`, toPort: 'in' },
      { id: `${node.id}_e2`, fromNode: `${node.id}_i`, fromPort: 'out', toNode: `${node.id}_cl`, toPort: 'in2' }
    ]
  };
}

export function dcsPlantToSubGraph(node: DcsProcessPlantNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.plantTag} Process Dynamics Sub-Graph`,
    nodes: [
      { id: `${node.id}_dt`, category: 'viewmodel', kind: 'dcs_signal_atom', name: 'DeadTimeDelay', opKind: 'dead_time', gain: 1, tauSec: 0.5, deadTimeSec: node.deadTimeSec, x: 60, y: 80 },
      { id: `${node.id}_lag`, category: 'viewmodel', kind: 'dcs_signal_atom', name: 'FirstOrderProcessLag', opKind: 'first_order_lag', gain: node.processGain, tauSec: node.tauSec, bias: node.ambientPv, x: 340, y: 80 },
      { id: `${node.id}_tag`, category: 'data', kind: 'dcs_tag_atom', name: `${node.plantTag}_PV`, tagId: node.plantTag, ioKind: 'AI', unit: node.unit, engMin: node.pvMin, engMax: node.pvMax, initValue: node.ambientPv, filterTauSec: 0.3, deadband: 0.1, quality: 'GOOD', x: 620, y: 80 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: `${node.id}_dt`, fromPort: 'out', toNode: `${node.id}_lag`, toPort: 'in' },
      { id: `${node.id}_e2`, fromNode: `${node.id}_lag`, fromPort: 'out', toNode: `${node.id}_tag`, toPort: 'raw' }
    ]
  };
}

export function dcsControlLoopToSubGraph(node: DcsControlLoopNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.loopTag} Control Loop Sub-Program`,
    nodes: [
      { id: `${node.id}_tag`, category: 'data', kind: 'dcs_tag_atom', name: `${node.loopTag}_Tag`, tagId: node.loopTag, ioKind: 'AI', unit: '°C', engMin: 0, engMax: 200, initValue: 70, filterTauSec: 0.3, deadband: 0.1, quality: 'GOOD', simNoiseAmp: 0.15, x: 60, y: 60 },
      { id: `${node.id}_pid`, category: 'viewmodel', kind: 'dcs_pid_controller', name: `${node.loopTag}_PID`, controllerTag: node.loopTag, mode: node.topology === 'open_manual' ? 'MAN' : 'AUTO', actionDir: 'reverse', kp: 1.8, tiSec: 10, tdSec: 1.2, sp: 95, mvManual: 45, mvMin: 0, mvMax: 100, derivOnPv: true, derivFilterN: 8, trackingGain: 0.5, unit: '°C', x: 340, y: 60 },
      { id: `${node.id}_pl`, category: 'viewmodel', kind: 'dcs_process_plant', name: `${node.loopTag}_Plant`, plantTag: node.loopTag, modelKind: 'fopdt', processGain: 1.5, tauSec: 8, deadTimeSec: 0.8, ambientPv: 25, disturbanceLoad: 0, pvMin: 0, pvMax: 200, unit: '°C', x: 620, y: 60 },
      { id: `${node.id}_alm`, category: 'viewmodel', kind: 'dcs_alarm_atom', name: `${node.loopTag}_HiAlarm`, alarmId: `ALM_${node.loopTag}_HI`, tagRef: node.loopTag, condition: 'HI', limitValue: 120, deadband: 2, onDelaySec: 0, priority: 'HIGH', message: `${node.loopTag} High Process Limit`, ackRequired: true, x: 340, y: 230 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: `${node.id}_tag`, fromPort: 'pv', toNode: `${node.id}_pid`, toPort: 'pv' },
      { id: `${node.id}_e2`, fromNode: `${node.id}_pid`, fromPort: 'mv', toNode: `${node.id}_pl`, toPort: 'mv' },
      { id: `${node.id}_e3`, fromNode: `${node.id}_tag`, fromPort: 'pv', toNode: `${node.id}_alm`, toPort: 'pv' }
    ]
  };
}

export function dcsHistorianToSubGraph(node: DcsHistorianNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const tags = (node.trackedTagsCsv || 'TIC-101,LIC-201').split(',').map((s) => s.trim()).filter(Boolean);
  return {
    title: `${node.historianName} Tracked Tag Atoms`,
    nodes: tags.map((t, idx) => ({
      id: `${node.id}_t_${idx}`,
      category: 'data' as const,
      kind: 'dcs_tag_atom' as const,
      name: `${t}_HistTag`,
      tagId: t,
      ioKind: 'AI' as const,
      unit: '%',
      engMin: 0,
      engMax: 100,
      initValue: 50,
      filterTauSec: 0.2,
      deadband: node.compressionDev,
      quality: 'GOOD' as const,
      x: 60 + idx * 240,
      y: 80
    })),
    edges: []
  };
}

export function dcsMimicScreenToSubGraph(node: DcsMimicScreenNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.title} P&ID Symbols`,
    nodes: [
      { id: `${node.id}_s1`, category: 'design', kind: 'dcs_mimic_atom', name: 'MainReactor', symbolKind: 'reactor_cstr', tagRef: 'TIC-101', label: 'R-101', px: 180, py: 130, scale: 1, accentHex: '#38bdf8', x: 60, y: 80 },
      { id: `${node.id}_s2`, category: 'design', kind: 'dcs_mimic_atom', name: 'CoolantValve', symbolKind: 'control_valve', tagRef: 'FIC-102', label: 'FV-102', px: 360, py: 165, scale: 1, accentHex: '#f59e0b', x: 340, y: 80 }
    ],
    edges: []
  };
}

export function hmiDcsConsoleToSubGraph(node: HmiDcsConsoleNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.title} DCS Console Architecture`,
    nodes: [
      { id: `${node.id}_m1`, category: 'design', kind: 'dcs_mimic_screen', name: 'OverviewMimic', mimicId: 'L1_OVW', title: 'L1 Plant Overview', areaName: node.plantName, level: 'L1_Overview', bgStyle: node.hmiTheme, x: 60, y: 80 },
      { id: `${node.id}_l1`, category: 'viewmodel', kind: 'dcs_control_loop', name: 'PrimaryLoop', loopTag: 'TIC-101', title: 'Primary Control Loop', topology: 'closed_auto', scanRateMs: node.scanRateMs, x: 340, y: 80 }
    ],
    edges: []
  };
}

export function hmiTrendHistorianToSubGraph(node: HmiTrendHistorianNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.title} Trend Pen Atoms`,
    nodes: [
      { id: `${node.id}_p1`, category: 'design', kind: 'chart_series_atom', name: 'PvTrendPen', markKind: 'line_mark', seriesKey: 'TIC-101.PV', valueExpr: 'pv', colorHex: '#22c55e', x: 60, y: 80 },
      { id: `${node.id}_p2`, category: 'design', kind: 'chart_series_atom', name: 'SpTrendPen', markKind: 'line_mark', seriesKey: 'TIC-101.SP', valueExpr: 'sp', colorHex: '#38bdf8', x: 340, y: 80 }
    ],
    edges: []
  };
}
