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
    // Formal Lean 4 State + Invariant demonstrating verified design constraints
    {
      id: 'st_grid_unit',
      category: 'viewmodel',
      kind: 'state',
      name: 'gridUnitPx',
      leanType: 'Nat',
      initValue: '8',
      x: 40,
      y: 560
    },
    {
      id: 'st_min_target',
      category: 'viewmodel',
      kind: 'state',
      name: 'minTouchPx',
      leanType: 'Nat',
      initValue: '44',
      x: 40,
      y: 680
    },
    {
      id: 'inv_design_ergo',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'designErgonomicsSafe',
      expr: 'gridUnitPx >= 4 && minTouchPx >= 40',
      x: 320,
      y: 620
    },
    ...built.graph.nodes
  ],
  edges: [
    { id: 'e_inv_g1', fromNode: 'st_grid_unit', fromPort: 'val', toNode: 'inv_design_ergo', toPort: 'check' },
    { id: 'e_inv_g2', fromNode: 'st_min_target', fromPort: 'val', toNode: 'inv_design_ergo', toPort: 'check' },
    ...built.graph.edges
  ]
};
