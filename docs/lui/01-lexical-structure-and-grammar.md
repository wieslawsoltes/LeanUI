# Chapter 1 · Lexical Structure, Tokens & Complete EBNF Grammar

This chapter specifies the exact lexical and syntactic grammar implemented by `packages/core/src/lang/ast.ts`, `lexer.ts`, and `parser.ts`. Every position is tracked in **0-based LSP UTF-16 coordinates** (`{ line, character, offset }`) for exact editor diagnostics, source mapping, and refactoring.

<!-- diagram: lui-syntax-anatomy | Anatomy of a .lui Program: Comments, Graph Wrapper, First-Class & Prefixed Declarations, Typed Wires, Value Literals & Annotations -->

---

## 1. Character Encoding & Whitespace

- Source files are **UTF-8** encoded with canonical extension **`.lui`**.
- Whitespace characters (`' '`, `'\t'`, `'\r'`, `'\n'`) separate tokens and are ignored by the parser, except that **newlines terminate unquoted shorthand expressions** after `=` (see [Section 5.3](#53-shorthand-rhs-capture-rules)).
- Line endings (`\n` and `\r\n`) are handled identically; `computeLineStarts` indexes every `\n` for O(log N) offset-to-LSP-position conversion.

---

## 2. Comments

`.lui` supports four familiar comment styles — matching both **Lean 4** and **C / TypeScript** conventions:

| Style | Syntax | Scope | Notes |
| :--- | :--- | :--- | :--- |
| **Lean 4 Line Comment** | `-- comment text` | Until `\n` | Canonical style emitted by `printSpecGraphToLui` |
| **C-Style Line Comment** | `// comment text` | Until `\n` | Accepted interchangeably everywhere |
| **Lean 4 Block Comment** | `/- block comment -/` | Multi-line | Unterminated block comment reports `LUI001` |
| **C-Style Block Comment** | `/* block comment */` | Multi-line | Unterminated block comment reports `LUI001` |

> [!NOTE]
> Any comments appearing **before** the `graph` keyword (or before the first statement in a headerless file) are captured in `LuiProgramAst.headerComments` and automatically preserved by `formatLuiSource`.

---

## 3. Lexical Tokens (`LuiTokenKind`)

The zero-dependency lexer (`tokenizeLui`) emits **19 distinct token kinds**:

| Token Kind | Examples | Description |
| :--- | :--- | :--- |
| `keyword` | `graph`, `state`, `view`, `wire`, `lean_theorem` | One of the 15 structural keywords in `LUI_KEYWORDS` |
| `ident` | `count`, `RootCard`, `st_count`, `btn-save` | Identifiers starting with `[A-Za-z_$]`, continuing with `[A-Za-z0-9_$-]` (stops before `->` or `--`) |
| `string` | `"Hello\nWorld"`, `"\u03bb Prove"` | Double-quoted strings supporting `\n`, `\r`, `\t`, `\"`, `\\`, `\uXXXX` |
| `number` | `0`, `-42`, `3.14`, `1.5e-3` | Signed/unsigned integers, decimals, and scientific notation |
| `boolean` | `true`, `false` | Boolean literals (also in `LUI_KEYWORDS`) |
| `null` | `null` | Null literal (also in `LUI_KEYWORDS`) |
| `decorator` | `@id`, `@size`, `@cat`, `@` (implicit `pos`) | Leading `@` followed by optional identifier; bare `@` before `(` parses as `@pos` |
| `arrow` | `->` | Directed wire operator from output port to input port |
| `assign` | `=`, `:=` | Shorthand assignment operator (`=` and Lean-style `:=` are both accepted!) |
| `colon` | `:` | Type annotation separator and object/property key-value separator |
| `comma` | `,` | Optional separator in property blocks, objects, arrays, and annotation argument lists |
| `dot` | `.` | Node-to-port separator in `wire` declarations (`node.port`) |
| `lbrace` / `rbrace` | `{`, `}` | Graph body, property block, and object literal delimiters |
| `lbracket` / `rbracket` | `[`, `]` | Array literal delimiters |
| `lparen` / `rparen` | `(`, `)` | Annotation argument list delimiters |
| `comment` | `-- ...`, `/- ... -/` | Stored in `LuiLexResult.comments` (used for semantic tokens & header preservation) |
| `unknown` | `+`, `*`, `<=`, `≤`, `∀` | Non-structural symbol tokens preserved for free-form shorthand expressions (`= count * 2`) |
| `eof` | *(end of file)* | Sentinel token marking end of input |

### 3.1 Reserved Keywords (`LUI_KEYWORDS`)

All **18** keywords recognized by the lexer:

```text
graph        meta         wire
state        computed     predicate    action       invariant    proof_rule
lean_type    lean_def     lean_theorem
view         atomic       node
true         false        null
```

> [!TIP]
> Because `expectIdentOrString` accepts identifiers, strings, and keywords in **name**, **property key**, and **port** positions, property keys like `node`, `action`, `state`, or `type` work naturally inside `{ ... }` blocks without requiring quotes. Quote identifiers with double quotes (e.g., `"My Counter"` or `"line-1"`) whenever a name contains spaces or special characters.

### 3.2 String Escapes & Number Literals

- **String Escapes**: `\n` (newline), `\r` (CR), `\t` (tab), `\"` (quote), `\\` (backslash), `\uXXXX` (4-hex Unicode code unit). Any unclosed `"` before EOF records diagnostic **`LUI001`** (`Unterminated string literal`).
- **Numbers**: Match `/^-?[0-9]+(\.[0-9]+)?([eE][+-]?[0-9]+)?/`. A leading `-` is lexed as a negative number only when immediately followed by a digit (`-10`); otherwise `-` followed by `>` is `arrow` (`->`) and `--` is a line comment.

---

## 4. Complete EBNF Grammar

```ebnf
Program        ::= HeaderComment* GraphHeader? Statement* "}"? EOF

GraphHeader    ::= "graph" IdentOrStr "{"

Statement      ::= NodeDecl
                 | WireDecl
                 | MetaBlock

MetaBlock      ::= "meta" PropBlock

NodeDecl       ::= FirstClassDecl
                 | PrefixedDecl

FirstClassDecl ::= FirstClassKw IdentOrStr TypeAnnot? ShorthandRhs? PropBlock? Annotation*

FirstClassKw   ::= "state" | "computed" | "predicate" | "action"
                 | "invariant" | "proof_rule"
                 | "lean_type" | "lean_def" | "lean_theorem"

PrefixedDecl   ::= ("view" | "atomic" | "node") NodeKind IdentOrStr
                   TypeAnnot? ShorthandRhs? PropBlock? Annotation*

NodeKind       ::= IdentOrStr      (* Must match one of 246 registered NodeKinds; else LUI003 *)

TypeAnnot      ::= ":" TypeToken+  (* Same-line tokens until '=', ':=', '{', '@', or '}' *)

ShorthandRhs   ::= ("=" | ":=") (StringLiteral | RawInlineExpr)

WireDecl       ::= "wire" IdentOrStr "." IdentOrStr "->" IdentOrStr "." IdentOrStr Annotation*

PropBlock      ::= "{" (PropEntry ","?)* "}"
PropEntry      ::= IdentOrStr (":" | "=" | ":=") Value

Annotation     ::= "@" Ident? ( "(" (Value ("," Value)*)? ")" )?

Value          ::= StringLiteral
                 | NumberLiteral
                 | "true" | "false" | "null"
                 | IdentOrKeyword
                 | ArrayLiteral
                 | ObjectLiteral

ArrayLiteral   ::= "[" (Value ("," | Newline)?)* "]"
ObjectLiteral  ::= "{" (IdentOrStr (":" | "=" | ":=") Value ","?)* "}"

IdentOrStr     ::= IDENT | STRING | KEYWORD | BOOLEAN | NULL
```

---

## 5. Subtle Parser Rules You Should Know

### 5.1 Optional `graph { ... }` Wrapper (Snippet Mode)

While canonical files wrap declarations in `graph MyApp { ... }`, the parser also supports **wrapperless snippets** (useful for quick scratchpads, embedded code blocks, or partial paste buffers). When omitted, `ast.title` defaults to `"UntitledGraph"`:

```lui
state count : Nat = 0 @id(st_count)
invariant ok = count <= 10 @id(inv_ok)
wire st_count.val -> inv_ok.check
```

### 5.2 Flexible Property & Array Punctuation

- Inside `{ ... }` property blocks and object literals, **commas are optional** — newline-separated properties are canonical, while single-line `{ tag: "p", staticText: "Hi" }` is equally valid.
- Both `:` and `=` / `:=` are accepted between property keys and values (`label: "Save"` or `label = "Save"`).
- Inside `[ ... ]` array literals, items may be separated by commas **or** newlines.

### 5.3 Shorthand RHS Capture Rules

When you write `=` (or `:=`) after a declaration name or type annotation:
1. If the RHS is a **single double-quoted string** on that line (e.g., `state title : String = "Hello" @id(s1)`), it is decoded with full escape processing (`shorthandValue.kind === 'string'`).
2. Otherwise, the parser captures the **exact raw source slice** up to the first:
   - End of the current line (`\n`),
   - `@` decorator token (so `computed dbl : Nat = count * 2 @id(c1)` stops cleanly before `@id(c1)`!),
   - `{` property block start, or
   - `}` enclosing block end.

This allows arbitrary mathematical and JavaScript/Lean expressions (`count < 10 ? count + 1 : count`, `a <= b && b <= 100`, `x + 0 = x`) to be written unquoted without escaping!

> [!WARNING]
> If an unquoted shorthand expression contains `@`, `{`, `}`, newlines, double quotes `"`, or comment openers (`--`, `//`, `/*`, `/-`), wrap it in double quotes (`"..."`) or place it inside a `{ expr: "..." }` property block. The canonical printer (`isSafeBareExpr`) handles this automatically.

### 5.4 Resilient Error Recovery (LSP Safety)

To guarantee live IntelliSense, hover cards, and semantic highlighting never crash mid-keystroke:
- Unrecognized tokens inside `graph { ... }` emit `LUI002` and advance by one token instead of aborting.
- Missing `:` inside a property block reports `LUI002` and still parses the property value so subsequent properties remain intact.
- Missing `}` or `]` or `)` records `LUI002` and synthesizes a closed AST node so `compileLuiToSpecGraph` still produces a valid `LuiSourceMap` and symbol outline.

---

## Next Chapter

Continue to **[Chapter 2 · Declarations, Annotations & All 246 NodeKinds](./02-declarations-annotations-and-all-246-nodes.md)** →
