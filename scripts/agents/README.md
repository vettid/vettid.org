# Agent work folders and wt-clean

Review clones, scratch folders and worktrees pile up: on 2026-12-06 billie
held 531 of them, 343 GB, from a month of blind pairs. This is how agents lay
them out and how they are removed.

## Where folders go

- Every review clone, scratch folder and worktree goes directly under the
  machine's work root (billie: `~/VettID/wt`), one folder per use:
  `<handle>-<role>`, for example `r482-opus`, `r482-opus-scratch`,
  `a447-fable`, `s37-deploy`.
- A review clone's name ends `-opus` or `-fable`, or its `.wt-owner` says
  `kind=review`. Its uncommitted changes (probe tests, mutants) are never
  kept.
- Optionally write `.wt-owner` in the folder, `key=value` lines:
  `kind=review|work`, `pr=owner/repo#N`, `by=<agent>`, `for=<what>`. Give
  `pr=` for a branch whose head is not yet in a PR.
- Put `.wt-keep` in a folder to keep it until you remove that file.
- Build output (cargo `target/`, Gradle caches) goes inside the folder or
  under `~/.cache`, never on the `/tmp` tmpfs.

## When they go

- **By hand, at once:** when the review verdict is posted or the PR merges,
  the agent that made the folder removes it in the same session
  (`git worktree remove` for a worktree).
- **wt-clean, daily at 05:00:** removes what was missed. It removes an entry
  only when nothing runs in it, nothing in it changed for 24 h, every commit
  is on GitHub, and its PR is merged or closed (or, with no PR, it is on the
  default branch or idle for 7 days). Everything else is kept with a reason;
  see the head of `wt-clean` for the full rules.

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
