import { homedir, tmpdir } from "os";
import { join } from "path";

export const HOME = homedir();
export const CLAUDE_DIR = join(HOME, ".claude");
export const TEMP_DIR = tmpdir();

// Data directories
export const PROJECTS_DIR = join(CLAUDE_DIR, "projects");
export const DEBUG_DIR = join(CLAUDE_DIR, "debug");
export const FILE_HISTORY_DIR = join(CLAUDE_DIR, "file-history");
export const TELEMETRY_DIR = join(CLAUDE_DIR, "telemetry");
export const PASTE_CACHE_DIR = join(CLAUDE_DIR, "paste-cache");
export const SHELL_SNAPSHOTS_DIR = join(CLAUDE_DIR, "shell-snapshots");
export const SESSIONS_DIR = join(CLAUDE_DIR, "sessions");

// Memory directories within projects (DO NOT DELETE)
export const MEMORY_DIR_NAME = "memory";

export const TEMP_CLAUDE_DIRS = [
  join(TEMP_DIR, "claude"),
  join(TEMP_DIR, "claude-code-inspect"),
  join(TEMP_DIR, "claude-code-pkg"),
];
