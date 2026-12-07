# Chapter 9 · `.lui` Cookbook: 8 Production & Domain Examples

Every `.lui` program in this cookbook is **automatically compiled and certified during LeanUI's unit test suite** (`packages/core/test/lui-docs-examples.test.mjs`) — guaranteeing zero syntax errors, zero unknown NodeKinds, and 100% sound wire port types. Paste any recipe directly into LeanUI Studio's `λ .lui` editor to see it render and verify live!

---

## Recipe 1 · Formally Verified Bounded Counter with Hoare Triple

Demonstrates `lean_type`, `lean_def`, `lean_theorem`, `state`, `computed`, `predicate`, `invariant`, `proof_rule`, `action`, and declarative `view` nodes.

```lui
graph VerifiedCounter {
  lean_type CounterPhase {
    declKind: "inductive"
    body: "| empty\n| active\n| maxed"
    derivingList: "Repr, BEq, DecidableEq"
  } @id(lt_phase)

  lean_def incClamped {
    params: "(c limit : Nat)"
    returnType: "Nat"
    body: "if c < limit then c + 1 else c"
    attributes: "@[simp]"
    appExpr: "c < limit ? c + 1 : c"
  } @id(ld_inc)

  lean_theorem incClamped_preserves {
    params: "(c limit : Nat) (h : c ≤ limit)"
    statement: "incClamped c limit ≤ limit"
    tactics: "simp only [incClamped]\nsplit <;> omega"
  } @id(thm_inc)

  state count : Nat = 0                        @id(st_count)
  state limit : Nat = 10                       @id(st_limit)
  computed pct : Nat = count * 10              @id(cmp_pct)
  predicate atLimit = count >= limit           @id(pred_lim)
  invariant bounded = count <= limit           @id(inv_ok)

  action Increment {
    expr: "count = incClamped(count, limit)"
  } @id(act_inc)

  action Reset {
    expr: "count = 0"
  } @id(act_rst)

  proof_rule hoare_inc_bounded {
    ruleKind: "transition"
    targetActionName: "Increment"
    preconditionExpr: "count <= limit"
    expr: "count <= limit"
    description: "Increment preserves count <= limit"
  } @id(pr_inc)

  view container Card {
    tag: "section"
    layout: "col"
    styleVariant: "card"
  } @id(vw_card)

  view text Readout {
    tag: "h2"
    prefixText: "Count: "
    suffixText: " / 10"
  } @id(vw_readout)

  view progress Bar {} @id(vw_bar)
  view button IncBtn { label: "+1", variant: "primary" } @id(vw_inc)
  view button RstBtn { label: "Reset", variant: "secondary" } @id(vw_rst)

  wire st_count.val -> cmp_pct.in
  wire st_count.val -> pred_lim.in
  wire st_limit.val -> pred_lim.in
  wire st_count.val -> inv_ok.check
  wire st_limit.val -> inv_ok.check
  wire vw_card.children -> vw_readout.parent
  wire vw_card.children -> vw_bar.parent
  wire vw_card.children -> vw_inc.parent
  wire vw_card.children -> vw_rst.parent
  wire st_count.val -> vw_readout.text
  wire st_count.val -> vw_bar.value
  wire st_limit.val -> vw_bar.max
  wire pred_lim.out -> vw_inc.disabled
  wire vw_inc.onClick -> act_inc.trigger
  wire vw_rst.onClick -> act_rst.trigger
  wire act_inc.effect -> st_count.mutate
  wire act_rst.effect -> st_count.mutate
}
```

---

## Recipe 2 · Safe Slider Thermostat with Accessibility & Bounds Proofs

Combines a bounded `slider` control (`min: 16`, `max: 30`) with ViewModel invariants so `view_well_formed` and `reachable_view_well_formed` pass in Lean 4.

```lui
graph SafeThermostat {
  state celsius : Nat = 21                           @id(st_c)
  computed fahrenheit : Nat = celsius * 9 / 5 + 32   @id(cmp_f)
  invariant comfortBand = celsius >= 16 && celsius <= 30 @id(inv_band)

  view container Panel {
    tag: "section"
    layout: "col"
    styleVariant: "card"
  } @id(vw_panel)

  view text TempTitle {
    tag: "h2"
    prefixText: "Target: "
    suffixText: " °C"
  } @id(vw_c)

  view text TempF {
    tag: "p"
    prefixText: "Fahrenheit: "
    suffixText: " °F"
  } @id(vw_f)

  view slider TempSlider {
    label: "Thermostat Setpoint"
    min: 16
    max: 30
  } @id(vw_slider)

  wire st_c.val -> cmp_f.in
  wire st_c.val -> inv_band.check
  wire vw_panel.children -> vw_c.parent
  wire vw_panel.children -> vw_f.parent
  wire vw_panel.children -> vw_slider.parent
  wire st_c.val -> vw_c.text
  wire cmp_f.out -> vw_f.text
  wire st_c.val -> vw_slider.value
}
```

---

## Recipe 3 · Tier-0 Atomic Math Signal & Physics Pipeline

Demonstrates `atomic` Tier-0 primitives (`math_const`, `math_op`) wired directly into `physics_body` and `canvas_2d` using `MathSignal` port compatibility.

```lui
graph AtomicPhysicsRig {
  atomic math_const GravityConst {
    value: 9.81
  } @id(mc_g)

  atomic math_const MassConst {
    value: 2.5
  } @id(mc_m)

  atomic math_op WeightForce {
    op: "mul"
  } @id(mo_weight)

  node physics_body PendulumBob {
    mass: 2.5
  } @id(phys_bob)

  view container Stage {
    tag: "section"
    layout: "col"
  } @id(vw_stage)

  view canvas_2d Viewport {} @id(vw_canvas)

  wire mc_g.val -> mo_weight.a
  wire mc_m.val -> mo_weight.b
  wire mo_weight.out -> phys_bob.math
  wire vw_stage.children -> vw_canvas.parent
  wire phys_bob.draw -> vw_canvas.shapes
}
```

---

## Recipe 4 · Full-Stack `.lui` → GraphIR → Proof-Carrying LLVM IR & BitVec 64

Models a certified 5-stage verification pipeline including a Lean 4 `BitVec 64` algebraic peephole theorem mirroring Alive2 / LLVM InstCombine.

```lui
graph BitVecRefinementPipeline {
  lean_theorem bv64_add_zero_and_self {
    params: "(x : BitVec 64)"
    statement: "(x + 0#64) &&& x = x"
    tactics: "simp"
    description: "BitVec 64 peephole identity verified for LLVM InstCombine"
  } @id(thm_bv64)

  state verifiedStages : Nat = 5         @id(st_stages)
  state miscompiles : Nat = 0            @id(st_mis)
  computed readinessPct : Nat = verifiedStages * 20 @id(cmp_pct)
  invariant zeroMiscompiles = verifiedStages <= 5 && miscompiles == 0 @id(inv_zero)

  action ResetAudit {
    expr: "verifiedStages = 0; miscompiles = 0"
  } @id(act_reset)

  action CompleteStage {
    expr: "verifiedStages = verifiedStages < 5 ? verifiedStages + 1 : 5"
  } @id(act_next)

  view container AuditCard { tag: "section", layout: "col", styleVariant: "card" } @id(vw_card)
  view text StatusLine { tag: "p", prefixText: "LLVM TV Readiness: ", suffixText: "%" } @id(vw_stat)
  view button NextBtn { label: "Verify Next Stage", variant: "primary" } @id(vw_next)

  wire st_stages.val -> cmp_pct.in
  wire st_stages.val -> inv_zero.check
  wire st_mis.val -> inv_zero.check
  wire vw_card.children -> vw_stat.parent
  wire vw_card.children -> vw_next.parent
  wire cmp_pct.out -> vw_stat.text
  wire vw_next.onClick -> act_next.trigger
  wire act_next.effect -> st_stages.mutate
  wire act_reset.effect -> st_stages.mutate
}
```

---

## Recipe 5 · Industrial DCS / SCADA PID Control Loop with Safety Interlock

Shows Tier-0 industrial automation atoms (`dcs_tag_atom`, `dcs_interlock_atom`, `dcs_alarm_atom`) wired into a `dcs_pid_controller`.

```lui
graph ReactorControlLoop {
  atomic dcs_tag_atom CoreTempSensor {
    tagName: "TI-402"
    engUnit: "degC"
  } @id(dcs_ti402)

  atomic dcs_interlock_atom HighTempShutdown {
    highLimit: 120
  } @id(dcs_trip)

  atomic dcs_alarm_atom HighTempAlarm {
    severity: "critical"
  } @id(dcs_alm)

  node dcs_pid_controller CoolantPid {
    setpoint: 85
    kp: 1.8
    ki: 0.25
    kd: 0.05
  } @id(dcs_pid)

  state safetyTripCount : Nat = 0 @id(st_trips)
  invariant tripsBounded = safetyTripCount <= 100 @id(inv_trips)

  wire dcs_ti402.pv -> dcs_trip.pv
  wire dcs_ti402.pv -> dcs_alm.pv
  wire dcs_ti402.pv -> dcs_pid.pv
  wire dcs_trip.trip -> dcs_pid.trip
  wire st_trips.val -> inv_trips.check
}
```

---

## Recipe 6 · Verified Relational DataSource, Query & Data Table

Wires a typed SQL `datasource` through a declarative `data_query` into an interactive UI `table` with schema/column verification (`data_sources_valid`, `data_queries_valid`).

```lui
graph VerifiedOrdersGrid {
  node datasource OrdersTable {
    provider: "sql"
    endpoint: "sqlite://warehouse.db"
    primaryKeyField: "id"
  } @id(ds_orders)

  node data_query OpenOrdersQuery {
    whereExpr: "status == 'open'"
  } @id(dq_open)

  view container Page {
    tag: "section"
    layout: "col"
    styleVariant: "card"
  } @id(vw_page)

  view text CountHeader {
    tag: "h2"
    prefixText: "Open Orders: "
  } @id(vw_hdr)

  view table OrdersGrid {} @id(vw_tbl)

  wire ds_orders.rows -> dq_open.source
  wire vw_page.children -> vw_hdr.parent
  wire vw_page.children -> vw_tbl.parent
  wire dq_open.count -> vw_hdr.text
  wire dq_open.rows -> vw_tbl.rows
}
```

---

## Recipe 7 · WebGPU Shader Pipeline Bound to Reactive UI State

Connects a reactive ViewModel `state` variable to a `shader_uniform_atom`, `shader_fragment_stage`, `shader_pipeline`, and `ui_shader_surface`.

```lui
graph ReactiveShaderCanvas {
  state glowIntensity : Nat = 50 @id(st_glow)
  invariant glowBounds = glowIntensity <= 100 @id(inv_glow)

  atomic shader_uniform_atom GlowUniform {
    uniformName: "u_glow"
  } @id(sh_u_glow)

  atomic shader_expr_atom ColorPulse {} @id(sh_expr)
  node shader_fragment_stage GlowFragment {} @id(sh_frag)
  node shader_pipeline GlowPipeline {} @id(sh_pipe)

  view container ShaderBox { tag: "section", layout: "col" } @id(vw_box)
  view ui_shader_surface LiveSurface {} @id(vw_surf)

  wire st_glow.val -> inv_glow.check
  wire st_glow.val -> sh_u_glow.bind
  wire sh_u_glow.uniform -> sh_frag.uniforms
  wire sh_expr.out -> sh_frag.exprs
  wire sh_frag.stage -> sh_pipe.fragment
  wire vw_box.children -> vw_surf.parent
  wire sh_pipe.pipeline -> vw_surf.pipeline
  wire sh_u_glow.uniform -> vw_surf.uniforms
}
```

---

## Recipe 8 · Automated Universal E2E Test Suite in `.lui`

Declares an entire E2E test suite (`test_driver_atom`, `test_locator_atom`, `test_action_atom`, `test_assert_atom`, `test_scenario`, `test_suite`) alongside the tested UI button in a single `.lui` graph!

```lui
graph VerifiedE2eSuite {
  view container AppRoot { tag: "section", layout: "col" } @id(vw_root)
  view button SubmitBtn { label: "Submit Order", variant: "primary" } @id(vw_submit)

  atomic test_driver_atom PlaywrightRunner {} @id(td_pw)
  atomic test_locator_atom SubmitLocator {} @id(tl_submit)
  atomic test_action_atom ClickSubmit {} @id(ta_click)
  atomic test_assert_atom AssertConfirmed {} @id(tas_ok)
  node test_scenario CheckoutFlow {} @id(ts_checkout)
  node test_suite ReleaseGate {} @id(suite_rel)

  wire vw_root.children -> vw_submit.parent
  wire vw_root.children -> tl_submit.target
  wire tl_submit.locator -> ta_click.locator
  wire ta_click.step -> tas_ok.step
  wire tl_submit.locator -> tas_ok.locator
  wire ta_click.step -> ts_checkout.steps
  wire tas_ok.assertion -> ts_checkout.asserts
  wire td_pw.driver -> suite_rel.driver
  wire ts_checkout.scenario -> suite_rel.scenarios
}
```

---

## Best Practices & `.lui` Style Guide

1. **Use Semantic `@id` Prefixes**: Follow LeanUI's convention (`st_` state, `cmp_` computed, `pred_` predicate, `act_` action, `inv_` invariant, `pr_` proof rule, `lt_`/`ld_`/`thm_` Lean 4 declarations, `vw_` views, `e_` wires) so wire blocks read cleanly at a glance.
2. **Omit `@(x, y)` When Hand-Authoring**: Let the compiler's category-column auto-layout place new nodes cleanly, then press `Shift+Alt+F` (`Format`) if you want to lock in coordinates for visual tweaks.
3. **Keep Proofs Next to State**: Place `lean_type`, `lean_def`, and `lean_theorem` declarations at the top of your `graph { ... }` block so reviewers see formal contracts before UI widgets.
4. **Run `leanui lang prove` in CI**: Commit `.lui` files to Git for clean line-by-line PR diffs and gate merges on all **8 Compiler Self-Proofs** + **7 GraphIR Checks** + **Lean 4 App Proofs**.

---

## Return to Handbook Start

← Back to **[Chapter 0 · Overview & 5-Minute Quickstart](./00-overview-and-quickstart.md)**
