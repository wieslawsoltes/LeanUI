/**
 * Lightweight zero-dependency event bus for signalling that any IDE layout,
 * split pane, dock zone, editor UI, proof workbench, or preference state changed
 * and should be auto-saved by `StudioIdeStateManager`.
 */
export const IDE_STATE_DIRTY_EVENT = 'leanui:ide-state-dirty';

export function notifyIdeStateDirty(reason = 'ui'): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(IDE_STATE_DIRTY_EVENT, { detail: { reason } }));
}
