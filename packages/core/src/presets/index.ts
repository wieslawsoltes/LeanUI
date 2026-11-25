import type { PresetDefinition, PresetKey } from '../types.js';
import { cloneGraph } from '../utils.js';
import { CART_PRESET } from './cart.js';
import { COUNTER_PRESET } from './counter.js';
import { FORM_PRESET } from './form.js';
import { INVENTORY_PRESET } from './inventory.js';
import { TASKS_PRESET } from './tasks.js';
import { VERIFIED_PORTAL_PRESET } from './verified-portal.js';

export { COUNTER_PRESET, CART_PRESET, FORM_PRESET, TASKS_PRESET, INVENTORY_PRESET, VERIFIED_PORTAL_PRESET };

export const PRESETS: Record<PresetKey, PresetDefinition> = {
  counter: COUNTER_PRESET,
  cart: CART_PRESET,
  form: FORM_PRESET,
  tasks: TASKS_PRESET,
  inventory: INVENTORY_PRESET,
  design_system: VERIFIED_PORTAL_PRESET
};

export const PRESET_LIST: PresetDefinition[] = [
  COUNTER_PRESET,
  CART_PRESET,
  FORM_PRESET,
  TASKS_PRESET,
  INVENTORY_PRESET,
  VERIFIED_PORTAL_PRESET
];

export function clonePreset(key: PresetKey): PresetDefinition {
  return cloneGraph(PRESETS[key]);
}
