# Tutorial 3 · Atomic Math Primitives → 2D Physics Engine

This progressive, step-by-step visual tutorial demonstrates LeanUI's **Mandatory Rule 1 (Atomic-First Bottom-Up Stratification)**: build a real-time, formally verified **2D Rigid-Body Physics Engine** from the lowest-level atomic scalar & vector math operations (`math_const`, `math_op`) up through force fields (`physics_force`), rigid bodies (`physics_body`), and an interactive **`physics_world`** canvas — with full 5-target CodeGen (Lean 4, React TSX, HTML, Uno 7 C#, FerroUI Rust)!

> [!TIP]
> You can explore the finished project anytime by selecting **`⚛ Atomic Math & 2D Physics Engine Studio`** (`physics_engine_studio`) from the **Preset** dropdown in the top toolbar.

---

## Step 1 · Build Launch Kinematics from Tier 0 Atomic Math Nodes

Never hardcode black-box formulas when you can wire pure, inspectable atomic primitives!
1. Open the **Node Palette (`144 Kinds`)** and click the **`⚛ Atomic`** tier filter chip.
2. Drop a **`Math Const`** (`EarthGravity = 620 px/s²`), **`UpSign = -1`**, and chain **`Math Op`** nodes:
   - `CosAngle = cos(launchAngleDeg)`
   - `SinAngle = sin(launchAngleDeg)`
   - `LaunchVx = mul(launchSpeed, CosAngle)`
   - `LaunchVy = mul(mul(launchSpeed, SinAngle), -1)`
   - `LaunchVec2 = vec2(LaunchVx, LaunchVy)`

<!-- diagram: tut3-step1-math-atoms | Step 1 · Tier 0 Atomic Math DAG: Pure MathConst & MathOp Trig/Vector Nodes Computing LaunchVec2 -->

---

## Step 2 · Compose Tier 1 Physics Forces & Rigid Bodies (+ Contextual Sub-Palettes)

Now elevate those atomic math signals into physical domain abstractions:
1. Drop **`Physics Force`** (`GravityForce` wired from `EarthGravity`) and **`HookeSpringForce`** (`forceKind = spring`, `stiffness = 22`).
2. **Double-click `GravityForce` (`↗`)** to drill into its embedded sub-program — notice Studio automatically opens the pinned **`⚛ Force Field Math Sub-Palette`** at the top of the Palette panel with `Math Const`, `Math Op`, `State`, and `Computed` ready for 1-click insertion!
3. Drop three **`Physics Body`** nodes:
   - **`ProjectileOrb`** (`mass = 2`, `restitution = 0.86`, wired from `LaunchVec2`)
   - **`SpringPendulum`** (`mass = 3`, wired from `HookeSpringForce`)
   - **`StaticBumper`** (`isStatic = true`, `restitution = 0.95`)

<!-- diagram: tut3-step2-physics-forces | Step 2 · Tier 1 Composite Layer: PhysicsForce Fields & Rigid PhysicsBody Nodes Built on Atomic Math -->

---

## Step 3 · Mount the Interactive Tier 2 `PhysicsWorld` & Prove Bounds in Lean 4

1. Drop **`Physics World`** (`MainPhysicsWorld`) inside your root `Container` and wire `GravityForce` into `forces` and all 3 bodies into `bodies`.
2. Add a formal **`Invariant`** (`launchSpeed <= 600`) and **`Action`** (`BoostLaunch`) so the Lean 4 kernel proves launch speed safety alongside automatic decidable physical bounds theorems (`massMilli > 0 ∧ restitutionPct ≤ 100 := by decide`)!
3. In **Live Preview**, click **▶ Play / ⏸ Pause**, **⏭ +1 Step**, **↗ Vectors**, or **click anywhere inside the arena** to apply real-time physics impulses while inspecting live **Kinetic Energy (KE)**, **Potential Energy (PE)**, and **Collision** telemetry!

<!-- diagram: tut3-step3-physics-world-studio | Step 3 · Complete Studio Workspace: Atomic Math DAG -> Physics Forces & Bodies -> Live Interactive 2D PhysicsWorld & Lean 4 Proof -->

---

## Step 4 · Export to All 5 Targets & Explore Cross-Domain Atomic Primitives

Switch between the bottom/right code tabs (`λ Lean 4`, `⚛ React TSX`, `◇ HTML`, `⚡ Uno 7 C#`, `🦀 FerroUI Rust`) to see your exact atomic math & Euler solver emitted cleanly in every language!

Want to see the same bottom-up atomic architecture applied across **3D Geometry (`mesh_vertex_3d`), Procedural Shaders (`shader_op_3d`), Audio Oscillators (`audio_osc`), Video Pixel Kernels (`video_pixel_op`), Excel Cells (`office_cell`), Word Runs (`office_run`), Form Rules (`form_rule`), and UI Atoms (`ui_atom`)**? Load preset **`⚛ Bottom-Up Atomic Primitives Lab`** (`atomic_primitives_showcase`)!

<!-- diagram: graph-atomic-graphics-pipeline | Cross-Domain Atomic Lab: 3D Vertices, Shaders, Audio Oscillators, Excel Cells, Lean 4 Form Rules & UI Atoms -->
