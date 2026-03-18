import chalk from "chalk";

// Icons
export const icon = {
  success: chalk.green("✓"),
  error: chalk.red("✗"),
  warning: chalk.yellow("⚠"),
  info: chalk.blue("ℹ"),
  arrow: chalk.dim("→"),
  bullet: chalk.dim("•"),
  active: chalk.green("●"),
  inactive: chalk.dim("○"),
  trash: chalk.red("🗑"),
} as const;

// Formatters
export const blank = () => console.log();
export const header = (text: string) => console.log(`  ${chalk.bold(text)}`);
export const success = (text: string) =>
  console.log(`  ${icon.success} ${text}`);
export const error = (text: string) => console.log(`  ${icon.error} ${text}`);
export const warning = (text: string) =>
  console.log(`  ${icon.warning} ${text}`);
export const info = (text: string) => console.log(`  ${icon.info} ${text}`);
export const hint = (text: string) => console.log(`  ${chalk.dim(text)}`);
export const line = (text: string) => console.log(`  ${text}`);

export function formatBytes(bytes: number): string {
  if (bytes === 0) return chalk.dim("0 B");
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  const formatted = value < 10 ? value.toFixed(1) : Math.round(value).toString();
  const str = `${formatted} ${units[i]}`;

  if (i >= 3) return chalk.red.bold(str); // GB+
  if (i >= 2 && value >= 100) return chalk.yellow(str); // 100+ MB
  if (i >= 2) return chalk.cyan(str); // MB
  return chalk.dim(str);
}

export function formatRisk(risk: "none" | "low" | "medium"): string {
  switch (risk) {
    case "none":
      return chalk.green("safe");
    case "low":
      return chalk.yellow("low risk");
    case "medium":
      return chalk.red("medium risk");
  }
}

export function formatAge(date: Date): string {
  const days = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (days === 0) return chalk.green("today");
  if (days === 1) return chalk.green("yesterday");
  if (days < 7) return chalk.cyan(`${days}d ago`);
  if (days < 30) return chalk.yellow(`${Math.floor(days / 7)}w ago`);
  return chalk.red(`${Math.floor(days / 30)}mo ago`);
}

export function table(rows: [string, string][], indent = 4): void {
  const maxLabel = Math.max(...rows.map(([label]) => stripAnsi(label).length));
  for (const [label, value] of rows) {
    const pad = " ".repeat(maxLabel - stripAnsi(label).length);
    console.log(`${" ".repeat(indent)}${label}${pad}  ${value}`);
  }
}

function stripAnsi(str: string): string {
  return str.replace(
    /[\u001B\u009B][[\]()#;?]*(?:(?:[a-zA-Z\d]*(?:;[a-zA-Z\d]*)*)?\u0007|(?:\d{1,4}(?:;\d{0,4})*)?[\dA-PRZcf-nq-uy=><~])/g,
    ""
  );
}
