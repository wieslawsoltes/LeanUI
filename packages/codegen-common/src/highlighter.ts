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

export function highlightCSharpLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\//.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;)|(\b(?:using|static|namespace|public|private|sealed|abstract|class|record|override|return|var|new|if|else|switch|is|out|with|true|false|null|int|double|bool|string|void|object)\b)|(\b(?:Component|Element|ReactorApp|VStack|HStack|Card|Border|ScrollViewer|NavigationView|NavigationViewItemData|TabView|TabViewItemData|Heading|SubHeading|Body|Caption|Button|TextBox|Slider|ToggleSwitch|ComboBox|Progress|RatingControl|InfoBar|Expander|Image|UseReducer|UseState|LeanMath|LeanReactorStoreHost|LeanReactorRouter|InvariantReport|InvariantResult|LeanVerifiedSpec|LeanAction|IReadOnlyList)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightRustLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\//.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;)|(\b(?:use|mod|pub|fn|let|mut|struct|enum|impl|for|if|else|match|move|return|in|as|true|false|self|Self|super|crate|where)\b|rsx!|format!|vec!|#\[[^\]]+\])|(\b(?:Element|String|Vec|Option|Some|None|bool|i64|i32|f64|usize|Orientation|StackPanel|Border|ScrollViewer|TextBlock|Button|TextBox|Slider|CheckBox|ProgressBar|RatingControl|InfoBar|Expander|Separator|TabControl|TabItem|Window|InvariantResult|use_signal|stack_panel|border|scroll_viewer|text_block|button|text_box|slider|check_box|progress_bar|rating_control|info_bar|expander|separator|tab_control|tab_item|window)\b)|(\b\d+(?:\.\d+)?(?:i64|i32|f64|usize)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}
