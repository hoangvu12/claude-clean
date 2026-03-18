import { readFile, readdir, stat, rm, access } from "fs/promises";
import { join } from "path";
import type { SizeResult, ActiveSession } from "../types.ts";
import { SESSIONS_DIR, MEMORY_DIR_NAME } from "./paths.ts";

export async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export async function readJson<T>(path: string, fallback: T): Promise<T> {
  try {
    const text = await readFile(path, "utf-8");
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export async function dirSize(dirPath: string): Promise<SizeResult> {
  let bytes = 0;
  let files = 0;

  try {
    const entries = await readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dirPath, entry.name);
      if (entry.isDirectory()) {
        const sub = await dirSize(fullPath);
        bytes += sub.bytes;
        files += sub.files;
      } else {
        try {
          const s = await stat(fullPath);
          bytes += s.size;
          files++;
        } catch {
          // skip inaccessible files
        }
      }
    }
  } catch {
    // directory doesn't exist or inaccessible
  }

  return { bytes, files };
}

export async function cleanDir(
  dirPath: string,
  days: number,
  dryRun: boolean,
  opts?: { recursive?: boolean }
): Promise<SizeResult> {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  let bytes = 0;
  let files = 0;

  try {
    const entries = await readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dirPath, entry.name);

      if (entry.isDirectory()) {
        if (opts?.recursive !== false) {
          const s = await stat(fullPath).catch(() => null);
          if (s && s.mtimeMs < cutoff) {
            const size = await dirSize(fullPath);
            bytes += size.bytes;
            files += size.files;
            if (!dryRun) await rm(fullPath, { recursive: true, force: true });
          }
        }
      } else {
        try {
          const s = await stat(fullPath);
          if (s.mtimeMs < cutoff) {
            bytes += s.size;
            files++;
            if (!dryRun) await rm(fullPath, { force: true });
          }
        } catch {
          // skip
        }
      }
    }
  } catch {
    // directory doesn't exist
  }

  return { bytes, files };
}

export async function removeDir(
  dirPath: string,
  dryRun: boolean
): Promise<SizeResult> {
  const size = await dirSize(dirPath);
  if (!dryRun) await rm(dirPath, { recursive: true, force: true });
  return size;
}

export async function getActiveSessions(): Promise<ActiveSession[]> {
  const sessions: ActiveSession[] = [];
  try {
    const entries = await readdir(SESSIONS_DIR);
    for (const entry of entries) {
      if (!entry.endsWith(".json")) continue;
      const data = await readJson<ActiveSession>(
        join(SESSIONS_DIR, entry),
        null as unknown as ActiveSession
      );
      if (data?.pid) sessions.push(data);
    }
  } catch {
    // no sessions dir
  }
  return sessions;
}

export function isProcessRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/**
 * Iterate all project session entries, skipping memory dirs.
 * Calls `visitor` for each project's non-memory entries.
 */
export async function forEachProjectEntry(
  projectsDir: string,
  visitor: (projectDir: string, entry: { name: string; isDirectory: () => boolean }) => Promise<void>
): Promise<void> {
  if (!(await exists(projectsDir))) return;

  const projects = await readdir(projectsDir, { withFileTypes: true }).catch(() => []);
  for (const project of projects) {
    if (!project.isDirectory()) continue;
    const projectDir = join(projectsDir, project.name);
    const entries = await readdir(projectDir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (entry.name === MEMORY_DIR_NAME) continue;
      await visitor(projectDir, entry);
    }
  }
}
