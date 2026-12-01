import {
  compileEffectiveDcsGraph,
  sanitizeIdent,
  type SpecGraph
} from '@leanui/core';

function escStr(s: string): string {
  return String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

function intScaled(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100);
}

export function hasDcsScadaNodes(graph: SpecGraph): boolean {
  return compileEffectiveDcsGraph(graph).allNodes.length > 0;
}

/* =========================================================================
 * 1. LEAN 4 FORMAL DCS / SCADA SPECIFICATIONS & DECIDABLE SAFETY THEOREMS
 * ========================================================================= */

export function emitLeanDcsScada(graph: SpecGraph): string[] {
  const compiled = compileEffectiveDcsGraph(graph);
  if (compiled.allNodes.length === 0) return [];
  const lines: string[] = [];

  lines.push('-- =========================================================================');
  lines.push('-- Industrial DCS / SCADA / HMI Control Loops & Safety Proofs (Lean 4)');
  lines.push('-- =========================================================================');
  lines.push('structure DcsTagSpec where');
  lines.push('  tagName : String');
  lines.push('  ioType : String');
  lines.push('  unit : String');
  lines.push('  engMinX100 : Int');
  lines.push('  engMaxX100 : Int');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');
  lines.push('structure DcsPidSpec where');
  lines.push('  controllerTag : String');
  lines.push('  mode : String');
  lines.push('  kpX100 : Int');
  lines.push('  tiSecX100 : Nat');
  lines.push('  mvMinX100 : Int');
  lines.push('  mvMaxX100 : Int');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');
  lines.push('structure DcsLoopSpec where');
  lines.push('  loopTag : String');
  lines.push('  title : String');
  lines.push('  topology : String');
  lines.push('  scanRateMs : Nat');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');

  const emittedTags = new Set<string>();
  compiled.tags.forEach((tag) => {
    const id = sanitizeIdent(tag.tagId || tag.name, 'tag');
    if (emittedTags.has(id)) return;
    emittedTags.add(id);
    const lo = intScaled(tag.engMin);
    const hi = intScaled(tag.engMax);
    lines.push(
      `def dcsTag_${id} : DcsTagSpec := { tagName := "${escStr(tag.tagId)}", ioType := "${escStr(tag.ioKind)}", unit := "${escStr(tag.unit)}", engMinX100 := ${lo}, engMaxX100 := ${hi} }`
    );
    if (lo < hi) {
      lines.push(`theorem tag_${id}_range_valid : dcsTag_${id}.engMinX100 < dcsTag_${id}.engMaxX100 := by decide`);
    }
  });

  const emittedPids = new Set<string>();
  compiled.pids.forEach((pid) => {
    const id = sanitizeIdent(pid.controllerTag || pid.name, 'pid');
    if (emittedPids.has(id)) return;
    emittedPids.add(id);
    const mvLo = intScaled(pid.mvMin);
    const mvHi = intScaled(pid.mvMax);
    const tiNat = Math.max(0, intScaled(pid.tiSec));
    lines.push(
      `def dcsPid_${id} : DcsPidSpec := { controllerTag := "${escStr(pid.controllerTag)}", mode := "${escStr(pid.mode)}", kpX100 := ${intScaled(pid.kp)}, tiSecX100 := ${tiNat}, mvMinX100 := ${mvLo}, mvMaxX100 := ${mvHi} }`
    );
    if (mvLo < mvHi) {
      lines.push(`theorem pid_${id}_mv_bounds : dcsPid_${id}.mvMinX100 < dcsPid_${id}.mvMaxX100 := by decide`);
    }
  });

  const loopDefs: string[] = [];
  const emittedLoops = new Set<string>();
  compiled.loops.forEach((cl) => {
    const id = sanitizeIdent(cl.loopTag, 'loop');
    if (emittedLoops.has(id)) return;
    emittedLoops.add(id);
    const scanMs = Math.max(1, Math.round(cl.scanRateMs));
    lines.push(
      `def dcsLoop_${id} : DcsLoopSpec := { loopTag := "${escStr(cl.loopTag)}", title := "${escStr(cl.title)}", topology := "${escStr(cl.topology)}", scanRateMs := ${scanMs} }`
    );
    lines.push(`theorem loop_${id}_scan_pos : dcsLoop_${id}.scanRateMs > 0 := by decide`);
    loopDefs.push(`dcsLoop_${id}`);
  });

  if (loopDefs.length > 0) {
    lines.push(`def dcsLoopCatalog : List DcsLoopSpec := [${loopDefs.join(', ')}]`);
    lines.push(`theorem dcsLoopCatalog_nonempty : dcsLoopCatalog.length > 0 := by decide`);
  }
  lines.push('');
  return lines;
}

/* =========================================================================
 * 2. REACT TSX RUNTIME (Live Open/Closed PID Loops, Multi-Mimic HMI & Trends)
 * ========================================================================= */

export function emitTsDcsRuntime(graph: SpecGraph): string {
  const compiled = compileEffectiveDcsGraph(graph);
  if (compiled.allNodes.length === 0) return '';

  const loopsJson = JSON.stringify(
    compiled.loops.map((l) => ({
      loopTag: l.loopTag,
      title: l.title,
      topology: l.topology,
      mode: l.pid?.mode ?? (l.topology === 'open_manual' ? 'MAN' : 'AUTO'),
      sp: l.pid?.sp ?? 50,
      mv: l.pid?.mvManual ?? 40,
      kp: l.pid?.kp ?? 1.2,
      tiSec: l.pid?.tiSec ?? 20,
      tdSec: l.pid?.tdSec ?? 1,
      mvMin: l.pid?.mvMin ?? 0,
      mvMax: l.pid?.mvMax ?? 100,
      pv: l.plant?.ambientPv ?? 40,
      pvMin: l.plant?.pvMin ?? 0,
      pvMax: l.plant?.pvMax ?? 100,
      processGain: l.plant?.processGain ?? 1.0,
      tauSec: l.plant?.tauSec ?? 12,
      unit: l.pid?.unit ?? l.plant?.unit ?? '%'
    }))
  );
  const mimicsJson = JSON.stringify(
    compiled.mimics.map((m) => ({
      mimicId: m.mimicId,
      title: m.title,
      level: m.level,
      symbolCount: m.symbols.length
    }))
  );

  return `
export const LEANUI_DCS_LOOPS = ${loopsJson} as const;
export const LEANUI_DCS_MIMICS = ${mimicsJson} as const;

export function LeanHmiDcsConsoleView({ title = 'DCS Operator Console', plantName = 'Process Unit' }: { title?: string; plantName?: string }) {
  const [opMode, setOpMode] = React.useState<'NORMAL_AUTO' | 'OPEN_LOOP_MAN' | 'CASCADE_OPT' | 'EMERGENCY_TRIP'>('NORMAL_AUTO');
  const [activeMimic, setActiveMimic] = React.useState(LEANUI_DCS_MIMICS[0]?.mimicId ?? 'L1');
  const [loops, setLoops] = React.useState(() => LEANUI_DCS_LOOPS.map((l) => ({ ...l, integral: l.mv })));

  const stepLoops = (steps = 5) => {
    setLoops((prev) =>
      prev.map((lp) => {
        let pv = lp.pv;
        let mv = lp.mv;
        let integral = lp.integral;
        const dt = 0.5;
        for (let i = 0; i < steps; i++) {
          if (opMode === 'EMERGENCY_TRIP') {
            mv = 0;
          } else if (opMode === 'OPEN_LOOP_MAN' || lp.mode === 'MAN') {
            mv = Math.max(lp.mvMin, Math.min(lp.mvMax, mv));
          } else {
            const err = lp.sp - pv;
            if (lp.tiSec > 0) integral += (lp.kp / lp.tiSec) * err * dt;
            mv = Math.max(lp.mvMin, Math.min(lp.mvMax, lp.kp * err + integral));
          }
          const target = lp.pvMin + lp.processGain * mv;
          pv += ((target - pv) / Math.max(1, lp.tauSec)) * dt;
          pv = Math.max(lp.pvMin, Math.min(lp.pvMax, pv));
        }
        return { ...lp, pv: Math.round(pv * 100) / 100, mv: Math.round(mv * 100) / 100, integral };
      })
    );
  };

  return (
    <section className="lean-dcs-console" style={{ border: '1px solid #334155', borderRadius: 10, padding: 14, background: '#0f172a', color: '#e2e8f0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <div><strong>{title}</strong> <span style={{ opacity: 0.7 }}>· {plantName}</span></div>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['NORMAL_AUTO', 'OPEN_LOOP_MAN', 'CASCADE_OPT', 'EMERGENCY_TRIP'] as const).map((m) => (
            <button key={m} type="button" onClick={() => setOpMode(m)} style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #475569', background: opMode === m ? '#0284c7' : '#1e293b', color: '#fff', fontSize: 11 }}>{m}</button>
          ))}
          <button type="button" onClick={() => stepLoops(10)} style={{ padding: '4px 10px', borderRadius: 6, background: '#10b981', color: '#fff', border: 'none', fontSize: 11 }}>Step +5s</button>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
        {LEANUI_DCS_MIMICS.map((mm) => (
          <button key={mm.mimicId} type="button" onClick={() => setActiveMimic(mm.mimicId)} style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #334155', background: activeMimic === mm.mimicId ? '#334155' : 'transparent', color: '#cbd5e1', fontSize: 11 }}>{mm.mimicId} · {mm.title}</button>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
        {loops.map((lp) => (
          <div key={lp.loopTag} style={{ border: '1px solid #334155', borderRadius: 8, padding: 8, background: '#1e293b' }}>
            <div style={{ fontWeight: 700, fontSize: 12 }}>{lp.loopTag} · {lp.mode}</div>
            <div style={{ fontSize: 11, opacity: 0.85 }}>PV: {lp.pv} {lp.unit} · SP: {lp.sp} · MV: {lp.mv}%</div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function LeanHmiTrendView({ title = 'Historian Trends' }: { title?: string }) {
  return (
    <section className="lean-dcs-trend" style={{ border: '1px solid #334155', borderRadius: 10, padding: 14, background: '#0f172a', color: '#e2e8f0' }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 12, opacity: 0.8 }}>Swinging-Door Historian tracking {LEANUI_DCS_LOOPS.length} control loops.</div>
    </section>
  );
}
`;
}

/* =========================================================================
 * 3. STANDALONE HTML INTERACTIVE RUNTIME
 * ========================================================================= */

export function emitJsDcsRuntime(graph: SpecGraph): string {
  const compiled = compileEffectiveDcsGraph(graph);
  if (compiled.allNodes.length === 0) return '';
  const payload = JSON.stringify({
    loops: compiled.loops.map((l) => ({
      loopTag: l.loopTag,
      title: l.title,
      topology: l.topology,
      mode: l.pid?.mode ?? 'AUTO',
      sp: l.pid?.sp ?? 50,
      pv: l.plant?.ambientPv ?? 40,
      mv: l.pid?.mvManual ?? 40,
      kp: l.pid?.kp ?? 1.2,
      tiSec: l.pid?.tiSec ?? 20,
      tauSec: l.plant?.tauSec ?? 12,
      gain: l.plant?.processGain ?? 1,
      unit: l.pid?.unit ?? '%'
    })),
    mimics: compiled.mimics.map((m) => ({ mimicId: m.mimicId, title: m.title, level: m.level }))
  });

  return `
window.__LEANUI_DCS_SPEC = ${payload};
(function initLeanUiDcsWidgets() {
  const spec = window.__LEANUI_DCS_SPEC;
  if (!spec) return;
  document.querySelectorAll('[data-lean-dcs-console]').forEach((el) => {
    let opMode = 'NORMAL_AUTO';
    const loops = spec.loops.map((l) => ({ ...l, integral: l.mv }));
    const render = () => {
      el.innerHTML =
        '<div style="border:1px solid #334155;border-radius:10px;padding:12px;background:#0f172a;color:#e2e8f0;font-family:system-ui,sans-serif">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
        '<strong>' + (el.getAttribute('data-title') || 'DCS Operator Console') + '</strong>' +
        '<span style="font-size:11px;padding:2px 8px;border-radius:6px;background:#0284c7">' + opMode + '</span></div>' +
        '<div style="display:flex;gap:6px;margin-bottom:8px">' +
        '<button data-dcs-mode="NORMAL_AUTO">AUTO</button>' +
        '<button data-dcs-mode="OPEN_LOOP_MAN">OPEN LOOP</button>' +
        '<button data-dcs-step="1">Step +5s</button></div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px">' +
        loops.map((l) => '<div style="padding:8px;border-radius:6px;background:#1e293b;font-size:12px"><b>' + l.loopTag + '</b> (' + l.mode + ')<br/>PV ' + l.pv.toFixed(1) + ' ' + l.unit + ' · SP ' + l.sp + ' · MV ' + l.mv.toFixed(1) + '%</div>').join('') +
        '</div></div>';
      el.querySelectorAll('[data-dcs-mode]').forEach((btn) => {
        btn.addEventListener('click', () => { opMode = btn.getAttribute('data-dcs-mode') || 'NORMAL_AUTO'; render(); });
      });
      const stepBtn = el.querySelector('[data-dcs-step]');
      if (stepBtn) {
        stepBtn.addEventListener('click', () => {
          loops.forEach((l) => {
            for (let i = 0; i < 10; i++) {
              const dt = 0.5;
              if (opMode !== 'OPEN_LOOP_MAN' && l.mode !== 'MAN') {
                const err = l.sp - l.pv;
                if (l.tiSec > 0) l.integral += (l.kp / l.tiSec) * err * dt;
                l.mv = Math.max(0, Math.min(100, l.kp * err + l.integral));
              }
              l.pv += ((l.gain * l.mv - l.pv) / Math.max(1, l.tauSec)) * dt;
            }
          });
          render();
        });
      }
    };
    render();
  });
})();
`;
}

/* =========================================================================
 * 4. UNO PLATFORM 7 C# HIGH-PERFORMANCE DCS ENGINE
 * ========================================================================= */

export function emitCSharpDcsScada(graph: SpecGraph, nsName = 'LeanUiApp'): string {
  const compiled = compileEffectiveDcsGraph(graph);
  if (compiled.allNodes.length === 0) return '';

  const loopInit = compiled.loops
    .map(
      (l) =>
        `        new DcsLoopDescriptor("${escStr(l.loopTag)}", "${escStr(l.title)}", "${escStr(l.topology)}", ${l.pid?.kp ?? 1.2}, ${l.pid?.tiSec ?? 20}, ${l.pid?.tdSec ?? 1.0}, ${l.pid?.sp ?? 50}, ${l.plant?.tauSec ?? 12})`
    )
    .join(',\n');

  return `
namespace ${nsName}.DcsScada
{
    public sealed record DcsLoopDescriptor(
        string LoopTag, string Title, string Topology,
        double Kp, double TiSec, double TdSec, double Setpoint, double TauSec);

    public sealed class PidControllerEngine
    {
        public double Kp { get; set; } = 1.2;
        public double TiSec { get; set; } = 20.0;
        public double TdSec { get; set; } = 1.0;
        public double MvMin { get; set; } = 0.0;
        public double MvMax { get; set; } = 100.0;
        private double _integral;
        private double _prevPv;

        public double Step(double pv, double sp, double dtSec, bool openLoopManual, double manualMv)
        {
            if (openLoopManual)
            {
                _integral = Math.Clamp(manualMv, MvMin, MvMax);
                _prevPv = pv;
                return _integral;
            }
            var err = sp - pv;
            var pTerm = Kp * err;
            if (TiSec > 0.0) _integral += (Kp / TiSec) * err * dtSec;
            var dTerm = dtSec > 0.0 ? -Kp * TdSec * ((pv - _prevPv) / dtSec) : 0.0;
            _prevPv = pv;
            var mv = Math.Clamp(pTerm + _integral + dTerm, MvMin, MvMax);
            _integral = Math.Clamp(_integral, MvMin - pTerm, MvMax - pTerm);
            return mv;
        }
    }

    public sealed class FopdtPlantSimulator
    {
        public double ProcessGain { get; set; } = 1.0;
        public double TauSec { get; set; } = 12.0;
        public double Pv { get; private set; }
        public FopdtPlantSimulator(double initialPv) => Pv = initialPv;
        public double Step(double mv, double disturbance, double dtSec)
        {
            var target = ProcessGain * mv + disturbance;
            Pv += ((target - Pv) / Math.Max(0.1, TauSec)) * dtSec;
            return Pv;
        }
    }

    public sealed class SwingingDoorHistorian
    {
        public double CompressionDev { get; }
        public int ArchivedCount { get; private set; }
        public SwingingDoorHistorian(double compressionDev = 0.25) => CompressionDev = compressionDev;
        public void Record(double tSec, double value) => ArchivedCount++;
    }

    public static class LeanUiDcsCatalog
    {
        public static readonly DcsLoopDescriptor[] Loops = new[]
        {
${loopInit}
        };
    }
}
`;
}

/* =========================================================================
 * 5. FERROUI RUST HIGH-PERFORMANCE DCS ENGINE
 * ========================================================================= */

export function emitRustDcsScada(graph: SpecGraph): string {
  const compiled = compileEffectiveDcsGraph(graph);
  if (compiled.allNodes.length === 0) return '';

  const loopRows = compiled.loops
    .map(
      (l) =>
        `    DcsLoopSpec { loop_tag: "${escStr(l.loopTag)}", topology: "${escStr(l.topology)}", kp: ${(l.pid?.kp ?? 1.2).toFixed(2)}, ti_sec: ${(l.pid?.tiSec ?? 20).toFixed(2)}, sp: ${(l.pid?.sp ?? 50).toFixed(2)} },`
    )
    .join('\n');

  return `
// =========================================================================
// Industrial DCS / SCADA / HMI High-Performance Runtime (FerroUI Rust)
// =========================================================================

#[derive(Clone, Debug)]
pub struct DcsLoopSpec {
    pub loop_tag: &'static str,
    pub topology: &'static str,
    pub kp: f64,
    pub ti_sec: f64,
    pub sp: f64,
}

#[derive(Clone, Debug)]
pub struct PidController {
    pub kp: f64,
    pub ti_sec: f64,
    pub td_sec: f64,
    pub mv_min: f64,
    pub mv_max: f64,
    pub integral: f64,
    pub prev_pv: f64,
}

pub fn step_pid_closed_loop(pid: &mut PidController, pv: f64, sp: f64, dt_sec: f64, open_loop_manual: bool, manual_mv: f64) -> f64 {
    if open_loop_manual {
        pid.integral = manual_mv.clamp(pid.mv_min, pid.mv_max);
        pid.prev_pv = pv;
        return pid.integral;
    }
    let err = sp - pv;
    let p_term = pid.kp * err;
    if pid.ti_sec > 0.0 {
        pid.integral += (pid.kp / pid.ti_sec) * err * dt_sec;
    }
    let d_term = if dt_sec > 0.0 { -pid.kp * pid.td_sec * ((pv - pid.prev_pv) / dt_sec) } else { 0.0 };
    pid.prev_pv = pv;
    (p_term + pid.integral + d_term).clamp(pid.mv_min, pid.mv_max)
}

pub fn step_fopdt_plant(pv: f64, mv: f64, gain: f64, tau_sec: f64, disturbance: f64, dt_sec: f64) -> f64 {
    let target = gain * mv + disturbance;
    pv + ((target - pv) / tau_sec.max(0.1)) * dt_sec
}

pub const LEANUI_DCS_LOOPS: &[DcsLoopSpec] = &[
${loopRows}
];
`;
}
