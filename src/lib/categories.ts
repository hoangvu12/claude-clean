import type { Category, CategoryInfo } from "../types.ts";

export const CATEGORIES: CategoryInfo[] = [
  {
    name: "sessions",
    label: "Session transcripts",
    description: "Conversation logs per project (JSONL + subagents + tool-results)",
    risk: "medium",
  },
  {
    name: "debug",
    label: "Debug logs",
    description: "Session debug dump files",
    risk: "none",
  },
  {
    name: "file-history",
    label: "File history",
    description: "Before/after snapshots of edited files (used for undo)",
    risk: "low",
  },
  {
    name: "telemetry",
    label: "Failed telemetry",
    description: "Telemetry events that failed to send",
    risk: "none",
  },
  {
    name: "temp",
    label: "Temp files",
    description: "Task outputs, inspect cache, package cache",
    risk: "low",
  },
  {
    name: "tool-results",
    label: "Tool result caches",
    description: "Cached outputs from file reads and command executions",
    risk: "none",
  },
  {
    name: "paste-cache",
    label: "Paste cache",
    description: "Cached clipboard paste content",
    risk: "none",
  },
  {
    name: "shell-snapshots",
    label: "Shell snapshots",
    description: "Shell environment state snapshots",
    risk: "none",
  },
];

const CATEGORY_MAP = new Map<string, CategoryInfo>(
  CATEGORIES.map((c) => [c.name, c])
);

export function getCategory(name: Category | string): CategoryInfo | undefined {
  return CATEGORY_MAP.get(name);
}
