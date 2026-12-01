# Chapter 12 · Industrial DCS, SCADA & HMI Nodes (12 Kinds)

This chapter documents all **12 industrial control, signal processing, safety interlock, alarm, historian, and ISA-101 HMI node kinds** (`5` Tier 0 Atomic Primitives + `5` Tier 1 Atomic-Backed Composites + `2` Tier 2 Interactive HMI Views), wired via **5 typed ports** (`DcsTag`, `DcsSignal`, `DcsAlarm`, `DcsMimic`, `DcsLoop`).

<!-- diagram: tut6-step3-multi-mimic-hmi-console -->

---

## Tier 0 · Atomic DCS / SCADA / HMI Primitives (5 Kinds)

### 1. `dcs_tag_atom` (`⚛ DCS Tag`)
- **Category**: `data` · **Tier**: `Tier 0 Atomic`
- **Ports**: Out `tag: DcsTag`, `signal: DcsSignal`, `value: Value`
- **Key Properties**: `tagId`, `ioKind` (`AI` | `AO` | `DI` | `DO` | `CALC` | `TOTALIZER`), `unit`, `engMin`, `engMax`, `initValue`, `filterTauSec`, `deadband`, `quality` (`GOOD` | `UNCERTAIN` | `BAD` | `FORCED`), `simNoiseAmp`.
- **Verifier**: `DCS001` (`tagId` non-empty, `engMin < engMax`, `filterTauSec >= 0`, `deadband >= 0`).

### 2. `dcs_signal_atom` (`⚛ DSP Signal`)
- **Category**: `viewmodel` · **Tier**: `Tier 0 Atomic`
- **Ports**: In `in: DcsSignal`, `aux: DcsSignal` · Out `out: DcsSignal`
- **Key Properties**: `opKind` (16 deterministic DSP operations: `lead_lag`, `first_order_lag`, `integrator`, `derivative`, `dead_time`, `rate_limiter`, `clamp_limit`, `scale_linear`, `high_select`, `low_select`, `median_3`, `sqrt_flow`, `ramp_gen`, `step_gen`, `sine_disturb`, `pulse_pwm`), `gain`, `tauSec`, `leadSec`, `deadTimeSec`, `minLimit`, `maxLimit`, `rateLimitPerSec`, `bias`, `freqHz`.

### 3. `dcs_interlock_atom` (`⚛ SIS Interlock`)
- **Category**: `viewmodel` · **Tier**: `Tier 0 Atomic` (Logic-Editable `ƒ`)
- **Ports**: In `in: DcsSignal`, `tag: DcsTag` · Out `trip: DcsAlarm`, `safeOut: DcsSignal`
- **Key Properties**: `interlockId`, `logicKind` (`interlock_and`, `interlock_or`, `voting_2oo3`, `trip_latch`, `ton_delay`, `tof_delay`, `first_out`, `bypass_gate`), `expr`, `delaySec`, `safeOutput`, `silLevel` (`SIL1` | `SIL2` | `SIL3` | `BPCS`), `bypassed`.
- **Verifier**: `DCS003` (`delaySec >= 0`, `expr` valid in `ExprEngine`).

### 4. `dcs_alarm_atom` (`⚛ ISA Alarm`)
- **Category**: `viewmodel` · **Tier**: `Tier 0 Atomic`
- **Ports**: In `tag: DcsTag`, `signal: DcsSignal` · Out `alarm: DcsAlarm`
- **Key Properties**: `alarmId`, `tagRef`, `condition` (`HIHI`, `HI`, `LO`, `LOLO`, `DEV_HI`, `DEV_LO`, `ROC`, `BAD_QUALITY`), `limitValue`, `deadband`, `onDelaySec`, `priority` (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `DIAG`), `message`, `ackRequired`.
- **Verifier**: `DCS003` (`alarmId` non-empty, `deadband >= 0`, `onDelaySec >= 0`).

### 5. `dcs_mimic_atom` (`⚛ P&ID Symbol`)
- **Category**: `design` · **Tier**: `Tier 0 Atomic`
- **Ports**: In `tag: DcsTag`, `loop: DcsLoop`, `alarm: DcsAlarm` · Out `symbol: DcsMimic`
- **Key Properties**: `symbolKind` (12 ISA-101 P&ID symbols: `vessel_tank`, `reactor_cstr`, `heat_exchanger`, `centrifugal_pump`, `control_valve`, `compressor`, `boiler_drum`, `distillation_col`, `pipe_segment`, `instrument_bubble`, `motor_drive`, `level_gauge`), `tagRef`, `label`, `px`, `py`, `scale`, `accentHex`, `flowDirection`.
- **Verifier**: `DCS004` (valid hex `accentHex`).

---

## Tier 1 · Atomic-Backed Composite DCS Blocks (5 Kinds)

All 5 composites decompose strictly into pure **Tier 0 Atomic Primitives** under **Rule 8**, support **Sub-Program drill-down (`↗`)** with Contextual Sub-Palettes, and support **O(1) Copy-on-Write cloning**.

### 6. `dcs_pid_controller` (`PID Loop ↗`)
- **Category**: `viewmodel` · **Tier**: `Tier 1 Composite`
- **Ports**: In `pv: DcsSignal`, `spIn: DcsSignal`, `interlock: DcsAlarm` · Out `mv: DcsSignal`, `loop: DcsLoop`
- **Key Properties**: `controllerTag`, `mode` (`MAN` | `AUTO` | `CAS` | `TRACK` | `TRIP`), `actionDir`, `kp`, `tiSec`, `tdSec`, `sp`, `mvManual`, `mvMin`, `mvMax`, `derivOnPv`, `derivFilterN`, `trackingGain`, `ffGain`, `unit`.
- **Sub-Program Converter**: `dcsPidToSubGraph()` · **Verifier**: `DCS002`.

### 7. `dcs_process_plant` (`Plant Sim ↗`)
- **Category**: `viewmodel` · **Tier**: `Tier 1 Composite`
- **Ports**: In `mv: DcsSignal`, `disturbance: DcsSignal` · Out `pv: DcsSignal`, `tag: DcsTag`
- **Key Properties**: `plantTag`, `modelKind` (`fopdt`, `integrating_tank`, `cstr_reactor`, `heat_exchanger`, `boiler_drum`, `pipeline_flow`), `processGain`, `tauSec`, `deadTimeSec`, `ambientPv`, `disturbanceLoad`, `pvMin`, `pvMax`, `unit`.
- **Sub-Program Converter**: `dcsPlantToSubGraph()` · **Verifier**: `DCS002`.

### 8. `dcs_control_loop` (`Control Loop ↗`)
- **Category**: `viewmodel` · **Tier**: `Tier 1 Composite`
- **Ports**: In `tag: DcsTag`, `pid: DcsLoop`, `plant: DcsSignal`, `signal: DcsSignal`, `alarm: DcsAlarm`, `interlock: DcsAlarm` · Out `loop: DcsLoop`, `pv: Value`, `mv: Value`
- **Key Properties**: `loopTag`, `title`, `topology` (`closed_auto`, `closed_cascade`, `open_manual`, `open_feedforward`, `interlock_override`), `scanRateMs`, `masterLoopTag`, `description`.
- **Sub-Program Converter**: `dcsControlLoopToSubGraph()` · **Verifier**: `DCS001`.

### 9. `dcs_historian` (`Historian ↗`)
- **Category**: `data` · **Tier**: `Tier 1 Composite`
- **Ports**: In `tag: DcsTag`, `loop: DcsLoop` · Out `series: DcsSignal`, `data: Collection`
- **Key Properties**: `historianName`, `sampleRateMs`, `retentionPoints`, `compressionDev`, `enableSdtCompression`, `trackedTagsCsv`.
- **Sub-Program Converter**: `dcsHistorianToSubGraph()` · **Verifier**: `DCS001`.

### 10. `dcs_mimic_screen` (`Mimic Screen ↗`)
- **Category**: `design` · **Tier**: `Tier 1 Composite`
- **Ports**: In `symbol: DcsMimic`, `loop: DcsLoop`, `alarm: DcsAlarm` · Out `mimic: DcsMimic`
- **Key Properties**: `mimicId`, `title`, `areaName`, `level` (`L1_Overview` | `L2_Area` | `L3_Unit` | `L4_Diagnostic`), `bgStyle` (`isa101_gray` | `dark_control` | `high_contrast`).
- **Sub-Program Converter**: `dcsMimicScreenToSubGraph()` · **Verifier**: `DCS004`.

---

## Tier 2 · Interactive HMI Operator Surfaces (2 Kinds)

### 11. `hmi_dcs_console` (`DCS Console ↗`)
- **Category**: `view` · **Tier**: `Tier 2 Interactive View`
- **Ports**: In `parent: View`, `style: Style`, `mimic: DcsMimic`, `loop: DcsLoop`, `historian: DcsSignal`, `alarm: DcsAlarm` · Out `onModeChange: Action`, `onAlarmAck: Action`
- **Key Properties**: `title`, `plantName`, `defaultTab` (`mimics` | `trends` | `alarms` | `tuning`), `defaultOpMode` (`NORMAL_AUTO` | `OPEN_LOOP_MAN` | `CASCADE_OPT` | `MAINTENANCE_SIM` | `EMERGENCY_TRIP`), `hmiTheme`, `scanRateMs`, `showAlarmBanner`, `allowFaceplateControl`, `allowModeSwitch`, `accentHex`.
- **Sub-Program Converter**: `hmiDcsConsoleToSubGraph()` · **Verifier**: `DCS004`.

### 12. `hmi_trend_historian` (`HMI Trends ↗`)
- **Category**: `view` · **Tier**: `Tier 2 Interactive View`
- **Ports**: In `parent: View`, `style: Style`, `historian: DcsSignal`, `loop: DcsLoop` · Out `onExportCsv: Action`
- **Key Properties**: `title`, `timeWindowSec`, `showGrid`, `showStatsTable`, `showSdtCompression`, `allowExportCsv`, `accentHex`.
- **Sub-Program Converter**: `hmiTrendHistorianToSubGraph()` · **Verifier**: `DCS004`.
