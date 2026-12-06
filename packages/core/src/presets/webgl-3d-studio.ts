import type { PresetDefinition } from '../types.js';

const CRYSTAL_OBJ_SOURCE = `# Wavefront OBJ Octahedron Crystal
v 0.0 1.25 0.0
v 0.9 0.0 0.0
v 0.0 0.0 0.9
v -0.9 0.0 0.0
v 0.0 0.0 -0.9
v 0.0 -1.25 0.0
f 1 3 2
f 1 4 3
f 1 5 4
f 1 2 5
f 6 2 3
f 6 3 4
f 6 4 5
f 6 5 2`;

export const WEBGL_3D_STUDIO_PRESET: PresetDefinition = {
  key: 'webgl_3d_studio',
  label: '3D WebGL Model & Scene Renderer Studio',
  title: 'WebGL3DStudio',
  nodes: [
    {
      id: 'st_spiny',
      category: 'viewmodel',
      kind: 'state',
      name: 'spinY',
      leanType: 'Nat',
      initValue: '30',
      x: 40,
      y: 40
    },
    {
      id: 'st_tiltx',
      category: 'viewmodel',
      kind: 'state',
      name: 'tiltX',
      leanType: 'Nat',
      initValue: '18',
      x: 40,
      y: 170
    },
    {
      id: 'st_scale',
      category: 'viewmodel',
      kind: 'state',
      name: 'scalePct',
      leanType: 'Nat',
      initValue: '100',
      x: 40,
      y: 300
    },
    {
      id: 'inv_scale',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'ScaleBounds',
      expr: 'scalePct >= 30 && scalePct <= 200',
      x: 40,
      y: 430
    },
    {
      id: 'act_spin',
      category: 'viewmodel',
      kind: 'action',
      name: 'SpinRight',
      expr: 'spinY = (spinY + 30) % 360',
      x: 320,
      y: 40
    },
    {
      id: 'act_tilt',
      category: 'viewmodel',
      kind: 'action',
      name: 'TiltCamera',
      expr: 'tiltX = (tiltX + 15) % 360',
      x: 320,
      y: 170
    },
    {
      id: 'act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetScene',
      expr: 'spinY = 30; tiltX = 18; scalePct = 100',
      x: 320,
      y: 300
    },
    {
      id: 'm3d_knot',
      category: 'design',
      kind: 'model_3d',
      name: 'HeroTorusKnot',
      primitive: 'torus_knot',
      posXExpr: '-1.05',
      posYExpr: '0.2',
      posZExpr: '0',
      rotXExpr: 'tiltX',
      rotYExpr: 'spinY',
      rotZExpr: '0',
      scaleExpr: 'scalePct / 100',
      segments: 32,
      material: {
        colorHex: '#38bdf8',
        metallic: 0.45,
        roughness: 0.25,
        emissiveHex: '#0c4a6e',
        opacity: 1,
        wireframe: false,
        doubleSided: false
      },
      x: 610,
      y: 40
    },
    {
      id: 'm3d_crystal',
      category: 'design',
      kind: 'model_3d',
      name: 'CrystalObjModel',
      primitive: 'custom_obj',
      posXExpr: '1.3',
      posYExpr: '0.25',
      posZExpr: '0',
      rotXExpr: '10',
      rotYExpr: 'spinY * 2',
      rotZExpr: '0',
      scaleExpr: '0.88',
      segments: 16,
      objSource: CRYSTAL_OBJ_SOURCE,
      material: {
        colorHex: '#f43f5e',
        metallic: 0.35,
        roughness: 0.22,
        emissiveHex: '#4c0519',
        opacity: 1,
        wireframe: false,
        doubleSided: true
      },
      x: 610,
      y: 210
    },
    {
      id: 'm3d_pedestal',
      category: 'design',
      kind: 'model_3d',
      name: 'StagePedestal',
      primitive: 'cylinder',
      posXExpr: '0',
      posYExpr: '-1.2',
      posZExpr: '0',
      rotXExpr: '0',
      rotYExpr: '0',
      rotZExpr: '0',
      scaleExpr: '1.35',
      segments: 28,
      material: {
        colorHex: '#334155',
        metallic: 0.2,
        roughness: 0.72,
        emissiveHex: '#0f172a',
        opacity: 1,
        wireframe: false,
        doubleSided: false
      },
      x: 610,
      y: 380
    },
    {
      id: 'l3d_key',
      category: 'design',
      kind: 'light_3d',
      name: 'KeySunLight',
      lightKind: 'directional',
      colorHex: '#fffbeb',
      intensity: 1.35,
      posX: 4,
      posY: 6,
      posZ: 5,
      castShadows: true,
      x: 610,
      y: 540
    },
    {
      id: 'l3d_rim',
      category: 'design',
      kind: 'light_3d',
      name: 'CyanRimLight',
      lightKind: 'point',
      colorHex: '#38bdf8',
      intensity: 0.95,
      posX: -4,
      posY: 3,
      posZ: -3,
      castShadows: false,
      x: 610,
      y: 660
    },
    {
      id: 'v_root',
      category: 'view',
      kind: 'container',
      name: 'WebGLStudioRoot',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 920,
      y: 40
    },
    {
      id: 'v_title',
      category: 'view',
      kind: 'text',
      name: 'ViewportTitle',
      tag: 'h2',
      staticText: '3D WebGL Model & Scene Renderer Studio',
      prefixText: '',
      suffixText: '',
      x: 1220,
      y: 20
    },
    {
      id: 'v_bar',
      category: 'view',
      kind: 'container',
      name: 'SceneToolbar',
      tag: 'div',
      layout: 'row',
      styleVariant: 'plain',
      x: 1220,
      y: 120
    },
    {
      id: 'v_slider_scale',
      category: 'view',
      kind: 'slider',
      name: 'ScaleSlider',
      label: 'Model Scale',
      min: 30,
      max: 200,
      step: 5,
      unit: '%',
      x: 1520,
      y: 40
    },
    {
      id: 'v_btn_spin',
      category: 'view',
      kind: 'button',
      name: 'SpinBtn',
      label: 'Spin +30°',
      variant: 'primary',
      x: 1520,
      y: 150
    },
    {
      id: 'v_btn_tilt',
      category: 'view',
      kind: 'button',
      name: 'TiltBtn',
      label: 'Tilt +15°',
      variant: 'secondary',
      x: 1520,
      y: 250
    },
    {
      id: 'v_btn_reset',
      category: 'view',
      kind: 'button',
      name: 'ResetBtn',
      label: 'Reset Pose',
      variant: 'ghost',
      x: 1520,
      y: 350
    },
    {
      id: 'v_viewport',
      category: 'view',
      kind: 'viewport_3d',
      name: 'MainWebGLViewport',
      widthPx: 480,
      heightPx: 300,
      renderer: 'auto',
      bgHex: '#0b1120',
      cameraMode: 'perspective',
      fovDeg: 45,
      cameraDist: 4.8,
      cameraYawDeg: 28,
      cameraPitchDeg: 18,
      autoRotate: true,
      autoRotateSpeed: 22,
      enableOrbit: true,
      showGrid: true,
      showAxes: true,
      wireframe: false,
      shading: 'pbr',
      ambientLightHex: '#94a3b8',
      ambientIntensity: 0.35,
      keyLightPos: [4, 6, 5],
      keyLightHex: '#ffffff',
      ariaLabel: 'Interactive WebGL 3D Model Viewport',
      x: 1220,
      y: 270
    }
  ],
  edges: [
    { id: 'e_sc_inv', fromNode: 'st_scale', fromPort: 'val', toNode: 'inv_scale', toPort: 'check' },
    { id: 'e_act_spin', fromNode: 'act_spin', fromPort: 'effect', toNode: 'st_spiny', toPort: 'mutate' },
    { id: 'e_act_tilt', fromNode: 'act_tilt', fromPort: 'effect', toNode: 'st_tiltx', toPort: 'mutate' },
    { id: 'e_act_rst1', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_spiny', toPort: 'mutate' },
    { id: 'e_act_rst2', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_tiltx', toPort: 'mutate' },
    { id: 'e_act_rst3', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_scale', toPort: 'mutate' },
    { id: 'e_sy_knot', fromNode: 'st_spiny', fromPort: 'val', toNode: 'm3d_knot', toPort: 'data' },
    { id: 'e_tx_knot', fromNode: 'st_tiltx', fromPort: 'val', toNode: 'm3d_knot', toPort: 'data' },
    { id: 'e_sc_knot', fromNode: 'st_scale', fromPort: 'val', toNode: 'm3d_knot', toPort: 'data' },
    { id: 'e_sy_crys', fromNode: 'st_spiny', fromPort: 'val', toNode: 'm3d_crystal', toPort: 'data' },
    { id: 'e_knot_vp', fromNode: 'm3d_knot', fromPort: 'scene', toNode: 'v_viewport', toPort: 'scene' },
    { id: 'e_crys_vp', fromNode: 'm3d_crystal', fromPort: 'scene', toNode: 'v_viewport', toPort: 'scene' },
    { id: 'e_ped_vp', fromNode: 'm3d_pedestal', fromPort: 'scene', toNode: 'v_viewport', toPort: 'scene' },
    { id: 'e_lkey_vp', fromNode: 'l3d_key', fromPort: 'scene', toNode: 'v_viewport', toPort: 'scene' },
    { id: 'e_lrim_vp', fromNode: 'l3d_rim', fromPort: 'scene', toNode: 'v_viewport', toPort: 'scene' },
    { id: 'e_root_t', fromNode: 'v_root', fromPort: 'children', toNode: 'v_title', toPort: 'parent' },
    { id: 'e_root_b', fromNode: 'v_root', fromPort: 'children', toNode: 'v_bar', toPort: 'parent' },
    { id: 'e_root_vp', fromNode: 'v_root', fromPort: 'children', toNode: 'v_viewport', toPort: 'parent' },
    { id: 'e_b_sc', fromNode: 'v_bar', fromPort: 'children', toNode: 'v_slider_scale', toPort: 'parent' },
    { id: 'e_b_sp', fromNode: 'v_bar', fromPort: 'children', toNode: 'v_btn_spin', toPort: 'parent' },
    { id: 'e_b_tl', fromNode: 'v_bar', fromPort: 'children', toNode: 'v_btn_tilt', toPort: 'parent' },
    { id: 'e_b_rs', fromNode: 'v_bar', fromPort: 'children', toNode: 'v_btn_reset', toPort: 'parent' },
    { id: 'e_sc_sldr', fromNode: 'st_scale', fromPort: 'val', toNode: 'v_slider_scale', toPort: 'value' },
    { id: 'e_sp_ev', fromNode: 'v_btn_spin', fromPort: 'onClick', toNode: 'act_spin', toPort: 'trigger' },
    { id: 'e_tl_ev', fromNode: 'v_btn_tilt', fromPort: 'onClick', toNode: 'act_tilt', toPort: 'trigger' },
    { id: 'e_rs_ev', fromNode: 'v_btn_reset', fromPort: 'onClick', toNode: 'act_reset', toPort: 'trigger' }
  ]
};
