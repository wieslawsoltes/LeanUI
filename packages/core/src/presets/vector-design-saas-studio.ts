import type { PresetDefinition } from '../types.js';
import { generateDesignGraphFromPrompt } from '../vector-design/index.js';

const built = generateDesignGraphFromPrompt(
  'SaaS Analytics Dashboard with KPI cards, Light and Dark tokens, sparkline chart and primary CTA',
  'VectorDesignSaaSStudio'
);

export const VECTOR_DESIGN_SAAS_STUDIO_PRESET: PresetDefinition = {
  key: 'vector_design_saas_studio',
  label: '🎨 Vector Design Studio · SaaS Product & Figma Export',
  title: 'VectorDesignSaaSStudio',
  nodes: [
    // Formal Lean 4 Ergonomics Proof Group (cleanly positioned beneath Tokens & Styles)
    {
      id: 'grp_vd_lean_proofs',
      category: 'organization',
      kind: 'group',
      name: '0 · Formal Lean 4 Ergonomics Proof',
      color: '#ec4899',
      x: 20,
      y: 668,
      width: 590,
      height: 290
    },
    {
      id: 'st_grid_unit',
      category: 'viewmodel',
      kind: 'state',
      name: 'gridUnitPx',
      leanType: 'Nat',
      initValue: '8',
      x: 48,
      y: 720
    },
    {
      id: 'st_min_target',
      category: 'viewmodel',
      kind: 'state',
      name: 'minTouchPx',
      leanType: 'Nat',
      initValue: '44',
      x: 48,
      y: 842
    },
    {
      id: 'inv_design_ergo',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'designErgonomicsSafe',
      expr: 'gridUnitPx >= 4 && minTouchPx >= 40',
      x: 358,
      y: 778
    },
    ...built.graph.nodes
  ],
  edges: [
    { id: 'e_inv_g1', fromNode: 'st_grid_unit', fromPort: 'val', toNode: 'inv_design_ergo', toPort: 'check' },
    { id: 'e_inv_g2', fromNode: 'st_min_target', fromPort: 'val', toNode: 'inv_design_ergo', toPort: 'check' },
    ...built.graph.edges
  ]
};
