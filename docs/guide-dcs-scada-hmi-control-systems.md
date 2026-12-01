# Tutorial 6 · Industrial DCS, SCADA & ISA-101 HMI Control Systems

Build a complete, high-performance **Distributed Control System (DCS)** and **SCADA/HMI Operator Workstation** from pure **Tier 0 Atomic Nodes** (`dcs_tag_atom`, `dcs_signal_atom`, `dcs_interlock_atom`, `dcs_alarm_atom`, `dcs_mimic_atom`) up through **Open-Loop & Closed-Loop PID Controllers**, **Cascade Loops**, **Continuous Plant Simulators**, **Multi-Mimic ISA-101 Graphics (L1–L4)**, **ISA-18.2 Alarm Management**, **SIL-3 SIS Interlocks**, and a **Swinging-Door Trending (SDT) Historian** — with formal Lean 4 safety proofs and 5-target CodeGen parity.

> **Benchmark Parity**: Designed around industry-standard DCS/SCADA architectures including **Emerson DeltaV**, **Siemens SIMATIC PCS 7**, **Honeywell Experion PKS**, **ABB System 800xA**, and **Inductive Automation Ignition**, adhering strictly to **ISA-101** (High-Performance HMI), **ISA-18.2** (Alarm Management), and **IEC 61131-3 / IEC 61511** (SIS Safety Interlocks).

---

## Step 1 · Assemble Tier 0 Atomic DCS Tags, DSP Signal Chains, Alarms & SIS Interlocks

Start from the **🏭 Industrial DCS / SCADA / HMI** group in the **Node Palette (172 Kinds)** (or load the flagship preset **`dcs_process_plant_studio`**). Every industrial block is stratified strictly under **Mandatory Rule 1 & Rule 8**:

- **`dcs_tag_atom` (`⚛ DCS Tag`)**: Engineering-unit I/O point (`AI`, `AO`, `DI`, `DO`, `CALC`, `TOTALIZER`) with range (`engMin..engMax`), first-order filter `filterTauSec`, deadband, and OPC-UA quality (`GOOD`/`UNCERTAIN`/`BAD`/`FORCED`).
- **`dcs_signal_atom` (`⚛ DSP Signal`)**: Zero-GC high-speed signal processing block supporting 16 deterministic DSP operations (`lead_lag`, `first_order_lag`, `integrator`, `derivative`, `dead_time`, `rate_limiter`, `clamp_limit`, `scale_linear`, `high_select`, `low_select`, `median_3`, `sqrt_flow`, `ramp_gen`, `step_gen`, `sine_disturb`, `pulse_pwm`).
- **`dcs_alarm_atom` (`⚛ ISA Alarm`)**: ISA-18.2 limit & deviation comparator (`HIHI`, `HI`, `LO`, `LOLO`, `DEV_HI`, `DEV_LO`, `ROC`, `BAD_QUALITY`) with deadband, on-delay, priority (`CRITICAL`..`DIAG`), and shelving.
- **`dcs_interlock_atom` (`⚛ SIS Interlock`)**: Safety Instrumented System trip logic (`interlock_and`, `interlock_or`, `voting_2oo3`, `trip_latch`, `first_out`, `ton_delay`, `tof_delay`, `bypass_gate`) with `SIL1`–`SIL3` rating and safe fallback output.

<!-- diagram: tut6-step1-dcs-atomic-signals -->

---

## Step 2 · Wire Open-Loop (`MAN`) & Closed-Loop (`AUTO` / `CAS`) PID Control Loops

Connect `dcs_pid_controller` and `dcs_process_plant` inside `dcs_control_loop` assemblies (or double-click `↗` on any composite DCS block to inspect or Copy-on-Write customize its underlying Tier 0 atomic graph):

1. **Closed-Loop Auto (`TIC-101` & `LIC-201`)**: ISA Standard PID with **derivative-on-PV** (no derivative kick on setpoint steps), **back-calculation anti-windup**, and **bumpless transfer** whenever switching `MAN ↔ AUTO ↔ CAS`.
2. **Closed-Loop Cascade (`TIC-101 → FIC-102`)**: Master temperature loop `TIC-101` drives the remote setpoint (`SP`) of slave coolant flow loop `FIC-102` when operating in `CAS` or `CASCADE_OPT` mode.
3. **Open-Loop Manual (`PIC-301`)**: Direct manual valve positioning (`MV = mvManual`) where the PID integrator continuously tracks `MV` so operators can test open-loop step responses and switch cleanly to closed-loop `AUTO` without bumps.

<!-- diagram: tut6-step2-open-closed-pid-loops -->

---

## Step 3 · Operate Multi-Mimic ISA-101 HMI Console, Faceplates, Modes & Alarms

Wire your `dcs_mimic_screen` layers (`L1_Overview`, `L2_Area`, `L3_Unit`, `L4_Diagnostic`), `dcs_control_loop` assemblies, and `dcs_historian` into `hmi_dcs_console`:

- **Switch Operation Modes** from the top console bar: `NORMAL (AUTO)`, `OPEN LOOP (MAN)`, `CASCADE (CAS)`, `MAINT / SIM`, and `E-STOP TRIP`.
- **Navigate Multi-Mimic Hierarchy**: Jump across `L1 · Plant Overview`, `L2 · Reactor & Cascade`, `L3 · Tank Farm & Steam`, and `L4 · SIS & Interlocks`.
- **Click Any P&ID Equipment Symbol**: Opens the live **DCS Faceplate** where you can switch `MAN` / `AUTO` / `CAS`, drag `SP` or Open-Loop `MV`, tune `Kp / Ti / Td`, or inject a `+12` load disturbance and observe live `IAE`, `ISE`, and `Overshoot%` KPIs.
- **Manage ISA-18.2 Alarms & SIS Trips**: Acknowledge active alarms (`✓ Ack` / `✓ Ack All`), silence horns (`🔇 Silence`), shelve nuisance alarms, inspect First-Out SIS latches, and reset trips (`↺ Reset SIS`).

<!-- diagram: tut6-step3-multi-mimic-hmi-console -->

---

## Step 4 · Analyze Swinging-Door Trends, Verify Lean 4 Proofs & Export All 5 CodeGens

Switch to the **`📈 Trends & Historian`** tab (or open the companion preset **`scada_power_water_telemetry`** with a dedicated `hmi_trend_historian` surface):

- **High-Performance Swinging-Door Trending (SDT)**: Typed `Float64Array` ring buffers archive high-frequency process data with live SDT compression ratios (`archivedSamples / rawSamples`) and one-click **CSV Export**.
- **Formal Lean 4 Safety Proofs**: Every tag range (`tag_*_range_valid`), PID actuator clamping bound (`pid_*_mv_bounds`), and loop scan rate (`loop_*_scan_pos`) emits decidable `by decide` Lean 4 theorems verified with **0 errors** (`DCS001`–`DCS004`).
- **5-Target CodeGen Parity**: Generate production-ready DCS/SCADA runtimes across **Lean 4**, **React TSX**, **Standalone HTML**, **Uno Platform 7 C#**, and **FerroUI Rust**.

<!-- diagram: tut6-step4-historian-trends-lean4 -->

---

## Next Steps

- Full technical specification: [DCS / SCADA / HMI Technical Reference](./22-dcs-scada-hmi-reference.md)
- Per-node port & property reference: [Node Catalog Ch 12 · Industrial DCS / SCADA / HMI](./nodes/12-dcs-scada-hmi-industrial.md)
- Universal Copy-on-Write atomic customization: [Tutorial 5 · Atomic CoW Cloning](./guide-universal-atomic-blocks-and-cloning.md)
