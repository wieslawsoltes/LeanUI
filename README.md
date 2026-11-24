# LeanUI

**Lean 4 spec-driven UI framework, static verifier, code generator, and graph-based WYSIWYG IDE for Views and ViewModels.**

## Monorepo Structure

```text
LeanUI/
├── apps/
│   └── studio/              # @leanui/studio — Vite + TypeScript WYSIWYG graph builder IDE
├── packages/
│   ├── core/                # @leanui/core — Typed graph model, expression engine (lexer/parser/eval/typecheck/transpiler), presets
│   ├── verifier/            # @leanui/verifier — Lean 4-style static verifier (port types, cycles, expr types, invariant proofs)
│   ├── codegen/             # @leanui/codegen — Dual Lean 4 (.lean) + Standalone HTML/JS (.html) code generators & highlighters
│   └── cli/                 # @leanui/cli — CLI compiler to verify & emit .lean / .html specs from presets or JSON graphs
├── lean/                    # Lean 4 Lake project (LeanUI core library + generated verified Examples)
│   ├── lakefile.toml
│   ├── lean-toolchain
│   ├── LeanUI.lean
│   ├── LeanUI/
│   │   ├── VNode.lean       # Typed declarative VNode AST
│   │   ├── ViewModel.lean   # UISpec record + multi-step invariant preservation theorems
│   │   └── CodeGen.lean     # Lean 4 HTML document emitter
│   └── Examples/            # Generated BoundedCounter, CartCalculator, ValidatedForm Lean 4 specs
└── examples/                # Generated standalone runnable HTML/JS apps for the 3 presets
```

## Quick Start

```bash
# Install workspace dependencies
npm install

# Build all packages & Studio app
npm run build

# Run unit tests across @leanui/core, @leanui/verifier, and @leanui/codegen
npm test

# Verify all presets and regenerate lean/Examples/*.lean & examples/*.html
npm run generate:examples

# Run LeanUI Studio dev server (http://localhost:5173)
npm run dev
```

## Lean 4 Verification (Optional Local Toolchain)

If you have [elan / Lean 4](https://leanprover-community.github.io/get_started.html) installed, you can type-check and build the formal `LeanUI` library and generated examples directly with Lake:

```bash
cd lean
lake build
```
