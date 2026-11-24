# LeanUI

**Lean 4 spec-driven UI framework, formal theorem verifier, multi-target code generator, and graph-based WYSIWYG IDE for Views and ViewModels.**

## Monorepo Structure

```text
LeanUI/
├── apps/
│   └── studio/                  # @leanui/studio — Vite + TypeScript WYSIWYG graph IDE with real Lean 4 proof bridge
├── packages/
│   ├── core/                    # @leanui/core — Typed graph model, expression engine (lexer/parser/eval/typecheck/transpiler), presets
│   ├── verifier/                # @leanui/verifier — Instant Lean 4-style static verifier & bounded invariant checker
│   ├── codegen/                 # @leanui/codegen — Multi-target codegen: Lean 4 (.lean), Standalone HTML/JS (.html), React (.tsx)
│   ├── lean-server/             # @leanui/lean-server — Real Lean 4 compiler bridge (`lake env lean --json`), HTTP API & Vite plugin
│   └── cli/                     # @leanui/cli — CLI compiler & formal verifier (`--lean-dir`, `--html-dir`, `--tsx-dir`, `--verify-lean`)
├── lean/                        # Real Lean 4 Lake project (core library, verified examples, and native HTML/JS codegen binary)
│   ├── lakefile.toml
│   ├── lean-toolchain           # leanprover/lean4:v4.14.0
│   ├── LeanUI.lean
│   ├── Main.lean                # `lake exe leanui-codegen` native Lean 4 HTML/JS compiler
│   ├── LeanUI/
│   │   ├── Expr.lean            # Deep-embedded Lean 4 expression AST & JS compiler
│   │   ├── VNode.lean           # Typed VNode S A & ReactiveVNode ASTs
│   │   ├── ViewModel.lean       # UISpec record + inductive `reachable_preserves_inv` theorem + ReactiveAppSpec
│   │   └── CodeGen.lean         # Lean 4 static & full reactive HTML/CSS/JS emitters
│   └── Examples/                # Generated & machine-checked BoundedCounter, CartCalculator, ValidatedForm Lean 4 specs
└── examples/
    ├── *.html                   # Generated standalone HTML/JS apps (via @leanui/cli)
    ├── react/*.tsx              # Generated typed React + TypeScript components (via @leanui/cli)
    └── lean-compiled/*.html     # Standalone HTML/JS apps compiled directly by Lean 4 (`npm run codegen:lean`)
```

## Quick Start

```bash
# Install workspace dependencies
npm install

# Build all TypeScript packages & LeanUI Studio
npm run build

# Verify all presets and regenerate Lean 4 specs, HTML apps, and React TSX components
npm run generate:examples

# Formally verify with Lean 4 (`lake build`) and compile standalone HTML directly from Lean 4
npm run codegen:lean

# Run all unit & real Lean 4 compiler integration tests
npm test

# Start LeanUI Studio with the live Lean 4 proof bridge (http://localhost:5173)
npm run dev
```

## Studio Capabilities

- **Interactive Typed Node Graph**: ViewModel (`State`, `Computed`, `Action`, `Invariant`) and View (`Container`, `Text`, `Input`, `Button`) layers with live Bezier wiring, layered auto-layout, editable app title, Undo/Redo (`Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`), and `.leanui.json` graph Save/Load.
- **Dual Verification**: Instant browser-side static verifier (`@leanui/verifier`) plus one-click **λ Prove in Lean 4** running the real Lean 4 kernel (`lake env lean --json`) via `@leanui/lean-server`.
- **Multi-Target Code Generation**: Live preview & export for **Lean 4 Spec (`.lean`)**, **Standalone HTML/JS (`.html`)**, and **React + TypeScript (`.tsx`)**.
