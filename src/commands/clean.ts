import chalk from "chalk";
import { confirm } from "@inquirer/prompts";
import type { Category, CleanOptions, SizeResult } from "../types.ts";
import { CATEGORIES, getCategory } from "../lib/categories.ts";
import { scanAll } from "../lib/scanner.ts";
import { cleanCategory } from "../lib/cleaner.ts";
import { getActiveSessions, isProcessRunning } from "../lib/fs.ts";
import {
  blank,
  header,
  success,
  warning,
  info,
  hint,
  formatBytes,
  formatRisk,
  table,
} from "../lib/ui.ts";

const DEFAULT_DAYS = 7;

export async function clean(opts: Partial<CleanOptions> = {}): Promise<void> {
  const days = opts.days ?? DEFAULT_DAYS;
  const dryRun = opts.dryRun ?? false;
  const force = opts.force ?? false;

  blank();

  // Check for active sessions
  const sessions = await getActiveSessions();
  const activePids = sessions.filter((s) => isProcessRunning(s.pid));

  if (activePids.length > 0) {
    warning(
      `${activePids.length} active Claude session(s) detected. Temp files will be skipped.`
    );
    blank();
  }

  // Determine which categories to clean
  let categories: Category[];
  if (opts.categories === "all") {
    categories = CATEGORIES.map((c) => c.name);
  } else if (opts.categories && opts.categories.length > 0) {
    categories = opts.categories;
  } else {
    categories = CATEGORIES.filter((c) => c.risk !== "medium").map(
      (c) => c.name
    );
  }

  if (activePids.length > 0) {
    categories = categories.filter((c) => c !== "temp");
  }

  const prefix = dryRun ? "Dry run — cleaning" : "Cleaning";
  header(`${prefix} data older than ${days} day(s)`);
  blank();

  const targets = await scanAll();
  const toClean = targets.filter((t) => categories.includes(t.category));

  if (toClean.every((t) => t.size === 0)) {
    info("Nothing to clean!");
    blank();
    return;
  }

  const rows: [string, string][] = [];
  let totalEstimate = 0;

  for (const target of toClean) {
    if (target.size === 0) continue;
    const cat = getCategory(target.category);
    if (!cat) continue;

    rows.push([
      chalk.bold(cat.label),
      `${formatBytes(target.size)}  ${chalk.dim(`${target.files} files`)}  ${formatRisk(cat.risk)}`,
    ]);
    totalEstimate += target.size;
  }

  table(rows);
  blank();
  hint(`  Estimated space to free: ${formatBytes(totalEstimate)}`);
  blank();

  if (!force && !dryRun) {
    const proceed = await confirm({
      message: "Proceed with cleanup?",
      default: true,
    });

    if (!proceed) {
      blank();
      info("Cancelled.");
      blank();
      return;
    }
    blank();
  }

  let totalFreed = 0;
  let totalFiles = 0;

  for (const category of categories) {
    const cat = getCategory(category);
    if (!cat) continue;

    const result: SizeResult = await cleanCategory(category, days, dryRun);

    if (result.bytes > 0) {
      const tag = dryRun ? `${chalk.dim("[dry run]")} ` : "";
      success(
        `${tag}${cat.label}: freed ${formatBytes(result.bytes)} (${result.files} files)`
      );
      totalFreed += result.bytes;
      totalFiles += result.files;
    }
  }

  blank();
  if (totalFreed > 0) {
    const verb = dryRun ? "Would free" : "Freed";
    header(`${verb} ${formatBytes(totalFreed)} (${totalFiles.toLocaleString()} files)`);
  } else {
    info("Nothing was old enough to clean.");
    hint(`Try a shorter retention: claude-clean clean --days 1`);
  }
  blank();
}
