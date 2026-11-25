import { ExprEngine } from '../expr/index.js';
import type {
  CollectionFieldDef,
  DataFieldDef,
  DataFileFormat,
  DataQueryNode,
  DataSourceNode,
  DataSourceProvider,
  HackerNewsFeed,
  RuntimePrimitive,
  RuntimeRecord,
  RuntimeStateMap,
  SpecGraph
} from '../types.js';
import { cloneGraph, coerceInitValue } from '../utils.js';

export interface DataProviderMeta {
  id: DataSourceProvider;
  label: string;
  shortLabel: string;
  category: 'online' | 'firebase' | 'database' | 'file';
  description: string;
  defaultEndpoint: string;
  supportsOnlineFetch: boolean;
  supportsLocalCrud: boolean;
  supportsRealtimeSync: boolean;
  supportsFileUpload: boolean;
}

export const DATA_PROVIDER_META: Record<DataSourceProvider, DataProviderMeta> = {
  hacker_news: {
    id: 'hacker_news',
    label: 'Hacker News Live API (Firebase RTDB)',
    shortLabel: 'HN Live',
    category: 'online',
    description: 'Official live Hacker News Firebase REST API (top, new, best, ask, show stories)',
    defaultEndpoint: 'https://hacker-news.firebaseio.com/v0',
    supportsOnlineFetch: true,
    supportsLocalCrud: false,
    supportsRealtimeSync: false,
    supportsFileUpload: false
  },
  rest: {
    id: 'rest',
    label: 'REST Service (HTTP / JSON)',
    shortLabel: 'REST API',
    category: 'online',
    description: 'Typed HTTP REST API connector with JSON path extraction, headers & auth',
    defaultEndpoint: 'https://jsonplaceholder.typicode.com/posts?_limit=10',
    supportsOnlineFetch: true,
    supportsLocalCrud: true,
    supportsRealtimeSync: false,
    supportsFileUpload: false
  },
  graphql: {
    id: 'graphql',
    label: 'GraphQL Endpoint',
    shortLabel: 'GraphQL',
    category: 'online',
    description: 'Typed GraphQL POST query connector with response data path mapping',
    defaultEndpoint: 'https://countries.trevorblades.com/graphql',
    supportsOnlineFetch: true,
    supportsLocalCrud: false,
    supportsRealtimeSync: false,
    supportsFileUpload: false
  },
  websocket: {
    id: 'websocket',
    label: 'WebSocket / Live Stream',
    shortLabel: 'WS Stream',
    category: 'online',
    description: 'Realtime streaming data feed over WebSocket (wss://) or live telemetry',
    defaultEndpoint: 'wss://ws.postman-echo.com/raw',
    supportsOnlineFetch: true,
    supportsLocalCrud: true,
    supportsRealtimeSync: true,
    supportsFileUpload: false
  },
  firebase_rtdb: {
    id: 'firebase_rtdb',
    label: 'Firebase Realtime Database',
    shortLabel: 'Firebase RTDB',
    category: 'firebase',
    description: 'Firebase Realtime DB (.json REST + live multi-tab BroadcastChannel realtime sync)',
    defaultEndpoint: 'local://firebase-rtdb/items',
    supportsOnlineFetch: true,
    supportsLocalCrud: true,
    supportsRealtimeSync: true,
    supportsFileUpload: false
  },
  firestore: {
    id: 'firestore',
    label: 'Firebase Cloud Firestore',
    shortLabel: 'Firestore',
    category: 'firebase',
    description: 'Modern Firestore document collection with live onSnapshot sync & security rules',
    defaultEndpoint: 'local://firestore/tickets',
    supportsOnlineFetch: true,
    supportsLocalCrud: true,
    supportsRealtimeSync: true,
    supportsFileUpload: false
  },
  ms_access: {
    id: 'ms_access',
    label: 'MS Access Relational Table',
    shortLabel: 'MS Access',
    category: 'database',
    description: 'Relational database table with Autonumber PK, Foreign Keys, Queries, Forms & CSV export',
    defaultEndpoint: 'access://OrdersDB/Orders',
    supportsOnlineFetch: false,
    supportsLocalCrud: true,
    supportsRealtimeSync: true,
    supportsFileUpload: true
  },
  sql_db: {
    id: 'sql_db',
    label: 'SQL / Local Relational Database',
    shortLabel: 'SQL DB',
    category: 'database',
    description: 'Typed SQL / browser-persisted relational table with primary & foreign key checks',
    defaultEndpoint: 'sql://local/records',
    supportsOnlineFetch: false,
    supportsLocalCrud: true,
    supportsRealtimeSync: true,
    supportsFileUpload: true
  },
  local_file: {
    id: 'local_file',
    label: 'Local File (CSV / JSON / TSV / NDJSON)',
    shortLabel: 'Local File',
    category: 'file',
    description: 'Import & export local CSV, TSV, JSON, or NDJSON files directly with typed schema coercion',
    defaultEndpoint: 'data.csv',
    supportsOnlineFetch: false,
    supportsLocalCrud: true,
    supportsRealtimeSync: false,
    supportsFileUpload: true
  }
};

export const DATA_PROVIDER_LIST: DataProviderMeta[] = Object.values(DATA_PROVIDER_META);

export function extractDomainFromUrl(url: string): string {
  if (!url) return 'news.ycombinator.com';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'news.ycombinator.com';
  }
}

/** RFC-4180 compliant CSV / TSV parser supporting quoted fields, embedded delimiters & escaped quotes. */
export function parseCsvText(text: string, delimiter = ','): Record<string, string>[] {
  const input = (text || '').replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (input[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim()).filter(Boolean);
  return rows.slice(1).map((cols) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    return obj;
  });
}

function escapeCsvCell(value: unknown, delimiter = ','): string {
  const str = String(value ?? '');
  if (str.includes(delimiter) || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeToCsv(
  rows: readonly RuntimeRecord[],
  schema: readonly CollectionFieldDef[],
  delimiter = ','
): string {
  const cols = schema.length ? schema.map((f) => f.name) : rows[0] ? Object.keys(rows[0]) : [];
  if (!cols.length) return '';
  const headerLine = cols.map((c) => escapeCsvCell(c, delimiter)).join(delimiter);
  const bodyLines = rows.map((r) => cols.map((c) => escapeCsvCell(r[c], delimiter)).join(delimiter));
  return [headerLine, ...bodyLines].join('\n');
}

export function parseNdjsonText(text: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const rawLine of (text || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    try {
      const parsed = JSON.parse(line);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        out.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Skip malformed line
    }
  }
  return out;
}

export function serializeToNdjson(rows: readonly RuntimeRecord[]): string {
  return rows.map((r) => JSON.stringify(r)).join('\n');
}

/** Traverse a dot-delimited JSON path like `data.items` or `hits`. */
export function extractJsonPath(payload: unknown, path?: string): unknown {
  if (!path || !path.trim()) return payload;
  let cur: unknown = payload;
  for (const part of path.trim().split('.')) {
    if (!part) continue;
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

/** Unwrap a Google Cloud Firestore REST document `{ name, fields: { k: { stringValue | integerValue | ... } } }`. */
export function unwrapFirestoreDocument(doc: Record<string, unknown>): Record<string, unknown> {
  const fields = doc.fields as Record<string, Record<string, unknown>> | undefined;
  if (!fields || typeof fields !== 'object') return doc;
  const out: Record<string, unknown> = {};
  if (typeof doc.name === 'string') {
    const segs = doc.name.split('/');
    out.id = segs[segs.length - 1] || '';
  }
  for (const [k, v] of Object.entries(fields)) {
    if (!v || typeof v !== 'object') continue;
    if ('stringValue' in v) out[k] = String(v.stringValue);
    else if ('integerValue' in v) out[k] = Number(v.integerValue);
    else if ('doubleValue' in v) out[k] = Math.round(Number(v.doubleValue));
    else if ('booleanValue' in v) out[k] = Boolean(v.booleanValue);
    else if ('timestampValue' in v) out[k] = String(v.timestampValue);
    else if ('nullValue' in v) out[k] = '';
  }
  return out;
}

/** Coerce raw external JSON/CSV/Firestore objects into strictly Lean-typed RuntimeRecords. */
export function coerceRowsToSchema(
  rawRows: readonly Record<string, unknown>[],
  schema: readonly DataFieldDef[]
): RuntimeRecord[] {
  return rawRows.map((raw, idx) => {
    const row: RuntimeRecord = {};
    for (const f of schema) {
      let val: unknown;
      if (f.sourceKey && f.sourceKey.includes('.')) {
        val = extractJsonPath(raw, f.sourceKey);
      } else if (f.sourceKey && f.sourceKey in raw) {
        val = raw[f.sourceKey];
      } else if (f.name in raw) {
        val = raw[f.name];
      } else {
        // Case-insensitive header fallback (great for CSV files!)
        const lower = (f.sourceKey || f.name).toLowerCase();
        const matchKey = Object.keys(raw).find((k) => k.toLowerCase() === lower);
        val = matchKey ? raw[matchKey] : undefined;
      }
      if ((val === undefined || val === null || val === '') && f.autoIncrement && (f.type === 'Nat' || f.type === 'Int')) {
        val = idx + 1;
      } else if ((val === undefined || val === null || val === '') && f.defaultValue !== undefined) {
        val = f.defaultValue;
      }
      row[f.name] = coerceInitValue(val, f.type) as RuntimePrimitive;
    }
    return row;
  });
}

/** Parse uploaded/pasted local file text (JSON, CSV, TSV, or NDJSON) into strictly typed records. */
export function parseLocalDataFile(
  content: string,
  format: DataFileFormat,
  schema: readonly DataFieldDef[],
  responsePath?: string
): RuntimeRecord[] {
  let raw: Record<string, unknown>[] = [];
  if (format === 'csv') {
    raw = parseCsvText(content, ',');
  } else if (format === 'tsv') {
    raw = parseCsvText(content, '\t');
  } else if (format === 'ndjson') {
    raw = parseNdjsonText(content);
  } else {
    const parsed = JSON.parse(content);
    const target = extractJsonPath(parsed, responsePath);
    if (Array.isArray(target)) {
      raw = target.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'));
    } else if (target && typeof target === 'object') {
      raw = Object.entries(target as Record<string, unknown>).map(([k, v]) =>
        v && typeof v === 'object' ? { id: k, ...(v as Record<string, unknown>) } : { id: k, value: v }
      );
    }
  }
  return coerceRowsToSchema(raw, schema);
}

/* Browser-safe Local Persistence + BroadcastChannel Realtime Sync (Firebase & MS Access emulator) */
function getStorageKey(node: Pick<DataSourceNode, 'provider' | 'name' | 'firebaseCollection' | 'endpoint'>): string {
  const suffix = node.firebaseCollection || node.endpoint || node.name;
  return `leanui.ds.v1.${node.provider}.${suffix}`;
}

function getBroadcastChannelName(node: Pick<DataSourceNode, 'provider' | 'name' | 'firebaseCollection'>): string {
  return `leanui-rt-${node.provider}-${node.firebaseCollection || node.name}`;
}

export function loadPersistedDataSourceRows(node: DataSourceNode): RuntimeRecord[] | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(getStorageKey(node));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return coerceRowsToSchema(parsed as Record<string, unknown>[], node.schema);
  } catch {
    return null;
  }
}

export function savePersistedDataSourceRows(node: DataSourceNode, rows: readonly RuntimeRecord[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getStorageKey(node), JSON.stringify(rows));
    }
    if (node.realtimeSync && typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(getBroadcastChannelName(node));
      ch.postMessage({ type: 'sync', rows });
      ch.close();
    }
  } catch {
    // Ignore storage/channel quota errors in restricted sandboxes
  }
}

export function subscribeRealtimeDataSource(
  node: DataSourceNode,
  onRows: (rows: RuntimeRecord[]) => void
): () => void {
  if (!node.realtimeSync || typeof BroadcastChannel === 'undefined') {
    return () => {};
  }
  try {
    const ch = new BroadcastChannel(getBroadcastChannelName(node));
    ch.onmessage = (ev: MessageEvent) => {
      if (ev.data && ev.data.type === 'sync' && Array.isArray(ev.data.rows)) {
        onRows(coerceRowsToSchema(ev.data.rows as Record<string, unknown>[], node.schema));
      }
    };
    return () => ch.close();
  } catch {
    return () => {};
  }
}

export interface FetchDataSourceResult {
  ok: boolean;
  rows: RuntimeRecord[];
  source: 'live' | 'persisted' | 'fallback';
  statusText: string;
  durationMs: number;
  error?: string;
}

export interface FetchDataSourceOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  paramValue?: RuntimePrimitive;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetchImpl(url, { ...init, signal: controller?.signal });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Execute a live DataSource fetch across all 9 supported providers:
 * - `hacker_news`: Real official Hacker News Firebase REST API (`top`/`new`/`best`/`ask`/`show`)
 * - `rest`: Live HTTP REST JSON endpoint with path extraction & auth headers
 * - `graphql`: Live GraphQL POST query
 * - `firebase_rtdb`: Live Firebase RTDB `.json` REST endpoint or local realtime emulator
 * - `firestore`: Live Cloud Firestore REST documents or local realtime emulator
 * - `ms_access` / `sql_db`: Browser-persisted relational table
 * - `local_file`: Persisted uploaded file or seed rows
 * - `websocket`: Live stream or seed fallback
 */
export async function fetchDataSourceRows(
  node: DataSourceNode,
  opts: FetchDataSourceOptions = {}
): Promise<FetchDataSourceResult> {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const elapsed = () => Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
  const fallbackRows = coerceRowsToSchema(node.seedRows || [], node.schema);
  const fetchImpl = opts.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
  const timeoutMs = opts.timeoutMs ?? 6500;
  const limit = Math.max(1, Math.min(100, node.limit ?? 15));

  // Local / Relational / File providers (check persisted storage first!)
  if (node.provider === 'ms_access' || node.provider === 'sql_db' || node.provider === 'local_file') {
    const persisted = node.persistLocally !== false ? loadPersistedDataSourceRows(node) : null;
    const rows = persisted ?? fallbackRows;
    return {
      ok: true,
      rows,
      source: persisted ? 'persisted' : 'fallback',
      statusText: persisted
        ? `Loaded ${rows.length} persisted ${DATA_PROVIDER_META[node.provider].shortLabel} rows`
        : `Ready (${rows.length} seed rows)`,
      durationMs: elapsed()
    };
  }

  // Firebase RTDB / Firestore in local emulator mode (`local://...` or no https URL)
  if (
    (node.provider === 'firebase_rtdb' || node.provider === 'firestore') &&
    (!node.endpoint || !/^https?:\/\//i.test(node.endpoint.trim()))
  ) {
    const persisted = loadPersistedDataSourceRows(node);
    const rows = persisted ?? fallbackRows;
    return {
      ok: true,
      rows,
      source: persisted ? 'persisted' : 'live',
      statusText: `● Realtime Sync (${rows.length} docs)`,
      durationMs: elapsed()
    };
  }

  if (!fetchImpl) {
    return {
      ok: true,
      rows: fallbackRows,
      source: 'fallback',
      statusText: `Offline fallback (${fallbackRows.length} rows)`,
      durationMs: elapsed()
    };
  }

  try {
    // 1. Official Hacker News Firebase REST API (`https://hacker-news.firebaseio.com/v0`)
    if (node.provider === 'hacker_news') {
      const base = (node.endpoint || 'https://hacker-news.firebaseio.com/v0').replace(/\/+$/, '');
      const allowedFeeds: HackerNewsFeed[] = ['top', 'new', 'best', 'ask', 'show'];
      const paramStr = typeof opts.paramValue === 'string' ? opts.paramValue.toLowerCase().trim() : '';
      const feed: HackerNewsFeed = allowedFeeds.includes(paramStr as HackerNewsFeed)
        ? (paramStr as HackerNewsFeed)
        : node.hnFeed || 'top';

      const idsRes = await fetchWithTimeout(`${base}/${feed}stories.json`, { method: 'GET' }, timeoutMs, fetchImpl);
      if (!idsRes.ok) throw new Error(`HTTP ${idsRes.status}`);
      const allIds = (await idsRes.json()) as number[];
      if (!Array.isArray(allIds) || allIds.length === 0) throw new Error('Empty story list');

      const topIds = allIds.slice(0, limit);
      const rawItems = await Promise.all(
        topIds.map(async (id, idx) => {
          try {
            const r = await fetchWithTimeout(`${base}/item/${id}.json`, { method: 'GET' }, timeoutMs, fetchImpl);
            if (!r.ok) return null;
            const item = (await r.json()) as Record<string, unknown> | null;
            if (!item || !item.title) return null;
            const storyUrl =
              typeof item.url === 'string' && item.url.trim()
                ? item.url.trim()
                : `https://news.ycombinator.com/item?id=${id}`;
            return {
              ...item,
              id: Number(item.id ?? id),
              rank: idx + 1,
              title: String(item.title ?? ''),
              by: String(item.by ?? 'anon'),
              score: Number(item.score ?? 0),
              descendants: Number(item.descendants ?? 0),
              comments: Number(item.descendants ?? 0),
              url: storyUrl,
              domain: extractDomainFromUrl(storyUrl)
            } as Record<string, unknown>;
          } catch {
            return null;
          }
        })
      );

      const validItems = rawItems.filter((x): x is Record<string, unknown> => x !== null);
      if (!validItems.length) throw new Error('Failed to hydrate HN stories');
      const coerced = coerceRowsToSchema(validItems, node.schema);
      return {
        ok: true,
        rows: coerced,
        source: 'live',
        statusText: `● Live HN /${feed}stories (${coerced.length} stories · ${elapsed()}ms)`,
        durationMs: elapsed()
      };
    }

    // Build shared headers for REST / GraphQL / Firebase HTTP calls
    const headers: Record<string, string> = { Accept: 'application/json', ...(node.headers || {}) };
    if (node.authMode === 'bearer' && node.authToken) {
      headers.Authorization = `Bearer ${node.authToken}`;
    } else if (node.authMode === 'apiKey' && node.authToken) {
      headers['X-API-Key'] = node.authToken;
    }

    // 2. GraphQL Endpoint
    if (node.provider === 'graphql') {
      headers['Content-Type'] = 'application/json';
      const res = await fetchWithTimeout(
        node.endpoint,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ query: node.graphqlQuery || '{ __typename }' })
        },
        timeoutMs,
        fetchImpl
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const extracted = extractJsonPath(json, node.responsePath || 'data');
      const arr = Array.isArray(extracted)
        ? extracted
        : extracted && typeof extracted === 'object'
          ? (Object.values(extracted as Record<string, unknown>).find(Array.isArray) as unknown[]) || []
          : [];
      const coerced = coerceRowsToSchema(
        arr.slice(0, limit).filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object')),
        node.schema
      );
      return {
        ok: true,
        rows: coerced,
        source: 'live',
        statusText: `● Live GraphQL (${coerced.length} rows · ${elapsed()}ms)`,
        durationMs: elapsed()
      };
    }

    // 3. Live Cloud Firestore REST API
    if (node.provider === 'firestore') {
      const res = await fetchWithTimeout(node.endpoint, { method: 'GET', headers }, timeoutMs, fetchImpl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { documents?: Record<string, unknown>[] };
      const docs = Array.isArray(json.documents) ? json.documents.map(unwrapFirestoreDocument) : [];
      const coerced = coerceRowsToSchema(docs.slice(0, limit), node.schema);
      return {
        ok: true,
        rows: coerced,
        source: 'live',
        statusText: `● Live Firestore (${coerced.length} docs · ${elapsed()}ms)`,
        durationMs: elapsed()
      };
    }

    // 4. Live REST Service or Firebase RTDB `.json`
    const url =
      node.provider === 'firebase_rtdb' && !node.endpoint.endsWith('.json')
        ? `${node.endpoint.replace(/\/+$/, '')}.json`
        : node.endpoint;
    const res = await fetchWithTimeout(
      url,
      { method: node.method || 'GET', headers },
      timeoutMs,
      fetchImpl
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const target = extractJsonPath(json, node.responsePath);
    let list: Record<string, unknown>[] = [];
    if (Array.isArray(target)) {
      list = target.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'));
    } else if (target && typeof target === 'object') {
      list = Object.entries(target as Record<string, unknown>).map(([k, v]) =>
        v && typeof v === 'object' ? { id: k, ...(v as Record<string, unknown>) } : { id: k, value: v }
      );
    }
    const coerced = coerceRowsToSchema(list.slice(0, limit), node.schema);
    return {
      ok: true,
      rows: coerced,
      source: 'live',
      statusText: `● Live ${DATA_PROVIDER_META[node.provider].shortLabel} (${coerced.length} rows · ${elapsed()}ms)`,
      durationMs: elapsed()
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      rows: fallbackRows,
      source: 'fallback',
      statusText: `⚠ Fallback (${fallbackRows.length} cached rows · ${msg})`,
      durationMs: elapsed(),
      error: msg
    };
  }
}

export interface ForeignKeyViolation {
  sourceName: string;
  fieldName: string;
  targetSource: string;
  targetField: string;
  rowIndex: number;
  badValue: RuntimePrimitive;
}

/** Validate MS Access / SQL foreign-key referential integrity across all DataSources in a graph. */
export function validateForeignKeys(
  graph: Pick<SpecGraph, 'nodes'>,
  stateMap: RuntimeStateMap
): ForeignKeyViolation[] {
  const violations: ForeignKeyViolation[] = [];
  const dataSources = graph.nodes.filter((n): n is DataSourceNode => n.kind === 'datasource');

  for (const ds of dataSources) {
    const rows = Array.isArray(stateMap[ds.name]) ? (stateMap[ds.name] as RuntimeRecord[]) : ds.seedRows || [];
    for (const f of ds.schema) {
      if (!f.foreignKey || !f.foreignKey.targetSource || !f.foreignKey.targetField) continue;
      const targetRows = Array.isArray(stateMap[f.foreignKey.targetSource])
        ? (stateMap[f.foreignKey.targetSource] as RuntimeRecord[])
        : [];
      const validKeys = new Set(targetRows.map((r) => String(r[f.foreignKey!.targetField] ?? '')));
      rows.forEach((row, idx) => {
        const val = row[f.name];
        if (!validKeys.has(String(val ?? ''))) {
          violations.push({
            sourceName: ds.name,
            fieldName: f.name,
            targetSource: f.foreignKey!.targetSource,
            targetField: f.foreignKey!.targetField,
            rowIndex: idx,
            badValue: val
          });
        }
      });
    }
  }
  return violations;
}

/** Insert a new typed record into a DataSource (supports MS Access Autonumber PK, FK integrity & Firebase sync). */
export function insertDataSourceRecord(
  node: DataSourceNode,
  draft: Record<string, unknown>,
  graph: Pick<SpecGraph, 'nodes'>,
  stateMap: RuntimeStateMap
): { ok: boolean; rows: RuntimeRecord[]; record?: RuntimeRecord; error?: string } {
  const existing = Array.isArray(stateMap[node.name])
    ? cloneGraph(stateMap[node.name] as RuntimeRecord[])
    : coerceRowsToSchema(node.seedRows || [], node.schema);

  const nextRec: RuntimeRecord = {};
  for (const f of node.schema) {
    let val = draft[f.name];
    if (f.autoIncrement && (f.type === 'Nat' || f.type === 'Int') && (val === undefined || val === '' || Number(val) === 0)) {
      const maxExisting = existing.reduce((m, r) => Math.max(m, Number(r[f.name]) || 0), 0);
      val = maxExisting + 1;
    } else if ((val === undefined || val === '') && f.defaultValue !== undefined) {
      val = f.defaultValue;
    }
    if (f.required && (val === undefined || val === null || String(val).trim() === '')) {
      return { ok: false, rows: existing, error: `Required field '${f.name}' cannot be empty` };
    }
    nextRec[f.name] = coerceInitValue(val, f.type) as RuntimePrimitive;

    // Enforce Foreign Key referential integrity (MS Access / SQL)
    if (f.foreignKey && f.foreignKey.targetSource && f.foreignKey.targetField) {
      const targetRows = Array.isArray(stateMap[f.foreignKey.targetSource])
        ? (stateMap[f.foreignKey.targetSource] as RuntimeRecord[])
        : [];
      const exists = targetRows.some((tr) => String(tr[f.foreignKey!.targetField]) === String(nextRec[f.name]));
      if (!exists) {
        return {
          ok: false,
          rows: existing,
          error: `FK violation: ${node.name}.${f.name}=${nextRec[f.name]} not found in ${f.foreignKey.targetSource}.${f.foreignKey.targetField}`
        };
      }
    }
  }

  // Enforce unique Primary Key
  const pkField = node.primaryKeyField || node.schema.find((f) => f.primaryKey)?.name;
  if (pkField) {
    const pkDup = existing.some((r) => String(r[pkField]) === String(nextRec[pkField]));
    if (pkDup) {
      return { ok: false, rows: existing, error: `Primary key '${pkField}'=${nextRec[pkField]} already exists` };
    }
  }

  const nextRows = [...existing, nextRec];
  if (node.persistLocally !== false) {
    savePersistedDataSourceRows(node, nextRows);
  }
  return { ok: true, rows: nextRows, record: nextRec };
}

/** Resolve the full output column schema of a `DataQueryNode` (including joined columns from `joinWith`). */
export function getEffectiveQuerySchema(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  queryNode: DataQueryNode
): DataFieldDef[] {
  const srcEdge = graph.edges.find((e) => e.toNode === queryNode.id && e.toPort === 'source');
  const srcNode = srcEdge ? graph.nodes.find((n) => n.id === srcEdge.fromNode) : null;
  let baseFields: DataFieldDef[] = [];
  if (srcNode && (srcNode.kind === 'datasource' || srcNode.kind === 'collection')) {
    baseFields = srcNode.schema.map((f) => ({ ...f }));
  } else if (srcNode && srcNode.kind === 'data_query') {
    baseFields = getEffectiveQuerySchema(graph, srcNode);
  }

  const joinEdge = graph.edges.find((e) => e.toNode === queryNode.id && e.toPort === 'joinWith');
  const joinNode = joinEdge ? graph.nodes.find((n) => n.id === joinEdge.fromNode) : null;
  if (joinNode && queryNode.joinType && queryNode.joinType !== 'none') {
    const joinFields: DataFieldDef[] =
      joinNode.kind === 'datasource' || joinNode.kind === 'collection'
        ? joinNode.schema.map((f) => ({ ...f }))
        : joinNode.kind === 'data_query'
          ? getEffectiveQuerySchema(graph, joinNode)
          : [];
    const seen = new Set(baseFields.map((f) => f.name));
    const prefix = queryNode.joinPrefix ?? '';
    for (const jf of joinFields) {
      const projectedName = prefix ? `${prefix}${jf.name}` : seen.has(jf.name) ? `joined_${jf.name}` : jf.name;
      if (!seen.has(projectedName)) {
        seen.add(projectedName);
        baseFields.push({ name: projectedName, type: jf.type });
      }
    }
  }

  return baseFields;
}

export interface DataQueryResult {
  rows: RuntimeRecord[];
  count: number;
  sum: number;
}

/**
 * Execute an MS Access / SQL / Firestore declarative DataQuery:
 * 1. Optional `INNER` / `LEFT` Join with `joinRows` on `joinLocalKey === joinForeignKey`
 * 2. Optional `WHERE` filter expression (can reference both row fields AND ViewModel state fields!)
 * 3. Optional substring search on `searchField` using `filterVal`
 * 4. Optional `ORDER BY` (`sortBy` + `sortDir`)
 * 5. Optional `LIMIT`
 * 6. Computes `count` and numeric `sum` of `aggregateField`
 */
export function executeDataQuery(
  queryNode: DataQueryNode,
  primaryRows: readonly RuntimeRecord[],
  joinRows: readonly RuntimeRecord[],
  env: RuntimeStateMap,
  filterVal?: RuntimePrimitive
): DataQueryResult {
  let working: RuntimeRecord[] = primaryRows.map((r) => ({ ...r }));

  // 1. Relational JOIN (MS Access / SQL)
  if (queryNode.joinType && queryNode.joinType !== 'none' && queryNode.joinLocalKey && queryNode.joinForeignKey) {
    const index = new Map<string, RuntimeRecord[]>();
    for (const jr of joinRows) {
      const k = String(jr[queryNode.joinForeignKey] ?? '');
      const list = index.get(k) ?? [];
      list.push(jr);
      index.set(k, list);
    }

    const joined: RuntimeRecord[] = [];
    const prefix = queryNode.joinPrefix ?? '';
    const mergeRow = (left: RuntimeRecord, right?: RuntimeRecord): RuntimeRecord => {
      const out: RuntimeRecord = { ...left };
      if (!right) return out;
      for (const [k, v] of Object.entries(right)) {
        const dest = prefix ? `${prefix}${k}` : k in out ? `joined_${k}` : k;
        out[dest] = v;
      }
      return out;
    };

    for (const lr of working) {
      const matches = index.get(String(lr[queryNode.joinLocalKey] ?? '')) ?? [];
      if (matches.length > 0) {
        for (const m of matches) joined.push(mergeRow(lr, m));
      } else if (queryNode.joinType === 'left') {
        joined.push(mergeRow(lr));
      }
    }
    working = joined;
  }

  // 2. WHERE expression filter
  const where = (queryNode.whereExpr || '').trim();
  if (where && where !== 'true') {
    try {
      const ast = ExprEngine.parse(where);
      working = working.filter((row) => {
        try {
          const scope: RuntimeStateMap = { ...env, ...row };
          return Boolean(ExprEngine.evaluate(ast, scope));
        } catch {
          return false;
        }
      });
    } catch {
      // Syntax error surfaced by verifier
    }
  }

  // 3. Reactive searchField filter (case-insensitive substring match)
  if (queryNode.searchField && typeof filterVal === 'string' && filterVal.trim()) {
    const q = filterVal.trim().toLowerCase();
    const field = queryNode.searchField;
    working = working.filter((row) => String(row[field] ?? '').toLowerCase().includes(q));
  }

  // 4. ORDER BY
  if (queryNode.sortBy && queryNode.sortBy.trim()) {
    const sortKey = queryNode.sortBy.trim();
    const dir = queryNode.sortDir === 'desc' ? -1 : 1;
    working.sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va ?? '').localeCompare(String(vb ?? '')) * dir;
    });
  }

  // 5. LIMIT
  if (queryNode.limit && queryNode.limit > 0) {
    working = working.slice(0, queryNode.limit);
  }

  // 6. Aggregates
  const aggField = (queryNode.aggregateField || '').trim();
  let sum = 0;
  if (aggField) {
    for (const r of working) {
      const num = Number(r[aggField]);
      if (Number.isFinite(num)) sum += num;
    }
  }

  return {
    rows: working,
    count: working.length,
    sum: Math.max(0, Math.round(sum))
  };
}
