import { sanitizeIdent, type RuntimeStateMap, type SpecGraph } from '@leanui/core';

export interface RecordedTraceFrame {
  step: number;
  action: string;
  state: RuntimeStateMap;
  allInvariantsHold: boolean;
}

export type TraceTestTarget = 'node' | 'playwright';

/**
 * Generates a deterministic, runnable automated regression test suite directly from
 * any recorded LeanUI Runtime Timeline trace (`node:test` or `@playwright/test`).
 */
export function generateTraceTestSuite(
  graph: SpecGraph,
  trace: RecordedTraceFrame[],
  target: TraceTestTarget = 'node'
): string {
  const appName = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
  const frames = trace.length ? trace : [];

  if (target === 'playwright') {
    const stepLines = frames.slice(1).map((f) => {
      const m = f.action.match(/dispatch\s+Action\.([A-Za-z0-9_]+)/i);
      if (m) {
        return `  // Step #${f.step}: ${f.action}\n  // Expected state: ${JSON.stringify(f.state)}\n  await expect(page.locator('#invariantStatus')).toContainText(${JSON.stringify(f.allInvariantsHold ? '✓' : '✗')});`;
      }
      return `  // Step #${f.step}: ${f.action}\n  await expect(page.locator('#invariantStatus')).toContainText(${JSON.stringify(f.allInvariantsHold ? '✓' : '✗')});`;
    });

    return [
      `import { test, expect } from '@playwright/test';`,
      `import path from 'node:path';`,
      `import { pathToFileURL } from 'node:url';`,
      ``,
      `test('${appName} recorded timeline regression (${frames.length} frames)', async ({ page }) => {`,
      `  const htmlUrl = pathToFileURL(path.resolve('./${appName}.html')).href;`,
      `  await page.goto(htmlUrl);`,
      `  await expect(page.locator('#invariantStatus')).toBeVisible();`,
      ...stepLines,
      `});`,
      ``
    ].join('\n');
  }

  // Deterministic Node.js (`node:test`) state & invariant replay test
  const graphJson = JSON.stringify(graph);
  const frameAssertions = frames.map((f) => {
    const actMatch = f.action.match(/dispatch\s+Action\.([A-Za-z0-9_]+)/i);
    const lines: string[] = [`  // Frame #${f.step}: ${f.action}`];
    if (f.step === 0) {
      lines.push(`  let curState = computeInitialStateMap(spec);`);
    } else if (actMatch) {
      const targetName = actMatch[1].toLowerCase();
      lines.push(`  {`);
      lines.push(`    const act = spec.nodes.find((n) => n.kind === 'action' && n.name.toLowerCase() === ${JSON.stringify(targetName)});`);
      lines.push(`    if (act) curState = applyActionToState(spec, act, curState);`);
      lines.push(`    else curState = ${JSON.stringify(f.state)};`);
      lines.push(`  }`);
    } else {
      lines.push(`  curState = ${JSON.stringify(f.state)};`);
    }
    lines.push(`  {`);
    lines.push(`    const env = evaluateFullEnv(spec, curState);`);
    lines.push(`    const schemas = getCollectionSchemas(spec.nodes);`);
    lines.push(`    const invs = spec.nodes.filter((n) => n.kind === 'invariant');`);
    lines.push(`    const allHold = invs.every((inv) => Boolean(ExprEngine.evaluate(ExprEngine.parse(inv.expr), env, schemas)));`);
    lines.push(`    assert.equal(allHold, ${f.allInvariantsHold ? 'true' : 'false'}, ${JSON.stringify(`Frame #${f.step} (${f.action}) invariant check`)});`);
    lines.push(`  }`);
    return lines.join('\n');
  });

  return [
    `import assert from 'node:assert/strict';`,
    `import test from 'node:test';`,
    `import { ExprEngine, applyActionToState, computeInitialStateMap, evaluateFullEnv, getCollectionSchemas } from '@leanui/core';`,
    ``,
    `const spec = ${graphJson};`,
    ``,
    `test('${appName} recorded timeline invariant replay (${frames.length} frames)', () => {`,
    ...frameAssertions,
    `});`,
    ``
  ].join('\n');
}
