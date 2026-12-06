import { escapeHtml } from '@leanui/core';

export function highlightLeanLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*--/.test(rawLine) || /^\s*\/-/.test(rawLine) || /^\s*-\//.test(rawLine) || /^\s+#\s/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(&quot;(?:\\.|(?!&quot;).)*?&quot;)|(--.*$)|(\b(?:import|open|namespace|end|structure|where|def|inductive|theorem|match|with|by|deriving|if|then|else|fun|some|none|true|false|True|False|cases|simp|simp_all|omega|trivial|all_goals|try|at|split|decide|sorry)\b|#eval)|(\b(?:Nat|Int|String|Bool|Prop|Type|Unit|List|Option|VNode|UISpec|ViewModel|Action|CodeGen|LeanUI)\b)|(\b\d+\b)|(→|≤|≥|∧|∨|¬|≠|⊢|:=|&lt;;&gt;)/g;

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
    /(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?[a-zA-Z0-9-]+\b|\/?&gt;)|(&quot;(?:\\.|(?!&quot;).)*?&quot;)|(\b(?:const|let|function|return|switch|case|break|if|else|document|forEach)\b)|(\/\/.*$)/g;

  return escaped.replace(tokenRe, (m, hcm, tag, str, kw, cm) => {
    if (hcm) return `<span class="tok-cm">${hcm}</span>`;
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (tag) return `<span class="tok-tag">${tag}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    return m;
  });
}

export function highlightCssLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\*/.test(rawLine) || /^\s*\*/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\*[\s\S]*?\*\/)|(&quot;(?:\\.|(?!&quot;).)*?&quot;|'(?:\\.|[^'])*?')|(#[0-9a-fA-F]{3,8}\b)|(\b(?:var|calc|clamp|min|max|rgb|rgba|hsl|linear-gradient|env)\b)|(@[a-zA-Z-]+)|([a-zA-Z-]+(?=\s*:))|(\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|dvh|dvw|%|fr|ms|s|deg)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, hex, fn, at, prop, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (hex) return `<span class="tok-num">${hex}</span>`;
    if (fn) return `<span class="tok-kw">${fn}</span>`;
    if (at) return `<span class="tok-tag">${at}</span>`;
    if (prop) return `<span class="tok-type">${prop}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightVueOrSvelteLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\//.test(rawLine) || /^\s*&lt;!--/.test(escaped)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$|&lt;!--[\s\S]*?--&gt;)|(&quot;[^&]*?&quot;|'[^']*?')|(&lt;\/?(?:script|template|style|[a-zA-Z][a-zA-Z0-9-]*)\b|\/?&gt;)|(\{#(?:if|each|else)\b|\{\/(?:if|each)\}|\{:else\}|\$(?:state|derived|effect|props|bindable)\b|\b(?:v-model(?:\.number)?|v-for|v-if|v-else|v-show|@click|@input|@change|bind:value|bind:checked|on:click|on:input)\b)|(\b(?:import|export|from|default|interface|type|const|let|var|function|return|switch|case|break|if|else|as|void|readonly|true|false|defineComponent|defineStore|reactive|computed|ref|watch)\b)|(\b(?:number|string|boolean|Record|Array|Promise|Ref|ComputedRef)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, tag, dir, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (tag) return `<span class="tok-tag">${tag}</span>`;
    if (dir) return `<span class="tok-op">${dir}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightTsxLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  const tokenRe =
    /(\/\/.*$)|(&quot;[^&]*?&quot;|'[^']*?')|(&lt;\/?[a-zA-Z0-9-]+\b|\/?&gt;)|(@(?:Component|Injectable|Input|Output|if|for|else)\b)|(\b(?:import|export|from|default|interface|type|class|public|private|readonly|implements|constructor|const|let|function|async|await|return|switch|case|break|if|else|as|void|true|false)\b)|(\b(?:number|string|boolean|React|JSX|Element|InvariantStatus|useReducer|useMemo|signal|computed|createStore|createSignal|createMemo|For|Show|Switch|Match|BehaviorSubject|Observable|Metadata|Link)\b)|(\b\d+\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, tag, dec, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (tag) return `<span class="tok-tag">${tag}</span>`;
    if (dec) return `<span class="tok-op">${dec}</span>`;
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
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;)|(\b(?:using|static|namespace|public|private|protected|partial|sealed|abstract|class|record|override|return|var|new|if|else|switch|is|out|with|get|set|true|false|null|int|double|bool|string|void|object)\b)|(\b(?:Component|Element|ReactorApp|Page|Window|Application|ObservableObject|ObservableProperty|RelayCommand|IRelayCommand|ObservableCollection|VStack|HStack|Card|Border|ScrollViewer|NavigationView|NavigationViewItemData|TabView|TabViewItemData|Heading|SubHeading|Body|Caption|Button|TextBox|Slider|ToggleSwitch|ComboBox|Progress|RatingControl|InfoBar|Expander|Image|UseReducer|UseState|LeanMath|LeanReducerStore|LeanReactorStoreHost|LeanReactorRouter|InvariantReport|InvariantResult|LeanVerifiedSpec|LeanAction|IReadOnlyList)\b)|(\b\d+(?:\.\d+)?\b)/g;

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
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;)|(\b(?:use|mod|pub|fn|let|mut|struct|enum|impl|for|if|else|match|move|return|in|as|true|false|self|Self|super|crate|where|const)\b|rsx!|format!|vec!|include_str!|#\[[^\]]+\])|(\b(?:Element|String|Vec|Option|Some|None|bool|i64|i32|f64|usize|Orientation|StackPanel|Border|ScrollViewer|TextBlock|Button|TextBox|Slider|CheckBox|ProgressBar|RatingControl|InfoBar|Expander|Separator|TabControl|TabItem|Window|InvariantResult|ReactiveObject|CompiledXamlView|use_signal|stack_panel|border|scroll_viewer|text_block|button|text_box|slider|check_box|progress_bar|rating_control|info_bar|expander|separator|tab_control|tab_item|window)\b)|(\b\d+(?:\.\d+)?(?:i64|i32|f64|usize)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightXamlLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*&lt;!--/.test(escaped)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?[a-zA-Z0-9_.:-]+\b|\/?&gt;)|(&quot;\{(?:x:Bind|CompiledBinding|Binding|StaticResource|ThemeResource)[^&]*?\}&quot;)|(&quot;[^&]*?&quot;)|(\b(?:xmlns(?::[a-zA-Z0-9_-]+)?|x:[a-zA-Z0-9_]+|d:[a-zA-Z0-9_]+|mc:[a-zA-Z0-9_]+|[A-Z][a-zA-Z0-9_.]+)(?==))/g;

  return escaped.replace(tokenRe, (m, cm, tag, binding, str, attr) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (tag) return `<span class="tok-tag">${tag}</span>`;
    if (binding) return `<span class="tok-kw">${binding}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (attr) return `<span class="tok-type">${attr}</span>`;
    return m;
  });
}

export function highlightCppLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\//.test(rawLine) || /^\s*\/\*/.test(rawLine) || /^\s*\*/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;)|(^#\s*(?:include|define|pragma|ifdef|ifndef|endif|if|else)\b[^\n]*)|(\b(?:class|struct|namespace|public|private|protected|virtual|override|const|constexpr|static|auto|void|int|double|bool|return|if|else|for|while|switch|case|break|new|delete|this|nullptr|true|false|signals|slots|emit|Q_OBJECT|Q_PROPERTY|Q_INVOKABLE|DECLARE_MESSAGE_MAP|BEGIN_MESSAGE_MAP|END_MESSAGE_MAP|ON_BN_CLICKED|ON_EN_CHANGE|ON_WM_HSCROLL|AFX_DATA)\b)|(\b(?:std|string|vector|unique_ptr|shared_ptr|QObject|QWidget|QMainWindow|QVBoxLayout|QHBoxLayout|QLabel|QPushButton|QLineEdit|QSlider|QCheckBox|QProgressBar|QString|QQmlApplicationEngine|QGuiApplication|Gtk|Adw|CDialogEx|CWinApp|CButton|CEdit|CStatic|CSliderCtrl|CProgressCtrl|CString|CWnd|CPropertySheet|CPropertyPage)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, pre, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (pre) return `<span class="tok-tag">${pre}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightSwiftLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\//.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;)|(@(?:Observable|State|Bindable|Published|ObservedObject|StateObject|MainActor|main|ViewBuilder|Binding)\b)|(\b(?:import|struct|class|final|enum|protocol|extension|func|var|let|return|if|else|guard|switch|case|default|for|in|self|init|some|true|false|public|private|internal|static)\b)|(\b(?:SwiftUI|Observation|Combine|App|Scene|WindowGroup|View|VStack|HStack|ZStack|ScrollView|NavigationStack|NavigationSplitView|Text|Button|TextField|Slider|Toggle|Picker|ProgressView|Divider|Spacer|Color|Font|Int|Double|Bool|String|ObservableObject)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, attr, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (attr) return `<span class="tok-tag">${attr}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightQmlLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\//.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;)|(\b(?:import|property|signal|function|readonly|required|using|template|true|false|onClicked|onTextEdited|onMoved|onToggled)\b)|(\b(?:ApplicationWindow|Window|ColumnLayout|RowLayout|ScrollView|Label|Button|TextField|Slider|CheckBox|Switch|ComboBox|ProgressBar|Frame|Rectangle|TabBar|StackLayout|Adw|Gtk|Box|Entry|Scale|ToggleButton)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightAsmLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*;/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(;.*$)|(&quot;(?:\\.|[^&])*?&quot;|'[^']*?')|(\b(?:section|global|extern|EXTERN|PUBLIC|PROC|ENDP|END|OPTION|INCLUDELIB|INCLUDE|STRUCT|ENDS|EQU|DB|DW|DD|DQ|db|dw|dd|dq|resb|resd|resq|BYTE|DWORD|QWORD|PTR|OFFSET|ADDR|INVOKE|mov|lea|add|sub|imul|idiv|xor|and|or|cmp|test|jmp|je|jne|jg|jge|jl|jle|call|ret|push|pop|sub|cmovl|cdq|movzx|movsxd)\b)|(\b(?:rax|rbx|rcx|rdx|rsi|rdi|rbp|rsp|r8|r9|r10|r11|r12|r13|r14|r15|eax|ebx|ecx|edx|esi|edi|ebp|esp|al|ax|r8d|r9d|rcx|rdx)\b)|(\b(?:0x[0-9a-fA-F]+|[0-9]+[hH]?)\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, kw, reg, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (reg) return `<span class="tok-type">${reg}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightCobolLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\*>/.test(rawLine) || /^.{6}\*/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\*&gt;.*$)|(&quot;[^&]*?&quot;|'[^']*?')|(\b(?:IDENTIFICATION|ENVIRONMENT|DATA|PROCEDURE|DIVISION|PROGRAM-ID|WORKING-STORAGE|SCREEN|SECTION|PIC|VALUE|COMPUTE|MOVE|ADD|SUBTRACT|MULTIPLY|DIVIDE|TO|FROM|GIVING|IF|THEN|ELSE|END-IF|EVALUATE|WHEN|OTHER|END-EVALUATE|PERFORM|UNTIL|END-PERFORM|DISPLAY|ACCEPT|STOP|RUN|GOBACK|LINE|COL|COLUMN|USING|HIGHLIGHT|REVERSE-VIDEO|BLANK|TRUE|FALSE|ZERO|SPACES|NOT|AND|OR)\b)|(\b(?:S?9+(?:\(\d+\))?|X(?:\(\d+\))?|BINARY-LONG|COMP-5)\b)|(\b\d+\b)/gi;

  return escaped.replace(tokenRe, (m, cm, str, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightFortranLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*!/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(!.*$)|(&quot;[^&]*?&quot;|'[^']*?')|(\b(?:program|module|end|use|implicit|none|contains|type|pure|subroutine|function|result|intent|in|out|inout|if|then|else|elseif|endif|select|case|default|do|while|exit|call|return|print|read|write|public|private|parameter|allocatable|character|len|max|min|abs|trim)\b)|(\b(?:integer|real|logical|c_ptr|c_int|c_funptr|c_null_ptr|c_char|iso_c_binding|iso_fortran_env|int32|int64)\b)|(\b\d+\b)/gi;

  return escaped.replace(tokenRe, (m, cm, str, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightJavaKotlinLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\//.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;)|(@[A-Za-z_][A-Za-z0-9_]*)|(\b(?:package|import|public|private|protected|internal|final|class|data|sealed|interface|object|fun|val|var|override|return|if|else|when|switch|case|new|void|static|extends|implements|true|false|null)\b)|(\b(?:Int|Long|Double|Boolean|String|Unit|List|StateFlow|MutableStateFlow|ViewModel|AppCompatActivity|ComponentActivity|LinearLayout|TextView|EditText|Button|SeekBar|CheckBox|ProgressBar|Column|Row|Text|OutlinedTextField|Slider|Switch|Scaffold|MaterialTheme|Surface|Modifier|Bundle)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, ann, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (ann) return `<span class="tok-tag">${ann}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightActionScriptLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\//.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;)|(\b(?:package|import|public|private|protected|internal|override|class|extends|implements|function|var|const|get|set|return|if|else|for|while|new|this|void|true|false|null)\b)|(\b(?:Sprite|TextField|TextFormat|TextFieldType|MouseEvent|Event|SimpleButton|Shape|DisplayObjectContainer|int|uint|Number|Boolean|String|Array|Object)\b)|(\b(?:0x[0-9a-fA-F]+|\d+)\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightVbLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*(?:'|REM\b)/i.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(&quot;(?:&quot;&quot;|(?!&quot;).)*?&quot;)|('.*$)|(\b(?:Option|Explicit|Strict|Infer|Imports|Namespace|Module|Class|Structure|Interface|Enum|Public|Private|Friend|Protected|Partial|Shared|NotInheritable|MustInherit|Overrides|Overridable|ReadOnly|WriteOnly|Inherits|Implements|Sub|Function|Property|Get|Set|Let|End|Dim|Const|As|New|ByVal|ByRef|Optional|ParamArray|If|Then|Else|ElseIf|Select|Case|For|Each|To|Step|Next|Do|While|Until|Loop|With|Exit|Return|AndAlso|OrElse|And|Or|Not|Xor|Mod|Is|IsNot|TypeOf|DirectCast|TryCast|CType|CInt|CLng|CDbl|CStr|CBool|IIf|True|False|Nothing|Me|MyBase|Event|RaiseEvent|AddHandler|RemoveHandler|WithEvents|Handles|Declare|Lib|Alias|Begin|Attribute|VERSION|Try|Catch|Finally|Throw|Using|Async|Await|Of)\b)|(\b(?:Integer|Long|Double|Single|Decimal|Boolean|String|Object|Date|DateTime|DateTimeOffset|Byte|Short|Char|Variant|Collection|List|IReadOnlyList|Dictionary|ObservableCollection|ICommand|INotifyPropertyChanged|PropertyChangedEventHandler|PropertyChangedEventArgs|EventHandler|Action|Func|Form|Control|Button|Label|TextBox|CheckBox|TrackBar|ProgressBar|FlowLayoutPanel|ListBox|Window|Page|ContentPage|Application|Math|VB\.Form|VB\.Label|VB\.CommandButton|VB\.TextBox|VB\.CheckBox|VB\.ListBox|VB\.HScrollBar|VB\.Frame)\b)|(\b\d+(?:\.\d+)?\b)/gi;

  return escaped.replace(tokenRe, (m, str, cm, kw, ty, num) => {
    if (str) return `<span class="tok-str">${str}</span>`;
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightOspreyLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*(?:\/\/|#)/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(&quot;(?:\\.|(?!&quot;).)*?&quot;)|(\/\/.*$|#.*$)|(\b(?:fn|type|effect|perform|handle|handler|match|let|if|then|else|test|expect|import|module|pub|return|not|and|or|true|false|def|class|pass|elif)\b)|(\b(?:Result|Success|Error|Option|Some|None|Unit|int|bool|string|float|list|State|Action|InvariantCheck)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, str, cm, kw, ty, num) => {
    if (str) return `<span class="tok-str">${str}</span>`;
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightGoLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\//.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;)|(\b(?:package|import|func|type|struct|interface|var|const|if|else|switch|case|default|for|range|return|defer|go|select|chan|map|true|false|nil)\b)|(\b(?:int|int64|float64|bool|string|error|tea\.Model|tea\.Msg|tea\.Cmd|tea\.KeyMsg|lipgloss\.Style|strings\.Builder)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightPythonLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*#/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(#.*$)|(&quot;(?:\\.|[^&])*?&quot;|'(?:\\.|[^'])*?')|(@[A-Za-z_][A-Za-z0-9_.]*)|(\b(?:from|import|class|def|async|await|return|yield|if|elif|else|for|in|while|try|except|finally|with|as|pass|and|or|not|is|lambda|True|False|None|self|property)\b)|(\b(?:int|float|str|bool|list|dict|tuple|App|ComposeResult|Header|Footer|Static|Button|Input|Switch|ProgressBar|ListView|ListItem|VerticalScroll|Horizontal|Container|reactive)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, dec, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (dec) return `<span class="tok-tag">${dec}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightDartLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\//.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;|'(?:\\.|[^'])*?')|(@[A-Za-z_][A-Za-z0-9_]*)|(\b(?:import|export|part|library|as|show|hide|class|extends|with|implements|mixin|enum|typedef|final|const|var|late|required|static|get|set|void|return|if|else|switch|case|default|for|in|while|do|try|catch|finally|throw|async|await|super|this|new|true|false|null)\b)|(\b(?:int|double|num|bool|String|List|Map|Set|Future|Widget|BuildContext|StatelessWidget|StatefulWidget|State|ChangeNotifier|ListenableBuilder|MaterialApp|CupertinoApp|Scaffold|CupertinoPageScaffold|AppBar|CupertinoNavigationBar|Column|Row|Card|FilledButton|CupertinoButton|Text|TextField|Slider|Switch|DropdownButton|LinearProgressIndicator|ListView|SafeArea|ThemeData|ColorScheme|NavigationBar|NavigationDestination|ConsumerWidget|WidgetRef|Notifier|NotifierProvider|ProviderScope|Key|EdgeInsets|SizedBox|CustomPaint|Semantics)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, ann, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (ann) return `<span class="tok-tag">${ann}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightJavaScriptLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*\/\//.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$)|(&quot;(?:\\.|[^&])*?&quot;|'(?:\\.|[^'])*?'|`(?:\\.|[^`])*?`)|(\b(?:import|export|default|from|const|let|var|function|return|if|else|switch|case|break|continue|for|of|in|while|do|try|catch|finally|throw|new|class|extends|super|this|static|get|set|async|await|typeof|instanceof|void|true|false|null|undefined)\b)|(\b(?:document|window|navigator|customElements|HTMLElement|CSSStyleSheet|EventTarget|CustomEvent|MutationObserver|Intl|Math|Object|Array|Map|Set|Promise|JSON|Date|URL|Number|String|Boolean|console)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightPascalLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*(\/\/|\{(?!\$)|\(\*)/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(\/\/.*$|\{(?!\$)[^}]*\}|\(\*[\s\S]*?\*\))|('(?:''|[^'])*')|(\{\$[^}]*\})|(\b(?:unit|program|library|interface|implementation|uses|type|class|record|object|var|const|resourcestring|private|protected|public|published|strict|property|read|write|procedure|function|constructor|destructor|override|virtual|overload|begin|end|if|then|else|case|of|for|to|downto|do|while|repeat|until|try|except|finally|raise|with|in|is|as|and|or|not|xor|div|mod|shl|shr|inherited|Result|Self|True|False|nil)\b)|(\b(?:Integer|Int64|Double|Single|Boolean|string|Char|TObject|TComponent|TForm|TButton|TLabel|TEdit|TMemo|TTrackBar|TCheckBox|TSwitch|TComboBox|TProgressBar|TListBox|TPanel|TStatusBar|TPaintBox|TPageControl|TTabSheet|TTabControl|TTabItem|TStringList|TNotifyEvent|TColor|TAlphaColor|Application|Clipboard|TOpenDialog|TRegistry)\b)|(\b\d+(?:\.\d+)?\b)/gi;

  return escaped.replace(tokenRe, (m, cm, str, dir, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (dir) return `<span class="tok-tag">${dir}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightTclLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*#/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(&quot;(?:\\.|(?!&quot;).)*?&quot;)|((?:^|(?<=;\s*))#.*$)|(\$[A-Za-z_][A-Za-z0-9_]*(?:\([^)]*\))?)|(\b(?:package|require|provide|namespace|eval|export|proc|set|variable|global|upvar|array|expr|if|elseif|else|switch|for|foreach|while|return|source|list|lappend|lreplace|llength|lindex|string|file|join|dirname|puts|bind|pack|grid|place|wm|destroy|winfo|after|clipboard|bell|tk_getOpenFile|tk_messageBox)\b)|(\b(?:ttk::frame|ttk::labelframe|ttk::label|ttk::button|ttk::entry|ttk::scale|ttk::checkbutton|ttk::combobox|ttk::progressbar|ttk::notebook|ttk::style|frame|label|button|entry|scale|checkbutton|listbox|text|canvas|scrollbar)\b)|(\b\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, str, cm, v, kw, ty, num) => {
    if (str) return `<span class="tok-str">${str}</span>`;
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (v) return `<span class="tok-attr">${v}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightLlvmIrLine(rawLine: string): string {
  const escaped = escapeHtml(rawLine);
  if (/^\s*;/.test(rawLine)) {
    return `<span class="tok-cm">${escaped}</span>`;
  }
  const tokenRe =
    /(;.*$)|(c?&quot;(?:\\.|(?!&quot;).)*?&quot;)|(@[A-Za-z0-9_.-]+)|(%[A-Za-z0-9_.-]+)|(![A-Za-z0-9_.-]+)|(\b(?:source_filename|target|datalayout|triple|define|declare|dso_local|internal|private|external|linkonce_odr|weak_odr|constant|global|unnamed_addr|align|type|attributes|ccc|fastcc|coldcc|swiftcc|win64cc|nounwind|readonly|readnone|optnone|noinline|mustprogress|minsize|optsize|inbounds|nsw|nuw|exact|to|label|null|true|false|undef|poison|zeroinitializer|alloca|load|store|getelementptr|add|sub|mul|sdiv|udiv|srem|urem|fadd|fsub|fmul|fdiv|and|or|xor|shl|lshr|ashr|icmp|fcmp|eq|ne|slt|sle|sgt|sge|ult|ule|ugt|uge|select|phi|br|switch|ret|call|tail|invoke|unreachable|zext|sext|trunc|bitcast|sitofp|uitofp|fptosi|fptoui|extractelement|insertelement|shufflevector|extractvalue|insertvalue)\b)|(\b(?:void|ptr|i1|i8|i16|i32|i64|i128|half|float|double|x86_fp80|metadata|token)\b)|(\b-?\d+(?:\.\d+)?\b)/g;

  return escaped.replace(tokenRe, (m, cm, str, glob, ssa, meta, kw, ty, num) => {
    if (cm) return `<span class="tok-cm">${cm}</span>`;
    if (str) return `<span class="tok-str">${str}</span>`;
    if (glob) return `<span class="tok-fn">${glob}</span>`;
    if (ssa) return `<span class="tok-attr">${ssa}</span>`;
    if (meta) return `<span class="tok-cm">${meta}</span>`;
    if (kw) return `<span class="tok-kw">${kw}</span>`;
    if (ty) return `<span class="tok-type">${ty}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return m;
  });
}

export function highlightCodeLine(language: string, rawLine: string): string {
  switch (language) {
    case 'llvm':
    case 'llvm_ir':
    case 'll':
      return highlightLlvmIrLine(rawLine);
    case 'lean':
      return highlightLeanLine(rawLine);
    case 'html':
      return highlightHtmlLine(rawLine);
    case 'js':
    case 'javascript':
      return highlightJavaScriptLine(rawLine);
    case 'css':
    case 'tcss':
      return highlightCssLine(rawLine);
    case 'pascal':
    case 'delphi':
      return highlightPascalLine(rawLine);
    case 'tcl':
    case 'tk':
    case 'tcltk':
      return highlightTclLine(rawLine);
    case 'vue':
    case 'svelte':
      return highlightVueOrSvelteLine(rawLine);
    case 'tsx':
    case 'typescript':
    case 'ts':
      return highlightTsxLine(rawLine);
    case 'csharp':
      return highlightCSharpLine(rawLine);
    case 'vbnet':
    case 'vb':
    case 'vb6':
      return highlightVbLine(rawLine);
    case 'osprey':
      return highlightOspreyLine(rawLine);
    case 'dart':
      return highlightDartLine(rawLine);
    case 'go':
      return highlightGoLine(rawLine);
    case 'python':
      return highlightPythonLine(rawLine);
    case 'rust':
      return highlightRustLine(rawLine);
    case 'xaml':
    case 'xml':
      return highlightXamlLine(rawLine);
    case 'cpp':
    case 'c':
    case 'objc':
      return highlightCppLine(rawLine);
    case 'swift':
      return highlightSwiftLine(rawLine);
    case 'java':
    case 'kotlin':
      return highlightJavaKotlinLine(rawLine);
    case 'actionscript':
      return highlightActionScriptLine(rawLine);
    case 'qml':
    case 'blueprint':
      return highlightQmlLine(rawLine);
    case 'asm':
      return highlightAsmLine(rawLine);
    case 'cobol':
      return highlightCobolLine(rawLine);
    case 'fortran':
      return highlightFortranLine(rawLine);
    default:
      return escapeHtml(rawLine);
  }
}
