export const COMPACT_VIEW_CSS = `
[data-view-density="compact"], [data-view-density="compact"] * { box-sizing: border-box; }
[data-view-density="compact"] { display: flex; flex-direction: column; gap: 12px; width: 100%; line-height: 1.4; }
[data-view-density="compact"] :is(.gen-container, .card-box) { gap: 8px; min-width: 0; width: 100%; }
[data-view-density="compact"] .layout-col { display: flex; flex-direction: column; }
[data-view-density="compact"] .layout-row { display: flex; flex-wrap: wrap; align-items: flex-end; }
[data-view-density="compact"] .layout-grid {
  display: grid; align-items: start;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 184px), 1fr));
}
[data-view-density="compact"] h1 { margin: 0; font-size: 26px; line-height: 1.25; font-weight: 600; color: inherit; }
[data-view-density="compact"] h2 { margin: 0; font-size: 15px; font-weight: 600; color: inherit; }
[data-view-density="compact"] :is(.gen-span, .txt-span, .gen-p, .txt-p) { color: #616161; margin: 0; font-size: 12px; }
[data-view-density="compact"] :is(.gen-field, .field-row) {
  display: flex; flex-direction: column; flex: 1 1 12rem; min-width: 0; gap: 4px;
  font-size: 12px; font-weight: 600;
}
[data-view-density="compact"] :is(.gen-field, .field-row):has(input[type="number"]) { flex: 0 0 6rem; }
[data-view-density="compact"] :is(.gen-field, .field-row) input {
  min-width: 0; width: 100%; min-height: 32px; padding: 4px 8px; outline: none;
  background: #fff; color: #242424; border: 1px solid #8a8886; border-bottom-color: #616161; border-radius: 4px;
  font-family: inherit; font-size: 14px; line-height: 1.4; font-weight: 400;
}
[data-view-density="compact"] :is(.gen-field, .field-row) input:focus {
  border-color: var(--lean-accent, #0f6cbd);
  box-shadow: inset 0 -1px var(--lean-accent, #0f6cbd);
}
[data-view-density="compact"] .gen-templated-control:not(button) { min-width: 0; text-align: left; }
[data-view-density="compact"] .gen-tpl-slot { width: 100%; }
[data-view-density="compact"] button.gen-templated-control {
  width: auto; min-height: 32px; flex: 0 0 auto; justify-content: center;
  font-family: inherit; font-size: 14px; line-height: 1.2; font-weight: 600;
  text-align: center; appearance: none; cursor: pointer;
}
[data-view-density="compact"] button.gen-templated-control:hover:enabled { filter: brightness(0.93); }
[data-view-density="compact"] button.gen-templated-control:disabled { opacity: 0.58; cursor: default; pointer-events: auto; }
[data-view-density="compact"] button:focus-visible {
  outline: 2px solid var(--lean-accent, #0f6cbd); outline-offset: 2px;
}
[data-view-density="compact"] :is(.gen-list, .data-list) { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
[data-view-density="compact"] :is(.gen-list, .data-list) > li {
  display: flex; align-items: center; gap: 8px; min-height: 32px; min-width: 0;
  border: 1px solid #e0e0e0; border-radius: 4px; padding: 4px 6px 4px 8px;
  background: #fff; color: #242424; font-size: 13px; text-align: left;
}
[data-view-density="compact"] :is(.gen-list, .data-list) > li:is(.gen-list-empty, .data-list-empty) {
  border: 0; padding: 0; background: transparent; color: #616161; min-height: 20px;
}
[data-view-density="compact"] ol:is(.gen-list, .data-list) { counter-reset: row; }
[data-view-density="compact"] ol:is(.gen-list, .data-list) > li:not(.gen-list-empty, .data-list-empty)::before {
  counter-increment: row; content: counter(row); flex: 0 0 auto; min-width: 1em;
  color: #616161; font-size: 12px; font-variant-numeric: tabular-nums;
}
[data-view-density="compact"] :is(.gen-list, .data-list) > li > span {
  flex: 1; min-width: 0; overflow-wrap: anywhere;
}
[data-view-density="compact"] :is(.gen-row-del, .row-del-btn) {
  flex: 0 0 24px; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 4px;
  color: #424242; background: transparent; cursor: pointer; font: inherit; font-size: 17px; line-height: 1;
}
[data-view-density="compact"] :is(.gen-row-del, .row-del-btn):hover { background: #f0f0f0; color: #a4262c; }
`;
