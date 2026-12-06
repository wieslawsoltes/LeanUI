import {
  generateFerroUIMvvmXamlBundle,
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateSolutionLakefile,
  generateStandaloneHtml,
  generateUnoMvvmXamlBundle,
  generateUnoReactorCs
} from '@leanui/codegen';
import {
  getAllModules,
  normalizeFolderPath,
  parseAndNormalizeSolution,
  sanitizeIdent,
  serializeSolution,
  uid,
  type LeanUIModule,
  type LeanUIProject,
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

async function ensureNestedDir(root: FsDirHandle, folderPath: string): Promise<FsDirHandle> {
  let cur = root;
  const segments = normalizeFolderPath(folderPath, '').split('/').filter(Boolean);
  for (const seg of segments) {
    cur = await cur.getDirectoryHandle(sanitizeIdent(seg, 'Folder'), { create: true });
  }
  return cur;
}

async function collectSpecFilesRecursive(
  dir: FsDirHandle,
  relPath: string,
  out: Array<{ relFolder: string; fileName: string; handle: FsFileHandle }>
): Promise<void> {
  for await (const entry of dir.values()) {
    if (entry.kind === 'directory') {
      const nextPath = relPath ? `${relPath}/${entry.name}` : entry.name;
      await collectSpecFilesRecursive(entry, nextPath, out);
    } else if (entry.kind === 'file' && entry.name.endsWith('.leanui.json')) {
      out.push({ relFolder: relPath, fileName: entry.name, handle: entry });
    }
  }
}

/**
 * Connects a local Git folder via the File System Access API and writes the full Solution
 * preserving project & nested folder structure:
 * - `solution.leanui-sln.json` (manifest + workflows + metadata)
 * - `lakefile.lean`
 * - `projects/<Namespace>/<NestedFolder>/<Module>.leanui.json`
 * - `generated/<Namespace>/<NestedFolder>/<Module>.{lean,html,tsx}`
 */
export async function connectAndWriteLocalFolder(solution: LeanUISolution, pickNew = false): Promise<{
  ok: boolean;
  folderName: string | null;
  writtenCount: number;
}> {
  if (!isFolderSyncSupported()) {
    showToast('Local Folder Sync requires Chrome/Edge File System Access API (use Save Solution JSON in this browser)');
    return { ok: false, folderName: null, writtenCount: 0 };
  }

  try {
    if (!connectedDirHandle || pickNew) {
      const picker = (window as unknown as { showDirectoryPicker: (o?: { mode?: string }) => Promise<FsDirHandle> }).showDirectoryPicker;
      connectedDirHandle = await picker({ mode: 'readwrite' });
    }
    const root = connectedDirHandle;
    await writeTextFile(root, 'solution.leanui-sln.json', serializeSolution(solution));
    await writeTextFile(root, 'lakefile.lean', generateSolutionLakefile(solution));

    const projectsDir = await root.getDirectoryHandle('projects', { create: true });
    const genDir = await root.getDirectoryHandle('generated', { create: true });

    // Create explicit empty folders inside projects/ so structure is preserved on disk
    for (const proj of solution.projects) {
      const projDir = await projectsDir.getDirectoryHandle(sanitizeIdent(proj.namespace || proj.name, 'Project'), {
        create: true
      });
      for (const f of proj.folders ?? []) {
        await ensureNestedDir(projDir, f);
      }
    }

    let written = 0;
    for (const { project, module } of getAllModules(solution)) {
      const ns = sanitizeIdent(project.namespace || project.name, 'Project');
      const modName = sanitizeIdent(module.name, 'Module');
      const folderPath = normalizeFolderPath(module.folder, 'Views');

      const projRoot = await projectsDir.getDirectoryHandle(ns, { create: true });
      const modSpecDir = await ensureNestedDir(projRoot, folderPath);
      await writeTextFile(modSpecDir, `${modName}.leanui.json`, JSON.stringify(module.graph, null, 2));

      const genProjRoot = await genDir.getDirectoryHandle(ns, { create: true });
      const modGenDir = await ensureNestedDir(genProjRoot, folderPath);
      await writeTextFile(modGenDir, `${modName}.lean`, generateLeanSpec(module.graph));
      await writeTextFile(modGenDir, `${modName}.html`, generateStandaloneHtml(module.graph));
      await writeTextFile(modGenDir, `${modName}.tsx`, generateReactTsx(module.graph));
      await writeTextFile(modGenDir, `${modName}Component.cs`, generateUnoReactorCs(module.graph));
      const unoMvvm = generateUnoMvvmXamlBundle(module.graph);
      await writeTextFile(modGenDir, `${modName}Page.xaml`, unoMvvm.viewXaml);
      await writeTextFile(modGenDir, `${modName}ViewModel.cs`, unoMvvm.viewModelCs);
      await writeTextFile(modGenDir, `${modName}Page.xaml.cs`, unoMvvm.viewCodeBehindCs);
      await writeTextFile(modGenDir, `${modName}.rs`, generateFerroUIRs(module.graph, { syntax: 'rsx' }));
      const ferroMvvm = generateFerroUIMvvmXamlBundle(module.graph);
      await writeTextFile(modGenDir, `${modName}View.xaml`, ferroMvvm.viewXaml);
      await writeTextFile(modGenDir, `${ferroMvvm.modSnake}_view_model.rs`, ferroMvvm.viewModelRs);
      await writeTextFile(modGenDir, `${ferroMvvm.modSnake}_view.rs`, ferroMvvm.viewRs);
      written++;
    }

    // Also persist each Infinite Spatial Canvas as a first-class `.leanui-canvas.json` file under canvases/
    if (solution.canvases && solution.canvases.length > 0) {
      const canvasesDir = await root.getDirectoryHandle('canvases', { create: true });
      for (const cdoc of solution.canvases) {
        const cname = sanitizeIdent(cdoc.name, 'Canvas');
        await writeTextFile(canvasesDir, `${cname}.leanui-canvas.json`, JSON.stringify(cdoc, null, 2));
      }
    }

    showToast(`✓ Synced ${written} module(s) & folders to '${root.name}'`);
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
 * Opens an entire Solution from a local folder (reads `solution.leanui-sln.json` + overlays any edited
 * `.leanui.json` files inside `projects/` or `specs/`, OR constructs a structured Solution from `.leanui.json` folders).
 */
export async function openSolutionFromLocalFolder(): Promise<LeanUISolution | null> {
  if (!isFolderSyncSupported()) {
    showToast('Open Local Folder requires Chrome/Edge File System Access API (use Open .leanui-sln.json File)');
    return null;
  }
  try {
    const picker = (window as unknown as { showDirectoryPicker: (o?: { mode?: string }) => Promise<FsDirHandle> }).showDirectoryPicker;
    const root = await picker({ mode: 'readwrite' });
    connectedDirHandle = root;

    // 1. Try loading solution.leanui-sln.json manifest
    let solution: LeanUISolution | null = null;
    try {
      const manifestHandle = await root.getFileHandle('solution.leanui-sln.json');
      const raw = await (await manifestHandle.getFile()).text();
      solution = parseAndNormalizeSolution(raw);
    } catch {
      solution = null;
    }

    // 2. Overlay any modified .leanui.json specs from projects/ or specs/
    const specFiles: Array<{ relFolder: string; fileName: string; handle: FsFileHandle }> = [];
    for (const sub of ['projects', 'specs']) {
      try {
        const subDir = await root.getDirectoryHandle(sub);
        await collectSpecFilesRecursive(subDir, '', specFiles);
      } catch {
        // folder may not exist
      }
    }

    if (solution) {
      if (specFiles.length > 0) {
        const modByName = new Map(getAllModules(solution).map(({ module }) => [sanitizeIdent(module.name, 'Module'), module]));
        for (const sf of specFiles) {
          const baseName = sf.fileName.replace(/\.leanui\.json$/, '');
          const target = modByName.get(baseName);
          if (!target) continue;
          try {
            const parsed = JSON.parse(await (await sf.handle.getFile()).text()) as SpecGraph;
            if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
              target.graph = parsed;
              target.version = (target.version ?? 1) + 1;
            }
          } catch {
            // ignore malformed module override
          }
        }
      }
      showToast(`✓ Opened Solution '${solution.name}' from folder '${root.name}'`);
      return solution;
    }

    // 3. No manifest — scan root directly for .leanui.json files and reconstruct a proper Solution!
    if (specFiles.length === 0) {
      await collectSpecFilesRecursive(root, '', specFiles);
    }
    if (specFiles.length === 0) {
      showToast(`No solution.leanui-sln.json or *.leanui.json files found in '${root.name}'`);
      return null;
    }

    const projMap = new Map<string, LeanUIProject>();
    const palette = ['#3b82f6', '#8b5cf6', '#10b981', '#d946ef', '#f97316', '#06b6d4'];
    let colorIdx = 0;

    for (const sf of specFiles) {
      try {
        const parsed = JSON.parse(await (await sf.handle.getFile()).text()) as SpecGraph;
        if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) continue;
        const parts = sf.relFolder ? sf.relFolder.split('/').filter(Boolean) : [];
        const projName = sanitizeIdent(parts[0] || root.name, 'App');
        const folderPath = normalizeFolderPath(parts.slice(1).join('/'), 'Views');
        let proj = projMap.get(projName);
        if (!proj) {
          proj = {
            id: uid('proj'),
            name: projName,
            namespace: projName,
            description: `Imported from ${root.name}/${projName}`,
            color: palette[colorIdx++ % palette.length],
            references: [],
            folders: [],
            modules: []
          };
          projMap.set(projName, proj);
        }
        const modName = sanitizeIdent(parsed.title || sf.fileName.replace(/\.leanui\.json$/, ''), 'Module');
        const mod: LeanUIModule = {
          id: uid('mod'),
          projectId: proj.id,
          name: modName,
          folder: folderPath,
          kind: 'screen',
          tags: ['imported'],
          graph: parsed,
          version: 1
        };
        proj.modules.push(mod);
      } catch {
        // skip unreadable JSON
      }
    }

    const projects = [...projMap.values()];
    if (projects.length === 0) {
      showToast(`No valid LeanUI specs found in '${root.name}'`);
      return null;
    }

    const reconstructed = parseAndNormalizeSolution({
      id: uid('sln'),
      name: root.name,
      description: `Loaded from local folder '${root.name}'`,
      version: '1.0.0',
      projects,
      workflows: []
    });
    showToast(`✓ Imported ${getAllModules(reconstructed).length} module(s) from folder '${root.name}'`);
    return reconstructed;
  } catch (err) {
    if ((err as { name?: string })?.name !== 'AbortError') {
      showToast(`Open folder failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    return null;
  }
}

/**
 * Pulls edited `.leanui.json` module files back from the connected local Git folder into the active Solution.
 */
export async function pullModulesFromLocalFolder(solution: LeanUISolution): Promise<number> {
  if (!isFolderSyncSupported()) {
    showToast('Local Folder Sync requires Chrome/Edge File System Access API');
    return 0;
  }
  try {
    if (!connectedDirHandle) {
      const picker = (window as unknown as { showDirectoryPicker: (o?: { mode?: string }) => Promise<FsDirHandle> }).showDirectoryPicker;
      connectedDirHandle = await picker({ mode: 'readwrite' });
    }

    const specFiles: Array<{ relFolder: string; fileName: string; handle: FsFileHandle }> = [];
    for (const sub of ['projects', 'specs']) {
      try {
        const subDir = await connectedDirHandle.getDirectoryHandle(sub);
        await collectSpecFilesRecursive(subDir, '', specFiles);
      } catch {
        // ignore missing dir
      }
    }

    const modByName = new Map(getAllModules(solution).map(({ module }) => [sanitizeIdent(module.name, 'Module'), module]));
    let updated = 0;

    for (const sf of specFiles) {
      const baseName = sf.fileName.replace(/\.leanui\.json$/, '');
      const target = modByName.get(baseName);
      if (!target) continue;
      const raw = await (await sf.handle.getFile()).text();
      const parsed = JSON.parse(raw) as SpecGraph;
      if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
        target.graph = parsed;
        target.version = (target.version ?? 1) + 1;
        updated++;
      }
    }
    showToast(
      updated
        ? `⬇ Pulled ${updated} updated module(s) from '${connectedDirHandle.name}'`
        : `No matching *.leanui.json changes found in '${connectedDirHandle.name}'`
    );
    return updated;
  } catch (err) {
    if ((err as { name?: string })?.name !== 'AbortError') {
      showToast(`Folder pull failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    return 0;
  }
}
