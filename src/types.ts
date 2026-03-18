export type Category =
  | "sessions"
  | "debug"
  | "file-history"
  | "telemetry"
  | "temp"
  | "tool-results"
  | "paste-cache"
  | "shell-snapshots";

export interface CategoryInfo {
  name: Category;
  label: string;
  description: string;
  risk: "none" | "low" | "medium";
}

export interface SizeResult {
  bytes: number;
  files: number;
}

export interface CleanTarget {
  category: Category;
  path: string;
  size: number;
  files: number;
}

export interface ProjectInfo {
  name: string;
  encodedName: string;
  size: number;
  files: number;
  lastModified: Date;
  exists: boolean;
}

export interface CleanOptions {
  days: number;
  categories: Category[] | "all";
  dryRun: boolean;
  force: boolean;
}

export interface ActiveSession {
  pid: number;
  sessionId: string;
  cwd: string;
  startedAt: string;
}
