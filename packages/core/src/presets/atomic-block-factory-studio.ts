import type { PresetDefinition } from '../types.js';

export const ATOMIC_BLOCK_FACTORY_STUDIO_PRESET: PresetDefinition = {
  key: 'atomic_block_factory_studio',
  label: '⚛ Universal Atomic Block Factory & Copy-on-Write Clone Studio',
  title: 'AtomicBlockFactoryStudio',
  nodes: [
    // All 8 newly extracted Tier 0 Atomic Primitives wired & live on canvas
    {
      id: 'atm_fsm_1',
      category: 'viewmodel',
      kind: 'fsm_state_atom',
      name: 'IdleFsmAtom',
      stateKey: 'idle',
      eventName: 'START',
      targetState: 'running',
      guardExpr: 'true',
      isInitial: true,
      isTerminal: false,
      x: 40,
      y: 40
    },
    {
      id: 'atm_qry_1',
      category: 'data',
      kind: 'query_op_atom',
      name: 'ActiveFilterOp',
      opKind: 'filter',
      fieldExpr: 'status',
      conditionExpr: 'true',
      direction: 'asc',
      limitCount: 25,
      x: 40,
      y: 170
    },
    {
      id: 'atm_sty_1',
      category: 'design',
      kind: 'style_prop_atom',
      name: 'AccentBgProp',
      propKind: 'bg',
      propKey: 'background',
      propValue: '#0f172a',
      x: 40,
      y: 300
    },
    {
      id: 'atm_evt_1',
      category: 'design',
      kind: 'ui_event_atom',
      name: 'PrimaryClickAtom',
      eventKind: 'click',
      targetPort: 'onClick',
      handlerExpr: 'dispatch(IncrementClone)',
      ariaRole: 'button',
      x: 40,
      y: 430
    },
    {
      id: 'atm_chr_1',
      category: 'design',
      kind: 'chart_series_atom',
      name: 'ThroughputBarMark',
      markKind: 'bar_mark',
      seriesKey: 'ops',
      valueExpr: '10000',
      colorHex: '#38bdf8',
      x: 320,
      y: 40
    },
    {
      id: 'atm_lean_1',
      category: 'lean',
      kind: 'lean_axiom_atom',
      name: 'CowRefImmutableAtom',
      atomKind: 'tactic_step',
      symbolName: 'cow_ref_preserved',
      leanExpr: 'by decide',
      tacticHint: 'decide',
      x: 320,
      y: 170
    },
    {
      id: 'atm_aud_1',
      category: 'design',
      kind: 'audio_sample_atom',
      name: 'SynthBiquadTap',
      atomKind: 'biquad_tap',
      sampleRateHz: 48000,
      paramExpr: '1200',
      gainDb: 0,
      x: 320,
      y: 300
    },
    {
      id: 'atm_vid_1',
      category: 'design',
      kind: 'video_frame_atom',
      name: 'HudOverlayLayer',
      atomKind: 'rgba_layer',
      frameIndex: 0,
      opacityExpr: '0.9',
      blendMode: 'screen',
      x: 320,
      y: 430
    },

    // Live reactive ViewModel state + action + invariant
    {
      id: 'st_clones',
      category: 'viewmodel',
      kind: 'state',
      name: 'cloneClicks',
      leanType: 'Nat',
      initValue: '0',
      x: 620,
      y: 40
    },
    {
      id: 'act_inc',
      category: 'viewmodel',
      kind: 'action',
      name: 'IncrementClone',
      expr: 'cloneClicks = min(cloneClicks + 1, 100)',
      x: 620,
      y: 170
    },
    {
      id: 'inv_clones',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'cloneClicksBounded',
      expr: 'cloneClicks <= 100',
      x: 620,
      y: 300
    },

    // Root View Card containing:
    //  1) Immutable Reference Complex Block (`proto:button`)
    //  2) Copy-on-Write Cloned & Edited Complex Block (`clonedFromId: 'proto:button'`, `isCloned: true`)
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'AtomicFactoryRoot',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      atomicBlockRef: {
        prototypeId: 'proto:container',
        prototypeVersion: 1,
        isCloned: false
      },
      x: 920,
      y: 40
    },
    {
      id: 'vw_title',
      category: 'view',
      kind: 'text',
      name: 'FactoryHeading',
      tag: 'h2',
      staticText: '⚛ Universal Atomic Block Factory — Original Reference vs Copy-on-Write Clone',
      prefixText: '',
      suffixText: '',
      atomicBlockRef: {
        prototypeId: 'proto:text',
        prototypeVersion: 1,
        isCloned: false
      },
      x: 1220,
      y: 40
    },
    {
      id: 'vw_stat',
      category: 'view',
      kind: 'stat',
      name: 'CloneClickStat',
      label: 'Cloned Block Executions',
      unit: 'runs',
      trend: 'up',
      staticValue: '0',
      atomicBlockRef: {
        prototypeId: 'proto:stat',
        prototypeVersion: 1,
        isCloned: false
      },
      x: 1220,
      y: 170
    },
    {
      id: 'vw_btn_ref',
      category: 'view',
      kind: 'button',
      name: 'OriginalRefButton',
      label: '🔒 Original Reference Block (proto:button)',
      variant: 'secondary',
      atomicBlockRef: {
        prototypeId: 'proto:button',
        prototypeVersion: 1,
        isCloned: false
      },
      x: 1220,
      y: 300
    },
    {
      id: 'vw_btn_cloned',
      category: 'view',
      kind: 'button',
      name: 'ClonedCustomButton',
      label: '✎ Cloned & Edited Block (CoW Variant)',
      variant: 'primary',
      atomicBlockRef: {
        prototypeId: 'proto:button',
        prototypeVersion: 1,
        clonedFromId: 'proto:button',
        isCloned: true,
        customAtomicGraph: {
          title: 'ClonedCustomButton (Cloned Atomic Block)',
          nodes: [
            {
              id: 'atm_button_shell',
              category: 'view',
              kind: 'ui_atom',
              name: 'CustomShellAtom',
              atomKind: 'box',
              text: '✎ Cloned & Edited Block (CoW Variant)',
              bgHex: '#0284c7',
              fgHex: '#ffffff',
              paddingPx: 14,
              radiusPx: 12,
              x: 80,
              y: 90
            },
            {
              id: 'atm_button_style',
              category: 'design',
              kind: 'style_prop_atom',
              name: 'CustomGlowStyleAtom',
              propKind: 'shadow',
              propKey: 'boxShadow',
              propValue: '0 0 18px rgba(56,189,248,0.45)',
              x: 80,
              y: 230
            },
            {
              id: 'atm_button_evt',
              category: 'design',
              kind: 'ui_event_atom',
              name: 'CustomClickEventAtom',
              eventKind: 'click',
              targetPort: 'onClick',
              handlerExpr: 'dispatch(IncrementClone)',
              ariaRole: 'button',
              x: 360,
              y: 90
            },
            {
              id: 'atm_button_badge_extra',
              category: 'view',
              kind: 'ui_atom',
              name: 'AddedLiveBadgeAtom',
              atomKind: 'span',
              text: 'CoW +1 Atom',
              bgHex: '#10b981',
              fgHex: '#020617',
              paddingPx: 4,
              radiusPx: 99,
              x: 360,
              y: 230
            }
          ],
          edges: [
            { id: 'cow_e1', fromNode: 'atm_button_style', fromPort: 'style', toNode: 'atm_button_shell', toPort: 'style' },
            { id: 'cow_e2', fromNode: 'atm_button_shell', fromPort: 'children', toNode: 'atm_button_evt', toPort: 'target' }
          ]
        }
      },
      x: 1220,
      y: 430
    }
  ],
  edges: [
    { id: 'e_root_t', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'e_root_s', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_stat', toPort: 'parent' },
    { id: 'e_root_b1', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_ref', toPort: 'parent' },
    { id: 'e_root_b2', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_cloned', toPort: 'parent' },
    { id: 'e_st_stat', fromNode: 'st_clones', fromPort: 'val', toNode: 'vw_stat', toPort: 'value' },
    { id: 'e_b1_act', fromNode: 'vw_btn_ref', fromPort: 'onClick', toNode: 'act_inc', toPort: 'trigger' },
    { id: 'e_b2_act', fromNode: 'vw_btn_cloned', fromPort: 'onClick', toNode: 'act_inc', toPort: 'trigger' }
  ]
};
