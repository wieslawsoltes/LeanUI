import {
  collectEffectivePhysicsAndAtoms,
  computeInitialStateMap,
  createPhysicsSimulation,
  evaluateFullEnv,
  evaluateMathGraph,
  sanitizeIdent,
  type SpecGraph
} from '@leanui/core';

function escStr(s: string): string {
  return String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

export function hasAtomicOrPhysicsNodes(graph: SpecGraph): boolean {
  return collectEffectivePhysicsAndAtoms(graph).allNodes.length > 0;
}

/* =========================================================================
 * 1. LEAN 4 FORMAL SPECS & DECIDABLE THEOREMS (Math, Physics & Atomic Primitives)
 * ========================================================================= */

export function emitLeanAtomicAndPhysics(graph: SpecGraph): string[] {
  const eff = collectEffectivePhysicsAndAtoms(graph);
  if (eff.allNodes.length === 0) return [];
  const lines: string[] = [];

  lines.push('-- =========================================================================');
  lines.push('-- Atomic Math Primitives, 2D Physics Engine & Cross-Domain Atoms (Lean 4)');
  lines.push('-- =========================================================================');
  lines.push('structure MathAtomSpec where');
  lines.push('  name : String');
  lines.push('  opKind : String');
  lines.push('  valueMilli : Int');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');
  lines.push('structure PhysicsBodySpec where');
  lines.push('  name : String');
  lines.push('  massMilli : Nat');
  lines.push('  restitutionPct : Nat');
  lines.push('  isStatic : Bool');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');
  lines.push('structure AtomicPrimitiveSpec where');
  lines.push('  name : String');
  lines.push('  kind : String');
  lines.push('  detail : String');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');

  const env = evaluateFullEnv(graph, computeInitialStateMap(graph));
  const mathVals = evaluateMathGraph(graph, env);

  eff.mathConsts.forEach((mc) => {
    const id = sanitizeIdent(mc.name, 'mathConst');
    const mv = mathVals.get(mc.id)?.x ?? mc.valueX;
    const milli = Math.round(mv * 1000);
    lines.push(`def mathConst_${id} : MathAtomSpec := { name := "${escStr(mc.name)}", opKind := "${escStr(mc.constKind)}", valueMilli := ${milli} }`);
  });

  eff.mathOps.forEach((mo) => {
    const id = sanitizeIdent(mo.name, 'mathOp');
    const mv = mathVals.get(mo.id)?.x ?? 0;
    const milli = Math.round(mv * 1000);
    lines.push(`def mathOp_${id} : MathAtomSpec := { name := "${escStr(mo.name)}", opKind := "${escStr(mo.op)}", valueMilli := ${milli} }`);
  });

  eff.physicsBodies.forEach((pb) => {
    const id = sanitizeIdent(pb.name, 'body');
    const massMilli = Math.max(1, Math.round((pb.mass || 1) * 1000));
    const restPct = Math.max(0, Math.min(100, Math.round((pb.restitution ?? 0.8) * 100)));
    lines.push(`def body_${id} : PhysicsBodySpec := { name := "${escStr(pb.name)}", massMilli := ${massMilli}, restitutionPct := ${restPct}, isStatic := ${pb.isStatic ? 'true' : 'false'} }`);
    lines.push(`theorem body_${id}_physical_bounds : body_${id}.massMilli > 0 ∧ body_${id}.restitutionPct ≤ 100 := by decide`);
  });

  eff.formRules.forEach((fr) => {
    const id = sanitizeIdent(fr.name, 'formRule');
    const lo = Math.max(0, Math.floor(fr.minBound ?? 0));
    const hi = Math.max(lo, Math.floor(fr.maxBound ?? 100));
    lines.push(`theorem formRule_${id}_bounds_valid : (${lo} : Nat) ≤ ${hi} := by decide`);
  });

  eff.audioOscs.forEach((osc) => {
    const id = sanitizeIdent(osc.name, 'osc');
    const hz = Math.max(1, Math.round(Number(osc.freqExpr) || 440));
    lines.push(`theorem audioOsc_${id}_freq_positive : (${hz} : Nat) > 0 := by decide`);
  });

  const atomEntries: string[] = [];
  eff.meshVertices3d.forEach((n) => atomEntries.push(`{ name := "${escStr(n.name)}", kind := "mesh_vertex_3d", detail := "${escStr(n.primKind)}" }`));
  eff.shaderOps3d.forEach((n) => atomEntries.push(`{ name := "${escStr(n.name)}", kind := "shader_op_3d", detail := "${escStr(n.shaderOp)}" }`));
  eff.audioOscs.forEach((n) => atomEntries.push(`{ name := "${escStr(n.name)}", kind := "audio_osc", detail := "${escStr(n.oscKind)}" }`));
  eff.videoPixelOps.forEach((n) => atomEntries.push(`{ name := "${escStr(n.name)}", kind := "video_pixel_op", detail := "${escStr(n.pixelOp)}" }`));
  eff.ribbonCommands.forEach((n) => atomEntries.push(`{ name := "${escStr(n.name)}", kind := "ribbon_command", detail := "${escStr(n.role)}" }`));
  eff.officeCells.forEach((n) => atomEntries.push(`{ name := "${escStr(n.name)}", kind := "office_cell", detail := "${escStr(n.cellRef)}" }`));
  eff.officeRuns.forEach((n) => atomEntries.push(`{ name := "${escStr(n.name)}", kind := "office_run", detail := "${escStr(n.text)}" }`));
  eff.formRules.forEach((n) => atomEntries.push(`{ name := "${escStr(n.name)}", kind := "form_rule", detail := "${escStr(n.ruleKind)}" }`));
  eff.uiAtoms.forEach((n) => atomEntries.push(`{ name := "${escStr(n.name)}", kind := "ui_atom", detail := "${escStr(n.atomKind)}" }`));

  if (atomEntries.length) {
    lines.push(`def atomicPrimitivesCatalog : List AtomicPrimitiveSpec := [`);
    atomEntries.forEach((e, idx) => lines.push(`  ${e}${idx < atomEntries.length - 1 ? ',' : ''}`));
    lines.push(`]`);
    lines.push(`theorem atomicPrimitivesCatalog_nonempty : atomicPrimitivesCatalog.length > 0 := by decide`);
  }
  lines.push('');
  return lines;
}

/* =========================================================================
 * 2. REACT TSX RUNTIME (PhysicsWorld + UiAtom + Atomic Math Catalog)
 * ========================================================================= */

export function emitTsAtomicAndPhysicsRuntime(graph: SpecGraph): string {
  const eff = collectEffectivePhysicsAndAtoms(graph);
  if (eff.allNodes.length === 0) return '';
  const env = evaluateFullEnv(graph, computeInitialStateMap(graph));

  const worlds = eff.physicsWorlds.map((w) => {
    const sim = createPhysicsSimulation(w, graph, env);
    return {
      name: w.name,
      title: w.title,
      width: sim.width,
      height: sim.height,
      gravityY: sim.gravityY,
      damping: sim.damping,
      bgHex: w.bgHex || '#0f172a',
      bodies: sim.bodies.map((b) => ({
        name: b.name,
        label: b.label,
        shape: b.shape,
        isStatic: b.isStatic,
        mass: b.mass,
        restitution: b.restitution,
        radius: b.radius,
        x: b.x,
        y: b.y,
        vx: b.vx,
        vy: b.vy,
        fillHex: b.fillHex
      }))
    };
  });

  return `
// --- LeanUI Atomic Math, 2D Physics Engine & Atomic Primitives Runtime ---
export const LEANUI_PHYSICS_WORLDS = ${JSON.stringify(worlds, null, 2)} as const;

export function LeanPhysicsWorldView(props: { name: string; title?: string }) {
  const spec = LEANUI_PHYSICS_WORLDS.find((w) => w.name === props.name) ?? LEANUI_PHYSICS_WORLDS[0];
  const [bodies, setBodies] = React.useState(() => (spec ? spec.bodies.map((b) => ({ ...b })) : []));
  const stepOnce = () => {
    if (!spec) return;
    setBodies((prev) =>
      prev.map((b) => {
        if (b.isStatic) return b;
        let vx = b.vx * spec.damping;
        let vy = (b.vy + spec.gravityY * 0.016) * spec.damping;
        let x = b.x + vx * 0.016;
        let y = b.y + vy * 0.016;
        if (x - b.radius < 0 || x + b.radius > spec.width) { x = Math.max(b.radius, Math.min(spec.width - b.radius, x)); vx = -vx * b.restitution; }
        if (y - b.radius < 0 || y + b.radius > spec.height) { y = Math.max(b.radius, Math.min(spec.height - b.radius, y)); vy = -vy * b.restitution; }
        return { ...b, x, y, vx, vy };
      })
    );
  };
  return (
    <section className="lean-physics-world" style={{ border: '1px solid #334155', borderRadius: 12, padding: 12, background: spec?.bgHex ?? '#0f172a', color: '#f8fafc' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <strong>⚛ {props.title || spec?.title || props.name}</strong>
        <button type="button" onClick={stepOnce}>⏭ Step Euler</button>
      </div>
      <svg width={spec?.width ?? 540} height={spec?.height ?? 300} style={{ maxWidth: '100%', display: 'block', borderRadius: 8, background: '#020617' }}>
        {bodies.map((b) => (
          <g key={b.name}>
            <circle cx={b.x} cy={b.y} r={b.radius} fill={b.fillHex} />
            <text x={b.x} y={b.y + 4} textAnchor="middle" fontSize="10" fill="#fff">{b.label}</text>
          </g>
        ))}
      </svg>
    </section>
  );
}

export function LeanUiAtomView(props: { atomKind: string; text?: string; bgHex?: string; fgHex?: string; paddingPx?: number; radiusPx?: number; children?: React.ReactNode }) {
  return (
    <div data-ui-atom={props.atomKind} style={{ background: props.bgHex || '#0f172a', color: props.fgHex || '#f8fafc', padding: props.paddingPx ?? 10, borderRadius: props.radiusPx ?? 8 }}>
      {props.text}
      {props.children}
    </div>
  );
}
`;
}

/* =========================================================================
 * 3. STANDALONE HTML RUNTIME
 * ========================================================================= */

export function emitJsAtomicAndPhysicsRuntime(graph: SpecGraph): string {
  const eff = collectEffectivePhysicsAndAtoms(graph);
  if (eff.allNodes.length === 0) return '';
  const env = evaluateFullEnv(graph, computeInitialStateMap(graph));
  const payload = eff.physicsWorlds.map((w) => {
    const sim = createPhysicsSimulation(w, graph, env);
    return {
      name: w.name,
      title: w.title,
      width: sim.width,
      height: sim.height,
      gravityY: sim.gravityY,
      damping: sim.damping,
      bodies: sim.bodies.map((b) => ({ name: b.name, label: b.label, x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: b.radius, isStatic: b.isStatic, rest: b.restitution, fill: b.fillHex }))
    };
  });
  return `
    const __LEANUI_PHYSICS_WORLDS = ${JSON.stringify(payload)};
    function __mountLeanPhysicsWorlds() {
      document.querySelectorAll('[data-lean-physics]').forEach((el) => {
        const spec = __LEANUI_PHYSICS_WORLDS.find((w) => w.name === el.dataset.leanPhysics) || __LEANUI_PHYSICS_WORLDS[0];
        if (!spec) return;
        el.innerHTML = '<div style="font-weight:700;margin-bottom:6px">⚛ ' + spec.title + '</div><canvas width="' + spec.width + '" height="' + spec.height + '" style="max-width:100%;border-radius:8px;background:#020617"></canvas>';
        const ctx = el.querySelector('canvas').getContext('2d');
        const bodies = spec.bodies.map((b) => ({ ...b }));
        function frame() {
          ctx.clearRect(0, 0, spec.width, spec.height);
          for (const b of bodies) {
            if (!b.isStatic) {
              b.vy = (b.vy + spec.gravityY * 0.016) * spec.damping;
              b.vx *= spec.damping;
              b.x += b.vx * 0.016;
              b.y += b.vy * 0.016;
              if (b.x - b.r < 0 || b.x + b.r > spec.width) { b.x = Math.max(b.r, Math.min(spec.width - b.r, b.x)); b.vx = -b.vx * b.rest; }
              if (b.y - b.r < 0 || b.y + b.r > spec.height) { b.y = Math.max(b.r, Math.min(spec.height - b.r, b.y)); b.vy = -b.vy * b.rest; }
            }
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fillStyle = b.fill; ctx.fill();
            ctx.fillStyle = '#fff'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(b.label, b.x, b.y + 3);
          }
          requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
    }
    if (typeof window !== 'undefined') setTimeout(__mountLeanPhysicsWorlds, 0);
`;
}

/* =========================================================================
 * 4. UNO PLATFORM 7 (C#) GENERATOR
 * ========================================================================= */

export function emitCSharpAtomicAndPhysics(graph: SpecGraph, nsName: string): string {
  const eff = collectEffectivePhysicsAndAtoms(graph);
  if (eff.allNodes.length === 0) return '';
  return `
namespace ${nsName}.AtomicPhysics;

public sealed record PhysicsBodyState(string Name, double Mass, double Restitution, bool IsStatic, double X, double Y, double Vx, double Vy);

public static class LeanUiAtomicPhysicsEngine
{
    public const int MathAtomCount = ${eff.mathConsts.length + eff.mathOps.length};
    public const int PhysicsBodyCount = ${eff.physicsBodies.length};
    public const int AtomicPrimitiveCount = ${eff.allNodes.length};

    public static PhysicsBodyState StepEuler2D(PhysicsBodyState b, double gravityY, double dtSec, double damping = 0.995)
    {
        if (b.IsStatic) return b;
        var vx = b.Vx * damping;
        var vy = (b.Vy + gravityY * dtSec) * damping;
        return b with { X = b.X + vx * dtSec, Y = b.Y + vy * dtSec, Vx = vx, Vy = vy };
    }
}
`;
}

/* =========================================================================
 * 5. FERROUI (RUST) GENERATOR
 * ========================================================================= */

export function emitRustAtomicAndPhysics(graph: SpecGraph): string {
  const eff = collectEffectivePhysicsAndAtoms(graph);
  if (eff.allNodes.length === 0) return '';
  return `
// --- LeanUI Atomic Math, 2D Physics Engine & Atomic Primitives (FerroUI Rust) ---
#[derive(Clone, Debug)]
pub struct PhysicsBodyState {
    pub name: &'static str,
    pub mass: f64,
    pub restitution: f64,
    pub is_static: bool,
    pub x: f64,
    pub y: f64,
    pub vx: f64,
    pub vy: f64,
}

pub const LEANUI_MATH_ATOM_COUNT: usize = ${eff.mathConsts.length + eff.mathOps.length};
pub const LEANUI_PHYSICS_BODY_COUNT: usize = ${eff.physicsBodies.length};
pub const LEANUI_ATOMIC_PRIMITIVE_COUNT: usize = ${eff.allNodes.length};

pub fn step_euler_2d(mut b: PhysicsBodyState, gravity_y: f64, dt_sec: f64, damping: f64) -> PhysicsBodyState {
    if b.is_static { return b; }
    b.vx *= damping;
    b.vy = (b.vy + gravity_y * dt_sec) * damping;
    b.x += b.vx * dt_sec;
    b.y += b.vy * dt_sec;
    b
}
`;
}
