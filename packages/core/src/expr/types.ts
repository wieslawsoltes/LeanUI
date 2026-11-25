import type { CollectionFieldDef, LeanType } from '../types.js';

export type Token =
  | { type: 'string'; value: string }
  | { type: 'number'; value: number }
  | { type: 'boolean'; value: boolean }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'punc'; value: string }
  | { type: 'eof'; value: null };

export type ExprAst =
  | { kind: 'literal'; valueType: 'number' | 'string' | 'boolean'; value: number | string | boolean }
  | { kind: 'ident'; name: string }
  | { kind: 'unary'; op: '!' | '-'; arg: ExprAst }
  | { kind: 'binary'; op: string; left: ExprAst; right: ExprAst }
  | { kind: 'ternary'; test: ExprAst; consequent: ExprAst; alternate: ExprAst }
  | { kind: 'member'; object: ExprAst; property: string }
  | { kind: 'call'; callee: ExprAst; args: ExprAst[] };

export interface ActionAssignment {
  field: string;
  rhs: string;
  ast: ExprAst;
}

export interface CollectionSchemaInfo {
  itemName: string;
  schema: CollectionFieldDef[];
}

export interface LeanDefFunctionInfo {
  name: string;
  params: Array<{ name: string; type: LeanType | 'Unknown' }>;
  returnType: LeanType | 'Unknown';
  appExpr: string;
}

export interface ToLeanContext {
  stateNames?: Set<string>;
  computedNames?: Set<string>;
  collectionNames?: Set<string>;
  collectionSchemas?: Record<string, CollectionSchemaInfo>;
  symbolTypes?: Record<string, LeanType | 'List'>;
  customFuncs?: Record<string, LeanDefFunctionInfo>;
  asProp?: boolean;
}
