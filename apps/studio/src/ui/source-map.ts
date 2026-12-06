import { sanitizeIdent, toPascalCase, type GraphNode } from '@leanui/core';

export type CodeTarget =
  | 'lean'
  | 'html'
  | 'vanilla_js'
  | 'tsx'
  | 'vue'
  | 'angular'
  | 'svelte'
  | 'solid'
  | 'nextjs'
  | 'uno'
  | 'ferro'
  | 'osprey'
  | 'winui'
  | 'wpf'
  | 'winforms'
  | 'maui'
  | 'win32'
  | 'mfc'
  | 'vb6'
  | 'delphi'
  | 'swiftui'
  | 'ios_uikit'
  | 'appkit'
  | 'qt'
  | 'gtk'
  | 'x11_motif'
  | 'fltk'
  | 'tcltk'
  | 'ncurses'
  | 'ratatui'
  | 'bubbletea'
  | 'ftxui'
  | 'textual'
  | 'terminal_gui'
  | 'ink'
  | 'flutter'
  | 'react_native'
  | 'android_java'
  | 'android_kotlin'
  | 'windows_phone'
  | 'flash'
  | 'win32_asm'
  | 'cobol'
  | 'fortran'
  | (string & {});

export interface CodeLineBinding {
  nodeId: string;
  symbol: string;
  role: string;
}

export interface SourceMapIndex {
  nodeToLines: Map<string, Record<string, number[]>>;
  lineToNode: Record<string, Map<number, CodeLineBinding>>;
  theoremToLeanLine: Map<string, number>;
}

function addMapping(
  index: SourceMapIndex,
  target: CodeTarget,
  line: number,
  nodeId: string,
  symbol: string,
  role: string
): void {
  if (!index.lineToNode[target]) {
    index.lineToNode[target] = new Map();
  }
  if (!index.lineToNode[target].has(line)) {
    index.lineToNode[target].set(line, { nodeId, symbol, role });
  }
  let rec = index.nodeToLines.get(nodeId);
  if (!rec) {
    rec = { lean: [], html: [], tsx: [], uno: [], ferro: [] };
    index.nodeToLines.set(nodeId, rec);
  }
  if (!rec[target]) rec[target] = [];
  if (!rec[target].includes(line)) {
    rec[target].push(line);
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Fast O(lines) bidirectional source map linking every GraphNode & Proof Theorem
 * to its exact generated line numbers across Lean 4, Standalone HTML, and React TSX.
 */
export function buildSourceMapIndex(
  nodes: GraphNode[],
  leanCode: string,
  htmlCode: string,
  tsxCode: string,
  unoCode: string = '',
  ferroCode: string = ''
): SourceMapIndex {
  const index: SourceMapIndex = {
    nodeToLines: new Map(),
    lineToNode: { lean: new Map(), html: new Map(), tsx: new Map(), uno: new Map(), ferro: new Map() },
    theoremToLeanLine: new Map()
  };

  // Precompile token matchers per node for fast single-pass scan
  const leanMatchers: Array<{ node: GraphNode; re: RegExp; role: string }> = [];
  const htmlMatchers: Array<{ node: GraphNode; re: RegExp; role: string }> = [];
  const tsxMatchers: Array<{ node: GraphNode; re: RegExp; role: string }> = [];
  const unoMatchers: Array<{ node: GraphNode; re: RegExp; role: string }> = [];
  const ferroMatchers: Array<{ node: GraphNode; re: RegExp; role: string }> = [];

  for (const node of nodes) {
    if (node.kind === 'group' || node.kind === 'reroute') continue;
    const rawName = node.name || node.id;
    const ident = sanitizeIdent(rawName, rawName);
    const pascal = toPascalCase(rawName);
    const escId = escapeRegExp(node.id);
    const escIdent = escapeRegExp(ident);
    const escPascal = escapeRegExp(pascal);
    const escSnake = escapeRegExp(
      ident
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[^a-zA-Z0-9_]+/g, '_')
        .toLowerCase()
    );

    if (node.kind === 'state' || node.kind === 'collection' || node.kind === 'datasource') {
      leanMatchers.push({
        node,
        re: new RegExp(`\\b${escIdent}\\s*(:|:=)|"${escIdent}"|data_sources_valid`),
        role: node.kind === 'datasource' ? 'datasource' : 'state'
      });
      htmlMatchers.push({ node, re: new RegExp(`\\b${escIdent}\\b\\s*[:=]|state\\.${escIdent}\\b`), role: 'state' });
      tsxMatchers.push({ node, re: new RegExp(`\\b${escIdent}\\b\\s*[:=]|state\\.${escIdent}\\b`), role: 'state' });
      unoMatchers.push({ node, re: new RegExp(`\\b${escPascal}\\b|state\\.${escPascal}\\b`), role: 'state' });
      ferroMatchers.push({ node, re: new RegExp(`pub\\s+${escSnake}:|snap\\.${escSnake}\\b|state\\.${escSnake}\\b`), role: 'state' });
    } else if (node.kind === 'computed' || node.kind === 'predicate' || node.kind === 'data_query') {
      leanMatchers.push({
        node,
        re: new RegExp(`def\\s+ViewModel\\.${escIdent}\\b|def\\s+${escIdent}\\b|"${escIdent}"|data_queries_valid`),
        role: node.kind
      });
      htmlMatchers.push({ node, re: new RegExp(`\\b${escIdent}\\b\\s*=|const\\s+${escIdent}\\b|queryRows\\.${escIdent}\\b`), role: node.kind });
      tsxMatchers.push({ node, re: new RegExp(`const\\s+${escIdent}\\b|\\b${escIdent}\\s*=`), role: node.kind });
      unoMatchers.push({ node, re: new RegExp(`var\\s+${escPascal}\\b|computed\\.${escPascal}\\b`), role: node.kind });
      ferroMatchers.push({ node, re: new RegExp(`let\\s+${escSnake}\\s*=|computed\\.${escSnake}\\b`), role: node.kind });
    } else if (node.kind === 'action') {
      leanMatchers.push({ node, re: new RegExp(`\\|\\s*\\.?${escPascal}\\b`), role: 'action' });
      htmlMatchers.push({ node, re: new RegExp(`case\\s+['"]${escPascal}['"]|dispatch\\(['"]${escPascal}['"]`), role: 'action' });
      tsxMatchers.push({ node, re: new RegExp(`case\\s+['"]${escPascal}['"]|type:\\s*['"]${escPascal}['"]`), role: 'action' });
      unoMatchers.push({ node, re: new RegExp(`\\b${escPascal}Action\\b`), role: 'action' });
      ferroMatchers.push({ node, re: new RegExp(`::${escPascal}\\b|^\\s*${escPascal},`), role: 'action' });
    } else if (node.kind === 'invariant') {
      leanMatchers.push({ node, re: new RegExp(`def\\s+Invariant\\b|${escIdent}`), role: 'invariant' });
      htmlMatchers.push({ node, re: new RegExp(`${escIdent}`), role: 'invariant' });
      tsxMatchers.push({ node, re: new RegExp(`${escIdent}`), role: 'invariant' });
      unoMatchers.push({ node, re: new RegExp(`"${escIdent}"`), role: 'invariant' });
      ferroMatchers.push({ node, re: new RegExp(`name:\\s*"${escIdent}"`), role: 'invariant' });
    } else if (node.kind === 'proof_rule') {
      const ruleName = `rule_${sanitizeIdent(node.name, 'userRule')}`;
      leanMatchers.push({ node, re: new RegExp(`theorem\\s+(reachable_)?${escapeRegExp(ruleName)}\\b`), role: 'proof_rule' });
    } else if (node.kind === 'lean_type') {
      leanMatchers.push({ node, re: new RegExp(`^(inductive|structure|class|abbrev)\\s+${escIdent}\\b`), role: 'lean_type' });
    } else if (node.kind === 'lean_def') {
      leanMatchers.push({ node, re: new RegExp(`^(partial\\s+|noncomputable\\s+)?(def|instance|opaque)\\s+${escIdent}\\b`), role: 'lean_def' });
      htmlMatchers.push({ node, re: new RegExp(`function\\s+${escIdent}\\b|\\b${escIdent}\\(`), role: 'lean_def' });
      tsxMatchers.push({ node, re: new RegExp(`function\\s+${escIdent}\\b|\\b${escIdent}\\(`), role: 'lean_def' });
    } else if (node.kind === 'lean_theorem') {
      leanMatchers.push({ node, re: new RegExp(`^(theorem|lemma|example|axiom)\\s+${escIdent}\\b`), role: 'lean_theorem' });
    } else if (node.kind === 'lean_tactic') {
      leanMatchers.push({ node, re: new RegExp(`^(macro|syntax|notation)\\b|${escIdent}`), role: 'lean_tactic' });
    } else if (node.kind === 'control_template' || node.kind === 'tpl_root' || node.kind === 'tpl_part' || node.kind === 'tpl_prop' || node.kind === 'tpl_resource' || node.kind === 'tpl_trigger') {
      const key =
        node.kind === 'control_template' || node.kind === 'tpl_root'
          ? escapeRegExp(node.templateName || ident)
          : node.kind === 'tpl_prop'
            ? escapeRegExp(node.propName || ident)
            : node.kind === 'tpl_resource'
              ? escapeRegExp(node.resourceKey || ident)
              : escapeRegExp(node.kind === 'tpl_part' ? node.partKind : node.triggerState);
      leanMatchers.push({ node, re: new RegExp(`"${key}"|controlTemplates|control_templates_valid`), role: node.kind });
      htmlMatchers.push({ node, re: new RegExp(`${key}`), role: node.kind });
      tsxMatchers.push({ node, re: new RegExp(`${key}`), role: node.kind });
    } else if (node.kind === 'style') {
      const tok = escapeRegExp(node.tokenName || ident);
      leanMatchers.push({ node, re: new RegExp(`"${tok}"|styleSheet|styles_wcag_aa`), role: 'style' });
      htmlMatchers.push({ node, re: new RegExp(`${tok}`), role: 'style' });
      tsxMatchers.push({ node, re: new RegExp(`${tok}`), role: 'style' });
    } else if (node.kind === 'resource') {
      leanMatchers.push({ node, re: new RegExp(`resourceBundle|resources_resolved|${escIdent}`), role: 'resource' });
      htmlMatchers.push({ node, re: new RegExp(`${escIdent}`), role: 'resource' });
      tsxMatchers.push({ node, re: new RegExp(`${escIdent}`), role: 'resource' });
    } else {
      // View / SubProgram / ModuleRef / Portal nodes
      const labelEsc = 'label' in node && node.label ? escapeRegExp(node.label) : '';
      const staticEsc = 'staticText' in node && node.staticText ? escapeRegExp(node.staticText) : '';
      const viewParts = [`"${escId}"`, `id="${escId}"`, `el_${escId}`, `\\b${escIdent}\\b`];
      if (labelEsc && labelEsc.length >= 3) viewParts.push(`"${labelEsc}"`, `>${labelEsc}<`);
      if (staticEsc && staticEsc.length >= 3) viewParts.push(`"${staticEsc}"`, `>${staticEsc}<`);
      const combined = new RegExp(viewParts.join('|'));
      leanMatchers.push({ node, re: combined, role: 'view' });
      htmlMatchers.push({ node, re: combined, role: 'view' });
      tsxMatchers.push({ node, re: combined, role: 'view' });
    }
  }

  // 1. Scan Lean 4 lines (+ theorems)
  const leanLines = leanCode.split('\n');
  for (let i = 0; i < leanLines.length; i++) {
    const ln = i + 1;
    const text = leanLines[i];
    const thmMatch = text.match(/^\s*(?:theorem|lemma|axiom)\s+([A-Za-z0-9_.]+)/);
    if (thmMatch) {
      index.theoremToLeanLine.set(thmMatch[1], ln);
    }
    const defMatch = text.match(/^\s*def\s+(uiSpec|Invariant|initState|update|rootView)\b/);
    if (defMatch) {
      index.theoremToLeanLine.set(defMatch[1], ln);
    }
    if (text.includes('reachable_preserves_inv')) {
      if (!index.theoremToLeanLine.has('uiSpec.reachable_preserves_inv')) {
        index.theoremToLeanLine.set('uiSpec.reachable_preserves_inv', ln);
      }
    }
    for (const m of leanMatchers) {
      if (m.re.test(text)) {
        addMapping(index, 'lean', ln, m.node.id, m.node.name, m.role);
      }
    }
  }

  // 2. Scan HTML lines
  const htmlLines = htmlCode.split('\n');
  for (let i = 0; i < htmlLines.length; i++) {
    const ln = i + 1;
    const text = htmlLines[i];
    for (const m of htmlMatchers) {
      if (m.re.test(text)) {
        addMapping(index, 'html', ln, m.node.id, m.node.name, m.role);
      }
    }
  }

  // 3. Scan React TSX lines
  const tsxLines = tsxCode.split('\n');
  for (let i = 0; i < tsxLines.length; i++) {
    const ln = i + 1;
    const text = tsxLines[i];
    for (const m of tsxMatchers) {
      if (m.re.test(text)) {
        addMapping(index, 'tsx', ln, m.node.id, m.node.name, m.role);
      }
    }
  }

  // 4. Scan Uno Platform 7 Reactor C# lines
  if (unoCode) {
    const unoLines = unoCode.split('\n');
    for (let i = 0; i < unoLines.length; i++) {
      const ln = i + 1;
      const text = unoLines[i];
      for (const m of unoMatchers) {
        if (m.re.test(text)) {
          addMapping(index, 'uno', ln, m.node.id, m.node.name, m.role);
        }
      }
    }
  }

  // 5. Scan FerroUI Rust lines
  if (ferroCode) {
    const ferroLines = ferroCode.split('\n');
    for (let i = 0; i < ferroLines.length; i++) {
      const ln = i + 1;
      const text = ferroLines[i];
      for (const m of ferroMatchers) {
        if (m.re.test(text)) {
          addMapping(index, 'ferro', ln, m.node.id, m.node.name, m.role);
        }
      }
    }
  }

  return index;
}

export function indexExtraTargetLines(
  index: SourceMapIndex | null,
  target: CodeTarget,
  nodes: GraphNode[],
  code: string
): void {
  if (!index || !code) return;
  index.lineToNode[target] = new Map();
  const matchers: Array<{ node: GraphNode; re: RegExp; role: string }> = [];
  for (const node of nodes) {
    if (node.kind === 'group' || node.kind === 'reroute') continue;
    const rawName = node.name || node.id;
    const ident = sanitizeIdent(rawName, rawName);
    const pascal = toPascalCase(rawName);
    const snake = ident
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[^a-zA-Z0-9_]+/g, '_')
      .toLowerCase();
    const parts = [escapeRegExp(ident), escapeRegExp(pascal), escapeRegExp(snake)];
    if ('label' in node && typeof node.label === 'string' && node.label.length >= 3) {
      parts.push(escapeRegExp(node.label));
    }
    const uniqueParts = Array.from(new Set(parts.filter((p) => p.length >= 2)));
    if (uniqueParts.length) {
      matchers.push({ node, re: new RegExp(`\\b(?:${uniqueParts.join('|')})\\b`, 'i'), role: node.kind });
    }
  }
  const lines = code.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i];
    for (const m of matchers) {
      if (m.re.test(text)) {
        addMapping(index, target, i + 1, m.node.id, m.node.name, m.role);
        break;
      }
    }
  }
}

export function getPrimaryLineForNode(
  index: SourceMapIndex | null,
  target: CodeTarget,
  nodeId: string
): number | null {
  if (!index) return null;
  const rec = index.nodeToLines.get(nodeId);
  return rec && rec[target] && rec[target].length > 0 ? rec[target][0] : null;
}

export function getLeanLineForTheorem(index: SourceMapIndex | null, theoremName: string): number | null {
  if (!index) return null;
  if (index.theoremToLeanLine.has(theoremName)) {
    return index.theoremToLeanLine.get(theoremName) ?? null;
  }
  // Fallback partial match (e.g. uiSpec.reachable_preserves_inv -> uiSpec)
  for (const [key, ln] of index.theoremToLeanLine.entries()) {
    if (key.endsWith(theoremName) || theoremName.endsWith(key)) return ln;
  }
  return null;
}
