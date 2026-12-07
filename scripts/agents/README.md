# Agent work folders and wt-clean

Review clones, scratch folders and worktrees pile up: on 2026-12-06 billie
held 531 of them, 343 GB, from a month of blind pairs. This is how agents lay
them out and how they are removed.

## Where folders go

- Every review clone, scratch folder and worktree goes directly under the
  machine's work root (billie: `~/VettID/wt`), one folder per use:
  `<handle>-<role>`, for example `r482-opus`, `r482-opus-scratch`,
  `a447-fable`, `s37-deploy-work`.
- **One work root per machine, holding only work folders:** billie
  `~/VettID/wt`, cal `~/Projects/wt`, josie `~/Projects/wt`, tyler
  `C:\Users\windo\VettID\wt`. Main checkouts live elsewhere; one found
  in a root is kept, with a warning.
- **Only work folders are ever removed:** a linked worktree, a folder named
  `<handle>-<role>` with the role `opus`, `fable`, `scratch` or `work`, or
  a folder holding `.wt-owner`. Anything else under the root, a main
  checkout or a loose file (a brief, a pid file) included, is kept as "not
  a work folder". Name a worktree of your own `<handle>-work`, for example
  `23527-work`.
- A review clone's name ends `-opus` or `-fable`, or its `.wt-owner` says
  `kind=review`. Its uncommitted changes (probe tests, mutants) are never
  kept.
- Optionally write `.wt-owner` in the folder, `key=value` lines:
  `kind=review|work`, `pr=owner/repo#N`, `by=<agent>`, `for=<what>`. Give
  `pr=` for a branch whose head is not yet in a PR.
- Never use a folder under the root as `git clone --reference` for a clone
  outside it: wt-clean sees only borrowers inside its roots.
- Put `.wt-keep` in a folder to keep it until you remove that file.
- Build output (cargo `target/`, Gradle caches) goes inside the folder or
  under `~/.cache`, never on the `/tmp` tmpfs.

## When they go

- **By hand, at once:** when the review verdict is posted or the PR merges,
  the agent that made the folder removes it in the same session
  (`git worktree remove` for a worktree).
- **wt-clean, daily at 05:00:** removes what was missed. It removes an entry
  only when nothing runs in it, nothing in it changed for 24 h, no commit
  would be lost (stash, branches, tags and every worktree's HEAD are checked
  against GitHub, also in checkouts nested in scratch folders), a work
  clone holds no uncommitted change or gitignored work file (`local/`,
  `.env*`, keys), and its PR is merged or closed (or, with no PR, it is on
  the default branch or idle for 7 days). Everything else is kept with a
  reason; see the head of `wt-clean` for the full rules.
- A worktree under the root whose main checkout is elsewhere (for example
  `~/VettID/vettid-android`) is removed with `git worktree remove`, and its
  branch is deleted from that main checkout once the branch tip is on
  GitHub (never `main` or `master`).
- A root must hold a `.wt-root` file (the installer writes it), must not
  be inside a git checkout, and must not hold `CLAUDE.md`, `CLAUDE-*.md`,
  `.mcp.json` or `.claude` (an agent's working area): so a wrong ROOTS line
  cannot reach your main checkouts.
- "not found on GitHub (HTTP 404)" means GitHub does not know the
  repository under that account (renamed, private to another account, or
  a wrong remote): check it by hand.

`wt-clean` alone lists what it would do; `wt-clean --apply` does it. The last
applied run's summary is in `~/.local/state/wt-clean/last` and every run is
appended to `.../log`. "need a look" counts entries it cannot decide (a
commit not on GitHub, GitHub not answering, a checkout without a GitHub
remote): check those by hand.

## Install

```
scripts/agents/install-wt-clean ~/VettID/wt
```

on each machine, with that machine's work roots (colon-separated). Linux and
WSL get a systemd user timer, macOS a launchd agent. It ends with a dry run.

On Windows (Git Bash) there is no timer: run `wt-clean` by hand, and
`wt-clean --apply` once its list looks right. It lists native processes
through PowerShell (`Get-CimInstance Win32_Process`), their programs and
command lines but not their working folders; if PowerShell cannot list
them, nothing is removed. A native process holding a folder only as its
working folder is not in that list, so just before removing a folder
wt-clean asks Windows to rename it and back: Windows refuses while any
process has its working folder or a file open anywhere inside (measured on
tyler, #23569), and the folder is kept as "in use". A dry run cannot try
this, so on Windows it says "unless in use". Processes of other users and
elevated ones show no command line without elevation; the rename covers
them too.

Under WSL, worktrees whose gitdir is a `C:/` path cannot be checked by
Linux git and are kept: clean tyler from Git Bash.
