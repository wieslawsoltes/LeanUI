import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { verifySolution } from '@leanui/verifier';

const [input, output] = process.argv.slice(2);
assert(input && output, 'Usage: node TodoBoard/compose.mjs input.leanui-sln.json output.leanui-sln.json');

const solution = JSON.parse(await readFile(input, 'utf8'));
const modules = solution.projects.flatMap(project => project.modules);
const screen = modules.find(module => module.name === 'TodoBoard');
assert(screen, 'TodoBoard screen is missing');

function source(name) {
  const module = modules.find(module => module.name === name);
  assert(module, `Missing TodoBoard source module: ${name}`);
  assert(solution.workflows.some(link =>
    link.kind === 'dependency' && link.fromModuleId === screen.id && link.toModuleId === module.id
  ), `Missing TodoBoard dependency: ${name}`);
  return module;
}

const oldGraph = screen.graph;
const previousIds = new Map(oldGraph.nodes.map(node => [node.name, node.id]));
for (const node of oldGraph.nodes.filter(node => node.kind === 'subprogram')) {
  for (const child of node.subGraph.nodes) previousIds.set(child.name, child.id);
}
const nodes = [];
const edges = [];
const byName = new Map();
const edgeKeys = new Set();

function addNode(node) {
  assert(!byName.has(node.name), `Duplicate TodoBoard symbol: ${node.name}`);
  byName.set(node.name, node);
  nodes.push(node);
  return node;
}

function connect(from, fromPort, to, toPort, id) {
  assert(from && to, `Missing endpoint for ${id ?? toPort}`);
  const key = [from.id, fromPort, to.id, toPort].join(':');
  if (edgeKeys.has(key)) return;
  edgeKeys.add(key);
  edges.push({ id: id ?? `e_todo_${key}`, fromNode: from.id, fromPort, toNode: to.id, toPort });
}

function copyEdges(graph, resolve, suffix = '') {
  const sourceNodes = new Map(graph.nodes.map(node => [node.id, node]));
  for (const edge of graph.edges) {
    const from = sourceNodes.get(edge.fromNode);
    const to = sourceNodes.get(edge.toNode);
    assert(from && to, `Invalid wire in ${graph.title}: ${edge.id}`);
    connect(resolve(from), edge.fromPort, resolve(to), edge.toPort, edge.id + suffix);
  }
}

function proofScope(node, moduleName) {
  if (node.kind !== 'subprogram') return node;
  const result = structuredClone(node);
  for (const theorem of result.subGraph.nodes.filter(child => child.kind === 'lean_theorem')) {
    for (const field of ['params', 'statement', 'tactics']) {
      theorem[field] = theorem[field].replaceAll(`_root_.${moduleName}.`, '_root_.TodoBoard.');
    }
  }
  return result;
}

function group(name, color, members, x, y, columns, collapsed = true) {
  members.forEach((node, index) => {
    node.x = x + 28 + index % columns * 286;
    node.y = y + 54 + Math.floor(index / columns) * 175;
  });
  addNode({
    id: `grp_todo_${name.replaceAll(' ', '_')}`, kind: 'group', category: 'organization',
    name, color, x, y, width: 280 + (columns - 1) * 286,
    height: 64 + Math.ceil(members.length / columns) * 175, collapsed
  });
}

const shellNames = new Set(['BoardPalette', 'TaskBoard', 'PageTitle']);
const shellNodes = oldGraph.nodes.filter(node => shellNames.has(node.name));
assert.equal(shellNodes.length, shellNames.size, 'TodoBoard shell is incomplete');
const shellIds = new Set(shellNodes.map(node => node.id));
for (const node of shellNodes) addNode({ ...node });
copyEdges({
  ...oldGraph,
  nodes: shellNodes,
  edges: oldGraph.edges.filter(edge => shellIds.has(edge.fromNode) && shellIds.has(edge.toNode))
}, node => byName.get(node.name));
Object.assign(byName.get('TaskBoard'), { x: 40, y: 65 });
Object.assign(byName.get('PageTitle'), { x: 326, y: 65 });
Object.assign(byName.get('BoardPalette'), { x: 612, y: 65 });
for (const node of oldGraph.nodes.filter(node => node.kind === 'module_ref')) addNode({ ...node });

const board = source('TodoBoardViewModel');
const boardNodes = board.graph.nodes.map(node => addNode({ ...proofScope(node, board.name) }));
copyEdges(board.graph, node => byName.get(node.name));
group('Board ViewModel', '#8b5cf6', boardNodes.filter(node => node.kind !== 'subprogram'), 40, 940, 4);

const stripViews = [
  ['TodoBoardSummaryView', ['Summary']],
  ['TodoTaskComposerView', ['Composer']],
  ['TodoTaskFilterView', ['FilterBar']]
];
const viewNodes = [];
for (const [name, roots] of stripViews) {
  const { graph } = source(name);
  viewNodes.push(...graph.nodes.filter(node => !node.todoFixture).map(node => addNode({ ...node })));
  copyEdges(graph, node => byName.get(node.name));
  for (const root of roots) connect(byName.get('TaskBoard'), 'children', byName.get(root), 'parent');
}
const stripOrder = ['Summary', 'Composer', 'FilterBar'];
const stripRoots = stripOrder.map(name => byName.get(name));
group('Summary Composer and Filter', '#0ea5e9', [...stripRoots, ...viewNodes.filter(node => !stripRoots.includes(node))], 40, 315, 4);
// Preview orders siblings by their canvas positions.
stripRoots.forEach((node, index) => { node.y = 365 + index; });

const slot = source('TodoTaskSlotViewModel');
const row = source('TodoTaskRowView');
const templateModule = source('TodoTaskRowTemplate');
const [templateSpec] = templateModule.graph.nodes.filter(node => node.kind === 'control_template');
assert(templateSpec, 'Task row card template is missing');
const template = addNode({ ...templateSpec, x: 900, y: 65 });
const slotProof = slot.graph.nodes.find(node => node.kind === 'subprogram');
assert(slotProof, 'Slot lifecycle proofs are missing');
const proofs = proofScope(slotProof, slot.name);
proofs.subGraph.nodes = [];
addNode(proofs);
const indexedNames = new Set(
  [...slot.graph.nodes, ...row.graph.nodes, ...slotProof.subGraph.nodes]
    .filter(node => node.name.includes('1'))
    .map(node => node.name)
);

for (let index = 1; index <= 8; index++) {
  const rename = word => indexedNames.has(word) ? word.replace('1', String(index)) : word;
  const specialize = value => value.replace(/\b[A-Za-z_][A-Za-z_0-9]*\b/g, rename);
  const resolve = node => byName.get(rename(node.name));
  const instantiate = original => {
    const name = rename(original.name);
    const node = { ...original, name, id: previousIds.get(name) ?? `${original.id}_${index}` };
    if ('expr' in node) node.expr = specialize(node.expr);
    return node;
  };
  const members = [...slot.graph.nodes, ...row.graph.nodes]
    .filter(node => !node.todoFixture && node.kind !== 'subprogram')
    .map(instantiate);
  const card = members.find(node => node.name === `TaskRow${index}`);
  assert(card, 'Task row view must contain TaskRow1');
  Object.assign(card, {
    kind: 'templated_control', templateName: template.templateName,
    ariaLabel: `Task ${index}`, propValues: {}, templateEvents: []
  });
  for (const node of members) addNode(node);
  for (const graph of [slot.graph, row.graph]) copyEdges(graph, resolve, `_slot${index}`);
  connect(byName.get('TaskBoard'), 'children', byName.get(`VisibleTask${index}`), 'parent');
  connect(template, 'template', card, 'template');

  // Arrange whole slot graphs in two columns while keeping task order stable.
  const x = index % 2 === 1 ? 1260 : 2180;
  const y = 315 + Math.floor((index - 1) / 2) * 1360;
  group(`Task Slot ${index}`, '#0d9488', members, x, y, 3);
  byName.get(`VisibleTask${index}`).y = y + 54;

  for (const original of proofScope(slotProof, slot.name).subGraph.nodes) {
    const name = rename(original.name);
    const theorem = {
      ...original, name, id: previousIds.get(name) ?? (index === 1 ? original.id : `${original.id}_${index}`),
      x: original.x, y: original.y + (index - 1) * 175
    };
    for (const field of ['params', 'statement', 'tactics']) theorem[field] = specialize(theorem[field]);
    proofs.subGraph.nodes.push(theorem);
  }
}

group('Lean Proof Subprograms', '#10b981', [...boardNodes.filter(node => node.kind === 'subprogram'), proofs], 40, 2300, 3, false);
screen.graph = { title: 'TodoBoard', nodes, edges };
solution.updatedAt = new Date().toISOString();
const verification = verifySolution(solution);
assert.equal(verification.errorCount, 0, JSON.stringify(verification.diagnostics, null, 2));
await writeFile(output, JSON.stringify(solution, null, 2) + '\n');
console.log(`Composed TodoBoard from 7 source modules. ${nodes.length} nodes, ${edges.length} wires. Solution: ${verification.errorCount} errors, ${verification.warningCount} warnings.`);
