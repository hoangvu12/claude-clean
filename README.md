# claude-clean

Claude Code never cleans up after itself. Sessions pile up, debug logs grow forever, tool results cache hundreds of megabytes, and there's no built-in way to deal with it.

This tool scans your `~/.claude` directory, shows you what's eating space, and lets you clean it safely.

## Install

```bash
npm install -g @hoangvu12/claude-clean
```

## Quick Start

```bash
# See what's using space
claude-clean status

# Clean safe stuff older than 7 days
claude-clean clean

# Preview first without deleting anything
claude-clean clean --dry-run

# Or just run it for an interactive menu
claude-clean
```

## What it looks like

```
  Claude Code Data Usage

    Location:  ~/.claude
    Total:     6.5 GB (16,703 files)

  Breakdown by category

    Session transcripts  3.4 GB  3,103 files  medium risk
    Tool result caches   2.3 GB  2,126 files  safe
    Debug logs           616 MB  260 files    safe
    Temp files           433 MB  725 files    low risk
    File history         86 MB   6,368 files  low risk
    Failed telemetry     52 MB   19 files     safe
    Paste cache          3.0 MB  221 files    safe
    Shell snapshots      2.0 MB  930 files    safe

  Safe to clean: ~3.5 GB  (run claude-clean clean to free space)
```

## Commands

| Command | What it does |
|---|---|
| `claude-clean` | Opens an interactive picker |
| `claude-clean status` | Show disk usage breakdown |
| `claude-clean clean` | Clean safe categories (>7 days old) |
| `claude-clean clean --all` | Also clean old session transcripts |
| `claude-clean clean --days <n>` | Custom age cutoff |
| `claude-clean clean --dry-run` | Preview what would be deleted |
| `claude-clean clean -c debug,telemetry` | Target specific categories |
| `claude-clean projects` | List all projects by size |
| `claude-clean projects --orphans` | Find and remove orphaned project data |

## What gets cleaned

| Category | Risk | What it is |
|---|---|---|
| Debug logs | Safe | Session debug dumps — never reused |
| Failed telemetry | Safe | Events that failed to send — dead weight |
| Tool result caches | Safe | Cached file reads and command outputs |
| Paste cache | Safe | Old clipboard content |
| Shell snapshots | Safe | Shell environment state dumps |
| File history | Low | Undo snapshots — only useful during a session |
| Temp files | Low | Task outputs, inspect cache, package cache |
| Session transcripts | Medium | Conversation logs — needed for `--resume` |

By default, `claude-clean clean` only touches safe and low-risk categories. Pass `--all` to include session transcripts.

## What it never touches

Your config is always safe:

- `.credentials.json` — auth tokens
- `settings.json` / `settings.local.json` — your config
- `CLAUDE.md` — your global instructions
- `memory/` directories — your saved memories
- Active sessions — detected and skipped automatically

## Orphaned projects

When you delete a project folder from disk, Claude Code keeps its session data around forever. The `projects --orphans` command finds these and lets you clean them up:

```bash
claude-clean projects --orphans
# Shows orphaned projects with sizes, lets you pick which to remove
```

## How it works

Everything lives in `~/.claude/`. Claude Code uses flat files — JSONL for conversations, JSON for config, TXT for debug logs. No database.

The tool scans these directories, groups them by category, and deletes entries older than your cutoff (default 7 days). It checks for running Claude sessions before touching temp files, and always preserves memory directories.

## Works with

- Any OS — Windows, macOS, Linux
- Any setup — terminal, VS Code, Cursor, or any IDE running Claude Code

## License

MIT
