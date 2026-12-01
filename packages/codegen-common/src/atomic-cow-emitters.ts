import {
  collectEffectiveAtomicBlocks,
  diffAtomicBlockAgainstReference,
  isAtomicNodeKind,
  sanitizeIdent,
  type SpecGraph
} from '@leanui/core';

const NEW_ATOM_KINDS = new Set([
  'fsm_state_atom',
  'query_op_atom',
  'style_prop_atom',
  'ui_event_atom',
  'chart_series_atom',
  'lean_axiom_atom',
  'audio_sample_atom',
  'video_frame_atom'
]);

function escStr(s: string): string {
  return String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

function hasCowOrNewAtoms(graph: SpecGraph): boolean {
  return graph.nodes.some(
    (n) => NEW_ATOM_KINDS.has(n.kind) || Boolean(n.atomicBlockRef)
  );
}

/* =========================================================================
 * 1. LEAN 4 FORMAL SPECS & DECIDABLE COPY-ON-WRITE REFERENCE THEOREMS
 * ========================================================================= */

export function emitLeanAtomicCow(graph: SpecGraph): string[] {
  if (!hasCowOrNewAtoms(graph)) return [];
  const { atoms, clonedBlocks } = collectEffectiveAtomicBlocks(graph);
  const newAtoms = atoms.filter((a) => NEW_ATOM_KINDS.has(a.kind));
  const cowNodes = graph.nodes.filter((n) => Boolean(n.atomicBlockRef));
  const lines: string[] = [];

  lines.push('-- =========================================================================');
  lines.push('-- Universal Atomic Primitives & Copy-on-Write Complex Block Prototypes (Lean 4)');
  lines.push('-- =========================================================================');
  lines.push('structure AtomicBlockRefSpec where');
  lines.push('  name : String');
  lines.push('  baseKind : String');
  lines.push('  prototypeId : String');
  lines.push('  clonedFromId : String');
  lines.push('  isCloned : Bool');
  lines.push('  atomCount : Nat');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');

  const cowIds: string[] = [];
  cowNodes.forEach((n) => {
    const id = sanitizeIdent(n.name, 'cowBlock');
    const diff = diffAtomicBlockAgainstReference(n);
    const ref = n.atomicBlockRef!;
    const clonedFrom = ref.clonedFromId || ref.prototypeId;
    lines.push(
      `def cowBlock_${id} : AtomicBlockRefSpec := { name := "${escStr(n.name)}", baseKind := "${escStr(n.kind)}", prototypeId := "${escStr(ref.prototypeId)}", clonedFromId := "${escStr(clonedFrom)}", isCloned := ${ref.isCloned ? 'true' : 'false'}, atomCount := ${diff.effectiveAtomCount} }`
    );
    if (diff.effectiveAtomCount > 0) {
      lines.push(`theorem cowBlock_${id}_atomic_nonempty : cowBlock_${id}.atomCount > 0 := by decide`);
    }
    if (ref.isCloned && clonedFrom.length > 0) {
      lines.push(`theorem cowBlock_${id}_preserves_ref : cowBlock_${id}.clonedFromId.length > 0 := by decide`);
    }
    cowIds.push(`cowBlock_${id}`);
  });

  if (cowIds.length > 0) {
    lines.push(`def cowBlockCatalog : List AtomicBlockRefSpec := [${cowIds.join(', ')}]`);
    lines.push(`theorem cowBlockCatalog_nonempty : cowBlockCatalog.length > 0 := by decide`);
  }

  if (newAtoms.length > 0) {
    lines.push(`def universalTier0AtomCount : Nat := ${newAtoms.length}`);
    lines.push(`theorem universalTier0AtomCount_positive : universalTier0AtomCount > 0 := by decide`);
  }

  if (clonedBlocks.length > 0) {
    lines.push(`def clonedCowBlockCount : Nat := ${clonedBlocks.length}`);
  }

  lines.push('');
  return lines;
}

/* =========================================================================
 * 2. REACT TSX COPY-ON-WRITE ATOMIC BLOCK RUNTIME
 * ========================================================================= */

export function emitTsAtomicCowRuntime(graph: SpecGraph): string {
  if (!hasCowOrNewAtoms(graph)) return '';
  const entries = graph.nodes
    .filter((n) => Boolean(n.atomicBlockRef) || NEW_ATOM_KINDS.has(n.kind))
    .map((n) => {
      const diff = !isAtomicNodeKind(n.kind) ? diffAtomicBlockAgainstReference(n) : null;
      return {
        id: n.id,
        name: n.name,
        kind: n.kind,
        isAtomic: isAtomicNodeKind(n.kind),
        prototypeId: n.atomicBlockRef?.prototypeId || `proto:${n.kind}`,
        clonedFromId: n.atomicBlockRef?.clonedFromId || null,
        isCloned: Boolean(n.atomicBlockRef?.isCloned),
        atomCount: diff ? diff.effectiveAtomCount : 1
      };
    });

  return `
// --- LeanUI Universal Atomic Blocks & Copy-on-Write Prototype Registry (React TSX) ---
export const LEANUI_ATOMIC_COW_BLOCKS = ${JSON.stringify(entries, null, 2)} as const;

export function cloneAtomicBlockVariant<T extends { prototypeId: string }>(ref: T, patch: Partial<T>) {
  return { ...ref, ...patch, clonedFromId: ref.prototypeId, isCloned: true };
}
`;
}

/* =========================================================================
 * 3. STANDALONE HTML COPY-ON-WRITE RUNTIME
 * ========================================================================= */

export function emitJsAtomicCowRuntime(graph: SpecGraph): string {
  if (!hasCowOrNewAtoms(graph)) return '';
  const entries = graph.nodes
    .filter((n) => Boolean(n.atomicBlockRef) || NEW_ATOM_KINDS.has(n.kind))
    .map((n) => ({
      name: n.name,
      kind: n.kind,
      prototypeId: n.atomicBlockRef?.prototypeId || `proto:${n.kind}`,
      clonedFromId: n.atomicBlockRef?.clonedFromId || null,
      isCloned: Boolean(n.atomicBlockRef?.isCloned)
    }));

  return `
    const __LEANUI_ATOMIC_COW_BLOCKS = ${JSON.stringify(entries)};
    function __cloneAtomicBlockRef(ref, patch) {
      return Object.assign({}, ref, patch, { clonedFromId: ref.clonedFromId || ref.prototypeId, isCloned: true });
    }
`;
}

/* =========================================================================
 * 4. UNO PLATFORM 7 (C#) COPY-ON-WRITE ATOMIC BLOCK REGISTRY
 * ========================================================================= */

export function emitCSharpAtomicCow(graph: SpecGraph, nsName: string): string {
  if (!hasCowOrNewAtoms(graph)) return '';
  const rows = graph.nodes
    .filter((n) => Boolean(n.atomicBlockRef) || NEW_ATOM_KINDS.has(n.kind))
    .map((n) => {
      const protoId = n.atomicBlockRef?.prototypeId || `proto:${n.kind}`;
      const clonedFrom = n.atomicBlockRef?.clonedFromId || protoId;
      return `        new AtomicBlockRefSpec("${escStr(n.name)}", "${escStr(n.kind)}", "${escStr(protoId)}", "${escStr(clonedFrom)}", ${n.atomicBlockRef?.isCloned ? 'true' : 'false'})`;
    })
    .join(',\n');

  return `
namespace ${nsName}.AtomicCow;

public sealed record AtomicBlockRefSpec(string Name, string BaseKind, string PrototypeId, string ClonedFromId, bool IsCloned);

public static class LeanUiAtomicCowRegistry
{
    public static readonly AtomicBlockRefSpec[] Blocks = new[]
    {
${rows}
    };

    public static AtomicBlockRefSpec CloneOnTheFly(AtomicBlockRefSpec original, string newName) =>
        original with { Name = newName, ClonedFromId = original.PrototypeId, IsCloned = true };
}
`;
}

/* =========================================================================
 * 5. FERROUI (RUST) COPY-ON-WRITE ATOMIC BLOCK REGISTRY
 * ========================================================================= */

export function emitRustAtomicCow(graph: SpecGraph): string {
  if (!hasCowOrNewAtoms(graph)) return '';
  const rows = graph.nodes
    .filter((n) => Boolean(n.atomicBlockRef) || NEW_ATOM_KINDS.has(n.kind))
    .map((n) => {
      const protoId = n.atomicBlockRef?.prototypeId || `proto:${n.kind}`;
      const clonedFrom = n.atomicBlockRef?.clonedFromId || protoId;
      return `    AtomicBlockRefSpec { name: "${escStr(n.name)}", base_kind: "${escStr(n.kind)}", prototype_id: "${escStr(protoId)}", cloned_from_id: "${escStr(clonedFrom)}", is_cloned: ${n.atomicBlockRef?.isCloned ? 'true' : 'false'} },`;
    })
    .join('\n');

  return `
// --- LeanUI Universal Atomic Blocks & Copy-on-Write Registry (FerroUI Rust) ---
#[derive(Clone, Debug)]
pub struct AtomicBlockRefSpec {
    pub name: &'static str,
    pub base_kind: &'static str,
    pub prototype_id: &'static str,
    pub cloned_from_id: &'static str,
    pub is_cloned: bool,
}

pub const LEANUI_ATOMIC_COW_BLOCKS: &[AtomicBlockRefSpec] = &[
${rows}
];

pub fn clone_cow_block(original: &AtomicBlockRefSpec, new_name: &'static str) -> AtomicBlockRefSpec {
    AtomicBlockRefSpec {
        name: new_name,
        base_kind: original.base_kind,
        prototype_id: original.prototype_id,
        cloned_from_id: original.prototype_id,
        is_cloned: true,
    }
}
`;
}
