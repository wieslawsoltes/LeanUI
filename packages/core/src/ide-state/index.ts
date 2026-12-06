import { cloneGraph, uid } from '../utils.js';
import { getAllModules, parseAndNormalizeSolution } from '../solution/index.js';
import type { LeanUISolution } from '../types.js';

/* =========================================================================
 * VERSIONED, EXTENSIBLE, BACKWARD- & FORWARD-COMPATIBLE IDE STATE ENGINE
 * ========================================================================= */

export const IDE_STATE_FORMAT_ID = 'leanui.ide.state' as const;
export const IDE_PROJECT_ARCHIVE_FORMAT_ID = 'leanui.ide.projects' as const;
/**
 * Current envelope schema version:
 *  - v0: raw `.leanui-sln.json` Solution file (auto-wrapped into v2 envelope)
 *  - v1: flat legacy IDE state object `{ schemaVersion: 1, solution, layout, ... }`
 *  - v2: modular per-feature versioned `slices` map with lossless unknown-slice preservation
 */
export const IDE_STATE_SCHEMA_VERSION = 2;
export const IDE_STATE_APP_VERSION = '2.6.0';

export type IdeStateKind = 'live' | 'state' | 'snapshot' | 'checkpoint' | 'autosave' | 'export';

export type IdeStateSliceCategory =
  | 'solution'
  | 'layout'
  | 'editor'
  | 'runtime'
  | 'tools'
  | 'preferences'
  | 'extensions';

export interface IdeStateSliceEnvelope {
  /** Independent per-feature schema version (allows each feature to evolve without breaking others). */
  version: number;
  updatedAt?: string;
  data: unknown;
}

export interface IdeStateEnvelope {
  format: typeof IDE_STATE_FORMAT_ID;
  schemaVersion: number;
  minCompatibleVersion?: number;
  appVersion: string;
  id: string;
  name: string;
  description?: string;
  projectId?: string;
  tags?: string[];
  kind: IdeStateKind;
  parentSnapshotId?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Extensible per-feature state slices. Unknown slices from newer/plugin builds are preserved losslessly! */
  slices: Record<string, IdeStateSliceEnvelope>;
  /** Extra opaque metadata preserved through round-trips for forward compatibility. */
  extensions?: Record<string, unknown>;
}

export interface IdeStateSummary {
  solutionName: string;
  projectCount: number;
  moduleCount: number;
  activeModuleName: string;
  centerStageMode: string;
  openTabCount: number;
  dockPreset: string;
  runtimeStep: number;
  terminalCount: number;
  previewPaneCount: number;
  sliceIds: string[];
  sliceCount: number;
  byteSize: number;
  schemaVersion: number;
}

export interface IdeWorkProject {
  id: string;
  name: string;
  description?: string;
  color: string;
  icon: string;
  createdAt: string;
  updatedAt: string;
  activeStateId: string | null;
  pinned?: boolean;
  tags?: string[];
}

export interface IdeStateRecordMeta {
  id: string;
  projectId: string;
  name: string;
  description?: string;
  kind: Exclude<IdeStateKind, 'live' | 'export'>;
  tags: string[];
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
  parentSnapshotId?: string | null;
  summary: IdeStateSummary;
}

export interface IdeStateRecord extends IdeStateRecordMeta {
  envelope: IdeStateEnvelope;
}

export interface IdeProjectArchive {
  format: typeof IDE_PROJECT_ARCHIVE_FORMAT_ID;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  projects: IdeWorkProject[];
  records: IdeStateRecord[];
}

export interface IdeStateCompatibilityNotice {
  level: 'info' | 'warning';
  sliceId?: string;
  code:
    | 'envelope_migrated'
    | 'solution_wrapped'
    | 'slice_migrated'
    | 'slice_missing_defaulted'
    | 'unknown_slice_preserved'
    | 'newer_schema_version'
    | 'slice_restore_failed'
    | 'slice_skipped';
  message: string;
}

export interface IdeStateRestoreReport {
  ok: boolean;
  envelopeId: string;
  envelopeName: string;
  sourceSchemaVersion: number;
  targetSchemaVersion: number;
  restoredSlices: string[];
  skippedSlices: string[];
  preservedUnknownSlices: string[];
  notices: IdeStateCompatibilityNotice[];
}

export interface IdeStateSliceDiff {
  sliceId: string;
  label: string;
  category: IdeStateSliceCategory;
  status: 'unchanged' | 'modified' | 'added' | 'removed';
  details: string[];
}

export interface IdeStateDiffResult {
  fromName: string;
  toName: string;
  changedSliceCount: number;
  totalSliceCount: number;
  slices: IdeStateSliceDiff[];
}

export interface IdeStateSliceDescriptor<TContext = unknown, TData = unknown> {
  id: string;
  label: string;
  description?: string;
  category: IdeStateSliceCategory;
  version: number;
  /** Ordering priority during restore (lower restores first, e.g. solution=10, workspace=20, editor=30, runtime=40, dockLayout=50). */
  restoreOrder?: number;
  /** Default fallback value if slice is absent in an older file or removed feature. */
  defaultData: () => TData;
  /** Capture live state from IDE context. */
  capture: (ctx: TContext) => TData;
  /** Restore migrated & sanitized slice data back into IDE context. */
  restore: (data: TData, ctx: TContext) => void | Promise<void>;
  /** Upgrade older slice versions (`fromVersion < version`) into current `TData`. */
  migrate?: (rawData: unknown, fromVersion: number) => TData;
  /** Defensive clamping/normalization (handles removed options, missing module IDs, future enum values). */
  sanitize?: (data: unknown) => TData;
  /** Optional concise human-readable summary for diffing two snapshots. */
  summarizeDiff?: (before: TData, after: TData) => string[];
}

export type EnvelopeMigrationFn = (raw: Record<string, unknown>) => Record<string, unknown>;

/* =========================================================================
 * MAP / SET SAFE JSON NORMALIZATION HELPERS
 * ========================================================================= */

export function serializeRecordMap<V>(map: Map<string, V>): Record<string, V> {
  const out: Record<string, V> = {};
  for (const [k, v] of map.entries()) {
    out[k] = v;
  }
  return out;
}

export function deserializeRecordMap<V>(raw: unknown): Map<string, V> {
  const out = new Map<string, V>();
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw as Record<string, V>)) {
      out.set(k, v);
    }
  }
  return out;
}

export function serializeStringSet(set: Set<string>): string[] {
  return [...set.values()];
}

export function deserializeStringSet(raw: unknown): Set<string> {
  if (!Array.isArray(raw)) return new Set<string>();
  return new Set<string>(raw.filter((x): x is string => typeof x === 'string'));
}

/* =========================================================================
 * EXTENSIBLE VERSIONED IDE STATE REGISTRY
 * ========================================================================= */

export class IdeStateRegistry<TContext = unknown> {
  private slices = new Map<string, IdeStateSliceDescriptor<TContext, any>>();
  private envelopeMigrations = new Map<number, EnvelopeMigrationFn>();
  /** Unknown slices preserved from the last restored future/plugin envelope so re-saving never drops them! */
  private preservedUnknownSlices: Record<string, IdeStateSliceEnvelope> = {};
  private preservedExtensions: Record<string, unknown> = {};

  constructor() {
    this.registerBuiltInEnvelopeMigrations();
  }

  private registerBuiltInEnvelopeMigrations(): void {
    // v1 (flat legacy IDE state) -> v2 (modular per-feature versioned slices)
    this.registerEnvelopeMigration(1, (raw) => {
      const slices: Record<string, IdeStateSliceEnvelope> = {};
      const legacyMappings: Array<[string, string[]]> = [
        ['solution', ['solution', 'solutionClosed']],
        ['workspace', ['activeModuleId', 'openTabs', 'activeTabId', 'centerStageMode', 'activeSpatialCanvasId', 'activeScratchpadBoardId']],
        ['editor', ['presetKey', 'appTitle', 'nodes', 'edges', 'panX', 'panY', 'zoom', 'layoutMode', 'wireRoutingMode']],
        ['runtime', ['runtimeState', 'runtimeStep', 'lastAction', 'runtimeTrace', 'runtimeTraceIndex']],
        ['debugger', ['debug', 'debugger']],
        ['dockLayout', ['dockLayout', 'layout']],
        ['docSplit', ['docSplit']],
        ['codegen', ['activeCodeTarget', 'codeStageTargets', 'codegenConfig']],
        ['multiPreview', ['multiPreview', 'previewPanes']],
        ['terminal', ['terminal', 'terminals']],
        ['testing', ['testing']],
        ['vcs', ['vcs']],
        ['preferences', ['preferences', 'theme', 'contrast', 'density']]
      ];

      for (const [sliceId, keys] of legacyMappings) {
        // Direct object slice (e.g. v1 `{ dockLayout: { preset: 'design' } }` or `{ layout: { preset: 'design' } }`)
        if (sliceId !== 'solution' && isPlainObject(raw[sliceId])) {
          slices[sliceId] = { version: 1, data: raw[sliceId] };
          continue;
        }
        const bucket: Record<string, unknown> = {};
        const matchedKeys: string[] = [];
        for (const k of keys) {
          if (raw[k] !== undefined) {
            bucket[k] = raw[k];
            matchedKeys.push(k);
          }
        }
        if (matchedKeys.length > 0) {
          const singleVal =
            matchedKeys.length === 1 && sliceId !== 'solution' && isPlainObject(bucket[matchedKeys[0]])
              ? bucket[matchedKeys[0]]
              : bucket;
          slices[sliceId] = {
            version: 1,
            data: singleVal
          };
        }
      }

      // Preserve any existing `slices` map if partially v2
      if (raw.slices && typeof raw.slices === 'object' && !Array.isArray(raw.slices)) {
        for (const [k, v] of Object.entries(raw.slices as Record<string, unknown>)) {
          if (v && typeof v === 'object' && 'data' in (v as Record<string, unknown>)) {
            slices[k] = v as IdeStateSliceEnvelope;
          } else {
            slices[k] = { version: 1, data: v };
          }
        }
      }

      return {
        format: IDE_STATE_FORMAT_ID,
        schemaVersion: 2,
        appVersion: typeof raw.appVersion === 'string' ? raw.appVersion : IDE_STATE_APP_VERSION,
        id: typeof raw.id === 'string' ? raw.id : uid('idestate'),
        name: typeof raw.name === 'string' ? raw.name : 'Migrated IDE State',
        description: typeof raw.description === 'string' ? raw.description : undefined,
        projectId: typeof raw.projectId === 'string' ? raw.projectId : undefined,
        tags: Array.isArray(raw.tags) ? raw.tags.filter((t): t is string => typeof t === 'string') : [],
        kind: isValidStateKind(raw.kind) ? raw.kind : 'state',
        parentSnapshotId: typeof raw.parentSnapshotId === 'string' ? raw.parentSnapshotId : null,
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
        slices,
        extensions: isPlainObject(raw.extensions) ? raw.extensions : undefined
      };
    });
  }

  public registerSlice<TData>(descriptor: IdeStateSliceDescriptor<TContext, TData>): void {
    this.slices.set(descriptor.id, descriptor);
  }

  public unregisterSlice(id: string): boolean {
    return this.slices.delete(id);
  }

  public getSlice(id: string): IdeStateSliceDescriptor<TContext, any> | undefined {
    return this.slices.get(id);
  }

  public listSlices(): IdeStateSliceDescriptor<TContext, any>[] {
    return [...this.slices.values()].sort(
      (a, b) => (a.restoreOrder ?? 100) - (b.restoreOrder ?? 100) || a.id.localeCompare(b.id)
    );
  }

  public registerEnvelopeMigration(fromVersion: number, fn: EnvelopeMigrationFn): void {
    this.envelopeMigrations.set(fromVersion, fn);
  }

  public getPreservedUnknownSlices(): Record<string, IdeStateSliceEnvelope> {
    return cloneGraph(this.preservedUnknownSlices);
  }

  public clearPreservedUnknownSlices(): void {
    this.preservedUnknownSlices = {};
    this.preservedExtensions = {};
  }

  /**
   * Captures a full, self-contained, versioned IdeStateEnvelope from the live IDE context,
   * automatically merging any preserved forward-compat unknown slices so round-tripping never loses future data!
   */
  public captureEnvelope(
    ctx: TContext,
    meta: {
      id?: string;
      name: string;
      description?: string;
      projectId?: string;
      tags?: string[];
      kind?: IdeStateKind;
      parentSnapshotId?: string | null;
      includeSliceIds?: string[];
    }
  ): IdeStateEnvelope {
    const now = new Date().toISOString();
    const includeSet = meta.includeSliceIds ? new Set(meta.includeSliceIds) : null;
    const slices: Record<string, IdeStateSliceEnvelope> = {};

    // Carry forward unknown slices from newer versions/plugins first
    for (const [uidKey, uSlice] of Object.entries(this.preservedUnknownSlices)) {
      if (!this.slices.has(uidKey)) {
        slices[uidKey] = cloneGraph(uSlice);
      }
    }

    for (const desc of this.listSlices()) {
      if (includeSet && !includeSet.has(desc.id)) continue;
      try {
        const captured = desc.capture(ctx);
        slices[desc.id] = {
          version: desc.version,
          updatedAt: now,
          data: cloneGraph(captured)
        };
      } catch {
        slices[desc.id] = {
          version: desc.version,
          updatedAt: now,
          data: cloneGraph(desc.defaultData())
        };
      }
    }

    return {
      format: IDE_STATE_FORMAT_ID,
      schemaVersion: IDE_STATE_SCHEMA_VERSION,
      minCompatibleVersion: 1,
      appVersion: IDE_STATE_APP_VERSION,
      id: meta.id || uid('idestate'),
      name: meta.name.trim() || 'Untitled IDE State',
      description: meta.description?.trim() || undefined,
      projectId: meta.projectId,
      tags: Array.isArray(meta.tags) ? [...new Set(meta.tags.map((t) => t.trim()).filter(Boolean))] : [],
      kind: meta.kind || 'snapshot',
      parentSnapshotId: meta.parentSnapshotId ?? null,
      createdAt: now,
      updatedAt: now,
      slices,
      extensions: Object.keys(this.preservedExtensions).length > 0 ? cloneGraph(this.preservedExtensions) : undefined
    };
  }

  /**
   * Parses and migrates ANY JSON input (v2 IDE state, v1 flat IDE state, or raw `.leanui-sln.json` solution file!)
   * into a normalized v2 IdeStateEnvelope alongside non-fatal compatibility notices.
   */
  public parseAndMigrateEnvelope(rawInput: string | unknown): {
    envelope: IdeStateEnvelope;
    sourceSchemaVersion: number;
    notices: IdeStateCompatibilityNotice[];
  } {
    const notices: IdeStateCompatibilityNotice[] = [];
    const parsed: unknown = typeof rawInput === 'string' ? JSON.parse(rawInput) : cloneGraph(rawInput);

    if (!isPlainObject(parsed)) {
      throw new Error('Invalid IDE state file: expected a JSON object.');
    }

    // Case 1: Raw `.leanui-sln.json` Solution file (projects[] array without format === leanui.ide.state)
    if (
      parsed.format !== IDE_STATE_FORMAT_ID &&
      Array.isArray(parsed.projects) &&
      typeof parsed.name === 'string'
    ) {
      const normalizedSln = parseAndNormalizeSolution(parsed);
      const now = new Date().toISOString();
      notices.push({
        level: 'info',
        sliceId: 'solution',
        code: 'solution_wrapped',
        message: `Wrapped standard Solution file "${normalizedSln.name}" into IDE State schema v${IDE_STATE_SCHEMA_VERSION}.`
      });
      return {
        envelope: {
          format: IDE_STATE_FORMAT_ID,
          schemaVersion: IDE_STATE_SCHEMA_VERSION,
          minCompatibleVersion: 1,
          appVersion: IDE_STATE_APP_VERSION,
          id: uid('idestate'),
          name: `${normalizedSln.name} (Imported Solution)`,
          description: normalizedSln.description,
          tags: ['imported-solution'],
          kind: 'state',
          parentSnapshotId: null,
          createdAt: now,
          updatedAt: now,
          slices: {
            solution: {
              version: 1,
              updatedAt: now,
              data: { solution: normalizedSln, solutionClosed: false }
            }
          }
        },
        sourceSchemaVersion: 0,
        notices
      };
    }

    let current: Record<string, unknown> = { ...parsed };
    const sourceSchemaVersion =
      typeof current.schemaVersion === 'number' && Number.isFinite(current.schemaVersion)
        ? Math.floor(current.schemaVersion)
        : isPlainObject(current.slices)
          ? 2
          : 1;

    if (sourceSchemaVersion > IDE_STATE_SCHEMA_VERSION) {
      notices.push({
        level: 'warning',
        code: 'newer_schema_version',
        message: `State file was saved by newer schema v${sourceSchemaVersion} (current v${IDE_STATE_SCHEMA_VERSION}). Known slices will be restored safely and unknown slices preserved.`
      });
    }

    // Run sequential envelope migrations up to current schema version
    let ver = sourceSchemaVersion;
    while (ver < IDE_STATE_SCHEMA_VERSION) {
      const mig = this.envelopeMigrations.get(ver);
      if (!mig) {
        ver++;
        continue;
      }
      current = mig(current);
      notices.push({
        level: 'info',
        code: 'envelope_migrated',
        message: `Migrated IDE state envelope from v${ver} → v${ver + 1}.`
      });
      ver++;
    }

    const now = new Date().toISOString();
    const rawSlices = isPlainObject(current.slices) ? current.slices : {};
    const normalizedSlices: Record<string, IdeStateSliceEnvelope> = {};
    for (const [sid, rawSlice] of Object.entries(rawSlices)) {
      if (isPlainObject(rawSlice) && 'data' in rawSlice) {
        normalizedSlices[sid] = {
          version: typeof rawSlice.version === 'number' ? rawSlice.version : 1,
          updatedAt: typeof rawSlice.updatedAt === 'string' ? rawSlice.updatedAt : undefined,
          data: rawSlice.data
        };
      } else {
        normalizedSlices[sid] = { version: 1, data: rawSlice };
      }
    }

    const envelope: IdeStateEnvelope = {
      format: IDE_STATE_FORMAT_ID,
      schemaVersion: Math.max(IDE_STATE_SCHEMA_VERSION, sourceSchemaVersion),
      minCompatibleVersion: typeof current.minCompatibleVersion === 'number' ? current.minCompatibleVersion : 1,
      appVersion: typeof current.appVersion === 'string' ? current.appVersion : IDE_STATE_APP_VERSION,
      id: typeof current.id === 'string' && current.id ? current.id : uid('idestate'),
      name: typeof current.name === 'string' && current.name.trim() ? current.name.trim() : 'Restored IDE State',
      description: typeof current.description === 'string' ? current.description : undefined,
      projectId: typeof current.projectId === 'string' ? current.projectId : undefined,
      tags: Array.isArray(current.tags) ? current.tags.filter((t): t is string => typeof t === 'string') : [],
      kind: isValidStateKind(current.kind) ? current.kind : 'state',
      parentSnapshotId: typeof current.parentSnapshotId === 'string' ? current.parentSnapshotId : null,
      createdAt: typeof current.createdAt === 'string' ? current.createdAt : now,
      updatedAt: typeof current.updatedAt === 'string' ? current.updatedAt : now,
      slices: normalizedSlices,
      extensions: isPlainObject(current.extensions) ? current.extensions : undefined
    };

    return { envelope, sourceSchemaVersion, notices };
  }

  /**
   * Restores a parsed/raw IDE state envelope into the live IDE context in dependency order (`restoreOrder`).
   * Supports full restore OR selective per-slice restore (`onlySliceIds`), backward migration per slice,
   * defensive sanitization for removed features, and lossless preservation of unknown future slices!
   */
  public async restoreEnvelope(
    rawInput: string | IdeStateEnvelope,
    ctx: TContext,
    opts?: {
      onlySliceIds?: string[];
      skipMissingSlices?: boolean;
    }
  ): Promise<IdeStateRestoreReport> {
    const { envelope, sourceSchemaVersion, notices } = this.parseAndMigrateEnvelope(rawInput);
    const onlySet = opts?.onlySliceIds ? new Set(opts.onlySliceIds) : null;
    const restoredSlices: string[] = [];
    const skippedSlices: string[] = [];
    const preservedUnknownSlices: string[] = [];

    // Preserve unknown slices from future/plugin versions so subsequent saves remain lossless
    const nextUnknown: Record<string, IdeStateSliceEnvelope> = {};
    for (const [sid, sliceEnv] of Object.entries(envelope.slices)) {
      if (!this.slices.has(sid)) {
        nextUnknown[sid] = cloneGraph(sliceEnv);
        preservedUnknownSlices.push(sid);
        notices.push({
          level: 'info',
          sliceId: sid,
          code: 'unknown_slice_preserved',
          message: `Preserved unregistered/future feature slice "${sid}" (v${sliceEnv.version}) for forward compatibility.`
        });
      }
    }
    this.preservedUnknownSlices = nextUnknown;
    this.preservedExtensions = envelope.extensions ? cloneGraph(envelope.extensions) : {};

    // Restore registered slices in deterministic dependency order
    for (const desc of this.listSlices()) {
      if (onlySet && !onlySet.has(desc.id)) {
        skippedSlices.push(desc.id);
        continue;
      }

      const incoming = envelope.slices[desc.id];
      if (!incoming) {
        if (opts?.skipMissingSlices) {
          skippedSlices.push(desc.id);
          continue;
        }
        try {
          await desc.restore(desc.defaultData(), ctx);
          restoredSlices.push(desc.id);
          notices.push({
            level: 'info',
            sliceId: desc.id,
            code: 'slice_missing_defaulted',
            message: `Feature "${desc.label}" was absent in older state file — initialized with safe defaults.`
          });
        } catch (err) {
          notices.push({
            level: 'warning',
            sliceId: desc.id,
            code: 'slice_restore_failed',
            message: `Failed to initialize default for "${desc.label}": ${err instanceof Error ? err.message : String(err)}`
          });
        }
        continue;
      }

      try {
        let prepared: unknown = cloneGraph(incoming.data);
        if (incoming.version < desc.version && desc.migrate) {
          prepared = desc.migrate(prepared, incoming.version);
          notices.push({
            level: 'info',
            sliceId: desc.id,
            code: 'slice_migrated',
            message: `Migrated "${desc.label}" slice from v${incoming.version} → v${desc.version}.`
          });
        } else if (incoming.version > desc.version) {
          notices.push({
            level: 'warning',
            sliceId: desc.id,
            code: 'newer_schema_version',
            message: `Slice "${desc.label}" was created by newer v${incoming.version} (current v${desc.version}); sanitized safely.`
          });
        }

        if (desc.sanitize) {
          prepared = desc.sanitize(prepared);
        }

        await desc.restore(prepared, ctx);
        restoredSlices.push(desc.id);
      } catch (err) {
        skippedSlices.push(desc.id);
        notices.push({
          level: 'warning',
          sliceId: desc.id,
          code: 'slice_restore_failed',
          message: `Skipped "${desc.label}" due to restore error: ${err instanceof Error ? err.message : String(err)}`
        });
      }
    }

    return {
      ok: restoredSlices.length > 0,
      envelopeId: envelope.id,
      envelopeName: envelope.name,
      sourceSchemaVersion,
      targetSchemaVersion: IDE_STATE_SCHEMA_VERSION,
      restoredSlices,
      skippedSlices,
      preservedUnknownSlices,
      notices
    };
  }

  /** Computes a lightweight metadata summary from any IdeStateEnvelope for instant project list rendering. */
  public summarizeEnvelope(envelope: IdeStateEnvelope, serializedBytes?: number): IdeStateSummary {
    const slnData = envelope.slices.solution?.data as { solution?: LeanUISolution } | undefined;
    const sln = slnData?.solution;
    const allMods = sln && Array.isArray(sln.projects) ? getAllModules(sln) : [];
    const wsData = envelope.slices.workspace?.data as {
      activeModuleId?: string;
      openTabs?: unknown[];
      centerStageMode?: string;
    } | undefined;
    const dockData = envelope.slices.dockLayout?.data as { preset?: string } | undefined;
    const rtData = envelope.slices.runtime?.data as { runtimeStep?: number } | undefined;
    const termData = envelope.slices.terminal?.data as { tabs?: unknown[] } | undefined;
    const prevData = envelope.slices.multiPreview?.data as { panes?: unknown[] } | undefined;

    const activeMod =
      (wsData?.activeModuleId && allMods.find((m) => m.module.id === wsData.activeModuleId)?.module.name) ||
      allMods[0]?.module.name ||
      '—';

    const sliceIds = Object.keys(envelope.slices);
    const byteSize = serializedBytes ?? JSON.stringify(envelope).length;

    return {
      solutionName: sln?.name || 'Untitled Solution',
      projectCount: Array.isArray(sln?.projects) ? sln.projects.length : 0,
      moduleCount: allMods.length,
      activeModuleName: activeMod,
      centerStageMode: wsData?.centerStageMode || 'graph',
      openTabCount: Array.isArray(wsData?.openTabs) ? wsData.openTabs.length : 0,
      dockPreset: dockData?.preset || 'ide',
      runtimeStep: typeof rtData?.runtimeStep === 'number' ? rtData.runtimeStep : 0,
      terminalCount: Array.isArray(termData?.tabs) ? termData.tabs.length : 0,
      previewPaneCount: Array.isArray(prevData?.panes) ? prevData.panes.length : 1,
      sliceIds,
      sliceCount: sliceIds.length,
      byteSize,
      schemaVersion: envelope.schemaVersion
    };
  }

  /** Compares two IDE state envelopes slice-by-slice for clear visual inspection in the State Manager. */
  public diffEnvelopes(fromEnv: IdeStateEnvelope, toEnv: IdeStateEnvelope): IdeStateDiffResult {
    const allIds = new Set<string>([
      ...this.listSlices().map((s) => s.id),
      ...Object.keys(fromEnv.slices),
      ...Object.keys(toEnv.slices)
    ]);

    const sliceDiffs: IdeStateSliceDiff[] = [];
    let changedSliceCount = 0;

    for (const sid of allIds) {
      const desc = this.slices.get(sid);
      const label = desc?.label || sid;
      const category: IdeStateSliceCategory = desc?.category || 'extensions';
      const a = fromEnv.slices[sid];
      const b = toEnv.slices[sid];

      if (!a && !b) continue;
      if (!a && b) {
        changedSliceCount++;
        sliceDiffs.push({ sliceId: sid, label, category, status: 'added', details: [`Added slice (v${b.version})`] });
        continue;
      }
      if (a && !b) {
        changedSliceCount++;
        sliceDiffs.push({ sliceId: sid, label, category, status: 'removed', details: [`Removed slice (was v${a.version})`] });
        continue;
      }

      const jsonA = JSON.stringify(a!.data);
      const jsonB = JSON.stringify(b!.data);
      if (jsonA === jsonB) {
        sliceDiffs.push({ sliceId: sid, label, category, status: 'unchanged', details: [] });
      } else {
        changedSliceCount++;
        let details: string[] = [];
        if (desc?.summarizeDiff) {
          try {
            details = desc.summarizeDiff(a!.data, b!.data);
          } catch {
            details = [];
          }
        }
        if (details.length === 0) {
          details = computeGenericSliceDelta(a!.data, b!.data);
        }
        sliceDiffs.push({ sliceId: sid, label, category, status: 'modified', details });
      }
    }

    return {
      fromName: fromEnv.name,
      toName: toEnv.name,
      changedSliceCount,
      totalSliceCount: sliceDiffs.length,
      slices: sliceDiffs
    };
  }
}

/* =========================================================================
 * WORK PROJECTS & MULTI-STATE ARCHIVE HELPERS
 * ========================================================================= */

export const IDE_PROJECT_COLORS = [
  '#6366f1',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#14b8a6',
  '#ef4444'
] as const;

export const IDE_PROJECT_ICONS = ['📁', '🚀', '🧪', '⚡', '🎨', '🔬', '🏗', '📐'] as const;

export function createIdeWorkProject(opts: {
  id?: string;
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  tags?: string[];
  pinned?: boolean;
}): IdeWorkProject {
  const now = new Date().toISOString();
  return {
    id: opts.id || uid('ideproj'),
    name: opts.name.trim() || 'Default Workspace Project',
    description: opts.description?.trim() || undefined,
    color: opts.color || IDE_PROJECT_COLORS[0],
    icon: opts.icon || IDE_PROJECT_ICONS[0],
    createdAt: now,
    updatedAt: now,
    activeStateId: null,
    pinned: Boolean(opts.pinned),
    tags: Array.isArray(opts.tags) ? [...new Set(opts.tags.map((t) => t.trim()).filter(Boolean))] : []
  };
}

export function serializeIdeStateEnvelope(envelope: IdeStateEnvelope, pretty = true): string {
  return JSON.stringify(envelope, null, pretty ? 2 : 0);
}

export function createIdeProjectArchive(
  projects: IdeWorkProject[],
  records: IdeStateRecord[]
): IdeProjectArchive {
  return {
    format: IDE_PROJECT_ARCHIVE_FORMAT_ID,
    schemaVersion: IDE_STATE_SCHEMA_VERSION,
    appVersion: IDE_STATE_APP_VERSION,
    exportedAt: new Date().toISOString(),
    projects: cloneGraph(projects),
    records: cloneGraph(records)
  };
}

export function parseIdeProjectArchive(
  rawInput: string | unknown,
  registry: IdeStateRegistry<any>
): {
  archive: IdeProjectArchive;
  notices: IdeStateCompatibilityNotice[];
} {
  const parsed: unknown = typeof rawInput === 'string' ? JSON.parse(rawInput) : cloneGraph(rawInput);
  if (!isPlainObject(parsed) || parsed.format !== IDE_PROJECT_ARCHIVE_FORMAT_ID || !Array.isArray(parsed.projects)) {
    throw new Error('Invalid IDE project archive: expected a `.leanui-projects.json` archive.');
  }
  const notices: IdeStateCompatibilityNotice[] = [];
  const projects: IdeWorkProject[] = [];
  for (const rawProj of parsed.projects) {
    if (!isPlainObject(rawProj)) continue;
    projects.push(
      createIdeWorkProject({
        id: typeof rawProj.id === 'string' ? rawProj.id : uid('ideproj'),
        name: typeof rawProj.name === 'string' ? rawProj.name : 'Imported Project',
        description: typeof rawProj.description === 'string' ? rawProj.description : undefined,
        color: typeof rawProj.color === 'string' ? rawProj.color : IDE_PROJECT_COLORS[0],
        icon: typeof rawProj.icon === 'string' ? rawProj.icon : IDE_PROJECT_ICONS[0],
        tags: Array.isArray(rawProj.tags) ? rawProj.tags.filter((t): t is string => typeof t === 'string') : [],
        pinned: Boolean(rawProj.pinned)
      })
    );
  }

  const validProjIds = new Set(projects.map((p) => p.id));
  const fallbackProjId = projects[0]?.id || createIdeWorkProject({ name: 'Imported Project' }).id;
  if (projects.length === 0) {
    projects.push(createIdeWorkProject({ id: fallbackProjId, name: 'Imported Project' }));
    validProjIds.add(fallbackProjId);
  }

  const records: IdeStateRecord[] = [];
  const rawRecords = Array.isArray(parsed.records) ? parsed.records : [];
  for (const rawRec of rawRecords) {
    if (!isPlainObject(rawRec) || !rawRec.envelope) continue;
    try {
      const migrated = registry.parseAndMigrateEnvelope(rawRec.envelope);
      notices.push(...migrated.notices);
      const pid = typeof rawRec.projectId === 'string' && validProjIds.has(rawRec.projectId) ? rawRec.projectId : fallbackProjId;
      const env = migrated.envelope;
      env.projectId = pid;
      records.push({
        id: typeof rawRec.id === 'string' ? rawRec.id : env.id,
        projectId: pid,
        name: typeof rawRec.name === 'string' ? rawRec.name : env.name,
        description: typeof rawRec.description === 'string' ? rawRec.description : env.description,
        kind:
          rawRec.kind === 'snapshot' || rawRec.kind === 'checkpoint' || rawRec.kind === 'autosave' || rawRec.kind === 'state'
            ? rawRec.kind
            : 'snapshot',
        tags: Array.isArray(rawRec.tags) ? rawRec.tags.filter((t): t is string => typeof t === 'string') : env.tags || [],
        pinned: Boolean(rawRec.pinned),
        createdAt: typeof rawRec.createdAt === 'string' ? rawRec.createdAt : env.createdAt,
        updatedAt: typeof rawRec.updatedAt === 'string' ? rawRec.updatedAt : env.updatedAt,
        parentSnapshotId: typeof rawRec.parentSnapshotId === 'string' ? rawRec.parentSnapshotId : env.parentSnapshotId ?? null,
        summary: registry.summarizeEnvelope(env),
        envelope: env
      });
    } catch {
      notices.push({
        level: 'warning',
        code: 'slice_skipped',
        message: `Skipped corrupted state record in project archive.`
      });
    }
  }

  return {
    archive: {
      format: IDE_PROJECT_ARCHIVE_FORMAT_ID,
      schemaVersion: IDE_STATE_SCHEMA_VERSION,
      appVersion: typeof parsed.appVersion === 'string' ? parsed.appVersion : IDE_STATE_APP_VERSION,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      projects,
      records
    },
    notices
  };
}

/* =========================================================================
 * INTERNAL UTILITIES
 * ========================================================================= */

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function isValidStateKind(v: unknown): v is IdeStateKind {
  return v === 'live' || v === 'state' || v === 'snapshot' || v === 'checkpoint' || v === 'autosave' || v === 'export';
}

function computeGenericSliceDelta(before: unknown, after: unknown): string[] {
  if (!isPlainObject(before) || !isPlainObject(after)) {
    return ['Value updated'];
  }
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changed: string[] = [];
  for (const k of keys) {
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) {
      changed.push(k);
    }
  }
  if (changed.length === 0) return ['Metadata updated'];
  const preview = changed.slice(0, 6).join(', ');
  return [
    changed.length > 6
      ? `Changed ${changed.length} fields (${preview}, +${changed.length - 6} more)`
      : `Changed: ${preview}`
  ];
}
