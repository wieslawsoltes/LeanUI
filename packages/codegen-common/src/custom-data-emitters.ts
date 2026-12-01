import {
  buildDatabaseInitScript,
  compileEffectiveCustomDataGraph,
  defaultDataSourceRegistry,
  sanitizeIdent,
  type SpecGraph
} from '@leanui/core';

function escStr(s: string): string {
  return String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

export function hasCustomDataNodes(graph: SpecGraph): boolean {
  return compileEffectiveCustomDataGraph(graph).allNodes.length > 0;
}

/* =========================================================================
 * 1. LEAN 4 FORMAL SCHEMAS & DECIDABLE INTEGRITY THEOREMS
 * ========================================================================= */

export function emitLeanCustomData(graph: SpecGraph): string[] {
  const compiled = compileEffectiveCustomDataGraph(graph);
  if (compiled.allNodes.length === 0) return [];
  const lines: string[] = [];

  lines.push('-- =========================================================================');
  lines.push('-- Visual Custom Data Sources, Relational & Document Schemas (Lean 4)');
  lines.push('-- =========================================================================');
  lines.push('structure DataSchemaSpec where');
  lines.push('  name : String');
  lines.push('  tableName : String');
  lines.push('  schemaModel : String');
  lines.push('  fieldCount : Nat');
  lines.push('  hasPrimaryKey : Bool');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');
  lines.push('structure SchemaRelationSpec where');
  lines.push('  name : String');
  lines.push('  sourceField : String');
  lines.push('  targetTable : String');
  lines.push('  targetField : String');
  lines.push('  onDelete : String');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');
  lines.push('structure CustomDataSourceSpec where');
  lines.push('  name : String');
  lines.push('  databaseName : String');
  lines.push('  driver : String');
  lines.push('  executionMode : String');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');

  const schemaDefs: string[] = [];
  compiled.schemas.forEach((sc) => {
    const id = sanitizeIdent(sc.tableName || sc.name, 'schema');
    const hasPk = sc.fields.some((f) => f.primaryKey) || Boolean(sc.primaryKeyField);
    lines.push(
      `def schema_${id} : DataSchemaSpec := { name := "${escStr(sc.name)}", tableName := "${escStr(sc.tableName)}", schemaModel := "${escStr(sc.schemaModel)}", fieldCount := ${sc.fields.length}, hasPrimaryKey := ${hasPk ? 'true' : 'false'} }`
    );
    if (sc.fields.length > 0) {
      lines.push(`theorem schema_${id}_fields_nonempty : schema_${id}.fieldCount > 0 := by decide`);
    }
    if (hasPk) {
      lines.push(`theorem schema_${id}_has_pk : schema_${id}.hasPrimaryKey = true := by decide`);
    }
    schemaDefs.push(`schema_${id}`);
  });

  compiled.relations.forEach((rel) => {
    const id = sanitizeIdent(rel.name, 'relation');
    lines.push(
      `def relation_${id} : SchemaRelationSpec := { name := "${escStr(rel.name)}", sourceField := "${escStr(rel.sourceField)}", targetTable := "${escStr(rel.targetTable)}", targetField := "${escStr(rel.targetField)}", onDelete := "${escStr(rel.onDelete)}" }`
    );
  });

  compiled.dataSources.forEach((ds) => {
    const id = sanitizeIdent(ds.name, 'customDb');
    const effDriver = ds.driverKind === 'custom_adapter' && ds.adapterId ? ds.adapterId : ds.driverKind;
    lines.push(
      `def customDataSource_${id} : CustomDataSourceSpec := { name := "${escStr(ds.name)}", databaseName := "${escStr(ds.databaseName)}", driver := "${escStr(effDriver)}", executionMode := "${escStr(ds.executionMode)}" }`
    );
  });

  if (schemaDefs.length > 0) {
    lines.push(`def customDataSchemaCatalog : List DataSchemaSpec := [${schemaDefs.join(', ')}]`);
    lines.push(`theorem customDataSchemaCatalog_nonempty : customDataSchemaCatalog.length > 0 := by decide`);
  }
  lines.push('');
  return lines;
}

/* =========================================================================
 * 2. REACT TSX RUNTIME (Interactive DbWorkbench + Virtual/Local Store + Init Scripts)
 * ========================================================================= */

export function emitTsCustomDataRuntime(graph: SpecGraph): string {
  const compiled = compileEffectiveCustomDataGraph(graph);
  if (compiled.allNodes.length === 0) return '';
  const ds = compiled.dataSources[0];
  const defaultDriver = ds ? (ds.driverKind === 'custom_adapter' && ds.adapterId ? ds.adapterId : ds.driverKind) : 'sqlite';
  const dbName = ds?.databaseName || 'leanui_db';
  const driverIds = ['postgres', 'sqlite', 'mysql', 'mongodb', 'firestore', 'dynamodb'];
  if (!driverIds.includes(defaultDriver)) driverIds.unshift(defaultDriver);

  const scripts: Record<string, string> = {};
  for (const drv of driverIds) {
    scripts[drv] = buildDatabaseInitScript(compiled, drv, {
      databaseName: dbName,
      includeSeedData: true,
      dropIfExists: false
    }).script;
  }

  const schemaSummary = compiled.schemas.map((s) => ({
    name: s.name,
    tableName: s.tableName,
    schemaModel: s.schemaModel,
    primaryKeyField: s.primaryKeyField,
    fields: s.fields.map((f) => ({
      fieldName: f.fieldName,
      fieldType: f.fieldType,
      docPath: f.docPath || '',
      primaryKey: Boolean(f.primaryKey),
      unique: Boolean(f.unique)
    })),
    seedRows: s.seedRows
  }));

  return `
// --- LeanUI Visual Custom Data Sources, Virtual DB Store & Init Script Runtime ---
export const LEANUI_CUSTOM_DATA_SCHEMAS = ${JSON.stringify(schemaSummary, null, 2)} as const;
export const LEANUI_CUSTOM_DB_SCRIPTS: Record<string, string> = ${JSON.stringify(scripts, null, 2)};

export function LeanDbWorkbenchView(props: { name: string; title?: string; defaultDriver?: string }) {
  const [activeTable, setActiveTable] = React.useState(LEANUI_CUSTOM_DATA_SCHEMAS[0]?.tableName ?? '');
  const [activeTab, setActiveTab] = React.useState<'tables' | 'init'>('tables');
  const [driver, setDriver] = React.useState(props.defaultDriver || '${escStr(defaultDriver)}');
  const [rowsByTable, setRowsByTable] = React.useState<Record<string, Record<string, unknown>[]>>(() => {
    const init: Record<string, Record<string, unknown>[]> = {};
    LEANUI_CUSTOM_DATA_SCHEMAS.forEach((s) => { init[s.tableName] = s.seedRows.map((r) => ({ ...r })); });
    return init;
  });
  const schema = LEANUI_CUSTOM_DATA_SCHEMAS.find((s) => s.tableName === activeTable) ?? LEANUI_CUSTOM_DATA_SCHEMAS[0];
  const rows = schema ? (rowsByTable[schema.tableName] ?? []) : [];

  const insertSampleRow = () => {
    if (!schema) return;
    const nextId = rows.length + 1;
    const rec: Record<string, unknown> = {};
    schema.fields.forEach((f) => {
      if (f.primaryKey || f.fieldName === 'id') rec[f.fieldName] = nextId;
      else if (f.fieldType === 'Bool') rec[f.fieldName] = true;
      else if (f.fieldType === 'Nat' || f.fieldType === 'Int') rec[f.fieldName] = nextId * 100;
      else rec[f.fieldName] = f.fieldName + '_' + nextId;
    });
    setRowsByTable((prev) => ({ ...prev, [schema.tableName]: [...(prev[schema.tableName] ?? []), rec] }));
  };

  return (
    <section className="lean-db-workbench" style={{ border: '1px solid #334155', borderRadius: 12, padding: 14, background: '#0f172a', color: '#f8fafc' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <strong>🗄 {props.title || props.name} ({LEANUI_CUSTOM_DATA_SCHEMAS.length} schemas)</strong>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" onClick={() => setActiveTab('tables')}>Tables & CRUD</button>
          <button type="button" onClick={() => setActiveTab('init')}>Build & Init DB</button>
        </div>
      </div>
      {activeTab === 'tables' && schema && (
        <div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {LEANUI_CUSTOM_DATA_SCHEMAS.map((s) => (
              <button key={s.tableName} type="button" onClick={() => setActiveTable(s.tableName)}>
                {s.tableName} ({(rowsByTable[s.tableName] ?? []).length})
              </button>
            ))}
            <button type="button" onClick={insertSampleRow}>+ Insert Row</button>
          </div>
          <pre style={{ background: '#020617', padding: 10, borderRadius: 8, overflowX: 'auto', fontSize: 12 }}>{JSON.stringify(rows, null, 2)}</pre>
        </div>
      )}
      {activeTab === 'init' && (
        <div>
          <select value={driver} onChange={(e) => setDriver(e.target.value)} style={{ marginBottom: 8 }}>
            {Object.keys(LEANUI_CUSTOM_DB_SCRIPTS).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <pre style={{ background: '#020617', padding: 10, borderRadius: 8, overflowX: 'auto', fontSize: 12 }}>{LEANUI_CUSTOM_DB_SCRIPTS[driver] || ''}</pre>
        </div>
      )}
    </section>
  );
}
`;
}

/* =========================================================================
 * 3. STANDALONE HTML RUNTIME
 * ========================================================================= */

export function emitJsCustomDataRuntime(graph: SpecGraph): string {
  const compiled = compileEffectiveCustomDataGraph(graph);
  if (compiled.allNodes.length === 0) return '';
  const ds = compiled.dataSources[0];
  const defaultDriver = ds ? (ds.driverKind === 'custom_adapter' && ds.adapterId ? ds.adapterId : ds.driverKind) : 'sqlite';
  const dbName = ds?.databaseName || 'leanui_db';
  const initScript = buildDatabaseInitScript(compiled, defaultDriver, {
    databaseName: dbName,
    includeSeedData: true,
    dropIfExists: false
  }).script;

  const payload = {
    databaseName: dbName,
    driver: defaultDriver,
    initScript,
    schemas: compiled.schemas.map((s) => ({
      tableName: s.tableName,
      schemaModel: s.schemaModel,
      fields: s.fields.map((f) => ({ fieldName: f.fieldName, fieldType: f.fieldType, primaryKey: Boolean(f.primaryKey) })),
      rows: s.seedRows
    }))
  };

  return `
    const __LEANUI_CUSTOM_DB = ${JSON.stringify(payload)};
    function __mountLeanDbWorkbenches() {
      document.querySelectorAll('[data-lean-dbworkbench]').forEach((el) => {
        const title = el.dataset.title || __LEANUI_CUSTOM_DB.databaseName;
        const first = __LEANUI_CUSTOM_DB.schemas[0];
        const rowsHtml = first ? JSON.stringify(first.rows, null, 2) : '[]';
        el.innerHTML =
          '<div style="border:1px solid #334155;border-radius:10px;padding:12px;background:#0f172a;color:#f8fafc">' +
          '<div style="font-weight:700;margin-bottom:8px">🗄 ' + title + ' • ' + __LEANUI_CUSTOM_DB.driver + ' (' + __LEANUI_CUSTOM_DB.schemas.length + ' schemas)</div>' +
          '<details open><summary style="cursor:pointer;font-size:12px;margin-bottom:4px">Seeded Data (' + (first ? first.tableName : 'none') + ')</summary><pre style="background:#020617;padding:8px;border-radius:6px;overflow:auto;font-size:11px">' + rowsHtml.replace(/</g, '&lt;') + '</pre></details>' +
          '<details><summary style="cursor:pointer;font-size:12px;margin-top:6px">Database Init Script (' + __LEANUI_CUSTOM_DB.driver + ')</summary><pre style="background:#020617;padding:8px;border-radius:6px;overflow:auto;font-size:11px">' + __LEANUI_CUSTOM_DB.initScript.replace(/</g, '&lt;') + '</pre></details>' +
          '</div>';
      });
    }
    if (typeof window !== 'undefined') setTimeout(__mountLeanDbWorkbenches, 0);
`;
}

/* =========================================================================
 * 4. UNO PLATFORM 7 (C#) EXTENSIBLE DATA SOURCE & SCHEMA GENERATOR
 * ========================================================================= */

export function emitCSharpCustomData(graph: SpecGraph, nsName: string): string {
  const compiled = compileEffectiveCustomDataGraph(graph);
  if (compiled.allNodes.length === 0) return '';
  const ds = compiled.dataSources[0];
  const defaultDriver = ds ? (ds.driverKind === 'custom_adapter' && ds.adapterId ? ds.adapterId : ds.driverKind) : 'sqlite';
  const dbName = ds?.databaseName || 'leanui_db';
  const initOut = buildDatabaseInitScript(compiled, defaultDriver, {
    databaseName: dbName,
    includeSeedData: true,
    dropIfExists: false
  });
  const escapedScript = initOut.script.replace(/"""/g, '""\\"');
  const registeredDrivers = defaultDataSourceRegistry.list().map((d) => `"${escStr(d.id)}"`).join(', ');
  const tableSpecs = compiled.schemas
    .map(
      (s) =>
        `        new SchemaTableSpec("${escStr(s.tableName)}", "${escStr(s.schemaModel)}", ${s.fields.length}, "${escStr(s.primaryKeyField)}")`
    )
    .join(',\n');

  return `
namespace ${nsName}.CustomData;

public sealed record SchemaTableSpec(string TableName, string SchemaModel, int FieldCount, string PrimaryKeyField);

public interface IDataSourceDriver
{
    string DriverId { get; }
    string BuildInitScript(string databaseName);
}

public static class LeanUiCustomDataCatalog
{
    public const string DatabaseName = "${escStr(dbName)}";
    public const string DefaultDriver = "${escStr(defaultDriver)}";
    public static readonly string[] BuiltInDrivers = new[] { ${registeredDrivers} };
    public static readonly SchemaTableSpec[] Tables = new[]
    {
${tableSpecs}
    };

    public static string DefaultInitScript => """
${escapedScript}
""";
}
`;
}

/* =========================================================================
 * 5. FERROUI (RUST) EXTENSIBLE DATA SOURCE & SCHEMA GENERATOR
 * ========================================================================= */

export function emitRustCustomData(graph: SpecGraph): string {
  const compiled = compileEffectiveCustomDataGraph(graph);
  if (compiled.allNodes.length === 0) return '';
  const ds = compiled.dataSources[0];
  const defaultDriver = ds ? (ds.driverKind === 'custom_adapter' && ds.adapterId ? ds.adapterId : ds.driverKind) : 'sqlite';
  const dbName = ds?.databaseName || 'leanui_db';
  const initOut = buildDatabaseInitScript(compiled, defaultDriver, {
    databaseName: dbName,
    includeSeedData: true,
    dropIfExists: false
  });
  const tableRows = compiled.schemas
    .map(
      (s) =>
        `    SchemaTableSpec { table_name: "${escStr(s.tableName)}", schema_model: "${escStr(s.schemaModel)}", field_count: ${s.fields.length}, primary_key: "${escStr(s.primaryKeyField)}" },`
    )
    .join('\n');

  return `
// --- LeanUI Visual Custom Data Sources & Schema Catalog (FerroUI Rust) ---
#[derive(Clone, Debug)]
pub struct SchemaTableSpec {
    pub table_name: &'static str,
    pub schema_model: &'static str,
    pub field_count: usize,
    pub primary_key: &'static str,
}

pub trait DataSourceDriver {
    fn driver_id(&self) -> &'static str;
    fn build_init_script(&self, database_name: &str) -> String;
}

pub const LEANUI_CUSTOM_DB_NAME: &str = "${escStr(dbName)}";
pub const LEANUI_CUSTOM_DB_DRIVER: &str = "${escStr(defaultDriver)}";
pub const LEANUI_CUSTOM_SCHEMAS: &[SchemaTableSpec] = &[
${tableRows}
];
pub const LEANUI_DEFAULT_DB_INIT_SCRIPT: &str = r###"${initOut.script}"###;
`;
}
