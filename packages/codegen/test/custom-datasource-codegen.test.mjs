import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset } from '@leanui/core';
import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs,
  renderDiagramSvg
} from '../dist/index.js';

test('All 5 CodeGen targets + SVG diagrams support custom_relational_db_studio & custom_document_nosql_studio', () => {
  for (const key of ['custom_relational_db_studio', 'custom_document_nosql_studio']) {
    const graph = clonePreset(key);

    // 1. Lean 4 with decidable schema theorems
    const lean = generateLeanSpec(graph, { importLeanUI: false });
    assert.match(lean, /structure DataSchemaSpec/);
    assert.match(lean, /_fields_nonempty/);
    assert.match(lean, /_has_pk/);
    assert.match(lean, /customDataSchemaCatalog_nonempty/);
    assert.match(lean, /by decide/);

    // 2. React TSX
    const react = generateReactTsx(graph);
    assert.match(react, /LEANUI_CUSTOM_DATA_SCHEMAS/);
    assert.match(react, /LEANUI_CUSTOM_DB_SCRIPTS/);
    assert.match(react, /LeanDbWorkbenchView/);

    // 3. Standalone HTML
    const html = generateStandaloneHtml(graph);
    assert.match(html, /data-lean-dbworkbench/);
    assert.match(html, /__LEANUI_CUSTOM_DB/);
    assert.match(html, /__mountLeanDbWorkbenches/);

    // 4. Uno Platform 7 C#
    const uno = generateUnoReactorCs(graph);
    assert.match(uno, /IDataSourceDriver/);
    assert.match(uno, /LeanUiCustomDataCatalog/);
    assert.match(uno, /SchemaTableSpec/);

    // 5. FerroUI Rust
    const rust = generateFerroUIRs(graph);
    assert.match(rust, /pub trait DataSourceDriver/);
    assert.match(rust, /LEANUI_CUSTOM_SCHEMAS/);
    assert.match(rust, /LEANUI_DEFAULT_DB_INIT_SCRIPT/);

    // 6. SVG Diagram
    const svg = renderDiagramSvg(graph, { mode: 'graph', theme: 'dark' }).svg;
    assert.ok(svg.includes('<svg') && svg.includes('</svg>'));
    assert.ok(svg.length > 500);
  }
});
