import { ExprEngine, type ExprAst } from '../expr/index.js';
import type { LogicGraph, LogicGraphEdge, LogicGraphNode, LogicNodeKind } from '../types.js';
import { uid } from '../utils.js';

export interface LogicPortDef {
  id: string;
  label: string;
  color: string;
}

export interface LogicNodeSpec {
  title: string;
  category: 'source' | 'math' | 'string' | 'compare' | 'logic' | 'collection' | 'tactic' | 'sink';
  inputs: LogicPortDef[];
  outputs: LogicPortDef[];
}

export function getLogicNodeSpec(node: Pick<LogicGraphNode, 'kind' | 'extraArgs' | 'refName'>): LogicNodeSpec {
  switch (node.kind) {
    case 'ref':
      return { title: 'Ref', category: 'source', inputs: [], outputs: [{ id: 'out', label: 'val', color: '#3b82f6' }] };
    case 'literal':
      return { title: 'Literal', category: 'source', inputs: [], outputs: [{ id: 'out', label: 'val', color: '#38bdf8' }] };
    case 'leanCall': {
      const argCount = Math.max(1, node.extraArgs ?? 2);
      const inputs: LogicPortDef[] = [];
      for (let i = 0; i < argCount; i++) {
        inputs.push({ id: `arg${i}`, label: `arg${i + 1}`, color: '#6366f1' });
      }
      return {
        title: `λ ${node.refName || 'leanDef'}`,
        category: 'source',
        inputs,
        outputs: [{ id: 'out', label: 'result', color: '#6366f1' }]
      };
    }
    case 'add':
      return {
        title: 'Add (+)',
        category: 'math',
        inputs: [
          { id: 'a', label: 'a', color: '#3b82f6' },
          { id: 'b', label: 'b', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'a + b', color: '#8b5cf6' }]
      };
    case 'sub':
      return {
        title: 'Sub (−)',
        category: 'math',
        inputs: [
          { id: 'a', label: 'a', color: '#3b82f6' },
          { id: 'b', label: 'b', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'a - b', color: '#8b5cf6' }]
      };
    case 'mul':
      return {
        title: 'Mul (×)',
        category: 'math',
        inputs: [
          { id: 'a', label: 'a', color: '#3b82f6' },
          { id: 'b', label: 'b', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'a * b', color: '#8b5cf6' }]
      };
    case 'div':
      return {
        title: 'Div (/)',
        category: 'math',
        inputs: [
          { id: 'a', label: 'a', color: '#3b82f6' },
          { id: 'b', label: 'b', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'a / b', color: '#8b5cf6' }]
      };
    case 'mod':
      return {
        title: 'Mod (%)',
        category: 'math',
        inputs: [
          { id: 'a', label: 'a', color: '#3b82f6' },
          { id: 'b', label: 'b', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'a % b', color: '#8b5cf6' }]
      };
    case 'pow':
      return {
        title: 'Pow (^)',
        category: 'math',
        inputs: [
          { id: 'a', label: 'base', color: '#3b82f6' },
          { id: 'b', label: 'exp', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'a ^ b', color: '#8b5cf6' }]
      };
    case 'gcd':
      return {
        title: 'GCD',
        category: 'math',
        inputs: [
          { id: 'a', label: 'a', color: '#3b82f6' },
          { id: 'b', label: 'b', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'gcd', color: '#8b5cf6' }]
      };
    case 'isEven':
      return {
        title: 'Is Even',
        category: 'math',
        inputs: [{ id: 'a', label: 'n', color: '#3b82f6' }],
        outputs: [{ id: 'out', label: 'Bool', color: '#ec4899' }]
      };
    case 'between':
      return {
        title: 'Between [lo, hi]',
        category: 'compare',
        inputs: [
          { id: 'v', label: 'val', color: '#3b82f6' },
          { id: 'lo', label: 'lo', color: '#3b82f6' },
          { id: 'hi', label: 'hi', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'Bool', color: '#ec4899' }]
      };
    case 'concat':
      return {
        title: 'Concat (++)',
        category: 'string',
        inputs: [
          { id: 'a', label: 'left', color: '#38bdf8' },
          { id: 'b', label: 'right', color: '#38bdf8' }
        ],
        outputs: [{ id: 'out', label: 'str', color: '#38bdf8' }]
      };
    case 'strContains':
    case 'strStartsWith':
    case 'strEndsWith': {
      const titles: Record<string, string> = {
        strContains: 'Contains',
        strStartsWith: 'Starts With',
        strEndsWith: 'Ends With'
      };
      return {
        title: titles[node.kind],
        category: 'string',
        inputs: [
          { id: 'a', label: 'str', color: '#38bdf8' },
          { id: 'b', label: 'sub', color: '#38bdf8' }
        ],
        outputs: [{ id: 'out', label: 'Bool', color: '#ec4899' }]
      };
    }
    case 'strUpper':
    case 'strLower':
    case 'strTrim': {
      const titles: Record<string, string> = {
        strUpper: 'To Upper',
        strLower: 'To Lower',
        strTrim: 'Trim'
      };
      return {
        title: titles[node.kind],
        category: 'string',
        inputs: [{ id: 'a', label: 'str', color: '#38bdf8' }],
        outputs: [{ id: 'out', label: 'String', color: '#38bdf8' }]
      };
    }
    case 'strReplace':
      return {
        title: 'Replace',
        category: 'string',
        inputs: [
          { id: 'a', label: 'str', color: '#38bdf8' },
          { id: 'b', label: 'find', color: '#38bdf8' },
          { id: 'c', label: 'with', color: '#38bdf8' }
        ],
        outputs: [{ id: 'out', label: 'String', color: '#38bdf8' }]
      };
    case 'strSlice':
      return {
        title: 'Slice',
        category: 'string',
        inputs: [
          { id: 'a', label: 'str', color: '#38bdf8' },
          { id: 'b', label: 'start', color: '#3b82f6' },
          { id: 'c', label: 'end', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'String', color: '#38bdf8' }]
      };
    case 'min':
      return {
        title: 'Min',
        category: 'math',
        inputs: [
          { id: 'a', label: 'a', color: '#3b82f6' },
          { id: 'b', label: 'b', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'min', color: '#8b5cf6' }]
      };
    case 'max':
      return {
        title: 'Max',
        category: 'math',
        inputs: [
          { id: 'a', label: 'a', color: '#3b82f6' },
          { id: 'b', label: 'b', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'max', color: '#8b5cf6' }]
      };
    case 'abs':
      return {
        title: 'Abs',
        category: 'math',
        inputs: [{ id: 'a', label: 'x', color: '#3b82f6' }],
        outputs: [{ id: 'out', label: '|x|', color: '#8b5cf6' }]
      };
    case 'clamp':
      return {
        title: 'Clamp',
        category: 'math',
        inputs: [
          { id: 'v', label: 'val', color: '#3b82f6' },
          { id: 'lo', label: 'min', color: '#3b82f6' },
          { id: 'hi', label: 'max', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'clamped', color: '#8b5cf6' }]
      };
    case 'eq':
    case 'ne':
    case 'lt':
    case 'le':
    case 'gt':
    case 'ge': {
      const labels: Record<string, string> = {
        eq: 'Equals (==)',
        ne: 'Not Equal (!=)',
        lt: 'Less (<)',
        le: 'Less/Eq (≤)',
        gt: 'Greater (>)',
        ge: 'Greater/Eq (≥)'
      };
      return {
        title: labels[node.kind],
        category: 'compare',
        inputs: [
          { id: 'a', label: 'a', color: '#3b82f6' },
          { id: 'b', label: 'b', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'Bool', color: '#ec4899' }]
      };
    }
    case 'and':
      return {
        title: 'AND (∧)',
        category: 'logic',
        inputs: [
          { id: 'a', label: 'p', color: '#ec4899' },
          { id: 'b', label: 'q', color: '#ec4899' }
        ],
        outputs: [{ id: 'out', label: 'p && q', color: '#ec4899' }]
      };
    case 'or':
      return {
        title: 'OR (∨)',
        category: 'logic',
        inputs: [
          { id: 'a', label: 'p', color: '#ec4899' },
          { id: 'b', label: 'q', color: '#ec4899' }
        ],
        outputs: [{ id: 'out', label: 'p || q', color: '#ec4899' }]
      };
    case 'not':
      return {
        title: 'NOT (¬)',
        category: 'logic',
        inputs: [{ id: 'a', label: 'p', color: '#ec4899' }],
        outputs: [{ id: 'out', label: '!p', color: '#ec4899' }]
      };
    case 'implies':
      return {
        title: 'Implies (→)',
        category: 'logic',
        inputs: [
          { id: 'a', label: 'p', color: '#ec4899' },
          { id: 'b', label: 'q', color: '#ec4899' }
        ],
        outputs: [{ id: 'out', label: 'p → q', color: '#ec4899' }]
      };
    case 'iff':
      return {
        title: 'Iff (↔)',
        category: 'logic',
        inputs: [
          { id: 'a', label: 'p', color: '#ec4899' },
          { id: 'b', label: 'q', color: '#ec4899' }
        ],
        outputs: [{ id: 'out', label: 'p ↔ q', color: '#ec4899' }]
      };
    case 'xor':
      return {
        title: 'XOR (⊕)',
        category: 'logic',
        inputs: [
          { id: 'a', label: 'p', color: '#ec4899' },
          { id: 'b', label: 'q', color: '#ec4899' }
        ],
        outputs: [{ id: 'out', label: 'p ⊕ q', color: '#ec4899' }]
      };
    case 'ite':
      return {
        title: 'If / Else',
        category: 'logic',
        inputs: [
          { id: 'cond', label: 'if', color: '#ec4899' },
          { id: 'then', label: 'then', color: '#38bdf8' },
          { id: 'else', label: 'else', color: '#38bdf8' }
        ],
        outputs: [{ id: 'out', label: 'result', color: '#8b5cf6' }]
      };
    case 'coalesce':
      return {
        title: 'Coalesce (??)',
        category: 'logic',
        inputs: [
          { id: 'a', label: 'value', color: '#38bdf8' },
          { id: 'b', label: 'fallback', color: '#38bdf8' }
        ],
        outputs: [{ id: 'out', label: 'a ?? b', color: '#8b5cf6' }]
      };
    case 'strLen':
      return {
        title: 'Length (.length)',
        category: 'collection',
        inputs: [{ id: 'a', label: 'str/list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'Nat', color: '#3b82f6' }]
      };
    case 'listLen':
      return {
        title: 'List Length',
        category: 'collection',
        inputs: [{ id: 'a', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'Nat', color: '#3b82f6' }]
      };
    case 'listCount':
      return {
        title: 'List Count',
        category: 'collection',
        inputs: [{ id: 'a', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'Nat', color: '#3b82f6' }]
      };
    case 'listSum':
      return {
        title: 'List Sum',
        category: 'collection',
        inputs: [{ id: 'a', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'Nat', color: '#3b82f6' }]
      };
    case 'listAvg':
      return {
        title: 'List Avg',
        category: 'collection',
        inputs: [{ id: 'a', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'Nat', color: '#3b82f6' }]
      };
    case 'listAny':
      return {
        title: 'List Any (∃)',
        category: 'collection',
        inputs: [{ id: 'a', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'Bool', color: '#ec4899' }]
      };
    case 'listAll':
      return {
        title: 'List All (∀)',
        category: 'collection',
        inputs: [{ id: 'a', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'Bool', color: '#ec4899' }]
      };
    case 'listMin':
      return {
        title: 'List Min',
        category: 'collection',
        inputs: [{ id: 'a', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'Nat', color: '#3b82f6' }]
      };
    case 'listMax':
      return {
        title: 'List Max',
        category: 'collection',
        inputs: [{ id: 'a', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'Nat', color: '#3b82f6' }]
      };
    case 'listRemoveAt':
      return {
        title: 'Remove At',
        category: 'collection',
        inputs: [
          { id: 'list', label: 'list', color: '#0ea5e9' },
          { id: 'idx', label: 'index', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'List', color: '#0ea5e9' }]
      };
    case 'listTake':
      return {
        title: 'List Take',
        category: 'collection',
        inputs: [
          { id: 'list', label: 'list', color: '#0ea5e9' },
          { id: 'n', label: 'count', color: '#3b82f6' }
        ],
        outputs: [{ id: 'out', label: 'List', color: '#0ea5e9' }]
      };
    case 'listReverse':
      return {
        title: 'List Reverse',
        category: 'collection',
        inputs: [{ id: 'list', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'List', color: '#0ea5e9' }]
      };
    case 'listFilter':
      return {
        title: 'List Filter (λ)',
        category: 'collection',
        inputs: [{ id: 'a', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'List', color: '#0ea5e9' }]
      };
    case 'listMap':
      return {
        title: 'List Map (λ)',
        category: 'collection',
        inputs: [{ id: 'a', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'List', color: '#0ea5e9' }]
      };
    case 'matchExpr':
      return {
        title: 'Pattern Match',
        category: 'logic',
        inputs: [
          { id: 'val', label: 'match', color: '#3b82f6' },
          { id: 'pat1', label: 'case 1', color: '#64748b' },
          { id: 'res1', label: '⇒ 1', color: '#8b5cf6' },
          { id: 'pat2', label: 'case 2', color: '#64748b' },
          { id: 'res2', label: '⇒ 2', color: '#8b5cf6' },
          { id: 'fallback', label: '_ ⇒', color: '#f59e0b' }
        ],
        outputs: [{ id: 'out', label: 'result', color: '#8b5cf6' }]
      };
    case 'tactic_intro':
    case 'tactic_simp':
    case 'tactic_omega':
    case 'tactic_decide':
    case 'tactic_cases':
    case 'tactic_induction':
    case 'tactic_rw':
    case 'tactic_have':
    case 'tactic_apply':
    case 'tactic_exact':
    case 'tactic_constructor':
    case 'tactic_rfl':
    case 'tactic_custom': {
      const tacticLabels: Record<string, string> = {
        tactic_intro: 'intro',
        tactic_simp: 'simp',
        tactic_omega: 'omega',
        tactic_decide: 'decide',
        tactic_cases: 'cases',
        tactic_induction: 'induction',
        tactic_rw: 'rw [...]',
        tactic_have: 'have h :',
        tactic_apply: 'apply',
        tactic_exact: 'exact',
        tactic_constructor: 'constructor',
        tactic_rfl: 'rfl',
        tactic_custom: 'tactic'
      };
      return {
        title: `⊢ ${tacticLabels[node.kind]}`,
        category: 'tactic',
        inputs: [{ id: 'prev', label: 'goal in', color: '#10b981' }],
        outputs: [{ id: 'next', label: 'goal out', color: '#10b981' }]
      };
    }
    case 'tactic_qed':
      return {
        title: '∎ QED',
        category: 'sink',
        inputs: [{ id: 'prev', label: 'proof', color: '#10b981' }],
        outputs: []
      };
    case 'listPush': {
      const argCount = Math.max(1, node.extraArgs ?? 2);
      const inputs: LogicPortDef[] = [{ id: 'list', label: 'list', color: '#0ea5e9' }];
      for (let i = 0; i < argCount; i++) {
        inputs.push({ id: `arg${i}`, label: `field${i + 1}`, color: '#38bdf8' });
      }
      return {
        title: 'List Push',
        category: 'collection',
        inputs,
        outputs: [{ id: 'out', label: 'List', color: '#0ea5e9' }]
      };
    }
    case 'listPop':
      return {
        title: 'List Pop',
        category: 'collection',
        inputs: [{ id: 'list', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: 'List', color: '#0ea5e9' }]
      };
    case 'listClear':
      return {
        title: 'List Clear',
        category: 'collection',
        inputs: [{ id: 'list', label: 'list', color: '#0ea5e9' }],
        outputs: [{ id: 'out', label: '[]', color: '#0ea5e9' }]
      };
    case 'output':
      return {
        title: 'Return / Prop',
        category: 'sink',
        inputs: [{ id: 'in', label: 'result', color: '#10b981' }],
        outputs: []
      };
    case 'assign':
      return {
        title: 'Assign State',
        category: 'sink',
        inputs: [{ id: 'in', label: 'value', color: '#f59e0b' }],
        outputs: []
      };
  }
}

export function autoLayoutLogicGraph(graph: LogicGraph): void {
  const depthMap = new Map<string, number>();
  const incoming = new Map<string, LogicGraphEdge[]>();
  graph.edges.forEach((e) => {
    const list = incoming.get(e.toNode) ?? [];
    list.push(e);
    incoming.set(e.toNode, list);
  });

  const visiting = new Set<string>();
  function getDepth(id: string): number {
    if (depthMap.has(id)) return depthMap.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const ins = incoming.get(id) ?? [];
    const d = ins.length ? Math.max(...ins.map((e) => getDepth(e.fromNode) + 1)) : 0;
    visiting.delete(id);
    depthMap.set(id, d);
    return d;
  }

  graph.nodes.forEach((n) => getDepth(n.id));
  const cols = new Map<number, LogicGraphNode[]>();
  graph.nodes.forEach((n) => {
    const d = depthMap.get(n.id) ?? 0;
    const list = cols.get(d) ?? [];
    list.push(n);
    cols.set(d, list);
  });

  [...cols.entries()]
    .sort((a, b) => a[0] - b[0])
    .forEach(([colIdx, list]) => {
      list.forEach((n, rowIdx) => {
        n.x = 36 + colIdx * 235;
        n.y = 36 + rowIdx * 118;
      });
    });
}

export function exprToLogicGraph(exprStr: string, mode: 'expr' | 'action'): LogicGraph {
  const nodes: LogicGraphNode[] = [];
  const edges: LogicGraphEdge[] = [];

  function addEdge(fromNode: string, fromPort: string, toNode: string, toPort: string): void {
    edges.push({ id: uid('le'), fromNode, fromPort, toNode, toPort });
  }

  function buildAst(ast: ExprAst): string {
    switch (ast.kind) {
      case 'literal': {
        const id = uid('ln');
        const litType =
          ast.valueType === 'boolean'
            ? 'Bool'
            : ast.valueType === 'string'
              ? 'String'
              : (ast.value as number) < 0
                ? 'Int'
                : 'Nat';
        nodes.push({ id, kind: 'literal', x: 0, y: 0, literalType: litType, literalValue: String(ast.value) });
        return id;
      }
      case 'ident': {
        const id = uid('ln');
        nodes.push({ id, kind: 'ref', x: 0, y: 0, refName: ast.name });
        return id;
      }
      case 'unary': {
        if (ast.op === '!') {
          const id = uid('ln');
          nodes.push({ id, kind: 'not', x: 0, y: 0 });
          addEdge(buildAst(ast.arg), 'out', id, 'a');
          return id;
        }
        const zeroId = uid('ln');
        nodes.push({ id: zeroId, kind: 'literal', x: 0, y: 0, literalType: 'Int', literalValue: '0' });
        const id = uid('ln');
        nodes.push({ id, kind: 'sub', x: 0, y: 0 });
        addEdge(zeroId, 'out', id, 'a');
        addEdge(buildAst(ast.arg), 'out', id, 'b');
        return id;
      }
      case 'binary': {
        const opMap: Record<string, LogicNodeKind> = {
          '+': 'add',
          '-': 'sub',
          '*': 'mul',
          '/': 'div',
          '%': 'mod',
          '**': 'pow',
          '==': 'eq',
          '!=': 'ne',
          '<': 'lt',
          '<=': 'le',
          '>': 'gt',
          '>=': 'ge',
          '&&': 'and',
          '||': 'or',
          '=>': 'implies',
          '??': 'coalesce'
        };
        const kind = opMap[ast.op] ?? 'add';
        const id = uid('ln');
        nodes.push({ id, kind, x: 0, y: 0 });
        addEdge(buildAst(ast.left), 'out', id, 'a');
        addEdge(buildAst(ast.right), 'out', id, 'b');
        return id;
      }
      case 'ternary': {
        const id = uid('ln');
        nodes.push({ id, kind: 'ite', x: 0, y: 0 });
        addEdge(buildAst(ast.test), 'out', id, 'cond');
        addEdge(buildAst(ast.consequent), 'out', id, 'then');
        addEdge(buildAst(ast.alternate), 'out', id, 'else');
        return id;
      }
      case 'member': {
        const id = uid('ln');
        nodes.push({ id, kind: 'strLen', x: 0, y: 0 });
        addEdge(buildAst(ast.object), 'out', id, 'a');
        return id;
      }
      case 'call': {
        if (
          ast.callee.kind === 'member' &&
          ['count', 'sum', 'avg', 'any', 'all', 'minOf', 'maxOf', 'filter', 'map'].includes(ast.callee.property)
        ) {
          const id = uid('ln');
          const fieldArg = ast.args[0];
          const fieldName = fieldArg?.kind === 'ident' ? fieldArg.name : 'done';
          const propToKind: Record<string, LogicNodeKind> = {
            count: 'listCount',
            sum: 'listSum',
            avg: 'listAvg',
            any: 'listAny',
            all: 'listAll',
            minOf: 'listMin',
            maxOf: 'listMax',
            filter: 'listFilter',
            map: 'listMap'
          };
          nodes.push({ id, kind: propToKind[ast.callee.property] ?? 'listCount', x: 0, y: 0, fieldName });
          addEdge(buildAst(ast.callee.object), 'out', id, 'a');
          return id;
        }
        let fnName = '';
        if (ast.callee.kind === 'ident') fnName = ast.callee.name;
        else if (ast.callee.kind === 'member' && ast.callee.object.kind === 'ident' && ast.callee.object.name === 'Math') {
          fnName = ast.callee.property;
        }
        const binaryFnMap: Record<string, LogicNodeKind> = {
          min: 'min',
          max: 'max',
          pow: 'pow',
          gcd: 'gcd',
          implies: 'implies',
          iff: 'iff',
          xor: 'xor',
          contains: 'strContains',
          startsWith: 'strStartsWith',
          endsWith: 'strEndsWith',
          strConcat: 'concat'
        };
        if (binaryFnMap[fnName]) {
          const id = uid('ln');
          nodes.push({ id, kind: binaryFnMap[fnName], x: 0, y: 0 });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'a');
          if (ast.args[1]) addEdge(buildAst(ast.args[1]), 'out', id, 'b');
          return id;
        }
        const unaryFnMap: Record<string, LogicNodeKind> = {
          abs: 'abs',
          isEven: 'isEven',
          toUpper: 'strUpper',
          toLower: 'strLower',
          trim: 'strTrim'
        };
        if (unaryFnMap[fnName]) {
          const id = uid('ln');
          nodes.push({ id, kind: unaryFnMap[fnName], x: 0, y: 0 });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'a');
          return id;
        }
        if (fnName === 'clamp' || fnName === 'between') {
          const id = uid('ln');
          nodes.push({ id, kind: fnName, x: 0, y: 0 });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'v');
          if (ast.args[1]) addEdge(buildAst(ast.args[1]), 'out', id, 'lo');
          if (ast.args[2]) addEdge(buildAst(ast.args[2]), 'out', id, 'hi');
          return id;
        }
        if (fnName === 'replace' || fnName === 'slice') {
          const id = uid('ln');
          nodes.push({ id, kind: fnName === 'replace' ? 'strReplace' : 'strSlice', x: 0, y: 0 });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'a');
          if (ast.args[1]) addEdge(buildAst(ast.args[1]), 'out', id, 'b');
          if (ast.args[2]) addEdge(buildAst(ast.args[2]), 'out', id, 'c');
          return id;
        }
        if (fnName === 'push') {
          const id = uid('ln');
          const fieldArgs = ast.args.slice(1);
          nodes.push({ id, kind: 'listPush', x: 0, y: 0, extraArgs: Math.max(1, fieldArgs.length) });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'list');
          fieldArgs.forEach((arg, idx) => addEdge(buildAst(arg), 'out', id, `arg${idx}`));
          return id;
        }
        if (fnName === 'pop' || fnName === 'clear' || fnName === 'reverse') {
          const id = uid('ln');
          const k: LogicNodeKind = fnName === 'pop' ? 'listPop' : fnName === 'clear' ? 'listClear' : 'listReverse';
          nodes.push({ id, kind: k, x: 0, y: 0 });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'list');
          return id;
        }
        if (fnName === 'removeAt' || fnName === 'take') {
          const id = uid('ln');
          nodes.push({ id, kind: fnName === 'removeAt' ? 'listRemoveAt' : 'listTake', x: 0, y: 0 });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'list');
          if (ast.args[1]) addEdge(buildAst(ast.args[1]), 'out', id, fnName === 'removeAt' ? 'idx' : 'n');
          return id;
        }
        if (fnName === 'match' && ast.args.length >= 4) {
          const id = uid('ln');
          nodes.push({ id, kind: 'matchExpr', x: 0, y: 0 });
          addEdge(buildAst(ast.args[0]), 'out', id, 'val');
          if (ast.args[1]) addEdge(buildAst(ast.args[1]), 'out', id, 'pat1');
          if (ast.args[2]) addEdge(buildAst(ast.args[2]), 'out', id, 'res1');
          if (ast.args.length >= 6) {
            addEdge(buildAst(ast.args[3]), 'out', id, 'pat2');
            addEdge(buildAst(ast.args[4]), 'out', id, 'res2');
            addEdge(buildAst(ast.args[ast.args.length - 1]), 'out', id, 'fallback');
          } else {
            addEdge(buildAst(ast.args[ast.args.length - 1]), 'out', id, 'fallback');
          }
          return id;
        }
        // User-defined Lean 4 `lean_def` call node!
        if (fnName) {
          const id = uid('ln');
          nodes.push({ id, kind: 'leanCall', x: 0, y: 0, refName: fnName, extraArgs: Math.max(1, ast.args.length) });
          ast.args.forEach((arg, idx) => addEdge(buildAst(arg), 'out', id, `arg${idx}`));
          return id;
        }
        const fallback = uid('ln');
        nodes.push({ id: fallback, kind: 'literal', x: 0, y: 0, literalType: 'Nat', literalValue: '0' });
        return fallback;
      }
    }
  }

  if (mode === 'action') {
    try {
      const assigns = ExprEngine.parseActionAssignments(exprStr);
      if (assigns.length === 0) {
        nodes.push({ id: uid('ln'), kind: 'assign', x: 280, y: 80, refName: '' });
      } else {
        assigns.forEach(({ field, ast }) => {
          const sinkId = uid('ln');
          nodes.push({ id: sinkId, kind: 'assign', x: 0, y: 0, refName: field });
          const rhsId = buildAst(ast);
          addEdge(rhsId, 'out', sinkId, 'in');
        });
      }
    } catch {
      nodes.push({ id: uid('ln'), kind: 'assign', x: 280, y: 80, refName: '' });
    }
  } else {
    const outId = uid('ln');
    nodes.push({ id: outId, kind: 'output', x: 0, y: 0 });
    try {
      const ast = ExprEngine.parse(exprStr || 'true');
      const rootId = buildAst(ast);
      addEdge(rootId, 'out', outId, 'in');
    } catch {
      const litId = uid('ln');
      nodes.push({ id: litId, kind: 'literal', x: 0, y: 0, literalType: 'Bool', literalValue: 'true' });
      addEdge(litId, 'out', outId, 'in');
    }
  }

  const graph: LogicGraph = { nodes, edges };
  autoLayoutLogicGraph(graph);
  return graph;
}

export function logicGraphToExpr(graph: LogicGraph, mode: 'expr' | 'action'): string {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const visiting = new Set<string>();

  function getInputExpr(nodeId: string, portId: string, fallback = '0'): string {
    const edge = graph.edges.find((e) => e.toNode === nodeId && e.toPort === portId);
    if (!edge) return fallback;
    return compileNode(edge.fromNode);
  }

  function compileNode(nodeId: string): string {
    if (visiting.has(nodeId)) return '0';
    const node = byId.get(nodeId);
    if (!node) return '0';
    visiting.add(nodeId);
    let out = '0';

    switch (node.kind) {
      case 'ref':
        out = node.refName?.trim() || '0';
        break;
      case 'literal': {
        const t = node.literalType ?? 'Nat';
        const raw = node.literalValue ?? '';
        if (t === 'String') out = JSON.stringify(raw);
        else if (t === 'Bool') out = raw === 'true' ? 'true' : 'false';
        else out = String(Math.trunc(Number(raw) || 0));
        break;
      }
      case 'add':
      case 'concat':
        out = `(${getInputExpr(node.id, 'a', '0')} + ${getInputExpr(node.id, 'b', '0')})`;
        break;
      case 'sub':
        out = `(${getInputExpr(node.id, 'a', '0')} - ${getInputExpr(node.id, 'b', '0')})`;
        break;
      case 'mul':
        out = `(${getInputExpr(node.id, 'a', '0')} * ${getInputExpr(node.id, 'b', '1')})`;
        break;
      case 'div':
        out = `(${getInputExpr(node.id, 'a', '0')} / ${getInputExpr(node.id, 'b', '1')})`;
        break;
      case 'mod':
        out = `(${getInputExpr(node.id, 'a', '0')} % ${getInputExpr(node.id, 'b', '1')})`;
        break;
      case 'min':
        out = `Math.min(${getInputExpr(node.id, 'a', '0')}, ${getInputExpr(node.id, 'b', '0')})`;
        break;
      case 'max':
        out = `Math.max(${getInputExpr(node.id, 'a', '0')}, ${getInputExpr(node.id, 'b', '0')})`;
        break;
      case 'abs':
        out = `Math.abs(${getInputExpr(node.id, 'a', '0')})`;
        break;
      case 'clamp':
        out = `clamp(${getInputExpr(node.id, 'v', '0')}, ${getInputExpr(node.id, 'lo', '0')}, ${getInputExpr(node.id, 'hi', '10')})`;
        break;
      case 'eq':
        out = `(${getInputExpr(node.id, 'a', '0')} == ${getInputExpr(node.id, 'b', '0')})`;
        break;
      case 'ne':
        out = `(${getInputExpr(node.id, 'a', '0')} != ${getInputExpr(node.id, 'b', '0')})`;
        break;
      case 'lt':
        out = `(${getInputExpr(node.id, 'a', '0')} < ${getInputExpr(node.id, 'b', '0')})`;
        break;
      case 'le':
        out = `(${getInputExpr(node.id, 'a', '0')} <= ${getInputExpr(node.id, 'b', '0')})`;
        break;
      case 'gt':
        out = `(${getInputExpr(node.id, 'a', '0')} > ${getInputExpr(node.id, 'b', '0')})`;
        break;
      case 'ge':
        out = `(${getInputExpr(node.id, 'a', '0')} >= ${getInputExpr(node.id, 'b', '0')})`;
        break;
      case 'and':
        out = `(${getInputExpr(node.id, 'a', 'true')} && ${getInputExpr(node.id, 'b', 'true')})`;
        break;
      case 'or':
        out = `(${getInputExpr(node.id, 'a', 'false')} || ${getInputExpr(node.id, 'b', 'false')})`;
        break;
      case 'not':
        out = `!(${getInputExpr(node.id, 'a', 'false')})`;
        break;
      case 'ite':
        out = `(${getInputExpr(node.id, 'cond', 'true')} ? ${getInputExpr(node.id, 'then', '0')} : ${getInputExpr(node.id, 'else', '0')})`;
        break;
      case 'strLen':
      case 'listLen':
        out = `${getInputExpr(node.id, 'a', '""')}.length`;
        break;
      case 'listCount':
        out = `${getInputExpr(node.id, 'a', 'items')}.count(${node.fieldName || 'done'})`;
        break;
      case 'listSum':
        out = `${getInputExpr(node.id, 'a', 'items')}.sum(${node.fieldName || 'price'})`;
        break;
      case 'listPush': {
        const argCount = Math.max(1, node.extraArgs ?? 2);
        const args = [getInputExpr(node.id, 'list', 'items')];
        for (let i = 0; i < argCount; i++) {
          args.push(getInputExpr(node.id, `arg${i}`, '""'));
        }
        out = `push(${args.join(', ')})`;
        break;
      }
      case 'listPop':
        out = `pop(${getInputExpr(node.id, 'list', 'items')})`;
        break;
      case 'leanCall': {
        const argCount = Math.max(1, node.extraArgs ?? 2);
        const args: string[] = [];
        for (let i = 0; i < argCount; i++) {
          args.push(getInputExpr(node.id, `arg${i}`, '0'));
        }
        out = `${node.refName?.trim() || 'leanDef'}(${args.join(', ')})`;
        break;
      }
      case 'pow':
        out = `pow(${getInputExpr(node.id, 'a', '2')}, ${getInputExpr(node.id, 'b', '2')})`;
        break;
      case 'gcd':
        out = `gcd(${getInputExpr(node.id, 'a', '12')}, ${getInputExpr(node.id, 'b', '8')})`;
        break;
      case 'isEven':
        out = `isEven(${getInputExpr(node.id, 'a', '0')})`;
        break;
      case 'between':
        out = `between(${getInputExpr(node.id, 'v', '0')}, ${getInputExpr(node.id, 'lo', '0')}, ${getInputExpr(node.id, 'hi', '10')})`;
        break;
      case 'implies':
        out = `(${getInputExpr(node.id, 'a', 'true')} => ${getInputExpr(node.id, 'b', 'true')})`;
        break;
      case 'iff':
        out = `iff(${getInputExpr(node.id, 'a', 'true')}, ${getInputExpr(node.id, 'b', 'true')})`;
        break;
      case 'xor':
        out = `xor(${getInputExpr(node.id, 'a', 'true')}, ${getInputExpr(node.id, 'b', 'false')})`;
        break;
      case 'coalesce':
        out = `(${getInputExpr(node.id, 'a', '""')} ?? ${getInputExpr(node.id, 'b', '"fallback"')})`;
        break;
      case 'strContains':
        out = `contains(${getInputExpr(node.id, 'a', '""')}, ${getInputExpr(node.id, 'b', '""')})`;
        break;
      case 'strStartsWith':
        out = `startsWith(${getInputExpr(node.id, 'a', '""')}, ${getInputExpr(node.id, 'b', '""')})`;
        break;
      case 'strEndsWith':
        out = `endsWith(${getInputExpr(node.id, 'a', '""')}, ${getInputExpr(node.id, 'b', '""')})`;
        break;
      case 'strUpper':
        out = `toUpper(${getInputExpr(node.id, 'a', '""')})`;
        break;
      case 'strLower':
        out = `toLower(${getInputExpr(node.id, 'a', '""')})`;
        break;
      case 'strTrim':
        out = `trim(${getInputExpr(node.id, 'a', '""')})`;
        break;
      case 'strReplace':
        out = `replace(${getInputExpr(node.id, 'a', '""')}, ${getInputExpr(node.id, 'b', '""')}, ${getInputExpr(node.id, 'c', '""')})`;
        break;
      case 'strSlice':
        out = `slice(${getInputExpr(node.id, 'a', '""')}, ${getInputExpr(node.id, 'b', '0')}, ${getInputExpr(node.id, 'c', '5')})`;
        break;
      case 'listAvg':
        out = `${getInputExpr(node.id, 'a', 'items')}.avg(${node.fieldName || 'price'})`;
        break;
      case 'listAny':
        out = `${getInputExpr(node.id, 'a', 'items')}.any(${node.fieldName || 'done'})`;
        break;
      case 'listAll':
        out = `${getInputExpr(node.id, 'a', 'items')}.all(${node.fieldName || 'done'})`;
        break;
      case 'listMin':
        out = `${getInputExpr(node.id, 'a', 'items')}.minOf(${node.fieldName || 'price'})`;
        break;
      case 'listMax':
        out = `${getInputExpr(node.id, 'a', 'items')}.maxOf(${node.fieldName || 'price'})`;
        break;
      case 'listRemoveAt':
        out = `removeAt(${getInputExpr(node.id, 'list', 'items')}, ${getInputExpr(node.id, 'idx', '0')})`;
        break;
      case 'listTake':
        out = `take(${getInputExpr(node.id, 'list', 'items')}, ${getInputExpr(node.id, 'n', '5')})`;
        break;
      case 'listReverse':
        out = `reverse(${getInputExpr(node.id, 'list', 'items')})`;
        break;
      case 'listClear':
        out = `clear(${getInputExpr(node.id, 'list', 'items')})`;
        break;
      case 'listFilter':
        out = `${getInputExpr(node.id, 'a', 'items')}.filter(${node.fieldName || 'done'})`;
        break;
      case 'listMap':
        out = `${getInputExpr(node.id, 'a', 'items')}.map(${node.fieldName || 'title'})`;
        break;
      case 'matchExpr': {
        const val = getInputExpr(node.id, 'val', 'status');
        const pat1 = getInputExpr(node.id, 'pat1', '"draft"');
        const res1 = getInputExpr(node.id, 'res1', '0');
        const hasPat2 = graph.edges.some((e) => e.toNode === node.id && (e.toPort === 'pat2' || e.toPort === 'res2'));
        const fb = getInputExpr(node.id, 'fallback', '0');
        out = hasPat2
          ? `match(${val}, ${pat1}, ${res1}, ${getInputExpr(node.id, 'pat2', '"done"')}, ${getInputExpr(node.id, 'res2', '1')}, ${fb})`
          : `match(${val}, ${pat1}, ${res1}, ${fb})`;
        break;
      }
      case 'output':
        out = getInputExpr(node.id, 'in', 'true');
        break;
      case 'assign':
        out = `${node.refName || 'field'} = ${getInputExpr(node.id, 'in', '0')}`;
        break;
    }

    visiting.delete(nodeId);
    return out;
  }

  const stripOuterParens = (s: string): string => {
    const t = s.trim();
    if (t.startsWith('(') && t.endsWith(')')) {
      let depth = 0;
      for (let i = 0; i < t.length - 1; i++) {
        if (t[i] === '(') depth++;
        else if (t[i] === ')') depth--;
        if (depth === 0) return t;
      }
      return t.slice(1, -1);
    }
    return t;
  };

  if (mode === 'action') {
    const sinks = graph.nodes.filter((n) => n.kind === 'assign' && (n.refName || '').trim());
    return sinks
      .map((s) => `${s.refName!.trim()} = ${stripOuterParens(getInputExpr(s.id, 'in', '0'))}`)
      .join('; ');
  }

  const outNode = graph.nodes.find((n) => n.kind === 'output');
  if (!outNode) return 'true';
  return stripOuterParens(getInputExpr(outNode.id, 'in', 'true'));
}

/* =========================================================================
 * Visual Lean 4 Tactic Proof Pipeline <-> Tactic Script Conversion
 * ========================================================================= */

const TACTIC_PREFIX_TO_KIND: Array<[string, LogicNodeKind]> = [
  ['intro', 'tactic_intro'],
  ['simp', 'tactic_simp'],
  ['omega', 'tactic_omega'],
  ['decide', 'tactic_decide'],
  ['cases', 'tactic_cases'],
  ['induction', 'tactic_induction'],
  ['rw', 'tactic_rw'],
  ['have', 'tactic_have'],
  ['apply', 'tactic_apply'],
  ['exact', 'tactic_exact'],
  ['constructor', 'tactic_constructor'],
  ['rfl', 'tactic_rfl']
];

export function tacticsToLogicGraph(tacticsText: string): LogicGraph {
  const lines = (tacticsText || 'omega')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('--'));
  const nodes: LogicGraphNode[] = [];
  const edges: LogicGraphEdge[] = [];
  let prevId: string | null = null;

  (lines.length ? lines : ['omega']).forEach((line) => {
    let kind: LogicNodeKind = 'tactic_custom';
    let arg = line;
    for (const [kw, k] of TACTIC_PREFIX_TO_KIND) {
      if (line === kw || line.startsWith(`${kw} `) || line.startsWith(`${kw}[`)) {
        kind = k;
        arg = line.slice(kw.length).trim();
        break;
      }
    }
    const id = uid('ln');
    nodes.push({ id, kind, x: 0, y: 0, tacticArg: arg });
    if (prevId) {
      edges.push({ id: uid('le'), fromNode: prevId, fromPort: 'next', toNode: id, toPort: 'prev' });
    }
    prevId = id;
  });

  const qedId = uid('ln');
  nodes.push({ id: qedId, kind: 'tactic_qed', x: 0, y: 0 });
  if (prevId) {
    edges.push({ id: uid('le'), fromNode: prevId, fromPort: 'next', toNode: qedId, toPort: 'prev' });
  }
  const graph: LogicGraph = { nodes, edges };
  autoLayoutLogicGraph(graph);
  return graph;
}

export function logicGraphToTactics(graph: LogicGraph): string {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const qed = graph.nodes.find((n) => n.kind === 'tactic_qed');
  const chain: LogicGraphNode[] = [];
  const visited = new Set<string>();

  if (qed) {
    let curId: string | null = qed.id;
    while (curId && !visited.has(curId)) {
      visited.add(curId);
      const inEdge = graph.edges.find((e) => e.toNode === curId && e.toPort === 'prev');
      if (!inEdge) break;
      const src = byId.get(inEdge.fromNode);
      if (!src || visited.has(src.id)) break;
      chain.push(src);
      curId = src.id;
    }
    chain.reverse();
  }

  // Fallback to left-to-right spatial ordering of all tactic nodes if unconnected
  const ordered = chain.length
    ? chain
    : graph.nodes
        .filter((n) => n.kind.startsWith('tactic_') && n.kind !== 'tactic_qed')
        .sort((a, b) => a.x - b.x || a.y - b.y);

  const kwMap: Record<string, string> = {
    tactic_intro: 'intro',
    tactic_simp: 'simp',
    tactic_omega: 'omega',
    tactic_decide: 'decide',
    tactic_cases: 'cases',
    tactic_induction: 'induction',
    tactic_rw: 'rw',
    tactic_have: 'have',
    tactic_apply: 'apply',
    tactic_exact: 'exact',
    tactic_constructor: 'constructor',
    tactic_rfl: 'rfl',
    tactic_custom: ''
  };

  const lines = ordered
    .map((n) => {
      const kw = kwMap[n.kind] ?? '';
      const arg = (n.tacticArg || '').trim();
      if (!kw) return arg || 'trivial';
      return arg ? `${kw} ${arg}` : kw;
    })
    .filter(Boolean);

  return lines.length ? lines.join('\n') : 'omega';
}
