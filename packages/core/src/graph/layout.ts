import type { GraphNode } from '../types.js';
import { getNodesByKind } from './queries.js';

export function applyAutoLayout(nodes: GraphNode[]): void {
  const colX = [40, 330, 620, 910, 1200];
  const cols: GraphNode[][] = [
    [...getNodesByKind(nodes, 'state'), ...getNodesByKind(nodes, 'action')],
    [...getNodesByKind(nodes, 'computed'), ...getNodesByKind(nodes, 'invariant')],
    [...getNodesByKind(nodes, 'container')],
    nodes.filter((n) => n.category === 'view' && n.kind !== 'container')
  ];

  if (cols[3].length > 4) {
    const overflow = cols[3].splice(4);
    cols.push(overflow);
  }

  cols.forEach((colNodes, cIdx) => {
    let y = 36;
    colNodes.forEach((n) => {
      n.x = colX[cIdx] ?? 40 + cIdx * 290;
      n.y = y;
      y += 150;
    });
  });
}
