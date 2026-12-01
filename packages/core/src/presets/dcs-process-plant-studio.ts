import type { PresetDefinition } from '../types.js';

export const DCS_PROCESS_PLANT_STUDIO_PRESET: PresetDefinition = {
  key: 'dcs_process_plant_studio',
  label: '🏭 Industrial DCS / SCADA Control Room (Open/Closed Loops, 4 Mimics, Historian)',
  title: 'DcsProcessPlantStudio',
  nodes: [
    // Tier 0 Atomic Process Tags, Signal Conditioner, SIS 2oo3 Interlock & ISA-18.2 Alarms
    {
      id: 'tag_tic101',
      category: 'data',
      kind: 'dcs_tag_atom',
      name: 'ReactorTempTag',
      tagId: 'TIC-101',
      ioKind: 'AI',
      unit: '°C',
      engMin: 0,
      engMax: 200,
      initValue: 82,
      filterTauSec: 0.35,
      deadband: 0.2,
      quality: 'GOOD',
      simNoiseAmp: 0.2,
      description: 'CSTR Reactor Core Temperature Transmitter',
      x: 40,
      y: 40
    },
    {
      id: 'sig_leadlag',
      category: 'viewmodel',
      kind: 'dcs_signal_atom',
      name: 'CoolantValveRateLim',
      opKind: 'rate_limiter',
      gain: 1.0,
      tauSec: 1.5,
      rateLimitPerSec: 30,
      minLimit: 0,
      maxLimit: 100,
      x: 40,
      y: 185
    },
    {
      id: 'sis_901',
      category: 'viewmodel',
      kind: 'dcs_interlock_atom',
      name: 'ReactorOvertempSis',
      logicKind: 'voting_2oo3',
      interlockId: 'SIS-901',
      expr: 'TIC_101 > 155',
      delaySec: 0.5,
      safeOutput: 0,
      silLevel: 'SIL3',
      bypassed: false,
      x: 40,
      y: 330
    },
    {
      id: 'alm_hihi',
      category: 'viewmodel',
      kind: 'dcs_alarm_atom',
      name: 'TempHiHiAlarm',
      alarmId: 'ALM-101-HH',
      tagRef: 'TIC-101',
      condition: 'HIHI',
      limitValue: 138,
      deadband: 2.0,
      onDelaySec: 0,
      priority: 'CRITICAL',
      message: 'CSTR Reactor R-101 High-High Temperature (>138 °C)',
      ackRequired: true,
      x: 40,
      y: 475
    },
    {
      id: 'alm_hi',
      category: 'viewmodel',
      kind: 'dcs_alarm_atom',
      name: 'TempHiAlarm',
      alarmId: 'ALM-101-HI',
      tagRef: 'TIC-101',
      condition: 'HI',
      limitValue: 118,
      deadband: 1.5,
      onDelaySec: 0,
      priority: 'HIGH',
      message: 'CSTR Reactor R-101 High Temperature Advisory (>118 °C)',
      ackRequired: true,
      x: 40,
      y: 620
    },
    {
      id: 'alm_lvl_lo',
      category: 'viewmodel',
      kind: 'dcs_alarm_atom',
      name: 'FeedTankLowAlarm',
      alarmId: 'ALM-201-LO',
      tagRef: 'LIC-201',
      condition: 'LO',
      limitValue: 22,
      deadband: 1.5,
      onDelaySec: 0,
      priority: 'MEDIUM',
      message: 'Feed Drum V-201 Low Level (<22 %)',
      ackRequired: true,
      x: 40,
      y: 765
    },

    // Tier 1 Control Loops (Closed-Loop Master, Cascade Slave, Closed Level, Open-Loop Manual Valve)
    {
      id: 'loop_tic101',
      category: 'viewmodel',
      kind: 'dcs_control_loop',
      name: 'ReactorTempMaster',
      loopTag: 'TIC-101',
      title: 'CSTR Reactor Temperature (Closed-Loop Master)',
      topology: 'closed_auto',
      scanRateMs: 100,
      subGraph: {
        title: 'TIC-101 Reactor Temp Loop Internals',
        nodes: [
          {
            id: 'tic101_pid',
            category: 'viewmodel',
            kind: 'dcs_pid_controller',
            name: 'TIC101_PID',
            controllerTag: 'TIC-101',
            mode: 'AUTO',
            actionDir: 'reverse',
            kp: 1.6,
            tiSec: 10,
            tdSec: 1.4,
            sp: 105,
            mvManual: 52,
            mvMin: 0,
            mvMax: 100,
            derivOnPv: true,
            derivFilterN: 8,
            trackingGain: 0.5,
            unit: '°C',
            x: 80,
            y: 80
          },
          {
            id: 'tic101_plant',
            category: 'viewmodel',
            kind: 'dcs_process_plant',
            name: 'ReactorCstrPlant',
            plantTag: 'TIC-101',
            modelKind: 'cstr_reactor',
            processGain: 1.65,
            tauSec: 7.5,
            deadTimeSec: 0.8,
            ambientPv: 24,
            disturbanceLoad: 0,
            pvMin: 0,
            pvMax: 200,
            unit: '°C',
            x: 380,
            y: 80
          }
        ],
        edges: [
          { id: 'e_tic_pm', fromNode: 'tic101_pid', fromPort: 'mv', toNode: 'tic101_plant', toPort: 'mv' }
        ]
      },
      x: 360,
      y: 40
    },
    {
      id: 'loop_fic102',
      category: 'viewmodel',
      kind: 'dcs_control_loop',
      name: 'CoolantFlowCascade',
      loopTag: 'FIC-102',
      title: 'Jacket Coolant Flow (Cascade Slave ← TIC-101)',
      topology: 'closed_cascade',
      masterLoopTag: 'TIC-101',
      scanRateMs: 100,
      subGraph: {
        title: 'FIC-102 Cascade Flow Loop Internals',
        nodes: [
          {
            id: 'fic102_pid',
            category: 'viewmodel',
            kind: 'dcs_pid_controller',
            name: 'FIC102_PID',
            controllerTag: 'FIC-102',
            mode: 'CAS',
            actionDir: 'reverse',
            kp: 1.2,
            tiSec: 4.5,
            tdSec: 0.2,
            sp: 55,
            mvManual: 50,
            mvMin: 0,
            mvMax: 100,
            derivOnPv: true,
            derivFilterN: 8,
            trackingGain: 0.6,
            unit: 'm³/h',
            x: 80,
            y: 80
          },
          {
            id: 'fic102_plant',
            category: 'viewmodel',
            kind: 'dcs_process_plant',
            name: 'CoolantFlowLine',
            plantTag: 'FIC-102',
            modelKind: 'pipeline_flow',
            processGain: 1.05,
            tauSec: 2.2,
            deadTimeSec: 0.2,
            ambientPv: 0,
            disturbanceLoad: 0,
            pvMin: 0,
            pvMax: 120,
            unit: 'm³/h',
            x: 380,
            y: 80
          }
        ],
        edges: [
          { id: 'e_fic_pm', fromNode: 'fic102_pid', fromPort: 'mv', toNode: 'fic102_plant', toPort: 'mv' }
        ]
      },
      x: 360,
      y: 230
    },
    {
      id: 'loop_lic201',
      category: 'viewmodel',
      kind: 'dcs_control_loop',
      name: 'FeedTankLevelLoop',
      loopTag: 'LIC-201',
      title: 'Feed Surge Drum Level (Closed-Loop PI)',
      topology: 'closed_auto',
      scanRateMs: 100,
      subGraph: {
        title: 'LIC-201 Drum Level Loop',
        nodes: [
          {
            id: 'lic201_pid',
            category: 'viewmodel',
            kind: 'dcs_pid_controller',
            name: 'LIC201_PID',
            controllerTag: 'LIC-201',
            mode: 'AUTO',
            actionDir: 'reverse',
            kp: 2.1,
            tiSec: 16,
            tdSec: 0,
            sp: 62,
            mvManual: 50,
            mvMin: 0,
            mvMax: 100,
            derivOnPv: true,
            derivFilterN: 6,
            trackingGain: 0.5,
            unit: '%',
            x: 80,
            y: 80
          },
          {
            id: 'lic201_plant',
            category: 'viewmodel',
            kind: 'dcs_process_plant',
            name: 'FeedDrumTank',
            plantTag: 'LIC-201',
            modelKind: 'integrating_tank',
            processGain: 1.2,
            tauSec: 12,
            deadTimeSec: 0.4,
            ambientPv: 54,
            disturbanceLoad: 0,
            pvMin: 0,
            pvMax: 100,
            unit: '%',
            x: 380,
            y: 80
          }
        ],
        edges: [
          { id: 'e_lic_pm', fromNode: 'lic201_pid', fromPort: 'mv', toNode: 'lic201_plant', toPort: 'mv' }
        ]
      },
      x: 360,
      y: 420
    },
    {
      id: 'loop_pic301',
      category: 'viewmodel',
      kind: 'dcs_control_loop',
      name: 'HeaderPressureOpenLoop',
      loopTag: 'PIC-301',
      title: 'Steam Header Pressure (Open-Loop Manual / Switchable)',
      topology: 'open_manual',
      scanRateMs: 100,
      subGraph: {
        title: 'PIC-301 Open-Loop Valve Control',
        nodes: [
          {
            id: 'pic301_pid',
            category: 'viewmodel',
            kind: 'dcs_pid_controller',
            name: 'PIC301_PID',
            controllerTag: 'PIC-301',
            mode: 'MAN',
            actionDir: 'reverse',
            kp: 1.4,
            tiSec: 8,
            tdSec: 0.5,
            sp: 6.5,
            mvManual: 58,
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
            id: 'pic301_plant',
            category: 'viewmodel',
            kind: 'dcs_process_plant',
            name: 'SteamHeaderVessel',
            plantTag: 'PIC-301',
            modelKind: 'boiler_drum',
            processGain: 0.11,
            tauSec: 5.5,
            deadTimeSec: 0.3,
            ambientPv: 1.0,
            disturbanceLoad: 0,
            pvMin: 0,
            pvMax: 15,
            unit: 'bar',
            x: 380,
            y: 80
          }
        ],
        edges: [
          { id: 'e_pic_pm', fromNode: 'pic301_pid', fromPort: 'mv', toNode: 'pic301_plant', toPort: 'mv' }
        ]
      },
      x: 360,
      y: 610
    },

    // Swinging-Door Continuous Process Historian
    {
      id: 'hist_plant',
      category: 'data',
      kind: 'dcs_historian',
      name: 'PlantHistorian',
      historianName: 'UNIT100_PI_HIST',
      sampleRateMs: 200,
      retentionPoints: 1200,
      compressionDev: 0.25,
      enableSdtCompression: true,
      trackedTagsCsv: 'TIC-101,FIC-102,LIC-201,PIC-301',
      x: 680,
      y: 40
    },

    // 4 ISA-101 Multi-Level Mimic Screens (L1 Overview -> L4 SIS Diagnostics)
    {
      id: 'mimic_l1',
      category: 'design',
      kind: 'dcs_mimic_screen',
      name: 'L1PlantOverviewMimic',
      mimicId: 'L1-OVW',
      title: 'L1 · Plant Overview',
      areaName: 'Unit 100 · Entire Process Train',
      level: 'L1_Overview',
      bgStyle: 'isa101_gray',
      subGraph: {
        title: 'L1 Plant Overview P&ID',
        nodes: [
          { id: 'm1_tank', category: 'design', kind: 'dcs_mimic_atom', name: 'FeedDrum', symbolKind: 'vessel_tank', tagRef: 'LIC-201', label: 'V-201 Feed', px: 90, py: 125, scale: 1, x: 40, y: 40 },
          { id: 'm1_pump', category: 'design', kind: 'dcs_mimic_atom', name: 'FeedPump', symbolKind: 'centrifugal_pump', tagRef: 'FIC-102', label: 'P-102', px: 205, py: 175, scale: 1, x: 240, y: 40 },
          { id: 'm1_cstr', category: 'design', kind: 'dcs_mimic_atom', name: 'MainCstr', symbolKind: 'reactor_cstr', tagRef: 'TIC-101', label: 'R-101 CSTR', px: 345, py: 120, scale: 1.05, x: 440, y: 40 },
          { id: 'm1_hx', category: 'design', kind: 'dcs_mimic_atom', name: 'CoolerHx', symbolKind: 'heat_exchanger', tagRef: 'FIC-102', label: 'E-102 Cooler', px: 495, py: 130, scale: 1, x: 640, y: 40 },
          { id: 'm1_vlv', category: 'design', kind: 'dcs_mimic_atom', name: 'SteamValve', symbolKind: 'control_valve', tagRef: 'PIC-301', label: 'PV-301', px: 615, py: 175, scale: 1, x: 840, y: 40 }
        ],
        edges: []
      },
      x: 680,
      y: 220
    },
    {
      id: 'mimic_l2',
      category: 'design',
      kind: 'dcs_mimic_screen',
      name: 'L2ReactorCascadeMimic',
      mimicId: 'L2-CSTR',
      title: 'L2 · Reactor & Cascade',
      areaName: 'Area 100 · Exothermic CSTR R-101',
      level: 'L2_Area',
      bgStyle: 'dark_control',
      subGraph: {
        title: 'L2 Reactor Cascade P&ID',
        nodes: [
          { id: 'm2_cstr', category: 'design', kind: 'dcs_mimic_atom', name: 'ReactorCore', symbolKind: 'reactor_cstr', tagRef: 'TIC-101', label: 'R-101 Core', px: 210, py: 125, scale: 1.15, x: 40, y: 40 },
          { id: 'm2_fv', category: 'design', kind: 'dcs_mimic_atom', name: 'JacketValve', symbolKind: 'control_valve', tagRef: 'FIC-102', label: 'FV-102 Cas', px: 390, py: 165, scale: 1, x: 260, y: 40 },
          { id: 'm2_hx', category: 'design', kind: 'dcs_mimic_atom', name: 'JacketHx', symbolKind: 'heat_exchanger', tagRef: 'TIC-101', label: 'E-101 Jacket', px: 540, py: 125, scale: 1, x: 480, y: 40 }
        ],
        edges: []
      },
      x: 680,
      y: 380
    },
    {
      id: 'mimic_l3',
      category: 'design',
      kind: 'dcs_mimic_screen',
      name: 'L3TankFarmUtilitiesMimic',
      mimicId: 'L3-TANK',
      title: 'L3 · Tank Farm & Steam',
      areaName: 'Area 200 · Surge Drum & Boiler Header',
      level: 'L3_Unit',
      bgStyle: 'isa101_gray',
      subGraph: {
        title: 'L3 Tank Farm & Utilities P&ID',
        nodes: [
          { id: 'm3_drum', category: 'design', kind: 'dcs_mimic_atom', name: 'SurgeDrum', symbolKind: 'vessel_tank', tagRef: 'LIC-201', label: 'V-201 Surge', px: 145, py: 125, scale: 1.1, x: 40, y: 40 },
          { id: 'm3_pump', category: 'design', kind: 'dcs_mimic_atom', name: 'TransferPump', symbolKind: 'centrifugal_pump', tagRef: 'LIC-201', label: 'P-201A', px: 320, py: 175, scale: 1, x: 260, y: 40 },
          { id: 'm3_boiler', category: 'design', kind: 'dcs_mimic_atom', name: 'SteamDrum', symbolKind: 'boiler_drum', tagRef: 'PIC-301', label: 'B-301 Steam', px: 500, py: 125, scale: 1.05, x: 480, y: 40 }
        ],
        edges: []
      },
      x: 680,
      y: 540
    },
    {
      id: 'mimic_l4',
      category: 'design',
      kind: 'dcs_mimic_screen',
      name: 'L4SafetySisDiagnostics',
      mimicId: 'L4-SIS',
      title: 'L4 · SIS & Interlocks',
      areaName: 'Safety Instrumented System · SIL-3',
      level: 'L4_Diagnostic',
      bgStyle: 'high_contrast',
      subGraph: {
        title: 'L4 SIS Diagnostics P&ID',
        nodes: [
          { id: 'm4_bub1', category: 'design', kind: 'dcs_mimic_atom', name: 'SisSensorA', symbolKind: 'instrument_bubble', tagRef: 'TIC-101', label: 'TT-101A', px: 130, py: 120, scale: 1, x: 40, y: 40 },
          { id: 'm4_bub2', category: 'design', kind: 'dcs_mimic_atom', name: 'SisSensorB', symbolKind: 'instrument_bubble', tagRef: 'LIC-201', label: 'LT-201', px: 320, py: 120, scale: 1, x: 260, y: 40 },
          { id: 'm4_esdv', category: 'design', kind: 'dcs_mimic_atom', name: 'ShutdownValve', symbolKind: 'control_valve', tagRef: 'PIC-301', label: 'ESDV-901', px: 510, py: 145, scale: 1.1, x: 480, y: 40 }
        ],
        edges: []
      },
      x: 680,
      y: 700
    },

    // Tier 2 Root Container & Full Interactive DCS Operator Workstation Console
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'DcsControlRoomRoot',
      tag: 'main',
      layout: 'col',
      styleVariant: 'plain',
      x: 1000,
      y: 80
    },
    {
      id: 'vw_console',
      category: 'view',
      kind: 'hmi_dcs_console',
      name: 'Unit100DcsConsole',
      title: 'Unit 100 · Distributed Control System (DCS / SCADA)',
      plantName: 'Chemical Reactor, Cascade Cooling & Steam Header',
      defaultTab: 'mimics',
      defaultOpMode: 'NORMAL_AUTO',
      hmiTheme: 'isa101_gray',
      scanRateMs: 100,
      showAlarmBanner: true,
      allowFaceplateControl: true,
      allowModeSwitch: true,
      accentHex: '#0ea5e9',
      ariaLabel: 'Unit 100 Industrial DCS Operator Workstation',
      x: 1300,
      y: 220
    }
  ],
  edges: [
    { id: 'e_tag_l1', fromNode: 'tag_tic101', fromPort: 'tag', toNode: 'loop_tic101', toPort: 'tags' },
    { id: 'e_sig_l1', fromNode: 'sig_leadlag', fromPort: 'out', toNode: 'loop_fic102', toPort: 'tags' },
    { id: 'e_sis_l1', fromNode: 'sis_901', fromPort: 'trip', toNode: 'loop_tic101', toPort: 'alarms' },
    { id: 'e_alm1_l1', fromNode: 'alm_hihi', fromPort: 'alarm', toNode: 'loop_tic101', toPort: 'alarms' },
    { id: 'e_alm2_l1', fromNode: 'alm_hi', fromPort: 'alarm', toNode: 'loop_tic101', toPort: 'alarms' },
    { id: 'e_alm3_l3', fromNode: 'alm_lvl_lo', fromPort: 'alarm', toNode: 'loop_lic201', toPort: 'alarms' },
    { id: 'e_cas_12', fromNode: 'loop_tic101', fromPort: 'loop', toNode: 'loop_fic102', toPort: 'cascade' },
    { id: 'e_l1_hist', fromNode: 'loop_tic101', fromPort: 'loop', toNode: 'hist_plant', toPort: 'loops' },
    { id: 'e_l2_hist', fromNode: 'loop_fic102', fromPort: 'loop', toNode: 'hist_plant', toPort: 'loops' },
    { id: 'e_l3_hist', fromNode: 'loop_lic201', fromPort: 'loop', toNode: 'hist_plant', toPort: 'loops' },
    { id: 'e_l4_hist', fromNode: 'loop_pic301', fromPort: 'loop', toNode: 'hist_plant', toPort: 'loops' },
    { id: 'e_m1_c', fromNode: 'mimic_l1', fromPort: 'mimic', toNode: 'vw_console', toPort: 'mimics' },
    { id: 'e_m2_c', fromNode: 'mimic_l2', fromPort: 'mimic', toNode: 'vw_console', toPort: 'mimics' },
    { id: 'e_m3_c', fromNode: 'mimic_l3', fromPort: 'mimic', toNode: 'vw_console', toPort: 'mimics' },
    { id: 'e_m4_c', fromNode: 'mimic_l4', fromPort: 'mimic', toNode: 'vw_console', toPort: 'mimics' },
    { id: 'e_l1_c', fromNode: 'loop_tic101', fromPort: 'loop', toNode: 'vw_console', toPort: 'loops' },
    { id: 'e_h_c', fromNode: 'hist_plant', fromPort: 'history', toNode: 'vw_console', toPort: 'historian' },
    { id: 'e_r_c', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_console', toPort: 'parent' }
  ]
};
