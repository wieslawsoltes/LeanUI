# LeanUI

**Lean 4 spec-driven UI framework, formal theorem verifier (in-browser Lean 4 WASM + native Lean 4), multi-target code generator, and graph-based WYSIWYG IDE for Views and ViewModels.**

## Monorepo Structure

```text
LeanUI/
├── .github/workflows/pages.yml  # Zero-server GitHub Pages CI deploy (bundles Lean 4 WASM Init assets)
├── apps/
│   └── studio/                  # @leanui/studio — Vite + TypeScript WYSIWYG IDE (works 100% statically on GitHub Pages)
├── packages/
│   ├── core/                    # @leanui/core — Typed graph model, expression engine (lexer/parser/eval/typecheck/transpiler), presets
│   ├── verifier/                # @leanui/verifier — Instant Lean 4-style static verifier & bounded invariant checker
│   ├── codegen/                 # @leanui/codegen — Multi-target codegen: Lean 4 (.lean), Standalone HTML/JS (.html), React (.tsx)
│   ├── lean-wasm/               # @leanui/lean-wasm — Real Lean 4 WebAssembly kernel running 100% client-side in a Web Worker
│   ├── lean-server/             # @leanui/lean-server — Optional local native Lean 4 bridge (`lake env lean --json`)
│   └── cli/                     # @leanui/cli — CLI compiler & formal verifier (`--lean-dir`, `--html-dir`, `--tsx-dir`, `--verify-lean`)
├── lean/                        # Real Lean 4 Lake project (core library, verified examples, and Lean-native HTML/JS compiler)
│   ├── lakefile.toml
│   ├── lean-toolchain           # leanprover/lean4:v4.14.0
│   ├── LeanUI.lean
│   ├── Main.lean                # Lean-native reactive HTML/JS emitter (`npm run codegen:lean`)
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

# Fetch Lean 4 WASM Init assets (~47.7 MiB compressed, gitignored) for client-side browser proofs
npm run fetch:lean-wasm

# Build all TypeScript packages & LeanUI Studio
npm run build

# Verify all presets and regenerate Lean 4 specs, HTML apps, and React TSX components
npm run generate:examples

# Formally verify with native Lean 4 (`lake build`) and compile standalone HTML directly from Lean 4
npm run codegen:lean

# Run all unit & real Lean 4 compiler integration tests
npm test

# Start LeanUI Studio (http://localhost:5173) — supports both Browser Lean 4 WASM & Native Lean 4
npm run dev
```

## Zero-Server GitHub Pages Deployment

LeanUI Studio runs **real Lean 4 kernel theorem proving 100% client-side on GitHub Pages with zero backend services**:
- Uses `apps/studio/public/coi-serviceworker.js` to enable `SharedArrayBuffer` automatically on static GitHub Pages.
- Uses `base: './'` in Vite so assets resolve under both root domains and `/<repo>/` project subpaths.
- Lazy-loads the 47.7 MiB `Init`-only Lean 4 WebAssembly kernel (`@leanui/lean-wasm`) in a persistent Web Worker on first click of **λ Prove in Lean 4** (~0.9s first proof, ~0.38s warm proofs).
- `.github/workflows/pages.yml` builds, tests, caches/fetches `lean-wasm`, and deploys `apps/studio/dist` automatically on push to `main`.
