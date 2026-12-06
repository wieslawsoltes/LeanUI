import {
  getAllModules,
  resolveModuleGraph,
  sanitizeIdent,
  toPascalCase,
  type LeanUISolution,
  type SpecGraph
} from '@leanui/core';
import { generateLeanSpec } from '@leanui/codegen-lean';
import { buildZipArchive } from '@leanui/codegen-common';
import { generateReactTsx } from './react-generator.js';

export interface ReactProjectOptions {
  packageName?: string;
  includeLeanSpec?: boolean;
}

const REACT_APP_BASE_CSS = `:root {
  color-scheme: light;
  --font-sans: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

* {
  box-sizing: border-box;
}

html, body, #root {
  margin: 0;
  padding: 0;
  min-height: 100vh;
  font-family: var(--font-sans);
  background: #f1f5f9;
  color: #0f172a;
}

.leanui-shell {
  max-width: 1120px;
  margin: 0 auto;
  padding: 28px 20px 44px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.leanui-shell-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 14px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
}

.leanui-shell-brand {
  font-weight: 800;
  font-size: 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.leanui-shell-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.leanui-shell-tab {
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.leanui-shell-tab.active {
  background: #18181b;
  border-color: #18181b;
  color: #ffffff;
}

.leanui-app,
.app-root {
  max-width: 960px;
  margin: 0 auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.card-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.05);
}

.layout-col { display: flex; flex-direction: column; gap: 10px; }
.layout-row { display: flex; flex-direction: row; flex-wrap: wrap; gap: 10px; align-items: center; }
.btn { padding: 7px 14px; border-radius: 8px; border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; font-weight: 600; cursor: pointer; }
.btn-primary { background: #2563eb; border-color: #2563eb; color: #ffffff; }
.btn-secondary { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }
.btn-danger { background: #dc2626; border-color: #dc2626; color: #ffffff; }
.inv-bar { padding: 10px 14px; border-radius: 10px; font-size: 12.5px; font-weight: 600; border: 1px solid #a7f3d0; background: #ecfdf5; color: #065f46; }
.inv-bar.bad { border-color: #fecdd3; background: #fff1f2; color: #9f1239; }
.gen-nav-rail nav { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 6px; }
.gen-command-bar { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 14px; }
.gen-dock-layout, .gen-tab-view { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; }

.leanui-app {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.card, .gen-card {
  background: #ffffff;
  border: 1px solid #d4d4d8;
  border-radius: 10px;
  padding: 18px;
  box-shadow: 0 2px 10px rgba(9, 9, 11, 0.05);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.card-title {
  margin: 0;
  font-size: 18px;
  font-weight: 800;
}

.card-sub {
  margin: 0;
  font-size: 13px;
  color: #52525b;
}

.container-row {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.container-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 6px;
  border: 1px solid #d4d4d8;
  background: #f4f4f5;
  color: #09090b;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.14s ease, transform 0.08s ease;
}
.btn:hover:not(:disabled) { background: #e4e4e7; }
.btn:disabled { opacity: 0.45; cursor: not-allowed; }
.btn.primary { background: #18181b; border-color: #18181b; color: #ffffff; }
.btn.primary:hover:not(:disabled) { background: #27272a; }
.btn.danger { background: #b91c1c; border-color: #991b1b; color: #ffffff; }
.btn.danger:hover:not(:disabled) { background: #991b1b; }
.btn.secondary { background: #f4f4f5; border-color: #d4d4d8; color: #18181b; }

.badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  background: #f4f4f5;
  color: #18181b;
  border: 1px solid #d4d4d8;
  width: fit-content;
}

.field-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12.5px;
  font-weight: 600;
  color: #475569;
}

.field-row input, .field-row textarea, .field-row select {
  padding: 8px 11px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  font-size: 13px;
  font-family: inherit;
  background: #ffffff;
  color: #0f172a;
}

.toggle-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12.5px;
  color: #475569;
}
.progress-track {
  height: 9px;
  border-radius: 999px;
  background: #e4e4e7;
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  background: #18181b;
  transition: width 0.2s ease;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.data-table th, .data-table td {
  padding: 8px 10px;
  border-bottom: 1px solid #e2e8f0;
  text-align: left;
}
.data-table th {
  background: #f8fafc;
  font-weight: 700;
  color: #475569;
}

/* Navigation Rail, Command Bar, Docking & Tabbed Views */
.nav-rail {
  display: flex;
  gap: 12px;
  width: 100%;
}
.nav-rail.variant-bottom { flex-direction: column-reverse; }
.nav-rail-bar {
  width: var(--nav-w, 210px);
  flex-shrink: 0;
  padding: 10px;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.nav-rail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 6px;
  border-bottom: 1px solid #e2e8f0;
  font-weight: 800;
  font-size: 13px;
}
.nav-rail-items { display: flex; flex-direction: column; gap: 4px; }
.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #334155;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
}
.nav-item:hover { background: #f1f5f9; }
.nav-item.active { background: #eff6ff; border-color: #93c5fd; color: #1d4ed8; }
.nav-badge {
  margin-left: auto;
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  background: #dbeafe;
  color: #1d4ed8;
}
.nav-rail-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; }

.cmd-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
}
.cmd-bar.sticky { position: sticky; top: 8px; z-index: 10; }
.cmd-left { display: flex; align-items: baseline; gap: 8px; }
.cmd-sub { font-size: 12px; color: #64748b; }
.cmd-right { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.cmd-search {
  padding: 6px 10px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  font-size: 12.5px;
}
.cmd-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 10px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #0f172a;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.cmd-btn.primary { background: #18181b; border-color: #18181b; color: #ffffff; }
.cmd-btn.danger { background: #b91c1c; border-color: #991b1b; color: #ffffff; }
.cmd-btn kbd {
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 4px;
  background: rgba(15, 23, 42, 0.12);
}

.dock-layout {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  background: #e2e8f0;
}
.dock-mid { display: grid; gap: 8px; }
.dock-zone { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.dock-pane {
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  overflow: hidden;
}
.dock-pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  font-size: 12px;
  font-weight: 700;
}
.dock-pane-body { padding: 10px; display: flex; flex-direction: column; gap: 8px; }

.tab-view {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
}
.tab-view-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  border-bottom: 1px solid #e2e8f0;
  padding-bottom: 8px;
}
.tv-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: #475569;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.tv-tab:hover { background: #f4f4f5; color: #09090b; }
.tv-tab.active { background: #f4f4f5; color: #09090b; border-color: #a1a1aa; }
.tab-view.variant-pills .tv-tab.active { background: #18181b; color: #ffffff; border-color: #18181b; }
.tab-view.variant-cards .tv-tab { border-color: #e4e4e7; background: #f4f4f5; }
.tab-view.variant-cards .tv-tab.active { background: #ffffff; border-color: #18181b; color: #09090b; }
.tab-page { display: flex; flex-direction: column; gap: 10px; }
.tab-page.layout-row { flex-direction: row; flex-wrap: wrap; align-items: center; }
.tab-page.layout-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }

.proof-bar {
  margin-top: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  font-family: var(--font-mono);
  font-size: 12px;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
}
.proof-bar.violated {
  background: #fff1f2;
  border-color: #fecdd3;
  color: #9f1239;
}

@media (max-width: 720px) {
  .nav-rail:not(.variant-bottom) { flex-direction: column; }
  .nav-rail-bar { width: 100%; }
  .dock-mid { grid-template-columns: minmax(0, 1fr) !important; }
}
`;

function toSlug(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'leanui-react-app';
}

function buildPackageJson(pkgName: string, title: string): string {
  return JSON.stringify(
    {
      name: pkgName,
      version: '0.1.0',
      private: true,
      type: 'module',
      description: `${title} — Formally verified React + TypeScript application generated by LeanUI`,
      scripts: {
        dev: 'vite',
        build: 'tsc -b && vite build',
        typecheck: 'tsc --noEmit',
        preview: 'vite preview'
      },
      dependencies: {
        react: '^18.3.1',
        'react-dom': '^18.3.1'
      },
      devDependencies: {
        '@types/react': '^18.3.12',
        '@types/react-dom': '^18.3.1',
        '@vitejs/plugin-react': '^4.3.4',
        typescript: '^5.7.2',
        vite: '^6.2.0'
      }
    },
    null,
    2
  ) + '\n';
}

const TSCONFIG_JSON = `{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": false,
    "noUnusedParameters": false
  },
  "include": ["src"]
}
`;

const VITE_CONFIG_TS = `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()]
});
`;

function buildIndexHtml(title: string): string {
  const safe = title.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c] || c));
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safe} — LeanUI React</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;
}

const MAIN_TSX = `import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
`;

/**
 * Generate a complete, ready-to-run React + Vite + TypeScript project for a single SpecGraph.
 */
export function generateReactProject(graph: SpecGraph, options: ReactProjectOptions = {}): Record<string, string> {
  const appIdent = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
  const pkgName = options.packageName || toSlug(appIdent);
  const includeLean = options.includeLeanSpec !== false;

  const files: Record<string, string> = {
    'package.json': buildPackageJson(pkgName, graph.title || appIdent),
    'tsconfig.json': TSCONFIG_JSON,
    'vite.config.ts': VITE_CONFIG_TS,
    'index.html': buildIndexHtml(graph.title || appIdent),
    'src/main.tsx': MAIN_TSX,
    'src/index.css': REACT_APP_BASE_CSS,
    [`src/components/${appIdent}.tsx`]: generateReactTsx(graph),
    'src/App.tsx': `import React from 'react';
import { ${appIdent} } from './components/${appIdent}';

export default function App(): React.ReactElement {
  return (
    <main className="leanui-shell">
      <${appIdent} />
    </main>
  );
}
`,
    'README.md': `# ${graph.title || appIdent} (LeanUI React Export)

Complete, runnable React + TypeScript + Vite project generated from a formally verified LeanUI specification.

## Quick Start

\`\`\`bash
npm install
npm run dev
\`\`\`

## Typecheck & Production Build

\`\`\`bash
npm run typecheck
npm run build
\`\`\`
${includeLean ? `\n## Formal Lean 4 Specification\n\nThe machine-checked Lean 4 specification is included in \`specs/${appIdent}.lean\`.\n` : ''}`
  };

  if (includeLean) {
    files[`specs/${appIdent}.lean`] = generateLeanSpec(graph, { importLeanUI: false });
  }

  return files;
}

/**
 * Generate a complete multi-screen React + Vite + TypeScript project for an entire LeanUISolution.
 */
export function generateReactSolutionProject(
  solution: LeanUISolution,
  options: ReactProjectOptions = {}
): Record<string, string> {
  const slnIdent = sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution');
  const pkgName = options.packageName || toSlug(slnIdent);
  const includeLean = options.includeLeanSpec !== false;

  const allModules = getAllModules(solution)
    .map((entry) => entry.module)
    .filter((m) => m.kind === 'screen' || m.kind === 'component');
  const targetModules = allModules.length > 0 ? allModules : getAllModules(solution).map((e) => e.module).slice(0, 1);

  const files: Record<string, string> = {
    'package.json': buildPackageJson(pkgName, solution.name || slnIdent),
    'tsconfig.json': TSCONFIG_JSON,
    'vite.config.ts': VITE_CONFIG_TS,
    'index.html': buildIndexHtml(solution.name || slnIdent),
    'src/main.tsx': MAIN_TSX,
    'src/index.css': REACT_APP_BASE_CSS
  };

  const entries: Array<{ key: string; label: string; ident: string; fileBase: string }> = [];
  const usedNames = new Set<string>();

  for (const mod of targetModules) {
    const resolved = resolveModuleGraph(solution, mod.id) ?? mod.graph;
    let base = sanitizeIdent(resolved.title || mod.name || 'Screen', 'Screen');
    if (usedNames.has(base)) {
      let n = 2;
      while (usedNames.has(`${base}${n}`)) n++;
      base = `${base}${n}`;
    }
    usedNames.add(base);
    const compIdent = sanitizeIdent(resolved.title || 'GeneratedApp', 'GeneratedApp');
    const fileBase = toPascalCase(base);
    files[`src/components/${fileBase}.tsx`] = generateReactTsx(resolved);
    if (includeLean) {
      files[`specs/${fileBase}.lean`] = generateLeanSpec(resolved, { importLeanUI: false });
    }
    entries.push({ key: mod.id, label: mod.name, ident: compIdent, fileBase });
  }

  const imports = entries
    .map((e, idx) => `import { ${e.ident} as Screen_${idx} } from './components/${e.fileBase}';`)
    .join('\n');

  const routeDefs = entries
    .map((e, idx) => `  { id: ${JSON.stringify(e.key)}, label: ${JSON.stringify(e.label)}, Component: Screen_${idx} }`)
    .join(',\n');

  files['src/App.tsx'] = `import React, { useState } from 'react';
${imports}

const SCREENS = [
${routeDefs}
];

export default function App(): React.ReactElement {
  const [activeId, setActiveId] = useState<string>(SCREENS[0]?.id ?? '');
  const active = SCREENS.find((s) => s.id === activeId) ?? SCREENS[0];
  const ActiveComponent = active?.Component;

  return (
    <main className="leanui-shell">
      {SCREENS.length > 1 && (
        <nav className="leanui-shell-nav" aria-label="Solution Screens">
          <span className="leanui-shell-brand">λ ${solution.name || slnIdent}</span>
          <div className="leanui-shell-tabs">
            {SCREENS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={\`leanui-shell-tab \${s.id === active?.id ? 'active' : ''}\`}
                onClick={() => setActiveId(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </nav>
      )}
      {ActiveComponent ? <ActiveComponent /> : null}
    </main>
  );
}
`;

  files['README.md'] = `# ${solution.name || slnIdent} (LeanUI React Solution Export)

Multi-screen React + TypeScript + Vite application exported from LeanUI (${entries.length} screen(s)).

## Quick Start

\`\`\`bash
npm install
npm run dev
\`\`\`

## Typecheck & Build

\`\`\`bash
npm run typecheck
npm run build
\`\`\`
`;

  return files;
}

/**
 * Build a ready-to-download .zip archive (Uint8Array) of a full working React + Vite + TypeScript project.
 */
export function generateReactProjectZip(graph: SpecGraph, options: ReactProjectOptions = {}): Uint8Array {
  const files = generateReactProject(graph, options);
  const rootFolder = toSlug(options.packageName || sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp'));
  const prefixed: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) {
    prefixed[`${rootFolder}/${k}`] = v;
  }
  return buildZipArchive(prefixed);
}

/**
 * Build a ready-to-download .zip archive (Uint8Array) of a full multi-screen React Solution project.
 */
export function generateReactSolutionProjectZip(
  solution: LeanUISolution,
  options: ReactProjectOptions = {}
): Uint8Array {
  const files = generateReactSolutionProject(solution, options);
  const rootFolder = toSlug(options.packageName || sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution'));
  const prefixed: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) {
    prefixed[`${rootFolder}/${k}`] = v;
  }
  return buildZipArchive(prefixed);
}
