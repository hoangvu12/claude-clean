import { readdir, stat } from "fs/promises";
import { join } from "path";
import type { Category, CleanTarget, ProjectInfo, SizeResult } from "../types.ts";
import {
  PROJECTS_DIR,
  DEBUG_DIR,
  FILE_HISTORY_DIR,
  TELEMETRY_DIR,
  PASTE_CACHE_DIR,
  SHELL_SNAPSHOTS_DIR,
  TEMP_CLAUDE_DIRS,
} from "./paths.ts";
import { dirSize, exists, forEachProjectEntry } from "./fs.ts";

export async function scanAll(): Promise<CleanTarget[]> {
  const simpleDirs: { category: Category; path: string }[] = [
    { category: "debug", path: DEBUG_DIR },
    { category: "file-history", path: FILE_HISTORY_DIR },
    { category: "telemetry", path: TELEMETRY_DIR },
    { category: "paste-cache", path: PASTE_CACHE_DIR },
    { category: "shell-snapshots", path: SHELL_SNAPSHOTS_DIR },
  ];

  // Run all scans in parallel
  const [simpleResults, projectSizes, tempSize] = await Promise.all([
    Promise.all(
      simpleDirs.map(async ({ category, path }) => {
        const size = await dirSize(path);
        return { category, path, size };
      })
    ),
    scanProjectSizes(),
    scanTemp(),
  ]);

  const targets: CleanTarget[] = simpleResults.map((r) => ({
    category: r.category,
    path: r.path,
    size: r.size.bytes,
    files: r.size.files,
  }));

  targets.push(
    { category: "sessions", path: PROJECTS_DIR, size: projectSizes.sessions.bytes, files: projectSizes.sessions.files },
    { category: "tool-results", path: PROJECTS_DIR, size: projectSizes.toolResults.bytes, files: projectSizes.toolResults.files },
    { category: "temp", path: TEMP_CLAUDE_DIRS[0]!, size: tempSize.bytes, files: tempSize.files },
  );

  return targets.sort((a, b) => b.size - a.size);
}

/**
 * Single-pass scan of the projects directory, collecting both session and
 * tool-result sizes to avoid double traversal.
 */
async function scanProjectSizes(): Promise<{ sessions: SizeResult; toolResults: SizeResult }> {
  const sessions: SizeResult = { bytes: 0, files: 0 };
  const toolResults: SizeResult = { bytes: 0, files: 0 };

  await forEachProjectEntry(PROJECTS_DIR, async (projectDir, entry) => {
    const fullPath = join(projectDir, entry.name);

    if (entry.isDirectory()) {
      const subEntries = await readdir(fullPath, { withFileTypes: true }).catch(() => []);
      for (const sub of subEntries) {
        const subPath = join(fullPath, sub.name);
        if (sub.name === "tool-results") {
          const size = await dirSize(subPath);
          toolResults.bytes += size.bytes;
          toolResults.files += size.files;
        } else if (sub.isDirectory()) {
          const size = await dirSize(subPath);
          sessions.bytes += size.bytes;
          sessions.files += size.files;
        } else {
          const s = await stat(subPath).catch(() => null);
          if (s) { sessions.bytes += s.size; sessions.files++; }
        }
      }
    } else {
      const s = await stat(fullPath).catch(() => null);
      if (s) { sessions.bytes += s.size; sessions.files++; }
    }
  });

  return { sessions, toolResults };
}

async function scanTemp(): Promise<SizeResult> {
  const results = await Promise.all(TEMP_CLAUDE_DIRS.map((d) => dirSize(d)));
  let bytes = 0;
  let files = 0;
  for (const r of results) {
    bytes += r.bytes;
    files += r.files;
  }
  return { bytes, files };
}

export async function scanProjects(): Promise<ProjectInfo[]> {
  const projects: ProjectInfo[] = [];

  if (!(await exists(PROJECTS_DIR))) return projects;

  try {
    const entries = await readdir(PROJECTS_DIR, { withFileTypes: true });
    await Promise.all(
      entries
        .filter((e) => e.isDirectory())
        .map(async (entry) => {
          const projectDir = join(PROJECTS_DIR, entry.name);
          const [size, mod, decoded] = await Promise.all([
            dirSize(projectDir),
            stat(projectDir).catch(() => null),
            decodeProjectPath(entry.name),
          ]);

          projects.push({
            name: decoded,
            encodedName: entry.name,
            size: size.bytes,
            files: size.files,
            lastModified: mod?.mtime ?? new Date(0),
            exists: await exists(decoded),
          });
        })
    );
  } catch {
    // skip
  }

  return projects.sort((a, b) => b.size - a.size);
}

/**
 * Decode an encoded project path back to the original filesystem path.
 * The encoding is lossy (both `/` and non-alnum chars become `-`), so we
 * walk the filesystem to find the real directory at each level.
 */
async function decodeProjectPath(encoded: string): Promise<string> {
  let rest = encoded;
  let root = "";

  const driveMatch = rest.match(/^([A-Za-z])--/);
  if (driveMatch) {
    root = `${driveMatch[1]!.toUpperCase()}:/`;
    rest = rest.slice(3);
  } else {
    root = "/";
  }

  const tokens = rest.split("-").filter(Boolean);
  let current = root;

  let i = 0;
  while (i < tokens.length) {
    let found = false;
    const maxLen = tokens.length - i;
    for (let len = maxLen; len >= 1; len--) {
      const candidateSpace = tokens.slice(i, i + len).join(" ");
      const pathSpace = join(current, candidateSpace);
      if (await exists(pathSpace)) {
        current = pathSpace;
        i += len;
        found = true;
        break;
      }
      if (len > 1) {
        const candidateDash = tokens.slice(i, i + len).join("-");
        const pathDash = join(current, candidateDash);
        if (await exists(pathDash)) {
          current = pathDash;
          i += len;
          found = true;
          break;
        }
      }
    }
    if (!found) {
      current = join(current, tokens[i]!);
      i++;
    }
  }

  return current;
}
