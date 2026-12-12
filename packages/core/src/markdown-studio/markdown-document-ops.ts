/**
 * Reusable Non-Destructive Markdown Operations, 4 Verified Templates & 40-Step Undo/Redo.
 */
import { uid } from '../utils.js';
import { parseMarkdownToDocument, slugifyMarkdownHeading } from './markdown-parser.js';
import type {
  MarkdownBlock,
  MarkdownDocument,
  MarkdownDocumentSnapshot,
  MarkdownFrontmatter,
  MarkdownTemplateId,
  MarkdownTransform
} from './types.js';

function makeSnapshot(doc: MarkdownDocument, label: string): MarkdownDocumentSnapshot {
  return {
    label,
    timestamp: Date.now(),
    frontmatter: structuredClone(doc.frontmatter),
    blocks: structuredClone(doc.blocks),
    transforms: structuredClone(doc.transforms),
    selectedBlockIds: [...doc.selectedBlockIds]
  };
}

export function commitMarkdownChange(
  doc: MarkdownDocument,
  label: string,
  mutate: (draft: MarkdownDocument) => MarkdownDocument
): MarkdownDocument {
  const past = [...doc.historyPast.slice(-39), makeSnapshot(doc, label)];
  return mutate({
    ...doc,
    frontmatter: structuredClone(doc.frontmatter),
    blocks: structuredClone(doc.blocks),
    transforms: structuredClone(doc.transforms),
    selectedBlockIds: [...doc.selectedBlockIds],
    historyPast: past,
    historyFuture: []
  });
}

export function undoMarkdownDoc(doc: MarkdownDocument): MarkdownDocument {
  if (doc.historyPast.length === 0) return doc;
  const prev = doc.historyPast[doc.historyPast.length - 1];
  const curr = makeSnapshot(doc, prev.label);
  return {
    ...doc,
    frontmatter: structuredClone(prev.frontmatter),
    blocks: structuredClone(prev.blocks),
    transforms: structuredClone(prev.transforms),
    selectedBlockIds: [...prev.selectedBlockIds],
    historyPast: doc.historyPast.slice(0, -1),
    historyFuture: [curr, ...doc.historyFuture.slice(0, 39)]
  };
}

export function redoMarkdownDoc(doc: MarkdownDocument): MarkdownDocument {
  if (doc.historyFuture.length === 0) return doc;
  const next = doc.historyFuture[0];
  const curr = makeSnapshot(doc, next.label);
  return {
    ...doc,
    frontmatter: structuredClone(next.frontmatter),
    blocks: structuredClone(next.blocks),
    transforms: structuredClone(next.transforms),
    selectedBlockIds: [...next.selectedBlockIds],
    historyPast: [...doc.historyPast.slice(-39), curr],
    historyFuture: doc.historyFuture.slice(1)
  };
}

/* ============================================================================
 * 4 VERIFIED BUILT-IN MARKDOWN TEMPLATES (GFM + FRONTMATTER + MERMAID + MATH)
 * ========================================================================== */

const TEMPLATE_SOURCES: Record<MarkdownTemplateId, string> = {
  architecture_rfc: `---
title: "RFC-042: Verified Dual-Mode Publishing & Graph Architecture"
author: "LeanUI Engineering"
date: "2026-12-12"
version: "2.4.0"
tags: ["rfc", "lean4", "markdown", "ontology", "architecture"]
draft: false
summary: "Graph-native CommonMark + GFM authoring with formal Lean 4 proofs, OWL 2 ontology & 1-click PDF 1.7 compilation."
---

# RFC-042: Verified Dual-Mode Publishing Architecture

> [!IMPORTANT]
> Every Markdown document in **LeanUI Markdown Studio** is continuously checked against **10 formal Lean 4 + OWL 2 theorems**—guaranteeing monotonic headings, valid internal anchors, XSS-safe URLs, tagged code blocks, rectangular GFM tables, and 100% alt-text accessibility[^lean4-cert].

## Executive Overview

Modern engineering RFCs, design docs, and API manuals frequently drift out of sync with live architectures. By synchronizing [GFM blocks](#formal-guarantees) bidirectionally with LeanUI's typed \`SpecGraph\`, authors edit visually in **WYSIWYG**, split **Source + Preview**, or live **Procedural Graph** mode.

- [x] Zero-DOM pure TypeScript CommonMark + GFM parser & lossless serializer
- [x] Non-destructive publishing transforms (Auto-TOC, Section Numbering, Reading Time, Link Index)
- [x] Direct 1-click Markdown → ISO 32000-1 Binary PDF 1.7 compilation
- [x] 10 formal Lean 4 theorems verified with real \`lean\` 4.14.0 kernel

## System Pipeline Diagram

\`\`\`mermaid
flowchart LR
  MD[Markdown GFM AST] --> VER[10 Lean 4 + OWL Theorems]
  MD --> GRAPH[Procedural SpecGraph DAG]
  MD --> HTML[XSS-Safe HTML5]
  MD --> PDF[ISO 32000-1 PDF 1.7]
\`\`\`

## Formal Guarantees

| Invariant Theorem | Domain | Auto-Repair | Status |
| :--- | :---: | :---: | ---: |
| \`md_single_h1_root\` | Document Structure | Demotes extra H1s | Verified QED |
| \`md_heading_hierarchy_monotonic\` | Accessibility (WCAG) | Clamps skipped levels | Verified QED |
| \`md_safe_url_schemes\` | Security (XSS) | Neutralizes unsafe URLs | Verified QED |
| \`md_ontology_semantic_consistent\` | OWL 2 RL + SHACL | Restores missing links | Verified QED |

### Formal Soundness Equation

$$
\\forall d \\in \\text{MarkdownDoc},\\; \\text{Verify}(d) = \\text{QED} \\implies \\text{RoundTrip}(\\text{Parse}(\\text{Serialize}(d))) \\equiv d
$$

### Lean 4 Verification Snippet

\`\`\`lean VerifiedDoc.lean
theorem md_roundtrip_sound (h1Count : Nat) (h : h1Count = 1) : h1Count > 0 := by
  omega
\`\`\`

![LeanUI Dual-Mode Markdown to Graph, HTML5 & PDF 1.7 Architecture Diagram](leanui://diagrams/markdown-pipeline.svg "Fig 1. Unified Markdown Publishing Pipeline")

---

[^lean4-cert]: Generated Lean 4 certificates compile cleanly with zero unproven axioms under Lean 4.14.0.
`,

  api_reference_doc: `---
title: "LeanUI Core SDK & MCP API Reference"
author: "LeanUI Platform Team"
date: "2026-12-12"
version: "4.0.0"
tags: ["api", "sdk", "mcp", "cli"]
draft: false
summary: "Programmatic TypeScript SDK, CLI commands, and 135 JSON-RPC MCP tools."
---

# LeanUI Core SDK & MCP API Reference

> [!TIP]
> Every Studio feature in LeanUI exposes identical zero-DOM APIs across Browser Studio, Node.js, CLI (\`leanui\`), and MCP Server.

## Quickstart SDK Usage

\`\`\`typescript sdk-example.ts
import { createMarkdownDocumentFromTemplate, verifyMarkdownDocument, renderMarkdownToHtml } from '@leanui/core';

const doc = createMarkdownDocumentFromTemplate('architecture_rfc');
const report = verifyMarkdownDocument(doc);
console.log(report.summary, renderMarkdownToHtml(doc).length);
\`\`\`

## MCP Tool Matrix

| Tool Name | Purpose | Parity |
| :--- | :--- | :---: |
| \`leanui_markdown_create_or_parse\` | Create template or parse raw \`.md\` | Rule 11 |
| \`leanui_markdown_edit_document\` | Add/edit/reorder blocks & transforms | Rule 11 |
| \`leanui_markdown_verify_and_repair\` | Run 10 Lean 4 + OWL theorems + Auto-Repair | Rule 11 |
| \`leanui_markdown_export\` | Export \`.md\`, standalone HTML, PDF 1.7 or \`.ttl\` | Rule 11 |
| \`leanui_markdown_sync_with_graph\` | Bidirectional Graph <-> Markdown sync | Rule 11 |

See [Quickstart SDK Usage](#quickstart-sdk-usage) for installation details[^mcp-spec].

[^mcp-spec]: Implements Model Context Protocol JSON-RPC 2.0 over STDIO and HTTP transports.
`,

  release_changelog: `---
title: "LeanUI v4.3 Release Notes & Changelog"
author: "Release Engineering"
date: "2026-12-12"
version: "4.3.0"
tags: ["release", "changelog", "markdown", "pdf"]
draft: false
summary: "Dual-Mode Markdown Studio, PDF 1.7 Studio, 2D/3D CAD & Reusable OWL 2 Ontology Engine."
---

# LeanUI v4.3 Release Notes

> [!NOTE]
> All 231 documentation pages, 141 Rule 12 guided tutorials, and 135 MCP tools pass CI verification with zero errors.

## Highlights

- [x] Dual-Mode Markdown Studio (\`📝 MD\`) with GFM, Frontmatter, Mermaid, Math & PDF 1.7 export
- [x] Dual-Mode PDF 1.7 / PDF/A-2b Studio (\`📄 PDF\`) with AcroForms & OCG Layers
- [x] AutoCAD-Class 2D/3D CAD Studio (\`📐 CAD\`) with DXF/DWG & OWL 2 Ontology Engine

## Upgrade Checklist

\`\`\`bash upgrade.sh
npm ci
npm run build
leanui markdown architecture_rfc --html dist/rfc.html --pdf dist/rfc.pdf --lean dist/rfc.lean
\`\`\`
`,

  blank_markdown: `---
title: "Untitled Markdown Document"
author: "LeanUI Author"
date: "2026-12-12"
version: "1.0.0"
tags: ["notes"]
draft: false
---

# Untitled Markdown Document

Start writing in **WYSIWYG**, **Source + Preview**, or **Graph ⇄ MD** split mode.
`
};

export function createMarkdownDocumentFromTemplate(template: MarkdownTemplateId = 'architecture_rfc'): MarkdownDocument {
  const src = TEMPLATE_SOURCES[template] || TEMPLATE_SOURCES.architecture_rfc;
  const doc = parseMarkdownToDocument(src, `md_${template}`);
  return doc;
}

export function addMarkdownBlock(doc: MarkdownDocument, block: MarkdownBlock, afterBlockId?: string): MarkdownDocument {
  return commitMarkdownChange(doc, `Add ${block.kind}`, (d) => {
    const idx = afterBlockId ? d.blocks.findIndex((b) => b.id === afterBlockId) : -1;
    if (idx >= 0) d.blocks.splice(idx + 1, 0, block);
    else d.blocks.push(block);
    d.selectedBlockIds = [block.id];
    return d;
  });
}

export function updateMarkdownBlock(doc: MarkdownDocument, blockId: string, patch: Partial<MarkdownBlock>): MarkdownDocument {
  return commitMarkdownChange(doc, `Edit ${blockId}`, (d) => {
    d.blocks = d.blocks.map((b) => {
      if (b.id !== blockId) return b;
      const updated = { ...b, ...patch } as MarkdownBlock;
      if (updated.kind === 'heading') {
        updated.slug = slugifyMarkdownHeading(updated.text);
      }
      return updated;
    });
    return d;
  });
}

export function deleteMarkdownBlocks(doc: MarkdownDocument, ids: string[]): MarkdownDocument {
  const del = new Set(ids);
  if (del.size === 0) return doc;
  return commitMarkdownChange(doc, `Delete ${del.size} Block(s)`, (d) => {
    d.blocks = d.blocks.filter((b) => !del.has(b.id));
    d.selectedBlockIds = d.selectedBlockIds.filter((id) => !del.has(id));
    return d;
  });
}

export function duplicateMarkdownBlock(doc: MarkdownDocument, blockId: string): MarkdownDocument {
  const idx = doc.blocks.findIndex((b) => b.id === blockId);
  if (idx < 0) return doc;
  return commitMarkdownChange(doc, `Duplicate ${blockId}`, (d) => {
    const copy = structuredClone(d.blocks[idx]);
    copy.id = uid('blk');
    if (copy.kind === 'heading') {
      copy.text = `${copy.text} (Copy)`;
      copy.slug = slugifyMarkdownHeading(copy.text);
    }
    d.blocks.splice(idx + 1, 0, copy);
    d.selectedBlockIds = [copy.id];
    return d;
  });
}

export function moveMarkdownBlock(doc: MarkdownDocument, blockId: string, dir: 'up' | 'down'): MarkdownDocument {
  return commitMarkdownChange(doc, `Move ${blockId} ${dir}`, (d) => {
    const idx = d.blocks.findIndex((b) => b.id === blockId);
    if (idx < 0) return d;
    const nextIdx = dir === 'up' ? Math.max(0, idx - 1) : Math.min(d.blocks.length - 1, idx + 1);
    if (idx === nextIdx) return d;
    const [item] = d.blocks.splice(idx, 1);
    d.blocks.splice(nextIdx, 0, item);
    return d;
  });
}

export function toggleTaskListItem(doc: MarkdownDocument, blockId: string, itemIndex: number): MarkdownDocument {
  return commitMarkdownChange(doc, `Toggle Task #${itemIndex + 1}`, (d) => {
    d.blocks = d.blocks.map((b) => {
      if (b.id !== blockId || b.kind !== 'list') return b;
      const items = b.items.map((it, idx) =>
        idx === itemIndex && it.checked !== undefined ? { ...it, checked: !it.checked } : it
      );
      return { ...b, items };
    });
    return d;
  });
}

export function updateMarkdownFrontmatter(doc: MarkdownDocument, patch: Partial<MarkdownFrontmatter>): MarkdownDocument {
  return commitMarkdownChange(doc, 'Update Frontmatter', (d) => {
    d.frontmatter = { ...d.frontmatter, ...patch };
    return d;
  });
}

export function toggleMarkdownTransform(doc: MarkdownDocument, transformId: string): MarkdownDocument {
  return commitMarkdownChange(doc, `Toggle Transform ${transformId}`, (d) => {
    d.transforms = d.transforms.map((t) => (t.id === transformId ? { ...t, enabled: !t.enabled } : t));
    return d;
  });
}

export function addMarkdownTransform(doc: MarkdownDocument, transform: MarkdownTransform): MarkdownDocument {
  return commitMarkdownChange(doc, `Add Transform ${transform.name}`, (d) => {
    d.transforms.push(transform);
    return d;
  });
}

export function syncFromRawMarkdown(doc: MarkdownDocument, rawSource: string): MarkdownDocument {
  return commitMarkdownChange(doc, 'Sync from Raw Markdown', (d) => {
    const parsed = parseMarkdownToDocument(rawSource, d.id);
    d.frontmatter = parsed.frontmatter;
    d.blocks = parsed.blocks;
    d.selectedBlockIds = parsed.blocks[0] ? [parsed.blocks[0].id] : [];
    return d;
  });
}
