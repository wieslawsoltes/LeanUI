import type { PresetDefinition, PresetKey } from '../types.js';
import { cloneGraph } from '../utils.js';
import { CART_PRESET } from './cart.js';
import { COUNTER_PRESET } from './counter.js';
import { FORM_PRESET } from './form.js';

export { COUNTER_PRESET, CART_PRESET, FORM_PRESET };

export const PRESETS: Record<PresetKey, PresetDefinition> = {
  counter: COUNTER_PRESET,
  cart: CART_PRESET,
  form: FORM_PRESET
};

export const PRESET_LIST: PresetDefinition[] = [COUNTER_PRESET, CART_PRESET, FORM_PRESET];

export function clonePreset(key: PresetKey): PresetDefinition {
  return cloneGraph(PRESETS[key]);
}
