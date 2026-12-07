# Mathematical Notation & Proof Workbench

LeanUI renders formal proofs, invariants, Hoare triples, Lean 4 theorems, and tactic states in **publication-grade mathematical notation** — inspired by the Osprey Proof Workbench and rendered natively via **W3C Presentation MathML Core** with zero external CDN dependencies.

$$
\forall (s : \mathrm{ViewModel}) (a : \mathrm{Action}),\; \mathrm{Invariant}(s) \to \mathrm{Invariant}(\mathrm{update}\;s\;a)
$$

---

## Why Native Mathematical Notation in Proofs?

Reading formal specifications purely as ASCII code obscures algebraic structure, nested quantifiers, fractions, piecewise cases, and natural-deduction derivations. LeanUI parses every Lean 4 theorem, ViewModel invariant, `lean_def` body, Hoare triple, and LaTeX formula into a single semantic **Math AST** (`@leanui/core` `math-notation`), rendering five synchronized views from one source of truth:

1. **W3C Presentation MathML Core (`<math>`)** — Native browser vector typesetting for fractions ($\frac{n(n+1)}{2}$), square/nth roots ($\sqrt{b^2 - 4ac}$), big operators ($\sum_{i=1}^{n} i$, $\prod$, $\int$, $\lim$), blackboard sets ($\mathbb{N}, \mathbb{Z}, \mathbb{Q}, \mathbb{R}, \mathbb{B}, \mathbb{P}$), Greek symbols, set-builder notation, piecewise braces, and Hoare triples.
2. **Canonical LaTeX (`.tex`)** — One-click **TeX** copy on every theorem card and full publication `.tex` paper export (`amsmath`, `amssymb`, `amsthm`, `bussproofs`).
3. **Unicode Pretty Math** — Compact single-line notation displayed directly on graph canvas cards (`lean_theorem`, `lean_def`, `invariant`, `proof_rule`).
4. **Gentzen Natural Deduction Trees & Fitch Boxed Proofs** — Real horizontal inference bars and numbered vertical scope derivations.
5. **Accessible Spoken Math (`aria-label`)** — Every `<math>` element carries human-readable spoken mathematics and `<annotation encoding="application/x-tex">` semantics.

---

## Notation Display Modes (`∑ Math` | `∑+λ Split` | `λ Lean` | `TeX`)

At the top of the **`✓ Proofs`** panel, switch the **Notation** control at any time — your selection applies live across Matrix, Math Sheet, Blueprint, Proof Tree, Infoview, and Induction, and is persisted in **IDE State & Snapshot Manager** snapshots:

| Mode | Display | Best For |
| :--- | :--- | :--- |
| **`∑ Math`** *(default)* | Native W3C MathML typeset notation | Reading proofs like a mathematics paper (Osprey Proof Workbench style) |
| **`∑+λ Split`** | Typeset MathML paired with raw Lean 4 syntax | Auditing exact Lean 4 identifiers alongside mathematical notation |
| **`λ Lean`** | Raw Lean 4 kernel source syntax | Copying Lean 4 expressions verbatim |
| **`TeX`** | Canonical LaTeX markup | Pasting formulas into papers, Overleaf, or Markdown articles |

---

## All 6 Proof Workbench Views

The **`✓ Proofs`** panel integrates six complementary views over the same verified specification:

1. **`Matrix`**: All built-in theorems, user `lean_theorem` nodes, and `proof_rule` Hoare triples ($\{P\}\;\mathsf{.Action}\;\{Q\}$) rendered in live mathematical notation with one-click `TeX` copy, `◫` Proof Tree, `▶` Infoview, and `λ` Lean jump actions.
2. **`∑ Math Sheet`**: Publication-grade specification & proof paper showing:
   - Formal State Space $\mathcal{S}$, Initial State $s_0$, Invariant Predicate $I(s)$, and verified `lean_def` definitions (with real piecewise curly braces and fractions).
   - Switchable proof presentation styles: **Gentzen Bars** (horizontal inference rules), **Fitch Box** (numbered vertical-bar scope proofs), or **Textbook** (prose steps + $\blacksquare$ Q.E.D.).
   - Export toolbar: **Copy `.tex`**, **Download `.tex` Paper**, and **Download Standalone MathML `.html` Paper**.
   - **Interactive Math Notation Sandbox & Symbol Palette**: Type any Lean 4 or LaTeX expression, pick curated presets, or click symbols ($\forall, \exists, \land, \lor, \neg, \to, \leftrightarrow, \le, \ge, \neq, \in, \subseteq, \mathbb{N}, \mathbb{Z}, \mathbb{R}, \frac{a}{b}, \sqrt{x}, \sum, \vdash, \{P\}\;c\;\{Q\}$) to inspect live MathML, LaTeX, Unicode, and Spoken A11y output.
3. **`Blueprint`**: Interactive 4-stage SVG theorem dependency DAG (`Static Gate → Base Proofs → Induction & Rules → Lean 4 Kernel QED`) with typeset formula detail box.
4. **`Proof Tree`**: Toggle between **Gentzen** horizontal inference-bar trees and **Paperproof** nested scope cards, with click-to-focus on canvas nodes.
5. **`Infoview`**: Line-by-line Lean 4 tactic stepper (`◀ Prev`, `▶ Auto-Step`, `Next ▶`) rendering hypotheses (`+` diffs) and turnstile goals ($\vdash$) in typeset MathML.
6. **`Induction`**: Visual state-space safety envelope showing Base Case $I(s_0)$, Inductive Step $\forall s, a.\, I(s) \to I(\mathrm{update}\;s\;a)$, and Universal Trace Safety $\forall \tau : \mathrm{List}\;\mathrm{Action}.\, I(\mathrm{runActions}\;s_0\;\tau)$.

---

## Supported Lean 4 & LaTeX Mathematical Syntax

LeanUI's recursive-descent parser (`parseMathNotation`) accepts both **Lean 4 / LeanUI expressions** and **standard LaTeX math** interchangeably:

| Construct | Lean 4 / LeanUI Input | LaTeX Input | Typeset Output |
| :--- | :--- | :--- | :--- |
| Universal / Existential | `∀ (s : ViewModel), P s` | `\forall x \in \mathbb{N}, P(x)` | $\forall x \in \mathbb{N}, P(x)$ |
| Fractions | `(n * (n + 1)) / 2` | `\frac{n \cdot (n + 1)}{2}` | $\frac{n \cdot (n + 1)}{2}$ |
| Roots & Powers | `sqrt(b^2 - 4 * a * c)` | `\sqrt{b^2 - 4ac}` | $\sqrt{b^2 - 4 \cdot a \cdot c}$ |
| Big Operators | `sum(i, 1, n, i)` | `\sum_{i=1}^{n} i` | $\sum_{i=1}^{n} i$ |
| Piecewise Cases | `if x < lo then lo else x` | `\begin{cases} lo & x < lo \\ x & \text{otherwise} \end{cases}` | $\begin{cases} lo & \text{if } x < lo \\ x & \text{otherwise} \end{cases}$ |
| Hoare Triple | `{ potential >= 10 } .Transfer { k + p = 100 }` | `\{P\}\;c\;\{Q\}` | `{ potential ≥ 10 } .Transfer { k + p = 100 }` |
| Set Builder | `{ s : ViewModel \| 0 ≤ s.count ∧ s.count ≤ 10 }` | `\{s \in \mathbb{V} \mid I(s)\}` | $\{ s : \mathrm{ViewModel} \mid 0 \le s.\mathrm{count} \land s.\mathrm{count} \le 10 \}$ |
| Blackboard Sets | `Nat`, `Int`, `Rat`, `Real`, `Bool`, `Prop` | `\mathbb{N}, \mathbb{Z}, \mathbb{Q}, \mathbb{R}, \mathbb{B}, \mathbb{P}` | $\mathbb{N}, \mathbb{Z}, \mathbb{Q}, \mathbb{R}, \mathbb{B}, \mathbb{P}$ |

---

## Studio-Wide Integration

Mathematical notation is active throughout LeanUI Studio — not only inside the Proofs panel:

- **Graph Canvas Nodes**: `lean_theorem`, `lean_def`, `invariant`, and `proof_rule` cards display pretty mathematical Unicode notation right on the canvas.
- **Node Inspector**: Editing an `invariant`, `proof_rule`, `lean_def`, or `lean_theorem` displays a **Live MathML Preview** (`∑ Live Math Notation`) with a clickable **Symbol Palette** and **TeX** copy button right below the text area.
- **Visual Logic & Tactic Editor (`ƒ`)**: The footer shows a live **`∑ Math:`** MathML rendering alongside the compiled expression and Lean 4 code.
- **Documentation Portal**: Both inline `$...$` formulas and display `$$...$$` / ```` ```math ```` blocks compile into native W3C MathML at docs build time.

---

## Built-In Showcase Samples

Open the **Sample Gallery** (`File → Open Sample`) and try these dedicated mathematical proof presets:

1. **`Mathematical Proof Workbench (MathML, Gentzen & Fitch)`** (`math_proof_workbench`):
   - Features Gaussian triangular sum $T(n) = \frac{n(n+1)}{2}$, piecewise `clampBounds`, mechanical energy conservation $K + P = 100$, and a Hoare triple rule `{ potential ≥ 10 } .TransferEnergy { K + P = 100 }`.
2. **`Osprey Verified Math & Escrow Proof Lab`** (`osprey_verified_math_lab`):
   - Directly modeled on Osprey's *mathematics in, verified Osprey out* workflow, combining Lean 4 escrow conservation proofs $(b + \Delta) + (e - \Delta) = b + e$, piecewise `safetyMargin`, and zero-boilerplate Osprey native verification codegen.
3. **`Lean 4 Proof & App Workbench`** (`lean_workbench`):
   - Quota saturation `safeConsume` with monotonicity and upper-bound theorems verified end-to-end by Lean 4.

---

## Programmatic API (`@leanui/core`)

```ts
import {
  parseMathNotation,
  renderMathML,
  renderLatex,
  renderUnicodeMath,
  renderSpokenMath,
  buildMathProofSheet,
  exportProofSheetLatex,
  exportProofSheetHtml
} from '@leanui/core';

const ast = parseMathNotation('∀ (n : Nat), 2 * triangularSum n ≤ n * (n + 1)');
const mathml = renderMathML(ast, { display: 'block' });
const latex = renderLatex(ast);
const spoken = renderSpokenMath(ast);

const sheet = buildMathProofSheet(specGraph, { kernelVerified: true });
const texPaper = exportProofSheetLatex(sheet);
const htmlPaper = exportProofSheetHtml(sheet);
```
