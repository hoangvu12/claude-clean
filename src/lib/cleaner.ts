import { readdir, stat, rm } from "fs/promises";
import { join } from "path";
import type { Category, SizeResult } from "../types.ts";
import {
  PROJECTS_DIR,
  DEBUG_DIR,
  FILE_HISTORY_DIR,
  TELEMETRY_DIR,
  PASTE_CACHE_DIR,
  SHELL_SNAPSHOTS_DIR,
  TEMP_CLAUDE_DIRS,
} from "./paths.ts";
import { cleanDir, removeDir, exists, dirSize, forEachProjectEntry } from "./fs.ts";

export async function cleanCategory(
  category: Category,
  days: number,
  dryRun: boolean
): Promise<SizeResult> {
  switch (category) {
    case "debug":
      return cleanDir(DEBUG_DIR, days, dryRun);
    case "file-history":
      return cleanDir(FILE_HISTORY_DIR, days, dryRun, { recursive: true });
    case "telemetry":
      return cleanDir(TELEMETRY_DIR, 0, dryRun);
    case "paste-cache":
      return cleanDir(PASTE_CACHE_DIR, days, dryRun);
    case "shell-snapshots":
      return cleanDir(SHELL_SNAPSHOTS_DIR, days, dryRun);
    case "sessions":
      return cleanSessions(days, dryRun);
    case "tool-results":
      return cleanToolResults(days, dryRun);
    case "temp":
      return cleanTemp(dryRun);
    default:
      return { bytes: 0, files: 0 };
  }
}

async function cleanSessions(days: number, dryRun: boolean): Promise<SizeResult> {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  let bytes = 0;
  let files = 0;

  await forEachProjectEntry(PROJECTS_DIR, async (projectDir, entry) => {
    const fullPath = join(projectDir, entry.name);
    const s = await stat(fullPath).catch(() => null);
    if (!s || s.mtimeMs >= cutoff) return;

    if (entry.isDirectory()) {
      const size = await dirSize(fullPath);
      bytes += size.bytes;
      files += size.files;
      if (!dryRun) await rm(fullPath, { recursive: true, force: true });
    } else {
      bytes += s.size;
      files++;
      if (!dryRun) await rm(fullPath, { force: true });
    }
  });

  return { bytes, files };
}

async function cleanToolResults(days: number, dryRun: boolean): Promise<SizeResult> {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  let bytes = 0;
  let files = 0;

  await forEachProjectEntry(PROJECTS_DIR, async (_projectDir, entry) => {
    if (!entry.isDirectory()) return;
    const fullPath = join(_projectDir, entry.name, "tool-results");
    if (!(await exists(fullPath))) return;

    const trEntries = await readdir(fullPath, { withFileTypes: true }).catch(() => []);
    for (const tr of trEntries) {
      const trPath = join(fullPath, tr.name);
      const s = await stat(trPath).catch(() => null);
      if (!s || s.mtimeMs >= cutoff) continue;

      if (tr.isDirectory()) {
        const size = await dirSize(trPath);
        bytes += size.bytes;
        files += size.files;
        if (!dryRun) await rm(trPath, { recursive: true, force: true });
      } else {
        bytes += s.size;
        files++;
        if (!dryRun) await rm(trPath, { force: true });
      }
    }
  });

  return { bytes, files };
}

async function cleanTemp(dryRun: boolean): Promise<SizeResult> {
  const results = await Promise.all(
    TEMP_CLAUDE_DIRS.map(async (dir) => {
      if (!(await exists(dir))) return { bytes: 0, files: 0 };
      return removeDir(dir, dryRun);
    })
  );

  let bytes = 0;
  let files = 0;
  for (const r of results) {
    bytes += r.bytes;
    files += r.files;
  }
  return { bytes, files };
}

export async function cleanProject(
  encodedName: string,
  dryRun: boolean
): Promise<SizeResult> {
  const projectDir = join(PROJECTS_DIR, encodedName);
  if (!(await exists(projectDir))) return { bytes: 0, files: 0 };

  let bytes = 0;
  let files = 0;

  const entries = await readdir(projectDir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    // forEachProjectEntry not used here since we operate on a single project
    if (entry.name === "memory") continue;

    const fullPath = join(projectDir, entry.name);
    if (entry.isDirectory()) {
      const size = await removeDir(fullPath, dryRun);
      bytes += size.bytes;
      files += size.files;
    } else {
      const s = await stat(fullPath).catch(() => null);
      if (s) {
        bytes += s.size;
        files++;
        if (!dryRun) await rm(fullPath, { force: true });
      }
    }
  }

  return { bytes, files };
}
