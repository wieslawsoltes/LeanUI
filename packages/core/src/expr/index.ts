import { parseActionAssignments } from './actions.js';
import { collectIdents, evaluate } from './evaluator.js';
import { tokenize } from './lexer.js';
import { parse } from './parser.js';
import { toLean, transformExprToJs } from './transpiler.js';
import { inferType } from './typechecker.js';

export * from './types.js';
export { tokenize, parse, collectIdents, evaluate, inferType, toLean, transformExprToJs, parseActionAssignments };

export const ExprEngine = {
  tokenize,
  parse,
  collectIdents,
  evaluate,
  inferType,
  toLean,
  transformExprToJs,
  parseActionAssignments
};
