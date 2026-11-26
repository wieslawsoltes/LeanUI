import {
  COMPONENT_TEMPLATES,
  cloneGraph,
  type TemplateDefinition
} from '@leanui/core';

const BUILTIN_OVERRIDES_STORAGE_KEY = 'leanui_builtin_template_overrides_v1';
const CUSTOM_TEMPLATES_STORAGE_KEY = 'leanui_custom_templates_v1';

export interface EffectiveBuiltinTemplate extends TemplateDefinition {
  isCustomized: boolean;
}

function readJsonMap<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function loadBuiltinTemplateOverrides(): Record<string, TemplateDefinition> {
  const parsed = readJsonMap<Record<string, TemplateDefinition>>(BUILTIN_OVERRIDES_STORAGE_KEY, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

export function getOriginalBuiltinTemplate(id: string): TemplateDefinition | null {
  const found = COMPONENT_TEMPLATES.find((t) => t.id === id);
  return found ? cloneGraph(found) : null;
}

export function getEffectiveBuiltinTemplates(): EffectiveBuiltinTemplate[] {
  const overrides = loadBuiltinTemplateOverrides();
  return COMPONENT_TEMPLATES.map((orig) => {
    const custom = overrides[orig.id];
    if (custom && Array.isArray(custom.nodes) && Array.isArray(custom.edges)) {
      return {
        ...cloneGraph(custom),
        id: orig.id,
        isCustomized: true
      };
    }
    return {
      ...cloneGraph(orig),
      isCustomized: false
    };
  });
}

export function saveBuiltinTemplateOverride(tpl: TemplateDefinition): void {
  const overrides = loadBuiltinTemplateOverrides();
  overrides[tpl.id] = cloneGraph(tpl);
  writeJson(BUILTIN_OVERRIDES_STORAGE_KEY, overrides);
}

export function resetBuiltinTemplateOverride(id: string): TemplateDefinition | null {
  const overrides = loadBuiltinTemplateOverrides();
  delete overrides[id];
  writeJson(BUILTIN_OVERRIDES_STORAGE_KEY, overrides);
  return getOriginalBuiltinTemplate(id);
}

export function loadCustomTemplates(): TemplateDefinition[] {
  const list = readJsonMap<TemplateDefinition[]>(CUSTOM_TEMPLATES_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveCustomTemplates(list: TemplateDefinition[]): void {
  writeJson(CUSTOM_TEMPLATES_STORAGE_KEY, list);
}

export function upsertCustomTemplate(tpl: TemplateDefinition): TemplateDefinition[] {
  const list = loadCustomTemplates();
  const idx = list.findIndex((t) => t.id === tpl.id);
  const copy = cloneGraph(tpl);
  if (idx >= 0) {
    list[idx] = copy;
  } else {
    list.unshift(copy);
  }
  saveCustomTemplates(list);
  return list;
}

export function deleteCustomTemplate(id: string): TemplateDefinition[] {
  const next = loadCustomTemplates().filter((t) => t.id !== id);
  saveCustomTemplates(next);
  return next;
}
