# 22 · Industrial DCS, SCADA & HMI Technical Reference

LeanUI provides a complete, formally verified, zero-GC industrial **Distributed Control System (DCS)**, **SCADA**, and **ISA-101 High-Performance HMI** stack built from **5 Tier 0 Atomic Primitives**, **5 Tier 1 Composites**, and **2 Tier 2 Interactive HMI Views** (12 node kinds total across **5 typed industrial ports**: `DcsTag`, `DcsSignal`, `DcsAlarm`, `DcsMimic`, `DcsLoop`).

<!-- diagram: tut6-step1-dcs-atomic-signals -->

---

## 1. Industry DCS / SCADA Feature Parity Matrix

| Capability | DeltaV / PCS 7 / Experion / 800xA / Ignition | LeanUI DCS/SCADA Node Stack |
|---|---|---|
| I/O Conditioning & Engineering Scaling | AI / AO / DI / DO / CALC / Totalizer + Quality | `dcs_tag_atom` (`AI`..`TOTALIZER`, filter $\tau$, deadband, OPC quality) |
| High-Speed Function Blocks (IEC 61131-3) | Lead-Lag, Dead-Time, Rate Limiter, Median-3, Sqrt | `dcs_signal_atom` (16 zero-GC DSP ops, typed `Float64Array` buffers) |
| Open-Loop & Closed-Loop PID | `MAN` / `AUTO` / `CAS` / `TRACK` / `TRIP`, Bumpless, Anti-Windup | `dcs_pid_controller` + `dcs_control_loop` (Deriv-on-PV + Back-Calc) |
| Continuous Plant Process Simulation | FOPDT, CSTR Reactor, Integrating Tank, Boiler, Heat Exchanger | `dcs_process_plant` (6 continuous dynamic models + dead-time ring buffer) |
| Safety Instrumented Systems (IEC 61511) | SIL1–SIL3, 2oo3 Voting, Trip Latch, First-Out, Bypass | `dcs_interlock_atom` (8 SIS logic kinds + `ExprEngine` trip evaluation) |
| Alarm Management (ISA-18.2) | HIHI/HI/LO/LOLO/DEV/ROC, Deadband, Ack, Shelving, Journal | `dcs_alarm_atom` + `DcsRuntimeEngine` full ISA-18.2 state machine |
| High-Performance HMI (ISA-101) | L1 Overview → L4 Diagnostics, Color-by-Exception, Faceplates | `dcs_mimic_atom` (12 P&ID symbols) + `dcs_mimic_screen` + `hmi_dcs_console` |
| Time-Series Historian & Trends | OSIsoft PI / Canary Swinging-Door Trending (SDT), Multi-Pen | `dcs_historian` (`SwingingDoorSeries`) + `hmi_trend_historian` + CSV Export |
| Formal Mathematical Proofs | Manual SIL / HAZOP review | Automated Lean 4 `by decide` range, actuator bound & scan-rate proofs |

---

## 2. High-Performance Signal Processing & Control Loop Mathematics

### 16 Deterministic Tier 0 DSP Signal Operations (`stepDcsSignalAtom`)

1. `lead_lag` — Dynamic lead-lag compensator with `gain`, `leadSec`, `tauSec`
2. `first_order_lag` — Low-pass exponential filter $\tau \frac{dy}{dt} + y = K u$
3. `integrator` — Clamped continuous integrator with anti-saturation bounds
4. `derivative` — Filtered rate-of-change differentiator
5. `dead_time` — Typed `Float64Array` circular transport delay buffer
6. `rate_limiter` — Slew-rate clamp (`rateLimitPerSec`)
7. `clamp_limit` — Hard high/low saturation `[minLimit, maxLimit]`
8. `scale_linear` — Linear engineering scaling $y = K u + b$
9. `high_select` / `low_select` — Auctioneering overrides (`max` / `min`)
10. `median_3` — Triple-modular redundancy (TMR) sensor fault rejection
11. `sqrt_flow` — Differential-pressure orifice flow linearization $\sqrt{\max(0, u)}$
12. `ramp_gen` / `step_gen` / `sine_disturb` / `pulse_pwm` — Open-loop test & disturbance signal generators

### ISA Standard PID with Bumpless Transfer & Anti-Windup

- **Open-Loop (`MAN` / `OPEN_LOOP_MAN`)**: Controller outputs `mv = clamp(mvManual, mvMin, mvMax)` while continuously tracking `integral = mv` so transitioning to `AUTO` or `CAS` is 100% bumpless.
- **Closed-Loop (`AUTO` / `CAS`)**: Computes proportional term, filtered **derivative-on-PV** (preventing setpoint-step derivative kick), integral accumulation, feedforward `ffGain * disturbance`, and **back-calculation anti-windup** (`trackingGain * (clampedMv - rawMv)`).
- **Cascade (`CAS` / `CASCADE_OPT`)**: Slave loop setpoint is scaled smoothly from the master loop's normalized `MV` output across `[slave.pvMin, slave.pvMax]`.
- **Performance**: `DcsRuntimeEngine` executes **10,000 full multi-loop plant + PID + SIS + ISA-18.2 alarm + Swinging-Door historian scans in < 150 ms** with zero per-scan heap thrashing.

<!-- diagram: tut6-step2-open-closed-pid-loops -->

---

## 3. Verifier Diagnostic Codes (`DCS001`–`DCS004`)

| Code | Severity | Checked Nodes & Conditions |
|---|---|---|
| `DCS001` | Error | `dcs_tag_atom` (`tagId` non-empty, `engMin < engMax`, `filterTauSec >= 0`, `deadband >= 0`), `dcs_control_loop` (`loopTag` non-empty, `scanRateMs > 0`), `dcs_historian` (`sampleRateMs > 0`, `retentionPoints >= 16`, `compressionDev >= 0`) |
| `DCS002` | Error | `dcs_pid_controller` (`tiSec >= 0`, `tdSec >= 0`, `mvMin < mvMax`), `dcs_process_plant` (`tauSec > 0`, `deadTimeSec >= 0`, `pvMin < pvMax`) |
| `DCS003` | Error | `dcs_alarm_atom` (`alarmId` non-empty, `deadband >= 0`, `onDelaySec >= 0`), `dcs_interlock_atom` (`delaySec >= 0`, `expr` parses cleanly in `ExprEngine`) |
| `DCS004` | Error | `dcs_mimic_screen` (`mimicId` non-empty), `dcs_mimic_atom` / `hmi_dcs_console` / `hmi_trend_historian` valid hex `accentHex` |

---

## 4. Five Maintained CodeGen Targets

Every DCS/SCADA/HMI graph emits complete code across all 5 targets in `packages/codegen-common/src/dcs-emitters.ts`:

1. **Lean 4 (`emitLeanDcsScada`)**: Emits `DcsTagSpec`, `DcsPidSpec`, `DcsLoopSpec`, `dcsLoopCatalog`, and decidable theorems (`tag_*_range_valid`, `pid_*_mv_bounds`, `loop_*_scan_pos`, `dcsLoopCatalog_nonempty`).
2. **React TSX (`emitTsDcsRuntime`)**: Emits `LEANUI_DCS_LOOPS`, `LEANUI_DCS_MIMICS`, `<LeanHmiDcsConsoleView />` (live Open/Closed loop stepping & mode switching), and `<LeanHmiTrendView />`.
3. **Standalone HTML (`emitJsDcsRuntime`)**: Emits `window.__LEANUI_DCS_SPEC` and interactive `[data-lean-dcs-console]` & `[data-lean-dcs-trend]` live widgets.
4. **Uno Platform 7 C# (`emitCSharpDcsScada`)**: Emits `PidControllerEngine`, `FopdtPlantSimulator`, `SwingingDoorHistorian`, and `LeanUiDcsCatalog`.
5. **FerroUI Rust (`emitRustDcsScada`)**: Emits `PidController`, `step_pid_closed_loop`, `step_fopdt_plant`, and `LEANUI_DCS_LOOPS`.

<!-- diagram: tut6-step4-historian-trends-lean4 -->
