import { ExprEngine } from '../expr/index.js';
import { getNodesByKind } from '../graph/queries.js';
import type {
  DbColumnMapDef,
  DbMappingNode,
  DiContainerNode,
  DomainEntityNode,
  GraphEdge,
  GraphNode,
  MockServiceNode,
  RuntimeRecord,
  RuntimeStateMap,
  ServiceClassNode,
  ServiceContractNode,
  ServiceLifetime,
  SpecGraph
} from '../types.js';

export interface DiResolvedBinding {
  token: string;
  implementationName: string;
  implementationNodeId: string | null;
  lifetime: ServiceLifetime;
  isMock: boolean;
  mockMode?: string;
  mockEnabled?: boolean;
  containerId?: string;
}

export interface DiCaptiveDepIssue {
  consumerName: string;
  consumerNodeId: string;
  consumerLifetime: ServiceLifetime;
  dependencyToken: string;
  dependencyLifetime: ServiceLifetime;
}

export interface DiMissingContractIssue {
  requesterName: string;
  requesterNodeId: string;
  contractToken: string;
}

export interface DiDuplicateRegIssue {
  containerName: string;
  containerNodeId: string;
  token: string;
  implementations: string[];
}

export interface DiResolutionReport {
  bindings: DiResolvedBinding[];
  bindingsByToken: Map<string, DiResolvedBinding>;
  cycles: string[][];
  captiveDeps: DiCaptiveDepIssue[];
  missingContracts: DiMissingContractIssue[];
  duplicateRegistrations: DiDuplicateRegIssue[];
  activeMockCount: number;
  totalServices: number;
  totalEntities: number;
  totalDbMappings: number;
}

const LIFETIME_RANK: Record<ServiceLifetime, number> = {
  singleton: 3,
  scoped: 2,
  transient: 1
};

/**
 * Generates idiomatic SQL DDL (`CREATE TABLE`, primary key, FKs, and indexes)
 * from a `DbMappingNode` and optional linked `DomainEntityNode`.
 */
export function generateSqlDdl(mapping: DbMappingNode, entity?: DomainEntityNode | null): string {
  const schemaPrefix = mapping.schemaName && mapping.dialect !== 'sqlite' ? `${mapping.schemaName}.` : '';
  const tableRef = `${schemaPrefix}${mapping.tableName || 'unnamed_table'}`;
  const lines: string[] = [];

  const cols: DbColumnMapDef[] =
    mapping.columns.length > 0
      ? mapping.columns
      : (entity?.fields || []).map((f) => ({
          property: f.name,
          column: f.columnName || f.name,
          sqlType:
            f.type === 'Nat' || f.type === 'Int'
              ? mapping.dialect === 'postgres'
                ? 'INTEGER'
                : 'INT'
              : f.type === 'Bool'
                ? mapping.dialect === 'sqlserver'
                  ? 'BIT'
                  : 'BOOLEAN'
                : mapping.dialect === 'sqlserver'
                  ? 'NVARCHAR(255)'
                  : 'TEXT',
          primaryKey: f.primaryKey,
          nullable: f.nullable ?? !f.required,
          unique: f.unique,
          indexed: false,
          autoIncrement: f.primaryKey && f.type === 'Nat'
        }));

  for (const col of cols) {
    const parts = [`  ${col.column} ${col.sqlType || 'TEXT'}`];
    if (col.primaryKey || col.property === mapping.primaryKey || col.column === mapping.primaryKey) {
      if (col.autoIncrement && mapping.dialect === 'postgres') {
        parts[0] = `  ${col.column} SERIAL`;
      }
      parts.push('PRIMARY KEY');
      if (col.autoIncrement && mapping.dialect === 'sqlite') parts.push('AUTOINCREMENT');
      if (col.autoIncrement && mapping.dialect === 'sqlserver') parts.push('IDENTITY(1,1)');
    } else {
      if (!col.nullable) parts.push('NOT NULL');
      if (col.unique) parts.push('UNIQUE');
    }
    lines.push(parts.join(' '));
  }

  for (const rel of mapping.relations || []) {
    if (rel.foreignKey && rel.targetEntity) {
      const targetTable = `${rel.targetEntity.toLowerCase()}s`;
      lines.push(
        `  CONSTRAINT fk_${mapping.tableName}_${rel.foreignKey} FOREIGN KEY (${rel.foreignKey}) REFERENCES ${targetTable}(id)${rel.cascadeDelete ? ' ON DELETE CASCADE' : ''}`
      );
    }
  }

  const createTable = `CREATE TABLE IF NOT EXISTS ${tableRef} (\n${lines.join(',\n')}\n);`;
  const idxLines: string[] = [];
  for (const col of cols) {
    if (col.indexed && !col.primaryKey) {
      idxLines.push(`CREATE INDEX IF NOT EXISTS idx_${mapping.tableName}_${col.column} ON ${tableRef}(${col.column});`);
    }
  }
  for (const customIdx of mapping.indexes || []) {
    if (customIdx.trim()) {
      idxLines.push(`CREATE INDEX IF NOT EXISTS idx_${mapping.tableName}_${customIdx.replace(/\W+/g, '_')} ON ${tableRef}(${customIdx});`);
    }
  }

  return [createTable, ...idxLines].join('\n');
}

/**
 * Resolves the complete Dependency Injection / IoC graph, detects circular dependencies (`DI001`),
 * missing contracts (`DI002`), captive dependencies (`DI003`), duplicate registrations (`DI004`),
 * and resolves active Mock overrides cleanly.
 */
export function resolveDiContainerGraph(graph: Pick<SpecGraph, 'nodes' | 'edges'>): DiResolutionReport {
  const entities = getNodesByKind(graph.nodes, 'domain_entity');
  const mappings = getNodesByKind(graph.nodes, 'db_mapping');
  const contracts = getNodesByKind(graph.nodes, 'service_contract');
  const services = getNodesByKind(graph.nodes, 'service_class');
  const containers = getNodesByKind(graph.nodes, 'di_container');
  const mocks = getNodesByKind(graph.nodes, 'mock_service');

  const nodeById = new Map<string, GraphNode>(graph.nodes.map((n) => [n.id, n]));
  const contractsByName = new Map<string, ServiceContractNode>();
  for (const c of contracts) {
    contractsByName.set(c.interfaceName, c);
    contractsByName.set(c.name, c);
  }

  const bindings: DiResolvedBinding[] = [];
  const bindingsByToken = new Map<string, DiResolvedBinding>();
  const duplicateRegistrations: DiDuplicateRegIssue[] = [];
  const missingContracts: DiMissingContractIssue[] = [];
  const captiveDeps: DiCaptiveDepIssue[] = [];
  const cycles: string[][] = [];

  // Map wired contract edges: service_contract -> service_class / mock_service
  const wiredContractForNode = new Map<string, string>();
  for (const e of graph.edges) {
    const src = nodeById.get(e.fromNode);
    const dst = nodeById.get(e.toNode);
    if (src?.kind === 'service_contract' && (dst?.kind === 'service_class' || dst?.kind === 'mock_service')) {
      wiredContractForNode.set(dst.id, src.interfaceName || src.name);
    }
  }

  // Track which mocks are active (enabled AND either wired to a container or matching container.environment === 'test')
  const anyTestContainer = containers.some((c) => c.environment === 'test');
  const activeMocksByToken = new Map<string, MockServiceNode>();
  for (const mk of mocks) {
    const token = mk.targetContract || wiredContractForNode.get(mk.id) || mk.name;
    const isActive = mk.enabled || anyTestContainer;
    if (isActive && token) {
      activeMocksByToken.set(token, mk);
    }
  }

  // 1. Collect explicit container registrations
  for (const ctr of containers) {
    const seenNonMock = new Map<string, string[]>();
    for (const reg of ctr.registrations || []) {
      const token = reg.token.trim();
      if (!token) continue;
      if (!reg.isMock) {
        const list = seenNonMock.get(token) ?? [];
        list.push(reg.implementation);
        seenNonMock.set(token, list);
      }
      const implNode =
        services.find((s) => s.className === reg.implementation || s.name === reg.implementation) ||
        mappings.find((m) => m.name === reg.implementation || `${m.entityName}Repository` === reg.implementation) ||
        mocks.find((m) => m.name === reg.implementation) ||
        null;

      const activeMock = activeMocksByToken.get(token);
      if (activeMock) {
        const b: DiResolvedBinding = {
          token,
          implementationName: activeMock.name,
          implementationNodeId: activeMock.id,
          lifetime: reg.lifetime,
          isMock: true,
          mockMode: activeMock.mockMode,
          mockEnabled: true,
          containerId: ctr.id
        };
        bindings.push(b);
        bindingsByToken.set(token, b);
      } else if (!reg.isMock || ctr.environment === 'test') {
        const b: DiResolvedBinding = {
          token,
          implementationName: reg.implementation,
          implementationNodeId: implNode?.id ?? null,
          lifetime: reg.lifetime,
          isMock: Boolean(reg.isMock),
          containerId: ctr.id
        };
        bindings.push(b);
        bindingsByToken.set(token, b);
      }
    }
    for (const [token, impls] of seenNonMock.entries()) {
      if (impls.length > 1) {
        duplicateRegistrations.push({
          containerName: ctr.containerName || ctr.name,
          containerNodeId: ctr.id,
          token,
          implementations: impls
        });
      }
    }
  }

  // 2. Auto-discover wired service_class, db_mapping, and mock_service bindings
  for (const svc of services) {
    const token = svc.implementsContract || wiredContractForNode.get(svc.id) || svc.className || svc.name;
    const activeMock = activeMocksByToken.get(token);
    if (!bindingsByToken.has(token)) {
      const b: DiResolvedBinding = activeMock
        ? {
            token,
            implementationName: activeMock.name,
            implementationNodeId: activeMock.id,
            lifetime: svc.lifetime,
            isMock: true,
            mockMode: activeMock.mockMode,
            mockEnabled: true
          }
        : {
            token,
            implementationName: svc.className || svc.name,
            implementationNodeId: svc.id,
            lifetime: svc.lifetime,
            isMock: false
          };
      bindings.push(b);
      bindingsByToken.set(token, b);
    }
    if (svc.className && !bindingsByToken.has(svc.className)) {
      bindingsByToken.set(svc.className, bindingsByToken.get(token)!);
    }
  }

  for (const mapNode of mappings) {
    const repoToken = `I${mapNode.entityName}Repository`;
    const activeMock = activeMocksByToken.get(repoToken) || activeMocksByToken.get(mapNode.name);
    for (const tok of [repoToken, mapNode.name]) {
      if (!bindingsByToken.has(tok)) {
        const b: DiResolvedBinding = activeMock
          ? {
              token: tok,
              implementationName: activeMock.name,
              implementationNodeId: activeMock.id,
              lifetime: 'scoped',
              isMock: true,
              mockMode: activeMock.mockMode,
              mockEnabled: true
            }
          : {
              token: tok,
              implementationName: mapNode.name,
              implementationNodeId: mapNode.id,
              lifetime: 'scoped',
              isMock: false
            };
        bindings.push(b);
        bindingsByToken.set(tok, b);
      }
    }
  }

  for (const mk of mocks) {
    const token = mk.targetContract || wiredContractForNode.get(mk.id) || mk.name;
    if (mk.enabled && !bindingsByToken.has(token)) {
      const b: DiResolvedBinding = {
        token,
        implementationName: mk.name,
        implementationNodeId: mk.id,
        lifetime: 'singleton',
        isMock: true,
        mockMode: mk.mockMode,
        mockEnabled: true
      };
      bindings.push(b);
      bindingsByToken.set(token, b);
    }
  }

  // 3. Build dependency adjacency map among services for cycle & captive dependency checks!
  const depsByServiceId = new Map<string, Array<{ token: string; targetService?: ServiceClassNode }>>();
  const serviceByToken = new Map<string, ServiceClassNode>();
  for (const svc of services) {
    serviceByToken.set(svc.className, svc);
    serviceByToken.set(svc.name, svc);
    if (svc.implementsContract) serviceByToken.set(svc.implementsContract, svc);
    const wc = wiredContractForNode.get(svc.id);
    if (wc) serviceByToken.set(wc, svc);
  }

  for (const svc of services) {
    const depList: Array<{ token: string; targetService?: ServiceClassNode }> = [];
    const seenToks = new Set<string>();
    for (const dep of svc.constructorDeps || []) {
      const clean = dep.trim();
      if (!clean || seenToks.has(clean)) continue;
      seenToks.add(clean);
      depList.push({ token: clean, targetService: serviceByToken.get(clean) });
    }
    // Also inspect incoming `inject` edges from other service_class / db_mapping / mock_service nodes
    for (const e of graph.edges) {
      if (e.toNode === svc.id && e.toPort === 'inject') {
        const src = nodeById.get(e.fromNode);
        if (src?.kind === 'service_class') {
          const tok = src.implementsContract || src.className || src.name;
          if (!seenToks.has(tok)) {
            seenToks.add(tok);
            depList.push({ token: tok, targetService: src });
          }
        } else if (src?.kind === 'db_mapping') {
          const tok = `I${src.entityName}Repository`;
          if (!seenToks.has(tok)) {
            seenToks.add(tok);
            depList.push({ token: tok });
          }
        }
      }
    }
    depsByServiceId.set(svc.id, depList);

    // Check missing contracts & captive dependencies
    for (const dep of depList) {
      const resolved = bindingsByToken.get(dep.token);
      if (!resolved) {
        missingContracts.push({
          requesterName: svc.className || svc.name,
          requesterNodeId: svc.id,
          contractToken: dep.token
        });
      } else {
        // Captive dependency: singleton consuming scoped/transient
        if (LIFETIME_RANK[svc.lifetime] > LIFETIME_RANK[resolved.lifetime] && svc.lifetime === 'singleton') {
          captiveDeps.push({
            consumerName: svc.className || svc.name,
            consumerNodeId: svc.id,
            consumerLifetime: svc.lifetime,
            dependencyToken: dep.token,
            dependencyLifetime: resolved.lifetime
          });
        }
      }
    }
  }

  // Also check explicit container registrations referencing unregistered contract dependencies
  for (const ctr of containers) {
    for (const reg of ctr.registrations || []) {
      if (reg.token && !contractsByName.has(reg.token) && !bindingsByToken.has(reg.token)) {
        missingContracts.push({
          requesterName: ctr.containerName || ctr.name,
          requesterNodeId: ctr.id,
          contractToken: reg.token
        });
      }
    }
  }

  // 4. Cycle detection across service_class dependencies (DFS)
  const visited = new Set<string>();
  const stack = new Set<string>();
  const path: string[] = [];

  const dfs = (svc: ServiceClassNode) => {
    visited.add(svc.id);
    stack.add(svc.id);
    path.push(svc.className || svc.name);
    for (const dep of depsByServiceId.get(svc.id) || []) {
      const target = dep.targetService;
      if (!target) continue;
      if (stack.has(target.id)) {
        const idx = path.indexOf(target.className || target.name);
        cycles.push([...path.slice(Math.max(0, idx)), target.className || target.name]);
      } else if (!visited.has(target.id)) {
        dfs(target);
      }
    }
    path.pop();
    stack.delete(svc.id);
  };

  for (const svc of services) {
    if (!visited.has(svc.id)) dfs(svc);
  }

  // Deduplicate bindings by token for clean presentation
  const uniqueBindings = [...bindingsByToken.values()].filter(
    (b, idx, arr) => arr.findIndex((x) => x.token === b.token) === idx
  );

  return {
    bindings: uniqueBindings,
    bindingsByToken,
    cycles,
    captiveDeps,
    missingContracts,
    duplicateRegistrations,
    activeMockCount: uniqueBindings.filter((b) => b.isMock).length,
    totalServices: services.length,
    totalEntities: entities.length,
    totalDbMappings: mappings.length
  };
}

/**
 * Evaluates live service method & mock stub values into the runtime environment map
 * so Live Preview, Multi-View, Prototype, and Scratchpad react to DI & Mock toggles instantly!
 */
export function evaluateDomainRuntimeIntoEnv(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  env: RuntimeStateMap
): DiResolutionReport {
  const report = resolveDiContainerGraph(graph);
  const entities = getNodesByKind(graph.nodes, 'domain_entity');
  const mappings = getNodesByKind(graph.nodes, 'db_mapping');
  const services = getNodesByKind(graph.nodes, 'service_class');
  const containers = getNodesByKind(graph.nodes, 'di_container');
  const mocks = getNodesByKind(graph.nodes, 'mock_service');

  const entityByName = new Map(entities.map((e) => [e.name, e]));

  // 1. DB Mapping repositories -> expose rows, count, and generated SQL DDL
  for (const m of mappings) {
    const existingRows = Array.isArray(env[m.name]) ? (env[m.name] as RuntimeRecord[]) : m.seedRows ?? [];
    env[m.name] = existingRows;
    env[`${m.name}_count`] = existingRows.length;
    env[`${m.name}_ddl`] = generateSqlDdl(m, entityByName.get(m.entityName) ?? null);
  }

  // 2. Mock Service live state (respects runtime overrides like `${mock.name}_enabled` or `${mock.name}_mode`)
  const activeMockByContract = new Map<string, MockServiceNode>();
  for (const mk of mocks) {
    const enabled = env[`${mk.name}_enabled`] !== undefined ? Boolean(env[`${mk.name}_enabled`]) : mk.enabled;
    const mode = String(env[`${mk.name}_mode`] ?? mk.mockMode);
    const calls = Number(env[`${mk.name}_calls`] ?? 0);
    env[`${mk.name}_enabled`] = enabled;
    env[`${mk.name}_mode`] = mode;
    env[`${mk.name}_calls`] = calls;
    if (enabled && mk.targetContract) {
      activeMockByContract.set(mk.targetContract, mk);
    }
    for (const stub of mk.stubs || []) {
      try {
        const ast = ExprEngine.parse(stub.returnExpr);
        const val = ExprEngine.evaluate(ast, env);
        env[`${mk.name}_${stub.method}`] = typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean' ? val : String(val);
      } catch {
        env[`${mk.name}_${stub.method}`] = stub.returnExpr;
      }
    }
  }

  // 3. Service Class methods (automatically overridden by active MockService when enabled!)
  for (const svc of services) {
    const token = svc.implementsContract || svc.className || svc.name;
    const mockOverride = activeMockByContract.get(token);
    const isMocked = Boolean(mockOverride);
    const mockMode = mockOverride ? String(env[`${mockOverride.name}_mode`] ?? mockOverride.mockMode) : '';
    const isFault = isMocked && mockMode === 'fault';
    env[`${svc.name}_mocked`] = isMocked;
    env[`${svc.name}_status`] = isFault
      ? `FAULT: ${mockOverride?.errorMessage || 'Simulated service failure'}`
      : isMocked
        ? `MOCK (${mockMode})`
        : `LIVE (${svc.lifetime})`;

    for (const m of svc.methods || []) {
      const stub = mockOverride?.stubs.find((s) => s.method === m.name);
      if (isFault) {
        env[`${svc.name}_${m.name}`] = m.returnType === 'Bool' ? false : m.returnType === 'Nat' || m.returnType === 'Int' ? 0 : `ERROR: ${mockOverride?.errorMessage || 'Fault'}`;
        continue;
      }
      const exprToEval = stub ? stub.returnExpr : m.bodyExpr;
      try {
        const ast = ExprEngine.parse(exprToEval);
        const val = ExprEngine.evaluate(ast, env);
        env[`${svc.name}_${m.name}`] = typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean' ? val : String(val);
      } catch {
        env[`${svc.name}_${m.name}`] = exprToEval;
      }
    }
  }

  // 4. DI Container summary metrics
  for (const ctr of containers) {
    const activeEnv = String(env[`${ctr.name}_env`] ?? ctr.environment);
    env[`${ctr.name}_env`] = activeEnv;
    env[`${ctr.name}_bindings`] = report.bindings.length;
    env[`${ctr.name}_mocks`] = activeMockByContract.size;
    env[`${ctr.name}_healthy`] =
      report.cycles.length === 0 && report.missingContracts.length === 0 && report.captiveDeps.length === 0;
  }

  return report;
}

export function findConnectedEdgeNodes(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  nodeId: string,
  portId: string
): GraphNode[] {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  return graph.edges
    .filter((e: GraphEdge) => e.toNode === nodeId && e.toPort === portId)
    .map((e) => byId.get(e.fromNode))
    .filter((n): n is GraphNode => Boolean(n));
}
