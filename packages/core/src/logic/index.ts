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
  category: 'source' | 'math' | 'compare' | 'logic' | 'collection' | 'sink';
  inputs: LogicPortDef[];
  outputs: LogicPortDef[];
}

export function getLogicNodeSpec(node: Pick<LogicGraphNode, 'kind' | 'extraArgs'>): LogicNodeSpec {
  switch (node.kind) {
    case 'ref':
      return { title: 'Ref', category: 'source', inputs: [], outputs: [{ id: 'out', label: 'val', color: '#3b82f6' }] };
    case 'literal':
      return { title: 'Literal', category: 'source', inputs: [], outputs: [{ id: 'out', label: 'val', color: '#38bdf8' }] };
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
    case 'concat':
      return {
        title: 'Concat (++)',
        category: 'math',
        inputs: [
          { id: 'a', label: 'left', color: '#38bdf8' },
          { id: 'b', label: 'right', color: '#38bdf8' }
        ],
        outputs: [{ id: 'out', label: 'str', color: '#38bdf8' }]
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
          '==': 'eq',
          '!=': 'ne',
          '<': 'lt',
          '<=': 'le',
          '>': 'gt',
          '>=': 'ge',
          '&&': 'and',
          '||': 'or'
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
        if (ast.callee.kind === 'member' && (ast.callee.property === 'count' || ast.callee.property === 'sum')) {
          const id = uid('ln');
          const fieldArg = ast.args[0];
          const fieldName = fieldArg?.kind === 'ident' ? fieldArg.name : 'done';
          nodes.push({ id, kind: ast.callee.property === 'count' ? 'listCount' : 'listSum', x: 0, y: 0, fieldName });
          addEdge(buildAst(ast.callee.object), 'out', id, 'a');
          return id;
        }
        let fnName = '';
        if (ast.callee.kind === 'ident') fnName = ast.callee.name;
        else if (ast.callee.kind === 'member' && ast.callee.object.kind === 'ident' && ast.callee.object.name === 'Math') {
          fnName = ast.callee.property;
        }
        if (fnName === 'min' || fnName === 'max') {
          const id = uid('ln');
          nodes.push({ id, kind: fnName, x: 0, y: 0 });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'a');
          if (ast.args[1]) addEdge(buildAst(ast.args[1]), 'out', id, 'b');
          return id;
        }
        if (fnName === 'abs') {
          const id = uid('ln');
          nodes.push({ id, kind: 'abs', x: 0, y: 0 });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'a');
          return id;
        }
        if (fnName === 'clamp') {
          const id = uid('ln');
          nodes.push({ id, kind: 'clamp', x: 0, y: 0 });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'v');
          if (ast.args[1]) addEdge(buildAst(ast.args[1]), 'out', id, 'lo');
          if (ast.args[2]) addEdge(buildAst(ast.args[2]), 'out', id, 'hi');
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
        if (fnName === 'pop') {
          const id = uid('ln');
          nodes.push({ id, kind: 'listPop', x: 0, y: 0 });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'list');
          return id;
        }
        if (fnName === 'clear') {
          const id = uid('ln');
          nodes.push({ id, kind: 'listClear', x: 0, y: 0 });
          if (ast.args[0]) addEdge(buildAst(ast.args[0]), 'out', id, 'list');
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
      case 'listClear':
        out = `clear(${getInputExpr(node.id, 'list', 'items')})`;
        break;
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
