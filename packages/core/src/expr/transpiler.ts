import type { LeanType } from '../types.js';
import { sanitizeIdent } from '../utils.js';
import { parse } from './parser.js';
import { inferType } from './typechecker.js';
import type { CollectionSchemaInfo, ExprAst, ToLeanContext } from './types.js';

function wrapIfNeeded(ast: ExprAst | null | undefined, str: string): string {
  if (!ast) return str;
  if (ast.kind === 'literal' || ast.kind === 'ident' || ast.kind === 'member') return str;
  if (str.startsWith('(') && str.endsWith(')')) return str;
  return `(${str})`;
}

export function escapeInlineScriptString(val: string): string {
  return JSON.stringify(val).replace(/</g, '\\u003c');
}

export function toLean(ast: ExprAst | null | undefined, ctx: ToLeanContext = {}): string {
  const {
    stateNames = new Set<string>(),
    computedNames = new Set<string>(),
    collectionNames = new Set<string>(),
    collectionSchemas = {},
    symbolTypes = {},
    asProp = false
  } = ctx;
  if (!ast) return 'sorry';

  switch (ast.kind) {
    case 'literal':
      if (ast.valueType === 'string') return JSON.stringify(ast.value);
      if (ast.valueType === 'boolean') {
        return ast.value ? (asProp ? 'True' : 'true') : asProp ? 'False' : 'false';
      }
      return String(ast.value);
    case 'ident':
      if (collectionNames.has(ast.name)) {
        return `s.${sanitizeIdent(ast.name)}`;
      }
      if (stateNames.has(ast.name) || computedNames.has(ast.name)) {
        return asProp ? `(s.${sanitizeIdent(ast.name)} = true)` : `s.${sanitizeIdent(ast.name)}`;
      }
      return ast.name;
    case 'unary': {
      if (ast.op === '!') {
        if (asProp) {
          const inner = toLean(ast.arg, { ...ctx, asProp: true });
          return `¬${wrapIfNeeded(ast.arg, inner)}`;
        }
        return `!${wrapIfNeeded(ast.arg, toLean(ast.arg, { ...ctx, asProp: false }))}`;
      }
      return `-${wrapIfNeeded(ast.arg, toLean(ast.arg, { ...ctx, asProp: false }))}`;
    }
    case 'binary': {
      if (asProp && (ast.op === '&&' || ast.op === '||' || ast.op === '=>')) {
        const l = toLean(ast.left, { ...ctx, asProp: true });
        const r = toLean(ast.right, { ...ctx, asProp: true });
        const sym = ast.op === '&&' ? '∧' : ast.op === '||' ? '∨' : '→';
        return `(${l} ${sym} ${r})`;
      }
      const l = toLean(ast.left, { ...ctx, asProp: false });
      const r = toLean(ast.right, { ...ctx, asProp: false });

      if (ast.op === '=>') {
        return `(!${wrapIfNeeded(ast.left, l)} || ${wrapIfNeeded(ast.right, r)})`;
      }
      if (ast.op === '??') {
        const lt = inferType(ast.left, symbolTypes, [], collectionSchemas, ctx.customFuncs);
        return lt === 'String' ? `(if ${l} == "" then ${r} else ${l})` : l;
      }
      if (ast.op === '**') {
        return `(${wrapIfNeeded(ast.left, l)} ^ ${wrapIfNeeded(ast.right, r)})`;
      }
      if (ast.op === '+') {
        const lt = inferType(ast.left, symbolTypes, [], collectionSchemas, ctx.customFuncs);
        const rt = inferType(ast.right, symbolTypes, [], collectionSchemas, ctx.customFuncs);
        if (lt === 'String' || rt === 'String') {
          const lStr = lt === 'String' ? l : `toString ${wrapIfNeeded(ast.left, l)}`;
          const rStr = rt === 'String' ? r : `toString ${wrapIfNeeded(ast.right, r)}`;
          return `(${lStr} ++ ${rStr})`;
        }
      }

      const opMap: Record<string, string> = {
        '==': asProp ? '=' : '==',
        '!=': asProp ? '≠' : '!=',
        '<=': '≤',
        '>=': '≥',
        '<': '<',
        '>': '>',
        '&&': '&&',
        '||': '||',
        '+': '+',
        '-': '-',
        '*': '*',
        '/': '/',
        '%': '%'
      };
      const opStr = opMap[ast.op] || ast.op;
      if (!asProp && (ast.op === '<=' || ast.op === '>=' || ast.op === '<' || ast.op === '>')) {
        return `decide (${l} ${opStr} ${r})`;
      }
      return `(${l} ${opStr} ${r})`;
    }
    case 'ternary': {
      const t = toLean(ast.test, { ...ctx, asProp: false });
      const c = toLean(ast.consequent, { ...ctx, asProp });
      const a = toLean(ast.alternate, { ...ctx, asProp });
      return `(if ${t} then ${c} else ${a})`;
    }
    case 'member': {
      const obj = toLean(ast.object, { ...ctx, asProp: false });
      if (ast.property === 'length') return `${obj}.length`;
      return `${obj}.${ast.property}`;
    }
    case 'call': {
      // Collection aggregations: count, sum, avg, any, all, minOf, maxOf
      if (
        ast.callee.kind === 'member' &&
        ['count', 'sum', 'avg', 'any', 'all', 'minOf', 'maxOf', 'filter', 'map'].includes(ast.callee.property)
      ) {
        const obj = toLean(ast.callee.object, { ...ctx, asProp: false });
        const fieldArg = ast.args[0];
        const fieldName =
          fieldArg?.kind === 'ident'
            ? sanitizeIdent(fieldArg.name)
            : fieldArg?.kind === 'literal'
              ? sanitizeIdent(String(fieldArg.value))
              : 'field';
        switch (ast.callee.property) {
          case 'count':
            return `(List.filter (fun item => item.${fieldName}) ${obj}).length`;
          case 'sum':
            return `(${obj}.foldl (fun acc item => acc + item.${fieldName}) 0)`;
          case 'avg':
            return `(if ${obj}.length == 0 then 0 else (${obj}.foldl (fun acc item => acc + item.${fieldName}) 0) / ${obj}.length)`;
          case 'any':
            return `(${obj}.any (fun item => item.${fieldName}))`;
          case 'all':
            return `(${obj}.all (fun item => item.${fieldName}))`;
          case 'minOf':
            return `(${obj}.foldl (fun acc item => Nat.min acc item.${fieldName}) (match ${obj} with | [] => 0 | h :: _ => h.${fieldName}))`;
          case 'maxOf':
            return `(${obj}.foldl (fun acc item => Nat.max acc item.${fieldName}) 0)`;
          case 'filter':
            return `(List.filter (fun item => item.${fieldName}) ${obj})`;
          case 'map':
            return `(${obj}.map (fun item => item.${fieldName}))`;
        }
      }

      let fnName: string | null = null;
      if (ast.callee.kind === 'ident') {
        fnName = ast.callee.name;
      } else if (
        ast.callee.kind === 'member' &&
        ast.callee.object.kind === 'ident' &&
        ast.callee.object.name === 'Math'
      ) {
        fnName = ast.callee.property;
      }

      if (fnName === 'match' && ast.args.length >= 4 && ast.args.length % 2 === 0) {
        const scrut = toLean(ast.args[0], { ...ctx, asProp: false });
        const arms: string[] = [];
        for (let i = 1; i + 1 < ast.args.length; i += 2) {
          const pat = toLean(ast.args[i], { ...ctx, asProp: false });
          const res = toLean(ast.args[i + 1], { ...ctx, asProp });
          arms.push(`| ${pat} => ${res}`);
        }
        const fb = toLean(ast.args[ast.args.length - 1], { ...ctx, asProp });
        arms.push(`| _ => ${fb}`);
        return `(match ${scrut} with ${arms.join(' ')})`;
      }
      if (fnName === 'push' && ast.args.length >= 1) {
        const collAst = ast.args[0];
        const collLean = toLean(collAst, { ...ctx, asProp: false });
        const collName = collAst.kind === 'ident' ? collAst.name : '';
        const schema = collectionSchemas[collName]?.schema ?? [];
        const fieldAssigns = schema.map((f, idx) => {
          const valLean = ast.args[idx + 1]
            ? toLean(ast.args[idx + 1], { ...ctx, asProp: false })
            : f.type === 'String'
              ? '""'
              : f.type === 'Bool'
                ? 'false'
                : '0';
          return `${sanitizeIdent(f.name)} := ${valLean}`;
        });
        return `(${collLean} ++ [{ ${fieldAssigns.join(', ')} }])`;
      }
      if (fnName === 'pop' && ast.args.length >= 1) return `${toLean(ast.args[0], { ...ctx, asProp: false })}.dropLast`;
      if (fnName === 'clear') return `[]`;
      if (fnName === 'removeAt' && ast.args.length >= 2) {
        return `(${toLean(ast.args[0], { ...ctx, asProp: false })}.eraseIdx ${wrapIfNeeded(ast.args[1], toLean(ast.args[1], { ...ctx, asProp: false }))})`;
      }
      if (fnName === 'take' && ast.args.length >= 2) {
        return `(${toLean(ast.args[0], { ...ctx, asProp: false })}.take ${wrapIfNeeded(ast.args[1], toLean(ast.args[1], { ...ctx, asProp: false }))})`;
      }
      if (fnName === 'drop' && ast.args.length >= 2) {
        return `(${toLean(ast.args[0], { ...ctx, asProp: false })}.drop ${wrapIfNeeded(ast.args[1], toLean(ast.args[1], { ...ctx, asProp: false }))})`;
      }
      if (fnName === 'reverse' && ast.args.length >= 1) {
        return `${toLean(ast.args[0], { ...ctx, asProp: false })}.reverse`;
      }

      const argTypes = ast.args.map((a) => inferType(a, symbolTypes, [], collectionSchemas, ctx.customFuncs));
      const isIntCall = argTypes.includes('Int');
      const leanArgs = ast.args.map((a) => wrapIfNeeded(a, toLean(a, { ...ctx, asProp: false })));
      if (fnName === 'min') return `${isIntCall ? 'min' : 'Nat.min'} ${leanArgs.join(' ')}`;
      if (fnName === 'max') return `${isIntCall ? 'max' : 'Nat.max'} ${leanArgs.join(' ')}`;
      if (fnName === 'abs') return `Int.natAbs ${leanArgs.join(' ')}`;
      if (fnName === 'pow' && leanArgs.length === 2) return `(${leanArgs[0]} ^ ${leanArgs[1]})`;
      if (fnName === 'gcd' && leanArgs.length === 2) return `(Nat.gcd ${leanArgs[0]} ${leanArgs[1]})`;
      if (fnName === 'isEven' && leanArgs.length === 1) return `(${leanArgs[0]} % 2 == 0)`;
      if (fnName === 'isOdd' && leanArgs.length === 1) return `(${leanArgs[0]} % 2 == 1)`;
      if (fnName === 'sign' && leanArgs.length === 1) return `(if ${leanArgs[0]} > 0 then (1 : Int) else if ${leanArgs[0]} < 0 then -1 else 0)`;
      if (fnName === 'between' && leanArgs.length === 3) {
        return asProp
          ? `(${leanArgs[1]} ≤ ${leanArgs[0]} ∧ ${leanArgs[0]} ≤ ${leanArgs[2]})`
          : `(decide (${leanArgs[1]} ≤ ${leanArgs[0]}) && decide (${leanArgs[0]} ≤ ${leanArgs[2]}))`;
      }
      if (fnName === 'lerp' && leanArgs.length === 3) {
        return `(${leanArgs[0]} + ((${leanArgs[1]} - ${leanArgs[0]}) * ${leanArgs[2]}) / 100)`;
      }
      if (fnName === 'implies' && leanArgs.length === 2) {
        if (asProp) return `(${toLean(ast.args[0], { ...ctx, asProp: true })} → ${toLean(ast.args[1], { ...ctx, asProp: true })})`;
        return `(!${leanArgs[0]} || ${leanArgs[1]})`;
      }
      if (fnName === 'iff' && leanArgs.length === 2) {
        if (asProp) return `(${toLean(ast.args[0], { ...ctx, asProp: true })} ↔ ${toLean(ast.args[1], { ...ctx, asProp: true })})`;
        return `(${leanArgs[0]} == ${leanArgs[1]})`;
      }
      if (fnName === 'xor' && leanArgs.length === 2) return `(${leanArgs[0]} != ${leanArgs[1]})`;
      if (fnName === 'startsWith' && leanArgs.length === 2) return `(${leanArgs[0]}.startsWith ${leanArgs[1]})`;
      if (fnName === 'endsWith' && leanArgs.length === 2) return `(${leanArgs[0]}.endsWith ${leanArgs[1]})`;
      if (fnName === 'contains' && leanArgs.length === 2) return `((${leanArgs[0]}.splitOn ${leanArgs[1]}).length > 1)`;
      if (fnName === 'toUpper' && leanArgs.length === 1) return `${leanArgs[0]}.toUpper`;
      if (fnName === 'toLower' && leanArgs.length === 1) return `${leanArgs[0]}.toLower`;
      if (fnName === 'trim' && leanArgs.length === 1) return `${leanArgs[0]}.trim`;
      if (fnName === 'replace' && leanArgs.length === 3) return `(${leanArgs[0]}.replace ${leanArgs[1]} ${leanArgs[2]})`;
      if (fnName === 'slice' && leanArgs.length >= 2) return `(${leanArgs[0]}.drop ${leanArgs[1]})`;
      if (fnName === 'strConcat' && leanArgs.length === 2) return `(${leanArgs[0]} ++ ${leanArgs[1]})`;
      if (fnName === 'clamp' && leanArgs.length === 3) {
        const minFn = isIntCall ? 'min' : 'Nat.min';
        const maxFn = isIntCall ? 'max' : 'Nat.max';
        return `${minFn} ${leanArgs[2]} (${maxFn} ${leanArgs[1]} ${leanArgs[0]})`;
      }
      return `(${sanitizeIdent(fnName || 'fn')} ${leanArgs.join(' ')})`;
    }
  }
}

export function toLeanExprAst(
  ast: ExprAst | null | undefined,
  symbolTypes: Record<string, LeanType | 'List'> = {},
  collectionSchemas: Record<string, CollectionSchemaInfo> = {}
): string {
  if (!ast) return '.litBool false';
  switch (ast.kind) {
    case 'literal':
      if (ast.valueType === 'string') return `(.litStr ${JSON.stringify(ast.value)})`;
      if (ast.valueType === 'boolean') return `(.litBool ${ast.value ? 'true' : 'false'})`;
      return (ast.value as number) < 0 ? `(.litInt (${ast.value}))` : `(.litNat ${ast.value})`;
    case 'ident':
      return `(.var ${JSON.stringify(sanitizeIdent(ast.name))})`;
    case 'unary': {
      const inner = toLeanExprAst(ast.arg, symbolTypes, collectionSchemas);
      return ast.op === '!' ? `(.not ${inner})` : `(.neg ${inner})`;
    }
    case 'binary': {
      const l = toLeanExprAst(ast.left, symbolTypes, collectionSchemas);
      const r = toLeanExprAst(ast.right, symbolTypes, collectionSchemas);
      if (ast.op === '+') {
        const lt = inferType(ast.left, symbolTypes, [], collectionSchemas);
        const rt = inferType(ast.right, symbolTypes, [], collectionSchemas);
        return lt === 'String' || rt === 'String' ? `(.concat ${l} ${r})` : `(.add ${l} ${r})`;
      }
      const ctorMap: Record<string, string> = {
        '-': '.sub',
        '*': '.mul',
        '/': '.div',
        '%': '.mod',
        '<': '.lt',
        '<=': '.le',
        '>': '.gt',
        '>=': '.ge',
        '==': '.eq',
        '!=': '.ne',
        '&&': '.and',
        '||': '.or'
      };
      return `(${ctorMap[ast.op] ?? '.eq'} ${l} ${r})`;
    }
    case 'ternary':
      return `(.ite ${toLeanExprAst(ast.test, symbolTypes, collectionSchemas)} ${toLeanExprAst(ast.consequent, symbolTypes, collectionSchemas)} ${toLeanExprAst(ast.alternate, symbolTypes, collectionSchemas)})`;
    case 'member':
      if (ast.property === 'length') return `(.strLen ${toLeanExprAst(ast.object, symbolTypes, collectionSchemas)})`;
      return `(.var ${JSON.stringify(ast.property)})`;
    case 'call': {
      if (ast.callee.kind === 'member' && (ast.callee.property === 'count' || ast.callee.property === 'sum')) {
        const fieldArg = ast.args[0];
        const fieldName = fieldArg?.kind === 'ident' ? fieldArg.name : 'field';
        const obj = toLeanExprAst(ast.callee.object, symbolTypes, collectionSchemas);
        return ast.callee.property === 'count'
          ? `(.listCount ${obj} ${JSON.stringify(fieldName)})`
          : `(.listSum ${obj} ${JSON.stringify(fieldName)})`;
      }
      let fnName: string | null = null;
      if (ast.callee.kind === 'ident') fnName = ast.callee.name;
      else if (
        ast.callee.kind === 'member' &&
        ast.callee.object.kind === 'ident' &&
        ast.callee.object.name === 'Math'
      ) {
        fnName = ast.callee.property;
      }
      const args = ast.args.map((a) => toLeanExprAst(a, symbolTypes, collectionSchemas));
      if (fnName === 'min' && args.length >= 2) return `(.min ${args[0]} ${args[1]})`;
      if (fnName === 'max' && args.length >= 2) return `(.max ${args[0]} ${args[1]})`;
      if (fnName === 'abs' && args.length >= 1) return `(.abs ${args[0]})`;
      if (fnName === 'clamp' && args.length >= 3) return `(.clamp ${args[0]} ${args[1]} ${args[2]})`;
      if (fnName === 'pop' && args.length >= 1) return `(.listPop ${args[0]})`;
      if (fnName === 'clear') return '.listClear';
      return '(.litNat 0)';
    }
  }
}

export function transformExprToJs(
  exprStr: string,
  knownNames: Iterable<string>,
  collectionSchemas: Record<string, CollectionSchemaInfo> = {}
): string {
  const names = new Set(knownNames);
  try {
    const ast = parse(exprStr);
    const emit = (node: ExprAst): string => {
      switch (node.kind) {
        case 'literal':
          return node.valueType === 'string' ? escapeInlineScriptString(String(node.value)) : String(node.value);
        case 'ident':
          if (names.has(node.name)) return `env.${sanitizeIdent(node.name)}`;
          return node.name;
        case 'unary':
          return `(${node.op}${emit(node.arg)})`;
        case 'binary': {
          const l = emit(node.left);
          const r = emit(node.right);
          if (node.op === '/') return `__leanDiv(${l}, ${r})`;
          if (node.op === '%') return `__leanMod(${l}, ${r})`;
          if (node.op === '**') return `Math.trunc(Math.pow(Number(${l}), Math.max(0, Math.min(30, Math.trunc(Number(${r}))))))`;
          if (node.op === '=>') return `(!Boolean(${l}) || Boolean(${r}))`;
          if (node.op === '??') return `((${l}) !== undefined && (${l}) !== null && (${l}) !== "" ? (${l}) : (${r}))`;
          if (node.op === '==') return `(${l} === ${r})`;
          if (node.op === '!=') return `(${l} !== ${r})`;
          return `(${l} ${node.op} ${r})`;
        }
        case 'ternary':
          return `(${emit(node.test)} ? ${emit(node.consequent)} : ${emit(node.alternate)})`;
        case 'member':
          if (node.property === 'length') {
            return `(${emit(node.object)}?.length ?? 0)`;
          }
          return `${emit(node.object)}.${node.property}`;
        case 'call': {
          if (
            node.callee.kind === 'member' &&
            ['count', 'sum', 'avg', 'any', 'all', 'minOf', 'maxOf', 'filter', 'map'].includes(node.callee.property)
          ) {
            const obj = emit(node.callee.object);
            const fieldArg = node.args[0];
            const fieldName =
              fieldArg?.kind === 'ident'
                ? fieldArg.name
                : fieldArg?.kind === 'literal'
                  ? String(fieldArg.value)
                  : '';
            const fk = escapeInlineScriptString(fieldName);
            switch (node.callee.property) {
              case 'count':
                return `(${obj} || []).filter(__r => Boolean(__r[${fk}])).length`;
              case 'sum':
                return `(${obj} || []).reduce((__a, __r) => __a + (Number(__r[${fk}]) || 0), 0)`;
              case 'avg':
                return `((__xs => __xs.length ? Math.trunc(__xs.reduce((__a, __r) => __a + (Number(__r[${fk}]) || 0), 0) / __xs.length) : 0)(${obj} || []))`;
              case 'any':
                return `(${obj} || []).some(__r => Boolean(__r[${fk}]))`;
              case 'all':
                return `(${obj} || []).every(__r => Boolean(__r[${fk}]))`;
              case 'minOf':
                return `((__xs => __xs.length ? Math.min(...__xs.map(__r => Number(__r[${fk}]) || 0)) : 0)(${obj} || []))`;
              case 'maxOf':
                return `((__xs => __xs.length ? Math.max(...__xs.map(__r => Number(__r[${fk}]) || 0)) : 0)(${obj} || []))`;
              case 'filter':
                return `(${obj} || []).filter(__r => Boolean(__r[${fk}]))`;
              case 'map':
                return `(${obj} || []).map(__r => __r[${fk}])`;
            }
          }

          let fnName: string | null = null;
          if (node.callee.kind === 'ident') {
            fnName = node.callee.name;
          } else if (
            node.callee.kind === 'member' &&
            node.callee.object.kind === 'ident' &&
            node.callee.object.name === 'Math'
          ) {
            fnName = node.callee.property;
          }

          if (fnName === 'match' && node.args.length >= 4 && node.args.length % 2 === 0) {
            const scrutJs = emit(node.args[0]);
            let chain = emit(node.args[node.args.length - 1]);
            for (let i = node.args.length - 3; i >= 1; i -= 2) {
              chain = `((__m === (${emit(node.args[i])})) ? (${emit(node.args[i + 1])}) : (${chain}))`;
            }
            return `((__m => ${chain})(${scrutJs}))`;
          }
          if (fnName === 'push' && node.args.length >= 1) {
            const collAst = node.args[0];
            const collJs = emit(collAst);
            const collName = collAst.kind === 'ident' ? collAst.name : '';
            const schema = collectionSchemas[collName]?.schema ?? [];
            const fields = schema.map((f, idx) => {
              const valJs = node.args[idx + 1] ? emit(node.args[idx + 1]) : '""';
              if (f.type === 'Nat') return `${JSON.stringify(f.name)}: Math.max(0, Math.floor(Number(${valJs}) || 0))`;
              if (f.type === 'Int') return `${JSON.stringify(f.name)}: Math.trunc(Number(${valJs}) || 0)`;
              if (f.type === 'Bool') return `${JSON.stringify(f.name)}: Boolean(${valJs})`;
              return `${JSON.stringify(f.name)}: String(${valJs})`;
            });
            return `[...(${collJs} || []), { ${fields.join(', ')} }]`;
          }
          if (fnName === 'pop' && node.args.length >= 1) return `(${emit(node.args[0])} || []).slice(0, -1)`;
          if (fnName === 'clear') return `[]`;
          if (fnName === 'removeAt' && node.args.length >= 2) {
            return `(${emit(node.args[0])} || []).filter((_, __i) => __i !== (${emit(node.args[1])}))`;
          }
          if (fnName === 'take' && node.args.length >= 2) return `(${emit(node.args[0])} || []).slice(0, Math.max(0, Number(${emit(node.args[1])}) || 0))`;
          if (fnName === 'drop' && node.args.length >= 2) return `(${emit(node.args[0])} || []).slice(Math.max(0, Number(${emit(node.args[1])}) || 0))`;
          if (fnName === 'reverse' && node.args.length >= 1) return `[...(${emit(node.args[0])} || [])].reverse()`;
          if (fnName === 'clamp' && node.args.length === 3) {
            const [v, lo, hi] = node.args.map(emit);
            return `__leanClamp(${v}, ${lo}, ${hi})`;
          }
          if (fnName === 'pow' && node.args.length === 2) return `Math.trunc(Math.pow(Number(${emit(node.args[0])}), Math.max(0, Math.min(30, Math.trunc(Number(${emit(node.args[1])}))))))`;
          if (fnName === 'gcd' && node.args.length === 2) return `((__a, __b) => { __a = Math.abs(Math.trunc(__a)); __b = Math.abs(Math.trunc(__b)); while (__b) { const __t = __a % __b; __a = __b; __b = __t; } return __a; })(${emit(node.args[0])}, ${emit(node.args[1])})`;
          if (fnName === 'isEven' && node.args.length === 1) return `(Math.trunc(Number(${emit(node.args[0])})) % 2 === 0)`;
          if (fnName === 'isOdd' && node.args.length === 1) return `(Math.abs(Math.trunc(Number(${emit(node.args[0])})) % 2) === 1)`;
          if (fnName === 'sign' && node.args.length === 1) return `Math.sign(Number(${emit(node.args[0])}))`;
          if (fnName === 'between' && node.args.length === 3) return `(Number(${emit(node.args[0])}) >= Number(${emit(node.args[1])}) && Number(${emit(node.args[0])}) <= Number(${emit(node.args[2])}))`;
          if (fnName === 'lerp' && node.args.length === 3) return `Math.trunc(Number(${emit(node.args[0])}) + ((Number(${emit(node.args[1])}) - Number(${emit(node.args[0])})) * Math.max(0, Math.min(100, Number(${emit(node.args[2])})))) / 100)`;
          if (fnName === 'implies' && node.args.length === 2) return `(!Boolean(${emit(node.args[0])}) || Boolean(${emit(node.args[1])}))`;
          if (fnName === 'iff' && node.args.length === 2) return `(Boolean(${emit(node.args[0])}) === Boolean(${emit(node.args[1])}))`;
          if (fnName === 'xor' && node.args.length === 2) return `(Boolean(${emit(node.args[0])}) !== Boolean(${emit(node.args[1])}))`;
          if (fnName === 'contains' && node.args.length === 2) return `String(${emit(node.args[0])}).includes(String(${emit(node.args[1])}))`;
          if (fnName === 'startsWith' && node.args.length === 2) return `String(${emit(node.args[0])}).startsWith(String(${emit(node.args[1])}))`;
          if (fnName === 'endsWith' && node.args.length === 2) return `String(${emit(node.args[0])}).endsWith(String(${emit(node.args[1])}))`;
          if (fnName === 'toUpper' && node.args.length === 1) return `String(${emit(node.args[0])}).toUpperCase()`;
          if (fnName === 'toLower' && node.args.length === 1) return `String(${emit(node.args[0])}).toLowerCase()`;
          if (fnName === 'trim' && node.args.length === 1) return `String(${emit(node.args[0])}).trim()`;
          if (fnName === 'replace' && node.args.length === 3) return `String(${emit(node.args[0])}).split(String(${emit(node.args[1])})).join(String(${emit(node.args[2])}))`;
          if (fnName === 'slice' && node.args.length >= 2) return `String(${emit(node.args[0])}).slice(${emit(node.args[1])}${node.args[2] ? ', ' + emit(node.args[2]) : ''})`;
          if (fnName === 'strConcat' && node.args.length === 2) return `(String(${emit(node.args[0])}) + String(${emit(node.args[1])}))`;
          if (fnName && ['min', 'max', 'abs'].includes(fnName)) {
            return `Math.${fnName}(${node.args.map(emit).join(', ')})`;
          }
          if (fnName) {
            return `__leanFn_${sanitizeIdent(fnName)}(${node.args.map(emit).join(', ')})`;
          }
          return `${emit(node.callee)}(${node.args.map(emit).join(', ')})`;
        }
      }
    };
    return emit(ast);
  } catch {
    return 'false';
  }
}
