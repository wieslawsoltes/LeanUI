import { escapeHtml } from '@leanui/core';

export function highlightLeanLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*--/.test(rawLine) || /^\s*\/-/.test(rawLine) || /^\s*-\//.test(rawLine) || /^\s+#\s/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /("(?:\\.|[^"])*")|(--.*$)|(\b(?:import|open|namespace|end|structure|where|def|inductive|theorem|match|with|by|deriving|if|then|else|fun|some|none|true|false|True|False|cases|simp|simp_all|omega|trivial|all_goals|try|at|split|decide|sorry)\b|#eval)|(\b(?:Nat|Int|String|Bool|Prop|Type|Unit|List|Option|VNode|UISpec|ViewModel|Action|CodeGen|LeanUI)\b)|(\b\d+\b)|(→|≤|≥|∧|∨|¬|≠|⊢|:=|<;>)/g;

  return escaped.replace(tokenRe, (m, str, cm, kw, ty, num, op) => {
    if (str) return `<span class="tok-str">${str}</span>`;
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    if (op) return `<span class="tok-op">${op}</span>`;
    return m;
  });
}

export function highlightHtmlLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  const tokenRe =
    /(&lt;\/?[a-zA-Z0-9-]+\b|\/?&gt;)|(&quot;[^&]*?&quot;)|(\b(?:const|let|function|return|switch|case|break|if|else|document|forEach)\b)|(\/\/.*$)/g;

  return escaped.replace(tokenRe, (m, tag, str, kw, cm) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (tag) return `<span class="tok-tag">${tag}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    return m;
  });
}

export function highlightTsxLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  const tokenRe =
    /(\/\/.*$)|(&quot;[^&]*?&quot;|'[^']*?')|(&lt;\/?[a-zA-Z0-9-]+\b|\/?&gt;)|(\b(?:import|export|from|default|interface|type|const|let|function|return|switch|case|break|if|else|as|void|readonly|true|false)\b)|(\b(?:number|string|boolean|React|JSX|Element|InvariantStatus|useReducer|useMemo)\b)|(\b\d+\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, tag, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (tag) return `<span class="tok-tag">${tag}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}
