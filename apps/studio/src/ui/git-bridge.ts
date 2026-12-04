/**
 * Local Git Bridge Client — connects LeanUI Studio's Source Control panel cleanly to:
 * 1. Live Local Git Dev Bridge (`/api/git/status`, `/api/git/diff`, `/api/git/commit`) when running `npm run dev`
 * 2. Connected Local Folder `.git/HEAD` inspection via File System Access API
 * 3. Graceful fallback to LeanUI's built-in Browser Content-Addressed Revision DAG when running static (GitHub Pages)
 */

export interface LocalGitFileEntry {
  status: string;
  path: string;
}

export interface LocalGitCommitEntry {
  shortId: string;
  author: string;
  timestamp: number;
  message: string;
}

export interface LocalGitStatusResponse {
  available: boolean;
  repoName?: string;
  branch?: string;
  headSha?: string;
  dirtyCount?: number;
  files?: LocalGitFileEntry[];
  branches?: string[];
  commits?: LocalGitCommitEntry[];
  error?: string;
}

let cachedStatus: LocalGitStatusResponse | null = null;

export function getCachedLocalGitStatus(): LocalGitStatusResponse | null {
  return cachedStatus;
}

export async function probeLocalGitBridge(): Promise<LocalGitStatusResponse> {
  try {
    const res = await fetch('./api/git/status', {
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) {
      cachedStatus = { available: false };
      return cachedStatus;
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      cachedStatus = { available: false };
      return cachedStatus;
    }
    const data = (await res.json()) as LocalGitStatusResponse;
    cachedStatus = data;
    return data;
  } catch {
    cachedStatus = { available: false };
    return cachedStatus;
  }
}

export async function fetchLocalGitDiff(filePath?: string): Promise<string> {
  try {
    const res = await fetch('./api/git/diff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(filePath ? { path: filePath } : {})
    });
    if (!res.ok) return '';
    const data = (await res.json()) as { ok?: boolean; diff?: string };
    return data.diff || '';
  } catch {
    return '';
  }
}

export async function commitToLocalGit(message: string, stageAll = false): Promise<{ ok: boolean; headSha?: string; error?: string }> {
  try {
    const res = await fetch('./api/git/commit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, stageAll })
    });
    const data = (await res.json()) as { ok?: boolean; headSha?: string; error?: string };
    if (data.ok) {
      await probeLocalGitBridge();
    }
    return { ok: Boolean(data.ok), headSha: data.headSha, error: data.error };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
