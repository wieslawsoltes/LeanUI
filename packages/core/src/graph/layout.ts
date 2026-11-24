import type { GraphNode } from '../types.js';
import { getNodesByKind } from './queries.js';

export function applyAutoLayout(nodes: GraphNode[]): void {
  const colX = [40, 340, 640, 940, 1240, 1540];
  const cols: GraphNode[][] = [
    [...getNodesByKind(nodes, 'state'), ...getNodesByKind(nodes, 'collection'), ...getNodesByKind(nodes, 'action')],
    [
      ...getNodesByKind(nodes, 'computed'),
      ...getNodesByKind(nodes, 'predicate'),
      ...getNodesByKind(nodes, 'invariant'),
      ...getNodesByKind(nodes, 'effect'),
      ...getNodesByKind(nodes, 'subprogram'),
      ...getNodesByKind(nodes, 'module_ref')
    ],
    [
      ...getNodesByKind(nodes, 'container'),
      ...getNodesByKind(nodes, 'conditional'),
      ...getNodesByKind(nodes, 'tabs')
    ],
    nodes.filter(
      (n) => n.category === 'view' && n.kind !== 'container' && n.kind !== 'conditional' && n.kind !== 'tabs'
    )
  ];

  if (cols[3].length > 5) {
    const overflow = cols[3].splice(5);
    cols.push(overflow);
  }

  cols.forEach((colNodes, cIdx) => {
    let y = 44;
    colNodes.forEach((n) => {
      n.x = colX[cIdx] ?? 40 + cIdx * 300;
      n.y = y;
      y += 155;
    });
  });
}
