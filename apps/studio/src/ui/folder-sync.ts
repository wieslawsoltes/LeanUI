import {
  generateLeanSpec,
  generateReactTsx,
  generateSolutionLakefile,
  generateStandaloneHtml
} from '@leanui/codegen';
import {
  getAllModules,
  sanitizeIdent,
  type LeanUISolution,
  type SpecGraph
} from '@leanui/core';
import { showToast } from './dom.js';

interface FsWritable {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}

interface FsFileHandle {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<FsWritable>;
}

interface FsDirHandle {
  kind: 'directory';
  name: string;
  getDirectoryHandle(name: string, opts?: { create?: boolean }): Promise<FsDirHandle>;
  getFileHandle(name: string, opts?: { create?: boolean }): Promise<FsFileHandle>;
  values(): AsyncIterable<FsFileHandle | FsDirHandle>;
}

let connectedDirHandle: FsDirHandle | null = null;

export function isFolderSyncSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

export function getConnectedFolderName(): string | null {
  return connectedDirHandle?.name ?? null;
}

async function writeTextFile(dir: FsDirHandle, fileName: string, content: string): Promise<void> {
  const fh = await dir.getFileHandle(fileName, { create: true });
  const writable = await fh.createWritable();
  await writable.write(content);
  await writable.close();
}

/**
 * Connects a local Git folder via the File System Access API and writes one clean
 * `.leanui.json` + `.lean` + `.html` + `.tsx` per module plus `solution.leanui-sln.json` and `lakefile.lean`.
 */
export async function connectAndWriteLocalFolder(solution: LeanUISolution, pickNew = false): Promise<{
  ok: boolean;
  folderName: string | null;
  writtenCount: number;
}> {
  if (!isFolderSyncSupported()) {
    showToast('Local Folder Git Sync requires Chrome/Edge File System Access API (use Export Solution JSON in this browser)');
    return { ok: false, folderName: null, writtenCount: 0 };
  }

  try {
    if (!connectedDirHandle || pickNew) {
      const picker = (window as unknown as { showDirectoryPicker: (o?: { mode?: string }) => Promise<FsDirHandle> }).showDirectoryPicker;
      connectedDirHandle = await picker({ mode: 'readwrite' });
    }
    const root = connectedDirHandle;
    await writeTextFile(root, 'solution.leanui-sln.json', JSON.stringify(solution, null, 2));
    await writeTextFile(root, 'lakefile.lean', generateSolutionLakefile(solution));

    const specsDir = await root.getDirectoryHandle('specs', { create: true });
    const genDir = await root.getDirectoryHandle('generated', { create: true });

    let written = 0;
    for (const { project, module } of getAllModules(solution)) {
      const projDir = await specsDir.getDirectoryHandle(sanitizeIdent(project.namespace || project.name, 'Project'), { create: true });
      const modName = sanitizeIdent(module.name, 'Module');
      await writeTextFile(projDir, `${modName}.leanui.json`, JSON.stringify(module.graph, null, 2));

      const modGenDir = await genDir.getDirectoryHandle(sanitizeIdent(project.namespace || project.name, 'Project'), { create: true });
      await writeTextFile(modGenDir, `${modName}.lean`, generateLeanSpec(module.graph));
      await writeTextFile(modGenDir, `${modName}.html`, generateStandaloneHtml(module.graph));
      await writeTextFile(modGenDir, `${modName}.tsx`, generateReactTsx(module.graph));
      written++;
    }

    showToast(`✓ Synced ${written} module(s) (.leanui.json + .lean/.html/.tsx) to folder '${root.name}'`);
    return { ok: true, folderName: root.name, writtenCount: written };
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      return { ok: false, folderName: connectedDirHandle?.name ?? null, writtenCount: 0 };
    }
    showToast(`Folder sync failed: ${err instanceof Error ? err.message : String(err)}`);
    return { ok: false, folderName: connectedDirHandle?.name ?? null, writtenCount: 0 };
  }
}

/**
 * Pulls edited `.leanui.json` module files back from the connected local Git folder into the active Solution.
 */
export async function pullModulesFromLocalFolder(solution: LeanUISolution): Promise<number> {
  if (!isFolderSyncSupported()) {
    showToast('Local Folder Git Sync requires Chrome/Edge File System Access API');
    return 0;
  }
  try {
    if (!connectedDirHandle) {
      const picker = (window as unknown as { showDirectoryPicker: (o?: { mode?: string }) => Promise<FsDirHandle> }).showDirectoryPicker;
      connectedDirHandle = await picker({ mode: 'readwrite' });
    }
    const specsDir = await connectedDirHandle.getDirectoryHandle('specs');
    const modByName = new Map(getAllModules(solution).map(({ module }) => [sanitizeIdent(module.name, 'Module'), module]));
    let updated = 0;

    for await (const entry of specsDir.values()) {
      if (entry.kind !== 'directory') continue;
      for await (const child of entry.values()) {
        if (child.kind !== 'file' || !child.name.endsWith('.leanui.json')) continue;
        const baseName = child.name.replace(/\.leanui\.json$/, '');
        const target = modByName.get(baseName);
        if (!target) continue;
        const raw = await (await child.getFile()).text();
        const parsed = JSON.parse(raw) as SpecGraph;
        if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          target.graph = parsed;
          target.version = (target.version ?? 1) + 1;
          updated++;
        }
      }
    }
    showToast(updated ? `⬇ Pulled ${updated} updated module(s) from '${connectedDirHandle.name}'` : `No matching specs/*.leanui.json changes found in '${connectedDirHandle.name}'`);
    return updated;
  } catch (err) {
    if ((err as { name?: string })?.name !== 'AbortError') {
      showToast(`Folder pull failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    return 0;
  }
}
