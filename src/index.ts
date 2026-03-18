#!/usr/bin/env node

import chalk from "chalk";
import { select } from "@inquirer/prompts";
import { status } from "./commands/status.ts";
import { clean } from "./commands/clean.ts";
import { projects } from "./commands/projects.ts";
import type { Category } from "./types.ts";
import { CATEGORIES } from "./lib/categories.ts";
import { blank, hint } from "./lib/ui.ts";

const HELP = `
  ${chalk.bold("claude-clean")} — Clean up Claude Code data and reclaim disk space

  ${chalk.dim("Usage:")}
    claude-clean                      Interactive mode
    claude-clean status               Show disk usage breakdown
    claude-clean clean                Clean safe categories (>${chalk.cyan("7")} days old)
    claude-clean clean --all          Clean all categories including sessions
    claude-clean clean --days <n>     Clean data older than n days
    claude-clean clean --dry-run      Preview what would be deleted
    claude-clean clean -c <list>      Clean specific categories (comma-separated)
    claude-clean clean --force        Skip confirmation prompt
    claude-clean projects             List projects by size
    claude-clean projects --orphans   Find and clean orphaned projects
    claude-clean help                 Show this help

  ${chalk.dim("Categories:")}
    ${CATEGORIES.map((c) => `${chalk.cyan(c.name.padEnd(18))} ${c.description}`).join("\n    ")}

  ${chalk.dim("Examples:")}
    claude-clean clean -c debug,telemetry      Only clean debug logs and telemetry
    claude-clean clean --days 1 --dry-run      Preview cleaning everything from yesterday
    claude-clean clean --all --days 0           Nuclear: remove all cleanable data
`;

async function interactiveMode(): Promise<void> {
  blank();

  const choice = await select({
    message: "What would you like to do?",
    choices: [
      {
        name: "Show disk usage",
        value: "status",
        description: "See how much space Claude Code is using",
      },
      {
        name: "Quick clean (safe categories, >7 days)",
        value: "quick-clean",
        description: "Clean debug logs, telemetry, temp files, etc.",
      },
      {
        name: "Deep clean (all categories, >7 days)",
        value: "deep-clean",
        description: "Also clean old session transcripts",
      },
      {
        name: "Clean specific categories",
        value: "pick-categories",
        description: "Choose exactly what to clean",
      },
      {
        name: "Manage projects",
        value: "projects",
        description: "View projects and find orphaned data",
      },
      {
        name: "Find orphaned projects",
        value: "orphans",
        description: "Clean data for projects that no longer exist",
      },
    ],
  });

  switch (choice) {
    case "status":
      await status();
      break;
    case "quick-clean":
      await clean({ days: 7 });
      break;
    case "deep-clean":
      await clean({ days: 7, categories: "all" });
      break;
    case "pick-categories":
      await pickAndClean();
      break;
    case "projects":
      await projects();
      break;
    case "orphans":
      await projects({ orphans: true });
      break;
  }
}

async function pickAndClean(): Promise<void> {
  const { checkbox } = await import("@inquirer/prompts");

  const selected = await checkbox({
    message: "Select categories to clean",
    choices: CATEGORIES.map((c) => ({
      name: `${c.label}  ${chalk.dim(c.description)}`,
      value: c.name,
      checked: c.risk === "none",
    })),
  });

  if (selected.length === 0) {
    hint("  Nothing selected.");
    blank();
    return;
  }

  await clean({ categories: selected as Category[], days: 7 });
}

function parseArgs(
  args: string[]
): Partial<{
  days: number;
  categories: Category[] | "all";
  dryRun: boolean;
  force: boolean;
  orphans: boolean;
}> {
  const result: ReturnType<typeof parseArgs> = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case "--days":
      case "-d":
        result.days = parseInt(args[++i] ?? "7", 10);
        break;
      case "--all":
      case "-a":
        result.categories = "all";
        break;
      case "--dry-run":
      case "-n":
        result.dryRun = true;
        break;
      case "--force":
      case "-f":
        result.force = true;
        break;
      case "--orphans":
        result.orphans = true;
        break;
      case "-c":
      case "--categories": {
        const val = args[++i] ?? "";
        result.categories = val.split(",").filter(Boolean) as Category[];
        break;
      }
    }
  }

  return result;
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);

  try {
    switch (command) {
      case "status":
      case "s":
        await status();
        break;

      case "clean":
      case "c": {
        const opts = parseArgs(args);
        await clean(opts);
        break;
      }

      case "projects":
      case "p": {
        const opts = parseArgs(args);
        await projects({ orphans: opts.orphans });
        break;
      }

      case "help":
      case "--help":
      case "-h":
        console.log(HELP);
        break;

      case undefined:
        await interactiveMode();
        break;

      default:
        console.error(chalk.red(`\n  Unknown command: "${command}"`));
        console.log(HELP);
        process.exit(1);
    }
  } catch (err) {
    if (
      err instanceof Error &&
      err.message.includes("User force closed")
    ) {
      blank();
      process.exit(0);
    }
    throw err;
  }
}

main();
