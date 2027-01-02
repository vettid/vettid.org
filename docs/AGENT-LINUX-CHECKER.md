---
title: AGENT-LINUX-CHECKER
status: draft design note, owed by AGENT-LINUX-RUNTIME §11.4 ("Who asks", "Set in the checker's design note") and §11.5; the checker oneshot's code gets its independent review (AGENT-PLAN §9 rule 6) from it, before the code. Built so far: the pass, its request and result files (C1, vettid/vettid-agent#136) and its questions to logind and polkitd (C2, #139, merged as 80ff9dd) and the run helper's hidden-path check (C3, #141, merged as e1041cf; its install half is not built); the held-groups scan (C6, #148, #156; the helper's own, C6b, #159), the scan of polkit's rules (C7b, #155, #157), the root-uid rule (#158) and the subset rule (C7c, #160). Built as installer functions that `install` does not call yet (Linux `install` is a stub): the units, path units and `tmpfiles.d` (C4, #146), the writing of `varlink.json` and the unit's Varlink hidden list (C5, #151; so today only `/run/dbus` and `/run/systemd/private` are hidden and no Varlink socket is judged) and the shared policy-check units (C7a, #154). Built since, as the policy-check oneshot's `admin.json` half (C7d onward, vettid/vettid-agent#229 and earlier): the policy part's D and M; the boot stamps (`boot_id`, `written_boottime`, `order_boottime`); the digests and the scan of `/etc/subgid` and `nsswitch.conf`; the group sources' digest; the package check's two rounds; the `.policy` files' yes-defaults; each allowed helper's digest and link steps; the rules verdict bound to D and M; and the rewrite of the policy part alone under the pairing's lock, with the record of the pass and the pending markers; and, since vettid/vettid-agent#230, a policy part that can be clear, with each condition tested, and the agent's own build recorded in it (§11.4 "When the policy part is clear"); and, since vettid/vettid-agent#231, an allowed helper that is absent recorded as `absent` (§11.4 "A helper that isn't there"; the run start's comparison is not built). Built: the exception for a kept authorization (AGENT-LINUX-RUNTIME §11.4, vettid/vettid-agent#234), and one question for each kind of subject (§3.2 step 3, #236). The snapd exception is withdrawn (AGENT-LINUX-RUNTIME 0.1.26). The checker can answer clear; the helper then makes its own scan (which may find `groups_differ`), and an answer still clear after it becomes `external:policycheck` (§3.2). On an installed machine no checker answers yet. `external:policycheck` is the helper's hold, a build hold, gone when the list in the runtime note §11.4 "Before `external:policycheck` is lifted" is done, not when that half alone lands. The member's service-manager subject is the checker's own: it asks it in each pass, through the hop (0.1.10; the runtime note §11.4 "C7h"; built, vettid/vettid-agent#228). The group sources' check is not wired yet: the run-start comparison of its digest comes with C7h, and `install`'s and the elevated `status`'s use of it with C7g1's second PR. One polkit question for each kind of subject (§3.2, 0.1.14) is built (vettid/vettid-agent#236) and measured (0.1.17, §4)
version: 0.1.20
date: 2027-01-02
owner: Al Liebl (Mesmer)
component: vettid-agent (the agent connector): the separate-account mode on Linux (AGENT-PLAN A5.6), the checker oneshot that asks polkitd and logind for the run helper
related:
  - AGENT-LINUX-RUNTIME.md (0.1.30) §2, §6, §7, §11.3, §11.4, §11.5
  - AGENT-PLAN.md (0.1.41) A5.6, §9
changelog:
  - 0.1.20: 2027-01-02, with vettid/vettid-agent#249: §3.1, §3.2 step 5
    and §3.5: a `req/` that the chain walk refuses or that can't be
    listed (`req_unopenable`); a pairing's `req/` that can't be emptied
    (the quarantine, `req_stuck:<id>` in that pairing's results, the
    wait); in a pairing's pass the request is removed or quarantined
    before its result is written; the elevated `status` names the
    refused level, the cause and the fix for that cause.
  - 0.1.19: 2027-01-02, with vettid/vettid-agent#245: §3.1 and §3.5, an
    entry of the policy check's `req/` that can be neither removed nor
    moved.
  - 0.1.18: 2027-01-02, beside AGENT-LINUX-RUNTIME 0.1.30: §3.6, the
    schedule of the helper's requests as built (vettid/vettid-agent#242):
    the minute between two requests also holds when the first request's
    time has restarted; a request that waits in `req/` counts for every
    pairing; the request is counted before it is written.
  - 0.1.17: 2027-01-01, erratum beside AGENT-LINUX-RUNTIME 0.1.28
    (measured; nothing new is built): §4: the pass with the
    service-manager subject, asking by kind, measured on Fedora 44 with
    two and five sessions, Fedora 45 and Ubuntu 26.04, in place of the
    figures calculated for the earlier pass; the pass and the wait. The
    status line: one question for each kind of subject is built.
  - 0.1.16: 2027-01-01, erratum beside AGENT-LINUX-RUNTIME 0.1.26: the
    status line: one question for each kind of subject is built
    (vettid/vettid-agent#236), and so is the kept authorization's
    exception (#234); the snapd exception is withdrawn. §3.2 step 3:
    the rules scan comes first, before the questions. §5 codes:
    `hop_subject` except a `Display` that can't be read, which is
    `logind`.
  - 0.1.15: 2027-01-01, erratum beside AGENT-LINUX-RUNTIME 0.1.25: the
    status line: an absent allowed helper is recorded (vettid/vettid-agent#231);
    the snapd exception is not built.
  - 0.1.14: 2026-12-31, erratum beside AGENT-LINUX-RUNTIME 0.1.24
    (design only; nothing new is built): §3.2 step 3: the pass may ask
    polkitd once for each kind of subject (the triple, read directly),
    where no rules file can reach the process, with the guard for
    temporary authorizations and gating actions, the keys read again
    after the last question as one more failure of `sameSessions`
    (`checker:logind_changed`), uncertain subjects asked themselves,
    and which scan is today's (after the questions) and which is
    proposed (before). Step 4 and §6: a policy change discards
    everything, an administrator too; a dropped try for the sessions
    leaves a later clear try not checked if it found one. §4: the times
    of that, measured with a test build on Fedora 44, Ubuntu 26.04 and
    AlmaLinux 10.3, and today's limit on Fedora with 5 sessions.
  - 0.1.13: 2026-12-31, erratum beside AGENT-LINUX-RUNTIME 0.1.23: the
    status line: a clear policy part and the agent's build are built, and so is the record of rule reach
    (vettid/vettid-agent#230); absent helpers and the snapd exception
    are not. §3.2: the policy part is no longer seeded with
    `external:policycheck`, and `policycheck:manager_unbuilt` is gone
    from the code, which 0.1.12 had as present. The new codes
    `policycheck:rules`, `policycheck:scan`, `policycheck:digests`,
    `policycheck:stamp` and `policycheck:build` and the conditions of a clear part are in the
    runtime note's §11.4 "When the policy part is clear".
  - 0.1.12: 2026-12-31, erratum beside AGENT-LINUX-RUNTIME 0.1.22: the
    status line lists the policy-check oneshot's `admin.json` half as
    built and what remains. §3.2: `external:policycheck` is seeded into
    every policy part by the build, so `admin.json` is only admin or
    not checked until the seed goes; `policycheck:manager_unbuilt`
    stays in the code until a card removes it; the service-manager
    subject's hop, its codes (with `hop_pid_count`) and its place in the
    pass are built (#228). §4: Arch is not measured.
  - 0.1.11: 2026-12-31, erratum beside AGENT-LINUX-RUNTIME 0.1.21: §2
    and §3.5: the policy check's one path unit `vettid-policycheck.path`
    is the template `vettid-policycheck-watch@.path` with one instance
    for each watched path; the elevated `status` names each
    `vettid-policycheck-watch@` instance, `vettid-policycheck-req.path`
    and `vettid-policycheck.timer` that is not active or not enabled,
    with the recovery, then `systemctl start
    vettid-policycheck.service`, and a failed lookup is said while the
    others still run. It does not look at `vettid-checker-<n>.path`:
    that check, which 0.1.9 and earlier said it made, is not built.
    §3.6: the timer repeats 24 hours of running time after each start
    of the service (its clock stops while the computer sleeps), with
    no `RandomizedDelaySec=`, and `install` starts it.
  - 0.1.10: 2026-12-31, erratum beside AGENT-LINUX-RUNTIME 0.1.20
    (design only; nothing new is built): §3.2: the checker's pass asks
    the member's service-manager subject too, through the hop, while
    `user@<uid>.service` is active, and its codes; the answer carries
    nothing more for it; `policycheck:manager_unbuilt` is gone. A state
    of the unit other than `active`, `inactive` and `failed` is "not
    checked"; its state and `MainPID` are read at the pass's start and
    after its last question; the confirmations are made in each round;
    the answer is written before the hop is cleaned up.
    §3.6: two cases of requests, not three. §4: the measured time of
    the service-manager subject, in two sessions and three, with the
    figure for a Fedora 44 desktop calculated, not measured. §7: what
    the checker's unit needs for the hop. §9: tests.
  - 0.1.9: 2026-12-29, erratum beside AGENT-LINUX-RUNTIME 0.1.17: §2:
    the policy-check path unit also watches `/etc/alternatives`, always
    (the runtime note's §2 and §11.4 "Linked action files"). §3.5: the
    elevated `status` also detects a failed `vettid-policycheck.path`.
  - 0.1.8: 2026-12-29, erratum beside AGENT-LINUX-RUNTIME 0.1.16: §2:
    `pending-<n>` is removed with its pairing, at its uninstall. The
    sudo code `sudo:own_name` and the pass's errors and limits are in
    the runtime note's §11.2 and §11.4. §2: a missing `last-pass`
    counts as a marker for every pairing, whatever the boot.
  - 0.1.7: 2026-12-29, erratum beside AGENT-LINUX-RUNTIME 0.1.15: §3.2:
    a new code `groups_source` for every refusal of the runtime note's
    §11.4 "Group sources", with the source and path in `detail`;
    `groups_db` keeps its old meaning only; §9: its tests and the
    differential test against glibc. Not wired yet: the run-start
    comparison of the group sources' digest comes with C7h, and
    `install`'s and the elevated `status`'s use of it with C7g1's second
    PR. The tests follow the runtime note's closed list of forms for
    the three `nsswitch.conf` lines. The units' `/run/systemd` is an
    empty read-only tmpfs with single binds, so the hidden check counts
    an absent path as hidden (§3.6, §8, §9). The helper copies the
    resolver's two files into a folder of its own before each run start
    (§8), so no restart is needed; `notify` is no longer bound; the
    hidden
    check's four fixed paths and `varlink.json` are described as built.
  - 0.1.6: 2026-12-29, erratum beside AGENT-LINUX-RUNTIME 0.1.14: §3.6
    every "not checked" policy part asks for a new run (except
    `policycheck:manager_unbuilt`), one schedule for all three cases
    (once a minute for five minutes, then once in ten), and when the
    first request's time starts again. The same version, a later round:
    the three conditions of that schedule, and that a request is made
    when the helper checks, not by a timer; the pending marker and the
    time of the last pass, kept in `/var/lib/vettid-policycheck`; the
    group sources, §3.2; the
    units are named `vettid-policycheck.*` (as the code names them,
    not `vettid-agent-polkitcheck.*`); the boot pass is started by a
    timer, so that nothing waits for it; the policy-check unit does not
    always exit 0 (systemd's kill at 720 seconds); what
    `external:policycheck` and `policycheck:manager_unbuilt` are; tests
    in §9. A further round: `passwd:` and nscd in the group sources;
    the pass's record, which makes a pass that dies before its first
    write count as a marker; which records `install` and `status` lift;
    the ten minutes; `detail` for `groups_db`; `install` starts one
    pass. The last round: a new pass keeps the trace of one that died,
    what happens when nothing can be written, and the digest of the
    group sources.
  - 0.1.5: 2026-12-29, erratum beside AGENT-LINUX-RUNTIME 0.1.13: §3.2
    step 3, its codes and `detail`: `checker:rule_reaches_process`, from
    the rules scan's own result, for every process subject.
  - 0.1.4: 2026-12-28, erratum beside AGENT-LINUX-RUNTIME 0.1.12: §3.6
    no longer names `dpkg --verify` or `rpm -V`; the pass
    reads the package records as RUNTIME §11.4 says.
  - 0.1.3: 2026-12-19, erratum beside AGENT-LINUX-RUNTIME 0.1.10: the
    `groups_unchecked` hold is lifted (C6, vettid/vettid-agent#148); the
    scan decides a clear between the readings, with the subset rule
    (C7c, #160); a clear result names the user manager (C6b, #159); the
    result's optional `detail` and manager pair, and the scan's codes,
    are in §3.2; the status line and §6 no longer describe the hold as
    current; stale line numbers are dropped.
  - 0.1.2: 2026-12-19, erratum (as vettid/vettid-agent#141 built it, merged
    as e1041cf, part C3; AGENT-LINUX-RUNTIME 0.1.9 beside it). §8: the
    identity check as built (`lstat`, never followed; a failed `lstat` is
    a doubt; the hidden list from `varlink.json`; the walk's bounds; a
    lost watcher refuses runs and ends the running ones); `GetInfo` has
    one absolute deadline for the connection and the reply, and a frame
    over 64 KiB is refused (checked before a terminated reply is
    accepted; a reply with no terminator is cut at the bound); a socket
    kept is asked once per identity; the judging's 8 s budget
    (`hidden:budget`); **the helper exits once its connection has closed
    even if a slot is not clean, and exits 1 when a run it ended at once
    can't be shown to have ended**, with the two cases of that, and the
    unkillable mark that makes the other slot's run unclean too; the
    kill fallback goes through a pidfd, as `Terminate` does; the
    refusals at a start, at the last check and for a running run; the
    connector's side; `varlink.json` as built (a valid example and every
    rule), and `JudgeVarlink` gives an error and no list for a walk that
    isn't whole. §4: a stale line number. §9: tests. Status: the
    helper's side of C3 is built; **install's writing of `varlink.json`
    and of the unit's Varlink hidden list is not, so today no Varlink
    socket is hidden or judged**.
  - 0.1.1: 2026-12-18, erratum (as vettid/vettid-agent#139 built it, merged
    as 80ff9dd; AGENT-LINUX-RUNTIME 0.1.8 beside it). §3.2, §4: the pass's
    budget is 20 seconds and the helper's wait 22 (were 4 and 5): §4's
    own 2-second test failed on Fedora 44, and the owner chose 20 and 22
    (GC #30363, replacing 12 and 14, GC #30352); the measurements are in
    §4, Arch is not measured; the derived figures (25 s, 2 s, 1 s, 37 s)
    are listed, and the wait is not a guarantee. §3.2: the checker's
    codes as built; `budget` apart from `changed`; **the checker never
    answers clear yet** (`pass_linux.go:264`, and the helper's
    `external_checker_linux.go:107-114`), so the "clear result" texts
    (§6, §9) are what it will give once the holds lift. §5.2, §6:
    polkitd's identity read in three states (`pass_linux.go:215-249`,
    `ask.go:242-280`). §6: the waiting child must be in the checker's own
    cgroup when ready and again after the questions, else that child's
    answers are discarded (`checker:nosession`; `host_linux.go:342-355,
    381`, `ask.go:605-614`), because a member can move it into its user
    manager's cgroup; two checks at the ends, not confinement. §9: the
    wait test's 5 s is 22 s. Status: C1 and C2 are built.
  - 0.1.0: 2026-12-18, first draft (card GC #15760; the lead's yes for
    this note, GC #29873; §5.2's 2-second fallback is the owner's a, GC
    #29889). Measured on Ubuntu 24.04 (polkit 124, systemd
    255) and 26.04 (polkit 127, systemd 259).
---

# The checker oneshot on Linux (design note)

## 1. What this note is for

AGENT-LINUX-RUNTIME (since 0.1.6) moves every question to polkitd and logind out
of the run helper and into a **checker oneshot**, a unit of its own with
the system bus (§11.4, "Who asks", the lead's option c, GC #29458). At
each run start and each proxy opening the helper requests a check and
**waits for the result made for that request** (§4 gives the time), then
refuses as "not checked" (the owner's decision, GC #29775). The runtime
note fixes those principles and leaves the rest to this note:

| Owed (§11.4 "Set in the checker's design note", §11.5) | Here |
|---|---|
| the checker's unit names and files | §2 |
| its folder, and its creation after a boot | §2 |
| the request mechanism and its id, for the policy-check oneshot's requests too, and that no runner can write or pre-create one | §3 |
| how often requests are served | §3.5, §3.6 |
| the figure of the wait | §4 |
| polkitd's load signal, or a fail-closed fallback that doesn't refuse every run | §5 |
| logind's call, and "none" | §6 |
| what the checker's unit needs (the bus, the narrowest sandbox, the host's whole `/proc`) | §7 |
| what the helper's unit needs for the request | §7 |

§8 is the helper unit's Varlink rule, measured, since the same code PR
changes that unit. §9 lists the tests. Everything here is chosen (not in
the spec) unless it cites the runtime note.

The measurements cited are from two machines: Ubuntu 24.04 (polkit 124,
systemd 255) and Ubuntu 26.04 (polkit 127, systemd 259). The code PR
(vettid-agent#139) measured the pass's timing on five of the six
desktops of the runtime note's §13 (§4, as built); its root tests ran on
Ubuntu 24.04 and 26.04 (and in CI on 26.04, where the seat-session
test is skipped), and Debian 12's pid-subject
path passed. Nothing was run on Arch. Every
measured behavior that this design relies on has a test there (§9), so
a polkit or systemd release that changes it fails a test rather than a
member.

**Clocks.** Every duration here is measured on `CLOCK_BOOTTIME`
(the helper's own wait too, so a suspend counts), never on the wall clock,
so a clock step changes no decision (runtime note §11.4: "no clock to
read"). The one exception is §3.2 step 6's cleanup of `tmp/`, which
goes by a file's `ctime`: a forward step of a minute or more can remove
a request a helper is still writing, which costs that run one "not
checked", and is safe.

## 2. Names, files and the folders

All per pairing, except the shared policy-check folder, since the
runtime note's §2 table says the checker's units and files go with that
pairing's uninstall. They use a prefix of their own, so no pairing's
name can make one (`vettid-agent-x-checker` is pairing `x-checker`'s):

| What | Name or path | Owner, mode |
|---|---|---|
| Folders, made at boot | `/etc/tmpfiles.d/vettid-checker-<n>.conf`: `d` lines for `/run/vettid-checker/<n>` and its `tmp`, `req`, `res`, `state`, `state/quarantine` | root, 0700, every level |
| Request watch | `vettid-checker-<n>.path`: `DirectoryNotEmpty=/run/vettid-checker/<n>/req`, no `MakeDirectory=` | in `/etc/systemd/system/`; `WantedBy=paths.target`, `After=systemd-tmpfiles-setup.service` |
| The checker | `vettid-checker-<n>.service` (`Type=oneshot`, no `RemainAfterExit=`) | in `/etc/systemd/system/` |
| A request | `/run/vettid-checker/<n>/req/<id>` | root, 0600 |
| A result | `/run/vettid-checker/<n>/res/<id>` | root, 0600 |
| The checker's own records | `/run/vettid-checker/<n>/state/` (§5) | root, 0600 |
| Policy-check requests (shared by the pairings) | `/etc/tmpfiles.d/vettid-policycheck.conf` (`/run/vettid-policycheck/{tmp,req,quarantine}`, and (0.1.6) a `d` line for `/var/lib/vettid-policycheck`, root, 0700), and `vettid-policycheck-req.path` (`DirectoryNotEmpty=` on `req`, `Unit=vettid-policycheck.service`) | root, 0700 folders, 0600 files; the first `install` adds them, the last uninstall removes them |
| The pending marker (0.1.6; chosen; one file per pairing) | `/var/lib/vettid-policycheck/pending-<n>`: set by the policy-check pass for every pairing a run will write, before the run's first write and before the wait for its lock, and again after the lock is taken, removed only after the last comparison of what the pass read found no change (0.1.21; the runtime note's §11.4 "Limits of the pass"), not when the write succeeds (also by `install` and the elevated `status` after theirs, which lift a record without an end only for a part written in the current boot, when the record is from another boot or older than the part; a pass that is still running sets its own marker again when it has a result); a pass that finds a record without an end sets the marker for every pairing it lists, before it writes its own start; only "doesn't exist" means no marker (runtime note §11.4, "What an old clear stands for"). It is outside the pairing's lock, and on disk so that a reboot keeps it | root, 0600, in `/var/lib/vettid-policycheck/` (root, 0700, made by a `d` line of `vettid-policycheck.conf`, and in the pass's `ReadWritePaths=`); read with §3.3's chain walk and checks; removed with the pairing, at its uninstall (0.1.8) |
| The record of the pass (0.1.6; chosen) | `/var/lib/vettid-policycheck/last-pass`: the boot ID, and the start and the end in `CLOCK_BOOTTIME`; written at the start (no end) and at the end, through a temporary file, `fsync` and `rename`, with the folder synced (if the start can't be written the pass removes the file, and a missing record counts as a marker for every pairing, whatever the boot; no part lifts it, only a pass: 0.1.8). The helper reads a record with no end that is from another boot or older than 720 seconds as a pending marker for every pairing; another boot or a future end counts as long ago for the ten minutes | root, 0600, in the folder above; removed with the last pairing |

**Creation after a boot.** `/run` is a fresh tmpfs at each boot, and
`systemd-tmpfiles-setup.service` makes the folders from those `d` lines
before the path units start; `install` runs `systemd-tmpfiles --create`
on its own file once. The parent `/run/vettid-checker` is in a shared
`/etc/tmpfiles.d/vettid-checker.conf`, added by the first `install` and
removed by the last uninstall, so the pairings' files don't repeat it. `/run` is root's and 0755, so no runner or member
can make a folder there first. A `d` line fixes an existing folder's
owner and mode, and the helper and the checker check the folder chain
before every use (§3.3).

**No `MakeDirectory=` anywhere.** On a path unit, `MakeDirectory=` makes
every watched path that is missing, not only the one meant. The shared
policy-check path unit watches polkit's own folders and files with
`PathChanged=`, so `MakeDirectory=` there would make missing ones (a
`/run/polkit-1/rules.d`, a folder named `polkitd.conf`), root's and
0700, changing what polkitd reads. That is why the policy-check requests
have a path unit of their own rather than an entry in the policy
check's watches. (0.1.9) Those also watch `/etc/alternatives`, always,
with `PathChanged=`; (0.1.11) each watched path has its own instance of
`vettid-policycheck-watch@.path` (`PathChanged=%f`), and the same
warning holds for the template (runtime note §2).

## 3. The request and its result

### 3.1 The request

At a run start, or at a `check` (a proxy opening, runtime note §7), the
helper:

1. makes the id: 16 bytes from `getrandom`, as 32 lowercase hexadecimal
   digits;
2. writes `tmp/req-<id>`, created with `O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC`,
   0600, holding one JSON object `{"v":1,"id":"<id>"}`, then `rename`s it
   to `req/<id>`. A pass never sees a request half written;
3. waits for `res/<id>` (§3.3), at most the bound of §4.

The path unit starts the service. The helper never calls `StartUnit`,
and never uses the bus (runtime note §11.4).

**The member and the boot are the checker's, not the request's.** The
request carries only its id. The checker reads the member's uid from
`/etc/vettid-agent/<n>/service.json`, with the runtime note's §2 folder
checks, and the boot id from `/proc/sys/kernel/random/boot_id`, and
writes both in the result. The helper compares them with its own.

**No runner can write or pre-create a request.** Every folder is root's
and 0700, and a runner has no capabilities after its `setuid` (runtime
note §6). Runs share the helper's mount namespace (§6), so it is these
permissions, not a hidden path, that keep a run out; §9 tests it. The
helper's descriptors for the folders and for its `inotify` watch are
`O_CLOEXEC`, so none reaches a run.

**What the checker accepts in `req/`.**
- An entry whose name matches `^[0-9a-f]{32}$`.
- It is opened with `openat(req, name, O_RDONLY|O_NOFOLLOW|O_NONBLOCK|O_CLOEXEC)`,
  so a FIFO or a device can't block the pass.
- `fstat` shows a regular file, root's, one link, mode 0600, at most
  4 KiB.
- It holds exactly `{"v":1,"id":"<the same name>"}`.

Anything else is removed unanswered: a folder recursively, without
following links. If an entry can't be removed, it is renamed into
`state/quarantine/`. Either way `req/` is left empty of it, so a bad
entry can't keep the path unit triggering (§3.5).

(0.1.19, as built in vettid/vettid-agent#245, for the policy check's
`req/`) **An entry that can be neither removed nor moved** would keep
`req/` non-empty, and the path unit would start the pass again as soon
as it ends: measured on systemd 257, over 50 starts a second with no
pairing, and about 12 a minute with one, each reading the package
records. Only root can make one: an immutable or append-only attribute,
a `/run` that is read-only or failing, a mount point, or a folder
below `req/` that isn't empty and that the unit can't write, since it
has no `CAP_DAC_OVERRIDE`. So:
- a valid request whose removal fails is moved to the quarantine too,
  as anything else is;
- what stays is named in every pairing's policy part as
  `req_stuck:<name>` (at most four, sorted; the name only when it is a
  request's id, else `other`), so the part is "not checked" while it
  stays. A part that found an administrator is left as it is. The pass
  logs it once, and the elevated `status` names the entry and how to
  remove it, or, once it is gone, that a new check is due;
- the pass then waits 60 seconds before it ends, looking at `req/` each
  second, the first time included, and at the latest until 690 seconds
  after its start, inside the unit's `TimeoutStartSec=720`. It ends at
  once when `req/` holds an entry that isn't a stuck one, so a new
  request is served at once. A stuck entry that is itself a valid
  request counts as a pending one for a helper's request (§3.6), so
  while it stands a check asked for can wait up to that minute;
- when no stuck entry is left, the pass writes a request and ends, so
  the path unit starts a new pass, which clears the code.

(0.1.20, as built in vettid/vettid-agent#249) **A pairing's `req/`**
has the same rule, with these differences:
- a valid request that can't be removed is moved to the quarantine, as
  it is for the policy check; before 0.1.20 it was dropped silently;
- what can be neither removed nor moved is named in that pairing's
  results as `req_stuck:<id>` (`other` when the name isn't a request's
  id; at most four, sorted), and nowhere else. It covers every entry
  that is still listed after the removal and the quarantine, not only
  a valid request. A result that would be clear is "not checked"; an
  admin result stays as it is;
- the pass waits up to 60 seconds in steps of a second, looking at
  `req/` first, and ends at once when a request that isn't a stuck one
  comes. When nothing stuck is left it writes a request and ends, as
  above. `vettid-checker-<n>.service` has no `TimeoutStartSec=`
  (`systemctl show` gives `infinity`, measured on systemd 257.13 and
  259.9), so this wait is capped at its own 60 seconds, with no end
  inside a unit limit.

(0.1.20, as built in vettid/vettid-agent#249) **A `req/` that the chain
walk refuses, or whose entries can't be listed.** The walk (§3.3) stops
at a level that is a link, is not a folder, belongs to another account,
or is open to its group or to others for writing, at `req/` or at a
level above it. A `req/` that is not there is not refused: the path unit
takes it for empty. The pass can't read or empty a refused `req/`, and
the path unit looks only at its entries, so a request in it starts the
pass again as soon as it ends. So the pass names the exact level the
walk refused, with no slash at its end, and one of six causes: a link,
not a folder, another owner, open for writing, entries that can't be
listed, or a level that can't be opened. Then:
- **the policy check:** every part the pass writes that found no
  administrator carries `req_unopenable` (so it is "not checked"; an
  admin part stays as it is, as for `req_stuck`). The pass logs it once;
- **a pairing:** no request is read, so no result is written and no
  request gets `req_unopenable`. The pass logs it once. The pairing's
  helper waits for a result that doesn't come and refuses at its bound
  (§4);
- **both:** the same wait as above, in steps of a second, looking first.
  It ends when the walk is accepted again and the listing works, and
  then the pass writes a request, since a folder made again is empty and
  starts nothing. A folder that disappears during the wait is waited for
  too: the fix for a link is two commands. The policy check's wait also
  ends at the end named above; a pairing's wait is its 60 seconds.
The pass doesn't know that a refused `req/` holds a request, so it
reports and waits even when it may be empty.

**The elevated `status`** (§3.5) names the refused level, the cause, and
the fix for that cause.

### 3.2 One pass

One run of the service is one **pass**. Its budget is 20 seconds from
its start (4 in 0.1.0; §4), on `CLOCK_BOOTTIME`. The budget is a limit,
not a wait: a pass ends when its work does, and a desktop that answers
fast answers well under it (§4):

1. **The load check** (§5), which may wait within the budget.
2. **List `req/`.** Every request listed was written before this point,
   so the answers that follow are made after it ("made for that
   request", runtime note §11.4). A request written later is left for
   the next pass. Listing after the load check, not at the start, means
   a request that arrives while the pass waits on §5 is still answered
   by it.
3. **Ask logind and polkitd once** (§6 and the runtime note's subjects,
   groups and comparisons). The answers are the same for every request
   of the pass, since all are for the same member. (0.1.10; built, vettid/vettid-agent#228) The member's service-manager subject is one of the subjects
   asked, through the hop, only while `user@<uid>.service` is active
   (runtime note §11.4 "C7h"). Its state is `inactive` or `failed`, or
   there is no such unit: it is not asked and the member isn't refused
   for it. Any state other than these and `active` is "not checked".
   State and `MainPID` are read at the pass's start and after its last
   question, whether or not this subject was asked, and a difference
   is "not checked" (a restart looks unchanged in the state alone). A
   hop that fails, or a confirmation of its process that differs (made
   before this subject's first question and after its last, in each
   round; a repeated round starts a new hop), makes it not checked with
   `checker:hop_subject`, new with C7h and named when built. (0.1.16;
   built, vettid/vettid-agent#236) polkitd is asked once for each kind
   of subject where no rules file can reach the process (runtime note
   §11.4, "One polkit question for each kind of subject"), and the
   rules scan below is made first, between the two readings of the
   policy digest, before the questions. (0.1.3) It scans polkit's rules
   (until 0.1.16 only for a clear answer, before step 4) and then the groups
   the member's threads hold (the runtime note §11.4: the scope, the
   root-uid rule, the subset rule under a `None` rules scan); a finding
   makes the answer not checked with the scan's code. (0.1.5) The same
   rules scan also answers whether a rule can reach the process itself
   (runtime note §11.4, "Rules that reach the process"): unless every
   rules file is our own, listed for that property, or parsed to its
   end by the strict grammar, and none has a name beginning with `.` or
   `#`, a clear answer is not checked with
   `checker:rule_reaches_process`, and `detail` names the first failing
   file and line (an admin answer stays admin). The questions and the
   scan come in either order between the two readings of §5 (the code
   asks first and scans only a clear answer), so a rule added after the
   scan discards the answers.
   The checker also
   evaluates the runtime note's allowlist (§11.4) and reads its
   conditions again in each pass: fwupd's `OnlyTrusted`, the
   `nsswitch.conf` `sudoers` line, and the rest. Nothing of them is kept
   between passes.
   (0.1.14, design, not built; chosen; not in the spec) Where no rules
   file can reach the process, the questions are asked once for each
   kind of subject (the triple uid, `local`, `active`, read from logind,
   not the built `Kind`) and every subject of a kind gets its
   representative's answers, except an action whose answer carries a
   temporary authorization or that gates another, which is asked of
   every subject. **Which scan:** today's code asks first and scans
   after the questions, only for a clear answer; the proposed order
   scans before the questions, between the two readings of the policy
   digest. The keys are read again after the last question, and a change
   is one more failure of `sameSessions`: the same three attempts, the
   same `checker:logind_changed`, the one deadline; a subject whose key
   is not certain is asked itself and belongs to no kind, and a logind
   property that can't be read is `checker:logind` (the runtime note's
   §11.4 "One polkit question for each kind of subject").
4. **Repeat §5's check.** If polkitd or its policy changed during step
   3, everything read under the old policy is discarded, an administrator
   answer too, because the new policy is what counts: the pass goes back
   to step 1 if its budget allows, and otherwise answers "not checked".
   (0.1.14, design) This is not the rule for the member's sessions
   changing during a try (§6): there a try that found an administrator
   leaves a later clear try "not checked" with `checker:logind_changed`,
   since the administrator may be a fact about a moment that is gone.
5. **Answer.** (0.1.20, as built in vettid/vettid-agent#249) For each
   listed request the checker first removes `req/<id>`, or, if it can't,
   moves it to the quarantine. Then it writes the result as
   `tmp/res-<id>`, and `rename`s it to `res/<id>`. The removal comes
   first so that an entry that is still in `req/` is known when the
   result is made, and the result can carry `req_stuck:<id>` (§3.1).
   (Until 0.1.19 the result came first.) A pass that dies between the
   two leaves no result for a request that is already gone: the helper
   waits its bound and refuses, and asks again (§4). The policy check's
   pass has no result to write and empties `req/` as before.
   (0.1.10; built, vettid/vettid-agent#228) This comes before the hop is cleaned up, which takes
   up to 5 seconds: a manager that stalls costs a pass up to 5 of its
   20.
6. **Clean up.** It removes any `res/` entry whose `made` (below) is
   more than 60 seconds old on `CLOCK_BOOTTIME` (the result of a helper
   that gave up or died), and any `tmp/` entry whose `ctime` is more
   than 60 seconds old (left by a helper that died while writing; a
   helper writing now is never that old). The policy-check oneshot
   cleans its own `tmp/` the same way.

The service always exits 0, whatever the answers. When it stops, the
path unit checks `req/` again and starts another pass if a request is
waiting: systemd re-checks a path unit's condition when the unit it
triggers deactivates, and §9 tests it.

**The result** is one JSON object:
`{"v":1,"id":"<id>","uid":<uid>,"boot":"<boot id>","made":<CLOCK_BOOTTIME ns>,"result":"clear"|"admin"|"not_checked","reasons":[...],"not_checked":[...],"polkit":"<BackendVersion>"}`,
and (0.1.3, as built) an optional `"detail"` (the safe detail of a
`groups_differ` or `groups_proc` finding: a pid and program, never a
file's text; (0.1.5) for `rule_reaches_process`, `<path>:<line>` of
the first failing rules file in polkit's order, in letters, digits,
space and `._()-:/`, any other byte `?`, at most 96 bytes with the
line, the path cut from the left first, and `<path>` alone for a
file-level reason; (0.1.7) for `groups_source`, `<source>` or
`<source>:<path>` in the same alphabet and length, kept from its start
and cut at the end, as in the runtime note's §11.4 "Group sources") and
an optional pair
`"manager_pid"`, `"manager_start"`
(C6b, #159: only on a clear result, and only when the checker read both;
the parser refuses one without the other, and either on another result;
a clear without them is valid, and the helper then refuses any
`(sd-pam)` thread).
The codes are those of the runtime note's §7 `admin` message; no
rule's or file's text is written. The runtime note leaves the checker's
own not-checked codes to the code PR; as built they are all
`checker:<word>` (`internal/checker/names.go`, the helper's in the same file):
- the pass's own: `no_bus` (C1's stand-in asker, `asker.go`; the C2
  asker doesn't give it), `no_member`, `no_boot`, `no_clock`, `folders`,
  `settling`, `changed`, `late`, `no_digest`, `no_digest_<input>` and
  `slow_<input>` (the digest, §5.2; the input's label is added);
- the questions: `bus`, `polkit_down`, `polkit_version`,
  `polkit_reply`, `polkit_actions`, `polkit_check`, `polkit_pidfd`,
  `polkit_identity`, `polkit_route`, `logind`, `logind_changed`,
  `session_process`, `nosession`, `conditions` and `budget`;
- (0.1.10; built, vettid/vettid-agent#228) the service-manager subject's:
  `hop_subject`, any failure of that subject alone (new with C7h), with
  the hop's own code where there is one (as the code names them: `hop`,
  `hop_time`, `hop_pid` and `hop_pid_count`, for no pid or more than
  one); (0.1.16) its `Display` session that can't be read is `logind`
  instead, and the subject alone is lost;
- (0.1.5) the rules scan's: `rule_reaches_process` (a rules file that
  is not our own, not listed for that property and not parsed to its
  end by the strict grammar, or whose name begins with `.` or `#`;
  runtime note §11.4);
- the held-groups scan's: `groups_differ` (a thread's groups differ:
  more than the database's, fewer outside the subset rule, or a root-uid
  thread outside its two sets), `groups_proc` (`/proc` couldn't be read
  in full, or hides processes) and `groups_db` (the database's set, the
  member's or root's, couldn't be read; no `detail`); (0.1.7)
  `groups_source` (`nsswitch.conf` names a group source not proved to
  add no memberships, or can't be read or parsed, or changed during the
  read: runtime note §11.4 "Group sources", with the source and path in
  `detail`); and `groups_unchecked`, now
  only
  the answer of a pass with no scan wired in (0.1.3);
- the helper's: `busy`, `timeout`, `timeouts`, `bad_result`,
  `no_request`, `no_reason`, and `external:policycheck` (the hold below).

`budget` is a pass whose time ended during the questions. `changed` is a
pass whose time ended when the second reading differed from the first
for any reason (a digest or time that changed, polkitd restarted, or the
second digest couldn't be read) and nothing else says why
(`pass_linux.go`). `late` is a pass that ran past its budget. **The build still lets no run start** (the helper's hold, below):
until the scan of the groups the member holds (runtime note §11.4) landed
in the checker, the pass turned any clear into not checked with
`checker:groups_unchecked` (after every other decision, just before
the result was written; an admin answer stayed admin). (0.1.3) That hold
was lifted by C6 (vettid/vettid-agent#148): the scan now decides a clear
answer between the two readings, with the subset rule of the runtime
note §11.4 (C7c, #160), and a clear result may name the user manager's pid
and start time (`manager_pid`, `manager_start`, C6b, #159; below). The helper holds
clear answers in its turn, for the policy-check oneshot's half (§3.6):
until the list in the runtime note §11.4 "Before `external:policycheck`
is lifted" is done (not when the `admin.json` half alone lands), a
result with no admin and no not-checked code becomes not
checked with `external:policycheck`, in the production build only (the
`runtest` stand-in has none). Lifting that hold is a change that needs
its own independent review (AGENT-PLAN §9 rule 6). It is the helper's
own and is not written to `admin.json`; the connector gives it its
"not available in this build" text. (0.1.13: the policy part is no
longer seeded with it, vettid/vettid-agent#230, which 0.1.12 had as
present.) (0.1.10) The second code that 0.1.6
named, `policycheck:manager_unbuilt`, is gone: the member's
service-manager subject is the checker's, asked in each pass (step 3).
(0.1.13) The constant is gone from the code too.

### 3.3 The helper reads it

The helper uses a result only if all of these hold, and otherwise
treats it as "not checked" (runtime note §11.4, "Anything else"):
- **The folder chain** from `/` to `res` is walked with
  `openat(…, O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC)`, one element at a time.
  Each level, checked with `fstat`, is root's and has no group or other
  write. The file is opened relative to the last verified descriptor, so
  nothing can be swapped between the check and the open. The same walk
  is used for `tmp` and `req` before writing a request.
- **The file:** `res/<id>` opens with `O_NOFOLLOW|O_NONBLOCK`, so a FIFO
  can't block the helper. `fstat` shows a
  regular file, root's, one link, mode 0600, at most 64 KiB.
- **The content:** it parses as the object above, with `id` equal to
  the request's, `uid` equal to this pairing's member, and `boot` equal
  to this boot's.
- **`result`** is one of the three values.

The helper also checks the chain to `req` and `res` once at its start,
and says plainly in `status` if either is wrong. The helper then removes
the result. It waits by `inotify` on `res/`
(`IN_MOVED_TO`, `O_CLOEXEC`), rechecking every 100 ms in case an event is
lost. On a timeout it removes its request if it is still there, and a
late result is removed by a later pass's step 6.

**The folders missing or wrong.** A missing folder stops the helper's
own start (§3.4: `ReadWritePaths=` without `-`); the connector reports
the start failure as it does any other (runtime note §6), and `status`
names the missing folder. If the folder is there but wrong (owner, mode,
a link), the run is refused at once as "not checked", and the text
names the cause. The helper has no bus, so it can't see a failed path
unit (§3.5): it sees only timeouts. After three timeouts in a row
(counted in `state/timeouts.json` with the boot id, read and written as
§3.6's rate file is, so the count holds across connections) the text
says to run the elevated `status`, which reads the units' states
with `systemctl` and names the recovery.

### 3.4 How the helper's unit sees the folders

`ReadWritePaths=/run/vettid-checker/<n> /run/vettid-policycheck` on the
helper's unit, without `-`, with `After=systemd-tmpfiles-setup.service`.
The folders exist from early boot, so the helper starts after them.
`ProtectSystem=strict` keeps the rest of `/run` read-only to it, as
now.

### 3.5 How often requests are served

- **The helper** has at most **2 + 4 requests outstanding** per pairing:
  one per run slot, and up to four `check`s at once. A seventh is
  refused at once as "not checked" ("try again"), without a request
  (chosen; not in the spec: the runtime note's §7 accepts `check` while
  both slots are busy, and places no limit on how many).
- **The checker** runs one pass at a time: a start job for a
  `Type=oneshot` unit that is already starting merges with it. A pass
  serves every request waiting at its step 2, so the number of passes is
  bounded by the pass's own length, not by the number of runs.
- **systemd's limits are set explicitly,** since a limit hit would stop
  every check until `reset-failed`. That would refuse every run, which
  goes beyond fail-closed.
  - The service has `StartLimitIntervalSec=0`. It never fails: it always
    exits 0, and a pass that can't run (no bus, its folders wrong) still
    answers "not checked" where it can, and empties `req/`. (0.1.19) A
    policy-check pass that can't empty `req/` waits before it ends
    (§3.1), rather than relying on the trigger limit: a limit tight
    enough to trip leaves the shared path unit failed, measured, even
    after the entry is gone, until someone runs `reset-failed` and
    `start`. (0.1.20) The same holds for a pairing's pass, and for a
    `req/` the walk refuses (§3.1). A pairing's pass has no unit limit to
    stay inside: its wait is the 60 seconds alone.
  - The path unit sets `TriggerLimitIntervalSec=2s` and
    `TriggerLimitBurst=200` (written out, not left to the default, which
    the code PR reads on systemd 255 and 259). With `req/` always emptied
    by each pass and each pass at least a process start long, that rate
    is not reached; §9 drives a pass that fails at once, in a loop, to
    show it.
- **The elevated `status`** (0.1.11, as built) asks of the policy check's
  watch units, each instance of `vettid-policycheck-watch@.path`,
  `vettid-policycheck-req.path` and `vettid-policycheck.timer`, whether
  it is active and whether it is enabled. A unit that is not active
  watches nothing once failed, and `status` names the recovery:
  `systemctl reset-failed '<unit>'; systemctl start '<unit>'`, the name
  in single quotes, since an escaped name holds backslashes (the first
  command may fail for a unit that isn't loaded, which is harmless), and then `systemctl start vettid-policycheck.service`,
  since a change made while a watch was down started no check. A unit
  that is not enabled gets `systemctl enable`. A lookup that fails is
  said and the others still run, and a template's file that can't be looked at is reported. **Not built:** its check of a failed
  `vettid-checker-<n>.path` (the per-pairing path unit), which this
  section said it made, and (0.1.9) of `vettid-policycheck.path`,
  which is gone.
  (0.1.20, as built in vettid/vettid-agent#249) It also walks the policy
  check's `req/` and each pairing's, as a pass does. A refused one is
  named with the level, the cause (§3.1) and the fix for that cause;
  nothing is said of a folder that is not there. The exit status is 1.
  The fix never runs `rm -r`, which would go through a link to what it
  leads to, and is this, by cause:

  | Cause, at the level | Fix named |
  |---|---|
  | a link, or not a folder, at a level one of our `tmpfiles.d` files makes | `rm '<level>'` for that entry alone, then `systemd-tmpfiles --create '/etc/tmpfiles.d/<file>'`; that command alone leaves the entry as it is |
  | another owner, or open for writing, at such a level | `systemd-tmpfiles --create '/etc/tmpfiles.d/<file>'` alone |
  | `/run` or `/`, any level no file of ours makes, a level that can't be opened, or entries that can't be listed | no command that changes anything: `ls -ld`, `lsattr -d` and `findmnt -T` on the level |
  | a path that is not plain text (letters, digits and `._-/` only) | no command; look with `ls -la` on its parent |

  **Measured** on Debian 13 (systemd 257.13) and Ubuntu 26.04 (systemd
  259.9), the same on both: `systemd-tmpfiles --create` repairs a wrong
  owner and a wrong mode, on `req/` and on the folder above it, and
  keeps an entry inside. It leaves a link or a file in place of the
  folder as it is, exits 0 and says "already exists and is not a
  directory". After `rm` of the link it makes the folder again. `<file>`
  is `vettid-policycheck.conf`, `vettid-checker.conf` (for
  `/run/vettid-checker`) or `vettid-checker-<n>.conf` (§2). For the
  policy check the text adds that the waiting pass writes a request once
  the folder is accepted again, and that `systemctl start
  vettid-policycheck.service` checks now; for a pairing, that a helper's
  next request starts a check. Once the folder is accepted again and the
  last pass's part still holds `req_unopenable`, the status says that a
  new check is due. While a level is refused, a `req_stuck:<id>` still in
  a part gets no `rm -rf` advice, which would go through a link.
  The helper can't see it (no bus); after three timeouts in a row its
  refusal text points at that `status` (§3.3).
- No timer serves requests: a check is made only when a request asks for
  one. (0.1.6) The policy check has one timer, which starts its pass
  2 minutes after boot and (0.1.11) again after 24 hours of running
  time (§3.6); it is not a request.

### 3.6 The policy-check oneshot's requests

The runtime note asks the helper to request a new run of the shared
policy-check oneshot (§11.4) in two cases (0.1.10; three before):
- **a digest mismatch that persists** at a run start, compared with
  `admin.json`: always;
- (0.1.6) **the policy part reads "not checked", whatever the code**
  (runtime note §11.4, "How the package records are read": a reason
  that ends by itself changes no digest, so nothing else would start
  the oneshot again before the next change or boot), or a pending marker
  is there (§2). No code exempts a part (0.1.10: the member's
  service-manager subject is asked by the checker in each pass, so the
  part has no code of its own for it).

**A request is made when the helper checks** (a run start, a proxy's
opening or a `check`), not by a timer: with nobody checking, nothing is
requested.

Both follow one schedule (0.1.6): at most once a minute for the
first five minutes after the first request, then at most once in ten
minutes; after the first few minutes the text says to run the elevated
`status`. It has three conditions:
- the first request's time restarts only at a "clear" or "admin" part
  whose digests all match and with no pending marker;
- requests that arrive during a pass are answered by one more pass, not
  one each;
- the ten minutes count from the end of the last pass, read from the
  pass's record (§2); a record from another boot, or with an end in the
  future, counts as long ago, and the helper also counts ten minutes
  from its own last request, so a missing or unfinished record doesn't
  make every check ask. The first check after a cause appears does
  ask, (0.1.18) unless the helper's own last request is less than a
  minute old: so a cause that comes and goes gets one request a minute,
  not one each time. A pending marker always asks, also when every code
  in the old part is one that never asks.

Both use the same request, with no result waited for:
- the helper writes `/run/vettid-policycheck/tmp/req-<id>` and renames it
  into `req/`, as in §3.1;
- `vettid-policycheck-req.path` starts `vettid-policycheck.service`;
- the policy-check oneshot empties `req/` at its start, with §3.1's
  open checks, removal and quarantine, and writes `admin.json` as now.
  **This adds to the runtime note's §2 unit**:
  `ReadWritePaths=/run/vettid-policycheck` next to `/etc/vettid-agent`,
  and `After=systemd-tmpfiles-setup.service`. Without it the oneshot
  couldn't empty `req/`, and its path unit would start it again and
  again. It exits 0 whenever it ends by itself; when systemd kills it at
  its `TimeoutStartSec=720` it ends failed, and the next request starts
  it again (its `StartLimitIntervalSec=` is written out: 0, as for the
  checker, since it now has a second trigger). (0.1.7) It also has
  `InaccessiblePaths=-/run/dbus`, `TemporaryFileSystem=/run/systemd:ro`
  and `BindReadOnlyPaths=-/run/systemd/userdb` (runtime note §2: under
  SELinux enforcing a hidden socket node fails the start with 226; it
  logs to its standard error, so it binds no journal socket). Its stated
  limit is in the runtime note's §2: the whole userdb folder is bound,
  so
  `io.systemd.DynamicUser` is visible there to our own uid-0 code and
  to rpm, pacman and `getent` from package files.
- **At boot** (0.1.6; chosen) a timer, `vettid-policycheck.timer`
  (`OnBootSec=2min`, `OnUnitActiveSec=24h` (0.1.11),
  `WantedBy=timers.target`, no `RandomizedDelaySec=`), starts the
  same service 2 minutes after boot and again 24 hours of running time
  after each start of the service (the timer's clock stops while the
  computer sleeps), a net under the watches (runtime note §2). The service has no `[Install]` section: a oneshot
  wanted by `multi-user.target` keeps the boot "starting" for as long as
  it runs, up to 12 minutes with a stale package lock. A timer keeps the
  unit and its `TimeoutStartSec=720` as they are, and nothing waits for
  the pass. A timer enabled long after boot fires at once, so `install`
  starts one pass itself (0.1.11: and then starts the timer).

**The rate** is at most one request a minute per pairing for the first
five minutes after the first request, and then at most one in ten
minutes counted from the end of the last pass (§2), for both
cases. The
helper keeps the time of its last request, and the time of
the first request, for the five minutes and the "few minutes", in
`/run/vettid-checker/<n>/state/policycheck.json` (root, 0600) as
`CLOCK_BOOTTIME` values with the boot id. So the limits hold across
connections: a new helper starts no sooner than one a minute either.
It reads the file with §3.3's chain walk and checks, and writes it
through a `tmp/` file and `rename`. A record that is unreadable, or from
another boot, counts as no request yet: safe, since a request is cheap
and still rate-limited from then on. (0.1.18) The helper stores the
time of a request before it writes the request, and puts the former
times back if the request can't be written; a helper that stops between
the two waits out the minute, or the ten, without having asked. While a
request of any pairing waits in `req/`, the helper writes no second one
and counts its own as made: the one pass takes every pairing.
(0.1.6) The time of the first request starts again only at a "clear" or "admin" policy part whose
digests all match and with no pending marker. This matters because a
policy-check pass reads the package manager's records (AGENT-LINUX-RUNTIME
§11.4 "How the package records are read").

## 4. The wait

**The helper waits 22 seconds** on `CLOCK_BOOTTIME` (the owner's
choice, GC #30363; 5 in 0.1.0), and checked again when a result is
accepted, so a suspend during the wait counts against it. As built, the
helper takes its start time before it writes the request
(`external_checker_linux.go:161-168`). That is separate from its own 10 s
bound on the `sudo` calls (runtime note §11.3), and neither counts
against the run's time limit. **The pass's budget is 20 seconds**
(§3.2), 2 seconds less than the wait, which is the margin for systemd
starting the service. Both are limits, not waits: a result is read when
it arrives.

**The wait is not a guarantee.** The two deadlines start at different
times (both on `CLOCK_BOOTTIME`). The pass's 20 seconds run from the pass's start; the helper's 22
run from its own start, taken before it writes the request. A pass that
ends in 21 seconds can still answer in time, and the helper times out
only when its own deadline passes
(`external_checker_linux.go:169-208`). The pass checks its deadline
for the last time just before it writes the results (a pass past it publishes only
not checked, `pass_linux.go`); the loop that then writes each
result takes its `made` time and writes without comparing to the
deadline again (`pass_linux.go`). The socket connect to the bus
has no bound at all (`busask/bus_linux.go:53-58`; a known follow-up),
so a pass can overrun its 20 seconds. If the helper is still waiting when
its own deadline passes, it refuses with `checker:timeout` (or
`checker:timeouts`; a result that arrives in time but is invalid is
refused at once as `checker:bad_result`);
and a pass that overruns may outlast the waiting child (25 s).

The pass's work is:
- systemd starting the service;
- connecting to the bus;
- §5's digest of polkit's inputs;
- two `ListSessions` calls, and the `Class` of each session;
- for each subject, finding its process and opening a pidfd;
- (0.1.10; built) while `user@<uid>.service` is active, the hop for the
  member's service-manager subject, and its questions;
- forking the no-session subject;
- one `CheckAuthorization` per action and subject.

0.1.0 said that the code PR measures the pass, and that if the 99th
percentile is over 2 seconds, the figures are revisited before merge,
not raised quietly. As built (vettid-agent#139): the pass was measured
as root with polkit's stock action lists, the member in two sessions
plus the no-session subject, 100 passes each (Fedora 44: 50 passes, with
the budget lifted), on five of the six desktops (Arch is not measured). The 99th percentile,
and one `CheckAuthorization`:

| Desktop | polkit | actions | p99 | one call |
|---|---|---|---|---|
| Debian 12 | 122 | 256 | 4.0 s | 0.42 ms |
| Debian 13 | 126 | 278 | 530 ms | 0.64 ms |
| Ubuntu 24.04 | 124 | 289 | 1.27 s | 0.83 ms |
| Ubuntu 26.04 | 127 | 321 | 948 ms | 0.64 ms |
| Fedora 44 | 127 | 519 | 13.9 s (p50 10.3 s) | 5.9 ms |

- **Fedora 44 is far over the 2 seconds**, and Debian 12 is over it too.
  So the figures were revisited, not raised quietly: first to 12 s and
  14 s (GC #30352), then, on the owner's choice, to 20 s and 22 s (GC
  #30363).
- polkitd answers one call at a time, so asking in parallel saves only
  10 to 20%.
- Fedora 44 with the member in 3 sessions (4 subjects, 2076 calls), 50
  passes with the budget lifted: p50 12.8 s, p99 13.5 s. The first pass
  of a run took 19.5 s once, and a pass right after a polkitd restart up
  to 16.5 s. A further session adds about 520 calls. 20 s leaves little
  room for those.
- Debian 12's p99 comes from polkit 122 itself, which stops answering
  for about 15 s now and then; those passes answer not checked.
- **Arch is not measured**: it is x86_64, and timing it under emulation
  on an arm64 host would mean nothing. It is left to a follow-up on an
  x86_64 host.

**The service-manager subject** (0.1.10; measured; the runtime note's
§11.4 "C7h" gives the reason). The real checker as root, the member in
N sessions, 50 passes with and 50 without the member's service-manager
subject and its hop, alternating; the budget of 20 seconds was never
reached and every pass was clear. The test's unit ran as `unconfined_t`
on Fedora; the real unit is not measured (the runtime note's "C7h",
point 4).

| Host | Sessions | Without, p50 / p99 | With, p50 / p99 | Questions per pass |
|---|---|---|---|---|
| Fedora 45 | 2 | 1.30 / 1.33 s | 1.89 / 1.90 s | 1473 to 1964 |
| Ubuntu 26.04 | 2 | 1.29 / 1.39 s | 1.88 / 1.98 s | 1458 to 1944 |
| Fedora 45 | 3 | 1.70 / 1.73 s | 2.29 / 2.32 s | 1964 to 2455 |

**One question for each kind of subject** (0.1.14, design; measured with
a test build that has the guard and the shared repeat). On Fedora 44, 10
warm passes on a quiet host with a budget of 90 s, p50 / worst: 1
session 9.87 / 10.77 s today and 6.72 / 6.92 s by kind; 3 sessions
16.22 / 16.51 s and 9.70 / 10.38 s; 5 sessions 21.87 / 22.26 s and
9.47 / 9.77 s (questions 1569 to 1047, 2615 to 1571, 3661 to 1573; the
guard and the extra reads add 1, 2 and 4 questions). Ubuntu 26.04 with
3 sessions: p50 2.09 s and 1.27 s; AlmaLinux 10.3: 0.79 s and 0.54 s.
With the real budget of 20 s and 5 sessions, today's pass ended not
checked (`checker:budget` and `checker:hop_subject`) in all 5 of 5
passes, at 20.06 s; by kind completed in all 5 (p50 9.63 s, worst 9.71
s). The cause on Fedora is the pkla-compat rules file spawning a helper
for each question while polkitd answers one at a time (runtime note
§11.4).

One more subject is about 490 questions and about 0.6 s on these VMs.
On a machine like the Fedora 44 desktop above (5.9 ms a question on
average; p99 13.9 s with two sessions, which is 1557 questions, so about
8.9 ms each at that p99) the same 490 questions come to about 2.9 s more
at the mean and about 4.4 s more at that p99's own rate: p99 about 16.8
to 18.3 s with two sessions; with three sessions (p99 13.5 s for 2076
questions there) about 16.4 to 16.7 s. **These figures are calculated,
not measured.** The rule that was set (chosen; not in the spec): p99 at
most 17 s with two sessions, and within the 20 s with three. A desktop
like this may be over the 17 s with two sessions; it is within the 20 s
budget, and a pass that is too slow is refused (not checked), never
clear. The rule was a guide, and the runtime note's (c) stands, since
both supported hosts measured add 0.6 s.

**Measured by kind** (0.1.17; the build of vettid/vettid-agent#236, which
asks one question for each kind of subject). The same test (a transient unit with every `[Service]` line of the checker's real unit, `install.CheckerServiceText`, but `Type`, `ExecStart` and `ReadWritePaths`; a test binary, so on Fedora in the default service domain), 50 passes with and 50 without the subject, alternating, the
budget of 20 s; every pass was clear. This is the measurement of the slowest
supported desktop that the runtime note's §11.4, "Before
`external:policycheck` is lifted", item 3, asks for, and it replaces the
figures calculated above, which are for the earlier pass:

| Host | Sessions | Without, p50 / p99 | With, p50 / p99 | Questions per pass (with) |
|---|---|---|---|---|
| Fedora 44 (pkla-compat) | 2 | 6.56 / 7.06 s | 10.01 / 10.60 s | 1570 |
| Fedora 44 (pkla-compat) | 5 | 6.70 / 7.66 s | 10.12 / 12.16 s | 1573 |
| Fedora 45 (4 vCPU) | 2 | 0.89 / 0.93 s | 1.47 / 1.48 s | 1474 |
| Ubuntu 26.04 | 2 | 0.87 / 0.95 s | 1.36 / 1.49 s | 1459 |

- Asked by kind, the number of the member's sessions hardly changes the
  cost (1570 questions with two sessions, 1573 with five).
- The subject adds about 3.4 s on Fedora 44, where the pkla-compat rules
  file spawns a helper for each question, and 0.5 to 0.6 s on the
  others. The Fedora 45 VM has 4 vCPU and no pkla-compat; the others
  have 2.
- On the Fedora 44 VM the pass takes about 6.4 ms per question over the
  whole pass, near the 5.9 ms of one call on the desktop above; with 50
  passes, p99 is the worst. These are VMs on an arm64 host.

The other figures, as built:
- the waiting child (§6) ends on its own after 25 s, the budget plus 5 s,
  so it does not end by itself during a pass that stays within its
  budget (`host_linux.go:32`);
- the checker waits at most 2 s for it to say it is ready, and no more
  than the budget has left (`ask.go:577, 632`): that bounds the read of
  its ready byte after it is started (`host_linux.go:293-316`), not the
  setup before;
- each read of polkitd's version in the identity read (§5.2, §6) is
  bounded to 1 s (`ask.go:231`), so a polkitd that stops answering
  doesn't use the budget before a question is asked; the questions then
  meet the same silence under their own code;
- the connector waits for the helper's answer 10 + 22 + 5 = 37 s: the
  checks that need no bus (10 s, `admincheck.Overall`), the helper's
  22 s, and 5 s for the folder walks and the connection
  (`cmd/vettid-agent/runs_linux.go:495`, 0.1.2).

The first pass after a boot, or after a change to polkit's inputs, can
spend up to 2 seconds of its budget waiting (§5.2). A request that
arrives during a pass's step 3 waits for that pass to end, then for a
new one. In the worst case that is a whole pass plus
another, so the bound holds only while a pass is well under half of it.
The measurement checks this. With the earlier pass, which asked each
subject, a pass on Fedora 44 was about half the wait at p50 (10.3 s) and
over half at p99 (13.9 s). Asked by kind, with the service-manager
subject, a pass on Fedora 44 is just under half the wait (11 s) at p50
(10.0 s with two sessions, 10.1 s with five) and at p99 with two (10.6
s), not well under it, and over it at p99 with five (12.2 s). So there a
request that arrives during a pass's step 3 can still time out, and is
refused as not checked with the text to try again.

## 5. polkitd's load signal

The runtime note's §11.4 asks that a result be made "under the polkit
policy polkitd has loaded, shown by a real load signal". It notes that
reading the policy files twice does not prove it, and allows "a
fail-closed fallback that does not refuse every run".

### 5.1 What polkitd gives (measured)

- **The journal.** polkit 124 logs "Finished loading, compiling and
  executing N rules" after each reload of its rules. polkit 127 (Ubuntu
  26.04) logs nothing on a reload, only "Started polkitd version 127". So
  the journal is not a signal.
- **The bus.** The Authority's D-Bus signal `Changed` is sent after an
  in-place edit of a rules file (once), a `rename` over one (twice), a
  link retarget (two or three times), and an action file added or
  removed. On both machines it came 8 to 30 ms after the change, `sudo`'s
  own start included; an action file added, 9 to 14 ms. Opening and
  closing a session sent none. **But a
  `Changed` can't be tied to one change:** the counts differ by kind,
  and one received now may be for an earlier change still being
  handled. So it is not used as proof here.
- **Changes polkitd doesn't reload, measured on both machines:**
  - editing the target of a linked rules file;
  - a `touch`;
  - adding or removing `polkitd.conf`.

  - a rules folder that didn't exist when polkitd started
    (`/run/polkit-1/rules.d`, made with a rules file in it): no
    `Changed` and no reload within 8 seconds, three times on each
    machine.

  These send no `Changed`, because polkitd watches only folders that
  existed at its start, not link targets, and reads `polkitd.conf` at
  its start. Until polkitd
  restarts, the policy it enforces is the one it loaded, so its answers
  are already the policy in force.

### 5.2 The rule

The checker keeps one record in `state/` for the pairing:
`{"boot":"<boot id>","digest":"<D>","meta":"<M>","first_seen":<CLOCK_BOOTTIME ns>}`,
where `M` is the digest of the times below.

1. **Wake polkitd.** Read the Authority's `BackendVersion` (this
   activates polkitd if it is bus-activated), then the pid of the name's
   owner (`GetConnectionUnixProcessID`) and that process's start time
   from `/proc/<pid>/stat`. Since Linux 5.5 that is in ticks since boot,
   the same clock as `CLOCK_BOOTTIME` (both measured machines are well
   past it; an older kernel is below the runtime note's §1 floor). A
   tick is 10 ms, and rounding down only makes "started after" stricter. If polkitd can't be reached, the
   pass is "not checked", or "no polkit route" under §11.4's rule for a
   computer with no polkitd.
2. **The digest `D`** is SHA-256 over a sorted list of entries, one per
   input, each the path, its type, and for a file its content's SHA-256.
   For a link, the entry is the target string, and the target follows
   as its own entry, at every hop of a chain, up to 40 hops (a loop or a
   longer chain is a fixed marker). Each file is opened with
   `O_NOFOLLOW|O_NONBLOCK`, and only a regular file is hashed, in full.
   Any other type (a FIFO, a device, a socket) is recorded by its type
   alone, so nothing can block the digest. The whole digest has a bound
   of 1 second; a digest that takes longer makes the pass "not checked",
   and `status` names the slowest input. The inputs are:
   - the `actions` and `rules.d` folders and `polkitd.conf` under
     `/etc/polkit-1`, `/run/polkit-1`, `/usr/local/share/polkit-1` and
     `/usr/share/polkit-1`, as the runtime note's §2 lists them;
   - every entry in those folders, and the targets of every link in
     them.

   The allowed helper programs (runtime note §11.4) are not in `D`:
   polkitd doesn't load them, and their own check is the content of each
   program's file and its link targets, which the policy-check oneshot
   records and the helper compares (the helper runs no package
   manager).

   **Content and times.** Beside `D` the checker keeps `M`: each input's
   path, inode and `ctime`, and each watched folder's `ctime`. A change
   to the content changes `D` whatever its times say. A change that
   leaves the content as it was (A to B and back to A between two
   passes, or a `touch`) still changes `M`. A check is therefore never
   answered inside a reload that the content alone wouldn't show. On
   Ubuntu 24.04 and 26.04
   `/etc/polkit-1/rules.d` is root's and 0750; where a distribution makes
   it polkitd's, the checker reads it with `CAP_DAC_READ_SEARCH` (§7).
3. **Update the record.** If `D`, `M` or the boot differs from the
   record, the record becomes `{boot, D, M, now}`. So `first_seen` is the
   time of the last change of any kind.
4. **Loaded** if either holds:
   - **(a) polkitd started after `first_seen`.** It read all of `D` at
     its start. This is a real signal.
   - **(b) `D` and `M` have stood unchanged for 2 seconds:** now −
     `first_seen` ≥ 2 s, both on `CLOCK_BOOTTIME`. This is the fallback the
     owner chose (GC #29889, a).
     polkitd reloads a change it watches within 30 ms (measured), so 2 s
     is more than 60 times that. After it, polkitd's answers are those
     of the policy it enforces: either it reloaded `D`, or `D`'s change is
     one it doesn't reload (§5.1), which isn't in force until it
     restarts, and its restart gives (a).

   Otherwise the pass waits until (b) holds, within its budget, and
   then repeats steps 1 to 4. Past its budget it answers "not checked".
5. **After the questions** (§3.2 step 4), read the pid, the start time
   and `D` and `M` again. Any change discards the answers.

   **As built (vettid-agent#139), polkitd's identity has three states**
   (`busask/ask.go:242-280`):
   - **Known:** the version read, the owner's pid, its start time and
     the owner's pid again, in that order, give one process. A restart
     between the reads is therefore not taken for one process.
   - **No route:** the version can't be read, and polkit has no route at
     all (§11.4). As built (`host_linux.go:83-115`, `ask.go:285-292`)
     that is: none of `polkit.service` and `polkitd.service` in
     `/etc/systemd/system`, `/run/systemd/system`,
     `/usr/local/lib/systemd/system`, `/usr/lib/systemd/system` and
     `/lib/systemd/system`; none of six listed `polkitd` program paths
     (`host_linux.go:89-90`); and `org.freedesktop.PolicyKit1` neither
     owned on the bus nor activatable. A link or masked unit counts as
     present (it is only looked at with `lstat`), and a path that can't
     be looked at for any reason but its absence is a doubt, not "no
     route". Any program or unit elsewhere is not looked for.
   - **Unreadable:** every other failure, a doubt about the route
     included (no bus, a pid or start time that can't be read, an owner
     that changed between the two reads).

   An unreadable identity never satisfies (a). The first and the second
   read are compared as follows (`pass_linux.go`):
   - unreadable on one side only makes the two differ, and the pass
     repeats within its budget; the next round's answer can stand;
   - unreadable on both sides, with the rest equal, compares equal and
     the pass stops; only a tentative clear becomes not checked with
     `checker:polkit_identity`, and an admin answer or a not-checked
     answer that already stands is kept (an admin answer says more than
     was asked);
   - when the second reading differs or couldn't be taken and the
     pass's time has ended, an identity unreadable on either side gives
     `checker:polkit_identity`, not `checker:changed`: what failed is
     not an input that changed. If the questions themselves ran out of
     time it says `checker:budget` (§3.2). With matching unreadable
     readings a not-checked answer keeps its code even when time has
     run out; an admin answer past the deadline becomes `checker:late`
     (`pass_linux.go`).

   Each read of the version in the identity read is bounded to 1 s
   (§4; chosen; not in the spec). A cold activation of polkitd slower
   than that makes that reading unreadable. If the other reading is
   known, the two differ and the pass repeats the questions while time
   remains (and ends as above when it doesn't); if both are unreadable
   and the rest of the two readings match, the pass stops with no
   repeat, and a clear becomes `checker:polkit_identity` (if a digest
   differs, it repeats while time remains, as for any difference). Either way the answer is not a wrong one.

**What this delays or refuses:** only a check that begins within 2
seconds of a change to polkit's inputs, of content or of times (a
`touch` included). It waits for the 2 seconds within its budget and is
then answered; one whose budget runs out first is refused as "not
checked". A changed `D` is accepted 2 s later
whether or not polkitd ever reloads it, so after a change
polkitd doesn't reload (§5.1), runs go on. Two cases could still refuse
run after run, and both need root: an input that something rewrites at
least every 2 seconds, and polkitd restarting at least that often.
`status` names an input whose digest changed in each of the last five
passes.

**The first pass after a boot**, and the first after any change, waits
up to 2 seconds here, since `first_seen` is set by that pass. §4 counts
it, and so does the measurement.

**What it doesn't cover, said plainly: (b) is time-based, and fails
open if a reload runs late.** A polkitd whose main loop handles a
watched change more than 2 seconds after it was made, without its
process restarting, is asked under its old policy until it does. The
measured reloads took 8 to 30 ms on idle machines; the code PR also
times them during a package upgrade and with a rule that calls
`polkit.spawn`. Changing the policy takes root. The runtime note asks for
a fail-closed fallback; this one is fail-closed for the 2 seconds and
time-based after them; the owner chose it (GC #29889, a) (chosen; not
in the spec).

**Options set aside:**
- **`Changed` as proof:** it can't be tied to a change (§5.1).
- **A long-lived listener:** a resident root process with the bus,
  which the oneshot design avoids.
- **A canary rule:** that means writing to `rules.d` at install, which
  the runtime note keeps to `rules-file --write`.
- **Comparing `EnumerateActions` with the `.policy` files:** it covers
  actions only, and a parsing difference would refuse every run.

**Recommendation:** this rule, with (b)'s nature said plainly as above.
(a) is the real signal. A fully fail-closed (b) would have to refuse
until polkitd restarts after a change it never reloads, which refuses
every run; a long-lived listener is the only route to a real signal
for every change, and it brings back a resident root process with the
bus.

## 6. logind

The checker asks `org.freedesktop.login1.Manager.ListSessions` (present
on systemd 255 and 259), then reads each session's `Class` property on
`org.freedesktop.login1.Session`:
- **The member's sessions** are the entries with its uid whose `Class`
  isn't `manager` (runtime note §11.4).
- **"None"** is no entry with that uid other than `manager`-class ones:
  a lingering member's user manager is listed as a `manager`-class
  session (measured on systemd 262). This is the runtime note's "not
  logged in". Measured on both machines: `GetUser` for a uid with no
  session and no linger fails with "User ID … is not logged in or
  lingering", the same answer, so no second call is needed. **With
  none, the checker asks polkit about the no-session subject, and about
  the service-manager subject too while `user@<uid>.service` is active
  (0.1.10; runtime note §11.4 "C7h"), and a clear answer is the asker's
  clear answer** (runtime note §11.4).
  (0.1.3) Since C6 (#148) the pass gives that clear once the held-groups
  scan finds nothing; the helper then makes its own scan (which may
  answer `groups_differ`), and adds `external:policycheck` to an answer
  still clear, as to any with no admin and no not-checked code, until
  the list in the runtime note §11.4 is done (§3.2).
- **A session that ends** between `ListSessions` and its `Class` read
  (`NoSuchSession`) makes the checker read the sessions again, within
  the budget.
- **"Not checked"** is any other error from `ListSessions`, from a
  session's `Class` read, or from the bus, including no `org.freedesktop.login1`
  on the bus. An error is never read as "none".
- **Before and after.** The sessions are read before polkit's questions
  and again after them (§3.2 steps 3 and 4). If the set of session ids,
  or the process asked for any session, differs, the answers are
  discarded: the pass asks again within its budget or answers "not
  checked". A pass that saw "none" before and a session after is
  discarded the same way. Nothing is compared between passes.
  (0.1.14, design) A dropped try that found an administrator is not
  forgotten: a later try that ends clear ends "not checked" with
  `checker:logind_changed`, and one that finds an administrator is
  admin; a dropped try's not-checked codes go with it. For a changed
  display session `checker:logind_changed` replaces the built
  `hop_subject`. A session that is switched to during a try is why: it
  was judged as inactive while polkitd answered for an active one.
  polkitd's identity is compared before and after too, with the rules
  of §5.2 for one that can't be read.
- **The no-session subject (the waiting child) is checked to be in the
  checker's own cgroup.** The runtime note's §11.5 (0.1.7) said the
  child is in no session and that a member can change nothing polkit
  answers about it. That was wrong. A member can move its own process into a
  cgroup of its own user manager, with one call to that manager
  (`StartTransientUnit` with the pid, or `AttachProcessesToUnit`: a user
  manager that lacks the privilege asks the system manager to attach the
  process to its own delegated unit, `user@<uid>.service`). polkitd
  then no longer finds the pid in no session: it takes the owner from
  the user slice and, if the member has a session, judges the pid by
  the member's display session, as §11.4 describes for the service
  manager's processes. As built (`busask/host_linux.go:342-355, 381`;
  `ask.go:605-614`):
  - the child's cgroup (the unified hierarchy's `0::` path) must be
    non-empty and equal to the checker's own when it says it is ready,
    else the child is killed and the subject not made
    (`checker:nosession`);
  - it must be equal again after the questions, and the child alive,
    else only that child's answers are discarded and the asker records
    `checker:nosession`. The other subjects' answers stand. The asker then reads the
    sessions again: if that fails, its code is the answer, and if they
    changed, the asker asks again, up to three attempts in all and then
    `checker:logind_changed` (`ask.go:357-366, 615-627`). If that recheck
    succeeds and one of the other subjects establishes admin, the
    result is admin with the grant reasons
    only, and `nosession` is not in it (`ask.go:605-614, 725-755`);
    otherwise the result is not checked with `checker:nosession`.
  The check compares the cgroup path only, on where the child is and not
  how it got there. It doesn't prove which login session polkit sees.
  **These are two checks at the ends, not continuous confinement.** A
  move out and a move back between them is not seen. The only reason
  the reviews gave for accepting that is the Opus recheck's: the member
  can't move the child back into the checker's system unit. That is the
  reviewer's judgment, not a test. The root test moves the child as root,
  by writing `cgroup.procs`; the member's own call (`StartTransientUnit`
  with the pid) was tried by the second reviewer on a child of a test
  process, not from the checker's unit. A move before the ready byte is
  caught by the first check.

## 7. The units' sandboxes

**`vettid-checker-<n>.service`** runs as root, with:
- the system bus reachable: no `InaccessiblePaths=` on `/run/dbus`;
- the host's whole `/proc`: no `PrivatePIDs=`, `ProtectProc=`,
  `ProcSubset=` or `PrivateUsers=` (runtime note §11.5);
- `ProtectSystem=strict` and `ReadWritePaths=/run/vettid-checker/<n>`;
- `ProtectHome=read-only`, `PrivateTmp=yes`, `PrivateNetwork=yes`,
  `RestrictAddressFamilies=AF_UNIX`;
- `NoNewPrivileges=yes` and
  `CapabilityBoundingSet=CAP_SETUID CAP_SETGID CAP_KILL CAP_DAC_READ_SEARCH`.
  These are, in order: to start the no-session subject as the member,
  to stop it, and to read polkit's folders where a distribution makes
  them polkitd's (§5.2).

(0.1.10, chosen; not in the spec) For the service-manager subject's
hop it also needs the host's cgroup and PID namespaces and no
`ProtectControlGroups=private`, to read `cgroup.procs` of the member's
cgroups; the unit sets none of these, so its text is unchanged (the
runtime note §11.4 "C7h", point 1).

The code PR measures that set and removes anything not needed. Its
§9 test runs a pass under the real unit, not as plain root. The
checker's Varlink sockets are not hidden: it is not a run.

**The helper's unit** gets §3.4's two paths and its ordering, and
nothing for the bus.

## 8. Varlink in the helper's unit (measured)

The rule is the runtime note's §6 rule, with one stricter choice:
- **The rule:** every socket under `/run/systemd` is judged, except the
  four that aren't Varlink (`journal/dev-log`, `journal/socket`,
  `journal/stdout`, `notify`). A socket that serves an interface outside
  the five allowed, or can't answer `GetInfo` within 1 second, is hidden
  (0.1.7: by not binding it into the unit's tmpfs over `/run/systemd`,
  where the earlier text said `InaccessiblePaths=`; that is history).
  (0.1.2: as built, install's
  judging, `JudgeVarlink`, also leaves out `/run/systemd/private`, which
  the unit hides by its own rule, and everything under
  `/run/systemd/inaccessible/`, the empty nodes the hidden paths are
  replaced with. The helper's own judging skips those empty nodes, found
  by identity, and never asks a path already on either list;
  `/run/systemd/private` is always on its hidden list.)
- **The stricter choice:** every socket is judged, not only those a
  runner can reach (chosen; stricter than §6). Hiding a socket a runner
  can't reach changes nothing, and judging all of them needs no access
  check.

Measured with `varlinkctl info`:

| Socket (mode) | 24.04, systemd 255 | 26.04, systemd 259 |
|---|---|---|
| `resolve/io.systemd.Resolve` (0666) | kept | kept |
| `resolve/io.systemd.Resolve.Monitor` | hidden (0600) | hidden (0666) |
| `userdb/io.systemd.DynamicUser` (0666) | hidden (ManagedOOM) | hidden (Manager, Unit) |
| `io.systemd.ManagedOOM` (0666) | hidden | hidden |
| `io.systemd.Manager`, `Login`, `Hostname`, `Credentials`, `AskPassword`, `FactoryReset` (0666) | absent | hidden |
| `netif/io.systemd.Network`, `resolve.hook/io.systemd.Network` (0666) | absent | hidden |
| `journal/io.systemd.journal` | hidden (0600) | hidden (0666) |
| `io.systemd.sysext`, `io.systemd.MuteConsole`, `fsck.progress` (0600) | hidden | hidden |
| `journal/dev-log`, `journal/socket`, `journal/stdout`, `notify` | exempt | exempt |
| `journal/syslog` (0666, not Varlink) | hidden | hidden |

Three things follow, which the code PR states:
- **`journal/syslog`** is a fifth socket that isn't Varlink. It is not
  one of the four exempt paths, so it can't answer and is hidden. That
  is harmless: it is journald's forward to a syslog daemon, and
  `journal/dev-log` stays for logging.
- **Neither machine runs `userdb/io.systemd.Multiplexer`.** With
  `DynamicUser` hidden, a run's lookups through `nss-systemd` lose only
  systemd's dynamic users. Lookups in `/etc/passwd` and `/etc/group` are
  not affected.
- **Hidden by not binding** (0.1.7; chosen). The helper's unit puts an
  empty read-only tmpfs over `/run/systemd` and binds back, one entry at
  a time, the empty nodes of `/run/systemd/inaccessible`, the journal's
  three plain sockets (`dev-log` for `syslog(3)` and `logger`, `socket`
  for the native protocol, `stdout` for the stream protocol; `notify` is
  not bound, the helper being `Type=simple`) and the resolver's sockets
  that `install` kept, each a plain name (`A-Z a-z 0-9 . _ -`) directly
  under the resolver's folder (`HelperOptions.KeptSockets`; runtime note
  §6). The resolver's two files are not bound by themselves: a second
  runtime folder, `vettid-runhelper-<n>-copy`, is bound read-only at
  `/run/systemd/resolve`, and the helper copies the files into it before
  each run start (below). `varlink.json` lists only sockets in the
  resolver's folder, the one place under `/run/systemd` whose sockets
  are bound back or left out, and its hidden list no longer has
  `InaccessiblePaths=` lines: a socket that isn't bound isn't there. The
  journal's folder and the resolver's aren't bound whole (SELinux
  refuses hiding single sockets there and the unit's start fails with
  226). The fixed hidden paths are four: `/run/dbus`,
  `/run/systemd/private`, `/run/systemd/io.systemd.Manager` and
  `/run/systemd/userdb`.
- **The hidden list is fixed when `install` writes the unit**, as the
  runtime note's §6 says. The helper can't change it: it can't write a
  drop-in, and it has no bus to reload with.

**`install` writes the lists.** (History: this paragraph and the
next, from 0.1.2 and 0.1.3, speak of the unit's `InaccessiblePaths=`
and of "today"; since 0.1.7 the unit binds back and hides by not
binding, above.) It writes the judged sockets, the kept
and the hidden, with each one's answer, to
`/etc/vettid-agent/<n>/varlink.json` (root, 0644, the same folder checks
as `service.json`), at the same time as the unit's
`InaccessiblePaths=`.

**The file as built (0.1.2; chosen).** `install` does not write it yet:
(0.1.3) the part that writes it, and the unit's `InaccessiblePaths=` list
of Varlink sockets, is built as installer functions (C5,
vettid/vettid-agent#151) that `install` doesn't call yet, so on an
installed unit today the file is absent, no Varlink socket is hidden,
and none is judged (history, as of 0.1.3). The helper
accepts only the exact bytes `json.Marshal` gives for this shape, for
example:

`{"v":1,"kept":[{"path":"/run/systemd/resolve/io.systemd.Resolve","interfaces":["io.systemd.Resolve","org.varlink.service"]}],"hidden":[{"path":"/run/systemd/io.systemd.Manager","reason":"interface"}]}`

- **The file.** A regular file, not a link, owned by root, with no mode
  bit beyond 0644, in folders root's with no group or other write all the
  way up, at most 1 MiB.
- **The content.** `v` is 1; no other key; at most 4096 entries in each
  list. Both lists are sorted by path, with no duplicate and no path on
  both. A path is absolute and clean, has no NUL, is at most 4096 bytes,
  is under `/run/systemd/`, and is none of the four exempt sockets. A
  hidden entry's `reason` is `interface` or `no_answer`. A kept entry has
  at most 16 interfaces, sorted, with no duplicate, each one of the five
  allowed (`io.systemd`, `io.systemd.Resolve`, `io.systemd.UserDatabase`,
  `io.systemd.service`, `org.varlink.service`), and `org.varlink.service`
  among them.
- **What a bad file does.** One that is present but breaks any of this
  refuses every run start and every proxy opening, with the code
  `hidden:varlink_file` merged into the administrator check's answer as
  in "The refusals" below (an `admin` answer stays `admin`). The guard
  gives one code, not a list: when the watches are not whole too, it is
  `hidden:watch` and not `hidden:varlink_file`.
- **An absent file** (0.1.7, as built): refuses every run start with
  `hidden:varlink_none`; only the test build leaves the judging of
  sockets on neither list off, with the identity check of the four
  fixed hidden paths and the watches over the folders still running.
  (The earlier text, "merely no judging", is replaced.)
- **`JudgeVarlink`**, which the install part is to call, judges the
  sockets under `/run/systemd` and gives an error and no list for a walk
  that isn't whole (a folder that can't be read, too many entries,
  too deep), so that a list made from part of the folder is never
  written.

**A hidden socket that is made again shows through (measured).** On
24.04, with `/run/systemd/resolve/io.systemd.Resolve` hidden in a
unit's `InaccessiblePaths=`, restarting `systemd-resolved` made the
real socket (0666) visible in that unit's namespace. The daemon unlinks
the socket file and binds a new one, and the empty node that hid it went
with the old file. On 26.04 the same restart left it hidden. The same
happens to `/run/systemd/private` after `systemctl daemon-reexec`, on
both machines: the unit then sees a 0700 socket of root's. Runners
can't connect to that one (its mode), but the helper, being root,
could. The runtime note's §6 hides that socket already; AGENT-LINUX-RUNTIME
0.1.7, bumped beside this note, adds the identity check below to its §6
for `/run/dbus` and `/run/systemd/private` too (GC #29873). Hiding
`/run/systemd/private` through its folder instead isn't possible:
`/run/systemd` holds what the helper and runs need (`journal/dev-log`,
`notify`, the resolver's socket), so the folder can't be hidden whole.
(0.1.7) The unit now does it with an empty tmpfs over the folder and
single binds back, above.

**So the helper checks each hidden path by its identity.**
- **What it records.** At its start it reads the device and inode of the
  empty nodes in its own namespace (`/run/systemd/inaccessible/sock` for a
  socket, `/run/systemd/inaccessible/dir` for a folder). It then checks
  that every hidden path that exists in its view is one of them:
  `/run/dbus`, `/run/systemd/private` and each path on the Varlink
  hidden list. A path already wrong at start counts as changed. A path
  that is absent (with the `-` prefix nothing is mounted over it), or
  that goes away later, is not a refusal: nothing is there to reach.
  (0.1.7) Under the tmpfs `/run/systemd/private`, `io.systemd.Manager`
  and the userdb sockets are absent, which counts as hidden; anything
  else there that is not one of the empty nodes shows through, and with
  no readable nodes the check still fails closed. The judging of Varlink
  sockets leaves out what the tmpfs covers.
  Several on the list come and go on their own (`fsck.progress`,
  `io.systemd.sysext`, `io.systemd.AskPassword` while their job runs;
  `/run/dbus` on a computer without D-Bus), and on 24.04 a hidden socket
  whose daemon stops is unlinked.
- **When it checks.** Before each run start and each proxy opening, it
  reads them again, and lists `/run/systemd` for sockets on neither list.
  Between those, it watches with `inotify` (`O_CLOEXEC`): each folder
  that holds a hidden path, `/run/systemd` and its subfolders, and, for
  a holding folder that doesn't exist, its nearest existing ancestor.
  On any event (`IN_CREATE`, `IN_MOVED_TO`, `IN_DELETE_SELF`,
  `IN_MOVE_SELF`, `IN_IGNORED`, `IN_Q_OVERFLOW`) it re-arms its watches
  where folders came or went, and checks everything again.
- **Coverage it can't be sure of fails closed.** A watch that can't be
  added (the `inotify` limits), or a queue overflow it can't recover
  from by checking everything, refuses runs as "not checked" until the
  watches are whole again.
- **As built (0.1.2).** Each hidden path is `lstat`ed, never followed or
  opened; a link counts as showing through. The hidden paths are
  `/run/dbus`, `/run/systemd/private` and the hidden list of `varlink.json`
  when that file is present and valid. An `lstat` error other than "no
  such file" or "not a directory" is a doubt, not an absence, and
  refuses as "not checked" (`hidden:nodes`) without ending the running
  runs; so does a hidden path that exists when one of the empty nodes
  could not be read at the start. The check also runs again just before
  a run's program is started, after the launcher and the wait for `go`.
- **The walk's bounds, as built (0.1.2).** The walk lists the folders
  under `/run/systemd`, counting `/run/systemd` itself as the first.
  The walk itself is not whole when a folder is 6 or more levels below
  `/run/systemd` (5 levels is the deepest), when it looks at more than
  200000 entries, files included, or when a folder can't be read for a
  reason other than being gone. Then the watches refuse runs
  (`hidden:watch`), the judging gives `hidden:budget`, and `JudgeVarlink`
  gives an error. Separately, the 512 cap is applied after the walk, only
  when the watches are set: more than 512 folders in all, `/run/systemd`
  included (511 below it at most), makes the watch coverage not whole
  (`hidden:watch`), though a shallow tree of 513 folders is walked whole,
  and its inventory and `JudgeVarlink` are whole.
- **A lost watcher, as built (0.1.2).** A `poll` error other than
  `EINTR`, `POLLERR`, `POLLHUP` or `POLLNVAL` on the watch, or a `read`
  error other than `EINTR` and "try again" (which ends a read normally),
  is a watch lost for good: the guard latches `hidden:watch`, runs are
  refused, and the running runs are ended. An `EINTR` is tried again.
  A watch that can't be added or a walk that is not whole, without being
  lost, only refuses runs until the watches are whole again, and a
  refusal that is not a latch (`hidden:watch`, `hidden:nodes`,
  `hidden:budget`, `hidden:varlink_file`) does not end a running run.
- **A path that exists in the helper's view and is not one of the empty
  nodes** is a hidden socket showing through; its later creation is seen
  by the watches above (AGENT-LINUX-RUNTIME §6, as bumped beside this
  note).
- **A path on neither list** is judged when it is seen, at a run start
  or on an event, with a 1-second `GetInfo` on a socket it opens itself
  (at a run start, counted in the helper's 10 s bound; 0.1.2: the 1 second
  is one absolute deadline for the connection and the reply, not two, and
  the helper connects through `/proc/self/fd/N` of the descriptor it
  opened with `O_PATH|O_NOFOLLOW`, so a link or a rename can't redirect
  it; a reply frame, what comes before its `\0` terminator, over 64 KiB is
  no answer, checked before a terminated reply is accepted, and a reply
  that has no terminator is cut once it passes 64 KiB). If it would be
  hidden, the helper acts as below. The paths on the lists are never asked again: inside the
  helper's namespace the hidden ones can't answer. (0.1.2: a socket that
  is kept is asked once per identity, not at every check: the helper
  remembers its device and inode until it is gone, and a socket made
  again has another identity and is asked again. The questions have 8
  seconds in all, or what is left of the helper's 10 s bound if less,
  counted from just before the questions are sent out (so the time to
  start them and to wait for one of the 8 places is in it); the walk and
  the `lstat` of each candidate come before that time starts. Past it the
  answer is `hidden:budget`, a refusal that is not a latch. A socket that can't be looked at because of
  an `lstat` error other than "gone" is a doubt, `hidden:watch`. A socket
  that fails and is gone by then is not a hidden one.)

**What the helper does then.** The run that is starting is refused as
"not checked", and so is every later run start and proxy opening (0.1.2:
unless the administrator check's own answer is `admin`, which stays;
see "The refusals" below). A
running run is ended at once: its cgroup is frozen and `cgroup.kill`
written, with no grace period (unlike `terminate`'s 5 seconds, runtime
note §7). The helper sends that run an `error` with the code
`hidden_path` (chosen; the codes are the code PR's to name, §7), then
`exited` with the signal `KILL`, then cleans its slot as for any end and
sends `ended`, whose `clean` says, as everywhere, whether the slot was
cleaned (runtime note §9): `true` normally, and `false` with §9's reason,
the slot then out of use, when the cleanup failed or when the helper's
unkillable mark (below) is set. The helper then **closes its connection
and exits** once no connection is open, as follows.
- **The exit gate (0.1.2).** After a breach the helper exits whether or
  not a slot is clean (0.1.1 and runtime note 0.1.8 said "once both slots
  are clean"). It first serves what it has already accepted: a connection
  that came after the breach is answered by the ordinary merge (`admin`
  stays `admin`, anything else is "not checked") and closed
  once at least one request has been answered and every one still
  pending (several checks can be) is answered too; a helper that has served no connection waits for
  the one that started it, so that its caller is not looped through
  restarts. It exits 0, or 1 when the unkillable mark is set.
- **Why the exit does not wait for a clean slot.** A helper that stayed
  would keep mounts that no longer hide the new file. What a failed
  cleanup leaves is found by the next helper's own start-up cleanup, which
  keeps the slot out of use only if its own cleanup fails again; the run's
  cgroup and its folder live in the unit and go with it.

The connector takes the close as an ordinary one, not a crash, so
`status` reports no failure after an exit 0, and it reconnects for its
next run, and the new helper starts with the
list mounted over the new files. That is one helper start per event,
well inside its start limit. The helper never restarts itself in place,
since a restart re-applies the same list.

**The refusals, as built (0.1.2).**
- **At a run's start**, the hidden-path check and the administrator
  check are asked together, and the first is merged into the second: an
  `admin` result stays `admin`, a `clear` becomes `not_checked` with the
  code in its reasons, and a `not_checked` gets the code added. Anything
  but `clear` is refused as the administrator check is (`member_is_admin`,
  or `service_account_admin` for the service accounts' own).
- **At the last check**, after `go`: if something has showed through, the
  run is ended at once and gets `error hidden_path`, with no `admin`. If
  the check refuses without a latch (the watches not whole, a doubt, the
  budget), the helper asks the administrator check again, sends a second
  `admin` and then the `error` that result gives, without a second
  hidden-path check.
- **The resolver's files are copied** (0.1.7; chosen; runtime note §6;
  this replaces an earlier restart design, with `helper_restart`,
  `resolver_files` and a marker, which are gone). Before each run start
  the helper copies `stub-resolv.conf` and `resolv.conf` from its view
  of
  resolved's folder into its copy folder, each by a random temporary
  name (`O_EXCL`) and a rename, mode 0644; it also copies when it
  starts and before each administrator check (its own `sudo` looks up
  the machine's name). The copy folder is 0700 until the helper sets
  0755 at its start (`Prepare()`, through a descriptor opened
  `O_NOFOLLOW` and `O_DIRECTORY`, before it serves); if that fails, or
  the folder isn't root's, no copy is made and it is logged. Each file
  is judged on the descriptor read (opened `O_NOFOLLOW`, `O_NONBLOCK`
  and `O_CLOEXEC`; regular, owned by `systemd-resolve` by name or root
  where
  there is none, not writable by group or others, at most 64 KiB); the
  one link accepted is `stub-resolv.conf` to `resolv.conf`, by the exact
  `readlink` text. A failed or unsafe copy removes the old one and is
  logged, and runs go on. A running run sees new servers only if a
  copy was made since, at another start or at an administrator check;
  a run alone keeps what it started with. Limits: a change between the
  copy and a run's first read; a kept resolver socket made dead by a
  resolved restart (glibc then uses the stub, depending on the
  machine's NSS settings); a failed removal can leave the old copy; the
  kept socket is looked at before a start, not after each change on the
  host; a root-owned `stub-resolv.conf` beside an existing resolver
  account is left out; each copy makes the hidden guard check
  everything again; a resolved folder absent when the unit starts (the
  unit is `After=systemd-resolved.service`, no `Wants=`; one log line
  when `/etc/resolv.conf` leads to the absent folder). The copy is
  written 0600 and made 0644 just before the rename, leftovers are
  removed at the start, sources must be readable by others, and the
  copy comes before the look at the kept sockets. The kept sockets'
  mount points are files systemd
  makes in the copy folder, root's, which the renames leave alone;
  resolved's `systemd-resolved-varlink.socket` keeps its inode across a
  restart (Ubuntu 26.04, Fedora 45), a socket resolved makes itself
  would be dead. A kept socket that is there and is not a socket
  (`lstat` of its name in the private view; a link counts as not one),
  or whose `lstat` fails with
  anything but "no such file" or "not a directory" (a doubt, not an
  absence, as in the hidden check), refuses the run start with
  `kept_socket` (RUNTIME §6 has the member's text; the helper's
  journal line names the path).
- **A running run** gets `error hidden_path`, then `exited` with the
  signal `KILL`, then `ended`. A run that fails after it was counted
  among those that something showing through ends gets `hidden_path`
  too, whatever its own failure, but only once the helper has recorded
  that something showed through (its own code is set); before that its
  own code stands. The last check before the program starts reads the
  guard's latch itself, which can be set a moment before the helper's
  code, and sends `hidden_path` on it.

**A run that can't be ended, as built (0.1.2).** If the write of
`cgroup.kill` fails, the helper ends each process of `cgroup.procs`
through a pidfd, after `/proc/<pid>/cgroup` shows it in the run's own
cgroup (AGENT-LINUX-RUNTIME §9, "A run ended at once": the rule of
`Terminate`, by cgroup): pid 1 is skipped and a bare pid is never
signaled. It then has two cases.
- **The kill and the fallback both fail.** The helper's unkillable mark
  (runtime note §9) is set at once. The run's end skips the wait for the
  program, the emptiness check and the cgroup close.
- **The kill works, but the cgroup is not empty.** The check for an empty
  cgroup takes up to 10 s. A cgroup that is gone or already closed counts
  as ended. Otherwise a timeout, or any other error (a `cgroup.events`
  with no `populated` line, say), fails the check; failing sets the mark, and only the cgroup close is
  skipped. For a run that is going, the end first waits for the program
  for up to 10 s, but only if it has not been waited for and the mark is
  still clear; the watcher that ends the run checks the cgroup at once,
  as does a run ended while starting or at the last check.

With the mark set, the run's end leaves the cgroup and reports the cgroup
reason, so the slot is out of use, and the cleanup runs. The mark is the
helper's: a run of the other slot that ends afterward, with a cgroup, is
reported unclean too; one refused before it made a cgroup can still
report clean. The helper then **exits 1**, which makes `Restart=on-failure`
start the unit again after `RestartSec=5` (a start that counts toward the
thirty in sixty; the restart is bounded by that start limit), and the
unit's stop (`KillMode=control-group`) ends what is left, as after any
exit; that is best effort (runtime note §9).

**The connector's side, as built (0.1.2).** A `hidden:` reason is handled
as one of the checker's own failures only when every other reason is a
`checker:` code or a build hold: then it starts no one-minute wait (the
next helper is fresh), and its text takes the place of a checker code's.
It also takes over a result that carries a build hold (such as
`checker:no_bus` or `checker:groups_unchecked`), which on its own would wait the minute and say the
check is not available. A result with another ordinary reason still takes
the wait.
A start that fails on a connection that is closing is sent once more to a
fresh helper, after up to a second of waiting for the close to show. The
start guard counts the last check: the hidden-path check's bound and then
the administrator check again.

For a new socket that would be hidden, the text names the elevated
`vettid-agent install --upgrade`, which rewrites the list. For a hidden
path that showed through, it says to try again.

**What stays exposed, said plainly:** between the daemon making its
socket and the helper's `inotify` event (or, for a socket on neither
list, its `GetInfo`), plus the time to end the running runs. A run can reach a 0666 socket in that window. So can a flaw
in the helper, which as root can also reach `/run/systemd/private`.

## 9. Tests (for the code PR)

- **Request and result:**
  - an echoed id is accepted;
  - a result with another id, uid or boot is refused;
  - a result that is a link, has two links, isn't root's, or is too big
    is refused;
  - a half-written request is never seen by a pass;
  - a malformed request, a folder, a FIFO or a device in `req/` is
    removed or quarantined without blocking the pass;
  - a request written during a pass is answered by the next pass;
  - a seventh outstanding request is refused without being written.
- **The wait:** a checker stopped by the test gives "not checked" at
  22 s. The helper's request is gone, and the late result is removed by
  a later pass.
- **Load signal**, on both polkit versions:
  - each kind of change (in-place edit, `rename` over, link retarget,
    link-target edit, `touch`, `polkitd.conf` added and removed, an
    action file added) gives (a) or (b) as §5 says;
  - a check begun within 2 s of a change, a `touch` included, waits and
    is answered once the 2 s have passed, within its budget, or is
    refused past it; one begun after is answered at once;
  - a file changed A to B and back to A between two passes resets
    `first_seen`;
  - polkitd restarted during a pass discards that pass;
  - polkitd stopped gives "not checked";
  - a session opened and closed sends no `Changed` (§5.1);
  - the wall clock stepped back and forward changes no decision;
  - a large rules file changed without changing its size changes `D`.
- **logind:**
  - a member with no session gets the asker's clear answer from the
    no-session subject (a clear result once §3.2's holds lift; this
    build holds it);
  - logind stopped gives "not checked";
  - a session opened during a pass discards that pass, and so does "none"
    before with a session after.
- **systemd:**
  - a pass that fails at once, run in a loop, leaves both path units
    active;
  - a failed path unit gives timeouts, then after three the text
    pointing at the elevated `status`, which names the unit and whose
    recovery works;
  - the path unit re-triggers for a request left by a pass;
  - no unit makes anything under polkit's folders.
- **Sandbox:**
  - the pass runs under the real unit's capability set;
  - a run can't list, create in or rename into any of the folders;
  - no folder or `inotify` descriptor is open in a run;
  - the helper starts at boot after the folders exist; with one
    missing, its start fails and `status` names the folder.
- **Varlink and the hidden paths:**
  - a run can't reach a hidden socket;
  - a running run is ended and the helper closes its connection when a
    hidden path shows through; the next run start then succeeds with a
    fresh helper;
  - `/run/dbus` re-made (or a dbus restart) is caught the same way;
  - a socket made after `install` is judged at the next run start and
    refused with the `install --upgrade` text;
  - the listed paths are not asked again;
  - a transient socket on the list (start and stop `systemd-sysext`)
    refuses nothing while absent, and refuses once it is made while the
    helper runs;
  - a run ended for `hidden_path` is ended at once, not after 5 s, gets
    the `hidden_path` error, and its `ended` is clean unless its cleanup
    failed or the helper's unkillable mark is set (0.1.2: then any run's
    `ended` that has a cgroup is unclean, and the helper exits 1);
  - a kill of `cgroup.kill` that fails is followed by the pidfd kill of
    each process, never a bare pid and never a process outside the run's
    cgroup (0.1.2);
  - a lost watcher refuses runs and ends the running ones (0.1.2);
  - the last check before the program finds a path that showed through
    (`hidden_path`, no `admin`), and refuses without a latch (a second
    `admin`) (0.1.2);
  - every `varlink.json` state: absent (no judging), and each way of being
    bad (0.1.2);
  - a holding folder that is absent at start, or removed and made again,
    is watched through its ancestor, and a socket made in it ends the
    running runs;
  - a socket on neither list made while a run runs is judged on the
    event;
  - a watch that can't be added refuses runs;
  - restarting `systemd-resolved` and running `systemctl daemon-reexec`
    while the helper runs makes the next run start refuse, and the next
    connection's helper hides them again.
- **The policy-check oneshot** empties `req/` under its real unit, and
  its path unit stays active.
- **The digest:** a FIFO, `/dev/zero`, a large file and a link loop
  among polkit's inputs neither block nor stall a pass.
- **The rate:** the once-a-minute policy-check request holds across
  helper restarts. (0.1.6) Also:
  - the schedule is once a minute for five minutes, then once in ten
    minutes counted from the end of the last pass;
  - the first request's time restarts only at a clear or admin part
    whose digests all match and with no pending marker, not at one with
    a mismatch or a marker;
  - requests that arrive during a pass are answered by one more pass;
  - every "not checked" policy part asks, whatever its code; a digest
    mismatch asks too;
  - the member's service-manager subject (0.1.10): asked in each pass
    while `user@<uid>.service` is active; with no manager running it is
    not asked and the run isn't refused for it; a failing hop, a
    confirmation that differs, or a manager that starts or stops during
    the pass gives "not checked" with `checker:hop_subject`;
  - a request is made at a check and never by a timer.
- **Group sources (0.1.6):** the cases of the runtime note's §13 for
  the checker's scan: each passing form (the two services added
  included), each word, record, service and path that refuses, a
  `passwd:` line that doesn't begin with `files` or has a continuing
  action, nscd's sockets, an unreadable file, a change between the two
  reads, and the digest change at a run start (a digest that covers the
  names of unlisted entries, the record names and the presence of the
  sssd paths and nscd's sockets: an allowed entry that appears and goes
  changes nothing).
- **Group sources, code and parsing (0.1.7):** each refusal gives
  `groups_source` with its `detail` and never `groups_db`, which only
  an unreadable group database gives; the subgid scan gives
  `subgid_groups_source`; the parsing cases of the runtime note's §13
  (each refusal of the closed list of forms and each stock form, no line
  joining, a name ending at whitespace, case, a line twice, no
  `passwd:` line, a last line with no newline, `ENOTDIR`, a listed
  service that isn't a socket); and the differential test against glibc
  over generated `nsswitch.conf` files (blanks, tabs, comments, case,
  actions, `!`, NUL, no final newline, over-long lines): whatever glibc
  would take a group or passwd entry from, other than `files` (and
  `systemd` under the folder rules), is never called files-only; every
  combination of the allowed forms (orders, merge positions, with and
  without `initgroups:`) passes and gives the local file's answers; a
  glibc crash on a refused text is counted, on a passed text it fails.
- **The resolver's copies (0.1.7):** in a resolver folder of the test's
  own, never the host's: a changed file reaches a new run and a running
  one after a later copy; a missing file gives no copy and the run goes
  on; the copy also runs at the helper's start and before each
  administrator check; a kept resolver socket that is there and is not
  a socket (a link counts as not one), or an `lstat` that fails other
  than by "no such file" or "not a directory", refuses the start with
  `kept_socket`; an unsafe file (another link, a file others can
  write, over 64 KiB,
  another owner) is not copied, the old copy is removed and it is
  logged;
  a copy folder that isn't root's gives no copies; a run can't write
  under `/run/systemd` (measured by hand from its own user namespace;
  no test uses one); a kept socket that isn't a socket, or is a link,
  refuses the start; a kept socket name outside
  `A-Z a-z 0-9 . _ -`, or not directly under the resolver's folder, is
  refused before the list and the unit are written.
- **The view and the refusal order (0.1.7):** a view that is given
  refuses first, whatever `nsswitch.conf` names;
  `io.systemd.DynamicUser`
  counts only if the `lstat` saw a socket; no digest is compared or
  recorded for a refused reading, at any caller, and the digest is the
  same for a healthy machine at the three; the helper journals a refusal
  caused by its view.
- **CI (0.1.7):** the root tests that run on the ubuntu CI runner are on
  the must-pass list. The enforcing form of the hidden-path tests (the
  empty node mounted from outside through `nsenter`, since SELinux
  refuses systemd's own `mounton`) runs on CI, in the second
  hidden-path run of `ci.yml`; only SELinux
  enforcing itself is checked by hand, on Fedora and AlmaLinux, before
  a release. A real
  run trying the view and two pairings keeping their own views are
  among the root tests of the ubuntu runner.
- **The units' `/run/systemd` (0.1.7):** the goldens of the
  policy-check unit and the helper's two variants; absent
  `/run/systemd/private`, `io.systemd.Manager` and userdb count as
  hidden, and any other entry that isn't an empty node shows through;
  root tests with the real units, the helper's view (root's, 0700,
  read-only bind, not listable by the run's accounts) and a missing or
  unsafe view, and a listing without `io.systemd.DynamicUser`, refused;
  every unit is started on Fedora and AlmaLinux with SELinux enforcing
  before a release.
- **The pending marker and the pass's record (0.1.6):** the marker is
  set before the wait for the lock and again after it, and gone after a
  good write; a failed write leaves it; a pass killed before its first
  write leaves a record with no end, a marker for every pairing once it
  is from another boot or older than 720 seconds; an error reading the
  folder counts as a marker; `install` and `status` lift only their own
  pairing's, and a part written after a reboot lifts the unfinished
  record from before it; a dead pass followed by a new one, in the same boot and after a reboot, leaves a marker for every
  pairing; a full disk and a read-only disk (runtime note §11.4,
  §11.6); a pass removes the markers of pairings that are gone; with
  a marker there the helper reads "not checked" and asks; it is root's,
  0600, in `/var/lib/vettid-policycheck/` (a reboot keeps it), and
  outside the pairing's lock.
- **The policy-check unit (0.1.6):** its units are named
  `vettid-policycheck.*`; killed at 720 seconds it ends failed and the
  next request starts it; at boot, with a stale package lock, the system
  leaves "starting" without waiting for the pass, which runs once from
  the timer.
- **The pass's pairings (0.1.6):** three pairings, two with a held lock,
  over two passes (the pairing whose last part that wasn't a
  `policycheck:deadline` is oldest first, in both, by the part's
  `order_boottime`, which a deadline part carries forward only within
  the current boot and otherwise writes as 0, a part from another boot
  counting as the oldest; a deadline part after a reboot writes 0); one
  wait for
  the package lock, 5 minutes in all; a stale lock gives `pkg_locked`
  once, naming the file; a pairing removed during a pass, and one
  removed and installed again, get no write and no new `lock`.
- **Uninstall:** the units, the `tmpfiles.d` file and
  `/run/vettid-checker/<n>` go with the pairing; the shared policy-check
  files go with the last pairing.
