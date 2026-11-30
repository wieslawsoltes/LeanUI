import { ExprEngine } from '../expr/index.js';
import { getNodesByKind } from '../graph/queries.js';
import type {
  DbColumnMapDef,
  DbColumnNode,
  DbMappingNode,
  DbRelationDef,
  DiBindingNode,
  DiContainerNode,
  DiModuleNode,
  DiRegistrationDef,
  DomainEntityNode,
  DomainFieldDef,
  DomainFieldNode,
  DomainMethodDef,
  GraphEdge,
  GraphNode,
  LeanType,
  MockServiceNode,
  MockStubDef,
  MockStubNode,
  RuntimeRecord,
  RuntimeStateMap,
  ServiceClassNode,
  ServiceContractNode,
  ServiceImplMethodDef,
  ServiceLifetime,
  ServiceMethodDef,
  ServiceMethodNode,
  ServiceMethodParamDef,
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
  sourceModule?: string;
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
  totalDiModules: number;
  totalAtomicNodes: number;
}

export interface EffectiveDomainGraph {
  entities: DomainEntityNode[];
  mappings: DbMappingNode[];
  contracts: ServiceContractNode[];
  services: ServiceClassNode[];
  containers: DiContainerNode[];
  mocks: MockServiceNode[];
  modules: DiModuleNode[];
  standaloneMethods: ServiceMethodNode[];
  standaloneStubs: MockStubNode[];
  allNodes: GraphNode[];
  allEdges: GraphEdge[];
  atomicCounts: {
    fields: number;
    columns: number;
    methods: number;
    bindings: number;
    stubs: number;
    modules: number;
    subPrograms: number;
  };
}

const LIFETIME_RANK: Record<ServiceLifetime, number> = {
  singleton: 3,
  scoped: 2,
  transient: 1
};

function parseParamList(raw: string | undefined): ServiceMethodParamDef[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [n, t] = part.split(':').map((s) => s.trim());
      const type = (['Nat', 'Int', 'String', 'Bool', 'List'].includes(t || '') ? t : 'Nat') as LeanType | 'List';
      return { name: n || 'arg', type };
    });
}

function fieldNodeToDef(fn: DomainFieldNode, graph: Pick<SpecGraph, 'nodes' | 'edges'>): DomainFieldDef {
  let fk = fn.foreignKey;
  if (!fk) {
    const fkEdge = graph.edges.find((e) => e.toNode === fn.id && e.toPort === 'ref');
    if (fkEdge) {
      const target = graph.nodes.find((n) => n.id === fkEdge.fromNode);
      if (target?.kind === 'domain_entity') {
        fk = { targetSource: target.name, targetField: 'id' };
      }
    }
  }
  return {
    name: fn.fieldName || fn.name,
    type: fn.fieldType || 'String',
    primaryKey: fn.primaryKey,
    required: fn.required,
    unique: fn.unique,
    nullable: fn.nullable,
    defaultValue: fn.defaultValue,
    validationExpr: fn.validationExpr,
    columnName: fn.columnName || fn.fieldName || fn.name,
    foreignKey: fk
  };
}

function columnNodeToDef(
  cn: DbColumnNode,
  graph: Pick<SpecGraph, 'nodes' | 'edges'>
): { col: DbColumnMapDef; rel?: DbRelationDef } {
  const fromFieldEdge = graph.edges.find((e) => e.toNode === cn.id && e.toPort === 'field');
  const fromField = fromFieldEdge
    ? graph.nodes.find((n): n is DomainFieldNode => n.id === fromFieldEdge.fromNode && n.kind === 'domain_field')
    : undefined;
  const targetEdge = graph.edges.find((e) => e.toNode === cn.id && e.toPort === 'target');
  const targetEnt = targetEdge
    ? graph.nodes.find((n): n is DomainEntityNode => n.id === targetEdge.fromNode && n.kind === 'domain_entity')
    : undefined;

  const prop = cn.property || fromField?.fieldName || cn.name;
  const colName = cn.column || fromField?.columnName || prop;
  const col: DbColumnMapDef = {
    property: prop,
    column: colName,
    sqlType: cn.sqlType || 'TEXT',
    nullable: cn.nullable,
    primaryKey: cn.primaryKey ?? fromField?.primaryKey,
    autoIncrement: cn.autoIncrement,
    unique: cn.unique ?? fromField?.unique,
    indexed: cn.indexed
  };
  const targetEntity = cn.targetEntity || targetEnt?.name || fromField?.foreignKey?.targetSource;
  const rel: DbRelationDef | undefined = targetEntity
    ? {
        name: targetEntity.toLowerCase(),
        kind: cn.relationKind || 'many_to_one',
        targetEntity,
        foreignKey: colName,
        cascadeDelete: cn.cascadeDelete
      }
    : undefined;
  return { col, rel };
}

function bindingNodeToDef(bn: DiBindingNode, graph: Pick<SpecGraph, 'nodes' | 'edges'>): DiRegistrationDef {
  let token = (bn.token || '').trim();
  let impl = (bn.implementation || '').trim();
  let isMock = Boolean(bn.isMock);
  let lifetime = bn.lifetime;

  const contractEdge = graph.edges.find((e) => e.toNode === bn.id && e.toPort === 'contract');
  if (contractEdge) {
    const src = graph.nodes.find((n) => n.id === contractEdge.fromNode);
    if (src?.kind === 'service_contract') token = src.interfaceName || src.name;
  }
  const implEdge = graph.edges.find((e) => e.toNode === bn.id && e.toPort === 'impl');
  if (implEdge) {
    const src = graph.nodes.find((n) => n.id === implEdge.fromNode);
    if (src?.kind === 'service_class') {
      impl = src.className || src.name;
      if (!lifetime) lifetime = src.lifetime;
    } else if (src?.kind === 'db_mapping') {
      impl = src.name;
    } else if (src?.kind === 'mock_service') {
      impl = src.name;
      isMock = true;
    }
  }

  return {
    token: token || bn.name,
    implementation: impl || bn.name,
    lifetime: lifetime || 'scoped',
    isMock,
    factoryExpr: bn.factoryExpr,
    tags: bn.tags
  };
}

/**
 * Compiles & materializes the complete effective DI/IoC/Domain/ORM graph by recursively flattening:
 * 1) Main-program atomic nodes (`domain_field`, `db_column`, `service_method`, `di_binding`, `mock_stub`)
 * 2) Embedded `subGraph` visual sub-programs on ALL 6 parent DI/Domain nodes
 * 3) Reusable `di_module` (`DiModuleNode`) sub-programs & wired `subprogram` domain/DI sub-graphs!
 */
export function compileEffectiveDomainGraph(graph: Pick<SpecGraph, 'nodes' | 'edges'>): EffectiveDomainGraph {
  const entities: DomainEntityNode[] = [];
  const mappings: DbMappingNode[] = [];
  const contracts: ServiceContractNode[] = [];
  const services: ServiceClassNode[] = [];
  const containers: DiContainerNode[] = [];
  const mocks: MockServiceNode[] = [];
  const modules: DiModuleNode[] = [];
  const standaloneMethods: ServiceMethodNode[] = [];
  const standaloneStubs: MockStubNode[] = [];
  const allNodes: GraphNode[] = [];
  const allEdges: GraphEdge[] = [];
  const atomicCounts = { fields: 0, columns: 0, methods: 0, bindings: 0, stubs: 0, modules: 0, subPrograms: 0 };

  const collectFromScope = (scope: Pick<SpecGraph, 'nodes' | 'edges'>, depth: number) => {
    if (depth > 6 || !scope?.nodes?.length) return;
    allNodes.push(...scope.nodes);
    allEdges.push(...scope.edges);

    const byId = new Map(scope.nodes.map((n) => [n.id, n]));
    const consumedMethodIds = new Set<string>();
    const consumedStubIds = new Set<string>();

    // Count atomic nodes in this scope
    for (const n of scope.nodes) {
      if (n.kind === 'domain_field') atomicCounts.fields++;
      else if (n.kind === 'db_column') atomicCounts.columns++;
      else if (n.kind === 'service_method') atomicCounts.methods++;
      else if (n.kind === 'di_binding') atomicCounts.bindings++;
      else if (n.kind === 'mock_stub') atomicCounts.stubs++;
    }

    // 1. Materialize DomainEntityNodes (inline + wired members + subGraph)
    for (const ent of getNodesByKind(scope.nodes, 'domain_entity')) {
      const fields: DomainFieldDef[] = [...(ent.fields || [])];
      const invariants: string[] = [...(ent.invariants || [])];
      const methods: DomainMethodDef[] = [...(ent.methods || [])];
      const seenFields = new Set(fields.map((f) => f.name));
      const seenMethods = new Set(methods.map((m) => m.name));

      const ingestField = (fn: DomainFieldNode, srcScope: Pick<SpecGraph, 'nodes' | 'edges'>) => {
        const def = fieldNodeToDef(fn, srcScope);
        if (!seenFields.has(def.name)) {
          seenFields.add(def.name);
          fields.push(def);
        }
        if (fn.validationExpr?.trim() && !invariants.includes(fn.validationExpr.trim())) {
          invariants.push(fn.validationExpr.trim());
        }
      };
      const ingestMethod = (mn: ServiceMethodNode) => {
        const name = mn.methodName || mn.name;
        if (!seenMethods.has(name)) {
          seenMethods.add(name);
          methods.push({ name, params: mn.params || '', returnType: mn.returnType, expr: mn.bodyExpr || '0', doc: mn.summary });
        }
      };

      for (const e of scope.edges.filter((ed) => ed.toNode === ent.id && ed.toPort === 'members')) {
        const src = byId.get(e.fromNode);
        if (src?.kind === 'domain_field') ingestField(src, scope);
        else if (src?.kind === 'service_method') {
          consumedMethodIds.add(src.id);
          ingestMethod(src);
        }
      }
      if (ent.subGraph?.nodes.length) {
        atomicCounts.subPrograms++;
        for (const sn of ent.subGraph.nodes) {
          if (sn.kind === 'domain_field') {
            atomicCounts.fields++;
            ingestField(sn, ent.subGraph);
          } else if (sn.kind === 'service_method') {
            atomicCounts.methods++;
            ingestMethod(sn);
          } else if (sn.kind === 'invariant' && sn.expr?.trim() && !invariants.includes(sn.expr.trim())) {
            invariants.push(sn.expr.trim());
          }
        }
      }
      entities.push({ ...ent, fields, invariants, methods });
    }

    // 2. Materialize DbMappingNodes (inline + wired db_column/domain_field + subGraph)
    for (const dbm of getNodesByKind(scope.nodes, 'db_mapping')) {
      const columns: DbColumnMapDef[] = [...(dbm.columns || [])];
      const relations: DbRelationDef[] = [...(dbm.relations || [])];
      const seenCols = new Set(columns.map((c) => c.column));
      const seenRels = new Set(relations.map((r) => `${r.targetEntity}:${r.foreignKey}`));

      const ingestCol = (cn: DbColumnNode, srcScope: Pick<SpecGraph, 'nodes' | 'edges'>) => {
        const { col, rel } = columnNodeToDef(cn, srcScope);
        if (!seenCols.has(col.column)) {
          seenCols.add(col.column);
          columns.push(col);
        }
        if (rel && !seenRels.has(`${rel.targetEntity}:${rel.foreignKey}`)) {
          seenRels.add(`${rel.targetEntity}:${rel.foreignKey}`);
          relations.push(rel);
        }
      };

      for (const e of scope.edges.filter((ed) => ed.toNode === dbm.id && ed.toPort === 'columns')) {
        const src = byId.get(e.fromNode);
        if (src?.kind === 'db_column') ingestCol(src, scope);
        else if (src?.kind === 'domain_field') {
          const fd = fieldNodeToDef(src, scope);
          const colName = fd.columnName || fd.name;
          if (!seenCols.has(colName)) {
            seenCols.add(colName);
            columns.push({
              property: fd.name,
              column: colName,
              sqlType: fd.type === 'Nat' || fd.type === 'Int' ? 'INTEGER' : fd.type === 'Bool' ? 'BOOLEAN' : 'TEXT',
              primaryKey: fd.primaryKey,
              nullable: fd.nullable ?? !fd.required,
              unique: fd.unique
            });
          }
        }
      }
      if (dbm.subGraph?.nodes.length) {
        atomicCounts.subPrograms++;
        for (const sn of dbm.subGraph.nodes) {
          if (sn.kind === 'db_column') {
            atomicCounts.columns++;
            ingestCol(sn, dbm.subGraph);
          }
        }
      }
      mappings.push({ ...dbm, columns, relations });
    }

    // 3. Materialize ServiceContractNodes (inline + wired service_method + subGraph)
    for (const sc of getNodesByKind(scope.nodes, 'service_contract')) {
      const methods: ServiceMethodDef[] = [...(sc.methods || [])];
      const seen = new Set(methods.map((m) => m.name));
      const ingestContractMethod = (mn: ServiceMethodNode) => {
        const name = mn.methodName || mn.name;
        if (!seen.has(name)) {
          seen.add(name);
          methods.push({
            name,
            params: parseParamList(mn.params),
            returnType: mn.returnType,
            isAsync: mn.isAsync,
            summary: mn.summary,
            postcondition: mn.postcondition
          });
        }
      };
      for (const e of scope.edges.filter((ed) => ed.toNode === sc.id && ed.toPort === 'members')) {
        const src = byId.get(e.fromNode);
        if (src?.kind === 'service_method') {
          consumedMethodIds.add(src.id);
          ingestContractMethod(src);
        }
      }
      if (sc.subGraph?.nodes.length) {
        atomicCounts.subPrograms++;
        for (const sn of sc.subGraph.nodes) {
          if (sn.kind === 'service_method') {
            atomicCounts.methods++;
            ingestContractMethod(sn);
          }
        }
      }
      contracts.push({ ...sc, methods });
    }

    // 4. Materialize ServiceClassNodes (inline + wired service_method + subGraph)
    for (const svc of getNodesByKind(scope.nodes, 'service_class')) {
      const methods: ServiceImplMethodDef[] = [...(svc.methods || [])];
      const constructorDeps: string[] = [...(svc.constructorDeps || [])];
      const seenMethods = new Set(methods.map((m) => m.name));
      const ingestImplMethod = (mn: ServiceMethodNode) => {
        const name = mn.methodName || mn.name;
        if (!seenMethods.has(name)) {
          seenMethods.add(name);
          methods.push({
            name,
            params: mn.params || '',
            returnType: mn.returnType,
            bodyExpr: mn.bodyExpr || '0',
            isAsync: mn.isAsync,
            latencyMs: mn.latencyMs
          });
        }
      };
      for (const e of scope.edges.filter((ed) => ed.toNode === svc.id && ed.toPort === 'members')) {
        const src = byId.get(e.fromNode);
        if (src?.kind === 'service_method') {
          consumedMethodIds.add(src.id);
          ingestImplMethod(src);
        }
      }
      if (svc.subGraph?.nodes.length) {
        atomicCounts.subPrograms++;
        for (const sn of svc.subGraph.nodes) {
          if (sn.kind === 'service_method') {
            atomicCounts.methods++;
            ingestImplMethod(sn);
          }
        }
      }
      services.push({ ...svc, constructorDeps, methods });
    }

    // 5. Materialize MockServiceNodes (inline + wired mock_stub + subGraph)
    for (const mk of getNodesByKind(scope.nodes, 'mock_service')) {
      const stubs: MockStubDef[] = [...(mk.stubs || [])];
      const seenStubs = new Set(stubs.map((s) => s.method));
      const ingestStub = (sn: MockStubNode) => {
        const method = sn.method || sn.name;
        if (!seenStubs.has(method)) {
          seenStubs.add(method);
          stubs.push({
            method,
            returnExpr: sn.returnExpr || 'true',
            assertMinCalls: sn.assertMinCalls
          });
        }
      };
      for (const e of scope.edges.filter((ed) => ed.toNode === mk.id && ed.toPort === 'stubs')) {
        const src = byId.get(e.fromNode);
        if (src?.kind === 'mock_stub') {
          consumedStubIds.add(src.id);
          ingestStub(src);
        }
      }
      if (mk.subGraph?.nodes.length) {
        atomicCounts.subPrograms++;
        for (const sn of mk.subGraph.nodes) {
          if (sn.kind === 'mock_stub') {
            atomicCounts.stubs++;
            ingestStub(sn);
          }
        }
      }
      mocks.push({ ...mk, stubs });
    }

    // 6. Materialize DiContainerNodes (inline + wired di_binding + subGraph)
    for (const ctr of getNodesByKind(scope.nodes, 'di_container')) {
      const registrations: DiRegistrationDef[] = [...(ctr.registrations || [])];
      const ingestBinding = (bn: DiBindingNode, srcScope: Pick<SpecGraph, 'nodes' | 'edges'>) => {
        const def = bindingNodeToDef(bn, srcScope);
        const dup = registrations.some(
          (r) => r.token === def.token && r.implementation === def.implementation && Boolean(r.isMock) === Boolean(def.isMock)
        );
        if (!dup) registrations.push(def);
      };
      for (const e of scope.edges.filter((ed) => ed.toNode === ctr.id && (ed.toPort === 'bindings' || ed.toPort === 'register'))) {
        const src = byId.get(e.fromNode);
        if (src?.kind === 'di_binding') ingestBinding(src, scope);
      }
      if (ctr.subGraph?.nodes.length) {
        atomicCounts.subPrograms++;
        for (const sn of ctr.subGraph.nodes) {
          if (sn.kind === 'di_binding') {
            ingestBinding(sn, ctr.subGraph);
          }
        }
        // Recursively collect services, contracts, mocks, entities & nested di_modules inside container subGraph!
        collectFromScope(ctr.subGraph, depth + 1);
      }
      containers.push({ ...ctr, registrations });
    }

    // 7. Recursively flatten reusable DiModuleNodes (`di_module`) and domain-bearing `subprogram` nodes!
    for (const mod of getNodesByKind(scope.nodes, 'di_module')) {
      atomicCounts.modules++;
      modules.push(mod);
      if (mod.subGraph?.nodes.length) {
        atomicCounts.subPrograms++;
        // Register any di_binding nodes inside this di_module onto containers wired to this di_module!
        const moduleBindings = getNodesByKind(mod.subGraph.nodes, 'di_binding').map((bn) => bindingNodeToDef(bn, mod.subGraph));
        if (moduleBindings.length > 0) {
          for (const e of scope.edges.filter((ed) => ed.fromNode === mod.id)) {
            const targetCtr = containers.find((c) => c.id === e.toNode);
            if (targetCtr) {
              for (const b of moduleBindings) {
                const dup = targetCtr.registrations.some(
                  (r) => r.token === b.token && r.implementation === b.implementation && Boolean(r.isMock) === Boolean(b.isMock)
                );
                if (!dup) targetCtr.registrations.push(b);
              }
            }
          }
        }
        collectFromScope(mod.subGraph, depth + 1);
      }
    }

    for (const sub of getNodesByKind(scope.nodes, 'subprogram')) {
      if (sub.subGraph?.nodes.some((n) => n.category === 'domain')) {
        atomicCounts.subPrograms++;
        collectFromScope(sub.subGraph, depth + 1);
      }
    }

    // Track standalone methods/stubs not consumed by a parent so their direct outputs still evaluate cleanly
    for (const mn of getNodesByKind(scope.nodes, 'service_method')) {
      if (!consumedMethodIds.has(mn.id)) standaloneMethods.push(mn);
    }
    for (const sn of getNodesByKind(scope.nodes, 'mock_stub')) {
      if (!consumedStubIds.has(sn.id)) standaloneStubs.push(sn);
    }
  };

  collectFromScope(graph, 0);

  return {
    entities,
    mappings,
    contracts,
    services,
    containers,
    mocks,
    modules,
    standaloneMethods,
    standaloneStubs,
    allNodes,
    allEdges,
    atomicCounts
  };
}

/* =========================================================================
 * BIDIRECTIONAL `⇄ To Nodes` CONVERTERS (INLINE PROPS -> VISUAL SUB-PROGRAM)
 * ========================================================================= */

export function domainEntityToSubGraph(ent: DomainEntityNode): SpecGraph {
  const nodes: GraphNode[] = [];
  (ent.fields || []).forEach((f, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    nodes.push({
      id: `df_${idx + 1}`,
      category: 'domain',
      kind: 'domain_field',
      name: f.name,
      fieldName: f.name,
      fieldType: f.type,
      primaryKey: f.primaryKey,
      required: f.required,
      unique: f.unique,
      nullable: f.nullable,
      defaultValue: f.defaultValue,
      validationExpr: f.validationExpr,
      columnName: f.columnName || f.name,
      foreignKey: f.foreignKey,
      x: 60 + col * 290,
      y: 60 + row * 170
    });
  });
  (ent.methods || []).forEach((m, idx) => {
    nodes.push({
      id: `dm_${idx + 1}`,
      category: 'domain',
      kind: 'service_method',
      name: m.name,
      methodName: m.name,
      params: m.params,
      returnType: m.returnType,
      bodyExpr: m.expr,
      summary: m.doc,
      x: 60 + idx * 290,
      y: 60 + (Math.ceil((ent.fields || []).length / 3) || 1) * 170
    });
  });
  return { title: `${ent.name} Domain Sub-Program`, nodes, edges: [] };
}

export function dbMappingToSubGraph(dbm: DbMappingNode): SpecGraph {
  const relByFk = new Map((dbm.relations || []).map((r) => [r.foreignKey, r]));
  const nodes: GraphNode[] = (dbm.columns || []).map((c, idx) => {
    const rel = relByFk.get(c.column);
    return {
      id: `col_${idx + 1}`,
      category: 'domain',
      kind: 'db_column',
      name: c.column,
      property: c.property,
      column: c.column,
      sqlType: c.sqlType,
      nullable: c.nullable,
      primaryKey: c.primaryKey,
      autoIncrement: c.autoIncrement,
      unique: c.unique,
      indexed: c.indexed,
      relationKind: rel?.kind,
      targetEntity: rel?.targetEntity,
      cascadeDelete: rel?.cascadeDelete,
      x: 60 + (idx % 3) * 290,
      y: 60 + Math.floor(idx / 3) * 170
    };
  });
  return { title: `${dbm.name} ORM Sub-Program`, nodes, edges: [] };
}

export function serviceContractToSubGraph(sc: ServiceContractNode): SpecGraph {
  const nodes: GraphNode[] = (sc.methods || []).map((m, idx) => ({
    id: `scm_${idx + 1}`,
    category: 'domain',
    kind: 'service_method',
    name: m.name,
    methodName: m.name,
    params: (m.params || []).map((p) => `${p.name} : ${p.type}`).join(', '),
    returnType: m.returnType,
    bodyExpr: m.returnType === 'Bool' ? 'true' : m.returnType === 'String' ? '""' : '0',
    postcondition: m.postcondition,
    isAsync: m.isAsync,
    summary: m.summary,
    x: 60 + (idx % 3) * 290,
    y: 60 + Math.floor(idx / 3) * 170
  }));
  return { title: `${sc.interfaceName || sc.name} Contract Sub-Program`, nodes, edges: [] };
}

export function serviceClassToSubGraph(svc: ServiceClassNode): SpecGraph {
  const nodes: GraphNode[] = (svc.methods || []).map((m, idx) => ({
    id: `svcm_${idx + 1}`,
    category: 'domain',
    kind: 'service_method',
    name: m.name,
    methodName: m.name,
    params: m.params || '',
    returnType: m.returnType,
    bodyExpr: m.bodyExpr || '0',
    isAsync: m.isAsync,
    latencyMs: m.latencyMs,
    x: 60 + (idx % 3) * 290,
    y: 60 + Math.floor(idx / 3) * 170
  }));
  return { title: `${svc.className || svc.name} Service Sub-Program`, nodes, edges: [] };
}

export function diContainerToSubGraph(ctr: DiContainerNode): SpecGraph {
  const nodes: GraphNode[] = (ctr.registrations || []).map((r, idx) => ({
    id: `dib_${idx + 1}`,
    category: 'domain',
    kind: 'di_binding',
    name: `Bind_${r.token}`,
    token: r.token,
    implementation: r.implementation,
    lifetime: r.lifetime,
    isMock: r.isMock,
    factoryExpr: r.factoryExpr,
    tags: r.tags,
    x: 60 + (idx % 3) * 290,
    y: 60 + Math.floor(idx / 3) * 170
  }));
  return { title: `${ctr.containerName || ctr.name} IoC Sub-Program`, nodes, edges: [] };
}

export function mockServiceToSubGraph(mk: MockServiceNode): SpecGraph {
  const nodes: GraphNode[] = (mk.stubs || []).map((s, idx) => ({
    id: `mks_${idx + 1}`,
    category: 'domain',
    kind: 'mock_stub',
    name: `Stub_${s.method}`,
    method: s.method,
    returnExpr: s.returnExpr,
    assertMinCalls: s.assertMinCalls,
    x: 60 + (idx % 3) * 290,
    y: 60 + Math.floor(idx / 3) * 170
  }));
  return { title: `${mk.name} Mock Sub-Program`, nodes, edges: [] };
}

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
 * Resolves the complete Dependency Injection / IoC graph (including main-program atomic nodes,
 * embedded sub-programs, reusable `di_module` modules, and `subprogram` domain graphs),
 * detects circular dependencies (`DI001`), missing contracts (`DI002`), captive dependencies (`DI003`),
 * duplicate registrations (`DI004`), and resolves active Mock overrides cleanly.
 */
export function resolveDiContainerGraph(graph: Pick<SpecGraph, 'nodes' | 'edges'>): DiResolutionReport {
  const eff = compileEffectiveDomainGraph(graph);
  const { entities, mappings, contracts, services, containers, mocks, modules, allNodes, allEdges, atomicCounts } = eff;

  const nodeById = new Map<string, GraphNode>(allNodes.map((n) => [n.id, n]));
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
  for (const e of allEdges) {
    const src = nodeById.get(e.fromNode);
    const dst = nodeById.get(e.toNode);
    if (src?.kind === 'service_contract' && (dst?.kind === 'service_class' || dst?.kind === 'mock_service')) {
      wiredContractForNode.set(dst.id, src.interfaceName || src.name);
    }
  }

  // Track which mocks are active
  const anyTestContainer = containers.some((c) => c.environment === 'test');
  const activeMocksByToken = new Map<string, MockServiceNode>();
  for (const mk of mocks) {
    const token = mk.targetContract || wiredContractForNode.get(mk.id) || mk.name;
    const isActive = mk.enabled || anyTestContainer;
    if (isActive && token) {
      activeMocksByToken.set(token, mk);
    }
  }

  // 1. Collect explicit container registrations (inline + wired di_binding + subGraph + wired di_module!)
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

  // 2. Auto-discover wired service_class, db_mapping, and mock_service bindings (including those from di_module/subGraph!)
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

  // 3. Build dependency adjacency map among services for cycle & captive dependency checks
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
    for (const e of allEdges) {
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

    for (const dep of depList) {
      const resolved = bindingsByToken.get(dep.token);
      if (!resolved) {
        missingContracts.push({
          requesterName: svc.className || svc.name,
          requesterNodeId: svc.id,
          contractToken: dep.token
        });
      } else {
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
    totalDbMappings: mappings.length,
    totalDiModules: modules.length,
    totalAtomicNodes:
      atomicCounts.fields +
      atomicCounts.columns +
      atomicCounts.methods +
      atomicCounts.bindings +
      atomicCounts.stubs
  };
}

/**
 * Evaluates live service method & mock stub values (including main-program atomic nodes,
 * embedded sub-programs, and reusable `di_module` sub-programs) into the runtime environment map.
 */
export function evaluateDomainRuntimeIntoEnv(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  env: RuntimeStateMap
): DiResolutionReport {
  const eff = compileEffectiveDomainGraph(graph);
  const report = resolveDiContainerGraph(graph);
  const { entities, mappings, services, containers, mocks, standaloneMethods } = eff;

  const entityByName = new Map(entities.map((e) => [e.name, e]));

  // 1. DB Mapping repositories -> expose rows, count, and generated SQL DDL
  for (const m of mappings) {
    const existingRows = Array.isArray(env[m.name]) ? (env[m.name] as RuntimeRecord[]) : m.seedRows ?? [];
    env[m.name] = existingRows;
    env[`${m.name}_count`] = existingRows.length;
    env[`${m.name}_ddl`] = generateSqlDdl(m, entityByName.get(m.entityName) ?? null);
  }

  // 2. Mock Service live state (respects runtime overrides)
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

  // 4. Standalone ServiceMethodNodes wired directly on graph
  for (const mn of standaloneMethods) {
    try {
      const ast = ExprEngine.parse(mn.bodyExpr);
      const val = ExprEngine.evaluate(ast, env);
      env[mn.name] = typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean' ? val : String(val);
    } catch {
      env[mn.name] = mn.bodyExpr;
    }
  }

  // 5. DI Container summary metrics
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
