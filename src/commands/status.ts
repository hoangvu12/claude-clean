import chalk from "chalk";
import { scanAll } from "../lib/scanner.ts";
import { getCategory } from "../lib/categories.ts";
import { dirSize } from "../lib/fs.ts";
import { CLAUDE_DIR } from "../lib/paths.ts";
import {
  blank,
  header,
  line,
  formatBytes,
  formatRisk,
  hint,
  table,
} from "../lib/ui.ts";

export async function status(): Promise<void> {
  blank();
  header("Claude Code Data Usage");
  blank();

  const totalSize = await dirSize(CLAUDE_DIR);
  line(`  ${chalk.dim("Location:")}  ${chalk.cyan(CLAUDE_DIR)}`);
  line(`  ${chalk.dim("Total:")}     ${formatBytes(totalSize.bytes)} ${chalk.dim(`(${totalSize.files.toLocaleString()} files)`)}`);
  blank();

  header("Breakdown by category");
  blank();

  const targets = await scanAll();

  const rows: [string, string][] = [];
  for (const target of targets) {
    const cat = getCategory(target.category);
    if (!cat) continue;

    rows.push([
      chalk.bold(cat.label),
      `${formatBytes(target.size)}  ${chalk.dim(`${target.files.toLocaleString()} files`)}  ${formatRisk(cat.risk)}`,
    ]);
  }

  table(rows);
  blank();

  const cleanable = targets
    .filter((t) => {
      const cat = getCategory(t.category);
      return cat && cat.risk !== "medium";
    })
    .reduce((sum, t) => sum + t.size, 0);

  hint(
    `Safe to clean: ~${formatBytes(cleanable)}  ${chalk.dim("(run")} claude-clean clean ${chalk.dim("to free space)")}`
  );
  blank();
}
