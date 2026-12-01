# Node Reference · Chapter 6: Atomic Math Primitives & 2D Physics Engine

LeanUI's reference implementation of **Rule 1 (Bottom-Up Stratification)**: start from pure Tier 0 atomic scalar/vector math primitives (`math_const`, `math_op`), compose Tier 1 force fields and rigid bodies (`physics_force`, `physics_body`), and drive a real-time verified Tier 2 **`physics_world`** arena!

<!-- diagram: tut3-step3-physics-world-studio | Live Studio Snapshot: Atomic MathConst & MathOp Vector DAG Driving Hooke Spring, Gravity, Rigid Bodies & PhysicsWorld -->

---

## Tier 0 · Atomic Math & Vector Primitives (2 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `math_const` | `⚛ Atomic` | — | `val : MathSignal` | Pure scalar or vector constant (`constKind: literal \| pi \| tau \| e \| gravity \| dt \| vec2 \| vec3`, `valueX`, `valueY`, `valueZ`, `unit`). Compatible with `MathSignal`, `Nat`, `Int`, `Display`, and `AnyValue` ports! |
| `math_op` | `⚛ Atomic` | `a : MathSignal`, `b : MathSignal`, `c : MathSignal` | `out : MathSignal` | Pure mathematical/trig/vector node (`op: add \| sub \| mul \| div \| pow \| sqrt \| abs \| sin \| cos \| atan2 \| min \| max \| clamp \| lerp \| vec2 \| vec3 \| dot \| cross \| norm \| length`). Chain any number of `math_op` nodes to construct arbitrary formulas, launch kinematics, shader curves, or DSP envelopes visually! |

## Tier 1 · Composite Physics Engine Nodes (2 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `physics_force` | `◈ Composite (↗)` | `mag : MathSignal`, `dir : MathSignal` | `force : PhysicsForce` | Force field (`forceKind: gravity \| spring \| drag \| wind \| radial \| custom_expr`, `fxExpr`, `fyExpr`, `stiffness`, `damping`, `anchorX`, `anchorY`). Double-click (`↗`) to open its **Force Field Math Sub-Palette** and author the force law using atomic `math_const` & `math_op` nodes! |
| `physics_body` | `◈ Composite (↗)` | `forces : PhysicsForce`, `math : MathSignal` | `body : PhysicsBody`, `draw : DrawShape` | Rigid or static 2D body (`bodyShape: circle \| box \| polygon \| point`, `isStatic`, `mass > 0`, `restitution ∈ [0,1]`, `friction`, `initXExpr`/`initYExpr`/`initVxExpr`/`initVyExpr`). Double-click (`↗`) to author initial kinematics in its sub-program! |

## Tier 2 · Interactive Physics Simulation Surface (1 Kind)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `physics_world` | `▣ View (↗)` | `parent`, `bodies : PhysicsBody`, `forces : PhysicsForce`, `dt : MathSignal`, `style`, `res` | `onStep : Event`, `onCollide : Event` | Real-time Semi-Implicit Euler 2D physics arena with Play/Pause/Step/Reset, velocity vector overlays, spring tether visualization, click-to-impulse interaction, pairwise elastic collisions, and live KE/PE energy telemetry. |

---

## Verifier Rules (`PHY001`–`PHY003`) & 5-Target CodeGen

- **`PHY001`**: Non-finite `MathConst`, literal division by zero in `MathOp`, or dynamic `PhysicsBody` with `mass <= 0`.
- **`PHY002`**: `PhysicsBody.restitution` outside `[0, 1]`, `PhysicsWorld.damping` outside `(0, 1]`, dimensions `< 160x120`, or invalid hex colors.
- **`PHY003`**: Invalid expression syntax in `MathOp`, `PhysicsForce`, or `PhysicsBody` expressions.
- **Lean 4 CodeGen**: Emits `MathAtomSpec`, `PhysicsBodySpec`, and decidable theorems (`theorem body_<name>_physical_bounds : massMilli > 0 ∧ restitutionPct ≤ 100 := by decide`) alongside React TSX, Standalone HTML, Uno 7 C# (`StepEuler2D`), and FerroUI Rust (`step_euler_2d`)!

> [!TIP]
> Follow the hands-on step-by-step visual tutorial in **[Tutorial 3 · Atomic Math & 2D Physics Engine](../guide-math-and-physics-engine.md)** or load preset **`physics_engine_studio`** directly in Studio!
