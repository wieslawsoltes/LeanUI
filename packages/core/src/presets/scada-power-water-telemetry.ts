import type { PresetDefinition } from '../types.js';

export const SCADA_POWER_WATER_TELEMETRY_PRESET: PresetDefinition = {
  key: 'scada_power_water_telemetry',
  label: '📈 SCADA Water & Substation Telemetry (Trends, Historian & Open/Closed Loops)',
  title: 'ScadaPowerWaterTelemetry',
  nodes: [
    {
      id: 'tag_flow',
      category: 'data',
      kind: 'dcs_tag_atom',
      name: 'MainHeaderFlowTag',
      tagId: 'FIC-401',
      ioKind: 'AI',
      unit: 'L/s',
      engMin: 0,
      engMax: 500,
      initValue: 260,
      filterTauSec: 0.25,
      deadband: 0.5,
      quality: 'GOOD',
      simNoiseAmp: 0.8,
      x: 40,
      y: 40
    },
    {
      id: 'alm_press_hi',
      category: 'viewmodel',
      kind: 'dcs_alarm_atom',
      name: 'MainPressureHi',
      alarmId: 'ALM-402-HI',
      tagRef: 'PIC-402',
      condition: 'HI',
      limitValue: 8.5,
      deadband: 0.2,
      onDelaySec: 0,
      priority: 'HIGH',
      message: 'Booster Station Discharge Pressure High (>8.5 bar)',
      ackRequired: true,
      x: 40,
      y: 195
    },
    {
      id: 'loop_flow',
      category: 'viewmodel',
      kind: 'dcs_control_loop',
      name: 'FiltrationFlowLoop',
      loopTag: 'FIC-401',
      title: 'Water Filtration Main Flow (Closed-Loop PID)',
      topology: 'closed_auto',
      scanRateMs: 100,
      subGraph: {
        title: 'FIC-401 Filtration Flow Loop',
        nodes: [
          {
            id: 'f401_pid',
            category: 'viewmodel',
            kind: 'dcs_pid_controller',
            name: 'FIC401_PID',
            controllerTag: 'FIC-401',
            mode: 'AUTO',
            actionDir: 'reverse',
            kp: 0.35,
            tiSec: 6,
            tdSec: 0.4,
            sp: 320,
            mvManual: 60,
            mvMin: 0,
            mvMax: 100,
            derivOnPv: true,
            derivFilterN: 8,
            trackingGain: 0.5,
            unit: 'L/s',
            x: 80,
            y: 80
          },
          {
            id: 'f401_pl',
            category: 'viewmodel',
            kind: 'dcs_process_plant',
            name: 'MainPumpHeader',
            plantTag: 'FIC-401',
            modelKind: 'pipeline_flow',
            processGain: 5.0,
            tauSec: 3.5,
            deadTimeSec: 0.3,
            ambientPv: 0,
            disturbanceLoad: 0,
            pvMin: 0,
            pvMax: 500,
            unit: 'L/s',
            x: 360,
            y: 80
          }
        ],
        edges: [
          { id: 'e_f401', fromNode: 'f401_pid', fromPort: 'mv', toNode: 'f401_pl', toPort: 'mv' }
        ]
      },
      x: 340,
      y: 40
    },
    {
      id: 'loop_press',
      category: 'viewmodel',
      kind: 'dcs_control_loop',
      name: 'BoosterPressureOpenLoop',
      loopTag: 'PIC-402',
      title: 'Booster Discharge Pressure (Open-Loop Step / Manual)',
      topology: 'open_manual',
      scanRateMs: 100,
      subGraph: {
        title: 'PIC-402 Booster Pressure Loop',
        nodes: [
          {
            id: 'p402_pid',
            category: 'viewmodel',
            kind: 'dcs_pid_controller',
            name: 'PIC402_PID',
            controllerTag: 'PIC-402',
            mode: 'MAN',
            actionDir: 'reverse',
            kp: 4.0,
            tiSec: 7,
            tdSec: 0.3,
            sp: 6.2,
            mvManual: 55,
            mvMin: 0,
            mvMax: 100,
            derivOnPv: true,
            derivFilterN: 8,
            trackingGain: 0.5,
            unit: 'bar',
            x: 80,
            y: 80
          },
          {
            id: 'p402_pl',
            category: 'viewmodel',
            kind: 'dcs_process_plant',
            name: 'BoosterManifold',
            plantTag: 'PIC-402',
            modelKind: 'fopdt',
            processGain: 0.11,
            tauSec: 4.0,
            deadTimeSec: 0.2,
            ambientPv: 0.5,
            disturbanceLoad: 0,
            pvMin: 0,
            pvMax: 12,
            unit: 'bar',
            x: 360,
            y: 80
          }
        ],
        edges: [
          { id: 'e_p402', fromNode: 'p402_pid', fromPort: 'mv', toNode: 'p402_pl', toPort: 'mv' }
        ]
      },
      x: 340,
      y: 230
    },
    {
      id: 'hist_scada',
      category: 'data',
      kind: 'dcs_historian',
      name: 'ScadaHistorian',
      historianName: 'WATER_SCADA_SDT',
      sampleRateMs: 200,
      retentionPoints: 1500,
      compressionDev: 0.2,
      enableSdtCompression: true,
      trackedTagsCsv: 'FIC-401,PIC-402',
      x: 660,
      y: 40
    },
    {
      id: 'mimic_water',
      category: 'design',
      kind: 'dcs_mimic_screen',
      name: 'WaterStationMimic',
      mimicId: 'WTP-L1',
      title: 'L1 · Water Filtration & Pumps',
      areaName: 'Municipal SCADA Station 04',
      level: 'L1_Overview',
      bgStyle: 'dark_control',
      subGraph: {
        title: 'Water SCADA P&ID',
        nodes: [
          { id: 'mw_tank', category: 'design', kind: 'dcs_mimic_atom', name: 'ClearwellTank', symbolKind: 'vessel_tank', tagRef: 'FIC-401', label: 'T-401 Clearwell', px: 130, py: 125, scale: 1.05, x: 40, y: 40 },
          { id: 'mw_pump', category: 'design', kind: 'dcs_mimic_atom', name: 'BoosterPump', symbolKind: 'centrifugal_pump', tagRef: 'FIC-401', label: 'P-401 VFD', px: 320, py: 170, scale: 1, x: 240, y: 40 },
          { id: 'mw_vlv', category: 'design', kind: 'dcs_mimic_atom', name: 'HeaderValve', symbolKind: 'control_valve', tagRef: 'PIC-402', label: 'PV-402', px: 500, py: 170, scale: 1, x: 440, y: 40 }
        ],
        edges: []
      },
      x: 660,
      y: 220
    },
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'ScadaTelemetryRoot',
      tag: 'main',
      layout: 'col',
      styleVariant: 'plain',
      x: 960,
      y: 60
    },
    {
      id: 'vw_trend',
      category: 'view',
      kind: 'hmi_trend_historian',
      name: 'ScadaMultiPenTrend',
      title: 'SCADA Multi-Pen Real-Time Trend & Swinging-Door Historian',
      timeWindowSec: 90,
      showGrid: true,
      showStatsTable: true,
      showSdtCompression: true,
      allowExportCsv: true,
      accentHex: '#0284c7',
      ariaLabel: 'SCADA Multi-Pen Trend Analyzer',
      x: 1260,
      y: 80
    },
    {
      id: 'vw_console',
      category: 'view',
      kind: 'hmi_dcs_console',
      name: 'ScadaStationConsole',
      title: 'Water & Booster SCADA Console (Open/Closed Loop)',
      plantName: 'Station 04 · Filtration & High-Service Pumps',
      defaultTab: 'mimics',
      defaultOpMode: 'NORMAL_AUTO',
      hmiTheme: 'dark_control',
      scanRateMs: 100,
      showAlarmBanner: true,
      allowFaceplateControl: true,
      allowModeSwitch: true,
      accentHex: '#06b6d4',
      ariaLabel: 'SCADA Operator Console',
      x: 1260,
      y: 280
    }
  ],
  edges: [
    { id: 'e_t_l1', fromNode: 'tag_flow', fromPort: 'tag', toNode: 'loop_flow', toPort: 'tags' },
    { id: 'e_a_l2', fromNode: 'alm_press_hi', fromPort: 'alarm', toNode: 'loop_press', toPort: 'alarms' },
    { id: 'e_l1_h', fromNode: 'loop_flow', fromPort: 'loop', toNode: 'hist_scada', toPort: 'loops' },
    { id: 'e_l2_h', fromNode: 'loop_press', fromPort: 'loop', toNode: 'hist_scada', toPort: 'loops' },
    { id: 'e_h_tr', fromNode: 'hist_scada', fromPort: 'history', toNode: 'vw_trend', toPort: 'historian' },
    { id: 'e_m_con', fromNode: 'mimic_water', fromPort: 'mimic', toNode: 'vw_console', toPort: 'mimics' },
    { id: 'e_l1_con', fromNode: 'loop_flow', fromPort: 'loop', toNode: 'vw_console', toPort: 'loops' },
    { id: 'e_h_con', fromNode: 'hist_scada', fromPort: 'history', toNode: 'vw_console', toPort: 'historian' },
    { id: 'e_r_tr', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_trend', toPort: 'parent' },
    { id: 'e_r_con', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_console', toPort: 'parent' }
  ]
};
