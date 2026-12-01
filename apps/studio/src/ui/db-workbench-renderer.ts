import {
  buildDatabaseInitScript,
  compileEffectiveCustomDataGraph,
  defaultDataSourceRegistry,
  expandRowToDocument,
  VirtualDatabaseStore,
  type CompiledDataSchema,
  type DataSourceDriverPlugin,
  type DbWorkbenchNode,
  type RuntimeRecord,
  type SpecGraph
} from '@leanui/core';

export interface DbWorkbenchCallbacks {
  onMutate?: () => void;
  onInitDb?: () => void;
}

interface WorkbenchSession {
  signature: string;
  store: VirtualDatabaseStore;
  activeTab: 'tables' | 'schema' | 'init_script' | 'adapters';
  activeTable: string;
  selectedDriver: string;
  showJsonTree: boolean;
  includeSeeds: boolean;
  dropIfExists: boolean;
  statusMsg: string;
  statusTone: 'ok' | 'err' | 'info';
}

const sessionCache = new Map<string, WorkbenchSession>();

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 150);
}

function coerceInputVal(raw: string, fieldType: string): string | number | boolean {
  if (fieldType === 'Nat' || fieldType === 'Int' || fieldType === 'Float' || fieldType === 'Decimal') {
    const n = Number(raw);
    return Number.isFinite(n) ? n : 0;
  }
  if (fieldType === 'Bool') {
    return raw === 'true' || raw === '1' || raw === 'on';
  }
  return raw;
}

export function mountDbWorkbenchControl(
  host: HTMLElement,
  node: DbWorkbenchNode,
  graph: SpecGraph,
  _env?: Record<string, unknown>,
  callbacks?: DbWorkbenchCallbacks
): void {
  const compiled = compileEffectiveCustomDataGraph(graph);
  const primaryDs = compiled.dataSources[0];
  const primaryMigration = compiled.migrations[0];
  const dbName = primaryDs?.databaseName || node.name || 'leanui_db';
  const execMode = primaryDs?.executionMode || 'virtual';
  const storageKey = primaryDs?.storageKey || `leanui_db_${dbName}`;
  const defaultDriver =
    primaryMigration?.targetDialect ||
    (primaryDs
      ? primaryDs.driverKind === 'custom_adapter' && primaryDs.adapterId
        ? primaryDs.adapterId
        : primaryDs.driverKind
      : 'postgres');

  const sig = JSON.stringify({
    dbName,
    execMode,
    storageKey,
    schemas: compiled.schemas.map((s) => ({
      t: s.tableName,
      f: s.fields.map((f) => `${f.fieldName}:${f.fieldType}:${f.primaryKey}:${f.docPath || ''}`),
      r: s.relations.map((r) => `${r.sourceField}->${r.targetTable}.${r.targetField}:${r.onDelete}`),
      i: s.indexes.map((i) => `${i.indexKind}:${i.fieldsCsv || ''}:${i.checkExpr || ''}`),
      seeds: s.seedRows.length
    }))
  });

  let session = sessionCache.get(node.id);
  if (!session || session.signature !== sig) {
    const store = new VirtualDatabaseStore(compiled, {
      executionMode: execMode,
      storageKey
    });
    store.init(false);
    session = {
      signature: sig,
      store,
      activeTab: node.defaultTab || 'tables',
      activeTable: compiled.schemas[0]?.tableName || '',
      selectedDriver: defaultDataSourceRegistry.get(defaultDriver) ? defaultDriver : 'postgres',
      showJsonTree: Boolean(node.showDocumentJson),
      includeSeeds: primaryMigration?.includeSeedData ?? true,
      dropIfExists: primaryMigration?.dropIfExists ?? false,
      statusMsg: `Initialized ${dbName} (${execMode === 'local_browser' ? 'Local Browser Storage' : 'Virtual In-Memory'})`,
      statusTone: 'info'
    };
    sessionCache.set(node.id, session);
  }

  const accent = node.accentHex || '#38bdf8';

  const render = () => {
    const curSession = session!;
    const schemas = compiled.schemas;
    if (!schemas.some((s) => s.tableName === curSession.activeTable) && schemas[0]) {
      curSession.activeTable = schemas[0].tableName;
    }
    const activeSchema: CompiledDataSchema | undefined = schemas.find((s) => s.tableName === curSession.activeTable);
    const modeLabel =
      execMode === 'local_browser'
        ? 'Local Browser (localStorage)'
        : execMode === 'virtual'
          ? 'Virtual In-Memory'
          : execMode === 'init_script'
            ? 'DB Init Builder'
            : 'Live Connector';

    const statusColors =
      curSession.statusTone === 'err'
        ? 'background:rgba(239,68,68,0.16);border:1px solid #ef4444;color:#fecaca'
        : curSession.statusTone === 'ok'
          ? 'background:rgba(16,185,129,0.16);border:1px solid #10b981;color:#a7f3d0'
          : 'background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.35);color:#bae6fd';

    const tabBtn = (id: WorkbenchSession['activeTab'], label: string) => {
      const active = curSession.activeTab === id;
      return `<button type="button" data-dbw-tab="${id}" style="padding:5px 10px;border-radius:6px;border:1px solid ${active ? accent : '#334155'};background:${active ? accent : '#1e293b'};color:${active ? '#020617' : '#e2e8f0'};font-weight:${active ? 700 : 500};font-size:11px;cursor:pointer">${label}</button>`;
    };

    let bodyHtml = '';

    if (curSession.activeTab === 'tables') {
      if (!schemas.length) {
        bodyHtml = `<div style="padding:14px;color:#94a3b8;font-size:12px">No DataSchema nodes found in graph yet. Add a <code>data_schema</code> node with atomic <code>schema_field</code> primitives!</div>`;
      } else {
        const tablePills = schemas
          .map((s) => {
            const count = curSession.store.getRows(s.tableName).length;
            const isActive = s.tableName === curSession.activeTable;
            const badge = s.schemaModel === 'document' ? 'Doc' : 'SQL';
            return `<button type="button" data-dbw-table="${esc(s.tableName)}" style="padding:4px 10px;border-radius:999px;border:1px solid ${isActive ? accent : '#334155'};background:${isActive ? 'rgba(56,189,248,0.18)' : '#0f172a'};color:${isActive ? '#f8fafc' : '#cbd5e1'};font-size:11px;cursor:pointer;display:inline-flex;align-items:center;gap:5px"><strong>${esc(s.tableName)}</strong><span style="font-size:9px;opacity:0.8;padding:1px 4px;border-radius:4px;background:#1e293b">${badge} · ${count}</span></button>`;
          })
          .join('');

        const rows = activeSchema ? curSession.store.getRows(activeSchema.tableName) : [];
        let dataViewHtml = '';
        if (activeSchema && curSession.showJsonTree) {
          const docs = rows.map((r) => expandRowToDocument(r, activeSchema.fields));
          dataViewHtml = `<pre data-dbw-json-view="true" style="margin:0;padding:10px;border-radius:8px;background:#020617;border:1px solid #1e293b;color:#a5f3fc;font-size:11px;overflow:auto;max-height:240px">${esc(JSON.stringify(docs, null, 2))}</pre>`;
        } else if (activeSchema) {
          const cols = activeSchema.fields.length
            ? activeSchema.fields.map((f) => f.fieldName)
            : Object.keys(rows[0] || { id: 1 });
          const headerCells = cols
            .map((c) => {
              const fld = activeSchema.fields.find((f) => f.fieldName === c);
              const tag = fld?.primaryKey ? ' 🔑' : fld?.unique ? ' ✦' : '';
              return `<th style="text-align:left;padding:6px 8px;border-bottom:1px solid #334155;color:#94a3b8;font-size:10px;text-transform:uppercase">${esc(c)}${tag}</th>`;
            })
            .join('');
          const rowTrs = rows.length
            ? rows
                .map((r) => {
                  const pkVal = r[activeSchema.primaryKeyField] ?? r.id ?? '';
                  const tds = cols
                    .map((c) => `<td style="padding:6px 8px;border-bottom:1px solid #1e293b;font-size:11px;color:#e2e8f0">${esc(r[c])}</td>`)
                    .join('');
                  const delBtn = node.allowCrud
                    ? `<td style="padding:4px 6px;border-bottom:1px solid #1e293b;text-align:right"><button type="button" data-dbw-del="${esc(pkVal)}" title="Delete row (enforces FK CASCADE/RESTRICT)" style="padding:2px 6px;border-radius:4px;border:1px solid #7f1d1d;background:rgba(239,68,68,0.15);color:#fca5a5;font-size:10px;cursor:pointer">✕</button></td>`
                    : '';
                  return `<tr>${tds}${delBtn}</tr>`;
                })
                .join('')
            : `<tr><td colspan="${cols.length + 1}" style="padding:12px;text-align:center;color:#64748b;font-size:11px">Table is empty — insert a row below or click Reset Seeds.</td></tr>`;

          dataViewHtml = `<div style="overflow-x:auto;border:1px solid #1e293b;border-radius:8px;background:#020617"><table style="width:100%;border-collapse:collapse"><thead><tr>${headerCells}${node.allowCrud ? '<th style="width:44px;border-bottom:1px solid #334155"></th>' : ''}</tr></thead><tbody>${rowTrs}</tbody></table></div>`;
        }

        let insertFormHtml = '';
        if (node.allowCrud && activeSchema) {
          const editableFields = activeSchema.fields.filter((f) => !(f.primaryKey && f.autoIncrement));
          const inputsHtml = editableFields
            .map((f) => {
              const placeholder = f.defaultValue || f.fieldType;
              return `<label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:#94a3b8;min-width:105px;flex:1"><span>${esc(f.fieldName)} <em style="opacity:0.7">(${esc(f.fieldType)})</em></span><input data-dbw-field="${esc(f.fieldName)}" data-dbw-type="${esc(f.fieldType)}" placeholder="${esc(placeholder)}" value="${esc(f.defaultValue || '')}" style="padding:4px 7px;border-radius:5px;border:1px solid #334155;background:#0f172a;color:#f8fafc;font-size:11px" /></label>`;
            })
            .join('');
          insertFormHtml = `
            <div style="margin-top:10px;padding:10px;border-radius:8px;background:#0b1220;border:1px solid #1e293b">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px;flex-wrap:wrap">
                <strong style="font-size:11px;color:#e2e8f0">Insert into <code>${esc(activeSchema.tableName)}</code> (live PK/FK/CHECK enforcement)</strong>
                <div style="display:flex;gap:6px">
                  <button type="button" data-dbw-insert-sample="true" style="padding:3px 8px;border-radius:5px;border:1px solid #0284c7;background:#0369a1;color:#fff;font-size:10px;cursor:pointer">+ Quick Sample Row</button>
                  <button type="button" data-dbw-reset="true" style="padding:3px 8px;border-radius:5px;border:1px solid #334155;background:#1e293b;color:#cbd5e1;font-size:10px;cursor:pointer">↺ Reset Seeds</button>
                </div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:flex-end">
                ${inputsHtml}
                <button type="button" data-dbw-insert-submit="true" style="padding:5px 12px;border-radius:5px;border:1px solid #10b981;background:#059669;color:#fff;font-weight:600;font-size:11px;cursor:pointer">+ Insert Row</button>
              </div>
            </div>`;
        }

        bodyHtml = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
            <div style="display:flex;gap:6px;flex-wrap:wrap">${tablePills}</div>
            <label style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#cbd5e1;cursor:pointer">
              <input type="checkbox" data-dbw-toggle-json="true" ${curSession.showJsonTree ? 'checked' : ''} />
              JSON Document Tree
            </label>
          </div>
          ${dataViewHtml}
          ${insertFormHtml}
        `;
      }
    } else if (curSession.activeTab === 'schema') {
      const cards = schemas
        .map((s) => {
          const fieldRows = s.fields
            .map((f) => {
              const badges: string[] = [];
              if (f.primaryKey) badges.push('<span style="background:#f59e0b;color:#020617;padding:1px 4px;border-radius:3px;font-size:9px;font-weight:700">PK</span>');
              if (f.unique) badges.push('<span style="background:#8b5cf6;color:#fff;padding:1px 4px;border-radius:3px;font-size:9px">UNIQUE</span>');
              if (!f.nullable) badges.push('<span style="background:#334155;color:#cbd5e1;padding:1px 4px;border-radius:3px;font-size:9px">NOT NULL</span>');
              if (f.docPath) badges.push(`<span style="background:#0e7490;color:#cffafe;padding:1px 4px;border-radius:3px;font-size:9px">${esc(f.docPath)}</span>`);
              return `<div style="display:flex;justify-content:space-between;align-items:center;padding:3px 0;border-bottom:1px dashed #1e293b;font-size:11px"><span><strong>${esc(f.fieldName)}</strong> : <code style="color:#38bdf8">${esc(f.fieldType)}</code></span><span style="display:flex;gap:4px">${badges.join('')}</span></div>`;
            })
            .join('');
          const relRows = s.relations
            .map(
              (r) =>
                `<div style="font-size:10px;color:#fbbf24;margin-top:4px">🔗 <code>${esc(r.sourceField)}</code> → <code>${esc(r.targetTable)}.${esc(r.targetField)}</code> [${esc(r.relationKind)} · ON DELETE ${esc(r.onDelete.toUpperCase())}]</div>`
            )
            .join('');
          const idxRows = s.indexes
            .map(
              (i) =>
                `<div style="font-size:10px;color:#a78bfa;margin-top:3px">⚡ ${esc(i.indexKind.toUpperCase())} <code>${esc(i.indexName || i.name)}</code> (${esc(i.fieldsCsv || '')})${i.checkExpr ? ` · CHECK(${esc(i.checkExpr)})` : ''}${i.ttlSeconds ? ` · TTL=${i.ttlSeconds}s` : ''}</div>`
            )
            .join('');
          return `
            <div style="border:1px solid #334155;border-radius:8px;padding:10px;background:#020617">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                <strong style="color:#f8fafc;font-size:12px">📐 ${esc(s.tableName)}</strong>
                <span style="font-size:10px;padding:2px 6px;border-radius:4px;background:#1e293b;color:#7dd3fc">${esc(s.schemaModel)}</span>
              </div>
              ${fieldRows}
              ${relRows}
              ${idxRows}
            </div>`;
        })
        .join('');
      bodyHtml = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px">${cards || '<div style="color:#94a3b8;font-size:12px">No schemas compiled.</div>'}</div>`;
    } else if (curSession.activeTab === 'init_script') {
      const drivers = defaultDataSourceRegistry.list();
      const out = buildDatabaseInitScript(compiled, curSession.selectedDriver, {
        databaseName: dbName,
        includeSeedData: curSession.includeSeeds,
        dropIfExists: curSession.dropIfExists,
        version: primaryMigration?.version || '001'
      });
      const optionsHtml = drivers
        .map((d) => `<option value="${esc(d.id)}" ${d.id === curSession.selectedDriver ? 'selected' : ''}>${esc(d.label)} (${esc(d.model)} · .${esc(d.fileExt)})</option>`)
        .join('');
      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <select data-dbw-driver-select="true" style="padding:5px 8px;border-radius:6px;border:1px solid #334155;background:#020617;color:#f8fafc;font-size:11px">${optionsHtml}</select>
            <label style="font-size:11px;color:#cbd5e1;display:inline-flex;align-items:center;gap:4px"><input type="checkbox" data-dbw-opt-seeds="true" ${curSession.includeSeeds ? 'checked' : ''} /> Seeds</label>
            <label style="font-size:11px;color:#cbd5e1;display:inline-flex;align-items:center;gap:4px"><input type="checkbox" data-dbw-opt-drop="true" ${curSession.dropIfExists ? 'checked' : ''} /> DROP IF EXISTS</label>
          </div>
          ${
            node.allowExportScript
              ? `<div style="display:flex;gap:6px">
                  <button type="button" data-dbw-copy-script="true" style="padding:4px 9px;border-radius:5px;border:1px solid #334155;background:#1e293b;color:#f8fafc;font-size:11px;cursor:pointer">📋 Copy</button>
                  <button type="button" data-dbw-download-script="true" style="padding:4px 9px;border-radius:5px;border:1px solid ${accent};background:#0369a1;color:#fff;font-size:11px;cursor:pointer">⬇ Download .${esc(out.driver.fileExt)}</button>
                </div>`
              : ''
          }
        </div>
        <pre data-dbw-script-output="true" style="margin:0;padding:10px;border-radius:8px;background:#020617;border:1px solid #1e293b;color:#e2e8f0;font-size:11px;overflow:auto;max-height:290px;white-space:pre">${esc(out.script)}</pre>
      `;
    } else {
      const drivers = defaultDataSourceRegistry.list();
      const rows = drivers
        .map(
          (d) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-bottom:1px solid #1e293b;font-size:11px">
            <div>
              <strong style="color:#f8fafc">${esc(d.label)}</strong> <code style="color:#38bdf8;font-size:10px">${esc(d.id)}</code>
              <div style="color:#94a3b8;font-size:10px">${esc(d.description)}</div>
            </div>
            <span style="font-size:10px;padding:2px 6px;border-radius:4px;background:#1e293b;color:#a5f3fc">${esc(d.model)} · .${esc(d.fileExt)}</span>
          </div>`
        )
        .join('');
      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap">
          <div style="font-size:11px;color:#cbd5e1"><strong>${drivers.length} Registered Drivers</strong> — extensible at runtime via <code>defaultDataSourceRegistry.register(plugin)</code></div>
          <button type="button" data-dbw-register-duckdb="true" style="padding:5px 10px;border-radius:6px;border:1px solid #10b981;background:#059669;color:#fff;font-size:11px;font-weight:600;cursor:pointer">+ Register Custom DuckDB Plugin</button>
        </div>
        <div style="border:1px solid #1e293b;border-radius:8px;background:#020617;max-height:270px;overflow:auto">${rows}</div>
      `;
    }

    host.innerHTML = `
      <div class="lean-db-workbench-root" style="border:1px solid #334155;border-radius:12px;padding:12px;background:#0f172a;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:10px">
          <div>
            <div style="font-weight:700;font-size:14px;color:#f8fafc">🗄 ${esc(node.title || node.name)}</div>
            <div style="font-size:11px;color:#94a3b8">${esc(node.subtitle || `Database: ${dbName}`)} · <span style="color:${accent}">${esc(modeLabel)}</span> · ${schemas.length} schema${schemas.length === 1 ? '' : 's'}</div>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap">
            ${tabBtn('tables', '🗄 Tables & CRUD')}
            ${tabBtn('schema', '📐 Visual Schema')}
            ${tabBtn('init_script', '⚙ Build & Init DB')}
            ${tabBtn('adapters', `🔌 Drivers (${defaultDataSourceRegistry.list().length})`)}
          </div>
        </div>
        <div data-dbw-status="true" style="margin-bottom:10px;padding:6px 10px;border-radius:6px;font-size:11px;${statusColors}">${esc(curSession.statusMsg)}</div>
        ${bodyHtml}
      </div>
    `;

    // Bind events
    host.querySelectorAll<HTMLButtonElement>('[data-dbw-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        curSession.activeTab = btn.dataset.dbwTab as WorkbenchSession['activeTab'];
        render();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-dbw-table]').forEach((btn) => {
      btn.addEventListener('click', () => {
        curSession.activeTable = btn.dataset.dbwTable || '';
        render();
      });
    });

    const toggleJson = host.querySelector<HTMLInputElement>('[data-dbw-toggle-json]');
    toggleJson?.addEventListener('change', () => {
      curSession.showJsonTree = Boolean(toggleJson.checked);
      render();
    });

    host.querySelectorAll<HTMLButtonElement>('[data-dbw-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!activeSchema) return;
        const rawPk = btn.dataset.dbwDel ?? '';
        const pkField = activeSchema.fields.find((f) => f.fieldName === activeSchema.primaryKeyField);
        const pkVal = pkField ? coerceInputVal(rawPk, pkField.fieldType) : rawPk;
        const res = curSession.store.deleteRow(activeSchema.tableName, pkVal);
        if (res.ok) {
          curSession.statusTone = 'ok';
          curSession.statusMsg = `Deleted ${activeSchema.tableName}[${pkVal}] (${res.deletedCount} row${res.deletedCount === 1 ? '' : 's'} affected incl. FK cascade).`;
          callbacks?.onMutate?.();
        } else {
          curSession.statusTone = 'err';
          curSession.statusMsg = res.error || 'Delete rejected by FK constraint.';
        }
        render();
      });
    });

    host.querySelector<HTMLButtonElement>('[data-dbw-insert-submit]')?.addEventListener('click', () => {
      if (!activeSchema) return;
      const rec: RuntimeRecord = {};
      host.querySelectorAll<HTMLInputElement>('[data-dbw-field]').forEach((inp) => {
        const fname = inp.dataset.dbwField!;
        const ftype = inp.dataset.dbwType || 'String';
        rec[fname] = coerceInputVal(inp.value, ftype);
      });
      const res = curSession.store.insertRow(activeSchema.tableName, rec);
      if (res.ok) {
        curSession.statusTone = 'ok';
        curSession.statusMsg = `Inserted row into ${activeSchema.tableName} (${activeSchema.primaryKeyField}=${res.row?.[activeSchema.primaryKeyField] ?? 'ok'}).`;
        callbacks?.onMutate?.();
      } else {
        curSession.statusTone = 'err';
        curSession.statusMsg = res.error || 'Insert rejected by schema constraint.';
      }
      render();
    });

    host.querySelector<HTMLButtonElement>('[data-dbw-insert-sample]')?.addEventListener('click', () => {
      if (!activeSchema) return;
      const existing = curSession.store.getRows(activeSchema.tableName);
      const n = existing.length + 1;
      const rec: RuntimeRecord = {};
      for (const f of activeSchema.fields) {
        if (f.primaryKey && f.autoIncrement) continue;
        // If this field has a FK relation, pick an existing valid parent PK!
        const rel = activeSchema.relations.find((r) => r.sourceField === f.fieldName);
        if (rel) {
          const targetRows = curSession.store.getRows(rel.targetTable);
          if (targetRows.length > 0) {
            rec[f.fieldName] = targetRows[0][rel.targetField];
            continue;
          }
        }
        if (f.primaryKey) rec[f.fieldName] = f.fieldType === 'String' ? `${activeSchema.tableName}_${n}` : n;
        else if (f.fieldType === 'Bool') rec[f.fieldName] = true;
        else if (f.fieldType === 'Nat' || f.fieldType === 'Int') rec[f.fieldName] = n * 1250;
        else if (f.fieldName.toLowerCase().includes('email')) rec[f.fieldName] = `member${n}@leanui.dev`;
        else if (f.fieldType === 'Date') rec[f.fieldName] = '2026-12-01';
        else rec[f.fieldName] = `${f.defaultValue || f.fieldName}_${n}`;
      }
      const res = curSession.store.insertRow(activeSchema.tableName, rec);
      if (res.ok) {
        curSession.statusTone = 'ok';
        curSession.statusMsg = `Inserted sample row into ${activeSchema.tableName}.`;
        callbacks?.onMutate?.();
      } else {
        curSession.statusTone = 'err';
        curSession.statusMsg = res.error || 'Insert rejected.';
      }
      render();
    });

    host.querySelector<HTMLButtonElement>('[data-dbw-reset]')?.addEventListener('click', () => {
      curSession.store.init(true);
      curSession.statusTone = 'info';
      curSession.statusMsg = `Reset ${dbName} back to visual DataSeed snapshots.`;
      callbacks?.onInitDb?.();
      render();
    });

    host.querySelector<HTMLSelectElement>('[data-dbw-driver-select]')?.addEventListener('change', (ev) => {
      curSession.selectedDriver = (ev.target as HTMLSelectElement).value;
      curSession.statusTone = 'info';
      curSession.statusMsg = `Built database init script for driver '${curSession.selectedDriver}'.`;
      render();
    });

    host.querySelector<HTMLInputElement>('[data-dbw-opt-seeds]')?.addEventListener('change', (ev) => {
      curSession.includeSeeds = Boolean((ev.target as HTMLInputElement).checked);
      render();
    });

    host.querySelector<HTMLInputElement>('[data-dbw-opt-drop]')?.addEventListener('change', (ev) => {
      curSession.dropIfExists = Boolean((ev.target as HTMLInputElement).checked);
      render();
    });

    host.querySelector<HTMLButtonElement>('[data-dbw-copy-script]')?.addEventListener('click', () => {
      const out = buildDatabaseInitScript(compiled, curSession.selectedDriver, {
        databaseName: dbName,
        includeSeedData: curSession.includeSeeds,
        dropIfExists: curSession.dropIfExists
      });
      navigator.clipboard?.writeText(out.script).catch(() => {});
      curSession.statusTone = 'ok';
      curSession.statusMsg = `Copied ${out.driver.label} init script (${out.script.length} chars).`;
      render();
    });

    host.querySelector<HTMLButtonElement>('[data-dbw-download-script]')?.addEventListener('click', () => {
      const out = buildDatabaseInitScript(compiled, curSession.selectedDriver, {
        databaseName: dbName,
        includeSeedData: curSession.includeSeeds,
        dropIfExists: curSession.dropIfExists
      });
      downloadTextFile(`${dbName}_init_${out.driver.id}.${out.driver.fileExt}`, out.script);
      curSession.statusTone = 'ok';
      curSession.statusMsg = `Downloaded ${dbName}_init_${out.driver.id}.${out.driver.fileExt}.`;
      callbacks?.onInitDb?.();
      render();
    });

    host.querySelector<HTMLButtonElement>('[data-dbw-register-duckdb]')?.addEventListener('click', () => {
      const duckPlugin: DataSourceDriverPlugin = {
        id: 'duckdb_analytics',
        label: 'DuckDB Analytics (Custom Plugin)',
        model: 'relational',
        fileExt: 'sql',
        language: 'sql',
        supportsLocalVirtual: true,
        description: 'Columnar OLAP SQL engine registered dynamically via DataSourceRegistry.register().',
        buildInitScript: (schemas, opts) => {
          const lines: string[] = [
            `-- DuckDB Analytics Custom Plugin Init (${opts?.databaseName || dbName})`,
            `INSTALL json; LOAD json;`
          ];
          for (const sc of schemas) {
            const cols = sc.fields
              .map((f) => `  "${f.fieldName}" ${f.fieldType === 'Nat' || f.fieldType === 'Int' ? 'BIGINT' : f.fieldType === 'Bool' ? 'BOOLEAN' : 'VARCHAR'}${f.primaryKey ? ' PRIMARY KEY' : ''}`)
              .join(',\n');
            lines.push(`CREATE TABLE IF NOT EXISTS "${sc.tableName}" (\n${cols}\n);`);
          }
          return lines.join('\n\n');
        }
      };
      defaultDataSourceRegistry.register(duckPlugin);
      curSession.selectedDriver = 'duckdb_analytics';
      curSession.statusTone = 'ok';
      curSession.statusMsg = `Registered custom driver plugin 'duckdb_analytics' — switch to Build & Init DB to generate DuckDB DDL!`;
      render();
    });
  };

  render();
}
