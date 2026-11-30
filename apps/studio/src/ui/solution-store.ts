import {
  getSolutionGraphIndex,
  parseAndNormalizeSolution,
  sanitizeIdent,
  serializeSolution,
  type LeanUISolution
} from '@leanui/core';
import { downloadFile, showToast } from './dom.js';

const INDEX_KEY = 'leanui_saved_solutions_v3';
const ACTIVE_ID_KEY = 'leanui_active_solution_id_v3';
const DATA_PREFIX = 'leanui_solution_v3:';
const MAX_LOCAL_BYTES = 2_200_000;

export interface SavedSolutionEntry {
  id: string;
  name: string;
  description?: string;
  projectCount: number;
  moduleCount: number;
  updatedAt: string;
}

interface FsWritable {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}

interface FsFileHandle {
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<FsWritable>;
}

let activeFileHandle: FsFileHandle | null = null;
let autoSaveTimer: number | null = null;

export function getActiveSolutionFileName(): string | null {
  return activeFileHandle?.name ?? null;
}

export function clearActiveSolutionFileHandle(): void {
  activeFileHandle = null;
}

export function listSavedSolutions(): SavedSolutionEntry[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as SavedSolutionEntry[]).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  } catch {
    return [];
  }
}

function writeIndex(entries: SavedSolutionEntry[]): void {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(entries.slice(0, 24)));
  } catch {
    // Ignore storage quota issues
  }
}

/** Save a Solution into the browser's persistent workspace library (safely skips >2.2MB stress benchmarks). */
export function saveSolutionToBrowser(solution: LeanUISolution, opts?: { setActive?: boolean }): boolean {
  try {
    const modCount = getSolutionGraphIndex(solution).allModules.length;
    if (modCount > 250) {
      // Skip auto-persisting large synthetic benchmarks (1.2k–10k+) to avoid exhausting browser localStorage quota
      return false;
    }
    const json = serializeSolution(solution);
    if (json.length > MAX_LOCAL_BYTES) return false;
    localStorage.setItem(`${DATA_PREFIX}${solution.id}`, json);

    const entry: SavedSolutionEntry = {
      id: solution.id,
      name: solution.name,
      description: solution.description,
      projectCount: solution.projects.length,
      moduleCount: modCount,
      updatedAt: new Date().toISOString()
    };
    const next = [entry, ...listSavedSolutions().filter((e) => e.id !== solution.id)];
    writeIndex(next);
    if (opts?.setActive !== false) {
      localStorage.setItem(ACTIVE_ID_KEY, solution.id);
    }
    return true;
  } catch {
    return false;
  }
}

/** Debounced background auto-save to browser storage (called after edits). */
export function scheduleSolutionAutoSave(solution: LeanUISolution, onSaved?: () => void): void {
  if (autoSaveTimer !== null) window.clearTimeout(autoSaveTimer);
  autoSaveTimer = window.setTimeout(() => {
    autoSaveTimer = null;
    if (saveSolutionToBrowser(solution)) {
      onSaved?.();
    }
  }, 600);
}

export function loadSavedSolutionFromBrowser(id: string): LeanUISolution | null {
  try {
    const raw = localStorage.getItem(`${DATA_PREFIX}${id}`);
    if (!raw) return null;
    const sln = parseAndNormalizeSolution(raw);
    localStorage.setItem(ACTIVE_ID_KEY, sln.id);
    return sln;
  } catch {
    return null;
  }
}

export function loadLastActiveSolutionFromBrowser(): LeanUISolution | null {
  try {
    const activeId = localStorage.getItem(ACTIVE_ID_KEY);
    if (!activeId) return null;
    return loadSavedSolutionFromBrowser(activeId);
  } catch {
    return null;
  }
}

export function deleteSavedSolutionFromBrowser(id: string): void {
  try {
    localStorage.removeItem(`${DATA_PREFIX}${id}`);
    const next = listSavedSolutions().filter((e) => e.id !== id);
    writeIndex(next);
    if (localStorage.getItem(ACTIVE_ID_KEY) === id) {
      localStorage.removeItem(ACTIVE_ID_KEY);
    }
  } catch {
    // ignore
  }
}

/**
 * Save Solution to disk (`.leanui-sln.json`).
 * Uses File System Access API (`showSaveFilePicker`) when available so subsequent saves write in-place,
 * and falls back cleanly to browser file download everywhere else.
 */
export async function saveSolutionToDisk(
  solution: LeanUISolution,
  opts?: { saveAs?: boolean }
): Promise<{ ok: boolean; fileName: string }> {
  saveSolutionToBrowser(solution);
  const json = serializeSolution(solution);
  const defaultName = `${sanitizeIdent(solution.name, 'LeanUISolution')}.leanui-sln.json`;

  const w = window as unknown as {
    showSaveFilePicker?: (options?: unknown) => Promise<FsFileHandle>;
  };

  if (typeof w.showSaveFilePicker === 'function') {
    try {
      if (!activeFileHandle || opts?.saveAs) {
        activeFileHandle = await w.showSaveFilePicker({
          suggestedName: defaultName,
          types: [
            {
              description: 'LeanUI Solution (.leanui-sln.json)',
              accept: { 'application/json': ['.leanui-sln.json', '.json'] }
            }
          ]
        });
      }
      const writable = await activeFileHandle.createWritable();
      await writable.write(json);
      await writable.close();
      showToast(`✓ Saved Solution to ${activeFileHandle.name}`);
      return { ok: true, fileName: activeFileHandle.name };
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return { ok: false, fileName: defaultName };
      }
      // Fall through to standard download if picker failed
    }
  }

  downloadFile(defaultName, json, 'application/json;charset=utf-8');
  showToast(`⬇ Downloaded Solution (${defaultName})`);
  return { ok: true, fileName: defaultName };
}

/**
 * Open a `.leanui-sln.json` file from disk using File System Access API (keeping handle for Cmd+S)
 * or falling back to a hidden file input picker.
 */
export async function openSolutionFromDisk(fallbackInput: HTMLInputElement): Promise<LeanUISolution | null> {
  const w = window as unknown as {
    showOpenFilePicker?: (options?: unknown) => Promise<FsFileHandle[]>;
  };

  if (typeof w.showOpenFilePicker === 'function') {
    try {
      const [handle] = await w.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'LeanUI Solution (.leanui-sln.json)',
            accept: { 'application/json': ['.leanui-sln.json', '.json'] }
          }
        ]
      });
      if (!handle) return null;
      const raw = await (await handle.getFile()).text();
      const parsed = parseAndNormalizeSolution(raw);
      activeFileHandle = handle;
      saveSolutionToBrowser(parsed);
      return parsed;
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return null;
      showToast(`Failed to open Solution: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  }

  fallbackInput.value = '';
  fallbackInput.click();
  return null;
}
