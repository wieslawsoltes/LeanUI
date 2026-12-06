import { ExprEngine } from '../expr/index.js';
import type {
  AudioDspNode,
  AudioOscNode,
  FormRuleNode,
  GraphNode,
  Material3DNode,
  MathConstNode,
  MathOpNode,
  MeshVertex3DNode,
  Model3DNode,
  NodeKind,
  OfficeCellNode,
  OfficeRunNode,
  PhysicsBodyNode,
  PhysicsForceNode,
  PhysicsWorldNode,
  RibbonCommandNode,
  RibbonGroupNode,
  RibbonNode,
  RibbonTabNode,
  RuntimeStateMap,
  ShaderOp3DNode,
  SpecGraph,
  UiAtomNode,
  VideoDspNode,
  VideoPixelOpNode
} from '../types.js';

/* =========================================================================
 * 1. ATOMIC MATH GRAPH EVALUATOR (Tier 0 -> Scalars & 2D/3D Vectors)
 * ========================================================================= */

export interface MathSignalValue {
  x: number;
  y: number;
  z: number;
  isVec: boolean;
}

function scalar(v: number): MathSignalValue {
  const n = Number.isFinite(v) ? v : 0;
  return { x: n, y: 0, z: 0, isVec: false };
}

function vec(x: number, y: number, z = 0): MathSignalValue {
  return {
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    z: Number.isFinite(z) ? z : 0,
    isVec: true
  };
}

function evalNumExpr(expr: string | undefined, env: RuntimeStateMap, fallback = 0): number {
  const t = String(expr ?? '').trim();
  if (!t) return fallback;
  const direct = Number(t);
  if (Number.isFinite(direct)) return direct;
  if (t in env && typeof env[t] === 'number') return env[t] as number;
  try {
    const ast = ExprEngine.parse(t);
    const val = ExprEngine.evaluate(ast, env, {});
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  } catch {
    return fallback;
  }
}

export function evaluateMathConst(node: MathConstNode): MathSignalValue {
  switch (node.constKind) {
    case 'pi':
      return scalar(Math.PI);
    case 'tau':
      return scalar(Math.PI * 2);
    case 'e':
      return scalar(Math.E);
    case 'gravity':
      return scalar(node.valueX || 9.81);
    case 'dt':
      return scalar(node.valueX || 0.016);
    case 'vec2':
      return vec(node.valueX, node.valueY ?? 0, 0);
    case 'vec3':
      return vec(node.valueX, node.valueY ?? 0, node.valueZ ?? 0);
    default:
      return scalar(node.valueX);
  }
}

export function evaluateMathGraph(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  env: RuntimeStateMap = {}
): Map<string, MathSignalValue> {
  const results = new Map<string, MathSignalValue>();
  const visiting = new Set<string>();

  const evalNode = (nodeId: string, scope: Pick<SpecGraph, 'nodes' | 'edges'>): MathSignalValue => {
    if (results.has(nodeId)) return results.get(nodeId)!;
    if (visiting.has(nodeId)) return scalar(0);
    const n = scope.nodes.find((x) => x.id === nodeId);
    if (!n) return scalar(0);

    visiting.add(nodeId);
    let out = scalar(0);

    if (n.kind === 'math_const') {
      out = evaluateMathConst(n);
    } else if (n.kind === 'state' || n.kind === 'computed') {
      out = scalar(Number(env[n.name] ?? 0) || 0);
    } else if (n.kind === 'subprogram' && n.subGraph?.nodes?.length) {
      const subMap = evaluateMathGraph(n.subGraph, env);
      const lastMath = [...n.subGraph.nodes].reverse().find((sn) => sn.kind === 'math_op' || sn.kind === 'math_const');
      out = (lastMath && subMap.get(lastMath.id)) || scalar(0);
    } else if (n.kind === 'math_op') {
      const readPort = (portId: 'a' | 'b' | 'c', fallbackExpr?: string): MathSignalValue => {
        const edge = scope.edges.find((e) => e.toNode === n.id && e.toPort === portId);
        if (edge) return evalNode(edge.fromNode, scope);
        return scalar(evalNumExpr(fallbackExpr, env, 0));
      };
      const a = readPort('a', n.aExpr);
      const b = readPort('b', n.bExpr);
      const c = readPort('c', n.cExpr);

      switch (n.op) {
        case 'add':
          out = a.isVec || b.isVec ? vec(a.x + b.x, a.y + b.y, a.z + b.z) : scalar(a.x + b.x);
          break;
        case 'sub':
          out = a.isVec || b.isVec ? vec(a.x - b.x, a.y - b.y, a.z - b.z) : scalar(a.x - b.x);
          break;
        case 'mul':
          if (a.isVec && !b.isVec) out = vec(a.x * b.x, a.y * b.x, a.z * b.x);
          else if (!a.isVec && b.isVec) out = vec(a.x * b.x, a.x * b.y, a.x * b.z);
          else if (a.isVec && b.isVec) out = vec(a.x * b.x, a.y * b.y, a.z * b.z);
          else out = scalar(a.x * b.x);
          break;
        case 'div': {
          const safe = (v: number) => (Math.abs(v) < 1e-9 ? 1e-9 : v);
          out = a.isVec ? vec(a.x / safe(b.x), a.y / safe(b.isVec ? b.y : b.x), a.z / safe(b.isVec ? b.z : b.x)) : scalar(a.x / safe(b.x));
          break;
        }
        case 'pow':
          out = scalar(Math.pow(a.x, b.x));
          break;
        case 'sqrt':
          out = scalar(Math.sqrt(Math.max(0, a.x)));
          break;
        case 'abs':
          out = scalar(Math.abs(a.x));
          break;
        case 'sin':
          out = scalar(Math.sin((a.x * Math.PI) / 180));
          break;
        case 'cos':
          out = scalar(Math.cos((a.x * Math.PI) / 180));
          break;
        case 'atan2':
          out = scalar((Math.atan2(a.x, b.x) * 180) / Math.PI);
          break;
        case 'min':
          out = scalar(Math.min(a.x, b.x));
          break;
        case 'max':
          out = scalar(Math.max(a.x, b.x));
          break;
        case 'clamp':
          out = scalar(Math.max(b.x, Math.min(c.x || 100, a.x)));
          break;
        case 'lerp': {
          const t = Math.max(0, Math.min(1, c.x));
          out = scalar(a.x + (b.x - a.x) * t);
          break;
        }
        case 'vec2':
          out = vec(a.x, b.x, 0);
          break;
        case 'vec3':
          out = vec(a.x, b.x, c.x);
          break;
        case 'dot':
          out = scalar(a.x * b.x + a.y * b.y + a.z * b.z);
          break;
        case 'cross':
          out = vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
          break;
        case 'length':
          out = scalar(Math.hypot(a.x, a.y, a.z));
          break;
        case 'norm': {
          const len = Math.hypot(a.x, a.y, a.z) || 1;
          out = vec(a.x / len, a.y / len, a.z / len);
          break;
        }
      }
    }

    visiting.delete(nodeId);
    results.set(nodeId, out);
    return out;
  };

  for (const n of graph.nodes) {
    if (n.kind === 'math_const' || n.kind === 'math_op') {
      evalNode(n.id, graph);
    }
  }
  return results;
}

/* =========================================================================
 * 2. RECURSIVE COLLECTION OF MATH, PHYSICS & CROSS-DOMAIN ATOMIC NODES
 * ========================================================================= */

export interface EffectiveAtomicAndPhysicsCollection {
  mathConsts: MathConstNode[];
  mathOps: MathOpNode[];
  physicsForces: PhysicsForceNode[];
  physicsBodies: PhysicsBodyNode[];
  physicsWorlds: PhysicsWorldNode[];
  meshVertices3d: MeshVertex3DNode[];
  shaderOps3d: ShaderOp3DNode[];
  audioOscs: AudioOscNode[];
  videoPixelOps: VideoPixelOpNode[];
  ribbonCommands: RibbonCommandNode[];
  officeCells: OfficeCellNode[];
  officeRuns: OfficeRunNode[];
  formRules: FormRuleNode[];
  uiAtoms: UiAtomNode[];
  allNodes: GraphNode[];
}

export function collectEffectivePhysicsAndAtoms(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>
): EffectiveAtomicAndPhysicsCollection {
  const out: EffectiveAtomicAndPhysicsCollection = {
    mathConsts: [],
    mathOps: [],
    physicsForces: [],
    physicsBodies: [],
    physicsWorlds: [],
    meshVertices3d: [],
    shaderOps3d: [],
    audioOscs: [],
    videoPixelOps: [],
    ribbonCommands: [],
    officeCells: [],
    officeRuns: [],
    formRules: [],
    uiAtoms: [],
    allNodes: []
  };
  const seen = new Set<string>();

  const walk = (nodes: readonly GraphNode[], depth: number) => {
    if (depth > 6) return;
    for (const n of nodes) {
      if (!seen.has(n.id)) {
        seen.add(n.id);
        if (n.kind === 'math_const') { out.mathConsts.push(n); out.allNodes.push(n); }
        else if (n.kind === 'math_op') { out.mathOps.push(n); out.allNodes.push(n); }
        else if (n.kind === 'physics_force') { out.physicsForces.push(n); out.allNodes.push(n); }
        else if (n.kind === 'physics_body') { out.physicsBodies.push(n); out.allNodes.push(n); }
        else if (n.kind === 'physics_world') { out.physicsWorlds.push(n); out.allNodes.push(n); }
        else if (n.kind === 'mesh_vertex_3d') { out.meshVertices3d.push(n); out.allNodes.push(n); }
        else if (n.kind === 'shader_op_3d') { out.shaderOps3d.push(n); out.allNodes.push(n); }
        else if (n.kind === 'audio_osc') { out.audioOscs.push(n); out.allNodes.push(n); }
        else if (n.kind === 'video_pixel_op') { out.videoPixelOps.push(n); out.allNodes.push(n); }
        else if (n.kind === 'ribbon_command') { out.ribbonCommands.push(n); out.allNodes.push(n); }
        else if (n.kind === 'office_cell') { out.officeCells.push(n); out.allNodes.push(n); }
        else if (n.kind === 'office_run') { out.officeRuns.push(n); out.allNodes.push(n); }
        else if (n.kind === 'form_rule') { out.formRules.push(n); out.allNodes.push(n); }
        else if (n.kind === 'ui_atom') { out.uiAtoms.push(n); out.allNodes.push(n); }
      }
      if ('subGraph' in n && n.subGraph && Array.isArray(n.subGraph.nodes) && n.subGraph.nodes.length > 0) {
        walk(n.subGraph.nodes, depth + 1);
      }
    }
  };
  walk(graph.nodes, 0);
  return out;
}

/* =========================================================================
 * 3. DETERMINISTIC 2D RIGID-BODY PHYSICS ENGINE (SEMI-IMPLICIT EULER)
 * ========================================================================= */

export interface SimPhysicsBody {
  id: string;
  name: string;
  label: string;
  shape: PhysicsBodyNode['bodyShape'];
  isStatic: boolean;
  mass: number;
  restitution: number;
  friction: number;
  radius: number;
  width: number;
  height: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  fillHex: string;
  trail: Array<{ x: number; y: number }>;
  localForceIds: string[];
}

export interface SimPhysicsForce {
  id: string;
  name: string;
  forceKind: PhysicsForceNode['forceKind'];
  fx: number;
  fy: number;
  stiffness: number;
  damping: number;
  anchorX: number;
  anchorY: number;
  accentHex: string;
  isGlobal: boolean;
}

export interface PhysicsWorldSimulation {
  worldId: string;
  title: string;
  width: number;
  height: number;
  gravityY: number;
  damping: number;
  bodies: SimPhysicsBody[];
  forces: SimPhysicsForce[];
  mathValues: Map<string, MathSignalValue>;
  stepCount: number;
  simTimeSec: number;
  collisionCount: number;
  kineticEnergy: number;
  potentialEnergy: number;
  maxSpeed: number;
}

export function createPhysicsSimulation(
  worldNode: PhysicsWorldNode,
  graph: SpecGraph,
  env: RuntimeStateMap = {}
): PhysicsWorldSimulation {
  const mathValues = evaluateMathGraph(graph, env);
  const mathEnv: RuntimeStateMap = { ...env };
  for (const n of graph.nodes) {
    const mv = mathValues.get(n.id);
    if (mv) mathEnv[n.name] = Math.round(mv.x * 1000) / 1000;
  }

  const bodyNodes: PhysicsBodyNode[] = [];
  const forceMap = new Map<string, { node: PhysicsForceNode; isGlobal: boolean }>();
  const bodyLocalForces = new Map<string, string[]>();

  const collectScope = (scope: SpecGraph, targetWorldId: string | null, depth: number) => {
    if (depth > 5) return;
    const candidates = targetWorldId
      ? scope.edges
          .filter((e) => e.toNode === targetWorldId && (e.toPort === 'bodies' || e.toPort === 'forces'))
          .map((e) => scope.nodes.find((n) => n.id === e.fromNode))
          .filter((n): n is GraphNode => Boolean(n))
      : scope.nodes;

    for (const n of candidates) {
      if (n.kind === 'physics_body' && !bodyNodes.some((b) => b.id === n.id)) {
        bodyNodes.push(n);
        const fIds = scope.edges
          .filter((e) => e.toNode === n.id && e.toPort === 'forces')
          .map((e) => scope.nodes.find((fn) => fn.id === e.fromNode))
          .filter((fn): fn is PhysicsForceNode => Boolean(fn && fn.kind === 'physics_force'))
          .map((fn) => {
            if (!forceMap.has(fn.id)) forceMap.set(fn.id, { node: fn, isGlobal: false });
            return fn.id;
          });
        bodyLocalForces.set(n.id, fIds);
      } else if (n.kind === 'physics_force') {
        forceMap.set(n.id, { node: n, isGlobal: true });
      } else if (n.kind === 'subprogram' && n.subGraph?.nodes?.length) {
        collectScope(n.subGraph, null, depth + 1);
      }
    }
  };

  if (worldNode.subGraph?.nodes?.length) collectScope(worldNode.subGraph, null, 0);
  collectScope(graph, worldNode.id, 0);

  const resolveMathInput = (nodeId: string, portId: string): MathSignalValue | null => {
    const edge = graph.edges.find((e) => e.toNode === nodeId && e.toPort === portId);
    if (!edge) return null;
    return mathValues.get(edge.fromNode) ?? null;
  };

  const forces: SimPhysicsForce[] = [...forceMap.values()].map(({ node: fn, isGlobal }) => {
    const magSig = resolveMathInput(fn.id, 'mag');
    const dirSig = resolveMathInput(fn.id, 'dir');
    let subScalar = 0;
    if (fn.subGraph?.nodes?.length) {
      const subM = evaluateMathGraph(fn.subGraph, mathEnv);
      const last = [...fn.subGraph.nodes].reverse().find((sn) => sn.kind === 'math_op' || sn.kind === 'math_const');
      if (last && subM.has(last.id)) subScalar = subM.get(last.id)!.x;
    }
    const baseFx = evalNumExpr(fn.fxExpr, mathEnv, 0);
    const baseFy = evalNumExpr(fn.fyExpr, mathEnv, fn.forceKind === 'gravity' ? worldNode.gravityY : 0);
    const fx = magSig?.isVec ? magSig.x : dirSig ? baseFx + dirSig.x : baseFx;
    const fy = magSig?.isVec ? magSig.y : magSig ? magSig.x : subScalar !== 0 ? subScalar : baseFy;
    return {
      id: fn.id,
      name: fn.name,
      forceKind: fn.forceKind,
      fx,
      fy,
      stiffness: fn.stiffness ?? 18,
      damping: fn.damping ?? 0.96,
      anchorX: fn.anchorX ?? worldNode.widthPx / 2,
      anchorY: fn.anchorY ?? 60,
      accentHex: fn.accentHex || '#ef4444',
      isGlobal
    };
  });

  const bodies: SimPhysicsBody[] = bodyNodes.map((bn, idx) => {
    const kinSig = resolveMathInput(bn.id, 'math');
    const x = evalNumExpr(bn.initXExpr, mathEnv, 100 + idx * 120);
    const y = evalNumExpr(bn.initYExpr, mathEnv, 80 + idx * 35);
    const vx = kinSig?.isVec ? kinSig.x : evalNumExpr(bn.initVxExpr, mathEnv, 0);
    const vy = kinSig?.isVec ? kinSig.y : evalNumExpr(bn.initVyExpr, mathEnv, 0);
    return {
      id: bn.id,
      name: bn.name,
      label: bn.label || bn.name,
      shape: bn.bodyShape || 'circle',
      isStatic: Boolean(bn.isStatic),
      mass: Math.max(0.1, Number(bn.mass) || 1),
      restitution: Math.max(0, Math.min(1, Number(bn.restitution ?? 0.8))),
      friction: Math.max(0, Math.min(1, Number(bn.friction ?? 0.05))),
      radius: Math.max(8, Number(bn.radiusPx) || 20),
      width: Math.max(16, Number(bn.widthPx) || 44),
      height: Math.max(16, Number(bn.heightPx) || 44),
      x,
      y,
      vx,
      vy,
      fx: 0,
      fy: 0,
      fillHex: bn.fillHex || '#f97316',
      trail: [{ x, y }],
      localForceIds: bodyLocalForces.get(bn.id) ?? []
    };
  });

  const sim: PhysicsWorldSimulation = {
    worldId: worldNode.id,
    title: worldNode.title || worldNode.name,
    width: Math.max(240, worldNode.widthPx || 540),
    height: Math.max(180, worldNode.heightPx || 320),
    gravityY: worldNode.gravityY ?? 640,
    damping: Math.max(0.8, Math.min(1, worldNode.damping ?? 0.995)),
    bodies,
    forces,
    mathValues,
    stepCount: 0,
    simTimeSec: 0,
    collisionCount: 0,
    kineticEnergy: 0,
    potentialEnergy: 0,
    maxSpeed: 0
  };
  recomputeTelemetry(sim);
  return sim;
}

function recomputeTelemetry(sim: PhysicsWorldSimulation): void {
  let ke = 0;
  let pe = 0;
  let maxSp = 0;
  const gEff = Math.abs(sim.gravityY) / 100;
  for (const b of sim.bodies) {
    if (b.isStatic) continue;
    const speed = Math.hypot(b.vx, b.vy);
    maxSp = Math.max(maxSp, speed);
    ke += 0.5 * b.mass * (speed / 100) * (speed / 100);
    const heightAboveFloor = Math.max(0, (sim.height - b.y) / 100);
    pe += b.mass * gEff * heightAboveFloor;
  }
  sim.kineticEnergy = Math.round(ke * 100) / 100;
  sim.potentialEnergy = Math.round(pe * 100) / 100;
  sim.maxSpeed = Math.round(maxSp * 10) / 10;
}

export function stepPhysicsSimulation(sim: PhysicsWorldSimulation, dtSec = 0.016): PhysicsWorldSimulation {
  const dt = Math.max(0.001, Math.min(0.05, dtSec));
  const hasExplicitGravity = sim.forces.some((f) => f.isGlobal && f.forceKind === 'gravity');

  for (const b of sim.bodies) {
    b.fx = 0;
    b.fy = 0;
    if (b.isStatic) continue;

    if (!hasExplicitGravity && sim.gravityY !== 0) {
      b.fy += b.mass * sim.gravityY;
    }

    for (const f of sim.forces) {
      if (!f.isGlobal && !b.localForceIds.includes(f.id)) continue;
      if (f.forceKind === 'gravity' || f.forceKind === 'wind' || f.forceKind === 'custom_expr') {
        b.fx += f.fx * b.mass;
        b.fy += f.fy * b.mass;
      } else if (f.forceKind === 'spring') {
        const dx = b.x - f.anchorX;
        const dy = b.y - f.anchorY;
        b.fx += -f.stiffness * dx - (1 - f.damping) * 60 * b.vx;
        b.fy += -f.stiffness * dy - (1 - f.damping) * 60 * b.vy;
      } else if (f.forceKind === 'drag') {
        b.fx += -b.vx * Math.max(0.05, Math.abs(f.fx) * 0.01 || 0.25);
        b.fy += -b.vy * Math.max(0.05, Math.abs(f.fy) * 0.01 || 0.25);
      } else if (f.forceKind === 'radial') {
        const dx = f.anchorX - b.x;
        const dy = f.anchorY - b.y;
        const dist = Math.max(20, Math.hypot(dx, dy));
        const mag = (f.fx || 40000) / (dist * dist);
        b.fx += (dx / dist) * mag * b.mass;
        b.fy += (dy / dist) * mag * b.mass;
      }
    }

    // Semi-Implicit Euler integration
    const ax = b.fx / b.mass;
    const ay = b.fy / b.mass;
    b.vx = (b.vx + ax * dt) * sim.damping;
    b.vy = (b.vy + ay * dt) * sim.damping;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // World boundary collisions
    const halfW = b.shape === 'box' ? b.width / 2 : b.radius;
    const halfH = b.shape === 'box' ? b.height / 2 : b.radius;
    if (b.x - halfW < 0) {
      b.x = halfW;
      b.vx = Math.abs(b.vx) * b.restitution;
      sim.collisionCount++;
    } else if (b.x + halfW > sim.width) {
      b.x = sim.width - halfW;
      b.vx = -Math.abs(b.vx) * b.restitution;
      sim.collisionCount++;
    }
    if (b.y - halfH < 0) {
      b.y = halfH;
      b.vy = Math.abs(b.vy) * b.restitution;
      sim.collisionCount++;
    } else if (b.y + halfH > sim.height) {
      b.y = sim.height - halfH;
      b.vy = -Math.abs(b.vy) * b.restitution;
      b.vx *= 1 - b.friction;
      sim.collisionCount++;
    }

    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 48) b.trail.shift();
  }

  // Pairwise elastic collision resolution
  for (let i = 0; i < sim.bodies.length; i++) {
    for (let j = i + 1; j < sim.bodies.length; j++) {
      const a = sim.bodies[i];
      const b = sim.bodies[j];
      if (a.isStatic && b.isStatic) continue;
      const ra = a.shape === 'box' ? Math.max(a.width, a.height) / 2 : a.radius;
      const rb = b.shape === 'box' ? Math.max(b.width, b.height) / 2 : b.radius;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = ra + rb;
      if (dist > 0.001 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        const invMa = a.isStatic ? 0 : 1 / a.mass;
        const invMb = b.isStatic ? 0 : 1 / b.mass;
        const invSum = invMa + invMb || 1;
        a.x -= nx * overlap * (invMa / invSum);
        a.y -= ny * overlap * (invMa / invSum);
        b.x += nx * overlap * (invMb / invSum);
        b.y += ny * overlap * (invMb / invSum);

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal < 0) {
          const e = Math.min(a.restitution, b.restitution);
          const jImp = (-(1 + e) * velAlongNormal) / invSum;
          a.vx -= jImp * invMa * nx;
          a.vy -= jImp * invMa * ny;
          b.vx += jImp * invMb * nx;
          b.vy += jImp * invMb * ny;
          sim.collisionCount++;
        }
      }
    }
  }

  sim.stepCount++;
  sim.simTimeSec = Math.round((sim.simTimeSec + dt) * 1000) / 1000;
  recomputeTelemetry(sim);
  return sim;
}

/* =========================================================================
 * 4. BIDIRECTIONAL "⇄ TO NODES" CONVERTERS (Physics & Atomic Primitives)
 * ========================================================================= */

export function physicsWorldToSubGraph(node: PhysicsWorldNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Physics Sub-Program`,
    nodes: [
      { id: `${node.id}_g`, category: 'viewmodel', kind: 'math_const', name: 'GravityConst', constKind: 'gravity', valueX: node.gravityY || 640, unit: 'px/s²', x: 40, y: 60 },
      { id: `${node.id}_f`, category: 'design', kind: 'physics_force', name: 'GravityField', forceKind: 'gravity', fxExpr: '0', fyExpr: '640', accentHex: '#ef4444', x: 300, y: 60 },
      { id: `${node.id}_b`, category: 'design', kind: 'physics_body', name: 'PrimaryOrb', bodyShape: 'circle', isStatic: false, mass: 2, restitution: 0.85, friction: 0.05, radiusPx: 22, widthPx: 44, heightPx: 44, initXExpr: '180', initYExpr: '80', initVxExpr: '130', initVyExpr: '-40', fillHex: '#f97316', label: 'Orb', x: 580, y: 60 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: `${node.id}_g`, fromPort: 'val', toNode: `${node.id}_f`, toPort: 'mag' },
      { id: `${node.id}_e2`, fromNode: `${node.id}_f`, fromPort: 'force', toNode: `${node.id}_b`, toPort: 'forces' }
    ]
  };
}

export function physicsForceToSubGraph(node: PhysicsForceNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Atomic Math Sub-Program`,
    nodes: [
      { id: `${node.id}_c1`, category: 'viewmodel', kind: 'math_const', name: 'BaseAccel', constKind: 'literal', valueX: Number(node.fyExpr) || 640, unit: 'px/s²', x: 60, y: 60 },
      { id: `${node.id}_c2`, category: 'viewmodel', kind: 'math_const', name: 'ScaleFactor', constKind: 'literal', valueX: 1, x: 60, y: 200 },
      { id: `${node.id}_op`, category: 'viewmodel', kind: 'math_op', name: 'ForceMagnitude', op: 'mul', x: 340, y: 120 }
    ],
    edges: [
      { id: `${node.id}_fe1`, fromNode: `${node.id}_c1`, fromPort: 'val', toNode: `${node.id}_op`, toPort: 'a' },
      { id: `${node.id}_fe2`, fromNode: `${node.id}_c2`, fromPort: 'val', toNode: `${node.id}_op`, toPort: 'b' }
    ]
  };
}

export function physicsBodyToSubGraph(node: PhysicsBodyNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Kinematics Sub-Program`,
    nodes: [
      { id: `${node.id}_vx`, category: 'viewmodel', kind: 'math_const', name: 'InitVx', constKind: 'literal', valueX: Number(node.initVxExpr) || 120, unit: 'px/s', x: 60, y: 60 },
      { id: `${node.id}_vy`, category: 'viewmodel', kind: 'math_const', name: 'InitVy', constKind: 'literal', valueX: Number(node.initVyExpr) || -60, unit: 'px/s', x: 60, y: 200 },
      { id: `${node.id}_vec`, category: 'viewmodel', kind: 'math_op', name: 'LaunchVelocity', op: 'vec2', x: 340, y: 120 }
    ],
    edges: [
      { id: `${node.id}_be1`, fromNode: `${node.id}_vx`, fromPort: 'val', toNode: `${node.id}_vec`, toPort: 'a' },
      { id: `${node.id}_be2`, fromNode: `${node.id}_vy`, fromPort: 'val', toNode: `${node.id}_vec`, toPort: 'b' }
    ]
  };
}

export function model3DToSubGraph(node: Model3DNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Atomic 3D Geometry`,
    nodes: [
      { id: `${node.id}_v0`, category: 'design', kind: 'mesh_vertex_3d', name: 'ApexVertex', primKind: 'vertex', xExpr: '0', yExpr: '1.2', zExpr: '0', u: 0.5, v: 1, colorHex: node.material?.colorHex || '#38bdf8', x: 60, y: 50 },
      { id: `${node.id}_v1`, category: 'design', kind: 'mesh_vertex_3d', name: 'BaseTriA', primKind: 'triangle', xExpr: '-1', yExpr: '-0.8', zExpr: '0.8', u: 0, v: 0, colorHex: '#6366f1', indicesCsv: '0,1,2', x: 60, y: 190 },
      { id: `${node.id}_v2`, category: 'design', kind: 'mesh_vertex_3d', name: 'BaseTriB', primKind: 'triangle', xExpr: '1', yExpr: '-0.8', zExpr: '0.8', u: 1, v: 0, colorHex: '#a855f7', indicesCsv: '0,2,3', x: 60, y: 330 }
    ],
    edges: []
  };
}

export function material3DToSubGraph(node: Material3DNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Atomic Shader Graph`,
    nodes: [
      { id: `${node.id}_sh1`, category: 'design', kind: 'shader_op_3d', name: 'BasePattern', shaderOp: 'checker', colorAHex: node.colorHex || '#38bdf8', colorBHex: node.secondaryColorHex || '#0f172a', scaleExpr: String(node.patternScale || 4), x: 60, y: 80 },
      { id: `${node.id}_sh2`, category: 'design', kind: 'shader_op_3d', name: 'RimFresnel', shaderOp: 'fresnel', colorAHex: '#f8fafc', colorBHex: node.colorHex || '#38bdf8', scaleExpr: '2', intensityExpr: '0.85', x: 340, y: 80 }
    ],
    edges: [{ id: `${node.id}_se1`, fromNode: `${node.id}_sh1`, fromPort: 'shader', toNode: `${node.id}_sh2`, toPort: 'a' }]
  };
}

export function audioDspToSubGraph(node: AudioDspNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Atomic Oscillator Sub-Program`,
    nodes: [
      { id: `${node.id}_osc1`, category: 'design', kind: 'audio_osc', name: 'CarrierOsc', oscKind: 'sine', freqExpr: '440', gainExpr: '0.6', attackMs: 10, releaseMs: 150, x: 60, y: 80 },
      { id: `${node.id}_osc2`, category: 'design', kind: 'audio_osc', name: 'HarmonicOsc', oscKind: 'triangle', freqExpr: '880', gainExpr: '0.25', attackMs: 20, releaseMs: 220, x: 60, y: 220 }
    ],
    edges: []
  };
}

export function videoDspToSubGraph(node: VideoDspNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Atomic Pixel Kernel Sub-Program`,
    nodes: [
      { id: `${node.id}_px1`, category: 'design', kind: 'video_pixel_op', name: 'ChannelGrade', pixelOp: 'channel_gain', rExpr: '1.15', gExpr: '1.0', bExpr: '0.9', strengthExpr: '1.0', x: 60, y: 80 },
      { id: `${node.id}_px2`, category: 'design', kind: 'video_pixel_op', name: 'VignettePass', pixelOp: 'vignette', rExpr: '1', gExpr: '1', bExpr: '1', strengthExpr: '0.45', x: 340, y: 80 }
    ],
    edges: [{ id: `${node.id}_ve1`, fromNode: `${node.id}_px1`, fromPort: 'out', toNode: `${node.id}_px2`, toPort: 'in' }]
  };
}

export function ribbonContainerToSubGraph(node: RibbonNode | RibbonTabNode | RibbonGroupNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Atomic Ribbon Commands`,
    nodes: [
      { id: `${node.id}_rc1`, category: 'design', kind: 'ribbon_command', name: 'SaveCommand', role: 'qat_action', commandId: 'save', label: 'Save', icon: '💾', shortcut: 'Ctrl+S', enabledExpr: 'true', x: 60, y: 70 },
      { id: `${node.id}_rc2`, category: 'design', kind: 'ribbon_command', name: 'ExportPdfCommand', role: 'menu_item', commandId: 'export_pdf', label: 'Export PDF', icon: '📕', shortcut: 'Ctrl+E', enabledExpr: 'true', x: 60, y: 210 }
    ],
    edges: []
  };
}

/* =========================================================================
 * 5. CONTEXTUAL SUB-PALETTE REGISTRY (USED BY STUDIO IDE + DOCS + TESTS)
 * ========================================================================= */

export interface SubPaletteSpec {
  title: string;
  subtitle: string;
  accentHex: string;
  recommendedKinds: NodeKind[];
}

export const CONTEXTUAL_SUB_PALETTES: Record<string, SubPaletteSpec> = {
  physics_world: {
    title: '⚛ Physics World Sub-Palette',
    subtitle: 'Compose bodies & force fields from atomic math primitives',
    accentHex: '#f97316',
    recommendedKinds: ['math_const', 'math_op', 'physics_force', 'physics_body', 'state', 'computed', 'invariant', 'subprogram']
  },
  physics_body: {
    title: '⚛ Physics Body Kinematics Sub-Palette',
    subtitle: 'Build velocity, momentum & trajectory from atomic Math ops',
    accentHex: '#f97316',
    recommendedKinds: ['math_const', 'math_op', 'physics_force', 'state', 'computed']
  },
  physics_force: {
    title: '⚛ Force Field Math Sub-Palette',
    subtitle: 'Wire atomic constants & trig/vector ops into force magnitude',
    accentHex: '#ef4444',
    recommendedKinds: ['math_const', 'math_op', 'state', 'computed']
  },
  drawing_context: {
    title: '⚛ 2D DrawingContext Sub-Palette',
    subtitle: 'Chain atomic 2D draw commands, loops & math ops',
    accentHex: '#f43f5e',
    recommendedKinds: ['draw_cmd_2d', 'draw_group_2d', 'shape_2d', 'math_const', 'math_op', 'subprogram']
  },
  draw_group_2d: {
    title: '⚛ 2D Draw Group Sub-Palette',
    subtitle: 'Compose loop & transform draw commands',
    accentHex: '#e11d48',
    recommendedKinds: ['draw_cmd_2d', 'draw_group_2d', 'math_const', 'math_op']
  },
  model_3d: {
    title: '⚛ 3D Geometry Sub-Palette',
    subtitle: 'Construct meshes from atomic 3D vertices, triangles & shaders',
    accentHex: '#0ea5e9',
    recommendedKinds: ['mesh_vertex_3d', 'shader_op_3d', 'material_3d', 'math_const', 'math_op']
  },
  material_3d: {
    title: '⚛ 3D Shader Sub-Palette',
    subtitle: 'Chain atomic procedural shader ops & math signals',
    accentHex: '#a855f7',
    recommendedKinds: ['shader_op_3d', 'math_const', 'math_op', 'state']
  },
  transform_3d: {
    title: '⚛ 3D Assembly Sub-Palette',
    subtitle: 'Compose meshes, vertices, materials, lights & nested transforms',
    accentHex: '#0284c7',
    recommendedKinds: ['mesh_vertex_3d', 'shader_op_3d', 'model_3d', 'material_3d', 'transform_3d', 'light_3d', 'camera_3d']
  },
  audio_dsp: {
    title: '⚛ Audio DSP Sub-Palette',
    subtitle: 'Build sound graphs from atomic sample oscillators & DSP nodes',
    accentHex: '#10b981',
    recommendedKinds: ['audio_osc', 'audio_dsp', 'audio_clip', 'math_const', 'math_op']
  },
  video_dsp: {
    title: '⚛ Video Pixel Kernel Sub-Palette',
    subtitle: 'Chain per-pixel RGBA ops, shaders & frame DSP stages',
    accentHex: '#6366f1',
    recommendedKinds: ['video_pixel_op', 'video_dsp', 'video_clip', 'math_const', 'math_op']
  },
  ribbon: {
    title: '⚛ Office Ribbon Sub-Palette',
    subtitle: 'Compose tabs, groups, galleries & atomic ribbon commands',
    accentHex: '#185abd',
    recommendedKinds: ['ribbon_command', 'ribbon_button', 'ribbon_gallery', 'ribbon_group', 'ribbon_tab']
  },
  ribbon_tab: {
    title: '⚛ Ribbon Tab Sub-Palette',
    subtitle: 'Add groups, buttons, galleries & atomic commands',
    accentHex: '#2563eb',
    recommendedKinds: ['ribbon_command', 'ribbon_button', 'ribbon_gallery', 'ribbon_group']
  },
  ribbon_group: {
    title: '⚛ Ribbon Group Sub-Palette',
    subtitle: 'Wire atomic commands, push/toggle/split buttons & galleries',
    accentHex: '#7c3aed',
    recommendedKinds: ['ribbon_command', 'ribbon_button', 'ribbon_gallery']
  },
  report_document: {
    title: '⚛ Banded Report Sub-Palette',
    subtitle: 'Add bands, formula/KPI fields, charts & Office runs',
    accentHex: '#2563eb',
    recommendedKinds: ['report_band', 'report_field', 'report_chart', 'office_run', 'doc_callout', 'subprogram']
  },
  report_band: {
    title: '⚛ Report Band Sub-Palette',
    subtitle: 'Compose atomic report fields, charts & styled runs',
    accentHex: '#f59e0b',
    recommendedKinds: ['report_field', 'report_chart', 'office_run', 'math_op']
  },
  form_builder: {
    title: '⚛ Provable Form Sub-Palette',
    subtitle: 'Compose wizard steps, fields & atomic Lean 4 validation rules',
    accentHex: '#10b981',
    recommendedKinds: ['form_rule', 'form_field', 'form_section', 'invariant', 'subprogram']
  },
  form_section: {
    title: '⚛ Form Section Sub-Palette',
    subtitle: 'Add atomic validation rules & input/computed fields',
    accentHex: '#059669',
    recommendedKinds: ['form_rule', 'form_field', 'math_op']
  },
  office_document: {
    title: '⚛ Office OpenXML Sub-Palette',
    subtitle: 'Compose Word sections, Excel sheets/cells, slides & styled runs',
    accentHex: '#185abd',
    recommendedKinds: ['office_cell', 'office_run', 'office_section', 'office_sheet', 'office_slide', 'report_chart', 'subprogram']
  },
  office_sheet: {
    title: '⚛ Excel Sheet Sub-Palette',
    subtitle: 'Author individual Excel cells, formulas & table rows',
    accentHex: '#16a34a',
    recommendedKinds: ['office_cell', 'doc_table_row', 'math_const', 'math_op']
  },
  office_slide: {
    title: '⚛ PowerPoint Slide Sub-Palette',
    subtitle: 'Compose styled runs, paragraphs, charts & shapes',
    accentHex: '#ea580c',
    recommendedKinds: ['office_run', 'doc_paragraph', 'report_chart', 'shape_2d']
  },
  office_section: {
    title: '⚛ Word / PDF Section Sub-Palette',
    subtitle: 'Compose styled runs, paragraphs, tables & callouts',
    accentHex: '#2563eb',
    recommendedKinds: ['office_run', 'doc_inline', 'doc_paragraph', 'doc_table', 'doc_callout']
  },
  domain_entity: {
    title: '⚛ Domain Entity Sub-Palette',
    subtitle: 'Define atomic fields, methods & formal invariants',
    accentHex: '#0ea5e9',
    recommendedKinds: ['domain_field', 'service_method', 'invariant']
  },
  db_mapping: {
    title: '⚛ ORM Mapping Sub-Palette',
    subtitle: 'Define atomic SQL columns, indexes & foreign keys',
    accentHex: '#14b8a6',
    recommendedKinds: ['db_column', 'domain_field']
  },
  service_contract: {
    title: '⚛ Service Contract Sub-Palette',
    subtitle: 'Define atomic interface method signatures',
    accentHex: '#6366f1',
    recommendedKinds: ['service_method']
  },
  service_class: {
    title: '⚛ Service Implementation Sub-Palette',
    subtitle: 'Build service methods from logic & atomic math ops',
    accentHex: '#8b5cf6',
    recommendedKinds: ['service_method', 'math_op', 'computed']
  },
  di_container: {
    title: '⚛ IoC Container Sub-Palette',
    subtitle: 'Wire atomic DI bindings, modules, services & mocks',
    accentHex: '#10b981',
    recommendedKinds: ['di_binding', 'di_module', 'service_class', 'mock_service']
  },
  di_module: {
    title: '⚛ DI Module Sub-Palette',
    subtitle: 'Package entities, ORM, contracts, services & bindings',
    accentHex: '#a855f7',
    recommendedKinds: ['domain_entity', 'domain_field', 'db_mapping', 'service_contract', 'service_class', 'di_binding', 'mock_service']
  },
  mock_service: {
    title: '⚛ Mock Service Sub-Palette',
    subtitle: 'Define atomic method stubs & spy call assertions',
    accentHex: '#f59e0b',
    recommendedKinds: ['mock_stub', 'service_method']
  },
  rich_document: {
    title: '⚛ Rich Document Sub-Palette',
    subtitle: 'Compose sections, fragments, paragraphs, tables & inline runs',
    accentHex: '#0ea5e9',
    recommendedKinds: ['doc_inline', 'doc_list_item', 'doc_table_row', 'doc_style', 'doc_fragment', 'doc_section', 'doc_paragraph', 'doc_table', 'doc_callout']
  },
  doc_section: {
    title: '⚛ Document Section Sub-Palette',
    subtitle: 'Add atomic inline runs, list items, paragraphs & callouts',
    accentHex: '#38bdf8',
    recommendedKinds: ['doc_inline', 'doc_list_item', 'doc_paragraph', 'doc_table', 'doc_callout', 'doc_fragment']
  },
  doc_paragraph: {
    title: '⚛ Paragraph Sub-Palette',
    subtitle: 'Compose rich inline runs & list items',
    accentHex: '#a855f7',
    recommendedKinds: ['doc_inline', 'doc_list_item', 'doc_style']
  },
  doc_table: {
    title: '⚛ Table Sub-Palette',
    subtitle: 'Define atomic header/body rows & inline cells',
    accentHex: '#0284c7',
    recommendedKinds: ['doc_table_row', 'doc_inline']
  },
  doc_callout: {
    title: '⚛ Callout Sub-Palette',
    subtitle: 'Compose inline runs & styled spans',
    accentHex: '#14b8a6',
    recommendedKinds: ['doc_inline', 'office_run']
  },
  doc_fragment: {
    title: '⚛ Reusable Fragment Sub-Palette',
    subtitle: 'Build portable document clauses with atomic runs & blocks',
    accentHex: '#0284c7',
    recommendedKinds: ['doc_inline', 'doc_list_item', 'doc_table_row', 'doc_section', 'doc_paragraph', 'doc_callout', 'doc_style']
  },
  subprogram: {
    title: '⚛ Reusable Sub-Program Sub-Palette',
    subtitle: 'Compose atomic primitives for any domain and export via typed ports',
    accentHex: '#a855f7',
    recommendedKinds: ['math_const', 'math_op', 'physics_force', 'physics_body', 'schema_field', 'schema_relation', 'schema_index', 'data_seed', 'data_schema', 'draw_cmd_2d', 'mesh_vertex_3d', 'doc_inline', 'form_rule', 'office_cell', 'ui_atom', 'state', 'computed']
  },
  data_schema: {
    title: '⚛ Visual Table / Document Schema Sub-Palette',
    subtitle: 'Define atomic fields/docPaths, foreign keys, indexes, CHECK rules & seed rows',
    accentHex: '#14b8a6',
    recommendedKinds: ['schema_field', 'schema_relation', 'schema_index', 'data_seed', 'subprogram']
  },
  custom_datasource: {
    title: '⚛ Custom Data Source Sub-Palette',
    subtitle: 'Compose relational tables, document collections, seeds & init migrations',
    accentHex: '#f97316',
    recommendedKinds: ['data_schema', 'schema_field', 'schema_relation', 'schema_index', 'data_seed', 'data_migration', 'subprogram']
  },
  data_migration: {
    title: '⚛ DB Init & Migration Sub-Palette',
    subtitle: 'Author schema tables, indexes, constraints & seed fixtures for DB init',
    accentHex: '#a855f7',
    recommendedKinds: ['data_schema', 'schema_index', 'schema_relation', 'data_seed']
  },
  db_workbench: {
    title: '⚛ Database Workbench Sub-Palette',
    subtitle: 'Wire Custom Data Sources, Schemas, Migrations & Queries into this Workbench',
    accentHex: '#0f766e',
    recommendedKinds: ['custom_datasource', 'data_schema', 'data_migration', 'data_query', 'schema_field', 'data_seed', 'ui_atom', 'ui_event_atom']
  },
  state_machine: {
    title: '⚛ Finite State Machine Atomic Sub-Palette',
    subtitle: 'Compose FSM states, guarded transitions & state atoms (Copy-on-Write editable)',
    accentHex: '#f59e0b',
    recommendedKinds: ['fsm_state_atom', 'state', 'math_op', 'form_rule']
  },
  data_query: {
    title: '⚛ Data Query Pipeline Atomic Sub-Palette',
    subtitle: 'Compose filter, sort, project, join, aggregate & limit query operator atoms',
    accentHex: '#0284c7',
    recommendedKinds: ['query_op_atom', 'schema_field', 'math_op', 'data_seed']
  },
  datasource: {
    title: '⚛ Data Source Atomic Sub-Palette',
    subtitle: 'Define schema fields, query operators & seed rows',
    accentHex: '#f97316',
    recommendedKinds: ['schema_field', 'query_op_atom', 'data_seed', 'schema_index']
  },
  style: {
    title: '⚛ Style Token Atomic Sub-Palette',
    subtitle: 'Compose WCAG design styles from atomic CSS & token properties',
    accentHex: '#14b8a6',
    recommendedKinds: ['style_prop_atom', 'tpl_resource']
  },
  resource: {
    title: '⚛ Resource Dictionary Atomic Sub-Palette',
    subtitle: 'Define i18n strings, theme aliases & style property atoms',
    accentHex: '#14b8a6',
    recommendedKinds: ['style_prop_atom', 'tpl_resource']
  },
  chart: {
    title: '⚛ Chart Visualization Atomic Sub-Palette',
    subtitle: 'Compose bar, line, point, arc, axis & legend marks with UI & style atoms',
    accentHex: '#f97316',
    recommendedKinds: ['chart_series_atom', 'ui_atom', 'style_prop_atom', 'math_op']
  },
  report_chart: {
    title: '⚛ Report Chart Atomic Sub-Palette',
    subtitle: 'Compose vector report chart marks, axes & series atoms',
    accentHex: '#f97316',
    recommendedKinds: ['chart_series_atom', 'report_field', 'style_prop_atom']
  },
  audio_clip: {
    title: '⚛ Audio Clip Atomic Sub-Palette',
    subtitle: 'Build audio synthesis & PCM sample buffers from oscillators & sample atoms',
    accentHex: '#10b981',
    recommendedKinds: ['audio_osc', 'audio_sample_atom', 'math_const', 'math_op']
  },
  audio_editor: {
    title: '⚛ Audio Editor Atomic Sub-Palette',
    subtitle: 'Compose low-level PCM frames, oscillators, biquad taps & UI event controls',
    accentHex: '#10b981',
    recommendedKinds: ['audio_osc', 'audio_sample_atom', 'ui_atom', 'ui_event_atom']
  },
  video_clip: {
    title: '⚛ Video Clip Atomic Sub-Palette',
    subtitle: 'Build frame sequences from keyframes, RGBA layers & pixel kernel ops',
    accentHex: '#818cf8',
    recommendedKinds: ['video_frame_atom', 'video_pixel_op', 'draw_cmd_2d']
  },
  video_editor: {
    title: '⚛ Video Editor Atomic Sub-Palette',
    subtitle: 'Compose keyframes, RGBA layers, per-pixel kernels & editor UI atoms',
    accentHex: '#818cf8',
    recommendedKinds: ['video_frame_atom', 'video_pixel_op', 'ui_atom', 'ui_event_atom']
  },
  lean_type: {
    title: '⚛ Lean 4 Type Atomic Sub-Palette',
    subtitle: 'Compose inductive constructors, structure fields & type terms',
    accentHex: '#6366f1',
    recommendedKinds: ['lean_axiom_atom', 'math_const']
  },
  lean_def: {
    title: '⚛ Lean 4 Def Atomic Sub-Palette',
    subtitle: 'Compose pure Lean 4 definitions from atomic terms & math ops',
    accentHex: '#4f46e5',
    recommendedKinds: ['lean_axiom_atom', 'math_const', 'math_op']
  },
  lean_theorem: {
    title: '⚛ Lean 4 Theorem Atomic Sub-Palette',
    subtitle: 'Compose formal theorems from hypotheses, axioms & tactic step atoms',
    accentHex: '#10b981',
    recommendedKinds: ['lean_axiom_atom', 'math_op']
  },
  lean_tactic: {
    title: '⚛ Lean 4 Tactic Atomic Sub-Palette',
    subtitle: 'Compose reusable tactic macros from atomic proof steps',
    accentHex: '#a855f7',
    recommendedKinds: ['lean_axiom_atom', 'math_op']
  },
  invariant: {
    title: '⚛ Formal Invariant Atomic Sub-Palette',
    subtitle: 'Compose safety invariants from Lean atoms, math ops & rules',
    accentHex: '#10b981',
    recommendedKinds: ['lean_axiom_atom', 'math_op', 'form_rule']
  },
  proof_rule: {
    title: '⚛ Hoare Proof Rule Atomic Sub-Palette',
    subtitle: 'Compose precondition/postcondition proof obligations from Lean atoms',
    accentHex: '#10b981',
    recommendedKinds: ['lean_axiom_atom', 'math_op']
  },
  canvas_2d: {
    title: '⚛ 2D Canvas Atomic Sub-Palette',
    subtitle: 'Build 2D graphics from atomic draw commands, UI & event atoms',
    accentHex: '#f43f5e',
    recommendedKinds: ['draw_cmd_2d', 'math_const', 'math_op', 'ui_atom', 'ui_event_atom']
  },
  shape_2d: {
    title: '⚛ 2D Shape Atomic Sub-Palette',
    subtitle: 'Decompose vector shapes into atomic 2D path & paint commands',
    accentHex: '#f43f5e',
    recommendedKinds: ['draw_cmd_2d', 'math_const', 'math_op']
  },
  viewport_3d: {
    title: '⚛ 3D Viewport Atomic Sub-Palette',
    subtitle: 'Build 3D scenes from atomic mesh vertices, shader ops & UI events',
    accentHex: '#0ea5e9',
    recommendedKinds: ['mesh_vertex_3d', 'shader_op_3d', 'math_const', 'math_op', 'ui_atom', 'ui_event_atom']
  },
  dcs_pid_controller: {
    title: '⚛ DCS PID Controller Atomic Sub-Palette',
    subtitle: 'Compose P/I/D gains, anti-windup clamps, lead-lag & feedforward signal atoms',
    accentHex: '#f59e0b',
    recommendedKinds: ['dcs_signal_atom', 'dcs_tag_atom', 'math_const', 'math_op', 'dcs_interlock_atom']
  },
  dcs_process_plant: {
    title: '⚛ Process Plant Dynamics Atomic Sub-Palette',
    subtitle: 'Build FOPDT, dead-time, integrator, CSTR & load disturbance plant models',
    accentHex: '#22c55e',
    recommendedKinds: ['dcs_signal_atom', 'dcs_tag_atom', 'math_const', 'math_op']
  },
  dcs_control_loop: {
    title: '⚛ DCS Open/Closed Control Loop Sub-Palette',
    subtitle: 'Assemble I/O tags, signal filters, PID controller, plant model, ISA-18.2 alarms & SIS interlocks',
    accentHex: '#0ea5e9',
    recommendedKinds: ['dcs_tag_atom', 'dcs_signal_atom', 'dcs_pid_controller', 'dcs_process_plant', 'dcs_alarm_atom', 'dcs_interlock_atom', 'subprogram']
  },
  dcs_historian: {
    title: '⚛ Swinging-Door Historian Sub-Palette',
    subtitle: 'Configure archived I/O tags, deadband filters & query operators',
    accentHex: '#06b6d4',
    recommendedKinds: ['dcs_tag_atom', 'query_op_atom', 'schema_field']
  },
  dcs_mimic_screen: {
    title: '⚛ ISA-101 P&ID Mimic Screen Sub-Palette',
    subtitle: 'Place vessels, reactors, pumps, control valves, heat exchangers, pipes & instrument bubbles',
    accentHex: '#38bdf8',
    recommendedKinds: ['dcs_mimic_atom', 'draw_cmd_2d', 'dcs_tag_atom', 'dcs_alarm_atom']
  },
  hmi_dcs_console: {
    title: '⚛ DCS Operator HMI Console Sub-Palette',
    subtitle: 'Wire multi-mimic screens, open/closed control loops, historian & ISA-18.2 alarm banners',
    accentHex: '#0ea5e9',
    recommendedKinds: ['dcs_mimic_screen', 'dcs_control_loop', 'dcs_historian', 'dcs_alarm_atom', 'dcs_interlock_atom', 'dcs_mimic_atom']
  },
  hmi_trend_historian: {
    title: '⚛ Process Trend & Historian Sub-Palette',
    subtitle: 'Add trend pens, tracked DCS tags, Swinging-Door historian & chart marks',
    accentHex: '#0284c7',
    recommendedKinds: ['dcs_historian', 'dcs_tag_atom', 'chart_series_atom', 'dcs_control_loop']
  },
  shader_vertex_stage: {
    title: '⚛ @vertex WGSL Stage Atomic Sub-Palette',
    subtitle: 'Compose vertex attributes, uniforms, wave/transform WGSL ops & math atoms',
    accentHex: '#0ea5e9',
    recommendedKinds: ['shader_vertex_attr_atom', 'shader_uniform_atom', 'shader_expr_atom', 'math_const', 'math_op']
  },
  shader_fragment_stage: {
    title: '⚛ @fragment Pixel Stage Atomic Sub-Palette',
    subtitle: 'Build SDF shapes, PBR lighting, noise & UI glass shaders from atomic WGSL ops',
    accentHex: '#ec4899',
    recommendedKinds: ['shader_expr_atom', 'shader_uniform_atom', 'shader_op_3d', 'math_const', 'math_op']
  },
  shader_compute_stage: {
    title: '⚛ @compute GPGPU Stage Atomic Sub-Palette',
    subtitle: 'Assemble workgroups, storage buffers, Verlet physics forces & WGSL math kernels',
    accentHex: '#10b981',
    recommendedKinds: ['shader_workgroup_atom', 'shader_buffer_atom', 'shader_expr_atom', 'shader_uniform_atom', 'math_const', 'math_op', 'physics_force']
  },
  shader_pipeline: {
    title: '⚛ GPU Shader Pipeline Sub-Palette (WebGPU / WebGL2 / HLSL / MSL)',
    subtitle: 'Wire @vertex, @fragment & @compute stages with bind-group uniforms & storage buffers',
    accentHex: '#6366f1',
    recommendedKinds: ['shader_vertex_stage', 'shader_fragment_stage', 'shader_compute_stage', 'shader_uniform_atom', 'shader_buffer_atom', 'shader_workgroup_atom']
  },
  ui_shader_effect: {
    title: '⚛ UI Pipeline Shader Effect Sub-Palette',
    subtitle: 'Attach GPU glass, holographic borders, SDF glow & style atoms to ANY UI control',
    accentHex: '#d946ef',
    recommendedKinds: ['shader_pipeline', 'shader_fragment_stage', 'shader_uniform_atom', 'shader_expr_atom', 'style_prop_atom']
  },
  ui_shader_surface: {
    title: '⚛ Live WebGPU / WebGL2 UI Surface Sub-Palette',
    subtitle: 'Compose live GPU shader pipelines, UI shader effects & interactive overlay controls',
    accentHex: '#38bdf8',
    recommendedKinds: ['shader_pipeline', 'ui_shader_effect', 'shader_uniform_atom', 'shader_vertex_stage', 'shader_fragment_stage', 'button', 'card']
  },
  shader_compute_studio: {
    title: '⚛ GPU Compute Particle Lab Sub-Palette',
    subtitle: 'Couple @compute kernels, storage buffers, workgroups & physics force fields',
    accentHex: '#10b981',
    recommendedKinds: ['shader_compute_stage', 'shader_buffer_atom', 'shader_workgroup_atom', 'shader_pipeline', 'physics_force', 'physics_body']
  },
  matrix_script: {
    title: '⚛ matrix-script .m Script Engine Sub-Palette',
    subtitle: 'Compose SIMD dense matrices, BLAS/FFT ops & WebGPU @compute kernels',
    accentHex: '#0ea5e9',
    recommendedKinds: ['matrix_array_atom', 'matrix_op_atom', 'compute_gpu_kernel_atom', 'math_const', 'math_op']
  },
  numeric_workspace: {
    title: '⚛ Matrix Engine Workspace & gpuArray Sub-Palette',
    subtitle: 'Assemble typed matrix buffers, vectorized operators, scripts & GPU kernels',
    accentHex: '#2563eb',
    recommendedKinds: ['matrix_array_atom', 'matrix_op_atom', 'matrix_script', 'compute_gpu_kernel_atom', 'shader_buffer_atom']
  },
  dynsys_subsystem: {
    title: '⚛ Dynamic Systems Masked Subsystem Sub-Palette',
    subtitle: 'Wire continuous/discrete signal blocks (PID, TransferFcn, Integrator, Saturation, Gain)',
    accentHex: '#10b981',
    recommendedKinds: ['dynsys_block_atom', 'dynsys_signal_atom', 'dynsys_subsystem', 'math_const', 'math_op']
  },
  ode_solver: {
    title: '⚛ Dynamic Systems ODE45 / WebGPU Batch Solver Sub-Palette',
    subtitle: 'Attach WebGPU RK4 batch sweep kernels, workgroups & SIMD math atoms',
    accentHex: '#f59e0b',
    recommendedKinds: ['compute_gpu_kernel_atom', 'shader_workgroup_atom', 'shader_buffer_atom', 'math_const']
  },
  dynsys_model: {
    title: '⚛ Dynamic Systems Block Diagram Model Sub-Palette',
    subtitle: 'Build full closed-loop Dynamic Systems models from Signal Sources, Control Blocks, Subsystems & Solvers',
    accentHex: '#0ea5e9',
    recommendedKinds: ['dynsys_signal_atom', 'dynsys_block_atom', 'dynsys_subsystem', 'ode_solver', 'matrix_script', 'compute_gpu_kernel_atom']
  },
  matrix_workbench_view: {
    title: '⚛ Matrix Engine Workbench View Sub-Palette',
    subtitle: 'Connect Workspaces, .m Scripts, Matrices & WebGPU Compute Kernels to live REPL & Plots',
    accentHex: '#0ea5e9',
    recommendedKinds: ['numeric_workspace', 'matrix_script', 'matrix_array_atom', 'matrix_op_atom', 'compute_gpu_kernel_atom']
  },
  dynsys_scope_view: {
    title: '⚛ Dynamic Systems Scope & Analyzer Sub-Palette',
    subtitle: 'Connect Dynamic Systems Models, ODE45 Solvers, Signal Channels & GPU Batch Kernels',
    accentHex: '#10b981',
    recommendedKinds: ['dynsys_model', 'ode_solver', 'dynsys_signal_atom', 'dynsys_block_atom', 'dynsys_subsystem', 'compute_gpu_kernel_atom']
  },
  design_frame: {
    title: '⚛ Vector Design Frame Sub-Palette',
    subtitle: 'Compose Auto-Layout frames from atomic Paint, Effect, Vector, Layout, Text & Component Instance nodes',
    accentHex: '#6366f1',
    recommendedKinds: ['design_paint_atom', 'design_effect_atom', 'design_layout_atom', 'design_vector_atom', 'design_variable_atom', 'design_text', 'design_frame', 'design_instance']
  },
  design_text: {
    title: '⚛ Design Typography Sub-Palette',
    subtitle: 'Bind Paint fills & multi-mode Design Variables to text layers',
    accentHex: '#ec4899',
    recommendedKinds: ['design_paint_atom', 'design_variable_atom', 'design_effect_atom']
  },
  design_component: {
    title: '⚛ Master Design Component Sub-Palette',
    subtitle: 'Author reusable variant masters from atomic Paint, Layout, Effect, Vector & Text layers',
    accentHex: '#8b5cf6',
    recommendedKinds: ['design_paint_atom', 'design_layout_atom', 'design_effect_atom', 'design_vector_atom', 'design_variable_atom', 'design_text', 'design_frame']
  },
  design_instance: {
    title: '⚛ Component Instance Override Sub-Palette',
    subtitle: 'Override instance paint tokens, effects & slot geometry while keeping master immutable',
    accentHex: '#a855f7',
    recommendedKinds: ['design_paint_atom', 'design_variable_atom', 'design_effect_atom', 'design_vector_atom']
  },
  design_page: {
    title: '⚛ Vector Design Page Sub-Palette',
    subtitle: 'Organize Artboard Frames, Master Components, Instances & Multi-Mode Variable Collections',
    accentHex: '#2563eb',
    recommendedKinds: ['design_frame', 'design_component', 'design_instance', 'design_text', 'design_vector_atom', 'design_variable_atom', 'design_paint_atom']
  },
  design_artboard_view: {
    title: '⚛ Design Artboard View Sub-Palette',
    subtitle: 'Mount live multi-artboard Vector Design Pages & Frames',
    accentHex: '#6366f1',
    recommendedKinds: ['design_page', 'design_frame', 'design_component', 'design_variable_atom']
  },
  design_system_board: {
    title: '⚛ Design System Spec Board Sub-Palette',
    subtitle: 'Connect Design Variables, Master Components & Heuristic Audits for Figma Export',
    accentHex: '#8b5cf6',
    recommendedKinds: ['design_variable_atom', 'design_component', 'design_paint_atom', 'design_effect_atom', 'design_page']
  },
  os_shell_controller: {
    title: '⚛ OS Shell & Windowing Sub-Palette',
    subtitle: 'Compose Native Windows, System Tray, Rich Clipboard, File/Media Pickers & Permission Guards',
    accentHex: '#2563eb',
    recommendedKinds: ['os_window_atom', 'os_clipboard_atom', 'os_picker_atom', 'os_permission_atom', 'os_notification_channel']
  },
  hw_peripheral_hub: {
    title: '⚛ Hardware Peripherals Sub-Palette',
    subtitle: 'Connect Camera, BLE GATT, USB/HID, Serial UART, NFC, Biometrics, Printer & Gamepad Atoms',
    accentHex: '#10b981',
    recommendedKinds: ['hw_device_atom', 'os_permission_atom', 'state', 'action', 'invariant']
  },
  mobile_sensor_hub: {
    title: '⚛ Mobile, Touch & Sensor Fusion Sub-Palette',
    subtitle: 'Compose Multi-Touch Gestures, Haptics, GPS, IMU Sensors & Safe-Area Atoms',
    accentHex: '#a855f7',
    recommendedKinds: ['mobile_touch_atom', 'os_permission_atom', 'state', 'computed', 'invariant']
  },
  os_notification_channel: {
    title: '⚛ OS Notifications & Share Sub-Palette',
    subtitle: 'Wire Permission Guards, Window Focus & Action Callbacks',
    accentHex: '#f97316',
    recommendedKinds: ['os_permission_atom', 'os_window_atom', 'action']
  },
  os_integration_workbench: {
    title: '⚛ OS Integration Workbench Sub-Palette',
    subtitle: 'Bind Shell Controller, Clipboard, Pickers, Windowing & Notification Channels',
    accentHex: '#06b6d4',
    recommendedKinds: ['os_shell_controller', 'os_window_atom', 'os_clipboard_atom', 'os_picker_atom', 'os_notification_channel', 'os_permission_atom']
  },
  hw_mobile_workbench: {
    title: '⚛ Hardware & Mobile Workbench Sub-Palette',
    subtitle: 'Bind Hardware Peripheral Hub, Mobile Sensor Hub, Touch Gestures & Permission Guards',
    accentHex: '#ec4899',
    recommendedKinds: ['hw_peripheral_hub', 'mobile_sensor_hub', 'hw_device_atom', 'mobile_touch_atom', 'os_permission_atom']
  }
};

export function getSubPaletteForKind(kind: string): SubPaletteSpec | null {
  if (CONTEXTUAL_SUB_PALETTES[kind]) return CONTEXTUAL_SUB_PALETTES[kind];
  // Universal Atomic Sub-Palette fallback for EVERY complex UI/ViewModel/Control block!
  return {
    title: `⚛ Atomic Block Sub-Palette (${kind})`,
    subtitle: 'Copy-on-Write editable atomic composition — original prototype remains immutable reference',
    accentHex: '#06b6d4',
    recommendedKinds: ['ui_atom', 'style_prop_atom', 'ui_event_atom', 'state', 'math_const', 'math_op', 'fsm_state_atom', 'query_op_atom', 'lean_axiom_atom']
  };
}
