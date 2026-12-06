import type { LeanUISolution, SpecGraph } from '../types.js';
import { getAllModules, normalizeFolderPath, serializeSolution } from '../solution/index.js';
import { sanitizeIdent } from '../utils.js';

export type VfsNodeKind = 'file' | 'dir';

export interface VfsStat {
  path: string;
  name: string;
  kind: VfsNodeKind;
  size: number;
  mtime: number;
  readonly?: boolean;
  /** Optional semantic metadata linking a VFS file back to a Solution artifact. */
  meta?: {
    kind: 'solution' | 'module' | 'canvas' | 'generated' | 'dist' | 'package' | 'vcs' | 'config';
    projectId?: string;
    moduleId?: string;
    canvasId?: string;
    targetId?: string;
  };
}

interface VfsEntry {
  kind: VfsNodeKind;
  content: string;
  mtime: number;
  readonly?: boolean;
  meta?: VfsStat['meta'];
}

export function normalizeVfsPath(rawPath: string, cwd = '/workspace'): string {
  const trimmed = (rawPath || '').trim() || cwd;
  const combined = trimmed.startsWith('/') ? trimmed : `${cwd.replace(/\/+$/, '')}/${trimmed}`;
  const parts = combined.split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (stack.length > 0) stack.pop();
    } else {
      stack.push(part);
    }
  }
  return `/${stack.join('/')}`;
}

export function dirnameVfs(path: string): string {
  const norm = normalizeVfsPath(path, '/');
  if (norm === '/') return '/';
  const idx = norm.lastIndexOf('/');
  return idx <= 0 ? '/' : norm.slice(0, idx);
}

export function basenameVfs(path: string): string {
  const norm = normalizeVfsPath(path, '/');
  if (norm === '/') return '/';
  const idx = norm.lastIndexOf('/');
  return norm.slice(idx + 1);
}

/**
 * Isomorphic in-memory POSIX-like Virtual File System for LeanUI.
 * Runs identically in Web Browsers (Studio multi-terminal) and Node.js desktop terminals (`@leanui/cli`),
 * mounting live Solutions, Modules, Spatial Canvases, Generated Targets, Browser Bundles, Packages & VCS metadata.
 */
export class VirtualFileSystem {
  private entries = new Map<string, VfsEntry>();
  private listeners = new Set<(event: { type: 'write' | 'delete' | 'mkdir'; path: string }) => void>();

  constructor() {
    this.entries.set('/', { kind: 'dir', content: '', mtime: Date.now() });
    this.mkdir('/workspace');
    this.mkdir('/tmp');
  }

  public onChange(fn: (event: { type: 'write' | 'delete' | 'mkdir'; path: string }) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(type: 'write' | 'delete' | 'mkdir', path: string): void {
    for (const fn of this.listeners) fn({ type, path });
  }

  public exists(rawPath: string, cwd = '/workspace'): boolean {
    return this.entries.has(normalizeVfsPath(rawPath, cwd));
  }

  public stat(rawPath: string, cwd = '/workspace'): VfsStat | null {
    const p = normalizeVfsPath(rawPath, cwd);
    const e = this.entries.get(p);
    if (!e) return null;
    return {
      path: p,
      name: basenameVfs(p),
      kind: e.kind,
      size: e.kind === 'file' ? e.content.length : 0,
      mtime: e.mtime,
      readonly: e.readonly,
      meta: e.meta
    };
  }

  public mkdir(rawPath: string, cwd = '/workspace'): string {
    const norm = normalizeVfsPath(rawPath, cwd);
    if (norm === '/') return '/';
    const parts = norm.split('/').filter(Boolean);
    let cur = '';
    const now = Date.now();
    for (const seg of parts) {
      cur += `/${seg}`;
      const existing = this.entries.get(cur);
      if (!existing) {
        this.entries.set(cur, { kind: 'dir', content: '', mtime: now });
        this.emit('mkdir', cur);
      } else if (existing.kind !== 'dir') {
        throw new Error(`Not a directory: ${cur}`);
      }
    }
    return norm;
  }

  public writeFile(
    rawPath: string,
    content: string,
    opts: { cwd?: string; meta?: VfsStat['meta']; readonly?: boolean; append?: boolean } = {}
  ): string {
    const norm = normalizeVfsPath(rawPath, opts.cwd ?? '/workspace');
    const parent = dirnameVfs(norm);
    if (!this.entries.has(parent)) {
      this.mkdir(parent, '/');
    }
    const existing = this.entries.get(norm);
    if (existing && existing.kind === 'dir') {
      throw new Error(`Is a directory: ${norm}`);
    }
    const nextContent = opts.append && existing ? existing.content + content : content;
    this.entries.set(norm, {
      kind: 'file',
      content: nextContent,
      mtime: Date.now(),
      readonly: opts.readonly ?? existing?.readonly,
      meta: opts.meta ?? existing?.meta
    });
    this.emit('write', norm);
    return norm;
  }

  public readFile(rawPath: string, cwd = '/workspace'): string {
    const norm = normalizeVfsPath(rawPath, cwd);
    const entry = this.entries.get(norm);
    if (!entry) throw new Error(`No such file or directory: ${norm}`);
    if (entry.kind === 'dir') throw new Error(`Is a directory: ${norm}`);
    return entry.content;
  }

  public readdir(rawPath = '.', cwd = '/workspace'): VfsStat[] {
    const norm = normalizeVfsPath(rawPath, cwd);
    const entry = this.entries.get(norm);
    if (!entry) throw new Error(`No such file or directory: ${norm}`);
    if (entry.kind !== 'dir') {
      return [this.stat(norm, '/')!];
    }
    const prefix = norm === '/' ? '/' : `${norm}/`;
    const out: VfsStat[] = [];
    for (const [p, e] of this.entries.entries()) {
      if (p === norm || !p.startsWith(prefix)) continue;
      const rel = p.slice(prefix.length);
      if (rel.includes('/')) continue;
      out.push({
        path: p,
        name: rel,
        kind: e.kind,
        size: e.kind === 'file' ? e.content.length : 0,
        mtime: e.mtime,
        readonly: e.readonly,
        meta: e.meta
      });
    }
    return out.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'dir' ? -1 : 1));
  }

  public listAllFiles(rootPath = '/', cwd = '/workspace'): VfsStat[] {
    const norm = normalizeVfsPath(rootPath, cwd);
    const prefix = norm === '/' ? '/' : `${norm}/`;
    const out: VfsStat[] = [];
    for (const [p, e] of this.entries.entries()) {
      if (e.kind !== 'file') continue;
      if (p === norm || p.startsWith(prefix)) {
        out.push({
          path: p,
          name: basenameVfs(p),
          kind: 'file',
          size: e.content.length,
          mtime: e.mtime,
          readonly: e.readonly,
          meta: e.meta
        });
      }
    }
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }

  public delete(rawPath: string, opts: { cwd?: string; recursive?: boolean } = {}): number {
    const norm = normalizeVfsPath(rawPath, opts.cwd ?? '/workspace');
    if (norm === '/' || norm === '/workspace') {
      throw new Error(`Refusing to delete protected root: ${norm}`);
    }
    const entry = this.entries.get(norm);
    if (!entry) throw new Error(`No such file or directory: ${norm}`);
    if (entry.kind === 'file') {
      this.entries.delete(norm);
      this.emit('delete', norm);
      return 1;
    }
    const prefix = `${norm}/`;
    const children = [...this.entries.keys()].filter((k) => k.startsWith(prefix));
    if (children.length > 0 && !opts.recursive) {
      throw new Error(`Directory not empty (use -r): ${norm}`);
    }
    for (const ch of children) {
      this.entries.delete(ch);
      this.emit('delete', ch);
    }
    this.entries.delete(norm);
    this.emit('delete', norm);
    return children.length + 1;
  }

  public copy(srcRaw: string, dstRaw: string, cwd = '/workspace'): number {
    const src = normalizeVfsPath(srcRaw, cwd);
    let dst = normalizeVfsPath(dstRaw, cwd);
    const srcEntry = this.entries.get(src);
    if (!srcEntry) throw new Error(`No such file or directory: ${src}`);
    const dstEntry = this.entries.get(dst);
    if (dstEntry && dstEntry.kind === 'dir') {
      dst = normalizeVfsPath(`${dst}/${basenameVfs(src)}`, '/');
    }
    if (srcEntry.kind === 'file') {
      this.writeFile(dst, srcEntry.content, { cwd: '/' });
      return 1;
    }
    let copied = 0;
    this.mkdir(dst, '/');
    const prefix = `${src}/`;
    for (const [p, e] of this.entries.entries()) {
      if (!p.startsWith(prefix)) continue;
      const rel = p.slice(prefix.length);
      const target = `${dst}/${rel}`;
      if (e.kind === 'dir') this.mkdir(target, '/');
      else {
        this.writeFile(target, e.content, { cwd: '/' });
        copied++;
      }
    }
    return copied;
  }

  public move(srcRaw: string, dstRaw: string, cwd = '/workspace'): number {
    const count = this.copy(srcRaw, dstRaw, cwd);
    this.delete(srcRaw, { cwd, recursive: true });
    return count;
  }

  public find(rootPath = '.', pattern = '', cwd = '/workspace'): string[] {
    const norm = normalizeVfsPath(rootPath, cwd);
    const prefix = norm === '/' ? '/' : `${norm}/`;
    const needle = pattern.trim().toLowerCase();
    const out: string[] = [];
    for (const p of this.entries.keys()) {
      if (p !== norm && !p.startsWith(prefix)) continue;
      if (!needle || p.toLowerCase().includes(needle)) out.push(p);
    }
    return out.sort((a, b) => a.localeCompare(b));
  }

  public grep(query: string, rootPath = '.', cwd = '/workspace'): Array<{ path: string; line: number; text: string }> {
    const q = query.toLowerCase();
    const files = this.listAllFiles(rootPath, cwd);
    const matches: Array<{ path: string; line: number; text: string }> = [];
    for (const f of files) {
      const content = this.entries.get(f.path)?.content ?? '';
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].toLowerCase().includes(q)) {
          matches.push({ path: f.path, line: i + 1, text: lines[i] });
          if (matches.length >= 250) return matches;
        }
      }
    }
    return matches;
  }

  public formatTree(rootPath = '.', cwd = '/workspace', maxDepth = 4): string[] {
    const norm = normalizeVfsPath(rootPath, cwd);
    const st = this.stat(norm, '/');
    if (!st) throw new Error(`No such file or directory: ${norm}`);
    const lines: string[] = [norm];
    if (st.kind === 'file') return lines;

    const walk = (dir: string, prefix: string, depth: number) => {
      if (depth > maxDepth) return;
      const children = this.readdir(dir, '/');
      children.forEach((child, idx) => {
        const isLast = idx === children.length - 1;
        const branch = isLast ? '└── ' : '├── ';
        const suffix = child.kind === 'dir' ? '/' : ` (${child.size} B)`;
        lines.push(`${prefix}${branch}${child.name}${suffix}`);
        if (child.kind === 'dir') {
          walk(child.path, `${prefix}${isLast ? '    ' : '│   '}`, depth + 1);
        }
      });
    };
    walk(norm, '', 1);
    return lines;
  }

  /** Export a snapshot of all files under a prefix as a flat relative-path map (ready for ZIP or disk sync). */
  public exportFileMap(rootPath = '/workspace'): Record<string, string> {
    const norm = normalizeVfsPath(rootPath, '/');
    const prefix = norm === '/' ? '/' : `${norm}/`;
    const map: Record<string, string> = {};
    for (const [p, e] of this.entries.entries()) {
      if (e.kind !== 'file' || !p.startsWith(prefix)) continue;
      map[p.slice(prefix.length)] = e.content;
    }
    return map;
  }
}

/**
 * Mounts a live `LeanUISolution` into a `VirtualFileSystem` under `/workspace`:
 * - `/workspace/solution.leanui-sln.json`
 * - `/workspace/projects/<Namespace>/<Folder>/<Module>.leanui.json`
 * - `/workspace/canvases/<CanvasName>.leanui-canvas.json`
 * - `/workspace/.leanui/workspace.json`
 * Preserves user-created files in `/workspace/dist`, `/workspace/generated`, `/workspace/packages`, and `/tmp`.
 */
export function mountSolutionIntoVfs(vfs: VirtualFileSystem, solution: LeanUISolution): void {
  vfs.mkdir('/workspace/projects', '/');
  vfs.mkdir('/workspace/canvases', '/');
  vfs.mkdir('/workspace/generated', '/');
  vfs.mkdir('/workspace/dist', '/');
  vfs.mkdir('/workspace/packages', '/');
  vfs.mkdir('/workspace/.leanui', '/');

  vfs.writeFile('/workspace/solution.leanui-sln.json', serializeSolution(solution), {
    cwd: '/',
    meta: { kind: 'solution' }
  });

  vfs.writeFile(
    '/workspace/.leanui/workspace.json',
    JSON.stringify(
      {
        solutionId: solution.id,
        solutionName: solution.name,
        projects: solution.projects.length,
        modules: getAllModules(solution).length,
        canvases: solution.canvases?.length ?? 0,
        activeModuleId: solution.activeModuleId,
        updatedAt: solution.updatedAt || new Date().toISOString()
      },
      null,
      2
    ),
    { cwd: '/', meta: { kind: 'config' } }
  );

  for (const { project, module } of getAllModules(solution)) {
    const ns = sanitizeIdent(project.namespace || project.name, 'Project');
    const folder = normalizeFolderPath(module.folder, 'Views');
    const file = `${sanitizeIdent(module.name, 'Module')}.leanui.json`;
    vfs.writeFile(`/workspace/projects/${ns}/${folder}/${file}`, JSON.stringify(module.graph, null, 2), {
      cwd: '/',
      meta: { kind: 'module', projectId: project.id, moduleId: module.id }
    });
  }

  for (const canvas of solution.canvases ?? []) {
    const cname = sanitizeIdent(canvas.name, 'Canvas');
    vfs.writeFile(`/workspace/canvases/${cname}.leanui-canvas.json`, JSON.stringify(canvas, null, 2), {
      cwd: '/',
      meta: { kind: 'canvas', canvasId: canvas.id, projectId: canvas.projectId }
    });
  }

  for (const suite of solution.testSuites ?? []) {
    const sname = sanitizeIdent(suite.name, 'TestSuite');
    vfs.writeFile(`/workspace/tests/${sname}.leanui-test.json`, JSON.stringify(suite, null, 2), {
      cwd: '/',
      meta: { kind: 'config' }
    });
  }
  if (solution.testBaselines && Object.keys(solution.testBaselines).length > 0) {
    vfs.writeFile(
      '/workspace/tests/baselines-manifest.json',
      JSON.stringify(
        Object.values(solution.testBaselines).map((b) => ({
          key: b.key,
          moduleName: b.moduleName,
          viewport: `${b.viewportWidth}x${b.viewportHeight}`,
          theme: b.theme,
          rasterHash: b.rasterHash,
          capturedAt: b.capturedAt
        })),
        null,
        2
      ),
      { cwd: '/', meta: { kind: 'config' } }
    );
  }
}

/**
 * Syncs edits written to a module's `.leanui.json` VFS file back into the live `LeanUISolution`.
 * Returns the modified module ID if a valid SpecGraph update was applied.
 */
export function applyVfsModuleEditToSolution(
  vfs: VirtualFileSystem,
  solution: LeanUISolution,
  vfsPath: string
): string | null {
  const st = vfs.stat(vfsPath, '/');
  if (!st || st.kind !== 'file' || st.meta?.kind !== 'module' || !st.meta.moduleId) return null;
  try {
    const parsed = JSON.parse(vfs.readFile(st.path, '/')) as SpecGraph;
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) return null;
    for (const proj of solution.projects) {
      const mod = proj.modules.find((m) => m.id === st.meta!.moduleId);
      if (mod) {
        mod.graph = parsed;
        mod.version = (mod.version ?? 1) + 1;
        solution.updatedAt = new Date().toISOString();
        return mod.id;
      }
    }
  } catch {
    // ignore malformed JSON until valid
  }
  return null;
}
