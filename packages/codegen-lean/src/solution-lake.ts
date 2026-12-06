import { sanitizeIdent, type LeanUISolution } from '@leanui/core';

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
  const safeVer = String(solution.version || '0.1.0').replace(/["\\\r\n]/g, '');
  const lines: string[] = [
    `import Lake`,
    `open Lake DSL`,
    ``,
    `package «${pkgName}» where`,
    `  version := v!"${safeVer}"`,
    ``
  ];
  for (const proj of solution.projects) {
    const libName = sanitizeIdent(proj.namespace || proj.name, 'Project');
    const desc = String(proj.description || proj.name || libName).replace(/\r?\n/g, ' ');
    lines.push(`lean_lib «${libName}» where`);
    lines.push(`  -- ${desc} (${proj.modules.length} modules)`);
    lines.push(``);
  }
  return lines.join('\n');
}
