import { escapeHtml, escapeInlineScriptString, getAllModules, resolveModuleGraph, sanitizeIdent, type LeanUISolution } from '@leanui/core';
import { generateStandaloneHtml } from './html-generator.js';

/** Emit a Lean 4 Lake root module importing every project & module in the Solution. */
export function generateSolutionLeanIndex(solution: LeanUISolution): string {
  const lines: string[] = [
    `/-!`,
    `  # ${solution.name} — Multi-Project LeanUI Solution Index`,
    `  Projects: ${solution.projects.length} | Workflows: ${solution.workflows.length}`,
    `-/`,
    ``
  ];
  for (const proj of solution.projects) {
    const ns = sanitizeIdent(proj.namespace || proj.name, 'Project');
    lines.push(`-- Project: ${proj.name} (${proj.modules.length} modules)`);
    for (const mod of proj.modules) {
      lines.push(`import ${ns}.${sanitizeIdent(mod.name, 'Module')}`);
    }
    lines.push(``);
  }
  return lines.join('\n');
}

/** Emit a Lakefile (`lakefile.lean`) configuring every Project in the Solution as a Lean 4 library target. */
export function generateSolutionLakefile(solution: LeanUISolution): string {
  const pkgName = sanitizeIdent(solution.name, 'LeanUISolution').toLowerCase();
  const lines: string[] = [
    `import Lake`,
    `open Lake DSL`,
    ``,
    `package «${pkgName}» where`,
    `  version := v!"${solution.version || '0.1.0'}"`,
    ``
  ];
  for (const proj of solution.projects) {
    const libName = sanitizeIdent(proj.namespace || proj.name, 'Project');
    lines.push(`lean_lib «${libName}» where`);
    lines.push(`  -- ${proj.description} (${proj.modules.length} modules)`);
    lines.push(``);
  }
  return lines.join('\n');
}

/**
 * Export an entire connected multi-screen Solution as a single self-contained, zero-dependency
 * interactive HTML Prototype with screen navigation, Back/Forward history, route transitions,
 * and Desktop/Tablet/Mobile device viewport framing.
 */
export function generatePrototypeHtml(solution: LeanUISolution, startModuleId?: string): string {
  const allMods = getAllModules(solution);
  const screens = allMods.map(({ project, module }) => {
    const outgoing = solution.workflows
      .filter((w) => w.fromModuleId === module.id && w.toModuleId !== module.id)
      .map((w) => ({
        toModuleId: w.toModuleId,
        kind: w.kind,
        label: w.label || w.kind
      }));
    return {
      id: module.id,
      name: module.name,
      project: project.name,
      color: project.color,
      kind: module.kind,
      outgoing,
      html: generateStandaloneHtml(resolveModuleGraph(solution, module.id, module.graph))
    };
  });
  const initialId =
    (startModuleId && screens.some((s) => s.id === startModuleId) ? startModuleId : null) ||
    (solution.activeModuleId && screens.some((s) => s.id === solution.activeModuleId) ? solution.activeModuleId : null) ||
    screens[0]?.id ||
    '';
  const payloadJson = escapeInlineScriptString(JSON.stringify({ initialId, screens }));

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(solution.name)} — Connected LeanUI Prototype</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; height: 100dvh; display: flex; flex-direction: column; overflow: hidden; }
  header { height: 46px; padding: 0 14px; background: #111827; border-bottom: 1px solid #1f2937; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-shrink: 0; }
  .brand { font-weight: 700; font-size: 13px; display: flex; align-items: center; gap: 8px; }
  .pill { font-size: 11px; padding: 3px 9px; border-radius: 6px; border: 1px solid #334155; background: #1e293b; color: #e2e8f0; cursor: pointer; }
  .pill:hover { background: #334155; }
  .pill.active { background: #2563eb; border-color: #3b82f6; color: #fff; }
  .pill:disabled { opacity: 0.4; cursor: default; }
  .shell { flex: 1; min-height: 0; display: flex; }
  aside { width: 220px; background: #111827; border-right: 1px solid #1f2937; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 4px; flex-shrink: 0; }
  .nav-item { display: flex; align-items: center; gap: 8px; padding: 7px 9px; border-radius: 7px; border: 1px solid transparent; background: transparent; color: #cbd5e1; text-align: left; font-size: 12px; cursor: pointer; width: 100%; }
  .nav-item:hover { background: #1e293b; }
  .nav-item.active { background: rgba(37,99,235,0.2); border-color: #3b82f6; color: #fff; font-weight: 600; }
  .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  main { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; padding: 14px; gap: 10px; overflow: auto; }
  .frame-wrap { width: 100%; max-width: 1120px; flex: 1; min-height: 460px; background: #fff; border-radius: 10px; overflow: hidden; box-shadow: 0 12px 32px rgba(0,0,0,0.4); transition: max-width 0.2s ease, opacity 0.18s ease, transform 0.18s ease; display: flex; flex-direction: column; }
  .frame-wrap.vp-tablet { max-width: 768px; }
  .frame-wrap.vp-mobile { max-width: 390px; }
  .frame-wrap.anim-fade { opacity: 0.25; }
  .frame-wrap.anim-slide { transform: translateX(18px); opacity: 0.3; }
  iframe { width: 100%; flex: 1; border: 0; background: #fff; }
  .routes { width: 100%; max-width: 1120px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .route-btn { font-size: 11.5px; padding: 5px 10px; border-radius: 7px; border: 1px solid #334155; background: #1e293b; color: #93c5fd; cursor: pointer; }
  .route-btn:hover { background: #2563eb; color: #fff; }
</style>
</head>
<body>
  <header>
    <div class="brand">
      <span>▶ ${escapeHtml(solution.name)}</span>
      <button type="button" class="pill" id="btnBack" disabled>← Back</button>
      <button type="button" class="pill" id="btnFwd" disabled>→</button>
      <span id="curTitle" style="font-weight:500;color:#94a3b8;font-size:12px"></span>
    </div>
    <div style="display:flex;gap:5px">
      <button type="button" class="pill active" data-vp="desktop">Desktop</button>
      <button type="button" class="pill" data-vp="tablet">Tablet</button>
      <button type="button" class="pill" data-vp="mobile">Mobile</button>
    </div>
  </header>
  <div class="shell">
    <aside id="navRail"></aside>
    <main>
      <div class="frame-wrap" id="frameWrap"><iframe id="screenFrame" title="LeanUI Prototype Screen"></iframe></div>
      <div class="routes" id="routeBar"></div>
    </main>
  </div>
<script>
const PROTO = ${payloadJson};
const byId = new Map(PROTO.screens.map((s) => [s.id, s]));
let hist = PROTO.initialId ? [PROTO.initialId] : [];
let histIdx = 0;

function render(transition) {
  const curId = hist[histIdx];
  const screen = byId.get(curId) || PROTO.screens[0];
  if (!screen) return;
  document.getElementById('curTitle').textContent = screen.project + ' / ' + screen.name;
  document.getElementById('btnBack').disabled = histIdx <= 0;
  document.getElementById('btnFwd').disabled = histIdx >= hist.length - 1;

  const rail = document.getElementById('navRail');
  rail.innerHTML = PROTO.screens.map((s) =>
    '<button type="button" class="nav-item' + (s.id === screen.id ? ' active' : '') + '" data-go="' + s.id + '">' +
      '<span class="dot" style="background:' + s.color + '"></span>' +
      '<span>' + s.name + '</span>' +
    '</button>'
  ).join('');
  rail.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => navigateTo(b.dataset.go, 'fade')));

  const fw = document.getElementById('frameWrap');
  if (transition === 'slide') { fw.classList.add('anim-slide'); setTimeout(() => fw.classList.remove('anim-slide'), 140); }
  else if (transition === 'fade') { fw.classList.add('anim-fade'); setTimeout(() => fw.classList.remove('anim-fade'), 140); }
  document.getElementById('screenFrame').srcdoc = screen.html;

  const rb = document.getElementById('routeBar');
  rb.innerHTML = screen.outgoing.length
    ? '<span style="font-size:11px;color:#94a3b8">Routes:</span>' + screen.outgoing.map((r) => {
        const dst = byId.get(r.toModuleId);
        return '<button type="button" class="route-btn" data-go="' + r.toModuleId + '">' + r.label + ' → ' + (dst ? dst.name : r.toModuleId) + '</button>';
      }).join('')
    : '';
  rb.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => navigateTo(b.dataset.go, 'slide')));
}

function navigateTo(id, transition) {
  if (!byId.has(id) || hist[histIdx] === id) return;
  hist = hist.slice(0, histIdx + 1);
  hist.push(id);
  histIdx = hist.length - 1;
  render(transition || 'fade');
}

document.getElementById('btnBack').addEventListener('click', () => { if (histIdx > 0) { histIdx--; render('fade'); } });
document.getElementById('btnFwd').addEventListener('click', () => { if (histIdx < hist.length - 1) { histIdx++; render('fade'); } });
document.querySelectorAll('[data-vp]').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('[data-vp]').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    const fw = document.getElementById('frameWrap');
    fw.classList.remove('vp-tablet', 'vp-mobile');
    if (b.dataset.vp === 'tablet') fw.classList.add('vp-tablet');
    if (b.dataset.vp === 'mobile') fw.classList.add('vp-mobile');
  });
});
render();
</script>
</body>
</html>`;
}
