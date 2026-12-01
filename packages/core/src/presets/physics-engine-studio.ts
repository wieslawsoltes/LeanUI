import type { PresetDefinition } from '../types.js';

/**
 * Atomic Math Primitives -> Verified 2D Rigid-Body Physics Engine Studio.
 * Demonstrates bottom-up stratification:
 *   Tier 0 (Atomic): MathConst + MathOp (cos, sin, mul, vec2)
 *   Tier 1 (Composite): PhysicsForce (Gravity + Spring Damper with drill-down subGraph) + PhysicsBody
 *   Tier 2 (View): Interactive PhysicsWorld Canvas + Lean 4 energy/bounds invariants
 */
export const PHYSICS_ENGINE_STUDIO_PRESET: PresetDefinition = {
  key: 'physics_engine_studio',
  label: 'Atomic Math & 2D Physics Engine Studio (Verlet + Forces + Lean 4)',
  title: 'AtomicMathPhysicsEngine',
  nodes: [
    // ViewModel interactive controls + formal Lean 4 bounds invariant
    { id: 'st_angle', category: 'viewmodel', kind: 'state', name: 'launchAngleDeg', leanType: 'Nat', initValue: '35', x: 30, y: 30 },
    { id: 'st_speed', category: 'viewmodel', kind: 'state', name: 'launchSpeed', leanType: 'Nat', initValue: '260', x: 30, y: 150 },
    { id: 'st_grav', category: 'viewmodel', kind: 'state', name: 'gravityScale', leanType: 'Nat', initValue: '620', x: 30, y: 270 },
    { id: 'inv_speed', category: 'viewmodel', kind: 'invariant', name: 'launchSpeedSafe', expr: 'launchSpeed <= 600', x: 30, y: 400 },
    { id: 'act_boost', category: 'viewmodel', kind: 'action', name: 'BoostLaunch', expr: 'launchSpeed = Math.min(600, launchSpeed + 40)', x: 30, y: 520 },

    // Tier 0: Atomic Math Constants & Pure Vector/Trig Ops
    { id: 'mc_grav', category: 'viewmodel', kind: 'math_const', name: 'EarthGravity', constKind: 'gravity', valueX: 620, unit: 'px/s²', description: 'Atomic vertical gravitational acceleration constant', x: 310, y: 30 },
    { id: 'mc_neg', category: 'viewmodel', kind: 'math_const', name: 'UpSign', constKind: 'literal', valueX: -1, unit: 'dir', description: 'Canvas upward Y direction sign', x: 310, y: 160 },
    { id: 'mo_cos', category: 'viewmodel', kind: 'math_op', name: 'CosAngle', op: 'cos', aExpr: '35', description: 'Horizontal launch cosine factor', x: 310, y: 290 },
    { id: 'mo_sin', category: 'viewmodel', kind: 'math_op', name: 'SinAngle', op: 'sin', aExpr: '35', description: 'Vertical launch sine factor', x: 310, y: 420 },
    { id: 'mo_vx', category: 'viewmodel', kind: 'math_op', name: 'LaunchVx', op: 'mul', description: 'speed * cos(angle)', x: 560, y: 270 },
    { id: 'mo_vy_raw', category: 'viewmodel', kind: 'math_op', name: 'LaunchVyMag', op: 'mul', description: 'speed * sin(angle)', x: 560, y: 400 },
    { id: 'mo_vy', category: 'viewmodel', kind: 'math_op', name: 'LaunchVy', op: 'mul', description: '-speed * sin(angle)', x: 780, y: 400 },
    { id: 'mo_vel', category: 'viewmodel', kind: 'math_op', name: 'LaunchVec2', op: 'vec2', description: '2D velocity vector (vx, vy) built from atomic math ops', x: 780, y: 270 },

    // Tier 1: Higher-Level Physics Forces & Rigid Bodies Built on Atomic Math
    {
      id: 'pf_gravity',
      category: 'design',
      kind: 'physics_force',
      name: 'GravityForce',
      forceKind: 'gravity',
      fxExpr: '0',
      fyExpr: '620',
      accentHex: '#ef4444',
      subGraph: {
        title: 'GravityForce Atomic Math Sub-Program',
        nodes: [
          { id: 'gf_base', category: 'viewmodel', kind: 'math_const', name: 'GravityAccel', constKind: 'gravity', valueX: 620, unit: 'px/s²', x: 60, y: 60 },
          { id: 'gf_scale', category: 'viewmodel', kind: 'math_const', name: 'Multiplier', constKind: 'literal', valueX: 1, x: 60, y: 200 },
          { id: 'gf_mul', category: 'viewmodel', kind: 'math_op', name: 'EffectiveGravity', op: 'mul', x: 340, y: 120 }
        ],
        edges: [
          { id: 'gf_e1', fromNode: 'gf_base', fromPort: 'val', toNode: 'gf_mul', toPort: 'a' },
          { id: 'gf_e2', fromNode: 'gf_scale', fromPort: 'val', toNode: 'gf_mul', toPort: 'b' }
        ]
      },
      x: 560,
      y: 30
    },
    {
      id: 'pf_spring',
      category: 'design',
      kind: 'physics_force',
      name: 'HookeSpringForce',
      forceKind: 'spring',
      fxExpr: '0',
      fyExpr: '0',
      stiffness: 22,
      damping: 0.985,
      anchorX: 390,
      anchorY: 44,
      accentHex: '#10b981',
      x: 560,
      y: 150
    },
    {
      id: 'pb_orb',
      category: 'design',
      kind: 'physics_body',
      name: 'ProjectileOrb',
      bodyShape: 'circle',
      isStatic: false,
      mass: 2,
      restitution: 0.86,
      friction: 0.04,
      radiusPx: 20,
      widthPx: 40,
      heightPx: 40,
      initXExpr: '76',
      initYExpr: '210',
      initVxExpr: '210',
      initVyExpr: '-150',
      fillHex: '#f97316',
      label: 'Projectile',
      x: 1020,
      y: 220
    },
    {
      id: 'pb_pendulum',
      category: 'design',
      kind: 'physics_body',
      name: 'SpringPendulum',
      bodyShape: 'circle',
      isStatic: false,
      mass: 3,
      restitution: 0.82,
      friction: 0.03,
      radiusPx: 24,
      widthPx: 48,
      heightPx: 48,
      initXExpr: '330',
      initYExpr: '150',
      initVxExpr: '85',
      initVyExpr: '20',
      fillHex: '#10b981',
      label: 'Spring Bob',
      x: 1020,
      y: 60
    },
    {
      id: 'pb_bumper',
      category: 'design',
      kind: 'physics_body',
      name: 'StaticBumper',
      bodyShape: 'circle',
      isStatic: true,
      mass: 100,
      restitution: 0.95,
      friction: 0.02,
      radiusPx: 26,
      widthPx: 52,
      heightPx: 52,
      initXExpr: '250',
      initYExpr: '225',
      initVxExpr: '0',
      initVyExpr: '0',
      fillHex: '#6366f1',
      label: 'Bumper',
      x: 1020,
      y: 380
    },

    // Tier 2: Interactive Physics World Surface + Controls
    { id: 'v_root', category: 'view', kind: 'container', name: 'PhysicsAppRoot', tag: 'main', layout: 'col', styleVariant: 'card', x: 1290, y: 40 },
    { id: 'v_hdr', category: 'view', kind: 'text', name: 'TitleText', tag: 'h2', staticText: 'Atomic Math → 2D Physics Engine Studio', prefixText: '', suffixText: '', x: 1580, y: 20 },
    { id: 'v_row', category: 'view', kind: 'container', name: 'ControlsRow', tag: 'div', layout: 'row', styleVariant: 'plain', x: 1580, y: 120 },
    { id: 'v_btn_boost', category: 'view', kind: 'button', name: 'BoostBtn', label: '⚡ +40 Launch Speed', variant: 'primary', x: 1840, y: 110 },
    { id: 'v_stat_spd', category: 'view', kind: 'stat', name: 'SpeedStat', label: 'Launch Speed', unit: 'px/s', trend: 'up', staticValue: '260', x: 1840, y: 220 },
    {
      id: 'v_world',
      category: 'view',
      kind: 'physics_world',
      name: 'MainPhysicsWorld',
      title: 'Verified 2D Verlet / Euler Physics Arena',
      widthPx: 540,
      heightPx: 300,
      gravityY: 620,
      timeStepMs: 16,
      damping: 0.996,
      showVectors: true,
      showGrid: true,
      showTelemetry: true,
      bgHex: '#0f172a',
      autoPlay: true,
      ariaLabel: 'Interactive 2D Physics World driven by Atomic Math Nodes',
      x: 1580,
      y: 260
    }
  ],
  edges: [
    // Invariant & Action
    { id: 'pe_1', fromNode: 'st_speed', fromPort: 'val', toNode: 'inv_speed', toPort: 'check' },
    { id: 'pe_2', fromNode: 'act_boost', fromPort: 'effect', toNode: 'st_speed', toPort: 'mutate' },
    // Atomic Math DAG: (launchAngleDeg, launchSpeed) -> LaunchVec2
    { id: 'pe_3', fromNode: 'st_angle', fromPort: 'val', toNode: 'mo_cos', toPort: 'a' },
    { id: 'pe_4', fromNode: 'st_angle', fromPort: 'val', toNode: 'mo_sin', toPort: 'a' },
    { id: 'pe_5', fromNode: 'st_speed', fromPort: 'val', toNode: 'mo_vx', toPort: 'a' },
    { id: 'pe_6', fromNode: 'mo_cos', fromPort: 'out', toNode: 'mo_vx', toPort: 'b' },
    { id: 'pe_7', fromNode: 'st_speed', fromPort: 'val', toNode: 'mo_vy_raw', toPort: 'a' },
    { id: 'pe_8', fromNode: 'mo_sin', fromPort: 'out', toNode: 'mo_vy_raw', toPort: 'b' },
    { id: 'pe_9', fromNode: 'mo_vy_raw', fromPort: 'out', toNode: 'mo_vy', toPort: 'a' },
    { id: 'pe_10', fromNode: 'mc_neg', fromPort: 'val', toNode: 'mo_vy', toPort: 'b' },
    { id: 'pe_11', fromNode: 'mo_vx', fromPort: 'out', toNode: 'mo_vel', toPort: 'a' },
    { id: 'pe_12', fromNode: 'mo_vy', fromPort: 'out', toNode: 'mo_vel', toPort: 'b' },
    // Atomic Math -> Forces & Bodies
    { id: 'pe_13', fromNode: 'mc_grav', fromPort: 'val', toNode: 'pf_gravity', toPort: 'mag' },
    { id: 'pe_14', fromNode: 'mo_vel', fromPort: 'out', toNode: 'pb_orb', toPort: 'math' },
    { id: 'pe_15', fromNode: 'pf_spring', fromPort: 'force', toNode: 'pb_pendulum', toPort: 'forces' },
    // Forces & Bodies -> PhysicsWorld
    { id: 'pe_16', fromNode: 'pf_gravity', fromPort: 'force', toNode: 'v_world', toPort: 'forces' },
    { id: 'pe_17', fromNode: 'pb_orb', fromPort: 'body', toNode: 'v_world', toPort: 'bodies' },
    { id: 'pe_18', fromNode: 'pb_pendulum', fromPort: 'body', toNode: 'v_world', toPort: 'bodies' },
    { id: 'pe_19', fromNode: 'pb_bumper', fromPort: 'body', toNode: 'v_world', toPort: 'bodies' },
    // View Tree
    { id: 'pe_20', fromNode: 'v_root', fromPort: 'children', toNode: 'v_hdr', toPort: 'parent' },
    { id: 'pe_21', fromNode: 'v_root', fromPort: 'children', toNode: 'v_row', toPort: 'parent' },
    { id: 'pe_22', fromNode: 'v_row', fromPort: 'children', toNode: 'v_btn_boost', toPort: 'parent' },
    { id: 'pe_23', fromNode: 'v_row', fromPort: 'children', toNode: 'v_stat_spd', toPort: 'parent' },
    { id: 'pe_24', fromNode: 'v_root', fromPort: 'children', toNode: 'v_world', toPort: 'parent' },
    { id: 'pe_25', fromNode: 'v_btn_boost', fromPort: 'onClick', toNode: 'act_boost', toPort: 'trigger' },
    { id: 'pe_26', fromNode: 'st_speed', fromPort: 'val', toNode: 'v_stat_spd', toPort: 'value' }
  ]
};
