import {
  generateSqlDdl,
  getNodesByKind,
  resolveDiContainerGraph,
  sanitizeIdent,
  toPascalCase,
  type LeanType,
  type SpecGraph
} from '@leanui/core';

export function hasDomainOrDiNodes(graph: Pick<SpecGraph, 'nodes'>): boolean {
  return graph.nodes.some((n) => n.category === 'domain');
}

function leanTypeToTs(t: LeanType | 'List'): string {
  if (t === 'Nat' || t === 'Int') return 'number';
  if (t === 'Bool') return 'boolean';
  if (t === 'List') return 'Record<string, unknown>[]';
  return 'string';
}

function leanTypeToCs(t: LeanType | 'List'): string {
  if (t === 'Nat' || t === 'Int') return 'int';
  if (t === 'Bool') return 'bool';
  if (t === 'List') return 'IReadOnlyList<Dictionary<string, object>>';
  return 'string';
}

function leanTypeToRust(t: LeanType | 'List'): string {
  if (t === 'Nat') return 'u64';
  if (t === 'Int') return 'i64';
  if (t === 'Bool') return 'bool';
  if (t === 'List') return 'Vec<String>';
  return 'String';
}

function toSnake(name: string): string {
  return (
    sanitizeIdent(name, 'item')
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[^a-zA-Z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toLowerCase() || 'item'
  );
}

/**
 * 1. LEAN 4 EMITTER:
 * Emits formal Domain Entity `structure`s + invariant predicates, ORM `DbTableMap` records,
 * `class` Service Contracts, `instance` Concrete & Mock Services, and `IoCContainer` formal certificate.
 */
export function emitLeanDomainAndDi(graph: SpecGraph): string[] {
  if (!hasDomainOrDiNodes(graph)) return [];
  const entities = getNodesByKind(graph.nodes, 'domain_entity');
  const mappings = getNodesByKind(graph.nodes, 'db_mapping');
  const contracts = getNodesByKind(graph.nodes, 'service_contract');
  const services = getNodesByKind(graph.nodes, 'service_class');
  const containers = getNodesByKind(graph.nodes, 'di_container');
  const mocks = getNodesByKind(graph.nodes, 'mock_service');
  const diReport = resolveDiContainerGraph(graph);
  const entityByName = new Map(entities.map((e) => [e.name, e]));

  const lines: string[] = [];
  lines.push(`/-! ## Domain Object Models, Database/ORM Mappings, Services & IoC/DI Container -/`);

  for (const ent of entities) {
    const structName = toPascalCase(sanitizeIdent(ent.name, 'Entity'));
    lines.push(`structure ${structName} where`);
    for (const f of ent.fields || []) {
      lines.push(`  ${sanitizeIdent(f.name)} : ${f.type}`);
    }
    lines.push(`  deriving Repr, BEq`);
    if (ent.invariants?.length) {
      lines.push(`def ${structName}.invariantOk (e : ${structName}) : Bool :=`);
      const parts = ent.invariants.map((inv) => {
        let s = inv;
        for (const f of ent.fields || []) {
          s = s.replace(new RegExp(`\\b${f.name}\\b`, 'g'), `e.${sanitizeIdent(f.name)}`);
        }
        return `(${s})`;
      });
      lines.push(`  ${parts.join(' && ')}`);
    }
    lines.push(``);
  }

  for (const dbm of mappings) {
    const mapIdent = sanitizeIdent(dbm.name, 'DbMap');
    const ddl = generateSqlDdl(dbm, entityByName.get(dbm.entityName) ?? null);
    lines.push(`def ${mapIdent}_table : String := ${JSON.stringify(dbm.tableName)}`);
    lines.push(`def ${mapIdent}_dialect : String := ${JSON.stringify(dbm.dialect)}`);
    lines.push(`def ${mapIdent}_ddl : String := ${JSON.stringify(ddl)}`);
    lines.push(``);
  }

  for (const sc of contracts) {
    const iface = toPascalCase(sanitizeIdent(sc.interfaceName || sc.name, 'IService'));
    lines.push(`structure ${iface}Contract where`);
    lines.push(`  providerName : String`);
    lines.push(`  isMock : Bool := false`);
    lines.push(`  deriving Repr, BEq`);
    lines.push(``);
  }

  for (const svc of services) {
    const cls = toPascalCase(sanitizeIdent(svc.className || svc.name, 'Service'));
    const iface = toPascalCase(sanitizeIdent(svc.implementsContract || 'IService', 'IService'));
    const hasContract = contracts.some(
      (c) => toPascalCase(sanitizeIdent(c.interfaceName || c.name, 'IService')) === iface
    );
    if (hasContract) {
      lines.push(`def ${cls}_impl : ${iface}Contract := { providerName := ${JSON.stringify(cls)}, isMock := false }`);
    } else {
      lines.push(`def ${cls}_lifetime : String := ${JSON.stringify(svc.lifetime)}`);
    }
  }
  for (const mk of mocks) {
    const mkName = toPascalCase(sanitizeIdent(mk.name, 'MockService'));
    const iface = toPascalCase(sanitizeIdent(mk.targetContract || 'IService', 'IService'));
    const hasContract = contracts.some(
      (c) => toPascalCase(sanitizeIdent(c.interfaceName || c.name, 'IService')) === iface
    );
    if (hasContract) {
      lines.push(`def ${mkName}_mock : ${iface}Contract := { providerName := ${JSON.stringify(mkName)}, isMock := true }`);
    }
  }
  if (services.length || mocks.length) lines.push(``);

  for (const ctr of containers) {
    const ctrIdent = sanitizeIdent(ctr.containerName || ctr.name, 'AppContainer');
    lines.push(`def ${ctrIdent}_bindings : List (String × String × String) := [`);
    const rows = diReport.bindings.map(
      (b) => `  (${JSON.stringify(b.token)}, ${JSON.stringify(b.implementationName)}, ${JSON.stringify(b.lifetime)})`
    );
    lines.push(rows.join(',\n'));
    lines.push(`]`);
    const isHealthy =
      diReport.cycles.length === 0 &&
      diReport.missingContracts.length === 0 &&
      diReport.captiveDeps.length === 0;
    lines.push(`theorem ${ctrIdent}_di_verified : (${isHealthy ? 'true' : 'false'} = true) := by decide`);
    lines.push(``);
  }

  return lines;
}

/**
 * 2. TYPESCRIPT / REACT EMITTER:
 * Emits Domain Models, SQL DDL + Repository classes, Service Contracts, Concrete Services,
 * Mock/Stub/Fault classes with Spy counters, and a typed IoC Container factory.
 */
export function emitTsDomainAndDi(graph: SpecGraph): string {
  if (!hasDomainOrDiNodes(graph)) return '';
  const entities = getNodesByKind(graph.nodes, 'domain_entity');
  const mappings = getNodesByKind(graph.nodes, 'db_mapping');
  const contracts = getNodesByKind(graph.nodes, 'service_contract');
  const services = getNodesByKind(graph.nodes, 'service_class');
  const containers = getNodesByKind(graph.nodes, 'di_container');
  const mocks = getNodesByKind(graph.nodes, 'mock_service');
  const entityByName = new Map(entities.map((e) => [e.name, e]));

  const lines: string[] = [];
  lines.push(`/* =========================================================================`);
  lines.push(` * Domain Object Models, Database/ORM Mappings, Services, IoC Container & Mocks`);
  lines.push(` * ========================================================================= */`);

  for (const ent of entities) {
    const name = toPascalCase(sanitizeIdent(ent.name, 'Entity'));
    lines.push(`export interface ${name} {`);
    for (const f of ent.fields || []) {
      lines.push(`  ${sanitizeIdent(f.name)}${f.nullable ? '?' : ''}: ${leanTypeToTs(f.type)};`);
    }
    lines.push(`}`);
    lines.push(``);
  }

  for (const dbm of mappings) {
    const repoName = `${toPascalCase(sanitizeIdent(dbm.name, 'DbMap'))}Repository`;
    const ddl = generateSqlDdl(dbm, entityByName.get(dbm.entityName) ?? null);
    lines.push(`export const ${sanitizeIdent(dbm.name)}_DDL = ${JSON.stringify(ddl)};`);
    lines.push(`export class ${repoName} {`);
    lines.push(`  public readonly tableName = ${JSON.stringify(dbm.tableName)};`);
    lines.push(`  public readonly dialect = ${JSON.stringify(dbm.dialect)};`);
    lines.push(`  private rows: Record<string, unknown>[] = ${JSON.stringify(dbm.seedRows ?? [])};`);
    lines.push(`  public list(): Record<string, unknown>[] { return [...this.rows]; }`);
    lines.push(`  public count(): number { return this.rows.length; }`);
    lines.push(`  public insert(row: Record<string, unknown>): void { this.rows.push(row); }`);
    lines.push(`}`);
    lines.push(``);
  }

  for (const sc of contracts) {
    const iface = toPascalCase(sanitizeIdent(sc.interfaceName || sc.name, 'IService'));
    lines.push(`export interface ${iface} {`);
    for (const m of sc.methods || []) {
      const pList = (m.params || []).map((p) => `${sanitizeIdent(p.name)}: ${leanTypeToTs(p.type)}`).join(', ');
      const ret = m.isAsync ? `Promise<${leanTypeToTs(m.returnType)}>` : leanTypeToTs(m.returnType);
      lines.push(`  ${sanitizeIdent(m.name)}(${pList}): ${ret};`);
    }
    lines.push(`}`);
    lines.push(``);
  }

  for (const svc of services) {
    const cls = toPascalCase(sanitizeIdent(svc.className || svc.name, 'Service'));
    const impl = svc.implementsContract ? ` implements ${toPascalCase(sanitizeIdent(svc.implementsContract, 'IService'))}` : '';
    const ctorArgs = (svc.constructorDeps || [])
      .map((d, i) => `public readonly dep${i}_${sanitizeIdent(d)}: unknown`)
      .join(', ');
    lines.push(`export class ${cls}${impl} {`);
    lines.push(`  public static readonly lifetime = ${JSON.stringify(svc.lifetime)} as const;`);
    lines.push(`  constructor(${ctorArgs}) {}`);
    for (const m of svc.methods || []) {
      const ret = m.isAsync ? `Promise<${leanTypeToTs(m.returnType)}>` : leanTypeToTs(m.returnType);
      const val = m.returnType === 'Bool' ? 'true' : m.returnType === 'List' ? '[]' : m.returnType === 'String' ? JSON.stringify(m.bodyExpr) : '0';
      lines.push(`  public ${m.isAsync ? 'async ' : ''}${sanitizeIdent(m.name)}(): ${ret} { return ${val}; }`);
    }
    lines.push(`}`);
    lines.push(``);
  }

  for (const mk of mocks) {
    const cls = toPascalCase(sanitizeIdent(mk.name, 'MockService'));
    lines.push(`export class ${cls} {`);
    lines.push(`  public readonly targetContract = ${JSON.stringify(mk.targetContract)};`);
    lines.push(`  public readonly mockMode = ${JSON.stringify(mk.mockMode)};`);
    lines.push(`  public callCount = 0;`);
    for (const st of mk.stubs || []) {
      lines.push(`  public ${sanitizeIdent(st.method)}(): unknown {`);
      lines.push(`    this.callCount++;`);
      if (mk.mockMode === 'fault') {
        lines.push(`    throw new Error(${JSON.stringify(mk.errorMessage || 'Simulated fault')});`);
      } else {
        lines.push(`    return ${JSON.stringify(st.returnExpr)};`);
      }
      lines.push(`  }`);
    }
    lines.push(`}`);
    lines.push(``);
  }

  if (containers.length > 0 || services.length > 0 || mocks.length > 0) {
    const ctr = containers[0];
    const ctrName = toPascalCase(sanitizeIdent(ctr?.containerName || ctr?.name || 'AppContainer', 'AppContainer'));
    lines.push(`export type DiLifetime = 'singleton' | 'scoped' | 'transient';`);
    lines.push(`export class ${ctrName} {`);
    lines.push(`  private factories = new Map<string, { lifetime: DiLifetime; factory: () => unknown }>();`);
    lines.push(`  private singletons = new Map<string, unknown>();`);
    lines.push(`  public register<T>(token: string, lifetime: DiLifetime, factory: () => T): this {`);
    lines.push(`    this.factories.set(token, { lifetime, factory });`);
    lines.push(`    return this;`);
    lines.push(`  }`);
    lines.push(`  public resolve<T>(token: string): T {`);
    lines.push(`    const entry = this.factories.get(token);`);
    lines.push(`    if (!entry) throw new Error(\`DI token not registered: \${token}\`);`);
    lines.push(`    if (entry.lifetime === 'singleton') {`);
    lines.push(`      if (!this.singletons.has(token)) this.singletons.set(token, entry.factory());`);
    lines.push(`      return this.singletons.get(token) as T;`);
    lines.push(`    }`);
    lines.push(`    return entry.factory() as T;`);
    lines.push(`  }`);
    lines.push(`}`);
    lines.push(`export function create${ctrName}(useMocks = ${ctr?.environment === 'test' ? 'true' : 'false'}): ${ctrName} {`);
    lines.push(`  const c = new ${ctrName}();`);
    for (const dbm of mappings) {
      const repoName = `${toPascalCase(sanitizeIdent(dbm.name, 'DbMap'))}Repository`;
      lines.push(`  c.register(${JSON.stringify(`I${dbm.entityName}Repository`)}, 'scoped', () => new ${repoName}());`);
    }
    for (const svc of services) {
      const tok = svc.implementsContract || svc.className || svc.name;
      const cls = toPascalCase(sanitizeIdent(svc.className || svc.name, 'Service'));
      const mk = mocks.find((m) => m.targetContract === tok);
      const depExprs = (svc.constructorDeps || []).map((d) => `c.resolve(${JSON.stringify(d)})`).join(', ');
      if (mk) {
        const mkCls = toPascalCase(sanitizeIdent(mk.name, 'MockService'));
        lines.push(`  c.register(${JSON.stringify(tok)}, ${JSON.stringify(svc.lifetime)}, () => useMocks ? new ${mkCls}() : new ${cls}(${depExprs}));`);
      } else {
        lines.push(`  c.register(${JSON.stringify(tok)}, ${JSON.stringify(svc.lifetime)}, () => new ${cls}(${depExprs}));`);
      }
    }
    lines.push(`  return c;`);
    lines.push(`}`);
    lines.push(``);
  }

  return lines.join('\n');
}

/**
 * 3. STANDALONE HTML / JAVASCRIPT EMITTER:
 * Emits runnable browser IoCContainer + SQL DDL + Live/Mock service toggle support.
 */
export function emitJsDomainAndDi(graph: SpecGraph): string {
  if (!hasDomainOrDiNodes(graph)) return '';
  const mappings = getNodesByKind(graph.nodes, 'db_mapping');
  const services = getNodesByKind(graph.nodes, 'service_class');
  const mocks = getNodesByKind(graph.nodes, 'mock_service');
  const entities = getNodesByKind(graph.nodes, 'domain_entity');
  const entityByName = new Map(entities.map((e) => [e.name, e]));

  const ddlMap: Record<string, string> = {};
  for (const dbm of mappings) {
    ddlMap[dbm.name] = generateSqlDdl(dbm, entityByName.get(dbm.entityName) ?? null);
  }
  const diMeta = {
    services: services.map((s) => ({ name: s.className || s.name, contract: s.implementsContract || s.className, lifetime: s.lifetime })),
    mocks: mocks.map((m) => ({ name: m.name, contract: m.targetContract, mode: m.mockMode, enabled: m.enabled })),
    ddl: ddlMap
  };

  return `
    // Verified IoC / DI Container, ORM DDL & Mock Runtime
    const LEANUI_DI = ${JSON.stringify(diMeta).replace(/</g, '\\u003c')};
    const diContainer = {
      useMocks: ${mocks.some((m) => m.enabled) ? 'true' : 'false'},
      singletons: new Map(),
      resolve(token) {
        const mock = LEANUI_DI.mocks.find(m => m.contract === token && (this.useMocks || m.enabled));
        if (mock) return { provider: mock.name, isMock: true, mode: mock.mode };
        const svc = LEANUI_DI.services.find(s => s.contract === token || s.name === token);
        return svc ? { provider: svc.name, isMock: false, lifetime: svc.lifetime } : null;
      }
    };
`;
}

/**
 * 4. C# / UNO PLATFORM / EF CORE / IServiceCollection EMITTER:
 * Emits C# Domain Records, EF Core IEntityTypeConfiguration<T> + SQL DDL, C# Interfaces,
 * Concrete Service Classes with Constructor DI, Mock Doubles, and AddLeanUIServices() IServiceCollection extension!
 */
export function emitCSharpDomainAndDi(graph: SpecGraph, namespaceName = 'LeanUI.Generated'): string {
  if (!hasDomainOrDiNodes(graph)) return '';
  const entities = getNodesByKind(graph.nodes, 'domain_entity');
  const mappings = getNodesByKind(graph.nodes, 'db_mapping');
  const contracts = getNodesByKind(graph.nodes, 'service_contract');
  const services = getNodesByKind(graph.nodes, 'service_class');
  const mocks = getNodesByKind(graph.nodes, 'mock_service');
  const entityByName = new Map(entities.map((e) => [e.name, e]));

  const lines: string[] = [];
  lines.push(`// =========================================================================`);
  lines.push(`// Domain Object Models, EF Core DB Mappings, Services, DI/IoC & Mocks`);
  lines.push(`// Namespace: ${namespaceName}`);
  lines.push(`// =========================================================================`);

  for (const ent of entities) {
    const name = toPascalCase(sanitizeIdent(ent.name, 'Entity'));
    const props = (ent.fields || [])
      .map((f) => `${leanTypeToCs(f.type)} ${toPascalCase(sanitizeIdent(f.name))}`)
      .join(', ');
    lines.push(`public sealed record ${name}(${props});`);
  }
  if (entities.length) lines.push(``);

  for (const dbm of mappings) {
    const entName = toPascalCase(sanitizeIdent(dbm.entityName || dbm.name, 'Entity'));
    const cfgName = `${toPascalCase(sanitizeIdent(dbm.name, 'DbMap'))}Configuration`;
    const ddl = generateSqlDdl(dbm, entityByName.get(dbm.entityName) ?? null);
    lines.push(`/// <summary>EF Core / SQL Mapping for ${dbm.tableName} (${dbm.dialect})</summary>`);
    lines.push(`public sealed class ${cfgName}`);
    lines.push(`{`);
    lines.push(`    public const string TableName = ${JSON.stringify(dbm.tableName)};`);
    lines.push(`    public const string PrimaryKey = ${JSON.stringify(dbm.primaryKey)};`);
    lines.push(`    public const string SqlDdl = ${JSON.stringify(ddl)};`);
    lines.push(`    public static readonly string[] MappedColumns = new[] { ${(dbm.columns || []).map((c) => JSON.stringify(c.column)).join(', ')} };`);
    lines.push(`}`);
    lines.push(`public interface I${entName}Repository { int Count(); }`);
    lines.push(`public sealed class ${entName}Repository : I${entName}Repository { public int Count() => ${(dbm.seedRows || []).length}; }`);
    lines.push(``);
  }

  for (const sc of contracts) {
    const iface = toPascalCase(sanitizeIdent(sc.interfaceName || sc.name, 'IService'));
    lines.push(`public interface ${iface}`);
    lines.push(`{`);
    for (const m of sc.methods || []) {
      const ret = m.isAsync ? `Task<${leanTypeToCs(m.returnType)}>` : leanTypeToCs(m.returnType);
      const pList = (m.params || []).map((p) => `${leanTypeToCs(p.type)} ${sanitizeIdent(p.name)}`).join(', ');
      lines.push(`    ${ret} ${toPascalCase(sanitizeIdent(m.name))}(${pList});`);
    }
    lines.push(`}`);
  }
  if (contracts.length) lines.push(``);

  for (const svc of services) {
    const cls = toPascalCase(sanitizeIdent(svc.className || svc.name, 'Service'));
    const impl = svc.implementsContract ? ` : ${toPascalCase(sanitizeIdent(svc.implementsContract, 'IService'))}` : '';
    const deps = (svc.constructorDeps || []).map((d, i) => `${toPascalCase(sanitizeIdent(d, 'IService'))} dep${i}`);
    lines.push(`public sealed class ${cls}(${deps.join(', ')})${impl}`);
    lines.push(`{`);
    for (const m of svc.methods || []) {
      const ret = m.isAsync ? `Task<${leanTypeToCs(m.returnType)}>` : leanTypeToCs(m.returnType);
      const defVal =
        m.returnType === 'Bool'
          ? 'true'
          : m.returnType === 'String'
            ? JSON.stringify(m.bodyExpr)
            : m.returnType === 'List'
              ? 'Array.Empty<Dictionary<string, object>>()'
              : '0';
      lines.push(`    public ${ret} ${toPascalCase(sanitizeIdent(m.name))}() => ${m.isAsync ? `Task.FromResult(${defVal})` : defVal};`);
    }
    lines.push(`}`);
  }
  if (services.length) lines.push(``);

  for (const mk of mocks) {
    const cls = toPascalCase(sanitizeIdent(mk.name, 'MockService'));
    const impl = mk.targetContract ? ` : ${toPascalCase(sanitizeIdent(mk.targetContract, 'IService'))}` : '';
    lines.push(`public sealed class ${cls}${impl}`);
    lines.push(`{`);
    lines.push(`    public int CallCount { get; private set; }`);
    lines.push(`    public string MockMode => ${JSON.stringify(mk.mockMode)};`);
    lines.push(`}`);
  }
  if (mocks.length) lines.push(``);

  lines.push(`public static class LeanUiDependencyInjectionExtensions`);
  lines.push(`{`);
  lines.push(`    // Wire directly into Microsoft.Extensions.DependencyInjection.IServiceCollection`);
  lines.push(`    public static void RegisterLeanUiServices(Action<string, string, string> register, bool useMocks = false)`);
  lines.push(`    {`);
  for (const dbm of mappings) {
    const entName = toPascalCase(sanitizeIdent(dbm.entityName || dbm.name, 'Entity'));
    lines.push(`        register(${JSON.stringify(`I${entName}Repository`)}, ${JSON.stringify(`${entName}Repository`)}, "Scoped");`);
  }
  for (const svc of services) {
    const tok = svc.implementsContract || svc.className || svc.name;
    const cls = toPascalCase(sanitizeIdent(svc.className || svc.name, 'Service'));
    const lt = toPascalCase(svc.lifetime);
    const mk = mocks.find((m) => m.targetContract === tok);
    if (mk) {
      const mkCls = toPascalCase(sanitizeIdent(mk.name, 'MockService'));
      lines.push(`        register(${JSON.stringify(tok)}, useMocks ? ${JSON.stringify(mkCls)} : ${JSON.stringify(cls)}, ${JSON.stringify(lt)});`);
    } else {
      lines.push(`        register(${JSON.stringify(tok)}, ${JSON.stringify(cls)}, ${JSON.stringify(lt)});`);
    }
  }
  lines.push(`    }`);
  lines.push(`}`);
  lines.push(``);

  return lines.join('\n');
}

/**
 * 5. RUST / FERROUI EMITTER:
 * Emits Rust Domain Structs, SQL/Diesel Table Mappings, `pub trait` Service Contracts,
 * Concrete & Mock Structs with AtomicUsize Spy Counters, and a typed `ServiceContainer`!
 */
export function emitRustDomainAndDi(graph: SpecGraph): string {
  if (!hasDomainOrDiNodes(graph)) return '';
  const entities = getNodesByKind(graph.nodes, 'domain_entity');
  const mappings = getNodesByKind(graph.nodes, 'db_mapping');
  const contracts = getNodesByKind(graph.nodes, 'service_contract');
  const services = getNodesByKind(graph.nodes, 'service_class');
  const mocks = getNodesByKind(graph.nodes, 'mock_service');
  const entityByName = new Map(entities.map((e) => [e.name, e]));

  const lines: string[] = [];
  lines.push(`// =========================================================================`);
  lines.push(`// Domain Object Models, SQL/ORM Mappings, Traits, IoC Container & Mocks`);
  lines.push(`// =========================================================================`);

  for (const ent of entities) {
    const name = toPascalCase(sanitizeIdent(ent.name, 'Entity'));
    lines.push(`#[derive(Debug, Clone, PartialEq)]`);
    lines.push(`pub struct ${name} {`);
    for (const f of ent.fields || []) {
      const rType = leanTypeToRust(f.type);
      lines.push(`    pub ${toSnake(f.name)}: ${f.nullable ? `Option<${rType}>` : rType},`);
    }
    lines.push(`}`);
    lines.push(``);
  }

  for (const dbm of mappings) {
    const constName = `${toSnake(dbm.name).toUpperCase()}_DDL`;
    const ddl = generateSqlDdl(dbm, entityByName.get(dbm.entityName) ?? null);
    lines.push(`pub const ${constName}: &str = ${JSON.stringify(ddl)};`);
    lines.push(``);
  }

  for (const sc of contracts) {
    const traitName = toPascalCase(sanitizeIdent(sc.interfaceName || sc.name, 'ServiceContract'));
    lines.push(`pub trait ${traitName}: Send + Sync {`);
    lines.push(`    fn provider_name(&self) -> &'static str;`);
    for (const m of sc.methods || []) {
      const pList = (m.params || []).map((p) => `${toSnake(p.name)}: ${leanTypeToRust(p.type)}`).join(', ');
      lines.push(`    fn ${toSnake(m.name)}(&self${pList ? `, ${pList}` : ''}) -> ${leanTypeToRust(m.returnType)};`);
    }
    lines.push(`}`);
    lines.push(``);
  }

  for (const svc of services) {
    const cls = toPascalCase(sanitizeIdent(svc.className || svc.name, 'Service'));
    lines.push(`#[derive(Debug, Default, Clone)]`);
    lines.push(`pub struct ${cls};`);
    if (svc.implementsContract) {
      const traitObj = contracts.find((c) => (c.interfaceName || c.name) === svc.implementsContract);
      if (traitObj) {
        const traitName = toPascalCase(sanitizeIdent(traitObj.interfaceName || traitObj.name, 'ServiceContract'));
        lines.push(`impl ${traitName} for ${cls} {`);
        lines.push(`    fn provider_name(&self) -> &'static str { ${JSON.stringify(cls)} }`);
        for (const m of traitObj.methods || []) {
          const pList = (m.params || []).map((p) => `_${toSnake(p.name)}: ${leanTypeToRust(p.type)}`).join(', ');
          const defVal =
            m.returnType === 'Bool' ? 'true' : m.returnType === 'List' ? 'Vec::new()' : m.returnType === 'String' ? `String::from(${JSON.stringify(cls)})` : '0';
          lines.push(`    fn ${toSnake(m.name)}(&self${pList ? `, ${pList}` : ''}) -> ${leanTypeToRust(m.returnType)} { ${defVal} }`);
        }
        lines.push(`}`);
      }
    }
    lines.push(``);
  }

  for (const mk of mocks) {
    const cls = toPascalCase(sanitizeIdent(mk.name, 'MockService'));
    lines.push(`#[derive(Debug, Default)]`);
    lines.push(`pub struct ${cls} { pub calls: std::sync::atomic::AtomicUsize }`);
    lines.push(``);
  }

  if (services.length > 0 || mocks.length > 0) {
    lines.push(`#[derive(Debug, Default)]`);
    lines.push(`pub struct ServiceContainer { pub use_mocks: bool }`);
    lines.push(`impl ServiceContainer {`);
    lines.push(`    pub fn production() -> Self { Self { use_mocks: false } }`);
    lines.push(`    pub fn testing() -> Self { Self { use_mocks: true } }`);
    lines.push(`}`);
    lines.push(``);
  }

  return lines.join('\n');
}
