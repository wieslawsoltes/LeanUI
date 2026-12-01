# Universal Atomic Blocks & Copy-on-Write Prototype Registry Reference

Technical specification for **Mandatory Rule 8**: LeanUI's universal atomic stratification (**43 Tier 0 Atomic Primitives** + **117 Atomic-Backed Complex Blocks** = **160 Total Node Kinds**), large-scale O(1) **`AtomicBlockPrototypeRegistry`**, Copy-on-Write (`CoW`) on-the-fly editing & cloning, sparse overrides, reusable variant forking, **`COW001`–`COW003` & `ATM004`** verifier rules, and 5-target CodeGen parity.

<!-- diagram: tut5-step2-cow-clone-on-the-fly | Universal Atomic Block Engine: 43 Tier 0 Atoms, 117 Frozen Canonical Prototypes & Copy-on-Write On-The-Fly Cloning -->

---

## 1. The 8 Final Tier 0 Atomic Primitives (`152` → `160` Exact Kinds)

| Kind | Category | Inputs | Outputs | Key Fields |
| :--- | :--- | :--- | :--- | :--- |
| `fsm_state_atom` | `viewmodel` | `prev : FsmAtom \| Event` | `atom : FsmAtom`, `active : Bool` | `stateKey`, `eventName`, `targetState`, `guardExpr` (ƒ), `isInitial`, `isTerminal` |
| `query_op_atom` | `data` | `source : List \| QueryOp \| DataSchema` | `op : QueryOp`, `rows : List` | `opKind` (`filter\|sort\|project\|join\|aggregate\|limit\|map`), `fieldExpr`, `conditionExpr` (ƒ), `direction`, `limitCount` |
| `style_prop_atom` | `design` | `chain : StyleProp \| Style` | `prop : StyleProp`, `style : Style` | `propKind` (`bg\|fg\|padding\|radius\|font_size\|border\|shadow\|i18n_entry\|token_alias`), `propKey`, `propValue`, `locale` |
| `ui_event_atom` | `design` | `target : VNode \| AnyValue` | `evt : UiEvent`, `event : Event` | `eventKind` (`click\|input\|change\|keydown\|pointer\|aria_attr\|state_bind`), `targetPort`, `handlerExpr` (ƒ), `ariaRole` |
| `chart_series_atom` | `design` | `data : List \| MathSignal \| Nat \| Int` | `mark : ChartMark` | `markKind` (`bar_mark\|line_mark\|point_mark\|arc_slice\|axis_tick\|legend_item`), `seriesKey`, `valueExpr`, `colorHex` |
| `lean_axiom_atom` | `lean` | `ctx : LeanAtom \| LeanDecl` | `atom : LeanAtom`, `decl : LeanDecl` | `atomKind` (`term\|hypothesis\|tactic_step\|axiom\|field_decl\|ctor_decl`), `symbolName`, `leanExpr`, `tacticHint` |
| `audio_sample_atom` | `design` | `in : AudioSignal \| MathSignal` | `out : AudioSignal` | `atomKind` (`pcm_frame\|biquad_tap\|delay_line\|cue_marker\|fft_bin`), `sampleRateHz`, `paramExpr`, `gainDb` |
| `video_frame_atom` | `design` | `in : VideoStream \| DrawCmd` | `out : VideoStream` | `atomKind` (`keyframe\|rgba_layer\|blend_pass\|chroma_mask\|timecode_cue`), `frameIndex`, `opacityExpr`, `blendMode` |

---

## 2. Large-Scale O(1) `AtomicBlockPrototypeRegistry` API (`packages/core/src/atomic/index.ts`)

| API | Complexity | Description |
| :--- | :--- | :--- |
| `isAtomicNodeKind(kind)` / `isComplexNodeKind(kind)` | `O(1)` | Classifies every `NodeKind` against `TIER0_ATOMIC_NODE_KINDS` (`43` atomic / `117` complex). |
| `getCanonicalAtomicPrototype(kind)` | `O(1)` amortized | Lazily constructs and deep-freezes (`Object.freeze`) the pure Tier 0 Atomic blueprint `proto:<kind>` for any complex kind. |
| `registry.attachReference(node, protoId?)` | `O(1)` memory | Links a complex node to a shared immutable prototype via `node.atomicBlockRef` (`~60 bytes`, zero graph duplication). |
| `resolveEffectiveAtomicGraph(node)` | `O(1)` cached | WeakMap + version-keyed memoized lookup returning custom CoW graph, sparse-patched prototype, or shared frozen prototype. |
| `cloneComplexBlockOnTheFly(node)` | `O(a)` local | Copy-on-Write clone: creates mutable `customAtomicGraph` on `node.atomicBlockRef` while preserving `clonedFromId` & frozen original untouched. |
| `registry.applySparseOverride(node, atomId, patch)` | `O(k)` memory | Patches a single atom inside a complex block lazily without duplicating the full graph. |
| `diffAtomicBlockAgainstReference(node)` | `O(a)` | Computes exact `addedAtomIds`, `modifiedAtomIds`, `removedAtomIds`, `isCloned`, and `referencePrototypeId`. |
| `forkComplexBlockAsReusableVariant(node, name)` | `O(a)` once, `O(1)` reuse | Promotes an edited complex block into an immutable custom prototype `proto:custom:<slug>` shareable across 10,000+ nodes! |
| `resetComplexBlockToReference(node)` | `O(1)` | Drops the Copy-on-Write clone and restores the node cleanly back to its original immutable prototype reference. |

---

## 3. Verifier Rules (`ATM004`, `COW001`–`COW003`)

| Code | Severity | Checked Condition |
| :--- | :--- | :--- |
| `ATM004` | `error` | Validates all 8 new Tier 0 Atomic Primitives (`fsm_state_atom` keys/guardExpr, `query_op_atom` limit/conditionExpr, `style_prop_atom` key/value, `ui_event_atom` targetPort, `chart_series_atom` hex, `lean_axiom_atom` symbol/expr, `audio_sample_atom` sampleRateHz > 0, `video_frame_atom` frameIndex >= 0). |
| `COW001` | `error` | `atomicBlockRef.prototypeId` is empty or does not resolve in `defaultAtomicBlockRegistry`. |
| `COW002` | `error` | A cloned complex block (`atomicBlockRef.isCloned === true`) is missing `clonedFromId` (must always preserve original reference!). |
| `COW003` | `error` | `atomicBlockRef.customAtomicGraph` exists but contains `0` nodes. |

---

## 4. All 5 Maintained CodeGen Targets

- **Lean 4 (`@leanui/codegen-lean`)**: Emits `AtomicBlockRefSpec`, `cowBlock_<name>_atomic_nonempty`, `cowBlock_<name>_preserves_ref`, `cowBlockCatalog_nonempty`, and `universalTier0AtomCount_positive` (all proved via `:= by decide`).
- **React TSX (`@leanui/codegen-react`)**: Emits `LEANUI_ATOMIC_COW_BLOCKS` + `cloneAtomicBlockVariant<T>()`.
- **Standalone HTML (`@leanui/codegen-html`)**: Emits `__LEANUI_ATOMIC_COW_BLOCKS` + `__cloneAtomicBlockRef()`.
- **Uno 7 C# (`@leanui/codegen-uno-reactor`)**: Emits `AtomicBlockRefSpec` record + `LeanUiAtomicCowRegistry.CloneOnTheFly()`.
- **FerroUI Rust (`@leanui/codegen-ferroui`)**: Emits `struct AtomicBlockRefSpec` + `clone_cow_block()`.
