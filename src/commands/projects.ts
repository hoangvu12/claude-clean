import chalk from "chalk";
import { checkbox, confirm } from "@inquirer/prompts";
import { scanProjects } from "../lib/scanner.ts";
import { cleanProject } from "../lib/cleaner.ts";
import {
  blank,
  header,
  success,
  info,
  warning,
  hint,
  formatBytes,
  formatAge,
  table,
} from "../lib/ui.ts";

export async function projects(opts?: { orphans?: boolean }): Promise<void> {
  blank();
  header("Projects");
  blank();

  const allProjects = await scanProjects();

  if (allProjects.length === 0) {
    info("No project data found.");
    blank();
    return;
  }

  // Show orphaned projects if requested
  if (opts?.orphans) {
    const orphaned = allProjects.filter((p) => !p.exists);

    if (orphaned.length === 0) {
      info("No orphaned projects found.");
      blank();
      return;
    }

    warning(`Found ${orphaned.length} orphaned project(s):`);
    blank();

    const rows: [string, string][] = orphaned.map((p) => [
      chalk.yellow(p.name),
      `${formatBytes(p.size)}  ${chalk.dim(`${p.files} files`)}  ${formatAge(p.lastModified)}`,
    ]);
    table(rows);
    blank();

    const toRemove = await checkbox({
      message: "Select projects to clean",
      choices: orphaned.map((p) => ({
        name: `${p.name}  ${formatBytes(p.size)}`,
        value: p.encodedName,
      })),
    });

    if (toRemove.length === 0) {
      info("Nothing selected.");
      blank();
      return;
    }

    const ok = await confirm({
      message: `Remove data for ${toRemove.length} project(s)? (memory is preserved)`,
      default: true,
    });

    if (!ok) {
      info("Cancelled.");
      blank();
      return;
    }

    blank();
    let totalFreed = 0;
    for (const encoded of toRemove) {
      const result = await cleanProject(encoded, false);
      const proj = orphaned.find((p) => p.encodedName === encoded);
      success(
        `${proj?.name ?? encoded}: freed ${formatBytes(result.bytes)}`
      );
      totalFreed += result.bytes;
    }

    blank();
    header(`Freed ${formatBytes(totalFreed)}`);
    blank();
    return;
  }

  // Default: list all projects sorted by size
  const rows: [string, string][] = allProjects.map((p) => {
    const status = p.exists
      ? chalk.green("exists")
      : chalk.red("orphaned");
    return [
      p.exists ? p.name : chalk.dim(p.name),
      `${formatBytes(p.size)}  ${chalk.dim(`${p.files} files`)}  ${formatAge(p.lastModified)}  ${status}`,
    ];
  });

  table(rows);
  blank();

  const orphanCount = allProjects.filter((p) => !p.exists).length;
  const orphanSize = allProjects
    .filter((p) => !p.exists)
    .reduce((sum, p) => sum + p.size, 0);

  if (orphanCount > 0) {
    hint(
      `${orphanCount} orphaned project(s) using ${formatBytes(orphanSize)} — run ${chalk.cyan("claude-clean projects --orphans")} to clean`
    );
    blank();
  }
}
